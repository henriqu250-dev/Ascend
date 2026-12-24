// Nomes do banco e das stores. Toda mudança de estrutura passa por uma migração em migrations.ts.

export const DB_NAME = "ascend";

export const STORES = {
  /** Informações do próprio banco (versão do schema, instalação). Não entra no backup. */
  meta: "meta",
  /** Ajustes do app (registro único). */
  settings: "settings",
  /** Histórico de exportações e importações deste aparelho. Não entra no backup. */
  backupLog: "backupLog",
  /** Alimentação (v3). */
  foods: "foods",
  mealPlan: "mealPlan",
  dayMeals: "dayMeals",
  nutritionGoals: "nutritionGoals",
  nutritionDays: "nutritionDays",
  /** Alimentação (v4): dietas salvas, dieta ativa, uso e medidas pessoais por alimento. */
  diets: "diets",
  nutritionPrefs: "nutritionPrefs",
  foodPrefs: "foodPrefs",
  /** Treino (v5): exercícios personalizados, favoritos e recentes, fichas, sessões e preferências. */
  customExercises: "customExercises",
  exercisePrefs: "exercisePrefs",
  trainingPrograms: "trainingPrograms",
  trainingSessions: "trainingSessions",
  trainingPrefs: "trainingPrefs",
  /** Rotina (v6): itens (hábitos, deveres e lembretes) e marcações por período. */
  routineItems: "routineItems",
  routineChecks: "routineChecks",
  /** Jogo (v10): o registro do jogo (dia em que começou e o que a tela já mostrou). Os pontos saem do histórico. */
  game: "game",
  /** Jogo (v11): os dias que já viraram, com o que cada um valeu e o XP de atributo. Não mudam mais. */
  gameDays: "gameDays",
  /** Jogo (v12): o diário: o que as edições de hoje apagariam e as atividades excluídas. */
  gameJournal: "gameJournal",
  /** Jogo (v13): as missões secundárias oferecidas, com o estado de cada uma. */
  missions: "missions",
  /** Jogo (v14): um evento por atividade que rendeu algo, com o estado da luta dela. Não guarda XP nem moedas. */
  gameEvents: "gameEvents",
} as const;

export type StoreName = (typeof STORES)[keyof typeof STORES];

/**
 * Stores que fazem parte do backup, na ordem em que são gravadas na importação.
 * Cada nova fase acrescenta aqui as stores de dados do usuário.
 */
export const BACKUP_STORES = [
  STORES.settings,
  STORES.foods,
  STORES.foodPrefs,
  STORES.diets,
  STORES.mealPlan,
  STORES.dayMeals,
  STORES.nutritionGoals,
  STORES.nutritionPrefs,
  STORES.nutritionDays,
  STORES.customExercises,
  STORES.exercisePrefs,
  STORES.trainingPrograms,
  STORES.trainingPrefs,
  STORES.trainingSessions,
  STORES.routineItems,
  STORES.routineChecks,
  STORES.game,
  STORES.gameDays,
  STORES.gameJournal,
  STORES.missions,
  STORES.gameEvents,
] as const;
export type BackupStoreName = (typeof BACKUP_STORES)[number];

/** Dados de um backup: registros por store. */
export type BackupData = Record<string, unknown[]>;
