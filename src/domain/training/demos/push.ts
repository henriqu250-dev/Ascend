// Push (e o peito do Upper): supino reto com barra, supino inclinado com halteres, voador, crucifixo
// inverso na máquina, elevação lateral na máquina, tríceps na polia com barra, supino deitado
// articulado e crucifixo inclinado na máquina. Os da biblioteca seguem a descrição da fonte (Free
// Exercise DB ou wger), citada acima de cada um; os exercícios próprios, o texto escrito pelo Claude.
import { combine, cross, distance, normalize, solvePose, sub, type Joints, type Pose, type Vec3 } from "./rig.ts";
import { ARM, FOREARM, along, hinged, pose, swing, trunkPoints, type Trunk } from "./poses.ts";
import { X, Y, Z, barbell, bench, cableTower, dumbbell, gripCenter, gripLeft, gripRight, handle, palmAxis, slab } from "./props.ts";
import type { ExerciseDemo, Prop } from "./types.ts";

const SIDES = [-1, 1] as const;
type Side = (typeof SIDES)[number];

// ---------- Supino reto com barra ----------
// Fonte (Free Exercise DB, "Barbell Bench Press - Medium Grip"): pegada média, que forma 90 graus
// entre braço e antebraço no meio do movimento; desce até a barra tocar o meio do peito; pausa
// breve; empurra de volta; braços estendidos no alto, segurando por um segundo; a descida leva
// cerca do dobro do tempo da subida.

const BENCH_GRIP = 0.38;
function benchPose(barY: number, barZ: number): Pose {
  return {
    pelvis: [0, 0.55, 0.15],
    spine: [0, 0, -1],
    facing: [0, 1, 0],
    armLeft: { target: [BENCH_GRIP, barY - 0.045, barZ], pole: [0.68, -0.62, 0.39] },
    armRight: { target: [-BENCH_GRIP, barY - 0.045, barZ], pole: [-0.68, -0.62, 0.39] },
    legLeft: { target: [0.32, 0.075, 0.62], pole: [0.3, 1, 0.4] },
    legRight: { target: [-0.32, 0.075, 0.62], pole: [-0.3, 1, 0.4] },
    handLeft: [0, 1, 0],
    handRight: [0, 1, 0],
    toeLeft: [0.25, -0.15, 1],
    toeRight: [-0.25, -0.15, 1],
  };
}
/** Alto: punhos sobre os ombros, braços quase estendidos. Embaixo: barra no meio do peito. */
const BENCH_TOP: [number, number] = [1.11, -0.28];
const BENCH_BOTTOM: [number, number] = [0.684, -0.17];

export const SUPINO_RETO_BARRA: ExerciseDemo = {
  key: "supino-reto-barra",
  worked: { primary: ["peitoral-medio"], secondary: ["deltoide-anterior", "triceps"] },
  libraryIds: ["lib:supino-reto-barra"],
  ownNames: [],
  cycleSec: 4.4,
  keys: [
    { at: 0, pose: benchPose(...BENCH_TOP), phase: "Braços estendidos: segure 1 segundo" },
    { at: 1, pose: benchPose(...BENCH_TOP), phase: "Descendo devagar até o meio do peito" },
    { at: 3, pose: benchPose(...BENCH_BOTTOM), phase: "Pausa breve com a barra no peito" },
    { at: 3.4, pose: benchPose(...BENCH_BOTTOM), phase: "Empurrando a barra de volta" },
  ],
  props: (j) => [
    ...bench(0.14, -0.78, 0.42),
    { kind: "box", min: [-0.62, 0, -0.5], max: [0.62, 0.04, -0.34], tone: "estrutura" },
    { kind: "rod", a: [0.56, 0, -0.42], b: [0.56, 1.22, -0.42], radius: 0.025, tone: "estrutura" },
    { kind: "rod", a: [-0.56, 0, -0.42], b: [-0.56, 1.22, -0.42], radius: 0.025, tone: "estrutura" },
    { kind: "rod", a: [0.56, 1.13, -0.42], b: [0.56, 1.13, -0.33], radius: 0.014, tone: "metal" },
    { kind: "rod", a: [-0.56, 1.13, -0.42], b: [-0.56, 1.13, -0.33], radius: 0.014, tone: "metal" },
    ...barbell(gripCenter(j), normalize(sub(gripLeft(j), gripRight(j))), 1.0, [0.78, 0.84]),
  ],
  track: gripCenter,
  anchored: ["pelvis", "ankleLeft", "ankleRight"],
  camera: {
    target: [0, 0.68, -0.12],
    distance: 2.8,
    views: [
      { label: "Trás", yaw: 180, pitch: 24 },
      { label: "Lado", yaw: 90, pitch: 6 },
      { label: "Frente", yaw: 0, pitch: 24 },
    ],
  },
  howTo: null,
};

