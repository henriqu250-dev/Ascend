// Tipos, limites e vocabulário do Treino (Fase 2). Sem React, sem IndexedDB.
// Referência: docs/fase-2-escopo.md, seções 4, 5 e 8.
import type { DayKey, TimeOfDay } from "../time/dates.ts";

// ---------- Vocabulário ----------

/** "lib:<id da fonte>" (biblioteca) ou "own:<uuid>" (exercício personalizado). */
export type ExerciseId = string;

export const MEASURES = ["carga-reps", "reps", "tempo"] as const;
/** Forma de registro: carga e repetições, só repetições (carga extra opcional) ou segundos. */
export type Measure = (typeof MEASURES)[number];

export const TECHNIQUES = ["normal", "unilateral", "drop-set", "bi-set", "rest-pause", "isometria"] as const;
export type Technique = (typeof TECHNIQUES)[number];

export const MUSCLE_GROUPS = [
  "peito",
  "costas",
  "ombros",
  "trapezio",
  "biceps",
  "triceps",
  "antebracos",
  "abdomen",
  "lombar",
  "quadriceps",
  "posteriores",
  "gluteos",
  "panturrilhas",
  "adutores-abdutores",
] as const;
export type MuscleGroup = (typeof MUSCLE_GROUPS)[number];

/**
 * Equipamentos. Os valores da T1 (barra T a suspensão) foram acrescentados sem tirar nenhum
 * (decisão T-D3): tudo o que já estava gravado continua válido, sem migração.
 */
export const EQUIPMENT = [
  "barra",
  "halteres",
  "polia",
  "maquina",
  "peso-corporal",
  "kettlebell",
  "elastico",
  "barra-w",
  "bola-suica",
  "medicine-ball",
  "barra-t",
  "smith",
  "maquina-articulada",
  "barra-fixa",
  "paralelas",
  "banco",
  "anilha",
  "suspensao",
  "outro",
] as const;
export type Equipment = (typeof EQUIPMENT)[number];

// ---------- Classificação da biblioteca (T1; só no código, nada disso é gravado no aparelho) ----------

/** Músculos detalhados. Cada um pertence a um dos 14 grupos (MUSCLE_GROUP_OF, em taxonomy.ts). */
export const MUSCLES = [
  "peitoral-superior",
  "peitoral-medio",
  "peitoral-inferior",
  "dorsal",
  "romboides",
  "trapezio-medio",
  "trapezio-superior",
  "eretores",
  "deltoide-anterior",
  "deltoide-lateral",
  "deltoide-posterior",
  "manguito-rotador",
  "biceps",
  "braquial",
  "braquiorradial",
  "triceps",
  "flexores-punho",
  "extensores-punho",
  "reto-abdominal",
  "obliquos",
  "transverso",
  "quadriceps",
  "isquiotibiais",
  "gluteo-maximo",
  "gluteo-medio",
  "adutores",
  "gastrocnemio",
  "soleo",
] as const;
export type Muscle = (typeof MUSCLES)[number];

export const MOVEMENT_PATTERNS = [
  "empurrar-horizontal",
  "empurrar-vertical",
  "puxar-horizontal",
  "puxar-vertical",
  "agachamento",
  "dobradica-quadril",
  "avanco",
  "extensao-quadril",
  "flexao-joelho",
  "extensao-joelho",
  "aducao-ombro",
  "abducao-ombro",
  "abducao-horizontal-ombro",
  "flexao-ombro",
  "extensao-ombro",
  "elevacao-escapulas",
  "rotacao-ombro",
  "flexao-cotovelo",
  "extensao-cotovelo",
  "punho",
  "flexao-plantar",
  "aducao-quadril",
  "abducao-quadril",
  "flexao-tronco",
  "flexao-lateral",
  "rotacao-tronco",
  "estabilizacao",
  "carregamento",
  "corpo-inteiro",
] as const;
export type MovementPattern = (typeof MOVEMENT_PATTERNS)[number];

export const EXERCISE_CATEGORIES = ["forca", "calistenia", "funcional"] as const;
export type ExerciseCategory = (typeof EXERCISE_CATEGORIES)[number];

export const MECHANICS = ["composto", "isolado"] as const;
export type Mechanic = (typeof MECHANICS)[number];

export const EXECUTIONS = ["bilateral", "unilateral", "alternado"] as const;
export type Execution = (typeof EXECUTIONS)[number];

/** O que o número da carga significa (só muda o rótulo do campo). */
export const LOAD_MODES = ["total", "por-unidade", "adicional", "assistencia"] as const;
export type LoadMode = (typeof LOAD_MODES)[number];

