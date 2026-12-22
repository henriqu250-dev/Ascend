// O golpe do herói (Etapa 1 de animação, 16/12/2026), separado do roteiro para o diretor do encontro usar sem
// depender da cena: tempos do golpe e onde o herói está em cada instante (andar até o monstro, parar, voltar).
import type { HeroState } from "./clips/hero.ts";

export const STRIKE = { walk: 380, wait: 20, back: 380, after: 330, gap: 1300 } as const;
export const HIT_STOP_MS = 90;
/** Entre um golpe e o próximo no mesmo inimigo. */
export const COMBO_GAP = 320;

/** Como o herói bate: quantos golpes e quanto tempo prepara antes do primeiro. */
export interface StrikeStyle {
  hits: number;
  windup: number;
}

export interface DefeatPlan {
  key: string;
  /** Começa a andar, chega, impacto, começa a voltar, volta (tempo do jogo, ms). */
  go: number;
  arrive: number;
  impact: number;
  /** Todos os impactos, em ordem (o último é `impact`). */
  hits?: readonly number[];
  back: number;
  home: number;
  /** Onde o herói para (pixels lógicos): ao lado do monstro, na mesma linha do chão que ele. */
  tx: number;
  ty: number;
}

const ease = (u: number) => (u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2);
const clamp01 = (u: number) => Math.max(0, Math.min(1, u));

/**
 * Onde o herói está e em que estado, no tempo `t`: desvio (pixels lógicos) a partir da posição dele (`hx`, `hy`).
 * Ele anda até ficar ao lado do monstro, na linha do chão do monstro (fileira de trás ou da frente), e volta.
 */
export function heroAt(plan: readonly DefeatPlan[], hx: number, t: number, hy = 0): { dx: number; dy: number; state: HeroState; flip: boolean } {
  for (const p of plan) {
    const ty = p.ty || hy;
    if (t >= p.go && t < p.arrive) {
      const e = ease(clamp01((t - p.go) / (p.arrive - p.go)));
      return { dx: Math.round((p.tx - hx) * e), dy: Math.round((ty - hy) * e), state: "andar", flip: false };
    }
    if (t >= p.arrive && t < p.back) return { dx: p.tx - hx, dy: ty - hy, state: "parado", flip: false };
    if (t >= p.back && t < p.home) {
      const e = 1 - ease(clamp01((t - p.back) / (p.home - p.back)));
      return { dx: Math.round((p.tx - hx) * e), dy: Math.round((ty - hy) * e), state: "andar", flip: true };
    }
  }
  return { dx: 0, dy: 0, state: "parado", flip: false };
}
