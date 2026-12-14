// Rotinas prontas: programas reais do usuário cadastrados como modelo. Um toque cria a ficha com
// exercícios da biblioteca e, quando a biblioteca não tem o aparelho, exercícios próprios.
// Dias, exercícios, séries e repetições vêm do programa de origem, sem nada inventado.
import { searchKeyOf } from "../nutrition/entries.ts";
import { invalid, ok, type ValidationResult } from "../shared/validation.ts";
import { createProgram, uniformSets, validateConfig, type NewId } from "./program.ts";
import {
  CUSTOM_PREFIX,
  LIBRARY_PREFIX,
  LIMITS,
  type CustomExercise,
  type Equipment,
  type ExerciseConfig,
  type ExerciseId,
  type Measure,
  type MuscleGroup,
  type ProgramDay,
  type TrainingProgram,
} from "./types.ts";

/** Prefixo de um exercício próprio do modelo (vira "own:<uuid>" ao instalar). */
export const TEMPLATE_OWN_PREFIX = "modelo:";

/** Exercício que a biblioteca não tem: vira um exercício próprio do usuário ao instalar. */
export interface TemplateOwnExercise {
  key: string;
  name: string;
  altNames: string[];
  group: MuscleGroup;
  secondary: MuscleGroup[];
  equipment: Equipment;
  measure: Measure;
  notes: string;
}

export interface TemplateItem {
  /** "lib:<id>" (biblioteca) ou "modelo:<chave>" (exercício próprio do modelo). */
  exercise: string;
  sets: number;
  /** Faixa de repetições [mínimo, máximo]; fixa quando os dois são iguais; null = sem meta (cardio por tempo). */
  reps: readonly [number, number] | null;
  restSec: number;
  /** Nome no programa de origem. */
  origin: string;
}

export interface TemplateDay {
  name: string;
  /** Dias da semana do treino (0 = domingo … 6 = sábado). */
  weekdays: readonly number[];
  items: readonly TemplateItem[];
}

export interface ProgramTemplate {
  id: string;
  name: string;
  description: string;
  source: { name: string; url: string; checkedAt: string };
  own: readonly TemplateOwnExercise[];
  days: readonly TemplateDay[];
}

// ---------- Push Pull Legs e Upper Lower (programa "Saiyan project" no Lyfta) ----------

const LYFTA = (name: string) => `Exercício do seu programa no Lyfta (lá: ${name}). A biblioteca do ASCEND não tem este aparelho.`;

/**
 * Seu programa no Lyfta (https://lyfta.app/cp/2yfd0, "Saiyan project"), conferido em 12/12/2026 e
 * copiado como está lá: mesmos dias, exercícios, ordem, séries e repetições. Pedido de 12/12/2026.
 * Equivalência (como em 08/12): nome e campo "Equipamento" do registro no Lyfta.
 * Dias da semana (aprovados em 11/12): seg Push, ter Pull, qua Legs, sex Upper, sáb Lower; qui e dom, descanso.
 * Descansos (o Lyfta não informa): os que já estavam no app (sua escolha em 12/12); bicicleta e
 * esteira, que não existiam, ficam com o padrão do app (60 s).
 * Cardio (bicicleta no Legs, esteira no Upper): 1 série por tempo, sem meta, porque o Lyfta não mostra o tempo.
 */
