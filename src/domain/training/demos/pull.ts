// Pull (e a rosca, que também está no Upper): rosca direta na polia, remada cavalinho com apoio no
// peito, puxada aberta articulada, remada articulada e pulldown com braços estendidos.
import { combine, distance, normalize, solvePose, sub, type Pose, type Vec3 } from "./rig.ts";
import { ARM, FOREARM, along, hinged, pose, trunkPoints, type Trunk } from "./poses.ts";
import { X, Y, Z, barbell, cableTower, gripCenter, gripLeft, gripRight, handle, slab } from "./props.ts";
import type { ExerciseDemo, Prop } from "./types.ts";

type Side = -1 | 1;

// ---------- Rosca direta na polia ----------
// Fonte (Free Exercise DB, "Standing Biceps Cable Curl"): em pé, tronco ereto, barra presa à polia
// baixa, pegada supinada na largura dos ombros, cotovelos perto do tronco; só os antebraços se
// movem; sobe até a barra chegar à altura dos ombros; segura a contração por um segundo; desce devagar.

const CURL: Trunk = { pelvis: [0, 0.98, 0], spine: [0, 1, 0], facing: [0, 0, -1] };
const CURL_T = trunkPoints(CURL);
const curlElbow = (k: Side) => along(k < 0 ? CURL_T.shoulderLeft : CURL_T.shoulderRight, [k * 0.01, -1, -0.1], ARM);
/** Antebraço a `deg` graus da vertical, para a frente (0 = braço estendido). */
function curlPose(deg: number): Pose {
  const a = (deg * Math.PI) / 180;
  const arm = (k: Side) => hinged(k < 0 ? CURL_T.shoulderLeft : CURL_T.shoulderRight, curlElbow(k), [0, -Math.cos(a), -Math.sin(a)], FOREARM);
  const leg = (k: Side) => ({ target: [k * 0.13, 0.075, 0.02] as Vec3, pole: [0, 0, -1] as Vec3 });
  return pose(CURL, { left: arm(-1), right: arm(1) }, { left: leg(-1), right: leg(1) }, { toeLeft: [-0.2, -0.15, -1], toeRight: [0.2, -0.15, -1] });
}
const CURL_BOTTOM = 16;
const CURL_TOP = 140;
const PULLEY_LOW: Vec3 = [0, 0.15, -0.6];
const CURL_REST = distance(PULLEY_LOW, gripCenter(solvePose(curlPose(CURL_BOTTOM)).joints));

export const ROSCA_DIRETA_POLIA: ExerciseDemo = {
  key: "rosca-direta-polia",
  worked: { primary: ["biceps"], secondary: ["braquiorradial"] },
  libraryIds: ["lib:rosca-direta-polia"],
  ownNames: [],
  cycleSec: 4.6,
  keys: [
    { at: 0, pose: curlPose(CURL_BOTTOM), phase: "Braços estendidos, cotovelos junto ao tronco" },
    { at: 0.4, pose: curlPose(CURL_BOTTOM), phase: "Subindo: só os antebraços se movem", path: (t) => curlPose(CURL_BOTTOM + (CURL_TOP - CURL_BOTTOM) * t) },
    { at: 1.6, pose: curlPose(CURL_TOP), phase: "Segure 1 segundo, contraindo o bíceps" },
    { at: 2.6, pose: curlPose(CURL_TOP), phase: "Descendo devagar", path: (t) => curlPose(CURL_TOP + (CURL_BOTTOM - CURL_TOP) * t) },
  ],
  props: (j) => {
    const bar = gripCenter(j);
    const lift = Math.max(0, distance(PULLEY_LOW, bar) - CURL_REST);
    return [
      ...cableTower(-0.8, lift),
      { kind: "box", min: [-0.06, 0.06, -0.74], max: [0.06, 0.2, -0.64], tone: "estrutura" },
      { kind: "disc", center: PULLEY_LOW, axis: X, radius: 0.05, tone: "metal" },
      { kind: "rod", a: combine([PULLEY_LOW, 1], [normalize(sub(bar, PULLEY_LOW)), 0.05]), b: bar, radius: 0.005, tone: "cabo" },
      ...barbell(bar, normalize(sub(gripLeft(j), gripRight(j))), 0.3, []),
    ];
  },
  track: gripCenter,
  anchored: ["pelvis", "shoulderLeft", "shoulderRight", "elbowLeft", "elbowRight", "ankleLeft", "ankleRight"],
  camera: {
    target: [0, 0.95, -0.2],
    distance: 2.95,
    views: [
      { label: "Frente", yaw: 180, pitch: 14 },
      { label: "Lado", yaw: 90, pitch: 4 },
      { label: "Trás", yaw: 0, pitch: 14 },
    ],
  },
  howTo: null,
};

