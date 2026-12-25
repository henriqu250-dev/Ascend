// Treino livre (25/12/2026, docs/treino-livre.md): treino fora da ficha que vale como o treino do dia, sem mexer nela.
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { trainingCrossCheck } from "../../src/data/backup/trainingValidators.ts";
import type { BackupData } from "../../src/data/db/schema.ts";
import { activitiesOf } from "../../src/domain/game/eventos.ts";
import { daysToFreeze, type FrozenDay } from "../../src/domain/game/days.ts";
import { attributeStates } from "../../src/domain/game/attributes.ts";
import { simulate } from "../../src/domain/game/engine.ts";
import { buildLedger, type GameSources } from "../../src/domain/game/ledger.ts";
import { addDays, type DayKey } from "../../src/domain/time/dates.ts";
import { lastPerformance } from "../../src/domain/training/history.ts";
import { sessionRecords } from "../../src/domain/training/prs.ts";
import { isProgramRecord, isSessionRecord } from "../../src/domain/training/records.ts";
import { reminderFor } from "../../src/domain/training/reminder.ts";
import { nextProgramDay, todayStatus } from "../../src/domain/training/schedule.ts";
import { addFreeExercises, completeSet, finishSession, isFreeSession, removeFreeExercise, startFreeSession, updateEntry } from "../../src/domain/training/session.ts";
import { defaultTrainingPrefs, LIMITS, type ExerciseInfo, type TrainingProgram, type TrainingSession } from "../../src/domain/training/types.ts";
import { barraFixa, crucifixo, customs, info, newId, plusMin, prancha, program, start, supino, TZ, unwrap } from "./fixtures/training.ts";

const MON = "2026-11-30";
const at = (day: DayKey, time = "10:00:00") => new Date(`${day}T${time}-03:00`);
const defaults = defaultTrainingPrefs(at(MON)).defaults;
const infos = (...list: { id: string }[]) => list.map((e) => info(e.id) as ExerciseInfo);

const begin = (now: Date, ...list: { id: string }[]) => unwrap(startFreeSession({ exercises: infos(...(list.length ? list : [supino])), defaults, now, timeZone: TZ, newId }));
/** Faz a primeira série do primeiro exercício (carga × repetições). */
function oneSet(s: TrainingSession, now: Date, load = 20, reps = 20): TrainingSession {
  const e = s.exercises[0]!;
  const filled = unwrap(updateEntry(s, e.key, e.sets[0]!.id, "principal", { load, reps }, now));
  return unwrap(completeSet(filled, e.key, e.sets[0]!.id, now));
}
const free = (day: DayKey, time = "10:00:00", load?: number) => {
  const t = at(day, time);
  return unwrap(finishSession(oneSet(begin(t), t, load), plusMin(t, 50), plusMin(t, 50)));
};
/** Ficha do dono: segunda Push, terça Pull, quarta Legs, sexta Upper, sábado Lower. */
const week: TrainingProgram = (() => {
  const p = program();
  return { ...p, days: ["Push", "Pull", "Legs", "Upper", "Lower"].map((name, i) => ({ ...p.days[0]!, id: `dia-${i}`, exercises: p.days[0]!.exercises.map((e) => ({ ...e, id: `${e.id}-${i}` })), name, weekdays: [[1, 2, 3, 5, 6][i]!] })) };
})();
const official = (index: number, day: DayKey, time = "10:00:00") => {
  const t = at(day, time);
  return unwrap(finishSession(start(week, index, t), plusMin(t, 50), plusMin(t, 50)));
};
const src = (today: DayKey, sessions: TrainingSession[], over: Partial<GameSources> = {}): GameSources => ({
  startDay: MON, today, timeZone: TZ, weekStartsOn: 1, routineItems: [], routineChecks: [], program: week, sessions, planMeals: [], activeDietId: null, dayMeals: [], nutritionDays: [], ...over,
});
const xpBy = (s: GameSources) => Object.fromEntries(buildLedger(s).map((d) => [d.dayKey, d.awards.reduce((n, a) => n + a.xp, 0)]));

