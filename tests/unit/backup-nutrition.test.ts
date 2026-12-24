import { test } from "node:test";
import assert from "node:assert/strict";
import { createBackupFile, readBackupFile } from "../../src/data/backup/backupFile.ts";
import { buildDayView, toggleConsumed } from "../../src/domain/nutrition/day.ts";
import { defaultSettings } from "../../src/domain/settings/settings.ts";
import { createDiet } from "../../src/domain/nutrition/plan.ts";
import { arroz, DIET, entries, frango, meal, newId, T0 } from "./fixtures/nutrition.ts";

const almoco = meal("Almoço", "12:30", [
  [arroz, 150],
  [frango, 100],
]);
const view = buildDayView({ dayKey: "2026-12-01", todayKey: "2026-12-01", plan: [almoco], dietId: DIET, records: [], entries, closed: false });
const diet = createDiet("Minha dieta", DIET, T0);
const prefs = { id: "prefs" as const, activeDietId: DIET, updatedAt: T0.toISOString() };
const record = toggleConsumed(view.meals[0]!, { dayKey: "2026-12-01", closed: false, now: T0, newId }).put[0]!;
const goals = { id: "goals" as const, kcal: 2300, protein: null, carbs: null, fat: null, updatedAt: T0.toISOString() };

function data(over: Record<string, unknown[]> = {}) {
  return {
    settings: [defaultSettings(T0)],
    foods: [arroz, frango],
    foodPrefs: [{ foodId: "taco:53", lastUsedAt: T0.toISOString(), useCount: 2, portions: [{ id: "p1", label: "meu pão", amount: 60 }] }],
    diets: [diet],
    mealPlan: [almoco],
    dayMeals: [record],
    nutritionGoals: [goals],
    nutritionPrefs: [prefs],
    nutritionDays: [{ dayKey: "2026-11-30", closedAt: T0.toISOString(), dietId: null }],
    ...over,
  };
}

async function read(d: Record<string, unknown[]>, schemaVersion = 4) {
  return readBackupFile(JSON.stringify(await createBackupFile({ data: d, schemaVersion, appVersion: "0.2.0", now: T0 })));
}

test("backup com dados de alimentação faz ida e volta completa", async () => {
  const r = await read(data());
  assert.ok(r.ok, r.ok ? "" : (r.problem.detail ?? r.problem.message));
  if (r.ok) {
    assert.deepEqual(r.backup.counts, { settings: 1, foods: 2, foodPrefs: 1, diets: 1, mealPlan: 1, dayMeals: 1, nutritionGoals: 1, nutritionPrefs: 1, nutritionDays: 1, customExercises: 0, exercisePrefs: 0, trainingPrograms: 0, trainingPrefs: 0, trainingSessions: 0, routineItems: 0, routineChecks: 0, game: 0, gameDays: 0, gameJournal: 0, missions: 0, gameEvents: 0 });
    assert.deepEqual(r.backup.data.dayMeals, [record]);
  }
});

test("backup da Fase 0 (v2) continua importável, com alimentação vazia", async () => {
  const r = await read({ settings: [defaultSettings(T0)] }, 2);
  assert.ok(r.ok);
  if (r.ok) assert.deepEqual(r.backup.counts, { settings: 1, foods: 0, foodPrefs: 0, diets: 0, mealPlan: 0, dayMeals: 0, nutritionGoals: 0, nutritionPrefs: 0, nutritionDays: 0, customExercises: 0, exercisePrefs: 0, trainingPrograms: 0, trainingPrefs: 0, trainingSessions: 0, routineItems: 0, routineChecks: 0, game: 0, gameDays: 0, gameJournal: 0, missions: 0, gameEvents: 0 });
});

test("registros inválidos ou inconsistentes são recusados com o motivo", async () => {
  const cases: Array<[Record<string, unknown[]>, RegExp]> = [
    [data({ foods: [{ ...arroz, per: { kcal: -1, protein: 0, carbs: 0, fat: 0 } }, frango] }), /alimentos\[0\]/],
    [data({ foods: [arroz, arroz, frango] }), /id de alimento repetido/],
    [data({ mealPlan: [{ ...almoco, time: "25:00" }] }), /plano\[0\]/],
    [data({ dayMeals: [{ ...record, status: "comeu" }] }), /registros de refeições\[0\]/],
    [data({ dayMeals: [record, { ...record, id: "outro" }] }), /mesma refeição no mesmo dia/],
    [data({ nutritionGoals: [goals, goals] }), /mais de um registro de metas/],
    [data({ nutritionDays: [{ dayKey: "2026-13-01", closedAt: T0.toISOString(), dietId: null }] }), /dias da alimentação\[0\]/],
    [data({ nutritionPrefs: [{ ...prefs, activeDietId: "sumiu" }] }), /dieta ativa não está no backup/],
    [data({ foodPrefs: [{ foodId: "nao-existe", lastUsedAt: null, useCount: 0, portions: [] }] }), /alimento que não está no backup/],
    [data({ foods: [arroz] }), /usa um alimento que não está no backup/],
  ];
  for (const [d, detail] of cases) {
    const r = await read(d);
    assert.equal(r.ok, false);
    if (!r.ok) {
      assert.equal(r.problem.code, "invalid-data");
      assert.match(r.problem.detail ?? "", detail);
    }
  }
});
