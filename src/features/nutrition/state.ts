// Estado e ações da Alimentação. Alimentos próprios, dietas e metas ficam em memória (são poucos);
// o catálogo vem embutido no app; os registros de cada dia são lidos do banco quando a tela precisa.
import { useEffect, useMemo, useState } from "react";
import { useNow } from "../../app/hooks.ts";
import { useServices, type AppServices } from "../../app/services.ts";
import { getCatalog } from "../../data/catalog/catalog.ts";
import type { NutritionRepository } from "../../data/repositories/nutritionRepository.ts";
import { buildDayView, closeDay, dietForDay, type DayChange, type DayView } from "../../domain/nutrition/day.ts";
import { buildEntries, type FoodEntry } from "../../domain/nutrition/entries.ts";
import { buildDietFromTemplate, updateDietFromTemplate, type DietTemplate } from "../../domain/nutrition/dietTemplates.ts";
import { createDiet, dietFromDay, duplicateDiet as duplicateDietData, mealsOfDiet } from "../../domain/nutrition/plan.ts";
import type { DayMeal, Diet, Food, FoodPrefs, NutritionDay, NutritionGoals, NutritionPrefs, PlanMeal } from "../../domain/nutrition/types.ts";
import { deviceTimeZone, logicalDayKey, type DayKey } from "../../domain/time/dates.ts";
import { createStore, useStore } from "../../ui/store.ts";

export interface NutritionState {
  loaded: boolean;
  foods: Food[];
  foodPrefs: FoodPrefs[];
  diets: Diet[];
  plan: PlanMeal[];
  goals: NutritionGoals | null;
  prefs: NutritionPrefs | null;
  /** Dias com dieta escolhida ou encerrados. */
  days: ReadonlyMap<DayKey, NutritionDay>;
  /** Aumenta a cada mudança nos registros (as telas releem o dia). */
  version: number;
}

export const nutritionStore = createStore<NutritionState>({
  loaded: false,
  foods: [],
  foodPrefs: [],
  diets: [],
  plan: [],
  goals: null,
  prefs: null,
  days: new Map(),
  version: 0,
});

export const newId = (): string => crypto.randomUUID();

export function todayKey(now = new Date()): DayKey {
  return logicalDayKey(now, deviceTimeZone());
}

export function activeDietId(state: Pick<NutritionState, "prefs" | "diets">): string | null {
  const id = state.prefs?.activeDietId ?? null;
  return id && state.diets.some((d) => d.id === id) ? id : null;
}

export function isClosed(state: Pick<NutritionState, "days">, dayKey: DayKey): boolean {
  return (state.days.get(dayKey)?.closedAt ?? null) !== null;
}

export function dayDietId(state: Pick<NutritionState, "days" | "prefs" | "diets">, dayKey: DayKey): string | null {
  const id = dietForDay(state.days.get(dayKey), activeDietId(state));
  return id && state.diets.some((d) => d.id === id) ? id : null;
}

const entriesCache = new WeakMap<Food[], WeakMap<FoodPrefs[], Map<string, FoodEntry>>>();
/** Catálogo + alimentos próprios, com uso e medidas pessoais (memorizado por versão dos dados). */
export function entriesOf(state: Pick<NutritionState, "foods" | "foodPrefs">): Map<string, FoodEntry> {
  let inner = entriesCache.get(state.foods);
  if (!inner) entriesCache.set(state.foods, (inner = new WeakMap()));
  let map = inner.get(state.foodPrefs);
  if (!map) {
    map = buildEntries(getCatalog().foods, state.foods, new Map(state.foodPrefs.map((p) => [p.foodId, p])));
    inner.set(state.foodPrefs, map);
  }
  return map;
}

function bump(patch: Partial<NutritionState> = {}): void {
  nutritionStore.set((s) => ({ ...s, ...patch, version: s.version + 1 }));
}

function upsert<T>(list: T[], item: T, same: (a: T) => boolean): T[] {
  return list.some(same) ? list.map((x) => (same(x) ? item : x)) : [...list, item];
}

export async function loadNutrition(repo: NutritionRepository): Promise<void> {
  const snap = await repo.loadAll();
  bump({
    loaded: true,
    foods: snap.foods,
    foodPrefs: snap.foodPrefs,
    diets: snap.diets,
    plan: snap.plan,
    goals: snap.goals,
    prefs: snap.prefs,
    days: new Map(snap.days.map((d) => [d.dayKey, d])),
  });
}

/**
 * Encerra os dias anteriores a hoje que têm registro: as refeições pendentes viram registros,
 * congelando o planejado. Roda na inicialização, na virada do dia e antes de mudar uma dieta.
 */
