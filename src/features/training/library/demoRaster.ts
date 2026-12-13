// Desenho com profundidade de verdade, pixel a pixel (sem biblioteca): cada pixel mostra a peça mais
// perto da câmera naquele ponto. Assim um músculo aparece exatamente quando o lado dele está virado
// para quem olha e nada o cobre, e vai sumindo aos poucos atrás do corpo ao girar, sem pular.
// As peças são formas simples com interseção exata do raio: esfera, cone de pontas redondas (ossos,
// músculos e barras), cilindro curto (anilhas) e caixa (bancos e bases).

export type Rgb = [number, number, number];

/** Acabamento de uma peça: cor, brilho, contraste da luz e se o cinza clareia perto da câmera. */
export interface Finish {
  color: Rgb;
  gloss: number;
  /** 1 = luz e sombra completas; perto de 0 = cor quase chapada (o rosa, para não mudar com o ângulo). */
  contrast: number;
  depthTint: boolean;
}

/**
 * Pintura de um músculo: um volume (esfera ou cone de pontas redondas). Onde a superfície do corpo
 * passa por dentro dele, o pixel ganha a cor do músculo. Assim a cor fica na pele, seguindo a forma
 * do corpo, e aparece sempre que aquele pedaço de pele está virado para a câmera.
 */
export type Paint = (
  | ({ kind: "sphere"; c: Vec; r: number; level: number } & Finish)
  | ({ kind: "cone"; a: Vec; b: Vec; ra: number; rb: number; level: number } & Finish)
) & {
  /** Esfera que envolve a pintura (centro e raio²), calculada pelo desenho. */
  bound?: Float64Array;
};

export type Prim = (
  | ({ kind: "sphere"; c: Vec; r: number } & Finish)
  | ({ kind: "cone"; a: Vec; b: Vec; ra: number; rb: number } & Finish)
  | ({ kind: "cylinder"; a: Vec; b: Vec; r: number } & Finish)
  | ({ kind: "box"; c: Vec; axes: readonly [Vec, Vec, Vec] } & Finish)
) & {
  /** Pinturas de músculo que podem cair nesta peça (só no corpo). */
  paint?: readonly Paint[];
  /** Músculo: ganha uma linha fina onde sai do corpo, que mostra a forma dele. */
  line?: boolean;
};

type Vec = readonly [number, number, number];

export interface View {
  eye: Vec;
  forward: Vec;
  right: Vec;
  up: Vec;
  focal: number;
  width: number;
  height: number;
  /** Distância em que o cinza do corpo fica no tom médio (mais perto = mais claro). */
  tintCenter: number;
  /**
   * Lado de lá do corpo, para o tom mais escuro do desenho em 2D: um ponto do plano do meio do corpo
   * e a direção para o lado de lá, já multiplicada por quanto esse lado se afasta da câmera (de lado,
   * inteira; de frente ou de costas, quase zero: os dois lados ficam no mesmo tom).
   */
  far?: { origin: Vec; axis: Vec };
  /** Largura do contorno, em pixels (padrão: OUTLINE_PX). */
  outline?: number;
}

export interface Hit {
  t: number;
  nx: number;
  ny: number;
  nz: number;
}

const NO_HIT = -1;

// ---------- Interseções (raio com direção unitária) ----------

/** Esfera: distância até a superfície e normal, ou -1. */
export function hitSphere(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, cx: number, cy: number, cz: number, r: number, out: Hit): number {
  const qx = ox - cx;
  const qy = oy - cy;
  const qz = oz - cz;
  const b = qx * dx + qy * dy + qz * dz;
  const c = qx * qx + qy * qy + qz * qz - r * r;
  const h = b * b - c;
  if (h < 0) return NO_HIT;
  const t = -b - Math.sqrt(h);
  if (t <= 0) return NO_HIT;
  out.t = t;
  out.nx = (qx + t * dx) / r;
  out.ny = (qy + t * dy) / r;
  out.nz = (qz + t * dz) / r;
  return t;
}

/**
 * Cone de pontas redondas (envoltório de duas esferas, raios ra em a e rb em b). Fórmula de
 * interseção de Inigo Quilez ("intersectors", domínio público na prática; reescrita aqui).
 */
export function hitCone(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, a: Vec, b: Vec, ra: number, rb: number, out: Hit): number {
  const bax = b[0] - a[0];
  const bay = b[1] - a[1];
  const baz = b[2] - a[2];
  const oax = ox - a[0];
  const oay = oy - a[1];
  const oaz = oz - a[2];
  const obx = ox - b[0];
  const oby = oy - b[1];
  const obz = oz - b[2];
  const rr = ra - rb;
  const m0 = bax * bax + bay * bay + baz * baz;
  const m1 = bax * oax + bay * oay + baz * oaz;
  const m2 = bax * dx + bay * dy + baz * dz;
  const m3 = dx * oax + dy * oay + dz * oaz;
  const m5 = oax * oax + oay * oay + oaz * oaz;
  const m6 = obx * dx + oby * dy + obz * dz;
  const m7 = obx * obx + oby * oby + obz * obz;
  const d2 = m0 - rr * rr;
  if (d2 > 1e-9) {
    const k2 = d2 - m2 * m2;
    const k1 = d2 * m3 - m1 * m2 + m2 * rr * ra;
    const k0 = d2 * m5 - m1 * m1 + m1 * rr * ra * 2 - m0 * ra * ra;
    const h = k1 * k1 - k0 * k2;
    if (h < 0) return NO_HIT;
    if (Math.abs(k2) > 1e-12) {
      const t = (-Math.sqrt(h) - k1) / k2;
      const y = m1 - ra * rr + t * m2;
      if (t > 0 && y > 0 && y < d2) {
        let nx = d2 * (oax + t * dx) - bax * y;
        let ny = d2 * (oay + t * dy) - bay * y;
        let nz = d2 * (oaz + t * dz) - baz * y;
        const l = Math.hypot(nx, ny, nz) || 1;
        nx /= l;
        ny /= l;
        nz /= l;
        out.t = t;
        out.nx = nx;
        out.ny = ny;
        out.nz = nz;
        return t;
      }
    }
  }
  // Pontas.
  let best = Infinity;
  const h1 = m3 * m3 - m5 + ra * ra;
  if (h1 > 0) {
    const t = -m3 - Math.sqrt(h1);
    if (t > 0) {
      best = t;
      out.t = t;
      out.nx = (oax + t * dx) / ra;
      out.ny = (oay + t * dy) / ra;
      out.nz = (oaz + t * dz) / ra;
    }
  }
  const h2 = m6 * m6 - m7 + rb * rb;
  if (h2 > 0) {
    const t = -m6 - Math.sqrt(h2);
    if (t > 0 && t < best) {
      best = t;
      out.t = t;
      out.nx = (obx + t * dx) / rb;
      out.ny = (oby + t * dy) / rb;
      out.nz = (obz + t * dz) / rb;
    }
  }
  return best === Infinity ? NO_HIT : best;
}

