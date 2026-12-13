// O dia de alimentação: refeições do plano (virtuais enquanto pendentes) + registros do dia.
//
// Regras (escopo da Fase 1, seção 4.4):
// - Pendente e sem ajustes, em dia aberto: a refeição acompanha o plano (não existe registro).
// - Marcada ou ajustada: vira registro com cópia dos valores; mudanças no plano não a alteram.
// - Dia encerrado: as pendentes restantes foram copiadas; o dia não acompanha mais o plano.
// - Consumido = itens comidos das refeições Consumidas. Planejado = refeições não Ignoradas.
// - A dieta do dia é a escolhida para ele ou, sem escolha, a dieta ativa.
import { isIsoDateTime, isPlainObject } from "../shared/validation.ts";
import { isDayKey, isTimeOfDay, timeSortKey, type DayKey, type TimeOfDay } from "../time/dates.ts";
import { EMPTY_TOTALS, eatenTotal, itemsTotal, sumTotals, type Totals } from "./calc.ts";
import { snapshotOf, type FoodEntry } from "./entries.ts";
import { isItemSnapshot } from "./food.ts";
import { MEAL_NAME_MAX, mealsForDay, sortByTime } from "./plan.ts";
import { MEAL_STATUSES, type DayItem, type DayMeal, type ItemPortion, type ItemSnapshot, type MealStatus, type NutritionDay, type PlanMeal } from "./types.ts";

export interface DayContext {
  dayKey: DayKey;
  todayKey: DayKey;
  plan: readonly PlanMeal[];
  /** Dieta que vale neste dia (escolhida para o dia ou a ativa). */
  dietId: string | null;
  /** Registros deste dia. */
  records: readonly DayMeal[];
  entries: ReadonlyMap<string, FoodEntry>;
  closed: boolean;
}

/** Dieta que vale num dia: a escolhida para ele ou a ativa. */
export function dietForDay(day: NutritionDay | undefined, activeDietId: string | null): string | null {
  return day?.dietId ?? activeDietId;
}

export interface MealView {
  key: string;
  record: DayMeal | null;
  planMealId: string | null;
  extra: boolean;
  name: string;
  time: TimeOfDay;
  status: MealStatus;
  planned: ItemSnapshot[];
  items: DayItem[];
  customized: boolean;
  plannedTotals: Totals;
  consumedTotals: Totals;
  createdAt: string;
}

export interface DayTotals {
  planned: Totals;
  consumed: Totals;
  /** Refeições Consumidas. */
  consumedMeals: number;
  /** Refeições que não estão Ignoradas. */
  activeMeals: number;
  /** Refeições com estado diferente de Pendente. */
  registeredMeals: number;
}

export type DayTiming = "past" | "today" | "future";

export interface DayView {
  dayKey: DayKey;
  timing: DayTiming;
  /** Dias futuros são só prévia do plano. */
  editable: boolean;
  closed: boolean;
  hasRecords: boolean;
  meals: MealView[];
  totals: DayTotals;
}

function copyPortion(p: ItemPortion | null): ItemPortion | null {
  return p ? { label: p.label, amount: p.amount, count: p.count } : null;
}

function copySnapshot(s: ItemSnapshot): ItemSnapshot {
  return { foodId: s.foodId, name: s.name, unit: s.unit, referenceAmount: s.referenceAmount, per: { ...s.per }, amount: s.amount, portion: copyPortion(s.portion) };
}

function copyItem(i: DayItem): DayItem {
  return { ...copySnapshot(i), id: i.id, eaten: i.eaten, slot: i.slot };
}