export async function ensureDaysClosed(repo: NutritionRepository, today: DayKey): Promise<void> {
  const keys = await repo.openDaysBefore(today);
  if (keys.length === 0) return;
  const state = nutritionStore.get();
  const puts: DayMeal[] = [];
  const closes: NutritionDay[] = [];
  const now = new Date();
  for (const dayKey of keys) {
    const records = await repo.dayRecords(dayKey);
    const existing = state.days.get(dayKey);
    const closing = closeDay(
      { dayKey, todayKey: today, plan: state.plan, dietId: dayDietId(state, dayKey), records, entries: entriesOf(state), closed: false },
      now,
      newId,
      existing,
    );
    puts.push(...closing.put);
    closes.push(closing.day);
  }
  await repo.closeDays(puts, closes);
  const days = new Map(nutritionStore.get().days);
  for (const d of closes) days.set(d.dayKey, d);
  bump({ days });
}

// ---------- Alimentos ----------

export async function saveFood(services: AppServices, food: Food): Promise<void> {
  await services.nutrition.saveFood(food);
  bump({ foods: upsert(nutritionStore.get().foods, food, (f) => f.id === food.id) });
}

export async function deleteFood(services: AppServices, id: string): Promise<void> {
  await services.nutrition.deleteFood(id);
  const s = nutritionStore.get();
  bump({ foods: s.foods.filter((f) => f.id !== id), foodPrefs: s.foodPrefs.filter((p) => p.foodId !== id) });
}

/** Medidas pessoais de um alimento do catálogo. */
export async function saveFoodPrefs(services: AppServices, prefs: FoodPrefs): Promise<void> {
  await services.nutrition.saveFoodPrefs(prefs);
  bump({ foodPrefs: upsert(nutritionStore.get().foodPrefs, prefs, (p) => p.foodId === prefs.foodId) });
}

// ---------- Dietas ----------

async function savePrefs(services: AppServices, activeDietIdValue: string | null): Promise<void> {
  const prefs: NutritionPrefs = { id: "prefs", activeDietId: activeDietIdValue, updatedAt: new Date().toISOString() };
  await services.nutrition.savePrefs(prefs);
  bump({ prefs });
}

/** Cria uma dieta vazia. A primeira dieta passa a ser a ativa. */
export async function createNewDiet(services: AppServices, name: string): Promise<Diet> {
  const diet = createDiet(name, newId(), new Date());
  await services.nutrition.saveDiet(diet);
  bump({ diets: [...nutritionStore.get().diets, diet] });
  if (!activeDietId(nutritionStore.get())) await savePrefs(services, diet.id);
  return diet;
}

export async function saveDiet(services: AppServices, diet: Diet): Promise<void> {
  await services.nutrition.saveDiet(diet);
  bump({ diets: upsert(nutritionStore.get().diets, diet, (d) => d.id === diet.id) });
}

export async function duplicateDiet(services: AppServices, diet: Diet): Promise<Diet> {
  const s = nutritionStore.get();
  const copy = duplicateDietData(diet, s.plan, s.diets, newId, new Date());
  await services.nutrition.saveDiet(copy.diet, copy.meals);
  const now = nutritionStore.get();
  bump({ diets: [...now.diets, copy.diet], plan: [...now.plan, ...copy.meals] });
  return copy.diet;
}

/** Cria uma dieta pronta (refeições, trocas e opções). Como na primeira dieta criada, vira a ativa se não houver uma. */
export async function installDietTemplate(services: AppServices, template: DietTemplate): Promise<Diet> {
  const s = nutritionStore.get();
  const created = buildDietFromTemplate(template, entriesOf(s), s.diets, newId, new Date());
  await services.nutrition.saveDiet(created.diet, created.meals);
  const now = nutritionStore.get();
  bump({ diets: [...now.diets, created.diet], plan: [...now.plan, ...created.meals] });
  if (!activeDietId(nutritionStore.get())) await savePrefs(services, created.diet.id);
  return created.diet;
}

/** Leva a revisão do modelo para a dieta já criada, sem mudar as refeições de lugar: o que foi marcado hoje continua. */
export async function applyDietRevision(services: AppServices, template: DietTemplate, diet: Diet): Promise<void> {
  await ensureDaysClosed(services.nutrition, todayKey());
  const s = nutritionStore.get();
  const next = updateDietFromTemplate(template, entriesOf(s), diet, mealsOfDiet(s.plan, diet.id), newId, new Date());
  await services.nutrition.saveDiet(next.diet, next.meals);
  const now = nutritionStore.get();
  const byId = new Map(next.meals.map((m) => [m.id, m]));
  bump({ diets: upsert(now.diets, next.diet, (d) => d.id === diet.id), plan: now.plan.map((m) => byId.get(m.id) ?? m) });
}

/** Salva as refeições de um dia como uma dieta nova, para reutilizar em outros dias. */
export async function saveDayAsDiet(services: AppServices, view: DayView, name: string): Promise<Diet> {
  const created = dietFromDay(view.meals, name, newId, new Date());
  await services.nutrition.saveDiet(created.diet, created.meals);
  const s = nutritionStore.get();
  bump({ diets: [...s.diets, created.diet], plan: [...s.plan, ...created.meals] });
  if (!activeDietId(nutritionStore.get())) await savePrefs(services, created.diet.id);
  return created.diet;
}