/** Cilindro com tampas, de a até b (anilhas e volantes, com a espessura de verdade). Também de I. Quilez. */
export function hitCylinder(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, a: Vec, b: Vec, r: number, out: Hit): number {
  const bax = b[0] - a[0];
  const bay = b[1] - a[1];
  const baz = b[2] - a[2];
  const ocx = ox - a[0];
  const ocy = oy - a[1];
  const ocz = oz - a[2];
  const baba = bax * bax + bay * bay + baz * baz;
  const bard = bax * dx + bay * dy + baz * dz;
  const baoc = bax * ocx + bay * ocy + baz * ocz;
  const k2 = baba - bard * bard;
  const k1 = baba * (ocx * dx + ocy * dy + ocz * dz) - baoc * bard;
  const k0 = baba * (ocx * ocx + ocy * ocy + ocz * ocz) - baoc * baoc - r * r * baba;
  let h = k1 * k1 - k2 * k0;
  if (h < 0) return NO_HIT;
  h = Math.sqrt(h);
  if (Math.abs(k2) > 1e-12) {
    const t = (-k1 - h) / k2;
    const y = baoc + t * bard;
    if (t > 0 && y > 0 && y < baba) {
      out.t = t;
      out.nx = (ocx + t * dx - (bax * y) / baba) / r;
      out.ny = (ocy + t * dy - (bay * y) / baba) / r;
      out.nz = (ocz + t * dz - (baz * y) / baba) / r;
      return t;
    }
    if (Math.abs(bard) < 1e-12) return NO_HIT;
    const tc = ((y < 0 ? 0 : baba) - baoc) / bard;
    if (tc > 0 && Math.abs(k1 + k2 * tc) < h) {
      const s = (y < 0 ? -1 : 1) / Math.sqrt(baba);
      out.t = tc;
      out.nx = bax * s;
      out.ny = bay * s;
      out.nz = baz * s;
      return tc;
    }
    return NO_HIT;
  }
  // Raio paralelo ao eixo: só as tampas.
  if (Math.abs(bard) < 1e-12) return NO_HIT;
  const radial = k0 / baba;
  if (radial > 0) return NO_HIT;
  const t0 = -baoc / bard;
  const t1 = (baba - baoc) / bard;
  const t = Math.min(t0, t1);
  if (t <= 0) return NO_HIT;
  const s = (t === t0 ? -1 : 1) / Math.sqrt(baba);
  out.t = t;
  out.nx = bax * s;
  out.ny = bay * s;
  out.nz = baz * s;
  return t;
}

/** Caixa com centro e três meios-lados perpendiculares. */
export function hitBox(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, c: Vec, axes: readonly [Vec, Vec, Vec], out: Hit): number {
  let tNear = -Infinity;
  let tFar = Infinity;
  let face = -1;
  let faceSign = 1;
  for (let i = 0; i < 3; i++) {
    const ax = axes[i]!;
    const len = Math.hypot(ax[0], ax[1], ax[2]);
    if (len < 1e-9) return NO_HIT;
    const ux = ax[0] / len;
    const uy = ax[1] / len;
    const uz = ax[2] / len;
    const o = (ox - c[0]) * ux + (oy - c[1]) * uy + (oz - c[2]) * uz;
    const d = dx * ux + dy * uy + dz * uz;
    if (Math.abs(d) < 1e-12) {
      if (Math.abs(o) > len) return NO_HIT;
      continue;
    }
    let t1 = (-len - o) / d;
    let t2 = (len - o) / d;
    let s = -1;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
      s = 1;
    }
    if (t1 > tNear) {
      tNear = t1;
      face = i;
      faceSign = s;
    }
    if (t2 < tFar) tFar = t2;
    if (tNear > tFar || tFar < 0) return NO_HIT;
  }
  if (tNear <= 0 || face < 0) return NO_HIT;
  const ax = axes[face]!;
  const len = Math.hypot(ax[0], ax[1], ax[2]);
  out.t = tNear;
  out.nx = (ax[0] / len) * faceSign;
  out.ny = (ax[1] / len) * faceSign;
  out.nz = (ax[2] / len) * faceSign;
  return tNear;
}

/** Esfera que envolve a peça (centro e raio): dá a distância mínima até a câmera. */
function bounds(p: Prim): { c: Vec; r: number } {
  switch (p.kind) {
    case "sphere":
      return { c: p.c, r: p.r };
    case "cone": {
      const c: Vec = [(p.a[0] + p.b[0]) / 2, (p.a[1] + p.b[1]) / 2, (p.a[2] + p.b[2]) / 2];
      return { c, r: Math.hypot(p.b[0] - p.a[0], p.b[1] - p.a[1], p.b[2] - p.a[2]) / 2 + Math.max(p.ra, p.rb) };
    }
    case "cylinder": {
      const c: Vec = [(p.a[0] + p.b[0]) / 2, (p.a[1] + p.b[1]) / 2, (p.a[2] + p.b[2]) / 2];
      return { c, r: Math.hypot(Math.hypot(p.b[0] - p.a[0], p.b[1] - p.a[1], p.b[2] - p.a[2]) / 2, p.r) };
    }
    case "box": {
      const [a, b, c] = p.axes;
      return { c: p.c, r: Math.hypot(a[0], a[1], a[2]) + Math.hypot(b[0], b[1], b[2]) + Math.hypot(c[0], c[1], c[2]) };
    }
  }
}

/**
 * Contorno da peça na tela (envoltório convexo de pontos projetados): só os pixels dentro dele são
 * testados. Barras compridas e caixas grandes deixam de custar a tela inteira.
 */
