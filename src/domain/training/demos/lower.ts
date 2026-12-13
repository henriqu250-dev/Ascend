// Lower (o agachamento hack fica em legs.ts, junto do hack com base fechada): agachamento búlgaro sem
// carga, mesa flexora, flexora ajoelhada e abdominal deitado na máquina.
import { combine, cross, normalize, sub, torsoFrame, type Pose, type Vec3 } from "./rig.ts";
import { ARM, FOREARM, SHIN, THIGH, along, hinged, pose, trunkPoints, type Trunk } from "./poses.ts";
import { X, bench, gripLeft, gripRight, handle, slab } from "./props.ts";
import type { ExerciseDemo, Prop } from "./types.ts";

type Side = -1 | 1;
const rad = (deg: number) => (deg * Math.PI) / 180;

// ---------- Agachamento búlgaro sem carga ----------
// Sem descrição de fonte licenciada na biblioteca do app: o movimento segue o texto abaixo,
// escrito pelo Claude a seu pedido (12/12/2026) e sem revisão profissional.

const BULGARO_FRONT: Vec3 = [-0.11, 0.075, -0.4];
const BULGARO_REAR: Vec3 = [0.1, 0.51, 0.62];
function bulgaroPose(pelvis: Vec3, lean: number): Pose {
  const spine = normalize([0, 1, -lean]);
  const { up, forward, right } = torsoFrame(spine, [0, 0, -1]);
  const hand = (side: -1 | 1) => ({ target: combine([pelvis, 1], [right, side * 0.2], [up, 0.06]), pole: combine([right, side], [forward, -0.6]) });
  const fingers = normalize(combine([forward, 0.8], [up, -0.6]));
  return {
    pelvis,
    spine,
    facing: [0, 0, -1],
    armLeft: hand(-1),
    armRight: hand(1),
    legLeft: { target: BULGARO_FRONT, pole: [0, 0.2, -1] },
    legRight: { target: BULGARO_REAR, pole: [0, -1, -0.25] },
    handLeft: fingers,
    handRight: fingers,
    toeLeft: [0, -0.15, -1],
    toeRight: [0, -0.22, 1],
  };
}
const BULGARO_TOP = bulgaroPose([0, 0.86, 0.02], 0.06);
const BULGARO_BOTTOM = bulgaroPose([0, 0.5, 0.07], 0.2);

export const AGACHAMENTO_BULGARO: ExerciseDemo = {
  key: "agachamento-bulgaro-sem-carga",
  worked: { primary: ["quadriceps"], secondary: ["gluteo-maximo", "adutores", "soleo"] },
  libraryIds: [],
  ownNames: ["Agachamento búlgaro sem carga", "Bulgarian Split Squat"],
  cycleSec: 4.1,
  keys: [
    { at: 0, pose: BULGARO_TOP, phase: "Em pé, peso no pé da frente" },
    { at: 0.6, pose: BULGARO_TOP, phase: "Descendo devagar" },
    { at: 2.6, pose: BULGARO_BOTTOM, phase: "Embaixo: joelho de trás perto do chão" },
    { at: 2.9, pose: BULGARO_BOTTOM, phase: "Subindo: empurre o chão com o pé da frente" },
  ],
  props: () => bench(0.14, 0.6, 1.8),
  track: (j) => j.pelvis,
  // Grupos do exercício próprio: quadríceps; glúteos, adutores e panturrilhas. Só a perna da frente.
  workingSide: -1,
  anchored: ["ankleLeft", "ankleRight"],
  camera: {
    target: [0, 0.55, 0.12],
    distance: 2.8,
    views: [
      { label: "Lado", yaw: 90, pitch: 5 },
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
          "Fique de costas para um banco, a cerca de um passo largo dele.",
          "Apoie o peito do pé de trás sobre o banco.",
          "O pé da frente fica inteiro no chão, apontando para a frente, com o peso do corpo sobre ele.",
          "Tronco ereto e mãos na cintura.",
        ],
      },
      {
        label: "Movimento",
        steps: [
          "Flexione o joelho da frente e desça o corpo devagar, quase na vertical, até a coxa da frente ficar perto da horizontal.",
          "O joelho de trás vai em direção ao chão, sem encostar.",
          "O joelho da frente acompanha a direção do pé, sem cair para dentro.",
          "Empurre o chão com o pé da frente e volte à posição inicial.",
        ],
      },
      {
        label: "Final",
        steps: ["Faça todas as repetições com uma perna na frente e depois troque de lado."],
      },
    ],
  },
};

