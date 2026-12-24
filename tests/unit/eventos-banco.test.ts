// Etapa 7, fase 2: o registro de eventos no banco (v14) e no backup. Repositório real, com o banco em memória.
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { fresh, services } from "./apoio/jogo-real.ts";
import { reconcile, type ActivityDone, type GameEvent } from "../../src/domain/game/eventos.ts";
import { BACKUP_STORES } from "../../src/data/db/schema.ts";
import { MIGRATIONS, upgradeBackupData } from "../../src/data/db/migrations.ts";
import { createBackupFile, readBackupFile, serializeBackupFile } from "../../src/data/backup/backupFile.ts";
import { exportBackup } from "../../src/data/backup/exportBackup.ts";
import { restoreBackup } from "../../src/data/backup/restoreBackup.ts";
import { requestToPromise } from "../../src/data/db/idb.ts";

const NOW = new Date("2026-12-14T15:00:00.000Z");
const done = (id: string, dayKey = "2026-12-14", o: Partial<ActivityDone> = {}): ActivityDone => ({ id: `rotina:${id}|${dayKey}`, category: "habito", origin: "rotina", name: id, dayKey, at: `${dayKey}T14:00:00.000Z`, foe: `rotina:${id}`, wave: true, xp: 10, ...o });
const event = (id: string, o: Partial<GameEvent> = {}): GameEvent => ({ ...reconcile([], new Set(), [done(id)], "2026-12-14", NOW)[0]!, ...o });
const states = (l: readonly GameEvent[]) => Object.fromEntries(l.map((e) => [e.name, e.state]));

describe("registro no banco", () => {
  test("conferir grava só o que falta; repetir devolve o mesmo sem gravar de novo", async () => {
    const sv = await services();
    const list = [done("Ler"), done("Correr", "2026-12-13")];
    const first = await sv.gameEvents.sync(list, "2026-12-14", NOW);
    assert.deepEqual(states(first), { Ler: "pendente" }, "devolve os de hoje");
    const saved = await sv.gameEvents.load();
    assert.deepEqual(states(saved), { Ler: "pendente", Correr: "encerrado" });
    for (let i = 1; i <= 3; i++) assert.deepEqual(await sv.gameEvents.sync(list, "2026-12-14", new Date(NOW.getTime() + i * 60_000)), first);
    assert.deepEqual(await sv.gameEvents.load(), saved, "nem a data de alteração muda");
  });

  test("duas abas conferindo e apresentando ao mesmo tempo: um evento de cada, apresentado uma vez", async () => {
    const sv = await services();
    const list = [done("Ler"), done("Água"), done("Correr")];
    await Promise.all(Array.from({ length: 5 }, () => sv.gameEvents.sync(list, "2026-12-14", NOW)));
    const id = list[0]!.id;
    await Promise.all([sv.gameEvents.present([id, id], NOW), sv.gameEvents.present([id], new Date(NOW.getTime() + 5000)), sv.gameEvents.sync(list, "2026-12-14", NOW)]);
    const all = await sv.gameEvents.load();
    assert.equal(all.length, 3);
    assert.deepEqual(states(all), { Ler: "apresentado", Água: "pendente", Correr: "pendente" });
    assert.equal(all.find((e) => e.id === id)!.shownAt, NOW.toISOString(), "vale a primeira vez");
  });

  test("falha no meio da gravação: nada fica pela metade, e a próxima vez completa", async () => {
    const sv = await services();
    const broken = [done("Ler"), done("Ruim", "2026-12-14", { name: "" })];
    await assert.rejects(sv.gameEvents.sync(broken, "2026-12-14", NOW), /inválido/);
    assert.deepEqual(await sv.gameEvents.load(), [], "nem o que era válido entrou");
    await sv.gameEvents.sync([done("Ler")], "2026-12-14", NOW);
    assert.equal((await sv.gameEvents.load()).length, 1);
  });

  test("um pendente esquecido há meses é encerrado; um identificador que não existe é ignorado", async () => {
    const sv = await services();
    await sv.gameEvents.sync([done("Ler")], "2026-12-14", NOW);
    assert.deepEqual(await sv.gameEvents.sync([done("Ler")], "2027-04-01", NOW), []);
    assert.deepEqual(states(await sv.gameEvents.load()), { Ler: "encerrado" });
    await sv.gameEvents.present(["rotina:nada|2026-12-14", done("Ler").id], NOW);
    assert.deepEqual(states(await sv.gameEvents.load()), { Ler: "encerrado" });
  });
});

