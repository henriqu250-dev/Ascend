// Etapa 1 — integridade dos registros (aprovada em 11/12/2026): série registrada × sem registro,
// confirmação ao concluir vazia, sugestão de carga só do registro equivalente (mesma ficha, mesmo dia,
// mesma ocorrência), métricas só com séries registradas e compatibilidade com backups antigos.
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { createBackupFile, readBackupFile } from "../../src/data/backup/backupFile.ts";
import { defaultSettings } from "../../src/domain/settings/settings.ts";
import { exerciseHistory, exerciseStats, bestEstimate, lastPerformance, occurrenceOf, sessionSummary, type EquivalenceKey } from "../../src/domain/training/history.ts";
import { addDay, addExercises, createProgram } from "../../src/domain/training/program.ts";
import {
  addSet,
  completeSet,
  finishSession,
  isEntryRecorded,
  isRecordedSet,
  isUnrecordedSet,
  missingValues,
  startSession,
  uncompleteSet,
  updateEntry,
} from "../../src/domain/training/session.ts";
import { isSessionRecord } from "../../src/domain/training/records.ts";
import { defaultTrainingPrefs, type SessionExercise, type SessionSet, type TrainingProgram, type TrainingSession } from "../../src/domain/training/types.ts";
import { config, customs, info, newId, plusMin, prancha, rosca, supino, T0, TZ, unwrap } from "./fixtures/training.ts";

const set = (entries: SessionSet["entries"], done = true, warmup = false): SessionSet => ({ id: newId(), warmup, technique: null, done, doneAt: done ? T0.toISOString() : null, note: "", entries });
const entry = (load: number | null, reps: number | null, seconds: number | null = null, part: "principal" | "esquerdo" | "direito" = "principal") => ({ part, load, reps, seconds, restBeforeSec: null });

/**
 * Ficha "Saiyan" de teste: Pull (rosca, supino) e Upper (supino, rosca, supino de novo), mais
 * "Outra" ficha com a mesma rosca. Supino aparece duas vezes no Upper para testar a ocorrência.
 */
function programs(): { saiyan: TrainingProgram; outra: TrainingProgram } {
  let saiyan = unwrap(createProgram({ name: "Saiyan Project", description: "" }, T0, newId));
  saiyan = unwrap(addDay(saiyan, { name: "Pull", weekdays: [2], estimatedMinutes: null }, T0, newId));
  saiyan = unwrap(addDay(saiyan, { name: "Upper", weekdays: [5], estimatedMinutes: null }, T0, newId));
  const [pull, upper] = saiyan.days;
  saiyan = unwrap(
    addExercises(
      saiyan,
      pull!.id,
      [
        { exerciseId: rosca.id, config: config("carga-reps", "normal", 2, [3, 7], 150) },
        { exerciseId: supino.id, config: config("carga-reps", "normal", 2, [8, 12], 150) },
      ],
      T0,
      newId,
    ),
  );
  saiyan = unwrap(
    addExercises(
      saiyan,
      upper!.id,
      [
        { exerciseId: supino.id, config: config("carga-reps", "normal", 2, [8, 12], 150) },
        { exerciseId: rosca.id, config: config("carga-reps", "normal", 2, [8, 12], 150) },
        { exerciseId: supino.id, config: config("carga-reps", "normal", 1, [12, 15], 120) },
      ],
      T0,
      newId,
    ),
  );
  let outra = unwrap(createProgram({ name: "Outra", description: "" }, T0, newId));
  outra = unwrap(addDay(outra, { name: "Pull", weekdays: [3], estimatedMinutes: null }, T0, newId));
  outra = unwrap(addExercises(outra, outra.days[0]!.id, [{ exerciseId: rosca.id, config: config("carga-reps", "normal", 2, [3, 7], 150) }], T0, newId));
  return { saiyan, outra };
}