function outlinePoints(p: Prim, project: (x: number, y: number, z: number) => [number, number, number] | null, focal: number, pts: number[]): boolean {
  pts.length = 0;
  const circle = (x: number, y: number, z: number, r: number) => {
    const q = project(x, y, z);
    if (!q) return false;
    // Margem: a perspectiva aumenta um pouco a borda vista de perto.
    const rs = (r / Math.max(0.05, q[2] - r)) * focal + 1.5;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      pts.push(q[0] + Math.cos(a) * rs * 1.04, q[1] + Math.sin(a) * rs * 1.04);
    }
    return true;
  };
  if (p.kind === "sphere") return circle(p.c[0], p.c[1], p.c[2], p.r);
  if (p.kind === "cone") return circle(p.a[0], p.a[1], p.a[2], p.ra) && circle(p.b[0], p.b[1], p.b[2], p.rb);
  if (p.kind === "cylinder") return circle(p.a[0], p.a[1], p.a[2], p.r) && circle(p.b[0], p.b[1], p.b[2], p.r);
  const [a, b, c] = p.axes;
  for (const sa of [-1, 1])
    for (const sb of [-1, 1])
      for (const sc of [-1, 1]) {
        const q = project(p.c[0] + sa * a[0] + sb * b[0] + sc * c[0], p.c[1] + sa * a[1] + sb * b[1] + sc * c[1], p.c[2] + sa * a[2] + sb * b[2] + sc * c[2]);
        if (!q) return false;
        pts.push(q[0], q[1]);
      }
  // Folga de um pixel em volta da caixa.
  return true;
}

/** Envoltório convexo (cadeia monótona) de pontos 2D, no sentido anti-horário. */
function hull(flat: readonly number[]): Array<[number, number]> {
  const pts: Array<[number, number]> = [];
  for (let i = 0; i < flat.length; i += 2) pts.push([flat[i]!, flat[i + 1]!]);
  pts.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  if (pts.length < 3) return pts;
  const crossZ = (o: [number, number], a: [number, number], b: [number, number]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower: Array<[number, number]> = [];
  for (const p of pts) {
    while (lower.length >= 2 && crossZ(lower[lower.length - 2]!, lower[lower.length - 1]!, p) <= 0) lower.pop();
    lower.push(p);
  }
  const upper: Array<[number, number]> = [];
  for (let i = pts.length - 1; i >= 0; i--) {
    const p = pts[i]!;
    while (upper.length >= 2 && crossZ(upper[upper.length - 2]!, upper[upper.length - 1]!, p) <= 0) upper.pop();
    upper.push(p);
  }
  lower.pop();
  upper.pop();
  return lower.concat(upper);
}

/** Faixa [x0, x1] de uma linha da tela dentro do polígono convexo (vazia se x0 > x1). */
function span(poly: ReadonlyArray<[number, number]>, y: number, out: [number, number]) {
  let x0 = Infinity;
  let x1 = -Infinity;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]!;
    const b = poly[(i + 1) % poly.length]!;
    if ((a[1] <= y && b[1] >= y) || (b[1] <= y && a[1] >= y)) {
      const x = a[1] === b[1] ? Math.min(a[0], b[0]) : a[0] + ((y - a[1]) / (b[1] - a[1])) * (b[0] - a[0]);
      const xe = a[1] === b[1] ? Math.max(a[0], b[0]) : x;
      if (x < x0) x0 = x;
      if (xe > x1) x1 = xe;
    }
  }
  out[0] = x0 - 1;
  out[1] = x1 + 1;
}

// ---------- Interseções preparadas ----------
// O raio de todos os pixels sai do mesmo olho: o que depende só da peça e do olho é calculado uma
// vez por peça, e cada pixel faz só a parte que depende da direção. É o que deixa o desenho rápido.

interface Prepared {
  kind: 0 | 1 | 2 | 3;
  // Esfera: q = olho - centro, c0 = |q|² - r².
  // Cone: a, ba, oa = olho - a, ob = olho - b e as constantes da fórmula.
  // Cilindro: ba, oc = olho - a e constantes. Caixa: eixos unitários, meias-medidas, olho no local.
  v: Float64Array;
}

/** Constantes de uma peça para o olho atual, escritas em `slot` (reaproveitado: nada é alocado por peça). */
function prepare(p: Prim, ex: number, ey: number, ez: number, slot: Prepared): Prepared {
  const v = slot.v;
  if (p.kind === "sphere") {
    const qx = ex - p.c[0];
    const qy = ey - p.c[1];
    const qz = ez - p.c[2];
    v[0] = qx;
    v[1] = qy;
    v[2] = qz;
    v[3] = qx * qx + qy * qy + qz * qz - p.r * p.r;
    v[4] = p.r;
    slot.kind = 0;
    return slot;
  }
  if (p.kind === "cone") {
    const bax = p.b[0] - p.a[0];
    const bay = p.b[1] - p.a[1];
    const baz = p.b[2] - p.a[2];
    const oax = ex - p.a[0];
    const oay = ey - p.a[1];
    const oaz = ez - p.a[2];
    const obx = ex - p.b[0];
    const oby = ey - p.b[1];
    const obz = ez - p.b[2];
    const rr = p.ra - p.rb;
    const m0 = bax * bax + bay * bay + baz * baz;
    const m1 = bax * oax + bay * oay + baz * oaz;
    const m5 = oax * oax + oay * oay + oaz * oaz;
    const m7 = obx * obx + oby * oby + obz * obz;
    const d2 = m0 - rr * rr;
    const k0 = d2 * m5 - m1 * m1 + m1 * rr * p.ra * 2 - m0 * p.ra * p.ra;
    // 0-2 ba, 3-5 oa, 6-8 ob, 9 rr, 10 ra, 11 rb, 12 m1, 13 m5, 14 m7, 15 d2, 16 k0
    v[0] = bax;
    v[1] = bay;
    v[2] = baz;
    v[3] = oax;
    v[4] = oay;
    v[5] = oaz;
    v[6] = obx;
    v[7] = oby;
    v[8] = obz;
    v[9] = rr;
    v[10] = p.ra;
    v[11] = p.rb;
    v[12] = m1;
    v[13] = m5;
    v[14] = m7;
    v[15] = d2;
    v[16] = k0;
    slot.kind = 1;
    return slot;
  }
  if (p.kind === "cylinder") {
    const bax = p.b[0] - p.a[0];
    const bay = p.b[1] - p.a[1];
    const baz = p.b[2] - p.a[2];
    const ocx = ex - p.a[0];
    const ocy = ey - p.a[1];
    const ocz = ez - p.a[2];
    const baba = bax * bax + bay * bay + baz * baz;
    const baoc = bax * ocx + bay * ocy + baz * ocz;
    const k0 = baba * (ocx * ocx + ocy * ocy + ocz * ocz) - baoc * baoc - p.r * p.r * baba;
    // 0-2 ba, 3-5 oc, 6 baba, 7 baoc, 8 k0, 9 r
    v[0] = bax;
    v[1] = bay;
    v[2] = baz;
    v[3] = ocx;
    v[4] = ocy;
    v[5] = ocz;
    v[6] = baba;
    v[7] = baoc;
    v[8] = k0;
    v[9] = p.r;
    slot.kind = 2;
    return slot;
  }
  for (let i = 0; i < 3; i++) {
    const ax = p.axes[i]!;
    const len = Math.hypot(ax[0], ax[1], ax[2]) || 1e-9;
    const ux = ax[0] / len;
    const uy = ax[1] / len;
    const uz = ax[2] / len;
    // 0-8 eixos unitários, 9-11 meias-medidas, 12-14 olho no sistema da caixa
    v[i * 3] = ux;
    v[i * 3 + 1] = uy;
    v[i * 3 + 2] = uz;
    v[9 + i] = len;
    v[12 + i] = (ex - p.c[0]) * ux + (ey - p.c[1]) * uy + (ez - p.c[2]) * uz;
  }
  slot.kind = 3;
  return slot;
}

