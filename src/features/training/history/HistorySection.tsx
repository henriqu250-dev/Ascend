// Histórico: treinos concluídos, o detalhe de cada um e a evolução por exercício. Só dados registrados.
import { useEffect, useState } from "react";
import { replaceHash, useAppLocation, useNow } from "../../../app/hooks.ts";
import { trainingHref } from "../../../app/router.ts";
import { useServices } from "../../../app/services.ts";
import { plural } from "../../../domain/shared/format.ts";
import { durationLabel } from "../../../domain/training/format.ts";
import { bestSetLabel, concludedSessions, exerciseHistory, sessionSummary, type ExerciseHistoryEntry } from "../../../domain/training/history.ts";
import { isRecordedSet } from "../../../domain/training/session.ts";
import { formatLoad } from "../../../domain/training/loads.ts";
import type { ExerciseId, TrainingSession } from "../../../domain/training/types.ts";
import { deviceTimeZone, formatDayShort, logicalDayKey, relativeDayLabel } from "../../../domain/time/dates.ts";
import { Button, Chip, EmptyState, GroupedList, LinkButton, Section } from "../../../ui/index.ts";
import { IconBack, IconHistory } from "../../../ui/icons.ts";
import { SessionDetail } from "../session/SessionResult.tsx";
import { SessionRecords } from "../RecordsSection.tsx";
import { TrainingRow } from "../shared/Rows.tsx";
import { loadRecentSessions, RECENT_SESSIONS, useCatalog, useTraining } from "../state.ts";

const PAGE = 20;
const kg = (v: number) => `${formatLoad(v)} kg`;

/** Ficha e dia de um treino ("Pull · Saiyan Project"), como gravados na sessão. */
const dayAndProgram = (s: TrainingSession) => (s.programName ? `${s.dayName} · ${s.programName}` : s.dayName);
/** Chave do dia de treino: ficha + dia (o nome só quando a ficha ou o dia não existem mais). */
const dayKeyOf = (s: TrainingSession) => `${s.programId ?? `nome:${s.programName}`}|${s.dayId ?? `nome:${s.dayName}`}`;

export function HistorySection() {
  const services = useServices();
  const location = useAppLocation();
  const state = useTraining();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    loadRecentSessions(services).catch(() => setFailed(true));
  }, []);

  if (location.params.sessao) return <SessionView id={location.params.sessao} />;
  if (location.params.exercicio) return <ExerciseView id={location.params.exercicio} />;
  if (failed) return <p className="section-note">Não foi possível ler o histórico. Recarregue o app.</p>;
  if (state.recentSessions === null) return null;
  return <HistoryList sessions={concludedSessions(state.recentSessions)} />;
}

function HistoryList({ sessions }: { sessions: TrainingSession[] }) {
  const now = useNow();
  const [shown, setShown] = useState(PAGE);
  const todayKey = logicalDayKey(now, deviceTimeZone());

  if (sessions.length === 0) {
    return (
      <EmptyState icon={<IconHistory />} title="Nenhum treino concluído" action={<LinkButton href={trainingHref("semana")}>Ver o próximo treino</LinkButton>}>
        Os treinos finalizados aparecem aqui, com as séries, as cargas e a evolução de cada exercício.
      </EmptyState>
    );
  }

  // Exercícios feitos, do mais recente para o mais antigo (nome como estava no treino).
  const exercises = new Map<ExerciseId, string>();
  for (const s of sessions) for (const e of s.exercises) if (!exercises.has(e.exerciseId) && e.sets.some((x) => !x.warmup && isRecordedSet(x, e.measure))) exercises.set(e.exerciseId, e.name);

  return (
    <div className="screen-stack">
      <Section title="Treinos">
        <GroupedList label="Treinos concluídos">
          {sessions.slice(0, shown).map((s) => {
            const summary = sessionSummary(s);
            const parts = [
              s.durationSec !== null ? durationLabel(s.durationSec) : null,
              plural(summary.setsDone, "série", "séries"),
              summary.setsUnrecorded > 0 ? `${summary.setsUnrecorded} sem registro` : null,
              s.programName || null,
            ].filter(Boolean);
            return <TrainingRow key={s.id} title={s.dayName} trailing={relativeDayLabel(s.dayKey, todayKey)} detail={parts.join(", ")} href={trainingHref("historico", { sessao: s.id })} />;
          })}
        </GroupedList>
        {sessions.length > shown ? (
          <Button variant="quiet" size="sm" onClick={() => setShown(shown + PAGE)}>
            Mostrar mais
          </Button>
        ) : null}
        {sessions.length >= RECENT_SESSIONS ? <p className="section-note">Mostrando os {RECENT_SESSIONS} treinos mais recentes. A evolução de cada exercício usa todos.</p> : null}
      </Section>
      <Section title="Evolução por exercício">
        <GroupedList label="Exercícios treinados">
          {[...exercises].map(([id, name]) => (
            <TrainingRow key={id} title={name} href={trainingHref("historico", { exercicio: id })} />
          ))}
        </GroupedList>
      </Section>
    </div>
  );
}

