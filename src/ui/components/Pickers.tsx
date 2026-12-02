import { useId, type ReactNode } from "react";
import { cx } from "../cx.ts";
import "./Pickers.css";

/** Sugestão tocável (atalho de digitação). */
export function Chip({ children, onClick, pressed }: { children: ReactNode; onClick: () => void; pressed?: boolean }) {
  return (
    <button type="button" className={cx("chip", pressed && "is-pressed")} aria-pressed={pressed} onClick={onClick}>
      {children}
    </button>
  );
}

interface WeekdayPickerProps {
  legend: string;
  /** Dias selecionados (0 = domingo … 6 = sábado). */
  value: readonly number[];
  /** Ordem de exibição (começa no início da semana dos Ajustes). */
  order: readonly number[];
  labels: (weekday: number) => string;
  onChange: (value: number[]) => void;
  error?: string;
}

/** Sete botões alternáveis, um por dia da semana. */
export function WeekdayPicker({ legend, value, order, labels, onChange, error }: WeekdayPickerProps) {
  const id = useId();
  const selected = new Set(value);
  return (
    <fieldset className="field weekdays" aria-describedby={error ? `${id}-err` : undefined}>
      <legend className="field__label">{legend}</legend>
      <div className="weekdays__row">
        {order.map((d) => (
          <button
            key={d}
            type="button"
            className={cx("weekdays__day", selected.has(d) && "is-on")}
            aria-pressed={selected.has(d)}
            onClick={() => {
              const next = new Set(selected);
              if (next.has(d)) next.delete(d);
              else next.add(d);
              onChange([...next].sort());
            }}
          >
            {labels(d)}
          </button>
        ))}
      </div>
      {error ? (
        <p id={`${id}-err`} className="field__error" role="alert">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}

export interface Choice<T extends string> {
  value: T;
  label: string;
  icon: ReactNode;
}

interface ChoiceGridProps<T extends string> {
  legend: string;
  name: string;
  value: T;
  choices: readonly Choice<T>[];
  onChange: (value: T) => void;
  disabled?: boolean;
}

/** Escolha única com ícone e texto (nunca só cor), em grade de duas colunas. */
export function ChoiceGrid<T extends string>({ legend, name, value, choices, onChange, disabled }: ChoiceGridProps<T>) {
  const id = useId();
  return (
    <fieldset className="field choice-grid" disabled={disabled}>
      <legend className="field__label">{legend}</legend>
      <div className="choice-grid__options">
        {choices.map((c) => {
          const optionId = `${id}-${c.value}`;
          const selected = c.value === value;
          return (
            <label key={c.value} htmlFor={optionId} className={cx("choice-grid__option", selected && "is-selected")}>
              <input id={optionId} className="choice-grid__input" type="radio" name={name} checked={selected} onChange={() => onChange(c.value)} />
              <span className="choice-grid__icon" aria-hidden="true">
                {c.icon}
              </span>
              <span>{c.label}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