/** Começa o dia buscando o "Anterior" como o app faz: mesma ficha, mesmo dia, mesma ocorrência. */
function begin(p: TrainingProgram, dayIndex: number, now: Date, history: readonly TrainingSession[]): TrainingSession {
  const day = p.days[dayIndex]!;
  const previous = (exerciseId: string, occurrence: number) => lastPerformance(history, { exerciseId, programId: p.id, dayId: day.id, occurrence });
  return unwrap(startSession({ program: p, day, exerciseInfo: info, previous, now, timeZone: TZ, newId }));
}

/** Registra valores em séries do exercício `index` e conclui cada uma (sem pedir confirmação). */
function record(s: TrainingSession, index: number, values: Array<[number | null, number | null]>, now: Date): TrainingSession {
  let cur = s;
  const ex = cur.exercises[index]!;
  values.forEach(([load, reps], i) => {
    const id = ex.sets[i]!.id;
    cur = unwrap(updateEntry(cur, ex.key, id, "principal", { load, reps }, now));
    cur = unwrap(completeSet(cur, ex.key, id, now));
  });
  return cur;
}

const finish = (s: TrainingSession, min: number) => unwrap(finishSession(s, plusMin(new Date(s.startedAt), min), plusMin(new Date(s.startedAt), min)));
const day = (n: number) => plusMin(T0, n * 24 * 60);

describe("série registrada (D2)", () => {
  test("com carga exige carga e repetições; carga zero vale", () => {
    assert.equal(isRecordedSet(set([entry(30, 12)]), "carga-reps"), true);
    assert.equal(isRecordedSet(set([entry(0, 12)]), "carga-reps"), true, "carga zero é um valor");
    assert.equal(isRecordedSet(set([entry(null, 12)]), "carga-reps"), false);
    assert.equal(isRecordedSet(set([entry(30, null)]), "carga-reps"), false);
    assert.deepEqual(missingValues(set([entry(null, null)]), "carga-reps"), ["carga", "repetições"]);
  });

  test("peso corporal exige repetições (carga extra opcional); tempo exige segundos", () => {
    assert.equal(isRecordedSet(set([entry(null, 10)]), "reps"), true);
    assert.equal(isRecordedSet(set([entry(5, 10)]), "reps"), true);
    assert.equal(isRecordedSet(set([entry(5, null)]), "reps"), false);
    assert.deepEqual(missingValues(set([entry(5, null)]), "reps"), ["repetições"]);
    assert.equal(isRecordedSet(set([entry(null, null, 40)]), "tempo"), true);
    assert.equal(isRecordedSet(set([entry(null, null, null)]), "tempo"), false);
    assert.deepEqual(missingValues(set([entry(10, null, null)]), "tempo"), ["segundos"]);
    assert.equal(isEntryRecorded(entry(null, null, 0), "tempo"), true);
  });

  test("unilateral: os dois lados precisam estar registrados", () => {
    const both = set([entry(12, 10, null, "esquerdo"), entry(12, 9, null, "direito")]);
    const half = set([entry(12, 10, null, "esquerdo"), entry(null, null, null, "direito")]);
    assert.equal(isRecordedSet(both, "carga-reps"), true);
    assert.equal(isRecordedSet(half, "carga-reps"), false);
    assert.equal(isUnrecordedSet(half, "carga-reps"), true);
  });

  test("série não concluída nunca é registrada nem sem registro", () => {
    const open = set([entry(30, 12)], false);
    assert.equal(isRecordedSet(open, "carga-reps"), false);
    assert.equal(isUnrecordedSet(open, "carga-reps"), false);
  });
});

