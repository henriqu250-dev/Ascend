// Plano de refeições: montado do zero pelo usuário (nome, horário, dias da semana, itens).
import { cleanText, invalid, isIsoDateTime, isPlainObject, ok, type FieldErrors, type ValidationResult } from "../shared/validation.ts";
import { compareTimes, isTimeOfDay, weekdayOfKey, weekdayOrder, weekdayShortLabel, type DayKey, type TimeOfDay, type WeekStart } from "../time/dates.ts";
import { REFERENCE_MAX, snapshotOf } from "./food.ts";
import { parseDecimal, toInputText } from "./numbers.ts";
import type { Food, ItemSnapshot, PlanItem, PlanMeal } from "./types.ts";

export const MEAL_NAME_MAX = 40;

/** Atalhos de digitação ao criar uma refeição. Nada é criado automaticamente. */
export const MEAL_NAME_SUGGESTIONS = ["Café da manhã", "Lanche da manhã", "Almoço", "Café da tarde", "Pré-treino", "Pós-treino", "Jantar", "Ceia"] as const;

export const ALL_WEEKDAYS: readonly number[] = [0, 1, 2, 3, 4, 5, 6];

export interface ItemForm {
  id: string;
  foodId: string;
  amount: string;
}

export interface MealForm {
  name: string;
  time: string;
  weekdays: number[];
  items: ItemForm[];
}

export interface MealBasics {
  name: string;
  time: TimeOfDay;
}

export interface PlanMealData extends MealBasics {
  weekdays: number[];
  items: PlanItem[];
}

export function emptyMealForm(): MealForm {
  return { name: "", time: "", weekdays: [...ALL_WEEKDAYS], items: [] };
}

export function mealFormFrom(meal: PlanMeal): MealForm {
  return {
    name: meal.name,
    time: meal.time,
    weekdays: [...meal.weekdays],
    items: meal.items.map((i) => ({ id: i.id, foodId: i.foodId, amount: toInputText(i.amount) })),
  };
}

export function validateMealBasics(name: string, time: string, errors: FieldErrors): MealBasics {
  const clean = cleanText(name);
  if (clean.length === 0) errors.name = "Dê um nome à refeição.";
  else if (clean.length > MEAL_NAME_MAX) errors.name = `Use no máximo ${MEAL_NAME_MAX} caracteres.`;
  if (!isTimeOfDay(time)) errors.time = "Escolha um horário.";
  return { name: clean, time };
}

/** Quantidade de um item: maior que zero e até 10.000. */
export function validateAmount(raw: string): { value: number } | { error: string } {
  const n = parseDecimal(raw);
  if (n === null) return { error: raw.trim() === "" ? "Informe a quantidade." : "Use apenas números." };
  if (n <= 0) return { error: "Precisa ser maior que zero." };
  if (n > REFERENCE_MAX) return { error: `Use no máximo ${REFERENCE_MAX.toLocaleString("pt-BR")}.` };
  return { value: n };
}

export function validateMealForm(form: MealForm, foodsById: ReadonlyMap<string, Food>): ValidationResult<PlanMealData> {
  const errors: FieldErrors = {};
  const basics = validateMealBasics(form.name, form.time, errors);
  const weekdays = [...new Set(form.weekdays)].filter((d) => Number.isInteger(d) && d >= 0 && d <= 6).sort();
  if (weekdays.length === 0) errors.weekdays = "Escolha ao menos um dia da semana.";
  const items: PlanItem[] = [];
  for (const item of form.items) {
    if (!foodsById.has(item.foodId)) {
      errors[`item-${item.id}`] = "Alimento não encontrado.";
      continue;
    }
    const amount = validateAmount(item.amount);
    if ("error" in amount) errors[`item-${item.id}`] = amount.error;
    else items.push({ id: item.id, foodId: item.foodId, amount: amount.value });
  }
  if (Object.keys(errors).length > 0) return invalid(errors);
  return ok({ ...basics, weekdays, items });
}

