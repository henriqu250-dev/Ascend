import { useId } from "react";
import { cx } from "../cx.ts";
import { IconError } from "../icons.ts";
import "./Field.css";

interface TextFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  hint?: string;
  error?: string;
  maxLength?: number;
  showCount?: boolean;
  placeholder?: string;
  autoComplete?: string;
  name?: string;
  type?: "text" | "time" | "date" | "search";
  inputMode?: "text" | "decimal" | "numeric" | "search";
  /** Unidade exibida dentro do campo, à direita (ex.: "g"). */
  suffix?: string;
  /** Rótulo só para leitores de tela (campos em linha, como a quantidade de um item). */
  hideLabel?: boolean;
  autoFocus?: boolean;
  enterKeyHint?: "done" | "next" | "search";
}

export function TextField(props: TextFieldProps) {
  const id = useId();
  const messageId = `${id}-msg`;
  const countId = `${id}-count`;
  const message = props.error ?? props.hint;
  const describedBy = [message ? messageId : "", props.showCount && props.maxLength ? countId : ""].filter(Boolean).join(" ") || undefined;

  return (
    <div className={cx("field", props.error && "field--invalid")}>
      <label className={cx("field__label", props.hideLabel && "visually-hidden")} htmlFor={id}>
        {props.label}
      </label>
      <div className={cx("field__control", props.suffix && "field__control--suffix")}>
      <input
        id={id}
        className="field__input"
        type={props.type ?? "text"}
        inputMode={props.inputMode}
        autoFocus={props.autoFocus}
        enterKeyHint={props.enterKeyHint}
        name={props.name}
        value={props.value}
        onChange={(e) => props.onChange(e.currentTarget.value)}
        maxLength={props.maxLength}
        placeholder={props.placeholder}
        autoComplete={props.autoComplete ?? "off"}
        spellCheck={false}
        aria-invalid={props.error ? true : undefined}
        aria-describedby={describedBy}
      />
      {props.suffix ? (
        <span className="field__suffix" aria-hidden="true">
          {props.suffix}
        </span>
      ) : null}
      </div>
      <div className="field__meta">
        {props.error ? (
          <p id={messageId} className="field__error" role="alert">
            <IconError aria-hidden="true" />
            {props.error}
          </p>
        ) : props.hint ? (
          <p id={messageId} className="field__hint">
            {props.hint}
          </p>
        ) : (
          <span />
        )}
        {props.showCount && props.maxLength ? (
          <span id={countId} className="field__count num">
            {props.value.length}/{props.maxLength}
          </span>
        ) : null}
      </div>
    </div>
  );
}

type FieldProps = Omit<TextFieldProps, "type" | "inputMode">;

/** Número no padrão brasileiro (teclado decimal do Android, vírgula). */
export function NumberField(props: FieldProps) {
  return <TextField {...props} inputMode="decimal" enterKeyHint={props.enterKeyHint ?? "done"} />;
}

/** Horário com o seletor nativo do sistema. */
export function TimeField(props: Omit<FieldProps, "maxLength" | "showCount" | "suffix">) {
  return <TextField {...props} type="time" />;
}

export function SearchField(props: Omit<FieldProps, "suffix">) {
  return <TextField {...props} type="search" inputMode="search" enterKeyHint="search" autoComplete="off" />;
}

interface SegmentedOption<T extends string | number> {
  value: T;
  label: string;
}

interface SegmentedControlProps<T extends string | number> {
  legend: string;
  name: string;
  value: T;
  options: ReadonlyArray<SegmentedOption<T>>;
  onChange: (value: T) => void;
  hint?: string;
}

/** Escolha única entre poucas opções (grupo de rádios nativo, acessível por teclado). */
export function SegmentedControl<T extends string | number>(props: SegmentedControlProps<T>) {
  const id = useId();
  return (
    <fieldset className="field segmented" aria-describedby={props.hint ? `${id}-hint` : undefined}>
      <legend className="field__label">{props.legend}</legend>
      <div className="segmented__track">
        {props.options.map((option) => {
          const optionId = `${id}-${String(option.value)}`;
          const selected = option.value === props.value;
          return (
            <label key={String(option.value)} htmlFor={optionId} className={cx("segmented__option", selected && "is-selected")}>
              <input
                id={optionId}
                className="segmented__input"
                type="radio"
                name={props.name}
                checked={selected}
                onChange={() => props.onChange(option.value)}
              />
              <span>{option.label}</span>
            </label>
          );
        })}
      </div>
      {props.hint ? (
        <p id={`${id}-hint`} className="field__hint">
          {props.hint}
        </p>
      ) : null}
    </fieldset>
  );
}
