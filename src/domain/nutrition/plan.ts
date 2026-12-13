// Dietas e suas refeições: montadas do zero pelo usuário (nome, horário, dias da semana, alimentos).
// Uma dieta salva pode ser a ativa (vale por padrão) ou escolhida para um dia específico.
import { cleanText, invalid, isIsoDateTime, isPlainObject, ok, type FieldErrors, type ValidationResult } from "../shared/validation.ts";
import { compareTimes, isTimeOfDay, weekdayOfKey, weekdayOrder, weekdayShortLabel, type DayKey, type TimeOfDay, type WeekStart } from "../time/dates.ts";
import { itemsTotal, sumTotals, type Totals } from "./calc.ts";
import { snapshotOf, type FoodEntry } from "./entries.ts";
import { isItemPortion, REFERENCE_MAX } from "./food.ts";
import { parseEditableItems, type EditableItem } from "./items.ts";
import type { Diet, ItemSnapshot, NutritionPrefs, PlanAltItem, PlanAlternative, PlanItem, PlanMeal, PlanMealOption } from "./types.ts";

export const MEAL_NAME_MAX = 40;
export const DIET_NAME_MAX = 40;
/** Limites das trocas: por alimento, alimentos numa troca, opções por refeição e alimentos numa opção. */
export const ALTERNATIVES_MAX = 12;
export const ALTERNATIVE_ITEMS_MAX = 4;
export const ALTERNATIVE_NAME_MAX = 40;
export const OPTIONS_MAX = 8;
export const OPTION_ITEMS_MAX = 20;

/** Atalhos de digitação ao criar uma refeição. Nada é criado automaticamente. */
export const MEAL_NAME_SUGGESTIONS = ["Café da manhã", "Lanche da manhã", "Almoço", "Lanche da tarde", "Pré-treino", "Pós-treino", "Jantar", "Ceia"] as const;

export const ALL_WEEKDAYS: readonly number[] = [0, 1, 2, 3, 4, 5, 6];

