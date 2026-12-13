// Física simples das demonstrações: o volume do boneco (o mesmo do desenho, simplificado em esferas
// ao longo dos ossos) e a distância até cada peça do aparelho. Serve para os testes conferirem que
// nenhum aparelho atravessa o corpo, que o corpo só encosta nos apoios e que uma peça que se move
// não passa por dentro de outra.
import { combine, cross, dot, length, normalize, sub, type Joints, type Vec3 } from "./rig.ts";
import { gripLeft, gripRight } from "./props.ts";
import type { Prop } from "./types.ts";

export type BodyPart = "tronco" | "cabeça" | "braço" | "antebraço" | "mão" | "coxa" | "perna" | "pé";

export interface BodySample {
  part: BodyPart;
  side: -1 | 0 | 1;
  at: Vec3;
  radius: number;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const lerp = (a: Vec3, b: Vec3, t: number): Vec3 => combine([a, 1 - t], [b, t]);

/**
 * O pé desenhado: do calcanhar à ponta, abaixado em direção à sola. O tornozelo fica uns 7 cm acima
 * do chão; sem esse ajuste o pé ficaria flutuando na altura do tornozelo.
 */
export function footSole(knee: Vec3, ankle: Vec3, toe: Vec3): { heel: Vec3; toe: Vec3 } {
  const dir = normalize(sub(toe, ankle));
  const shin = normalize(sub(ankle, knee));
  const down = normalize(combine([shin, 1], [dir, -dot(shin, dir)]));
  return { heel: combine([ankle, 1], [dir, -0.05], [down, 0.034]), toe: combine([toe, 1], [down, 0.012]) };
}

/** Esferas ao longo do corpo, com as medidas das peças do desenho (demoRender.ts). */
export function bodySamples(j: Joints): BodySample[] {
  const right = normalize(sub(j.shoulderRight, j.shoulderLeft));
  const upL = normalize(sub(j.chest, j.pelvis));
  const fwdL = cross(upL, right);
  const upU = normalize(sub(j.neck, j.chest));
  const fwdU = cross(upU, right);
  const out: BodySample[] = [];
  const bone = (part: BodyPart, side: -1 | 0 | 1, a: Vec3, b: Vec3, ra: number, rb: number, n: number) => {
    for (let i = 0; i <= n; i++) out.push({ part, side, at: lerp(a, b, i / n), radius: ra + (rb - ra) * (i / n) });
  };
  // Tronco: bacia, coluna, bloco dos ombros, peito e glúteos.
  bone("tronco", 0, j.hipLeft, j.hipRight, 0.09, 0.09, 3);
  bone("tronco", 0, combine([j.pelvis, 1], [upL, 0.04]), j.chest, 0.088, 0.096, 4);
  const shoulderBlock = (k: -1 | 1) => combine([j.chest, 1], [right, k * 0.065], [upU, 0.13]);
  bone("tronco", 0, shoulderBlock(-1), shoulderBlock(1), 0.115, 0.115, 4);
  for (const k of [-1, 1] as const) {
    out.push({ part: "tronco", side: k, at: combine([j.pelvis, 1], [right, k * 0.065], [upL, -0.025], [fwdL, -0.05]), radius: 0.068 });
    out.push({ part: "tronco", side: k, at: combine([j.chest, 1], [right, k * 0.085], [upU, 0.13], [fwdU, 0.05]), radius: 0.062 });
  }
  // Pescoço e cabeça.
  bone("cabeça", 0, j.neck, combine([j.neck, 1], [upU, 0.085]), 0.05, 0.045, 2);
  out.push({ part: "cabeça", side: 0, at: j.head, radius: 0.098 });
  // Braços.
  for (const [k, sh, el, wr, hand] of [
    [-1, j.shoulderLeft, j.elbowLeft, j.wristLeft, j.handLeft],
    [1, j.shoulderRight, j.elbowRight, j.wristRight, j.handRight],
  ] as const) {
    out.push({ part: "braço", side: k, at: sh, radius: 0.058 });
    bone("braço", k, sh, el, 0.051, 0.04, 4);
    bone("antebraço", k, el, wr, 0.041, 0.028, 4);
    bone("mão", k, wr, hand, 0.03, 0.036, 2);
  }
  // Pernas.
  for (const [k, hip, knee, ankle, toe] of [
    [-1, j.hipLeft, j.kneeLeft, j.ankleLeft, j.toeLeft],
    [1, j.hipRight, j.kneeRight, j.ankleRight, j.toeRight],
  ] as const) {
    bone("coxa", k, hip, knee, 0.082, 0.054, 5);
    bone("perna", k, knee, ankle, 0.053, 0.032, 4);
    const sole = footSole(knee, ankle, toe);
    bone("pé", k, sole.heel, sole.toe, 0.038, 0.03, 3);
  }
  return out;
}

/** Meia-espessura com que um disco (anilha, volante) é tratado. */
const DISC_HALF = 0.02;

/** Distância de um ponto até a superfície da peça (negativa quando o ponto está dentro dela). */
export function propDistance(p: Vec3, prop: Prop): number {
  switch (prop.kind) {
    case "rod": {
      const ab = sub(prop.b, prop.a);
      const len2 = dot(ab, ab);
      const t = len2 < 1e-12 ? 0 : clamp(dot(sub(p, prop.a), ab) / len2, 0, 1);
      return length(sub(p, combine([prop.a, 1], [ab, t]))) - prop.radius;
    }
    case "box": {
      const c = lerp(prop.min, prop.max, 0.5);
      const h = combine([prop.max, 0.5], [prop.min, -0.5]);
      return boxDistance([p[0] - c[0], p[1] - c[1], p[2] - c[2]], h);
    }
    case "obox": {
      const d = sub(p, prop.center);
      const h: Vec3 = [length(prop.axes[0]), length(prop.axes[1]), length(prop.axes[2])];
      return boxDistance([dot(d, normalize(prop.axes[0])), dot(d, normalize(prop.axes[1])), dot(d, normalize(prop.axes[2]))], h);
    }
    case "disc": {
      const n = normalize(prop.axis);
      const d = sub(p, prop.center);
      const along = dot(d, n);
      const radial = length(sub(d, combine([n, along])));
      const qx = radial - prop.radius;
      const qy = Math.abs(along) - DISC_HALF;
      return Math.min(Math.max(qx, qy), 0) + Math.hypot(Math.max(qx, 0), Math.max(qy, 0));
    }
  }
}

function boxDistance(local: Vec3, half: Vec3): number {
  const q: Vec3 = [Math.abs(local[0]) - half[0], Math.abs(local[1]) - half[1], Math.abs(local[2]) - half[2]];
  const outside = Math.hypot(Math.max(q[0], 0), Math.max(q[1], 0), Math.max(q[2], 0));
  return outside + Math.min(Math.max(q[0], q[1], q[2]), 0);
}

/** A peça está na mão: a pegada fica encostada ou dentro dela (barra, pegador, halter). */
export function heldBy(prop: Prop, j: Joints): Array<-1 | 1> {
  const out: Array<-1 | 1> = [];
  if (propDistance(gripLeft(j), prop) < 0.03) out.push(-1);
  if (propDistance(gripRight(j), prop) < 0.03) out.push(1);
  return out;
}

/** Quanto o corpo pode afundar numa peça: estofado cede um pouco; estrutura, metal e anilha, quase nada. */
export interface Tolerance {
  padded: number;
  hard: number;
}
export const TOLERANCE: Tolerance = { padded: 0.025, hard: 0.012 };

export interface Clash {
  part: BodyPart;
  side: -1 | 0 | 1;
  prop: number;
  /** Quanto o corpo entra na peça, em metros. */
  depth: number;
}

/**
 * Onde o corpo entra numa peça além do contato. A mão (e o fim do antebraço) pode envolver a peça que
 * segura; o resto do corpo só pode encostar.
 */
export function bodyClashes(j: Joints, props: readonly Prop[], tolerance: Tolerance = TOLERANCE): Clash[] {
  const samples = bodySamples(j);
  const out: Clash[] = [];
  props.forEach((prop, i) => {
    const held = heldBy(prop, j);
    const allowed = prop.tone === "estofado" ? tolerance.padded : tolerance.hard;
    let worst: Clash | null = null;
    for (const s of samples) {
      if (held.length && (s.part === "mão" || s.part === "antebraço") && held.includes(s.side as -1 | 1)) continue;
      const depth = s.radius - propDistance(s.at, prop);
      if (depth > allowed && (!worst || depth > worst.depth)) worst = { part: s.part, side: s.side, prop: i, depth };
    }
    if (worst) out.push(worst);
  });
  return out;
}

/** Pontos de uma peça, para ver se ela passa por dentro de outra (longe das pontas, onde se ligam). */
function propSamples(prop: Prop, margin: number): Array<{ at: Vec3; radius: number }> {
  if (prop.kind === "rod") {
    const ab = sub(prop.b, prop.a);
    const len = length(ab);
    if (len < 2 * margin + 0.01) return [];
    const n = Math.max(2, Math.ceil((len - 2 * margin) / 0.03));
    const out: Array<{ at: Vec3; radius: number }> = [];
    for (let i = 0; i <= n; i++) out.push({ at: combine([prop.a, 1], [ab, (margin + ((len - 2 * margin) * i) / n) / len]), radius: prop.radius });
    return out;
  }
  if (prop.kind === "disc") {
    const n = normalize(prop.axis);
    const u = normalize(cross(n, Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]));
    const v = cross(n, u);
    const out: Array<{ at: Vec3; radius: number }> = [];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      out.push({ at: combine([prop.center, 1], [u, Math.cos(a) * prop.radius * 0.8], [v, Math.sin(a) * prop.radius * 0.8]), radius: DISC_HALF });
    }
    return out;
  }
  return [];
}