/**
 * Faixa exata de uma linha da tela que acerta uma esfera: os deslocamentos x (em pixels a partir do
 * centro) em que o raio B + R·x toca a esfera. `v` = olho − centro (0-2), |olho − centro|² − r² (3).
 * Devolve false quando a linha não acerta; com o olho dentro da esfera, a linha inteira.
 */
function sphereSpan(v: Float64Array, bx: number, by: number, bz: number, rx: number, ry: number, rz: number, out: [number, number]): boolean {
  const c = v[3]!;
  if (c <= 0) {
    out[0] = -1e9;
    out[1] = 1e9;
    return true;
  }
  const oB = v[0]! * bx + v[1]! * by + v[2]! * bz;
  const oR = v[0]! * rx + v[1]! * ry + v[2]! * rz;
  const BB = bx * bx + by * by + bz * bz;
  const BR = bx * rx + by * ry + bz * rz;
  const RR = rx * rx + ry * ry + rz * rz;
  // Discriminante da interseção como função de x: a2·x² + 2·a1·x + a0 ≥ 0.
  const a2 = oR * oR - c * RR;
  const a1 = oB * oR - c * BR;
  const a0 = oB * oB - c * BB;
  if (a2 >= 0) {
    out[0] = -1e9;
    out[1] = 1e9;
    return true;
  }
  const disc = a1 * a1 - a2 * a0;
  if (disc < 0) return false;
  const sq = Math.sqrt(disc);
  const r1 = (-a1 + sq) / a2;
  const r2 = (-a1 - sq) / a2;
  out[0] = Math.min(r1, r2);
  out[1] = Math.max(r1, r2);
  return true;
}

function sphereT(q: Prepared, dx: number, dy: number, dz: number, out: Hit): number {
  const v = q.v;
  const b = v[0]! * dx + v[1]! * dy + v[2]! * dz;
  const h = b * b - v[3]!;
  if (h < 0) return NO_HIT;
  const t = -b - Math.sqrt(h);
  if (t <= 0) return NO_HIT;
  const r = v[4]!;
  out.t = t;
  out.nx = (v[0]! + t * dx) / r;
  out.ny = (v[1]! + t * dy) / r;
  out.nz = (v[2]! + t * dz) / r;
  return t;
}

/** Se o quadro precisa das normais (só quando há peça com luz). */
let normals = true;

function coneT(q: Prepared, dx: number, dy: number, dz: number, out: Hit): number {
  const v = q.v;
  const bax = v[0]!;
  const bay = v[1]!;
  const baz = v[2]!;
  const oax = v[3]!;
  const oay = v[4]!;
  const oaz = v[5]!;
  const rr = v[9]!;
  const ra = v[10]!;
  const m1 = v[12]!;
  const d2 = v[15]!;
  const m2 = bax * dx + bay * dy + baz * dz;
  const m3 = dx * oax + dy * oay + dz * oaz;
  if (d2 > 1e-9) {
    const k2 = d2 - m2 * m2;
    const k1 = d2 * m3 - m1 * m2 + m2 * rr * ra;
    const h = k1 * k1 - v[16]! * k2;
    if (h < 0) return NO_HIT;
    if (Math.abs(k2) > 1e-12) {
      const t = (-Math.sqrt(h) - k1) / k2;
      const y = m1 - ra * rr + t * m2;
      if (t > 0 && y > 0 && y < d2) {
        out.t = t;
        // No desenho chapado a normal não é usada: não precisa da raiz quadrada.
        if (normals) {
          let nx = d2 * (oax + t * dx) - bax * y;
          let ny = d2 * (oay + t * dy) - bay * y;
          let nz = d2 * (oaz + t * dz) - baz * y;
          const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
          nx /= l;
          ny /= l;
          nz /= l;
          out.nx = nx;
          out.ny = ny;
          out.nz = nz;
        }
        return t;
      }
    }
  }
  let best = Infinity;
  const h1 = m3 * m3 - v[13]! + ra * ra;
  if (h1 > 0) {
    const t = -m3 - Math.sqrt(h1);
    if (t > 0) {
      best = t;
      out.t = t;
      out.nx = (oax + t * dx) / ra;
      out.ny = (oay + t * dy) / ra;
      out.nz = (oaz + t * dz) / ra;
    }
  }
  const obx = v[6]!;
  const oby = v[7]!;
  const obz = v[8]!;
  const rb = v[11]!;
  const m6 = obx * dx + oby * dy + obz * dz;
  const h2 = m6 * m6 - v[14]! + rb * rb;
  if (h2 > 0) {
    const t = -m6 - Math.sqrt(h2);
    if (t > 0 && t < best) {
      best = t;
      out.t = t;
      out.nx = (obx + t * dx) / rb;
      out.ny = (oby + t * dy) / rb;
      out.nz = (obz + t * dz) / rb;
    }
  }
  return best === Infinity ? NO_HIT : best;
}

