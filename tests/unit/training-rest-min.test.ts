// Descanso mínimo de 2 min (pedido de 14/12/2026, docs/treino-descanso.md): o planejamento não aceita menos de 120 s,
// o padrão é 120 s, a rotina pronta respeita o piso e a v9 sobe o que já estava abaixo (banco e backups).
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { createBackupFile, readBackupFile } from "../../src/data/backup/backupFile.ts";
import { libraryById, libraryExercises } from "../../src/data/exercises/library.ts";
import { searchKeyOf } from "../../src/domain/nutrition/entries.ts";
import { configForNewItem, validateConfig } from "../../src/domain/training/program.ts";
import { instantiateTemplate, PPL_UPPER_LOWER } from "../../src/domain/training/templates.ts";
import { defaultTrainingPrefs, LIMITS } from "../../src/domain/training/types.ts";
import { defaultSettings } from "../../src/domain/settings/settings.ts";
import { config, T0 } from "./fixtures/training.ts";

describe("descanso mínimo de 2 min no planejamento", () => {
  test("de 120 s a 30 min; abaixo disso (inclusive 0) é recusado com a explicação", () => {
    assert.equal(LIMITS.restPlanMin, 120);
    for (const ok of [120, 150, 180, LIMITS.restMax]) assert.equal(validateConfig(config("carga-reps", "normal", 3, [8, 12], ok)).ok, true, `${ok}`);
    for (const bad of [0, 15, 60, 119, LIMITS.restMax + 1]) {
      const v = validateConfig(config("carga-reps", "normal", 3, [8, 12], bad));
      assert.equal(v.ok, false, `${bad}`);
      if (!v.ok) assert.equal(v.errors.restSec, "O descanso vai de 2 a 30 minutos (120 a 1800 segundos).");
    }
  });

  test("bi-set: o primeiro exercício do par pode ficar sem descanso (o descanso vem depois do par)", () => {
    assert.equal(validateConfig(config("reps", "bi-set", 3, [8, 8], 0)).ok, true);
    assert.equal(validateConfig(config("reps", "bi-set", 3, [8, 8], 60)).ok, true);
    assert.equal(validateConfig(config("reps", "bi-set", 3, [8, 8], LIMITS.restMax + 1)).ok, false);
  });

  test("exercício novo começa com 2 min; a última configuração abaixo do mínimo não é reaproveitada", () => {
    const prefs = defaultTrainingPrefs(T0);
    assert.equal(prefs.defaults.restSec, 120);
    assert.equal(configForNewItem("carga-reps", prefs, undefined).restSec, 120);
    const old = { exerciseId: "own:x", favorite: false, lastUsedAt: T0.toISOString(), useCount: 1, lastConfig: config("carga-reps", "normal", 4, [6, 8], 60) };
    assert.equal(configForNewItem("carga-reps", prefs, old as never).restSec, 120);
    const kept = { ...old, lastConfig: config("carga-reps", "normal", 4, [6, 8], 180) };
    assert.equal(configForNewItem("carga-reps", prefs, kept as never).restSec, 180);
  });

  test("rotina pronta: descansos abaixo de 2 min entram com 2 min; os maiores ficam como no modelo", () => {
    const byId = libraryById();
    let n = 0;
    const r = instantiateTemplate(PPL_UPPER_LOWER, {
      customExercises: [],
      libraryMeasure: (id) => {
        const e = byId.get(id);
        return e && !e.retired ? e.measure : undefined;
      },
      libraryNames: new Set(libraryExercises().flatMap((e) => [e.name, ...e.altNames].map(searchKeyOf))),
      now: T0,
      newId: () => `id-${++n}`,
    });
    assert.ok(r.ok, r.ok ? "" : JSON.stringify(r.errors));
    if (!r.ok) return;
    const origem = PPL_UPPER_LOWER.days.flatMap((d) => d.items.map((i) => i.restSec));
    const ficha = r.value.program.days.flatMap((d) => d.exercises.map((e) => e.restSec));
    assert.deepEqual(ficha, origem.map((s) => Math.max(s, 120)));
    assert.ok(origem.some((s) => s < 120), "o modelo tem descansos curtos (Lyfta)");
  });
});

