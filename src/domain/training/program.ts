// Fichas: criação, edição de dias e exercícios, reordenação, configuração e padrões.
// Funções puras: devolvem uma ficha nova; quem grava é o repositório.
import { cleanText, invalid, ok, type FieldErrors, type ValidationResult } from "../shared/validation.ts";
import { isLoad, isLoadStep, isPlanRestSec, isRestSec } from "./loads.ts";
import { isTarget, isWeekdayList, techniqueFitsMeasure } from "./records.ts";
import {
  LIMITS,
  type ExerciseConfig,
  type ExerciseId,
  type ExercisePrefs,
  type Measure,
  type PlannedSet,
  type ProgramDay,
  type ProgramExercise,
  type Target,
  type TrainingDefaults,
  type TrainingPrefs,
  type TrainingProgram,
} from "./types.ts";

export type NewId = () => string;

// ---------- Ficha ----------

export interface ProgramFields {
  name: string;
  description: string;
}

export function validateProgramFields(fields: ProgramFields): ValidationResult<ProgramFields> {
  const errors: FieldErrors = {};
  const name = cleanText(fields.name);
  const description = fields.description.trim();
  if (name === "") errors.name = "Dê um nome à ficha.";
  else if (name.length > LIMITS.programNameMax) errors.name = `Use até ${LIMITS.programNameMax} caracteres.`;
  if (description.length > LIMITS.programDescriptionMax) errors.description = `Use até ${LIMITS.programDescriptionMax} caracteres.`;
  return Object.keys(errors).length > 0 ? invalid(errors) : ok({ name, description });
}

export function createProgram(fields: ProgramFields, now: Date, newId: NewId): ValidationResult<TrainingProgram> {
  const v = validateProgramFields(fields);
  if (!v.ok) return v;
  const at = now.toISOString();
  return ok({ id: newId(), name: v.value.name, description: v.value.description, archived: false, days: [], createdAt: at, updatedAt: at });
}

export function updateProgramFields(program: TrainingProgram, fields: ProgramFields, now: Date): ValidationResult<TrainingProgram> {
  const v = validateProgramFields(fields);
  if (!v.ok) return v;
  return ok({ ...program, name: v.value.name, description: v.value.description, updatedAt: now.toISOString() });
}

const COPY_SUFFIX = " (cópia)";

/** Cópia independente: ids novos para a ficha, os dias e os exercícios. */
export function duplicateProgram(program: TrainingProgram, now: Date, newId: NewId): TrainingProgram {
  const base = program.name.slice(0, LIMITS.programNameMax - COPY_SUFFIX.length).trimEnd();
  const at = now.toISOString();
  return {
    ...structuredClone(program),
    id: newId(),
    name: `${base}${COPY_SUFFIX}`,
    archived: false,
    days: program.days.map((d) => copyDay(d, newId)),
    createdAt: at,
    updatedAt: at,
  };
}

function copyDay(day: ProgramDay, newId: NewId): ProgramDay {
  return { ...structuredClone(day), id: newId(), exercises: day.exercises.map((e) => ({ ...structuredClone(e), id: newId() })) };
}

export function setArchived(program: TrainingProgram, archived: boolean, now: Date): TrainingProgram {
  return { ...program, archived, updatedAt: now.toISOString() };
}

/** Ficha ativa: arquivada ou excluída deixa de ser ativa. */
export function withActiveProgram(prefs: TrainingPrefs, programId: string | null, now: Date): TrainingPrefs {
  return { ...prefs, activeProgramId: programId, updatedAt: now.toISOString() };
}

export function prefsAfterProgramRemoved(prefs: TrainingPrefs, programId: string, now: Date): TrainingPrefs {
  return prefs.activeProgramId === programId ? withActiveProgram(prefs, null, now) : prefs;
}

// ---------- Dias ----------

export interface DayFields {
  name: string;
  weekdays: number[];
  estimatedMinutes: number | null;
}

export function validateDayFields(fields: DayFields): ValidationResult<DayFields> {
  const errors: FieldErrors = {};
  const name = cleanText(fields.name);
  const weekdays = [...new Set(fields.weekdays)].sort((a, b) => a - b);
  if (name === "") errors.name = "Dê um nome ao dia.";
  else if (name.length > LIMITS.dayNameMax) errors.name = `Use até ${LIMITS.dayNameMax} caracteres.`;
  if (!isWeekdayList(weekdays)) errors.weekdays = "Dias da semana inválidos.";
  const m = fields.estimatedMinutes;
  if (m !== null && !(Number.isInteger(m) && m >= 1 && m <= LIMITS.estimatedMinutesMax)) {
    errors.estimatedMinutes = `Use de 1 a ${LIMITS.estimatedMinutesMax} minutos, ou deixe em branco.`;
  }
  return Object.keys(errors).length > 0 ? invalid(errors) : ok({ name, weekdays, estimatedMinutes: m });
}

function touch(program: TrainingProgram, days: ProgramDay[], now: Date): TrainingProgram {
  return { ...program, days, updatedAt: now.toISOString() };
}