describe("montar e finalizar", () => {
  test("começa com os exercícios escolhidos, no padrão das preferências, sem ficha, sem dia e sem meta inventada", () => {
    const s = begin(at(MON), supino, barraFixa, prancha);
    assert.ok(isSessionRecord(s) && isFreeSession(s));
    assert.deepEqual([s.programId, s.dayId, s.programName, s.dayName, s.dayKey, s.status], [null, null, "Fora da ficha", "Treino livre", MON, "em-andamento"]);
    assert.deepEqual(s.exercises.map((e) => [e.exerciseId, e.measure, e.technique, e.sets.length, e.restSec, e.pairedWithNext]), [
      [supino.id, "carga-reps", "normal", defaults.sets, defaults.restSec, false],
      [barraFixa.id, "reps", "normal", defaults.sets, defaults.restSec, false],
      [prancha.id, "tempo", "normal", defaults.sets, defaults.restSec, false],
    ]);
    assert.ok(s.exercises.every((e) => e.planned.every((p) => p.target === null && p.load === null) && e.sets.every((x) => !x.done && x.entries.every((v) => v.load === null && v.reps === null && v.seconds === null))));
    assert.equal(isFreeSession(start(week, 0, at(MON))), false);
    assert.equal(isFreeSession({ ...start(week, 0, at(MON)), programId: null, dayId: null }), false, "treino de uma ficha excluída não vira livre");
  });

  test("sem exercício, ou com exercícios demais, não começa", () => {
    const base = { defaults, now: at(MON), timeZone: TZ, newId };
    assert.equal(startFreeSession({ ...base, exercises: [] }).ok, false);
    assert.equal(startFreeSession({ ...base, exercises: Array.from({ length: LIMITS.dayExercisesMax + 1 }, () => infos(supino)[0]!) }).ok, false);
  });

  test("adicionar e remover no meio do treino mantém as séries feitas e o registro válido; o último não sai", () => {
    const t = at(MON);
    let s = oneSet(begin(t), t);
    s = unwrap(addFreeExercises(s, infos(crucifixo, barraFixa), defaults, t, newId));
    assert.ok(isSessionRecord(s));
    assert.deepEqual(s.exerciseIds, [supino.id, crucifixo.id, barraFixa.id]);
    assert.equal(s.exercises[0]!.sets[0]!.done, true);
    s = { ...s, current: 2 };
    s = unwrap(removeFreeExercise(s, s.exercises[2]!.key, t));
    assert.ok(isSessionRecord(s), "o exercício atual continua dentro da lista");
    s = unwrap(removeFreeExercise(s, s.exercises[1]!.key, t));
    assert.deepEqual(s.exerciseIds, [supino.id]);
    assert.equal(removeFreeExercise(s, s.exercises[0]!.key, t).ok, false);
    assert.equal(removeFreeExercise(s, "nada", t).ok, false);
    assert.equal(addFreeExercises(s, Array.from({ length: LIMITS.dayExercisesMax }, () => infos(supino)[0]!), defaults, t, newId).ok, false, "passa do limite");
  });

  test("treino da ficha e treino já finalizado não ganham nem perdem exercícios por aqui", () => {
    const t = at(MON);
    for (const s of [start(week, 0, t), free(MON)]) {
      assert.equal(addFreeExercises(s, infos(crucifixo), defaults, t, newId).ok, false);
      assert.equal(removeFreeExercise(s, s.exercises[0]!.key, t).ok, false);
    }
  });

  test("só finaliza com ao menos uma série feita; o treino da ficha continua como era", () => {
    const t = at(MON);
    const s = begin(t);
    const r = finishSession(s, plusMin(t, 5), plusMin(t, 5));
    assert.ok(!r.ok && /ao menos uma série/.test(r.errors.session!));
    const done = free(MON);
    assert.ok(isSessionRecord(done));
    assert.deepEqual([done.status, done.durationSec], ["concluida", 50 * 60]);
    assert.equal(finishSession(start(week, 0, t), plusMin(t, 5), plusMin(t, 5)).ok, true);
  });
});