export const LEVELS = ["iniciante", "intermediario", "avancado"] as const;
export type Level = (typeof LEVELS)[number];

export const SET_PARTS = ["principal", "esquerdo", "direito", "reducao", "mini-serie"] as const;
export type SetPart = (typeof SET_PARTS)[number];

export const MEASURE_LABELS: Record<Measure, string> = {
  "carga-reps": "Carga e repetições",
  reps: "Repetições",
  tempo: "Tempo",
};

export const TECHNIQUE_LABELS: Record<Technique, string> = {
  normal: "Normal",
  unilateral: "Unilateral",
  "drop-set": "Drop-set",
  "bi-set": "Bi-set",
  "rest-pause": "Rest-pause",
  isometria: "Isometria",
};

export const MUSCLE_GROUP_LABELS: Record<MuscleGroup, string> = {
  peito: "Peito",
  costas: "Costas",
  ombros: "Ombros",
  trapezio: "Trapézio",
  biceps: "Bíceps",
  triceps: "Tríceps",
  antebracos: "Antebraços",
  abdomen: "Abdômen",
  lombar: "Lombar",
  quadriceps: "Quadríceps",
  posteriores: "Posteriores",
  gluteos: "Glúteos",
  panturrilhas: "Panturrilhas",
  "adutores-abdutores": "Adutores e abdutores",
};

export const EQUIPMENT_LABELS: Record<Equipment, string> = {
  barra: "Barra",
  halteres: "Halteres",
  polia: "Polia",
  maquina: "Máquina",
  "peso-corporal": "Peso corporal",
  kettlebell: "Kettlebell",
  elastico: "Elástico",
  "barra-w": "Barra W",
  "bola-suica": "Bola suíça",
  "medicine-ball": "Medicine ball",
  "barra-t": "Barra T ou landmine",
  smith: "Smith",
  "maquina-articulada": "Máquina articulada",
  "barra-fixa": "Barra fixa",
  paralelas: "Paralelas",
  banco: "Banco",
  anilha: "Anilha",
  suspensao: "Suspensão",
  outro: "Outro",
};

// ---------- Limites (seção 5 do escopo) ----------

export const LIMITS = {
  /** Carga em kg, guardada com precisão de grama (3 casas). */
  loadMax: 1000,
  repsMax: 999,
  secondsMin: 1,
  secondsMax: 3600,
  /** Meta de repetições (faixa ou fixa). */
  targetRepsMax: 100,
  /** Meta em segundos (isometria e exercícios por tempo). */
  targetSecondsMax: 3600,
  restMax: 1800,
  /** Menor descanso que se planeja (ficha, modelos e padrão): 2 min, pedido de 14/12/2026. Treinos já feitos podem ter menos. */
  restPlanMin: 120,
  setsMin: 1,
  setsMax: 20,
  /** Passo dos botões − e +, em kg, até 2 casas. */
  loadStepMin: 0.1,
  loadStepMax: 50,
  programDaysMax: 20,
  dayExercisesMax: 30,
  estimatedMinutesMax: 600,
  /** Duração de uma sessão (calculada ou editada): 12 horas. */
  durationMaxSec: 12 * 60 * 60,
  programNameMax: 60,
  programDescriptionMax: 500,
  dayNameMax: 40,
  exerciseNameMax: 80,
  altNamesMax: 10,
  notesMax: 500,
  setNoteMax: 200,
  sessionNotesMax: 1000,
} as const;

// ---------- Exercícios ----------

/** O que a sessão e as fichas precisam saber de qualquer exercício (biblioteca ou personalizado). */
export interface ExerciseInfo {
  id: ExerciseId;
  name: string;
  group: MuscleGroup;
  equipment: Equipment;
  measure: Measure;
}

/** Frase traduzida com o índice da frase de origem (texto original guardado em `original`). */
export interface HelpSentence {
  text: string;
  source: number;
}

/** Seções da ajuda, só com marcadores explícitos da fonte (seção 3.2 do escopo). Lista vazia = não cadastrado. */
export interface LibraryHelp {
  start: HelpSentence[];
  movement: HelpSentence[];
  finish: HelpSentence[];
  tips: HelpSentence[];
  cautions: HelpSentence[];
  mistakes: HelpSentence[];
  /** Texto original, frase a frase. */
  original: string[];
}

export interface MediaCredit {
  author: string;
  source: string;
  url: string;
  license: string;
}

