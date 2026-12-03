import { MACRO_KEYS, type MacroKey, type Totals } from "../../../domain/nutrition/calc.ts";
import type { DayTotals, MealShare } from "../../../domain/nutrition/day.ts";
import { formatGrams, formatKcal } from "../../../domain/nutrition/numbers.ts";
import type { NutritionGoals } from "../../../domain/nutrition/types.ts";
import { ProgressLine } from "../../../ui/index.ts";

const MACRO_LABELS: Record<MacroKey, string> = { protein: "Proteínas", carbs: "Carboidratos", fat: "Gorduras" };

/** "≥ 65,2 g" quando algum alimento não informou o macronutriente (o total é um mínimo). */
function grams(t: Totals, key: MacroKey): string {
  return `${t.missing[key] > 0 ? "≥ " : ""}${formatGrams(t[key])} g`;
}

function missingNote(t: Totals): string | null {
  const keys = MACRO_KEYS.filter((k) => t.missing[k] > 0);
  if (keys.length === 0) return null;
  const names = keys.map((k) => MACRO_LABELS[k].toLowerCase());
  const list = names.length > 1 ? `${names.slice(0, -1).join(", ")} e ${names[names.length - 1]}` : names[0];
  const counts = new Set(keys.map((k) => t.missing[k]));
  if (counts.size === 1) {
    const n = t.missing[keys[0]!];
    return `${n} ${n === 1 ? "alimento não informa" : "alimentos não informam"} ${list}: ${keys.length === 1 ? "esse total é" : "esses totais são"} um mínimo.`;
  }
  return `Faltam dados de ${keys.map((k) => `${MACRO_LABELS[k].toLowerCase()} em ${t.missing[k]} ${t.missing[k] === 1 ? "alimento" : "alimentos"}`).join(", ")}: esses totais são um mínimo.`;
}

/**
 * Painel do dia: consumido, planejado e, se houver metas, o progresso em relação a elas.
 * Números neutros, sem cores de julgamento; a meta é só referência.
 */
export function DaySummary({ totals, goals }: { totals: DayTotals; goals: NutritionGoals | null }) {
  const { consumed, planned } = totals;
  const kcalGoal = goals?.kcal ?? null;
  // A barra principal compara com a meta, se existir; senão, com o planejado.
  const kcalRef = kcalGoal ?? planned.kcal;
  const note = missingNote(consumed);
  return (
    <section className="nutri-summary" aria-label="Resumo do dia">
      <div className="nutri-summary__head">
        <p className="nutri-summary__kcal">
          <span className="num">{formatKcal(consumed.kcal)}</span> kcal
        </p>
        <p className="nutri-summary__ref">
          de {formatKcal(planned.kcal)} kcal planejadas
          {kcalGoal ? `, meta de ${formatKcal(kcalGoal)}` : ""}
        </p>
      </div>
      <ProgressLine value={kcalRef > 0 ? consumed.kcal / kcalRef : 0} label={kcalGoal ? "Calorias em relação à meta" : "Calorias em relação ao planejado"} />
      <dl className="nutri-summary__macros">
        {MACRO_KEYS.map((key) => {
          const goal = goals?.[key] ?? null;
          return (
            <div key={key}>
              <dt>{MACRO_LABELS[key]}</dt>
              <dd>
                <span className="num">{grams(consumed, key)}</span>
                <span className="nutri-summary__of num">
                  de {grams(planned, key)}
                  {goal ? `, meta ${formatGrams(goal)} g` : ""}
                </span>
                {goal ? <ProgressLine value={consumed[key] / goal} label={`${MACRO_LABELS[key]} em relação à meta`} /> : null}
              </dd>
            </div>
          );
        })}
      </dl>
      {note ? <p className="nutri-summary__note">{note}</p> : null}
      <p className="nutri-summary__meals">
        {totals.consumedMeals} de {totals.activeMeals} {totals.activeMeals === 1 ? "refeição consumida" : "refeições consumidas"}. Valores estimados.
      </p>
    </section>
  );
}

/** Calorias por refeição, em barras proporcionais (o consumido; sem consumo, o planejado). */
export function MealDistribution({ basis, total, meals }: { basis: "consumido" | "planejado"; total: number; meals: MealShare[] }) {
  if (meals.length === 0 || total <= 0) return null;
  return (
    <section className="distribution" aria-labelledby="distribution-title">
      <h2 id="distribution-title" className="distribution__title">
        Por refeição <span className="distribution__basis">({basis})</span>
      </h2>
      <ul className="distribution__list">
        {meals.map((m) => (
          <li key={m.key} className="distribution__row">
            <span className="distribution__name">
              <span className="num distribution__time">{m.time}</span> {m.name}
            </span>
            <span className="distribution__value num">
              {formatKcal(m.kcal)} kcal, {Math.round(m.share * 100)}%
            </span>
            <span className="distribution__bar" aria-hidden="true">
              <span style={{ width: `${Math.max(2, m.share * 100)}%` }} />
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
