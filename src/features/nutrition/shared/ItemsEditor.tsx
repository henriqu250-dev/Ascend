import { useState } from "react";
import { formatKcal } from "../../../domain/nutrition/numbers.ts";
import { Button, IconButton, NumberField } from "../../../ui/index.ts";
import { IconAdd, IconDelete } from "../../../ui/icons.ts";
import { FoodPickerSheet } from "../foods/FoodPickerSheet.tsx";
import { newId } from "../state.ts";
import { editableFromFood, editableNutrients, type EditableItem } from "./items.ts";

interface ItemsEditorProps {
  items: EditableItem[];
  onChange: (items: EditableItem[]) => void;
  errors?: Record<string, string>;
  /** Mostra a caixa "comido" em cada item (registro do dia). */
  showEaten?: boolean;
  disabled?: boolean;
}

/** Lista de alimentos de uma refeição: quantidade, comido (no dia), remover e adicionar. */
export function ItemsEditor({ items, onChange, errors = {}, showEaten = false, disabled = false }: ItemsEditorProps) {
  const [picking, setPicking] = useState(false);
  const update = (id: string, patch: Partial<EditableItem>) => onChange(items.map((i) => (i.id === id ? { ...i, ...patch } : i)));

  return (
    <div className="items">
      {items.length === 0 ? <p className="items__empty">Nenhum alimento nesta refeição.</p> : null}
      <ul className="items__list">
        {items.map((item) => (
          <li key={item.id} className={showEaten && !item.eaten ? "items__row is-skipped" : "items__row"}>
            {showEaten ? (
              <input
                type="checkbox"
                className="check"
                checked={item.eaten}
                disabled={disabled}
                aria-label={`Comi ${item.name}`}
                onChange={(e) => update(item.id, { eaten: e.currentTarget.checked })}
              />
            ) : null}
            <div className="items__info">
              <span className="items__name">{item.name}</span>
              <span className="items__kcal num">≈ {formatKcal(editableNutrients(item).kcal)} kcal</span>
            </div>
            <div className="items__amount">
              <NumberField
                label={`Quantidade de ${item.name}`}
                hideLabel
                value={item.amountText}
                suffix={item.unit}
                error={errors[item.id]}
                onChange={(v) => update(item.id, { amountText: v })}
              />
            </div>
            {!disabled ? <IconButton label={`Remover ${item.name}`} icon={<IconDelete />} onClick={() => onChange(items.filter((i) => i.id !== item.id))} /> : null}
          </li>
        ))}
      </ul>
      {!disabled ? (
        <Button size="sm" icon={<IconAdd />} onClick={() => setPicking(true)}>
          Adicionar alimento
        </Button>
      ) : null}
      <FoodPickerSheet
        open={picking}
        onClose={() => setPicking(false)}
        onPick={(food, amount) => {
          onChange([...items, editableFromFood(food, amount, newId())]);
          setPicking(false);
        }}
      />
    </div>
  );
}