// ---------- Supino inclinado com halteres ----------
// Fonte (Free Exercise DB, "Incline Dumbbell Press"): costas no banco inclinado; halteres na largura
// dos ombros, palmas para a frente; empurra para cima com o peitoral; braços estendidos no alto,
// segura um segundo e baixa devagar (a descida leva cerca do dobro da subida).

const INCLINE: Trunk = { pelvis: [0, 0.55, 0], spine: [0, Math.sin(0.7), Math.cos(0.7)], facing: [0, Math.cos(0.7), -Math.sin(0.7)] };
const INCLINE_T = trunkPoints(INCLINE);
function inclinePose(h: number): Pose {
  const { right } = INCLINE_T.lower;
  const facing = INCLINE_T.upper.forward;
  const arm = (k: Side) => {
    const sh = k < 0 ? INCLINE_T.shoulderLeft : INCLINE_T.shoulderRight;
    const bottom = combine([sh, 1], [right, k * 0.23], [facing, 0.08], [INCLINE_T.upper.up, -0.03]);
    const top = combine([sh, 1], [right, -k * 0.04], [Y, 0.52]);
    return { target: combine([bottom, 1 - h], [top, h]), pole: combine([right, k * 0.7], [facing, -0.7]) };
  };
  const leg = (k: Side) => ({ target: [k * 0.25, 0.075, -0.5] as Vec3, pole: [k * 0.2, 1, -0.3] as Vec3 });
  return pose(INCLINE, { left: arm(-1), right: arm(1) }, { left: leg(-1), right: leg(1) }, { toeLeft: [-0.2, -0.15, -1], toeRight: [0.2, -0.15, -1] });
}

/** Banco inclinado (assento, encosto, pés e base), o mesmo do supino e do crucifixo inclinados. */
function inclineBench(): Prop[] {
  const back = INCLINE_T.lower.up;
  const facing = INCLINE_T.lower.forward;
  return [
    { kind: "box", min: [-0.17, 0.37, -0.32], max: [0.17, 0.42, 0.1], tone: "estofado" },
    slab(combine([INCLINE.pelvis, 1], [back, 0.38], [facing, -0.14]), back, 0.42, X, 0.16, 0.035),
    { kind: "rod", a: [0, 0, -0.1], b: [0, 0.37, -0.1], radius: 0.04, tone: "estrutura" },
    { kind: "rod", a: [0, 0, 0.55], b: combine([INCLINE.pelvis, 1], [back, 0.6], [facing, -0.18]), radius: 0.035, tone: "estrutura" },
    { kind: "box", min: [-0.28, 0, -0.4], max: [0.28, 0.04, 0.65], tone: "estrutura" },
  ];
}

export const SUPINO_INCLINADO_HALTERES: ExerciseDemo = {
  key: "supino-inclinado-halteres",
  worked: { primary: ["peitoral-superior"], secondary: ["deltoide-anterior", "triceps"] },
  libraryIds: ["lib:supino-inclinado-halteres"],
  ownNames: [],
  cycleSec: 4.4,
  keys: [
    { at: 0, pose: inclinePose(0), phase: "Halteres na largura dos ombros, palmas para a frente" },
    { at: 0.4, pose: inclinePose(0), phase: "Empurrando os halteres para cima com o peito" },
    { at: 1.4, pose: inclinePose(1), phase: "Braços estendidos: segure 1 segundo" },
    { at: 2.4, pose: inclinePose(1), phase: "Baixando devagar, com controle" },
  ],
  props: (j) => [...inclineBench(), ...dumbbell(gripLeft(j), palmAxis(j, -1, INCLINE_T.lower.right)), ...dumbbell(gripRight(j), palmAxis(j, 1, INCLINE_T.lower.right))],
  track: gripCenter,
  anchored: ["pelvis", "ankleLeft", "ankleRight"],
  camera: {
    target: [0, 0.85, 0.05],
    distance: 2.8,
    views: [
      { label: "Frente", yaw: 180, pitch: 24 },
      { label: "Lado", yaw: 270, pitch: 8 },
      { label: "Trás", yaw: 0, pitch: 24 },
    ],
  },
  howTo: null,
};

// ---------- Voador ----------
// O voador é feito de costas para a máquina: encosto atrás, coluna e braços da máquina atrás e acima.

const PEC_DECK: Trunk = { pelvis: [0, 0.56, 0.08], spine: [0, 1, 0.05], facing: [0, 0, -1] };

