// Cenário do combate, gerado em código a partir de uma semente (sempre igual): céu em degradê pontilhado,
// nuvens, montanhas com lado claro e lado na sombra, pinheiros, campo com flores, estrada de terra,
// grama da frente e chão de pedras. As medidas saem das faixas (Bands), para caber em qualquer tela.
import { hex, mix, Pix, rng, bayer, type RGB } from "./pix.ts";
import { OUTLINE } from "./palette.ts";

export interface Bands {
  /** Base das montanhas (linha do horizonte). */
  horizon: number;
  /** Topo da estrada. */
  pathTop: number;
  /** Fim da estrada (começa a grama da frente). */
  pathBottom: number;
  /** Começo do chão de pedras. */
  soilTop: number;
}

const SKY = ["#3c70b8", "#4884c6", "#5898d2", "#6cacdc", "#86c2e6", "#a4d6ee", "#c2e6f2"].map(hex);
const CLOUD = { top: hex("#ffffff"), body: hex("#eef7fb"), mid: hex("#cfe5f2"), under: hex("#a6cde6"), deep: hex("#86b6da") };
const MOUNT_FAR = { lit: hex("#9cbfdc"), mid: hex("#86acd0"), dark: hex("#7096c0"), rim: hex("#c4dcee") };
const MOUNT_NEAR = { lit: hex("#7aa6cc"), mid: hex("#6890bc"), dark: hex("#557aa8"), rim: hex("#a8c8e4") };
const PINE = ["#12322a", "#1a4a32", "#25633c", "#367e46", "#4f9c52", "#78bc64"].map(hex);
const PINE_FAR = ["#2c5a5c", "#356a68", "#417c74", "#5a9484"].map(hex);
const GRASS = ["#245c28", "#347a2e", "#4a9636", "#62ae40", "#86c84e", "#ace264"].map(hex);
const SAND = ["#8a5e2e", "#b47e40", "#d4a45c", "#e6be78", "#f2d698"].map(hex);
const SOIL = ["#2e1a10", "#4a2a18", "#6a3e24", "#87542e", "#a26a3a"].map(hex);
const TRUNK = ["#2e1a10", "#4c2c18", "#6e4224", "#8e5a32"].map(hex);
const FLOWERS = ["#ffffff", "#ffe25a", "#ff8fb4", "#c9a8ff"].map(hex);
const ROCK = ["#3a3a46", "#5a5a68", "#7c7c8a", "#a4a4b0"].map(hex);

/** Desenha o cenário inteiro (sem personagens) num quadro W × H. */
export function drawLandscape(p: Pix, b: Bands, seed = 7): void {
  const r = rng(seed);
  sky(p, b);
  stars(p, b, r);
  clouds(p, b, r);
  mountains(p, b, b.horizon - Math.round(b.horizon * 0.46), MOUNT_FAR, rng(seed + 1), 0.55);
  mountains(p, b, b.horizon - Math.round(b.horizon * 0.3), MOUNT_NEAR, rng(seed + 2), 0.8);
  farForest(p, b, rng(seed + 3));
  meadow(p, b, rng(seed + 4));
  pines(p, b, rng(seed + 5));
  path(p, b, rng(seed + 6));
  foreground(p, b, rng(seed + 7));
  soil(p, b, rng(seed + 8));
}

function sky(p: Pix, b: Bands): void {
  for (let y = 0; y < b.horizon + 4; y++) {
    const t = Math.min(1, y / (b.horizon + 2)) * (SKY.length - 1);
    const i = Math.floor(t);
    for (let x = 0; x < p.w; x++) p.set(x, y, SKY[Math.min(SKY.length - 1, t - i > bayer(x, y) ? i + 1 : i)]!);
  }
}

function stars(p: Pix, b: Bands, r: () => number): void {
  const n = Math.max(3, Math.round(p.w / 40));
  for (let i = 0; i < n; i++) {
    const x = 4 + Math.floor(r() * (p.w - 8));
    const y = 3 + Math.floor(r() * b.horizon * 0.35);
    p.set(x, y, 0xffffff);
    if (r() > 0.4) {
      p.set(x - 1, y, 0xd8eefa);
      p.set(x + 1, y, 0xd8eefa);
      p.set(x, y - 1, 0xd8eefa);
      p.set(x, y + 1, 0xd8eefa);
    }
  }
}

