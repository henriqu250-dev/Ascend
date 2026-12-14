// Treino (Etapa A): regras puras de cargas, descanso, fichas, sessões, semana e evolução.
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { formatLoad, formatLoadKg, isLoadStep, loadInputText, parseLoad, parseLoadStep, parseReps, parseSeconds, stepLoad, stepReps } from "../../src/domain/training/loads.ts";
import { adjustRest, isRestOver, pauseRest, restEndedAgoMs, restRemainingMs, resumeRest, startRest } from "../../src/domain/training/timer.ts";
import {
  addDay,
  configForNewItem,
  configOf,
  defaultConfig,
  duplicateDay,
  duplicateProgram,
  moveDay,
  moveExercise,
  prefsAfterProgramRemoved,
  removeDay,
  resizeSets,
  updateExerciseConfig,
  validateConfig,
  validateProgramFields,
  withActiveProgram,
} from "../../src/domain/training/program.ts";
import { formFromCustomExercise, placesUsing, planExerciseDeletion, softDeleted, splitAltNames, validateCustomExercise } from "../../src/domain/training/exercises.ts";
import {
  addSet,
  completeSet,
  copyLeftToRight,
  editDuration,
  editStart,
  elapsedSec,
  finishSession,
  goToExercise,
  pauseSession,
  removeSet,
  resumeSession,
  setsDone,
  skipRest,
  suggestedEnd,
  toggleRestPause,
  adjustSessionRest,
  uncompleteSet,
  updateEntry,
} from "../../src/domain/training/session.ts";
import { isCustomExerciseRecord, isExercisePrefsRecord, isProgramRecord, isSessionRecord, isTrainingPrefsRecord } from "../../src/domain/training/records.ts";
import { nextProgramDay, todayStatus, weekPlan } from "../../src/domain/training/schedule.ts";
import { bestEstimate, chartSeries, compareStats, epley, estimateSeries, exerciseHistory, exerciseStats, lastPerformance } from "../../src/domain/training/history.ts";
import { defaultTrainingPrefs, type TrainingSession } from "../../src/domain/training/types.ts";
import { at, barraFixa, config, crucifixo, newId, plusMin, prancha, program, rosca, start, supino, T0, TZ, unwrap } from "./fixtures/training.ts";

/**
 * Conclui todas as séries de um exercício digitando a meta (repetições ou segundos) em cada uma.
 * Desde a Etapa 1 (11/12/2026) nada além da carga sugerida vem preenchido, então o teste digita.
 */
function doAll(s: TrainingSession, exIndex: number, now: Date): TrainingSession {
  let cur = s;
  const ex = s.exercises[exIndex]!;
  for (const [i, set] of ex.sets.entries()) {
    const value = ex.planned[i]?.target?.max ?? 10;
    for (const entry of set.entries) cur = unwrap(updateEntry(cur, ex.key, set.id, entry.part, ex.measure === "tempo" ? { seconds: value } : { reps: value }, now));
    cur = unwrap(completeSet(cur, ex.key, set.id, now));
  }
  return cur;
}

describe("cargas", () => {
  test("lê decimais com vírgula ou ponto e preserva até 3 casas", () => {
    assert.deepEqual(parseLoad("42,5"), { ok: true, value: 42.5 });
    assert.deepEqual(parseLoad("1.25"), { ok: true, value: 1.25 });
    assert.deepEqual(parseLoad("0,125"), { ok: true, value: 0.125 });
    assert.deepEqual(parseLoad(" "), { ok: true, value: null });
    assert.equal(parseLoad("1,2345").ok, false);
    assert.equal(parseLoad("1001").ok, false);
    assert.equal(parseLoad("-5").ok, false);
    assert.equal(parseLoad("abc").ok, false);
  });

  test("exibe sem arredondar para 1 casa e sem zeros à direita", () => {
    assert.equal(formatLoad(42.5), "42,5");
    assert.equal(formatLoad(1.25), "1,25");
    assert.equal(formatLoad(0.125), "0,125");
    assert.equal(formatLoad(40), "40");
    assert.equal(formatLoad(1000), "1.000");
    assert.equal(formatLoadKg(null), "—");
    assert.equal(formatLoadKg(42.5), "42,5 kg");
    assert.equal(loadInputText(1000), "1000");
    assert.equal(loadInputText(null), "");
  });

  test("botões − e + somam em gramas inteiras, sem acumular erro, entre 0 e 1.000 kg", () => {
    let v: number | null = 0;
    for (let i = 0; i < 3; i++) v = stepLoad(v, 0.1, 1);
    assert.equal(v, 0.3);
    assert.equal(stepLoad(40, 2.5, 1), 42.5);
    assert.equal(stepLoad(1.25, 0.5, -1), 0.75);
    assert.equal(stepLoad(0.5, 1, -1), 0);
    assert.equal(stepLoad(null, 2.5, 1), 2.5);
    assert.equal(stepLoad(null, 2.5, -1), null);
    assert.equal(stepLoad(999, 2.5, 1), 1000);
    assert.equal(stepReps(0, -1), 0);
    assert.equal(stepReps(null, 1), 1);
  });

  test("passo configurável: 0,1 a 50 kg com até 2 casas", () => {
    assert.ok(isLoadStep(0.5) && isLoadStep(1) && isLoadStep(2.5) && isLoadStep(1.25));
    assert.ok(!isLoadStep(0.05) && !isLoadStep(51) && !isLoadStep(2.255));
    assert.deepEqual(parseLoadStep("1,25"), { ok: true, value: 1.25 });
    assert.equal(parseLoadStep("0,05").ok, false);
  });

  test("repetições inteiras de 0 a 999 e segundos de 1 a 3.600", () => {
    assert.deepEqual(parseReps("12"), { ok: true, value: 12 });
    assert.deepEqual(parseReps("0"), { ok: true, value: 0 });
    assert.equal(parseReps("10,5").ok, false);
    assert.equal(parseReps("1000").ok, false);
    assert.equal(parseSeconds("0").ok, false);
    assert.deepEqual(parseSeconds("3600"), { ok: true, value: 3600 });
  });
});