export interface MealForm {
  name: string;
  time: string;
  weekdays: number[];
  items: EditableItem[];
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

export function validateMealBasics(name: string, time: string, errors: FieldErrors): MealBasics {
  const clean = cleanText(name);
  if (clean.length === 0) errors.name = "Dê um nome à refeição.";
  else if (clean.length > MEAL_NAME_MAX) errors.name = `Use no máximo ${MEAL_NAME_MAX} caracteres.`;
  if (!isTimeOfDay(time)) errors.time = "Escolha um horário.";
  return { name: clean, time };
}

/** Erros dos itens ficam em `item-<id>`. */
export function validateMealForm(form: MealForm, entries: ReadonlyMap<string, FoodEntry>): ValidationResult<PlanMealData> {
  const errors: FieldErrors = {};
  const basics = validateMealBasics(form.name, form.time, errors);
  const weekdays = [...new Set(form.weekdays)].filter((d) => Number.isInteger(d) && d >= 0 && d <= 6).sort();
  if (weekdays.length === 0) errors.weekdays = "Escolha ao menos um dia da semana.";
  for (const item of form.items) if (!entries.has(item.foodId)) errors[`item-${item.id}`] = "Alimento não encontrado.";
  const parsed = parseEditableItems(form.items);
  if (!parsed.ok) for (const [id, message] of Object.entries(parsed.errors)) errors[`item-${id}`] = message;
  if (Object.keys(errors).length > 0 || !parsed.ok) return invalid(errors);
  // Marca "a conferir" e trocas acompanham o item; a marca sai quando a quantidade é editada (ver ItemsEditor).
  const extras = new Map(form.items.map((i) => [i.id, i]));
  const items = parsed.items.map<PlanItem>((i) => ({
    id: i.id,
    foodId: i.foodId,
    amount: i.amount,
    portion: i.portion,
    review: extras.get(i.id)?.review ?? false,
    alternatives: extras.get(i.id)?.alternatives ?? [],
  }));
  return ok({ ...basics, weekdays, items });
}

export function createPlanMeal(data: PlanMealData, dietId: string, id: string, now: Date): PlanMeal {
  const at = now.toISOString();
  return { id, dietId, ...data, options: [], createdAt: at, updatedAt: at };
}

export function updatePlanMeal(meal: PlanMeal, data: PlanMealData, now: Date): PlanMeal {
  return { ...meal, ...data, updatedAt: now.toISOString() };
}

function withSuffix(name: string, suffix: string, max: number): string {
  return name.length + suffix.length > max ? name.slice(0, max - suffix.length).trimEnd() + suffix : name + suffix;
}

export function duplicatePlanMeal(meal: PlanMeal, newId: string, newItemId: () => string, now: Date): PlanMeal {
  const at = now.toISOString();
  return { ...meal, id: newId, name: withSuffix(meal.name, " (cópia)", MEAL_NAME_MAX), items: meal.items.map((i) => ({ ...i, id: newItemId() })), createdAt: at, updatedAt: at };
}

/** Ordena pelo horário no dia lógico (04:00 primeiro); empate pela ordem de criação. */
export function sortByTime<T extends { time: TimeOfDay; createdAt: string }>(meals: readonly T[]): T[] {
  return [...meals].sort((a, b) => compareTimes(a.time, b.time) || a.createdAt.localeCompare(b.createdAt));
}

export function mealsOfDiet(plan: readonly PlanMeal[], dietId: string | null): PlanMeal[] {
  return dietId === null ? [] : sortByTime(plan.filter((m) => m.dietId === dietId));
}

/** Refeições de uma dieta que valem naquele dia da semana. */
export function mealsForDay(plan: readonly PlanMeal[], dietId: string | null, dayKey: DayKey): PlanMeal[] {
  const weekday = weekdayOfKey(dayKey);
  return mealsOfDiet(plan, dietId).filter((m) => m.weekdays.includes(weekday));
}

export function planSnapshot(meal: PlanMeal, entries: ReadonlyMap<string, FoodEntry>): ItemSnapshot[] {
  const out: ItemSnapshot[] = [];
  for (const item of meal.items) {
    const entry = entries.get(item.foodId);
    if (entry) out.push(snapshotOf(entry, item.amount, item.portion));
  }
  return out;
}

export function mealTotals(meal: PlanMeal, entries: ReadonlyMap<string, FoodEntry>): Totals {
  return itemsTotal(planSnapshot(meal, entries));
}

/** Total de um dia típico da dieta (refeições de todos os dias + as daquele dia da semana). */
export function dietDayTotals(plan: readonly PlanMeal[], dietId: string, dayKey: DayKey, entries: ReadonlyMap<string, FoodEntry>): Totals {
  return sumTotals(mealsForDay(plan, dietId, dayKey).map((m) => mealTotals(m, entries)));
}

/** Todos os alimentos de uma refeição da dieta: os principais, as trocas e as opções da refeição inteira. */
export function mealFoodIds(meal: PlanMeal): Set<string> {
  const ids = new Set<string>();
  const add = (items: readonly PlanItem[]) => {
    for (const i of items) {
      ids.add(i.foodId);
      for (const alt of i.alternatives) for (const a of alt.items) ids.add(a.foodId);
    }
  };
  add(meal.items);
  for (const o of meal.options) add(o.items);
  return ids;
}

export function isFoodInPlan(plan: readonly PlanMeal[], foodId: string): boolean {
  return plan.some((m) => mealFoodIds(m).has(foodId));
}

/** Onde um alimento é usado (inclusive como troca ou opção): "Almoço (Dieta de treino)". */
export function foodUsage(plan: readonly PlanMeal[], diets: readonly Diet[], foodId: string): string[] {
  const names = new Map(diets.map((d) => [d.id, d.name]));
  return plan.filter((m) => mealFoodIds(m).has(foodId)).map((m) => `${m.name} (${names.get(m.dietId) ?? "dieta"})`);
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

// ---------- Dietas ----------

export function validateDietName(raw: string, diets: readonly Diet[], exceptId?: string): ValidationResult<string> {
  const name = cleanText(raw);
  if (!name) return invalid({ name: "Dê um nome à dieta." });
  if (name.length > DIET_NAME_MAX) return invalid({ name: `Use no máximo ${DIET_NAME_MAX} caracteres.` });
  if (diets.some((d) => d.id !== exceptId && d.name.toLocaleLowerCase("pt-BR") === name.toLocaleLowerCase("pt-BR"))) return invalid({ name: "Já existe uma dieta com esse nome." });
  return ok(name);
}

export function createDiet(name: string, id: string, now: Date): Diet {
  const at = now.toISOString();
  return { id, name, createdAt: at, updatedAt: at };
}

export function renameDiet(diet: Diet, name: string, now: Date): Diet {
  return { ...diet, name, updatedAt: now.toISOString() };
}

/** Nome livre para uma cópia: "Dieta (cópia)", "Dieta (cópia 2)"… */
export function copyName(name: string, diets: readonly Diet[]): string {
  const taken = new Set(diets.map((d) => d.name.toLocaleLowerCase("pt-BR")));
  for (let n = 1; n < 100; n++) {
    const candidate = withSuffix(name, n === 1 ? " (cópia)" : ` (cópia ${n})`, DIET_NAME_MAX);
    if (!taken.has(candidate.toLocaleLowerCase("pt-BR"))) return candidate;
  }
  return withSuffix(name, ` (${Date.now()})`, DIET_NAME_MAX);
}

/** Copia a dieta e todas as refeições, com ids novos. */
export function duplicateDiet(diet: Diet, plan: readonly PlanMeal[], diets: readonly Diet[], newId: () => string, now: Date): { diet: Diet; meals: PlanMeal[] } {
  const copy = createDiet(copyName(diet.name, diets), newId(), now);
  const at = now.toISOString();
  const meals = mealsOfDiet(plan, diet.id).map((m) => ({ ...m, id: newId(), dietId: copy.id, items: m.items.map((i) => ({ ...i, id: newId() })), createdAt: at, updatedAt: at }));
  return { diet: copy, meals };
}

/** Uma dieta nova a partir das refeições de um dia (o que foi comido nas consumidas; o planejado nas demais). */
export function dietFromDay(
  meals: ReadonlyArray<{ name: string; time: TimeOfDay; status: string; items: ReadonlyArray<ItemSnapshot & { eaten: boolean }> }>,
  name: string,
  newId: () => string,
  now: Date,
): { diet: Diet; meals: PlanMeal[] } {
  const diet = createDiet(name, newId(), now);
  const at = now.toISOString();
  const planMeals = meals
    .filter((m) => m.status !== "ignorada")
    .map<PlanMeal>((m, i) => ({
      id: newId(),
      dietId: diet.id,
      name: m.name,
      time: m.time,
      weekdays: [...ALL_WEEKDAYS],
      items: m.items
        .filter((it) => m.status !== "consumida" || it.eaten)
        .map((it) => ({ id: newId(), foodId: it.foodId, amount: it.amount, portion: it.portion ? { ...it.portion } : null, review: false, alternatives: [] })),
      options: [],
      // Mantém a ordem do dia mesmo com horários iguais.
      createdAt: new Date(now.getTime() + i).toISOString(),
      updatedAt: at,
    }));
  return { diet, meals: planMeals };
}

// ---------- Validação estrutural (banco e backup) ----------

function hasAmount(i: Record<string, unknown>): boolean {
  return (
    typeof i.foodId === "string" &&
    i.foodId.length > 0 &&
    typeof i.amount === "number" &&
    Number.isFinite(i.amount) &&
    i.amount > 0 &&
    i.amount <= REFERENCE_MAX &&
    (i.portion === null || isItemPortion(i.portion))
  );
}

function uniqueIds(list: ReadonlyArray<{ id: string }>): boolean {
  return new Set(list.map((x) => x.id)).size === list.length;
}

export function isPlanAltItem(i: unknown): i is PlanAltItem {
  return isPlainObject(i) && Object.keys(i).sort().join(",") === "amount,foodId,portion" && hasAmount(i);
}

export function isPlanAlternative(v: unknown): v is PlanAlternative {
  if (!isPlainObject(v) || Object.keys(v).sort().join(",") !== "id,items,name") return false;
  const items = v.items;
  return (
    typeof v.id === "string" &&
    v.id.length > 0 &&
    (v.name === null || (typeof v.name === "string" && v.name === cleanText(v.name) && v.name.length >= 1 && v.name.length <= ALTERNATIVE_NAME_MAX)) &&
    Array.isArray(items) &&
    items.length >= 1 &&
    items.length <= ALTERNATIVE_ITEMS_MAX &&
    items.every(isPlanAltItem)
  );
}

export function isPlanItem(i: unknown): i is PlanItem {
  if (!isPlainObject(i) || Object.keys(i).sort().join(",") !== "alternatives,amount,foodId,id,portion,review") return false;
  const alternatives = i.alternatives;
  return (
    typeof i.id === "string" &&
    hasAmount(i) &&
    typeof i.review === "boolean" &&
    Array.isArray(alternatives) &&
    alternatives.length <= ALTERNATIVES_MAX &&
    alternatives.every(isPlanAlternative) &&
    uniqueIds(alternatives as PlanAlternative[])
  );
}

export function isPlanMealOption(v: unknown): v is PlanMealOption {
  if (!isPlainObject(v) || Object.keys(v).sort().join(",") !== "id,items,name") return false;
  const items = v.items;
  return (
    typeof v.id === "string" &&
    v.id.length > 0 &&
    typeof v.name === "string" &&
    v.name === cleanText(v.name) &&
    v.name.length >= 1 &&
    v.name.length <= MEAL_NAME_MAX &&
    Array.isArray(items) &&
    items.length >= 1 &&
    items.length <= OPTION_ITEMS_MAX &&
    items.every(isPlanItem)
  );
}

export function isPlanMealRecord(v: unknown): v is PlanMeal {
  if (!isPlainObject(v)) return false;
  if (Object.keys(v).sort().join(",") !== "createdAt,dietId,id,items,name,options,time,updatedAt,weekdays") return false;
  const items = v.items;
  const weekdays = v.weekdays;
  const options = v.options;
  return (
    typeof v.id === "string" &&
    v.id.length > 0 &&
    typeof v.dietId === "string" &&
    v.dietId.length > 0 &&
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
    items.every(isPlanItem) &&
    Array.isArray(options) &&
    options.length <= OPTIONS_MAX &&
    options.every(isPlanMealOption) &&
    // Os ids dos itens (origem das trocas no dia) não se repetem entre a refeição e as opções.
    uniqueIds([...(items as PlanItem[]), ...(options as PlanMealOption[]).flatMap((o) => o.items)]) &&
    uniqueIds(options as PlanMealOption[]) &&
    isIsoDateTime(v.createdAt) &&
    isIsoDateTime(v.updatedAt)
  );
}

export function isDietRecord(v: unknown): v is Diet {
  return (
    isPlainObject(v) &&
    Object.keys(v).sort().join(",") === "createdAt,id,name,updatedAt" &&
    typeof v.id === "string" &&
    v.id.length > 0 &&
    typeof v.name === "string" &&
    v.name === cleanText(v.name) &&
    v.name.length >= 1 &&
    v.name.length <= DIET_NAME_MAX &&
    isIsoDateTime(v.createdAt) &&
    isIsoDateTime(v.updatedAt)
  );
}

export function isNutritionPrefsRecord(v: unknown): v is NutritionPrefs {
  return (
    isPlainObject(v) &&
    Object.keys(v).sort().join(",") === "activeDietId,id,updatedAt" &&
    v.id === "prefs" &&
    (v.activeDietId === null || (typeof v.activeDietId === "string" && v.activeDietId.length > 0)) &&
    isIsoDateTime(v.updatedAt)
  );
}
