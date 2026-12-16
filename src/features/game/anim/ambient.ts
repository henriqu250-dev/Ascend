// Partículas do ambiente do Jogo (Etapa 1 de animação, 16/12/2026): vaga-lumes, brasas da fogueira e do lampião e
// folhas caindo da copa. Discretas, em pixels lógicos inteiros, só com as cores da paleta. Tudo sai do tempo do
// jogo e de sorteios com semente: o mesmo instante desenha sempre o mesmo quadro.
import { C } from "../pixel/official.ts";
import type { RGB } from "../pixel/pix.ts";
import type { View } from "./fx.ts";
import { between, seeded } from "./rand.ts";

const css = (c: RGB) => `#${c.toString(16).padStart(6, "0")}`;

function dot(v: View, x: number, y: number, c: RGB, w = 1, h = 1, alpha = 1): void {
  v.ctx.globalAlpha = alpha;
  v.ctx.fillStyle = css(c);
  v.ctx.fillRect(Math.round(x) * v.factor + v.ox, Math.round(y) * v.factor + v.oy, w * v.factor, h * v.factor);
  v.ctx.globalAlpha = 1;
}

export interface AmbientSpots {
  /** Faixa onde os vaga-lumes passeiam (pixels lógicos). */
  fireflies: { x0: number; x1: number; y0: number; y1: number };
  /** Bocas de onde saem brasas (fogueira, lampião), com o intervalo médio entre elas (ms). */
  embers: { x: number; y: number; every: number; spread: number }[];
  /** Faixa embaixo da copa de onde caem folhas, e o chão onde elas param. */
  leaves: { x0: number; x1: number; y: number; ground: number } | null;
}

interface Firefly {
  x: number;
  y: number;
  ax: number;
  ay: number;
  px: number;
  py: number;
  blink: number;
  phase: number;
}

export class Ambient {
  private readonly flies: Firefly[];
  readonly spots: AmbientSpots;
  constructor(
    spots: AmbientSpots,
    seed = 7,
  ) {
    this.spots = spots;
    const r = seeded(seed);
    const f = spots.fireflies;
    this.flies = Array.from({ length: 7 }, () => ({
      x: between(r, f.x0, f.x1),
      y: between(r, f.y0, f.y1),
      ax: between(r, 6, 16),
      ay: between(r, 3, 8),
      px: between(r, 2600, 4600),
      py: between(r, 1900, 3300),
      blink: between(r, 1800, 3400),
      phase: between(r, 0, 10000),
    }));
  }

  draw(v: View, t: number): void {
    this.drawFireflies(v, t);
    this.drawEmbers(v, t);
    this.drawLeaves(v, t);
  }

  private drawFireflies(v: View, t: number): void {
    for (const f of this.flies) {
      const tt = t + f.phase;
      const x = f.x + f.ax * Math.sin((tt / f.px) * Math.PI * 2) + 0.4 * f.ax * Math.sin((tt / (f.px * 0.37)) * Math.PI * 2);
      const y = f.y + f.ay * Math.sin((tt / f.py) * Math.PI * 2 + 1.1);
      // pisca: apagado, fraco, aceso (três degraus, sem esmaecer)
      const s = Math.sin((tt / f.blink) * Math.PI * 2);
      if (s < -0.35) continue;
      if (s < 0.35) {
        dot(v, x, y, C.gold2);
        continue;
      }
      dot(v, x - 1, y, C.gold3, 1, 1, 0.45);
      dot(v, x + 1, y, C.gold3, 1, 1, 0.45);
      dot(v, x, y - 1, C.gold3, 1, 1, 0.45);
      dot(v, x, y + 1, C.gold3, 1, 1, 0.45);
      dot(v, x, y, C.gold4);
    }
  }

  private drawEmbers(v: View, t: number): void {
    const colors = [C.gold4, C.gold3, C.gold2, C.red2, C.red1];
    this.spots.embers.forEach((src, si) => {
      const life = 1700;
      // cada brasa nasce num instante fixo da grade de tempo e vive `life` ms
      const first = Math.floor((t - life) / src.every);
      const last = Math.floor(t / src.every);
      for (let n = Math.max(0, first); n <= last; n++) {
        const r = seeded(n * 977 + si * 131 + 3);
        const born = n * src.every + between(r, 0, src.every * 0.6);
        const age = t - born;
        if (age < 0 || age > life) continue;
        const k = age / 1000;
        const rise = between(r, 10, 20);
        const x = src.x + between(r, -src.spread, src.spread) + Math.sin(k * 3 + n) * 1.5;
        const y = src.y - rise * k;
        const step = Math.min(colors.length - 1, Math.floor((age / life) * colors.length));
        dot(v, x, y, colors[step]!);
      }
    });
  }

  private drawLeaves(v: View, t: number): void {
    const L = this.spots.leaves;
    if (!L) return;
    const every = 5200;
    const fall = 3800;
    const first = Math.floor((t - fall - 1500) / every);
    const last = Math.floor(t / every);
    for (let n = Math.max(0, first); n <= last; n++) {
      const r = seeded(n * 313 + 11);
      const born = n * every + between(r, 0, 2000);
      const age = t - born;
      if (age < 0) continue;
      const x0 = between(r, L.x0, L.x1);
      const drop = L.ground - L.y;
      const k = Math.min(1, age / fall);
      const y = L.y + drop * k;
      const x = x0 + 14 * k + 5 * Math.sin((age / 700) * Math.PI);
      if (age > fall + 1500) continue; // no chão, some depois de um tempo
      if (age > fall + 1100 && Math.floor(age / 80) % 2) continue;
      // a folha gira: deitada, de lado, de pé (três quadros)
      const q = age > fall ? 0 : Math.floor(age / 220) % 4;
      const c = r() < 0.5 ? C.leaf4 : C.gold3;
      if (q === 0) dot(v, x, y, c, 2, 1);
      else if (q === 2) dot(v, x, y, c, 1, 2);
      else dot(v, x, y, c);
    }
  }
}
