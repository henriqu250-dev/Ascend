// Medidas do palco do Jogo (sem React, para poder testar).
import type { CSSProperties } from "react";
import type { Rect } from "./hud.ts";

export interface Stage {
  /** Largura e altura da arte, em pixels da arte. */
  W: number;
  H: number;
  /** Pixels do aparelho por pixel da arte. */
  factor: number;
  /** Pixels de CSS por pixel da arte. */
  css: number;
}

export function stageFor(cssW: number, cssH: number, dpr: number, targetW: number, minH: number): Stage | null {
  if (cssW <= 0 || cssH <= 0) return null;
  const devW = cssW * dpr;
  const devH = cssH * dpr;
  let factor = Math.max(1, Math.round(devW / targetW));
  if (devH / factor < minH) factor = Math.max(1, Math.floor(devH / minH));
  return { W: Math.ceil(devW / factor), H: Math.ceil(devH / factor), factor, css: factor / dpr };
}

/** Estilo para pôr um elemento HTML exatamente sobre um retângulo da arte. */
export function over(r: Rect, s: Stage): CSSProperties {
  return { left: `${r.x * s.css}px`, top: `${r.y * s.css}px`, width: `${r.w * s.css}px`, height: `${r.h * s.css}px` };
}

