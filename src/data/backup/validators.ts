// Validação dos registros de cada store incluída no backup (no schema atual).
// Cada nova store de BACKUP_STORES precisa de um validador aqui; o tipo garante isso.
import { isCatalogId } from "../../domain/nutrition/catalog.ts";
import { isDayMealRecord, isNutritionDayRecord } from "../../domain/nutrition/day.ts";
import { isFoodPrefsRecord, isFoodRecord } from "../../domain/nutrition/food.ts";
import { isGoalsRecord } from "../../domain/nutrition/history.ts";
import { isDietRecord, isNutritionPrefsRecord, isPlanMealRecord, mealFoodIds } from "../../domain/nutrition/plan.ts";
import type { DayMeal, Diet, Food, FoodPrefs, NutritionDay, NutritionPrefs, PlanMeal } from "../../domain/nutrition/types.ts";
import { getCatalog } from "../catalog/catalog.ts";
import { isSettingsRecord } from "../../domain/settings/settings.ts";
import type { BackupData, BackupStoreName } from "../db/schema.ts";
import type { StoreValidator } from "./format.ts";
import { TRAINING_STORE_VALIDATORS, trainingCrossCheck } from "./trainingValidators.ts";
import { isFrozenDay, type FrozenDay } from "../../domain/game/days.ts";
import { isGameEvent, type GameEvent } from "../../domain/game/eventos.ts";
import { isMissionRecord, type MissionRecord } from "../../domain/game/missoes.ts";
import { isJournalRecord, type JournalRecord } from "../../domain/game/journal.ts";
import { isStoredGameRecord } from "../../domain/game/record.ts";
import { isRoutineCheckRecord, isRoutineItemRecord } from "../../domain/routine/routine.ts";
import type { RoutineCheck, RoutineItem } from "../../domain/routine/types.ts";

function every(label: string, check: (r: unknown) => boolean): StoreValidator {
  return (records) => {
    const bad = records.findIndex((r) => !check(r));
    return bad >= 0 ? `${label}[${bad}] está em formato inválido` : null;
  };
}

function uniqueBy(records: unknown[], key: (r: never) => string, label: string): string | null {
  const seen = new Set<string>();
  for (const r of records) {
    const k = key(r as never);
    if (seen.has(k)) return `${label} repetido: ${k}`;
    seen.add(k);
  }
  return null;
}

function combine(...validators: StoreValidator[]): StoreValidator {
  return (records) => {
    for (const v of validators) {
      const problem = v(records);
      if (problem) return problem;
    }
    return null;
  };
}

export const STORE_VALIDATORS: Record<BackupStoreName, StoreValidator> = {
  settings: (records) => (records.length > 1 ? "há mais de um registro de ajustes" : every("ajustes", isSettingsRecord)(records)),
  foods: combine(every("alimentos", isFoodRecord), (r) => uniqueBy(r, (f: Food) => f.id, "id de alimento")),
  foodPrefs: combine(every("uso e medidas de alimentos", isFoodPrefsRecord), (r) => uniqueBy(r, (p: FoodPrefs) => p.foodId, "preferência de alimento")),
  diets: combine(every("dietas", isDietRecord), (r) => uniqueBy(r, (d: Diet) => d.id, "id de dieta")),
  mealPlan: combine(every("plano", isPlanMealRecord), (r) => uniqueBy(r, (m: PlanMeal) => m.id, "id de refeição do plano")),
  dayMeals: combine(
    every("registros de refeições", isDayMealRecord),
    (r) => uniqueBy(r, (m: DayMeal) => m.id, "id de registro"),
    (r) =>
      uniqueBy(
        r.filter((m) => (m as DayMeal).planMealId !== null),
        (m: DayMeal) => `${m.dayKey}/${m.planMealId}`,
        "registro da mesma refeição no mesmo dia",
      ),
  ),
  nutritionGoals: (records) => (records.length > 1 ? "há mais de um registro de metas" : every("metas", isGoalsRecord)(records)),
  nutritionPrefs: (records) => (records.length > 1 ? "há mais de um registro de preferências da alimentação" : every("preferências da alimentação", isNutritionPrefsRecord)(records)),
  nutritionDays: combine(every("dias da alimentação", isNutritionDayRecord), (r) => uniqueBy(r, (d: { dayKey: string }) => d.dayKey, "dia")),
  ...TRAINING_STORE_VALIDATORS,
  routineItems: combine(every("itens da Rotina", isRoutineItemRecord), (r) => uniqueBy(r, (i: RoutineItem) => i.id, "id de item da Rotina")),
  routineChecks: combine(every("marcações da Rotina", isRoutineCheckRecord), (r) => uniqueBy(r, (c: RoutineCheck) => c.id, "marcação da Rotina")),
  game: (records) => (records.length > 1 ? "há mais de um registro do jogo" : every("registro do jogo", isStoredGameRecord)(records)),
  gameDays: combine(every("dias do jogo", isFrozenDay), (r) => uniqueBy(r, (d: FrozenDay) => d.dayKey, "dia do jogo")),
  gameJournal: combine(every("diário do jogo", isJournalRecord), (r) => uniqueBy(r, (j: JournalRecord) => j.id, "registro do diário do jogo")),
  missions: combine(every("missão", isMissionRecord), (r) => uniqueBy(r, (m: MissionRecord) => m.id, "missão")),
  gameEvents: combine(every("evento do jogo", isGameEvent), (r) => uniqueBy(r, (e: GameEvent) => e.id, "evento do jogo")),
};

/** Verificações entre stores, feitas depois de cada store passar na própria validação. */
export function crossCheck(data: BackupData): string | null {
  const foodIds = new Set((data.foods as Food[] | undefined)?.map((f) => f.id) ?? []);
  const catalog = getCatalog().byId;
  const knownFood = (id: string) => foodIds.has(id) || (isCatalogId(id) && catalog.has(id));
  const dietIds = new Set((data.diets as Diet[] | undefined)?.map((d) => d.id) ?? []);
  for (const meal of (data.mealPlan as PlanMeal[] | undefined) ?? []) {
    if (!dietIds.has(meal.dietId)) return `a refeição "${meal.name}" pertence a uma dieta que não está no backup`;
    // Conta também os alimentos das trocas e das opções da refeição inteira.
    if ([...mealFoodIds(meal)].some((id) => !knownFood(id))) return `a refeição "${meal.name}" usa um alimento que não está no backup`;
  }
  for (const p of (data.foodPrefs as FoodPrefs[] | undefined) ?? []) {
    if (!knownFood(p.foodId)) return "há medidas ou uso de um alimento que não está no backup";
  }
  const prefs = (data.nutritionPrefs as NutritionPrefs[] | undefined)?.[0];
  if (prefs?.activeDietId && !dietIds.has(prefs.activeDietId)) return "a dieta ativa não está no backup";
  for (const d of (data.nutritionDays as NutritionDay[] | undefined) ?? []) {
    if (d.dietId && !dietIds.has(d.dietId)) return `o dia ${d.dayKey} usa uma dieta que não está no backup`;
  }
  const routineIds = new Set((data.routineItems as RoutineItem[] | undefined)?.map((i) => i.id) ?? []);
  if (((data.routineChecks as RoutineCheck[] | undefined) ?? []).some((c) => !routineIds.has(c.itemId))) return "há marcações de um item da Rotina que não está no backup";
  return trainingCrossCheck(data);
}
