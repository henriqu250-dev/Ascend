// Histórico e evolução por exercício (seção 10 do escopo): dados reais primeiro.
// Base dos cálculos: séries concluídas, sem aquecimento e registradas (isRecordedSet). Séries
// concluídas sem registro nunca entram em volume, recordes, evolução, estimativa nem no Anterior.
import type { DayKey } from "../time/dates.ts";
import { isRecordedSet, isUnrecordedSet } from "./session.ts";
import type { ExerciseId, Measure, SessionExercise, SessionSet, TrainingSession } from "./types.ts";

/** Série que conta nas métricas: concluída, registrada e não é de aquecimento. */
const counts = (s: SessionSet, measure: Measure): boolean => !s.warmup && isRecordedSet(s, measure);

/** Sessões concluídas, da mais recente para a mais antiga. */
export function concludedSessions(sessions: readonly TrainingSession[]): TrainingSession[] {
  return sessions.filter((s) => s.status === "concluida").sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt));
}

/** O que torna um registro equivalente: mesma ficha, mesmo dia e a mesma ocorrência do exercício no dia. */
export interface EquivalenceKey {
  exerciseId: ExerciseId;
  programId: string | null;
  dayId: string | null;
  /** 0 na primeira vez que o exercício aparece no dia, 1 na segunda… */
  occurrence: number;
}

/** Ocorrência de cada exercício na ordem da sessão (para montar a chave de equivalência). */
export function occurrenceOf(exercises: readonly SessionExercise[], index: number): number {
  const id = exercises[index]?.exerciseId;
  return exercises.slice(0, index).filter((e) => e.exerciseId === id).length;
}

/**
 * O exercício no registro equivalente mais recente (antes de `before`, se informado) com ao menos
 * uma série registrada. Outra ficha, outro dia ou ficha excluída (sem vínculo) nunca contam.
 */
export function lastPerformance(sessions: readonly TrainingSession[], key: EquivalenceKey, before?: Date): SessionExercise | undefined {
  if (key.programId === null || key.dayId === null) return undefined;
  for (const s of concludedSessions(sessions)) {
    if (before && Date.parse(s.startedAt) >= before.getTime()) continue;
    if (s.programId !== key.programId || s.dayId !== key.dayId) continue;
    const found = s.exercises.filter((e) => e.exerciseId === key.exerciseId)[key.occurrence];
    if (found && found.sets.some((set) => isRecordedSet(set, found.measure))) return found;
  }
  return undefined;
}

export interface ExerciseStats {
  measure: Measure;
  /** Séries concluídas e registradas (sem aquecimento). */
  setsDone: number;
  /** Séries concluídas sem registro (sem aquecimento): só para exibir, nunca para calcular. */
  setsUnrecorded: number;
  /** Maior carga registrada (null se nenhuma série teve carga). */
  maxLoad: number | null;
  /** Maior número de repetições entre as entradas com a maior carga. */
  repsAtMaxLoad: number | null;
  /** Maior número de repetições numa entrada (repetições sem carga). */
  maxReps: number | null;
  totalReps: number;
  /** Maior tempo numa entrada (exercícios por tempo). */
  maxSeconds: number | null;
  totalSeconds: number;
}