export const PPL_UPPER_LOWER: ProgramTemplate = {
  id: "push-pull-legs-upper-lower",
  name: "Push Pull Legs e Upper Lower",
  description: "Seu programa no Lyfta, conferido em 12/12/2026: dias, exercícios, séries e repetições como estão lá.",
  source: { name: "Lyfta", url: "https://lyfta.app/cp/2yfd0", checkedAt: "2026-12-12" },
  own: [
    {
      key: "puxada-aberta-articulada",
      name: "Puxada aberta articulada",
      altNames: ["Puxada aberta na máquina articulada", "Lever Lateral Wide Pulldown"],
      group: "costas",
      secondary: ["biceps", "antebracos", "trapezio"],
      equipment: "maquina-articulada",
      measure: "carga-reps",
      notes: LYFTA("Lever Lateral Wide Pulldown"),
    },
    {
      key: "supino-deitado-articulado",
      name: "Supino deitado articulado",
      altNames: ["Chest press deitado", "Lever Lying Chest Press"],
      group: "peito",
      secondary: ["ombros", "triceps"],
      equipment: "maquina-articulada",
      measure: "carga-reps",
      notes: LYFTA("Lever Lying Chest Press"),
    },
    {
      key: "crucifixo-inclinado-maquina",
      name: "Crucifixo inclinado na máquina",
      altNames: ["Lever Incline Fly"],
      group: "peito",
      secondary: [],
      equipment: "maquina",
      measure: "carga-reps",
      notes: LYFTA("Lever Incline Fly"),
    },
    {
      key: "agachamento-bulgaro-sem-carga",
      name: "Agachamento búlgaro sem carga",
      altNames: ["Búlgaro sem carga", "Bulgarian Split Squat"],
      group: "quadriceps",
      secondary: ["gluteos", "adutores-abdutores", "panturrilhas"],
      equipment: "peso-corporal",
      measure: "reps",
      notes: `${LYFTA("Bulgarian Split Squat")} Na biblioteca há as versões com halteres e no Smith; o Lyfta marca peso do corpo.`,
    },
    {
      key: "flexora-ajoelhada",
      name: "Flexora ajoelhada",
      altNames: ["Flexora ajoelhada na máquina", "Lever Kneeling Leg Curl"],
      group: "posteriores",
      secondary: ["panturrilhas"],
      equipment: "maquina",
      measure: "carga-reps",
      notes: LYFTA("Lever Kneeling Leg Curl"),
    },
    {
      key: "abdominal-deitado-maquina",
      name: "Abdominal deitado na máquina",
      altNames: ["Lever Lying Crunch"],
      group: "abdomen",
      secondary: [],
      equipment: "maquina",
      measure: "carga-reps",
      notes: LYFTA("Lever Lying Crunch"),
    },
    {
      // Lyfta: parte do corpo "Cardio", sem músculos informados. O app exige um grupo: quadríceps.
      key: "bicicleta-ergometrica",
      name: "Bicicleta ergométrica",
      altNames: ["Bike", "Stationary Bike Run"],
      group: "quadriceps",
      secondary: [],
      equipment: "maquina",
      measure: "tempo",
      notes: `${LYFTA("Stationary Bike Run")} O Lyfta não mostra o tempo; anote o seu.`,
    },
    {
      // Lyfta: parte do corpo "Cardio"; músculos: adutor magno, gastrocnêmio, posteriores, quadríceps, sartório e sóleo.
      key: "caminhada-esteira",
      name: "Caminhada na esteira",
      altNames: ["Esteira", "Walking on Treadmill"],
      group: "quadriceps",
      secondary: ["posteriores", "panturrilhas", "adutores-abdutores"],
      equipment: "maquina",
      measure: "tempo",
      notes: `${LYFTA("Walking on Treadmill")} O Lyfta não mostra o tempo; anote o seu.`,
    },
  ],
  days: [
    {
      name: "Push",
      weekdays: [1],
      items: [
        { exercise: "lib:supino-reto-barra", sets: 4, reps: [8, 20], restSec: 120, origin: "Bench Press" },
        { exercise: "lib:supino-inclinado-halteres", sets: 3, reps: [6, 6], restSec: 120, origin: "Incline Bench Press" },
        { exercise: "lib:voador", sets: 2, reps: [7, 8], restSec: 60, origin: "Lever Seated Fly" },
        { exercise: "lib:crucifixo-inverso-maquina", sets: 3, reps: [6, 6], restSec: 60, origin: "Lever Seated Reverse Fly" },
        { exercise: "lib:elevacao-lateral-maquina", sets: 3, reps: [6, 8], restSec: 60, origin: "Lever Lateral Raise" },
        { exercise: "lib:triceps-polia-barra", sets: 5, reps: [3, 7], restSec: 60, origin: "Triceps Pushdown" },
      ],
    },
    {
      name: "Pull",
      weekdays: [2],
      items: [
        { exercise: "lib:remada-cavalinho-apoio-peito", sets: 4, reps: [8, 20], restSec: 120, origin: "Lever Lying Banded T-bar Row" },
        { exercise: "modelo:puxada-aberta-articulada", sets: 2, reps: [8, 8], restSec: 90, origin: "Lever Lateral Wide Pulldown" },
        { exercise: "lib:remada-articulada", sets: 2, reps: [8, 8], restSec: 90, origin: "Lever Seated Row" },
        { exercise: "lib:pulldown-bracos-estendidos", sets: 2, reps: [8, 8], restSec: 90, origin: "Cable Standing Lat Pushdown" },
        { exercise: "lib:rosca-direta-polia", sets: 5, reps: [3, 7], restSec: 60, origin: "Biceps Curl" },
      ],
    },
    {
      name: "Legs",
      weekdays: [3],
      items: [
        { exercise: "lib:agachamento-hack-base-fechada", sets: 3, reps: [10, 15], restSec: 120, origin: "Sled Closer Hack Squat" },
        { exercise: "lib:leg-press", sets: 3, reps: [10, 10], restSec: 120, origin: "Sled 45 degrees Leg Press" },
        { exercise: "lib:cadeira-extensora", sets: 2, reps: [15, 15], restSec: 60, origin: "Lever Leg Extension" },
        { exercise: "lib:cadeira-flexora", sets: 3, reps: [12, 15], restSec: 60, origin: "Lever Seated Leg Curl" },
        { exercise: "lib:stiff-barra", sets: 2, reps: [12, 12], restSec: 120, origin: "Barbell Stiff Legged Deadlift" },
        { exercise: "lib:cadeira-abdutora", sets: 2, reps: [15, 15], restSec: 60, origin: "Lever Seated Hip Abduction" },
        { exercise: "lib:panturrilha-em-pe-halteres", sets: 2, reps: [15, 15], restSec: 60, origin: "Standing Calf Raise" },
        { exercise: "lib:abdominal-maquina", sets: 2, reps: [10, 12], restSec: 60, origin: "Lever Total Abdominal Crunch" },
        { exercise: "modelo:bicicleta-ergometrica", sets: 1, reps: null, restSec: 60, origin: "Stationary Bike Run" },
      ],
    },
    {
      name: "Upper",
      weekdays: [5],
      items: [
        { exercise: "modelo:supino-deitado-articulado", sets: 4, reps: [6, 20], restSec: 120, origin: "Lever Lying Chest Press" },
        { exercise: "modelo:crucifixo-inclinado-maquina", sets: 2, reps: [7, 8], restSec: 60, origin: "Lever Incline Fly (male)" },
        { exercise: "lib:remada-cavalinho-apoio-peito", sets: 4, reps: [8, 20], restSec: 120, origin: "Lever Lying Banded T-bar Row" },
        { exercise: "modelo:puxada-aberta-articulada", sets: 2, reps: [8, 8], restSec: 90, origin: "Lever Lateral Wide Pulldown" },
        { exercise: "lib:elevacao-lateral-maquina", sets: 3, reps: [10, 10], restSec: 60, origin: "Lever Lateral Raise" },
        { exercise: "lib:rosca-direta-polia", sets: 5, reps: [3, 7], restSec: 60, origin: "Biceps Curl" },
        { exercise: "lib:triceps-polia-barra", sets: 5, reps: [3, 7], restSec: 60, origin: "Triceps Pushdown" },
        { exercise: "modelo:caminhada-esteira", sets: 1, reps: null, restSec: 60, origin: "Walking on Treadmill" },
      ],
    },
    {
      name: "Lower",
      weekdays: [6],
      items: [
        { exercise: "lib:agachamento-hack", sets: 3, reps: [12, 15], restSec: 120, origin: "Sled Hack Squat" },
        { exercise: "modelo:agachamento-bulgaro-sem-carga", sets: 2, reps: [10, 10], restSec: 120, origin: "Bulgarian Split Squat" },
        { exercise: "lib:mesa-flexora", sets: 2, reps: [10, 10], restSec: 60, origin: "Lever Lying Leg Curl" },
        { exercise: "modelo:flexora-ajoelhada", sets: 2, reps: [10, 10], restSec: 60, origin: "Lever Kneeling Leg Curl" },
        { exercise: "modelo:abdominal-deitado-maquina", sets: 3, reps: [10, 10], restSec: 60, origin: "Lever Lying Crunch" },
      ],
    },
  ],
};