// ---------- Mesa flexora ----------
// Fonte (Free Exercise DB, "Lying Leg Curls"): deitado de bruços na mesa flexora, com o apoio da
// alavanca na parte de trás das pernas (alguns centímetros abaixo das panturrilhas); pernas
// estendidas, mãos nas pegadas, pontas dos pés retas; flexiona as pernas o máximo possível sem
// tirar as coxas do apoio; segura um segundo na contração; volta à posição inicial.

const PRONE: Trunk = { pelvis: [0, 0.8, 0], spine: [0, 0, -1], facing: [0, -1, 0] };
const PRONE_T = trunkPoints(PRONE);
/** Perna a `deg` graus da horizontal, subindo (0 = estendida). */
const proneShin = (deg: number): Vec3 => [0, Math.sin(rad(deg)), Math.cos(rad(deg))];
function pronePose(deg: number): Pose {
  const leg = (k: Side) => {
    const hip = k < 0 ? PRONE_T.hipLeft : PRONE_T.hipRight;
    return hinged(hip, along(hip, [k * 0.02, -0.02, 1], THIGH), proneShin(deg), SHIN);
  };
  const arm = (k: Side) => ({ target: [k * 0.25, 0.6, -0.78] as Vec3, pole: [k * 0.6, 0.5, 0.3] as Vec3 });
  const toe: Vec3 = [0, -Math.cos(rad(deg)), Math.sin(rad(deg))];
  return pose(PRONE, { left: arm(-1), right: arm(1) }, { left: leg(-1), right: leg(1) }, { handLeft: [0, -0.3, -1], handRight: [0, -0.3, -1], toeLeft: toe, toeRight: toe });
}
const PRONE_OUT = 5;
const PRONE_IN = 120;

