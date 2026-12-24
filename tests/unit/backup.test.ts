import { test } from "node:test";
import assert from "node:assert/strict";
import { canonicalJson } from "../../src/data/backup/canonicalJson.ts";
import { sha256Hex } from "../../src/data/backup/checksum.ts";
import { backupFileName, checksumOf, createBackupFile, readBackupFile, serializeBackupFile } from "../../src/data/backup/backupFile.ts";
import { defaultSettings } from "../../src/domain/settings/settings.ts";

const now = new Date("2026-12-01T21:40:00-03:00");
const settings = { ...defaultSettings(now), displayName: "Ana" };

async function validFile() {
  return createBackupFile({ data: { settings: [settings] }, schemaVersion: 2, appVersion: "0.1.0", now });
}

async function problemOf(text: string) {
  const r = await readBackupFile(text);
  assert.equal(r.ok, false, "era esperado que o backup fosse rejeitado");
  return r.ok ? undefined : r.problem.code;
}

test("JSON canônico ordena chaves e ignora undefined", () => {
  assert.equal(canonicalJson({ b: 1, a: [true, null, "x"], c: undefined, d: { z: 1, y: 2 } }), '{"a":[true,null,"x"],"b":1,"d":{"y":2,"z":1}}');
  assert.equal(canonicalJson({ a: 1, b: 2 }), canonicalJson({ b: 2, a: 1 }));
});

test("JSON canônico rejeita valores que não sobrevivem ao JSON", () => {
  assert.throws(() => canonicalJson({ n: Number.NaN }), TypeError);
  assert.throws(() => canonicalJson({ d: new Date() }), TypeError);
  assert.throws(() => canonicalJson([undefined]), TypeError);
});

test("SHA-256 confere com o vetor de teste conhecido", async () => {
  assert.equal(await sha256Hex("abc"), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
});

test("ida e volta: criar, serializar e ler o backup", async () => {
  const file = await validFile();
  assert.equal(file.format, "ascend-backup");
  assert.deepEqual(file.counts, { settings: 1 });
  const r = await readBackupFile(serializeBackupFile(file));
  assert.ok(r.ok);
  if (r.ok) {
    assert.deepEqual(r.backup.data, { settings: [settings], foods: [], foodPrefs: [], diets: [], mealPlan: [], dayMeals: [], nutritionGoals: [], nutritionPrefs: [], nutritionDays: [], customExercises: [], exercisePrefs: [], trainingPrograms: [], trainingPrefs: [], trainingSessions: [], routineItems: [], routineChecks: [], game: [], gameDays: [], gameJournal: [], missions: [], gameEvents: [] });
    assert.equal(r.backup.schemaVersion, 14);
    assert.equal(r.backup.sourceSchemaVersion, 2);
    assert.equal(r.backup.checksum, file.checksum.value);
  }
});

test("reordenar campos no arquivo não invalida o checksum", async () => {
  const file = await validFile();
  const reordered = { content: file.content, checksum: file.checksum, counts: file.counts, createdAt: file.createdAt, schemaVersion: 2, app: file.app, formatVersion: 1, format: file.format };
  assert.ok((await readBackupFile(JSON.stringify(reordered))).ok);
});

test("qualquer alteração nos dados é detectada pelo checksum", async () => {
  const file = await validFile();
  const text = serializeBackupFile(file).replace('"Ana"', '"Bia"');
  assert.equal(await problemOf(text), "checksum-mismatch");
});

test("arquivos que não são backup são rejeitados com motivo claro", async () => {
  assert.equal(await problemOf("isto não é json"), "not-json");
  assert.equal(await problemOf("[]"), "not-backup");
  assert.equal(await problemOf('{"format":"outro-app"}'), "not-backup");
  const file = await validFile();
  assert.equal(await problemOf(JSON.stringify({ ...file, formatVersion: 2 })), "unsupported-format");
  assert.equal(await problemOf(JSON.stringify({ ...file, schemaVersion: 99 })), "newer-schema");
  assert.equal(await problemOf(JSON.stringify({ ...file, schemaVersion: 0 })), "not-backup");
  assert.equal(await problemOf(JSON.stringify({ ...file, checksum: { algorithm: "MD5", value: "x" } })), "not-backup");
  assert.equal(await problemOf(JSON.stringify({ ...file, createdAt: "ontem" })), "not-backup");
});

test("backup criptografado é reconhecido, mas ainda não suportado", async () => {
  const file = await validFile();
  const enc = { ...file, content: { kind: "aes-gcm", kdf: { name: "PBKDF2", hash: "SHA-256", iterations: 600000, salt: "AA" }, iv: "AA", ciphertext: "AA" } };
  assert.equal(await problemOf(JSON.stringify(enc)), "encrypted-unsupported");
});

test("arquivo grande demais é recusado antes de ser interpretado", async () => {
  const r = await readBackupFile("x".repeat(100), { maxBytes: 10 });
  assert.equal(r.ok ? "" : r.problem.code, "too-large");
});

async function withData(data: Record<string, unknown[]>, schemaVersion = 2, counts?: Record<string, number>) {
  const file = await createBackupFile({ data, schemaVersion, appVersion: "0.1.0", now });
  return JSON.stringify(counts ? { ...file, counts } : file);
}

test("store desconhecida, contagem divergente ou registro inválido são rejeitados", async () => {
  assert.equal(await problemOf(await withData({ settings: [settings], hackers: [{}] })), "invalid-data");
  assert.equal(await problemOf(await withData({ settings: [settings] }, 2, { settings: 2 })), "invalid-data");
  assert.equal(await problemOf(await withData({ settings: [settings] }, 2, {})), "invalid-data");
  assert.equal(await problemOf(await withData({ settings: [{ ...settings, weekStartsOn: 5 }] })), "invalid-data");
  assert.equal(await problemOf(await withData({ settings: [settings, settings] })), "invalid-data");
  assert.equal(await problemOf(await withData({ settings: "x" as unknown as unknown[] })), "invalid-data");
});

test("backup da versão 1 é convertido para a versão atual na leitura", async () => {
  const v1Settings = { id: "app", displayName: "Ana", updatedAt: now.toISOString() };
  const text = await withData({ settings: [v1Settings] }, 1);
  const r = await readBackupFile(text);
  assert.ok(r.ok);
  if (r.ok) {
    assert.equal(r.backup.sourceSchemaVersion, 1);
    assert.equal(r.backup.schemaVersion, 14);
    assert.deepEqual(r.backup.data.settings, [{ ...v1Settings, weekStartsOn: 1 }]);
  }
});

test("store ausente no backup é tratada como vazia", async () => {
  const r = await readBackupFile(await withData({}));
  assert.ok(r.ok);
  if (r.ok) assert.deepEqual(r.backup.data, { settings: [], foods: [], foodPrefs: [], diets: [], mealPlan: [], dayMeals: [], nutritionGoals: [], nutritionPrefs: [], nutritionDays: [], customExercises: [], exercisePrefs: [], trainingPrograms: [], trainingPrefs: [], trainingSessions: [], routineItems: [], routineChecks: [], game: [], gameDays: [], gameJournal: [], missions: [], gameEvents: [] });
});

test("checksum depende da versão do schema e dos dados", async () => {
  const a = await checksumOf(2, { settings: [settings] });
  assert.notEqual(a, await checksumOf(1, { settings: [settings] }));
  assert.match(a, /^[0-9a-f]{64}$/);
});

test("nome do arquivo de backup", () => {
  assert.equal(backupFileName("2026-12-01", "21:40"), "ascend-backup-2026-12-01-2140.json");
});
