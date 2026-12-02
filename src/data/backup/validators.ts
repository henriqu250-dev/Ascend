// Validação dos registros de cada store incluída no backup (no schema atual).
// Cada nova store de BACKUP_STORES precisa de um validador aqui; o tipo garante isso.
import { isDayMealRecord, isNutritionDayRecord } from "../../domain/nutrition/day.ts";
import { isFoodRecord } from "../../domain/nutrition/food.ts";
import { isGoalsRecord } from "../../domain/nutrition/history.ts";
import { isPlanMealRecord } from "../../domain/nutrition/plan.ts";
import type { DayMeal, Food, PlanMeal } from "../../domain/nutrition/types.ts";
import { isSettingsRecord } from "../../domain/settings/settings.ts";
import type { BackupData, BackupStoreName } from "../db/schema.ts";
import type { StoreValidator } from "./format.ts";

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
  nutritionDays: combine(every("dias encerrados", isNutritionDayRecord), (r) => uniqueBy(r, (d: { dayKey: string }) => d.dayKey, "dia encerrado")),
};

/** Verificações entre stores, feitas depois de cada store passar na própria validação. */
export function crossCheck(data: BackupData): string | null {
  const foodIds = new Set((data.foods as Food[] | undefined)?.map((f) => f.id) ?? []);
  for (const meal of (data.mealPlan as PlanMeal[] | undefined) ?? []) {
    const missing = meal.items.find((i) => !foodIds.has(i.foodId));
    if (missing) return `a refeição "${meal.name}" usa um alimento que não está no backup`;
  }
  return null;
}