export const MESA_FLEXORA: ExerciseDemo = {
  key: "mesa-flexora",
  worked: { primary: ["isquiotibiais"], secondary: ["gastrocnemio"] },
  libraryIds: ["lib:mesa-flexora"],
  ownNames: [],
  cycleSec: 4.5,
  keys: [
    { at: 0, pose: pronePose(PRONE_OUT), phase: "De bruços, pernas estendidas, apoio abaixo das panturrilhas" },
    { at: 0.3, pose: pronePose(PRONE_OUT), phase: "Flexionando as pernas, sem tirar as coxas do apoio", path: (t) => pronePose(PRONE_OUT + (PRONE_IN - PRONE_OUT) * t) },
    { at: 1.5, pose: pronePose(PRONE_IN), phase: "Segure 1 segundo na contração" },
    { at: 2.5, pose: pronePose(PRONE_IN), phase: "Voltando à posição inicial", path: (t) => pronePose(PRONE_IN + (PRONE_OUT - PRONE_IN) * t) },
  ],
  props: (j) => {
    const knee = combine([j.kneeLeft, 0.5], [j.kneeRight, 0.5]);
    const d = normalize(sub(j.ankleRight, j.kneeRight));
    const back: Vec3 = [0, d[2], -d[1]];
    const pad = combine([knee, 1], [d, 0.34], [back, 0.065]);
    const pivot: Vec3 = [0.27, knee[1], knee[2]];
    return [
      { kind: "box", min: [-0.2, 0.62, -0.95], max: [0.2, 0.69, 0.42], tone: "estofado" },
      { kind: "box", min: [-0.06, 0, -0.75], max: [0.06, 0.62, -0.65], tone: "estrutura" },
      { kind: "box", min: [-0.06, 0, 0.2], max: [0.06, 0.62, 0.3], tone: "estrutura" },
      { kind: "box", min: [-0.36, 0, -0.9], max: [0.36, 0.04, 0.75], tone: "estrutura" },
      { kind: "rod", a: [0.27, 0.04, knee[2]], b: pivot, radius: 0.035, tone: "estrutura" },
      { kind: "disc", center: pivot, axis: X, radius: 0.05, tone: "metal" },
      { kind: "rod", a: pivot, b: [0.27, pad[1], pad[2]], radius: 0.025, tone: "estrutura" },
      { kind: "rod", a: [0.27, pad[1], pad[2]], b: [0.19, pad[1], pad[2]], radius: 0.02, tone: "metal" },
      { kind: "rod", a: [-0.19, pad[1], pad[2]], b: [0.19, pad[1], pad[2]], radius: 0.045, tone: "estofado" },
      { kind: "rod", a: [-0.32, 0.6, -0.8], b: [0.32, 0.6, -0.8], radius: 0.02, tone: "metal" },
      { kind: "rod", a: [-0.32, 0.6, -0.8], b: [-0.32, 0.6, -0.65], radius: 0.02, tone: "estrutura" },
      { kind: "rod", a: [0.32, 0.6, -0.8], b: [0.32, 0.6, -0.65], radius: 0.02, tone: "estrutura" },
    ];
  },
  track: (j) => combine([j.ankleLeft, 0.5], [j.ankleRight, 0.5]),
  anchored: ["pelvis", "hipLeft", "hipRight", "kneeLeft", "kneeRight"],
  camera: {
    target: [0, 0.75, 0.05],
    distance: 2.9,
    views: [
      { label: "Lado", yaw: 90, pitch: 8 },
      { label: "Frente", yaw: 180, pitch: 20 },
      { label: "Trás", yaw: 0, pitch: 20 },
    ],
  },
  howTo: null,
};

// ---------- Flexora ajoelhada ----------
// Sem descrição de fonte licenciada na biblioteca do app: o movimento segue o texto abaixo,
// escrito pelo Claude a seu pedido (12/12/2026) e sem revisão profissional. O boneco trabalha
// com a perna esquerda.

const KNEEL: Trunk = { pelvis: [0, 0.86, 0.15], spine: normalize([0, -0.15, -1]), facing: normalize([0, -1, 0.15]) };
const KNEEL_T = trunkPoints(KNEEL);
const KNEEL_THIGH = normalize([0, -1, 1]);
const KNEEL_BACK = normalize([0, 1, 1]);
const kneelShin = (deg: number): Vec3 => combine([KNEEL_THIGH, Math.cos(rad(deg))], [KNEEL_BACK, Math.sin(rad(deg))]);
const KNEEL_KNEE = along(KNEEL_T.hipLeft, KNEEL_THIGH, THIGH);
function kneelPose(deg: number): Pose {
  const arm = (k: Side) => {
    const sh = k < 0 ? KNEEL_T.shoulderLeft : KNEEL_T.shoulderRight;
    return hinged(sh, along(sh, [0, -1, 0], ARM), [0, 0, -1], FOREARM);
  };
  const support = along(KNEEL_T.hipRight, [0.03, -1, 0.05], THIGH);
  const legs = { left: hinged(KNEEL_T.hipLeft, KNEEL_KNEE, kneelShin(deg), SHIN), right: hinged(KNEEL_T.hipRight, support, [0, -0.02, 1], SHIN) };
  const toe = normalize(combine([KNEEL_THIGH, Math.sin(rad(deg))], [KNEEL_BACK, -Math.cos(rad(deg))]));
  return pose(KNEEL, { left: arm(-1), right: arm(1) }, legs, { handLeft: [0, -0.2, -1], handRight: [0, -0.2, -1], toeLeft: toe, toeRight: normalize([0, -0.6, 0.8]) });
}
const KNEEL_OUT = 10;
const KNEEL_IN = 125;