/** Nuvem fofa: círculos sobre uma base reta; topo branco, barriga azulada. */
function cloud(p: Pix, cx: number, base: number, width: number, r: () => number): void {
  const blobs: Array<[number, number, number]> = [];
  const n = 3 + Math.floor(width / 14);
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0.5 : i / (n - 1);
    const rad = Math.round((4 + Math.sin(t * Math.PI) * width * 0.16) * (0.75 + r() * 0.45));
    blobs.push([Math.round(cx - width / 2 + t * width), base - Math.round(rad * 0.55), rad]);
  }
  const inside = (x: number, y: number) => y <= base && blobs.some(([bx, by, br]) => (x - bx) ** 2 + (y - by) ** 2 <= br * br);
  const top = Math.min(...blobs.map(([, by, br]) => by - br));
  for (let y = top; y <= base; y++) {
    for (let x = Math.round(cx - width / 2 - 14); x <= Math.round(cx + width / 2 + 14); x++) {
      if (!inside(x, y)) continue;
      const fromBase = base - y;
      let c = CLOUD.body;
      if (fromBase <= 0) c = CLOUD.deep;
      else if (fromBase <= 1) c = CLOUD.under;
      else if (fromBase <= 3) c = bayer(x, y) < 0.5 ? CLOUD.mid : CLOUD.under;
      else if (!inside(x, y - 1) || !inside(x - 1, y - 1)) c = CLOUD.top;
      else if (!inside(x + 2, y + 1) && fromBase < 6) c = CLOUD.mid;
      p.set(x, y, c);
    }
  }
}

function clouds(p: Pix, b: Bands, r: () => number): void {
  const n = Math.max(2, Math.round(p.w / 70));
  for (let i = 0; i < n; i++) {
    const w = 26 + r() * 34;
    const cx = ((i + 0.3 + r() * 0.5) / n) * p.w;
    const base = Math.round(b.horizon * (0.16 + r() * 0.22));
    cloud(p, cx, base, w, r);
  }
  // Uma nuvem baixa, quase no horizonte, atrás das montanhas.
  cloud(p, p.w * (0.2 + r() * 0.6), Math.round(b.horizon * 0.62), 30 + r() * 20, r);
}

/** Serra: picos com o lado esquerdo iluminado e o direito na sombra; névoa perto da base. */
function mountains(p: Pix, b: Bands, top: number, c: { lit: RGB; mid: RGB; dark: RGB; rim: RGB }, r: () => number, haze: number): void {
  const peaks: Array<{ x: number; y: number }> = [];
  const n = Math.max(2, Math.round(p.w / 55));
  for (let i = 0; i < n + 1; i++) peaks.push({ x: Math.round(((i + r() * 0.6 - 0.1) / n) * p.w), y: Math.round(top + r() * (b.horizon - top) * 0.45) });
  const ridge = new Array<number>(p.w).fill(b.horizon);
  const nearest = new Array<number>(p.w).fill(0);
  for (let x = 0; x < p.w; x++) {
    let best = b.horizon;
    peaks.forEach((pk, i) => {
      const slope = 0.9 + ((i * 37) % 5) * 0.12;
      const y = pk.y + Math.abs(x - pk.x) * slope;
      if (y < best) {
        best = y;
        nearest[x] = i;
      }
    });
    ridge[x] = Math.round(best + (r() < 0.25 ? 1 : 0));
  }
  const sky = SKY[SKY.length - 1]!;
  for (let x = 0; x < p.w; x++) {
    const pk = peaks[nearest[x]!]!;
    for (let y = ridge[x]!; y < b.horizon + 2; y++) {
      const crease = pk.x + (y - pk.y) * 0.32 + ((y * 7 + pk.x) % 3) - 1;
      let col = x < crease ? c.lit : x < crease + 2 ? c.mid : c.dark;
      if (y === ridge[x] && x < crease) col = c.rim;
      const depth = (y - top) / Math.max(1, b.horizon - top);
      const fog = Math.max(0, depth - 0.55) * haze;
      if (fog > 0) col = mix(col, sky, Math.min(0.7, fog * (bayer(x, y) < 0.5 ? 1.15 : 0.85)));
      p.set(x, y, col);
    }
  }
}

