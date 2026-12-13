// Desenho do boneco das demonstrações num canvas 2D, com perspectiva, sem biblioteca externa.
// Corpo "esculpido" (aprovado em 12/12/2026): ossos cinza e músculos presos a eles; só os músculos
// que o exercício trabalha ficam em rosa (forte no principal, claro nos secundários). Boneco e
// aparelhos são desenhados com profundidade pixel a pixel (demoRaster.ts): cada músculo aparece
// quando está virado para a câmera e nada o cobre, em qualquer ângulo.
import type { DemoView, ExerciseDemo, Prop, Tone, Worked } from "../../../domain/training/demos/catalog.ts";
import { footSole } from "../../../domain/training/demos/collision.ts";
import { add, combine, cross, dot, normalize, poseAt, solvePose, sub, type Joints, type Vec3 } from "../../../domain/training/demos/rig.ts";
import type { Muscle } from "../../../domain/training/types.ts";
import { sharedGL } from "./demoGL.ts";
import { Raster, type Paint, type Prim, type View } from "./demoRaster.ts";

export interface Camera {
  yaw: number;
  pitch: number;
}

export interface SceneOptions {
  accent: string;
  worked: Worked;
  /** Só um lado trabalha: -1 esquerdo, 1 direito do boneco. */
  side?: -1 | 1;
}

interface Projector {
  eye: Vec3;
  forward: Vec3;
  right: Vec3;
  up: Vec3;
  focal: number;
  project: (p: Vec3) => { x: number; y: number; z: number } | null;
  /** Distância de um ponto à câmera, ao longo da direção em que ela olha. */
  depthOf: (p: Vec3) => number;
}

const RAD = Math.PI / 180;
/** Quantas vezes a câmera fica mais longe (com zoom equivalente): perto de uma vista em 2D. */
const FLAT_ZOOM = 10;

function projector(demo: ExerciseDemo, cam: Camera, width: number, height: number): Projector {
  const { target, distance } = demo.camera;
  const yaw = cam.yaw * RAD;
  const pitch = cam.pitch * RAD;
  const far = distance * FLAT_ZOOM;
  const eye: Vec3 = add(target, [far * Math.sin(yaw) * Math.cos(pitch), far * Math.sin(pitch), far * Math.cos(yaw) * Math.cos(pitch)]);
  const forward = normalize(sub(target, eye));
  const right = normalize(cross(forward, [0, 1, 0]));
  const up = cross(right, forward);
  // Câmera quase sem perspectiva (de longe, com zoom), como um desenho em 2D: o tamanho das coisas
  // não muda com a distância.
  const focal = Math.min(height * 1.3, width * 1.0) * FLAT_ZOOM;
  const cx = width / 2;
  const cy = height / 2;
  return {
    eye,
    forward,
    right,
    up,
    focal,
    project(p) {
      const v = sub(p, eye);
      const z = dot(v, forward);
      if (z < 0.1) return null;
      return { x: cx + (dot(v, right) / z) * focal, y: cy - (dot(v, up) / z) * focal, z };
    },
    depthOf: (p) => dot(sub(p, eye), forward),
  };
}

// ---------- Cores ----------

