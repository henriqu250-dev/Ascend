// Sequência de inicialização: abre o banco (com migrações), carrega os ajustes e pede armazenamento persistente.
import { openDatabase } from "../data/db/database.ts";
import { toDbError } from "../data/db/errors.ts";
import { createBackupLogRepository } from "../data/repositories/backupLogRepository.ts";
import { createSettingsRepository } from "../data/repositories/settingsRepository.ts";
import { readStorageStatus, requestPersistentStorage } from "../data/storage/storageStatus.ts";
import type { AppServices } from "./services.ts";
import { bootStore, lastExportStore, settingsStore, storageStore } from "./state.ts";

function readMeta(name: string): string {
  return document.querySelector<HTMLMetaElement>(`meta[name="${name}"]`)?.content ?? "";
}

export async function boot(): Promise<void> {
  bootStore.set({ status: "loading" });
  try {
    const db = await openDatabase({
      onBlocked: () => bootStore.set({ status: "blocked" }),
      onVersionChange: () => bootStore.set({ status: "stale" }),
    });
    const services: AppServices = {
      db,
      settings: createSettingsRepository(db),
      backupLog: createBackupLogRepository(db),
      appVersion: __APP_VERSION__,
      buildId: readMeta("ascend-build") || "dev",
    };
    const [settings, lastExport] = await Promise.all([services.settings.load(), services.backupLog.latest("export")]);
    settingsStore.set(settings);
    lastExportStore.set(lastExport);
    bootStore.set({ status: "ready", services });
    void requestPersistentStorage()
      .then(() => readStorageStatus())
      .then((status) => storageStore.set(status));
  } catch (e) {
    bootStore.set({ status: "error", error: toDbError(e, "open-failed") });
  }
}
