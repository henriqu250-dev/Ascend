// Sessão de treino: iniciar a partir da ficha (cópia), registrar séries, pausar, retomar,
// descansar, finalizar e editar depois. Funções puras; o repositório grava e controla a revisão.
import { invalid, ok, type ValidationResult } from "../shared/validation.ts";
import { logicalDayKey } from "../time/dates.ts";
import { isLoad, isReps, isSeconds } from "./loads.ts";
import { distinctExerciseIds, expectedParts } from "./records.ts";
import { defaultConfig } from "./program.ts";
import { adjustRest, pauseRest, resumeRest, startRest } from "./timer.ts";
import {
  LIMITS,
  type ExerciseId,
  type ExerciseInfo,
  type Measure,
  type PlannedSet,
  type ProgramDay,
  type SessionExercise,
  type SessionSet,
  type SetEntry,
  type SetPart,
  type TrainingDefaults,
  type TrainingProgram,
  type TrainingSession,
} from "./types.ts";

type Result = ValidationResult<TrainingSession>;
type NewId = () => string;

const fail = (message: string): Result => invalid({ session: message });

export const isActiveSession = (s: TrainingSession): boolean => s.status !== "concluida";

// ---------- Série registrada ----------
// Regra única do app (aprovada em 11/12/2026, D2). Calculada, nunca gravada: vale igual para
// registros antigos e para os que vêm de backup, e muda sozinha se os valores forem completados.

/** Uma parte da série tem os valores que a forma de registro exige? Carga 0 conta. */
export function isEntryRecorded(entry: SetEntry, measure: Measure): boolean {
  if (measure === "tempo") return entry.seconds !== null;
  if (measure === "carga-reps") return entry.load !== null && entry.reps !== null;
  return entry.reps !== null;
}

/** Série concluída com registro de desempenho completo (todas as partes). */
export function isRecordedSet(set: SessionSet, measure: Measure): boolean {
  return set.done && set.entries.length > 0 && set.entries.every((e) => isEntryRecorded(e, measure));
}

/** Série concluída sem registro de desempenho: não entra em volume, recordes, evolução nem no Anterior. */
export function isUnrecordedSet(set: SessionSet, measure: Measure): boolean {
  return set.done && !isRecordedSet(set, measure);
}

export type MissingValue = "carga" | "repetições" | "segundos";

/** O que falta para a série ter registro (vazio se nada falta). */
export function missingValues(set: SessionSet, measure: Measure): MissingValue[] {
  const missing = new Set<MissingValue>();
  for (const e of set.entries) {
    if (measure === "tempo") {
      if (e.seconds === null) missing.add("segundos");
      continue;
    }
    if (measure === "carga-reps" && e.load === null) missing.add("carga");
    if (e.reps === null) missing.add("repetições");
  }
  return [...missing];
}

// ---------- Iniciar ----------

export interface StartContext {
  program: TrainingProgram;
  day: ProgramDay;
  /** Nome, grupo e equipamento atuais do exercício (biblioteca ou personalizado). */
  exerciseInfo: (id: ExerciseId) => ExerciseInfo | undefined;
  /**
   * O exercício no registro equivalente mais recente (mesma ficha, mesmo dia, mesma ocorrência do
   * exercício no dia) com ao menos uma série registrada. Só a carga é usada como sugestão.
   */
  previous: (id: ExerciseId, occurrence: number) => SessionExercise | undefined;
  now: Date;
  timeZone: string;
  newId: NewId;
}

/** A mesma série (mesmo número) no registro equivalente, se ela tiver registro. */
export function equivalentSet(previous: SessionExercise | undefined, index: number): SessionSet | undefined {
  const same = previous?.sets[index];
  return same && previous && isRecordedSet(same, previous.measure) ? same : undefined;
}

/**
 * Carga sugerida para uma parte da série (D1, 11/12/2026): a carga da mesma série registrada no
 * registro equivalente; sem ela, a carga planejada que você pôs na ficha (se houver). Nunca a
 * carga de outro dia, de outra série ou de série sem registro; nenhuma progressão automática.
 */
export function suggestedLoad(part: SetPart, planned: PlannedSet | undefined, index: number, previous: SessionExercise | undefined): number | null {
  const source = equivalentSet(previous, index);
  if (source) return (source.entries.find((e) => e.part === part) ?? source.entries[0])?.load ?? null;
  return planned?.load ?? null;
}

