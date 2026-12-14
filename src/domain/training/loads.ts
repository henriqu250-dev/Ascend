// Cargas, repetições e segundos: leitura, normalização, passo dos botões e exibição.
// Cargas em kg com precisão de grama; os botões − e + somam em gramas inteiras para não acumular erro.
import { parseDecimal } from "../nutrition/numbers.ts";
import { LIMITS } from "./types.ts";

export type ParseResult<T> = { ok: true; value: T } | { ok: false; error: string };

const GRAMS = 1000;

/** kg → gramas inteiras. */
export const toGrams = (kg: number): number => Math.round(kg * GRAMS);

/** Normaliza para a precisão guardada (3 casas, grama). */
export const normalizeLoad = (kg: number): number => Math.round(kg * GRAMS) / GRAMS;

export function isLoad(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= LIMITS.loadMax && normalizeLoad(v) === v;
}

export function isLoadStep(v: unknown): v is number {
  return (
    typeof v === "number" &&
    Number.isFinite(v) &&
    v >= LIMITS.loadStepMin &&
    v <= LIMITS.loadStepMax &&
    Math.round(v * 100) / 100 === v
  );
}

export const isReps = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= LIMITS.repsMax;

export const isSeconds = (v: unknown): v is number =>
  typeof v === "number" && Number.isInteger(v) && v >= LIMITS.secondsMin && v <= LIMITS.secondsMax;

export const isRestSec = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= LIMITS.restMax;

/** Descanso que pode ser planejado: de 2 min (LIMITS.restPlanMin) a 30 min. Os registros guardados aceitam de 0 em diante (histórico). */
export const isPlanRestSec = (v: unknown): v is number => isRestSec(v) && v >= LIMITS.restPlanMin;

/** Carga digitada ("42,5", "42.5", "1,25"). Vazio = sem carga. */
export function parseLoad(text: string): ParseResult<number | null> {
  if (text.trim() === "") return { ok: true, value: null };
  const n = parseDecimal(text);
  if (n === null) return { ok: false, error: "Digite um número, como 42,5." };
  if (n > LIMITS.loadMax) return { ok: false, error: `A carga vai até ${formatLoad(LIMITS.loadMax)} kg.` };
  if (normalizeLoad(n) !== n) return { ok: false, error: "Use no máximo 3 casas decimais." };
  return { ok: true, value: n };
}

/** Passo dos botões, em kg: de 0,1 a 50, até 2 casas. */
export function parseLoadStep(text: string): ParseResult<number> {
  const n = parseDecimal(text);
  if (n === null) return { ok: false, error: "Digite um número, como 1,25." };
  if (n < LIMITS.loadStepMin || n > LIMITS.loadStepMax) return { ok: false, error: "O passo vai de 0,1 a 50 kg." };
  if (Math.round(n * 100) / 100 !== n) return { ok: false, error: "Use no máximo 2 casas decimais." };
  return { ok: true, value: n };
}

function parseInteger(text: string, min: number, max: number, what: string): ParseResult<number | null> {
  const t = text.trim();
  if (t === "") return { ok: true, value: null };
  if (!/^\d+$/.test(t)) return { ok: false, error: `Digite ${what} em número inteiro.` };
  const n = Number(t);
  if (n < min || n > max) return { ok: false, error: `Use de ${min} a ${max.toLocaleString("pt-BR")}.` };
  return { ok: true, value: n };
}

export const parseReps = (text: string) => parseInteger(text, 0, LIMITS.repsMax, "as repetições");
export const parseSeconds = (text: string) => parseInteger(text, LIMITS.secondsMin, LIMITS.secondsMax, "os segundos");

/**
 * Um toque em − ou +: soma ou subtrai o passo em gramas inteiras, entre 0 e o limite.
 * Sem carga: + começa no passo; − continua sem carga.
 */
export function stepLoad(current: number | null, step: number, direction: 1 | -1): number | null {
  if (current === null) return direction === 1 ? normalizeLoad(Math.min(step, LIMITS.loadMax)) : null;
  const grams = toGrams(current) + direction * toGrams(step);
  return Math.min(Math.max(grams, 0), LIMITS.loadMax * GRAMS) / GRAMS;
}

/** Repetições ±1, entre 0 e o limite. */
export function stepReps(current: number | null, direction: 1 | -1): number {
  const next = (current ?? 0) + direction;
  return Math.min(Math.max(next, 0), LIMITS.repsMax);
}

/** Carga para exibir: até 3 casas, sem zeros à direita (42,5; 1,25; 0,125). */
export function formatLoad(kg: number): string {
  return normalizeLoad(kg).toLocaleString("pt-BR", { maximumFractionDigits: 3 });
}

/** "42,5 kg" ou "—" sem carga. */
export function formatLoadKg(kg: number | null): string {
  return kg === null ? "—" : `${formatLoad(kg)} kg`;
}

/** Texto para um campo de edição (sem separador de milhar). */
export function loadInputText(kg: number | null): string {
  return kg === null ? "" : normalizeLoad(kg).toLocaleString("pt-BR", { maximumFractionDigits: 3, useGrouping: false });
}