describe("descanso por horário de término", () => {
  test("restante calculado pelo relógio, sem contador; continua certo depois de recarregar", () => {
    const r = startRest(90, T0);
    assert.equal(restRemainingMs(r, plusMin(T0, 0.5)), 60_000);
    const reloaded = JSON.parse(JSON.stringify(r));
    assert.equal(restRemainingMs(reloaded, plusMin(T0, 1)), 30_000);
    assert.ok(isRestOver(r, plusMin(T0, 2)));
    assert.equal(restEndedAgoMs(r, plusMin(T0, 2)), 30_000);
    assert.equal(restRemainingMs(r, plusMin(T0, 5)), 0, "nunca negativo");
  });

  test("pausar guarda o restante; continuar recomeça dali", () => {
    const paused = pauseRest(startRest(90, T0), plusMin(T0, 0.5));
    assert.deepEqual(paused, { endsAt: null, remainingSec: 60, totalSec: 90 });
    assert.equal(restRemainingMs(paused, plusMin(T0, 10)), 60_000);
    const resumed = resumeRest(paused, plusMin(T0, 10));
    assert.equal(restRemainingMs(resumed, plusMin(T0, 10.5)), 30_000);
  });

  test("−15 s e +15 s ajustam o término e o total, sem ficar negativo", () => {
    const r = startRest(60, T0);
    const more = adjustRest(r, 15, T0);
    assert.equal(restRemainingMs(more, T0), 75_000);
    assert.equal(more.totalSec, 75);
    const less = adjustRest(r, -90, T0);
    assert.equal(restRemainingMs(less, T0), 0);
    assert.ok(less.totalSec >= 1);
    assert.equal(adjustRest(pauseRest(r, T0), 15, T0).remainingSec, 75);
  });
});