export function createPlanMeal(data: PlanMealData, id: string, now: Date): PlanMeal {
  const at = now.toISOString();
  return { id, ...data, createdAt: at, updatedAt: at };
}

export function updatePlanMeal(meal: PlanMeal, data: PlanMealData, now: Date): PlanMeal {
  return { ...meal, ...data, updatedAt: now.toISOString() };
}

export function duplicatePlanMeal(meal: PlanMeal, newId: string, newItemId: () => string, now: Date): PlanMeal {
  const suffix = " (cópia)";
  const name = meal.name.length + suffix.length > MEAL_NAME_MAX ? meal.name.slice(0, MEAL_NAME_MAX - suffix.length).trimEnd() + suffix : meal.name + suffix;
  const at = now.toISOString();
  return { ...meal, id: newId, name, items: meal.items.map((i) => ({ ...i, id: newItemId() })), createdAt: at, updatedAt: at };
}

/** Ordena pelo horário no dia lógico (04:00 primeiro); empate pela ordem de criação. */
export function sortByTime<T extends { time: TimeOfDay; createdAt: string }>(meals: readonly T[]): T[] {
  return [...meals].sort((a, b) => compareTimes(a.time, b.time) || a.createdAt.localeCompare(b.createdAt));
}

export function mealsForDay(plan: readonly PlanMeal[], dayKey: DayKey): PlanMeal[] {
  const weekday = weekdayOfKey(dayKey);
  return sortByTime(plan.filter((m) => m.weekdays.includes(weekday)));
}

export function planSnapshot(meal: PlanMeal, foodsById: ReadonlyMap<string, Food>): ItemSnapshot[] {
  const out: ItemSnapshot[] = [];
  for (const item of meal.items) {
    const food = foodsById.get(item.foodId);
    if (food) out.push(snapshotOf(food, item.amount));
  }
  return out;
}

export function isFoodInPlan(plan: readonly PlanMeal[], foodId: string): boolean {
  return plan.some((m) => m.items.some((i) => i.foodId === foodId));
}

export function weekdaysLabel(weekdays: readonly number[], weekStartsOn: WeekStart): string {
  const set = new Set(weekdays);
  if (set.size === 7) return "Todos os dias";
  if (set.size === 5 && [1, 2, 3, 4, 5].every((d) => set.has(d))) return "Segunda a sexta";
  if (set.size === 2 && set.has(0) && set.has(6)) return "Fins de semana";
  return weekdayOrder(weekStartsOn)
    .filter((d) => set.has(d))
    .map(weekdayShortLabel)
    .join(", ");
}

export function isPlanMealRecord(v: unknown): v is PlanMeal {
  if (!isPlainObject(v)) return false;
  if (Object.keys(v).sort().join(",") !== "createdAt,id,items,name,time,updatedAt,weekdays") return false;
  const items = v.items;
  const weekdays = v.weekdays;
  return (
    typeof v.id === "string" &&
    v.id.length > 0 &&
    typeof v.name === "string" &&
    v.name === cleanText(v.name) &&
    v.name.length >= 1 &&
    v.name.length <= MEAL_NAME_MAX &&
    isTimeOfDay(v.time) &&
    Array.isArray(weekdays) &&
    weekdays.length >= 1 &&
    weekdays.length <= 7 &&
    new Set(weekdays).size === weekdays.length &&
    weekdays.every((d) => Number.isInteger(d) && (d as number) >= 0 && (d as number) <= 6) &&
    Array.isArray(items) &&
    items.every(
      (i) =>
        isPlainObject(i) &&
        Object.keys(i).sort().join(",") === "amount,foodId,id" &&
        typeof i.id === "string" &&
        typeof i.foodId === "string" &&
        typeof i.amount === "number" &&
        Number.isFinite(i.amount) &&
        i.amount > 0 &&
        i.amount <= REFERENCE_MAX,
    ) &&
    isIsoDateTime(v.createdAt) &&
    isIsoDateTime(v.updatedAt)
  );
}
