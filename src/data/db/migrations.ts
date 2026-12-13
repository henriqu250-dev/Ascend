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

// ---------- v4: catálogo, medidas, macros opcionais e dietas ----------
// Transformações autocontidas (não dependem do domínio atual), usadas no banco e nos backups.

const V4_DIET_ID = "dieta-inicial";

/** Alimento: ganha medidas pessoais; o "usado por último" passa para foodPrefs. */
function foodV3toV4(record: unknown): unknown {
  if (!isRecord(record)) return record;
  const { lastUsedAt: _lastUsedAt, ...rest } = record;
  return { ...rest, portions: [] };
}

function foodPrefsFromV3(foods: unknown[]): unknown[] {
  return foods.filter((f) => isRecord(f) && typeof f.id === "string" && typeof f.lastUsedAt === "string").map((f) => {
    const r = f as Record<string, unknown>;
    return { foodId: r.id, lastUsedAt: r.lastUsedAt, useCount: 1, portions: [] };
  });
}

function itemV3toV4(item: unknown): unknown {
  return isRecord(item) ? { ...item, portion: null } : item;
}

function planMealV3toV4(record: unknown): unknown {
  if (!isRecord(record)) return record;
  return { ...record, dietId: V4_DIET_ID, items: Array.isArray(record.items) ? record.items.map(itemV3toV4) : record.items };
}

function dayMealV3toV4(record: unknown): unknown {
  if (!isRecord(record)) return record;
  return {
    ...record,
    planned: Array.isArray(record.planned) ? record.planned.map(itemV3toV4) : record.planned,
    items: Array.isArray(record.items) ? record.items.map(itemV3toV4) : record.items,
  };
}

function nutritionDayV3toV4(record: unknown): unknown {
  return isRecord(record) ? { ...record, dietId: null } : record;
}

/** Quem já tinha um plano passa a ter uma dieta "Minha dieta", ativa, com as mesmas refeições. */
function initialDiet(meals: unknown[]): { diets: unknown[]; prefs: unknown[] } {
  if (meals.length === 0) return { diets: [], prefs: [] };
  const dates = meals.map((m) => (isRecord(m) && typeof m.createdAt === "string" ? m.createdAt : "")).filter(Boolean).sort();
  const at = dates[0] ?? "2026-01-01T00:00:00.000Z";
  return {
    diets: [{ id: V4_DIET_ID, name: "Minha dieta", createdAt: at, updatedAt: at }],
    prefs: [{ id: "prefs", activeDietId: V4_DIET_ID, updatedAt: at }],
  };
}

/** Lê a store inteira, regrava cada registro transformado e entrega os originais (dados pequenos). */
function rewriteStore(tx: IDBTransaction, name: string, transform: (record: unknown) => unknown, after?: (records: unknown[]) => void): void {
  const store = tx.objectStore(name);
  const request = store.getAll();
  request.onsuccess = () => {
    const records = request.result as unknown[];
    for (const r of records) store.put(transform(r));
    after?.(records);
  };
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
  {
    version: 4,
    description:
      "Alimentação v2: catálogo TACO/TBCA, medidas caseiras, macronutrientes opcionais e dietas salvas. Cria dietas, preferências da alimentação e uso/medidas por alimento; o plano existente vira a dieta ativa.",
    upgrade(db, tx) {
      db.createObjectStore("diets", { keyPath: "id" });
      db.createObjectStore("nutritionPrefs", { keyPath: "id" });
      const prefsStore = db.createObjectStore("foodPrefs", { keyPath: "foodId" });
      prefsStore.createIndex("by_lastUsedAt", "lastUsedAt");
      tx.objectStore("foods").deleteIndex("by_lastUsedAt");

      rewriteStore(tx, "foods", foodV3toV4, (foods) => {
        for (const p of foodPrefsFromV3(foods)) tx.objectStore("foodPrefs").put(p);
      });
      rewriteStore(tx, "mealPlan", planMealV3toV4, (meals) => {
        const initial = initialDiet(meals);
        for (const d of initial.diets) tx.objectStore("diets").put(d);
        for (const p of initial.prefs) tx.objectStore("nutritionPrefs").put(p);
      });
      rewriteStore(tx, "dayMeals", dayMealV3toV4);
      rewriteStore(tx, "nutritionDays", nutritionDayV3toV4);
    },
    upgradeBackupData(data) {
      const foods = data.foods ?? [];
      const meals = data.mealPlan ?? [];
      const initial = initialDiet(meals);
      return {
        ...data,
        foods: foods.map(foodV3toV4),
        foodPrefs: foodPrefsFromV3(foods),
        diets: initial.diets,
        mealPlan: meals.map(planMealV3toV4),
        dayMeals: (data.dayMeals ?? []).map(dayMealV3toV4),
        nutritionPrefs: initial.prefs,
        nutritionDays: (data.nutritionDays ?? []).map(nutritionDayV3toV4),
      };
    },
  },
  {
    version: 5,
    description:
      "Treino (Fase 2): cria as stores de exercícios personalizados, favoritos e recentes, fichas, sessões e preferências do treino. Nenhum registro existente é lido ou alterado.",
    upgrade(db) {
      db.createObjectStore("customExercises", { keyPath: "id" }).createIndex("by_searchKey", "searchKey");
      db.createObjectStore("exercisePrefs", { keyPath: "exerciseId" });
      db.createObjectStore("trainingPrograms", { keyPath: "id" });
      const sessions = db.createObjectStore("trainingSessions", { keyPath: "id" });
      sessions.createIndex("by_day", "dayKey");
      sessions.createIndex("by_status", "status");
      sessions.createIndex("by_exercise", "exerciseIds", { multiEntry: true });
      db.createObjectStore("trainingPrefs", { keyPath: "id" });
    },
    // Backups das versões 1–4 não têm dados de treino: as stores ausentes são tratadas como vazias.
    upgradeBackupData: (data) => data,
  },
  {
    version: 6,
    description:
      "Rotina: cria as stores dos itens (hábitos, deveres e lembretes) e das marcações por período. Nenhum registro existente é lido ou alterado.",
    upgrade(db) {
      db.createObjectStore("routineItems", { keyPath: "id" });
      const checks = db.createObjectStore("routineChecks", { keyPath: "id" });
      checks.createIndex("by_period", "periodKey");
      checks.createIndex("by_item", "itemId");
    },
    // Backups das versões 1–5 não têm dados da Rotina: as stores ausentes são tratadas como vazias.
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