describe("fichas", () => {
  test("nome obrigatório e limites; dias com nome, dias da semana e duração opcional", () => {
    assert.equal(validateProgramFields({ name: "  ", description: "" }).ok, false);
    assert.equal(validateProgramFields({ name: "x".repeat(61), description: "" }).ok, false);
    const p = program();
    assert.ok(isProgramRecord(p));
    assert.deepEqual(p.days.map((d) => [d.name, d.weekdays, d.estimatedMinutes, d.exercises.length]), [
      ["A — Peito", [1, 4], 60, 3],
      ["B — Costas", [2, 5], null, 2],
    ]);
    assert.equal(addDay(p, { name: "", weekdays: [], estimatedMinutes: null }, T0, newId).ok, false);
    assert.equal(addDay(p, { name: "C", weekdays: [], estimatedMinutes: 0 }, T0, newId).ok, false);
    const withC = unwrap(addDay(p, { name: "C", weekdays: [6, 0, 6], estimatedMinutes: null }, T0, newId));
    assert.deepEqual(withC.days[2]?.weekdays, [0, 6]);
  });

  test("reordenar, duplicar e remover dias e exercícios", () => {
    const p = program();
    const [a, b] = p.days;
    assert.deepEqual(moveDay(p, b!.id, -1, T0).days.map((d) => d.id), [b!.id, a!.id]);
    assert.deepEqual(moveDay(p, a!.id, -1, T0).days.map((d) => d.id), [a!.id, b!.id], "na ponta, nada muda");
    const moved = moveExercise(p, a!.id, a!.exercises[2]!.id, -1, T0);
    assert.deepEqual(moved.days[0]!.exercises.map((e) => e.exerciseId), [supino.id, prancha.id, rosca.id]);
    const dup = unwrap(duplicateDay(p, a!.id, T0, newId));
    assert.equal(dup.days[1]!.name, "A — Peito (cópia)");
    assert.notEqual(dup.days[1]!.exercises[0]!.id, a!.exercises[0]!.id);
    assert.ok(isProgramRecord(dup));
    assert.deepEqual(removeDay(p, a!.id, T0).days.map((d) => d.id), [b!.id]);
  });

  test("duplicar a ficha gera ids novos e não arquiva; ficha ativa sai ao arquivar ou excluir", () => {
    const p = program();
    const copy = duplicateProgram({ ...p, archived: true }, T0, newId);
    assert.equal(copy.name, "ABC (cópia)");
    assert.equal(copy.archived, false);
    assert.notEqual(copy.id, p.id);
    const ids = new Set(p.days.flatMap((d) => [d.id, ...d.exercises.map((e) => e.id)]));
    assert.ok(copy.days.flatMap((d) => [d.id, ...d.exercises.map((e) => e.id)]).every((id) => !ids.has(id)));
    const prefs = withActiveProgram(defaultTrainingPrefs(T0), p.id, T0);
    assert.equal(prefsAfterProgramRemoved(prefs, p.id, T0).activeProgramId, null);
    assert.equal(prefsAfterProgramRemoved(prefs, "outra", T0), prefs);
  });

  test("configuração: validação explicada, séries ajustáveis, padrão e última usada", () => {
    const bad = validateConfig({ ...config("carga-reps", "isometria", 3, [12, 8]), restSec: 2000, loadStep: 0.05 });
    assert.equal(bad.ok, false);
    if (!bad.ok) {
      assert.equal(bad.errors.technique, "Isometria é registrada em segundos.");
      assert.match(bad.errors.restSec ?? "", /descanso/);
      assert.match(bad.errors.loadStep ?? "", /passo/);
      assert.equal(bad.errors["sets.0.target"], "O mínimo não pode passar do máximo.");
    }
    assert.equal(validateConfig(config("tempo", "isometria", 2, [30, 120])).ok, true, "metas em segundos passam de 100");
    assert.equal(validateConfig(config("reps", "normal", 2, [10, 120])).ok, false, "meta de repetições vai até 100");
    assert.equal(resizeSets(config("carga-reps", "normal", 2, [8, 12], 90, 40).sets, 4).length, 4);
    assert.deepEqual(resizeSets(config("carga-reps", "normal", 3, [8, 12]).sets, 0).length, 1);
    const prefs = defaultTrainingPrefs(T0);
    assert.deepEqual(defaultConfig("carga-reps", prefs.defaults).sets.map((s) => s.target), [{ min: 10, max: 10 }, { min: 10, max: 10 }, { min: 10, max: 10 }]);
    assert.equal(defaultConfig("tempo", prefs.defaults).sets[0]!.target, null, "por tempo, sem meta inventada");
    const last = config("carga-reps", "normal", 4, [6, 8], 120, 60);
    assert.deepEqual(configForNewItem("carga-reps", prefs, { exerciseId: supino.id, favorite: false, lastUsedAt: null, useCount: 1, lastConfig: last }), last);
    assert.equal(configForNewItem("carga-reps", prefs, undefined).restSec, 120);
    const p = program();
    const item = p.days[0]!.exercises[0]!;
    const changed = unwrap(updateExerciseConfig(p, p.days[0]!.id, item.id, { ...configOf(item), loadStep: 1.25 }, T0));
    assert.equal(changed.days[0]!.exercises[0]!.loadStep, 1.25);
  });
});

