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

interface RewriteStep {
  transform: (record: unknown) => unknown;
  after?: (records: unknown[]) => void;
}

/** Regravações pendentes por transação de upgrade e por store. */
const pendingRewrites = new WeakMap<IDBTransaction, Map<string, RewriteStep[]>>();

/**
 * Lê a store inteira, regrava cada registro transformado e entrega a cada passo os registros como estavam
 * na versão dele (dados pequenos).
 *
 * Num salto de várias versões (ex.: v3 → v7), todas as migrações rodam antes de qualquer leitura voltar. Se cada
 * uma lesse e regravasse a store por conta própria, a mais nova leria os registros antigos e apagaria o trabalho das
 * anteriores. Por isso as regravações da mesma store se juntam numa leitura só e se aplicam na ordem das versões.
 */
function rewriteStore(tx: IDBTransaction, name: string, transform: (record: unknown) => unknown, after?: (records: unknown[]) => void): void {
  let stores = pendingRewrites.get(tx);
  if (!stores) {
    stores = new Map();
    pendingRewrites.set(tx, stores);
  }
  const queued = stores.get(name);
  if (queued) {
    queued.push({ transform, after });
    return;
  }
  const steps: RewriteStep[] = [{ transform, after }];
  stores.set(name, steps);
  const store = tx.objectStore(name);
  const request = store.getAll();
  request.onsuccess = () => {
    stores.delete(name);
    let records = request.result as unknown[];
    for (const step of steps) {
      step.after?.(records);
      records = records.map(step.transform);
    }
    for (const r of records) store.put(r);
  };
}

// ---------- v7: trocas de alimento e opções de refeição ----------

function planItemV6toV7(item: unknown): unknown {
  return isRecord(item) ? { ...item, review: false, alternatives: [] } : item;
}

function planMealV6toV7(record: unknown): unknown {
  if (!isRecord(record)) return record;
  return { ...record, items: Array.isArray(record.items) ? record.items.map(planItemV6toV7) : record.items, options: [] };
}

/** Nas refeições da dieta, o item do dia nasce com o id do item da dieta: esse id vira a origem (`slot`). */
function dayMealV6toV7(record: unknown): unknown {
  if (!isRecord(record)) return record;
  const fromPlan = typeof record.planMealId === "string";
  const items = Array.isArray(record.items)
    ? record.items.map((i) => (isRecord(i) ? { ...i, slot: fromPlan && typeof i.id === "string" ? i.id : null } : i))
    : record.items;
  return { ...record, items };
}

// ---------- v8: aviso do treino ----------

/** Preferências do treino ganham o aviso do dia, ligado às 14:00 (pedido de 14/12/2026). */
function trainingPrefsV7toV8(record: unknown): unknown {
  return isRecord(record) ? { ...record, reminder: { enabled: true, time: "14:00", dismissedDay: null } } : record;
}

// ---------- v9: descanso mínimo de 2 min ----------
// Pedido de 14/12/2026 (docs/treino-descanso.md): nenhum descanso planejado abaixo de 120 s. O que estava abaixo sobe
// para 120 s; o resto fica igual. Treinos concluídos são histórico e não mudam.

const V9_REST_MIN = 120;

function restV8toV9(value: unknown): unknown {
  return typeof value === "number" && value < V9_REST_MIN ? V9_REST_MIN : value;
}

/**
 * Configuração de um exercício (item da ficha, última configuração usada, exercício do treino). O primeiro exercício
 * de um bi-set fica como está: o descanso dele vem depois do par.
 */
function restConfigV8toV9(config: unknown): unknown {
  if (!isRecord(config) || !("restSec" in config) || config.technique === "bi-set") return config;
  return { ...config, restSec: restV8toV9(config.restSec) };
}

function programV8toV9(record: unknown): unknown {
  if (!isRecord(record) || !Array.isArray(record.days)) return record;
  const days = record.days.map((d) => (isRecord(d) && Array.isArray(d.exercises) ? { ...d, exercises: d.exercises.map(restConfigV8toV9) } : d));
  return { ...record, days };
}

function exercisePrefsV8toV9(record: unknown): unknown {
  return isRecord(record) && isRecord(record.lastConfig) ? { ...record, lastConfig: restConfigV8toV9(record.lastConfig) } : record;
}

function trainingPrefsV8toV9(record: unknown): unknown {
  return isRecord(record) && isRecord(record.defaults) ? { ...record, defaults: restConfigV8toV9(record.defaults) } : record;
}

/** Só o treino em andamento: o descanso das próximas séries passa a ser de pelo menos 2 min. */
function sessionV8toV9(record: unknown): unknown {
  if (!isRecord(record) || record.status !== "em-andamento" || !Array.isArray(record.exercises)) return record;
  return { ...record, exercises: record.exercises.map(restConfigV8toV9) };
}

// ---------- v11: atributos e dias fechados ----------

/** Cada item passa a ser a própria atividade. */
function routineItemV11toV12(record: unknown): unknown {
  return isRecord(record) ? { ...record, activity: record.id } : record;
}

function routineItemV10toV11(record: unknown): unknown {
  return isRecord(record) ? { ...record, attribute: null } : record;
}