/** Braço na horizontal, a `deg` graus da frente (negativo = cruza para dentro; 90 = para o lado). */
function flyArm(t: ReturnType<typeof trunkPoints>, k: Side, deg: number, reach: number, pole: Vec3) {
  const sh = k < 0 ? t.shoulderLeft : t.shoulderRight;
  return { target: combine([sh, 1], [swing([0, 0, -1], [k, 0, 0], deg), reach]), pole };
}
function seatedLegs(hipZ: number) {
  const leg = (k: Side) => ({ target: [k * 0.2, 0.075, hipZ - 0.4] as Vec3, pole: [k * 0.15, 0.6, -1] as Vec3 });
  return { left: leg(-1), right: leg(1) };
}
const SEATED_TOES = { toeLeft: [-0.2, -0.15, -1] as Vec3, toeRight: [0.2, -0.15, -1] as Vec3 };
/** Assento de máquina (topo em 0,43 m, para quem senta com a bacia a 0,56 m), coluna e base atrás. */
const machineSeatProps = (z0: number, z1: number, postZ: number): Prop[] => [
  { kind: "box", min: [-0.2, 0.38, z0], max: [0.2, 0.43, z1], tone: "estofado" },
  { kind: "rod", a: [0, 0, postZ], b: [0, 0.38, postZ], radius: 0.04, tone: "estrutura" },
  { kind: "box", min: [-0.3, 0, -0.15], max: [0.3, 0.04, 0.65], tone: "estrutura" },
];

function pecDeckProps(j: Joints): Prop[] {
  const out: Prop[] = [
    ...machineSeatProps(-0.2, 0.25, 0.02),
    { kind: "rod", a: [0, 0, 0.55], b: [0, 1.55, 0.55], radius: 0.045, tone: "estrutura" },
    { kind: "rod", a: [-0.24, 1.55, 0.55], b: [0.24, 1.55, 0.55], radius: 0.035, tone: "estrutura" },
    slab([0, 0.98, 0.255], Y, 0.3, X, 0.16, 0.035),
    { kind: "rod", a: [0, 0.98, 0.29], b: [0, 0.98, 0.55], radius: 0.03, tone: "estrutura" },
  ];
  for (const [g, x] of [
    [gripLeft(j), -0.24],
    [gripRight(j), 0.24],
  ] as const) {
    const top = combine([g, 1], [Y, 0.1]);
    const pivot: Vec3 = [x * 0.8, 1.42, 0.12];
    out.push({ kind: "rod", a: [x, 1.55, 0.55], b: pivot, radius: 0.03, tone: "estrutura" });
    out.push({ kind: "rod", a: pivot, b: [top[0], 1.42, top[2]], radius: 0.026, tone: "estrutura" });
    out.push({ kind: "rod", a: [top[0], 1.42, top[2]], b: top, radius: 0.022, tone: "estrutura" });
    out.push(handle(g, Y, 0.09));
  }
  return out;
}

// Fonte (Free Exercise DB, "Butterfly"): sentado com as costas no encosto, segurando as pegadas, braços
// paralelos ao chão; junta as pegadas devagar contraindo o peitoral; segura a contração por um
// segundo; volta devagar até o peitoral alongar por completo.

const PEC_T = trunkPoints(PEC_DECK);
function voadorPose(deg: number): Pose {
  const arm = (k: Side) => flyArm(PEC_T, k, deg, 0.5, [k * 0.2, -1, 0.3]);
  return pose(PEC_DECK, { left: arm(-1), right: arm(1) }, seatedLegs(PEC_DECK.pelvis[2]), SEATED_TOES);
}
const VOADOR_OPEN = 95;
const VOADOR_CLOSED = -14;

export const VOADOR: ExerciseDemo = {
  key: "voador",
  worked: { primary: ["peitoral-medio"], secondary: ["deltoide-anterior"] },
  libraryIds: ["lib:voador"],
  ownNames: [],
  cycleSec: 4.5,
  keys: [
    { at: 0, pose: voadorPose(VOADOR_OPEN), phase: "Braços abertos na altura dos ombros, peito alongado" },
    { at: 0.3, pose: voadorPose(VOADOR_OPEN), phase: "Juntando as pegadas, contraindo o peito", path: (t) => voadorPose(VOADOR_OPEN + (VOADOR_CLOSED - VOADOR_OPEN) * t) },
    { at: 1.5, pose: voadorPose(VOADOR_CLOSED), phase: "Segure 1 segundo" },
    { at: 2.5, pose: voadorPose(VOADOR_CLOSED), phase: "Voltando devagar até alongar o peito", path: (t) => voadorPose(VOADOR_CLOSED + (VOADOR_OPEN - VOADOR_CLOSED) * t) },
  ],
  props: pecDeckProps,
  track: gripLeft,
  anchored: ["pelvis", "shoulderLeft", "shoulderRight", "ankleLeft", "ankleRight"],
  camera: {
    target: [0, 0.98, -0.08],
    distance: 2.6,
    views: [
      { label: "Frente", yaw: 180, pitch: 10 },
      { label: "Lado", yaw: 270, pitch: 8 },
      { label: "Trás", yaw: 0, pitch: 10 },
    ],
  },
  howTo: null,
};

