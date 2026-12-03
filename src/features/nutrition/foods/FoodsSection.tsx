import { useMemo, useState } from "react";
import { getCatalog } from "../../../data/catalog/catalog.ts";
import { CATALOG_SOURCES_NOTE } from "../../../domain/nutrition/catalog.ts";
import { searchEntries, type FoodEntry } from "../../../domain/nutrition/entries.ts";
import { missingMacros } from "../../../domain/nutrition/food.ts";
import type { Food } from "../../../domain/nutrition/types.ts";
import { Button, GroupedList, ListRow, SearchField, Section, SegmentedControl } from "../../../ui/index.ts";
import { IconAdd } from "../../../ui/icons.ts";
import { sourceTag } from "../shared/labels.tsx";
import { useEntries, useNutrition } from "../state.ts";
import { CatalogFoodSheet } from "./CatalogFoodSheet.tsx";
import { FoodEditorSheet } from "./FoodEditorSheet.tsx";
import { perLine } from "./FoodPickerSheet.tsx";

type Scope = "todos" | "meus";

function detailOf(entry: FoodEntry): string {
  const missing = entry.kind === "custom" ? missingMacros(entry.per) : [];
  return missing.length ? `${perLine(entry)}. Sem ${missing.join(", ")}.` : perLine(entry);
}

/** Catálogo (TACO/TBCA) e alimentos próprios: busca, detalhes, cadastro e edição. */
export function FoodsSection() {
  const { foods } = useNutrition();
  const entries = useEntries();
  const [query, setQuery] = useState("");
  const [scope, setScope] = useState<Scope>("todos");
  const [showArchived, setShowArchived] = useState(false);
  const [editor, setEditor] = useState<{ food: Food | null; initialName: string } | null>(null);
  const [catalogEntry, setCatalogEntry] = useState<FoodEntry | null>(null);

  const results = useMemo(
    () => searchEntries(entries.values(), query, { limit: 60, kind: scope === "meus" ? "custom" : undefined, includeArchived: scope === "meus" && showArchived }),
    [entries, query, scope, showArchived],
  );
  // Sem busca em "Seus alimentos": todos os próprios, em ordem alfabética.
  const mine = useMemo(
    () => [...entries.values()].filter((e) => e.kind === "custom" && (showArchived || !e.archived)).sort((a, b) => a.name.localeCompare(b.name, "pt-BR")),
    [entries, showArchived],
  );
  const list = scope === "meus" && !query.trim() ? mine : results;

  function open(entry: FoodEntry) {
    if (entry.kind === "catalog") setCatalogEntry(entry);
    else setEditor({ food: foods.find((f) => f.id === entry.id) ?? null, initialName: "" });
  }

  return (
    <div className="screen-stack">
      <div className="toolbar">
        <SearchField label="Buscar alimento" value={query} onChange={setQuery} placeholder="Ex.: feijão cozido" />
        <Button variant="primary" icon={<IconAdd />} onClick={() => setEditor({ food: null, initialName: query.trim() })}>
          Novo alimento
        </Button>
      </div>
      <SegmentedControl
        legend="Mostrar"
        name="foods-scope"
        value={scope}
        options={[
          { value: "todos" as Scope, label: `Todos (${getCatalog().foods.length + foods.length})` },
          { value: "meus" as Scope, label: `Seus (${foods.length})` },
        ]}
        onChange={setScope}
      />
      {list.length > 0 ? (
        <GroupedList label="Alimentos">
          {list.map((e) => (
            <ListRow key={e.id} title={e.name} trailing={sourceTag(e)} detail={detailOf(e)} onClick={() => open(e)} />
          ))}
        </GroupedList>
      ) : (
        <div className="inline-empty">
          <p>
            {query.trim()
              ? `Nada encontrado para "${query.trim()}".`
              : scope === "meus"
                ? "Você ainda não cadastrou alimentos. Cadastre os produtos que não estão na tabela, com os valores do rótulo."
                : "Digite para buscar entre os alimentos da tabela. Os que você usar aparecem aqui primeiro."}
          </p>
          {query.trim() || scope === "meus" ? (
            <Button icon={<IconAdd />} onClick={() => setEditor({ food: null, initialName: query.trim() })}>
              {query.trim() ? `Cadastrar "${query.trim()}"` : "Cadastrar alimento"}
            </Button>
          ) : null}
        </div>
      )}
      {scope === "meus" && foods.some((f) => f.archived) ? (
        <label className="check-line">
          <input type="checkbox" className="check" checked={showArchived} onChange={(e) => setShowArchived(e.currentTarget.checked)} />
          Mostrar arquivados
        </label>
      ) : null}
      <Section title="Fontes dos valores">
        <p className="section-note">{CATALOG_SOURCES_NOTE} Alimentos que você cadastra usam os valores que você informar.</p>
      </Section>
      <FoodEditorSheet open={editor !== null} food={editor?.food ?? null} initialName={editor?.initialName ?? ""} onClose={() => setEditor(null)} />
      <CatalogFoodSheet entry={catalogEntry} onClose={() => setCatalogEntry(null)} />
    </div>
  );
}
