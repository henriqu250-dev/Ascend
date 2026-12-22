// Banco v11: backups da v10 entram com os campos novos vazios; os da v11 levam os dias gravados.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createBackupFile, readBackupFile } from "../../src/data/backup/backupFile.ts";
import { daysToFreeze } from "../../src/domain/game/days.ts";
import { buildLedger } from "../../src/domain/game/ledger.ts";
import { newGameRecord, withCurve } from "../../src/domain/game/record.ts";
import { itemFromInput, nextCheck } from "../../src/domain/routine/routine.ts";
import { defaultSettings } from "../../src/domain/settings/settings.ts";

const NOW = new Date("2026-12-18T15:00:00.000Z");
const item = itemFromInput({ name: "Ler", kind: "habito", period: "dia", times: 1, weekdays: null, dueWeekday: null, dueMonthDay: null, time: null, onceDate: null, attribute: "sabedoria" }, { id: "r1", order: 0, now: new Date("2026-12-15T12:00:00.000Z") });
const check = nextCheck(item, "2026-12-16", 1, "2026-12-16", NOW)!;
const read = async (data: Record<string, unknown[]>, schemaVersion: number) => readBackupFile(JSON.stringify(await createBackupFile({ data: { settings: [defaultSettings(NOW)], ...data }, schemaVersion, appVersion: "0.6.0", now: NOW })));

test("backup da v10: item sem atributo, curva por começar, nenhum dia gravado; o resto igual", async () => {
  const { attribute: _a, activity: _i, ...oldItem } = item;
  const { curveFrom: _c, ...oldGame } = { ...newGameRecord("2026-12-15", NOW), pets: [{ id: "raposa" as const, price: 3, day: "2026-12-16" }], companion: "raposa" as const };
  const r = await read({ routineItems: [oldItem], routineChecks: [check], game: [oldGame] }, 10);
  assert.ok(r.ok, JSON.stringify(r));
  if (!r.ok) return;
  assert.deepEqual(r.backup.data.routineItems, [{ ...oldItem, attribute: null, activity: item.id }]);
  assert.deepEqual(r.backup.data.game, [{ ...oldGame, curveFrom: null }]);
  assert.deepEqual([r.backup.data.gameDays, r.backup.data.routineChecks, r.backup.schemaVersion, r.backup.sourceSchemaVersion], [[], [check], 12, 10]);
});

test("ida e volta da v11 com os dias gravados; dia repetido ou quebrado é recusado", async () => {
  const days = buildLedger({ startDay: "2026-12-15", today: "2026-12-18", timeZone: "America/Sao_Paulo", weekStartsOn: 1, routineItems: [item], routineChecks: [check], program: null, sessions: [], planMeals: [], activeDietId: null, dayMeals: [], nutritionDays: [] });
  const gameDays = daysToFreeze(days, [], NOW).map((c) => c.next);
  assert.equal(gameDays.length, 3);
  const r = await read({ routineItems: [item], routineChecks: [check], game: [newGameRecord("2026-12-15", NOW)], gameDays }, 11);
  assert.ok(r.ok && JSON.stringify(r.backup.data.gameDays) === JSON.stringify(gameDays));
  assert.equal((await read({ gameDays: [gameDays[0]!, gameDays[0]!] }, 11)).ok, false);
  assert.equal((await read({ gameDays: [{ ...gameDays[0]!, awards: "x" }] }, 11)).ok, false);
});

test("curva: jogo novo já começa nela; quem veio de antes começa amanhã, uma vez só", () => {
  assert.equal(newGameRecord("2026-12-21", NOW).curveFrom, "2026-12-21");
  const old = { ...newGameRecord("2026-12-15", NOW), curveFrom: null };
  const set = withCurve(old, "2026-12-21", NOW);
  assert.equal(set.curveFrom, "2026-12-22");
  assert.equal(withCurve(set, "2026-12-01", NOW), set, "relógio para trás não puxa a curva");
  assert.equal(withCurve(set, "2027-01-10", NOW), set);
});

test("v12: backup da v11 ganha a identidade de atividade; ida e volta com o diário; registro quebrado ou repetido é recusado", async () => {
  const { activity: _i, ...oldItem } = item;
  const old = await read({ routineItems: [oldItem], routineChecks: [check], game: [newGameRecord("2026-12-15", NOW)] }, 11);
  assert.ok(old.ok, JSON.stringify(old));
  if (old.ok) assert.deepEqual([old.backup.data.routineItems, old.backup.data.gameJournal, old.backup.schemaVersion], [[{ ...oldItem, activity: "r1" }], [], 12]);

  const day = { id: "dia:2026-12-18", kind: "dia", dayKey: "2026-12-18", changes: [{ activity: "r1", duty: { itemId: "r1", name: "Ler", times: 1 }, award: { key: "rotina:r1|2026-12-18", attribute: "sabedoria", xp: 10, checkId: "r1|2026-12-18", count: 1, task: { key: "rotina:r1", area: "rotina", name: "Ler", status: "feito", xp: 10 } } }] };
  const gone = { id: "atividade:velha", kind: "atividade", activity: "velha", names: ["faxina"], deletedOn: "2026-12-17" };
  const linked = { ...item, id: "r2", activity: "velha" };
  const r = await read({ routineItems: [item, linked], gameJournal: [day, gone] }, 12);
  assert.ok(r.ok && JSON.stringify(r.backup.data.gameJournal) === JSON.stringify([day, gone]) && (r.backup.data.routineItems as { activity: string }[])[1]!.activity === "velha");
  for (const bad of [[day, day], [{ ...day, id: "dia:2026-12-17" }], [{ ...day, changes: [day.changes[0], day.changes[0]] }], [{ ...day, changes: [{ ...day.changes[0], award: { ...day.changes[0]!.award, xp: -5 } }] }], [{ ...gone, names: [] }], [{ ...gone, kind: "outro" }]])
    assert.equal((await read({ gameJournal: bad }, 12)).ok, false, JSON.stringify(bad).slice(0, 80));
});
