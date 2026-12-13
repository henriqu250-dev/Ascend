// Legs (e o hack, que também está no Lower): agachamento hack com base fechada e normal, leg press,
// cadeira extensora, cadeira flexora, stiff com barra, cadeira abdutora, panturrilha em pé com
// halteres e abdominal na máquina. Cada movimento segue a descrição da fonte da biblioteca (Free
// Exercise DB), citada acima de cada um.
import { combine, distance, normalize, sub, type Joints, type Pose, type Vec3 } from "./rig.ts";
import { FOREARM, SHIN, THIGH, along, hinged, pose, trunkPoints, type Trunk } from "./poses.ts";
import { X, Y, Z, barbell, dumbbell, gripCenter, gripLeft, gripRight, handle, mid, slab } from "./props.ts";
import type { ExerciseDemo, Prop } from "./types.ts";

type Side = -1 | 1;
const SIDES = [-1, 1] as const;
const rad = (deg: number) => (deg * Math.PI) / 180;
const lerpN = (a: number, b: number, t: number) => a + (b - a) * t;
const hipOf = (t: ReturnType<typeof trunkPoints>, k: Side) => (k < 0 ? t.hipLeft : t.hipRight);
const shoulderOf = (t: ReturnType<typeof trunkPoints>, k: Side) => (k < 0 ? t.shoulderLeft : t.shoulderRight);
/** Lado da frente da perna (canela) para uma perna na direção `d`, no plano de perfil. */
const shinFront = (d: Vec3): Vec3 => normalize([0, -d[2], d[1]]);

// ---------- Agachamento hack (base fechada e normal) ----------
// Fonte (Free Exercise DB, "Hack Squat" e "Narrow Stance Hack Squats"): costas no apoio e ombros sob
// as almofadas; pés na plataforma (na base fechada, a uns 8 cm um do outro), pontas levemente para
// fora; pernas estendidas sem travar os joelhos; desce devagar com as costas sempre no encosto até
// coxa e perna formarem um ângulo um pouco menor que 90 graus; sobe empurrando com os calcanhares.

const HACK_RAIL = normalize([0, 1, 1]);
const HACK_FACING = normalize([0, 1, -1]);
const HACK_ANKLE: Vec3 = [0, 0.2, -0.25];
const HACK_TOP_HIP = combine([HACK_ANKLE, 1], [[0, Math.cos(rad(30)), Math.sin(rad(30))], 0.862]);
const HACK_PLATE_UP = normalize([0, 1, 0.36]);
const HACK_FOOT = normalize([0, 0.36, -1]);

function hackDemo(key: string, libraryId: string, ankleHalf: number, knees: number): ExerciseDemo {
  const ankle = (k: Side): Vec3 => [k * ankleHalf, HACK_ANKLE[1], HACK_ANKLE[2]];
  const pelvisAt = (travel: number) => combine([HACK_TOP_HIP, 1], [HACK_RAIL, 0.05 - travel]);
  // Quanto o carrinho desce até coxa e perna formarem 85 graus.
  const want = Math.sqrt(THIGH ** 2 + SHIN ** 2 - 2 * THIGH * SHIN * Math.cos(rad(85)));
  let lo = 0;
  let hi = 0.6;
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2;
    const hip = trunkPoints({ pelvis: pelvisAt(m), spine: HACK_RAIL, facing: HACK_FACING }).hipRight;
    if (distance(hip, ankle(1)) > want) lo = m;
    else hi = m;
  }
  const travel = lo;
  const hackPose = (t: number): Pose => {
    const trunk: Trunk = { pelvis: pelvisAt(travel * t), spine: HACK_RAIL, facing: HACK_FACING };
    const tp = trunkPoints(trunk);
    const arm = (k: Side) => ({
      target: combine([shoulderOf(tp, k), 1], [tp.lower.right, k * 0.13], [tp.upper.forward, 0.13], [tp.upper.up, -0.12]),
      pole: combine([tp.lower.right, k * 0.5], [tp.upper.up, -1]),
    });
    const leg = (k: Side) => ({ target: ankle(k), pole: [k * knees, 0.2, -1] as Vec3 });
    const toe = (k: Side) => normalize(combine([HACK_FOOT, 1], [X, k * 0.22]));
    return pose(trunk, { left: arm(-1), right: arm(1) }, { left: leg(-1), right: leg(1) }, { handLeft: HACK_FACING, handRight: HACK_FACING, toeLeft: toe(-1), toeRight: toe(1) });
  };
  const top = hackPose(0);
  const bottom = hackPose(1);
  const plate = combine([HACK_ANKLE, 1], [HACK_PLATE_UP, -0.105], [HACK_FOOT, 0.05]);
  const railAt = combine([pelvisAt(0), 1], [HACK_FACING, -0.24]);
  const railLow = combine([railAt, 1], [HACK_RAIL, -0.55]);
  const railHigh = combine([railAt, 1], [HACK_RAIL, 0.85]);
  return {
    key,
    worked: { primary: ["quadriceps"], secondary: ["gluteo-maximo", "adutores", "soleo"] },
    libraryIds: [libraryId],
    ownNames: [],
    cycleSec: 3.8,
    keys: [
      { at: 0, pose: top, phase: "Pernas estendidas, sem travar os joelhos" },
      { at: 0.3, pose: top, phase: "Descendo devagar, costas sempre no encosto" },
      { at: 2.3, pose: bottom, phase: "Coxas um pouco abaixo da paralela" },
      { at: 2.5, pose: bottom, phase: "Subindo: empurre com os calcanhares" },
    ],
    props: (j) => {
      const tp = trunkPoints({ pelvis: j.pelvis, spine: HACK_RAIL, facing: HACK_FACING });
      const back = combine([j.pelvis, 1], [HACK_RAIL, 0.3], [HACK_FACING, -0.135]);
      const out: Prop[] = [
        { kind: "box", min: [-0.42, 0, -0.55], max: [0.42, 0.04, 1.35], tone: "estrutura" },
        slab(plate, HACK_FOOT, 0.26, X, 0.3, 0.03),
        { kind: "box", min: [-0.08, 0.04, -0.4], max: [0.08, 0.1, -0.1], tone: "estrutura" },
        slab(back, HACK_RAIL, 0.38, X, 0.17, 0.035),
        { kind: "rod", a: combine([back, 1], [HACK_FACING, -0.04]), b: combine([back, 1], [HACK_FACING, -0.24]), radius: 0.03, tone: "estrutura" },
      ];
      for (const k of SIDES) {
        const sh = shoulderOf(tp, k);
        const pad = combine([sh, 1], [tp.upper.up, 0.115]);
        out.push({ kind: "rod", a: combine([pad, 1], [HACK_FACING, 0.09]), b: combine([pad, 1], [HACK_FACING, -0.12]), radius: 0.045, tone: "estofado" });
        const low = combine([railLow, 1], [X, k * 0.24]);
        const high = combine([railHigh, 1], [X, k * 0.24]);
        out.push({ kind: "rod", a: low, b: high, radius: 0.03, tone: "metal" });
        out.push({ kind: "rod", a: low, b: [low[0], 0.04, low[2]], radius: 0.035, tone: "estrutura" });
        out.push({ kind: "rod", a: high, b: [high[0], 0.04, high[2]], radius: 0.035, tone: "estrutura" });
        out.push(handle(k < 0 ? gripLeft(j) : gripRight(j), X, 0.06));
      }
      return out;
    },
    track: (j) => j.pelvis,
    anchored: ["ankleLeft", "ankleRight"],
    camera: {
      target: [0, 0.75, 0.15],
      distance: 3.1,
      views: [
        { label: "Frente", yaw: 180, pitch: 14 },
        { label: "Lado", yaw: 90, pitch: 5 },
        { label: "Trás", yaw: 0, pitch: 14 },
      ],
    },
    howTo: null,
  };
}