// ---------- Crucifixo inverso na máquina ----------
// Fonte (Free Exercise DB, "Reverse Machine Flyes"): pegadas na altura dos ombros, palmas para dentro;
// em semicírculo, leva as mãos para os lados e para trás contraindo a parte de trás dos ombros;
// braços levemente flexionados o tempo todo, movimento só no ombro; pausa no fim e volta devagar.
// É o contrário do voador: sentado de frente para a máquina, com o peito no apoio; a coluna e os
// braços da máquina ficam na frente, e o esforço é abrir os braços para trás.

const REAR_DECK: Trunk = { pelvis: [0, 0.56, 0.06], spine: normalize([0, 1, -0.1]), facing: [0, 0, -1] };
const REAR_T = trunkPoints(REAR_DECK);
const REAR_PAD_Z = REAR_T.chest[2] - 0.12 - 0.035;
const REAR_COLUMN_Z = -0.78;
function inversoPose(deg: number): Pose {
  const arm = (k: Side) => {
    const sh = k < 0 ? REAR_T.shoulderLeft : REAR_T.shoulderRight;
    const side: Vec3 = [k, 0, 0];
    return { target: combine([sh, 1], [swing([0, 0, -1], side, deg), 0.52]), pole: combine([swing([0, 0, -1], side, deg + 90), 1], [Y, 0.15]) };
  };
  return pose(REAR_DECK, { left: arm(-1), right: arm(1) }, seatedLegs(REAR_DECK.pelvis[2]), SEATED_TOES);
}
const INVERSO_FRONT = 4;
const INVERSO_BACK = 98;

export const CRUCIFIXO_INVERSO_MAQUINA: ExerciseDemo = {
  key: "crucifixo-inverso-maquina",
  worked: { primary: ["deltoide-posterior"], secondary: ["romboides", "trapezio-medio"] },
  libraryIds: ["lib:crucifixo-inverso-maquina"],
  ownNames: [],
  cycleSec: 4.0,
  keys: [
    { at: 0, pose: inversoPose(INVERSO_FRONT), phase: "De frente para a máquina, peito no apoio, pegadas à frente na altura dos ombros" },
    { at: 0.3, pose: inversoPose(INVERSO_FRONT), phase: "Abrindo os braços para os lados e para trás, com a parte de trás dos ombros", path: (t) => inversoPose(INVERSO_FRONT + (INVERSO_BACK - INVERSO_FRONT) * t) },
    { at: 1.5, pose: inversoPose(INVERSO_BACK), phase: "Pausa com os braços abertos" },
    { at: 2.0, pose: inversoPose(INVERSO_BACK), phase: "Voltando devagar para a frente", path: (t) => inversoPose(INVERSO_BACK + (INVERSO_FRONT - INVERSO_BACK) * t) },
  ],
  props: (j) => {
    const out: Prop[] = [
      ...machineSeatProps(-0.18, 0.25, 0.04),
      { kind: "box", min: [-0.1, 0, REAR_COLUMN_Z - 0.15], max: [0.1, 0.04, -0.15], tone: "estrutura" },
      { kind: "rod", a: [0, 0, REAR_COLUMN_Z], b: [0, 1.62, REAR_COLUMN_Z], radius: 0.045, tone: "estrutura" },
      slab([0, 0.82, REAR_PAD_Z], Y, 0.13, X, 0.15, 0.035),
      { kind: "rod", a: [0, 0.82, REAR_PAD_Z - 0.035], b: [0, 0.82, REAR_COLUMN_Z], radius: 0.03, tone: "estrutura" },
      { kind: "rod", a: [0, 1.62, REAR_COLUMN_Z], b: [0, 1.62, REAR_T.shoulderLeft[2]], radius: 0.035, tone: "estrutura" },
      { kind: "rod", a: [-0.22, 1.62, REAR_T.shoulderLeft[2]], b: [0.22, 1.62, REAR_T.shoulderLeft[2]], radius: 0.035, tone: "estrutura" },
    ];
    for (const [sh, g] of [
      [j.shoulderLeft, gripLeft(j)],
      [j.shoulderRight, gripRight(j)],
    ] as const) {
      // O braço da máquina gira num eixo vertical bem acima do ombro.
      const pivot: Vec3 = [sh[0], 1.45, sh[2]];
      const top = combine([g, 1], [Y, 0.1]);
      out.push({ kind: "rod", a: [Math.sign(sh[0]) * 0.22, 1.62, sh[2]], b: pivot, radius: 0.03, tone: "estrutura" });
      out.push({ kind: "disc", center: pivot, axis: Y, radius: 0.045, tone: "metal" });
      out.push({ kind: "rod", a: pivot, b: [top[0], 1.45, top[2]], radius: 0.026, tone: "estrutura" });
      out.push({ kind: "rod", a: [top[0], 1.45, top[2]], b: top, radius: 0.022, tone: "estrutura" });
      out.push(handle(g, Y, 0.09));
    }
    return out;
  },
  track: gripRight,
  anchored: ["pelvis", "shoulderLeft", "shoulderRight", "ankleLeft", "ankleRight"],
  camera: {
    target: [0, 0.98, -0.05],
    distance: 2.7,
    views: [
      { label: "Trás", yaw: 0, pitch: 30 },
      { label: "Lado", yaw: 90, pitch: 8 },
      { label: "Frente", yaw: 180, pitch: 30 },
    ],
  },
  howTo: null,
};

