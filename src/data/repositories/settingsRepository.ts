import { defaultSettings, isSettingsRecord, SETTINGS_ID, type Settings } from "../../domain/settings/settings.ts";
import type { Database } from "../db/database.ts";
import { DbError } from "../db/errors.ts";
import { requestToPromise } from "../db/idb.ts";
import { STORES } from "../db/schema.ts";

export interface SettingsRepository {
  /** Lê os ajustes; se ainda não existem, grava e devolve os padrões. */
  load(): Promise<Settings>;
  save(settings: Settings): Promise<Settings>;
}

export function createSettingsRepository(db: Database, now: () => Date = () => new Date()): SettingsRepository {
  return {
    async load() {
      return db.transaction(STORES.settings, "readwrite", async (tx) => {
        const store = tx.objectStore(STORES.settings);
        const stored: unknown = await requestToPromise(store.get(SETTINGS_ID));
        if (stored === undefined) {
          const defaults = defaultSettings(now());
          await requestToPromise(store.put(defaults));
          return defaults;
        }
        if (!isSettingsRecord(stored)) {
          throw new DbError("transaction-failed", "Os ajustes salvos estão em um formato inesperado.");
        }
        return stored;
      });
    },
    async save(settings) {
      if (!isSettingsRecord(settings)) throw new DbError("transaction-failed", "Ajustes inválidos não podem ser salvos.");
      await db.transaction(STORES.settings, "readwrite", (tx) => requestToPromise(tx.objectStore(STORES.settings).put(settings)));
      return settings;
    },
  };
}
