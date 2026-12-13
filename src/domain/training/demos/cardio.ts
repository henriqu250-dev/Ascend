// Cardio da rotina: bicicleta ergométrica (Legs) e caminhada na esteira (Upper). Os dois são
// exercícios próprios, sem descrição de fonte licenciada na biblioteca do app: o movimento segue o
// texto de cada um, escrito pelo Claude a seu pedido (12/12/2026) e sem revisão profissional.
import { combine, normalize, type Pose, type Vec3 } from "./rig.ts";
import { pose, trunkPoints, type Trunk } from "./poses.ts";
import { X, Y, Z, gripLeft, gripRight, handle } from "./props.ts";
import type { ExerciseDemo, Prop } from "./types.ts";

type Side = -1 | 1;
const SIDES = [-1, 1] as const;
const TAU = Math.PI * 2;

// ---------- Bicicleta ergométrica ----------

const BIKE_CRANK: Vec3 = [0, 0.33, -0.15];
const BIKE_RADIUS = 0.16;
/** Do eixo do pedal ao tornozelo: o pé apoia a sola em cima do pedal. */
const PEDAL_TO_ANKLE = 0.088;
const BIKE: Trunk = { pelvis: [0, 1.05, 0.12], spine: normalize([0, 1, -0.25]), facing: [0, 0, -1] };
/** Pedal a `turn` voltas (0 = pedal direito embaixo); o esquerdo fica do lado oposto. */
const pedal = (k: Side, turn: number): Vec3 => {
  const a = TAU * turn + (k < 0 ? Math.PI : 0);
  return combine([BIKE_CRANK, 1], [X, k * 0.155], [Y, -BIKE_RADIUS * Math.cos(a)], [Z, -BIKE_RADIUS * Math.sin(a)]);
};
function bikePose(turn: number): Pose {
  const leg = (k: Side) => ({ target: combine([pedal(k, turn), 1], [Y, PEDAL_TO_ANKLE], [Z, 0.03]), pole: [k * 0.1, 0.2, -1] as Vec3 });
  const arm = (k: Side) => ({ target: [k * 0.22, 1.12, -0.36] as Vec3, pole: [k * 0.5, -0.5, 0.6] as Vec3 });
  const toe = (k: Side) => normalize([k * 0.05, -0.18 - 0.1 * Math.sin(TAU * turn + (k < 0 ? Math.PI : 0)), -1]);
  return pose(BIKE, { left: arm(-1), right: arm(1) }, { left: leg(-1), right: leg(1) }, { handLeft: [0, -0.2, -1], handRight: [0, -0.2, -1], toeLeft: toe(-1), toeRight: toe(1) });
}