/**
 * Valores ao abrir uma série: só a carga sugerida. Repetições e segundos nunca são preenchidos
 * (nem pela meta, nem pela última vez): só entram quando você digita ou toca em "Anterior".
 */
export function prefillEntry(part: SetPart, planned: PlannedSet | undefined, index: number, previous: SessionExercise | undefined): SetEntry {
  return { part, load: suggestedLoad(part, planned, index, previous), reps: null, seconds: null, restBeforeSec: null };
}

export function startSession(ctx: StartContext): Result {
  const { program, day, newId } = ctx;
  if (day.exercises.length === 0) return fail("Adicione exercícios a este dia antes de iniciar.");
  const exercises: SessionExercise[] = [];
  for (const [i, item] of day.exercises.entries()) {
    const info = ctx.exerciseInfo(item.exerciseId);
    if (!info) return fail("Um exercício deste dia não foi encontrado. Revise a ficha.");
    // Ocorrência do exercício no dia (0 na primeira vez que aparece, 1 na segunda…).
    const occurrence = day.exercises.slice(0, i).filter((x) => x.exerciseId === item.exerciseId).length;
    const previous = ctx.previous(item.exerciseId, occurrence);
    const parts = expectedParts(item.technique);
    exercises.push({
      key: newId(),
      exerciseId: item.exerciseId,
      name: info.name,
      group: info.group,
      equipment: info.equipment,
      measure: item.measure,
      technique: item.technique,
      restSec: item.restSec,
      notes: item.notes,
      loadStep: item.loadStep,
      pairedWithNext: item.technique === "bi-set" && i < day.exercises.length - 1,
      planned: structuredClone(item.sets),
      sets: item.sets.map((planned, index) => ({
        id: newId(),
        warmup: planned.warmup,
        technique: null,
        done: false,
        doneAt: null,
        note: "",
        entries: parts.map((part) => prefillEntry(part, planned, index, previous)),
      })),
    });
  }
  return ok(newSession({ programId: program.id, programName: program.name, dayId: day.id, dayName: day.name }, exercises, ctx));
}

/** O registro de um treino que está começando agora. */
function newSession(
  origin: Pick<TrainingSession, "programId" | "programName" | "dayId" | "dayName">,
  exercises: SessionExercise[],
  { now, timeZone, newId }: { now: Date; timeZone: string; newId: NewId },
): TrainingSession {
  const at = now.toISOString();
  const session: TrainingSession = {
    id: newId(),
    dayKey: logicalDayKey(now, timeZone),
    status: "em-andamento",
    revision: 0,
    ...origin,
    startedAt: at,
    finishedAt: null,
    pauses: [],
    durationSec: null,
    durationEdited: false,
    current: 0,
    rest: null,
    exercises,
    exerciseIds: [],
    notes: "",
    createdAt: at,
    updatedAt: at,
  };
  session.exerciseIds = distinctExerciseIds(session);
  return session;
}

// ---------- Treino livre (docs/treino-livre.md) ----------
// Uma sessão como as outras, sem ficha e sem dia: vale como o treino do dia e nada dela vai para a ficha.

const FREE = { programId: null, programName: "Fora da ficha", dayId: null, dayName: "Treino livre" } as const;

/** Treino livre, e não o de uma ficha que foi excluída (esse guarda o nome da ficha e do dia). */
export const isFreeSession = (s: Pick<TrainingSession, "programId" | "programName" | "dayId" | "dayName">): boolean =>
  s.programId === null && s.dayId === null && s.programName === FREE.programName && s.dayName === FREE.dayName;

/** Séries e descanso do padrão das preferências; sem meta e sem carga sugerida, porque não há plano. */
function freeExercise(info: ExerciseInfo, defaults: TrainingDefaults, newId: NewId): SessionExercise {
  const config = defaultConfig(info.measure, defaults);
  const planned = config.sets.map((s) => ({ ...s, target: null }));
  return {
    key: newId(),
    exerciseId: info.id,
    name: info.name,
    group: info.group,
    equipment: info.equipment,
    measure: info.measure,
    technique: config.technique,
    restSec: config.restSec,
    notes: "",
    loadStep: null,
    pairedWithNext: false,
    planned,
    sets: planned.map((p, i) => ({ id: newId(), warmup: false, technique: null, done: false, doneAt: null, note: "", entries: expectedParts(config.technique).map((part) => prefillEntry(part, p, i, undefined)) })),
  };
}

