// Validação estrita dos registros gravados (repositório e backup): chaves conhecidas, tipos,
// limites da seção 5 e combinações de entradas da seção 4 do escopo.
import { searchKeyOf } from "../nutrition/entries.ts";
import { cleanText, isIsoDateTime, isPlainObject } from "../shared/validation.ts";
import { isDayKey, isTimeOfDay } from "../time/dates.ts";
import { isLoad, isLoadStep, isReps, isRestSec, isSeconds } from "./loads.ts";
import {
  isCustomId,
  isEquipment,
  isExerciseId,
  isMeasure,
  isMuscleGroup,
  isSessionStatus,
  isTechnique,
  LIMITS,
  type CustomExercise,
  type ExerciseConfig,
  type ExercisePrefs,
  type Measure,
  type ProgramDay,
  type SetPart,
  type Technique,
  type TrainingPrefs,
  type TrainingProgram,
  type TrainingSession,
} from "./types.ts";

type Obj = Record<string, unknown>;

const keysAre = (v: Obj, keys: string): boolean => Object.keys(v).sort().join(",") === keys;
const isId = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.length <= 120;
const isInt = (v: unknown, min: number, max: number): v is number => typeof v === "number" && Number.isInteger(v) && v >= min && v <= max;

/** Texto de uma linha, já limpo, com tamanho entre min e max. */
const isLine = (v: unknown, min: number, max: number): v is string =>
  typeof v === "string" && v === cleanText(v) && v.length >= min && v.length <= max;

/** Texto livre (observações): pode ter quebras de linha. */
const isFreeText = (v: unknown, max: number): v is string => typeof v === "string" && v.length <= max;

function allUnique(values: unknown[]): boolean {
  return new Set(values).size === values.length;
}

/** Isometria é sempre registrada em segundos. */
export const techniqueFitsMeasure = (technique: Technique, measure: Measure): boolean => technique !== "isometria" || measure === "tempo";

/** Entradas de cada série na v1: unilateral = esquerdo e direito; os demais = uma principal. */
export function expectedParts(technique: Technique): SetPart[] {
  return technique === "unilateral" ? ["esquerdo", "direito"] : ["principal"];
}

export function isTarget(v: unknown, measure: Measure): boolean {
  const max = measure === "tempo" ? LIMITS.targetSecondsMax : LIMITS.targetRepsMax;
  return isPlainObject(v) && keysAre(v, "max,min") && isInt(v.min, 1, max) && isInt(v.max, 1, max) && v.min <= v.max;
}

function isPlannedSet(v: unknown, measure: Measure): boolean {
  return (
    isPlainObject(v) &&
    keysAre(v, "load,target,technique,warmup") &&
    typeof v.warmup === "boolean" &&
    v.technique === null &&
    (v.target === null || isTarget(v.target, measure)) &&
    (v.load === null || isLoad(v.load))
  );
}

function configFieldsValid(v: Obj): boolean {
  if (!isMeasure(v.measure) || !isTechnique(v.technique) || !techniqueFitsMeasure(v.technique, v.measure)) return false;
  const measure = v.measure;
  return (
    isRestSec(v.restSec) &&
    isFreeText(v.notes, LIMITS.notesMax) &&
    (v.loadStep === null || isLoadStep(v.loadStep)) &&
    Array.isArray(v.sets) &&
    v.sets.length >= LIMITS.setsMin &&
    v.sets.length <= LIMITS.setsMax &&
    v.sets.every((s) => isPlannedSet(s, measure))
  );
}

export function isExerciseConfig(v: unknown): v is ExerciseConfig {
  return isPlainObject(v) && keysAre(v, "loadStep,measure,notes,restSec,sets,technique") && configFieldsValid(v);
}

function isProgramExercise(v: unknown): boolean {
  return isPlainObject(v) && keysAre(v, "exerciseId,id,loadStep,measure,notes,restSec,sets,technique") && isId(v.id) && isExerciseId(v.exerciseId) && configFieldsValid(v);
}

export function isWeekdayList(v: unknown): v is number[] {
  return Array.isArray(v) && v.length <= 7 && v.every((d, i) => isInt(d, 0, 6) && (i === 0 || d > (v[i - 1] as number)));
}