describe("concluir sem valores (confirmação explícita)", () => {
  const { saiyan } = programs();

  test("sem confirmação, não conclui e diz o que falta; com confirmação, conclui sem dados e inicia o descanso", () => {
    let s = begin(saiyan, 0, T0, []);
    const ex = s.exercises[0]!;
    const asked = completeSet(s, ex.key, ex.sets[0]!.id, T0);
    assert.equal(asked.ok, false);
    if (!asked.ok) assert.match(asked.errors.semRegistro ?? "", /sem carga e sem repetições/);
    s = unwrap(completeSet(s, ex.key, ex.sets[0]!.id, T0, { semRegistro: true }));
    const done = s.exercises[0]!.sets[0]!;
    assert.equal(done.done, true);
    assert.deepEqual(done.entries, [entry(null, null)], "nenhum valor é inventado");
    assert.equal(isUnrecordedSet(done, "carga-reps"), true);
    assert.equal(s.rest?.totalSec, 150, "o descanso começa como numa série normal");
    assert.ok(isSessionRecord(s), "a sessão com série sem registro é um registro válido");
  });

  test("série parcial (só a carga) também pede confirmação", () => {
    let s = begin(saiyan, 0, T0, []);
    const ex = s.exercises[0]!;
    s = unwrap(updateEntry(s, ex.key, ex.sets[0]!.id, "principal", { load: 30 }, T0));
    const asked = completeSet(s, ex.key, ex.sets[0]!.id, T0);
    assert.equal(asked.ok, false);
    if (!asked.ok) assert.match(asked.errors.semRegistro ?? "", /sem repetições/);
  });

  test("preencher depois transforma em registrada; apagar volta a ser sem registro; desfazer desmarca", () => {
    let s = begin(saiyan, 0, T0, []);
    const ex = s.exercises[0]!;
    const id = ex.sets[0]!.id;
    s = unwrap(completeSet(s, ex.key, id, T0, { semRegistro: true }));
    s = unwrap(updateEntry(s, ex.key, id, "principal", { load: 30, reps: 6 }, plusMin(T0, 1)));
    assert.equal(isRecordedSet(s.exercises[0]!.sets[0]!, "carga-reps"), true);
    s = unwrap(updateEntry(s, ex.key, id, "principal", { reps: null }, plusMin(T0, 2)));
    assert.equal(isUnrecordedSet(s.exercises[0]!.sets[0]!, "carga-reps"), true);
    assert.ok(isSessionRecord(s));
    s = unwrap(uncompleteSet(s, ex.key, id, plusMin(T0, 3)));
    assert.equal(s.exercises[0]!.sets[0]!.done, false);
  });

  test("série já registrada conclui sem perguntar; tempo pede segundos", () => {
    let s = begin(saiyan, 0, T0, []);
    s = record(s, 0, [[30, 6]], T0);
    assert.equal(isRecordedSet(s.exercises[0]!.sets[0]!, "carga-reps"), true);
    const p = unwrap(addExercises(saiyan, saiyan.days[0]!.id, [{ exerciseId: prancha.id, config: config("tempo", "isometria", 1, [30, 45], 120) }], T0, newId));
    let t = begin(p, 0, T0, []);
    const iso = t.exercises[2]!;
    assert.equal(completeSet(t, iso.key, iso.sets[0]!.id, T0).ok, false);
    t = unwrap(updateEntry(t, iso.key, iso.sets[0]!.id, "principal", { seconds: 40 }, T0));
    t = unwrap(completeSet(t, iso.key, iso.sets[0]!.id, T0));
    assert.equal(isRecordedSet(t.exercises[2]!.sets[0]!, "tempo"), true);
  });
});