export const AGACHAMENTO_HACK_BASE_FECHADA = hackDemo("agachamento-hack-base-fechada", "lib:agachamento-hack-base-fechada", 0.06, 0.25);
export const AGACHAMENTO_HACK = hackDemo("agachamento-hack", "lib:agachamento-hack", 0.15, 0.35);

// ---------- Leg press ----------
// Fonte (Free Exercise DB, "Leg Press"): sentado, pés na plataforma na largura dos ombros; pernas
// estendidas (sem travar os joelhos), tronco e pernas formando 90 graus; desce a plataforma devagar
// até coxa e perna formarem 90 graus; volta empurrando principalmente com os calcanhares.

const PRESS_SLED = normalize([0, 1, -1]);
const PRESS_BACK = normalize([0, 1, 1]);
const PRESS: Trunk = { pelvis: [0, 0.55, 0.3], spine: PRESS_BACK, facing: PRESS_SLED };
const PRESS_T = trunkPoints(PRESS);
const PRESS_FEET = 0.15;
function pressPose(t: number): Pose {
  const leg = (k: Side) => {
    const hip = hipOf(PRESS_T, k);
    const dx = Math.abs(k * PRESS_FEET - hip[0]);
    const reach = lerpN(Math.sqrt(0.86 ** 2 - dx ** 2), Math.sqrt(THIGH ** 2 + SHIN ** 2 - dx ** 2), t);
    return { target: combine([[k * PRESS_FEET, hip[1], hip[2]], 1], [PRESS_SLED, reach]), pole: combine([PRESS_BACK, 1], [X, k * 0.2]) };
  };
  const arm = (k: Side) => ({ target: combine([hipOf(PRESS_T, k), 1], [PRESS_T.lower.right, k * 0.24], [PRESS_SLED, 0.06]), pole: combine([PRESS_T.lower.right, k], [PRESS_BACK, -0.3]) });
  const toe = (k: Side) => normalize(combine([PRESS_BACK, 1], [X, k * 0.12]));
  return pose(PRESS, { left: arm(-1), right: arm(1) }, { left: leg(-1), right: leg(1) }, { handLeft: PRESS_SLED, handRight: PRESS_SLED, toeLeft: toe(-1), toeRight: toe(1) });
}

