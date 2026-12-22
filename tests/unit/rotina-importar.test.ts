// P8 da auditoria da Etapa 1.1 (já existia antes dela): importar um backup troca a Rotina que está em memória, e uma
// marcação nunca é gravada para uma tarefa que não existe.
import { S, all, fresh, input, mark, named, orphans, rowOf, stored } from "./apoio/jogo-real.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { applyImport } from "../../src/features/backup/backupActions.ts";
import type { AppServices } from "../../src/app/services.ts";
import { exportBackup } from "../../src/data/backup/exportBackup.ts";
import { requestToPromise } from "../../src/data/db/idb.ts";
import { readBackupFile, serializeBackupFile } from "../../src/data/backup/backupFile.ts";

async function backupOf(sv: AppServices) {
  const read = await readBackupFile(serializeBackupFile(await exportBackup(sv.db, { appVersion: "teste", now: new Date() })));
  assert.ok(read.ok);
  return read.backup;
}

test("P8: depois de importar, a Rotina da tela é a do backup e marcar funciona", async () => {
  const other = await fresh();
  await S.createItem(other, input({ name: "Do backup" }));
  await mark(other, "Do backup", 1);
  const backup = await backupOf(other);

  const sv = await fresh();
  await S.createItem(sv, input({ name: "Antiga" }));
  await applyImport(sv, backup, "b.json");
  assert.deepEqual(all().map((i) => i.name), ["Do backup"]);
  assert.equal(rowOf(named("Do backup"))!.count, 1, "a marcação do backup aparece");
  await mark(sv, "Do backup", 0);
  await mark(sv, "Do backup", 1);
  assert.deepEqual(await orphans(sv), []);
});

test("P8: marcar uma tarefa que não existe mais é recusado e não deixa marcação órfã", async () => {
  const sv = await fresh();
  await S.createItem(sv, input({ name: "Ler" }));
  const row = rowOf(named("Ler"))!;
  await sv.routine.deleteItem(row.item.id); // outra aba, ou um backup importado
  await assert.rejects(S.setCount(sv, row, 1));
  assert.deepEqual((await stored(sv)).checks, []);
});

test("P8: uma marcação órfã deixada pela falha antiga não estraga o backup exportado", async () => {
  const sv = await fresh();
  await S.createItem(sv, input({ name: "Ler" }));
  await mark(sv, "Ler", 1);
  const [check] = (await stored(sv)).checks;
  const orphan = { ...check!, id: "sumiu|2026-12-14", itemId: "sumiu" };
  await sv.db.transaction("routineChecks", "readwrite", (tx) => requestToPromise(tx.objectStore("routineChecks").put(orphan)));
  assert.deepEqual((await backupOf(sv)).data.routineChecks, [check]);
});