export const FLEXORA_AJOELHADA: ExerciseDemo = {
  key: "flexora-ajoelhada",
  worked: { primary: ["isquiotibiais"], secondary: ["gastrocnemio"] },
  libraryIds: [],
  ownNames: ["Flexora ajoelhada", "Lever Kneeling Leg Curl"],
  cycleSec: 4.0,
  keys: [
    { at: 0, pose: kneelPose(KNEEL_OUT), phase: "Joelho de apoio embaixo, antebraços nas almofadas, perna quase estendida" },
    { at: 0.3, pose: kneelPose(KNEEL_OUT), phase: "Levando o calcanhar em direção ao glúteo", path: (t) => kneelPose(KNEEL_OUT + (KNEEL_IN - KNEEL_OUT) * t) },
    { at: 1.5, pose: kneelPose(KNEEL_IN), phase: "Segure um instante" },
    { at: 2.0, pose: kneelPose(KNEEL_IN), phase: "Voltando devagar, coxa na almofada", path: (t) => kneelPose(KNEEL_IN + (KNEEL_OUT - KNEEL_IN) * t) },
  ],
  props: (j) => {
    const d = normalize(sub(j.ankleLeft, j.kneeLeft));
    const back: Vec3 = [0, d[2], -d[1]];
    const pad = combine([j.kneeLeft, 1], [d, 0.36], [back, 0.065]);
    const pivot: Vec3 = [-0.27, j.kneeLeft[1], j.kneeLeft[2]];
    const thighPad = combine([KNEEL_T.hipLeft, 1], [KNEEL_THIGH, 0.26], [KNEEL_BACK, -0.1]);
    return [
      { kind: "box", min: [-0.38, 0, -0.75], max: [0.38, 0.04, 0.95], tone: "estrutura" },
      { kind: "box", min: [-0.3, 0.42, -0.62], max: [0.3, 0.46, -0.2], tone: "estofado" },
      { kind: "rod", a: [0, 0, -0.4], b: [0, 0.42, -0.4], radius: 0.04, tone: "estrutura" },
      { kind: "box", min: [0.0, 0.32, 0.12], max: [0.24, 0.37, 0.6], tone: "estofado" },
      { kind: "box", min: [0.06, 0.04, 0.3], max: [0.18, 0.32, 0.6], tone: "estrutura" },
      slab(thighPad, KNEEL_THIGH, 0.17, X, 0.1, 0.03),
      { kind: "rod", a: combine([thighPad, 1], [KNEEL_BACK, -0.03]), b: [-0.1, 0.04, thighPad[2] - 0.1], radius: 0.03, tone: "estrutura" },
      { kind: "rod", a: [-0.27, 0.04, pivot[2]], b: pivot, radius: 0.035, tone: "estrutura" },
      { kind: "disc", center: pivot, axis: X, radius: 0.05, tone: "metal" },
      { kind: "rod", a: pivot, b: [-0.27, pad[1], pad[2]], radius: 0.025, tone: "estrutura" },
      { kind: "rod", a: [-0.27, pad[1], pad[2]], b: [-0.2, pad[1], pad[2]], radius: 0.02, tone: "metal" },
      { kind: "rod", a: [-0.2, pad[1], pad[2]], b: [0.0, pad[1], pad[2]], radius: 0.045, tone: "estofado" },
    ];
  },
  track: (j) => j.ankleLeft,
  workingSide: -1,
  anchored: ["pelvis", "kneeLeft", "kneeRight", "ankleRight", "elbowLeft", "elbowRight"],
  camera: {
    target: [0, 0.6, 0.2],
    distance: 3.0,
    views: [
      { label: "Lado", yaw: 270, pitch: 6 },
      { label: "Frente", yaw: 180, pitch: 20 },
      { label: "Trás", yaw: 0, pitch: 20 },
    ],
  },
  howTo: {
    author: "claude",
    sections: [
      {
        label: "Posição inicial",
        steps: [
          "Ajoelhe-se na máquina com um joelho no apoio de baixo e apoie os antebraços nas almofadas da frente.",
          "Apoie a coxa da outra perna na almofada inclinada, com o rolo atrás do tornozelo, logo acima do calcanhar.",
          "Mantenha o tronco firme e a cabeça alinhada com a coluna.",
        ],
      },
      {
        label: "Movimento",
        steps: [
          "Flexione o joelho e leve o calcanhar em direção ao glúteo, sem tirar a coxa da almofada.",
          "Segure um instante no fim do movimento.",
          "Volte devagar até a perna quase estender, sem deixar o peso bater.",
        ],
      },
      { label: "Final", steps: ["Faça todas as repetições com uma perna e depois troque de lado."] },
    ],
  },
};

