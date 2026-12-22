// Backup da Rotina (v6): itens e marcações vão e voltam; backups antigos (v5) entram com a Rotina
// vazia; marcação de item que não está no backup e ids repetidos são recusados.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createBackupFile, readBackupFile } from "../../src/data/backup/backupFile.ts";
import { itemFromInput, nextCheck } from "../../src/domain/routine/routine.ts";
import { defaultSettings } from "../../src/domain/settings/settings.ts";

const T0 = new Date("2026-12-13T12:00:00.000Z");
const item = itemFromInput(
  { name: "Meditar", kind: "habito", period: "semana", times: 3, weekdays: null, dueWeekday: null, dueMonthDay: null, time: null, onceDate: null, attribute: null },
  { id: "r1", order: 0, now: T0 },
);
const check = nextCheck(item, "S2026-12-07", 2, "2026-12-13", T0)!;

async function read(data: Record<string, unknown[]>, schemaVersion = 6) {
  return readBackupFile(JSON.stringify(await createBackupFile({ data: { settings: [defaultSettings(T0)], ...data }, schemaVersion, appVersion: "0.5.0-dev.1", now: T0 })));
}

test("itens e marcações da Rotina fazem ida e volta no backup", async () => {
  const r = await read({ routineItems: [item], routineChecks: [check] });
  assert.ok(r.ok);
  if (!r.ok) return;
  assert.deepEqual(r.backup.data.routineItems, [item]);
  assert.deepEqual(r.backup.data.routineChecks, [check]);
  assert.equal(r.backup.counts.routineItems, 1);
  assert.equal(r.backup.counts.routineChecks, 1);
});

test("backup da v5 (antes da Rotina) continua importável, com a Rotina vazia", async () => {
  const r = await read({}, 5);
  assert.ok(r.ok);
  if (!r.ok) return;
  assert.equal(r.backup.schemaVersion, 12);
  assert.equal(r.backup.sourceSchemaVersion, 5);
  assert.deepEqual(r.backup.data.routineItems, []);
  assert.deepEqual(r.backup.data.routineChecks, []);
});

test("marcação de um item que não está no backup é recusada", async () => {
  const r = await read({ routineItems: [], routineChecks: [check] });
  assert.ok(!r.ok);
  if (r.ok) return;
  assert.match(r.problem.detail ?? r.problem.message, /há marcações de um item da Rotina que não está no backup/);
});

test("ids repetidos e registros inválidos são recusados", async () => {
  const dup = await read({ routineItems: [item, item], routineChecks: [], game: [] });
  assert.ok(!dup.ok);
  const bad = await read({ routineItems: [{ ...item, times: 0 }], routineChecks: [], game: [] });
  assert.ok(!bad.ok);
  const badCheck = await read({ routineItems: [item], routineChecks: [{ ...check, periodKey: "ontem" }] });
  assert.ok(!badCheck.ok);
});
