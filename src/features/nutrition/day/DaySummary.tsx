import type { DayTotals } from "../../../domain/nutrition/day.ts";
import { formatGrams, formatKcal } from "../../../domain/nutrition/numbers.ts";
import type { NutritionGoals } from "../../../domain/nutrition/types.ts";
import { ProgressLine } from "../../../ui/index.ts";

/** Painel do dia: números neutros, sem cores de julgamento. Metas aparecem só como referência. */
export function DaySummary({ totals, goals }: { totals: DayTotals; goals: NutritionGoals | null }) {
  const { consumed, planned } = totals;
  const above = consumed.kcal - planned.kcal;
  const macros = [
    { label: "Proteínas", consumed: consumed.protein, planned: planned.protein, goal: goals?.protein ?? null },
    { label: "Carboidratos", consumed: consumed.carbs, planned: planned.carbs, goal: goals?.carbs ?? null },
    { label: "Gorduras", consumed: consumed.fat, planned: planned.fat, goal: goals?.fat ?? null },
  ];
  return (
    <section className="nutri-summary" aria-label="Resumo do dia">
      <div className="nutri-summary__head">
        <p className="nutri-summary__kcal">
          <span className="num">{formatKcal(consumed.kcal)}</span> kcal
        </p>
        <p className="nutri-summary__ref">
          de {formatKcal(planned.kcal)} kcal planejadas
          {goals?.kcal ? `, meta de ${formatKcal(goals.kcal)}` : ""}
        </p>
      </div>
      <ProgressLine value={planned.kcal > 0 ? consumed.kcal / planned.kcal : 0} label="Consumido em relação ao planejado" />
      {planned.kcal > 0 && above >= 1 ? <p className="nutri-summary__note">{formatKcal(above)} kcal acima do planejado</p> : null}
      <dl className="nutri-summary__macros">
        {macros.map((m) => (
          <div key={m.label}>
            <dt>{m.label}</dt>
            <dd>
              <span className="num">{formatGrams(m.consumed)} g</span>
              <span className="nutri-summary__of num">
                de {formatGrams(m.planned)} g{m.goal ? `, meta ${formatGrams(m.goal)} g` : ""}
              </span>
            </dd>
          </div>
        ))}
      </dl>
      <p className="nutri-summary__meals">
        {totals.consumedMeals} de {totals.activeMeals} {totals.activeMeals === 1 ? "refeição consumida" : "refeições consumidas"}. Valores estimados.
      </p>
    </section>
  );
}