// ---------- Elevação lateral na máquina ----------
// Fonte (wger, "Lateral Raise Machine"): ombros alinhados com o eixo da máquina, peito na almofada;
// cotovelos levemente flexionados e ombros baixos; leva os braços para os lados até ficarem
// paralelos ao chão; pausa curta no alto, sem encolher os ombros; desce devagar.

const LATERAL: Trunk = { pelvis: [0, 0.56, 0.05], spine: normalize([0, 1, -0.05]), facing: [0, 0, -1] };
const LATERAL_T = trunkPoints(LATERAL);
const LATERAL_PAD_Z = LATERAL_T.chest[2] - 0.12 - 0.035;
function lateralPose(deg: number): Pose {
  const arm = (k: Side) => {
    const sh = k < 0 ? LATERAL_T.shoulderLeft : LATERAL_T.shoulderRight;
    const dir = normalize(combine([swing([0, -1, 0], [k, 0, 0], deg), 1], [[0, 0, -1], 0.12]));
    return { target: combine([sh, 1], [dir, 0.53]), pole: [0, -0.3, 1] as Vec3 };
  };
  return pose(LATERAL, { left: arm(-1), right: arm(1) }, seatedLegs(LATERAL.pelvis[2]), SEATED_TOES);
}
const LATERAL_LOW = 12;
const LATERAL_HIGH = 88;

export const ELEVACAO_LATERAL_MAQUINA: ExerciseDemo = {
  key: "elevacao-lateral-maquina",
  worked: { primary: ["deltoide-lateral"], secondary: ["deltoide-anterior", "trapezio-superior"] },
  libraryIds: ["lib:elevacao-lateral-maquina"],
  ownNames: [],
  cycleSec: 3.9,
  keys: [
    { at: 0, pose: lateralPose(LATERAL_LOW), phase: "Braços ao lado do corpo, ombros baixos" },
    { at: 0.3, pose: lateralPose(LATERAL_LOW), phase: "Subindo os braços pelos lados até a altura dos ombros", path: (t) => lateralPose(LATERAL_LOW + (LATERAL_HIGH - LATERAL_LOW) * t) },
    { at: 1.5, pose: lateralPose(LATERAL_HIGH), phase: "Pausa curta no alto, sem encolher os ombros" },
    { at: 1.9, pose: lateralPose(LATERAL_HIGH), phase: "Descendo devagar", path: (t) => lateralPose(LATERAL_HIGH + (LATERAL_LOW - LATERAL_HIGH) * t) },
  ],
  props: (j) => {
    const out: Prop[] = [
      ...machineSeatProps(-0.15, 0.25, 0.05),
      { kind: "box", min: [-0.08, 0, -0.62], max: [0.08, 0.04, -0.15], tone: "estrutura" },
      slab([0, 0.86, LATERAL_PAD_Z], Y, 0.15, X, 0.15, 0.035),
      { kind: "rod", a: [0, 0, -0.5], b: [0, 1.45, -0.5], radius: 0.045, tone: "estrutura" },
      { kind: "rod", a: [0, 0.86, LATERAL_PAD_Z - 0.035], b: [0, 0.86, -0.5], radius: 0.03, tone: "estrutura" },
    ];
    for (const [k, sh, el, g] of [
      [-1, j.shoulderLeft, j.elbowLeft, gripLeft(j)],
      [1, j.shoulderRight, j.elbowRight, gripRight(j)],
    ] as const) {
      // Almofada do lado de fora do braço, logo acima do cotovelo; o braço da máquina gira num eixo
      // que passa pelo ombro, de frente para trás.
      const armDir = normalize(sub(el, sh));
      const out1 = normalize(combine([cross(Z, armDir), k]));
      const pad = combine([el, 1], [armDir, -0.07], [out1, 0.096]);
      const pivot: Vec3 = [sh[0], sh[1], -0.42];
      out.push({ kind: "rod", a: [0, sh[1], -0.5], b: pivot, radius: 0.03, tone: "estrutura" });
      out.push({ kind: "rod", a: pivot, b: [pad[0], pad[1], -0.42], radius: 0.026, tone: "estrutura" });
      out.push({ kind: "rod", a: [pad[0], pad[1], -0.42], b: combine([pad, 1], [Z, -0.08]), radius: 0.022, tone: "estrutura" });
      out.push({ kind: "rod", a: combine([pad, 1], [Z, -0.08]), b: combine([pad, 1], [Z, 0.08]), radius: 0.045, tone: "estofado" });
      out.push(handle(g, Z, 0.05));
    }
    return out;
  },
  track: gripLeft,
  anchored: ["pelvis", "shoulderLeft", "shoulderRight", "ankleLeft", "ankleRight"],
  camera: {
    target: [0, 0.95, 0.0],
    distance: 2.6,
    views: [
      { label: "Frente", yaw: 180, pitch: 10 },
      { label: "Lado", yaw: 270, pitch: 8 },
      { label: "Trás", yaw: 0, pitch: 10 },
    ],
  },
  howTo: null,
};