// ---------- Abdominal deitado na máquina ----------
// Sem descrição de fonte licenciada na biblioteca do app: o movimento segue o texto abaixo,
// escrito pelo Claude a seu pedido (12/12/2026) e sem revisão profissional.

/** Almofada da máquina sobre a frente do ombro (um pouco para dentro da articulação), no quadro de cima do tronco. */
function lyingPad(tp: ReturnType<typeof trunkPoints>, k: Side): Vec3 {
  const sh = k < 0 ? tp.shoulderLeft : tp.shoulderRight;
  return combine([sh, 1], [tp.lower.right, -k * 0.06], [tp.upper.forward, 0.15], [tp.upper.up, -0.02]);
}
function lyingCrunchPose(t: number): Pose {
  const trunk: Trunk = { pelvis: [0, 0.56, 0.2], spine: [0, 0, -1], facing: [0, 1, 0], bend: 40 * t };
  const tp = trunkPoints(trunk);
  const leg = (k: Side) => {
    const hip = k < 0 ? tp.hipLeft : tp.hipRight;
    return hinged(hip, along(hip, [0, Math.sin(rad(55)), Math.cos(rad(55))], THIGH), normalize([0, -0.85, 0.53]), SHIN);
  };
  // As mãos seguram as hastes que sobem das almofadas; os cotovelos ficam para os lados.
  const arm = (k: Side) => {
    const side = combine([tp.lower.right, k]);
    return { target: combine([lyingPad(tp, k), 1], [tp.upper.forward, 0.12], [tp.upper.up, -0.045]), pole: combine([side, 1], [tp.upper.forward, -0.3]) };
  };
  return pose(trunk, { left: arm(-1), right: arm(1) }, { left: leg(-1), right: leg(1) }, { handLeft: tp.upper.up, handRight: tp.upper.up, toeLeft: [0, -0.1, 1], toeRight: [0, -0.1, 1] });
}