type Rgb = [number, number, number];
function rgb(color: string): Rgb {
  const hex = color.trim().replace("#", "");
  const full = hex.length === 3 ? [...hex].map((c) => c + c).join("") : hex;
  const n = Number.parseInt(full.slice(0, 6), 16);
  return Number.isNaN(n) ? [255, 79, 154] : [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const mix = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const css = (c: Rgb, alpha = 1) => `rgba(${Math.round(c[0])}, ${Math.round(c[1])}, ${Math.round(c[2])}, ${alpha})`;

const BODY: Rgb = [206, 206, 214];
/**
 * Rosa claro dos secundários: o rosa do Treino misturado com branco rosado. Fica claramente mais claro
 * que o rosa forte e claramente rosa perto do cinza do corpo (a legenda da ajuda usa a mesma mistura).
 */
export function softPink(accent: Rgb): Rgb {
  return mix(accent, [255, 240, 246], 0.5);
}
const TONES: Record<Tone, Rgb> = {
  estofado: [44, 44, 50],
  estrutura: [70, 70, 78],
  metal: [168, 170, 178],
  anilha: [38, 38, 44],
  cabo: [190, 190, 196],
  esteira: [30, 30, 34],
};
const LIGHT = normalize([-0.4, 1, 0.5]);

// ---------- Peças desenhadas ----------

/** Barras finas (cabos) ganham pelo menos este raio em pixels, para não sumirem entre os pixels. */
const MIN_PX = 0.9;

function propPrims(pr: Projector, p: Prop, out: Prim[]) {
  const tone = TONES[p.tone];
  const finish = { color: tone, gloss: 0, contrast: 0, depthTint: false };
  if (p.kind === "box") {
    const c: Vec3 = [(p.min[0] + p.max[0]) / 2, (p.min[1] + p.max[1]) / 2, (p.min[2] + p.max[2]) / 2];
    const h = sub(p.max, c);
    out.push({ kind: "box", c, axes: [[h[0], 0, 0], [0, h[1], 0], [0, 0, h[2]]], ...finish });
  } else if (p.kind === "obox") out.push({ kind: "box", c: p.center, axes: p.axes, ...finish });
  else if (p.kind === "disc") {
    const n = normalize(p.axis);
    out.push({ kind: "cylinder", a: combine([p.center, 1], [n, -DISC_HALF]), b: combine([p.center, 1], [n, DISC_HALF]), r: p.radius, ...finish });
  } else {
    const z = pr.depthOf(at(p.a, p.b, 0.5));
    const r = Math.max(p.radius, (MIN_PX * Math.max(0.1, z)) / pr.focal);
    out.push({ kind: "cone", a: p.a, b: p.b, ra: r, rb: r, ...finish });
  }
}
/** Meia-espessura das anilhas e volantes. */
const DISC_HALF = 0.012;

/** Parte de `v` perpendicular a `axis`, normalizada; `fallback` quando os dois são paralelos. */
function across(v: Vec3, axis: Vec3, fallback: Vec3): Vec3 {
  const a = normalize(axis);
  const flat = (w: Vec3) => sub(w, combine([a, dot(w, a)]));
  const p = flat(v);
  return Math.hypot(p[0], p[1], p[2]) < 1e-3 ? normalize(flat(fallback)) : normalize(p);
}
const at = (a: Vec3, b: Vec3, t: number): Vec3 => combine([a, 1 - t], [b, t]);

/** Peças do boneco com músculo: a parte do corpo onde cada músculo da biblioteca aparece. */
type Part =
  | "peitoral"
  | "deltoide-anterior"
  | "deltoide-lateral"
  | "deltoide-posterior"
  | "trapezio-superior"
  | "romboides"
  | "dorsal"
  | "eretores"
  | "reto-abdominal"
  | "obliquos"
  | "biceps"
  | "triceps"
  | "antebraco"
  | "quadriceps"
  | "isquiotibiais"
  | "adutores"
  | "gluteo-maximo"
  | "gluteo-medio"
  | "panturrilha";

/** Músculo da biblioteca → peça do boneco que o mostra. */
export const PART_OF: Record<Muscle, Part> = {
  "peitoral-superior": "peitoral",
  "peitoral-medio": "peitoral",
  "peitoral-inferior": "peitoral",
  dorsal: "dorsal",
  romboides: "romboides",
  "trapezio-medio": "romboides",
  "trapezio-superior": "trapezio-superior",
  eretores: "eretores",
  "deltoide-anterior": "deltoide-anterior",
  "deltoide-lateral": "deltoide-lateral",
  "deltoide-posterior": "deltoide-posterior",
  "manguito-rotador": "deltoide-posterior",
  biceps: "biceps",
  braquial: "biceps",
  braquiorradial: "antebraco",
  triceps: "triceps",
  "flexores-punho": "antebraco",
  "extensores-punho": "antebraco",
  "reto-abdominal": "reto-abdominal",
  obliquos: "obliquos",
  transverso: "reto-abdominal",
  quadriceps: "quadriceps",
  isquiotibiais: "isquiotibiais",
  "gluteo-maximo": "gluteo-maximo",
  "gluteo-medio": "gluteo-medio",
  adutores: "adutores",
  gastrocnemio: "panturrilha",
  soleo: "panturrilha",
};

/**
 * O boneco vira esferas e cones de pontas redondas: ossos (o corpo base) e músculos presos a eles,
 * saindo um pouco da superfície. No desenho com profundidade, cada músculo aparece onde sai do corpo
 * e está virado para a câmera, e some aos poucos atrás do corpo quando ele gira.
 */
function figure(j: Joints, accent: Rgb, options: SceneOptions, out: Prim[]) {
  const right = normalize(sub(j.shoulderRight, j.shoulderLeft));
  const upL = normalize(sub(j.chest, j.pelvis));
  const fwdL = cross(upL, right);
  const upU = normalize(sub(j.neck, j.chest));
  const fwdU = cross(upU, right);
  const primary = new Set(options.worked.primary.map((m) => PART_OF[m]));
  const secondary = new Set(options.worked.secondary.map((m) => PART_OF[m]));
  const level = (part: Part | undefined, k: -1 | 1 | 0): number => {
    if (!part || (options.side && k !== 0 && k !== options.side)) return 0;
    return primary.has(part) ? 2 : secondary.has(part) ? 1 : 0;
  };
  // Desenho chapado: cores sem luz e sem sombra; só o lado de lá do corpo fica num tom mais escuro.
  const skin = { color: BODY, gloss: 0, contrast: 0, depthTint: true };
  const strong = { color: accent, gloss: 0, contrast: 0, depthTint: true };
  const soft = { color: softPink(accent), gloss: 0, contrast: 0, depthTint: true };
  interface Opts {
    part?: Part;
    k?: -1 | 1 | 0;
    /** Quanto a pintura passa da forma do músculo (músculos mais escondidos pintam mais longe). */
    reach?: number;
    /** A forma não pinta: a pintura desse músculo é desenhada à parte (no lugar certo dele). */
    paintless?: boolean;
  }
  // O corpo inteiro é desenhado em cinza; os músculos trabalhados viram volumes de pintura que colorem
  // a pele por onde ela passa.
  const body: Prim[] = [];
  const paints: Paint[] = [];
  const paint = (o: Opts, volume: (grow: number) => Paint) => {
    const l = level(o.part, o.k ?? 0);
    if (l > 0 && !o.paintless) paints.push(volume(o.reach ?? PAINT_REACH));
  };
  const piece = (a: Vec3, b: Vec3, ra: number, rb: number, o: Opts = {}) => {
    body.push({ kind: "cone", a, b, ra, rb, ...skin, ...(o.part ? { line: true } : {}) });
    const l = level(o.part, o.k ?? 0);
    paint(o, (g) => ({ kind: "cone", a, b, ra: ra + g, rb: rb + g, level: l, ...(l === 2 ? strong : soft) }));
  };
  const blob = (c: Vec3, r: number, o: Opts = {}) => {
    body.push({ kind: "sphere", c, r, ...skin, ...(o.part ? { line: true } : {}) });
    const l = level(o.part, o.k ?? 0);
    paint(o, (g) => ({ kind: "sphere", c, r: r + g, level: l, ...(l === 2 ? strong : soft) }));
  };
  /**
   * Só pintura, sem forma: marca na pele um músculo que fica por baixo de outra peça (deltoides sob o
   * bloco dos ombros, glúteo médio na lateral da bacia), sem mudar o contorno do boneco.
   */
  const stain = (a: Vec3, b: Vec3, ra: number, rb: number, o: Opts) => {
    const l = level(o.part, o.k ?? 0);
    if (l > 0) paints.push({ kind: "cone", a, b, ra, rb, level: l, ...(l === 2 ? strong : soft) });
  };
  const low = (k: -1 | 1) => (v: Vec3, x: number, y: number, z: number): Vec3 => combine([v, 1], [right, k * x], [upL, y], [fwdL, z]);
  const high = (k: -1 | 1) => (v: Vec3, x: number, y: number, z: number): Vec3 => combine([v, 1], [right, k * x], [upU, y], [fwdU, z]);

  // ---- Tronco: bacia, coluna e parte de cima do peito (o corpo base), e os músculos por cima.
  piece(j.hipLeft, j.hipRight, 0.09, 0.09);
  piece(low(1)(j.pelvis, 0, 0.04, 0), j.chest, 0.088, 0.096);
  piece(high(-1)(j.chest, 0.065, 0.13, 0), high(1)(j.chest, 0.065, 0.13, 0), 0.115, 0.115);
  for (const k of [-1, 1] as const) {
    blob(low(k)(j.pelvis, 0.065, -0.025, -0.05), 0.068, { part: "gluteo-maximo", k });
    blob(low(k)(j.pelvis, 0.1, 0.03, -0.02), 0.046, { part: "gluteo-medio", k });
    // O glúteo médio fica na lateral da bacia, acima do quadril: pinta essa lateral.
    stain(low(k)(j.pelvis, 0.12, 0.06, -0.025), low(k)(j.pelvis, 0.155, -0.02, -0.01), 0.058, 0.05, { part: "gluteo-medio", k });
    piece(low(k)(j.pelvis, 0.035, 0.03, -0.075), low(k)(j.chest, 0.035, -0.02, -0.075), 0.044, 0.042, { part: "eretores", k });
    piece(low(k)(j.pelvis, 0.07, 0.07, 0.03), low(k)(j.chest, 0.078, -0.01, 0.03), 0.048, 0.048, { part: "obliquos", k });
    piece(low(k)(j.pelvis, 0.06, 0.09, -0.01), high(k)(j.chest, 0.115, 0.15, -0.025), 0.056, 0.08, { part: "dorsal", k });
    blob(high(k)(j.chest, 0.06, 0.14, -0.075), 0.058, { part: "romboides", k, reach: 0.038 });
    piece(high(k)(j.chest, 0.04, 0.115, 0.06), high(k)(j.chest, 0.125, 0.15, 0.035), 0.07, 0.054, { part: "peitoral", k });
    for (const y of [0.1, 0.165, 0.23]) blob(low(k)(j.pelvis, 0.03, y, 0.075), 0.03, { part: "reto-abdominal", k });
    // O reto abdominal é uma faixa contínua da bacia ao peito: pinta a faixa, não só os gomos.
    stain(low(k)(j.pelvis, 0.032, 0.075, 0.08), low(k)(j.pelvis, 0.032, 0.25, 0.08), 0.04, 0.04, { part: "reto-abdominal", k });
  }
  const nape = combine([j.neck, 1], [upU, -0.02], [fwdU, -0.015]);
  piece(nape, j.shoulderLeft, 0.06, 0.05, { part: "trapezio-superior", k: -1 });
  piece(nape, j.shoulderRight, 0.06, 0.05, { part: "trapezio-superior", k: 1 });
  // Trapézio de cima: a "rampa" entre o pescoço e o ombro, por cima e por trás (fica por baixo do
  // bloco dos ombros, então a pintura vai até a pele).
  for (const [k, sh] of [
    [-1, j.shoulderLeft],
    [1, j.shoulderRight],
  ] as const) {
    stain(combine([nape, 1], [upU, 0.03], [fwdU, -0.02]), combine([sh, 1], [right, -k * 0.03], [upU, 0.05], [fwdU, -0.03]), 0.07, 0.06, { part: "trapezio-superior", k });
  }

  // ---- Pescoço e cabeça (queixo e nariz mostram para onde ela olha).
  piece(j.neck, combine([j.neck, 1], [upU, 0.085]), 0.05, 0.045);
  blob(j.head, 0.098);
  blob(combine([j.head, 1], [upU, -0.05], [fwdU, 0.035]), 0.06);
  blob(combine([j.head, 1], [fwdU, 0.088], [upU, -0.01]), 0.022);

  // ---- Braços: deltoide (frente, lado e trás), bíceps na frente, tríceps atrás, antebraço.
  for (const [k, sh, el, wr, hand] of [
    [-1, j.shoulderLeft, j.elbowLeft, j.wristLeft, j.handLeft],
    [1, j.shoulderRight, j.elbowRight, j.wristRight, j.handRight],
  ] as const) {
    const bone = sub(el, sh);
    const front = across(sub(wr, el), bone, fwdU);
    const outward = across(combine([right, k]), bone, combine([right, k]));
    const rear = combine([front, -1]);
    piece(sh, el, 0.044, 0.034);
    piece(combine([at(sh, el, 0.32), 1], [front, 0.022]), combine([at(sh, el, 0.78), 1], [front, 0.017]), 0.046, 0.036, { part: "biceps", k });
    piece(combine([at(sh, el, 0.22), 1], [rear, 0.022]), combine([at(sh, el, 0.72), 1], [rear, 0.017]), 0.045, 0.036, { part: "triceps", k });
    blob(combine([sh, 1], [outward, 0.012], [upU, 0.005]), 0.056, { part: "deltoide-lateral", k });
    blob(combine([sh, 1], [outward, 0.006], [fwdU, 0.03], [upU, -0.005]), 0.044, { part: "deltoide-anterior", k });
    blob(combine([sh, 1], [outward, 0.006], [fwdU, -0.03], [upU, -0.005]), 0.042, { part: "deltoide-posterior", k });
    // Pintura das três cabeças do deltoide: a capa do ombro inteira, da frente, do lado e de trás,
    // descendo até um terço do braço, para cada cabeça aparecer de qualquer ângulo que olhe para ela.
    const armAt = (t: number, dir: Vec3, d: number) => combine([at(sh, el, t), 1], [across(dir, bone, dir), d]);
    const top = normalize(combine([right, k], [upU, 0.6]));
    stain(combine([sh, 1], [fwdU, 0.05], [right, -k * 0.025]), armAt(0.36, fwdU, 0.03), 0.058, 0.044, { part: "deltoide-anterior", k });
    stain(combine([sh, 1], [fwdU, -0.05], [right, -k * 0.025]), armAt(0.36, combine([fwdU, -1]), 0.03), 0.058, 0.044, { part: "deltoide-posterior", k });
    stain(combine([sh, 1], [top, 0.045]), armAt(0.38, top, 0.03), 0.058, 0.044, { part: "deltoide-lateral", k });
    piece(el, wr, 0.039, 0.026);
    piece(at(el, wr, 0.08), at(el, wr, 0.5), 0.05, 0.038, { part: "antebraco", k });
    piece(wr, hand, 0.03, 0.036);
  }

  // ---- Pernas: quadríceps na frente (com a "gota" por dentro, perto do joelho), adutores por
  // dentro, posteriores atrás, panturrilha marcada e pé com calcanhar.
  for (const [k, hip, knee, ankle, toe] of [
    [-1, j.hipLeft, j.kneeLeft, j.ankleLeft, j.toeLeft],
    [1, j.hipRight, j.kneeRight, j.ankleRight, j.toeRight],
  ] as const) {
    const bone = sub(knee, hip);
    const front = across(sub(knee, at(hip, ankle, 0.5)), bone, fwdL);
    const inward = across(combine([right, -k]), bone, combine([right, -k]));
    const rear = combine([front, -1]);
    piece(hip, knee, 0.08, 0.052);
    piece(combine([at(hip, knee, 0.15), 1], [front, 0.028]), combine([at(hip, knee, 0.78), 1], [front, 0.02]), 0.074, 0.05, { part: "quadriceps", k });
    blob(combine([at(hip, knee, 0.82), 1], [inward, 0.024], [front, 0.012]), 0.038, { part: "quadriceps", k });
    piece(combine([at(hip, knee, 0.08), 1], [inward, 0.028]), combine([at(hip, knee, 0.5), 1], [inward, 0.018]), 0.06, 0.042, { part: "adutores", k, paintless: true });
    // Adutores: a parte de dentro da coxa, do alto até o meio, puxando para a frente (é onde eles
    // aparecem de frente, entre o quadríceps e a virilha).
    stain(combine([at(hip, knee, 0.05), 1], [inward, 0.077], [front, 0.036]), combine([at(hip, knee, 0.6), 1], [inward, 0.06], [front, 0.022]), 0.066, 0.047, { part: "adutores", k });
    piece(combine([at(hip, knee, 0.2), 1], [rear, 0.028]), combine([at(hip, knee, 0.75), 1], [rear, 0.02]), 0.07, 0.049, { part: "isquiotibiais", k });
    const shinDir = sub(ankle, knee);
    const calfSide = across(sub(hip, knee), shinDir, combine([fwdL, -1]));
    const sole = footSole(knee, ankle, toe);
    piece(knee, ankle, 0.046, 0.03);
    piece(combine([at(knee, ankle, 0.12), 1], [calfSide, 0.02]), combine([at(knee, ankle, 0.5), 1], [calfSide, 0.013]), 0.056, 0.04, { part: "panturrilha", k, paintless: true });
    // Panturrilha: só a parte de trás da perna (e um pouco dos lados); a canela fica cinza.
    stain(combine([at(knee, ankle, 0.1), 1], [calfSide, 0.046]), combine([at(knee, ankle, 0.62), 1], [calfSide, 0.028]), 0.062, 0.039, { part: "panturrilha", k });
    piece(sole.heel, sole.toe, 0.038, 0.03);
  }

  // Cada peça do corpo leva só as pinturas que podem encostar nela (esferas envolventes se tocam).
  const sphereOf = (p: Prim | Paint): [Vec3, number] =>
    p.kind === "sphere" ? [p.c as Vec3, p.r] : p.kind === "cone" ? [at(p.a as Vec3, p.b as Vec3, 0.5), Math.hypot(...sub(p.b as Vec3, p.a as Vec3)) / 2 + Math.max(p.ra, p.rb)] : [[0, 0, 0], 0];
  const paintSpheres = paints.map(sphereOf);
  for (const prim of body) {
    const [c, r] = sphereOf(prim);
    const near = paints.filter((_, i) => Math.hypot(...sub(c, paintSpheres[i]![0])) <= r + paintSpheres[i]![1]);
    out.push(near.length ? { ...prim, paint: near } : prim);
  }
}

/** Quanto a pintura de um músculo passa da forma dele: o bastante para colorir a pele em volta. */
const PAINT_REACH = 0.02;
/** Quanto a luz marca a forma do músculo pintado (1 = como a pele; menos = cor mais constante ao girar). */
const PAINT_CONTRAST = 0.5;


// ---------- Cena ----------

/** Peças da cena (aparelhos e boneco) e a câmera, prontas para o desenho com profundidade. */
function sceneOf(demo: ExerciseDemo, joints: Joints, pr: Projector, width: number, height: number, options: SceneOptions): { view: View; prims: Prim[] } {
  const prims: Prim[] = [];
  for (const p of demo.props(joints)) propPrims(pr, p, prims);
  figure(joints, rgb(options.accent), options, prims);
  // Lado de lá: o lado do corpo que se afasta da câmera (inteiro de lado, nada de frente ou de costas).
  const bodyRight = normalize(sub(joints.shoulderRight, joints.shoulderLeft));
  const away = dot(bodyRight, pr.forward);
  const far = { origin: at(joints.pelvis, joints.chest, 0.5), axis: combine([bodyRight, Math.sign(away) * Math.min(1, Math.abs(away) * 1.4)]) };
  // Contorno com a mesma espessura em qualquer resolução: 2 px a cada 540 px de largura.
  const outline = Math.max(1, Math.round(width / 270));
  return { view: { eye: pr.eye, forward: pr.forward, right: pr.right, up: pr.up, focal: pr.focal, width, height, tintCenter: demo.camera.distance * FLAT_ZOOM, far, outline }, prims };
}

/** A cena de um instante sem canvas: para medir e testar o desenho fora do navegador. */
export function sceneAt(demo: ExerciseDemo, time: number, camera: Camera, width: number, height: number, options: SceneOptions): { view: View; prims: Prim[] } {
  const { joints } = solvePose(poseAt(demo.keys, demo.cycleSec, time).pose);
  return sceneOf(demo, joints, projector(demo, camera, width, height), width, height, options);
}

/** Tamanho do desenho do boneco para uma fração `scale` da resolução do canvas. */
export function rasterSize(width: number, height: number, scale = 1): [number, number] {
  return [Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale))];
}

