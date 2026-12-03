// Acesso aos dados de alimentação. Operações compostas acontecem em uma única transação.
import { isDayMealRecord, isNutritionDayRecord, type DayChange } from "../../domain/nutrition/day.ts";
import { isFoodPrefsRecord, isFoodRecord } from "../../domain/nutrition/food.ts";
import { isGoalsRecord } from "../../domain/nutrition/history.ts";
import { isDietRecord, isFoodInPlan, isNutritionPrefsRecord, isPlanMealRecord } from "../../domain/nutrition/plan.ts";
import type { DayMeal, Diet, Food, FoodPrefs, NutritionDay, NutritionGoals, NutritionPrefs, PlanMeal } from "../../domain/nutrition/types.ts";
import type { DayKey } from "../../domain/time/dates.ts";
import type { Database } from "../db/database.ts";
import { DbError } from "../db/errors.ts";
import { requestToPromise } from "../db/idb.ts";
import { STORES } from "../db/schema.ts";

export interface NutritionSnapshot {
  foods: Food[];
  foodPrefs: FoodPrefs[];
  diets: Diet[];
  plan: PlanMeal[];
  goals: NutritionGoals | null;
  prefs: NutritionPrefs | null;
  days: NutritionDay[];
}

export interface NutritionRepository {
  loadAll(): Promise<NutritionSnapshot>;
  saveFood(food: Food): Promise<void>;
  /** Exclui um alimento próprio (e seu uso registrado); recusa (FoodInUseError) se ele estiver em alguma dieta. */
  deleteFood(id: string): Promise<void>;
  saveFoodPrefs(prefs: FoodPrefs): Promise<void>;
  /** Grava a dieta e, se informadas, refeições novas dela (ex.: cópia de outra dieta), tudo junto. */
  saveDiet(diet: Diet, meals?: PlanMeal[]): Promise<void>;
  /** Exclui a dieta e suas refeições; dias que a usavam voltam a seguir a ativa. */
  deleteDiet(id: string, nextPrefs: NutritionPrefs): Promise<void>;
  savePrefs(prefs: NutritionPrefs): Promise<void>;
  savePlanMeal(meal: PlanMeal): Promise<void>;
  deletePlanMeal(id: string): Promise<void>;
  /** Escolhe a dieta de um dia (null = seguir a ativa). Devolve o registro resultante (ou null). */
  setDayDiet(dayKey: DayKey, dietId: string | null): Promise<NutritionDay | null>;
  dayRecords(dayKey: DayKey): Promise<DayMeal[]>;
  rangeRecords(fromKey: DayKey, toKey: DayKey): Promise<DayMeal[]>;
  /** Dias com registro anteriores a `beforeKey` que ainda não foram encerrados. */
  openDaysBefore(beforeKey: DayKey): Promise<DayKey[]>;
  /** Grava as mudanças do dia e o uso dos alimentos, tudo junto. Devolve as preferências atualizadas. */
  applyDayChange(change: DayChange, now: Date): Promise<FoodPrefs[]>;
  closeDays(records: DayMeal[], days: NutritionDay[]): Promise<void>;
  saveGoals(goals: NutritionGoals): Promise<void>;
}

export class FoodInUseError extends Error {
  constructor() {
    super("O alimento está em uma dieta e não pode ser excluído.");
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
      const stores = [STORES.foods, STORES.foodPrefs, STORES.diets, STORES.mealPlan, STORES.nutritionGoals, STORES.nutritionPrefs, STORES.nutritionDays];
      return db.transaction(stores, "readonly", async (tx) => {
        const [foods, foodPrefs, diets, plan, goals, prefs, days] = await Promise.all([
          requestToPromise(tx.objectStore(STORES.foods).getAll()),
          requestToPromise(tx.objectStore(STORES.foodPrefs).getAll()),
          requestToPromise(tx.objectStore(STORES.diets).getAll()),
          requestToPromise(tx.objectStore(STORES.mealPlan).getAll()),
          requestToPromise(tx.objectStore(STORES.nutritionGoals).get("goals")),
          requestToPromise(tx.objectStore(STORES.nutritionPrefs).get("prefs")),
          requestToPromise(tx.objectStore(STORES.nutritionDays).getAll()),
        ]);
        return {
          foods: foods as Food[],
          foodPrefs: foodPrefs as FoodPrefs[],
          diets: diets as Diet[],
          plan: plan as PlanMeal[],
          goals: (goals as NutritionGoals | undefined) ?? null,
          prefs: (prefs as NutritionPrefs | undefined) ?? null,
          days: days as NutritionDay[],
        };
      });
    },

    async saveFood(food) {
      ensure(food, isFoodRecord, "Alimento");
      await db.transaction(STORES.foods, "readwrite", (tx) => requestToPromise(tx.objectStore(STORES.foods).put(food)));
    },