export const LEG_PRESS: ExerciseDemo = {
  key: "leg-press",
  worked: { primary: ["quadriceps"], secondary: ["gluteo-maximo", "adutores", "soleo"] },
  libraryIds: ["lib:leg-press"],
  ownNames: [],
  cycleSec: 3.8,
  keys: [
    { at: 0, pose: pressPose(0), phase: "Pernas estendidas sem travar, tronco e pernas a 90 graus" },
    { at: 0.3, pose: pressPose(0), phase: "Descendo a plataforma devagar" },
    { at: 2.3, pose: pressPose(1), phase: "Coxa e perna a 90 graus" },
    { at: 2.5, pose: pressPose(1), phase: "Empurrando com os calcanhares" },
  ],
  props: (j) => {
    const feet = mid(j.ankleLeft, j.ankleRight);
    const plate = combine([feet, 1], [PRESS_SLED, 0.105], [PRESS_BACK, 0.07]);
    // Trilhos na linha por onde a plataforma corre (ela anda ao longo das pernas, a partir dos quadris).
    const top = combine([mid(PRESS_T.hipLeft, PRESS_T.hipRight), 1], [PRESS_SLED, 0.86 + 0.105], [PRESS_BACK, 0.07 - 0.25]);
    const out: Prop[] = [
      { kind: "box", min: [-0.45, 0, -1.0], max: [0.45, 0.04, 0.85], tone: "estrutura" },
      slab(combine([PRESS.pelvis, 1], [PRESS_BACK, 0.32], [PRESS_SLED, -0.135]), PRESS_BACK, 0.36, X, 0.2, 0.035),
      slab(combine([PRESS.pelvis, 1], [PRESS_BACK, -0.17], [PRESS_SLED, 0.05]), PRESS_SLED, 0.17, X, 0.2, 0.035),
      { kind: "box", min: [-0.18, 0.04, 0.0], max: [0.18, 0.33, 0.75], tone: "estrutura" },
      slab(plate, PRESS_BACK, 0.3, X, 0.33, 0.03),
    ];
    for (const k of SIDES) {
      const low = combine([top, 1], [PRESS_SLED, -1.05], [X, k * 0.4]);
      const high = combine([top, 1], [PRESS_SLED, 0.3], [X, k * 0.4]);
      out.push({ kind: "rod", a: low, b: high, radius: 0.03, tone: "metal" });
      out.push({ kind: "rod", a: high, b: [high[0], 0.04, high[2]], radius: 0.035, tone: "estrutura" });
      const side = combine([plate, 1], [X, k * 0.33]);
      out.push({ kind: "rod", a: side, b: combine([side, 1], [PRESS_BACK, -0.25], [X, k * 0.07]), radius: 0.03, tone: "estrutura" });
      const horn = combine([side, 1], [PRESS_BACK, -0.36], [PRESS_SLED, -0.1]);
      out.push({ kind: "rod", a: combine([side, 1], [PRESS_BACK, -0.25]), b: horn, radius: 0.02, tone: "estrutura" });
      out.push({ kind: "rod", a: horn, b: combine([horn, 1], [X, k * 0.18]), radius: 0.02, tone: "metal" });
      out.push({ kind: "disc", center: combine([horn, 1], [X, k * 0.13]), axis: X, radius: 0.15, tone: "anilha" });
      out.push(handle(k < 0 ? gripLeft(j) : gripRight(j), PRESS_SLED, 0.06));
    }
    return out;
  },
  track: (j) => mid(j.ankleLeft, j.ankleRight),
  anchored: ["pelvis", "shoulderLeft", "shoulderRight", "hipLeft", "hipRight"],
  camera: {
    target: [0, 0.8, -0.1],
    distance: 3.2,
    views: [
      { label: "Lado", yaw: 90, pitch: 6 },
      { label: "Frente", yaw: 180, pitch: 18 },
      { label: "Trás", yaw: 0, pitch: 18 },
    ],
  },
  howTo: null,
};

// ---------- Cadeiras extensora e flexora (sentado, coxas no banco) ----------

/** Do centro da bacia até o topo do assento (quadril a 5 cm da bacia, 10 cm de carne, 2 cm de estofado cedendo). */
const BODY_SEAT = 0.13;

/** Perna dobrada no joelho parado: `deg` graus a partir da vertical para baixo, girando para a frente. */
const shinDir = (deg: number): Vec3 => [0, -Math.cos(rad(deg)), -Math.sin(rad(deg))];

function chairPose(trunk: Trunk, deg: number, handZ: number): Pose {
  const tp = trunkPoints(trunk);
  const leg = (k: Side) => {
    const hip = hipOf(tp, k);
    return hinged(hip, along(hip, [k * 0.04, -0.01, -1], THIGH), shinDir(deg), SHIN);
  };
  const arm = (k: Side) => ({ target: [k * 0.31, 0.55, handZ] as Vec3, pole: [k, -0.2, 0.6] as Vec3 });
  const toe = shinFront(shinDir(deg));
  return pose(trunk, { left: arm(-1), right: arm(1) }, { left: leg(-1), right: leg(1) }, { handLeft: [0, 0, -1], handRight: [0, 0, -1], toeLeft: normalize(combine([toe, 1], [X, -0.1])), toeRight: normalize(combine([toe, 1], [X, 0.1])) });
}