function cylinderT(q: Prepared, dx: number, dy: number, dz: number, out: Hit): number {
  const v = q.v;
  const bax = v[0]!;
  const bay = v[1]!;
  const baz = v[2]!;
  const ocx = v[3]!;
  const ocy = v[4]!;
  const ocz = v[5]!;
  const baba = v[6]!;
  const baoc = v[7]!;
  const k0 = v[8]!;
  const r = v[9]!;
  const bard = bax * dx + bay * dy + baz * dz;
  const k2 = baba - bard * bard;
  const k1 = baba * (ocx * dx + ocy * dy + ocz * dz) - baoc * bard;
  let h = k1 * k1 - k2 * k0;
  if (h < 0) return NO_HIT;
  h = Math.sqrt(h);
  if (Math.abs(k2) > 1e-12) {
    const t = (-k1 - h) / k2;
    const y = baoc + t * bard;
    if (t > 0 && y > 0 && y < baba) {
      out.t = t;
      out.nx = (ocx + t * dx - (bax * y) / baba) / r;
      out.ny = (ocy + t * dy - (bay * y) / baba) / r;
      out.nz = (ocz + t * dz - (baz * y) / baba) / r;
      return t;
    }
    if (Math.abs(bard) < 1e-12) return NO_HIT;
    const tc = ((y < 0 ? 0 : baba) - baoc) / bard;
    if (tc > 0 && Math.abs(k1 + k2 * tc) < h) {
      const sgn = (y < 0 ? -1 : 1) / Math.sqrt(baba);
      out.t = tc;
      out.nx = bax * sgn;
      out.ny = bay * sgn;
      out.nz = baz * sgn;
      return tc;
    }
    return NO_HIT;
  }
  if (Math.abs(bard) < 1e-12 || k0 / baba > 0) return NO_HIT;
  const t0 = -baoc / bard;
  const t1 = (baba - baoc) / bard;
  const t = Math.min(t0, t1);
  if (t <= 0) return NO_HIT;
  const sgn = (t === t0 ? -1 : 1) / Math.sqrt(baba);
  out.t = t;
  out.nx = bax * sgn;
  out.ny = bay * sgn;
  out.nz = baz * sgn;
  return t;
}

function boxT(q: Prepared, dx: number, dy: number, dz: number, out: Hit): number {
  const v = q.v;
  let tNear = -Infinity;
  let tFar = Infinity;
  let face = -1;
  let faceSign = 1;
  for (let i = 0; i < 3; i++) {
    const len = v[9 + i]!;
    const o = v[12 + i]!;
    const d = dx * v[i * 3]! + dy * v[i * 3 + 1]! + dz * v[i * 3 + 2]!;
    if (Math.abs(d) < 1e-12) {
      if (Math.abs(o) > len) return NO_HIT;
      continue;
    }
    let t1 = (-len - o) / d;
    let t2 = (len - o) / d;
    let sgn = -1;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
      sgn = 1;
    }
    if (t1 > tNear) {
      tNear = t1;
      face = i;
      faceSign = sgn;
    }
    if (t2 < tFar) tFar = t2;
    if (tNear > tFar || tFar < 0) return NO_HIT;
  }
  if (tNear <= 0 || face < 0) return NO_HIT;
  out.t = tNear;
  out.nx = v[face * 3]! * faceSign;
  out.ny = v[face * 3 + 1]! * faceSign;
  out.nz = v[face * 3 + 2]! * faceSign;
  return tNear;
}

// ---------- Desenho ----------

const LIGHT: Vec = (() => {
  const l = Math.hypot(-0.4, 1, 0.5);
  return [-0.4 / l, 1 / l, 0.5 / l];
})();
/** Distância (m) a partir da qual uma diferença de profundidade vira contorno. */
const EDGE_GAP = 0.035;

/** Memória do desenho, reaproveitada entre quadros (nada é alocado por quadro). */
export class Raster {
  width = 0;
  height = 0;
  depth = new Float32Array(0);
  id = new Int32Array(0);
  normal = new Float32Array(0);
  rgba = new Uint8ClampedArray(0);

  private slot: Prepared = { kind: 0, v: new Float64Array(17) };

  resize(width: number, height: number) {
    if (width === this.width && height === this.height) return;
    this.width = width;
    this.height = height;
    this.depth = new Float32Array(width * height);
    this.id = new Int32Array(width * height);
    this.normal = new Float32Array(width * height * 3);
    this.rgba = new Uint8ClampedArray(width * height * 4);
  }

