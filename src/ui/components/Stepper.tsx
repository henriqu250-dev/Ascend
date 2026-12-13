import { useId } from "react";
import "./Stepper.css";

interface StepperProps {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  /** Texto do valor (ex.: "3 séries"). */
  format?: (value: number) => string;
  hint?: string;
}

/** Contador com − e + de 48 px; o valor é anunciado a cada mudança. */
export function Stepper({ label, value, min, max, onChange, format, hint }: StepperProps) {
  const id = useId();
  const text = format ? format(value) : String(value);
  return (
    <div className="field stepper" role="group" aria-labelledby={`${id}-label`} aria-describedby={hint ? `${id}-hint` : undefined}>
      <span id={`${id}-label`} className="field__label">
        {label}
      </span>
      <div className="stepper__row">
        <button type="button" className="stepper__btn" aria-label={`Diminuir ${label.toLowerCase()}`} disabled={value <= min} onClick={() => onChange(Math.max(min, value - 1))}>
          −
        </button>
        <output className="stepper__value num" aria-live="polite">
          {text}
        </output>
        <button type="button" className="stepper__btn" aria-label={`Aumentar ${label.toLowerCase()}`} disabled={value >= max} onClick={() => onChange(Math.min(max, value + 1))}>
          +
        </button>
      </div>
      {hint ? (
        <p id={`${id}-hint`} className="field__hint">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