describe("vale como o treino do dia, sem mexer na ficha", () => {
  const status = (today: DayKey, sessions: TrainingSession[], p: TrainingProgram | null = week) => todayStatus({ todayKey: today, activeSession: null, program: p, sessions });

  test("dia com treino programado, dia de descanso e sem ficha: o dia fica concluído", () => {
    const thu = addDays(MON, 3);
    assert.equal(status(MON, []).kind, "planejado");
    assert.equal(status(MON, [free(MON)]).kind, "concluido");
    assert.equal(status(thu, []).kind, "proximo");
    assert.equal(status(thu, [free(thu)]).kind, "concluido");
    assert.equal(status(thu, [free(thu)], null).kind, "concluido");
  });

  test("a ficha não muda, o próximo treino dela é o mesmo e o livre não vira 'anterior' dela", () => {
    const before = structuredClone(week);
    const push = official(0, MON);
    const s = free(addDays(MON, 1));
    assert.deepEqual(week, before);
    assert.equal(nextProgramDay(week, [push])?.name, "Pull");
    assert.equal(nextProgramDay(week, [push, s])?.name, "Pull");
    assert.equal(lastPerformance([s], { exerciseId: supino.id, programId: week.id, dayId: week.days[0]!.id, occurrence: 0 }), undefined);
  });

  test("o aviso do treino do dia some", () => {
    const now = at(MON, "15:00:00");
    const input = { now, timeZone: TZ, reminder: defaultTrainingPrefs(now).reminder, program: week, activeSession: null, weekKeys: Array.from({ length: 7 }, (_, i) => addDays(MON, i)) };
    assert.ok(reminderFor({ ...input, sessions: [] }));
    assert.equal(reminderFor({ ...input, sessions: [free(MON)] }), null);
  });

  test("virada às 04:00: o que começa às 03:59 é do dia anterior, mesmo acabando depois; às 04:00, do dia novo", () => {
    const tue = addDays(MON, 1);
    const late = free(tue, "03:59:00");
    const early = free(tue, "04:00:00");
    assert.deepEqual([late.dayKey, early.dayKey], [MON, tue]);
    assert.equal(status(tue, [late]).kind, "planejado", "a terça continua esperando o treino dela");
    assert.deepEqual(xpBy(src(tue, [late, early])), { [MON]: 20, [tue]: 20 });
  });

  test("recorde num treino livre conta; o backup aceita o treino", () => {
    const old = free(MON, "10:00:00", 20);
    const s = free(addDays(MON, 1), "10:00:00", 25);
    assert.deepEqual(sessionRecords([old, s], s).map((r) => [r.kind, r.load, r.previous]), [["carga", 25, 20]]);
    const data = { customExercises: customs, exercisePrefs: [], trainingPrograms: [week], trainingPrefs: [], trainingSessions: [old, s] } as unknown as BackupData;
    assert.ok(isProgramRecord(week));
    assert.equal(trainingCrossCheck(data, new Set()), null);
  });
});

