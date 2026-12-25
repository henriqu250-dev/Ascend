// Treino: semana (com o próximo treino), fichas, histórico, exercícios e o treino em andamento.
import { useEffect, useState } from "react";
import { useAppLocation, useNow } from "../../app/hooks.ts";
import { trainingHref, type TrainingSection } from "../../app/router.ts";
import { useServices } from "../../app/services.ts";
import { settingsStore } from "../../app/state.ts";
import { plural } from "../../domain/shared/format.ts";
import { durationLabel } from "../../domain/training/format.ts";
import { sessionSummary } from "../../domain/training/history.ts";
import { nextProgramDay, todayStatus } from "../../domain/training/schedule.ts";
import { setsDone, setsTotal } from "../../domain/training/session.ts";
import type { ProgramDay, TrainingProgram, TrainingSession } from "../../domain/training/types.ts";
import { deviceTimeZone, logicalDayKey } from "../../domain/time/dates.ts";
import { Button, EmptyState, LinkButton, ScreenHeader, Section, SectionTabs, useStore } from "../../ui/index.ts";
import { IconAdd, IconPlay, IconTraining } from "../../ui/icons.ts";
import { HistorySection } from "./history/HistorySection.tsx";
import { ExercisesSection } from "./library/ExercisesSection.tsx";
import { ProgramsSection, startAndOpen } from "./programs/ProgramsSection.tsx";
import { FreeWorkout } from "./session/FreeWorkout.tsx";
import { SessionScreen } from "./session/SessionScreen.tsx";
import { loadRecentSessions, useTraining } from "./state.ts";
import { WeekStrip } from "./WeekStrip.tsx";
import "./Training.css";
import { RecordsSection } from "./RecordsSection.tsx";

const TABS = [
  { id: "semana", label: "Semana", href: trainingHref("semana") },
  { id: "fichas", label: "Fichas", href: trainingHref("fichas") },
  { id: "historico", label: "Histórico", href: trainingHref("historico") },
  { id: "exercicios", label: "Exercícios", href: trainingHref("exercicios") },
] as const;

const SECTIONS: readonly TrainingSection[] = ["semana", "fichas", "historico", "exercicios", "sessao"];

export function TrainingScreen() {
  const location = useAppLocation();
  const requested = (location.section ?? "semana") as TrainingSection;
  const section = SECTIONS.includes(requested) ? requested : "semana";
  if (section === "sessao") {
    return (
      <div className="screen-stack training">
        <h1 className="visually-hidden">Treino em andamento</h1>
        <div className="training__section" data-section="sessao">
          <SessionScreen />
        </div>
      </div>
    );
  }
  return (
    <div className="screen-stack training">
      <ScreenHeader title="Treino" subtitle="Suas fichas, seus treinos e sua evolução." />
      <SectionTabs label="Seções do treino" tabs={TABS} activeId={section} />
      <div className="training__section" data-section={section}>
        {section === "fichas" ? <ProgramsSection /> : section === "exercicios" ? <ExercisesSection /> : section === "historico" ? <HistorySection /> : <WeekSection />}
      </div>
    </div>
  );
}

/** Séries do treino feito hoje: só as registradas contam; as sem registro aparecem à parte. */
function doneTodayLabel(s: TrainingSession): string {
  const summary = sessionSummary(s);
  return `${plural(summary.setsDone, "série", "séries")}${summary.setsUnrecorded > 0 ? `, ${summary.setsUnrecorded} sem registro` : ""}`;
}

function StartButton({ program, day }: { program: TrainingProgram; day: ProgramDay }) {
  const services = useServices();
  const [busy, setBusy] = useState(false);
  return (
    <Button
      variant="primary"
      icon={<IconPlay />}
      loading={busy}
      onClick={() =>
        void (async () => {
          setBusy(true);
          await startAndOpen(services, program, day);
          setBusy(false);
        })()
      }
    >
      Iniciar {day.name}
    </Button>
  );
}

/** Depois do treino de hoje: o próximo da ficha, para quem treina mais de uma vez por dia ou quer adiantar. */
function NextAfterToday({ program }: { program: TrainingProgram }) {
  const state = useTraining();
  const next = nextProgramDay(program, state.recentSessions ?? []);
  if (!next || next.exercises.length === 0) return null;
  return (
    <div className="today-card__plan today-card__plan--next">
      <p className="today-card__label">Próximo treino: {next.name}</p>
      <StartButton program={program} day={next} />
    </div>
  );
}

