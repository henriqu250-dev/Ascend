// Rótulos e relações da classificação da biblioteca (T1). Referência: docs/biblioteca-exercicios.md, seção 4.
import type { ExerciseCategory, Execution, Level, LoadMode, Mechanic, MovementPattern, Muscle, MuscleGroup } from "./types.ts";

/** Grupo (filtro principal) de cada músculo detalhado. */
export const MUSCLE_GROUP_OF: Record<Muscle, MuscleGroup> = {
  "peitoral-superior": "peito",
  "peitoral-medio": "peito",
  "peitoral-inferior": "peito",
  dorsal: "costas",
  romboides: "costas",
  "trapezio-medio": "costas",
  "trapezio-superior": "trapezio",
  eretores: "lombar",
  "deltoide-anterior": "ombros",
  "deltoide-lateral": "ombros",
  "deltoide-posterior": "ombros",
  "manguito-rotador": "ombros",
  biceps: "biceps",
  braquial: "biceps",
  braquiorradial: "antebracos",
  triceps: "triceps",
  "flexores-punho": "antebracos",
  "extensores-punho": "antebracos",
  "reto-abdominal": "abdomen",
  obliquos: "abdomen",
  transverso: "abdomen",
  quadriceps: "quadriceps",
  isquiotibiais: "posteriores",
  "gluteo-maximo": "gluteos",
  "gluteo-medio": "adutores-abdutores",
  adutores: "adutores-abdutores",
  gastrocnemio: "panturrilhas",
  soleo: "panturrilhas",
};

export const MUSCLE_LABELS: Record<Muscle, string> = {
  "peitoral-superior": "Peitoral superior",
  "peitoral-medio": "Peitoral médio",
  "peitoral-inferior": "Peitoral inferior",
  dorsal: "Dorsal",
  romboides: "Romboides",
  "trapezio-medio": "Trapézio médio e inferior",
  "trapezio-superior": "Trapézio superior",
  eretores: "Eretores da espinha",
  "deltoide-anterior": "Deltoide anterior",
  "deltoide-lateral": "Deltoide lateral",
  "deltoide-posterior": "Deltoide posterior",
  "manguito-rotador": "Manguito rotador",
  biceps: "Bíceps",
  braquial: "Braquial",
  braquiorradial: "Braquiorradial",
  triceps: "Tríceps",
  "flexores-punho": "Flexores do punho",
  "extensores-punho": "Extensores do punho",
  "reto-abdominal": "Reto abdominal",
  obliquos: "Oblíquos",
  transverso: "Transverso do abdômen",
  quadriceps: "Quadríceps",
  isquiotibiais: "Isquiotibiais",
  "gluteo-maximo": "Glúteo máximo",
  "gluteo-medio": "Glúteo médio e mínimo",
  adutores: "Adutores",
  gastrocnemio: "Gastrocnêmio",
  soleo: "Sóleo",
};

export const PATTERN_LABELS: Record<MovementPattern, string> = {
  "empurrar-horizontal": "Empurrar na horizontal",
  "empurrar-vertical": "Empurrar na vertical",
  "puxar-horizontal": "Puxar na horizontal",
  "puxar-vertical": "Puxar na vertical",
  agachamento: "Agachamento",
  "dobradica-quadril": "Dobradiça de quadril",
  avanco: "Avanço",
  "extensao-quadril": "Extensão de quadril",
  "flexao-joelho": "Flexão de joelho",
  "extensao-joelho": "Extensão de joelho",
  "aducao-ombro": "Adução de ombro (crucifixo)",
  "abducao-ombro": "Abdução de ombro (elevação lateral)",
  "abducao-horizontal-ombro": "Abdução horizontal de ombro",
  "flexao-ombro": "Flexão de ombro (elevação frontal)",
  "extensao-ombro": "Extensão de ombro (pullover)",
  "elevacao-escapulas": "Elevação das escápulas",
  "rotacao-ombro": "Rotação de ombro",
  "flexao-cotovelo": "Flexão de cotovelo",
  "extensao-cotovelo": "Extensão de cotovelo",
  punho: "Punho e pegada",
  "flexao-plantar": "Flexão plantar",
  "aducao-quadril": "Adução de quadril",
  "abducao-quadril": "Abdução de quadril",
  "flexao-tronco": "Flexão de tronco",
  "flexao-lateral": "Flexão lateral de tronco",
  "rotacao-tronco": "Rotação e antirrotação",
  estabilizacao: "Estabilização",
  carregamento: "Carregamento",
  "corpo-inteiro": "Corpo inteiro",
};

export const CATEGORY_LABELS: Record<ExerciseCategory, string> = { forca: "Força", calistenia: "Calistenia", funcional: "Funcional" };
export const MECHANIC_LABELS: Record<Mechanic, string> = { composto: "Composto", isolado: "Isolado" };
export const EXECUTION_LABELS: Record<Execution, string> = { bilateral: "Bilateral", unilateral: "Unilateral", alternado: "Alternado" };
export const LEVEL_LABELS: Record<Level, string> = { iniciante: "Iniciante", intermediario: "Intermediário", avancado: "Avançado" };

/** Rótulo do campo de carga conforme o modo (registro por carga). */
export const LOAD_MODE_LABELS: Record<LoadMode, string> = {
  total: "Carga total",
  "por-unidade": "Carga de cada halter ou kettlebell",
  adicional: "Carga adicional ao peso do corpo",
  assistencia: "Carga de assistência",
};

/** Grupos de uma lista de músculos, sem repetir, na ordem em que aparecem. */
export function groupsOf(muscles: readonly Muscle[]): MuscleGroup[] {
  return [...new Set(muscles.map((m) => MUSCLE_GROUP_OF[m]))];
}

/** "Barra e banco". */
export function equipmentPhrase(main: string, accessories: readonly string[]): string {
  const all = [main, ...accessories.map((a) => a.toLowerCase())];
  return all.length === 1 ? all[0]! : `${all.slice(0, -1).join(", ")} e ${all[all.length - 1]}`;
}
