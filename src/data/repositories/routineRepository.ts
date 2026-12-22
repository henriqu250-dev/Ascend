// Acesso aos dados da Rotina. Os itens são poucos e ficam todos em memória; das marcações, só as dos
// períodos de agora (o dia, a semana, o mês e as dos deveres de uma vez só) são lidas.
import { isRoutineCheckRecord, isRoutineItemRecord } from "../../domain/routine/routine.ts";
import type { RoutineCheck, RoutineItem } from "../../domain/routine/types.ts";
import type { Database } from "../db/database.ts";
import { DbError } from "../db/errors.ts";
import { requestToPromise } from "../db/idb.ts";
import { STORES } from "../db/schema.ts";

export interface RoutineRepository {
  /** Todos os itens e as marcações das chaves pedidas. */
  loadAll(keys: readonly string[]): Promise<{ items: RoutineItem[]; checks: RoutineCheck[] }>;
  /** Grava o item e, na mesma transação, as marcações que mudam com ele. */
  saveItem(item: RoutineItem, checks?: readonly RoutineCheck[]): Promise<void>;
  /** Vários itens numa transação só (reordenar). */
  saveItems(items: readonly RoutineItem[]): Promise<void>;
  /** Exclui o item e todas as marcações dele. */
  deleteItem(id: string): Promise<void>;
  /** Grava a marcação, só se o item dela existe; null apaga a marcação `id`. */
  setCheck(id: string, next: RoutineCheck | null): Promise<void>;
}

function ensure<T>(value: T, valid: (v: unknown) => boolean, what: string): T {
  if (!valid(value)) throw new DbError("transaction-failed", `${what} em formato inválido não pode ser salvo.`);
  return value;
}

export function createRoutineRepository(db: Database): RoutineRepository {
  return {
    async loadAll(keys) {
      return db.transaction([STORES.routineItems, STORES.routineChecks], "readonly", async (tx) => {
        const items = (await requestToPromise(tx.objectStore(STORES.routineItems).getAll())) as unknown[];
        const index = tx.objectStore(STORES.routineChecks).index("by_period");
        const checks = (await Promise.all(keys.map((k) => requestToPromise(index.getAll(k))))).flat() as unknown[];
        return { items: items.filter(isRoutineItemRecord), checks: checks.filter(isRoutineCheckRecord) };
      });
    },
    async saveItem(item, checks = []) {
      ensure(item, isRoutineItemRecord, "Item da Rotina");
      for (const c of checks) ensure(c, (v) => isRoutineCheckRecord(v) && v.itemId === item.id, "Marcação da Rotina");
      await db.transaction([STORES.routineItems, STORES.routineChecks], "readwrite", async (tx) => {
        await requestToPromise(tx.objectStore(STORES.routineItems).put(item));
        for (const c of checks) await requestToPromise(tx.objectStore(STORES.routineChecks).put(c));
      });
    },
    async saveItems(items) {
      for (const i of items) ensure(i, isRoutineItemRecord, "Item da Rotina");
      await db.transaction(STORES.routineItems, "readwrite", async (tx) => {
        const store = tx.objectStore(STORES.routineItems);
        await Promise.all(items.map((i) => requestToPromise(store.put(i))));
      });
    },
    async deleteItem(id) {
      await db.transaction([STORES.routineItems, STORES.routineChecks], "readwrite", async (tx) => {
        const checks = tx.objectStore(STORES.routineChecks);
        const ids = (await requestToPromise(checks.index("by_item").getAllKeys(id))) as IDBValidKey[];
        await Promise.all(ids.map((k) => requestToPromise(checks.delete(k))));
        await requestToPromise(tx.objectStore(STORES.routineItems).delete(id));
      });
    },
    async setCheck(id, next) {
      if (next) ensure(next, isRoutineCheckRecord, "Marcação da Rotina");
      await db.transaction([STORES.routineItems, STORES.routineChecks], "readwrite", async (tx) => {
        const store = tx.objectStore(STORES.routineChecks);
        if (next && (await requestToPromise(tx.objectStore(STORES.routineItems).get(next.itemId))) === undefined) {
          throw new DbError("transaction-failed", "A tarefa desta marcação não existe mais.");
        }
        if (next) await requestToPromise(store.put(next));
        else await requestToPromise(store.delete(id));
      });
    },
  };
}
