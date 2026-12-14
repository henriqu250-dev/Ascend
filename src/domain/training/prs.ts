// Recordes pessoais (PR), calculados do histórico (docs/treino-aviso-recordes.md). Nada é gravado: a lista sai das
// sessões concluídas, então PRs antigos aparecem e editar ou excluir um treino recalcula tudo.
//
// Contam só séries concluídas, registradas e sem aquecimento (as mesmas do Anterior e da evolução). A primeira vez num
// exercício não é PR: não há com o que comparar.
// - carga: maior carga já registrada no exercício (com repetições).
// - repeticoes: mais repetições do que nunca com a mesma carga (a maior carga em que isso aconteceu no treino);
//   sem carga, mais repetições do que nunca.
// - tempo: mais segundos do que nunca (exercícios por tempo).
import type { DayKey } from "../time/dates.ts";
import { formatLoad, toGrams } from "./loads.ts";
import { isRecordedSet } from "./session.ts";
import type { ExerciseId, SessionExercise, TrainingSession } from "./types.ts";

export type RecordKind = "carga" | "repeticoes" | "tempo";

export interface PersonalRecord {
  sessionId: string;
  dayKey: DayKey;
  exerciseId: ExerciseId;
  /** Nome do exercício naquele treino. */
  exerciseName: string;
  kind: RecordKind;
  /** Carga do recorde: a nova (carga) ou aquela em que as repetições subiram; null = sem carga. */
  load: number | null;
  /** Repetições: na nova carga (carga) ou o novo máximo (repeticoes). */
  reps: number | null;
  seconds: number | null;
  /** O que foi superado: carga em kg, repetições ou segundos. */
  previous: number;
}

interface Entry {
  load: number | null;
  reps: number | null;
  seconds: number | null;
}

interface Best {
  /** Maior carga (kg) com repetições. */
  maxLoad: number | null;
  /** Mais repetições em cada carga (gramas → repetições). */
  repsByLoad: Map<number, number>;
  /** Mais repetições sem carga. */
  noLoadReps: number | null;
  seconds: number | null;
}

/** Entradas que contam, juntando as vezes em que o exercício aparece no treino. Carga 0 = sem carga. */
function countedEntries(exercises: readonly SessionExercise[]): Entry[] {
  return exercises.flatMap((e) =>
    e.sets
      .filter((s) => !s.warmup && isRecordedSet(s, e.measure))
      .flatMap((s) => s.entries.map((x) => ({ load: x.load !== null && x.load > 0 ? x.load : null, reps: x.reps, seconds: x.seconds }))),
  );
}

const maxOf = (values: number[]): number | null => (values.length > 0 ? Math.max(...values) : null);

function recordsOf(session: TrainingSession, exerciseId: ExerciseId, name: string, entries: Entry[], best: Best): PersonalRecord[] {
  const base = { sessionId: session.id, dayKey: session.dayKey, exerciseId, exerciseName: name };
  const out: PersonalRecord[] = [];
  const withLoad = entries.filter((x): x is Entry & { load: number; reps: number } => x.load !== null && x.reps !== null);
  const repsAt = (grams: number) => maxOf(withLoad.filter((x) => toGrams(x.load) === grams).map((x) => x.reps)) ?? 0;

  const topLoad = maxOf(withLoad.map((x) => x.load));
  if (topLoad !== null && best.maxLoad !== null && toGrams(topLoad) > toGrams(best.maxLoad)) {
    out.push({ ...base, kind: "carga", load: topLoad, reps: repsAt(toGrams(topLoad)), seconds: null, previous: best.maxLoad });
  }
  // Repetições: só nas cargas que já tinham sido feitas; vale a mais pesada (um aviso por exercício e treino).
  const repLoads = [...new Set(withLoad.map((x) => toGrams(x.load)))]
    .filter((grams) => best.repsByLoad.has(grams) && repsAt(grams) > (best.repsByLoad.get(grams) ?? 0))
    .sort((a, b) => b - a);
  const repLoad = repLoads[0];
  if (repLoad !== undefined) {
    out.push({ ...base, kind: "repeticoes", load: repLoad / 1000, reps: repsAt(repLoad), seconds: null, previous: best.repsByLoad.get(repLoad) ?? 0 });
  }
  const bodyReps = maxOf(entries.filter((x) => x.load === null && x.reps !== null).map((x) => x.reps as number));
  if (bodyReps !== null && best.noLoadReps !== null && bodyReps > best.noLoadReps) {
    out.push({ ...base, kind: "repeticoes", load: null, reps: bodyReps, seconds: null, previous: best.noLoadReps });
  }
  const seconds = maxOf(entries.filter((x) => x.seconds !== null).map((x) => x.seconds as number));
  if (seconds !== null && best.seconds !== null && seconds > best.seconds) {
    out.push({ ...base, kind: "tempo", load: null, reps: null, seconds, previous: best.seconds });
  }
  return out;
}