function chairProps(j: Joints, trunk: Trunk, seatFront: number, padSide: 1 | -1): Prop[] {
  const tp = trunkPoints(trunk);
  const knee = mid(j.kneeLeft, j.kneeRight);
  const d = normalize(sub(j.ankleRight, j.kneeRight));
  const pad = combine([knee, 1], [d, 0.35], [shinFront(d), padSide * 0.065]);
  // O braço da alavanca gira no eixo do joelho, do lado de fora; o suporte do eixo sai do assento
  // um pouco mais para dentro, para a alavanca nunca passar por ele.
  const pivot: Vec3 = [0.31, knee[1], knee[2]];
  const axle: Vec3 = [0.24, knee[1], knee[2]];
  const top = trunk.pelvis[1] - BODY_SEAT;
  return [
    { kind: "box", min: [-0.21, top - 0.05, seatFront], max: [0.21, top, 0.25], tone: "estofado" },
    slab(combine([trunk.pelvis, 1], [tp.lower.up, 0.3], [tp.lower.forward, -0.14]), tp.lower.up, 0.3, X, 0.18, 0.035),
    { kind: "rod", a: [0, 0, 0.05], b: [0, top - 0.05, 0.05], radius: 0.045, tone: "estrutura" },
    { kind: "rod", a: combine([trunk.pelvis, 1], [tp.lower.forward, -0.175]), b: [0, top - 0.15, trunk.pelvis[2] + 0.2], radius: 0.03, tone: "estrutura" },
    { kind: "rod", a: [0, top - 0.15, trunk.pelvis[2] + 0.2], b: [0, top - 0.15, 0.05], radius: 0.03, tone: "estrutura" },
    { kind: "box", min: [-0.34, 0, -0.65], max: [0.34, 0.04, 0.45], tone: "estrutura" },
    { kind: "rod", a: [0.24, top - 0.025, Math.min(0.1, knee[2] + 0.16)], b: axle, radius: 0.03, tone: "estrutura" },
    { kind: "rod", a: axle, b: pivot, radius: 0.02, tone: "metal" },
    { kind: "disc", center: pivot, axis: X, radius: 0.05, tone: "metal" },
    { kind: "rod", a: pivot, b: [0.31, pad[1], pad[2]], radius: 0.025, tone: "estrutura" },
    { kind: "rod", a: [0.31, pad[1], pad[2]], b: [0.19, pad[1], pad[2]], radius: 0.02, tone: "metal" },
    { kind: "rod", a: [-0.19, pad[1], pad[2]], b: [0.19, pad[1], pad[2]], radius: 0.045, tone: "estofado" },
    handle(gripLeft(j), Z, 0.06),
    handle(gripRight(j), Z, 0.06),
    { kind: "rod", a: [-0.31, top - 0.05, 0.05], b: [-0.31, top, 0.05], radius: 0.02, tone: "estrutura" },
    { kind: "rod", a: [0.31, top - 0.05, 0.05], b: [0.31, top, 0.05], radius: 0.02, tone: "estrutura" },
  ];
}

// Cadeira extensora. Fonte (Free Exercise DB, "Leg Extensions"): sentado com as pernas sob o apoio,
// logo acima dos pés, coxa e perna a 90 graus, mãos nas pegadas laterais; estende as pernas ao máximo
// com o quadríceps, o resto do corpo parado; pausa de um segundo na contração; desce devagar.

const EXT_BACK = normalize([0, 1, 0.12]);
const EXT: Trunk = { pelvis: [0, 0.62, 0.13], spine: EXT_BACK, facing: [0, 0, -1] };
const EXT_DOWN = 0;
const EXT_UP = 85;
const extPose = (deg: number) => chairPose(EXT, deg, 0.1);

export const CADEIRA_EXTENSORA: ExerciseDemo = {
  key: "cadeira-extensora",
  worked: { primary: ["quadriceps"], secondary: [] },
  libraryIds: ["lib:cadeira-extensora"],
  ownNames: [],
  cycleSec: 4.5,
  keys: [
    { at: 0, pose: extPose(EXT_DOWN), phase: "Coxa e perna a 90 graus, apoio acima dos pés" },
    { at: 0.3, pose: extPose(EXT_DOWN), phase: "Estendendo as pernas com o quadríceps", path: (t) => extPose(lerpN(EXT_DOWN, EXT_UP, t)) },
    { at: 1.5, pose: extPose(EXT_UP), phase: "Pausa de 1 segundo na contração" },
    { at: 2.5, pose: extPose(EXT_UP), phase: "Descendo devagar", path: (t) => extPose(lerpN(EXT_UP, EXT_DOWN, t)) },
  ],
  props: (j) => [...chairProps(j, EXT, -0.22, 1), { kind: "box", min: [-0.25, 0, 0.5], max: [0.25, 1.25, 0.64], tone: "estrutura" }],
  track: (j) => mid(j.ankleLeft, j.ankleRight),
  anchored: ["pelvis", "kneeLeft", "kneeRight", "shoulderLeft", "shoulderRight"],
  camera: {
    target: [0, 0.6, -0.12],
    distance: 2.7,
    views: [
      { label: "Lado", yaw: 90, pitch: 4 },
      { label: "Frente", yaw: 180, pitch: 12 },
      { label: "Trás", yaw: 0, pitch: 12 },
    ],
  },
  howTo: null,
};

// Cadeira flexora. Fonte (Free Exercise DB, "Seated Leg Curl"): costas no encosto; a parte de trás
// da perna sobre a alavanca (alguns centímetros abaixo das panturrilhas) e o apoio das coxas logo
// acima dos joelhos; pernas estendidas à frente, pontas dos pés retas; puxa a alavanca o máximo
// possível em direção à parte de trás das coxas, tronco parado; segura um segundo; volta devagar.