describe("backup", () => {
  const make = (data: Record<string, unknown[]>, schemaVersion = 14) => createBackupFile({ data, schemaVersion, appVersion: "teste", now: NOW });

  test("os eventos vão no arquivo e voltam iguais; o que o aparelho tinha é trocado", async () => {
    const sv = await fresh();
    assert.ok((BACKUP_STORES as readonly string[]).includes("gameEvents"));
    await sv.gameEvents.sync([done("Ler"), done("Correr", "2026-12-13")], "2026-12-14", NOW);
    await sv.gameEvents.present([done("Ler").id], NOW);
    const kept = await sv.gameEvents.load();
    const file = await exportBackup(sv.db, { appVersion: "teste", now: NOW });
    assert.deepEqual([file.schemaVersion, file.counts.gameEvents], [14, 2]);
    const read = await readBackupFile(serializeBackupFile(file));
    assert.ok(read.ok);
    const other = await fresh();
    await other.gameEvents.sync([done("Outra")], "2026-12-14", NOW);
    await restoreBackup(other.db, read.backup);
    assert.deepEqual(await other.gameEvents.load(), kept);
  });

  test("backups das versões 10 a 13 continuam entrando, com o registro vazio e o resto intacto", async () => {
    const sv = await fresh();
    const file = await exportBackup(sv.db, { appVersion: "teste", now: NOW });
    const opened = await readBackupFile(serializeBackupFile(file));
    assert.ok(opened.ok);
    const full = opened.backup.data;
    for (const v of [10, 11, 12, 13]) {
      const { gameEvents: _, ...data } = full;
      const read = await readBackupFile(serializeBackupFile(await make(data, v)));
      assert.ok(read.ok, `v${v}`);
      assert.deepEqual([read.backup.schemaVersion, read.backup.sourceSchemaVersion, read.backup.data.gameEvents ?? []], [14, v, []]);
      const start = (d: Record<string, unknown[]>) => (d.game as Array<{ startDay: string }>).map((g) => g.startDay);
      assert.deepEqual(start(read.backup.data), start(full));
      await restoreBackup(sv.db, read.backup);
      assert.deepEqual(await sv.gameEvents.load(), []);
    }
  });

  test("arquivo com evento inválido ou repetido é recusado, sem gravar nada", async () => {
    const e = event("Ler");
    for (const bad of [[{ ...e, state: "novo" }], [{ ...e, id: "treino:x" }], [e, e]]) {
      const read = await readBackupFile(serializeBackupFile(await make({ gameEvents: bad })));
      assert.equal(read.ok, false);
    }
  });

  test("backup novo não abre numa versão anterior do app: ela avisa, e não grava", async () => {
    const file = await make({ gameEvents: [event("Ler")] }, MIGRATIONS.length + 1);
    const read = await readBackupFile(serializeBackupFile(file));
    assert.equal(read.ok, false);
    if (!read.ok) assert.equal(read.problem.code, "newer-schema");
  });

  test("a passagem da versão 13 para a 14 não mexe em nenhum dado do backup", () => {
    const data = { routineItems: [{ id: "r1" }], game: [{ id: "game" }], missions: [{ id: "m" }] };
    assert.deepEqual(upgradeBackupData(structuredClone(data), 13), data);
  });
});

test("um registro estragado no banco é ignorado na leitura e não derruba a conferência", async () => {
  const sv = await services();
  const bad = { id: done("Ler").id, dayKey: "2026-12-14", state: "pendente" };
  await sv.db.transaction("gameEvents", "readwrite", (tx) => requestToPromise(tx.objectStore("gameEvents").put(bad)));
  assert.deepEqual(await sv.gameEvents.load(), []);
  assert.deepEqual(await sv.gameEvents.sync([done("Ler")], "2026-12-14", NOW).then(states), { Ler: "pendente" }, "a atividade de hoje refaz o registro");
});

test("um evento estragado no banco não impede o backup de ser restaurado: ele fica de fora, e o resto vai", async () => {
  const sv = await fresh();
  await sv.gameEvents.sync([done("Ler")], "2026-12-14", NOW);
  const bad = { id: "rotina:velha|2026-10-01", dayKey: "2026-10-01", state: "encerrado" };
  await sv.db.transaction("gameEvents", "readwrite", (tx) => requestToPromise(tx.objectStore("gameEvents").put(bad)));
  const file = await exportBackup(sv.db, { appVersion: "teste", now: NOW });
  assert.equal(file.counts.gameEvents, 1);
  const read = await readBackupFile(serializeBackupFile(file));
  assert.ok(read.ok, JSON.stringify(read));
  assert.equal(read.backup.data.gameEvents!.length, 1);
});