/** Medidas de um exercício numa sessão. Unilateral: os lados contam como entradas separadas. */
export function exerciseStats(e: SessionExercise): ExerciseStats {
  const entries = e.sets.filter((s) => counts(s, e.measure)).flatMap((s) => s.entries);
  const loads = entries.map((x) => x.load).filter((x): x is number => x !== null);
  const maxLoad = loads.length > 0 ? Math.max(...loads) : null;
  const reps = entries.map((x) => x.reps).filter((x): x is number => x !== null);
  const repsAtMax = maxLoad === null ? [] : entries.filter((x) => x.load === maxLoad && x.reps !== null).map((x) => x.reps as number);
  const seconds = entries.map((x) => x.seconds).filter((x): x is number => x !== null);
  return {
    measure: e.measure,
    setsDone: e.sets.filter((s) => counts(s, e.measure)).length,
    setsUnrecorded: e.sets.filter((s) => !s.warmup && isUnrecordedSet(s, e.measure)).length,
    maxLoad,
    repsAtMaxLoad: repsAtMax.length > 0 ? Math.max(...repsAtMax) : null,
    maxReps: reps.length > 0 ? Math.max(...reps) : null,
    totalReps: reps.reduce((a, b) => a + b, 0),
    maxSeconds: seconds.length > 0 ? Math.max(...seconds) : null,
    totalSeconds: seconds.reduce((a, b) => a + b, 0),
  };
}

export interface ExerciseHistoryEntry {
  session: TrainingSession;
  /** Todas as ocorrências do exercício nesta sessão, somadas numa só medida. */
  stats: ExerciseStats;
  exercises: SessionExercise[];
}

function mergeStats(list: ExerciseStats[]): ExerciseStats {
  const first = list[0] as ExerciseStats;
  const max = (values: (number | null)[]) => {
    const v = values.filter((x): x is number => x !== null);
    return v.length > 0 ? Math.max(...v) : null;
  };
  const maxLoad = max(list.map((s) => s.maxLoad));
  return {
    measure: first.measure,
    setsDone: list.reduce((n, s) => n + s.setsDone, 0),
    setsUnrecorded: list.reduce((n, s) => n + s.setsUnrecorded, 0),
    maxLoad,
    repsAtMaxLoad: max(list.filter((s) => s.maxLoad === maxLoad).map((s) => s.repsAtMaxLoad)),
    maxReps: max(list.map((s) => s.maxReps)),
    totalReps: list.reduce((n, s) => n + s.totalReps, 0),
    maxSeconds: max(list.map((s) => s.maxSeconds)),
    totalSeconds: list.reduce((n, s) => n + s.totalSeconds, 0),
  };
}

/** Sessões concluídas com o exercício e ao menos uma série registrada (sem aquecimento), da mais recente para a mais antiga. */
export function exerciseHistory(sessions: readonly TrainingSession[], exerciseId: ExerciseId): ExerciseHistoryEntry[] {
  const out: ExerciseHistoryEntry[] = [];
  for (const session of concludedSessions(sessions)) {
    const exercises = session.exercises.filter((e) => e.exerciseId === exerciseId);
    if (exercises.length === 0) continue;
    const stats = mergeStats(exercises.map(exerciseStats));
    if (stats.setsDone === 0) continue;
    out.push({ session, stats, exercises });
  }
  return out;
}

export interface SessionSummary {
  /** Séries concluídas e registradas, sem aquecimento. */
  setsDone: number;
  /** Séries concluídas sem registro, sem aquecimento: só para exibir. */
  setsUnrecorded: number;
  /** Exercícios com ao menos uma série registrada (sem aquecimento). */
  exercisesDone: number;
  /** Soma de carga × repetições das séries registradas (sem aquecimento), em kg. */
  volumeKg: number;
}

/** Resumo do treino: o que foi feito e registrado de verdade, sem estimativas. */
export function sessionSummary(session: TrainingSession): SessionSummary {
  let setsDone = 0;
  let setsUnrecorded = 0;
  let exercisesDone = 0;
  let volume = 0;
  for (const e of session.exercises) {
    const recorded = e.sets.filter((s) => counts(s, e.measure));
    setsDone += recorded.length;
    setsUnrecorded += e.sets.filter((s) => !s.warmup && isUnrecordedSet(s, e.measure)).length;
    if (recorded.length > 0) exercisesDone++;
    for (const s of recorded) for (const x of s.entries) if (x.load !== null && x.reps !== null) volume += x.load * x.reps;
  }
  return { setsDone, setsUnrecorded, exercisesDone, volumeKg: Math.round(volume * 1000) / 1000 };
}