export interface FreeStartContext {
  exercises: readonly ExerciseInfo[];
  defaults: TrainingDefaults;
  now: Date;
  timeZone: string;
  newId: NewId;
}

const tooMany = `Um treino pode ter até ${LIMITS.dayExercisesMax} exercícios.`;

export function startFreeSession(ctx: FreeStartContext): Result {
  if (ctx.exercises.length === 0) return fail("Escolha ao menos um exercício para começar.");
  if (ctx.exercises.length > LIMITS.dayExercisesMax) return fail(tooMany);
  return ok(newSession(FREE, ctx.exercises.map((e) => freeExercise(e, ctx.defaults, ctx.newId)), ctx));
}

function withFreeExercises(session: TrainingSession, exercises: SessionExercise[], now: Date): Result {
  return ok({ ...session, exercises, exerciseIds: distinctExerciseIds({ exercises }), current: Math.min(session.current, exercises.length - 1), updatedAt: now.toISOString() });
}

const notOpen = (s: TrainingSession): boolean => !isFreeSession(s) || !isActiveSession(s);

/** Mais exercícios no fim do treino livre em andamento. */
export function addFreeExercises(session: TrainingSession, added: readonly ExerciseInfo[], defaults: TrainingDefaults, now: Date, newId: NewId): Result {
  if (notOpen(session)) return fail("Só o treino livre em andamento ganha exercícios por aqui.");
  if (session.exercises.length + added.length > LIMITS.dayExercisesMax) return fail(tooMany);
  return withFreeExercises(session, [...session.exercises, ...added.map((e) => freeExercise(e, defaults, newId))], now);
}

/** Tira um exercício (com as séries dele) do treino livre em andamento. */
export function removeFreeExercise(session: TrainingSession, key: string, now: Date): Result {
  if (notOpen(session)) return fail("Só o treino livre em andamento perde exercícios por aqui.");
  if (!session.exercises.some((e) => e.key === key)) return fail("Exercício não encontrado nesta sessão.");
  if (session.exercises.length === 1) return fail("O treino precisa de ao menos um exercício. Para desistir, descarte o treino.");
  return withFreeExercises(session, session.exercises.filter((e) => e.key !== key), now);
}

// ---------- Séries ----------

function withExercise(session: TrainingSession, key: string, now: Date, change: (e: SessionExercise) => SessionExercise | string): Result {
  const index = session.exercises.findIndex((e) => e.key === key);
  const exercise = session.exercises[index];
  if (!exercise) return fail("Exercício não encontrado nesta sessão.");
  const next = change(exercise);
  if (typeof next === "string") return fail(next);
  const exercises = [...session.exercises];
  exercises[index] = next;
  return ok({ ...session, exercises, updatedAt: now.toISOString() });
}

function withSet(session: TrainingSession, key: string, setId: string, now: Date, change: (s: SessionSet, e: SessionExercise) => SessionSet | string): Result {
  return withExercise(session, key, now, (e) => {
    const index = e.sets.findIndex((s) => s.id === setId);
    const set = e.sets[index];
    if (!set) return "Série não encontrada.";
    const next = change(set, e);
    if (typeof next === "string") return next;
    const sets = [...e.sets];
    sets[index] = next;
    return { ...e, sets };
  });
}

export type EntryPatch = Partial<Pick<SetEntry, "load" | "reps" | "seconds">>;