function WeekSection() {
  const services = useServices();
  const now = useNow();
  const settings = useStore(settingsStore);
  const state = useTraining();
  const timeZone = deviceTimeZone();
  const program = state.programs.find((p) => p.id === state.prefs.activeProgramId && !p.archived) ?? null;
  // As sessões recentes definem o próximo treino (a ficha gira a partir do último dia feito) e o que já foi feito hoje.
  useEffect(() => {
    loadRecentSessions(services).catch(() => undefined);
  }, []);
  const status = todayStatus({ todayKey: logicalDayKey(now, timeZone), activeSession: state.activeSession, program, sessions: state.recentSessions ?? [] });

  return (
    <div className="screen-stack">
      <Section title="Esta semana">
        <WeekStrip now={now} weekStartsOn={settings?.weekStartsOn ?? 1} timeZone={timeZone} />
      </Section>
      {status.kind === "sem-ficha" ? (
        state.programs.some((p) => !p.archived) ? (
          <EmptyState icon={<IconTraining />} title="Nenhuma ficha ativa" action={<LinkButton href={trainingHref("fichas")}>Escolher ficha</LinkButton>}>
            Escolha qual ficha você está seguindo para ver o próximo treino e os dias planejados.
          </EmptyState>
        ) : (
          <EmptyState
            icon={<IconTraining />}
            title="Monte sua ficha"
            action={
              <LinkButton variant="primary" icon={<IconAdd />} href={trainingHref("fichas", { nova: "1" })}>
                Criar ficha
              </LinkButton>
            }
          >
            Monte os dias de treino com exercícios, séries, repetições e descanso. Os dias planejados e o próximo treino aparecem aqui.
          </EmptyState>
        )
      ) : status.kind === "ficha-vazia" ? (
        <EmptyState icon={<IconTraining />} title={`"${status.program.name}" ainda não tem dias`} action={<LinkButton href={trainingHref("fichas", { ficha: status.program.id })}>Abrir ficha</LinkButton>}>
          Adicione os dias de treino e os exercícios de cada um.
        </EmptyState>
      ) : status.kind === "ativo" ? (
        <section className="today-card today-card--active" aria-label="Treino em andamento">
          <p className="today-card__label">{status.session.status === "pausada" ? "Treino pausado" : "Treino em andamento"}</p>
          <p className="today-card__name">{status.session.dayName}</p>
          <p className="today-card__detail">
            {setsDone(status.session)} de {plural(setsTotal(status.session), "série", "séries")}
          </p>
          <LinkButton variant="primary" icon={<IconPlay />} href={trainingHref("sessao")}>
            Continuar treino
          </LinkButton>
        </section>
      ) : status.kind === "concluido" ? (
        <section className="today-card" aria-label="Treino de hoje">
          <p className="today-card__label">Feito hoje</p>
          {status.sessions.map((s) => (
            <a key={s.id} className="today-card__day" href={trainingHref("historico", { sessao: s.id })}>
              <span className="today-card__name">{s.dayName}</span>
              <span className="today-card__detail">
                {s.durationSec !== null ? `${durationLabel(s.durationSec)}, ` : ""}
                {doneTodayLabel(s)}
              </span>
            </a>
          ))}
          {program ? <NextAfterToday program={program} /> : null}
          {program ? <p className="today-card__meta">Ficha ativa: {program.name}</p> : null}
        </section>
      ) : status.kind === "planejado" || status.kind === "proximo" ? (
        <section className="today-card" aria-label="Treino de hoje">
          <p className="today-card__label">{status.kind === "planejado" ? "Planejado para hoje" : "Próximo treino"}</p>
          {(status.kind === "planejado" ? status.days : [status.day]).map((d) => (
            <div key={d.id} className="today-card__plan">
              <a className="today-card__day" href={trainingHref("fichas", { ficha: status.program.id, dia: d.id })}>
                <span className="today-card__name">{d.name}</span>
                <span className="today-card__detail">
                  {plural(d.exercises.length, "exercício", "exercícios")}
                  {d.estimatedMinutes ? `, cerca de ${d.estimatedMinutes} min` : ""}
                </span>
              </a>
              {d.exercises.length > 0 ? <StartButton program={status.program} day={d} /> : null}
            </div>
          ))}
          <p className="today-card__meta">Ficha ativa: {status.program.name}</p>
        </section>
      ) : null}
      {status.kind === "ativo" ? null : <FreeWorkout />}
      <RecordsSection />
    </div>
  );
}
