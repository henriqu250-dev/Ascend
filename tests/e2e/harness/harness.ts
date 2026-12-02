// Página de integração: expõe a camada de dados real para os testes no navegador.
// Não faz parte do build de produção.
import { openDatabase, readInstallInfo, readSchemaInfo } from "../../../src/data/db/database.ts";
import { requestToPromise } from "../../../src/data/db/idb.ts";
import { MIGRATIONS } from "../../../src/data/db/migrations.ts";
import { createBackupLogRepository } from "../../../src/data/repositories/backupLogRepository.ts";
import { createSettingsRepository } from "../../../src/data/repositories/settingsRepository.ts";
import { createNutritionRepository, FoodInUseError } from "../../../src/data/repositories/nutritionRepository.ts";
import { createBackupFile, readBackupFile } from "../../../src/data/backup/backupFile.ts";
import { exportBackup } from "../../../src/data/backup/exportBackup.ts";
import { restoreBackup } from "../../../src/data/backup/restoreBackup.ts";
import { mountCrash } from "./crash.tsx";

const harness = {
  openDatabase,
  readSchemaInfo,
  readInstallInfo,
  requestToPromise,
  MIGRATIONS,
  createSettingsRepository,
  createNutritionRepository,
  FoodInUseError,
  createBackupLogRepository,
  createBackupFile,
  readBackupFile,
  exportBackup,
  restoreBackup,
  mountCrash,
};

export type Harness = typeof harness;
(window as unknown as { __harness: Harness }).__harness = harness;
document.body.dataset.ready = "true";
