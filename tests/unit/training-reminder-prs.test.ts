// Treino (14/12/2026): recordes (PR) calculados do histórico, aviso do treino do dia com o anel da semana,
// lembretes na agenda (.ics) e a v8 (aviso nas preferências).
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { createBackupFile, readBackupFile } from "../../src/data/backup/backupFile.ts";
import { trainingCalendar } from "../../src/domain/training/calendar.ts";
import { personalRecords, recordText, sessionRecords, type PersonalRecord } from "../../src/domain/training/prs.ts";
import { isTrainingPrefsRecord } from "../../src/domain/training/records.ts";
import { reminderFor, weekProgress } from "../../src/domain/training/reminder.ts";
import { completeSet, finishSession, updateEntry, type EntryPatch } from "../../src/domain/training/session.ts";
import { defaultTrainingPrefs, type SetPart, type TrainingProgram, type TrainingSession } from "../../src/domain/training/types.ts";
import { defaultSettings } from "../../src/domain/settings/settings.ts";
import { weekOf } from "../../src/domain/time/dates.ts";
import { barraFixa, plusMin, prancha, program, rosca, start, supino, T0, TZ, unwrap } from "./fixtures/training.ts";

type Log = Array<[part: SetPart, patch: EntryPatch]>;

/** Um treino do dia `dayIndex` em `when`: cada lista registra e conclui séries na ordem; termina 1 h depois. */
function workout(p: TrainingProgram, dayIndex: number, when: Date, logs: Record<string, Log[]>, finish = true): TrainingSession {
  let s = start(p, dayIndex, when);
  for (const [exerciseId, sets] of Object.entries(logs)) {
    const e = s.exercises.find((x) => x.exerciseId === exerciseId)!;
    sets.forEach((entries, i) => {
      const set = s.exercises.find((x) => x.key === e.key)!.sets[i]!;
      for (const [part, patch] of entries) s = unwrap(updateEntry(s, e.key, set.id, part, patch, when));
      s = unwrap(completeSet(s, e.key, set.id, when));
    });
  }
  return finish ? unwrap(finishSession(s, plusMin(when, 60), plusMin(when, 60))) : s;
}
const lr = (load: number, reps: number): Log => [["principal", { load, reps }]];
const reps = (n: number): Log => [["principal", { reps: n }]];
const day = (n: number) => new Date(T0.getTime() + n * 86_400_000);
const summary = (r: PersonalRecord) => [r.exerciseName, r.kind, recordText(r)];