/** Desenho no processador (sem placa de vídeo): tempo por quadro que o aparelho aguenta sem perder fluidez. */
const FRAME_BUDGET = 15;
/** Menor fração da resolução usada quando o aparelho não aguenta a resolução cheia. */
const MIN_SCALE = 0.5;
/** No processador, o desenho tem no máximo esta largura (1080p). */
const CPU_MAX_WIDTH = 1080;
/** Na placa de vídeo: quantas vezes a resolução da tela o boneco é calculado antes de reduzir (lisura). */
const GL_MAX_SCALE = 2;
/** Largura máxima do cálculo na placa de vídeo (4K). */
const GL_MAX_WIDTH = 3840;
/** Quadro mais longo que isso (ms) conta como lento; mais curto que GL_FAST_MS, como rápido. */
const GL_SLOW_MS = 24;
const GL_FAST_MS = 18;
/** Quantos quadros lentos seguidos para calcular com menos pixels, e rápidos seguidos para voltar a subir. */
const GL_SLOW_RUN = 10;
const GL_FAST_RUN = 120;
/** Passos da fração na placa de vídeo (num aparelho muito lento, calcula com menos pixels que a tela). */
const GL_STEPS = [0.5, 0.75, 1, 1.5, 2];

/**
 * Memória do desenho e uma tela auxiliar por canvas (o fundo continua por baixo, transparente).
 * Na placa de vídeo, o boneco é calculado em até 2× a resolução da tela (no máximo 4K de largura) e
 * reduzido; se os quadros começarem a atrasar, calcula com menos pixels (e volta a subir quando sobra
 * tempo). Sem placa de vídeo, o processador desenha até 1080 px e desce a resolução quando falta tempo.
 */
