// Quantidade de um alimento: em g/ml/un ou em medidas (fatia, colher…), com o cálculo na hora.
import type { PortionOption } from "../../../domain/nutrition/entries.ts";
import { describeQuantity, editableValues, parseQuantity, toBaseUnit, toPortion, type EditableItem } from "../../../domain/nutrition/items.ts";
import { formatAmount, formatKcal, formatMacros, toInputText } from "../../../domain/nutrition/numbers.ts";
import { Chip, NumberField } from "../../../ui/index.ts";

const QUICK_BASE: Record<string, number[]> = { g: [50, 100, 150, 200], ml: [100, 200, 300], un: [1, 2, 3] };
const QUICK_COUNT = [0.5, 1, 2, 3];
const BASE_LABEL: Record<string, string> = { g: "gramas", ml: "mililitros", un: "unidades" };

interface AmountPanelProps {
  item: EditableItem;
  portions: readonly PortionOption[];
  onChange: (item: EditableItem) => void;
  error?: string;
  autoFocus?: boolean;
}

/**
 * Unidade (base ou medida), quantidade, atalhos e o valor calculado.
 * Trocar de unidade mantém a quantidade: 100 g viram 2 fatias de 50 g, e vice-versa.
 */
export function AmountPanel({ item, portions, onChange, error, autoFocus = false }: AmountPanelProps) {
  // A medida já usada no item aparece mesmo que não esteja mais entre as opções do alimento.
  const options = item.portion && !portions.some((p) => p.label === item.portion?.label && p.amount === item.portion.amount)
    ? [...portions, { id: "atual", label: item.portion.label, amount: item.portion.amount, origin: "user" as const, source: null, note: null }]
    : portions;
  const selected = item.portion ? options.find((p) => p.label === item.portion?.label && p.amount === item.portion.amount) ?? null : null;
  const parsed = parseQuantity(item);
  const values = editableValues(item);
  const quick = item.portion ? QUICK_COUNT : (QUICK_BASE[item.unit] ?? []);

  return (
    <div className="amount">
      {options.length > 0 ? (
        <div className="amount__units" role="group" aria-label="Medir em">
          <Chip pressed={!item.portion} onClick={() => onChange(toBaseUnit(item))}>
            {BASE_LABEL[item.unit]}
          </Chip>
          {options.map((p) => (
            <Chip key={p.id} pressed={selected?.id === p.id} onClick={() => onChange(toPortion(item, p))}>
              {p.label} ({formatAmount(p.amount, item.unit)})
            </Chip>
          ))}
        </div>
      ) : null}
      <NumberField
        label={item.portion ? `Quantidade (${item.portion.label})` : "Quantidade"}
        value={item.quantityText}
        suffix={item.portion ? "×" : item.unit}
        error={error ?? ("error" in parsed && item.quantityText.trim() !== "" ? parsed.error : undefined)}
        onChange={(v) => onChange({ ...item, quantityText: v })}
        autoFocus={autoFocus}
        enterKeyHint="done"
      />
      <div className="amount__quick" role="group" aria-label="Atalhos de quantidade">
        {quick.map((n) => (
          <Chip key={n} onClick={() => onChange({ ...item, quantityText: toInputText(n) })}>
            {item.portion ? `${toInputText(n)}×` : `${toInputText(n)} ${item.unit}`}
          </Chip>
        ))}
      </div>
      {selected?.source ? (
        <p className="amount__source">
          Medida da {selected.source}
          {selected.note ? ` (${selected.note})` : ""}.
        </p>
      ) : null}
      <div className="amount__result" aria-live="polite">
        {"error" in parsed ? (
          <p className="amount__hint">Informe a quantidade para ver os valores.</p>
        ) : (
          <>
            <p className="amount__kcal num">≈ {formatKcal(values.kcal)} kcal</p>
            <p className="amount__macros num">{formatMacros(values)}</p>
            <p className="amount__total">{describeQuantity(parsed.amount, item.unit, parsed.portion)}</p>
          </>
        )}
      </div>
    </div>
  );
}
