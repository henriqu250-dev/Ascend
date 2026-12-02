import { useState } from "react";
import { replaceHash, useAppLocation } from "../../../app/hooks.ts";
import { nutritionHref } from "../../../app/router.ts";
import { useServices } from "../../../app/services.ts";
import { toggleConsumed } from "../../../domain/nutrition/day.ts";
import { addDays, formatDayLong, isDayKey, relativeDayLabel } from "../../../domain/time/dates.ts";
import { Button, DayNavigator, EmptyState, LinkButton, LoadingRegion, showToast, Skeleton } from "../../../ui/index.ts";
import { IconAdd, IconClock, IconGoal } from "../../../ui/icons.ts";
import { applyDayChange, newId, useDayView, useNutrition, useToday } from "../state.ts";
import { DaySummary } from "./DaySummary.tsx";
import { ExtraMealSheet } from "./ExtraMealSheet.tsx";
import { GoalsSheet } from "./GoalsSheet.tsx";
import { MealRow } from "./MealRow.tsx";
import { MealSheet } from "./MealSheet.tsx";

export function DaySection() {
  const services = useServices();
  const today = useToday();
  const location = useAppLocation();
  const dayKey = isDayKey(location.params.dia) ? location.params.dia : today;
  const view = useDayView(dayKey, today);
  const { plan, goals } = useNutrition();
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [extraOpen, setExtraOpen] = useState(false);
  const [goalsOpen, setGoalsOpen] = useState(false);

  const goTo = (key: string) => replaceHash(nutritionHref("dia", { dia: key === today ? undefined : key }));
  const openMeal = view?.meals.find((m) => m.key === openKey) ?? null;

  async function toggle(key: string) {
    const meal = view?.meals.find((m) => m.key === key);
    if (!meal || !view) return;
    try {
      await applyDayChange(services, toggleConsumed(meal, { dayKey, closed: view.closed, now: new Date(), newId }));
    } catch {
      showToast({ tone: "error", message: "Não foi possível registrar. Tente de novo." });
    }
  }

  return (
    <div className="screen-stack">
      <DayNavigator
        label={relativeDayLabel(dayKey, today)}
        detail={formatDayLong(dayKey)}
        value={dayKey}
        isToday={dayKey === today}
        onPrevious={() => goTo(addDays(dayKey, -1))}
        onNext={() => goTo(addDays(dayKey, 1))}
        onToday={() => goTo(today)}
        onPick={goTo}
      />

      {!view ? (
        <LoadingRegion label="Carregando o dia">
          <Skeleton shape="block" />
          <Skeleton shape="block" />
        </LoadingRegion>
      ) : view.meals.length === 0 && plan.length === 0 ? (
        <EmptyState icon={<IconClock />} title="Seu plano de refeições está vazio" action={<LinkButton variant="primary" href={nutritionHref("plano", { nova: "1" })} icon={<IconAdd />}>Criar primeira refeição</LinkButton>}>
          Monte suas refeições com horários e alimentos. Depois é só marcar o que você comeu em cada dia.
        </EmptyState>
      ) : (
        <>
          <DaySummary totals={view.totals} goals={goals} />
          {view.timing === "future" ? <p className="section-note">Prévia do plano. Os registros ficam disponíveis no próprio dia.</p> : null}
          {view.meals.length > 0 ? (
            <ul className="meal-list" aria-label="Refeições do dia">
              {view.meals.map((m) => (
                <MealRow key={m.key} meal={m} editable={view.editable} onOpen={() => setOpenKey(m.key)} onToggle={() => void toggle(m.key)} />
              ))}
            </ul>
          ) : (
            <p className="section-note">Nenhuma refeição planejada para este dia da semana.</p>
          )}
          <div className="toolbar">
            {view.editable ? (
              <Button icon={<IconAdd />} onClick={() => setExtraOpen(true)}>
                Refeição extra
              </Button>
            ) : null}
            <Button variant="quiet" icon={<IconGoal />} onClick={() => setGoalsOpen(true)}>
              Metas
            </Button>
          </div>
        </>
      )}

      <MealSheet meal={openMeal} dayKey={dayKey} editable={view?.editable ?? false} closed={view?.closed ?? false} onClose={() => setOpenKey(null)} />
      <ExtraMealSheet open={extraOpen} dayKey={dayKey} closed={view?.closed ?? false} onClose={() => setExtraOpen(false)} />
      <GoalsSheet open={goalsOpen} onClose={() => setGoalsOpen(false)} />
    </div>
  );
}
