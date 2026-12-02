// Tipos do módulo de alimentação. Valores nutricionais são estimativas, nunca medidas laboratoriais.
import type { DayKey, TimeOfDay } from "../time/dates.ts";

export type FoodUnit = "g" | "ml" | "un";
export const FOOD_UNITS: readonly FoodUnit[] = ["g", "ml", "un"];

export interface Nutrients {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
}

export interface Food {
  id: string;
  name: string;
  /** Nome sem acentos e em minúsculas, para busca. */
  searchKey: string;
  unit: FoodUnit;
  /** Porção de referência (ex.: 100 g, 200 ml, 1 un). */
  referenceAmount: number;
  /** Valores por porção de referência. */
  per: Nutrients;
  notes: string;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
  lastUsedAt: string | null;
}

export interface PlanItem {
  id: string;
  foodId: string;
  amount: number;
}

export interface PlanMeal {
  id: string;
  name: string;
  time: TimeOfDay;
  /** 0 = domingo … 6 = sábado. */
  weekdays: number[];
  items: PlanItem[];
  createdAt: string;
  updatedAt: string;
}

export type MealStatus = "pendente" | "consumida" | "nao-consumida" | "ignorada";
export const MEAL_STATUSES: readonly MealStatus[] = ["pendente", "consumida", "nao-consumida", "ignorada"];

/** Cópia dos dados do alimento no momento do registro: o histórico não muda se o alimento mudar. */
export interface ItemSnapshot {
  foodId: string;
  name: string;
  unit: FoodUnit;
  referenceAmount: number;
  per: Nutrients;
  amount: number;
}

export interface DayItem extends ItemSnapshot {
  id: string;
  /** Se o alimento foi de fato comido (conta no consumido quando a refeição está Consumida). */
  eaten: boolean;
}

/** Registro de uma refeição em um dia lógico. */
export interface DayMeal {
  id: string;
  dayKey: DayKey;
  /** null = refeição extra, criada só para este dia. */
  planMealId: string | null;
  name: string;
  time: TimeOfDay;
  status: MealStatus;
  /** O que estava planejado (vazio em refeições extras). */
  planned: ItemSnapshot[];
  /** O que vale para o dia (editável). */
  items: DayItem[];
  /** Itens ajustados no dia em relação ao planejado. */
  customized: boolean;
  statusAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface NutritionGoals {
  id: "goals";
  kcal: number | null;
  protein: number | null;
  carbs: number | null;
  fat: number | null;
  updatedAt: string;
}

/** Dia encerrado: as refeições pendentes foram congeladas e o histórico não muda mais com o plano. */
export interface NutritionDay {
  dayKey: DayKey;
  closedAt: string;
}
