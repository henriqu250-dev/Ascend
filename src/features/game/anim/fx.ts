// Efeitos de combate do Jogo (Etapa 1 de animação, 16/12/2026). Desenhados em código, só com as cores da paleta do
// ASCEND, em pixels lógicos do palco (1 pixel do efeito = `factor` pixels do aparelho), sempre em posição inteira.
// Nenhum efeito muda a aparência de um personagem: os fragmentos de um monstro derrotado são os pixels da própria
// imagem dele, em blocos, voando e caindo.
import { C } from "../pixel/official.ts";
import { Pix, type RGB } from "../pixel/pix.ts";
import { between, seeded, type Rand } from "./rand.ts";

const css = (c: RGB) => `#${c.toString(16).padStart(6, "0")}`;

/** Onde e como desenhar: contexto, pixels do aparelho por pixel lógico e o deslocamento da câmera. */
export interface View {
  ctx: CanvasRenderingContext2D;
  factor: number;
  ox: number;
  oy: number;
}

export interface Effect {
  /** Instante (tempo do jogo) em que começou. */
  readonly start: number;
  /** Quantas partículas desenha (para o limite total). */
  readonly weight: number;
  done(t: number): boolean;
  draw(v: View, t: number): void;
}

/** Pinta um quadrado de `n` pixels lógicos em (x, y) lógicos. */
function dot(v: View, x: number, y: number, c: RGB, n = 1, alpha = 1): void {
  v.ctx.globalAlpha = alpha;
  v.ctx.fillStyle = css(c);
  v.ctx.fillRect(Math.round(x) * v.factor + v.ox, Math.round(y) * v.factor + v.oy, n * v.factor, n * v.factor);
  v.ctx.globalAlpha = 1;
}

// ---------- corte azul ----------

const SLASH_FRAMES = 6;
const SLASH_MS = [34, 34, 34, 50, 60, 70];
/** Quadro do corte em que o golpe acerta (o arco passa pelo meio do alvo). */
export const SLASH_IMPACT_FRAME = 2;
const slashCache = new Map<string, Pix[]>();

/**
 * Quadros do corte: um crescente que varre de cima para baixo pela frente, com a ponta clara (branco, céu claro) e o
 * rastro escurecendo (céu, azul), afinando no fim. `dir` 1 = golpe da esquerda para a direita.
 */
export function slashFrames(radius: number, dir: 1 | -1): Pix[] {
  const key = `${radius}:${dir}`;
  const hit = slashCache.get(key);
  if (hit) return hit;
  const size = radius * 2 + 7;
  const c0 = Math.floor(size / 2);
  const from = -2.2;
  const to = 1.0;
  const frames: Pix[] = [];
  for (let k = 0; k < SLASH_FRAMES; k++) {
    const p = new Pix(size, size);
    const head = from + (to - from) * Math.min(1, (k + 1) / 3);
    const tail = from + (to - from) * Math.max(0, (k - 1) / 4);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const dx = (x - c0) * dir;
        const dy = y - c0;
        const r = Math.hypot(dx, dy);
        const th = Math.atan2(dy, dx);
        if (th < tail || th > head) continue;
        const along = (th - tail) / Math.max(0.001, head - tail); // 0 no rastro, 1 na ponta
        const span = (th - from) / (to - from);
        const thick = Math.max(1, Math.round(radius * 0.42 * Math.sin(Math.PI * Math.min(1, Math.max(0, span))) * (k >= 4 ? 0.6 : 1)));
        if (r > radius || r < radius - thick) continue;
        const edge = r >= radius - 1;
        const c = along > 0.82 ? C.white : along > 0.55 ? (edge ? C.white : C.sky4) : along > 0.25 ? (edge ? C.sky4 : C.sky3) : edge ? C.sky3 : C.sky2;
        p.set(x, y, k >= 5 && along < 0.5 ? C.sky1 : c);
      }
    }
    frames.push(p);
  }
  slashCache.set(key, frames);
  return frames;
}

/** Tempo (ms) até o quadro de impacto. */
export const slashImpactDelay = () => SLASH_MS.slice(0, SLASH_IMPACT_FRAME).reduce((a, b) => a + b, 0);

