// Dados de teste do Treino (apenas nos testes; nunca no app).
import { validateCustomExercise, newCustomExerciseId } from "../../../src/domain/training/exercises.ts";
import { addDay, addExercises, createProgram, fixedTarget, uniformSets } from "../../../src/domain/training/program.ts";
import { startSession } from "../../../src/domain/training/session.ts";
import type { CustomExercise, Equipment, ExerciseConfig, ExerciseInfo, Measure, MuscleGroup, SessionExercise, Technique, TrainingProgram, TrainingSession } from "../../../src/domain/training/types.ts";

export const TZ = "America/Sao_Paulo";
export const T0 = new Date("2026-12-01T10:00:00-03:00");
export const at = (iso: string) => new Date(iso);
export const plusMin = (d: Date, min: number) => new Date(d.getTime() + min * 60_000);

let seq = 0;
export const newId = () => `t-${++seq}`;

export function unwrap<T>(r: { ok: true; value: T } | { ok: false; errors: Record<string, string> }): T {
  if (!r.ok) throw new Error(`esperava sucesso: ${JSON.stringify(r.errors)}`);
  return r.value;
}

function custom(name: string, group: MuscleGroup, equipment: Equipment, measure: Measure): CustomExercise {
  return unwrap(
    validateCustomExercise(
      { name, altNames: "", group, secondary: [], equipment, measure, notes: "" },
      { takenNames: new Set(), now: T0, newId: () => newCustomExerciseId(`${name.toLowerCase().replace(/\W+/g, "-")}`) },
    ),
  );
}

export const supino = custom("Supino reto", "peito", "barra", "carga-reps");
export const rosca = custom("Rosca alternada", "biceps", "halteres", "carga-reps");
export const prancha = custom("Prancha", "abdomen", "peso-corporal", "tempo");
export const barraFixa = custom("Barra fixa", "costas", "peso-corporal", "reps");
export const crucifixo = custom("Crucifixo", "peito", "halteres", "carga-reps");
export const customs = [supino, rosca, prancha, barraFixa, crucifixo];

export const info = (id: string): ExerciseInfo | undefined => customs.find((c) => c.id === id);

export function config(measure: Measure, technique: Technique, sets: number, target: [number, number] | null, restSec = 150, load: number | null = null): ExerciseConfig {
  return { measure, technique, restSec, notes: "", loadStep: null, sets: uniformSets(sets, target ? { min: target[0], max: target[1] } : null, load) };
}

/** Ficha "ABC" com dois dias: A (supino, rosca unilateral, prancha) e B (barra fixa em bi-set com crucifixo). */
export function program(): TrainingProgram {
  let p = unwrap(createProgram({ name: "ABC", description: "Ficha de teste" }, T0, newId));
  p = unwrap(addDay(p, { name: "A — Peito", weekdays: [1, 4], estimatedMinutes: 60 }, T0, newId));
  p = unwrap(addDay(p, { name: "B — Costas", weekdays: [2, 5], estimatedMinutes: null }, T0, newId));
  const [a, b] = p.days;
  p = unwrap(
    addExercises(
      p,
      a!.id,
      [
        { exerciseId: supino.id, config: config("carga-reps", "normal", 3, [8, 12], 150, 40) },
        { exerciseId: rosca.id, config: config("carga-reps", "unilateral", 2, [10, 10], 120) },
        { exerciseId: prancha.id, config: config("tempo", "isometria", 2, [30, 45], 120) },
      ],
      T0,
      newId,
    ),
  );
  p = unwrap(
    addExercises(
      p,
      b!.id,
      [
        { exerciseId: barraFixa.id, config: { ...config("reps", "bi-set", 3, null, 0), sets: uniformSets(3, fixedTarget(8)) } },
        { exerciseId: crucifixo.id, config: config("carga-reps", "normal", 3, [12, 15], 120) },
      ],
      T0,
      newId,
    ),
  );
  return p;
}

export function start(p: TrainingProgram, dayIndex: number, now: Date, previous: (id: string, occurrence: number) => SessionExercise | undefined = () => undefined): TrainingSession {
  return unwrap(startSession({ program: p, day: p.days[dayIndex]!, exerciseInfo: info, previous, now, timeZone: TZ, newId }));
}
