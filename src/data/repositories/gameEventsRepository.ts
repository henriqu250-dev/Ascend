// Jogo: os eventos das atividades (store `gameEvents`, v14; docs/rpg-etapa7.md). Conferir e apresentar leem e gravam na
// mesma transação: duas abas, ou o app fechado no meio, nunca deixam um evento repetido nem pela metade.
import { isGameEvent, presented, reconcile, windowStart, type ActivityDone, type GameEvent } from "../../domain/game/eventos.ts";
import type { DayKey } from "../../domain/time/dates.ts";
import type { Database } from "../db/database.ts";
import { DbError } from "../db/errors.ts";
import { requestToPromise } from "../db/idb.ts";
import { STORES } from "../db/schema.ts";

export interface GameEventsRepository {
  load(): Promise<GameEvent[]>;
  /** Deixa o registro igual ao que as atividades dizem e devolve os eventos de hoje. Repetir não muda nada. */
  sync(done: readonly ActivityDone[], today: DayKey, now: Date): Promise<GameEvent[]>;
  /** A luta destes eventos já foi mostrada. Um que não está mais esperando fica como está. */
  present(ids: readonly string[], now: Date): Promise<void>;
}

export function createGameEventsRepository(db: Database): GameEventsRepository {
  const store = (tx: IDBTransaction) => tx.objectStore(STORES.gameEvents);
  const put = async (tx: IDBTransaction, events: readonly GameEvent[]) => {
    if (!events.every((e) => isGameEvent(e))) throw new DbError("transaction-failed", "Evento do jogo inválido não pode ser salvo.");
    // todos de uma vez: na primeira abertura depois da atualização pode ser um ano inteiro
    await Promise.all(events.map((e) => requestToPromise(store(tx).put(e))));
  };
  return {
    async load() {
      const all: unknown[] = await db.transaction(STORES.gameEvents, "readonly", (tx) => requestToPromise(store(tx).getAll()));
      return all.filter(isGameEvent);
    },
    sync(done, today, now) {
      return db.transaction(STORES.gameEvents, "readwrite", async (tx) => {
        const known = new Set((await requestToPromise(store(tx).getAllKeys())).map(String));
        const rows: unknown[] = [
          ...(await requestToPromise(store(tx).index("by_day").getAll(IDBKeyRange.bound(windowStart(today), today)))),
          ...(await requestToPromise(store(tx).index("by_state").getAll("pendente"))),
          ...(await requestToPromise(store(tx).index("by_state").getAll("desfeito"))),
        ];
        // Um registro estragado não conta como existente: a atividade o refaz.
        for (const r of rows) if (!isGameEvent(r)) known.delete(String((r as { id?: unknown } | null)?.id));
        const events = new Map(rows.filter(isGameEvent).map((e) => [e.id, e]));
        const changed = reconcile([...events.values()], known, done, today, now);
        await put(tx, changed);
        for (const e of changed) events.set(e.id, e);
        return [...events.values()].filter((e) => e.dayKey === today);
      });
    },
    present(ids, now) {
      return db.transaction(STORES.gameEvents, "readwrite", async (tx) => {
        for (const id of new Set(ids)) {
          const stored: unknown = await requestToPromise(store(tx).get(id));
          const next = isGameEvent(stored) ? presented(stored, now) : null;
          if (next) await put(tx, [next]);
        }
      });
    },
  };
}