    async deleteFood(id) {
      await db
        .transaction([STORES.foods, STORES.foodPrefs, STORES.mealPlan], "readwrite", async (tx) => {
          const plan = (await requestToPromise(tx.objectStore(STORES.mealPlan).getAll())) as PlanMeal[];
          if (isFoodInPlan(plan, id)) throw new FoodInUseError();
          tx.objectStore(STORES.foods).delete(id);
          tx.objectStore(STORES.foodPrefs).delete(id);
        })
        .catch((e: unknown) => {
          // A transação converte erros em DbError; a causa original diz se foi "alimento em uso".
          if (e instanceof DbError && e.cause instanceof FoodInUseError) throw e.cause;
          throw e;
        });
    },

    async saveFoodPrefs(prefs) {
      ensure(prefs, isFoodPrefsRecord, "Medidas do alimento");
      await db.transaction(STORES.foodPrefs, "readwrite", (tx) => requestToPromise(tx.objectStore(STORES.foodPrefs).put(prefs)));
    },

    async saveDiet(diet, meals = []) {
      ensure(diet, isDietRecord, "Dieta");
      for (const m of meals) ensure(m, isPlanMealRecord, "Refeição da dieta");
      await db.transaction([STORES.diets, STORES.mealPlan], "readwrite", async (tx) => {
        tx.objectStore(STORES.diets).put(diet);
        for (const m of meals) tx.objectStore(STORES.mealPlan).put(m);
      });
    },

    async deleteDiet(id, nextPrefs) {
      ensure(nextPrefs, isNutritionPrefsRecord, "Preferências da alimentação");
      await db.transaction([STORES.diets, STORES.mealPlan, STORES.nutritionDays, STORES.nutritionPrefs], "readwrite", async (tx) => {
        const plan = (await requestToPromise(tx.objectStore(STORES.mealPlan).getAll())) as PlanMeal[];
        for (const m of plan) if (m.dietId === id) tx.objectStore(STORES.mealPlan).delete(m.id);
        const days = (await requestToPromise(tx.objectStore(STORES.nutritionDays).getAll())) as NutritionDay[];
        for (const d of days) {
          if (d.dietId !== id) continue;
          if (d.closedAt === null) tx.objectStore(STORES.nutritionDays).delete(d.dayKey);
          else tx.objectStore(STORES.nutritionDays).put({ ...d, dietId: null });
        }
        tx.objectStore(STORES.diets).delete(id);
        tx.objectStore(STORES.nutritionPrefs).put(nextPrefs);
      });
    },

    async savePrefs(prefs) {
      ensure(prefs, isNutritionPrefsRecord, "Preferências da alimentação");
      await db.transaction(STORES.nutritionPrefs, "readwrite", (tx) => requestToPromise(tx.objectStore(STORES.nutritionPrefs).put(prefs)));
    },

    async savePlanMeal(meal) {
      ensure(meal, isPlanMealRecord, "Refeição da dieta");
      await db.transaction(STORES.mealPlan, "readwrite", (tx) => requestToPromise(tx.objectStore(STORES.mealPlan).put(meal)));
    },

    async deletePlanMeal(id) {
      await db.transaction(STORES.mealPlan, "readwrite", (tx) => requestToPromise(tx.objectStore(STORES.mealPlan).delete(id)));
    },

    async setDayDiet(dayKey, dietId) {
      return db.transaction(STORES.nutritionDays, "readwrite", async (tx) => {
        const store = tx.objectStore(STORES.nutritionDays);
        const existing = (await requestToPromise(store.get(dayKey))) as NutritionDay | undefined;
        const next: NutritionDay = { dayKey, closedAt: existing?.closedAt ?? null, dietId };
        if (next.closedAt === null && next.dietId === null) {
          store.delete(dayKey);
          return null;
        }
        ensure(next, isNutritionDayRecord, "Dia");
        store.put(next);
        return next;
      });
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
        const info = (await requestToPromise(tx.objectStore(STORES.nutritionDays).getAll())) as NutritionDay[];
        const closed = new Set(info.filter((d) => d.closedAt !== null).map((d) => d.dayKey));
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
      return db.transaction([STORES.dayMeals, STORES.foodPrefs], "readwrite", async (tx) => {
        const meals = tx.objectStore(STORES.dayMeals);
        for (const id of change.remove) meals.delete(id);
        for (const r of change.put) meals.put(r);
        const prefsStore = tx.objectStore(STORES.foodPrefs);
        const updated: FoodPrefs[] = [];
        for (const foodId of change.touchFoods) {
          const current = (await requestToPromise(prefsStore.get(foodId))) as FoodPrefs | undefined;
          const next: FoodPrefs = { foodId, lastUsedAt: now.toISOString(), useCount: (current?.useCount ?? 0) + 1, portions: current?.portions ?? [] };
          prefsStore.put(next);
          updated.push(next);
        }
        return updated;
      });
    },

    async closeDays(records, days) {
      for (const r of records) ensure(r, isDayMealRecord, "Registro de refeição");
      for (const d of days) ensure(d, isNutritionDayRecord, "Dia encerrado");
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
