// Pintura no canvas do Jogo (pixels do aparelho). A interface é arte de 192 px ampliada por `factor`; os
// personagens são as imagens da prancha ampliadas por um inteiro; o cenário tem o próprio pintor (anim/scenery.ts).
// Sempre sem suavizar e em posição inteira.
import type { Pix } from "../pixel/pix.ts";
import type { Stage } from "../pixel/stage.ts";
import type { Images } from "../sprites/assets.ts";
import { SPRITES, type SpriteKey } from "../sprites/manifest.ts";
import { C } from "../pixel/official.ts";

const css = (c: number) => `#${c.toString(16).padStart(6, "0")}`;

export function clear(ctx: CanvasRenderingContext2D, s: Stage): void {
  ctx.imageSmoothingEnabled = false;
  ctx.globalAlpha = 1;
  ctx.fillStyle = css(C.purp0);
  ctx.fillRect(0, 0, s.W * s.factor, s.H * s.factor);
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
  /** Deslocamento extra em pixels da imagem (o caminho do herói até o monstro). */
  dx?: number;
  dy?: number;
  /** Espelhado (andando para a esquerda). */
  flip?: boolean;
  alpha?: number;
}

/** Onde a imagem cai na tela: canto, escala e recorte do quadro (pixels do aparelho e da imagem). */
export function spritePlace(s: Pick<Stage, "factor">, d: SpriteDraw): { left: number; top: number; k: number; sx: number; sy: number; sw: number; sh: number; ground: number } {
  const e = SPRITES[d.key] as { w: number; h: number; feet: { x: number; y: number }; cell?: { w: number; h: number } };
  const cw = e.cell?.w ?? e.w;
  const ch = e.cell?.h ?? e.h;
  const k = d.scale;
  const fx = Math.round(d.x * s.factor);
  const fy = Math.round(d.y * s.factor);
  const feetX = d.flip ? cw - 1 - e.feet.x : e.feet.x;
  const left = fx - feetX * k + Math.round((d.dx ?? 0) * k);
  const top = fy - (e.feet.y + 1) * k + Math.round((d.dy ?? 0) * k);
  return { left, top, k, sx: (d.frame ?? 0) * cw, sy: 0, sw: cw, sh: ch, ground: fy };
}

/** Desenha um personagem pelos pés, na escala inteira dele (espelhado se `flip`). */
export function drawSprite(ctx: CanvasRenderingContext2D, s: Stage, images: Images, d: SpriteDraw): void {
  const img = images[d.key];
  if (!img) return;
  const p = spritePlace(s, d);
  ctx.globalAlpha = d.alpha ?? 1;
  if (d.flip) {
    ctx.save();
    ctx.translate(p.left + p.sw * p.k, p.top);
    ctx.scale(-1, 1);
    ctx.drawImage(img, p.sx, p.sy, p.sw, p.sh, 0, 0, p.sw * p.k, p.sh * p.k);
    ctx.restore();
  } else {
    ctx.drawImage(img, p.sx, p.sy, p.sw, p.sh, p.left, p.top, p.sw * p.k, p.sh * p.k);
  }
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
