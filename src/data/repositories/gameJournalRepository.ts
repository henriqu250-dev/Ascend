// Jogo: o diário (store `gameJournal`, v12): o que uma edição de hoje apagaria e as atividades excluídas.
import { isJournalRecord, journalActivityId, journalDayId, withChange, withNames, withoutAward, type JournalActivity, type JournalChange, type JournalDay, type JournalRecord } from "../../domain/game/journal.ts";
import type { DayKey } from "../../domain/time/dates.ts";
import type { Database } from "../db/database.ts";
import { DbError } from "../db/errors.ts";
import { requestToPromise } from "../db/idb.ts";
import { STORES } from "../db/schema.ts";

export interface GameJournalRepository {
  load(): Promise<JournalRecord[]>;
  /** Antes de editar ou excluir uma tarefa, numa transação só: o que ela já rendeu e pedia hoje, e os nomes dela. */
  record(day: DayKey, change: JournalChange, names: readonly string[] | null, deleted: boolean): Promise<void>;
  /** Desmarcou: devolve o XP que estava guardado para essa marcação. */
  release(day: DayKey, activity: string, checkId: string, count: number): Promise<void>;
  /** Apaga os dias que já foram gravados como fechados. */
  prune(closed: readonly DayKey[]): Promise<void>;
}

export function createGameJournalRepository(db: Database): GameJournalRepository {
  const store = (tx: IDBTransaction) => tx.objectStore(STORES.gameJournal);
  const read = async <T extends JournalRecord>(tx: IDBTransaction, id: string): Promise<T | null> => {
    const v: unknown = await requestToPromise(store(tx).get(id));
    return isJournalRecord(v) ? (v as T) : null;
  };
  const put = async (tx: IDBTransaction, record: JournalRecord): Promise<void> => {
    const valid: (v: unknown) => boolean = isJournalRecord;
    if (!valid(record)) throw new DbError("transaction-failed", "Registro do diário do jogo inválido não pode ser salvo.");
    await requestToPromise(store(tx).put(record));
  };
  return {
    async load() {
      const all: unknown[] = await db.transaction(STORES.gameJournal, "readonly", (tx) => requestToPromise(store(tx).getAll()));
      return all.filter(isJournalRecord);
    },
    async record(day, change, names, deleted) {
      await db.transaction(STORES.gameJournal, "readwrite", async (tx) => {
        await put(tx, withChange(await read<JournalDay>(tx, journalDayId(day)), day, change));
        if (names) await put(tx, withNames(await read<JournalActivity>(tx, journalActivityId(change.activity)), change.activity, names, deleted ? day : null));
      });
    },
    async release(day, activity, checkId, count) {
      await db.transaction(STORES.gameJournal, "readwrite", async (tx) => {
        const record = await read<JournalDay>(tx, journalDayId(day));
        const next = record ? withoutAward(record, activity, checkId, count) : null;
        if (next) await put(tx, next);
      });
    },
    async prune(closed) {
      await db.transaction(STORES.gameJournal, "readwrite", async (tx) => {
        for (const day of closed) await requestToPromise(store(tx).delete(journalDayId(day)));
      });
    },
  };
}