export class SlashFx implements Effect {
  readonly weight = 1;
  readonly frames: Pix[];
  readonly start: number;
  readonly x: number;
  readonly y: number;
  readonly dir: 1 | -1;
  private readonly drawPixAt: (v: View, p: Pix, x: number, y: number) => void;
  constructor(
    start: number,
    x: number,
    y: number,
    radius: number,
    dir: 1 | -1,
    drawPixAt: (v: View, p: Pix, x: number, y: number) => void,
  ) {
    this.start = start;
    this.x = x;
    this.y = y;
    this.dir = dir;
    this.drawPixAt = drawPixAt;
    this.frames = slashFrames(radius, dir);
  }
  private frameAt(t: number): number {
    let local = t - this.start;
    for (let i = 0; i < SLASH_MS.length; i++) {
      if (local < SLASH_MS[i]!) return i;
      local -= SLASH_MS[i]!;
    }
    return -1;
  }
  done(t: number): boolean {
    return this.frameAt(t) < 0 && t >= this.start;
  }
  draw(v: View, t: number): void {
    if (t < this.start) return;
    const f = this.frameAt(t);
    if (f < 0) return;
    const p = this.frames[f]!;
    this.drawPixAt(v, p, this.x - Math.floor(p.w / 2), this.y - Math.floor(p.h / 2));
  }
}

// ---------- faíscas e estrela de impacto ----------

interface Spark {
  vx: number;
  vy: number;
  life: number;
}

export class SparkFx implements Effect {
  private readonly sparks: Spark[];
  readonly weight: number;
  readonly start: number;
  readonly x: number;
  readonly y: number;
  private readonly palette: readonly RGB[];
  constructor(
    start: number,
    x: number,
    y: number,
    dir: 1 | -1,
    seed: number,
    palette: readonly RGB[] = [C.white, C.gold4, C.gold3, C.gold2, C.red2],
    count = 8,
  ) {
    this.start = start;
    this.x = x;
    this.y = y;
    this.palette = palette;
    const r = seeded(seed);
    this.sparks = Array.from({ length: count }, () => {
      const a = between(r, -1.35, 0.6);
      const sp = between(r, 55, 130);
      return { vx: Math.cos(a) * sp * dir, vy: Math.sin(a) * sp - 25, life: between(r, 280, 480) };
    });
    this.weight = count + 1;
  }
  done(t: number): boolean {
    return t - this.start > 500;
  }
  draw(v: View, t: number): void {
    const local = t - this.start;
    if (local < 0) return;
    // estrela do impacto: cruz branca que encolhe em 3 passos
    if (local < 110) {
      const arm = local < 40 ? 3 : local < 75 ? 2 : 1;
      const c = local < 40 ? C.white : C.sky4;
      for (let i = -arm; i <= arm; i++) {
        dot(v, this.x + i, this.y, c);
        dot(v, this.x, this.y + i, c);
      }
    }
    for (const s of this.sparks) {
      if (local > s.life) continue;
      const k = local / 1000;
      const x = this.x + s.vx * k;
      const y = this.y + s.vy * k + 260 * k * k;
      const step = Math.min(this.palette.length - 1, Math.floor((local / s.life) * this.palette.length));
      dot(v, x, y, this.palette[step]!);
    }
  }
}

// ---------- número de dano ----------

export class FloatTextFx implements Effect {
  readonly weight = 1;
  readonly start: number;
  readonly x: number;
  readonly y: number;
  readonly pix: Pix;
  private readonly drawPixAt: (v: View, p: Pix, x: number, y: number, alpha?: number) => void;
  readonly duration: number;
  constructor(
    start: number,
    x: number,
    y: number,
    pix: Pix,
    drawPixAt: (v: View, p: Pix, x: number, y: number, alpha?: number) => void,
    duration = 1100,
  ) {
    this.start = start;
    this.x = x;
    this.y = y;
    this.pix = pix;
    this.drawPixAt = drawPixAt;
    this.duration = duration;
  }
  done(t: number): boolean {
    return t - this.start > this.duration;
  }
  draw(v: View, t: number): void {
    const local = t - this.start;
    if (local < 0 || local > this.duration) return;
    const rise = 1 - (1 - Math.min(1, local / 500)) ** 3; // sobe rápido e desacelera
    const alpha = local > this.duration - 300 ? (this.duration - local) / 300 : 1;
    this.drawPixAt(v, this.pix, Math.round(this.x - this.pix.w / 2), Math.round(this.y - 14 * rise), alpha);
  }
}

