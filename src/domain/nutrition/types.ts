// Tipos do módulo de alimentação. Valores nutricionais são estimativas, nunca medidas laboratoriais.
import type { DayKey, TimeOfDay } from "../time/dates.ts";

export type FoodUnit = "g" | "ml" | "un";
export const FOOD_UNITS: readonly FoodUnit[] = ["g", "ml", "un"];

/** Valores completos (alimentos do catálogo e totais calculados). */
export interface Nutrients {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
}

/**
 * Valores por porção de referência de um alimento. As calorias são obrigatórias;
 * macronutrientes podem não ter sido informados (null), e isso aparece nos totais.
 */
export interface FoodValues {
  kcal: number;
  protein: number | null;
  carbs: number | null;
  fat: number | null;
}

/** Medida prática de um alimento (ex.: "fatia" = 25 g), sempre na unidade base do alimento. */
export interface Portion {
  id: string;
  label: string;
  amount: number;
}

/** Alimento cadastrado pelo usuário. */
export interface Food {
  id: string;
  name: string;
  /** Nome sem acentos e em minúsculas, para busca. */
  searchKey: string;
  unit: FoodUnit;
  /** Porção de referência (ex.: 100 g, 200 ml, 1 un). */
  referenceAmount: number;
  /** Valores por porção de referência. */
  per: FoodValues;
  /** Medidas definidas pelo usuário (só para alimentos em g ou ml). */
  portions: Portion[];
  notes: string;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

/** Uso e medidas pessoais de qualquer alimento (do catálogo ou próprio). */
export interface FoodPrefs {
  foodId: string;
  lastUsedAt: string | null;
  useCount: number;
  /** Medidas pessoais de alimentos do catálogo (os próprios guardam as suas no cadastro). */
  portions: Portion[];
}

/** Como a quantidade foi informada: `count` × medida. A quantidade em g/ml continua sendo a fonte da verdade. */
export interface ItemPortion {
  label: string;
  /** Quantidade de uma medida, na unidade base. */
  amount: number;
  count: number;
}

export interface PlanItem {
  id: string;
  foodId: string;
  amount: number;
  portion: ItemPortion | null;
}

/** Dieta salva: um conjunto de refeições que pode ser seguido em qualquer dia. */
export interface Diet {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
}

export interface PlanMeal {
  id: string;
  dietId: string;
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
  per: FoodValues;
  amount: number;
  portion: ItemPortion | null;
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

/** Preferências da alimentação: qual dieta vale por padrão. */
export interface NutritionPrefs {
  id: "prefs";
  activeDietId: string | null;
  updatedAt: string;
}

/**
 * Informações de um dia: dieta escolhida só para ele e encerramento.
 * Dia encerrado: as refeições pendentes foram congeladas e o histórico não muda mais com a dieta.
 */
export interface NutritionDay {
  dayKey: DayKey;
  closedAt: string | null;
  /** null = segue a dieta ativa. */
  dietId: string | null;
}
