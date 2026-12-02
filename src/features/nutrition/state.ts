// Estado e ações da Alimentação. Alimentos, plano e metas ficam em memória (são poucos);
// os registros de cada dia são lidos do banco quando a tela precisa.
import { useEffect, useMemo, useState } from "react";
import { useNow } from "../../app/hooks.ts";
import { useServices, type AppServices } from "../../app/services.ts";
import type { NutritionRepository } from "../../data/repositories/nutritionRepository.ts";
import { buildDayView, closeDay, type DayChange, type DayView } from "../../domain/nutrition/day.ts";
import type { DayMeal, Food, NutritionGoals, PlanMeal } from "../../domain/nutrition/types.ts";
import { deviceTimeZone, logicalDayKey, type DayKey } from "../../domain/time/dates.ts";
import { createStore, useStore } from "../../ui/store.ts";

export interface NutritionState {
  loaded: boolean;
  foods: Food[];
  plan: PlanMeal[];
  goals: NutritionGoals | null;
  closedDays: ReadonlySet<DayKey>;
  /** Aumenta a cada mudança nos registros (as telas releem o dia). */
  version: number;
}

export const nutritionStore = createStore<NutritionState>({ loaded: false, foods: [], plan: [], goals: null, closedDays: new Set(), version: 0 });

export const newId = (): string => crypto.randomUUID();

export function todayKey(now = new Date()): DayKey {
  return logicalDayKey(now, deviceTimeZone());
}

const mapCache = new WeakMap<Food[], Map<string, Food>>();
export function foodsMap(foods: Food[]): Map<string, Food> {
  let map = mapCache.get(foods);
  if (!map) {
    map = new Map(foods.map((f) => [f.id, f]));
    mapCache.set(foods, map);
  }
  return map;
}

function bump(patch: Partial<NutritionState> = {}): void {
  nutritionStore.set((s) => ({ ...s, ...patch, version: s.version + 1 }));
}

export async function loadNutrition(repo: NutritionRepository): Promise<void> {
  const snap = await repo.loadAll();
  bump({ loaded: true, foods: snap.foods, plan: snap.plan, goals: snap.goals, closedDays: snap.closedDays });
}

/**
 * Encerra os dias anteriores a hoje que têm registro: as refeições pendentes viram registros,
 * congelando o planejado. Roda na inicialização, na virada do dia e antes de mudar o plano.
 */
export async function ensureDaysClosed(repo: NutritionRepository, today: DayKey): Promise<void> {
  const days = await repo.openDaysBefore(today);
  if (days.length === 0) return;
  const state = nutritionStore.get();
  const puts: DayMeal[] = [];
  const closes = [];
  const now = new Date();
  for (const dayKey of days) {
    const records = await repo.dayRecords(dayKey);
    const closing = closeDay({ dayKey, todayKey: today, plan: state.plan, records, foodsById: foodsMap(state.foods), closed: false }, now, newId);
    puts.push(...closing.put);
    closes.push(closing.day);
  }
  await repo.closeDays(puts, closes);
  bump({ closedDays: new Set([...nutritionStore.get().closedDays, ...closes.map((c) => c.dayKey)]) });
}

// ---------- Ações ----------

export async function saveFood(services: AppServices, food: Food): Promise<void> {
  await services.nutrition.saveFood(food);
  const foods = nutritionStore.get().foods;
  const exists = foods.some((f) => f.id === food.id);
  bump({ foods: exists ? foods.map((f) => (f.id === food.id ? food : f)) : [...foods, food] });
}

export async function deleteFood(services: AppServices, id: string): Promise<void> {
  await services.nutrition.deleteFood(id);
  bump({ foods: nutritionStore.get().foods.filter((f) => f.id !== id) });
}

export async function savePlanMeal(services: AppServices, meal: PlanMeal): Promise<void> {
  await ensureDaysClosed(services.nutrition, todayKey());
  await services.nutrition.savePlanMeal(meal);
  const plan = nutritionStore.get().plan;
  bump({ plan: plan.some((m) => m.id === meal.id) ? plan.map((m) => (m.id === meal.id ? meal : m)) : [...plan, meal] });
}

export async function deletePlanMeal(services: AppServices, id: string): Promise<void> {
  await ensureDaysClosed(services.nutrition, todayKey());
  await services.nutrition.deletePlanMeal(id);
  bump({ plan: nutritionStore.get().plan.filter((m) => m.id !== id) });
}

export async function applyDayChange(services: AppServices, change: DayChange): Promise<void> {
  if (change.put.length === 0 && change.remove.length === 0) return;
  const now = new Date();
  await services.nutrition.applyDayChange(change, now);
  const touched = new Set(change.touchFoods);
  const foods = nutritionStore.get().foods;
  bump(touched.size ? { foods: foods.map((f) => (touched.has(f.id) ? { ...f, lastUsedAt: now.toISOString() } : f)) } : {});
}

export async function saveGoals(services: AppServices, goals: NutritionGoals): Promise<void> {
  await services.nutrition.saveGoals(goals);
  bump({ goals });
}

// ---------- Hooks ----------

export function useNutrition(): NutritionState {
  return useStore(nutritionStore);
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
        ? buildDayView({ dayKey, todayKey: today, plan: state.plan, records, foodsById: foodsMap(state.foods), closed: state.closedDays.has(dayKey) })
        : null,
    [records, state.plan, state.foods, state.closedDays, dayKey, today],
  );
}

/** Registros de um período (histórico). */
export function useRangeRecords(fromKey: DayKey, toKey: DayKey): DayMeal[] | null {
  const services = useServices();
  return useRecords(() => services.nutrition.rangeRecords(fromKey, toKey), `${fromKey}/${toKey}`);
}
