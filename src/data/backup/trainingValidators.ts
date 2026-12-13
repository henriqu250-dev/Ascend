// Validação do Treino no backup: registros de cada store e referências entre elas.
// Um backup com referência quebrada é recusado sem alterar nada.
import {
  isCustomExerciseRecord,
  isExercisePrefsRecord,
  isProgramRecord,
  isSessionRecord,
  isTrainingPrefsRecord,
} from "../../domain/training/records.ts";
import type { CustomExercise, ExerciseId, ExercisePrefs, TrainingPrefs, TrainingProgram, TrainingSession } from "../../domain/training/types.ts";
import type { BackupData } from "../db/schema.ts";
import { libraryById } from "../exercises/library.ts";
import type { StoreValidator } from "./format.ts";

function every(label: string, check: (r: unknown) => boolean): StoreValidator {
  return (records) => {
    const bad = records.findIndex((r) => !check(r));
    return bad >= 0 ? `${label}[${bad}] está em formato inválido` : null;
  };
}

function unique(label: string, key: (r: never) => string): StoreValidator {
  return (records) => {
    const seen = new Set<string>();
    for (const r of records) {
      const k = key(r as never);
      if (seen.has(k)) return `${label} repetido: ${k}`;
      seen.add(k);
    }
    return null;
  };
}

function combine(...validators: StoreValidator[]): StoreValidator {
  return (records) => {
    for (const v of validators) {
      const problem = v(records);
      if (problem) return problem;
    }
    return null;
  };
}

export const TRAINING_STORE_VALIDATORS = {
  customExercises: combine(every("exercícios personalizados", isCustomExerciseRecord), unique("id de exercício", (e: CustomExercise) => e.id)),
  exercisePrefs: combine(every("favoritos e recentes", isExercisePrefsRecord), unique("preferência de exercício", (p: ExercisePrefs) => p.exerciseId)),
  trainingPrograms: combine(every("fichas", isProgramRecord), unique("id de ficha", (p: TrainingProgram) => p.id)),
  trainingPrefs: (records: unknown[]) => (records.length > 1 ? "há mais de um registro de preferências do treino" : every("preferências do treino", isTrainingPrefsRecord)(records)),
  trainingSessions: combine(every("sessões de treino", isSessionRecord), unique("id de sessão", (s: TrainingSession) => s.id), (records) =>
    (records as TrainingSession[]).filter((s) => s.status !== "concluida").length > 1 ? "há mais de uma sessão de treino em andamento" : null,
  ),
} satisfies Record<string, StoreValidator>;

/** Referências do Treino (seção 9 do escopo). `libraryIds` inclui as lápides da biblioteca. */
export function trainingCrossCheck(data: BackupData, libraryIds: ReadonlySet<ExerciseId> | ReadonlyMap<ExerciseId, unknown> = libraryById()): string | null {
  const customs = (data.customExercises as CustomExercise[] | undefined) ?? [];
  const customIds = new Set(customs.map((e) => e.id));
  const known = (id: ExerciseId) => customIds.has(id) || libraryIds.has(id);
  const programs = (data.trainingPrograms as TrainingProgram[] | undefined) ?? [];
  const programIds = new Set(programs.map((p) => p.id));
  const deleted = new Set(customs.filter((e) => e.deletedAt !== null).map((e) => e.id));

  for (const p of programs) {
    for (const d of p.days) {
      for (const e of d.exercises) {
        if (!known(e.exerciseId)) return `a ficha "${p.name}" usa um exercício que não está no backup`;
        if (deleted.has(e.exerciseId)) return `a ficha "${p.name}" usa um exercício personalizado excluído`;
      }
    }
  }
  for (const s of (data.trainingSessions as TrainingSession[] | undefined) ?? []) {
    if (s.exercises.some((e) => !known(e.exerciseId))) return `o treino de ${s.dayKey} usa um exercício que não está no backup`;
    if (s.programId !== null && !programIds.has(s.programId)) return `o treino de ${s.dayKey} aponta para uma ficha que não está no backup`;
  }
  for (const p of (data.exercisePrefs as ExercisePrefs[] | undefined) ?? []) {
    if (!known(p.exerciseId)) return "há favorito ou recente de um exercício que não está no backup";
  }
  const prefs = (data.trainingPrefs as TrainingPrefs[] | undefined)?.[0];
  if (prefs?.activeProgramId) {
    const active = programs.find((p) => p.id === prefs.activeProgramId);
    if (!active) return "a ficha ativa não está no backup";
    if (active.archived) return "a ficha ativa está arquivada";
  }
  return null;
}
