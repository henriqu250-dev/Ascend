// Visão única de alimento para busca, seleção e cálculo: catálogo (TACO/TBCA) e alimentos próprios.
import { cleanText } from "../shared/validation.ts";
import { catalogSourceLabel, type CatalogFood } from "./catalog.ts";
import type { Food, FoodPrefs, FoodUnit, FoodValues, ItemPortion, ItemSnapshot, Portion } from "./types.ts";

export type FoodKind = "catalog" | "custom";

export interface PortionOption {
  id: string;
  label: string;
  /** Quantidade de uma medida, na unidade base do alimento. */
  amount: number;
  origin: "catalog" | "user";
  /** Origem documentada (medidas do catálogo). */
  source: string | null;
  note: string | null;
}

export interface FoodEntry {
  id: string;
  name: string;
  kind: FoodKind;
  unit: FoodUnit;
  referenceAmount: number;
  per: FoodValues;
  group: string | null;
  /** Ex.: "TACO 4ª ed. (NEPA/UNICAMP), alimento nº 3". */
  sourceLabel: string | null;
  archived: boolean;
  portions: PortionOption[];
  lastUsedAt: string | null;
  useCount: number;
  /** Palavras do nome e dos apelidos, sem acentos. */
  words: string[];
  /** Nome e apelidos sem acentos (para frases como "arroz branco"). */
  phrases: string[];
}

export function searchKeyOf(text: string): string {
  return cleanText(text)
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();
}

function wordsOf(text: string): string[] {
  return searchKeyOf(text)
    .split(/[^a-z0-9%]+/)
    .filter(Boolean);
}

function userPortions(list: readonly Portion[]): PortionOption[] {
  return list.map((p) => ({ id: p.id, label: p.label, amount: p.amount, origin: "user", source: null, note: null }));
}

export function entryFromCatalog(food: CatalogFood, prefs?: FoodPrefs | null): FoodEntry {
  const phrases = [food.name, ...food.aliases].map(searchKeyOf);
  return {
    id: food.id,
    name: food.name,
    kind: "catalog",
    unit: "g",
    referenceAmount: 100,
    per: { ...food.per },
    group: food.group,
    sourceLabel: catalogSourceLabel(food),
    archived: false,
    portions: [
      ...food.portions.map<PortionOption>((p) => ({ id: p.id, label: p.label, amount: p.amount, origin: "catalog", source: p.source, note: p.note })),
      ...userPortions(prefs?.portions ?? []),
    ],
    lastUsedAt: prefs?.lastUsedAt ?? null,
    useCount: prefs?.useCount ?? 0,
    words: [...new Set(phrases.flatMap(wordsOf))],
    phrases,
  };
}

export function entryFromFood(food: Food, prefs?: FoodPrefs | null): FoodEntry {
  return {
    id: food.id,
    name: food.name,
    kind: "custom",
    unit: food.unit,
    referenceAmount: food.referenceAmount,
    per: { ...food.per },
    group: null,
    sourceLabel: null,
    archived: food.archived,
    portions: food.unit === "un" ? [] : userPortions(food.portions),
    lastUsedAt: prefs?.lastUsedAt ?? null,
    useCount: prefs?.useCount ?? 0,
    words: wordsOf(food.name),
    phrases: [searchKeyOf(food.name)],
  };
}

export function buildEntries(catalog: readonly CatalogFood[], foods: readonly Food[], prefs: ReadonlyMap<string, FoodPrefs>): Map<string, FoodEntry> {
  const map = new Map<string, FoodEntry>();
  for (const f of foods) map.set(f.id, entryFromFood(f, prefs.get(f.id)));
  for (const f of catalog) map.set(f.id, entryFromCatalog(f, prefs.get(f.id)));
  return map;
}

export interface SearchOptions {
  limit?: number;
  includeArchived?: boolean;
  kind?: FoodKind;
}

/**
 * Busca sem acentos, por palavras em qualquer ordem ("pao frances" acha "Pão, trigo, francês").
 * Cada palavra digitada precisa começar uma palavra do nome ou de um apelido.
 * Ordem: frase exata do nome ou apelido, seus alimentos, os mais usados e recentes, preparado antes de cru
 * (a não ser que a busca peça "cru") e nomes mais curtos.
 * Sem busca: os usados recentemente e os seus alimentos.
 */
export function searchEntries(entries: Iterable<FoodEntry>, query: string, options: SearchOptions = {}): FoodEntry[] {
  const limit = options.limit ?? 50;
  const tokens = wordsOf(query);
  const q = searchKeyOf(query);
  const pool: FoodEntry[] = [];
  for (const e of entries) {
    if (e.archived && !options.includeArchived) continue;
    if (options.kind && e.kind !== options.kind) continue;
    pool.push(e);
  }
  if (tokens.length === 0) {
    return pool
      .filter((e) => e.lastUsedAt !== null || e.kind === "custom")
      .sort((a, b) => (b.lastUsedAt ?? "").localeCompare(a.lastUsedAt ?? "") || Number(a.kind !== "custom") - Number(b.kind !== "custom") || a.name.localeCompare(b.name, "pt-BR"))
      .slice(0, limit);
  }
  const asksRaw = tokens.some((t) => t.startsWith("cru"));
  const scored: Array<{ e: FoodEntry; score: number }> = [];
  for (const e of pool) {
    if (!tokens.every((t) => e.words.some((w) => w.startsWith(t)))) continue;
    let score = 0;
    if (e.phrases.some((p) => p === q)) score += 1000;
    else if (e.phrases.some((p) => p.startsWith(q))) score += 400;
    else if (e.phrases.some((p) => p.includes(q))) score += 150;
    if (e.words[0]?.startsWith(tokens[0] ?? "")) score += 100;
    if (e.kind === "custom") score += 80;
    score += Math.min(e.useCount, 20) * 5;
    if (e.lastUsedAt) score += 30;
    // Quem não pediu "cru" quase sempre registra o alimento pronto: o cozido vem antes do cru.
    if (!asksRaw && e.words.some((w) => w.startsWith("cru"))) score -= 20;
    score -= e.name.length * 0.5;
    scored.push({ e, score });
  }
  return scored
    .sort((a, b) => b.score - a.score || a.e.name.localeCompare(b.e.name, "pt-BR"))
    .slice(0, limit)
    .map((s) => s.e);
}

/** Cópia dos dados do alimento para um registro (o histórico não muda se o alimento mudar). */
export function snapshotOf(entry: FoodEntry, amount: number, portion: ItemPortion | null = null): ItemSnapshot {
  return {
    foodId: entry.id,
    name: entry.name,
    unit: entry.unit,
    referenceAmount: entry.referenceAmount,
    per: { ...entry.per },
    amount,
    portion: portion ? { ...portion } : null,
  };
}

/** Medida escolhida → informação guardada no item. */
export function itemPortion(option: Pick<PortionOption, "label" | "amount">, count: number): ItemPortion {
  return { label: option.label, amount: option.amount, count };
}

/** Quantidade na unidade base para `count` medidas (sem arredondar: a precisão fica no número). */
export function amountFromPortion(option: Pick<PortionOption, "amount">, count: number): number {
  return option.amount * count;
}

/** Quantas medidas cabem em uma quantidade (para trocar de gramas para medida sem perder a quantidade). */
export function countFromAmount(amount: number, option: Pick<PortionOption, "amount">): number {
  return option.amount > 0 ? amount / option.amount : 0;
}