export const BICICLETA_ERGOMETRICA: ExerciseDemo = {
  key: "bicicleta-ergometrica",
  worked: { primary: ["quadriceps"], secondary: ["gluteo-maximo", "isquiotibiais", "gastrocnemio"] },
  libraryIds: [],
  ownNames: ["Bicicleta ergométrica", "Bike", "Stationary Bike Run"],
  cycleSec: 1.15,
  keys: [{ at: 0, pose: bikePose(0), phase: "Pedalando em ritmo constante, tronco firme", path: bikePose, linear: true }],
  props: (j) => {
    const out: Prop[] = [
      { kind: "box", min: [-0.3, 0, -0.75], max: [0.3, 0.05, 0.45], tone: "estrutura" },
      // Selim: traseira larga sob os ísquios e bico estreito entre as coxas.
      { kind: "box", min: [-0.11, 0.87, 0.14], max: [0.11, 0.92, 0.28], tone: "estofado" },
      { kind: "box", min: [-0.035, 0.87, -0.1], max: [0.035, 0.91, 0.14], tone: "estofado" },
      { kind: "rod", a: [0, 0.05, 0.2], b: [0, 0.87, 0.14], radius: 0.04, tone: "estrutura" },
      { kind: "rod", a: [0, 0.32, 0.18], b: BIKE_CRANK, radius: 0.035, tone: "estrutura" },
      { kind: "rod", a: [0, 0.05, -0.62], b: [0, 1.08, -0.42], radius: 0.04, tone: "estrutura" },
      { kind: "rod", a: [-0.26, 1.1, -0.4], b: [0.26, 1.1, -0.4], radius: 0.022, tone: "estrutura" },
      { kind: "disc", center: [0, 0.42, -0.5], axis: X, radius: 0.24, tone: "estrutura" },
      { kind: "disc", center: BIKE_CRANK, axis: X, radius: 0.06, tone: "metal" },
      handle(gripLeft(j), X, 0.05),
      handle(gripRight(j), X, 0.05),
    ];
    for (const k of SIDES) {
      const ankle = k < 0 ? j.ankleLeft : j.ankleRight;
      const p = combine([ankle, 1], [Y, -PEDAL_TO_ANKLE], [Z, -0.03]);
      // Pedivela por dentro do pé; o pedal sai dela para fora, por baixo do pé.
      const hub: Vec3 = [k * 0.06, BIKE_CRANK[1], BIKE_CRANK[2]];
      out.push({ kind: "rod", a: hub, b: [k * 0.06, p[1], p[2]], radius: 0.016, tone: "metal" });
      out.push({ kind: "rod", a: [k * 0.06, p[1], p[2]], b: [k * 0.22, p[1], p[2]], radius: 0.022, tone: "metal" });
    }
    return out;
  },
  track: (j) => j.ankleRight,
  anchored: ["pelvis", "shoulderLeft", "shoulderRight", "wristLeft", "wristRight"],
  camera: {
    target: [0, 0.8, -0.1],
    distance: 3.0,
    views: [
      { label: "Lado", yaw: 90, pitch: 4 },
      { label: "Frente", yaw: 180, pitch: 10 },
      { label: "Trás", yaw: 0, pitch: 10 },
    ],
  },
  howTo: {
    author: "claude",
    sections: [
      {
        label: "Posição inicial",
        steps: [
          "Ajuste a altura do banco para que, com o pedal embaixo, o joelho fique só um pouco flexionado.",
          "Sente-se com o tronco firme e segure o guidão sem apoiar o peso do corpo nas mãos.",
          "Apoie a parte da frente dos pés nos pedais e prenda as tiras, se houver.",
        ],
      },
      {
        label: "Movimento",
        steps: [
          "Pedale em ritmo constante, empurrando o pedal para baixo e para a frente.",
          "Mantenha os joelhos alinhados com os pés e o quadril parado no banco, sem balançar para os lados.",
          "Escolha uma resistência que permita manter o ritmo durante todo o tempo planejado.",
        ],
      },
      { label: "Final", steps: ["Nos últimos minutos, diminua o ritmo e a resistência aos poucos antes de parar."] },
    ],
  },
};

// ---------- Caminhada na esteira ----------

const BELT = 0.15;
const STEP = 0.23;
const STANCE = 0.6;
const WALK_Z = -0.15;
/** Quanto o calcanhar sobe no fim do apoio, quando o pé rola para a ponta. */
const PUSH_LIFT = 0.06;
/** Pé de uma perna na fase `p` da passada (0 = calcanhar tocando a lona na frente). */
function foot(p: number): { at: Vec3; toe: Vec3 } {
  const ground = BELT + 0.075;
  if (p < STANCE) {
    const s = p / STANCE;
    const roll = s < 0.75 ? 0 : (s - 0.75) / 0.25;
    const heel = s < 0.12 ? 1 - s / 0.12 : 0;
    return { at: [0, ground + PUSH_LIFT * roll, WALK_Z - STEP + 2 * STEP * s], toe: normalize([0, -0.12 - 0.42 * roll + 0.3 * heel, -1]) };
  }
  const s = (p - STANCE) / (1 - STANCE);
  const toe = s < 0.5 ? normalize([0, -0.54 + 0.42 * (s / 0.5), -1]) : normalize([0, -0.12 + 0.3 * ((s - 0.5) / 0.5), -1]);
  return { at: [0, ground + PUSH_LIFT * (1 - s) + 0.09 * Math.sin(Math.PI * s), WALK_Z + STEP - 2 * STEP * ((1 - Math.cos(Math.PI * s)) / 2)], toe };
}
function walkPose(phase: number): Pose {
  const bob = 0.015 * Math.cos(TAU * 2 * (phase - STANCE / 2));
  const trunk: Trunk = { pelvis: [0, 1.125 + bob, WALK_Z], spine: normalize([0, 1, -0.04]), facing: [0, 0, -1] };
  const tp = trunkPoints(trunk);
  const legPhase = (k: Side) => (phase + (k < 0 ? 0 : 0.5)) % 1;
  const leg = (k: Side) => {
    const f = foot(legPhase(k));
    return { target: combine([f.at, 1], [X, k * 0.1]), pole: [0, 0.1, -1] as Vec3 };
  };
  const arm = (k: Side) => {
    const swingDeg = 18 * Math.cos(TAU * phase) * (k < 0 ? -1 : 1);
    const a = (swingDeg * Math.PI) / 180;
    const sh = k < 0 ? tp.shoulderLeft : tp.shoulderRight;
    return { target: combine([sh, 1], [[k * 0.05, -Math.cos(a), -Math.sin(a)], 0.53]), pole: [k * 0.2, 0, 1] as Vec3 };
  };
  return pose(trunk, { left: arm(-1), right: arm(1) }, { left: leg(-1), right: leg(1) }, { toeLeft: foot(legPhase(-1)).toe, toeRight: foot(legPhase(1)).toe });
}