export interface PropClash {
  a: number;
  b: number;
  depth: number;
}

/**
 * Peças que se movem (ou mudam de tamanho) passando por dentro de outra. `moving` diz quais peças
 * mudam ao longo do ciclo. Barras e discos são amostrados longe das pontas: é onde as peças se ligam.
 */
export function propClashes(props: readonly Prop[], moving: ReadonlySet<number>, tolerance = 0.01, margin = 0.07): PropClash[] {
  const out: PropClash[] = [];
  props.forEach((a, i) => {
    if (!moving.has(i)) return;
    const pts = propSamples(a, margin);
    props.forEach((b, k) => {
      if (k === i) return;
      // Anilha presa no seu eixo, ou eixo passando pela anilha: é assim que se monta.
      if (a.kind === "disc" && b.kind === "rod" && propDistance(a.center, b) < 0.03) return;
      if (b.kind === "disc" && a.kind === "rod" && propDistance(b.center, a) < 0.03) return;
      if (a.kind === "disc" && b.kind === "disc" && length(sub(a.center, b.center)) < 0.12) return;
      // Onde a ponta de uma barra encosta na outra peça é uma junta (solda, eixo, encaixe).
      const joints: Vec3[] = [];
      if (b.kind === "rod") joints.push(b.a, b.b);
      if (a.kind === "rod") {
        if (propDistance(a.a, b) < 0.02) joints.push(a.a);
        if (propDistance(a.b, b) < 0.02) joints.push(a.b);
      }
      let worst = 0;
      for (const s of pts) {
        if (joints.some((p) => length(sub(s.at, p)) < margin + (b.kind === "rod" ? b.radius : 0))) continue;
        worst = Math.max(worst, s.radius - propDistance(s.at, b));
      }
      if (worst > tolerance) out.push({ a: i, b: k, depth: worst });
    });
  });
  return out;
}
