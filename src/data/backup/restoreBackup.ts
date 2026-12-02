import type { Database } from "../db/database.ts";
import { DbError } from "../db/errors.ts";
import { BACKUP_STORES } from "../db/schema.ts";
import type { ValidatedBackup } from "./format.ts";

/**
 * Substitui os dados atuais pelos do backup em UMA transação.
 * Se qualquer gravação falhar, o IndexedDB desfaz tudo e os dados anteriores permanecem intactos.
 */
export async function restoreBackup(db: Database, backup: ValidatedBackup): Promise<void> {
  if (backup.schemaVersion !== db.version) {
    throw new DbError("transaction-failed", `Backup na versão ${backup.schemaVersion}, banco na versão ${db.version}.`);
  }
  await db.transaction([...BACKUP_STORES], "readwrite", async (tx) => {
    for (const store of BACKUP_STORES) {
      const os = tx.objectStore(store);
      os.clear();
      for (const record of backup.data[store] ?? []) os.put(record);
    }
  });
}
