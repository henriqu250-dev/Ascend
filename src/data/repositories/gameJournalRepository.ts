// Jogo: o diário (store `gameJournal`, v12): o que uma edição de hoje apagaria e as atividades excluídas.
import {
  continuedBy,
  isJournalRecord,
  journalActivityId,
  journalDayId,
  journalRoutineId,
  withChange,
  withName,
  withoutAward,
  type DeletedTask,
  type JournalActivity,
  type JournalChange,
  type JournalDay,
  type JournalRecord,
} from "../../domain/game/journal.ts";
import type { GameDay } from "../../domain/game/days.ts";
import type { DayKey } from "../../domain/time/dates.ts";
import type { Database } from "../db/database.ts";
import { DbError } from "../db/errors.ts";
import { requestToPromise } from "../db/idb.ts";
import { STORES } from "../db/schema.ts";

export interface GameJournalRepository {
  load(): Promise<JournalRecord[]>;
  /**
   * Antes de editar ou excluir uma tarefa, numa transação só: o que ela já rendeu e pedia hoje (null se o jogo ainda não
   * começou), o nome que ela deixa e, na exclusão, como ela estava.
   */
  record(day: DayKey, change: JournalChange | null, left: { activity: string; name: string; deleted: DeletedTask | null } | null): Promise<void>;
  /** A mesma atividade continua noutra tarefa: o que o diário de hoje guardava passa para ela. */
  continueAs(day: DayKey, activity: string, itemId: string): Promise<void>;
  /** O relógio voltou: junta ao diário o que um dia reaberto valia. */
  reopen(days: ReadonlyArray<{ dayKey: DayKey; changes: readonly JournalChange[] }>): Promise<void>;
  /** Guarda a Rotina de dias que viraram e ainda não puderam ser gravados; um dia já guardado não muda. */
  keepRoutine(days: readonly GameDay[]): Promise<void>;
  /** Desmarcou: devolve o XP que estava guardado para essa marcação. */
  release(day: DayKey, activity: string, checkId: string, count: number): Promise<void>;
  /** Apaga registros que não servem mais. */
  prune(ids: readonly string[]): Promise<void>;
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
    async record(day, change, left) {
      await db.transaction(STORES.gameJournal, "readwrite", async (tx) => {
        if (change) await put(tx, withChange(await read<JournalDay>(tx, journalDayId(day)), day, change));
        if (left) await put(tx, withName(await read<JournalActivity>(tx, journalActivityId(left.activity)), left.activity, left.name, left.deleted && { on: day, last: left.deleted }));
      });
    },
    async continueAs(day, activity, itemId) {
      await db.transaction(STORES.gameJournal, "readwrite", async (tx) => {
        const record = await read<JournalDay>(tx, journalDayId(day));
        const next = record && continuedBy(record, activity, itemId);
        if (next) await put(tx, next);
      });
    },
    async reopen(days) {
      await db.transaction(STORES.gameJournal, "readwrite", async (tx) => {
        for (const { dayKey, changes } of days) {
          let record = await read<JournalDay>(tx, journalDayId(dayKey));
          for (const c of changes) record = withChange(record, dayKey, c);
          if (record) await put(tx, record);
        }
      });
    },
    async keepRoutine(days) {
      await db.transaction(STORES.gameJournal, "readwrite", async (tx) => {
        for (const day of days) {
          const id = journalRoutineId(day.dayKey);
          if (!(await read(tx, id))) await put(tx, { id, kind: "rotina", dayKey: day.dayKey, day });
        }
      });
    },
    async release(day, activity, checkId, count) {
      await db.transaction(STORES.gameJournal, "readwrite", async (tx) => {
        const record = await read<JournalDay>(tx, journalDayId(day));
        const next = record ? withoutAward(record, activity, checkId, count) : null;
        if (next) await put(tx, next);
      });
    },
    async prune(ids) {
      await db.transaction(STORES.gameJournal, "readwrite", async (tx) => {
        for (const id of ids) await requestToPromise(store(tx).delete(id));
      });
    },
  };
}
