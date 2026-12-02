// Formato do arquivo de backup do ASCEND (JSON).
import type { BackupData } from "../db/schema.ts";

export const BACKUP_FORMAT = "ascend-backup";
export const BACKUP_FORMAT_VERSION = 1;
export const MAX_BACKUP_BYTES = 50 * 1024 * 1024;

export interface PlainContent {
  kind: "plain";
  data: BackupData;
}

/**
 * Reservado para o backup criptografado (fase futura): os mesmos dados, cifrados com AES-GCM
 * e chave derivada da senha por PBKDF2. O checksum continua calculado sobre os dados em claro
 * e é conferido depois de decifrar.
 */
export interface EncryptedContent {
  kind: "aes-gcm";
  kdf: { name: "PBKDF2"; hash: "SHA-256"; iterations: number; salt: string };
  iv: string;
  ciphertext: string;
}

export type BackupContent = PlainContent | EncryptedContent;

export interface BackupFile {
  format: typeof BACKUP_FORMAT;
  formatVersion: number;
  app: { name: "ASCEND"; version: string };
  /** Versão do schema do banco no momento da exportação. */
  schemaVersion: number;
  createdAt: string;
  /** Quantidade de registros por store (conferida na importação). */
  counts: Record<string, number>;
  /** SHA-256 do JSON canônico de { schemaVersion, data }. */
  checksum: { algorithm: "SHA-256"; value: string };
  content: BackupContent;
}

/** Backup lido, conferido e convertido para o schema atual; pronto para restaurar. */
export interface ValidatedBackup {
  createdAt: string;
  appVersion: string;
  /** Versão do schema em que o backup foi gerado. */
  sourceSchemaVersion: number;
  /** Versão do schema dos dados em `data` (sempre a atual). */
  schemaVersion: number;
  checksum: string;
  counts: Record<string, number>;
  data: BackupData;
}

export type BackupProblemCode =
  | "too-large"
  | "not-json"
  | "not-backup"
  | "unsupported-format"
  | "newer-schema"
  | "encrypted-unsupported"
  | "checksum-mismatch"
  | "invalid-data";

export interface BackupProblem {
  code: BackupProblemCode;
  message: string;
  detail?: string;
}

export type ReadBackupResult = { ok: true; backup: ValidatedBackup } | { ok: false; problem: BackupProblem };

/** Valida todos os registros de uma store; devolve a descrição do problema ou null. */
export type StoreValidator = (records: unknown[]) => string | null;
