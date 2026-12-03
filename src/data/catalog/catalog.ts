// Catálogo embutido no app (somente leitura, sem chamadas externas). Ver tools/catalog/ para fontes e conferência.
import { createCatalog, type Catalog } from "../../domain/nutrition/catalog.ts";
import { CATALOG_ALIASES, CATALOG_GROUPS, CATALOG_PORTIONS, CATALOG_ROWS } from "./catalogData.ts";

let catalog: Catalog | null = null;

export function getCatalog(): Catalog {
  catalog ??= createCatalog(CATALOG_GROUPS, CATALOG_ROWS, CATALOG_ALIASES, CATALOG_PORTIONS);
  return catalog;
}