export const PROGRAM_TEMPLATES: readonly ProgramTemplate[] = [PPL_UPPER_LOWER];

// ---------- Instalação ----------

export interface TemplateContext {
  /** Exercícios próprios já cadastrados (inclusive os excluídos com histórico). */
  customExercises: readonly CustomExercise[];
  /** Forma de registro de um exercício da biblioteca, ou undefined se não existe ou foi retirado. */
  libraryMeasure: (id: ExerciseId) => Measure | undefined;
  /** Chaves de busca de todos os nomes da biblioteca (nome e outros nomes). */
  libraryNames: ReadonlySet<string>;
  now: Date;
  newId: NewId;
}

export interface TemplateInstall {
  program: TrainingProgram;
  /** Exercícios próprios a gravar: novos, ou excluídos com histórico que voltam a valer. */
  customs: CustomExercise[];
  /** Exercícios próprios que já existiam com o mesmo nome e foram reaproveitados. */
  reused: ExerciseId[];
}

/** A rotina já está nas fichas (pelo nome, sem acento nem maiúsculas)? */
export function isTemplateInstalled(programs: readonly TrainingProgram[], template: ProgramTemplate): boolean {
  const key = searchKeyOf(template.name);
  return programs.some((p) => searchKeyOf(p.name) === key);
}