interface Surface {
  raster: Raster;
  canvas: HTMLCanvasElement | null;
  ctx: CanvasRenderingContext2D | null;
  scale: number;
  /** Média móvel do tempo de desenho no processador (ms). */
  cost: number;
  /** Placa de vídeo: quantas vezes a resolução da tela, quadros lentos e rápidos seguidos e quando foi o último. */
  gl: { scale: number; slow: number; fast: number; last: number };
}
const surfaces = new WeakMap<object, Surface>();
function surfaceFor(owner: object, width: number, height: number): Surface {
  let s = surfaces.get(owner);
  if (!s) {
    const canvas = typeof document === "undefined" ? null : document.createElement("canvas");
    s = { raster: new Raster(), canvas, ctx: canvas ? canvas.getContext("2d") : null, scale: 1, cost: FRAME_BUDGET * 0.6, gl: { scale: GL_MAX_SCALE, slow: 0, fast: 0, last: 0 } };
    surfaces.set(owner, s);
  }
  if (s.canvas && (s.canvas.width !== width || s.canvas.height !== height)) {
    s.canvas.width = width;
    s.canvas.height = height;
  }
  return s;
}

/**
 * Ajusta o cálculo da placa de vídeo pelo ritmo dos quadros (o tempo da placa aparece como atraso):
 * vários quadros lentos seguidos descem um passo; muitos rápidos seguidos sobem um passo.
 */