// ---------- Remada cavalinho com apoio no peito ----------
// Fonte (Free Exercise DB, "Lying T-Bar Row"): deitado de bruços no apoio inclinado, com a parte de
// cima do peito na borda; braços estendidos segurando as pegadas; puxa o peso devagar e contrai as
// costas no alto, sem tirar o corpo do apoio; segura um segundo e volta devagar.

const TBAR_LEAN = (50 * Math.PI) / 180;
const TBAR: Trunk = { pelvis: [0, 1.0, 0.25], spine: [0, Math.cos(TBAR_LEAN), -Math.sin(TBAR_LEAN)], facing: [0, -Math.sin(TBAR_LEAN), -Math.cos(TBAR_LEAN)] };
const TBAR_T = trunkPoints(TBAR);
const TBAR_PIVOT_Z = 0.8;
const TBAR_PIVOT_Y = 0.3;
const TBAR_SIDE = 0.36;
const TBAR_LEVER = 1.04;
const TBAR_LOW = 23;
const TBAR_HIGH = 42;
/** Altura e posição das pegadas com os braços da máquina a `deg` graus do chão (giram no eixo de trás). */
const tbarHandle = (deg: number): Vec3 => {
  const a = (deg * Math.PI) / 180;
  return [0, TBAR_PIVOT_Y + TBAR_LEVER * Math.sin(a), TBAR_PIVOT_Z - TBAR_LEVER * Math.cos(a)];
};
function tbarPose(deg: number): Pose {
  const h = tbarHandle(deg);
  const arm = (k: Side) => ({ target: combine([h, 1], [X, k * 0.24], [Y, 0.045]), pole: combine([X, k * 0.35], [Y, 0.6], [Z, 1]) });
  const leg = (k: Side) => ({ target: [k * 0.13, 0.195, 0.52] as Vec3, pole: [0, 0, -1] as Vec3 });
  return pose(TBAR, { left: arm(-1), right: arm(1) }, { left: leg(-1), right: leg(1) }, { handLeft: [0, -1, 0], handRight: [0, -1, 0], toeLeft: [-0.15, -0.1, -1], toeRight: [0.15, -0.1, -1] });
}