function viewFromPlan(meal: PlanMeal, entries: ReadonlyMap<string, FoodEntry>): MealView {
  const planned: ItemSnapshot[] = [];
  const items: DayItem[] = [];
  for (const item of meal.items) {
    const entry = entries.get(item.foodId);
    if (!entry) continue;
    const snap = snapshotOf(entry, item.amount, item.portion);
    planned.push(snap);
    items.push({ ...copySnapshot(snap), id: item.id, eaten: true, slot: item.id });
  }
  return {
    key: `plan:${meal.id}`,
    record: null,
    planMealId: meal.id,
    extra: false,
    name: meal.name,
    time: meal.time,
    status: "pendente",
    planned,
    items,
    customized: false,
    plannedTotals: itemsTotal(planned),
    consumedTotals: EMPTY_TOTALS,
    createdAt: meal.createdAt,
  };
}

function viewFromRecord(r: DayMeal): MealView {
  return {
    key: r.id,
    record: r,
    planMealId: r.planMealId,
    extra: r.planMealId === null,
    name: r.name,
    time: r.time,
    status: r.status,
    planned: r.planned,
    items: r.items,
    customized: r.customized,
    plannedTotals: itemsTotal(r.planned),
    consumedTotals: r.status === "consumida" ? eatenTotal(r.items) : EMPTY_TOTALS,
    createdAt: r.createdAt,
  };
}

export function dayTotals(meals: readonly MealView[]): DayTotals {
  const active = meals.filter((m) => m.status !== "ignorada");
  return {
    planned: sumTotals(active.map((m) => m.plannedTotals)),
    consumed: sumTotals(meals.map((m) => m.consumedTotals)),
    consumedMeals: meals.filter((m) => m.status === "consumida").length,
    activeMeals: active.length,
    registeredMeals: meals.filter((m) => m.status !== "pendente").length,
  };
}

export function buildDayView(ctx: DayContext): DayView {
  const timing: DayTiming = ctx.dayKey < ctx.todayKey ? "past" : ctx.dayKey === ctx.todayKey ? "today" : "future";
  const records = ctx.records.filter((r) => r.dayKey === ctx.dayKey);
  const withRecord = new Set(records.map((r) => r.planMealId).filter((id): id is string => id !== null));
  const meals = records.map(viewFromRecord);
  if (!ctx.closed) {
    for (const meal of mealsForDay(ctx.plan, ctx.dietId, ctx.dayKey)) if (!withRecord.has(meal.id)) meals.push(viewFromPlan(meal, ctx.entries));
  }
  const sorted = sortByTime(meals);
  return {
    dayKey: ctx.dayKey,
    timing,
    editable: timing !== "future",
    closed: ctx.closed,
    hasRecords: records.length > 0,
    meals: sorted,
    totals: dayTotals(sorted),
  };
}

// ---------- Mudanças ----------

export interface DayChange {
  put: DayMeal[];
  remove: string[];
  /** Alimentos usados agora (atualiza "usado por último"). */
  touchFoods: string[];
}

export interface EditContext {
  dayKey: DayKey;
  closed: boolean;
  now: Date;
  newId: () => string;
}

const NO_CHANGE: DayChange = { put: [], remove: [], touchFoods: [] };

/** Os itens do dia são exatamente os planejados (mesmos alimentos, quantidades e todos comidos)? */
export function matchesPlanned(items: readonly DayItem[], planned: readonly ItemSnapshot[]): boolean {
  return (
    items.length === planned.length &&
    items.every((item, i) => {
      const p = planned[i];
      return p !== undefined && item.eaten && item.foodId === p.foodId && Math.abs(item.amount - p.amount) < 1e-9;
    })
  );
}

