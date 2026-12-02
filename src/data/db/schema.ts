// Nomes do banco e das stores. Toda mudança de estrutura passa por uma migração em migrations.ts.

export const DB_NAME = "ascend";

export const STORES = {
  /** Informações do próprio banco (versão do schema, instalação). Não entra no backup. */
  meta: "meta",
  /** Ajustes do app (registro único). */
  settings: "settings",
  /** Histórico de exportações e importações deste aparelho. Não entra no backup. */
  backupLog: "backupLog",
} as const;

export type StoreName = (typeof STORES)[keyof typeof STORES];

/**
 * Stores que fazem parte do backup, na ordem em que são gravadas na importação.
 * Cada nova fase acrescenta aqui as stores de dados do usuário.
 */
export const BACKUP_STORES = [STORES.settings] as const;
export type BackupStoreName = (typeof BACKUP_STORES)[number];

/** Dados de um backup: registros por store. */
export type BackupData = Record<string, unknown[]>;
