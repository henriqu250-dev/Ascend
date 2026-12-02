// Treino na Fase 0: visão da semana e estado vazio. O registro de atividades é a Fase 2.
import { useNow } from "../../app/hooks.ts";
import { settingsStore } from "../../app/state.ts";
import { deviceTimeZone } from "../../domain/time/dates.ts";
import { EmptyState, ScreenHeader, Section, useStore } from "../../ui/index.ts";
import { IconTraining } from "../../ui/icons.ts";
import { WeekStrip } from "./WeekStrip.tsx";

export function TrainingScreen() {
  const now = useNow();
  const settings = useStore(settingsStore);
  return (
    <div className="screen-stack">
      <ScreenHeader title="Treino" subtitle="Registro rápido do que você fez. O detalhe continua no seu app de treino." />
      <Section title="Esta semana">
        <WeekStrip now={now} weekStartsOn={settings?.weekStartsOn ?? 1} timeZone={deviceTimeZone()} />
      </Section>
      <EmptyState icon={<IconTraining />} title="Nenhuma atividade nesta semana" status="Em construção">
        Musculação, cardio, alongamento, mobilidade, recuperação e descanso vão aparecer aqui, com edição de registros anteriores.
      </EmptyState>
    </div>
  );
}
