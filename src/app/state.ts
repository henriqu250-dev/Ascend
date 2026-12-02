// Estado global da interface (fora do React, lido com useStore).
import type { DbError } from "../data/db/errors.ts";
import type { BackupLogEntry } from "../data/repositories/backupLogRepository.ts";
import type { StorageStatus } from "../data/storage/storageStatus.ts";
import type { Settings } from "../domain/settings/settings.ts";
import { createStore } from "../ui/store.ts";
import type { AppServices } from "./services.ts";

export type BootState =
  | { status: "loading" }
  | { status: "ready"; services: AppServices }
  | { status: "error"; error: DbError }
  /** Outra aba aberta com a versão antiga está impedindo a atualização do banco. */
  | { status: "blocked" }
  /** Outra aba atualizou o banco; esta precisa recarregar. */
  | { status: "stale" };

export const bootStore = createStore<BootState>({ status: "loading" });

/** Ajustes carregados (null até a inicialização terminar). */
export const settingsStore = createStore<Settings | null>(null);

/** Última exportação de backup deste aparelho. */
export const lastExportStore = createStore<BackupLogEntry | undefined>(undefined);

/** Resultado do pedido de armazenamento persistente feito na inicialização. */
export const storageStore = createStore<StorageStatus | null>(null);
