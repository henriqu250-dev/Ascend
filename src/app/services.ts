import { createContext, useContext } from "react";
import type { Database } from "../data/db/database.ts";
import type { BackupLogRepository } from "../data/repositories/backupLogRepository.ts";
import type { SettingsRepository } from "../data/repositories/settingsRepository.ts";

/** Dependências do app disponíveis depois da inicialização. As telas não acessam o IndexedDB diretamente. */
export interface AppServices {
  db: Database;
  settings: SettingsRepository;
  backupLog: BackupLogRepository;
  appVersion: string;
  buildId: string;
}

export const ServicesContext = createContext<AppServices | null>(null);

export function useServices(): AppServices {
  const services = useContext(ServicesContext);
  if (!services) throw new Error("useServices fora do ServicesContext");
  return services;
}