/** Fileira de pinheirinhos azulados no horizonte. */
function farForest(p: Pix, b: Bands, r: () => number): void {
  for (let x = -4; x < p.w + 4; x += 3 + Math.floor(r() * 3)) {
    const h = 5 + Math.floor(r() * 7);
    const base = b.horizon + 2;
    for (let i = 0; i < h; i++) {
      const half = Math.floor((i / h) * 3) + (i > h - 2 ? 0 : 0);
      for (let dx = -half; dx <= half; dx++) p.set(x + dx, base - h + i, dx < 0 ? PINE_FAR[2]! : dx === 0 ? PINE_FAR[1]! : PINE_FAR[0]!);
    }
  }
  for (let x = 0; x < p.w; x++) for (let y = b.horizon + 2; y < b.horizon + 4; y++) p.set(x, y, PINE_FAR[1]!);
}

function meadow(p: Pix, b: Bands, r: () => number): void {
  const top = b.horizon + 3;
  for (let y = top; y < b.pathTop + 2; y++) {
    const t = (y - top) / Math.max(1, b.pathTop - top);
    for (let x = 0; x < p.w; x++) {
      // Longe mais claro e amarelado; perto mais verde.
      let c = t < 0.15 ? (bayer(x, y) < 0.5 ? GRASS[4]! : GRASS[3]!) : GRASS[3]!;
      if (t > 0.5 && bayer(x, y) < (t - 0.5) * 0.6) c = GRASS[2]!;
      p.set(x, y, c);
    }
  }
  // Manchas claras e tufos.
  for (let i = 0; i < (p.w * (b.pathTop - top)) / 40; i++) {
    const x = Math.floor(r() * p.w);
    const y = top + 2 + Math.floor(r() * (b.pathTop - top - 2));
    tuft(p, x, y, r() < 0.5 ? GRASS[2]! : GRASS[5]!, 1 + Math.floor(r() * 2));
  }
  for (let i = 0; i < p.w / 7; i++) {
    const x = Math.floor(r() * p.w);
    const y = top + 4 + Math.floor(r() * (b.pathTop - top - 4));
    flower(p, x, y, FLOWERS[Math.floor(r() * FLOWERS.length)]!);
  }
}

function tuft(p: Pix, x: number, y: number, c: RGB, h: number): void {
  for (let i = 0; i < h; i++) {
    p.set(x - 1, y - i, c);
    p.set(x + 1, y - i, c);
  }
  p.set(x, y - h, c);
}

function flower(p: Pix, x: number, y: number, c: RGB): void {
  p.set(x, y + 1, GRASS[1]!);
  p.set(x - 1, y, c);
  p.set(x + 1, y, c);
  p.set(x, y - 1, c);
  p.set(x, y, 0xffe25a);
}