  /** Desenha as peças com profundidade; o fundo fica transparente. */
  render(view: View, prims: readonly Prim[]): void {
    const { width: w, height: h } = view;
    this.resize(w, h);
    const { depth, id, normal, rgba } = this;
    depth.fill(Infinity);
    id.fill(-1);
    rgba.fill(0);
    const [ex, ey, ez] = view.eye;
    const [fx, fy, fz] = view.forward;
    const [rx, ry, rz] = view.right;
    const [ux, uy, uz] = view.up;
    const cx = w / 2;
    const cy = h / 2;
    const focal = view.focal;
    const hit: Hit = { t: 0, nx: 0, ny: 0, nz: 0 };
    normals = prims.some((p) => p.contrast > 0 || p.gloss > 0);
    const outlinePx = view.outline ?? OUTLINE_PX;

    // Mais perto primeiro: o que já foi coberto por algo mais perto é descartado sem conta.
    const order = prims
      .map((p, i) => {
        const b = bounds(p);
        const vx = b.c[0] - ex;
        const vy = b.c[1] - ey;
        const vz = b.c[2] - ez;
        return { p, i, near: Math.hypot(vx, vy, vz) - b.r };
      })
      .sort((a, b) => a.near - b.near);

    const project = (x: number, y: number, z: number): [number, number, number] | null => {
      const vx = x - ex;
      const vy = y - ey;
      const vz = z - ez;
      const d = vx * fx + vy * fy + vz * fz;
      if (d < 0.1) return null;
      return [cx + ((vx * rx + vy * ry + vz * rz) / d) * focal, cy - ((vx * ux + vy * uy + vz * uz) / d) * focal, d];
    };
    const pts: number[] = [];
    const row: [number, number] = [0, 0];
    for (const { p, i, near } of order) {
      if (!outlinePoints(p, project, focal, pts)) continue;
      const q = prepare(p, ex, ey, ez, this.slot);
      const poly = hull(pts);
      if (poly.length < 3) continue;
      let ymin = Infinity;
      let ymax = -Infinity;
      for (const q of poly) {
        if (q[1] < ymin) ymin = q[1];
        if (q[1] > ymax) ymax = q[1];
      }
      const y0 = Math.max(0, Math.floor(ymin));
      const y1 = Math.min(h - 1, Math.ceil(ymax));
      for (let py = y0; py <= y1; py++) {
        const oy = cy - (py + 0.5);
        const bxr = fx * focal + ux * oy;
        const byr = fy * focal + uy * oy;
        const bzr = fz * focal + uz * oy;
        // Esferas: a faixa exata da linha que acerta a peça (sem testar pixel à toa).
        if (q.kind === 0) {
          if (!sphereSpan(q.v, bxr, byr, bzr, rx, ry, rz, row)) continue;
          row[0] += cx - 1.5;
          row[1] += cx + 0.5;
        } else span(poly, py + 0.5, row);
        const x0 = Math.max(0, Math.floor(row[0]));
        const x1 = Math.min(w - 1, Math.ceil(row[1]));
        if (x0 > x1) continue;
        // Um laço por tipo de peça: sem escolher o tipo a cada pixel (o mesmo laço, quatro vezes).
        const kind = q.kind;
        if (kind === 0) {
          for (let px = x0, k = py * w + x0; px <= x1; px++, k++) {
            if (depth[k]! <= near) continue;
            const ox = px + 0.5 - cx;
            let dx = bxr + rx * ox;
            let dy = byr + ry * ox;
            let dz = bzr + rz * ox;
            const l = 1 / Math.sqrt(dx * dx + dy * dy + dz * dz);
            dx *= l;
            dy *= l;
            dz *= l;
            const t = sphereT(q, dx, dy, dz, hit);
            if (t <= 0 || t >= depth[k]!) continue;
            depth[k] = t;
            id[k] = i;
            normal[k * 3] = hit.nx;
            normal[k * 3 + 1] = hit.ny;
            normal[k * 3 + 2] = hit.nz;
          }
        } else if (kind === 1) {
          for (let px = x0, k = py * w + x0; px <= x1; px++, k++) {
            if (depth[k]! <= near) continue;
            const ox = px + 0.5 - cx;
            let dx = bxr + rx * ox;
            let dy = byr + ry * ox;
            let dz = bzr + rz * ox;
            const l = 1 / Math.sqrt(dx * dx + dy * dy + dz * dz);
            dx *= l;
            dy *= l;
            dz *= l;
            const t = coneT(q, dx, dy, dz, hit);
            if (t <= 0 || t >= depth[k]!) continue;
            depth[k] = t;
            id[k] = i;
            normal[k * 3] = hit.nx;
            normal[k * 3 + 1] = hit.ny;
            normal[k * 3 + 2] = hit.nz;
          }
        } else if (kind === 2) {
          for (let px = x0, k = py * w + x0; px <= x1; px++, k++) {
            if (depth[k]! <= near) continue;
            const ox = px + 0.5 - cx;
            let dx = bxr + rx * ox;
            let dy = byr + ry * ox;
            let dz = bzr + rz * ox;
            const l = 1 / Math.sqrt(dx * dx + dy * dy + dz * dz);
            dx *= l;
            dy *= l;
            dz *= l;
            const t = cylinderT(q, dx, dy, dz, hit);
            if (t <= 0 || t >= depth[k]!) continue;
            depth[k] = t;
            id[k] = i;
            normal[k * 3] = hit.nx;
            normal[k * 3 + 1] = hit.ny;
            normal[k * 3 + 2] = hit.nz;
          }
        } else {
          for (let px = x0, k = py * w + x0; px <= x1; px++, k++) {
            if (depth[k]! <= near) continue;
            const ox = px + 0.5 - cx;
            let dx = bxr + rx * ox;
            let dy = byr + ry * ox;
            let dz = bzr + rz * ox;
            const l = 1 / Math.sqrt(dx * dx + dy * dy + dz * dz);
            dx *= l;
            dy *= l;
            dz *= l;
            const t = boxT(q, dx, dy, dz, hit);
            if (t <= 0 || t >= depth[k]!) continue;
            depth[k] = t;
            id[k] = i;
            normal[k * 3] = hit.nx;
            normal[k * 3 + 1] = hit.ny;
            normal[k * 3 + 2] = hit.nz;
          }
        }
      }
    }

    // Emendas suaves só servem para peças com luz; no desenho chapado (sem luz), nada a fazer.
    for (const p of prims) if (p.paint) for (const q of p.paint) paintBounds(q);
    const blend = prims.some((p) => p.depthTint && p.contrast > 0) ? blendTable(prims) : { near: [] as Array<number[] | undefined>, field: () => 0 };
    // Cor de cada pixel uma vez só (o que foi coberto não gasta conta) e contorno: onde a peça termina
    // contra o fundo, ou na frente de outra bem mais longe.
    for (let py = 0; py < h; py++) {
      const oy = cy - (py + 0.5);
      const bxr = fx * focal + ux * oy;
      const byr = fy * focal + uy * oy;
      const bzr = fz * focal + uz * oy;
      for (let px = 0; px < w; px++) {
        const k = py * w + px;
        const who = id[k]!;
        if (who < 0) continue;
        const ox = px + 0.5 - cx;
        let dx = bxr + rx * ox;
        let dy = byr + ry * ox;
        let dz = bzr + rz * ox;
        const l = Math.sqrt(dx * dx + dy * dy + dz * dz);
        dx /= l;
        dy /= l;
        dz /= l;
        const d = depth[k]!;
        const o = k * 4;
        const prim = prims[who]!;
        const finish = prim.paint ? paintAt(prim, ex + dx * d, ey + dy * d, ez + dz * d) : prim;
        let nx = normal[k * 3]!;
        let ny = normal[k * 3 + 1]!;
        let nz = normal[k * 3 + 2]!;
        const near = blend.near[who];
        if (near) {
          // Emendas do corpo: perto de onde duas peças se juntam (ombro e braço, coxa e quadril), a luz
          // segue a união suave das duas, e a junta vira uma curva em vez de um vinco.
          const x = ex + dx * d;
          const y = ey + dy * d;
          const z = ez + dz * d;
          for (const other of near) {
            const f = blend.field(other, x, y, z);
            if (f <= 0) continue;
            nx += f * outward.nx;
            ny += f * outward.ny;
            nz += f * outward.nz;
          }
          const nl = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
          nx /= nl;
          ny /= nl;
          nz /= nl;
        }
        let far = 0;
        if (finish.depthTint && view.far) {
          const f = view.far;
          const side = (ex + dx * d - f.origin[0]) * f.axis[0] + (ey + dy * d - f.origin[1]) * f.axis[1] + (ez + dz * d - f.origin[2]) * f.axis[2];
          const u = Math.min(1, Math.max(0, (side - FAR_GAP) / 0.03));
          far = u * u * (3 - 2 * u);
        }
        shade(finish, nx, ny, nz, dx, dy, dz, far, rgba, o);
        // Contorno de desenho em 2D: dois pixels de largura, onde a peça termina contra o fundo ou fica
        // na frente de outra bem mais longe.
        let edge = false;
        for (let step = 1; step <= outlinePx && !edge; step++) {
          // A diferença de profundidade exigida cresce com a distância: numa curva comum, dois pixels
          // adiante a profundidade muda o dobro, e isso não é borda.
          const gap = EDGE_GAP * step;
          if (px >= step) edge ||= id[k - step]! < 0 || depth[k - step]! - d > gap;
          if (px < w - step) edge ||= id[k + step]! < 0 || depth[k + step]! - d > gap;
          if (py >= step) edge ||= id[k - step * w]! < 0 || depth[k - step * w]! - d > gap;
          if (py < h - step) edge ||= id[k + step * w]! < 0 || depth[k + step * w]! - d > gap;
        }
        if (!edge) continue;
        rgba[o] = rgba[o]! * 0.42;
        rgba[o + 1] = rgba[o + 1]! * 0.42;
        rgba[o + 2] = rgba[o + 2]! * 0.42;
      }
    }
  }
}