export const CAMINHADA_ESTEIRA: ExerciseDemo = {
  key: "caminhada-esteira",
  worked: { primary: ["quadriceps", "gluteo-maximo"], secondary: ["isquiotibiais", "gastrocnemio"] },
  libraryIds: [],
  ownNames: ["Caminhada na esteira", "Esteira", "Walking on Treadmill"],
  cycleSec: 1.15,
  keys: [{ at: 0, pose: walkPose(0), phase: "Passos naturais, braços balançando soltos", path: walkPose, linear: true }],
  props: () => {
    const out: Prop[] = [
      { kind: "box", min: [-0.36, 0, -0.85], max: [0.36, 0.12, 0.85], tone: "estrutura" },
      { kind: "box", min: [-0.27, 0.12, -0.83], max: [0.27, BELT, 0.83], tone: "esteira" },
      { kind: "box", min: [-0.3, 1.12, -0.88], max: [0.3, 1.32, -0.72], tone: "estrutura" },
    ];
    for (const k of SIDES) {
      out.push({ kind: "rod", a: [k * 0.33, 0.12, -0.8], b: [k * 0.33, 1.16, -0.78], radius: 0.03, tone: "estrutura" });
      out.push({ kind: "rod", a: [k * 0.33, 1.0, -0.79], b: [k * 0.33, 1.0, -0.25], radius: 0.022, tone: "estrutura" });
    }
    return out;
  },
  track: (j) => j.ankleRight,
  anchored: [],
  camera: {
    target: [0, 0.85, -0.12],
    distance: 3.1,
    views: [
      { label: "Frente", yaw: 180, pitch: 10 },
      { label: "Lado", yaw: 90, pitch: 6 },
      { label: "Trás", yaw: 0, pitch: 10 },
    ],
  },
  howTo: {
    author: "claude",
    sections: [
      {
        label: "Posição inicial",
        steps: [
          "Suba na esteira parada, com um pé de cada lado da lona, e segure a barra de apoio.",
          "Se a esteira tiver chave de segurança, prenda-a na roupa.",
          "Ligue numa velocidade baixa e só então pise na lona.",
        ],
      },
      {
        label: "Movimento",
        steps: [
          "Caminhe com passos naturais, tronco ereto e olhar para a frente.",
          "Toque a lona primeiro com o calcanhar e termine o passo empurrando com a ponta do pé.",
          "Deixe os braços balançarem soltos, em sentido contrário às pernas.",
          "Aumente a velocidade aos poucos, até um ritmo que você consiga manter durante todo o tempo planejado.",
        ],
      },
      { label: "Final", steps: ["Diminua a velocidade aos poucos e só desça da esteira com a lona parada."] },
    ],
  },
};

export const CARDIO_DEMOS: readonly ExerciseDemo[] = [BICICLETA_ERGOMETRICA, CAMINHADA_ESTEIRA];
