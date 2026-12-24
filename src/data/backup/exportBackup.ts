import { isGameEvent } from "../../domain/game/eventos.ts";
import type { Database } from "../db/database.ts";
import { requestToPromise } from "../db/idb.ts";
import { BACKUP_STORES, type BackupData } from "../db/schema.ts";
import { createBackupFile } from "./backupFile.ts";
import type { BackupFile } from "./format.ts";

/** Lê todas as stores do backup em uma única transação (retrato consistente) e monta o arquivo. */
export async function exportBackup(db: Database, options: { appVersion: string; now: Date }): Promise<BackupFile> {
  const data = await db.transaction([...BACKUP_STORES], "readonly", async (tx) => {
    const out: BackupData = {};
    for (const store of BACKUP_STORES) out[store] = (await requestToPromise(tx.objectStore(store).getAll())) as unknown[];
    return out;
  });
  // Marcações de uma tarefa que não existe (deixadas por versões antigas) impediriam o arquivo de ser restaurado.
  const items = new Set((data.routineItems as Array<{ id?: unknown }>).map((i) => i?.id));
  data.routineChecks = (data.routineChecks as Array<{ itemId?: unknown }>).filter((c) => items.has(c?.itemId));
  // Um evento estragado também impediria; o jogo refaz o que faltar a partir do histórico.
  data.gameEvents = data.gameEvents!.filter(isGameEvent);
  return createBackupFile({ data, schemaVersion: db.version, appVersion: options.appVersion, now: options.now });
}

/** Quantidade atual de registros em cada store do backup (para a prévia da importação). */
export async function countBackupStores(db: Database): Promise<Record<string, number>> {
  return db.transaction([...BACKUP_STORES], "readonly", async (tx) => {
    const out: Record<string, number> = {};
    for (const store of BACKUP_STORES) out[store] = await requestToPromise(tx.objectStore(store).count());
    return out;
  });
}