export const REMADA_CAVALINHO_APOIO: ExerciseDemo = {
  key: "remada-cavalinho-apoio-peito",
  worked: { primary: ["romboides", "trapezio-medio", "dorsal"], secondary: ["biceps", "deltoide-posterior"] },
  libraryIds: ["lib:remada-cavalinho-apoio-peito"],
  ownNames: [],
  cycleSec: 4.6,
  keys: [
    { at: 0, pose: tbarPose(TBAR_LOW), phase: "Peito no apoio, braços estendidos" },
    { at: 0.4, pose: tbarPose(TBAR_LOW), phase: "Puxando devagar e contraindo as costas", path: (t) => tbarPose(TBAR_LOW + (TBAR_HIGH - TBAR_LOW) * t) },
    { at: 1.6, pose: tbarPose(TBAR_HIGH), phase: "Segure 1 segundo no alto" },
    { at: 2.6, pose: tbarPose(TBAR_HIGH), phase: "Voltando devagar, sem tirar o corpo do apoio", path: (t) => tbarPose(TBAR_HIGH + (TBAR_LOW - TBAR_HIGH) * t) },
  ],
  props: (j) => {
    const up = TBAR_T.lower.up;
    const front = TBAR_T.lower.forward;
    const g = gripCenter(j);
    // Dois braços da máquina, um de cada lado do corpo, girando num eixo atrás dos pés; as pegadas
    // saem deles para dentro e as anilhas, para fora.
    const out: Prop[] = [
      slab(combine([TBAR.pelvis, 1], [up, 0.2], [front, 0.14]), up, 0.24, X, 0.16, 0.035),
      { kind: "rod", a: combine([TBAR.pelvis, 1], [up, 0.15], [front, 0.18]), b: [0, 0, 0.1], radius: 0.04, tone: "estrutura" },
      { kind: "box", min: [-0.3, 0, 0.36], max: [0.3, 0.12, 0.72], tone: "estrutura" },
      { kind: "box", min: [-0.44, 0, -0.1], max: [0.44, 0.04, 0.95], tone: "estrutura" },
      { kind: "rod", a: [-0.44, TBAR_PIVOT_Y, TBAR_PIVOT_Z], b: [0.44, TBAR_PIVOT_Y, TBAR_PIVOT_Z], radius: 0.03, tone: "metal" },
    ];
    for (const k of [-1, 1] as const) {
      const pivot: Vec3 = [k * TBAR_SIDE, TBAR_PIVOT_Y, TBAR_PIVOT_Z];
      const end: Vec3 = [k * TBAR_SIDE, g[1], g[2]];
      out.push({ kind: "rod", a: [k * 0.4, 0.04, TBAR_PIVOT_Z], b: [k * 0.4, TBAR_PIVOT_Y, TBAR_PIVOT_Z], radius: 0.035, tone: "estrutura" });
      out.push({ kind: "rod", a: pivot, b: end, radius: 0.025, tone: "estrutura" });
      out.push({ kind: "rod", a: end, b: [k * 0.15, g[1], g[2]], radius: 0.017, tone: "metal" });
      out.push({ kind: "rod", a: end, b: [k * 0.58, g[1], g[2]], radius: 0.02, tone: "metal" });
      out.push({ kind: "disc", center: [k * 0.46, g[1], g[2]], axis: X, radius: 0.16, tone: "anilha" });
      out.push({ kind: "disc", center: [k * 0.5, g[1], g[2]], axis: X, radius: 0.16, tone: "anilha" });
    }
    return out;
  },
  track: gripCenter,
  anchored: ["pelvis", "shoulderLeft", "shoulderRight", "ankleLeft", "ankleRight"],
  camera: {
    target: [0, 0.8, 0.15],
    distance: 3.0,
    views: [
      { label: "Trás", yaw: 0, pitch: 14 },
      { label: "Lado", yaw: 90, pitch: 6 },
      { label: "Frente", yaw: 180, pitch: 14 },
    ],
  },
  howTo: null,
};

// ---------- Puxada aberta articulada ----------
// Sem descrição de fonte licenciada na biblioteca do app: o movimento segue o texto abaixo,
// escrito pelo Claude a seu pedido (12/12/2026) e sem revisão profissional.

const PULLDOWN: Trunk = { pelvis: [0, 0.56, 0.05], spine: normalize([0, 1, 0.2]), facing: [0, 0, -1] };
const PD_TOP = (k: Side): Vec3 => [k * 0.42, 1.47, 0.03];
/** Apoio das coxas: encostado por cima delas, perto dos joelhos. */
const PD_THIGH_PAD: Vec3 = [0, 0.615, -0.24];
const PD_BOTTOM = (k: Side): Vec3 => [k * 0.36, 1.04, 0.06];
/** Pegadas descendo num arco aberto: `t` 0 = braços em cima, 1 = mãos na altura dos ombros. */
function pulldownPose(t: number): Pose {
  const arm = (k: Side) => {
    const w = combine([PD_TOP(k), 1 - t], [PD_BOTTOM(k), t], [X, k * 0.07 * Math.sin(Math.PI * t)]);
    return { target: w, pole: combine([X, k * (0.5 + 0.3 * t)], [Y, -0.4 - 0.6 * t], [Z, 0.35]) };
  };
  const leg = (k: Side) => ({ target: [k * 0.17, 0.075, -0.4] as Vec3, pole: [k * 0.1, 0.6, -1] as Vec3 });
  return pose(PULLDOWN, { left: arm(-1), right: arm(1) }, { left: leg(-1), right: leg(1) }, { handLeft: [0, 1, -0.1], handRight: [0, 1, -0.1], toeLeft: [-0.15, -0.15, -1], toeRight: [0.15, -0.15, -1] });
}

