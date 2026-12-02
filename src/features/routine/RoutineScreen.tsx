// Rotina na Fase 0: estrutura real e estado vazio. O módulo completo é a Fase 3.
import { useNow } from "../../app/hooks.ts";
import { deviceTimeZone, formatLongDate } from "../../domain/time/dates.ts";
import { EmptyState, ScreenHeader } from "../../ui/index.ts";
import { IconRoutine } from "../../ui/icons.ts";

export function RoutineScreen() {
  const now = useNow();
  return (
    <div className="screen-stack">
      <ScreenHeader title="Rotina" subtitle={formatLongDate(now, deviceTimeZone())} />
      <EmptyState icon={<IconRoutine />} title="Nenhuma tarefa para hoje" status="Em construção">
        Hábitos e tarefas com horários, rotinas diferentes para cada dia da semana e dias de descanso.
      </EmptyState>
    </div>
  );
}