/** Largura padrão do contorno, em pixels. */
const OUTLINE_PX = 2;
/** A partir de quanto (m) do plano do meio do corpo uma parte é "do lado de lá". */
const FAR_GAP = 0.04;
/** Tom do lado de lá (fração da cor). */
const FAR_TONE = 0.74;

/** Quanto (m) as emendas entre as peças do corpo se arredondam na luz. */
const BLEND = 0.01;
/** Direção para fora da peça vizinha no ponto (reaproveitado). */
const outward = { nx: 0, ny: 0, nz: 0 };

/**
 * Peças do corpo (esferas e cones da pele) que se tocam e, para cada uma, a distância aproximada até a
 * superfície e a direção para fora num ponto. O peso cai de 1 (encostado) a 0 (a 3 × BLEND).
 */
function blendTable(prims: readonly Prim[]) {
  const n = prims.length;
  const cx = new Float64Array(n);
  const cy = new Float64Array(n);
  const cz = new Float64Array(n);
  const cr = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const p = prims[i]!;
    if (!p.depthTint || (p.kind !== "sphere" && p.kind !== "cone")) continue;
    const b = bounds(p);
    cx[i] = b.c[0];
    cy[i] = b.c[1];
    cz[i] = b.c[2];
    cr[i] = b.r;
  }
  const reach = BLEND * 3;
  const near: Array<number[] | undefined> = new Array(n);
  for (let i = 0; i < n; i++) {
    if (cr[i] === 0) continue;
    for (let j = 0; j < n; j++) {
      if (j === i || cr[j] === 0) continue;
      const gx = cx[i]! - cx[j]!;
      const gy = cy[i]! - cy[j]!;
      const gz = cz[i]! - cz[j]!;
      const lim = cr[i]! + cr[j]! + reach;
      if (gx * gx + gy * gy + gz * gz > lim * lim) continue;
      (near[i] ??= []).push(j);
    }
  }
  /** Peso da peça `j` no ponto (0 se longe) e, em `outward`, a direção para fora dela ali. */
  const field = (j: number, x: number, y: number, z: number): number => {
    const ox = x - cx[j]!;
    const oy = y - cy[j]!;
    const oz = z - cz[j]!;
    const lim = cr[j]! + reach;
    if (ox * ox + oy * oy + oz * oz > lim * lim) return 0;
    const p = prims[j]!;
    let d: number;
    if (p.kind === "sphere") {
      const l = Math.sqrt(ox * ox + oy * oy + oz * oz) || 1;
      d = l - p.r;
      outward.nx = ox / l;
      outward.ny = oy / l;
      outward.nz = oz / l;
    } else if (p.kind === "cone") {
      const bx = p.b[0] - p.a[0];
      const by = p.b[1] - p.a[1];
      const bz = p.b[2] - p.a[2];
      const px = x - p.a[0];
      const py = y - p.a[1];
      const pz = z - p.a[2];
      const t = Math.max(0, Math.min(1, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)));
      const qx = px - bx * t;
      const qy = py - by * t;
      const qz = pz - bz * t;
      const l = Math.sqrt(qx * qx + qy * qy + qz * qz) || 1;
      d = l - (p.ra + (p.rb - p.ra) * t);
      outward.nx = qx / l;
      outward.ny = qy / l;
      outward.nz = qz / l;
    } else return 0;
    if (d >= reach) return 0;
    const u = 1 - Math.max(0, d) / reach;
    return u * u;
  };
  return { near, field };
}

/** Faixa (m) em que a pele passa para o rosa do músculo, sem borda dura. */
export const PAINT_FEATHER = 0.014;

/** Acabamento já misturado de um ponto pintado (reaproveitado: nada é alocado por pixel). */
const mixed: Finish & { color: [number, number, number]; tint: number } = { color: [0, 0, 0], gloss: 0, contrast: 0, depthTint: false, tint: 0 };

/**
 * Acabamento do ponto do corpo: a pele, passando aos poucos para o rosa claro (secundários) e para o
 * rosa forte (principal) conforme o ponto entra no volume de pintura de cada músculo. Onde os dois se
 * encontram, vale o principal.
 */
