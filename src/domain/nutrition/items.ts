// Itens em edição (quantidade ainda em texto), usados ao montar refeições da dieta e do dia.
// A quantidade pode ser digitada na unidade base (g, ml, un) ou em medidas (ex.: 2 fatias).
// Trocar entre as duas formas não muda a quantidade: só o jeito de mostrar.
import { addValues, EMPTY_TOTALS, itemValues, type Totals } from "./calc.ts";
import { countFromAmount, snapshotOf, type FoodEntry, type PortionOption } from "./entries.ts";
import { REFERENCE_MAX } from "./food.ts";
import { formatCount, formatNumber, parseDecimal, toInputText } from "./numbers.ts";
import type { DayItem, FoodUnit, FoodValues, ItemPortion, ItemSnapshot, PlanAlternative, PlanItem } from "./types.ts";

export interface EditableItem {
  id: string;
  foodId: string;
  name: string;
  unit: FoodUnit;
  referenceAmount: number;
  per: FoodValues;
  /** Texto digitado: número de medidas quando há medida, senão a quantidade na unidade base. */
  quantityText: string;
  portion: Pick<ItemPortion, "label" | "amount"> | null;
  eaten: boolean;
  /**
   * Quantidade exata por trás do texto mostrado (ex.: 55 g mostrados como "0,65" escumadeira).
   * Vale enquanto o texto não for editado; assim trocar de unidade ou reabrir um item não muda a quantidade.
   */
  pinned: { text: string; amount: number } | null;
  /** Item da dieta cujo lugar ocupa (no Dia). */
  slot: string | null;
  /** Na dieta: quantidade ou preparo ainda a conferir. */
  review: boolean;
  /** Na dieta: trocas previstas para o alimento. */
  alternatives: PlanAlternative[];
}

function quantityTextFor(amount: number, portion: ItemPortion | null): string {
  return portion ? toInputText(portion.count, 2) : toInputText(amount, 2);
}

export function editableFromSnapshot(s: ItemSnapshot, id: string, eaten = true, slot: string | null = null): EditableItem {
  const quantityText = quantityTextFor(s.amount, s.portion);
  return {
    id,
    foodId: s.foodId,
    name: s.name,
    unit: s.unit,
    referenceAmount: s.referenceAmount,
    per: { ...s.per },
    quantityText,
    portion: s.portion ? { label: s.portion.label, amount: s.portion.amount } : null,
    eaten,
    pinned: { text: quantityText, amount: s.amount },
    slot,
    review: false,
    alternatives: [],
  };
}

export function editableFromDayItem(i: DayItem): EditableItem {
  return editableFromSnapshot(i, i.id, i.eaten, i.slot);
}

export function editableFromEntry(entry: FoodEntry, amount: number, portion: ItemPortion | null, id: string): EditableItem {
  return editableFromSnapshot(snapshotOf(entry, amount, portion), id, true);
}

export function editableFromPlanItem(item: PlanItem, entries: ReadonlyMap<string, FoodEntry>): EditableItem | null {
  const entry = entries.get(item.foodId);
  return entry ? { ...editableFromEntry(entry, item.amount, item.portion, item.id), review: item.review, alternatives: item.alternatives } : null;
}

export type ParsedQuantity = { amount: number; portion: ItemPortion | null } | { error: string };

/** Lê a quantidade digitada: medidas × peso da medida, ou a quantidade direta. */
export function parseQuantity(item: Pick<EditableItem, "quantityText" | "portion" | "pinned">): ParsedQuantity {
  const n = parseDecimal(item.quantityText);
  if (n === null) return { error: item.quantityText.trim() === "" ? "Informe a quantidade." : "Use apenas números." };
  if (n <= 0) return { error: "Precisa ser maior que zero." };
  // Texto intacto desde a troca de unidade (ou desde que o item foi aberto): vale a quantidade exata.
  const exact = item.pinned && item.pinned.text === item.quantityText ? item.pinned.amount : null;
  const amount = exact ?? (item.portion ? n * item.portion.amount : n);
  if (amount > REFERENCE_MAX) return { error: `A quantidade passa de ${REFERENCE_MAX.toLocaleString("pt-BR")}.` };
  if (!item.portion) return { amount, portion: null };
  const count = exact !== null ? exact / item.portion.amount : n;
  return { amount, portion: { label: item.portion.label, amount: item.portion.amount, count } };
}

/** Valores com a quantidade digitada (zero enquanto o texto é inválido). */
export function editableValues(item: EditableItem): FoodValues {
  const parsed = parseQuantity(item);
  return itemValues({ per: item.per, referenceAmount: item.referenceAmount, amount: "error" in parsed ? 0 : parsed.amount });
}

/** Total dos itens em edição (atualiza enquanto se digita; quantidades inválidas contam zero). */
export function editableTotal(items: readonly EditableItem[]): Totals {
  return items.reduce<Totals>((acc, item) => addValues(acc, editableValues(item)), EMPTY_TOTALS);
}

/** Passa a digitar na unidade base, mantendo a quantidade exata. */
export function toBaseUnit(item: EditableItem): EditableItem {
  if (!item.portion) return item;
  const parsed = parseQuantity(item);
  if ("error" in parsed) return { ...item, portion: null, quantityText: "", pinned: null };
  const text = toInputText(parsed.amount, 2);
  return { ...item, portion: null, quantityText: text, pinned: { text, amount: parsed.amount } };
}

/** Passa a digitar em medidas, mantendo a quantidade exata (o texto pode mostrar 0,65 para 55 g de 85 g). */
export function toPortion(item: EditableItem, option: Pick<PortionOption, "label" | "amount">): EditableItem {
  const parsed = parseQuantity(item);
  const portion = { label: option.label, amount: option.amount };
  if ("error" in parsed) return { ...item, portion, quantityText: "1", pinned: null };
  const text = toInputText(Math.round(countFromAmount(parsed.amount, option) * 100) / 100, 2);
  return { ...item, portion, quantityText: text, pinned: { text, amount: parsed.amount } };
}

/** "2 × fatia média (50 g)" ou "150 g". */
export function describeQuantity(amount: number, unit: FoodUnit, portion: ItemPortion | null): string {
  const base = `${formatNumber(Math.round(amount * 10) / 10, 1)} ${unit}`;
  return portion ? `${formatCount(portion.count)} × ${portion.label} (${base})` : base;
}

/** Converte para itens de dia/dieta, validando cada quantidade. Erros por id do item. */
export function parseEditableItems(items: readonly EditableItem[]): { ok: true; items: DayItem[] } | { ok: false; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  const out: DayItem[] = [];
  for (const item of items) {
    const parsed = parseQuantity(item);
    if ("error" in parsed) errors[item.id] = parsed.error;
    else
      out.push({
        id: item.id,
        foodId: item.foodId,
        name: item.name,
        unit: item.unit,
        referenceAmount: item.referenceAmount,
        per: { ...item.per },
        amount: parsed.amount,
        portion: parsed.portion,
        eaten: item.eaten,
        slot: item.slot,
      });
  }
  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, items: out };
}