function isProgramDay(v: unknown): v is ProgramDay {
  return (
    isPlainObject(v) &&
    keysAre(v, "estimatedMinutes,exercises,id,name,weekdays") &&
    isId(v.id) &&
    isLine(v.name, 1, LIMITS.dayNameMax) &&
    isWeekdayList(v.weekdays) &&
    (v.estimatedMinutes === null || isInt(v.estimatedMinutes, 1, LIMITS.estimatedMinutesMax)) &&
    Array.isArray(v.exercises) &&
    v.exercises.length <= LIMITS.dayExercisesMax &&
    v.exercises.every(isProgramExercise)
  );
}

export function isProgramRecord(v: unknown): v is TrainingProgram {
  if (
    !isPlainObject(v) ||
    !keysAre(v, "archived,createdAt,days,description,id,name,updatedAt") ||
    !isId(v.id) ||
    !isLine(v.name, 1, LIMITS.programNameMax) ||
    !isFreeText(v.description, LIMITS.programDescriptionMax) ||
    typeof v.archived !== "boolean" ||
    !isIsoDateTime(v.createdAt) ||
    !isIsoDateTime(v.updatedAt) ||
    !Array.isArray(v.days) ||
    v.days.length > LIMITS.programDaysMax ||
    !v.days.every(isProgramDay)
  ) {
    return false;
  }
  const days = v.days as ProgramDay[];
  return allUnique(days.map((d) => d.id)) && allUnique(days.flatMap((d) => d.exercises.map((e) => e.id)));
}

export function isCustomExerciseRecord(v: unknown): v is CustomExercise {
  return (
    isPlainObject(v) &&
    keysAre(v, "altNames,createdAt,deletedAt,equipment,group,id,measure,name,notes,searchKey,secondary,updatedAt") &&
    typeof v.id === "string" &&
    isCustomId(v.id) &&
    isExerciseId(v.id) &&
    isLine(v.name, 1, LIMITS.exerciseNameMax) &&
    v.searchKey === searchKeyOf(v.name) &&
    Array.isArray(v.altNames) &&
    v.altNames.length <= LIMITS.altNamesMax &&
    v.altNames.every((n) => isLine(n, 1, LIMITS.exerciseNameMax)) &&
    allUnique(v.altNames.map((n) => searchKeyOf(n as string))) &&
    isMuscleGroup(v.group) &&
    Array.isArray(v.secondary) &&
    v.secondary.every(isMuscleGroup) &&
    allUnique(v.secondary) &&
    !v.secondary.includes(v.group) &&
    isEquipment(v.equipment) &&
    isMeasure(v.measure) &&
    isFreeText(v.notes, LIMITS.notesMax) &&
    isIsoDateTime(v.createdAt) &&
    isIsoDateTime(v.updatedAt) &&
    (v.deletedAt === null || isIsoDateTime(v.deletedAt))
  );
}

export function isExercisePrefsRecord(v: unknown): v is ExercisePrefs {
  return (
    isPlainObject(v) &&
    keysAre(v, "exerciseId,favorite,lastConfig,lastUsedAt,useCount") &&
    isExerciseId(v.exerciseId) &&
    typeof v.favorite === "boolean" &&
    (v.lastUsedAt === null || isIsoDateTime(v.lastUsedAt)) &&
    isInt(v.useCount, 0, Number.MAX_SAFE_INTEGER) &&
    (v.lastConfig === null || isExerciseConfig(v.lastConfig))
  );
}

