// Itens em edição (texto da quantidade ainda não validado), usados no plano e no dia.
import { itemNutrients } from "../../../domain/nutrition/calc.ts";
import { snapshotOf } from "../../../domain/nutrition/food.ts";
import { parseDecimal, toInputText } from "../../../domain/nutrition/numbers.ts";
import { validateAmount } from "../../../domain/nutrition/plan.ts";
import type { DayItem, Food, FoodUnit, Nutrients, PlanItem } from "../../../domain/nutrition/types.ts";

export interface EditableItem {
  id: string;
  foodId: string;
  name: string;
  unit: FoodUnit;
  referenceAmount: number;
  per: Nutrients;
  amountText: string;
  eaten: boolean;
}

export function editableFromDayItem(i: DayItem): EditableItem {
  return { id: i.id, foodId: i.foodId, name: i.name, unit: i.unit, referenceAmount: i.referenceAmount, per: { ...i.per }, amountText: toInputText(i.amount), eaten: i.eaten };
}

export function editableFromFood(food: Food, amount: number, id: string): EditableItem {
  return editableFromDayItem({ ...snapshotOf(food, amount), id, eaten: true });
}

export function editableFromPlanItem(item: PlanItem, foodsById: ReadonlyMap<string, Food>): EditableItem | null {
  const food = foodsById.get(item.foodId);
  return food ? editableFromFood(food, item.amount, item.id) : null;
}

/** Nutrientes do item com a quantidade digitada (zero enquanto o texto é inválido). */
export function editableNutrients(item: EditableItem): Nutrients {
  const amount = parseDecimal(item.amountText) ?? 0;
  return itemNutrients({ ...item, amount: amount > 0 ? amount : 0 });
}

/** Converte para itens do dia, validando cada quantidade. */
export function toDayItems(items: readonly EditableItem[]): { ok: true; items: DayItem[] } | { ok: false; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  const out: DayItem[] = [];
  for (const item of items) {
    const amount = validateAmount(item.amountText);
    if ("error" in amount) errors[item.id] = amount.error;
    else out.push({ foodId: item.foodId, name: item.name, unit: item.unit, referenceAmount: item.referenceAmount, per: { ...item.per }, amount: amount.value, id: item.id, eaten: item.eaten });
  }
  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, items: out };
}