// ---------- Tríceps na polia com barra ----------
// Fonte (Free Exercise DB, "Triceps Pushdown"): barra na polia alta, pegada pronada na largura dos
// ombros; em pé, tronco reto com uma inclinação bem pequena para a frente; braços junto ao corpo,
// antebraços apontando para cima; desce a barra até a frente das coxas com os braços estendidos;
// só os antebraços se movem; segura um segundo e volta devagar.

const PUSHDOWN: Trunk = { pelvis: [0, 0.97, 0.02], spine: [0, 1, -0.1], facing: [0, 0, -1] };
const PUSHDOWN_T = trunkPoints(PUSHDOWN);
const pushdownElbow = (k: Side) => along(k < 0 ? PUSHDOWN_T.shoulderLeft : PUSHDOWN_T.shoulderRight, [k * 0.02, -1, -0.06], ARM);
function pushdownPose(deg: number): Pose {
  const a = (deg * Math.PI) / 180;
  const arm = (k: Side) => hinged(k < 0 ? PUSHDOWN_T.shoulderLeft : PUSHDOWN_T.shoulderRight, pushdownElbow(k), [0, -Math.cos(a), -Math.sin(a)], FOREARM);
  const leg = (k: Side) => ({ target: [k * 0.13, 0.075, 0.04] as Vec3, pole: [0, 0, -1] as Vec3 });
  return pose(PUSHDOWN, { left: arm(-1), right: arm(1) }, { left: leg(-1), right: leg(1) }, { toeLeft: [-0.2, -0.15, -1], toeRight: [0.2, -0.15, -1] });
}
const PUSHDOWN_UP = 128;
const PUSHDOWN_DOWN = 12;
const PULLEY_HIGH: Vec3 = [0, 2.0, -0.5];
const PUSHDOWN_REST = distance(PULLEY_HIGH, gripCenter(solvePose(pushdownPose(PUSHDOWN_UP)).joints));

export const TRICEPS_POLIA_BARRA: ExerciseDemo = {
  key: "triceps-polia-barra",
  worked: { primary: ["triceps"], secondary: [] },
  libraryIds: ["lib:triceps-polia-barra"],
  ownNames: [],
  cycleSec: 4.5,
  keys: [
    { at: 0, pose: pushdownPose(PUSHDOWN_UP), phase: "Braços junto ao corpo, antebraços apontando para cima" },
    { at: 0.3, pose: pushdownPose(PUSHDOWN_UP), phase: "Descendo a barra até a frente das coxas: só os antebraços se movem", path: (t) => pushdownPose(PUSHDOWN_UP + (PUSHDOWN_DOWN - PUSHDOWN_UP) * t) },
    { at: 1.5, pose: pushdownPose(PUSHDOWN_DOWN), phase: "Braços estendidos: segure 1 segundo" },
    { at: 2.5, pose: pushdownPose(PUSHDOWN_DOWN), phase: "Voltando devagar", path: (t) => pushdownPose(PUSHDOWN_DOWN + (PUSHDOWN_UP - PUSHDOWN_DOWN) * t) },
  ],
  props: (j) => {
    const bar = gripCenter(j);
    const lift = Math.max(0, distance(PULLEY_HIGH, bar) - PUSHDOWN_REST);
    return [
      ...cableTower(-0.8, lift),
      { kind: "box", min: [-0.06, 1.92, -0.8], max: [0.06, 2.08, -0.56], tone: "estrutura" },
      { kind: "disc", center: PULLEY_HIGH, axis: X, radius: 0.05, tone: "metal" },
      { kind: "rod", a: combine([PULLEY_HIGH, 1], [normalize(sub(bar, PULLEY_HIGH)), 0.05]), b: bar, radius: 0.005, tone: "cabo" },
      ...barbell(bar, normalize(sub(gripLeft(j), gripRight(j))), 0.3, []),
    ];
  },
  track: gripCenter,
  anchored: ["pelvis", "shoulderLeft", "shoulderRight", "elbowLeft", "elbowRight", "ankleLeft", "ankleRight"],
  camera: {
    target: [0, 1.0, -0.2],
    distance: 2.95,
    views: [
      { label: "Trás", yaw: 0, pitch: 10 },
      { label: "Lado", yaw: 90, pitch: 4 },
      { label: "Frente", yaw: 180, pitch: 10 },
    ],
  },
  howTo: null,
};

