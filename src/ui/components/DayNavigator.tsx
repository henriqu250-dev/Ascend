import { useRef } from "react";
import { IconBack, IconCalendar, IconChevron } from "../icons.ts";
import "./DayNavigator.css";

interface DayNavigatorProps {
  /** "Hoje", "Ontem" ou a data curta. */
  label: string;
  /** Data por extenso. */
  detail: string;
  /** Dia no formato AAAA-MM-DD (para o seletor de data nativo). */
  value: string;
  isToday: boolean;
  onPrevious: () => void;
  onNext: () => void;
  onToday: () => void;
  onPick: (dayKey: string) => void;
}

/** Dia anterior e seguinte, voltar para hoje e seletor de data nativo. */
export function DayNavigator({ label, detail, value, isToday, onPrevious, onNext, onToday, onPick }: DayNavigatorProps) {
  const dateInput = useRef<HTMLInputElement | null>(null);
  return (
    <div className="day-nav">
      <button type="button" className="day-nav__step" aria-label="Dia anterior" onClick={onPrevious}>
        <IconBack aria-hidden="true" />
      </button>
      <div className="day-nav__center">
        <p className="day-nav__label">{label}</p>
        <p className="day-nav__detail">{detail}</p>
      </div>
      <button type="button" className="day-nav__step" aria-label="Dia seguinte" onClick={onNext}>
        <IconChevron aria-hidden="true" />
      </button>
      <div className="day-nav__tools">
        {!isToday ? (
          <button type="button" className="day-nav__today" onClick={onToday}>
            Hoje
          </button>
        ) : null}
        <label className="day-nav__pick">
          <IconCalendar aria-hidden="true" />
          <span className="visually-hidden">Escolher data</span>
          <input
            ref={dateInput}
            className="day-nav__date"
            type="date"
            value={value}
            onChange={(e) => {
              if (e.currentTarget.value) onPick(e.currentTarget.value);
            }}
            onClick={() => {
              try {
                dateInput.current?.showPicker();
              } catch {
                // navegadores sem showPicker abrem o seletor pelo toque normal
              }
            }}
          />
        </label>
      </div>
    </div>
  );
}