describe("sugestão de carga e Anterior (D1 e equivalência)", () => {
  const { saiyan, outra } = programs();

  test("primeiro treino: nada preenchido (sem carga planejada, sem repetições)", () => {
    const s = begin(saiyan, 0, T0, []);
    for (const e of s.exercises) for (const x of e.sets) assert.deepEqual(x.entries, [entry(null, null)]);
  });

  test("rosca no Pull não aparece no Upper; o próximo Pull sugere a carga da mesma série e nunca as repetições", () => {
    let pull = begin(saiyan, 0, T0, []);
    pull = record(pull, 0, [[30, 12], [32.5, 6]], T0);
    pull = finish(pull, 40);
    const history = [pull];

    const upper = begin(saiyan, 1, day(1), history);
    const roscaUpper = upper.exercises[1]!;
    assert.equal(roscaUpper.exerciseId, rosca.id);
    assert.deepEqual(roscaUpper.sets.map((x) => x.entries[0]), [entry(null, null), entry(null, null)], "Upper não herda o Pull");
    assert.equal(lastPerformance(history, { exerciseId: rosca.id, programId: saiyan.id, dayId: saiyan.days[1]!.id, occurrence: 0 }), undefined);

    const next = begin(saiyan, 0, day(7), history);
    assert.deepEqual(next.exercises[0]!.sets.map((x) => [x.entries[0]!.load, x.entries[0]!.reps]), [
      [30, null],
      [32.5, null],
    ]);
    assert.deepEqual(next.exercises[1]!.sets.map((x) => x.entries[0]!.load), [null, null], "supino não foi feito: sem sugestão");
  });

  test("outra ficha com o mesmo exercício e dia de mesmo nome não conta", () => {
    let pull = begin(saiyan, 0, T0, []);
    pull = record(pull, 0, [[30, 12], [30, 10]], T0);
    pull = finish(pull, 40);
    const s = begin(outra, 0, day(1), [pull]);
    assert.deepEqual(s.exercises[0]!.sets.map((x) => x.entries[0]!.load), [null, null]);
  });

  test("ficha ou dia sem vínculo (excluídos) nunca servem de Anterior", () => {
    let pull = begin(saiyan, 0, T0, []);
    pull = record(pull, 0, [[30, 12]], T0);
    pull = finish(pull, 40);
    const orphan: TrainingSession = { ...pull, programId: null, dayId: null };
    const key: EquivalenceKey = { exerciseId: rosca.id, programId: saiyan.id, dayId: saiyan.days[0]!.id, occurrence: 0 };
    assert.equal(lastPerformance([orphan], key), undefined);
    assert.equal(lastPerformance([pull], { ...key, programId: null, dayId: null }), undefined);
  });

  test("exercício repetido no dia: cada ocorrência tem o seu Anterior", () => {
    let upper = begin(saiyan, 1, T0, []);
    assert.deepEqual(upper.exercises.map((_, i) => occurrenceOf(upper.exercises, i)), [0, 0, 1]);
    upper = record(upper, 0, [[60, 10], [62.5, 8]], T0);
    upper = record(upper, 2, [[40, 15]], T0);
    upper = finish(upper, 50);
    const next = begin(saiyan, 1, day(7), [upper]);
    assert.deepEqual(next.exercises[0]!.sets.map((x) => x.entries[0]!.load), [60, 62.5]);
    assert.deepEqual(next.exercises[2]!.sets.map((x) => x.entries[0]!.load), [40]);
  });

  test("treino só com séries sem registro é pulado: vale o último registro de verdade", () => {
    let first = begin(saiyan, 0, T0, []);
    first = record(first, 0, [[30, 12], [30, 10]], T0);
    first = finish(first, 40);
    let empty = begin(saiyan, 0, day(7), [first]);
    const ex = empty.exercises[0]!;
    for (const x of ex.sets) {
      empty = unwrap(updateEntry(empty, ex.key, x.id, "principal", { load: null }, day(7)));
      empty = unwrap(completeSet(empty, ex.key, x.id, day(7), { semRegistro: true }));
    }
    empty = finish(empty, 30);
    const history = [first, empty];
    const third = begin(saiyan, 0, day(14), history);
    assert.deepEqual(third.exercises[0]!.sets.map((x) => x.entries[0]!.load), [30, 30]);
    assert.equal(lastPerformance(history, { exerciseId: rosca.id, programId: saiyan.id, dayId: saiyan.days[0]!.id, occurrence: 0 })?.sets[0]?.entries[0]?.reps, 12);
  });

  test("série sem registro no último treino não sugere carga para aquela série", () => {
    let first = begin(saiyan, 0, T0, []);
    const ex = first.exercises[0]!;
    first = record(first, 0, [[30, 12]], T0);
    first = unwrap(updateEntry(first, ex.key, ex.sets[1]!.id, "principal", { load: 35 }, T0));
    first = unwrap(completeSet(first, ex.key, ex.sets[1]!.id, T0, { semRegistro: true }));
    first = finish(first, 40);
    const next = begin(saiyan, 0, day(7), [first]);
    assert.deepEqual(next.exercises[0]!.sets.map((x) => x.entries[0]!.load), [30, null], "35 kg sem repetições não é registro");
  });

  test("Anterior só olha treinos concluídos antes do atual", () => {
    let pull = begin(saiyan, 0, T0, []);
    pull = record(pull, 0, [[30, 12]], T0);
    const active = pull;
    pull = finish(pull, 40);
    const key: EquivalenceKey = { exerciseId: rosca.id, programId: saiyan.id, dayId: saiyan.days[0]!.id, occurrence: 0 };
    assert.equal(lastPerformance([active], key), undefined, "em andamento não conta");
    assert.equal(lastPerformance([pull], key, new Date(pull.startedAt)), undefined, "o próprio treino não é o anterior");
    assert.ok(lastPerformance([pull], key, day(1)));
  });

  test("série extra usa a mesma série do registro, se existir; nunca copia a série de cima", () => {
    let first = begin(saiyan, 0, T0, []);
    first = record(first, 0, [[30, 12], [32.5, 6]], T0);
    const ex = first.exercises[0]!;
    first = unwrap(addSet(first, ex.key, T0, newId));
    assert.deepEqual(first.exercises[0]!.sets[2]!.entries, [entry(null, null)], "sem registro equivalente: vazia");
    first = record(first, 0, [[30, 12], [32.5, 6], [25, 10]], T0);
    first = finish(first, 40);
    let next = begin(saiyan, 0, day(7), [first]);
    const prev = lastPerformance([first], { exerciseId: rosca.id, programId: saiyan.id, dayId: saiyan.days[0]!.id, occurrence: 0 });
    next = unwrap(addSet(next, next.exercises[0]!.key, day(7), newId, prev));
    assert.deepEqual(next.exercises[0]!.sets[2]!.entries, [entry(25, null)]);
  });
});