// ---------- Supino deitado articulado ----------
// Sem descrição de fonte licenciada na biblioteca do app: o movimento segue o texto abaixo,
// escrito pelo Claude a seu pedido (12/12/2026) e sem revisão profissional.

const LEVER_PRESS = (t: number) => benchPose(BENCH_TOP[0] + (BENCH_BOTTOM[0] - BENCH_TOP[0]) * t, BENCH_TOP[1] + (BENCH_BOTTOM[1] - BENCH_TOP[1]) * t);

export const SUPINO_DEITADO_ARTICULADO: ExerciseDemo = {
  key: "supino-deitado-articulado",
  worked: { primary: ["peitoral-medio"], secondary: ["deltoide-anterior", "triceps"] },
  libraryIds: [],
  ownNames: ["Supino deitado articulado", "Lever Lying Chest Press"],
  cycleSec: 4.0,
  keys: [
    { at: 0, pose: LEVER_PRESS(0), phase: "Braços quase estendidos, sem travar os cotovelos" },
    { at: 0.3, pose: LEVER_PRESS(0), phase: "Descendo devagar até perto da altura do peito" },
    { at: 2.3, pose: LEVER_PRESS(1), phase: "Mãos perto da altura do peito" },
    { at: 2.6, pose: LEVER_PRESS(1), phase: "Empurrando as pegadas para cima" },
  ],
  props: (j) => {
    const out: Prop[] = [...bench(0.14, -0.78, 0.42), { kind: "rod", a: [-0.5, 1.42, -0.95], b: [0.5, 1.42, -0.95], radius: 0.035, tone: "estrutura" }];
    for (const g of [gripLeft(j), gripRight(j)]) {
      // Cada braço da máquina vem do lado da sua mão (deitado de costas, a esquerda fica em +x).
      const k = Math.sign(g[0]) as Side;
      const pivot: Vec3 = [k * 0.5, 1.42, -0.95];
      const end = combine([g, 1], [X, k * 0.09]);
      out.push({ kind: "rod", a: [k * 0.5, 0, -0.95], b: pivot, radius: 0.04, tone: "estrutura" });
      out.push({ kind: "rod", a: pivot, b: end, radius: 0.03, tone: "estrutura" });
      out.push(handle(g, X, 0.09));
      const horn = combine([pivot, 0.65], [end, 0.35]);
      out.push({ kind: "rod", a: horn, b: combine([horn, 1], [X, k * 0.18]), radius: 0.02, tone: "metal" });
      out.push({ kind: "disc", center: combine([horn, 1], [X, k * 0.14]), axis: X, radius: 0.14, tone: "anilha" });
    }
    out.push({ kind: "box", min: [-0.62, 0, -1.05], max: [0.62, 0.04, -0.85], tone: "estrutura" });
    return out;
  },
  track: gripRight,
  anchored: ["pelvis", "ankleLeft", "ankleRight"],
  camera: {
    target: [0, 0.7, -0.2],
    distance: 3.0,
    views: [
      { label: "Trás", yaw: 180, pitch: 24 },
      { label: "Lado", yaw: 90, pitch: 6 },
      { label: "Frente", yaw: 0, pitch: 24 },
    ],
  },
  howTo: {
    author: "claude",
    sections: [
      {
        label: "Posição inicial",
        steps: [
          "Deite-se no banco com a cabeça, as costas e o quadril apoiados e os pés firmes no chão.",
          "Ajuste o banco para que as pegadas fiquem na linha do meio do peito.",
          "Segure as pegadas com as mãos um pouco mais abertas que os ombros.",
        ],
      },
      {
        label: "Movimento",
        steps: [
          "Empurre as pegadas para cima até quase estender os braços, sem travar os cotovelos.",
          "Desça devagar até as mãos chegarem perto da altura do peito.",
          "Mantenha as costas e os ombros apoiados no banco durante todo o movimento.",
        ],
      },
      { label: "Final", steps: ["Repita pelo número de repetições planejado."] },
    ],
  },
};

// ---------- Crucifixo inclinado na máquina ----------
// Sem descrição de fonte licenciada na biblioteca do app: o movimento segue o texto abaixo,
// escrito pelo Claude a seu pedido (12/12/2026) e sem revisão profissional.