function paceGL(g: Surface["gl"], now: number) {
  const dt = now - g.last;
  g.last = now;
  // Pausas (boneco parado, aba escondida) não contam.
  if (dt <= 0 || dt > 1500) {
    g.slow = 0;
    g.fast = 0;
    return;
  }
  g.slow = dt > GL_SLOW_MS ? g.slow + 1 : 0;
  g.fast = dt < GL_FAST_MS ? g.fast + 1 : 0;
  const at = GL_STEPS.indexOf(g.scale);
  if (g.slow >= GL_SLOW_RUN && at > 0) {
    g.scale = GL_STEPS[at - 1]!;
    g.slow = 0;
  } else if (g.fast >= GL_FAST_RUN && at < GL_STEPS.length - 1) {
    g.scale = GL_STEPS[at + 1]!;
    g.fast = 0;
  }
}

/** Como o boneco foi desenhado no último quadro (para os testes e para saber a resolução). */
export interface DrawInfo {
  phase: string;
  renderer: "gl" | "cpu";
  /** Largura em que o boneco foi calculado (antes de reduzir para a tela). */
  pixels: number;
}

export interface SceneState {
  time: number;
  camera: Camera;
}

/** Trajetória do ponto destacado num ciclo inteiro (calculada uma vez por demonstração). */
export function trajectory(demo: ExerciseDemo, samples = 60): Vec3[] {
  const out: Vec3[] = [];
  for (let i = 0; i <= samples; i++) out.push(demo.track(solvePose(poseAt(demo.keys, demo.cycleSec, (demo.cycleSec * i) / samples).pose).joints));
  return out;
}