describe("XP e progressão", () => {
  test("no dia programado: 20 XP de Força, o inimigo do treino cai e o nível anda como com a ficha", () => {
    const a = src(MON, [free(MON)]);
    const b = src(MON, [official(0, MON)]);
    assert.deepEqual(xpBy(a), { [MON]: 20 });
    assert.deepEqual(buildLedger(a)[0]!.wave.map((t) => [t.name, t.status]), [["Push", "feito"]]);
    assert.deepEqual(attributeStates(buildLedger(a)).find((x) => x.id === "forca")?.total, 20);
    const pick = (s: GameSources) => { const g = simulate(buildLedger(s)); return [g.level, g.xp, g.coinsEarned]; };
    assert.deepEqual(pick(a), pick(b));
  });

  test("dois treinos no mesmo dia, um deles livre: um só rende, em qualquer ordem", () => {
    const cases: TrainingSession[][] = [
      [free(MON, "08:00:00"), free(MON, "18:00:00")],
      [official(0, MON, "08:00:00"), free(MON, "18:00:00")],
      [free(MON, "08:00:00"), official(0, MON, "18:00:00")],
      [free(MON, "08:00:00"), official(0, MON, "12:00:00"), free(MON, "18:00:00")],
    ];
    for (const sessions of cases) {
      for (const list of [sessions, [...sessions].reverse()]) {
        const s = src(MON, list);
        const [day] = buildLedger(s);
        assert.deepEqual([xpBy(s)[MON], day!.bonusXp, day!.forca], [20, 0, 3]);
        assert.deepEqual(day!.awards.map((a) => a.key), [`treino:${sessions[0]!.id}`], "rende o primeiro que terminou");
        assert.equal(activitiesOf(buildLedger(s), s).length, 1, "uma luta só");
      }
    }
  });

  test("um segundo treino livre nunca tira o que os treinos da ficha já renderam", () => {
    const two = [official(0, MON, "08:00:00"), official(1, MON, "12:00:00")];
    assert.equal(xpBy(src(MON, two))[MON], 40, "dois da ficha no mesmo dia: regra que já existia");
    assert.equal(xpBy(src(MON, [...two, free(MON, "18:00:00")]))[MON], 40);
  });

  test("recorde num treino livre que rende fortalece a espada como o da ficha", () => {
    const tue = addDays(MON, 1);
    const sword = (s: TrainingSession) => buildLedger(src(tue, [free(MON, "10:00:00", 20), s])).find((d) => d.dayKey === tue)!.sword;
    const t = at(tue);
    const same = start(week, 1, t);
    const byFicha = unwrap(finishSession(oneSet(same, t, 30), plusMin(t, 50), plusMin(t, 50)));
    assert.ok(sword(free(tue, "10:00:00", 30)) > 0);
    assert.equal(sword(free(tue, "10:00:00", 30)), sword(byFicha));
    assert.equal(sword(free(tue, "10:00:00", 20)), 0, "sem recorde, nada");
  });

  test("no descanso rende até a meta da semana; passando dela, só conta como feito; sem ficha ativa, sem XP", () => {
    const d = (i: number) => addDays(MON, i);
    const until = [official(0, MON), official(1, d(1)), official(2, d(2))];
    assert.equal(xpBy(src(d(3), [...until, free(d(3))]))[d(3)], 20);
    assert.equal(xpBy(src(d(6), [...until, official(3, d(4)), official(4, d(5)), free(d(6))]))[d(6)], 0);
    assert.deepEqual(xpBy(src(MON, [free(MON)], { program: null })), { [MON]: 0 });
  });

  test("dia já fechado: um segundo treino que chega depois não soma, e o que rendeu continua rendendo", () => {
    const tue = addDays(MON, 1);
    const first = official(0, MON, "20:00:00");
    const days = buildLedger(src(tue, [first]));
    const frozen: FrozenDay[] = daysToFreeze(days, [], at(tue, "05:00:00")).map((c) => c.next);
    assert.equal(frozen.length, 1);
    const late = free(tue, "03:30:00");
    assert.equal(late.dayKey, MON);
    assert.equal(xpBy(src(tue, [first, late], { frozen }))[MON], 20);
    // O livre rendeu e o dia fechou: o da ficha que termina depois também não soma.
    const mine = free(MON);
    const closed = daysToFreeze(buildLedger(src(tue, [mine])), [], at(tue, "05:00:00")).map((c) => c.next);
    assert.equal(xpBy(src(tue, [mine, official(0, tue, "03:30:00")], { frozen: closed }))[MON], 20);
  });
});
