// Ações de backup usadas pela interface: exportar, ler um arquivo escolhido e aplicar a importação.
import { lastExportStore, settingsStore } from "../../app/state.ts";
import type { AppServices } from "../../app/services.ts";
import { backupFileName, readBackupFile, serializeBackupFile } from "../../data/backup/backupFile.ts";
import { countBackupStores, exportBackup } from "../../data/backup/exportBackup.ts";
import { MAX_BACKUP_BYTES, type ReadBackupResult, type ValidatedBackup } from "../../data/backup/format.ts";
import { restoreBackup } from "../../data/backup/restoreBackup.ts";
import type { BackupLogEntry } from "../../data/repositories/backupLogRepository.ts";
import { dayKey, deviceTimeZone, formatTime } from "../../domain/time/dates.ts";
import { ensureDaysClosed, loadNutrition, todayKey } from "../nutrition/state.ts";
import { loadTraining } from "../training/state.ts";
import { ensureGameDays } from "../game/load.ts";
import { announceRoutine, loadRoutine } from "../routine/state.ts";

function downloadText(text: string, fileName: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.rel = "noopener";
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export async function exportCurrentData(services: AppServices, now = new Date()): Promise<BackupLogEntry> {
  // O que foi feito desde a última vez que o jogo foi lido também vai no arquivo.
  await ensureGameDays(services, now);
  const file = await exportBackup(services.db, { appVersion: services.appVersion, now });
  const tz = deviceTimeZone();
  const fileName = backupFileName(dayKey(now, tz), formatTime(now, tz));
  downloadText(serializeBackupFile(file), fileName);
  const entry: BackupLogEntry = {
    id: crypto.randomUUID(),
    kind: "export",
    at: file.createdAt,
    schemaVersion: file.schemaVersion,
    checksum: file.checksum.value,
    counts: file.counts,
    fileName,
  };
  await services.backupLog.add(entry);
  lastExportStore.set(entry);
  return entry;
}

/** Lê e valida o arquivo escolhido. Não grava nada. */
export async function readImportFile(file: File): Promise<ReadBackupResult> {
  if (file.size > MAX_BACKUP_BYTES) {
    return { ok: false, problem: { code: "too-large", message: "O arquivo é grande demais para ser um backup do ASCEND." } };
  }
  return readBackupFile(await file.text());
}

export function currentCounts(services: AppServices): Promise<Record<string, number>> {
  return countBackupStores(services.db);
}

/** Substitui os dados (transação única) e recarrega o estado da interface a partir do banco. */
export async function applyImport(services: AppServices, backup: ValidatedBackup, fileName: string): Promise<void> {
  await restoreBackup(services.db, backup);
  settingsStore.set(await services.settings.load());
  // A Rotina em memória é a do backup daqui em diante: um item antigo na tela receberia marcações sem dono.
  await loadRoutine(services.routine);
  announceRoutine();
  await loadNutrition(services.nutrition);
  await ensureDaysClosed(services.nutrition, todayKey());
  await loadTraining(services.training);
  await ensureGameDays(services);
  await services.backupLog.add({
    id: crypto.randomUUID(),
    kind: "import",
    at: new Date().toISOString(),
    schemaVersion: backup.schemaVersion,
    checksum: backup.checksum,
    counts: backup.counts,
    fileName,
  });
}

const STORE_LABELS: Record<string, { name: string; one: string; many: string }> = {
  settings: { name: "Ajustes", one: "registro", many: "registros" },
  foods: { name: "Alimentos próprios", one: "alimento", many: "alimentos" },
  foodPrefs: { name: "Uso e medidas de alimentos", one: "registro", many: "registros" },
  diets: { name: "Dietas", one: "dieta", many: "dietas" },
  mealPlan: { name: "Refeições das dietas", one: "refeição", many: "refeições" },
  dayMeals: { name: "Registros de refeições", one: "registro", many: "registros" },
  nutritionGoals: { name: "Metas", one: "registro", many: "registros" },
  nutritionPrefs: { name: "Dieta ativa", one: "registro", many: "registros" },
  nutritionDays: { name: "Dias da alimentação", one: "dia", many: "dias" },
  customExercises: { name: "Exercícios personalizados", one: "exercício", many: "exercícios" },
  exercisePrefs: { name: "Favoritos e recentes", one: "exercício", many: "exercícios" },
  trainingPrograms: { name: "Fichas de treino", one: "ficha", many: "fichas" },
  trainingPrefs: { name: "Preferências do treino", one: "registro", many: "registros" },
  trainingSessions: { name: "Treinos registrados", one: "treino", many: "treinos" },
  routineItems: { name: "Itens da rotina", one: "item", many: "itens" },
  routineChecks: { name: "Marcações da rotina", one: "marcação", many: "marcações" },
  game: { name: "Jogo", one: "registro", many: "registros" },
  gameDays: { name: "Dias do jogo", one: "dia", many: "dias" },
  gameJournal: { name: "Diário do jogo", one: "registro", many: "registros" },
  missions: { name: "Missões da vila", one: "missão", many: "missões" },
  gameEvents: { name: "Eventos do jogo", one: "evento", many: "eventos" },
};

export function storeLabel(store: string): { name: string; one: string; many: string } {
  return STORE_LABELS[store] ?? { name: store, one: "registro", many: "registros" };
}
