// Dados de teste (apenas nos testes; nunca no app).
import { createFood } from "../../../src/domain/nutrition/food.ts";
import { createPlanMeal } from "../../../src/domain/nutrition/plan.ts";
import type { Food, PlanMeal } from "../../../src/domain/nutrition/types.ts";

export const T0 = new Date("2026-12-01T10:00:00-03:00");

let seq = 0;
export const newId = () => `id-${++seq}`;

export function food(name: string, per: [number, number, number, number], unit: "g" | "ml" | "un" = "g", referenceAmount = 100): Food {
  return createFood({ name, unit, referenceAmount, per: { kcal: per[0], protein: per[1], carbs: per[2], fat: per[3] }, notes: "" }, newId(), T0);
}

export const arroz = food("Arroz cozido", [128, 2.5, 28.1, 0.2]);
export const frango = food("Peito de frango grelhado", [159, 32, 0, 2.5]);
export const ovo = food("Ovo", [72, 6.3, 0.4, 4.8], "un", 1);
export const leite = food("Leite integral", [122, 6.4, 9.6, 6.6], "ml", 200);

export const foodsById = new Map<string, Food>([arroz, frango, ovo, leite].map((f) => [f.id, f]));

export function meal(name: string, time: string, items: Array<[Food, number]>, weekdays = [0, 1, 2, 3, 4, 5, 6]): PlanMeal {
  return createPlanMeal({ name, time, weekdays, items: items.map(([f, amount]) => ({ id: newId(), foodId: f.id, amount })) }, newId(), T0);
}
