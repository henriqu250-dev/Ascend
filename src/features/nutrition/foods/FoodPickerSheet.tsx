import { useEffect, useMemo, useState } from "react";
import { entryFromFood, searchEntries, type FoodEntry } from "../../../domain/nutrition/entries.ts";
import { editableFromEntry, parseQuantity, type EditableItem } from "../../../domain/nutrition/items.ts";
import { formatAmount, formatKcal, formatMacros } from "../../../domain/nutrition/numbers.ts";
import type { Food, ItemPortion } from "../../../domain/nutrition/types.ts";
import { BottomSheet, Button, GroupedList, ListRow, SearchField } from "../../../ui/index.ts";
import { IconAdd } from "../../../ui/icons.ts";
import { AmountPanel } from "../shared/AmountPanel.tsx";
import { sourceTag } from "../shared/labels.tsx";
import { newId, useEntries } from "../state.ts";
import { FoodEditorSheet } from "./FoodEditorSheet.tsx";

export interface PickedFood {
  entry: FoodEntry;
  amount: number;
  portion: ItemPortion | null;
}

interface FoodPickerSheetProps {
  open: boolean;
  onClose: () => void;
  onPick: (picked: PickedFood) => void;
  /** Texto do botão de confirmação (ex.: "Adicionar ao Almoço"). */
  confirmLabel?: string;
  /** Título da busca (padrão "Adicionar alimento"). */
  title?: string;
  /** Quantidade inicial ao escolher o alimento (ex.: a equivalente de uma troca). Padrão: a primeira medida. */
  startAmount?: (entry: FoodEntry) => { amount: number; portion: ItemPortion | null };
}

/** Valores por porção de referência, em uma linha. */
export function perLine(entry: Pick<FoodEntry, "referenceAmount" | "unit" | "per">): string {
  return `${formatAmount(entry.referenceAmount, entry.unit)}: ${formatKcal(entry.per.kcal)} kcal, ${formatMacros(entry.per)}`;
}

/**
 * Adicionar alimento em dois passos na mesma folha: buscar (catálogo + seus alimentos) e informar a quantidade.
 * Os valores aparecem calculados antes de confirmar.
 */
export function FoodPickerSheet({ open, onClose, onPick, confirmLabel = "Adicionar", title = "Adicionar alimento", startAmount }: FoodPickerSheetProps) {
  const entries = useEntries();
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<FoodEntry | null>(null);
  const [item, setItem] = useState<EditableItem | null>(null);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setSelected(null);
    setItem(null);
  }, [open]);

  function choose(entry: FoodEntry) {
    setSelected(entry);
    if (startAmount) {
      const start = startAmount(entry);
      setItem(editableFromEntry(entry, start.amount, start.portion, newId()));
      return;
    }
    // Começa pela primeira medida documentada (ex.: 1 unidade) ou pela porção de referência.
    const first = entry.portions[0];
    setItem(first ? editableFromEntry(entry, first.amount, { label: first.label, amount: first.amount, count: 1 }, newId()) : editableFromEntry(entry, entry.referenceAmount, null, newId()));
  }

  const results = useMemo(() => searchEntries(entries.values(), query, { limit: 40 }), [entries, query]);
  const parsed = item ? parseQuantity(item) : null;

  return (
    <>
      <BottomSheet
        open={open && !creating}
        onClose={onClose}
        title={selected ? selected.name : title}
        description={selected ? `${perLine(selected)}${selected.sourceLabel ? `. ${selected.sourceLabel}` : ""}` : undefined}
        actions={
          selected && item ? (
            <>
              <Button
                variant="primary"
                onClick={() => {
                  if (!parsed || "error" in parsed) return;
                  onPick({ entry: selected, amount: parsed.amount, portion: parsed.portion });
                }}
                disabled={!parsed || "error" in parsed}
              >
                {confirmLabel}
              </Button>
              <Button onClick={() => setSelected(null)}>Escolher outro</Button>
            </>
          ) : (
            <Button onClick={onClose}>Cancelar</Button>
          )
        }
      >
        {selected && item ? (
          <AmountPanel item={item} portions={selected.portions} onChange={setItem} autoFocus />
        ) : (
          <div className="picker">
            <SearchField label="Buscar alimento" value={query} onChange={setQuery} placeholder="Ex.: arroz cozido, pão francês" autoFocus />
            {results.length > 0 ? (
              <GroupedList label={query.trim() ? "Resultados" : "Usados recentemente e seus alimentos"}>
                {results.map((e) => (
                  <ListRow key={e.id} title={e.name} trailing={sourceTag(e)} detail={perLine(e)} onClick={() => choose(e)} />
                ))}
              </GroupedList>
            ) : (
              <p className="picker__empty">
                {query.trim()
                  ? `Nada encontrado para "${query.trim()}". Tente outra palavra (ex.: "cozido", "cru") ou cadastre o alimento.`
                  : "Busque entre os alimentos da TACO e da TBCA ou cadastre o seu. Os que você usar aparecem aqui."}
              </p>
            )}
            <Button icon={<IconAdd />} onClick={() => setCreating(true)}>
              {query.trim() ? `Cadastrar "${query.trim()}"` : "Cadastrar alimento próprio"}
            </Button>
          </div>
        )}
      </BottomSheet>
      <FoodEditorSheet
        open={open && creating}
        food={null}
        initialName={query.trim()}
        onClose={() => setCreating(false)}
        onSaved={(food: Food) => {
          setCreating(false);
          const entry = entries.get(food.id);
          // O mapa ainda pode não ter o alimento recém-salvo; monta a entrada direto do cadastro.
          choose(entry ?? entryFromFood(food));
        }}
      />
    </>
  );
}