export function addDay(program: TrainingProgram, fields: DayFields, now: Date, newId: NewId): ValidationResult<TrainingProgram> {
  if (program.days.length >= LIMITS.programDaysMax) return invalid({ days: `Uma ficha pode ter até ${LIMITS.programDaysMax} dias.` });
  const v = validateDayFields(fields);
  if (!v.ok) return v;
  return ok(touch(program, [...program.days, { id: newId(), ...v.value, exercises: [] }], now));
}

export function updateDay(program: TrainingProgram, dayId: string, fields: DayFields, now: Date): ValidationResult<TrainingProgram> {
  const v = validateDayFields(fields);
  if (!v.ok) return v;
  return ok(touch(program, program.days.map((d) => (d.id === dayId ? { ...d, ...v.value } : d)), now));
}

export function duplicateDay(program: TrainingProgram, dayId: string, now: Date, newId: NewId): ValidationResult<TrainingProgram> {
  const i = program.days.findIndex((d) => d.id === dayId);
  const day = program.days[i];
  if (!day) return invalid({ days: "Dia não encontrado." });
  if (program.days.length >= LIMITS.programDaysMax) return invalid({ days: `Uma ficha pode ter até ${LIMITS.programDaysMax} dias.` });
  const copy = copyDay(day, newId);
  const name = `${day.name.slice(0, LIMITS.dayNameMax - COPY_SUFFIX.length).trimEnd()}${COPY_SUFFIX}`;
  const days = [...program.days];
  days.splice(i + 1, 0, { ...copy, name });
  return ok(touch(program, days, now));
}

export function removeDay(program: TrainingProgram, dayId: string, now: Date): TrainingProgram {
  return touch(program, program.days.filter((d) => d.id !== dayId), now);
}

/** Move um item uma posição para cima (−1) ou para baixo (+1); nas pontas, nada muda. */
export function move<T>(list: readonly T[], index: number, direction: -1 | 1): T[] {
  const target = index + direction;
  if (index < 0 || index >= list.length || target < 0 || target >= list.length) return [...list];
  const next = [...list];
  [next[index], next[target]] = [next[target] as T, next[index] as T];
  return next;
}

export function moveDay(program: TrainingProgram, dayId: string, direction: -1 | 1, now: Date): TrainingProgram {
  return touch(program, move(program.days, program.days.findIndex((d) => d.id === dayId), direction), now);
}

// ---------- Exercícios do dia ----------

function mapDay(program: TrainingProgram, dayId: string, now: Date, change: (day: ProgramDay) => ProgramDay): TrainingProgram {
  return touch(program, program.days.map((d) => (d.id === dayId ? change(d) : d)), now);
}

/** Adiciona exercícios ao fim do dia, cada um com a configuração recebida (última usada ou padrão). */
export function addExercises(
  program: TrainingProgram,
  dayId: string,
  items: readonly { exerciseId: ExerciseId; config: ExerciseConfig }[],
  now: Date,
  newId: NewId,
): ValidationResult<TrainingProgram> {
  const day = program.days.find((d) => d.id === dayId);
  if (!day) return invalid({ exercises: "Dia não encontrado." });
  if (day.exercises.length + items.length > LIMITS.dayExercisesMax) return invalid({ exercises: `Um dia pode ter até ${LIMITS.dayExercisesMax} exercícios.` });
  for (const item of items) {
    const v = validateConfig(item.config);
    if (!v.ok) return v;
  }
  const added: ProgramExercise[] = items.map((item) => ({ id: newId(), exerciseId: item.exerciseId, ...structuredClone(item.config) }));
  return ok(mapDay(program, dayId, now, (d) => ({ ...d, exercises: [...d.exercises, ...added] })));
}

export function removeExercise(program: TrainingProgram, dayId: string, itemId: string, now: Date): TrainingProgram {
  return mapDay(program, dayId, now, (d) => ({ ...d, exercises: d.exercises.filter((e) => e.id !== itemId) }));
}

export function moveExercise(program: TrainingProgram, dayId: string, itemId: string, direction: -1 | 1, now: Date): TrainingProgram {
  return mapDay(program, dayId, now, (d) => ({ ...d, exercises: move(d.exercises, d.exercises.findIndex((e) => e.id === itemId), direction) }));
}

export function updateExerciseConfig(program: TrainingProgram, dayId: string, itemId: string, config: ExerciseConfig, now: Date): ValidationResult<TrainingProgram> {
  const v = validateConfig(config);
  if (!v.ok) return v;
  return ok(mapDay(program, dayId, now, (d) => ({ ...d, exercises: d.exercises.map((e) => (e.id === itemId ? { ...e, ...structuredClone(v.value) } : e)) })));
}

/**
 * Troca o exercício de um item do dia, mantendo a configuração (séries, metas, descanso, método,
 * observações). O id do item continua o mesmo; os treinos já feitos não mudam.
 */