// ---------- fragmentação em pixels ----------

/** Onde a imagem do monstro estava, em pixels do aparelho, e a escala inteira usada. */
export interface SpritePlace {
  img: CanvasImageSource;
  /** Recorte da imagem (quadro). */
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  /** Canto em cima à esquerda na tela (pixels do aparelho) e pixels do aparelho por pixel da imagem. */
  left: number;
  top: number;
  k: number;
  /** Linha do chão (pixels do aparelho). */
  ground: number;
}

interface Piece {
  sx: number;
  sy: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  delay: number;
  out: number;
  depth: number;
}

/** Tamanho do bloco (pixels da imagem) para no máximo ~400 pedaços. */
export function blockSize(w: number, h: number): number {
  return Math.max(3, Math.ceil(Math.sqrt((w * h) / 400)));
}

/**
 * Quais blocos da imagem têm pixel visível. `alpha(x, y)` lê a transparência da imagem (0–255) no recorte.
 * Devolve as posições (no recorte) dos blocos.
 */
export function opaqueBlocks(sw: number, sh: number, b: number, alpha: (x: number, y: number) => number): { bx: number; by: number }[] {
  const out: { bx: number; by: number }[] = [];
  for (let by = 0; by < sh; by += b) {
    for (let bx = 0; bx < sw; bx += b) {
      let any = false;
      for (let y = by; y < Math.min(sh, by + b) && !any; y++) for (let x = bx; x < Math.min(sw, bx + b) && !any; x++) any = alpha(x, y) > 0;
      if (any) out.push({ bx, by });
    }
  }
  return out;
}

/**
 * O monstro se desfaz: cada bloco da imagem voa para longe do golpe, cai até o chão, escorrega um pouco e some
 * piscando, cada um no seu tempo. Ao contrário (`assemble`), os blocos vêm de longe e montam o monstro (surgir).
 */
export class FragmentFx implements Effect {
  readonly weight: number;
  private readonly pieces: Piece[];
  readonly b: number;
  readonly start: number;
  readonly place: SpritePlace;
  readonly assemble: boolean;
  readonly duration: number;
  constructor(
    start: number,
    place: SpritePlace,
    blocks: { bx: number; by: number }[],
    hitX: number,
    seed: number,
    assemble: boolean = false,
    duration: number = assemble ? 520 : 1150,
  ) {
    this.start = start;
    this.place = place;
    this.assemble = assemble;
    this.duration = duration;
    const r: Rand = seeded(seed);
    this.b = blockSize(place.sw, place.sh);
    const { left, top, k } = place;
    const cx = left + (place.sw * k) / 2;
    this.pieces = blocks.map(({ bx, by }) => {
      const x = left + bx * k;
      const y = top + by * k;
      const away = x + (this.b * k) / 2 - (assemble ? cx : hitX);
      const dirx = Math.sign(away) || (r() < 0.5 ? -1 : 1);
      return {
        sx: place.sx + bx,
        sy: place.sy + by,
        x,
        y,
        vx: dirx * between(r, 30, 190) * (k / 2) + (assemble ? 0 : 60 * (k / 2)),
        vy: -between(r, 90, 260) * (k / 2),
        delay: assemble ? (1 - by / place.sh) * 160 + between(r, 0, 90) : between(r, 0, 60),
        out: between(r, 520, 1050),
        depth: between(r, 0, 10) * (k / 2),
      };
    });
    this.weight = this.pieces.length;
  }

  done(t: number): boolean {
    return t - this.start > this.duration;
  }