describe("métricas só com séries registradas", () => {
  const ex = (sets: SessionSet[], measure: SessionExercise["measure"] = "carga-reps"): SessionExercise =>
    ({ key: newId(), exerciseId: supino.id, name: "Supino reto", measure, technique: "normal", restSec: 90, notes: "", loadStep: null, planned: [], sets, pairedWithNext: false }) as unknown as SessionExercise;

  test("volume, séries, melhor série e estimativa ignoram séries sem registro e aquecimento", () => {
    const e = ex([set([entry(20, 10)], true, true), set([entry(60, 10)]), set([entry(100, null)]), set([entry(null, 30)]), set([entry(70, 5)], false)]);
    const stats = exerciseStats(e);
    assert.equal(stats.setsDone, 1);
    assert.equal(stats.setsUnrecorded, 2);
    assert.equal(stats.maxLoad, 60, "100 kg sem repetições não é recorde");
    assert.equal(stats.maxReps, 10, "30 repetições sem carga não é recorde");
    const session = { exercises: [e] } as unknown as TrainingSession;
    assert.deepEqual(sessionSummary(session), { setsDone: 1, setsUnrecorded: 2, exercisesDone: 1, volumeKg: 600 });
    assert.equal(bestEstimate([e]), bestEstimate([ex([set([entry(60, 10)])])]));
  });

  test("treino só com séries sem registro não entra na evolução", () => {
    const only = { id: "a", status: "concluida", startedAt: T0.toISOString(), exercises: [ex([set([entry(null, null)])])] } as unknown as TrainingSession;
    const real = { id: "b", status: "concluida", startedAt: day(1).toISOString(), exercises: [ex([set([entry(50, 8)])])] } as unknown as TrainingSession;
    assert.deepEqual(
      exerciseHistory([only, real], supino.id).map((h) => h.session.id),
      ["b"],
    );
    assert.deepEqual(sessionSummary(only), { setsDone: 0, setsUnrecorded: 1, exercisesDone: 0, volumeKg: 0 });
  });
});

