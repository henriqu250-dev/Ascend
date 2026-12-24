// Página de integração: expõe a camada de dados real para os testes no navegador.
// Não faz parte do build de produção.
import { openDatabase, readInstallInfo, readSchemaInfo } from "../../../src/data/db/database.ts";
import { requestToPromise } from "../../../src/data/db/idb.ts";
import { MIGRATIONS } from "../../../src/data/db/migrations.ts";
import { createBackupLogRepository } from "../../../src/data/repositories/backupLogRepository.ts";
import { createSettingsRepository } from "../../../src/data/repositories/settingsRepository.ts";
import { createNutritionRepository, FoodInUseError } from "../../../src/data/repositories/nutritionRepository.ts";
import { ActiveSessionError, createTrainingRepository, ExerciseInUseError, SessionConflictError } from "../../../src/data/repositories/trainingRepository.ts";
import * as trainingProgram from "../../../src/domain/training/program.ts";
import * as trainingSession from "../../../src/domain/training/session.ts";
import { defaultTrainingPrefs } from "../../../src/domain/training/types.ts";
import { createBackupFile, readBackupFile } from "../../../src/data/backup/backupFile.ts";
import { exportBackup } from "../../../src/data/backup/exportBackup.ts";
import { restoreBackup } from "../../../src/data/backup/restoreBackup.ts";
import { mountCrash } from "./crash.tsx";
import { createRoutineRepository } from "../../../src/data/repositories/routineRepository.ts";
import { createGameDaysRepository } from "../../../src/data/repositories/gameDaysRepository.ts";
import { createGameEventsRepository } from "../../../src/data/repositories/gameEventsRepository.ts";
import { createGameRepository } from "../../../src/data/repositories/gameRepository.ts";
import { newGameRecord } from "../../../src/domain/game/record.ts";
import { createEncounterRepository } from "../../../src/data/repositories/encounterRepository.ts";
import { emptySeen } from "../../../src/domain/game/encontro.ts";
import * as routineDomain from "../../../src/domain/routine/routine.ts";
import { EXERCISE_DEMOS } from "../../../src/domain/training/demos/catalog.ts";
import { drawFrame, trajectory } from "../../../src/features/training/library/demoRender.ts";

/**
 * Desenha um quadro de uma demonstração num canvas novo, pela placa de vídeo ou pelo processador, e
 * conta os pixels por tipo: tudo o que está desenhado (opaco), claro, rosa forte, rosa claro. Devolve também as
 * máscaras (1 byte por pixel) para comparar os dois desenhos.
 */
function demoPixels(key: string, t: number, yaw: number, pitch: number, width: number, force: "gl" | "cpu") {
  const demo = EXERCISE_DEMOS.find((d) => d.key === key)!;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = Math.round(width * 0.75);
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  const info = drawFrame(ctx, canvas.width, canvas.height, demo, { time: demo.cycleSec * t, camera: { yaw, pitch } }, trajectory(demo), { accent: "#ff4f9a", worked: demo.worked!, side: demo.workingSide }, force);
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  const n = canvas.width * canvas.height;
  const opaque = new Uint8Array(n);
  const light = new Uint8Array(n);
  const strong = new Uint8Array(n);
  const soft = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const a = data[i * 4 + 3]! / 255;
    if (a < 0.5) continue;
    opaque[i] = 1;
    const r = data[i * 4]! / a;
    const g = data[i * 4 + 1]! / a;
    const b = data[i * 4 + 2]! / a;
    if (r > 200 && g < 120 && b > 110 && b < 200) strong[i] = 1;
    else if (r > 220 && g >= 120 && g < 200 && b > 160 && r - g > 40) soft[i] = 1;
    else if (r > 140 && Math.abs(r - g) < 14 && Math.abs(g - b) < 16) light[i] = 1;
  }
  return { renderer: info.renderer, pixels: info.pixels, opaque: [...opaque], light: [...light], strong: [...strong], soft: [...soft] };
}

const harness = {
  openDatabase,
  readSchemaInfo,
  readInstallInfo,
  requestToPromise,
  MIGRATIONS,
  createSettingsRepository,
  createNutritionRepository,
  FoodInUseError,
  createTrainingRepository,
  createRoutineRepository,
  routineDomain,
  createGameDaysRepository,
  createGameEventsRepository,
  createGameRepository,
  newGameRecord,
  createEncounterRepository,
  emptySeen,
  ExerciseInUseError,
  ActiveSessionError,
  SessionConflictError,
  trainingProgram,
  trainingSession,
  defaultTrainingPrefs,
  createBackupLogRepository,
  createBackupFile,
  readBackupFile,
  exportBackup,
  restoreBackup,
  mountCrash,
  EXERCISE_DEMOS,
  demoPixels,
};

export type Harness = typeof harness;
(window as unknown as { __harness: Harness }).__harness = harness;
document.body.dataset.ready = "true";
