import { useState } from "react";
import type { FoodEntry } from "../../../domain/nutrition/entries.ts";
import { describeQuantity, editableFromEntry, editableValues, parseQuantity, type EditableItem } from "../../../domain/nutrition/items.ts";
import { formatKcal, formatMacros } from "../../../domain/nutrition/numbers.ts";
import { BottomSheet, Button, IconButton, NumberField } from "../../../ui/index.ts";
import { IconAdd, IconDelete } from "../../../ui/icons.ts";
import { FoodPickerSheet } from "../foods/FoodPickerSheet.tsx";
import { newId, useEntries } from "../state.ts";
import { AmountPanel } from "./AmountPanel.tsx";

interface ItemsEditorProps {
  items: EditableItem[];
  onChange: (items: EditableItem[]) => void;
  errors?: Record<string, string>;
  /** Mostra a caixa "comido" em cada item (registro do dia). */
  showEaten?: boolean;
  disabled?: boolean;
}

/** Alimentos de uma refeição: quantidade (em g/ml ou em medidas), comido (no dia), remover e adicionar. */
export function ItemsEditor({ items, onChange, errors = {}, showEaten = false, disabled = false }: ItemsEditorProps) {
  const entries = useEntries();
  const [picking, setPicking] = useState(false);
  const [editing, setEditing] = useState<EditableItem | null>(null);
  const update = (next: EditableItem) => onChange(items.map((i) => (i.id === next.id ? next : i)));
  const portionsOf = (item: EditableItem) => entries.get(item.foodId)?.portions ?? [];

  return (
    <div className="items">
      {items.length === 0 ? <p className="items__empty">Nenhum alimento nesta refeição.</p> : null}
      <ul className="items__list">
        {items.map((item) => {
          const values = editableValues(item);
          const parsed = parseQuantity(item);
          return (
            <li key={item.id} className={showEaten && !item.eaten ? "items__row is-skipped" : "items__row"}>
              {showEaten ? (
                <input
                  type="checkbox"
                  className="check"
                  checked={item.eaten}
                  disabled={disabled}
                  aria-label={`Comi ${item.name}`}
                  onChange={(e) => update({ ...item, eaten: e.currentTarget.checked })}
                />
              ) : null}
              <button type="button" className="items__info" disabled={disabled} onClick={() => setEditing(item)} aria-label={`Quantidade e medida de ${item.name}`}>
                <span className="items__name">{item.name}</span>
                {item.portion && !("error" in parsed) ? <span className="items__measure num">{describeQuantity(parsed.amount, item.unit, parsed.portion)}</span> : null}
                <span className="items__kcal num">
                  ≈ {formatKcal(values.kcal)} kcal, {formatMacros(values)}
                </span>
              </button>
              <div className="items__amount">
                <NumberField
                  label={`Quantidade de ${item.name}`}
                  hideLabel
                  value={item.quantityText}
                  suffix={item.portion ? "×" : item.unit}
                  error={errors[item.id]}
                  onChange={(v) => update({ ...item, quantityText: v })}
                />
              </div>
              {!disabled ? <IconButton label={`Remover ${item.name}`} icon={<IconDelete />} onClick={() => onChange(items.filter((i) => i.id !== item.id))} /> : null}
            </li>
          );
        })}
      </ul>
      {!disabled ? (
        <Button size="sm" icon={<IconAdd />} onClick={() => setPicking(true)}>
          Adicionar alimento
        </Button>
      ) : null}
      <FoodPickerSheet
        open={picking}
        onClose={() => setPicking(false)}
        onPick={({ entry, amount, portion }) => {
          onChange([...items, editableFromEntry(entry as FoodEntry, amount, portion, newId())]);
          setPicking(false);
        }}
      />
      <BottomSheet
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing?.name ?? ""}
        actions={
          <>
            <Button
              variant="primary"
              disabled={!editing || "error" in parseQuantity(editing)}
              onClick={() => {
                if (editing) update(editing);
                setEditing(null);
              }}
            >
              Salvar quantidade
            </Button>
            <Button onClick={() => setEditing(null)}>Cancelar</Button>
          </>
        }
      >
        {editing ? <AmountPanel item={editing} portions={portionsOf(editing)} onChange={setEditing} /> : null}
      </BottomSheet>
    </div>
  );
}
