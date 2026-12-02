import { useNow } from "../../app/hooks.ts";
import { lastExportStore, settingsStore } from "../../app/state.ts";
import { regionForLevel } from "../../domain/lore/valcinza.ts";
import { deviceTimeZone, formatLongDate, formatTime, greetingFor } from "../../domain/time/dates.ts";
import { nextPendingMeal } from "../../domain/nutrition/day.ts";
import { formatKcal } from "../../domain/nutrition/numbers.ts";
import { useDayView, useNutrition, useToday } from "../nutrition/state.ts";
import { GroupedList, IconLink, ListRow, ScreenHeader, Section, Sigil, useStore } from "../../ui/index.ts";
import { IconFlame, IconJourney, IconNutrition, IconRoutine, IconSettings, IconTraining } from "../../ui/icons.ts";
import { nextStep } from "./nextStep.ts";
import "./Home.css";

/** Nível exibido na Fase 0: a progressão (XP) só começa a contar na fase do motor de progressão. */
const LEVEL = 1;

export function HomeScreen() {
  const now = useNow();
  const settings = useStore(settingsStore);
  const lastExport = useStore(lastExportStore);
  const tz = deviceTimeZone();
  const name = settings?.displayName ?? "";
  const { plan } = useNutrition();
  const today = useToday();
  const day = useDayView(today, today);
  const step = nextStep({ displayName: name, hasPlan: plan.length > 0, hasExported: Boolean(lastExport) });
  const next = day ? nextPendingMeal(day, formatTime(now, tz)) : null;
  const nutritionDetail =
    !day || day.meals.length === 0
      ? plan.length === 0
        ? "Nenhuma refeição planejada"
        : "Nenhuma refeição planejada para hoje"
      : `${formatKcal(day.totals.consumed.kcal)} de ${formatKcal(day.totals.planned.kcal)} kcal${next ? `, próxima: ${next.name} às ${next.time}` : ""}`;
  const region = regionForLevel(LEVEL);

  return (
    <div className="screen-stack home">
      <ScreenHeader
        title={name ? `${greetingFor(now, tz)}, ${name}` : greetingFor(now, tz)}
        subtitle={formatLongDate(now, tz)}
        actions={<IconLink href="#/ajustes" label="Ajustes" icon={<IconSettings />} />}
      />

      <section className="home__hero" aria-label="Seu personagem">
        <Sigil level={LEVEL} progress={0} inscription={region.name} label={`Nível ${LEVEL}, região ${region.name}. A experiência ainda não está sendo contada.`} />
        <p className="home__hero-text">Sua jornada em Valcinza começa no Limiar.</p>
      </section>

      {step ? (
        <Section title="Próximo passo">
          <GroupedList>
            <ListRow icon={<IconFlame />} title={step.title} detail={step.detail} href={step.href} />
          </GroupedList>
        </Section>
      ) : null}

      <Section title="Hoje">
        <GroupedList label="Resumo de hoje">
          <ListRow
            icon={<IconNutrition />}
            title="Alimentação"
            detail={nutritionDetail}
            href="#/alimentacao"
            progress={day && day.totals.planned.kcal > 0 ? day.totals.consumed.kcal / day.totals.planned.kcal : undefined}
            progressLabel="Calorias consumidas em relação ao planejado"
          />
          <ListRow icon={<IconTraining />} title="Treino" detail="Nenhuma atividade registrada" href="#/treino" />
          <ListRow icon={<IconRoutine />} title="Rotina" detail="Nenhuma tarefa para hoje" href="#/rotina" />
          <ListRow icon={<IconJourney />} title="Missões" detail="Abrem junto com a Jornada" href="#/jornada" />
        </GroupedList>
      </Section>
    </div>
  );
}
