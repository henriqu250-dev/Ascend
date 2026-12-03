// Entrada e exibição de números no padrão brasileiro.
import type { FoodUnit, FoodValues } from "./types.ts";

/**
 * Lê um número digitado: "12,5", "12.5", "1.234,5", ",5". Sem sinal negativo.
 * Retorna null quando vazio ou inválido.
 */
export function parseDecimal(input: string): number | null {
  const t = input.trim().replace(/\s+/g, "");
  if (t === "") return null;
  let normalized: string;
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(t)) normalized = t.replace(/\./g, "").replace(",", ".");
  else if (/^\d+([.,]\d+)?$/.test(t)) normalized = t.replace(",", ".");
  else if (/^[.,]\d+$/.test(t)) normalized = `0${t.replace(",", ".")}`;
  else return null;
  const n = Number(normalized);
  return Number.isFinite(n) ? n : null;
}

/** Número para um campo de edição (sem separador de milhar): 12.5 → "12,5". */
export function toInputText(n: number, maxFractionDigits = 2): string {
  return n.toLocaleString("pt-BR", { maximumFractionDigits: maxFractionDigits, useGrouping: false });
}

export function formatNumber(n: number, maxFractionDigits = 1): string {
  return n.toLocaleString("pt-BR", { maximumFractionDigits: maxFractionDigits });
}

/** kcal inteiras: 1419.6 → "1.420". */
export function formatKcal(n: number): string {
  return Math.round(n).toLocaleString("pt-BR");
}

/** Gramas com uma casa: 12.46 → "12,5". */
export function formatGrams(n: number): string {
  return formatNumber(Math.round(n * 10) / 10, 1);
}

/**
 * Um macronutriente para exibição: "12,5 g"; "não informado" quando o valor falta;
 * "≥ 12,5 g" quando um total soma itens com e sem o dado (o valor é um mínimo).
 */
export function formatMacroValue(value: number | null, missing = 0): string {
  if (value === null) return "não informado";
  return `${missing > 0 ? "≥ " : ""}${formatGrams(value)} g`;
}

type MacroSource = Pick<FoodValues, "protein" | "carbs" | "fat"> & { missing?: Partial<Record<"protein" | "carbs" | "fat", number>> };

/** "P 12,5 g, C 30 g, G 4 g" (com "–" para dado não informado e "≥" para totais incompletos). */
export function formatMacros(n: MacroSource): string {
  const part = (label: string, v: number | null, missing = 0) => (v === null ? `${label} –` : `${label} ${missing > 0 ? "≥ " : ""}${formatGrams(v)} g`);
  return [part("P", n.protein, n.missing?.protein), part("C", n.carbs, n.missing?.carbs), part("G", n.fat, n.missing?.fat)].join(", ");
}

/** Número de uma medida: 1 → "1", 1.5 → "1,5", 0.333 → "0,33". */
export function formatCount(n: number): string {
  return formatNumber(Math.round(n * 100) / 100, 2);
}

/** Quantidade na unidade base: 150 → "150 g", 1 → "1 un". */
export function formatAmount(amount: number, unit: FoodUnit): string {
  return `${formatNumber(Math.round(amount * 10) / 10, 1)} ${unit}`;
}
