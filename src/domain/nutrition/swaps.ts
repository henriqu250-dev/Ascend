// Trocas de alimento e opções da refeição inteira, previstas na dieta e escolhidas no Dia.
//
// Regras (docs/dieta-trocas.md):
// - Cada item do dia guarda o item da dieta cujo lugar ocupa (`slot`). Trocar substitui todos os itens daquele lugar,
//   na mesma posição; voltar ao original deixa a refeição igual ao plano.
// - A troca vale só para o dia: a dieta não muda.
// - Quantidade equivalente = mesma energia do original, arredondada na medida (meia unidade ou fatia) ou a cada 5.
import { itemsTotal, type Totals } from "./calc.ts";
import { snapshotOf, type FoodEntry } from "./entries.ts";
import { REFERENCE_MAX } from "./food.ts";
import { describeQuantity, editableFromSnapshot, parseQuantity, type EditableItem } from "./items.ts";
import type { ItemPortion, ItemSnapshot, PlanAltItem, PlanItem, PlanMeal } from "./types.ts";

/** Medidas contáveis: a quantidade equivalente vira meia unidade/fatia, nunca "0,37 unidade". */
const COUNTABLE = /^(unidade|fatia)/i;

/**
 * Quantidade de um alimento com a mesma energia (kcal) informada.
 * Com medida contável (unidade, fatia), arredonda para meia medida (mínimo meia); senão, a cada 5 (mínimo 5).
 */
export function equivalentQuantity(kcal: number, entry: Pick<FoodEntry, "per" | "referenceAmount" | "portions" | "unit">): { amount: number; portion: ItemPortion | null } {
  const perUnit = entry.per.kcal / entry.referenceAmount;
  if (!(kcal > 0) || !(perUnit > 0)) return { amount: entry.referenceAmount, portion: null };
  const raw = kcal / perUnit;
  const countable = entry.portions.find((p) => COUNTABLE.test(p.label));
  if (countable) {
    const count = Math.max(0.5, Math.round((raw / countable.amount) * 2) / 2);
    return { amount: Math.min(count * countable.amount, REFERENCE_MAX), portion: { label: countable.label, amount: countable.amount, count } };
  }
  const step = entry.unit === "un" ? 0.5 : 5;
  return { amount: Math.min(Math.max(step, Math.round(raw / step) * step), REFERENCE_MAX), portion: null };
}

/** Item da dieta (da refeição ou de uma opção da refeição inteira) que ocupa um lugar. */
export function findSlot(meal: PlanMeal, slot: string): { item: PlanItem; optionId: string | null } | null {
  const main = meal.items.find((i) => i.id === slot);
  if (main) return { item: main, optionId: null };
  for (const o of meal.options) {
    const item = o.items.find((i) => i.id === slot);
    if (item) return { item, optionId: o.id };
  }
  return null;
}

export interface SwapChoice {
  /** "original" ou o id da troca. */
  key: string;
  /** Nome da troca ou dos alimentos ("Pão, trigo, forma, integral"). */
  title: string;
  /** Quantidades ("2 × fatia média (50 g)"). */
  detail: string;
  isOriginal: boolean;
  items: ItemSnapshot[];
  totals: Totals;
}

function snapshots(items: readonly PlanAltItem[], entries: ReadonlyMap<string, FoodEntry>): ItemSnapshot[] | null {
  const out: ItemSnapshot[] = [];
  for (const i of items) {
    const entry = entries.get(i.foodId);
    if (!entry) return null;
    out.push(snapshotOf(entry, i.amount, i.portion));
  }
  return out;
}

function choice(key: string, name: string | null, items: ItemSnapshot[], isOriginal: boolean): SwapChoice {
  return {
    key,
    title: name ?? items.map((s) => s.name).join(" + "),
    detail: items.map((s) => (items.length > 1 ? `${s.name}: ` : "") + describeQuantity(s.amount, s.unit, s.portion)).join("; "),
    isOriginal,
    items,
    totals: itemsTotal(items),
  };
}

/**
 * Escolhas para um lugar da refeição: o original e as trocas da dieta.
 * Sem trocas (ou sem o item na dieta), a lista é vazia. Trocas com alimento que não existe mais ficam de fora.
 */