export function replaceExercise(program: TrainingProgram, dayId: string, itemId: string, exerciseId: ExerciseId, now: Date): ValidationResult<TrainingProgram> {
  const day = program.days.find((d) => d.id === dayId);
  const item = day?.exercises.find((e) => e.id === itemId);
  if (!day || !item) return invalid({ exercises: "Exercício não encontrado neste dia." });
  if (item.exerciseId === exerciseId) return invalid({ exercises: "Escolha um exercício diferente do atual." });
  return ok(mapDay(program, dayId, now, (d) => ({ ...d, exercises: d.exercises.map((e) => (e.id === itemId ? { ...e, exerciseId } : e)) })));
}

/** Configuração de um exercício da ficha (sem id e exerciseId). */
export function configOf(item: ProgramExercise): ExerciseConfig {
  const { id: _id, exerciseId: _exerciseId, ...config } = item;
  return structuredClone(config);
}

// ---------- Configuração ----------

export function fixedTarget(value: number): Target {
  return { min: value, max: value };
}

/** Séries iguais: mesma meta e carga planejada. */
export function uniformSets(count: number, target: Target | null, load: number | null = null): PlannedSet[] {
  return Array.from({ length: count }, () => ({ warmup: false, technique: null, target: target ? { ...target } : null, load }));
}

/** Configuração padrão das preferências: repetições para quem conta repetições; por tempo, sem meta até você definir. */
export function defaultConfig(measure: Measure, defaults: TrainingDefaults): ExerciseConfig {
  return {
    measure,
    technique: "normal",
    restSec: defaults.restSec,
    notes: "",
    loadStep: null,
    sets: uniformSets(defaults.sets, measure === "tempo" ? null : fixedTarget(defaults.reps)),
  };
}

/** Ao adicionar: a última configuração usada para o exercício, ou o padrão das preferências. */
export function configForNewItem(measure: Measure, prefs: TrainingPrefs, exercisePrefs: ExercisePrefs | undefined): ExerciseConfig {
  const last = exercisePrefs?.lastConfig;
  if (last && validateConfig(last).ok) return structuredClone(last);
  return defaultConfig(measure, prefs.defaults);
}

/** Muda a quantidade de séries: novas séries copiam a última; remover tira do fim. */
export function resizeSets(sets: readonly PlannedSet[], count: number): PlannedSet[] {
  const n = Math.min(Math.max(count, LIMITS.setsMin), LIMITS.setsMax);
  if (n <= sets.length) return structuredClone(sets.slice(0, n));
  const last = sets[sets.length - 1] ?? { warmup: false, technique: null, target: null, load: null };
  return [...structuredClone(sets), ...Array.from({ length: n - sets.length }, () => ({ ...structuredClone(last), warmup: false }))];
}

export function validateConfig(config: ExerciseConfig): ValidationResult<ExerciseConfig> {
  const errors: FieldErrors = {};
  if (!techniqueFitsMeasure(config.technique, config.measure)) errors.technique = "Isometria é registrada em segundos.";
  // Mínimo de 2 min; no bi-set, o primeiro exercício do par pode ficar sem descanso (o descanso vem depois do par).
  const restOk = config.technique === "bi-set" ? isRestSec(config.restSec) : isPlanRestSec(config.restSec);
  if (!restOk) errors.restSec = `O descanso vai de ${LIMITS.restPlanMin / 60} a ${LIMITS.restMax / 60} minutos (${LIMITS.restPlanMin} a ${LIMITS.restMax} segundos).`;
  if (config.notes.length > LIMITS.notesMax) errors.notes = `Use até ${LIMITS.notesMax} caracteres.`;
  if (config.loadStep !== null && !isLoadStep(config.loadStep)) errors.loadStep = "O passo vai de 0,1 a 50 kg, com até 2 casas.";
  if (config.sets.length < LIMITS.setsMin || config.sets.length > LIMITS.setsMax) errors.sets = `Use de ${LIMITS.setsMin} a ${LIMITS.setsMax} séries.`;
  const unit = config.measure === "tempo" ? "segundos" : "repetições";
  const max = config.measure === "tempo" ? LIMITS.targetSecondsMax : LIMITS.targetRepsMax;
  config.sets.forEach((s, i) => {
    if (s.technique !== null) errors[`sets.${i}`] = "Método por série ainda não é usado.";
    else if (s.target !== null && !isTarget(s.target, config.measure)) {
      errors[`sets.${i}.target`] = s.target.min > s.target.max ? "O mínimo não pode passar do máximo." : `A meta vai de 1 a ${max.toLocaleString("pt-BR")} ${unit}.`;
    } else if (s.load !== null && !isLoad(s.load)) errors[`sets.${i}.load`] = "Carga inválida.";
  });
  return Object.keys(errors).length > 0 ? invalid(errors) : ok(config);
}

// ---------- Consultas ----------

export function findDay(program: TrainingProgram, dayId: string): ProgramDay | undefined {
  return program.days.find((d) => d.id === dayId);
}

/** Um dia só pode ser iniciado com ao menos um exercício. */
export const canStartDay = (day: ProgramDay): boolean => day.exercises.length > 0;

export function activePrograms(programs: readonly TrainingProgram[]): TrainingProgram[] {
  return programs.filter((p) => !p.archived).sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
}
