// Resumos por dia e médias da semana; metas opcionais.
import { invalid, isIsoDateTime, isPlainObject, ok, type FieldErrors, type ValidationResult } from "../shared/validation.ts";
import type { DayKey } from "../time/dates.ts";
import { EMPTY_TOTALS, sumTotals, type Totals } from "./calc.ts";
import type { DayView } from "./day.ts";
import { parseDecimal, toInputText } from "./numbers.ts";
import type { NutritionGoals } from "./types.ts";

export interface DaySummary {
  dayKey: DayKey;
  hasRecords: boolean;
  planned: Totals;
  consumed: Totals;
  consumedMeals: number;
  activeMeals: number;
}

export function summarizeDay(view: DayView): DaySummary {
  return {
    dayKey: view.dayKey,
    hasRecords: view.hasRecords,
    planned: view.totals.planned,
    consumed: view.totals.consumed,
    consumedMeals: view.totals.consumedMeals,
    activeMeals: view.totals.activeMeals,
  };
}

/** Média do consumido só nos dias com registro (dias sem registro não puxam a média para baixo). */
export function weekAverage(summaries: readonly DaySummary[]): { days: number; consumed: Totals } {
  const days = summaries.filter((s) => s.hasRecords);
  if (days.length === 0) return { days: 0, consumed: EMPTY_TOTALS };
  const total = sumTotals(days.map((d) => d.consumed));
  const n = days.length;
  return { days: n, consumed: { kcal: total.kcal / n, protein: total.protein / n, carbs: total.carbs / n, fat: total.fat / n, missing: total.missing } };
}

// ---------- Metas (opcionais) ----------

export const GOAL_KCAL_MAX = 20_000;
export const GOAL_MACRO_MAX = 2_000;

export interface GoalsForm {
  kcal: string;
  protein: string;
  carbs: string;
  fat: string;
}

type GoalValues = Pick<NutritionGoals, "kcal" | "protein" | "carbs" | "fat">;

export function goalsFormFrom(goals: NutritionGoals | null): GoalsForm {
  const t = (n: number | null | undefined) => (n === null || n === undefined ? "" : toInputText(n));
  return { kcal: t(goals?.kcal), protein: t(goals?.protein), carbs: t(goals?.carbs), fat: t(goals?.fat) };
}

export function validateGoalsForm(form: GoalsForm): ValidationResult<GoalValues> {
  const errors: FieldErrors = {};
  const read = (field: keyof GoalsForm, max: number): number | null => {
    const raw = form[field];
    if (raw.trim() === "") return null;
    const n = parseDecimal(raw);
    if (n === null) errors[field] = "Use apenas números.";
    else if (n <= 0) errors[field] = "Deixe em branco ou use um valor maior que zero.";
    else if (n > max) errors[field] = `Use no máximo ${max.toLocaleString("pt-BR")}.`;
    return n;
  };
  const values = { kcal: read("kcal", GOAL_KCAL_MAX), protein: read("protein", GOAL_MACRO_MAX), carbs: read("carbs", GOAL_MACRO_MAX), fat: read("fat", GOAL_MACRO_MAX) };
  return Object.keys(errors).length > 0 ? invalid(errors) : ok(values);
}

export function hasAnyGoal(goals: NutritionGoals | null): boolean {
  return !!goals && [goals.kcal, goals.protein, goals.carbs, goals.fat].some((v) => v !== null);
}

export function isGoalsRecord(v: unknown): v is NutritionGoals {
  if (!isPlainObject(v) || Object.keys(v).sort().join(",") !== "carbs,fat,id,kcal,protein,updatedAt") return false;
  const okValue = (n: unknown, max: number) => n === null || (typeof n === "number" && Number.isFinite(n) && n > 0 && n <= max);
  return (
    v.id === "goals" &&
    okValue(v.kcal, GOAL_KCAL_MAX) &&
    okValue(v.protein, GOAL_MACRO_MAX) &&
    okValue(v.carbs, GOAL_MACRO_MAX) &&
    okValue(v.fat, GOAL_MACRO_MAX) &&
    isIsoDateTime(v.updatedAt)
  );
}
