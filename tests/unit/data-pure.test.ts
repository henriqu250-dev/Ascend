// Partes puras da camada de dados (sem IndexedDB): migrações de backup, erros, armazenamento, formatação.
import { test } from "node:test";
import assert from "node:assert/strict";
import { assertMigrationsValid, LATEST_VERSION, MIGRATIONS, upgradeBackupData, type Migration } from "../../src/data/db/migrations.ts";
import { DbError, describeDbError, toDbError } from "../../src/data/db/errors.ts";
import { readStorageStatus, requestPersistentStorage } from "../../src/data/storage/storageStatus.ts";
import { formatBytes, plural } from "../../src/domain/shared/format.ts";

test("migrações começam em 1, são contíguas e a última define a versão atual", () => {
  assert.doesNotThrow(() => assertMigrationsValid(MIGRATIONS));
  assert.equal(LATEST_VERSION, MIGRATIONS.length);
  assert.equal(LATEST_VERSION, 14);
  const broken = [MIGRATIONS[0], { ...MIGRATIONS[1], version: 3 }] as Migration[];
  assert.throws(() => assertMigrationsValid(broken), /fora de ordem/);
});

test("backup v1 é levado à v2: ajustes ganham início da semana", () => {
  const v1 = { settings: [{ id: "app", displayName: "Ana", updatedAt: "2026-12-01T10:00:00.000Z" }] };
  const v2 = upgradeBackupData(v1, 1);
  assert.deepEqual(v2.settings, [{ id: "app", displayName: "Ana", updatedAt: "2026-12-01T10:00:00.000Z", weekStartsOn: 1 }]);
  // não altera o objeto original
  assert.equal("weekStartsOn" in (v1.settings[0] as object), false);
});

test("migração v2 preserva um início de semana válido já existente", () => {
  const out = upgradeBackupData({ settings: [{ id: "app", displayName: "", weekStartsOn: 0, updatedAt: "x" }] }, 1);
  assert.equal((out.settings?.[0] as { weekStartsOn: number }).weekStartsOn, 0);
});

test("backup já na versão atual não é alterado", () => {
  const data = { settings: [{ id: "app" }] };
  assert.deepEqual(upgradeBackupData(data, LATEST_VERSION), data);
});

test("erros do IndexedDB viram códigos estáveis com mensagem em português", () => {
  assert.equal(toDbError(new DOMException("x", "QuotaExceededError"), "transaction-failed").code, "quota");
  assert.equal(toDbError(new DOMException("x", "VersionError"), "open-failed").code, "version-too-new");
  assert.equal(toDbError(new Error("boom"), "open-failed").code, "open-failed");
  const original = new DbError("blocked", "b");
  assert.equal(toDbError(original, "open-failed"), original);
  for (const code of ["unavailable", "blocked", "version-too-new", "migration-failed", "quota", "open-failed", "transaction-failed", "closed"] as const) {
    const d = describeDbError(new DbError(code, ""));
    assert.ok(d.title.length > 0 && d.detail.length > 0, code);
  }
});

test("estado do armazenamento com a API completa", async () => {
  const s = await readStorageStatus({
    persisted: async () => true,
    persist: async () => true,
    estimate: async () => ({ usage: 2048, quota: 1_000_000 }),
  });
  assert.deepEqual(s, { supported: true, persisted: true, usage: 2048, quota: 1_000_000 });
});

test("estado do armazenamento sem suporte ou com falhas", async () => {
  assert.deepEqual(await readStorageStatus(undefined), { supported: false, persisted: null, usage: null, quota: null });
  const failing = await readStorageStatus({
    persisted: async () => {
      throw new Error("x");
    },
    persist: async () => false,
    estimate: async () => {
      throw new Error("y");
    },
  });
  assert.deepEqual(failing, { supported: true, persisted: null, usage: null, quota: null });
});

test("pedido de armazenamento persistente", async () => {
  assert.equal(await requestPersistentStorage(undefined), null);
  let asked = 0;
  assert.equal(await requestPersistentStorage({ persisted: async () => true, persist: async () => (asked++, true) }), true);
  assert.equal(asked, 0, "não pede de novo se já é persistente");
  assert.equal(await requestPersistentStorage({ persisted: async () => false, persist: async () => false }), false);
  assert.equal(
    await requestPersistentStorage({
      persist: async () => {
        throw new Error("negado");
      },
    }),
    false,
  );
});

test("formatação de tamanhos e plurais em pt-BR", () => {
  assert.equal(formatBytes(512), "512 B");
  assert.equal(formatBytes(1536), "1,5 KB");
  assert.equal(formatBytes(5 * 1024 * 1024), "5 MB");
  assert.equal(formatBytes(-1), "—");
  assert.equal(plural(1, "registro", "registros"), "1 registro");
  assert.equal(plural(1200, "registro", "registros"), "1.200 registros");
});