const FLX_BACK = normalize([0, 1, 0.25]);
const FLX: Trunk = { pelvis: [0, 0.62, 0.13], spine: FLX_BACK, facing: [0, 0, -1] };
const FLX_OUT = 88;
const FLX_IN = -30;
const flxPose = (deg: number) => chairPose(FLX, deg, 0.1);

export const CADEIRA_FLEXORA: ExerciseDemo = {
  key: "cadeira-flexora",
  worked: { primary: ["isquiotibiais"], secondary: ["gastrocnemio"] },
  libraryIds: ["lib:cadeira-flexora"],
  ownNames: [],
  cycleSec: 4.5,
  keys: [
    { at: 0, pose: flxPose(FLX_OUT), phase: "Pernas estendidas, apoio logo acima dos joelhos" },
    { at: 0.3, pose: flxPose(FLX_OUT), phase: "Puxando a alavanca para trás, dobrando os joelhos", path: (t) => flxPose(lerpN(FLX_OUT, FLX_IN, t)) },
    { at: 1.5, pose: flxPose(FLX_IN), phase: "Segure 1 segundo" },
    { at: 2.5, pose: flxPose(FLX_IN), phase: "Voltando devagar", path: (t) => flxPose(lerpN(FLX_IN, FLX_OUT, t)) },
  ],
  props: (j) => {
    const knee = mid(j.kneeLeft, j.kneeRight);
    const thighPad = combine([knee, 1], [Y, 0.12], [Z, 0.09]);
    return [
      ...chairProps(j, FLX, -0.2, -1),
      { kind: "box", min: [-0.25, 0, 0.5], max: [0.25, 1.25, 0.64], tone: "estrutura" },
      { kind: "rod", a: combine([thighPad, 1], [X, -0.21]), b: combine([thighPad, 1], [X, 0.21]), radius: 0.045, tone: "estofado" },
      { kind: "rod", a: combine([thighPad, 1], [X, 0.21]), b: combine([thighPad, 1], [X, 0.4]), radius: 0.02, tone: "metal" },
      { kind: "rod", a: combine([thighPad, 1], [X, 0.4]), b: [0.4, 0.04, thighPad[2]], radius: 0.03, tone: "estrutura" },
    ];
  },
  track: (j) => mid(j.ankleLeft, j.ankleRight),
  anchored: ["pelvis", "kneeLeft", "kneeRight", "shoulderLeft", "shoulderRight"],
  camera: {
    target: [0, 0.6, -0.12],
    distance: 2.7,
    views: [
      { label: "Lado", yaw: 270, pitch: 4 },
      { label: "Frente", yaw: 180, pitch: 12 },
      { label: "Trás", yaw: 0, pitch: 12 },
    ],
  },
  howTo: null,
};

// ---------- Stiff com barra ----------
// Fonte (Free Exercise DB, "Stiff-Legged Barbell Deadlift"): barra com pegada pronada; tronco reto,
// pés na largura dos ombros ou menos, joelhos levemente flexionados; com os joelhos parados, desce a
// barra flexionando o quadril, costas retas, como se fosse pegar algo no chão, até sentir alongar os
// posteriores de coxa; sobe estendendo o quadril.

const STIFF_KNEE = (k: Side): Vec3 => [k * 0.1, 0.502, -0.05];
const STIFF_ANKLE = (k: Side): Vec3 => [k * 0.11, 0.075, 0];
function stiffPose(t: number): Pose {
  const thigh = rad(lerpN(8, 24, t));
  const lean = rad(lerpN(0, 95, t));
  const hip: Vec3 = [0, 0.502 + THIGH * Math.cos(thigh), -0.05 + THIGH * Math.sin(thigh)];
  const spine: Vec3 = [0, Math.cos(lean), -Math.sin(lean)];
  const trunk: Trunk = { pelvis: combine([hip, 1], [spine, 0.05]), spine, facing: [0, -Math.sin(lean), -Math.cos(lean)] };
  const tp = trunkPoints(trunk);
  const barZ = lerpN(hip[2] - 0.13, -0.14, t);
  const arm = (k: Side) => {
    const sh = shoulderOf(tp, k);
    const dz = barZ - sh[2];
    const drop = Math.sqrt(Math.max(0.01, 0.53 ** 2 - dz ** 2 - 0.05 ** 2));
    return { target: [k * 0.24, sh[1] - drop, barZ] as Vec3, pole: [k * 0.3, 0, 1] as Vec3 };
  };
  const leg = (k: Side) => ({ target: STIFF_ANKLE(k), pole: [0, 0, -1] as Vec3 });
  return pose(trunk, { left: arm(-1), right: arm(1) }, { left: leg(-1), right: leg(1) }, { handLeft: [0, -1, 0], handRight: [0, -1, 0], toeLeft: [-0.15, -0.12, -1], toeRight: [0.15, -0.12, -1] });
}