function BackToHistory() {
  return (
    <div>
      <LinkButton variant="quiet" href={trainingHref("historico")} icon={<IconBack />}>
        Histórico
      </LinkButton>
    </div>
  );
}

function SessionView({ id }: { id: string }) {
  const services = useServices();
  const state = useTraining();
  const cached = state.recentSessions?.find((s) => s.id === id) ?? null;
  const [session, setSession] = useState<TrainingSession | null | undefined>(cached ?? undefined);

  useEffect(() => {
    if (cached) return;
    services.training
      .getSession(id)
      .then((s) => setSession(s && s.status === "concluida" ? s : null))
      .catch(() => setSession(null));
  }, [id]);

  useEffect(() => {
    if (session === null) replaceHash(trainingHref("historico"));
  }, [session]);

  const shown = cached ?? session;
  if (!shown) return null;
  return (
    <div className="screen-stack">
      <BackToHistory />
      <div className="program-head">
        <h2 className="program-head__name">{shown.dayName}</h2>
        <p className="program-head__status">{formatDayShort(shown.dayKey)}</p>
      </div>
      <SessionRecords session={shown} />
      <SessionDetail session={shown} />
    </div>
  );
}

interface Records {
  maxLoad: { value: number; reps: number | null; entry: ExerciseHistoryEntry } | null;
  maxReps: { value: number; entry: ExerciseHistoryEntry } | null;
}

function recordsOf(history: readonly ExerciseHistoryEntry[]): Records {
  let maxLoad: Records["maxLoad"] = null;
  let maxReps: Records["maxReps"] = null;
  // Da mais antiga para a mais recente: em empate, vale a primeira vez.
  for (const h of [...history].reverse()) {
    const s = h.stats;
    if (s.maxLoad !== null && s.maxLoad > 0 && (maxLoad === null || s.maxLoad > maxLoad.value || (s.maxLoad === maxLoad.value && (s.repsAtMaxLoad ?? 0) > (maxLoad.reps ?? 0)))) {
      maxLoad = { value: s.maxLoad, reps: s.repsAtMaxLoad, entry: h };
    }
    if (s.maxReps !== null && (maxReps === null || s.maxReps > maxReps.value)) maxReps = { value: s.maxReps, entry: h };
  }
  return { maxLoad, maxReps };
}

interface DayOption {
  key: string;
  label: string;
  order: [number, number];
}

/** Dias de treino em que o exercício tem registro, na ordem das fichas (os sem ficha por último). */
function dayOptions(history: readonly ExerciseHistoryEntry[], programs: ReturnType<typeof useTraining>["programs"]): DayOption[] {
  const found = new Map<string, DayOption>();
  for (const h of history) {
    const s = h.session;
    const key = dayKeyOf(s);
    if (found.has(key)) continue;
    const pi = programs.findIndex((p) => p.id === s.programId);
    const di = pi >= 0 ? (programs[pi]?.days.findIndex((d) => d.id === s.dayId) ?? -1) : -1;
    found.set(key, { key, label: s.dayName, order: [pi < 0 ? Number.MAX_SAFE_INTEGER : pi, di < 0 ? Number.MAX_SAFE_INTEGER : di] });
  }
  const list = [...found.values()].sort((a, b) => a.order[0] - b.order[0] || a.order[1] - b.order[1] || a.label.localeCompare(b.label, "pt-BR"));
  // Mesmo nome de dia em fichas diferentes: o rótulo leva a ficha.
  const names = new Map<string, number>();
  for (const o of list) names.set(o.label, (names.get(o.label) ?? 0) + 1);
  return list.map((o) => {
    if ((names.get(o.label) ?? 0) < 2) return o;
    const s = history.find((h) => dayKeyOf(h.session) === o.key)?.session;
    return { ...o, label: s ? dayAndProgram(s) : o.label };
  });
}

