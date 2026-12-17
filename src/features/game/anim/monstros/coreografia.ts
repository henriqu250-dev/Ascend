// Monstros vivos, fase 2: o que cada personagem faz na praça além dos próprios quadros (plano da fase 2, seção 5).
// Os quadros cuidam do corpo; a coreografia cuida do caminho (o lobo correndo do fundo, o slime saltando no herói),
// para onde ele olha e dos efeitos de cada evento de quadro (faísca no encaixe, poeira no passo). Os sprites oficiais
// olham para a direita; na praça os monstros olham para o herói, à esquerda (espelhados).
import { C } from "../../pixel/official.ts";
import type { MonsterState } from "./registro.ts";

export interface Feet {
  x: number;
  y: number;
}

/** Onde estão os pés (pixels lógicos) e se o desenho está espelhado (olhando para a esquerda). */
export interface Pos extends Feet {
  flip: boolean;
}

export type Palette = keyof typeof C;

/** Um efeito num ponto do desenho, em pixels do sprite oficial sem espelho (o espelho é aplicado na hora). */
export type FxSpec =
  | { kind: "spark"; x: number; y: number; n?: number; colors?: readonly Palette[]; up?: boolean }
  | { kind: "dust"; x: number; y: number; n?: number; colors?: readonly Palette[] }
  /** Tremor da câmera: `px` em pixels lógicos (meio pixel já se sente). */
  | { kind: "shake"; px: number; ms: number };

export interface ChoreoContext {
  /** O lugar do monstro na praça (pés). */
  spot: Feet;
  /** Onde o herói está agora (pés). */
  hero: Feet;
  /** Margem esquerda e largura do palco (pixels lógicos). */
  S: number;
  W: number;
}

export interface Choreo {
  /**
   * Posição num estado, `ms` depois de começar; `null` = no lugar, olhando para o herói. Também vale para a saída da
   * cobrança (`exit`), que não é um dos 7 estados.
   */
  at?(state: MonsterState | "exit", ms: number, c: ChoreoContext): Pos | null;
  /** Efeitos de cada evento de quadro. */
  fx?: Readonly<Record<string, readonly FxSpec[]>>;
}

/** No lugar, olhando para o herói. */
export const standStill = (spot: Feet): Pos => ({ x: spot.x, y: spot.y, flip: true });

/**
 * Ponto de um efeito na tela (pixels lógicos): `p` em pixels do sprite oficial, com o canto do oficial em
 * `left/top` (pixels do aparelho), `k` pixels do aparelho por pixel da imagem e a largura `w` do oficial.
 */
export function fxPoint(p: { x: number; y: number }, place: { left: number; top: number; k: number }, w: number, flip: boolean, factor: number): Feet {
  const x = flip ? w - 1 - p.x : p.x;
  return { x: Math.round((place.left + (x + 0.5) * place.k) / factor), y: Math.round((place.top + (p.y + 0.5) * place.k) / factor) };
}

// ---------- curvas de suavização (as mesmas do gerador, tools/animacao/gerar.py) ----------

export const clamp01 = (u: number) => Math.min(1, Math.max(0, u));
export const easeIn = (u: number) => clamp01(u) ** 2;
export const easeOut = (u: number) => 1 - (1 - clamp01(u)) ** 2;
export const easeInOut = (u: number) => {
  const v = clamp01(u);
  return v < 0.5 ? 2 * v * v : 1 - (-2 * v + 2) ** 2 / 2;
};
export const lerp = (a: number, b: number, u: number) => a + (b - a) * u;

/** Instante (ms desde o começo do clipe) em que começa o quadro do `n`-ésimo evento `name`; -1 se não houver. */
export function eventAt(clip: { durations: readonly number[]; events?: readonly { frame: number; name: string }[] }, name: string, n = 0): number {
  const e = clip.events?.filter((x) => x.name === name)[n];
  if (!e) return -1;
  return clip.durations.slice(0, e.frame).reduce((a, b) => a + b, 0);
}

/** Salto em arco de `from` até `to` (pés), `u` de 0 a 1, subindo `h` pixels no meio. */
export function arc(from: Feet, to: Feet, u: number, h: number): Feet {
  const v = clamp01(u);
  return { x: lerp(from.x, to.x, v), y: lerp(from.y, to.y, v) - h * 4 * v * (1 - v) };
}