describe("v9: descansos abaixo de 2 min sobem para 2 min", () => {
  const cfg = (restSec: number) => config("carga-reps", "normal", 2, [8, 8], restSec);
  const program = {
    id: "p1",
    name: "Ficha",
    description: "",
    archived: false,
    days: [
      { id: "d1", name: "Push", weekdays: [1], estimatedMinutes: null, exercises: [15, 60, 90, 120, 150, 180].map((s, i) => ({ id: `e${i}`, exerciseId: "lib:voador", ...cfg(s) })) },
      { id: "d2", name: "Legs", weekdays: [3], estimatedMinutes: null, exercises: [{ id: "e9", exerciseId: "lib:leg-press", ...cfg(0) }, { id: "e10", exerciseId: "lib:cadeira-extensora", ...config("carga-reps", "bi-set", 2, [12, 12], 0) }, { id: "e11", exerciseId: "lib:cadeira-flexora", ...cfg(90) }] },
    ],
    createdAt: T0.toISOString(),
    updatedAt: T0.toISOString(),
  };
  const exercise = (key: string, restSec: number) => ({
    key,
    exerciseId: "lib:voador",
    name: "Voador",
    group: "peito",
    equipment: "maquina",
    measure: "carga-reps",
    technique: "normal",
    restSec,
    notes: "",
    loadStep: null,
    pairedWithNext: false,
    planned: cfg(restSec).sets,
    sets: [{ id: `${key}-s1`, warmup: false, technique: null, done: false, doneAt: null, note: "", entries: [{ part: "principal", load: null, reps: null, seconds: null, restBeforeSec: null }] }],
  });
  const session = (id: string, status: "concluida" | "em-andamento", restSec: number) => ({
    id,
    dayKey: "2026-12-14",
    status,
    revision: 1,
    programId: "p1",
    programName: "Ficha",
    dayId: "d1",
    dayName: "Push",
    startedAt: "2026-12-14T18:00:00.000Z",
    finishedAt: status === "concluida" ? "2026-12-14T19:00:00.000Z" : null,
    pauses: [],
    durationSec: status === "concluida" ? 3600 : null,
    durationEdited: false,
    current: 0,
    rest: null,
    exercises: [exercise(`${id}-a`, restSec), exercise(`${id}-b`, 150)],
    exerciseIds: ["lib:voador"],
    notes: "",
    createdAt: "2026-12-14T18:00:00.000Z",
    updatedAt: "2026-12-14T19:00:00.000Z",
  });

  test("backup da v8: fichas, última configuração, padrão e treino em andamento sobem; histórico fica como foi", async () => {
    const { reminder, ...base } = defaultTrainingPrefs(T0);
    const prefs = { ...base, reminder, defaults: { sets: 3, reps: 10, restSec: 60 } };
    const exercisePrefs = [
      { exerciseId: "lib:voador", favorite: false, lastUsedAt: T0.toISOString(), useCount: 2, lastConfig: cfg(15) },
      { exerciseId: "lib:leg-press", favorite: true, lastUsedAt: T0.toISOString(), useCount: 1, lastConfig: cfg(180) },
      { exerciseId: "lib:remada-articulada", favorite: false, lastUsedAt: null, useCount: 0, lastConfig: null },
    ];
    const data = {
      settings: [defaultSettings(T0)],
      trainingPrograms: [program],
      trainingPrefs: [prefs],
      exercisePrefs,
      trainingSessions: [session("feito", "concluida", 60), session("agora", "em-andamento", 60)],
    };
    const file = await createBackupFile({ data, schemaVersion: 8, appVersion: "0.5.0-dev.1", now: T0 });
    const r = await readBackupFile(JSON.stringify(file));
    assert.ok(r.ok, r.ok ? "" : (r.problem.detail ?? r.problem.message));
    if (!r.ok) return;
    assert.equal(r.backup.schemaVersion, 13);
    assert.equal(r.backup.sourceSchemaVersion, 8);
    const d = r.backup.data as unknown as typeof data;
    assert.deepEqual(d.trainingPrograms[0]!.days[0]!.exercises.map((e) => e.restSec), [120, 120, 120, 120, 150, 180]);
    assert.deepEqual(d.trainingPrograms[0]!.days[1]!.exercises.map((e) => e.restSec), [120, 0, 120], "bi-set fica sem descanso entre o par");
    assert.deepEqual(d.trainingPrograms[0]!.days[0]!.exercises.map((e) => e.sets), program.days[0]!.exercises.map((e) => e.sets), "o resto da ficha fica igual");
    assert.equal(d.trainingPrograms[0]!.updatedAt, program.updatedAt);
    assert.deepEqual(d.exercisePrefs.map((p) => p.lastConfig?.restSec ?? null), [120, 180, null]);
    assert.equal(d.trainingPrefs[0]!.defaults.restSec, 120);
    assert.deepEqual(d.trainingPrefs[0]!.defaults, { sets: 3, reps: 10, restSec: 120 });
    const [feito, agora] = d.trainingSessions;
    assert.deepEqual(feito!.exercises.map((e) => e.restSec), [60, 150], "treino concluído é histórico");
    assert.deepEqual(agora!.exercises.map((e) => e.restSec), [120, 150]);
  });

  test("backup da v7 passa pela v8 e pela v9 de uma vez", async () => {
    const { reminder: _r, ...v7 } = defaultTrainingPrefs(T0);
    const file = await createBackupFile({
      data: { settings: [defaultSettings(T0)], trainingPrefs: [{ ...v7, defaults: { sets: 3, reps: 10, restSec: 60 } }], trainingPrograms: [program] },
      schemaVersion: 7,
      appVersion: "0.5.0-dev.1",
      now: T0,
    });
    const r = await readBackupFile(JSON.stringify(file));
    assert.ok(r.ok, r.ok ? "" : (r.problem.detail ?? r.problem.message));
    if (!r.ok) return;
    const d = r.backup.data as unknown as { trainingPrefs: Array<{ defaults: { restSec: number }; reminder: unknown }>; trainingPrograms: Array<typeof program> };
    assert.equal(d.trainingPrefs[0]!.defaults.restSec, 120);
    assert.deepEqual(d.trainingPrefs[0]!.reminder, { enabled: true, time: "14:00", dismissedDay: null });
    assert.deepEqual(d.trainingPrograms[0]!.days[0]!.exercises.map((e) => e.restSec), [120, 120, 120, 120, 150, 180]);
  });
});

describe("prévia do backup", () => {
  test("toda parte do backup tem nome em português (antes, as da Rotina apareciam como routineItems e routineChecks)", async () => {
    const { BACKUP_STORES } = await import("../../src/data/db/schema.ts");
    const { storeLabel } = await import("../../src/features/backup/backupActions.ts");
    for (const store of BACKUP_STORES) assert.notEqual(storeLabel(store).name, store, store);
    assert.deepEqual(storeLabel("routineItems"), { name: "Itens da rotina", one: "item", many: "itens" });
    assert.deepEqual(storeLabel("routineChecks"), { name: "Marcações da rotina", one: "marcação", many: "marcações" });
  });
});
