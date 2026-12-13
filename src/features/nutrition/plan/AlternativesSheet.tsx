import { useState } from "react";
import { itemsTotal } from "../../../domain/nutrition/calc.ts";
import { snapshotOf } from "../../../domain/nutrition/entries.ts";
import { describeQuantity, editableValues, type EditableItem } from "../../../domain/nutrition/items.ts";
import { formatKcal, formatMacros } from "../../../domain/nutrition/numbers.ts";
import { ALTERNATIVES_MAX } from "../../../domain/nutrition/plan.ts";
import { equivalentQuantity } from "../../../domain/nutrition/swaps.ts";
import type { PlanAlternative } from "../../../domain/nutrition/types.ts";
import { BottomSheet, Button, IconButton } from "../../../ui/index.ts";
import { IconAdd, IconDelete } from "../../../ui/icons.ts";
import { FoodPickerSheet } from "../foods/FoodPickerSheet.tsx";
import { newId, useEntries } from "../state.ts";

interface AlternativesSheetProps {
  /** Alimento da dieta cujas trocas são editadas (null = fechada). */
  item: EditableItem | null;
  onChange: (alternatives: PlanAlternative[]) => void;
  onClose: () => void;
}

/**
 * Trocas de um alimento da dieta: ver, tirar e adicionar. A busca já vem com a quantidade de mesma energia,
 * que dá para mudar. As mudanças valem quando a refeição é salva.
 */
export function AlternativesSheet({ item, onChange, onClose }: AlternativesSheetProps) {
  const entries = useEntries();
  const [picking, setPicking] = useState(false);
  const alternatives = item?.alternatives ?? [];
  const kcal = item ? editableValues(item).kcal : 0;

  const rows = alternatives.map((alt) => {
    const snaps = alt.items.flatMap((a) => {
      const entry = entries.get(a.foodId);
      return entry ? [snapshotOf(entry, a.amount, a.portion)] : [];
    });
    return {
      alt,
      title: alt.name ?? snaps.map((s) => s.name).join(" + "),
      detail: snaps.map((s) => (snaps.length > 1 ? `${s.name}: ` : "") + describeQuantity(s.amount, s.unit, s.portion)).join("; "),
      totals: itemsTotal(snaps),
    };
  });

  return (
    <>
      <BottomSheet
        open={item !== null && !picking}
        onClose={onClose}
        title={item ? `Trocas de ${item.name}` : ""}
        description="No Dia, tocar no alimento mostra estas trocas. Salve a refeição para guardar as mudanças."
        actions={<Button onClick={onClose}>Pronto</Button>}
      >
        <div className="alternatives">
          {rows.length === 0 ? <p className="items__empty">Nenhuma troca para este alimento.</p> : null}
          <ul className="alternatives__list">
            {rows.map((r) => (
              <li key={r.alt.id} className="alternatives__row">
                <span className="alternatives__info">
                  <span className="alternatives__title">{r.title}</span>
                  <span className="alternatives__detail num">{r.detail}</span>
                  <span className="alternatives__detail num">
                    ≈ {formatKcal(r.totals.kcal)} kcal, {formatMacros(r.totals)}
                  </span>
                </span>
                <IconButton label={`Tirar a troca ${r.title}`} icon={<IconDelete />} onClick={() => onChange(alternatives.filter((a) => a.id !== r.alt.id))} />
              </li>
            ))}
          </ul>
          <Button size="sm" icon={<IconAdd />} disabled={alternatives.length >= ALTERNATIVES_MAX} onClick={() => setPicking(true)}>
            Adicionar troca
          </Button>
        </div>
      </BottomSheet>
      <FoodPickerSheet
        open={item !== null && picking}
        title="Adicionar troca"
        confirmLabel="Adicionar troca"
        startAmount={(entry) => equivalentQuantity(kcal, entry)}
        onClose={() => setPicking(false)}
        onPick={({ entry, amount, portion }) => {
          onChange([...alternatives, { id: newId(), name: null, items: [{ foodId: entry.id, amount, portion }] }]);
          setPicking(false);
        }}
      />
    </>
  );
}
