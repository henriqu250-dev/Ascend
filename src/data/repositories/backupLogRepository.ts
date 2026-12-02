import type { Database } from "../db/database.ts";
import { requestToPromise } from "../db/idb.ts";
import { STORES } from "../db/schema.ts";

export interface BackupLogEntry {
  id: string;
  kind: "export" | "import";
  at: string;
  schemaVersion: number;
  checksum: string;
  counts: Record<string, number>;
  fileName: string;
}

export interface BackupLogRepository {
  add(entry: BackupLogEntry): Promise<void>;
  /** Entrada mais recente (de qualquer tipo, ou do tipo informado). */
  latest(kind?: BackupLogEntry["kind"]): Promise<BackupLogEntry | undefined>;
}

export function createBackupLogRepository(db: Database): BackupLogRepository {
  return {
    async add(entry) {
      await db.transaction(STORES.backupLog, "readwrite", (tx) => requestToPromise(tx.objectStore(STORES.backupLog).add(entry)));
    },
    async latest(kind) {
      return db.transaction(STORES.backupLog, "readonly", (tx) => {
        const index = tx.objectStore(STORES.backupLog).index("by_at");
        return new Promise<BackupLogEntry | undefined>((resolve, reject) => {
          const req = index.openCursor(null, "prev");
          req.onerror = () => reject(req.error);
          req.onsuccess = () => {
            const cursor = req.result;
            if (!cursor) return resolve(undefined);
            const entry = cursor.value as BackupLogEntry;
            if (!kind || entry.kind === kind) return resolve(entry);
            cursor.continue();
          };
        });
      });
    },
  };
}