/** Pinheiro alto: tronco com raízes, copa em andares com luz à esquerda e sombra embaixo de cada andar. */
export function pine(p: Pix, cx: number, base: number, height: number, r: () => number, far = false): void {
  const pal = far ? [PINE_FAR[0]!, PINE_FAR[0]!, PINE_FAR[1]!, PINE_FAR[2]!, PINE_FAR[3]!, PINE_FAR[3]!] : PINE;
  const trunkH = Math.max(4, Math.round(height * 0.16));
  const tw = height > 40 ? 4 : 3;
  // Tronco e raízes.
  for (let y = base - trunkH - 4; y <= base; y++) {
    for (let dx = 0; dx < tw; dx++) {
      const x = cx - (tw >> 1) + dx;
      p.set(x, y, far ? pal[0]! : dx === 0 ? TRUNK[3]! : dx === tw - 1 ? TRUNK[1]! : TRUNK[2]!);
    }
  }
  if (!far) {
    p.set(cx - (tw >> 1) - 1, base, TRUNK[2]!);
    p.set(cx - (tw >> 1) + tw, base, TRUNK[1]!);
    p.set(cx - (tw >> 1) - 2, base, TRUNK[1]!);
    for (let dx = -3; dx <= 3; dx++) p.set(cx + dx, base + 1, GRASS[1]!);
  }
  // Copa: andares em triângulo com pontas de agulha nas bordas e caídas nas pontas de baixo.
  const crownTop = base - height;
  const crownBottom = base - trunkH;
  const tiers = Math.max(3, Math.round(height / 13));
  const tierH = (crownBottom - crownTop) / tiers;
  for (let t = 0; t < tiers; t++) {
    const y0 = Math.round(crownTop + t * tierH * 0.85);
    const y1 = Math.round(crownTop + (t + 1) * tierH + 1);
    const maxHalf = Math.round(2 + ((t + 1) / tiers) * height * 0.27);
    for (let y = y0; y <= y1; y++) {
      const k = (y - y0) / Math.max(1, y1 - y0);
      let half = Math.round(1 + k * maxHalf);
      if ((y + t) % 2 === 0 && k > 0.2) half += 1;
      const droop = y === y1 ? 1 : 0;
      for (let dx = -half; dx <= half; dx++) {
        if (droop && Math.abs(dx) < half - 2 && (dx + t) % 3 !== 0) continue;
        const side = dx / Math.max(1, half);
        let i = side < -0.5 ? 4 : side < -0.05 ? 3 : side < 0.5 ? 2 : 1;
        if (k > 0.75) i -= side > -0.3 ? 2 : 1;
        if (k > 0.2 && k < 0.6 && side < -0.55 && side > -0.95) i = 5;
        if (Math.abs(dx) === half) i = side < 0 ? Math.min(i, 3) : 0;
        p.set(cx + dx, y, pal[Math.max(0, Math.min(pal.length - 1, i))]!);
      }
    }
  }
  p.set(cx, crownTop - 1, pal[4]!);
  // Contorno escuro de leve à direita e embaixo.
  if (!far) {
    for (let y = crownTop - 1; y <= crownBottom + 2; y++) {
      for (let x = cx - height; x <= cx + height; x++) {
        if (p.get(x, y) !== -1 && isPine(p.get(x, y)) && !isPine(p.get(x + 1, y))) p.set(x + 1, y, mix(pal[0]!, OUTLINE, 0.4), 0.85);
      }
    }
  }
}

function isPine(c: RGB): boolean {
  return PINE.includes(c);
}

function pines(p: Pix, b: Bands, r: () => number): void {
  const top = b.horizon + 3;
  // Atrás: menores e azulados.
  for (let x = 6 + r() * 10; x < p.w; x += 18 + r() * 22) pine(p, Math.round(x), top + 6 + Math.floor(r() * 4), 22 + Math.floor(r() * 12), r, true);
  // Meia distância: alguns médios.
  for (let x = 20 + r() * 20; x < p.w; x += 45 + r() * 40) pine(p, Math.round(x), Math.round(top + (b.pathTop - top) * 0.35), Math.round((b.pathTop - b.horizon) * 0.7 + 12 + r() * 10), r);
  // Na frente: poucos e altos, espalhados.
  const n = Math.max(2, Math.round(p.w / 62));
  for (let i = 0; i < n; i++) {
    const slot = (i + 0.25 + r() * 0.5) / n;
    const x = Math.round(slot * p.w);
    const base = Math.round(top + (b.pathTop - top) * (0.62 + r() * 0.22));
    const h = Math.round((b.pathTop - b.horizon) * 1.05 + 26 + r() * 26);
    pine(p, x, base, h, r);
  }
  // Cogumelos e pedrinhas no campo, perto da estrada.
  for (let i = 0; i < Math.max(2, p.w / 60); i++) mushroom(p, Math.floor(r() * p.w), b.pathTop - 3 - Math.floor(r() * 6));
  for (let i = 0; i < Math.max(1, p.w / 90); i++) rock(p, Math.floor(r() * p.w), b.pathTop - 2, 3 + Math.floor(r() * 3));
}

