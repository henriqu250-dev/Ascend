import { useEffect, useState } from "react";
import { replaceHash, useAppLocation } from "../../../app/hooks.ts";
import { nutritionHref } from "../../../app/router.ts";
import { settingsStore } from "../../../app/state.ts";
import { itemsTotal } from "../../../domain/nutrition/calc.ts";
import { formatKcal } from "../../../domain/nutrition/numbers.ts";
import { planSnapshot, sortByTime, weekdaysLabel } from "../../../domain/nutrition/plan.ts";
import type { PlanMeal } from "../../../domain/nutrition/types.ts";
import { plural } from "../../../domain/shared/format.ts";
import { Button, EmptyState, GroupedList, ListRow, useStore } from "../../../ui/index.ts";
import { IconAdd, IconClock } from "../../../ui/icons.ts";
import { foodsMap, useNutrition } from "../state.ts";
import { MealEditorSheet } from "./MealEditorSheet.tsx";

export function PlanSection() {
  const { plan, foods } = useNutrition();
  const settings = useStore(settingsStore);
  const location = useAppLocation();
  const [editor, setEditor] = useState<{ meal: PlanMeal | null } | null>(null);

  // #/alimentacao/plano?nova=1 abre o editor de uma refeição nova (atalho do Início e do Dia).
  useEffect(() => {
    if (location.params.nova === "1") {
      setEditor({ meal: null });
      replaceHash(nutritionHref("plano"));
    }
  }, [location.params.nova]);

  const map = foodsMap(foods);
  const meals = sortByTime(plan);

  return (
    <div className="screen-stack">
      {meals.length === 0 ? (
        <EmptyState icon={<IconClock />} title="Seu plano de refeições está vazio" action={<Button variant="primary" icon={<IconAdd />} onClick={() => setEditor({ meal: null })}>Criar primeira refeição</Button>}>
          Crie suas refeições com nome, horário, dias da semana e alimentos. Nada vem pronto: o plano é seu.
        </EmptyState>
      ) : (
        <>
          <div className="toolbar toolbar--end">
            <Button variant="primary" icon={<IconAdd />} onClick={() => setEditor({ meal: null })}>
              Nova refeição
            </Button>
          </div>
          <GroupedList label="Refeições do plano">
            {meals.map((m) => (
              <ListRow
                key={m.id}
                title={m.name}
                trailing={<span className="num">{m.time}</span>}
                detail={`${weekdaysLabel(m.weekdays, settings?.weekStartsOn ?? 1)}, ${plural(m.items.length, "item", "itens")}, ≈ ${formatKcal(itemsTotal(planSnapshot(m, map)).kcal)} kcal`}
                onClick={() => setEditor({ meal: m })}
              />
            ))}
          </GroupedList>
          <p className="section-note">As refeições aparecem em ordem de horário. O dia vira às 04:00: uma ceia às 00:30 vem depois do jantar.</p>
        </>
      )}
      <MealEditorSheet open={editor !== null} meal={editor?.meal ?? null} onClose={() => setEditor(null)} />
    </div>
  );
}
