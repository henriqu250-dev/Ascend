// Medidas do palco do Jogo (sem React, para poder testar). Direção de arte de 16/12/2026: a arte tem 192 pixels
// de largura de referência (área segura, onde fica tudo o que importa), ampliados por um fator inteiro de pixels
// do aparelho; o que sobra dos lados é só cenário, e a altura acompanha a tela. Os personagens (imagens da prancha)
// são desenhados por cima com outro fator inteiro, `spr`, sem suavizar.
import type { CSSProperties } from "react";
import type { Rect } from "./ui.ts";

/** Largura de referência da arte. */
export const BASE_W = 192;
/** Altura mínima: a arena precisa disso para caber a praça, o céu e os painéis. */
export const MIN_H = 300;

export interface Stage {
  /** Largura e altura da arte, em pixels da arte. */
  W: number;
  H: number;
  /** Onde começa a área segura de 192 px. */
  S: number;
  /** Pixels do aparelho por pixel da arte. */
  factor: number;
  /** Pixels do aparelho por pixel das imagens dos personagens. */
  spr: number;
  /** Pixels de CSS por pixel da arte. */
  css: number;
  /** Pixels do aparelho por pixel de CSS. */
  dpr: number;
}

/** `minCss`: o menor tamanho do pixel da arte para o texto ser legível; se a altura não bastar, o palco fica mais alto que a tela (e rola). */
export function stageFor(cssW: number, cssH: number, dpr: number, minCss = 0): Stage | null {
  if (cssW <= 0 || cssH <= 0) return null;
  const devW = Math.round(cssW * dpr);
  let devH = Math.round(cssH * dpr);
  let factor = Math.max(1, Math.floor(devW / BASE_W));
  if (devH / factor < MIN_H) {
    factor = Math.max(1, Math.floor(devH / MIN_H), Math.min(factor, Math.ceil(minCss * dpr)));
    if (minCss > 0) devH = Math.max(devH, MIN_H * factor);
  }
  const W = Math.ceil(devW / factor);
  const H = Math.ceil(devH / factor);
  return { W, H, S: Math.max(0, Math.floor((W - BASE_W) / 2)), factor, spr: Math.max(1, Math.round(factor * 0.4)), css: factor / dpr, dpr };
}

/** Estilo para pôr um elemento HTML exatamente sobre um retângulo da arte. */
export const spot = (r: Rect, s: Stage): CSSProperties => ({ left: `${r.x * s.css}px`, top: `${r.y * s.css}px`, width: `${r.w * s.css}px`, height: `${r.h * s.css}px` });
/** O mesmo para algo que se toca (com a área de toque mínima, ver `touchRect`). */
export function over(r: Rect, s: Stage): CSSProperties {
  const t = touchRect(r, s);
  return { left: `${t.x * s.css}px`, top: `${t.y * s.css}px`, width: `${t.w * s.css}px`, height: `${t.h * s.css}px` };
}

/** Alvo de toque mínimo, em pixels CSS. */
export const TOUCH_MIN = 44;

/** Pixels lógicos que dão um alvo de toque mínimo nesta tela. */
export function touchPx(s: Stage): number {
  return Math.ceil(TOUCH_MIN / s.css);
}

/**
 * Área de toque de um desenho: o próprio retângulo, crescido em volta do centro até o mínimo de toque quando o
 * desenho é menor (em telas com poucos pixels de aparelho por pixel da arte), sem sair do palco.
 */
export function touchRect(r: Rect, s: Stage): Rect {
  const min = touchPx(s);
  const w = Math.min(s.W, Math.max(r.w, min));
  const h = Math.min(s.H, Math.max(r.h, min));
  const x = Math.min(Math.max(0, r.x - (w - r.w) / 2), s.W - w);
  const y = Math.min(Math.max(0, r.y - (h - r.h) / 2), s.H - h);
  return { x, y, w, h };
}
