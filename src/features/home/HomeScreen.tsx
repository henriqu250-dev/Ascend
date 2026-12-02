import { useNow } from "../../app/hooks.ts";
import { lastExportStore, settingsStore } from "../../app/state.ts";
import { regionForLevel } from "../../domain/lore/valcinza.ts";
import { deviceTimeZone, formatLongDate, greetingFor } from "../../domain/time/dates.ts";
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
  const step = nextStep({ displayName: name, hasExported: Boolean(lastExport) });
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
          <ListRow icon={<IconNutrition />} title="Alimentação" detail="Nenhuma refeição planejada" href="#/alimentacao" />
          <ListRow icon={<IconTraining />} title="Treino" detail="Nenhuma atividade registrada" href="#/treino" />
          <ListRow icon={<IconRoutine />} title="Rotina" detail="Nenhuma tarefa para hoje" href="#/rotina" />
          <ListRow icon={<IconJourney />} title="Missões" detail="Abrem junto com a Jornada" href="#/jornada" />
        </GroupedList>
      </Section>
    </div>
  );
}