export const PUXADA_ABERTA_ARTICULADA: ExerciseDemo = {
  key: "puxada-aberta-articulada",
  worked: { primary: ["dorsal"], secondary: ["biceps", "romboides", "trapezio-medio", "deltoide-posterior"] },
  libraryIds: [],
  ownNames: ["Puxada aberta articulada", "Lever Lateral Wide Pulldown"],
  cycleSec: 4.4,
  keys: [
    { at: 0, pose: pulldownPose(0), phase: "Braços quase estendidos, pegadas abertas" },
    { at: 0.4, pose: pulldownPose(0), phase: "Puxando para baixo e para os lados", path: pulldownPose },
    { at: 1.6, pose: pulldownPose(1), phase: "Escápulas juntas: segure um instante" },
    { at: 2.2, pose: pulldownPose(1), phase: "Subindo devagar, sem soltar o peso", path: (t) => pulldownPose(1 - t) },
  ],
  props: (j) => {
    const out: Prop[] = [
      { kind: "box", min: [-0.2, 0.38, -0.2], max: [0.2, 0.43, 0.25], tone: "estofado" },
      { kind: "rod", a: [0, 0, 0.02], b: [0, 0.38, 0.02], radius: 0.04, tone: "estrutura" },
      { kind: "box", min: [-0.35, 0, -0.25], max: [0.35, 0.04, 0.75], tone: "estrutura" },
      { kind: "rod", a: [-0.24, PD_THIGH_PAD[1], PD_THIGH_PAD[2]], b: [0.24, PD_THIGH_PAD[1], PD_THIGH_PAD[2]], radius: 0.05, tone: "estofado" },
      { kind: "rod", a: [0, PD_THIGH_PAD[1], PD_THIGH_PAD[2]], b: [0, 0.3, PD_THIGH_PAD[2]], radius: 0.03, tone: "estrutura" },
      { kind: "rod", a: [0, 0.3, PD_THIGH_PAD[2]], b: [0, 0.3, 0.02], radius: 0.03, tone: "estrutura" },
      { kind: "rod", a: [0, 0, 0.65], b: [0, 2.05, 0.65], radius: 0.05, tone: "estrutura" },
      { kind: "rod", a: [-0.3, 2.05, 0.65], b: [0.3, 2.05, 0.65], radius: 0.04, tone: "estrutura" },
    ];
    for (const [k, g] of [
      [-1, gripLeft(j)],
      [1, gripRight(j)],
    ] as const) {
      const pivot: Vec3 = [k * 0.3, 2.05, 0.55];
      const top = combine([g, 1], [Y, 0.1]);
      out.push({ kind: "rod", a: [k * 0.3, 2.05, 0.65], b: pivot, radius: 0.035, tone: "estrutura" });
      out.push({ kind: "rod", a: pivot, b: top, radius: 0.03, tone: "estrutura" });
      out.push(handle(g, Y, 0.08));
      const horn = combine([pivot, 0.75], [top, 0.25]);
      out.push({ kind: "rod", a: horn, b: combine([horn, 1], [X, k * 0.18]), radius: 0.02, tone: "metal" });
      out.push({ kind: "disc", center: combine([horn, 1], [X, k * 0.14]), axis: X, radius: 0.17, tone: "anilha" });
    }
    return out;
  },
  track: gripRight,
  anchored: ["pelvis", "shoulderLeft", "shoulderRight", "ankleLeft", "ankleRight"],
  camera: {
    target: [0, 1.05, -0.1],
    distance: 3.0,
    views: [
      { label: "Trás", yaw: 0, pitch: 8 },
      { label: "Lado", yaw: 90, pitch: 6 },
      { label: "Frente", yaw: 180, pitch: 8 },
    ],
  },
  howTo: {
    author: "claude",
    sections: [
      {
        label: "Posição inicial",
        steps: [
          "Ajuste o banco para que as coxas fiquem presas sob o apoio, com os pés inteiros no chão.",
          "Segure as pegadas de cima, mais abertas que os ombros, com os braços quase estendidos.",
          "Tronco firme, levemente inclinado para trás, e peito aberto.",
        ],
      },
      {
        label: "Movimento",
        steps: [
          "Puxe as pegadas para baixo e para os lados, levando os cotovelos em direção ao tronco, até as mãos chegarem perto da altura dos ombros.",
          "No fim do movimento, aproxime as escápulas e segure um instante.",
          "Volte devagar até os braços quase estenderem, sem soltar o peso de uma vez.",
          "Evite balançar o tronco para ajudar a puxar.",
        ],
      },
      { label: "Final", steps: ["Repita pelo número de repetições planejado."] },
    ],
  },
};

// ---------- Remada articulada ----------
// Fonte (Free Exercise DB, "Leverage Iso Row"): banco ajustado para as pegadas ficarem na altura do peito;
// pegada neutra ou pronada; puxa as pegadas em direção ao tronco aproximando as escápulas e
// flexionando os cotovelos; pausa no fim; volta devagar sem apoiar o peso entre as repetições.

