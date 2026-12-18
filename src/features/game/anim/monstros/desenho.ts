// Monstros vivos, fase 2: desenhar um quadro gerado na tela. O quadro é um recorte justo de uma folha, alinhado com
// o sprite oficial (mesma escala, mesmos pés); espelhado, ele é refletido dentro da largura do oficial — assim o
// quadro 0 da espera cai exatamente onde o oficial cairia. Sempre em pixel inteiro e sem suavizar. O clarão do dano é
// uma silhueta branca do próprio quadro por cima (a arte não muda); os blocos do fim da derrota saem do último quadro.
import type { FramedRigData } from "./registro.ts";

export interface FrameRect {
  /** Folha (0 = folha, 1 = entrada) e recorte nela. */
  sheet: number;
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  /** Destino na tela (pixels do aparelho). */
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Onde o quadro `idx` cai, dado o canto e a escala do sprite oficial na tela. */
export function frameRect(data: FramedRigData, idx: number, place: { left: number; top: number; k: number }, flip: boolean): FrameRect {
  const f = data.frames[idx];
  if (!f) throw new Error(`${data.sprite}: quadro ${idx} não existe`);
  const [sheet, sx, sy, sw, sh, ox, oy] = f;
  const left = flip ? data.size.w - ox - sw : ox;
  return { sheet, sx, sy, sw, sh, x: place.left + left * place.k, y: place.top + oy * place.k, w: sw * place.k, h: sh * place.k };
}

/** Desenha o recorte (espelhado se `flip`). */
export function drawFrameRect(ctx: CanvasRenderingContext2D, img: CanvasImageSource, r: FrameRect, flip: boolean, alpha = 1): void {
  ctx.globalAlpha = alpha;
  if (flip) {
    ctx.save();
    ctx.translate(r.x + r.w, r.y);
    ctx.scale(-1, 1);
    ctx.drawImage(img, r.sx, r.sy, r.sw, r.sh, 0, 0, r.w, r.h);
    ctx.restore();
  } else {
    ctx.drawImage(img, r.sx, r.sy, r.sw, r.sh, r.x, r.y, r.w, r.h);
  }
  ctx.globalAlpha = 1;
}

const canvases = new WeakMap<object, Map<string, HTMLCanvasElement>>();

/**
 * O quadro sozinho num canvas do tamanho do recorte, já espelhado se `flip` (pixels da imagem). `white`: a silhueta
 * branca do quadro, para o clarão do dano. Guardado por folha.
 */
export function frameCanvas(img: CanvasImageSource & object, data: FramedRigData, idx: number, flip: boolean, white = false): HTMLCanvasElement {
  let byImg = canvases.get(img);
  if (!byImg) canvases.set(img, (byImg = new Map()));
  const id = `${idx}|${flip ? 1 : 0}|${white ? 1 : 0}`;
  const hit = byImg.get(id);
  if (hit) return hit;
  const [, sx, sy, sw, sh] = data.frames[idx]!;
  const c = document.createElement("canvas");
  c.width = sw;
  c.height = sh;
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.imageSmoothingEnabled = false;
  if (flip) {
    g.translate(sw, 0);
    g.scale(-1, 1);
  }
  g.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
  if (white) {
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = "source-in";
    g.fillStyle = "#ffffff";
    g.fillRect(0, 0, sw, sh);
  }
  byImg.set(id, c);
  return c;
}

/** Ms do clarão branco no começo do dano. */
export const HIT_FLASH_MS = 50;
