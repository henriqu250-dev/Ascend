import { useEffect, useState } from "react";
import { itemNutrients } from "../../../domain/nutrition/calc.ts";
import { searchFoods, snapshotOf } from "../../../domain/nutrition/food.ts";
import { formatKcal, formatMacros, formatNumber, toInputText } from "../../../domain/nutrition/numbers.ts";
import { validateAmount } from "../../../domain/nutrition/plan.ts";
import type { Food } from "../../../domain/nutrition/types.ts";
import { BottomSheet, Button, GroupedList, ListRow, NumberField, SearchField } from "../../../ui/index.ts";
import { IconAdd } from "../../../ui/icons.ts";
import { useNutrition } from "../state.ts";
import { FoodEditorSheet } from "./FoodEditorSheet.tsx";

interface FoodPickerSheetProps {
  open: boolean;
  onClose: () => void;
  onPick: (food: Food, amount: number) => void;
}

/** Busca um alimento (ou cadastra um novo) e escolhe a quantidade. */
export function FoodPickerSheet({ open, onClose, onPick }: FoodPickerSheetProps) {
  const { foods } = useNutrition();
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Food | null>(null);
  const [amount, setAmount] = useState("");
  const [error, setError] = useState<string | undefined>(undefined);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setSelected(null);
    setError(undefined);
  }, [open]);

  function choose(food: Food) {
    setSelected(food);
    setAmount(toInputText(food.referenceAmount));
    setError(undefined);
  }

  const results = searchFoods(foods, query).slice(0, 40);
  const parsed = validateAmount(amount);
  const preview = selected && "value" in parsed ? itemNutrients(snapshotOf(selected, parsed.value)) : null;

  return (
    <>
      <BottomSheet
        open={open && !creating}
        onClose={onClose}
        title={selected ? selected.name : "Adicionar alimento"}
        description={selected ? `${formatNumber(selected.referenceAmount)} ${selected.unit}: ${formatKcal(selected.per.kcal)} kcal, ${formatMacros(selected.per)}` : undefined}
        actions={
          selected ? (
            <>
              <Button
                variant="primary"
                onClick={() => {
                  if ("error" in parsed) return setError(parsed.error);
                  onPick(selected, parsed.value);
                }}
              >
                Adicionar
              </Button>
              <Button onClick={() => setSelected(null)}>Escolher outro</Button>
            </>
          ) : (
            <Button onClick={onClose}>Cancelar</Button>
          )
        }
      >
        {selected ? (
          <div className="picker__amount">
            <NumberField label="Quantidade" value={amount} suffix={selected.unit} error={error} onChange={(v) => setAmount(v)} autoFocus />
            <p className="picker__preview num" aria-live="polite">
              {preview ? `≈ ${formatKcal(preview.kcal)} kcal, ${formatMacros(preview)}` : "Informe a quantidade."}
            </p>
          </div>
        ) : (
          <div className="picker">
            <SearchField label="Buscar alimento" value={query} onChange={setQuery} placeholder="Ex.: arroz" />
            {results.length > 0 ? (
              <GroupedList label="Alimentos">
                {results.map((f) => (
                  <ListRow key={f.id} title={f.name} detail={`${formatNumber(f.referenceAmount)} ${f.unit}: ${formatKcal(f.per.kcal)} kcal`} onClick={() => choose(f)} />
                ))}
              </GroupedList>
            ) : (
              <p className="picker__empty">{foods.length === 0 ? "Você ainda não cadastrou alimentos." : `Nenhum alimento encontrado para "${query}".`}</p>
            )}
            <Button icon={<IconAdd />} onClick={() => setCreating(true)}>
              {query.trim() ? `Cadastrar "${query.trim()}"` : "Cadastrar novo alimento"}
            </Button>
          </div>
        )}
      </BottomSheet>
      <FoodEditorSheet
        open={open && creating}
        food={null}
        initialName={query.trim()}
        onClose={() => setCreating(false)}
        onSaved={(food) => {
          setCreating(false);
          choose(food);
        }}
      />
    </>
  );
}