export function updateEntry(session: TrainingSession, key: string, setId: string, part: SetPart, patch: EntryPatch, now: Date): Result {
  return withSet(session, key, setId, now, (set, e) => {
    const i = set.entries.findIndex((x) => x.part === part);
    const entry = set.entries[i];
    if (!entry) return "Lado ou parte da série não encontrado.";
    const next: SetEntry = { ...entry, ...patch };
    if (next.load !== null && !isLoad(next.load)) return `A carga vai de 0 a ${LIMITS.loadMax} kg, com até 3 casas.`;
    if (e.measure === "tempo") {
      if (next.reps !== null) return "Este exercício é registrado em segundos.";
      if (next.seconds !== null && !isSeconds(next.seconds)) return `Use de ${LIMITS.secondsMin} a ${LIMITS.secondsMax} segundos.`;
    } else {
      if (next.seconds !== null) return "Este exercício é registrado em repetições.";
      if (next.reps !== null && !isReps(next.reps)) return `Use de 0 a ${LIMITS.repsMax} repetições.`;
    }
    // Numa série concluída, apagar um valor é permitido: ela passa a "sem registro" até ser completada.
    const entries = [...set.entries];
    entries[i] = next;
    return { ...set, entries };
  });
}

/** Unilateral: "mesmo valor nos dois lados" (copia o lado esquerdo para o direito). */
export function copyLeftToRight(session: TrainingSession, key: string, setId: string, now: Date): Result {
  return withSet(session, key, setId, now, (set) => {
    const left = set.entries.find((x) => x.part === "esquerdo");
    if (!left || !set.entries.some((x) => x.part === "direito")) return "Esta série não tem dois lados.";
    return { ...set, entries: set.entries.map((x) => (x.part === "direito" ? { ...left, part: "direito" } : x)) };
  });
}

export interface CompleteOptions {
  /** Confirmado por você: concluir mesmo faltando valor, sem inventar nada ("sem registro"). */
  semRegistro?: boolean;
}

/** Texto do que falta: "sem carga", "sem repetições", "sem carga e sem repetições"… */
export function missingLabel(missing: readonly MissingValue[]): string {
  return missing.map((m) => `sem ${m}`).join(" e ");
}

/**
 * Conclui a série e, com a sessão em andamento e descanso configurado, inicia o descanso.
 * Faltando valor, recusa com a chave `semRegistro` (a tela pede confirmação); com
 * `{ semRegistro: true }`, conclui sem preencher nada e a série fica "sem registro".
 */
export function completeSet(session: TrainingSession, key: string, setId: string, now: Date, options: CompleteOptions = {}): Result {
  const target = session.exercises.find((e) => e.key === key);
  const targetSet = target?.sets.find((x) => x.id === setId);
  if (target && targetSet && !targetSet.done && !options.semRegistro) {
    const missing = missingValues(targetSet, target.measure);
    if (missing.length > 0) return invalid({ semRegistro: `Esta série está ${missingLabel(missing)}. Confirme para concluir sem registro.` });
  }
  const r = withSet(session, key, setId, now, (set) => {
    // Em uma sessão já concluída (edição posterior), a série fica com o horário de término.
    const doneAt = session.finishedAt ?? now.toISOString();
    return { ...set, done: true, doneAt };
  });
  if (!r.ok) return r;
  const exercise = r.value.exercises.find((e) => e.key === key);
  if (session.status === "em-andamento" && exercise && exercise.restSec > 0) return ok({ ...r.value, rest: startRest(exercise.restSec, now) });
  return r;
}

export function uncompleteSet(session: TrainingSession, key: string, setId: string, now: Date): Result {
  return withSet(session, key, setId, now, (set) => ({ ...set, done: false, doneAt: null }));
}

/**
 * Nova série no fim, não concluída e sem repetições. A carga segue a mesma regra do início (D1):
 * a da mesma série no registro equivalente (`previous`), se houver; senão, vazia.
 */
export function addSet(session: TrainingSession, key: string, now: Date, newId: NewId, previous?: SessionExercise): Result {
  return withExercise(session, key, now, (e) => {
    if (e.sets.length >= LIMITS.setsMax) return `Um exercício pode ter até ${LIMITS.setsMax} séries.`;
    const index = e.sets.length;
    const last = e.sets[e.sets.length - 1];
    const parts = last ? last.entries.map((x) => x.part) : expectedParts(e.technique);
    const entries = parts.map((part) => prefillEntry(part, undefined, index, previous));
    return { ...e, sets: [...e.sets, { id: newId(), warmup: false, technique: null, done: false, doneAt: null, note: "", entries }] };
  });
}

