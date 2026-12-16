// Pintura no canvas do Jogo (pixels do aparelho). A arena e a interface são arte de 192 px ampliada por `factor`;
// os personagens são as imagens da prancha ampliadas por um inteiro. Sempre sem suavizar.
import type { Pix } from "../pixel/pix.ts";
import type { Stage } from "../pixel/stage.ts";
import { ARENA, type Images } from "../sprites/assets.ts";
import { SPRITES, type SpriteKey } from "../sprites/manifest.ts";
import { C } from "../pixel/official.ts";

const css = (c: number) => `#${c.toString(16).padStart(6, "0")}`;

export function clear(ctx: CanvasRenderingContext2D, s: Stage): void {
  ctx.imageSmoothingEnabled = false;
  ctx.globalAlpha = 1;
  ctx.fillStyle = css(C.purp0);
  ctx.fillRect(0, 0, s.W * s.factor, s.H * s.factor);
}

/** Arena recortada pelo centro (largura) e pela base (altura). */
export function drawArena(ctx: CanvasRenderingContext2D, s: Stage, img: HTMLImageElement): void {
  const f = s.factor;
  const sx = ARENA.safeX - s.S;
  const sh = Math.min(s.H, ARENA.h);
  const sy = ARENA.h - sh;
  const x0 = Math.max(0, sx);
  const x1 = Math.min(ARENA.w, sx + s.W);
  if (x1 <= x0) return;
  ctx.drawImage(img, x0, sy, x1 - x0, sh, (x0 - sx) * f, (s.H - sh) * f, (x1 - x0) * f, sh * f);
}

export interface SpriteDraw {
  key: SpriteKey;
  /** Pés na arte (pixels de 192). */
  x: number;
  y: number;
  /** Fator inteiro de pixels do aparelho por pixel da imagem. */
  scale: number;
  /** Quadro (folhas de animação). */
  frame?: number;
  /** Deslocamento extra em pixels da imagem (animação: tremor, pulo, avanço). */
  dx?: number;
  dy?: number;
  /** 0–1: quanto do desenho já saiu do chão (surgir) ou ainda não afundou (derrota). */
  emerged?: number;
  alpha?: number;
}

/** Desenha um personagem pelos pés; com `emerged` < 1, só a parte de cima aparece, saindo da linha do chão. */
export function drawSprite(ctx: CanvasRenderingContext2D, s: Stage, images: Images, d: SpriteDraw): void {
  const img = images[d.key];
  if (!img) return;
  const e = SPRITES[d.key] as { w: number; h: number; feet: { x: number; y: number }; cell?: { w: number; h: number } };
  const cw = e.cell?.w ?? e.w;
  const ch = e.cell?.h ?? e.h;
  const sx = (d.frame ?? 0) * cw;
  const k = d.scale;
  const fx = Math.round(d.x * s.factor);
  const fy = Math.round(d.y * s.factor);
  const left = fx - e.feet.x * k + Math.round((d.dx ?? 0) * k);
  const top = fy - (e.feet.y + 1) * k + Math.round((d.dy ?? 0) * k);
  const emerged = Math.max(0, Math.min(1, d.emerged ?? 1));
  const rows = Math.ceil(ch * emerged);
  if (rows <= 0) return;
  const sink = ch - rows;
  ctx.globalAlpha = d.alpha ?? 1;
  ctx.drawImage(img, sx, 0, cw, rows, left, top + sink * k, cw * k, rows * k);
  ctx.globalAlpha = 1;
}

/** Tamanho na arte (pixels de 192) de uma imagem numa escala. */
export function spriteBox(key: SpriteKey, scale: number, s: Pick<Stage, "factor">): { w: number; h: number } {
  const e = SPRITES[key] as { w: number; h: number; cell?: { w: number; h: number } };
  return { w: ((e.cell?.w ?? e.w) * scale) / s.factor, h: ((e.cell?.h ?? e.h) * scale) / s.factor };
}

const layerCache = new WeakMap<Pix, HTMLCanvasElement>();

/** A camada de arte (interface) vira canvas uma vez e é ampliada a cada pintura; `at` em pixels de 192. */
export function drawPix(ctx: CanvasRenderingContext2D, s: Stage, p: Pix, at: { x: number; y: number } = { x: 0, y: 0 }, alpha = 1): void {
  let c = layerCache.get(p);
  if (!c) {
    c = document.createElement("canvas");
    c.width = p.w;
    c.height = p.h;
    c.getContext("2d")!.putImageData(new ImageData(p.data, p.w, p.h), 0, 0);
    layerCache.set(p, c);
  }
  ctx.globalAlpha = alpha;
  ctx.drawImage(c, Math.round(at.x * s.factor), Math.round(at.y * s.factor), p.w * s.factor, p.h * s.factor);
  ctx.globalAlpha = 1;
}