export async function deleteDiet(services: AppServices, id: string): Promise<void> {
  await ensureDaysClosed(services.nutrition, todayKey());
  const s = nutritionStore.get();
  const remaining = s.diets.filter((d) => d.id !== id);
  const currentActive = activeDietId(s);
  const nextActive = currentActive === id ? (remaining[0]?.id ?? null) : currentActive;
  const prefs: NutritionPrefs = { id: "prefs", activeDietId: nextActive, updatedAt: new Date().toISOString() };
  await services.nutrition.deleteDiet(id, prefs);
  const days = new Map<DayKey, NutritionDay>();
  for (const [key, d] of s.days) {
    if (d.dietId !== id) days.set(key, d);
    else if (d.closedAt !== null) days.set(key, { ...d, dietId: null });
  }
  bump({ diets: remaining, plan: s.plan.filter((m) => m.dietId !== id), prefs, days });
}

/** Dieta que vale por padrão em todos os dias sem escolha própria. */
export async function setActiveDiet(services: AppServices, id: string): Promise<void> {
  await ensureDaysClosed(services.nutrition, todayKey());
  await savePrefs(services, id);
}

/** Dieta só para um dia (null = seguir a ativa). */
export async function setDayDiet(services: AppServices, dayKey: DayKey, dietId: string | null): Promise<void> {
  const result = await services.nutrition.setDayDiet(dayKey, dietId);
  const days = new Map(nutritionStore.get().days);
  if (result) days.set(dayKey, result);
  else days.delete(dayKey);
  bump({ days });
}

export async function savePlanMeal(services: AppServices, meal: PlanMeal): Promise<void> {
  await ensureDaysClosed(services.nutrition, todayKey());
  await services.nutrition.savePlanMeal(meal);
  bump({ plan: upsert(nutritionStore.get().plan, meal, (m) => m.id === meal.id) });
}

export async function deletePlanMeal(services: AppServices, id: string): Promise<void> {
  await ensureDaysClosed(services.nutrition, todayKey());
  await services.nutrition.deletePlanMeal(id);
  bump({ plan: nutritionStore.get().plan.filter((m) => m.id !== id) });
}

// ---------- Dia ----------

export async function applyDayChange(services: AppServices, change: DayChange): Promise<void> {
  if (change.put.length === 0 && change.remove.length === 0) return;
  const updated = await services.nutrition.applyDayChange(change, new Date());
  let foodPrefs = nutritionStore.get().foodPrefs;
  for (const p of updated) foodPrefs = upsert(foodPrefs, p, (x) => x.foodId === p.foodId);
  bump(updated.length ? { foodPrefs } : {});
}

export async function saveGoals(services: AppServices, goals: NutritionGoals): Promise<void> {
  await services.nutrition.saveGoals(goals);
  bump({ goals });
}

// ---------- Hooks ----------

export function useNutrition(): NutritionState {
  return useStore(nutritionStore);
}

export function useEntries(): Map<string, FoodEntry> {
  const state = useNutrition();
  return entriesOf(state);
}

/** Dia lógico atual, atualizado com o relógio (virada às 04:00). */
export function useToday(): DayKey {
  return todayKey(useNow());
}

/** Na virada do dia com o app aberto, encerra o dia que terminou. */
export function useDayRollover(): void {
  const services = useServices();
  const today = useToday();
  useEffect(() => {
    void ensureDaysClosed(services.nutrition, today).catch(() => undefined);
  }, [today]);
}

function useRecords(fetch: () => Promise<DayMeal[]>, key: string): DayMeal[] | null {
  const { version } = useNutrition();
  const [state, setState] = useState<{ key: string; records: DayMeal[] } | null>(null);
  useEffect(() => {
    let alive = true;
    void fetch().then((records) => {
      if (alive) setState({ key, records });
    });
    return () => {
      alive = false;
    };
  }, [key, version]);
  // Enquanto relê o mesmo período, mantém o resultado anterior (sem piscar).
  return state && state.key === key ? state.records : null;
}

export function useDayView(dayKey: DayKey, today: DayKey): DayView | null {
  const services = useServices();
  const state = useNutrition();
  const records = useRecords(() => services.nutrition.dayRecords(dayKey), dayKey);
  return useMemo(
    () =>
      records
        ? buildDayView({ dayKey, todayKey: today, plan: state.plan, dietId: dayDietId(state, dayKey), records, entries: entriesOf(state), closed: isClosed(state, dayKey) })
        : null,
    [records, state.plan, state.foods, state.foodPrefs, state.days, state.prefs, state.diets, dayKey, today],
  );
}

/** Registros de um período (histórico). */
export function useRangeRecords(fromKey: DayKey, toKey: DayKey): DayMeal[] | null {
  const services = useServices();
  return useRecords(() => services.nutrition.rangeRecords(fromKey, toKey), `${fromKey}/${toKey}`);
}