/** Demonstração visual (vazia na v1): só arquivos locais, com licença aceita e crédito. */
export interface ExerciseMedia {
  kind: "imagem" | "sequencia" | "animacao";
  files: string[];
  alt: string;
  credit: MediaCredit;
  reviewed: boolean;
}

export interface LibrarySource {
  name: string;
  url: string;
  license: string;
  /** Autor do registro, quando a licença pede atribuição por registro (wger). */
  author: string | null;
  /** Identificador do registro na fonte. */
  record: string;
}

/**
 * Entrada do índice da biblioteca (gerado por tools/exercises; vai dentro do app).
 * O texto da ajuda fica em LibraryDetail, num arquivo à parte lido na primeira abertura.
 * Um exercício retirado vira lápide (`retired`), para o histórico continuar legível;
 * `replacedBy` aponta o registro que ficou quando duas entradas forem unidas.
 */
export interface LibraryExercise extends ExerciseInfo {
  /** Nome internacional (inglês). */
  nameEn: string;
  /** Outros nomes populares no Brasil (nomenclatura do ASCEND). */
  altNames: string[];
  /** Nome original na fonte principal (pesquisável). */
  sourceName: string;
  muscles: { primary: Muscle[]; secondary: Muscle[] };
  /** Grupos dos músculos secundários (derivado de `muscles`). */
  secondary: MuscleGroup[];
  /** Equipamentos de apoio (banco, por exemplo). */
  accessories: Equipment[];
  category: ExerciseCategory;
  mechanic: Mechanic;
  pattern: MovementPattern;
  execution: Execution;
  loadMode: LoadMode;
  level: Level | null;
  /** Agrupamento por família de movimento, feito na curadoria (variações relacionadas). */
  family: string | null;
  /** Fontes resumidas para crédito: "Free Exercise DB (Unlicense)". */
  credits: string[];
  media: ExerciseMedia[];
  retired: boolean;
  replacedBy: ExerciseId | null;
}

/** Conteúdo da página de ajuda de um exercício da biblioteca (arquivo de detalhes). */
export interface LibraryDetail {
  id: ExerciseId;
  help: LibraryHelp;
  sources: LibrarySource[];
}

export interface CustomExercise extends ExerciseInfo {
  searchKey: string;
  altNames: string[];
  secondary: MuscleGroup[];
  notes: string;
  createdAt: string;
  updatedAt: string;
  /** Exercício excluído que tem histórico: some das listas, o histórico continua legível. */
  deletedAt: string | null;
}

// ---------- Fichas ----------

/** Meta da série: faixa (8–12) ou fixa (min = max). Em repetições, ou em segundos quando o registro é por tempo. */
export interface Target {
  min: number;
  max: number;
}

export interface PlannedSet {
  warmup: boolean;
  /** null = segue o método do exercício. Reservado para métodos por série; a v1 sempre grava null. */
  technique: Technique | null;
  target: Target | null;
  /** Carga planejada em kg (opcional). */
  load: number | null;
}

export interface ExerciseConfig {
  measure: Measure;
  technique: Technique;
  restSec: number;
  notes: string;
  /** null = passo das preferências do Treino. */
  loadStep: number | null;
  sets: PlannedSet[];
}

export interface ProgramExercise extends ExerciseConfig {
  id: string;
  exerciseId: ExerciseId;
}

export interface ProgramDay {
  id: string;
  name: string;
  /** Dias da semana planejados (0 = domingo … 6 = sábado), opcionais. */
  weekdays: number[];
  /** Duração estimada, só informativa. */
  estimatedMinutes: number | null;
  exercises: ProgramExercise[];
}

export interface TrainingProgram {
  id: string;
  name: string;
  description: string;
  archived: boolean;
  days: ProgramDay[];
  createdAt: string;
  updatedAt: string;
}

// ---------- Sessões ----------

export interface SetEntry {
  part: SetPart;
  load: number | null;
  reps: number | null;
  seconds: number | null;
  /** Pausa antes desta entrada (reservado para rest-pause); a v1 sempre grava null. */
  restBeforeSec: number | null;
}

export interface SessionSet {
  id: string;
  warmup: boolean;
  technique: Technique | null;
  done: boolean;
  doneAt: string | null;
  note: string;
  entries: SetEntry[];
}

/** Exercício da sessão: cópia da ficha no momento em que o treino começou. */
export interface SessionExercise {
  key: string;
  exerciseId: ExerciseId;
  name: string;
  group: MuscleGroup;
  equipment: Equipment;
  measure: Measure;
  technique: Technique;
  restSec: number;
  notes: string;
  loadStep: number | null;
  /** Bi-set: este exercício é feito em par com o seguinte. */
  pairedWithNext: boolean;
  planned: PlannedSet[];
  sets: SessionSet[];
}