function absorb(best: Best, entries: Entry[]): void {
  for (const x of entries) {
    if (x.load !== null && x.reps !== null) {
      best.maxLoad = best.maxLoad === null ? x.load : Math.max(best.maxLoad, x.load);
      const g = toGrams(x.load);
      best.repsByLoad.set(g, Math.max(best.repsByLoad.get(g) ?? 0, x.reps));
    }
    if (x.load === null && x.reps !== null) best.noLoadReps = Math.max(best.noLoadReps ?? 0, x.reps);
    if (x.seconds !== null) best.seconds = Math.max(best.seconds ?? 0, x.seconds);
  }
}

const momentOf = (s: TrainingSession) => Date.parse(s.finishedAt ?? s.startedAt);

/** Recordes na ordem em que as sessões são dadas (a primeira vez de cada exercício só vira referência). */
function walk(sessions: readonly TrainingSession[]): PersonalRecord[] {
  const bests = new Map<ExerciseId, Best>();
  const out: PersonalRecord[] = [];
  for (const session of sessions) {
    const byExercise = new Map<ExerciseId, SessionExercise[]>();
    for (const e of session.exercises) byExercise.set(e.exerciseId, [...(byExercise.get(e.exerciseId) ?? []), e]);
    for (const [exerciseId, list] of byExercise) {
      const entries = countedEntries(list);
      if (entries.length === 0) continue;
      const best = bests.get(exerciseId);
      if (best) out.push(...recordsOf(session, exerciseId, list[0]!.name, entries, best));
      const next = best ?? { maxLoad: null, repsByLoad: new Map(), noLoadReps: null, seconds: null };
      absorb(next, entries);
      bests.set(exerciseId, next);
    }
  }
  return out;
}

const concludedInOrder = (sessions: readonly TrainingSession[]) =>
  sessions.filter((s) => s.status === "concluida").sort((a, b) => momentOf(a) - momentOf(b) || a.id.localeCompare(b.id));

/** Todos os recordes do histórico, do mais antigo para o mais recente. */
export function personalRecords(sessions: readonly TrainingSession[]): PersonalRecord[] {
  return walk(concludedInOrder(sessions));
}

/**
 * Recordes de um treino (em andamento ou concluído) contra o histórico anterior a ele.
 * Num treino em andamento, contam as séries já concluídas.
 */
export function sessionRecords(history: readonly TrainingSession[], session: TrainingSession): PersonalRecord[] {
  const before = concludedInOrder(history.filter((s) => s.id !== session.id && momentOf(s) <= momentOf(session)));
  return walk([...before, session]).filter((r) => r.sessionId === session.id);
}

/** Chave de um recorde para não repetir o aviso no mesmo treino. */
export const recordKey = (r: PersonalRecord): string => `${r.exerciseId}|${r.kind}`;

/** Texto curto do recorde: "82,5 kg × 6 (antes 80 kg)", "80 kg × 10 (antes 8)", "15 repetições (antes 12)", "45 s (antes 40 s)". */
export function recordText(r: PersonalRecord): string {
  if (r.kind === "carga") return `${formatLoad(r.load ?? 0)} kg${r.reps ? ` × ${r.reps}` : ""} (antes ${formatLoad(r.previous)} kg)`;
  if (r.kind === "tempo") return `${r.seconds ?? 0} s (antes ${r.previous} s)`;
  return r.load !== null ? `${formatLoad(r.load)} kg × ${r.reps ?? 0} (antes ${r.previous})` : `${r.reps ?? 0} repetições (antes ${r.previous})`;
}