/** Aplica estado e itens a uma refeição do dia. */
export function applyMealEdit(view: MealView, edit: { status: MealStatus; items: readonly DayItem[] }, ctx: EditContext): DayChange {
  const customized = view.extra ? false : !matchesPlanned(edit.items, view.planned);
  const followsPlan = !view.extra && !ctx.closed && edit.status === "pendente" && !customized;
  if (followsPlan) return view.record ? { ...NO_CHANGE, remove: [view.record.id] } : NO_CHANGE;

  const at = ctx.now.toISOString();
  const previous = view.record?.status ?? "pendente";
  const base: DayMeal = view.record ?? {
    id: ctx.newId(),
    dayKey: ctx.dayKey,
    planMealId: view.planMealId,
    name: view.name,
    time: view.time,
    status: "pendente",
    planned: view.planned.map(copySnapshot),
    items: [],
    customized: false,
    statusAt: null,
    createdAt: at,
    updatedAt: at,
  };
  const record: DayMeal = {
    ...base,
    status: edit.status,
    items: edit.items.map(copyItem),
    customized,
    statusAt: edit.status !== previous ? at : base.statusAt,
    updatedAt: at,
  };
  const touchFoods = edit.status === "consumida" && previous !== "consumida" ? [...new Set(record.items.filter((i) => i.eaten).map((i) => i.foodId))] : [];
  return { put: [record], remove: [], touchFoods };
}

/** Um toque: Consumida ↔ Pendente. */
export function toggleConsumed(view: MealView, ctx: EditContext): DayChange {
  return applyMealEdit(view, { status: view.status === "consumida" ? "pendente" : "consumida", items: view.items }, ctx);
}

/**
 * Desfaz os ajustes do dia, voltando aos itens planejados. Com a refeição da dieta (ainda igual ao planejado),
 * os itens voltam com o id e a origem dos itens da dieta, e as trocas continuam disponíveis.
 */
export function restorePlanned(view: MealView, ctx: EditContext, planMeal?: PlanMeal | null): DayChange {
  const source = planMeal && planMeal.items.length === view.planned.length && planMeal.items.every((p, i) => p.foodId === view.planned[i]?.foodId) ? planMeal.items : null;
  const items = view.planned.map<DayItem>((p, i) => {
    const id = source?.[i]?.id ?? null;
    return { ...copySnapshot(p), id: id ?? ctx.newId(), eaten: true, slot: id };
  });
  return applyMealEdit(view, { status: view.status, items }, ctx);
}

export function createExtraMeal(input: { name: string; time: TimeOfDay; items: readonly DayItem[]; consumed: boolean }, ctx: EditContext): DayChange {
  const at = ctx.now.toISOString();
  const status: MealStatus = input.consumed ? "consumida" : "pendente";
  const record: DayMeal = {
    id: ctx.newId(),
    dayKey: ctx.dayKey,
    planMealId: null,
    name: input.name,
    time: input.time,
    status,
    planned: [],
    items: input.items.map(copyItem),
    customized: false,
    statusAt: input.consumed ? at : null,
    createdAt: at,
    updatedAt: at,
  };
  return { put: [record], remove: [], touchFoods: input.consumed ? [...new Set(record.items.map((i) => i.foodId))] : [] };
}

export function updateExtraMeal(view: MealView, input: { name: string; time: TimeOfDay }, ctx: EditContext): DayChange {
  if (!view.extra || !view.record) return NO_CHANGE;
  return { ...NO_CHANGE, put: [{ ...view.record, name: input.name, time: input.time, updatedAt: ctx.now.toISOString() }] };
}

export function deleteExtraMeal(view: MealView): DayChange {
  return view.extra && view.record ? { ...NO_CHANGE, remove: [view.record.id] } : NO_CHANGE;
}

/** Encerra um dia: refeições ainda virtuais viram registros pendentes, congelando o planejado. */
export function closeDay(ctx: DayContext, now: Date, newId: () => string, existing?: NutritionDay): { put: DayMeal[]; day: NutritionDay } {
  const at = now.toISOString();
  const view = buildDayView({ ...ctx, closed: false });
  const put = view.meals
    .filter((m) => m.record === null)
    .map<DayMeal>((m) => ({
      id: newId(),
      dayKey: ctx.dayKey,
      planMealId: m.planMealId,
      name: m.name,
      time: m.time,
      status: "pendente",
      planned: m.planned.map(copySnapshot),
      items: m.items.map(copyItem),
      customized: false,
      statusAt: null,
      createdAt: at,
      updatedAt: at,
    }));
  return { put, day: { dayKey: ctx.dayKey, closedAt: at, dietId: existing?.dietId ?? null } };
}