export function viewCamera(view: DemoView): Camera {
  return { yaw: view.yaw, pitch: view.pitch };
}

/** Pontas da trajetória (os dois pontos dela mais distantes entre si), uma vez por trajetória. */
const ends = new WeakMap<readonly Vec3[], [number, number]>();
function pathEnds(path: readonly Vec3[]): [number, number] {
  let e = ends.get(path);
  if (!e) {
    e = [0, 0];
    let best = -1;
    for (let i = 0; i < path.length; i++)
      for (let j = i + 1; j < path.length; j++) {
        const d = Math.hypot(...sub(path[i]!, path[j]!));
        if (d > best) {
          best = d;
          e = [i, j];
        }
      }
    ends.set(path, e);
  }
  return e;
}

/** Desenha um quadro. Devolve a fase do movimento naquele instante. */
export function drawScene(ctx: CanvasRenderingContext2D, width: number, height: number, demo: ExerciseDemo, state: SceneState, path: readonly Vec3[], options: SceneOptions): string {
  return drawFrame(ctx, width, height, demo, state, path, options).phase;
}

/** Desenha um quadro e conta como desenhou. `force` escolhe o desenho (para comparar os dois nos testes). */
export function drawFrame(ctx: CanvasRenderingContext2D, width: number, height: number, demo: ExerciseDemo, state: SceneState, path: readonly Vec3[], options: SceneOptions, force?: "gl" | "cpu"): DrawInfo {
  const pr = projector(demo, state.camera, width, height);
  const accent = rgb(options.accent);
  ctx.clearRect(0, 0, width, height);
  // Espessuras e tamanhos em proporção à largura (o mesmo desenho em qualquer resolução).
  const u = Math.max(1, width / 720);

  // Chão: grade discreta e sombra sob o boneco.
  const { pose, phase } = poseAt(demo.keys, demo.cycleSec, state.time);
  const { joints } = solvePose(pose);
  ctx.lineWidth = u;
  ctx.strokeStyle = "rgba(255, 255, 255, 0.07)";
  const c = demo.camera.target;
  for (let i = -6; i <= 6; i++) {
    const d = i * 0.25;
    for (const [a, b] of [
      [[c[0] + d, 0, c[2] - 1.5], [c[0] + d, 0, c[2] + 1.5]],
      [[c[0] - 1.5, 0, c[2] + d], [c[0] + 1.5, 0, c[2] + d]],
    ] as Array<[Vec3, Vec3]>) {
      const pa = pr.project(a);
      const pb = pr.project(b);
      if (!pa || !pb) continue;
      ctx.beginPath();
      ctx.moveTo(pa.x, pa.y);
      ctx.lineTo(pb.x, pb.y);
      ctx.stroke();
    }
  }
  const shadow: Vec3[] = [];
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    shadow.push([joints.pelvis[0] + Math.cos(a) * 0.42, 0.001, joints.pelvis[2] + Math.sin(a) * 0.3]);
  }
  const sp = shadow.map((p) => pr.project(p));
  if (sp.every(Boolean)) {
    ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
    ctx.beginPath();
    sp.forEach((p, i) => (i === 0 ? ctx.moveTo(p!.x, p!.y) : ctx.lineTo(p!.x, p!.y)));
    ctx.closePath();
    ctx.fill();
  }

  // Boneco e aparelhos: na placa de vídeo quando dá; senão, no processador.
  let info: DrawInfo = { phase, renderer: "cpu", pixels: 0 };
  const gl = force === "cpu" ? null : sharedGL();
  if (gl) {
    const surface = surfaceFor(ctx.canvas, 1, 1);
    if (!force) paceGL(surface.gl, performance.now());
    const scale = Math.min(force ? GL_MAX_SCALE : surface.gl.scale, GL_MAX_WIDTH / width);
    const { view, prims } = sceneOf(demo, joints, pr, width, height, options);
    // Contorno por fora das peças, liso: um pouco mais fino que o do processador (que fica por dentro).
    view.outline = Math.max(1, width / 360);
    if (gl.render(view, prims, scale, { strong: accent, soft: softPink(accent) })) {
      ctx.drawImage(gl.canvas, 0, 0, width, height);
      info = { phase, renderer: "gl", pixels: Math.round(width * scale) };
    }
  }
  if (info.renderer === "cpu") {
    const known = surfaces.get(ctx.canvas);
    const base = Math.min(1, CPU_MAX_WIDTH / width);
    const [rw, rh] = rasterSize(width, height, base * (known?.scale ?? 1));
    const { view, prims } = sceneOf(demo, joints, rw === width ? pr : projector(demo, state.camera, rw, rh), rw, rh, options);
    const surface = surfaceFor(ctx.canvas, rw, rh);
    const started = performance.now();
    surface.raster.render(view, prims);
    // Resolução que se ajusta ao aparelho: sobe até a cheia quando sobra tempo, desce quando falta.
    surface.cost = surface.cost * 0.85 + (performance.now() - started) * 0.15;
    if (surface.cost > FRAME_BUDGET && surface.scale > MIN_SCALE) {
      surface.scale = Math.max(MIN_SCALE, surface.scale - 0.1);
      surface.cost = FRAME_BUDGET * 0.6;
    } else if (surface.cost < FRAME_BUDGET * 0.4 && surface.scale < 1) {
      surface.scale = Math.min(1, surface.scale + 0.1);
      surface.cost = FRAME_BUDGET * 0.6;
    }
    if (surface.canvas) {
      surface.ctx!.putImageData(new ImageData(surface.raster.rgba, rw, rh), 0, 0);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(surface.canvas, 0, 0, width, height);
    }
    info = { phase, renderer: "cpu", pixels: rw };
  }

  drawPath(ctx, pr, demo, joints, state.time, path, accent, u);
  return info;
}

