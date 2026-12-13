// Textos e resumo do treino em andamento e do histórico (funções puras).
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { clockLabel, durationLabel, setsLabel } from "../../src/domain/training/format.ts";
import { bestSetLabel, exerciseStats, sessionSummary } from "../../src/domain/training/history.ts";
import { uniformSets } from "../../src/domain/training/program.ts";
import type { SessionExercise, SessionSet, TrainingSession } from "../../src/domain/training/types.ts";

const set = (load: number | null, reps: number | null, done = true, warmup = false): SessionSet => ({
  id: `s${Math.random()}`,
  warmup,
  technique: null,
  done,
  doneAt: done ? "2026-12-08T12:00:00.000Z" : null,
  note: "",
  entries: [{ part: "principal", load, reps, seconds: null, restBeforeSec: null }],
});

const exercise = (sets: SessionSet[], measure: SessionExercise["measure"] = "carga-reps"): SessionExercise => ({
  key: `k${Math.random()}`,
  exerciseId: "lib:supino-reto-barra",
  name: "Supino reto com barra",
  group: "peito",
  equipment: "barra",
  measure,
  technique: "normal",
  restSec: 120,
  notes: "",
  loadStep: null,
  pairedWithNext: false,
  planned: [],
  sets,
});

describe("Textos do treino", () => {
  test("cronômetro e duração", () => {
    assert.equal(clockLabel(0), "0:00");
    assert.equal(clockLabel(247), "4:07");
    assert.equal(clockLabel(3723), "1:02:03");
    assert.equal(durationLabel(45), "45 s");
    assert.equal(durationLabel(52 * 60 + 10), "52 min");
    assert.equal(durationLabel(65 * 60), "1 h 05 min");
  });

  test("séries × repetições sem descanso, método ou carga", () => {
    const config = { measure: "carga-reps" as const, technique: "unilateral" as const, restSec: 90, notes: "", loadStep: null, sets: uniformSets(4, { min: 8, max: 20 }, 40) };
    assert.equal(setsLabel(config), "4 × 8–20");
    assert.equal(setsLabel({ ...config, sets: uniformSets(3, { min: 6, max: 6 }) }), "3 × 6");
  });
});

describe("Resumo do treino", () => {
  test("conta só séries concluídas sem aquecimento; volume = carga × repetições", () => {
    const session = {
      exercises: [exercise([set(20, 10, true, true), set(60, 10), set(60, 8), set(62.5, null, false)]), exercise([set(null, 12)], "reps"), exercise([set(30, 10, false)])],
    } as unknown as TrainingSession;
    // Etapa 1: o resumo passou a informar também as séries concluídas sem registro (aqui, nenhuma).
    assert.deepEqual(sessionSummary(session), { setsDone: 3, setsUnrecorded: 0, exercisesDone: 2, volumeKg: 1080 });
  });

  test("melhor série: maior carga e, nela, mais repetições; sem carga, repetições", () => {
    const kg = (v: number) => `${v} kg`;
    assert.equal(bestSetLabel(exerciseStats(exercise([set(60, 10), set(70, 6), set(70, 8)])), kg), "70 kg × 8");
    assert.equal(bestSetLabel(exerciseStats(exercise([set(null, 12), set(null, 15)], "reps")), kg), "15 reps");
    assert.equal(bestSetLabel(exerciseStats(exercise([set(60, 10, false)])), kg), null);
  });
});
