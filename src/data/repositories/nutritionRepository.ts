// Acesso aos dados de alimentação. Operações compostas acontecem em uma única transação.
import { isDayMealRecord, type DayChange } from "../../domain/nutrition/day.ts";
import { isFoodRecord } from "../../domain/nutrition/food.ts";
import { isGoalsRecord } from "../../domain/nutrition/history.ts";
import { isFoodInPlan, isPlanMealRecord } from "../../domain/nutrition/plan.ts";
import type { DayMeal, Food, NutritionDay, NutritionGoals, PlanMeal } from "../../domain/nutrition/types.ts";
import type { DayKey } from "../../domain/time/dates.ts";
import type { Database } from "../db/database.ts";
import { DbError } from "../db/errors.ts";
import { requestToPromise } from "../db/idb.ts";
import { STORES } from "../db/schema.ts";

export interface NutritionSnapshot {
  foods: Food[];
  plan: PlanMeal[];
  goals: NutritionGoals | null;
  closedDays: Set<DayKey>;
}

export interface NutritionRepository {
  loadAll(): Promise<NutritionSnapshot>;
  saveFood(food: Food): Promise<void>;
  /** Exclui um alimento; recusa (FoodInUseError) se ele estiver no plano. */
  deleteFood(id: string): Promise<void>;
  savePlanMeal(meal: PlanMeal): Promise<void>;
  deletePlanMeal(id: string): Promise<void>;
  dayRecords(dayKey: DayKey): Promise<DayMeal[]>;
  rangeRecords(fromKey: DayKey, toKey: DayKey): Promise<DayMeal[]>;
  /** Dias com registro anteriores a `beforeKey` que ainda não foram encerrados. */
  openDaysBefore(beforeKey: DayKey): Promise<DayKey[]>;
  /** Grava as mudanças do dia e atualiza o "usado por último" dos alimentos, tudo junto. */
  applyDayChange(change: DayChange, now: Date): Promise<void>;
  closeDays(records: DayMeal[], days: NutritionDay[]): Promise<void>;
  saveGoals(goals: NutritionGoals): Promise<void>;
}

export class FoodInUseError extends Error {
  constructor() {
    super("O alimento está no plano de refeições e não pode ser excluído.");
    this.name = "FoodInUseError";
  }
}

function ensure<T>(value: T, valid: (v: unknown) => boolean, what: string): T {
  if (!valid(value)) throw new DbError("transaction-failed", `${what} em formato inválido não pode ser salvo.`);
  return value;
}

export function createNutritionRepository(db: Database): NutritionRepository {
  return {
    async loadAll() {
      return db.transaction([STORES.foods, STORES.mealPlan, STORES.nutritionGoals, STORES.nutritionDays], "readonly", async (tx) => {
        const [foods, plan, goals, days] = await Promise.all([
          requestToPromise(tx.objectStore(STORES.foods).getAll()),
          requestToPromise(tx.objectStore(STORES.mealPlan).getAll()),
          requestToPromise(tx.objectStore(STORES.nutritionGoals).get("goals")),
          requestToPromise(tx.objectStore(STORES.nutritionDays).getAllKeys()),
        ]);
        return {
          foods: foods as Food[],
          plan: plan as PlanMeal[],
          goals: (goals as NutritionGoals | undefined) ?? null,
          closedDays: new Set(days as string[]),
        };
      });
    },

    async saveFood(food) {
      ensure(food, isFoodRecord, "Alimento");
      await db.transaction(STORES.foods, "readwrite", (tx) => requestToPromise(tx.objectStore(STORES.foods).put(food)));
    },

    async deleteFood(id) {
      await db.transaction([STORES.foods, STORES.mealPlan], "readwrite", async (tx) => {
        const plan = (await requestToPromise(tx.objectStore(STORES.mealPlan).getAll())) as PlanMeal[];
        if (isFoodInPlan(plan, id)) throw new FoodInUseError();
        tx.objectStore(STORES.foods).delete(id);
      }).catch((e: unknown) => {
        // A transação converte erros em DbError; a causa original diz se foi "alimento em uso".
        if (e instanceof DbError && e.cause instanceof FoodInUseError) throw e.cause;
        throw e;
      });
    },

    async savePlanMeal(meal) {
      ensure(meal, isPlanMealRecord, "Refeição do plano");
      await db.transaction(STORES.mealPlan, "readwrite", (tx) => requestToPromise(tx.objectStore(STORES.mealPlan).put(meal)));
    },

    async deletePlanMeal(id) {
      await db.transaction(STORES.mealPlan, "readwrite", (tx) => requestToPromise(tx.objectStore(STORES.mealPlan).delete(id)));
    },

    async dayRecords(dayKey) {
      return db.transaction(STORES.dayMeals, "readonly", async (tx) => {
        return (await requestToPromise(tx.objectStore(STORES.dayMeals).index("by_day").getAll(dayKey))) as DayMeal[];
      });
    },

    async rangeRecords(fromKey, toKey) {
      return db.transaction(STORES.dayMeals, "readonly", async (tx) => {
        return (await requestToPromise(tx.objectStore(STORES.dayMeals).index("by_day").getAll(IDBKeyRange.bound(fromKey, toKey)))) as DayMeal[];
      });
    },

    async openDaysBefore(beforeKey) {
      return db.transaction([STORES.dayMeals, STORES.nutritionDays], "readonly", async (tx) => {
        const closed = new Set((await requestToPromise(tx.objectStore(STORES.nutritionDays).getAllKeys())) as string[]);
        const days: DayKey[] = [];
        await new Promise<void>((resolve, reject) => {
          // Percorre só os dias distintos do índice, sem ler os registros.
          const req = tx.objectStore(STORES.dayMeals).index("by_day").openKeyCursor(IDBKeyRange.upperBound(beforeKey, true), "nextunique");
          req.onerror = () => reject(req.error);
          req.onsuccess = () => {
            const cursor = req.result;
            if (!cursor) return resolve();
            if (!closed.has(String(cursor.key))) days.push(String(cursor.key));
            cursor.continue();
          };
        });
        return days;
      });
    },

    async applyDayChange(change, now) {
      for (const r of change.put) ensure(r, isDayMealRecord, "Registro de refeição");
      await db.transaction([STORES.dayMeals, STORES.foods], "readwrite", async (tx) => {
        const meals = tx.objectStore(STORES.dayMeals);
        for (const id of change.remove) meals.delete(id);
        for (const r of change.put) meals.put(r);
        const foods = tx.objectStore(STORES.foods);
        for (const id of change.touchFoods) {
          const food = (await requestToPromise(foods.get(id))) as Food | undefined;
          if (food) foods.put({ ...food, lastUsedAt: now.toISOString() });
        }
      });
    },

    async closeDays(records, days) {
      for (const r of records) ensure(r, isDayMealRecord, "Registro de refeição");
      await db.transaction([STORES.dayMeals, STORES.nutritionDays], "readwrite", async (tx) => {
        for (const r of records) tx.objectStore(STORES.dayMeals).put(r);
        for (const d of days) tx.objectStore(STORES.nutritionDays).put(d);
      });
    },

    async saveGoals(goals) {
      ensure(goals, isGoalsRecord, "Metas");
      await db.transaction(STORES.nutritionGoals, "readwrite", (tx) => requestToPromise(tx.objectStore(STORES.nutritionGoals).put(goals)));
    },
  };
}