export const STIFF_BARRA: ExerciseDemo = {
  key: "stiff-barra",
  worked: { primary: ["isquiotibiais"], secondary: ["gluteo-maximo", "eretores", "adutores"] },
  libraryIds: ["lib:stiff-barra"],
  ownNames: [],
  cycleSec: 4.2,
  keys: [
    { at: 0, pose: stiffPose(0), phase: "Tronco reto, joelhos levemente flexionados" },
    { at: 0.3, pose: stiffPose(0), phase: "Quadril para trás, barra rente às pernas, costas retas", path: stiffPose },
    { at: 2.3, pose: stiffPose(1), phase: "Alongamento nos posteriores de coxa" },
    { at: 2.6, pose: stiffPose(1), phase: "Subindo: estenda o quadril", path: (t) => stiffPose(1 - t) },
  ],
  props: (j) => barbell(gripCenter(j), X, 1.0, [0.78, 0.84]),
  track: gripCenter,
  anchored: ["ankleLeft", "ankleRight"],
  camera: {
    target: [0, 0.75, -0.05],
    distance: 3.0,
    views: [
      { label: "Trás", yaw: 0, pitch: 12 },
      { label: "Lado", yaw: 90, pitch: 6 },
      { label: "Frente", yaw: 180, pitch: 12 },
    ],
  },
  howTo: null,
};

// ---------- Cadeira abdutora ----------
// Fonte (Free Exercise DB, "Thigh Abductor"): sentado na cadeira abdutora, segurando as pegadas dos
// dois lados, tronco parado; empurra devagar os apoios com as pernas, afastando uma da outra; sente
// a contração por um segundo e volta à posição inicial.

const ABD: Trunk = { pelvis: [0, 0.62, 0.1], spine: normalize([0, 1, 0.15]), facing: [0, 0, -1] };
const ABD_T = trunkPoints(ABD);
const ABD_IN = 6;
const ABD_OUT = 34;
const thighOut = (k: Side, deg: number): Vec3 => normalize([k * Math.sin(rad(deg)), -0.02, -Math.cos(rad(deg))]);
function abdPose(deg: number): Pose {
  const leg = (k: Side) => {
    const hip = hipOf(ABD_T, k);
    const dir = thighOut(k, deg);
    return hinged(hip, along(hip, dir, THIGH), [dir[0] * 0.35, -0.94, dir[2] * 0.35], SHIN);
  };
  const arm = (k: Side) => ({ target: [k * 0.3, 0.55, 0.17] as Vec3, pole: [k, -0.2, 0.6] as Vec3 });
  const toe = (k: Side): Vec3 => normalize([thighOut(k, deg)[0], -0.3, thighOut(k, deg)[2]]);
  return pose(ABD, { left: arm(-1), right: arm(1) }, { left: leg(-1), right: leg(1) }, { handLeft: [0, 0, -1], handRight: [0, 0, -1], toeLeft: toe(-1), toeRight: toe(1) });
}

export const CADEIRA_ABDUTORA: ExerciseDemo = {
  key: "cadeira-abdutora",
  worked: { primary: ["gluteo-medio"], secondary: ["gluteo-maximo"] },
  libraryIds: ["lib:cadeira-abdutora"],
  ownNames: [],
  cycleSec: 4.5,
  keys: [
    { at: 0, pose: abdPose(ABD_IN), phase: "Pernas juntas nos apoios, tronco parado" },
    { at: 0.3, pose: abdPose(ABD_IN), phase: "Afastando as pernas devagar", path: (t) => abdPose(lerpN(ABD_IN, ABD_OUT, t)) },
    { at: 1.5, pose: abdPose(ABD_OUT), phase: "Sinta a contração por 1 segundo" },
    { at: 2.5, pose: abdPose(ABD_OUT), phase: "Voltando devagar", path: (t) => abdPose(lerpN(ABD_OUT, ABD_IN, t)) },
  ],
  props: (j) => {
    const out: Prop[] = [
      { kind: "box", min: [-0.22, ABD.pelvis[1] - BODY_SEAT - 0.05, -0.2], max: [0.22, ABD.pelvis[1] - BODY_SEAT, 0.25], tone: "estofado" },
      slab(combine([ABD.pelvis, 1], [ABD_T.lower.up, 0.3], [ABD_T.lower.forward, -0.14]), ABD_T.lower.up, 0.3, X, 0.18, 0.035),
      { kind: "rod", a: [0, 0, 0.05], b: [0, ABD.pelvis[1] - BODY_SEAT - 0.05, 0.05], radius: 0.045, tone: "estrutura" },
      { kind: "box", min: [-0.4, 0, -0.65], max: [0.4, 0.04, 0.5], tone: "estrutura" },
      { kind: "box", min: [-0.25, 0, 0.45], max: [0.25, 1.25, 0.6], tone: "estrutura" },
      handle(gripLeft(j), Z, 0.06),
      handle(gripRight(j), Z, 0.06),
    ];
    for (const k of SIDES) {
      const hip = k < 0 ? j.hipLeft : j.hipRight;
      const knee = k < 0 ? j.kneeLeft : j.kneeRight;
      const ankle = k < 0 ? j.ankleLeft : j.ankleRight;
      const dir = normalize(sub(knee, hip));
      const o = normalize([k * Math.abs(dir[2]), 0, Math.abs(dir[0])]);
      // Almofada encostada no lado de fora da coxa, perto do joelho; o braço da máquina vem de baixo
      // do assento e sobe por fora dela.
      const pad = combine([knee, 1], [o, 0.12], [dir, -0.08]);
      out.push({ kind: "rod", a: combine([pad, 1], [dir, -0.09]), b: combine([pad, 1], [dir, 0.08]), radius: 0.05, tone: "estofado" });
      const outer = combine([pad, 1], [o, 0.07]);
      const base: Vec3 = [outer[0], 0.36, outer[2]];
      out.push({ kind: "rod", a: [k * 0.08, 0.36, 0.05], b: base, radius: 0.025, tone: "estrutura" });
      out.push({ kind: "rod", a: base, b: outer, radius: 0.025, tone: "estrutura" });
      const rest = combine([ankle, 1], [Y, -0.1], [dir, 0.07]);
      out.push({ kind: "rod", a: combine([rest, 1], [o, -0.07]), b: combine([rest, 1], [o, 0.07]), radius: 0.02, tone: "metal" });
      out.push({ kind: "rod", a: combine([rest, 1], [o, 0.07]), b: base, radius: 0.018, tone: "estrutura" });
    }
    return out;
  },
  track: (j) => j.kneeRight,
  anchored: ["pelvis", "hipLeft", "hipRight", "shoulderLeft", "shoulderRight"],
  camera: {
    target: [0, 0.6, -0.1],
    distance: 2.7,
    views: [
      { label: "Lado", yaw: 90, pitch: 18 },
      { label: "Frente", yaw: 180, pitch: 30 },
      { label: "Trás", yaw: 0, pitch: 30 },
    ],
  },
  howTo: null,
};

