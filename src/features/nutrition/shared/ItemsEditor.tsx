import { useState } from "react";
import type { FoodEntry } from "../../../domain/nutrition/entries.ts";
import { describeQuantity, editableFromEntry, editableValues, parseQuantity, type EditableItem } from "../../../domain/nutrition/items.ts";
import { formatKcal, formatMacros } from "../../../domain/nutrition/numbers.ts";
import { applySwap, currentChoiceKey, type SwapChoice } from "../../../domain/nutrition/swaps.ts";
import { BottomSheet, Button, IconButton, NumberField } from "../../../ui/index.ts";
import { IconAdd, IconDelete, IconSwap } from "../../../ui/icons.ts";
import { FoodPickerSheet } from "../foods/FoodPickerSheet.tsx";
import { AlternativesSheet } from "../plan/AlternativesSheet.tsx";
import { newId, useEntries } from "../state.ts";
import { AmountPanel } from "./AmountPanel.tsx";
import { SwapSheet } from "./SwapSheet.tsx";

interface ItemsEditorProps {
  items: EditableItem[];
  onChange: (items: EditableItem[]) => void;
  errors?: Record<string, string>;
  /** Mostra a caixa "comido" em cada item (registro do dia). */
  showEaten?: boolean;
  disabled?: boolean;
  /** No Dia: trocas da dieta para o lugar do item (vazio = sem trocas; o toque abre a quantidade). */
  swapsFor?: (item: EditableItem) => SwapChoice[];
  /** Etiquetas curtas abaixo do nome (ex.: "troca de Pão francês"). */
  tagsFor?: (item: EditableItem) => string[];
  /** Na dieta: cada alimento ganha "Trocas", para incluir e tirar trocas. */
  editAlternatives?: boolean;
}

/**
 * Alimentos de uma refeição: quantidade (em g/ml ou em medidas), comido (no dia), remover e adicionar.
 * No Dia, tocar num alimento com trocas na dieta abre as trocas; na dieta, "Trocas" edita as trocas do alimento.
 * Mudar a quantidade tira a marca "a conferir".
 */
export function ItemsEditor({ items, onChange, errors = {}, showEaten = false, disabled = false, swapsFor, tagsFor, editAlternatives = false }: ItemsEditorProps) {
  const entries = useEntries();
  const [picking, setPicking] = useState(false);
  const [editing, setEditing] = useState<EditableItem | null>(null);
  const [swapping, setSwapping] = useState<EditableItem | null>(null);
  const [alternativesOf, setAlternativesOf] = useState<string | null>(null);
  const update = (next: EditableItem) => onChange(items.map((i) => (i.id === next.id ? next : i)));
  const portionsOf = (item: EditableItem) => entries.get(item.foodId)?.portions ?? [];
  const swapChoices = swapping && swapsFor ? swapsFor(swapping) : [];
  const alternativesItem = items.find((i) => i.id === alternativesOf) ?? null;

  return (
    <div className="items">
      {items.length === 0 ? <p className="items__empty">Nenhum alimento nesta refeição.</p> : null}
      <ul className="items__list">
        {items.map((item) => {
          const values = editableValues(item);
          const parsed = parseQuantity(item);
          const swaps = !disabled && swapsFor ? swapsFor(item) : [];
          const tags = [...(item.review ? ["a conferir"] : []), ...(tagsFor?.(item) ?? [])];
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
              <button
                type="button"
                className="items__info"
                disabled={disabled}
                onClick={() => (swaps.length > 0 ? setSwapping(item) : setEditing(item))}
                aria-label={swaps.length > 0 ? `Trocar ${item.name}` : `Quantidade e medida de ${item.name}`}
              >
                <span className="items__name">
                  {item.name}
                  {swaps.length > 0 ? <IconSwap className="items__swap-icon" aria-hidden="true" /> : null}
                </span>
                {tags.length > 0 ? (
                  <span className="items__tags">
                    {tags.map((t) => (
                      <span key={t} className={t === "a conferir" ? "items__tag items__tag--review" : "items__tag"}>
                        {t}
                      </span>
                    ))}
                  </span>
                ) : null}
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
                  onChange={(v) => update({ ...item, quantityText: v, review: false })}
                />
              </div>
              {!disabled ? <IconButton label={`Remover ${item.name}`} icon={<IconDelete />} onClick={() => onChange(items.filter((i) => i.id !== item.id))} /> : null}
              {!disabled && editAlternatives ? (
                // Embaixo do alimento, para não apertar o nome na linha.
                <button type="button" className="items__alts" aria-label={`Trocas (${item.alternatives.length}) de ${item.name}`} onClick={() => setAlternativesOf(item.id)}>
                  <IconSwap aria-hidden="true" />
                  Trocas ({item.alternatives.length})
                </button>
              ) : null}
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
                if (editing) update({ ...editing, review: false });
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
      <SwapSheet
        open={swapping !== null && swapChoices.length > 0}
        original={swapChoices.find((c) => c.isOriginal)?.title ?? swapping?.name ?? ""}
        choices={swapChoices}
        currentKey={swapping?.slot ? currentChoiceKey(items, swapping.slot, swapChoices) : null}
        onPick={(choice) => {
          if (swapping?.slot) onChange(applySwap(items, swapping.slot, choice, newId));
          setSwapping(null);
        }}
        onQuantity={() => {
          const item = swapping;
          setSwapping(null);
          if (item) setEditing(item);
        }}
        onClose={() => setSwapping(null)}
      />
      {editAlternatives ? (
        <AlternativesSheet
          item={alternativesItem}
          onChange={(alternatives) => alternativesItem && update({ ...alternativesItem, alternatives })}
          onClose={() => setAlternativesOf(null)}
        />
      ) : null}
    </div>
  );
}