  /** Posição de um pedaço `local` ms depois do começo (em pixels do aparelho). */
  private pos(p: Piece, local: number): { x: number; y: number; visible: boolean } {
    const g = 900 * (this.place.k / 2);
    if (this.assemble) {
      // sobe do chão, espalhado para os lados, e encaixa no lugar, desacelerando
      const u = Math.min(1, Math.max(0, (local - p.delay) / 300));
      const e = 1 - (1 - u) ** 3;
      const x0 = p.x + p.vx * 0.35;
      const y0 = this.place.ground - p.depth * 0.5 - this.b * this.place.k;
      return { x: x0 + (p.x - x0) * e, y: y0 + (p.y - y0) * e, visible: local >= p.delay };
    }
    const tt = Math.max(0, local - p.delay) / 1000;
    let x = p.x + p.vx * tt;
    let y = p.y + p.vy * tt + 0.5 * g * tt * tt;
    const floor = this.place.ground + p.depth - this.b * this.place.k;
    if (y > floor) {
      // bateu no chão: fica, escorregando um pouco
      const tHit = (-p.vy + Math.sqrt(Math.max(0, p.vy * p.vy + 2 * g * (floor - p.y)))) / g;
      const slide = Math.max(0, tt - tHit);
      x = p.x + p.vx * tHit + p.vx * 0.25 * Math.min(slide, 0.25);
      y = floor;
    }
    const blinkStart = p.out - 160;
    const visible = local < blinkStart || (local < p.out && Math.floor((local - blinkStart) / 40) % 2 === 0);
    return { x, y, visible };
  }

  draw(v: View, t: number): void {
    const local = t - this.start;
    if (local < 0 || local > this.duration) return;
    const { img, k } = this.place;
    const s = this.b * k;
    for (const p of this.pieces) {
      const q = this.pos(p, local);
      if (!q.visible) continue;
      v.ctx.drawImage(img, p.sx, p.sy, this.b, this.b, Math.round(q.x) + v.ox, Math.round(q.y) + v.oy, s, s);
    }
  }
}

// ---------- poeira ----------

export class DustFx implements Effect {
  readonly weight: number;
  private readonly puffs: { vx: number; vy: number; size: number }[];
  readonly start: number;
  readonly x: number;
  readonly y: number;
  private readonly colors: readonly RGB[];
  constructor(
    start: number,
    x: number,
    y: number,
    seed: number,
    count = 7,
    colors: readonly RGB[] = [C.stone4, C.stone3, C.purp3],
  ) {
    this.start = start;
    this.x = x;
    this.y = y;
    this.colors = colors;
    const r = seeded(seed);
    this.puffs = Array.from({ length: count }, (_, i) => ({ vx: (i % 2 ? 1 : -1) * between(r, 6, 26), vy: -between(r, 3, 12), size: r() < 0.4 ? 2 : 1 }));
    this.weight = count;
  }
  done(t: number): boolean {
    return t - this.start > 560;
  }
  draw(v: View, t: number): void {
    const local = t - this.start;
    if (local < 0 || local > 560) return;
    const k = local / 1000;
    const step = Math.min(this.colors.length - 1, Math.floor((local / 560) * this.colors.length));
    for (const p of this.puffs) {
      const n = local > 320 ? 1 : p.size;
      dot(v, this.x + p.vx * k, this.y + p.vy * k, this.colors[step]!, n);
    }
  }
}

// ---------- sistema ----------

/** Guarda os efeitos ativos, com um limite total de partículas (os mais antigos saem primeiro). */
export class FxSystem {
  private list: Effect[] = [];
  readonly budget: number;
  constructor(
    budget: number = 1400,
  ) {
    this.budget = budget;
  }
  add(e: Effect): void {
    this.list.push(e);
    let total = this.list.reduce((s, x) => s + x.weight, 0);
    while (total > this.budget && this.list.length > 1) total -= this.list.shift()!.weight;
  }
  busy(t: number): boolean {
    return this.list.some((e) => !e.done(t));
  }
  count(): number {
    return this.list.length;
  }
  weight(): number {
    return this.list.reduce((s, x) => s + x.weight, 0);
  }
  draw(v: View, t: number): void {
    this.list = this.list.filter((e) => !e.done(t));
    for (const e of this.list) e.draw(v, t);
  }
}