function paintAt(prim: Prim, x: number, y: number, z: number): Finish {
  let strong = 0;
  let soft = 0;
  let sf: Finish | null = null;
  let ff: Finish | null = null;
  for (const p of prim.paint!) {
    // Esfera que envolve a pintura: longe dela, nem calcula a distância exata.
    const b = p.bound!;
    const gx = x - b[0]!;
    const gy = y - b[1]!;
    const gz = z - b[2]!;
    if (gx * gx + gy * gy + gz * gz >= b[3]!) continue;
    const d = paintDistance(p, x, y, z);
    if (d >= 0) continue;
    const u = Math.min(1, -d / PAINT_FEATHER);
    const w = u * u * (3 - 2 * u);
    if (p.level >= 2) {
      if (w > strong) {
        strong = w;
        sf = p;
      }
    } else if (w > soft) {
      soft = w;
      ff = p;
    }
  }
  if (!sf && !ff) return prim;
  let r = prim.color[0];
  let g = prim.color[1];
  let b = prim.color[2];
  let gloss = prim.gloss;
  let contrast = prim.contrast;
  let tint = prim.depthTint ? 1 : 0;
  const blend = (f: Finish, a: number) => {
    r += (f.color[0] - r) * a;
    g += (f.color[1] - g) * a;
    b += (f.color[2] - b) * a;
    gloss += (f.gloss - gloss) * a;
    contrast += (f.contrast - contrast) * a;
    tint += ((f.depthTint ? 1 : 0) - tint) * a;
  };
  if (ff) blend(ff, soft * (1 - strong));
  if (sf) blend(sf, strong);
  mixed.color[0] = r;
  mixed.color[1] = g;
  mixed.color[2] = b;
  mixed.gloss = gloss;
  mixed.contrast = contrast;
  mixed.depthTint = tint > 0;
  mixed.tint = tint;
  return mixed;
}

/** Distância até a superfície do volume de pintura (negativa por dentro). Fórmula de I. Quilez. */
/** Centro e raio² da esfera que envolve a pintura, guardados nela (uma vez por quadro). */
function paintBounds(p: Paint): void {
  if (p.bound) return;
  {
    const b = new Float64Array(4);
    if (p.kind === "sphere") {
      b[0] = p.c[0];
      b[1] = p.c[1];
      b[2] = p.c[2];
      b[3] = p.r * p.r;
    } else {
      b[0] = (p.a[0] + p.b[0]) / 2;
      b[1] = (p.a[1] + p.b[1]) / 2;
      b[2] = (p.a[2] + p.b[2]) / 2;
      const r = Math.hypot(p.b[0] - p.a[0], p.b[1] - p.a[1], p.b[2] - p.a[2]) / 2 + Math.max(p.ra, p.rb);
      b[3] = r * r;
    }
    p.bound = b;
  }
}

export function paintDistance(p: Paint, x: number, y: number, z: number): number {
  if (p.kind === "sphere") return Math.hypot(x - p.c[0], y - p.c[1], z - p.c[2]) - p.r;
  const bax = p.b[0] - p.a[0];
  const bay = p.b[1] - p.a[1];
  const baz = p.b[2] - p.a[2];
  const l2 = bax * bax + bay * bay + baz * baz;
  const rr = p.ra - p.rb;
  const a2 = l2 - rr * rr;
  const il2 = 1 / l2;
  const pax = x - p.a[0];
  const pay = y - p.a[1];
  const paz = z - p.a[2];
  const yy = pax * bax + pay * bay + paz * baz;
  const zz = yy - l2;
  const qx = pax * l2 - bax * yy;
  const qy = pay * l2 - bay * yy;
  const qz = paz * l2 - baz * yy;
  const x2 = qx * qx + qy * qy + qz * qz;
  const y2 = yy * yy * l2;
  const z2 = zz * zz * l2;
  const k = Math.sign(rr) * rr * rr * x2;
  if (Math.sign(zz) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - p.rb;
  if (Math.sign(yy) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - p.ra;
  return (Math.sqrt(x2 * a2 * il2) + yy * rr) * il2 - p.ra;
}

/** Cor de um pixel: luz difusa de cima, um brilho suave e, no corpo, cinza mais claro perto da câmera. */
function shade(p: Finish, nx0: number, ny0: number, nz0: number, dx: number, dy: number, dz: number, far: number, rgba: Uint8ClampedArray, o: number) {
  if (p.contrast === 0 && p.gloss === 0) {
    // Desenho chapado: só a cor, com o tom do lado de lá.
    const tone = p.depthTint ? 1 - (1 - FAR_TONE) * far * ((p as { tint?: number }).tint ?? 1) : 1;
    rgba[o] = p.color[0] * tone;
    rgba[o + 1] = p.color[1] * tone;
    rgba[o + 2] = p.color[2] * tone;
    rgba[o + 3] = 255;
    return;
  }
  let nx = nx0;
  let ny = ny0;
  let nz = nz0;
  // Normal sempre virada para a câmera (o raio pode entrar por uma tampa vista de dentro).
  if (nx * dx + ny * dy + nz * dz > 0) {
    nx = -nx;
    ny = -ny;
    nz = -nz;
  }
  const diffuse = Math.max(0, nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2]);
  let spec = 0;
  if (p.gloss > 0) {
    // Meio-vetor entre a luz e o olho; potência 28 por multiplicações (mais rápido que Math.pow).
    let hx = LIGHT[0] - dx;
    let hy = LIGHT[1] - dy;
    let hz = LIGHT[2] - dz;
    const hl = Math.sqrt(hx * hx + hy * hy + hz * hz) || 1;
    hx /= hl;
    hy /= hl;
    hz /= hl;
    const c = Math.max(0, nx * hx + ny * hy + nz * hz);
    const c2 = c * c;
    const c4 = c2 * c2;
    const c8 = c4 * c4;
    spec = c8 * c8 * c8 * c4 * p.gloss;
  }
  // Borda (normal de lado para a câmera) um pouco mais clara: dá volume.
  const rim = Math.max(0, -(nx * dx + ny * dy + nz * dz));
  let r = p.color[0];
  let g = p.color[1];
  let b = p.color[2];
  if (p.depthTint) {
    // Desenho chapado: o braço e a perna do lado de lá do corpo levam um tom mais escuro, como numa
    // ilustração em 2D (a passagem tem 3 cm, para não serrilhar).
    const tone = 1 - (1 - FAR_TONE) * far * ((p as { tint?: number }).tint ?? 1);
    r *= tone;
    g *= tone;
    b *= tone;
  }
  const light = 1 - p.contrast * (0.5 - 0.42 * diffuse - 0.12 * rim);
  rgba[o] = r * light + 255 * spec * 0.55;
  rgba[o + 1] = g * light + 255 * spec * 0.55;
  rgba[o + 2] = b * light + 255 * spec * 0.55;
  rgba[o + 3] = 255;
}
