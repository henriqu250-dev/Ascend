import { useState } from "react";
import { replaceHash, useAppLocation } from "../../../app/hooks.ts";
import { nutritionHref } from "../../../app/router.ts";
import { useServices } from "../../../app/services.ts";
import { mealDistribution, toggleConsumed } from "../../../domain/nutrition/day.ts";
import { addDays, formatDayLong, isDayKey, relativeDayLabel } from "../../../domain/time/dates.ts";
import { Button, DayNavigator, EmptyState, LinkButton, LoadingRegion, showToast, Skeleton } from "../../../ui/index.ts";
import { IconAdd, IconGoal, IconNutrition, IconSaveAs, IconSwap } from "../../../ui/icons.ts";
import { DietNameSheet } from "../diets/DietNameSheet.tsx";
import { activeDietId, applyDayChange, dayDietId, newId, saveDayAsDiet, useDayView, useNutrition, useToday } from "../state.ts";
import { DaySummary, MealDistribution } from "./DaySummary.tsx";
import { DietPickerSheet } from "./DietPickerSheet.tsx";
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
  const state = useNutrition();
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [extraOpen, setExtraOpen] = useState(false);
  const [goalsOpen, setGoalsOpen] = useState(false);
  const [dietOpen, setDietOpen] = useState(false);
  const [savingAsDiet, setSavingAsDiet] = useState(false);

  const goTo = (key: string) => replaceHash(nutritionHref("dia", { dia: key === today ? undefined : key }));
  const openMeal = view?.meals.find((m) => m.key === openKey) ?? null;
  const dietId = dayDietId(state, dayKey);
  const diet = state.diets.find((d) => d.id === dietId) ?? null;
  const ownChoice = (state.days.get(dayKey)?.dietId ?? null) !== null;
  const hasItems = view?.meals.some((m) => m.items.length > 0) ?? false;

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

      {view && state.diets.length > 0 && !view.closed ? (
        <div className="diet-bar">
          <p className="diet-bar__text">
            <span className="diet-bar__label">Dieta</span>
            <span className="diet-bar__name">{diet?.name ?? "Nenhuma"}</span>
            <span className="diet-bar__detail">{!diet ? "Escolha uma para este dia" : ownChoice ? "só neste dia" : dietId === activeDietId(state) ? "ativa" : ""}</span>
          </p>
          <Button size="sm" variant="quiet" icon={<IconSwap />} onClick={() => setDietOpen(true)}>
            Trocar
          </Button>
        </div>
      ) : null}

      {!view ? (
        <LoadingRegion label="Carregando o dia">
          <Skeleton shape="block" />
          <Skeleton shape="block" />
        </LoadingRegion>
      ) : (
        <>
          {view.meals.length === 0 && state.diets.length === 0 ? (
            <EmptyState
              icon={<IconNutrition />}
              title="Monte sua dieta"
              action={
                <LinkButton variant="primary" href={nutritionHref("dietas", { nova: "1" })} icon={<IconAdd />}>
                  Criar dieta
                </LinkButton>
              }
            >
              Crie suas refeições com horários e alimentos da tabela ou cadastrados por você. Depois é só marcar o que comeu em cada dia.
            </EmptyState>
          ) : (
            <>
              <DaySummary totals={view.totals} goals={state.goals} />
              {view.timing === "future" ? <p className="section-note">Prévia. Você pode escolher a dieta deste dia; os registros ficam disponíveis no próprio dia.</p> : null}
              {view.meals.length > 0 ? (
                <ul className="meal-list" aria-label="Refeições do dia">
                  {view.meals.map((m) => (
                    <MealRow key={m.key} meal={m} editable={view.editable} onOpen={() => setOpenKey(m.key)} onToggle={() => void toggle(m.key)} />
                  ))}
                </ul>
              ) : (
                <p className="section-note">{diet ? `"${diet.name}" não tem refeições para este dia da semana.` : "Nenhuma dieta para este dia."}</p>
              )}
              <MealDistribution {...mealDistribution(view)} />
            </>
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
            {hasItems ? (
              <Button variant="quiet" icon={<IconSaveAs />} onClick={() => setSavingAsDiet(true)}>
                Salvar como dieta
              </Button>
            ) : null}
          </div>
        </>
      )}

      <MealSheet meal={openMeal} dayKey={dayKey} editable={view?.editable ?? false} closed={view?.closed ?? false} onClose={() => setOpenKey(null)} />
      <ExtraMealSheet open={extraOpen} dayKey={dayKey} closed={view?.closed ?? false} onClose={() => setExtraOpen(false)} />
      <GoalsSheet open={goalsOpen} onClose={() => setGoalsOpen(false)} />
      <DietPickerSheet open={dietOpen} dayKey={dayKey} onClose={() => setDietOpen(false)} />
      <DietNameSheet
        open={savingAsDiet}
        diet={null}
        title="Salvar o dia como dieta"
        confirmLabel="Salvar dieta"
        onClose={() => setSavingAsDiet(false)}
        onSubmit={async (name) => {
          if (!view) return;
          try {
            await saveDayAsDiet(services, view, name);
            setSavingAsDiet(false);
            showToast({ tone: "success", message: `Dieta "${name}" salva. Use-a em outros dias pelo botão Trocar.` });
          } catch {
            showToast({ tone: "error", message: "Não foi possível salvar a dieta." });
          }
        }}
      />
    </div>
  );
}