export function isTrainingPrefsRecord(v: unknown): v is TrainingPrefs {
  if (!isPlainObject(v) || !keysAre(v, "activeProgramId,defaults,id,keepScreenOn,loadStep,reminder,restAlert,showEstimate,updatedAt")) return false;
  const d = v.defaults;
  const a = v.restAlert;
  const r = v.reminder;
  return (
    v.id === "prefs" &&
    (v.activeProgramId === null || isId(v.activeProgramId)) &&
    isLoadStep(v.loadStep) &&
    isPlainObject(d) &&
    keysAre(d, "reps,restSec,sets") &&
    isInt(d.sets, LIMITS.setsMin, LIMITS.setsMax) &&
    isInt(d.reps, 1, LIMITS.targetRepsMax) &&
    isRestSec(d.restSec) &&
    isPlainObject(a) &&
    keysAre(a, "sound,vibrate") &&
    typeof a.sound === "boolean" &&
    typeof a.vibrate === "boolean" &&
    typeof v.keepScreenOn === "boolean" &&
    typeof v.showEstimate === "boolean" &&
    isPlainObject(r) &&
    keysAre(r, "dismissedDay,enabled,time") &&
    typeof r.enabled === "boolean" &&
    isTimeOfDay(r.time) &&
    (r.dismissedDay === null || isDayKey(r.dismissedDay)) &&
    isIsoDateTime(v.updatedAt)
  );
}

// ---------- Sessão ----------

// Uma série concluída pode estar sem valores: é a "série concluída sem registro de desempenho"
// (decisão de 11/12/2026). Afrouxamento autorizado em 11/12: até a Etapa 1, a série concluída
// exigia repetições (ou segundos). Registros e backups antigos continuam válidos sem mudança.
function isEntry(v: unknown, part: SetPart, measure: Measure): boolean {
  if (!isPlainObject(v) || !keysAre(v, "load,part,reps,restBeforeSec,seconds") || v.part !== part || v.restBeforeSec !== null) return false;
  if (v.load !== null && !isLoad(v.load)) return false;
  if (measure === "tempo") return v.reps === null && (v.seconds === null || isSeconds(v.seconds));
  return v.seconds === null && (v.reps === null || isReps(v.reps));
}

function isSessionSet(v: unknown, measure: Measure, technique: Technique): boolean {
  if (!isPlainObject(v) || !keysAre(v, "done,doneAt,entries,id,note,technique,warmup")) return false;
  if (!isId(v.id) || typeof v.warmup !== "boolean" || v.technique !== null || typeof v.done !== "boolean") return false;
  if (v.done ? !isIsoDateTime(v.doneAt) : v.doneAt !== null) return false;
  if (!isFreeText(v.note, LIMITS.setNoteMax) || !Array.isArray(v.entries)) return false;
  const parts = expectedParts(technique);
  const entries = v.entries;
  return entries.length === parts.length && parts.every((p, i) => isEntry(entries[i], p, measure));
}

function isSessionExercise(v: unknown): boolean {
  if (
    !isPlainObject(v) ||
    !keysAre(v, "equipment,exerciseId,group,key,loadStep,measure,name,notes,pairedWithNext,planned,restSec,sets,technique") ||
    !isId(v.key) ||
    !isExerciseId(v.exerciseId) ||
    !isLine(v.name, 1, LIMITS.exerciseNameMax) ||
    !isMuscleGroup(v.group) ||
    !isEquipment(v.equipment) ||
    !isMeasure(v.measure) ||
    !isTechnique(v.technique) ||
    !techniqueFitsMeasure(v.technique, v.measure) ||
    !isRestSec(v.restSec) ||
    !isFreeText(v.notes, LIMITS.notesMax) ||
    !(v.loadStep === null || isLoadStep(v.loadStep)) ||
    typeof v.pairedWithNext !== "boolean" ||
    !Array.isArray(v.planned) ||
    v.planned.length > LIMITS.setsMax ||
    !Array.isArray(v.sets) ||
    v.sets.length < LIMITS.setsMin ||
    v.sets.length > LIMITS.setsMax
  ) {
    return false;
  }
  const measure = v.measure;
  const technique = v.technique;
  return (
    v.planned.every((s) => isPlannedSet(s, measure)) &&
    v.sets.every((s) => isSessionSet(s, measure, technique)) &&
    allUnique(v.sets.map((s) => (s as Obj).id))
  );
}

function isRest(v: unknown): boolean {
  if (!isPlainObject(v) || !keysAre(v, "endsAt,remainingSec,totalSec") || !isInt(v.totalSec, 1, LIMITS.restMax)) return false;
  if (v.endsAt !== null) return isIsoDateTime(v.endsAt) && v.remainingSec === null;
  return isInt(v.remainingSec, 0, LIMITS.restMax);
}

