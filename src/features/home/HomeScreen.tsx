// Início provisório da reformulação (R0): sem RPG, com a identidade nova e o estado real de cada área.
// O painel completo (anel de treinos da semana, refeições e tarefas) é a etapa R3.
import { useNow } from "../../app/hooks.ts";
import { lastExportStore, settingsStore } from "../../app/state.ts";
import { deviceTimeZone, formatLongDate, formatTime, greetingFor, logicalDayKey } from "../../domain/time/dates.ts";
import { nextPendingMeal } from "../../domain/nutrition/day.ts";
import { formatKcal } from "../../domain/nutrition/numbers.ts";
import { plural } from "../../domain/shared/format.ts";
import { todayStatus } from "../../domain/training/schedule.ts";
import { useDayView, useNutrition, useToday } from "../nutrition/state.ts";
import { activeProgram, useTraining } from "../training/state.ts";
import { Card, IconLink, ProgressBar, ScreenHeader, useStore } from "../../ui/index.ts";
import { IconFlame, IconNutrition, IconRoutine, IconSettings, IconTraining } from "../../ui/icons.ts";
import { nextStep } from "./nextStep.ts";
import "./Home.css";

export function HomeScreen() {
  const now = useNow();
  const settings = useStore(settingsStore);
  const lastExport = useStore(lastExportStore);
  const tz = deviceTimeZone();
  const name = settings?.displayName ?? "";
  const { plan } = useNutrition();
  const today = useToday();
  const day = useDayView(today, today);
  const training = useTraining();
  const step = nextStep({ displayName: name, hasPlan: plan.length > 0, hasExported: Boolean(lastExport) });
  const next = day ? nextPendingMeal(day, formatTime(now, tz)) : null;
  const meals = day && day.totals.activeMeals > 0 ? day.totals : null;
  const program = activeProgram(training);
  const status = todayStatus({ todayKey: logicalDayKey(now, tz), activeSession: training.activeSession, program, sessions: [] });

  return (
    <div className="screen-stack home">
      <ScreenHeader
        title={name ? `${greetingFor(now, tz)}, ${name}` : greetingFor(now, tz)}
        subtitle={formatLongDate(now, tz)}
        actions={<IconLink href="#/ajustes" label="Ajustes" icon={<IconSettings />} />}
      />

      {step ? (
        <Card title={step.title} icon={<IconFlame />} href={step.href}>
          {step.detail}
        </Card>
      ) : null}

      <div className="home__cards">
        <Card
          title="Alimentação de hoje"
          icon={<IconNutrition />}
          area="alimentacao"
          href="#/alimentacao"
          aside={meals ? `${Math.round((meals.consumedMeals / meals.activeMeals) * 100)}%` : undefined}
        >
          {meals ? (
            <>
              <span className="home__line">
                {`${meals.consumedMeals} de ${plural(meals.activeMeals, "refeição", "refeições")}, ${formatKcal(meals.consumed.kcal)} de ${formatKcal(meals.planned.kcal)} kcal`}
              </span>
              <ProgressBar value={meals.consumedMeals / meals.activeMeals} label={`${meals.consumedMeals} de ${meals.activeMeals} refeições consumidas`} />
              {next ? <span>{`Próxima: ${next.name} às ${next.time}`}</span> : null}
            </>
          ) : (
            <span>{plan.length === 0 ? "Nenhuma dieta montada ainda." : "Nenhuma refeição para hoje."}</span>
          )}
        </Card>

        <Card title="Treino" icon={<IconTraining />} area="treino" href="#/treino">
          <span>
            {status.kind === "planejado"
              ? `Planejado para hoje: ${status.days.map((d) => d.name).join(", ")}`
              : status.kind === "proximo"
                ? `Próximo treino: ${status.day.name}`
                : status.kind === "ficha-vazia"
                  ? `A ficha "${status.program.name}" ainda não tem dias.`
                  : status.kind === "ativo"
                    ? "Treino em andamento."
                    : status.kind === "concluido"
                      ? "Treino concluído hoje."
                    : "Monte sua ficha para ver o próximo treino."}
          </span>
        </Card>

        <Card title="Rotina" icon={<IconRoutine />} area="rotina" href="#/rotina">
          <span>Nenhuma tarefa para hoje.</span>
        </Card>
      </div>
    </div>
  );
}