export function mushroom(p: Pix, x: number, y: number): void {
  const cap = ["#7a1420", "#c42c34", "#ee4c4c"].map(hex);
  p.set(x, y + 1, 0xefe6c8);
  p.set(x, y + 2, 0xd4c69c);
  for (let dx = -2; dx <= 2; dx++) p.set(x + dx, y, dx < 0 ? cap[2]! : cap[1]!);
  for (let dx = -1; dx <= 1; dx++) p.set(x + dx, y - 1, dx < 0 ? cap[2]! : cap[1]!);
  p.set(x - 1, y - 1, 0xffffff);
  p.set(x + 1, y, 0xffffff);
  p.set(x + 2, y, cap[0]!);
}

export function rock(p: Pix, x: number, y: number, size: number): void {
  // Pedra arredondada: meia elipse com luz em cima à esquerda e musgo no topo.
  const rx = size + 1;
  const ry = size;
  for (let dy = -ry; dy <= 0; dy++) {
    for (let dx = -rx; dx <= rx; dx++) {
      const d = (dx * dx) / (rx * rx) + (dy * dy) / (ry * ry);
      if (d > 1) continue;
      let c = ROCK[1]!;
      if (d > 0.75) c = dx < 0 && dy < -ry / 3 ? ROCK[2]! : ROCK[0]!;
      else if (dx < 0 && dy < -ry / 2) c = ROCK[3]!;
      else if (dx < rx / 3 && dy < -ry / 4) c = ROCK[2]!;
      p.set(x + dx, y + dy, c);
    }
  }
  p.set(x - 1, y - ry, GRASS[4]!);
  p.set(x, y - ry, GRASS[3]!);
}

/** Estrada de terra batida, com pedrinhas, rastros e a grama do campo caindo por cima da borda. */
function path(p: Pix, b: Bands, r: () => number): void {
  for (let y = b.pathTop; y < b.pathBottom + 2; y++) {
    for (let x = 0; x < p.w; x++) {
      let c = SAND[2]!;
      const n = Math.sin(x * 0.21 + y * 0.9) + Math.sin(x * 0.07 - y * 0.4);
      if (n > 1.2 && bayer(x, y) < 0.5) c = SAND[3]!;
      if (n < -1.3 && bayer(x, y) < 0.5) c = SAND[1]!;
      p.set(x, y, c);
    }
  }
  // Sombra sob a grama de cima.
  for (let x = 0; x < p.w; x++) {
    p.set(x, b.pathTop, SAND[1]!);
    if (bayer(x, b.pathTop + 1) < 0.5) p.set(x, b.pathTop + 1, SAND[1]!);
  }
  // Pedrinhas e pontinhos.
  for (let i = 0; i < (p.w * (b.pathBottom - b.pathTop)) / 30; i++) {
    const x = Math.floor(r() * p.w);
    const y = b.pathTop + 3 + Math.floor(r() * (b.pathBottom - b.pathTop - 4));
    if (r() < 0.3) {
      p.set(x, y, SAND[4]!);
      p.set(x + 1, y, SAND[3]!);
      p.set(x, y + 1, SAND[1]!);
      p.set(x + 1, y + 1, SAND[0]!);
    } else p.set(x, y, r() < 0.5 ? SAND[1]! : SAND[3]!);
  }
  // Franja de grama caindo na estrada.
  for (let x = 0; x < p.w; x++) {
    const len = (x * 7 + (x >> 2)) % 5 === 0 ? 2 : (x % 3 === 0 ? 1 : 0);
    for (let i = 0; i < len; i++) p.set(x, b.pathTop + i, i === len - 1 ? GRASS[1]! : GRASS[2]!);
  }
}

