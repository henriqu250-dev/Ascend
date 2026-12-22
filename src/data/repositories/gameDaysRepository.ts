// Jogo: os dias que já viraram (store `gameDays`, v11). Um dia gravado só muda para somar um treino que passou a contar.
import { CLOCK_GUARD_DAYS, isFrozenDay, type DayChange, type FrozenDay } from "../../domain/game/days.ts";
import { addDays, type DayKey } from "../../domain/time/dates.ts";
import type { Database } from "../db/database.ts";
import { DbError } from "../db/errors.ts";
import { requestToPromise } from "../db/idb.ts";
import { STORES } from "../db/schema.ts";

export interface GameDaysRepository {
  /** Os dias gravados, em ordem. */
  load(): Promise<FrozenDay[]>;
  /**
   * Grava as mudanças numa transação só. Um dia que outra aba gravou no meio do caminho não é trocado. Dias gravados que
   * ainda não viraram (o relógio estava adiantado) são reabertos.
   */
  save(changes: readonly DayChange[], today: DayKey): Promise<void>;
}

export function createGameDaysRepository(db: Database): GameDaysRepository {
  return {
    async load() {
      const all: unknown[] = await db.transaction(STORES.gameDays, "readonly", (tx) => requestToPromise(tx.objectStore(STORES.gameDays).getAll()));
      return all.filter(isFrozenDay);
    },
    async save(changes, today) {
      const valid: (v: unknown) => boolean = isFrozenDay;
      if (!changes.every((c) => valid(c.next))) throw new DbError("transaction-failed", "Dia do jogo inválido não pode ser salvo.");
      await db.transaction(STORES.gameDays, "readwrite", async (tx) => {
        const store = tx.objectStore(STORES.gameDays);
        await requestToPromise(store.delete(IDBKeyRange.bound(today, addDays(today, CLOCK_GUARD_DAYS))));
        for (const { next, base } of changes) {
          const current: unknown = await requestToPromise(store.get(next.dayKey));
          const same = base === null ? current === undefined : JSON.stringify(current) === JSON.stringify(base);
          if (same) await requestToPromise(store.put(next));
        }
      });
    },
  };
}