describe("backups", () => {
  const { saiyan } = programs();
  const prefs = { ...defaultTrainingPrefs(T0), activeProgramId: saiyan.id };
  const data = (sessions: TrainingSession[]) => ({
    settings: [defaultSettings(T0)],
    customExercises: customs,
    exercisePrefs: [],
    trainingPrograms: [saiyan],
    trainingPrefs: [prefs],
    trainingSessions: sessions,
  });
  const read = async (d: Record<string, unknown[]>) => readBackupFile(JSON.stringify(await createBackupFile({ data: d, schemaVersion: 5, appVersion: "0.5.0-dev.1", now: T0 })));

  test("sessão com séries sem registro faz ida e volta sem perder nem inventar dados", async () => {
    let s = begin(saiyan, 0, T0, []);
    const ex = s.exercises[0]!;
    s = record(s, 0, [[30, 12]], T0);
    s = unwrap(completeSet(s, ex.key, ex.sets[1]!.id, T0, { semRegistro: true }));
    s = finish(s, 40);
    const r = await read(data([s]));
    assert.ok(r.ok, r.ok ? "" : (r.problem.detail ?? r.problem.message));
    if (!r.ok) return;
    assert.deepEqual(r.backup.data.trainingSessions, [s]);
    const back = r.backup.data.trainingSessions![0] as TrainingSession;
    assert.equal(isUnrecordedSet(back.exercises[0]!.sets[1]!, "carga-reps"), true);
  });

  test("backup antigo (antes da Etapa 1) continua aceito e é lido sem reescrever nada", async () => {
    // Formato antigo: concluir exigia repetições, mas a carga podia ficar vazia num exercício com carga.
    let s = begin(saiyan, 0, T0, []);
    const ex = s.exercises[0]!;
    s = unwrap(updateEntry(s, ex.key, ex.sets[0]!.id, "principal", { load: 30, reps: 12 }, T0));
    s = unwrap(completeSet(s, ex.key, ex.sets[0]!.id, T0));
    s = unwrap(updateEntry(s, ex.key, ex.sets[1]!.id, "principal", { reps: 10 }, T0));
    s = unwrap(completeSet(s, ex.key, ex.sets[1]!.id, T0, { semRegistro: true }));
    s = finish(s, 40);
    const old = structuredClone(s);
    // Mesmo esquema (v5) e mesmo formato de arquivo: só muda a versão do app que gerou o backup.
    const r = await readBackupFile(JSON.stringify(await createBackupFile({ data: data([old]), schemaVersion: 5, appVersion: "0.4.0-dev.3", now: T0 })));
    assert.ok(r.ok, r.ok ? "" : (r.problem.detail ?? r.problem.message));
    if (r.ok) assert.deepEqual(r.backup.data.trainingSessions, [old], "nada é apagado nem reescrito");
    // Lido hoje: a série sem carga conta como "sem registro" (D2), sem alterar o dado gravado.
    assert.deepEqual(sessionSummary(old), { setsDone: 1, setsUnrecorded: 1, exercisesDone: 1, volumeKg: 360 });
  });

  test("o validador continua recusando valores impossíveis", () => {
    const s = begin(saiyan, 0, T0, []);
    const bad = structuredClone(s);
    bad.exercises[0]!.sets[0]!.done = true;
    assert.equal(isSessionRecord(bad), false, "concluída sem horário");
    const neg = structuredClone(s);
    neg.exercises[0]!.sets[0]!.entries[0]!.reps = -1;
    assert.equal(isSessionRecord(neg), false);
    const secs = structuredClone(s);
    secs.exercises[0]!.sets[0]!.entries[0]!.seconds = 30;
    assert.equal(isSessionRecord(secs), false, "segundos num exercício de repetições");
  });
});