function foreground(p: Pix, b: Bands, r: () => number): void {
  for (let y = b.pathBottom; y < b.soilTop + 1; y++) {
    for (let x = 0; x < p.w; x++) {
      const t = (y - b.pathBottom) / Math.max(1, b.soilTop - b.pathBottom);
      p.set(x, y, t < 0.2 ? GRASS[4]! : t > 0.8 && bayer(x, y) < 0.5 ? GRASS[2]! : GRASS[3]!);
    }
  }
  // Borda de cima recortada, invadindo a estrada.
  for (let x = 0; x < p.w; x++) {
    const up = (x * 5 + (x >> 3)) % 4 === 0 ? 2 : (x * 3) % 5 === 0 ? 1 : 0;
    for (let i = 1; i <= up; i++) p.set(x, b.pathBottom - i, GRASS[4]!);
    p.set(x, b.pathBottom - up - 1, GRASS[5]!, 0.6);
  }
  // Moitas altas, pedras, cogumelos e flores.
  for (let x = 2 + r() * 10; x < p.w; x += 10 + r() * 24) grassBush(p, Math.round(x), b.soilTop - 1, 4 + Math.floor(r() * 5), r);
  for (let i = 0; i < Math.max(1, p.w / 70); i++) rock(p, Math.floor(r() * p.w), b.soilTop - 2, 4 + Math.floor(r() * 3));
  for (let i = 0; i < Math.max(1, p.w / 80); i++) mushroom(p, Math.floor(r() * p.w), b.soilTop - 5);
  for (let i = 0; i < p.w / 12; i++) flower(p, Math.floor(r() * p.w), b.pathBottom + 2 + Math.floor(r() * Math.max(1, b.soilTop - b.pathBottom - 5)), FLOWERS[Math.floor(r() * FLOWERS.length)]!);
}

function grassBush(p: Pix, x: number, base: number, h: number, r: () => number): void {
  for (let blade = -3; blade <= 3; blade++) {
    const bh = h - Math.abs(blade) - Math.floor(r() * 2);
    const lean = blade < 0 ? -1 : blade > 0 ? 1 : 0;
    for (let i = 0; i < bh; i++) {
      const bx = x + blade + Math.round((lean * i * i) / (bh * 2));
      p.set(bx, base - i, i > bh - 2 ? GRASS[5]! : blade < 0 ? GRASS[4]! : GRASS[2]!);
    }
  }
}

/** Chão de pedras (paralelepípedos irregulares) com a grama pingando por cima. */
function soil(p: Pix, b: Bands, r: () => number): void {
  const top = b.soilTop;
  for (let y = top; y < p.h; y++) for (let x = 0; x < p.w; x++) p.set(x, y, SOIL[0]!);
  const rowH = 7;
  for (let row = 0, y = top + 1; y < p.h; row++, y += rowH) {
    let x = -Math.floor(r() * 8);
    while (x < p.w) {
      const w = 6 + Math.floor(r() * 9);
      const dy = Math.floor(r() * 2);
      stone(p, x + 1, y + dy, w - 1, rowH - 1 - dy + Math.floor(r() * 2), r() < 0.2);
      x += w;
    }
  }
  // Grama pingando.
  for (let x = 0; x < p.w; x++) {
    p.set(x, top, GRASS[1]!);
    const drip = (x * 11 + (x >> 1)) % 7 === 0 ? 3 : (x * 3) % 4 === 0 ? 1 : 0;
    for (let i = 1; i <= drip; i++) p.set(x, top + i, i === drip ? GRASS[1]! : GRASS[2]!);
  }
}

function stone(p: Pix, x: number, y: number, w: number, h: number, dark: boolean): void {
  const pal = dark ? [SOIL[0]!, SOIL[1]!, SOIL[1]!, SOIL[2]!, SOIL[3]!] : SOIL;
  for (let dy = 0; dy < h; dy++) {
    for (let dx = 0; dx < w; dx++) {
      const corner = (dx === 0 || dx === w - 1) && (dy === 0 || dy === h - 1);
      if (corner) continue;
      let c = pal[2]!;
      if (dy === 0 || dx === 0) c = pal[3]!;
      if ((dy === 0 && dx === 1) || (dy === 1 && dx === 0)) c = pal[4]!;
      if (dy === h - 1 || dx === w - 1) c = pal[1]!;
      if (dy > 0 && dy < h - 1 && dx > 1 && dx < w - 2 && bayer(x + dx, y + dy) < 0.12) c = pal[1]!;
      p.set(x + dx, y + dy, c);
    }
  }
}

/** Sombra oval no chão, embaixo de um personagem. */
export function groundShadow(p: Pix, cx: number, y: number, half: number): void {
  for (let dx = -half; dx <= half; dx++) {
    p.set(cx + dx, y, SAND[0]!, 0.55);
    if (Math.abs(dx) < half - 1) p.set(cx + dx, y + 1, SAND[0]!, 0.35);
  }
}

export const LANDSCAPE_COLORS = { GRASS, SAND, SOIL, PINE, SKY, ROCK, TRUNK };