function inclineFlyPose(deg: number): Pose {
  const { right } = INCLINE_T.lower;
  const forward = INCLINE_T.upper.forward;
  const arm = (k: Side) => {
    const out = combine([right, k]);
    const sh = k < 0 ? INCLINE_T.shoulderLeft : INCLINE_T.shoulderRight;
    return { target: combine([sh, 1], [swing(forward, out, deg), 0.5]), pole: combine([swing(forward, out, deg + 90), 1], [INCLINE_T.upper.up, -0.2]) };
  };
  const leg = (k: Side) => ({ target: [k * 0.25, 0.075, -0.5] as Vec3, pole: [k * 0.2, 1, -0.3] as Vec3 });
  return pose(INCLINE, { left: arm(-1), right: arm(1) }, { left: leg(-1), right: leg(1) }, { handLeft: INCLINE_T.upper.up, handRight: INCLINE_T.upper.up, toeLeft: [-0.2, -0.15, -1], toeRight: [0.2, -0.15, -1] });
}
const INCLINE_FLY_OPEN = 82;
const INCLINE_FLY_CLOSED = 8;

export const CRUCIFIXO_INCLINADO_MAQUINA: ExerciseDemo = {
  key: "crucifixo-inclinado-maquina",
  worked: { primary: ["peitoral-superior"], secondary: ["deltoide-anterior"] },
  libraryIds: [],
  ownNames: ["Crucifixo inclinado na máquina", "Lever Incline Fly"],
  cycleSec: 4.2,
  keys: [
    { at: 0, pose: inclineFlyPose(INCLINE_FLY_OPEN), phase: "Braços abertos na linha dos ombros, cotovelos levemente flexionados" },
    { at: 0.3, pose: inclineFlyPose(INCLINE_FLY_OPEN), phase: "Juntando as pegadas em arco, como num abraço", path: (t) => inclineFlyPose(INCLINE_FLY_OPEN + (INCLINE_FLY_CLOSED - INCLINE_FLY_OPEN) * t) },
    { at: 1.5, pose: inclineFlyPose(INCLINE_FLY_CLOSED), phase: "Contraia o peito por um instante" },
    { at: 2.0, pose: inclineFlyPose(INCLINE_FLY_CLOSED), phase: "Voltando devagar até alongar o peito", path: (t) => inclineFlyPose(INCLINE_FLY_CLOSED + (INCLINE_FLY_OPEN - INCLINE_FLY_CLOSED) * t) },
  ],
  props: (j) => {
    const up = INCLINE_T.upper.up;
    const out: Prop[] = [...inclineBench(), { kind: "rod", a: [0, 0, 0.78], b: [0, 1.25, 0.78], radius: 0.045, tone: "estrutura" }];
    for (const [sh, g] of [
      [j.shoulderLeft, gripLeft(j)],
      [j.shoulderRight, gripRight(j)],
    ] as const) {
      const pivot = combine([sh, 1], [up, 0.16]);
      const top = combine([g, 1], [up, 0.09]);
      out.push({ kind: "rod", a: [0, 1.25, 0.78], b: pivot, radius: 0.03, tone: "estrutura" });
      out.push({ kind: "disc", center: pivot, axis: up, radius: 0.05, tone: "metal" });
      out.push({ kind: "rod", a: pivot, b: top, radius: 0.025, tone: "estrutura" });
      out.push(handle(g, up, 0.08));
    }
    return out;
  },
  track: gripRight,
  anchored: ["pelvis", "shoulderLeft", "shoulderRight", "ankleLeft", "ankleRight"],
  camera: {
    target: [0, 0.9, 0.05],
    distance: 2.9,
    views: [
      { label: "Frente", yaw: 180, pitch: 26 },
      { label: "Lado", yaw: 270, pitch: 8 },
      { label: "Trás", yaw: 0, pitch: 26 },
    ],
  },
  howTo: {
    author: "claude",
    sections: [
      {
        label: "Posição inicial",
        steps: [
          "Sente-se no banco inclinado com as costas e a cabeça apoiadas e os pés firmes no chão.",
          "Segure as pegadas com os braços abertos na linha dos ombros e os cotovelos levemente flexionados.",
        ],
      },
      {
        label: "Movimento",
        steps: [
          "Junte as pegadas à frente do peito num arco, como num abraço, sem mudar a flexão dos cotovelos.",
          "Contraia o peito por um instante quando as pegadas se encontrarem.",
          "Volte devagar até sentir o peito alongar, sem levar os cotovelos para trás da linha dos ombros.",
        ],
      },
      { label: "Final", steps: ["Repita pelo número de repetições planejado."] },
    ],
  },
};

export const PUSH_DEMOS: readonly ExerciseDemo[] = [
  SUPINO_RETO_BARRA,
  SUPINO_INCLINADO_HALTERES,
  VOADOR,
  CRUCIFIXO_INVERSO_MAQUINA,
  ELEVACAO_LATERAL_MAQUINA,
  TRICEPS_POLIA_BARRA,
  SUPINO_DEITADO_ARTICULADO,
  CRUCIFIXO_INCLINADO_MAQUINA,
];