// ---------- Panturrilha em pé com halteres ----------
// Fonte (Free Exercise DB, "Standing Dumbbell Calf Raise"): em pé, tronco ereto, halteres ao lado do
// corpo; a parte da frente dos pés numa tábua de 5 a 7,5 cm, calcanhares para fora tocando o chão;
// pontas dos pés retas; tira os calcanhares do chão contraindo as panturrilhas; segura um segundo
// no alto; desce os calcanhares devagar.

const CALF_TOE = (k: Side): Vec3 => [k * 0.12, 0.112, -0.17];
const CALF_LOW = -7;
const CALF_HIGH = 38;
const footDir = (deg: number): Vec3 => [0, -Math.sin(rad(deg)), -Math.cos(rad(deg))];
function calfPose(deg: number): Pose {
  const d = footDir(deg);
  const ankle = (k: Side) => combine([CALF_TOE(k), 1], [d, -0.19]);
  const center = mid(ankle(-1), ankle(1));
  const trunk: Trunk = { pelvis: combine([center, 1], [[0, 0.89, 0.02], 1]), spine: [0, 1, 0], facing: [0, 0, -1] };
  const tp = trunkPoints(trunk);
  const arm = (k: Side) => ({ target: combine([shoulderOf(tp, k), 1], [[k * 0.05, -0.53, 0.01], 1]), pole: [k * 0.2, 0, 1] as Vec3 });
  const leg = (k: Side) => ({ target: ankle(k), pole: [0, 0, -1] as Vec3 });
  return pose(trunk, { left: arm(-1), right: arm(1) }, { left: leg(-1), right: leg(1) }, { handLeft: [0, -1, 0], handRight: [0, -1, 0], toeLeft: d, toeRight: d });
}

export const PANTURRILHA_EM_PE_HALTERES: ExerciseDemo = {
  key: "panturrilha-em-pe-halteres",
  worked: { primary: ["gastrocnemio", "soleo"], secondary: [] },
  libraryIds: ["lib:panturrilha-em-pe-halteres"],
  ownNames: [],
  cycleSec: 3.9,
  keys: [
    { at: 0, pose: calfPose(CALF_LOW), phase: "Ponta dos pés na tábua, calcanhares no chão" },
    { at: 0.3, pose: calfPose(CALF_LOW), phase: "Subindo os calcanhares, contraindo as panturrilhas", path: (t) => calfPose(lerpN(CALF_LOW, CALF_HIGH, t)) },
    { at: 1.3, pose: calfPose(CALF_HIGH), phase: "Segure 1 segundo no alto" },
    { at: 2.3, pose: calfPose(CALF_HIGH), phase: "Descendo os calcanhares devagar", path: (t) => calfPose(lerpN(CALF_HIGH, CALF_LOW, t)) },
  ],
  props: (j) => [{ kind: "box", min: [-0.3, 0, -0.27], max: [0.3, 0.06, -0.09], tone: "estrutura" }, ...dumbbell(gripLeft(j), Z), ...dumbbell(gripRight(j), Z)],
  track: (j) => j.ankleRight,
  anchored: ["toeLeft", "toeRight"],
  camera: {
    target: [0, 0.82, -0.05],
    distance: 3.3,
    views: [
      { label: "Trás", yaw: 0, pitch: 8 },
      { label: "Lado", yaw: 90, pitch: 4 },
      { label: "Frente", yaw: 180, pitch: 8 },
    ],
  },
  howTo: null,
};

// ---------- Abdominal na máquina ----------
// Fonte (Free Exercise DB, "Ab Crunch Machine"): sentado, pés sob os apoios, mãos nas pegadas de
// cima, braços flexionados a 90 graus com o tríceps nas almofadas; ao mesmo tempo, sobe as pernas e
// flexiona o tronco, usando o abdômen, com pernas e pés relaxados; pausa de um segundo e volta devagar.