function pausesValid(pauses: unknown, startedAt: string, open: boolean): boolean {
  if (!Array.isArray(pauses)) return false;
  let last = Date.parse(startedAt);
  for (let i = 0; i < pauses.length; i++) {
    const p = pauses[i];
    if (!isPlainObject(p) || !keysAre(p, "from,to") || !isIsoDateTime(p.from)) return false;
    const from = Date.parse(p.from);
    if (from < last) return false;
    const isLast = i === pauses.length - 1;
    if (p.to === null) {
      if (!(isLast && open)) return false;
      last = from;
      continue;
    }
    if (!isIsoDateTime(p.to) || Date.parse(p.to) < from) return false;
    last = Date.parse(p.to);
  }
  const lastPause = pauses[pauses.length - 1] as Obj | undefined;
  return open ? lastPause !== undefined && lastPause.to === null : true;
}

/** Exercícios distintos, na ordem em que aparecem (alimenta o índice by_exercise). */
export function distinctExerciseIds(session: Pick<TrainingSession, "exercises">): string[] {
  return [...new Set(session.exercises.map((e) => e.exerciseId))];
}

export function isSessionRecord(v: unknown): v is TrainingSession {
  if (
    !isPlainObject(v) ||
    !keysAre(
      v,
      "createdAt,current,dayId,dayKey,dayName,durationEdited,durationSec,exerciseIds,exercises,finishedAt,id,notes,pauses,programId,programName,rest,revision,startedAt,status,updatedAt",
    ) ||
    !isId(v.id) ||
    !isDayKey(v.dayKey) ||
    !isSessionStatus(v.status) ||
    !isInt(v.revision, 0, Number.MAX_SAFE_INTEGER) ||
    !(v.programId === null || isId(v.programId)) ||
    !isLine(v.programName, 1, LIMITS.programNameMax) ||
    !(v.dayId === null || isId(v.dayId)) ||
    !isLine(v.dayName, 1, LIMITS.dayNameMax) ||
    !isIsoDateTime(v.startedAt) ||
    !(v.finishedAt === null || isIsoDateTime(v.finishedAt)) ||
    !(v.durationSec === null || isInt(v.durationSec, 0, LIMITS.durationMaxSec)) ||
    typeof v.durationEdited !== "boolean" ||
    !(v.rest === null || isRest(v.rest)) ||
    !isFreeText(v.notes, LIMITS.sessionNotesMax) ||
    !isIsoDateTime(v.createdAt) ||
    !isIsoDateTime(v.updatedAt) ||
    !Array.isArray(v.exercises) ||
    v.exercises.length < 1 ||
    v.exercises.length > LIMITS.dayExercisesMax ||
    !v.exercises.every(isSessionExercise) ||
    !isInt(v.current, 0, v.exercises.length - 1)
  ) {
    return false;
  }
  const session = v as unknown as TrainingSession;
  const n = session.exercises.length;
  if (!allUnique(session.exercises.map((e) => e.key))) return false;
  if (!session.exercises.every((e, i) => e.pairedWithNext === (e.technique === "bi-set" && i < n - 1))) return false;
  const ids = distinctExerciseIds(session);
  const stored = v.exerciseIds;
  if (!Array.isArray(stored) || stored.length !== ids.length || !ids.every((id, i) => stored[i] === id)) return false;

  const paused = session.status === "pausada";
  if (!pausesValid(v.pauses, session.startedAt, paused)) return false;
  if (session.status === "concluida") {
    return (
      session.finishedAt !== null &&
      Date.parse(session.finishedAt) >= Date.parse(session.startedAt) &&
      session.durationSec !== null &&
      session.rest === null &&
      session.pauses.every((p) => p.to !== null && Date.parse(p.to) <= Date.parse(session.finishedAt as string))
    );
  }
  if (session.finishedAt !== null || session.durationSec !== null || session.durationEdited) return false;
  return !paused || session.rest === null || session.rest.endsAt === null;
}