const ROW: Trunk = { pelvis: [0, 0.56, 0.1], spine: normalize([0, 1, -0.05]), facing: [0, 0, -1] };
const ROW_FRONT = (k: Side): Vec3 => [k * 0.2, 0.98, -0.465];
const ROW_BACK = (k: Side): Vec3 => [k * 0.25, 0.94, -0.15];
function rowPose(t: number): Pose {
  const arm = (k: Side) => ({ target: combine([ROW_FRONT(k), 1 - t], [ROW_BACK(k), t], [Y, -0.03 * Math.sin(Math.PI * t)]), pole: combine([X, k * 0.35], [Y, -0.3], [Z, 1]) });
  const leg = (k: Side) => ({ target: [k * 0.18, 0.115, -0.32] as Vec3, pole: [k * 0.15, 0.6, -1] as Vec3 });
  return pose(ROW, { left: arm(-1), right: arm(1) }, { left: leg(-1), right: leg(1) }, { toeLeft: [-0.2, -0.15, -1], toeRight: [0.2, -0.15, -1] });
}

export const REMADA_ARTICULADA: ExerciseDemo = {
  key: "remada-articulada",
  worked: { primary: ["dorsal"], secondary: ["romboides", "trapezio-medio", "deltoide-posterior", "biceps"] },
  libraryIds: ["lib:remada-articulada"],
  ownNames: [],
  cycleSec: 4.4,
  keys: [
    { at: 0, pose: rowPose(0), phase: "Peito no apoio, braços estendidos na altura do peito" },
    { at: 0.4, pose: rowPose(0), phase: "Puxando em direção ao tronco, aproximando as escápulas", path: rowPose },
    { at: 1.6, pose: rowPose(1), phase: "Pausa no fim do movimento" },
    { at: 2.2, pose: rowPose(1), phase: "Voltando devagar, sem apoiar o peso", path: (t) => rowPose(1 - t) },
  ],
  props: (j) => {
    const out: Prop[] = [
      { kind: "box", min: [-0.2, 0.38, -0.15], max: [0.2, 0.43, 0.3], tone: "estofado" },
      { kind: "rod", a: [0, 0.04, 0.08], b: [0, 0.38, 0.08], radius: 0.04, tone: "estrutura" },
      { kind: "box", min: [-0.38, 0, -0.95], max: [0.38, 0.04, 0.35], tone: "estrutura" },
      slab([0, 0.86, -0.075], Y, 0.17, X, 0.15, 0.035),
      { kind: "rod", a: [0, 0.86, -0.11], b: [0, 0.86, -0.85], radius: 0.03, tone: "estrutura" },
      { kind: "rod", a: [0, 0, -0.88], b: [0, 1.45, -0.88], radius: 0.05, tone: "estrutura" },
    ];
    for (const [k, g] of [
      [-1, gripLeft(j)],
      [1, gripRight(j)],
    ] as const) {
      const pivot: Vec3 = [k * 0.3, 0.32, -0.88];
      const low = combine([g, 1], [Y, -0.08]);
      out.push({ kind: "rod", a: [0, 0.32, -0.88], b: pivot, radius: 0.03, tone: "estrutura" });
      out.push({ kind: "rod", a: pivot, b: low, radius: 0.03, tone: "estrutura" });
      out.push(handle(g, Y, 0.08));
      const horn = combine([pivot, 0.97], [low, 0.03]);
      out.push({ kind: "rod", a: horn, b: combine([horn, 1], [X, k * 0.24]), radius: 0.02, tone: "metal" });
      out.push({ kind: "disc", center: combine([horn, 1], [X, k * 0.19]), axis: X, radius: 0.16, tone: "anilha" });
    }
    return out;
  },
  track: gripRight,
  anchored: ["pelvis", "shoulderLeft", "shoulderRight", "ankleLeft", "ankleRight"],
  camera: {
    target: [0, 0.85, -0.2],
    distance: 2.9,
    views: [
      { label: "Trás", yaw: 0, pitch: 14 },
      { label: "Lado", yaw: 90, pitch: 6 },
      { label: "Frente", yaw: 180, pitch: 14 },
    ],
  },
  howTo: null,
};

// ---------- Pulldown com braços estendidos ----------
// Fonte (Free Exercise DB, "Straight-Arm Pulldown"): barra longa na polia alta, pegada pronada mais
// aberta que os ombros; dois passos para trás; tronco inclinado uns 30 graus à frente, braços
// estendidos à frente com os cotovelos levemente flexionados; mantendo os braços estendidos, puxa a
// barra até as mãos chegarem ao lado das coxas; volta à posição inicial com os braços estendidos.

