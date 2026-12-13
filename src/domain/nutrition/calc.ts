// Cálculos nutricionais em precisão total; arredondamento só na exibição.
//
// Valor consumido = valor por porção de referência × quantidade ÷ porção de referência
// (para a referência padrão de 100 g: valor por 100 g × gramas ÷ 100).
//
// Macronutriente não informado em um alimento próprio não vira zero escondido: o total soma o que
// é conhecido e conta quantos itens ficaram sem aquele dado, para a tela avisar.
import type { DayItem, FoodValues, ItemSnapshot, Nutrients } from "./types.ts";

export const ZERO: Nutrients = Object.freeze({ kcal: 0, protein: 0, carbs: 0, fat: 0 });

export type MacroKey = "protein" | "carbs" | "fat";
export const MACRO_KEYS: readonly MacroKey[] = ["protein", "carbs", "fat"];

export interface Totals extends Nutrients {
  /** Quantos itens não informaram cada macronutriente (o total desse macro é um mínimo). */
  missing: Record<MacroKey, number>;
}

export const EMPTY_TOTALS: Totals = Object.freeze({ kcal: 0, protein: 0, carbs: 0, fat: 0, missing: Object.freeze({ protein: 0, carbs: 0, fat: 0 }) });

function emptyTotals(): Totals {
  return { kcal: 0, protein: 0, carbs: 0, fat: 0, missing: { protein: 0, carbs: 0, fat: 0 } };
}

/** Valores para a quantidade informada, a partir dos valores por porção de referência. */
export function scaleValues(per: FoodValues, referenceAmount: number, amount: number): FoodValues {
  const f = referenceAmount > 0 ? amount / referenceAmount : 0;
  const s = (v: number | null) => (v === null ? null : v * f);
  return { kcal: per.kcal * f, protein: s(per.protein), carbs: s(per.carbs), fat: s(per.fat) };
}

export function itemValues(item: Pick<ItemSnapshot, "per" | "referenceAmount" | "amount">): FoodValues {
  return scaleValues(item.per, item.referenceAmount, item.amount);
}

export function addValues(totals: Totals, values: FoodValues): Totals {
  const out: Totals = { ...totals, missing: { ...totals.missing } };
  out.kcal += values.kcal;
  for (const key of MACRO_KEYS) {
    const v = values[key];
    if (v === null) out.missing[key] += 1;
    else out[key] += v;
  }
  return out;
}

export function addTotals(a: Totals, b: Totals): Totals {
  return {
    kcal: a.kcal + b.kcal,
    protein: a.protein + b.protein,
    carbs: a.carbs + b.carbs,
    fat: a.fat + b.fat,
    missing: { protein: a.missing.protein + b.missing.protein, carbs: a.missing.carbs + b.missing.carbs, fat: a.missing.fat + b.missing.fat },
  };
}

export function sumTotals(list: readonly Totals[]): Totals {
  return list.reduce(addTotals, emptyTotals());
}

export function itemsTotal(items: readonly Pick<ItemSnapshot, "per" | "referenceAmount" | "amount">[]): Totals {
  return items.reduce((acc, item) => addValues(acc, itemValues(item)), emptyTotals());
}

/** Soma só dos itens marcados como comidos. */
export function eatenTotal(items: ReadonlyArray<Pick<DayItem, "eaten" | "per" | "referenceAmount" | "amount">>): Totals {
  return itemsTotal(items.filter((i) => i.eaten));
}

export function hasMissing(t: Totals): boolean {
  return t.missing.protein + t.missing.carbs + t.missing.fat > 0;
}

/** Diferença para exibição neutra: positiva = acima, negativa = abaixo. */
export function kcalDifference(consumed: Nutrients, reference: number): number {
  return consumed.kcal - reference;
}
