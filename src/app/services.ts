import { createContext, useContext } from "react";
import type { Database } from "../data/db/database.ts";
import type { BackupLogRepository } from "../data/repositories/backupLogRepository.ts";
import type { SquareRepository } from "../data/repositories/squareRepository.ts";
import type { EncounterRepository } from "../data/repositories/encounterRepository.ts";
import type { GameDaysRepository } from "../data/repositories/gameDaysRepository.ts";
import type { GameEventsRepository } from "../data/repositories/gameEventsRepository.ts";
import type { MissionsRepository } from "../data/repositories/missionsRepository.ts";
import type { GameJournalRepository } from "../data/repositories/gameJournalRepository.ts";
import type { GameRepository } from "../data/repositories/gameRepository.ts";
import type { NutritionRepository } from "../data/repositories/nutritionRepository.ts";
import type { RoutineRepository } from "../data/repositories/routineRepository.ts";
import type { SettingsRepository } from "../data/repositories/settingsRepository.ts";
import type { TrainingRepository } from "../data/repositories/trainingRepository.ts";

/** Dependências do app disponíveis depois da inicialização. As telas não acessam o IndexedDB diretamente. */
export interface AppServices {
  db: Database;
  settings: SettingsRepository;
  backupLog: BackupLogRepository;
  nutrition: NutritionRepository;
  training: TrainingRepository;
  routine: RoutineRepository;
  game: GameRepository;
  /** Os dias que já viraram, gravados. */
  gameDays: GameDaysRepository;
  /** O que as edições de hoje apagariam e as atividades excluídas. */
  gameJournal: GameJournalRepository;
  /** As missões secundárias oferecidas. */
  missions: MissionsRepository;
  gameEvents: GameEventsRepository;
  /** O que este aparelho já mostrou hoje na aba Jogo (fora do backup). */
  encounter: EncounterRepository;
  square: SquareRepository;
  appVersion: string;
  buildId: string;
}

export const ServicesContext = createContext<AppServices | null>(null);

export function useServices(): AppServices {
  const services = useContext(ServicesContext);
  if (!services) throw new Error("useServices fora do ServicesContext");
  return services;
}