describe("recordes (PR)", () => {
  const p = program();

  test("a primeira vez num exercício só vira referência; carga maior é PR de carga", () => {
    const first = workout(p, 0, day(0), { [supino.id]: [lr(40, 10), lr(40, 9)] });
    assert.deepEqual(personalRecords([first]), []);
    const second = workout(p, 0, day(7), { [supino.id]: [lr(42.5, 8), lr(40, 10)] });
    assert.deepEqual(personalRecords([first, second]).map(summary), [["Supino reto", "carga", "42,5 kg × 8 (antes 40 kg)"]]);
  });

  test("mais repetições com a mesma carga é PR de repetições; numa carga nunca feita, não", () => {
    const a = workout(p, 0, day(0), { [supino.id]: [lr(40, 10), lr(42.5, 8)] });
    const b = workout(p, 0, day(7), { [supino.id]: [lr(40, 12), lr(37.5, 15)] });
    assert.deepEqual(personalRecords([a, b]).map(summary), [["Supino reto", "repeticoes", "40 kg × 12 (antes 10)"]]);
    // Repetições em duas cargas já feitas: vale a mais pesada (um aviso por exercício).
    const c = workout(p, 0, day(14), { [supino.id]: [lr(40, 13), lr(42.5, 9)] });
    assert.deepEqual(personalRecords([a, b, c]).filter((r) => r.sessionId === c.id).map(summary), [["Supino reto", "repeticoes", "42,5 kg × 9 (antes 8)"]]);
  });

  test("sem carga conta repetições; por tempo conta segundos; unilateral conta cada lado", () => {
    const a1 = workout(p, 1, day(0), { [barraFixa.id]: [reps(8)] });
    const a2 = workout(p, 1, day(7), { [barraFixa.id]: [reps(10)] });
    assert.deepEqual(personalRecords([a1, a2]).map(summary), [["Barra fixa", "repeticoes", "10 repetições (antes 8)"]]);

    const t1 = workout(p, 0, day(0), { [prancha.id]: [[["principal", { seconds: 30 }]]] });
    const t2 = workout(p, 0, day(7), { [prancha.id]: [[["principal", { seconds: 45 }]]] });
    assert.deepEqual(personalRecords([t1, t2]).map(summary), [["Prancha", "tempo", "45 s (antes 30 s)"]]);

    const u1 = workout(p, 0, day(0), { [rosca.id]: [[["esquerdo", { load: 12, reps: 10 }], ["direito", { load: 14, reps: 8 }]]] });
    const u2 = workout(p, 0, day(7), { [rosca.id]: [[["esquerdo", { load: 12, reps: 10 }], ["direito", { load: 14, reps: 10 }]]] });
    assert.deepEqual(personalRecords([u1, u2]).map(summary), [["Rosca alternada", "repeticoes", "14 kg × 10 (antes 8)"]]);
  });

  test("série concluída sem registro não conta; recordes seguem a ordem dos treinos, não a da lista", () => {
    const a = workout(p, 0, day(0), { [supino.id]: [lr(40, 10)] });
    let b = start(p, 0, day(7));
    const e = b.exercises.find((x) => x.exerciseId === supino.id)!;
    b = unwrap(updateEntry(b, e.key, e.sets[0]!.id, "principal", { load: 60 }, day(7)));
    b = unwrap(completeSet(b, e.key, e.sets[0]!.id, day(7), { semRegistro: true }));
    b = unwrap(finishSession(b, plusMin(day(7), 60), plusMin(day(7), 60)));
    assert.deepEqual(personalRecords([b, a]), [], "60 kg sem repetições não é recorde");
    const c = workout(p, 0, day(14), { [supino.id]: [lr(45, 5)] });
    assert.deepEqual(personalRecords([c, b, a]).map(summary), [["Supino reto", "carga", "45 kg × 5 (antes 40 kg)"]]);
  });

  test("no treino em andamento contam só as séries concluídas", () => {
    const a = workout(p, 0, day(0), { [supino.id]: [lr(40, 10)] });
    let live = start(p, 0, day(7));
    const e = live.exercises.find((x) => x.exerciseId === supino.id)!;
    live = unwrap(updateEntry(live, e.key, e.sets[0]!.id, "principal", { load: 45, reps: 6 }, day(7)));
    assert.deepEqual(sessionRecords([a], live), [], "ainda não concluída");
    live = unwrap(completeSet(live, e.key, e.sets[0]!.id, day(7)));
    assert.deepEqual(sessionRecords([a], live).map(summary), [["Supino reto", "carga", "45 kg × 6 (antes 40 kg)"]]);
    // Treinos depois deste não entram na comparação.
    const later = workout(p, 0, day(14), { [supino.id]: [lr(50, 5)] });
    assert.equal(sessionRecords([a, later], live).length, 1);
  });
});

describe("aviso do treino do dia", () => {
  const p = program(); // A: segunda e quinta; B: terça e sexta → 4 por semana
  const weekKeys = (now: Date) => weekOf(now, 1, TZ).map((d) => d.key);
  const reminder = { enabled: true, time: "14:00", dismissedDay: null };
  const at = (iso: string) => new Date(`${iso}-03:00`);
  const view = (now: Date, extra: Partial<Parameters<typeof reminderFor>[0]> = {}) =>
    reminderFor({ now, timeZone: TZ, reminder, program: p, sessions: [], activeSession: null, weekKeys: weekKeys(now), ...extra });

  test("terça (dia de B) a partir das 14:00, com o anel da semana", () => {
    assert.equal(view(at("2026-12-01T13:59:00")), null);
    const v = view(at("2026-12-01T14:00:00"))!;
    assert.deepEqual([v.todayKey, v.days.map((d) => d.name), v.done, v.planned], ["2026-12-01", ["B — Costas"], 0, 4]);
  });

  test("não aparece: dispensado hoje, desligado, treino feito ou em andamento, dia sem treino, de madrugada", () => {
    const tue = at("2026-12-01T18:00:00");
    assert.equal(view(tue, { reminder: { ...reminder, dismissedDay: "2026-12-01" } }), null);
    assert.notEqual(view(at("2026-12-04T18:00:00"), { reminder: { ...reminder, dismissedDay: "2026-12-01" } }), null, "volta no próximo dia de treino");
    assert.equal(view(tue, { reminder: { ...reminder, enabled: false } }), null);
    const done = workout(p, 1, at("2026-12-01T08:00:00"), { [barraFixa.id]: [reps(8)] });
    assert.equal(view(tue, { sessions: [done] }), null);
    assert.equal(view(tue, { activeSession: start(p, 1, at("2026-12-01T17:00:00")) }), null);
    assert.equal(view(at("2026-12-02T18:00:00")), null, "quarta não tem treino");
    assert.equal(view(at("2026-12-02T01:00:00")), null, "01:00 de quarta ainda é terça, mas antes do horário");
    assert.equal(view(tue, { program: null }), null);
  });

  test("o anel conta os treinos concluídos na semana (qualquer ficha) sobre os planejados da ficha", () => {
    const mon = workout(p, 0, at("2026-12-01T08:00:00"), { [supino.id]: [lr(40, 10)] });
    const monday = { ...mon, dayKey: "2026-11-30" };
    const lastWeek = { ...mon, id: "velho", dayKey: "2026-11-27" };
    assert.deepEqual(weekProgress(weekKeys(at("2026-12-01T14:00:00")), p, [monday, lastWeek]), { done: 1, planned: 4 });
    assert.deepEqual(weekProgress(weekKeys(at("2026-12-01T14:00:00")), null, [monday]), { done: 1, planned: 0 });
  });
});