/**
 * Para onde o movimento vai e volta: a trajetória tracejada com uma seta em cada ponta. A seta da
 * ponta para onde o movimento está indo fica cheia e maior; a outra, mais apagada. O ponto mostra
 * onde o movimento está agora.
 */
function drawPath(ctx: CanvasRenderingContext2D, pr: Projector, demo: ExerciseDemo, joints: Joints, time: number, path: readonly Vec3[], accent: Rgb, u: number) {
  const pts = path.map((p) => pr.project(p));
  const here = pr.project(demo.track(joints));
  const ahead = pr.project(demo.track(solvePose(poseAt(demo.keys, demo.cycleSec, time + 0.06).pose).joints));
  const [i0, i1] = pathEnds(path);
  const a = pts[i0];
  const b = pts[i1];
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const span = a && b ? Math.hypot(b.x - a.x, b.y - a.y) : 0;
  if (span > 24 * u) {
    const visible = pts.filter((p): p is NonNullable<typeof p> => p !== null);
    ctx.strokeStyle = css(accent, 0.7);
    ctx.lineWidth = 2.5 * u;
    ctx.setLineDash([6 * u, 6 * u]);
    ctx.beginPath();
    visible.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.stroke();
    ctx.setLineDash([]);
    // Sentido agora: para qual das pontas o ponto está indo.
    let toward = 0;
    if (here && ahead) toward = (ahead.x - here.x) * (b!.x - a!.x) + (ahead.y - here.y) * (b!.y - a!.y);
    for (const [end, idx, going] of [
      [a!, i0, toward < 0],
      [b!, i1, toward > 0],
    ] as const) {
      // Direção da ponta: de dentro da trajetória para fora (média dos vizinhos dos dois lados).
      const n = path.length - 1;
      const back = pts[(idx - 4 + n) % n];
      const fwd = pts[(idx + 4) % n];
      const inner = back && fwd ? { x: (back.x + fwd.x) / 2, y: (back.y + fwd.y) / 2 } : { x: (a!.x + b!.x) / 2, y: (a!.y + b!.y) / 2 };
      const ang = Math.atan2(end.y - inner.y, end.x - inner.x);
      // A seta fica logo depois da ponta (o ponto, quando chega lá, não a cobre).
      const size = (going ? 16 : 12) * u;
      const tip = { x: end.x + Math.cos(ang) * (size + 2 * u), y: end.y + Math.sin(ang) * (size + 2 * u) };
      ctx.fillStyle = css(accent, going ? 1 : 0.45);
      ctx.strokeStyle = "rgba(20, 20, 24, 0.85)";
      ctx.lineWidth = 2 * u;
      ctx.beginPath();
      ctx.moveTo(tip.x, tip.y);
      ctx.lineTo(tip.x - Math.cos(ang - 0.45) * size, tip.y - Math.sin(ang - 0.45) * size);
      ctx.lineTo(tip.x - Math.cos(ang + 0.45) * size, tip.y - Math.sin(ang + 0.45) * size);
      ctx.closePath();
      ctx.stroke();
      ctx.fill();
    }
  }
  if (here) {
    ctx.fillStyle = css(accent);
    ctx.strokeStyle = "rgba(20, 20, 24, 0.85)";
    ctx.lineWidth = 2 * u;
    ctx.beginPath();
    ctx.arc(here.x, here.y, 5 * u, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fill();
  }
}