/** Melhor série de um exercício numa sessão: maior carga e, nela, mais repetições ("80 kg × 8"). */
export function bestSetLabel(stats: ExerciseStats, formatKg: (kg: number) => string): string | null {
  if (stats.measure === "tempo") return stats.maxSeconds !== null ? `${stats.maxSeconds} s` : null;
  if (stats.maxLoad !== null && stats.maxLoad > 0) return stats.repsAtMaxLoad !== null ? `${formatKg(stats.maxLoad)} × ${stats.repsAtMaxLoad}` : formatKg(stats.maxLoad);
  return stats.maxReps !== null ? `${stats.maxReps} reps` : null;
}

export interface Comparison {
  metric: "maxLoad" | "repsAtMaxLoad" | "maxReps" | "maxSeconds" | "setsDone";
  current: number | null;
  previous: number | null;
}

/** Comparação neutra com a sessão anterior: só os valores, sem julgamento. */
export function compareStats(current: ExerciseStats, previous: ExerciseStats | undefined): Comparison[] {
  const metrics: Comparison["metric"][] =
    current.measure === "tempo" ? ["maxSeconds", "setsDone"] : current.maxLoad !== null || (previous?.maxLoad ?? null) !== null ? ["maxLoad", "repsAtMaxLoad", "setsDone"] : ["maxReps", "setsDone"];
  return metrics.map((metric) => ({ metric, current: current[metric], previous: previous ? previous[metric] : null }));
}

export interface ChartPoint {
  dayKey: DayKey;
  value: number;
}

export const CHART_MIN_POINTS = 2;
export const CHART_MAX_POINTS = 20;

/** Série de um gráfico (da mais antiga para a mais recente). Vazia com menos de 2 sessões com o dado. */
export function chartSeries(history: readonly ExerciseHistoryEntry[], metric: "maxLoad" | "repsAtMaxLoad" | "maxReps" | "maxSeconds"): ChartPoint[] {
  const points = history
    .filter((h) => h.stats[metric] !== null)
    .slice(0, CHART_MAX_POINTS)
    .map((h) => ({ dayKey: h.session.dayKey, value: h.stats[metric] as number }))
    .reverse();
  return points.length >= CHART_MIN_POINTS ? points : [];
}

export const EPLEY_MAX_REPS = 10;

/**
 * Estimativa de Epley: carga × (1 + repetições / 30), só com 1 a 10 repetições e carga registrada.
 * É uma estimativa, não uma carga testada; desligada por padrão e nunca usada em resumos.
 */
export function epley(load: number | null, reps: number | null): number | null {
  if (load === null || reps === null || load <= 0 || reps < 1 || reps > EPLEY_MAX_REPS) return null;
  return Math.round(load * (1 + reps / 30) * 10) / 10;
}

/** Maior estimativa entre as séries concluídas (sem aquecimento) de um exercício de carga e repetições. */
export function bestEstimate(exercises: readonly SessionExercise[]): number | null {
  let best: number | null = null;
  for (const e of exercises) {
    if (e.measure !== "carga-reps") continue;
    for (const s of e.sets) {
      if (!counts(s, e.measure)) continue;
      for (const x of s.entries) {
        const v = epley(x.load, x.reps);
        if (v !== null && (best === null || v > best)) best = v;
      }
    }
  }
  return best;
}

/** Série do gráfico de estimativa (mesmas regras de mínimo e máximo de pontos). */
export function estimateSeries(history: readonly ExerciseHistoryEntry[]): ChartPoint[] {
  const points = history
    .map((h) => ({ dayKey: h.session.dayKey, value: bestEstimate(h.exercises) }))
    .filter((p): p is ChartPoint => p.value !== null)
    .slice(0, CHART_MAX_POINTS)
    .reverse();
  return points.length >= CHART_MIN_POINTS ? points : [];
}