describe("lembretes na agenda (.ics)", () => {
  const p = program();
  const now = new Date("2026-12-01T10:00:00-03:00"); // terça

  test("um evento semanal por dia da ficha, no horário, com alerta na hora", () => {
    const ics = trainingCalendar(p, "14:00", now, TZ)!;
    assert.ok(ics.startsWith("BEGIN:VCALENDAR\r\n") && ics.endsWith("END:VCALENDAR\r\n"));
    const events = ics.split("BEGIN:VEVENT").slice(1);
    assert.equal(events.length, 2);
    // A (segunda e quinta, 60 min): a primeira vez é quinta, 03/12.
    assert.match(events[0]!, /DTSTART:20261203T140000\r\nDTEND:20261203T150000\r\nRRULE:FREQ=WEEKLY;BYDAY=MO,TH\r\nSUMMARY:Treino: A — Peito/);
    // B (terça e sexta, sem duração → 60 min): hoje mesmo.
    assert.match(events[1]!, /DTSTART:20261201T140000\r\nDTEND:20261201T150000\r\nRRULE:FREQ=WEEKLY;BYDAY=TU,FR/);
    assert.match(events[1]!, /BEGIN:VALARM\r\nACTION:DISPLAY\r\nDESCRIPTION:Treino: B — Costas\r\nTRIGGER:PT0M\r\nEND:VALARM/);
    for (const line of ics.split("\r\n")) assert.ok(new TextEncoder().encode(line).length <= 75, line);
  });

  test("passa da meia-noite, escapa vírgula e ponto e vírgula; sem dias da semana não há agenda", () => {
    const named = { ...p, name: "Treino, força; e mais" };
    const ics = trainingCalendar(named, "23:30", now, TZ)!;
    assert.match(ics, /DTSTART:20261201T233000\r\nDTEND:20261202T003000/);
    assert.match(ics, /DESCRIPTION:Ficha Treino\\, força\\; e mais\. Abra o ASCEND/);
    assert.equal(trainingCalendar({ ...p, days: p.days.map((d) => ({ ...d, weekdays: [] })) }, "14:00", now, TZ), null);
  });
});

describe("v8: aviso nas preferências do treino", () => {
  test("padrão ligado às 14:00; horário inválido é recusado", () => {
    const prefs = defaultTrainingPrefs(T0);
    assert.deepEqual(prefs.reminder, { enabled: true, time: "14:00", dismissedDay: null });
    assert.equal(isTrainingPrefsRecord(prefs), true);
    assert.equal(isTrainingPrefsRecord({ ...prefs, reminder: { ...prefs.reminder, time: "25:00" } }), false);
    assert.equal(isTrainingPrefsRecord({ ...prefs, reminder: { ...prefs.reminder, dismissedDay: "ontem" } }), false);
  });

  test("backup da v7 ganha o aviso ligado às 14:00", async () => {
    const { reminder: _r, ...v7 } = defaultTrainingPrefs(T0);
    const file = await createBackupFile({ data: { settings: [defaultSettings(T0)], trainingPrefs: [v7] }, schemaVersion: 7, appVersion: "0.6.0", now: T0 });
    const r = await readBackupFile(JSON.stringify(file));
    assert.ok(r.ok, r.ok ? "" : (r.problem.detail ?? r.problem.message));
    if (!r.ok) return;
    assert.equal(r.backup.schemaVersion, 14);
    assert.deepEqual((r.backup.data.trainingPrefs as Array<{ reminder: unknown }>)[0]!.reminder, { enabled: true, time: "14:00", dismissedDay: null });
  });
});
