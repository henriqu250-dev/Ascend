// Demonstrações dos exercícios da sua rotina do Lyfta: boneco 3D desenhado pelo próprio app, sem
// biblioteca externa. Os movimentos seguem a descrição da fonte da biblioteca (Free Exercise DB ou
// wger); exercícios próprios, sem fonte, seguem um texto escrito pelo Claude, identificado na tela.
// Nenhuma demonstração foi revisada por profissional de Educação Física (estado "em desenvolvimento").
import { searchKeyOf } from "../../nutrition/entries.ts";
import type { Muscle, MuscleGroup } from "../types.ts";
import { CARDIO_DEMOS } from "./cardio.ts";
import { LEGS_DEMOS } from "./legs.ts";
import { LOWER_DEMOS } from "./lower.ts";
import { PULL_DEMOS } from "./pull.ts";
import { PUSH_DEMOS } from "./push.ts";
import type { ExerciseDemo, Worked } from "./types.ts";

export type { DemoView, ExerciseDemo, HowTo, Prop, Tone, Worked } from "./types.ts";
export { gripOf } from "./props.ts";

export const EXERCISE_DEMOS: readonly ExerciseDemo[] = [...PUSH_DEMOS, ...PULL_DEMOS, ...LEGS_DEMOS, ...LOWER_DEMOS, ...CARDIO_DEMOS];

/** Demonstração de um exercício: pelo id (biblioteca) ou pelo nome e outros nomes (exercício próprio). */
export function demoFor(entry: { id: string; name: string; altNames: readonly string[]; library: unknown | null }): ExerciseDemo | undefined {
  if (entry.library) return EXERCISE_DEMOS.find((d) => d.libraryIds.includes(entry.id));
  const names = new Set([entry.name, ...entry.altNames].map(searchKeyOf));
  return EXERCISE_DEMOS.find((d) => d.ownNames.some((n) => names.has(searchKeyOf(n))));
}

/** Músculo que representa cada grupo, para exercício próprio sem músculos definidos na demonstração. */
const GROUP_MUSCLE: Record<MuscleGroup, Muscle> = {
  peito: "peitoral-medio",
  costas: "dorsal",
  ombros: "deltoide-lateral",
  trapezio: "trapezio-superior",
  biceps: "biceps",
  triceps: "triceps",
  antebracos: "braquiorradial",
  abdomen: "reto-abdominal",
  lombar: "eretores",
  quadriceps: "quadriceps",
  posteriores: "isquiotibiais",
  gluteos: "gluteo-maximo",
  panturrilhas: "gastrocnemio",
  "adutores-abdutores": "adutores",
};

/**
 * Músculos em rosa no boneco: a classificação da própria demonstração (principal e secundários de
 * cada movimento, revista músculo a músculo); sem ela, os da biblioteca; senão, um músculo por grupo
 * do exercício próprio. A lista da fonte continua em "Músculos trabalhados", na ajuda.
 */
export function workedFor(
  demo: ExerciseDemo,
  entry: { library: { muscles: { primary: readonly Muscle[]; secondary: readonly Muscle[] } } | null; group: MuscleGroup; secondary: readonly MuscleGroup[] },
): Worked {
  if (demo.worked) return demo.worked;
  if (entry.library) return { primary: entry.library.muscles.primary, secondary: entry.library.muscles.secondary };
  return { primary: [GROUP_MUSCLE[entry.group]], secondary: entry.secondary.map((g) => GROUP_MUSCLE[g]) };
}
