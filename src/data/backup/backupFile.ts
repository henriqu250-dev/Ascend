// Criação e leitura (com validação completa) do arquivo de backup. Sem acesso ao banco.
import { isIsoDateTime, isPlainObject } from "../../domain/shared/validation.ts";
import { LATEST_VERSION, upgradeBackupData } from "../db/migrations.ts";
import { BACKUP_STORES, type BackupData } from "../db/schema.ts";
import { canonicalJson } from "./canonicalJson.ts";
import { sha256Hex } from "./checksum.ts";
import {
  BACKUP_FORMAT,
  BACKUP_FORMAT_VERSION,
  MAX_BACKUP_BYTES,
  type BackupFile,
  type BackupProblem,
  type ReadBackupResult,
  type StoreValidator,
} from "./format.ts";
import { crossCheck, STORE_VALIDATORS } from "./validators.ts";

export function checksumOf(schemaVersion: number, data: BackupData): Promise<string> {
  return sha256Hex(canonicalJson({ schemaVersion, data }));
}

export function countRecords(data: BackupData): Record<string, number> {
  return Object.fromEntries(Object.entries(data).map(([store, records]) => [store, records.length]));
}

export async function createBackupFile(args: { data: BackupData; schemaVersion: number; appVersion: string; now: Date }): Promise<BackupFile> {
  return {
    format: BACKUP_FORMAT,
    formatVersion: BACKUP_FORMAT_VERSION,
    app: { name: "ASCEND", version: args.appVersion },
    schemaVersion: args.schemaVersion,
    createdAt: args.now.toISOString(),
    counts: countRecords(args.data),
    checksum: { algorithm: "SHA-256", value: await checksumOf(args.schemaVersion, args.data) },
    content: { kind: "plain", data: args.data },
  };
}

export function serializeBackupFile(file: BackupFile): string {
  return JSON.stringify(file, null, 2);
}

/** Ex.: ascend-backup-2026-12-01-2140.json (horário local informado). */
export function backupFileName(localDayKey: string, localTime: string): string {
  return `ascend-backup-${localDayKey}-${localTime.replace(":", "")}.json`;
}

export interface ReadOptions {
  latestSchemaVersion?: number;
  knownStores?: readonly string[];
  validators?: Record<string, StoreValidator>;
  upgrade?: (data: BackupData, fromVersion: number) => BackupData;
  crossCheck?: (data: BackupData) => string | null;
  maxBytes?: number;
}

const fail = (code: BackupProblem["code"], message: string, detail?: string): ReadBackupResult => ({
  ok: false,
  problem: detail ? { code, message, detail } : { code, message },
});

/**
 * Lê o texto de um arquivo de backup e confere tudo antes de qualquer gravação:
 * formato, versões, checksum SHA-256, contagens e cada registro (já convertido ao schema atual).
 */
export async function readBackupFile(text: string, options: ReadOptions = {}): Promise<ReadBackupResult> {
  const latest = options.latestSchemaVersion ?? LATEST_VERSION;
  const knownStores = options.knownStores ?? BACKUP_STORES;
  const validators: Record<string, StoreValidator | undefined> = options.validators ?? STORE_VALIDATORS;
  const upgrade = options.upgrade ?? upgradeBackupData;
  const maxBytes = options.maxBytes ?? MAX_BACKUP_BYTES;

  if (text.length > maxBytes) return fail("too-large", "O arquivo é grande demais para ser um backup do ASCEND.");

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return fail("not-json", "O arquivo não é um JSON válido.");
  }
  if (!isPlainObject(parsed) || parsed.format !== BACKUP_FORMAT) {
    return fail("not-backup", "Este arquivo não é um backup do ASCEND.");
  }
  if (parsed.formatVersion !== BACKUP_FORMAT_VERSION) {
    return fail("unsupported-format", "Este backup usa um formato que esta versão do app não conhece. Atualize o ASCEND e tente de novo.");
  }
  const { schemaVersion, createdAt, app, counts, checksum, content } = parsed;
  if (typeof schemaVersion !== "number" || !Number.isInteger(schemaVersion) || schemaVersion < 1) {
    return fail("not-backup", "O backup não informa uma versão de dados válida.");
  }
  if (schemaVersion > latest) {
    return fail("newer-schema", "Este backup foi criado por uma versão mais nova do ASCEND. Atualize o app antes de importar.");
  }
  if (
    !isIsoDateTime(createdAt) ||
    !isPlainObject(app) ||
    typeof app.version !== "string" ||
    !isPlainObject(counts) ||
    !isPlainObject(checksum) ||
    checksum.algorithm !== "SHA-256" ||
    typeof checksum.value !== "string" ||
    !/^[0-9a-f]{64}$/.test(checksum.value) ||
    !isPlainObject(content)
  ) {
    return fail("not-backup", "O cabeçalho do backup está incompleto ou corrompido.");
  }
  if (content.kind === "aes-gcm") {
    return fail("encrypted-unsupported", "Backups criptografados ainda não são suportados nesta versão.");
  }
  if (content.kind !== "plain" || !isPlainObject(content.data)) {
    return fail("not-backup", "O conteúdo do backup está em formato desconhecido.");
  }

  const raw = content.data;
  for (const [store, records] of Object.entries(raw)) {
    if (!Array.isArray(records)) return fail("invalid-data", "O backup contém dados corrompidos.", `${store} não é uma lista`);
  }
  const data = raw as BackupData;

  let actual: string;
  try {
    actual = await checksumOf(schemaVersion, data);
  } catch (e) {
    return fail("invalid-data", "O backup contém valores que não podem ser restaurados.", e instanceof Error ? e.message : undefined);
  }
  if (actual !== checksum.value) {
    return fail("checksum-mismatch", "O arquivo foi alterado ou está corrompido: a verificação de integridade (SHA-256) não confere.");
  }

  const realCounts = countRecords(data);
  const stores = new Set([...Object.keys(counts), ...Object.keys(realCounts)]);
  for (const store of stores) {
    if (realCounts[store] !== counts[store]) {
      return fail("invalid-data", "As contagens do backup não conferem com os dados.", `${store}: ${String(counts[store])} declarados`);
    }
  }

  let upgraded: BackupData;
  try {
    upgraded = upgrade(structuredClone(data), schemaVersion);
  } catch (e) {
    return fail("invalid-data", "Não foi possível converter o backup para a versão atual.", e instanceof Error ? e.message : undefined);
  }
  const unknown = Object.keys(upgraded).find((store) => !knownStores.includes(store));
  if (unknown) return fail("invalid-data", "O backup contém dados que este app não reconhece.", `store desconhecida: ${unknown}`);
  const complete: BackupData = {};
  for (const store of knownStores) {
    const records = upgraded[store] ?? [];
    const validator = validators[store];
    if (!validator) return fail("invalid-data", "O app não sabe validar parte deste backup.", `sem validador para ${store}`);
    const problem = validator(records);
    if (problem) return fail("invalid-data", "O backup contém registros inválidos e não foi importado.", problem);
    complete[store] = records;
  }
  const crossProblem = (options.crossCheck ?? crossCheck)(complete);
  if (crossProblem) return fail("invalid-data", "O backup contém dados inconsistentes e não foi importado.", crossProblem);

  return {
    ok: true,
    backup: {
      createdAt,
      appVersion: app.version,
      sourceSchemaVersion: schemaVersion,
      schemaVersion: latest,
      checksum: actual,
      counts: countRecords(complete),
      data: complete,
    },
  };
}