const fail = (message: string): ValidationResult<TemplateInstall> => invalid({ template: message });

/**
 * Monta a ficha do modelo com ids novos. Exercício próprio com o mesmo nome de um que você já tem é
 * reaproveitado (nunca duplicado); um excluído com histórico volta a valer. Nada é gravado aqui.
 */
export function instantiateTemplate(template: ProgramTemplate, ctx: TemplateContext): ValidationResult<TemplateInstall> {
  const at = ctx.now.toISOString();
  const ownIds = new Map<string, { id: ExerciseId; measure: Measure }>();
  const customs: CustomExercise[] = [];
  const reused: ExerciseId[] = [];

  for (const own of template.own) {
    const searchKey = searchKeyOf(own.name);
    if (ctx.libraryNames.has(searchKey)) return fail(`"${own.name}" já é um nome da biblioteca.`);
    const existing = ctx.customExercises.find((e) => e.searchKey === searchKey);
    if (existing) {
      ownIds.set(own.key, { id: existing.id, measure: existing.measure });
      if (existing.deletedAt !== null) customs.push({ ...existing, deletedAt: null, updatedAt: at });
      else reused.push(existing.id);
      continue;
    }
    const id = `${CUSTOM_PREFIX}${ctx.newId()}`;
    ownIds.set(own.key, { id, measure: own.measure });
    customs.push({
      id,
      name: own.name,
      searchKey,
      altNames: [...own.altNames],
      group: own.group,
      secondary: own.secondary.filter((g) => g !== own.group),
      equipment: own.equipment,
      measure: own.measure,
      notes: own.notes,
      createdAt: at,
      updatedAt: at,
      deletedAt: null,
    });
  }

  const created = createProgram({ name: template.name, description: template.description }, ctx.now, ctx.newId);
  if (!created.ok) return fail("Nome ou descrição da rotina inválidos.");
  if (template.days.length === 0 || template.days.length > LIMITS.programDaysMax) return fail("Quantidade de dias inválida.");

  const days: ProgramDay[] = [];
  for (const day of template.days) {
    if (day.items.length === 0 || day.items.length > LIMITS.dayExercisesMax) return fail(`Quantidade de exercícios inválida em ${day.name}.`);
    const exercises = [];
    for (const item of day.items) {
      let exerciseId: ExerciseId;
      let measure: Measure;
      if (item.exercise.startsWith(LIBRARY_PREFIX)) {
        const m = ctx.libraryMeasure(item.exercise);
        if (!m) return fail(`${item.exercise} não está na biblioteca.`);
        exerciseId = item.exercise;
        measure = m;
      } else if (item.exercise.startsWith(TEMPLATE_OWN_PREFIX)) {
        const own = ownIds.get(item.exercise.slice(TEMPLATE_OWN_PREFIX.length));
        if (!own) return fail(`${item.exercise} não está entre os exercícios próprios do modelo.`);
        exerciseId = own.id;
        measure = own.measure;
      } else {
        return fail(`Exercício inválido: ${item.exercise}.`);
      }
      const target = item.reps ? { min: item.reps[0], max: item.reps[1] } : null;
      // O modelo guarda o descanso como está no Lyfta; a ficha respeita o mínimo de 2 min (docs/treino-descanso.md).
      const config: ExerciseConfig = { measure, technique: "normal", restSec: Math.max(item.restSec, LIMITS.restPlanMin), notes: "", loadStep: null, sets: uniformSets(item.sets, target) };
      const v = validateConfig(config);
      if (!v.ok) return fail(`Configuração inválida em ${day.name}: ${Object.values(v.errors)[0] ?? ""}`);
      exercises.push({ id: ctx.newId(), exerciseId, ...config });
    }
    days.push({ id: ctx.newId(), name: day.name, weekdays: [...day.weekdays], estimatedMinutes: null, exercises });
  }

  return ok({ program: { ...created.value, days }, customs, reused });
}
