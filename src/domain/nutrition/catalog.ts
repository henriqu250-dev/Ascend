// Catálogo de alimentos com valores de tabelas brasileiras (TACO e TBCA), por 100 g de parte comestível.
// Os dados vêm de src/data/catalog/catalogData.ts, gerado e conferido por tools/catalog/.
import type { Nutrients } from "./types.ts";

/** [id, nome, grupo, kcal, proteína, gorduras, carboidratos] */
export type CatalogRow = readonly [id: string, name: string, group: number, kcal: number, protein: number, fat: number, carbs: number];
/** [rótulo, gramas, fonte, nota] */
export type CatalogPortionRow = readonly [label: string, grams: number, source: string, note: string | null];

export type CatalogTable = "TACO" | "TBCA";

export interface CatalogPortion {
  id: string;
  label: string;
  /** Gramas por medida. */
  amount: number;
  source: string;
  note: string | null;
}

export interface CatalogFood {
  id: string;
  name: string;
  group: string;
  /** Sempre 100 g. */
  referenceAmount: 100;
  unit: "g";
  per: Nutrients;
  table: CatalogTable;
  code: string;
  aliases: readonly string[];
  portions: CatalogPortion[];
}

export interface Catalog {
  foods: readonly CatalogFood[];
  byId: ReadonlyMap<string, CatalogFood>;
  groups: readonly string[];
}

export function isCatalogId(id: string): boolean {
  return id.startsWith("taco:") || id.startsWith("tbca:");
}

export function createCatalog(
  groups: readonly string[],
  rows: readonly CatalogRow[],
  aliases: Readonly<Record<string, readonly string[]>>,
  portions: Readonly<Record<string, readonly CatalogPortionRow[]>>,
): Catalog {
  const foods = rows.map<CatalogFood>(([id, name, group, kcal, protein, fat, carbs]) => {
    const [table, code] = id.split(":") as [string, string];
    return {
      id,
      name,
      group: groups[group] ?? "",
      referenceAmount: 100,
      unit: "g",
      per: { kcal, protein, carbs, fat },
      table: table === "tbca" ? "TBCA" : "TACO",
      code,
      aliases: aliases[id] ?? [],
      portions: (portions[id] ?? []).map(([label, grams, source, note], i) => ({ id: `${id}#${i}`, label, amount: grams, source, note })),
    };
  });
  return { foods, byId: new Map(foods.map((f) => [f.id, f])), groups };
}

/** Identificação da origem dos valores, para mostrar junto do alimento. */
export function catalogSourceLabel(food: Pick<CatalogFood, "table" | "code">): string {
  return food.table === "TACO" ? `TACO 4ª ed. (NEPA/UNICAMP), alimento nº ${food.code}` : `TBCA (USP/FoRC), código ${food.code}`;
}

export const CATALOG_SOURCES_NOTE =
  "Valores por 100 g de parte comestível. TACO: Tabela Brasileira de Composição de Alimentos, 4ª ed. (NEPA/UNICAMP, 2011). TBCA: Tabela Brasileira de Composição de Alimentos (USP/FoRC). Medidas caseiras: TBCA.";
