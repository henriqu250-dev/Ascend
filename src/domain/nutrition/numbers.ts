// Entrada e exibição de números no padrão brasileiro.
import type { Nutrients } from "./types.ts";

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

export function formatMacros(n: Nutrients): string {
  return `P ${formatGrams(n.protein)} g, C ${formatGrams(n.carbs)} g, G ${formatGrams(n.fat)} g`;
}
