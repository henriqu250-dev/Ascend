// Cálculos nutricionais em precisão total; arredondamento só na exibição.
import type { DayItem, ItemSnapshot, Nutrients } from "./types.ts";

export const ZERO: Nutrients = Object.freeze({ kcal: 0, protein: 0, carbs: 0, fat: 0 });

/** Valores por porção de referência → valores para a quantidade informada. */
export function scaleNutrients(per: Nutrients, referenceAmount: number, amount: number): Nutrients {
  const f = referenceAmount > 0 ? amount / referenceAmount : 0;
  return { kcal: per.kcal * f, protein: per.protein * f, carbs: per.carbs * f, fat: per.fat * f };
}

export function addNutrients(a: Nutrients, b: Nutrients): Nutrients {
  return { kcal: a.kcal + b.kcal, protein: a.protein + b.protein, carbs: a.carbs + b.carbs, fat: a.fat + b.fat };
}

export function sumNutrients(list: readonly Nutrients[]): Nutrients {
  return list.reduce(addNutrients, { ...ZERO });
}

export function itemNutrients(item: ItemSnapshot): Nutrients {
  return scaleNutrients(item.per, item.referenceAmount, item.amount);
}

export function itemsTotal(items: readonly ItemSnapshot[]): Nutrients {
  return sumNutrients(items.map(itemNutrients));
}

/** Soma só dos itens marcados como comidos. */
export function eatenTotal(items: readonly DayItem[]): Nutrients {
  return sumNutrients(items.filter((i) => i.eaten).map(itemNutrients));
}

/** Diferença para exibição neutra: positiva = acima, negativa = abaixo. */
export function kcalDifference(consumed: Nutrients, reference: number): number {
  return consumed.kcal - reference;
}