describe("exercícios personalizados", () => {
  test("nome, grupo, equipamento e forma de registro obrigatórios; nomes alternativos sem repetição", () => {
    const r = validateCustomExercise({ name: "", altNames: "", group: "", secondary: [], equipment: "", measure: "", notes: "" }, { takenNames: new Set(), now: T0, newId: () => "own:x" });
    assert.equal(r.ok, false);
    if (!r.ok) assert.deepEqual(Object.keys(r.errors).sort(), ["equipment", "group", "measure", "name"]);
    assert.deepEqual(splitAltNames("Supino, supino reto\nSupíno; ,"), ["Supino", "supino reto"]);
    const dup = validateCustomExercise({ ...formFromCustomExercise(supino), name: "supíno reto" }, { takenNames: new Set(["supino reto"]), now: T0, newId: () => "own:y" });
    assert.equal(dup.ok, false, "nome já usado (sem acentos)");
    const edit = validateCustomExercise({ ...formFromCustomExercise(supino), secondary: ["peito", "triceps"] }, { existing: supino, takenNames: new Set(["supino reto"]), now: T0, newId: () => "own:z" });
    assert.ok(edit.ok);
    if (edit.ok) {
      assert.equal(edit.value.id, supino.id);
      assert.deepEqual(edit.value.secondary, ["triceps"], "o grupo principal não se repete nos secundários");
      assert.ok(isCustomExerciseRecord(edit.value));
    }
  });

  test("exclusão segura: em ficha bloqueia; com histórico marca; sem nada apaga", () => {
    const p = program();
    const places = placesUsing([p], rosca.id);
    assert.deepEqual(places, [{ programId: p.id, programName: "ABC", dayName: "A — Peito" }]);
    assert.deepEqual(planExerciseDeletion(places, true), { kind: "blocked", places });
    assert.deepEqual(planExerciseDeletion([], true), { kind: "soft" });
    assert.deepEqual(planExerciseDeletion([], false), { kind: "hard" });
    const soft = softDeleted(rosca, T0);
    assert.equal(soft.deletedAt, T0.toISOString());
    assert.ok(isCustomExerciseRecord(soft));
  });
});

