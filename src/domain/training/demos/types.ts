// Tipos das demonstrações (boneco 3D desenhado pelo app). Ver rig.ts (boneco e animação) e
// catalog.ts (a lista de demonstrações e a escolha por exercício).
import type { Muscle } from "../types.ts";
import type { Joints, Keyframe, Vec3 } from "./rig.ts";

export type Tone = "estofado" | "estrutura" | "metal" | "anilha" | "cabo" | "esteira";

/** Peças do aparelho, em coordenadas do mundo. */
export type Prop =
  | { kind: "box"; min: Vec3; max: Vec3; tone: Tone }
  /** Caixa inclinada: centro e os três meios-lados (vetores perpendiculares entre si). */
  | { kind: "obox"; center: Vec3; axes: readonly [Vec3, Vec3, Vec3]; tone: Tone }
  | { kind: "rod"; a: Vec3; b: Vec3; radius: number; tone: Tone }
  | { kind: "disc"; center: Vec3; axis: Vec3; radius: number; tone: Tone };

export interface DemoView {
  label: string;
  /** Giro em volta do eixo vertical, em graus (0 = câmera do lado +z). */
  yaw: number;
  /** Altura da câmera, em graus acima do horizonte. */
  pitch: number;
}

export interface HowTo {
  sections: Array<{ label: string; steps: string[] }>;
  /** Quem escreveu: só exercícios sem descrição de fonte licenciada recebem texto próprio. */
  author: "claude";
}

/** Músculos em rosa: principal (forte) e secundários (claro). */
export interface Worked {
  primary: readonly Muscle[];
  secondary: readonly Muscle[];
}

export interface ExerciseDemo {
  key: string;
  /** Exercícios da biblioteca que usam esta demonstração. */
  libraryIds: readonly string[];
  /** Exercícios próprios: nome ou outro nome (ex.: o nome no Lyfta). */
  ownNames: readonly string[];
  cycleSec: number;
  keys: readonly Keyframe[];
  props: (j: Joints) => Prop[];
  /** Ponto cuja trajetória aparece em rosa (barra, bacia…). */
  track: (j: Joints) => Vec3;
  /**
   * Músculos em rosa no boneco: principal (rosa forte) e secundários (rosa claro) deste movimento.
   * Classificação da demonstração, sem revisão profissional; vale para as cores, e a ajuda continua
   * mostrando a lista da fonte.
   */
  worked?: Worked;
  /** Só um lado trabalha (exercício unilateral): -1 esquerdo, 1 direito do boneco. */
  workingSide?: -1 | 1;
  /** Articulações que não saem do lugar no exercício (conferidas nos testes). */
  anchored: ReadonlyArray<keyof Joints>;
  camera: { target: Vec3; distance: number; views: readonly DemoView[] };
  howTo: HowTo | null;
}
