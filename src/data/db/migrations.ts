// Histórico de versões do banco. Regras:
// - Migrações são imutáveis depois de publicadas; mudanças novas viram uma nova versão.
// - Cada migração é autocontida (não depende do código de domínio atual, que pode mudar).
// - `upgradeBackupData` aplica a mesma transformação a backups gerados em versões anteriores.
import type { BackupData } from "./schema.ts";

export interface Migration {
  version: number;
  description: string;
  /** Executada dentro da transação de upgrade do IndexedDB. Qualquer exceção desfaz o upgrade inteiro. */
  upgrade(db: IDBDatabase, tx: IDBTransaction): void;
  /** Transformação equivalente para os dados de um backup desta versão anterior. */
  upgradeBackupData(data: BackupData): BackupData;
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/** v2: os ajustes passam a ter `weekStartsOn` (padrão segunda-feira). */
function settingsV1toV2(record: unknown): unknown {
  if (!isRecord(record)) return record;
  const week = record.weekStartsOn === 0 || record.weekStartsOn === 1 ? record.weekStartsOn : 1;
  return { ...record, weekStartsOn: week };
}

export const MIGRATIONS: readonly Migration[] = [
  {
    version: 1,
    description: "Cria as stores de metadados e de ajustes.",
    upgrade(db) {
      db.createObjectStore("meta", { keyPath: "key" });
      db.createObjectStore("settings", { keyPath: "id" });
    },
    upgradeBackupData: (data) => data,
  },
  {
    version: 2,
    description: "Cria o histórico de backups e adiciona o início da semana aos ajustes.",
    upgrade(db, tx) {
      const log = db.createObjectStore("backupLog", { keyPath: "id" });
      log.createIndex("by_at", "at");
      const settings = tx.objectStore("settings");
      const cursorRequest = settings.openCursor();
      cursorRequest.onsuccess = () => {
        const cursor = cursorRequest.result;
        if (!cursor) return;
        cursor.update(settingsV1toV2(cursor.value));
        cursor.continue();
      };
    },
    upgradeBackupData: (data) => ({ ...data, settings: (data.settings ?? []).map(settingsV1toV2) }),
  },
  {
    version: 3,
    description: "Cria as stores da alimentação: alimentos, plano de refeições, registros do dia, metas e dias encerrados.",
    upgrade(db) {
      const foods = db.createObjectStore("foods", { keyPath: "id" });
      foods.createIndex("by_searchKey", "searchKey");
      foods.createIndex("by_lastUsedAt", "lastUsedAt");
      db.createObjectStore("mealPlan", { keyPath: "id" });
      const dayMeals = db.createObjectStore("dayMeals", { keyPath: "id" });
      dayMeals.createIndex("by_day", "dayKey");
      db.createObjectStore("nutritionGoals", { keyPath: "id" });
      db.createObjectStore("nutritionDays", { keyPath: "dayKey" });
    },
    // Backups v2 não têm dados de alimentação: as stores ausentes são tratadas como vazias.
    upgradeBackupData: (data) => data,
  },
];

export const LATEST_VERSION: number = MIGRATIONS[MIGRATIONS.length - 1]?.version ?? 0;

/** Leva os dados de um backup da versão `fromVersion` até a versão mais recente. */
export function upgradeBackupData(data: BackupData, fromVersion: number, migrations: readonly Migration[] = MIGRATIONS): BackupData {
  return migrations.filter((m) => m.version > fromVersion).reduce((acc, m) => m.upgradeBackupData(acc), data);
}

/** Verifica que as versões são inteiras, começam em 1 e são contíguas. */
export function assertMigrationsValid(migrations: readonly Migration[]): void {
  migrations.forEach((m, i) => {
    if (m.version !== i + 1) throw new Error(`Migração fora de ordem: esperado v${i + 1}, encontrado v${m.version}`);
  });
}
