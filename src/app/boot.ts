// Sequência de inicialização: abre o banco (com migrações), carrega os ajustes e pede armazenamento persistente.
import { openDatabase } from "../data/db/database.ts";
import { toDbError } from "../data/db/errors.ts";
import { createBackupLogRepository } from "../data/repositories/backupLogRepository.ts";
import { createNutritionRepository } from "../data/repositories/nutritionRepository.ts";
import { createGameDaysRepository } from "../data/repositories/gameDaysRepository.ts";
import { createGameEventsRepository } from "../data/repositories/gameEventsRepository.ts";
import { createMissionsRepository } from "../data/repositories/missionsRepository.ts";
import { createGameJournalRepository } from "../data/repositories/gameJournalRepository.ts";
import { createGameRepository } from "../data/repositories/gameRepository.ts";
import { createSquareRepository } from "../data/repositories/squareRepository.ts";
import { createEncounterRepository } from "../data/repositories/encounterRepository.ts";
import { createRoutineRepository } from "../data/repositories/routineRepository.ts";
import { createSettingsRepository } from "../data/repositories/settingsRepository.ts";
import { createTrainingRepository } from "../data/repositories/trainingRepository.ts";
import { ensureDaysClosed, loadNutrition, todayKey } from "../features/nutrition/state.ts";
import { loadTraining } from "../features/training/state.ts";
import { loadRoutine } from "../features/routine/state.ts";
import { ensureGameDays } from "../features/game/load.ts";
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
      nutrition: createNutritionRepository(db),
      training: createTrainingRepository(db),
      routine: createRoutineRepository(db),
      game: createGameRepository(db),
      gameDays: createGameDaysRepository(db),
      gameJournal: createGameJournalRepository(db),
      missions: createMissionsRepository(db),
      gameEvents: createGameEventsRepository(db),
      encounter: createEncounterRepository(db),
      square: createSquareRepository(db),
      appVersion: __APP_VERSION__,
      buildId: readMeta("ascend-build") || "dev",
    };
    const [settings, lastExport] = await Promise.all([services.settings.load(), services.backupLog.latest("export")]);
    settingsStore.set(settings);
    lastExportStore.set(lastExport);
    await loadNutrition(services.nutrition);
    await ensureDaysClosed(services.nutrition, todayKey());
    await loadTraining(services.training);
    await loadRoutine(services.routine);
    // Antes de qualquer edição: os dias que viraram ficam gravados como foram.
    await ensureGameDays(services);
    bootStore.set({ status: "ready", services });
    void requestPersistentStorage()
      .then(() => readStorageStatus())
      .then((status) => storageStore.set(status));
  } catch (e) {
    bootStore.set({ status: "error", error: toDbError(e, "open-failed") });
  }
}