function gameV10toV11(record: unknown): unknown {
  return isRecord(record) ? { pets: [], companion: null, ...record, curveFrom: null } : record;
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
  {
    version: 7,
    description:
      "Alimentação: trocas de alimento e opções da refeição inteira na dieta; cada item do dia guarda de qual item da dieta veio. Os registros existentes ganham listas vazias (sem trocas) e, nas refeições da dieta, o próprio id como origem.",
    upgrade(_db, tx) {
      rewriteStore(tx, "mealPlan", planMealV6toV7);
      rewriteStore(tx, "dayMeals", dayMealV6toV7);
    },
    upgradeBackupData(data) {
      return {
        ...data,
        ...(data.mealPlan ? { mealPlan: data.mealPlan.map(planMealV6toV7) } : {}),
        ...(data.dayMeals ? { dayMeals: data.dayMeals.map(dayMealV6toV7) } : {}),
      };
    },
  },
  {
    version: 8,
    description: "Treino: aviso do treino do dia nas preferências (ligado, a partir das 14:00). Nada mais muda.",
    upgrade(_db, tx) {
      rewriteStore(tx, "trainingPrefs", trainingPrefsV7toV8);
    },
    upgradeBackupData(data) {
      return data.trainingPrefs ? { ...data, trainingPrefs: data.trainingPrefs.map(trainingPrefsV7toV8) } : data;
    },
  },
  {
    version: 9,
    description:
      "Treino: descanso mínimo de 2 min. Descansos abaixo de 120 s sobem para 120 s nas fichas, na última configuração de cada exercício, no padrão e no treino em andamento. Treinos concluídos não mudam.",
    upgrade(_db, tx) {
      rewriteStore(tx, "trainingPrograms", programV8toV9);
      rewriteStore(tx, "exercisePrefs", exercisePrefsV8toV9);
      rewriteStore(tx, "trainingPrefs", trainingPrefsV8toV9);
      rewriteStore(tx, "trainingSessions", sessionV8toV9);
    },
    upgradeBackupData(data) {
      return {
        ...data,
        ...(data.trainingPrograms ? { trainingPrograms: data.trainingPrograms.map(programV8toV9) } : {}),
        ...(data.exercisePrefs ? { exercisePrefs: data.exercisePrefs.map(exercisePrefsV8toV9) } : {}),
        ...(data.trainingPrefs ? { trainingPrefs: data.trainingPrefs.map(trainingPrefsV8toV9) } : {}),
        ...(data.trainingSessions ? { trainingSessions: data.trainingSessions.map(sessionV8toV9) } : {}),
      };
    },
  },
  {
    version: 10,
    description: "Jogo: cria a store do registro do jogo (dia em que começou e o que a tela já mostrou). Nenhum registro existente é lido ou alterado.",
    upgrade(db) {
      db.createObjectStore("game", { keyPath: "id" });
    },
    // Backups das versões 1–9 não têm o jogo: a store ausente é tratada como vazia e o jogo começa do zero.
    upgradeBackupData: (data) => data,
  },
  {
    version: 11,
    description:
      "Jogo: cria a store dos dias fechados; o registro do jogo ganha o início da curva nova de XP (vazio até a próxima abertura) e os itens da Rotina ganham o atributo (nenhum escolhido). Nada é apagado.",
    upgrade(db, tx) {
      db.createObjectStore("gameDays", { keyPath: "dayKey" });
      rewriteStore(tx, "routineItems", routineItemV10toV11);
      rewriteStore(tx, "game", gameV10toV11);
    },
    // Backups das versões 1–10 não têm os dias gravados: eles são gravados na primeira abertura depois de restaurar.
    upgradeBackupData(data) {
      return {
        ...data,
        ...(data.routineItems ? { routineItems: data.routineItems.map(routineItemV10toV11) } : {}),
        ...(data.game ? { game: data.game.map(gameV10toV11) } : {}),
      };
    },
  },
  {
    version: 12,
    description:
      "Jogo: cria a store do diário (o que as edições do dia apagariam e as atividades excluídas) e cada item da Rotina ganha a identidade de atividade (o próprio id). Nada é apagado.",
    upgrade(db, tx) {
      db.createObjectStore("gameJournal", { keyPath: "id" });
      rewriteStore(tx, "routineItems", routineItemV11toV12);
    },
    // Backups das versões 1–11 não têm o diário: a store ausente é tratada como vazia.
    upgradeBackupData(data) {
      return data.routineItems ? { ...data, routineItems: data.routineItems.map(routineItemV11toV12) } : data;
    },
  },
  {
    version: 13,
    description: "Jogo: cria a store das missões secundárias, vazia. Nada é apagado.",
    upgrade(db) {
      db.createObjectStore("missions", { keyPath: "id" });
    },
    // Backups das versões 1–12 não têm missões: a store ausente é tratada como vazia.
    upgradeBackupData(data) {
      return data;
    },
  },
  {
    version: 14,
    description: "Jogo: cria a store dos eventos das atividades, vazia. Nada é apagado; o jogo a completa ao abrir o app.",
    upgrade(db) {
      const store = db.createObjectStore("gameEvents", { keyPath: "id" });
      store.createIndex("by_day", "dayKey");
      store.createIndex("by_state", "state");
    },
    // Backups das versões 1–13 não têm eventos: a store ausente é tratada como vazia.
    upgradeBackupData(data) {
      return data;
    },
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
