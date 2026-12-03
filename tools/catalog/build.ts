// Gera src/data/catalog/catalogData.ts a partir das fontes conferidas (TACO e TBCA).
// Uso: node tools/catalog/build.ts   (falha se as fontes não baterem)
import { writeFileSync } from "node:fs";
import path from "node:path";
import { buildCatalog, CATALOG_DIR, GROUPS, TACO_EXCLUDED } from "./sources.ts";

const result = buildCatalog();
if (result.problems.length) {
  console.error("O catálogo não foi gerado:\n- " + result.problems.join("\n- "));
  process.exit(1);
}

const rows = result.foods.map((f) => [f.id, f.name, f.group, f.kcal, f.protein, f.fat, f.carbs]);
const aliases = Object.fromEntries(result.foods.filter((f) => f.aliases.length).map((f) => [f.id, f.aliases]));
const portions = Object.fromEntries(
  Object.entries(result.portions).map(([id, list]) => [id, list.map((p) => [p.label, p.grams, p.source, p.note])]),
);

const out = `// Gerado por tools/catalog/build.ts a partir de tools/catalog/ — não editar à mão.
// Fontes: TACO 4ª ed. (NEPA/UNICAMP, 2011) e TBCA (USP/FoRC). Valores por 100 g de parte comestível.
// Itens da TACO fora do catálogo: ${Object.keys(TACO_EXCLUDED).join(", ")} (motivos em tools/catalog/sources.ts).
import type { CatalogPortionRow, CatalogRow } from "../../domain/nutrition/catalog.ts";

export const CATALOG_GROUPS: readonly string[] = ${JSON.stringify(GROUPS)};

/** [id, nome, grupo, kcal, proteína, gorduras, carboidratos] */
export const CATALOG_ROWS: readonly CatalogRow[] = ${JSON.stringify(rows)};

export const CATALOG_ALIASES: Readonly<Record<string, readonly string[]>> = ${JSON.stringify(aliases)};

/** [rótulo, gramas, fonte, nota] */
export const CATALOG_PORTIONS: Readonly<Record<string, readonly CatalogPortionRow[]>> = ${JSON.stringify(portions)};
`;

const target = path.resolve(CATALOG_DIR, "../../src/data/catalog/catalogData.ts");
writeFileSync(target, out);
console.log(`catálogo: ${rows.length} alimentos (${result.foods.filter((f) => f.source === "TACO").length} TACO, ${result.foods.filter((f) => f.source === "TBCA").length} TBCA), medidas para ${Object.keys(portions).length} alimentos`);
console.log(`avisos (${result.warnings.length}):\n- ${result.warnings.join("\n- ")}`);