export const SESSION_STATUSES = ["em-andamento", "pausada", "concluida"] as const;
export type SessionStatus = (typeof SESSION_STATUSES)[number];

/** Descanso guardado pelo horário de término: correndo { endsAt }, pausado { remainingSec }. */
export interface RestTimer {
  endsAt: string | null;
  remainingSec: number | null;
  totalSec: number;
}

export interface SessionPause {
  from: string;
  to: string | null;
}

export interface TrainingSession {
  id: string;
  /** Dia lógico do início (virada às 04:00). */
  dayKey: DayKey;
  status: SessionStatus;
  /** Contador de gravações: impede que duas abas sobrescrevam a mesma sessão. */
  revision: number;
  programId: string | null;
  programName: string;
  dayId: string | null;
  dayName: string;
  startedAt: string;
  finishedAt: string | null;
  pauses: SessionPause[];
  durationSec: number | null;
  durationEdited: boolean;
  /** Índice do exercício atual. */
  current: number;
  rest: RestTimer | null;
  exercises: SessionExercise[];
  /** Exercícios distintos da sessão, na ordem (índice by_exercise). */
  exerciseIds: ExerciseId[];
  notes: string;
  createdAt: string;
  updatedAt: string;
}

// ---------- Preferências ----------

export interface ExercisePrefs {
  exerciseId: ExerciseId;
  favorite: boolean;
  lastUsedAt: string | null;
  useCount: number;
  /** Última configuração usada numa ficha: padrão ao adicionar o exercício de novo. */
  lastConfig: ExerciseConfig | null;
}

export interface TrainingDefaults {
  sets: number;
  reps: number;
  restSec: number;
}

export interface TrainingPrefs {
  id: "prefs";
  activeProgramId: string | null;
  /** Passo dos botões − e + (kg). Não é recomendação de aumento. */
  loadStep: number;
  defaults: TrainingDefaults;
  restAlert: { vibrate: boolean; sound: boolean };
  keepScreenOn: boolean;
  /** Mostrar a estimativa de Epley na evolução (desligado por padrão). */
  showEstimate: boolean;
  /** Aviso do treino do dia (dentro do app; a agenda do celular usa o mesmo horário). */
  reminder: TrainingReminder;
  updatedAt: string;
}

export interface TrainingReminder {
  enabled: boolean;
  /** A partir deste horário, nos dias de treino da ficha ativa. */
  time: TimeOfDay;
  /** Dia em que você tocou em "Agora não": o aviso volta no próximo dia de treino. */
  dismissedDay: DayKey | null;
}

export const DEFAULT_REMINDER_TIME = "14:00" as TimeOfDay;

export const LOAD_STEP_PRESETS = [0.5, 1, 2.5] as const;

export function defaultTrainingPrefs(now: Date): TrainingPrefs {
  return {
    id: "prefs",
    activeProgramId: null,
    loadStep: 1,
    defaults: { sets: 3, reps: 10, restSec: 120 },
    restAlert: { vibrate: true, sound: true },
    keepScreenOn: true,
    showEstimate: false,
    reminder: { enabled: true, time: DEFAULT_REMINDER_TIME, dismissedDay: null },
    updatedAt: now.toISOString(),
  };
}

export const isMeasure = (v: unknown): v is Measure => (MEASURES as readonly unknown[]).includes(v);
export const isTechnique = (v: unknown): v is Technique => (TECHNIQUES as readonly unknown[]).includes(v);
export const isMuscleGroup = (v: unknown): v is MuscleGroup => (MUSCLE_GROUPS as readonly unknown[]).includes(v);
export const isEquipment = (v: unknown): v is Equipment => (EQUIPMENT as readonly unknown[]).includes(v);
export const isSessionStatus = (v: unknown): v is SessionStatus => (SESSION_STATUSES as readonly unknown[]).includes(v);

export const LIBRARY_PREFIX = "lib:";
export const CUSTOM_PREFIX = "own:";
export const isLibraryId = (id: string) => id.startsWith(LIBRARY_PREFIX) && id.length > LIBRARY_PREFIX.length;
export const isCustomId = (id: string) => id.startsWith(CUSTOM_PREFIX) && id.length > CUSTOM_PREFIX.length;
export const isExerciseId = (v: unknown): v is ExerciseId => typeof v === "string" && v.length <= 120 && (isLibraryId(v) || isCustomId(v));