describe("sessão", () => {
  test("iniciar copia a ficha; mudar a ficha depois não altera a sessão", () => {
    const p = program();
    const s = start(p, 0, T0);
    assert.ok(isSessionRecord(s));
    assert.equal(s.status, "em-andamento");
    assert.equal(s.dayKey, "2026-12-01");
    assert.deepEqual(s.exerciseIds, [supino.id, rosca.id, prancha.id]);
    assert.deepEqual(s.exercises.map((e) => [e.name, e.technique, e.sets.length]), [
      ["Supino reto", "normal", 3],
      ["Rosca alternada", "unilateral", 2],
      ["Prancha", "isometria", 2],
    ]);
    const snapshot = structuredClone(s);
    p.days[0]!.exercises[0]!.sets[0]!.load = 999;
    p.days[0]!.name = "Mudou";
    assert.deepEqual(s, snapshot);
  });

  test("dia lógico: treino iniciado às 02:30 pertence ao dia anterior", () => {
    const s = start(program(), 0, at("2026-12-02T02:30:00-03:00"));
    assert.equal(s.dayKey, "2026-12-01");
    assert.equal(start(program(), 0, at("2026-12-02T04:00:00-03:00")).dayKey, "2026-12-02");
  });

  test("entradas por método: normal = principal; unilateral = esquerdo e direito; isometria = segundos", () => {
    const s = start(program(), 0, T0);
    // Etapa 1 (11/12/2026): só a carga planejada na ficha vem como sugestão; repetições e segundos ficam vazios.
    assert.deepEqual(s.exercises[0]!.sets[0]!.entries, [{ part: "principal", load: 40, reps: null, seconds: null, restBeforeSec: null }]);
    assert.deepEqual(s.exercises[1]!.sets[0]!.entries.map((e) => e.part), ["esquerdo", "direito"]);
    assert.deepEqual(s.exercises[2]!.sets[0]!.entries, [{ part: "principal", load: null, reps: null, seconds: null, restBeforeSec: null }]);
    const b = start(program(), 1, T0);
    assert.deepEqual(b.exercises.map((e) => e.pairedWithNext), [true, false], "bi-set marca o par com o seguinte");
  });

  test("concluir sem os valores pede confirmação; com carga e repetições conclui e inicia o descanso", () => {
    let s = start(program(), 0, T0);
    const ex = s.exercises[0]!;
    const set = ex.sets[0]!;
    s = unwrap(updateEntry(s, ex.key, set.id, "principal", { load: null, reps: null }, T0));
    const asked = completeSet(s, ex.key, set.id, T0);
    assert.equal(asked.ok, false, "vazia: não conclui sem confirmação");
    s = unwrap(updateEntry(s, ex.key, set.id, "principal", { reps: 10 }, T0));
    assert.equal(completeSet(s, ex.key, set.id, T0).ok, false, "carga-reps exige carga (D2)");
    s = unwrap(updateEntry(s, ex.key, set.id, "principal", { load: 0 }, T0));
    s = unwrap(completeSet(s, ex.key, set.id, T0));
    assert.equal(s.exercises[0]!.sets[0]!.done, true, "carga zero é válida");
    assert.equal(s.rest?.totalSec, 150);
    assert.ok(isSessionRecord(s));
    // Apagar um valor de série concluída é permitido: ela passa a ser "sem registro" (não volta a ser registrada sozinha).
    const cleared = unwrap(updateEntry(s, ex.key, set.id, "principal", { reps: null }, T0));
    assert.equal(cleared.exercises[0]!.sets[0]!.done, true);
    assert.ok(isSessionRecord(cleared));
    assert.equal(updateEntry(s, ex.key, set.id, "principal", { load: 42.5555 }, T0).ok, false);
    assert.equal(updateEntry(s, ex.key, set.id, "principal", { seconds: 30 }, T0).ok, false);
    s = unwrap(uncompleteSet(s, ex.key, set.id, T0));
    assert.equal(s.exercises[0]!.sets[0]!.doneAt, null);
  });

  test("unilateral: lados separados e atalho para o mesmo valor; isometria registra segundos", () => {
    let s = start(program(), 0, T0);
    const uni = s.exercises[1]!;
    const set = uni.sets[0]!;
    s = unwrap(updateEntry(s, uni.key, set.id, "esquerdo", { load: 12.5, reps: 10 }, T0));
    s = unwrap(updateEntry(s, uni.key, set.id, "direito", { load: 12, reps: 9 }, T0));
    assert.deepEqual(s.exercises[1]!.sets[0]!.entries.map((e) => [e.part, e.load, e.reps]), [["esquerdo", 12.5, 10], ["direito", 12, 9]]);
    s = unwrap(copyLeftToRight(s, uni.key, set.id, T0));
    assert.deepEqual(s.exercises[1]!.sets[0]!.entries[1], { part: "direito", load: 12.5, reps: 10, seconds: null, restBeforeSec: null });
    const iso = s.exercises[2]!;
    assert.equal(updateEntry(s, iso.key, iso.sets[0]!.id, "principal", { reps: 10 }, T0).ok, false);
    s = unwrap(updateEntry(s, iso.key, iso.sets[0]!.id, "principal", { seconds: 50, load: 5 }, T0));
    s = unwrap(completeSet(s, iso.key, iso.sets[0]!.id, T0));
    assert.ok(isSessionRecord(s));
  });

  test("adicionar e remover série, navegar entre exercícios", () => {
    let s = start(program(), 0, T0);
    const ex = s.exercises[0]!;
    s = unwrap(addSet(s, ex.key, T0, newId));
    assert.equal(s.exercises[0]!.sets.length, 4);
    // Etapa 1: série nova não copia valores de outra série; sem registro equivalente, vem vazia.
    assert.deepEqual(s.exercises[0]!.sets[3]!.entries, [{ part: "principal", load: null, reps: null, seconds: null, restBeforeSec: null }]);
    s = unwrap(removeSet(s, ex.key, s.exercises[0]!.sets[3]!.id, T0));
    assert.equal(s.exercises[0]!.sets.length, 3);
    s = unwrap(goToExercise(s, 2, T0));
    assert.equal(s.current, 2);
    assert.equal(goToExercise(s, 3, T0).ok, false);
    const iso = s.exercises[2]!;
    const single = unwrap(removeSet(s, iso.key, iso.sets[0]!.id, T0));
    assert.equal(removeSet(single, iso.key, iso.sets[1]!.id, T0).ok, false, "ao menos uma série");
    assert.equal(removeSet(s, iso.key, "inexistente", T0).ok, false);
  });

  test("pausa: descanso congela, duração não conta a pausa; retomar continua de onde parou", () => {
    let s = start(program(), 0, T0);
    s = doAll(s, 0, plusMin(T0, 10));
    assert.ok(s.rest);
    s = unwrap(pauseSession(s, plusMin(T0, 10)));
    assert.equal(s.status, "pausada");
    assert.equal(s.rest?.endsAt, null);
    assert.ok(isSessionRecord(s));
    assert.equal(elapsedSec(s, plusMin(T0, 40)), 600, "30 min de pausa não contam");
    s = unwrap(resumeSession(s, plusMin(T0, 40)));
    assert.equal(restRemainingMs(s.rest!, plusMin(T0, 40)), 150_000);
    s = unwrap(adjustSessionRest(s, -15, plusMin(T0, 40)));
    s = unwrap(toggleRestPause(s, plusMin(T0, 40)));
    assert.equal(s.rest?.remainingSec, 135);
    s = unwrap(skipRest(s, plusMin(T0, 40)));
    assert.equal(s.rest, null);
    assert.equal(elapsedSec(s, plusMin(T0, 50)), 1200);
  });

  test("finalizar: duração real sem pausas, término no futuro recusado, mais de 12 h recusado", () => {
    let s = start(program(), 0, T0);
    s = doAll(s, 0, plusMin(T0, 5));
    s = unwrap(pauseSession(s, plusMin(T0, 20)));
    assert.equal(finishSession(s, plusMin(T0, 70), plusMin(T0, 60)).ok, false, "término no futuro");
    assert.equal(finishSession(s, plusMin(T0, -1), plusMin(T0, 60)).ok, false, "antes do início");
    const done = unwrap(finishSession(s, plusMin(T0, 60), plusMin(T0, 60)));
    assert.equal(done.status, "concluida");
    assert.equal(done.durationSec, 20 * 60, "a pausa aberta é fechada no término");
    assert.equal(done.rest, null);
    assert.equal(setsDone(done), 3);
    assert.ok(isSessionRecord(done));
    const long = start(program(), 0, T0);
    assert.equal(finishSession(long, plusMin(T0, 13 * 60), plusMin(T0, 13 * 60)).ok, false);
  });

  test("sessão esquecida: término sugerido = última série + descanso dela", () => {
    let s = start(program(), 0, T0);
    s = doAll(s, 0, plusMin(T0, 15));
    assert.equal(suggestedEnd(s, plusMin(T0, 40)), null, "menos de 30 min: termina agora");
    assert.deepEqual(suggestedEnd(s, plusMin(T0, 300)), new Date(plusMin(T0, 15).getTime() + 150_000));
    assert.equal(suggestedEnd(start(program(), 0, T0), plusMin(T0, 300)), null, "sem séries, sem sugestão");
  });

  test("editar depois: início move tudo e recalcula o dia lógico; duração manual até 12 h", () => {
    let s = start(program(), 0, T0);
    s = doAll(s, 0, plusMin(T0, 5));
    s = unwrap(finishSession(s, plusMin(T0, 50), plusMin(T0, 50)));
    const moved = unwrap(editStart(s, at("2026-11-30T03:30:00-03:00"), TZ, plusMin(T0, 60)));
    assert.equal(moved.dayKey, "2026-11-29", "03:30 ainda é o dia anterior");
    assert.equal(Date.parse(moved.finishedAt!) - Date.parse(moved.startedAt), 50 * 60_000);
    assert.ok(isSessionRecord(moved));
    assert.equal(editStart(s, plusMin(T0, 60), TZ, plusMin(T0, 60)).ok, false, "terminaria no futuro");
    const manual = unwrap(editDuration(s, 3600, T0));
    assert.deepEqual([manual.durationSec, manual.durationEdited], [3600, true]);
    assert.equal(editDuration(s, 13 * 3600, T0).ok, false);
    assert.deepEqual([unwrap(editDuration(manual, null, T0)).durationSec, unwrap(editDuration(manual, null, T0)).durationEdited], [3000, false]);
    const uni = s.exercises[1]!;
    let filled = s;
    for (const part of ["esquerdo", "direito"] as const) filled = unwrap(updateEntry(filled, uni.key, uni.sets[0]!.id, part, { load: 12, reps: 10 }, plusMin(T0, 200)));
    const after = unwrap(completeSet(filled, uni.key, uni.sets[0]!.id, plusMin(T0, 200)));
    assert.equal(after.exercises[1]!.sets[0]!.doneAt, s.finishedAt, "série marcada depois fica no término");
    assert.equal(after.rest, null);
  });

  test("carga da mesma série do registro equivalente vira sugestão; repetições nunca; nada aumenta sozinho", () => {
    const p = program();
    let first = start(p, 0, T0);
    const ex = first.exercises[0]!;
    first = unwrap(updateEntry(first, ex.key, ex.sets[0]!.id, "principal", { load: 42.5, reps: 11 }, T0));
    first = unwrap(updateEntry(first, ex.key, ex.sets[1]!.id, "principal", { load: 45, reps: 9 }, T0));
    first = unwrap(completeSet(first, ex.key, ex.sets[0]!.id, T0));
    first = unwrap(completeSet(first, ex.key, ex.sets[1]!.id, T0));
    first = unwrap(finishSession(first, plusMin(T0, 30), plusMin(T0, 30)));
    const key = (exerciseId: string, occurrence: number) => ({ exerciseId, programId: p.id, dayId: p.days[0]!.id, occurrence });
    assert.ok(lastPerformance([first], key(supino.id, 0)));
    const second = start(p, 0, plusMin(T0, 24 * 60), (id, occurrence) => lastPerformance([first], key(id, occurrence)));
    assert.deepEqual(second.exercises[0]!.sets.map((s) => [s.entries[0]!.load, s.entries[0]!.reps]), [
      [42.5, null],
      [45, null],
      [40, null],
    ], "série 3 não foi registrada: não copia a série 2; fica a carga planejada na ficha (40)");
    assert.deepEqual(second.exercises[1]!.sets[0]!.entries.map((e) => e.reps), [null, null], "sem histórico: a meta não vira valor");
  });

  test("registros inválidos são recusados pelo validador", () => {
    const s = start(program(), 0, T0);
    const bad = (change: (x: TrainingSession) => void) => {
      const c = structuredClone(s);
      change(c);
      return isSessionRecord(c);
    };
    assert.equal(bad((c) => c.exercises[0]!.sets[0]!.entries.push({ part: "principal", load: null, reps: 1, seconds: null, restBeforeSec: null })), false);
    assert.equal(bad((c) => (c.exercises[0]!.sets[0]!.done = true)), false, "concluída sem horário");
    assert.equal(bad((c) => (c.exercises[0]!.pairedWithNext = true)), false);
    assert.equal(bad((c) => c.pauses.push({ from: T0.toISOString(), to: null })), false, "pausa aberta em sessão em andamento");
    assert.equal(bad((c) => (c.exerciseIds = [supino.id])), false);
    assert.equal(bad((c) => (c.exercises[0]!.sets[0]!.entries[0]!.load = 0.0001)), false);
    assert.equal(bad((c) => (c.finishedAt = T0.toISOString())), false);
    assert.equal(bad((c) => ((c as unknown as Record<string, unknown>).extra = 1)), false);
  });
});