function ExerciseView({ id }: { id: ExerciseId }) {
  const services = useServices();
  const catalog = useCatalog();
  const state = useTraining();
  const now = useNow();
  const [history, setHistory] = useState<ExerciseHistoryEntry[] | null>(null);
  const [day, setDay] = useState<string>("todos");
  const todayKey = logicalDayKey(now, deviceTimeZone());

  useEffect(() => {
    services.training
      .sessionsWithExercise(id)
      .then((list) => setHistory(exerciseHistory(list, id)))
      .catch(() => setHistory([]));
  }, [id]);

  if (history === null) return null;
  const name = catalog.get(id)?.name ?? history[0]?.exercises[0]?.name ?? "Exercício";
  const days = dayOptions(history, state.programs);
  const selected = days.some((d) => d.key === day) ? day : "todos";
  const shown = selected === "todos" ? history : history.filter((h) => dayKeyOf(h.session) === selected);
  const records = recordsOf(shown);
  const measure = history[0]?.stats.measure ?? catalog.get(id)?.measure ?? "carga-reps";

  return (
    <div className="screen-stack">
      <BackToHistory />
      <div className="program-head">
        <h2 className="program-head__name">{name}</h2>
        <p className="program-head__status">{plural(history.length, "treino registrado", "treinos registrados")}</p>
      </div>
      {history.length === 0 ? (
        <p className="section-note">Nenhuma série registrada deste exercício ainda. Séries concluídas sem registro não entram na evolução.</p>
      ) : (
        <>
          {days.length > 1 ? (
            <div className="chip-row" role="group" aria-label="Filtrar por dia">
              <Chip pressed={selected === "todos"} onClick={() => setDay("todos")}>
                Todos os dias
              </Chip>
              {days.map((d) => (
                <Chip key={d.key} pressed={selected === d.key} onClick={() => setDay(d.key)}>
                  {d.label}
                </Chip>
              ))}
            </div>
          ) : null}
          {measure !== "tempo" ? (
            <dl className="result-stats result-stats--two">
              <div>
                <dt>Maior carga</dt>
                <dd>{records.maxLoad ? `${kg(records.maxLoad.value)}${records.maxLoad.reps !== null ? ` × ${records.maxLoad.reps}` : ""}` : "—"}</dd>
                {records.maxLoad ? <dd className="result-stats__when">{formatDayShort(records.maxLoad.entry.session.dayKey)}</dd> : null}
              </div>
              <div>
                <dt>Mais repetições numa série</dt>
                <dd>{records.maxReps ? records.maxReps.value : "—"}</dd>
                {records.maxReps ? <dd className="result-stats__when">{formatDayShort(records.maxReps.entry.session.dayKey)}</dd> : null}
              </div>
            </dl>
          ) : null}
          <Section title="Execuções">
            <GroupedList label={`Execuções de ${name}`}>
              {shown.map((h) => (
                <TrainingRow
                  key={h.session.id}
                  title={bestSetLabel(h.stats, kg) ?? "—"}
                  trailing={relativeDayLabel(h.session.dayKey, todayKey)}
                  detail={`${plural(h.stats.setsDone, "série", "séries")}${h.stats.setsUnrecorded > 0 ? ` (+${h.stats.setsUnrecorded} sem registro)` : ""}, ${dayAndProgram(h.session)}`}
                  href={trainingHref("historico", { sessao: h.session.id })}
                />
              ))}
            </GroupedList>
            <p className="section-note">Melhor série de cada treino: maior carga e, nela, mais repetições. Contam só séries registradas, sem aquecimento.</p>
          </Section>
        </>
      )}
    </div>
  );
}
