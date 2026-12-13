// Exercícios personalizados: formulário, validação, edição e regras de exclusão segura.
import { searchKeyOf } from "../nutrition/entries.ts";
import { cleanText, invalid, ok, type FieldErrors, type ValidationResult } from "../shared/validation.ts";
import {
  CUSTOM_PREFIX,
  isEquipment,
  isMeasure,
  isMuscleGroup,
  LIMITS,
  type CustomExercise,
  type Equipment,
  type ExerciseId,
  type Measure,
  type MuscleGroup,
  type TrainingProgram,
} from "./types.ts";

export interface CustomExerciseForm {
  name: string;
  /** Nomes alternativos, um por linha ou separados por vírgula. */
  altNames: string;
  group: MuscleGroup | "";
  secondary: MuscleGroup[];
  equipment: Equipment | "";
  measure: Measure | "";
  notes: string;
}

export function newCustomExerciseId(uuid: string): ExerciseId {
  return `${CUSTOM_PREFIX}${uuid}`;
}

export function emptyCustomExerciseForm(): CustomExerciseForm {
  return { name: "", altNames: "", group: "", secondary: [], equipment: "", measure: "", notes: "" };
}

export function formFromCustomExercise(e: CustomExercise): CustomExerciseForm {
  return { name: e.name, altNames: e.altNames.join("\n"), group: e.group, secondary: [...e.secondary], equipment: e.equipment, measure: e.measure, notes: e.notes };
}

export function splitAltNames(text: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of text.split(/[\n,;]/)) {
    const name = cleanText(raw);
    const key = searchKeyOf(name);
    if (name === "" || seen.has(key)) continue;
    seen.add(key);
    out.push(name);
  }
  return out;
}

export interface CustomExerciseContext {
  /** Registro em edição; ausente ao criar. */
  existing?: CustomExercise;
  /** Chaves de busca de nomes já usados por outros exercícios (para evitar duplicatas). */
  takenNames: ReadonlySet<string>;
  now: Date;
  /** Gera o id de um exercício novo. */
  newId: () => ExerciseId;
}

export function validateCustomExercise(form: CustomExerciseForm, ctx: CustomExerciseContext): ValidationResult<CustomExercise> {
  const errors: FieldErrors = {};
  const name = cleanText(form.name);
  if (name === "") errors.name = "Dê um nome ao exercício.";
  else if (name.length > LIMITS.exerciseNameMax) errors.name = `Use até ${LIMITS.exerciseNameMax} caracteres.`;
  else if (ctx.takenNames.has(searchKeyOf(name)) && searchKeyOf(name) !== (ctx.existing?.searchKey ?? "")) errors.name = "Já existe um exercício com esse nome.";

  const nameKey = searchKeyOf(name);
  const altNames = splitAltNames(form.altNames).filter((n) => searchKeyOf(n) !== nameKey);
  if (altNames.length > LIMITS.altNamesMax) errors.altNames = `Use até ${LIMITS.altNamesMax} nomes alternativos.`;
  else if (altNames.some((n) => n.length > LIMITS.exerciseNameMax)) errors.altNames = `Cada nome pode ter até ${LIMITS.exerciseNameMax} caracteres.`;

  if (!isMuscleGroup(form.group)) errors.group = "Escolha o grupo muscular principal.";
  if (!isEquipment(form.equipment)) errors.equipment = "Escolha o equipamento.";
  if (!isMeasure(form.measure)) errors.measure = "Escolha como registrar o exercício.";
  if (form.notes.length > LIMITS.notesMax) errors.notes = `Use até ${LIMITS.notesMax} caracteres.`;
  if (Object.keys(errors).length > 0) return invalid(errors);

  const group = form.group as MuscleGroup;
  const secondary = [...new Set(form.secondary)].filter((g) => isMuscleGroup(g) && g !== group);
  const at = ctx.now.toISOString();
  return ok({
    id: ctx.existing?.id ?? ctx.newId(),
    name,
    searchKey: nameKey,
    altNames,
    group,
    secondary,
    equipment: form.equipment as Equipment,
    measure: form.measure as Measure,
    notes: form.notes.trim(),
    createdAt: ctx.existing?.createdAt ?? at,
    updatedAt: at,
    deletedAt: null,
  });
}

/** Onde um exercício aparece nas fichas (para explicar por que não pode ser excluído). */
export interface ExercisePlace {
  programId: string;
  programName: string;
  dayName: string;
}

export function placesUsing(programs: readonly TrainingProgram[], exerciseId: ExerciseId): ExercisePlace[] {
  const places: ExercisePlace[] = [];
  for (const p of programs) {
    for (const d of p.days) {
      if (d.exercises.some((e) => e.exerciseId === exerciseId)) places.push({ programId: p.id, programName: p.name, dayName: d.name });
    }
  }
  return places;
}

/**
 * Exclusão segura (seção 3.6 do escopo):
 * em alguma ficha → bloqueado; com histórico → marcado como excluído; sem nada → excluído de vez.
 */
export type ExerciseDeletion = { kind: "blocked"; places: ExercisePlace[] } | { kind: "soft" } | { kind: "hard" };

export function planExerciseDeletion(places: readonly ExercisePlace[], hasHistory: boolean): ExerciseDeletion {
  if (places.length > 0) return { kind: "blocked", places: [...places] };
  return hasHistory ? { kind: "soft" } : { kind: "hard" };
}

export function softDeleted(e: CustomExercise, now: Date): CustomExercise {
  const at = now.toISOString();
  return { ...e, deletedAt: at, updatedAt: at };
}