describe("semana, hoje e próximo treino", () => {
  function finished(dayIndex: number, startAt: Date): TrainingSession {
    let s = start(program(), dayIndex, startAt);
    s = doAll(s, 0, plusMin(startAt, 5));
    return unwrap(finishSession(s, plusMin(startAt, 40), plusMin(startAt, 40)));
  }

  test("planejado × realizado por dia; nada vira realizado sozinho", () => {
    const p = program();
    const s = { ...finished(0, at("2026-11-30T18:00:00-03:00")), programId: p.id };
    const week = weekPlan(["2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03"], p, [s]);
    assert.deepEqual(week.map((d) => [d.dayKey, d.done.length, d.planned.map((x) => x.name)]), [
      ["2026-11-30", 1, ["A — Peito"]],
      ["2026-12-01", 0, ["B — Costas"]],
      ["2026-12-02", 0, []],
      ["2026-12-03", 0, ["A — Peito"]],
    ]);
    assert.deepEqual(weekPlan(["2026-11-30"], { ...p, archived: true }, []).map((d) => d.planned.length), [0]);
  });

  test("próximo treino segue a sequência da ficha a partir do último realizado", () => {
    const p = program();
    const [a, b] = p.days;
    assert.equal(nextProgramDay(p, [])?.id, a!.id);
    const sA = { ...finished(0, at("2026-11-30T18:00:00-03:00")), programId: p.id, dayId: a!.id };
    assert.equal(nextProgramDay(p, [sA])?.id, b!.id);
    const sB = { ...finished(1, at("2026-12-01T18:00:00-03:00")), programId: p.id, dayId: b!.id };
    assert.equal(nextProgramDay(p, [sA, sB])?.id, a!.id, "volta ao primeiro");
    assert.equal(nextProgramDay(p, [{ ...sB, dayId: "removido" }])?.id, a!.id);
    assert.equal(nextProgramDay({ ...p, days: [] }, []), null);
  });

  test("cartão de hoje por prioridade: em andamento, concluído, planejado, próximo, sem ficha", () => {
    const p = program();
    const active = start(p, 0, T0);
    assert.equal(todayStatus({ todayKey: "2026-12-01", activeSession: active, program: p, sessions: [] }).kind, "ativo");
    const done = finished(1, T0);
    assert.equal(todayStatus({ todayKey: "2026-12-01", activeSession: null, program: p, sessions: [done] }).kind, "concluido");
    const planned = todayStatus({ todayKey: "2026-12-01", activeSession: null, program: p, sessions: [] });
    assert.equal(planned.kind, "planejado");
    assert.equal(todayStatus({ todayKey: "2026-12-02", activeSession: null, program: p, sessions: [] }).kind, "proximo");
    assert.equal(todayStatus({ todayKey: "2026-12-02", activeSession: null, program: null, sessions: [] }).kind, "sem-ficha");
    assert.equal(todayStatus({ todayKey: "2026-12-02", activeSession: null, program: { ...p, days: [] }, sessions: [] }).kind, "ficha-vazia");
  });
});

