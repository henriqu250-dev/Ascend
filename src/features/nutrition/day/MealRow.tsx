import type { MealView } from "../../../domain/nutrition/day.ts";
import { formatKcal } from "../../../domain/nutrition/numbers.ts";
import { plural } from "../../../domain/shared/format.ts";
import { cx } from "../../../ui/index.ts";
import { IconStatusDone, IconStatusPending } from "../../../ui/icons.ts";
import { STATUS } from "../shared/labels.tsx";

interface MealRowProps {
  meal: MealView;
  editable: boolean;
  onOpen: () => void;
  onToggle: () => void;
}

/** Uma refeição do dia: toque na linha abre os detalhes; o botão à direita marca/desmarca como consumida. */
export function MealRow({ meal, editable, onOpen, onToggle }: MealRowProps) {
  const consumed = meal.status === "consumida";
  const kcal = consumed ? meal.consumedTotals.kcal : meal.plannedTotals.kcal;
  const status = STATUS[meal.status];
  const notes = [meal.extra ? "Extra" : null, meal.customized ? "Ajustada no dia" : null].filter(Boolean).join(", ");
  return (
    <li className={cx("meal-row", `meal-row--${meal.status}`)}>
      <button type="button" className="meal-row__main" onClick={onOpen}>
        <span className="meal-row__time num">{meal.time}</span>
        <span className="meal-row__body">
          <span className="meal-row__name">{meal.name}</span>
          <span className="meal-row__detail">
            <span className="meal-row__status">
              <span aria-hidden="true">{status.icon}</span>
              {status.label}
            </span>
            <span className="num">
              {plural(meal.items.length, "item", "itens")}, ≈ {formatKcal(kcal)} kcal
            </span>
            {notes ? <span>{notes}</span> : null}
          </span>
        </span>
      </button>
      {editable ? (
        <button
          type="button"
          className={cx("meal-row__toggle", consumed && "is-on")}
          aria-pressed={consumed}
          aria-label={consumed ? `Desmarcar ${meal.name}` : `Marcar ${meal.name} como consumida`}
          onClick={onToggle}
        >
          {consumed ? <IconStatusDone aria-hidden="true" /> : <IconStatusPending aria-hidden="true" />}
        </button>
      ) : null}
    </li>
  );
}