/** Próxima refeição pendente a partir do horário informado (no dia lógico). */
export function nextPendingMeal(view: DayView, nowTime: TimeOfDay): MealView | null {
  const now = timeSortKey(nowTime);
  return view.meals.find((m) => m.status === "pendente" && timeSortKey(m.time) >= now) ?? null;
}

export function newDayItem(entry: FoodEntry, amount: number, portion: ItemPortion | null, id: string, slot: string | null = null): DayItem {
  return { ...snapshotOf(entry, amount, portion), id, eaten: true, slot };
}

export interface MealShare {
  key: string;
  name: string;
  time: TimeOfDay;
  kcal: number;
  /** Fração do total (0 a 1). */
  share: number;
}

/**
 * Distribuição das calorias por refeição. Usa o consumido; se nada foi consumido ainda,
 * mostra a distribuição planejada (basis = "planejado").
 */
export function mealDistribution(view: DayView): { basis: "consumido" | "planejado"; total: number; meals: MealShare[] } {
  const consumedTotal = view.totals.consumed.kcal;
  const basis = consumedTotal > 0 ? "consumido" : "planejado";
  const source = view.meals
    .filter((m) => (basis === "consumido" ? m.status === "consumida" : m.status !== "ignorada"))
    .map((m) => ({ m, kcal: basis === "consumido" ? m.consumedTotals.kcal : m.plannedTotals.kcal }))
    .filter((x) => x.kcal > 0);
  const total = source.reduce((s, x) => s + x.kcal, 0);
  return {
    basis,
    total,
    meals: source.map(({ m, kcal }) => ({ key: m.key, name: m.name, time: m.time, kcal, share: total > 0 ? kcal / total : 0 })),
  };
}

// ---------- Validação estrutural (banco e backup) ----------

export function isDayMealRecord(v: unknown): v is DayMeal {
  if (!isPlainObject(v)) return false;
  if (Object.keys(v).sort().join(",") !== "createdAt,customized,dayKey,id,items,name,planMealId,planned,status,statusAt,time,updatedAt") return false;
  const { items, planned } = v;
  return (
    typeof v.id === "string" &&
    v.id.length > 0 &&
    isDayKey(v.dayKey) &&
    (v.planMealId === null || (typeof v.planMealId === "string" && v.planMealId.length > 0)) &&
    typeof v.name === "string" &&
    v.name.length >= 1 &&
    v.name.length <= MEAL_NAME_MAX &&
    isTimeOfDay(v.time) &&
    typeof v.status === "string" &&
    (MEAL_STATUSES as readonly string[]).includes(v.status) &&
    Array.isArray(planned) &&
    planned.every((p) => isItemSnapshot(p)) &&
    Array.isArray(items) &&
    items.every(
      (i) =>
        isItemSnapshot(i, ["eaten", "id", "slot"]) &&
        typeof (i as DayItem).id === "string" &&
        typeof (i as DayItem).eaten === "boolean" &&
        ((i as DayItem).slot === null || (typeof (i as DayItem).slot === "string" && ((i as DayItem).slot as string).length > 0)),
    ) &&
    typeof v.customized === "boolean" &&
    (v.statusAt === null || isIsoDateTime(v.statusAt)) &&
    isIsoDateTime(v.createdAt) &&
    isIsoDateTime(v.updatedAt)
  );
}

export function isNutritionDayRecord(v: unknown): v is NutritionDay {
  return (
    isPlainObject(v) &&
    Object.keys(v).sort().join(",") === "closedAt,dayKey,dietId" &&
    isDayKey(v.dayKey) &&
    (v.closedAt === null || isIsoDateTime(v.closedAt)) &&
    (v.dietId === null || (typeof v.dietId === "string" && v.dietId.length > 0)) &&
    // Registro sem encerramento só existe para guardar a dieta escolhida.
    (v.closedAt !== null || v.dietId !== null)
  );
}