describe("histórico e evolução", () => {
  function sessionWith(loads: Array<[number | null, number, boolean?]>, startAt: Date): TrainingSession {
    let s = start(program(), 0, startAt);
    const ex = s.exercises[0]!;
    for (let i = ex.sets.length; i < loads.length; i++) s = unwrap(addSet(s, ex.key, startAt, newId));
    loads.forEach(([load, reps, warmup], i) => {
      const set = s.exercises[0]!.sets[i]!;
      s = unwrap(updateEntry(s, ex.key, set.id, "principal", { load, reps }, startAt));
      s = unwrap(completeSet(s, ex.key, set.id, startAt));
      if (warmup) s.exercises[0]!.sets[i]!.warmup = true;
    });
    return unwrap(finishSession(s, plusMin(startAt, 30), plusMin(startAt, 30)));
  }

  test("medidas por sessão: maior carga, repetições nela, séries e repetições totais, sem aquecimento", () => {
    const s = sessionWith([[60, 15, true], [42.5, 10], [42.5, 8], [40, 12]], T0);
    const st = exerciseStats(s.exercises[0]!);
    assert.deepEqual([st.maxLoad, st.repsAtMaxLoad, st.setsDone, st.totalReps, st.maxReps], [42.5, 10, 3, 30, 12]);
  });

  test("unilateral usa a maior carga entre os lados; tempo usa segundos", () => {
    let s = start(program(), 0, T0);
    const uni = s.exercises[1]!;
    s = unwrap(updateEntry(s, uni.key, uni.sets[0]!.id, "esquerdo", { load: 12.5, reps: 8 }, T0));
    s = unwrap(updateEntry(s, uni.key, uni.sets[0]!.id, "direito", { load: 12, reps: 10 }, T0));
    s = unwrap(completeSet(s, uni.key, uni.sets[0]!.id, T0));
    const st = exerciseStats(s.exercises[1]!);
    assert.deepEqual([st.maxLoad, st.repsAtMaxLoad, st.setsDone, st.totalReps], [12.5, 8, 1, 18]);
    s = doAll(s, 2, T0);
    assert.deepEqual([exerciseStats(s.exercises[2]!).maxSeconds, exerciseStats(s.exercises[2]!).totalSeconds], [45, 90]);
  });

  test("evolução: histórico do exercício, comparação neutra e gráficos só com 2+ sessões", () => {
    const s1 = sessionWith([[40, 10], [40, 9]], T0);
    const s2 = sessionWith([[42.5, 8], [40, 10]], plusMin(T0, 3 * 24 * 60));
    const h1 = exerciseHistory([s1], supino.id);
    assert.equal(h1.length, 1);
    assert.deepEqual(chartSeries(h1, "maxLoad"), [], "uma sessão não forma gráfico");
    const h = exerciseHistory([s1, s2], supino.id);
    assert.deepEqual(h.map((x) => x.session.id), [s2.id, s1.id]);
    assert.deepEqual(chartSeries(h, "maxLoad").map((p) => p.value), [40, 42.5], "da mais antiga para a mais recente");
    assert.deepEqual(compareStats(h[0]!.stats, h[1]!.stats), [
      { metric: "maxLoad", current: 42.5, previous: 40 },
      { metric: "repsAtMaxLoad", current: 8, previous: 10 },
      { metric: "setsDone", current: 2, previous: 2 },
    ]);
    const many = Array.from({ length: 25 }, (_, i) => sessionWith([[40 + i, 10]], plusMin(T0, i * 24 * 60)));
    assert.equal(chartSeries(exerciseHistory(many, supino.id), "maxLoad").length, 20);
    assert.deepEqual(exerciseHistory([start(program(), 0, T0)], supino.id), [], "sessão em andamento não entra");
  });

  test("Epley: só 1 a 10 repetições com carga; estimativa à parte", () => {
    assert.equal(epley(100, 10), 133.3);
    assert.equal(epley(100, 11), null);
    assert.equal(epley(null, 5), null);
    assert.equal(epley(0, 5), null);
    const s1 = sessionWith([[40, 12], [50, 5]], T0);
    assert.equal(bestEstimate(s1.exercises), 58.3);
    const s2 = sessionWith([[52.5, 5]], plusMin(T0, 24 * 60));
    assert.deepEqual(estimateSeries(exerciseHistory([s1, s2], supino.id)).map((p) => p.value), [58.3, 61.3]);
  });
});

describe("registros de preferências", () => {
  test("padrões: passo 1 kg, 3 × 10, 2 min, tela acesa ligada, estimativa desligada", () => {
    const prefs = defaultTrainingPrefs(T0);
    assert.ok(isTrainingPrefsRecord(prefs));
    assert.deepEqual([prefs.loadStep, prefs.defaults, prefs.keepScreenOn, prefs.showEstimate, prefs.activeProgramId], [1, { sets: 3, reps: 10, restSec: 120 }, true, false, null]);
    assert.equal(isTrainingPrefsRecord({ ...prefs, loadStep: 0.05 }), false);
    assert.ok(isExercisePrefsRecord({ exerciseId: barraFixa.id, favorite: true, lastUsedAt: null, useCount: 0, lastConfig: null }));
    assert.equal(isExercisePrefsRecord({ exerciseId: "qualquer", favorite: true, lastUsedAt: null, useCount: 0, lastConfig: null }), false);
    assert.ok(isExercisePrefsRecord({ exerciseId: crucifixo.id, favorite: false, lastUsedAt: T0.toISOString(), useCount: 2, lastConfig: config("carga-reps", "normal", 3, [8, 12]) }));
  });
});
