// Missões secundárias: cada oferta feita (docs/rpg-etapa2.md). A mudança de estado lê e grava na mesma transação: dois
// toques, ou duas abas, nunca concluem a mesma missão duas vezes.
import { advance, isMissionRecord, type MissionRecord, type MissionStep } from "../../domain/game/missoes.ts";
import type { DayKey } from "../../domain/time/dates.ts";
import type { Database } from "../db/database.ts";
import { DbError } from "../db/errors.ts";
import { requestToPromise } from "../db/idb.ts";
import { STORES } from "../db/schema.ts";

export interface MissionsRepository {
  load(): Promise<MissionRecord[]>;
  /** Grava a oferta do dia; se outra aba já fez a dela, vale a que está gravada. */
  offer(record: MissionRecord): Promise<MissionRecord>;
  /** Dá um passo na missão. `changed` é falso se ele não cabia: nada é gravado e `record` é o que está no banco. */
  step(id: string, step: MissionStep, today: DayKey, now: Date): Promise<{ record: MissionRecord; changed: boolean }>;
}

export function createMissionsRepository(db: Database): MissionsRepository {
  const read = async (tx: IDBTransaction, id: string): Promise<MissionRecord | null> => {
    const stored: unknown = await requestToPromise(tx.objectStore(STORES.missions).get(id));
    return isMissionRecord(stored) ? stored : null;
  };
  const put = (tx: IDBTransaction, record: MissionRecord) => {
    if (!isMissionRecord(record)) throw new DbError("transaction-failed", "Missão inválida não pode ser salva.");
    return requestToPromise(tx.objectStore(STORES.missions).put(record));
  };
  return {
    async load() {
      const all: unknown[] = await db.transaction(STORES.missions, "readonly", (tx) => requestToPromise(tx.objectStore(STORES.missions).getAll()));
      return all.filter(isMissionRecord);
    },
    offer(record) {
      return db.transaction(STORES.missions, "readwrite", async (tx) => {
        const stored = await read(tx, record.id);
        if (stored) return stored;
        await put(tx, record);
        return record;
      });
    },
    step(id, step, today, now) {
      return db.transaction(STORES.missions, "readwrite", async (tx) => {
        const stored = await read(tx, id);
        if (!stored) throw new DbError("transaction-failed", "Esta missão não existe mais.");
        const next = advance(stored, step, today, now);
        if (!next) return { record: stored, changed: false };
        await put(tx, next);
        return { record: next, changed: true };
      });
    },
  };
}