export function removeSet(session: TrainingSession, key: string, setId: string, now: Date): Result {
  return withExercise(session, key, now, (e) => {
    if (!e.sets.some((s) => s.id === setId)) return "Série não encontrada.";
    if (e.sets.length <= LIMITS.setsMin) return "O exercício precisa de ao menos uma série.";
    return { ...e, sets: e.sets.filter((s) => s.id !== setId) };
  });
}

export function setSetNote(session: TrainingSession, key: string, setId: string, note: string, now: Date): Result {
  if (note.length > LIMITS.setNoteMax) return fail(`Use até ${LIMITS.setNoteMax} caracteres.`);
  return withSet(session, key, setId, now, (set) => ({ ...set, note: note.trim() }));
}

export function setSessionNotes(session: TrainingSession, notes: string, now: Date): Result {
  if (notes.length > LIMITS.sessionNotesMax) return fail(`Use até ${LIMITS.sessionNotesMax} caracteres.`);
  return ok({ ...session, notes: notes.trim(), updatedAt: now.toISOString() });
}

export function goToExercise(session: TrainingSession, index: number, now: Date): Result {
  if (!Number.isInteger(index) || index < 0 || index >= session.exercises.length) return fail("Exercício não encontrado nesta sessão.");
  return ok({ ...session, current: index, updatedAt: now.toISOString() });
}

// ---------- Pausa e descanso ----------

export function pauseSession(session: TrainingSession, now: Date): Result {
  if (session.status !== "em-andamento") return fail("O treino não está em andamento.");
  const at = now.toISOString();
  return ok({ ...session, status: "pausada", pauses: [...session.pauses, { from: at, to: null }], rest: session.rest ? pauseRest(session.rest, now) : null, updatedAt: at });
}

export function resumeSession(session: TrainingSession, now: Date): Result {
  if (session.status !== "pausada") return fail("O treino não está pausado.");
  const at = now.toISOString();
  const pauses = session.pauses.map((p, i) => (i === session.pauses.length - 1 && p.to === null ? { ...p, to: at } : p));
  return ok({ ...session, status: "em-andamento", pauses, rest: session.rest ? resumeRest(session.rest, now) : null, updatedAt: at });
}

function withRest(session: TrainingSession, now: Date, change: (rest: NonNullable<TrainingSession["rest"]>) => TrainingSession["rest"]): Result {
  if (!session.rest) return fail("Não há descanso em andamento.");
  if (session.status === "concluida") return fail("O treino já foi finalizado.");
  return ok({ ...session, rest: change(session.rest), updatedAt: now.toISOString() });
}

export const skipRest = (session: TrainingSession, now: Date): Result => withRest(session, now, () => null);
export const adjustSessionRest = (session: TrainingSession, deltaSec: number, now: Date): Result => withRest(session, now, (r) => adjustRest(r, deltaSec, now));

export function toggleRestPause(session: TrainingSession, now: Date): Result {
  if (session.status === "pausada") return fail("Retome o treino para continuar o descanso.");
  return withRest(session, now, (r) => (r.endsAt === null ? resumeRest(r, now) : pauseRest(r, now)));
}

// ---------- Tempo ----------

function pausedMs(session: TrainingSession, until: number): number {
  return session.pauses.reduce((sum, p) => {
    const from = Date.parse(p.from);
    const to = Math.min(p.to === null ? until : Date.parse(p.to), until);
    return sum + Math.max(0, to - from);
  }, 0);
}

/** Tempo de treino até agora (ou até o término), sem as pausas. */
export function elapsedSec(session: TrainingSession, now: Date): number {
  if (session.status === "concluida" && session.durationSec !== null) return session.durationSec;
  const end = now.getTime();
  return Math.max(0, Math.floor((end - Date.parse(session.startedAt) - pausedMs(session, end)) / 1000));
}

export const FORGOTTEN_AFTER_MS = 30 * 60 * 1000;

function lastDone(session: TrainingSession): { at: number; restSec: number } | null {
  let last: { at: number; restSec: number } | null = null;
  for (const e of session.exercises) {
    for (const s of e.sets) {
      if (!s.done || s.doneAt === null) continue;
      const at = Date.parse(s.doneAt);
      if (!last || at > last.at) last = { at, restSec: e.restSec };
    }
  }
  return last;
}

/** Horário da última série concluída. */
export function lastDoneAt(session: TrainingSession): Date | null {
  const last = lastDone(session);
  return last ? new Date(last.at) : null;
}

