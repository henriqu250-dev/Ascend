import { weekOf, type WeekStart } from "../../domain/time/dates.ts";
import { cx } from "../../ui/index.ts";
import "./WeekStrip.css";

/** Os 7 dias da semana atual; o dia de hoje fica marcado. */
export function WeekStrip({ now, weekStartsOn, timeZone }: { now: Date; weekStartsOn: WeekStart; timeZone: string }) {
  const days = weekOf(now, weekStartsOn, timeZone);
  return (
    <ol className="week-strip" aria-label="Dias desta semana">
      {days.map((d) => (
        <li key={d.key} className={cx("week-strip__day", d.isToday && "is-today")} aria-current={d.isToday ? "date" : undefined}>
          <span className="week-strip__label">{d.shortLabel}</span>
          <span className="week-strip__number num">{d.dayOfMonth}</span>
          <span className="week-strip__mark" aria-hidden="true" />
        </li>
      ))}
    </ol>
  );
}