export const ABDOMINAL_DEITADO_MAQUINA: ExerciseDemo = {
  key: "abdominal-deitado-maquina",
  worked: { primary: ["reto-abdominal"], secondary: ["obliquos"] },
  libraryIds: [],
  ownNames: ["Abdominal deitado na máquina", "Lever Lying Crunch"],
  cycleSec: 4.0,
  keys: [
    { at: 0, pose: lyingCrunchPose(0), phase: "Deitado, almofadas sobre os ombros, lombar apoiada" },
    { at: 0.3, pose: lyingCrunchPose(0), phase: "Enrolando o tronco com o abdômen, sem puxar com os braços", path: lyingCrunchPose },
    { at: 1.5, pose: lyingCrunchPose(1), phase: "Segure um instante no alto" },
    { at: 2.0, pose: lyingCrunchPose(1), phase: "Voltando devagar até as costas apoiarem", path: (t) => lyingCrunchPose(1 - t) },
  ],
  props: (j) => {
    const up = normalize(sub(j.neck, j.chest));
    const out: Prop[] = [
      { kind: "box", min: [-0.18, 0.38, -0.75], max: [0.18, 0.45, 0.45], tone: "estofado" },
      { kind: "rod", a: [0, 0, -0.45], b: [0, 0.38, -0.45], radius: 0.04, tone: "estrutura" },
      { kind: "rod", a: [0, 0, 0.25], b: [0, 0.38, 0.25], radius: 0.04, tone: "estrutura" },
      { kind: "box", min: [-0.58, 0, -0.8], max: [0.58, 0.04, 1.0], tone: "estrutura" },
      { kind: "box", min: [-0.2, 0.42, 0.6], max: [0.2, 0.485, 0.95], tone: "estofado" },
      { kind: "box", min: [-0.06, 0.04, 0.72], max: [0.06, 0.42, 0.84], tone: "estrutura" },
    ];
    const right = normalize(sub(j.shoulderRight, j.shoulderLeft));
    const upU = normalize(sub(j.neck, j.chest));
    const tp = { lower: { right }, upper: { up: upU, forward: cross(upU, right) }, shoulderLeft: j.shoulderLeft, shoulderRight: j.shoulderRight } as unknown as ReturnType<typeof trunkPoints>;
    for (const k of [-1, 1] as const) {
      const pad = lyingPad(tp, k);
      const s = Math.sign(pad[0]);
      out.push({ kind: "rod", a: combine([pad, 1], [upU, -0.06]), b: combine([pad, 1], [upU, 0.06]), radius: 0.04, tone: "estofado" });
      // Haste que sobe da almofada (é a pegada); do alto dela, o braço da máquina vai para fora,
      // por cima dos cotovelos, e desce até o eixo ao lado do quadril.
      const fwd = cross(upU, right);
      const riserTop = combine([pad, 1], [fwd, 0.21]);
      out.push({ kind: "rod", a: combine([pad, 1], [fwd, 0.035]), b: riserTop, radius: 0.017, tone: "metal" });
      const outer: Vec3 = [s * 0.52, riserTop[1], riserTop[2]];
      out.push({ kind: "rod", a: riserTop, b: outer, radius: 0.022, tone: "estrutura" });
      out.push({ kind: "rod", a: outer, b: [s * 0.52, 0.6, 0.15], radius: 0.025, tone: "estrutura" });
      out.push({ kind: "disc", center: [s * 0.52, 0.6, 0.15], axis: X, radius: 0.045, tone: "metal" });
      out.push({ kind: "rod", a: [s * 0.52, 0.6, 0.15], b: [s * 0.52, 0.04, 0.15], radius: 0.035, tone: "estrutura" });
    }
    return out;
  },
  track: (j) => j.neck,
  anchored: ["pelvis", "hipLeft", "hipRight", "ankleLeft", "ankleRight"],
  camera: {
    target: [0, 0.65, -0.05],
    distance: 2.8,
    views: [
      { label: "Trás", yaw: 0, pitch: 40 },
      { label: "Lado", yaw: 90, pitch: 30 },
      { label: "Frente", yaw: 180, pitch: 40 },
    ],
  },
  howTo: {
    author: "claude",
    sections: [
      {
        label: "Posição inicial",
        steps: [
          "Deite-se de costas no banco da máquina, com os joelhos flexionados e os pés apoiados.",
          "Ajuste as almofadas para que fiquem sobre os ombros e segure as pegadas.",
          "A lombar fica apoiada no banco.",
        ],
      },
      {
        label: "Movimento",
        steps: [
          "Contraia o abdômen e enrole o tronco para cima, tirando os ombros do banco, sem puxar com os braços.",
          "A lombar continua apoiada durante todo o movimento.",
          "Segure um instante no alto e volte devagar até as costas apoiarem de novo.",
        ],
      },
      { label: "Final", steps: ["Repita pelo número de repetições planejado."] },
    ],
  },
};

export const LOWER_DEMOS: readonly ExerciseDemo[] = [AGACHAMENTO_BULGARO, MESA_FLEXORA, FLEXORA_AJOELHADA, ABDOMINAL_DEITADO_MAQUINA];