/**
 * Sessão esquecida aberta: se a última série tem mais de 30 min, sugere como término
 * o horário dela mais o descanso do exercício. Sem sugestão, o término é agora.
 */
export function suggestedEnd(session: TrainingSession, now: Date): Date | null {
  const last = lastDone(session);
  if (!last || now.getTime() - last.at <= FORGOTTEN_AFTER_MS) return null;
  return new Date(Math.min(last.at + last.restSec * 1000, now.getTime()));
}

// ---------- Finalizar e editar ----------

export function setsDone(session: TrainingSession): number {
  return session.exercises.reduce((n, e) => n + e.sets.filter((s) => s.done).length, 0);
}

export function setsTotal(session: TrainingSession): number {
  return session.exercises.reduce((n, e) => n + e.sets.length, 0);
}

function computedDuration(session: TrainingSession, endMs: number): number {
  return Math.max(0, Math.floor((endMs - Date.parse(session.startedAt) - pausedMs(session, endMs)) / 1000));
}

/** Finaliza com o término escolhido (agora ou o sugerido). Séries não concluídas ficam como não feitas. */
export function finishSession(session: TrainingSession, endAt: Date, now: Date): Result {
  if (!isActiveSession(session)) return fail("Este treino já foi finalizado.");
  if (isFreeSession(session) && setsDone(session) === 0) return fail("Conclua ao menos uma série para finalizar o treino livre.");
  const end = endAt.getTime();
  if (Number.isNaN(end) || end < Date.parse(session.startedAt)) return fail("O término não pode ser antes do início.");
  if (end > now.getTime()) return fail("O término não pode ser no futuro.");
  const endIso = endAt.toISOString();
  const pauses = session.pauses
    .filter((p) => Date.parse(p.from) < end)
    .map((p) => ({ from: p.from, to: p.to === null || Date.parse(p.to) > end ? endIso : p.to }));
  const closed: TrainingSession = { ...session, pauses };
  const durationSec = computedDuration(closed, end);
  if (durationSec > LIMITS.durationMaxSec) return fail("A duração passa de 12 horas. Ajuste o horário de término.");
  return ok({ ...closed, status: "concluida", finishedAt: endIso, durationSec, durationEdited: false, rest: null, updatedAt: now.toISOString() });
}

/** Muda o início de um treino finalizado: todos os horários andam juntos e o dia lógico é recalculado. */
export function editStart(session: TrainingSession, start: Date, timeZone: string, now: Date): Result {
  if (session.status !== "concluida" || session.finishedAt === null) return fail("Só é possível mudar o início de um treino finalizado.");
  const delta = start.getTime() - Date.parse(session.startedAt);
  if (Number.isNaN(delta)) return fail("Horário inválido.");
  const shift = (iso: string) => new Date(Date.parse(iso) + delta).toISOString();
  const finishedAt = shift(session.finishedAt);
  if (Date.parse(finishedAt) > now.getTime()) return fail("Com esse início, o treino terminaria no futuro.");
  return ok({
    ...session,
    dayKey: logicalDayKey(start, timeZone),
    startedAt: start.toISOString(),
    finishedAt,
    pauses: session.pauses.map((p) => ({ from: shift(p.from), to: p.to === null ? null : shift(p.to) })),
    exercises: session.exercises.map((e) => ({ ...e, sets: e.sets.map((s) => (s.doneAt === null ? s : { ...s, doneAt: shift(s.doneAt) })) })),
    updatedAt: now.toISOString(),
  });
}

/** Duração editada à mão (até 12 h); null volta à calculada pelos horários. */
export function editDuration(session: TrainingSession, durationSec: number | null, now: Date): Result {
  if (session.status !== "concluida" || session.finishedAt === null) return fail("Só é possível editar a duração de um treino finalizado.");
  if (durationSec === null) {
    return ok({ ...session, durationSec: computedDuration(session, Date.parse(session.finishedAt)), durationEdited: false, updatedAt: now.toISOString() });
  }
  if (!Number.isInteger(durationSec) || durationSec < 0 || durationSec > LIMITS.durationMaxSec) return fail("A duração vai de 0 a 12 horas.");
  return ok({ ...session, durationSec, durationEdited: true, updatedAt: now.toISOString() });
}