const CRUNCH_SHIN = normalize([0, -0.9, -0.43]);
function crunchPose(t: number): Pose {
  const lean = rad(lerpN(0, 12, t));
  const trunk: Trunk = { pelvis: [0, 0.58, 0.1], spine: [0, Math.cos(lean), -Math.sin(lean)], facing: [0, -Math.sin(lean), -Math.cos(lean)], bend: lerpN(0, 38, t) };
  const tp = trunkPoints(trunk);
  const lift = rad(lerpN(0, 22, t));
  const arm = (k: Side) => {
    const sh = shoulderOf(tp, k);
    const elbow = along(sh, combine([tp.upper.forward, 1], [tp.lower.right, k * 0.12], [tp.upper.up, -0.12]), 0.29);
    return hinged(sh, elbow, tp.upper.up, FOREARM);
  };
  const leg = (k: Side) => {
    const hip = hipOf(tp, k);
    return hinged(hip, along(hip, [k * 0.05, Math.sin(lift), -Math.cos(lift)], THIGH), CRUNCH_SHIN, SHIN);
  };
  const toe = normalize([0, -0.35, -1]);
  return pose(trunk, { left: arm(-1), right: arm(1) }, { left: leg(-1), right: leg(1) }, { handLeft: tp.upper.forward, handRight: tp.upper.forward, toeLeft: toe, toeRight: toe });
}

export const ABDOMINAL_MAQUINA: ExerciseDemo = {
  key: "abdominal-maquina",
  worked: { primary: ["reto-abdominal"], secondary: ["obliquos"] },
  libraryIds: ["lib:abdominal-maquina"],
  ownNames: [],
  cycleSec: 4.5,
  keys: [
    { at: 0, pose: crunchPose(0), phase: "Tríceps nas almofadas, mãos nas pegadas, pés sob os apoios" },
    { at: 0.3, pose: crunchPose(0), phase: "Flexionando o tronco e subindo as pernas ao mesmo tempo", path: crunchPose },
    { at: 1.5, pose: crunchPose(1), phase: "Pausa de 1 segundo" },
    { at: 2.5, pose: crunchPose(1), phase: "Voltando devagar", path: (t) => crunchPose(1 - t) },
  ],
  props: (j) => {
    const out: Prop[] = [
      { kind: "box", min: [-0.2, 0.58 - BODY_SEAT - 0.05, -0.15], max: [0.2, 0.58 - BODY_SEAT, 0.25], tone: "estofado" },
      slab([0, 0.74, 0.27], Y, 0.18, X, 0.17, 0.035),
      { kind: "rod", a: [0, 0, 0.05], b: [0, 0.58 - BODY_SEAT - 0.05, 0.05], radius: 0.045, tone: "estrutura" },
      { kind: "rod", a: [0, 0.6, 0.31], b: [0, 0.3, 0.31], radius: 0.03, tone: "estrutura" },
      { kind: "box", min: [-0.38, 0, -0.7], max: [0.38, 0.04, 0.5], tone: "estrutura" },
      { kind: "box", min: [-0.22, 0, 0.42], max: [0.22, 1.3, 0.56], tone: "estrutura" },
    ];
    const d = normalize(sub(j.ankleRight, j.kneeRight));
    const roller = combine([mid(j.ankleLeft, j.ankleRight), 1], [shinFront(d), 0.07], [d, -0.03]);
    out.push({ kind: "rod", a: combine([roller, 1], [X, -0.19]), b: combine([roller, 1], [X, 0.19]), radius: 0.045, tone: "estofado" });
    out.push({ kind: "rod", a: combine([roller, 1], [X, 0.19]), b: combine([roller, 1], [X, 0.3]), radius: 0.02, tone: "metal" });
    out.push({ kind: "rod", a: combine([roller, 1], [X, 0.3]), b: [0.3, 0.46, 0.0], radius: 0.025, tone: "estrutura" });
    for (const k of SIDES) {
      const sh = k < 0 ? j.shoulderLeft : j.shoulderRight;
      const el = k < 0 ? j.elbowLeft : j.elbowRight;
      const g = k < 0 ? gripLeft(j) : gripRight(j);
      const under = normalize(sub(j.chest, j.neck));
      // Almofada sob o braço (o tríceps se apoia nela).
      const a = combine([sh, 0.7], [el, 0.3], [under, 0.1]);
      const b = combine([el, 1], [under, 0.1], [normalize(sub(el, sh)), 0.03]);
      out.push({ kind: "rod", a, b, radius: 0.04, tone: "estofado" });
      out.push({ kind: "rod", a: b, b: [k * 0.3, 0.72, 0.2], radius: 0.025, tone: "estrutura" });
      out.push({ kind: "rod", a: [k * 0.3, 0.72, 0.2], b: [k * 0.3, 0.72, 0.45], radius: 0.025, tone: "estrutura" });
      out.push(handle(g, X, 0.05));
    }
    return out;
  },
  track: (j) => j.neck,
  anchored: ["pelvis"],
  camera: {
    target: [0, 0.85, -0.05],
    distance: 2.8,
    views: [
      { label: "Frente", yaw: 180, pitch: 12 },
      { label: "Lado", yaw: 90, pitch: 6 },
      { label: "Trás", yaw: 0, pitch: 12 },
    ],
  },
  howTo: null,
};

export const LEGS_DEMOS: readonly ExerciseDemo[] = [
  AGACHAMENTO_HACK_BASE_FECHADA,
  LEG_PRESS,
  CADEIRA_EXTENSORA,
  CADEIRA_FLEXORA,
  STIFF_BARRA,
  CADEIRA_ABDUTORA,
  PANTURRILHA_EM_PE_HALTERES,
  ABDOMINAL_MAQUINA,
  AGACHAMENTO_HACK,
];