const SAP_LEAN = (30 * Math.PI) / 180;
const SAP: Trunk = { pelvis: [0, 0.95, 0.2], spine: [0, Math.cos(SAP_LEAN), -Math.sin(SAP_LEAN)], facing: [0, -Math.sin(SAP_LEAN), -Math.cos(SAP_LEAN)] };
const SAP_T = trunkPoints(SAP);
/** Braços estendidos a `deg` graus da vertical para baixo, girando para a frente (90 = horizontal). */
function sapPose(deg: number): Pose {
  const a = (deg * Math.PI) / 180;
  const dir: Vec3 = [0, -Math.cos(a), -Math.sin(a)];
  const back: Vec3 = [0, Math.sin(a), -Math.cos(a)];
  const arm = (k: Side) => ({ target: combine([k < 0 ? SAP_T.shoulderLeft : SAP_T.shoulderRight, 1], [dir, 0.533], [X, k * 0.09]), pole: combine([back, -1], [X, k * 0.4]) });
  const leg = (k: Side) => ({ target: [k * 0.14, 0.075, 0.17] as Vec3, pole: [0, 0, -1] as Vec3 });
  return pose(SAP, { left: arm(-1), right: arm(1) }, { left: leg(-1), right: leg(1) }, { toeLeft: [-0.2, -0.15, -1], toeRight: [0.2, -0.15, -1] });
}
const SAP_UP = 102;
const SAP_DOWN = -10;
const SAP_PULLEY: Vec3 = [0, 2.0, -0.95];
const SAP_REST = distance(SAP_PULLEY, gripCenter(solvePose(sapPose(SAP_UP)).joints));

export const PULLDOWN_BRACOS_ESTENDIDOS: ExerciseDemo = {
  key: "pulldown-bracos-estendidos",
  worked: { primary: ["dorsal"], secondary: ["triceps", "deltoide-posterior"] },
  libraryIds: ["lib:pulldown-bracos-estendidos"],
  ownNames: [],
  cycleSec: 4.2,
  keys: [
    { at: 0, pose: sapPose(SAP_UP), phase: "Tronco inclinado, braços estendidos à frente" },
    { at: 0.4, pose: sapPose(SAP_UP), phase: "Puxando a barra até o lado das coxas, braços estendidos", path: (t) => sapPose(SAP_UP + (SAP_DOWN - SAP_UP) * t) },
    { at: 1.8, pose: sapPose(SAP_DOWN), phase: "Contraia as costas" },
    { at: 2.2, pose: sapPose(SAP_DOWN), phase: "Voltando devagar, braços ainda estendidos", path: (t) => sapPose(SAP_DOWN + (SAP_UP - SAP_DOWN) * t) },
  ],
  props: (j) => {
    const bar = gripCenter(j);
    const lift = Math.max(0, distance(SAP_PULLEY, bar) - SAP_REST);
    return [
      ...cableTower(-1.25, lift),
      { kind: "box", min: [-0.06, 1.92, -1.25], max: [0.06, 2.08, -1.0], tone: "estrutura" },
      { kind: "disc", center: SAP_PULLEY, axis: X, radius: 0.05, tone: "metal" },
      { kind: "rod", a: combine([SAP_PULLEY, 1], [normalize(sub(bar, SAP_PULLEY)), 0.05]), b: bar, radius: 0.005, tone: "cabo" },
      ...barbell(bar, normalize(sub(gripLeft(j), gripRight(j))), 0.45, []),
    ];
  },
  track: gripCenter,
  anchored: ["pelvis", "shoulderLeft", "shoulderRight", "ankleLeft", "ankleRight"],
  camera: {
    target: [0, 1.0, -0.3],
    distance: 3.3,
    views: [
      { label: "Trás", yaw: 0, pitch: 10 },
      { label: "Lado", yaw: 90, pitch: 4 },
      { label: "Frente", yaw: 180, pitch: 10 },
    ],
  },
  howTo: null,
};

export const PULL_DEMOS: readonly ExerciseDemo[] = [ROSCA_DIRETA_POLIA, REMADA_CAVALINHO_APOIO, PUXADA_ABERTA_ARTICULADA, REMADA_ARTICULADA, PULLDOWN_BRACOS_ESTENDIDOS];