export function swapChoices(meal: PlanMeal | null, slot: string | null, entries: ReadonlyMap<string, FoodEntry>): SwapChoice[] {
  if (!meal || !slot) return [];
  const found = findSlot(meal, slot);
  if (!found || found.item.alternatives.length === 0) return [];
  const original = snapshots([found.item], entries);
  if (!original) return [];
  const out = [choice("original", null, original, true)];
  for (const alt of found.item.alternatives) {
    const items = snapshots(alt.items, entries);
    if (items) out.push(choice(alt.id, alt.name, items, false));
  }
  return out;
}

function amountOf(item: EditableItem): number | null {
  const parsed = parseQuantity(item);
  return "error" in parsed ? null : parsed.amount;
}

function sameItems(items: readonly EditableItem[], snaps: readonly ItemSnapshot[]): boolean {
  return items.length === snaps.length && items.every((item, i) => {
    const s = snaps[i];
    const amount = amountOf(item);
    return s !== undefined && amount !== null && item.foodId === s.foodId && Math.abs(amount - s.amount) < 1e-6;
  });
}

/** A escolha em uso no lugar (alimentos e quantidades iguais), ou null se foi ajustada à mão. */
export function currentChoiceKey(items: readonly EditableItem[], slot: string, choices: readonly SwapChoice[]): string | null {
  const inSlot = items.filter((i) => i.slot === slot);
  return choices.find((c) => sameItems(inSlot, c.items))?.key ?? null;
}

/** Põe a escolha no lugar dos itens daquele lugar, na mesma posição. Os itens novos são marcados como comidos. */
export function applySwap(items: readonly EditableItem[], slot: string, picked: SwapChoice, newId: () => string): EditableItem[] {
  const replacement = picked.items.map((s) => editableFromSnapshot(s, newId(), true, slot));
  const first = items.findIndex((i) => i.slot === slot);
  if (first < 0) return [...items, ...replacement];
  const rest = items.filter((i, index) => index < first || i.slot !== slot);
  return [...rest.slice(0, first), ...replacement, ...rest.slice(first)];
}

// ---------- Opções da refeição inteira ----------

export interface MealOptionChoice {
  /** "principal" ou o id da opção. */
  key: string;
  name: string;
  items: Array<ItemSnapshot & { slot: string }>;
  totals: Totals;
}

function planSnapshots(items: readonly PlanItem[], entries: ReadonlyMap<string, FoodEntry>): Array<ItemSnapshot & { slot: string }> {
  const out: Array<ItemSnapshot & { slot: string }> = [];
  for (const i of items) {
    const entry = entries.get(i.foodId);
    if (entry) out.push({ ...snapshotOf(entry, i.amount, i.portion), slot: i.id });
  }
  return out;
}

/** "Principal" e as opções da refeição inteira; vazio quando a refeição não tem opções. */
export function mealOptionChoices(meal: PlanMeal | null, entries: ReadonlyMap<string, FoodEntry>): MealOptionChoice[] {
  if (!meal || meal.options.length === 0) return [];
  const principal = planSnapshots(meal.items, entries);
  return [
    { key: "principal", name: "Principal", items: principal, totals: itemsTotal(principal) },
    ...meal.options.map((o) => {
      const items = planSnapshots(o.items, entries);
      return { key: o.id, name: o.name, items, totals: itemsTotal(items) };
    }),
  ];
}

/** Opção em uso: todos os itens vêm da principal ou de uma mesma opção (trocas incluídas). Senão, null. */
export function currentOptionKey(items: readonly EditableItem[], meal: PlanMeal | null): string | null {
  if (!meal || items.length === 0) return null;
  let key: string | null = null;
  for (const item of items) {
    const found = item.slot ? findSlot(meal, item.slot) : null;
    if (!found) return null;
    const k = found.optionId ?? "principal";
    if (key !== null && key !== k) return null;
    key = k;
  }
  return key;
}

/** Itens da refeição para uma opção (todos comidos, cada um com o seu lugar). */
export function applyMealOption(picked: MealOptionChoice, newId: () => string): EditableItem[] {
  return picked.items.map(({ slot, ...s }) => editableFromSnapshot(s, newId(), true, slot));
}
