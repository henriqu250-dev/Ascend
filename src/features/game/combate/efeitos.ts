// Combate cartoon (RPG, Etapa 3): os efeitos do golpe, no traço da arte nova (contorno escuro, cores chapadas). Entram no
// mesmo sistema de efeitos da Etapa 1 de animação (anim/fx.ts): começam, duram e somem no relógio do jogo.
import type { Effect, View } from "../anim/fx.ts";
import { seeded } from "../anim/rand.ts";

export const INK = "#2b1d3a";
const FONT = '"Fira Sans", system-ui, sans-serif';
const clamp01 = (k: number) => Math.max(0, Math.min(1, k));
export const easeOut = (k: number) => 1 - (1 - clamp01(k)) ** 3;
export const easeIn = (k: number) => clamp01(k) ** 2.2;
export const overshoot = (k: number) => {
  const u = clamp01(k) - 1;
  return 1 + 2.7 * u ** 3 + 1.7 * u ** 2;
};

abstract class Fx implements Effect {
  readonly start: number;
  readonly ms: number;
  readonly weight: number;
  constructor(start: number, ms: number, weight = 1) {
    this.start = start;
    this.ms = ms;
    this.weight = weight;
  }
  done(t: number): boolean {
    return t >= this.start + this.ms;
  }
  draw(v: View, t: number): void {
    if (t < this.start) return;
    const { ctx } = v;
    ctx.save();
    ctx.scale(v.factor, v.factor);
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    this.paint(ctx, clamp01((t - this.start) / this.ms), t - this.start);
    ctx.restore();
  }
  protected abstract paint(ctx: CanvasRenderingContext2D, k: number, ms: number): void;
}

/** O corte: um crescente que varre de cima para baixo. O especial é maior e dourado. */
export class Slash extends Fx {
  private readonly at: { x: number; y: number; r: number; special: boolean; up: boolean };
  constructor(start: number, at: { x: number; y: number; r: number; special: boolean; up: boolean }) {
    super(start, at.special ? 380 : 260);
    this.at = at;
  }
  protected paint(ctx: CanvasRenderingContext2D, k: number): void {
    const { x, y, r, special, up } = this.at;
    const head = easeOut(k * 2.2);
    const tail = easeOut(k * 1.7 - 0.45);
    if (tail >= 0.99) return;
    ctx.translate(x, y);
    if (up) ctx.scale(1, -1);
    ctx.rotate(-0.25);
    const [a0, a1] = [-2.3 + tail * 3.3, -2.3 + head * 3.3];
    const blade = (width: number, color: string, line = 0) => {
      const mid = r * 0.3 * width;
      ctx.beginPath();
      ctx.arc(0, 0, r, a0, a1);
      ctx.arc(-mid, -mid * 0.35, r * (1 - 0.12 * width), a1, a0, true);
      ctx.closePath();
      if (line > 0) {
        ctx.lineWidth = line;
        ctx.strokeStyle = INK;
        ctx.stroke();
      }
      ctx.fillStyle = color;
      ctx.fill();
    };
    blade(1, special ? "#ffb52e" : "#58b8ff", Math.max(5, r * 0.13));
    blade(0.55, special ? "#fff3b0" : "#e2f6ff");
  }
}

/** A estrela do impacto. */
export class Impact extends Fx {
  private readonly at: { x: number; y: number; r: number; seed: number };
  constructor(start: number, at: { x: number; y: number; r: number; seed: number }) {
    super(start, 240);
    this.at = at;
  }
  protected paint(ctx: CanvasRenderingContext2D, k: number): void {
    const { x, y, r, seed } = this.at;
    const rnd = seeded(seed);
    const n = 9;
    const size = r * (0.55 + 0.6 * easeOut(k * 1.6));
    const spikes = Array.from({ length: n }, () => 0.75 + rnd() * 0.45);
    ctx.translate(x, y);
    ctx.globalAlpha = 1 - easeIn(k);
    const star = (scale: number) => {
      ctx.beginPath();
      spikes.forEach((s, i) => {
        const a = (i / n) * Math.PI * 2;
        ctx.lineTo(Math.cos(a) * size * s * scale, Math.sin(a) * size * s * scale);
        const b = ((i + 0.5) / n) * Math.PI * 2;
        ctx.lineTo(Math.cos(b) * size * 0.42 * scale, Math.sin(b) * size * 0.42 * scale);
      });
      ctx.closePath();
    };
    star(1);
    ctx.lineWidth = 3;
    ctx.strokeStyle = INK;
    ctx.fillStyle = "#ffd84a";
    ctx.fill();
    ctx.stroke();
    star(0.55);
    ctx.fillStyle = "#fffdf0";
    ctx.fill();
  }
}

/** Nuvens de poeira ou de fumaça, redondas e com contorno. */
export class Puffs extends Fx {
  private readonly at: { x: number; y: number; spread: number; n: number; seed: number; size: number; color: string; rise: number };
  constructor(start: number, at: { x: number; y: number; spread: number; n: number; seed: number; size: number; color?: string; rise?: number }) {
    super(start, 560, at.n);
    this.at = { color: "#fff6e2", rise: 0.4, ...at };
  }
  protected paint(ctx: CanvasRenderingContext2D, k: number): void {
    const { x, y, spread, n, seed, size, color, rise } = this.at;
    const rnd = seeded(seed);
    const list = Array.from({ length: n }, (_, i) => {
      const side = n === 1 ? 0 : (i / (n - 1)) * 2 - 1;
      const d = easeOut(k) * (0.7 + rnd() * 0.5);
      const r = size * (0.7 + rnd() * 0.6) * Math.sin(Math.PI * clamp01(0.18 + k * 0.82));
      return { px: x + side * spread * d, py: y - r * 0.6 - easeOut(k) * spread * rise * (0.4 + rnd()), r };
    });
    ctx.fillStyle = INK;
    for (const p of list) {
      ctx.beginPath();
      ctx.arc(p.px, p.py, p.r + 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = color;
    for (const p of list) {
      ctx.beginPath();
      ctx.arc(p.px, p.py, Math.max(0, p.r), 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/** Estrelinhas que saltam do inimigo vencido. */
export class Sparkles extends Fx {
  private readonly at: { x: number; y: number; n: number; seed: number; reach: number; colors: readonly string[] };
  constructor(start: number, at: { x: number; y: number; n: number; seed: number; reach: number; colors?: readonly string[] }) {
    super(start, 620, at.n);
    this.at = { colors: ["#ffd84a", "#fffdf0", "#ff9ecb"], ...at };
  }
  protected paint(ctx: CanvasRenderingContext2D, k: number): void {
    const { x, y, n, seed, reach, colors } = this.at;
    const rnd = seeded(seed);
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (rnd() - 0.5) * 3.6;
      const d = reach * (0.5 + rnd() * 0.7) * easeOut(k);
      const size = (3 + rnd() * 4) * (1 - easeIn(k));
      const px = x + Math.cos(a) * d;
      const py = y + Math.sin(a) * d + reach * 0.7 * k * k;
      ctx.beginPath();
      for (let j = 0; j < 8; j++) {
        const b = (j / 8) * Math.PI * 2 + k * 3;
        const r = j % 2 ? size * 0.42 : size;
        ctx.lineTo(px + Math.cos(b) * r, py + Math.sin(b) * r);
      }
      ctx.closePath();
      ctx.lineWidth = 2;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.fillStyle = colors[i % colors.length]!;
      ctx.fill();
    }
  }
}

export function outlined(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, color: string, weight = 700): void {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineWidth = Math.max(4, size * 0.24);
  ctx.strokeStyle = INK;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

/** "+10 XP" subindo de quem caiu. */
export class Rising extends Fx {
  private readonly at: { x: number; y: number; text: string; color: string; size: number };
  constructor(start: number, at: { x: number; y: number; text: string; color: string; size: number }) {
    super(start, 1250);
    this.at = at;
  }
  protected paint(ctx: CanvasRenderingContext2D, k: number, ms: number): void {
    const { x, y, text, color, size } = this.at;
    ctx.globalAlpha = 1 - easeIn((k - 0.6) / 0.4);
    ctx.translate(x, y - easeOut(k) * size * 1.7);
    const s = overshoot(ms / 200);
    ctx.scale(s, s);
    outlined(ctx, text, 0, 0, size, color);
  }
}

/** O nome de quem chegou, acima da cabeça. */
export class NameTag extends Fx {
  private readonly at: { x: number; y: number; name: string; max: number };
  constructor(start: number, at: { x: number; y: number; name: string; max: number }) {
    super(start, 1000);
    this.at = at;
  }
  protected paint(ctx: CanvasRenderingContext2D, k: number, ms: number): void {
    const { y, name, max } = this.at;
    ctx.globalAlpha = 1 - easeIn((k - 0.75) / 0.25);
    ctx.font = `700 15px ${FONT}`;
    const w = ctx.measureText(name).width + 24;
    const x = Math.max(w / 2 + 6, Math.min(max - w / 2 - 6, this.at.x));
    ctx.translate(x, y);
    const s = overshoot(ms / 180);
    ctx.scale(s, s);
    ctx.beginPath();
    ctx.roundRect(-w / 2, -14, w, 28, 11);
    ctx.fillStyle = INK;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#f0d49a";
    ctx.stroke();
    ctx.fillStyle = "#ffe9a8";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(name, 0, 1);
  }
}

/** A faixa que atravessa a tela: a vitória e a chegada do chefe. */
export class Ribbon extends Fx {
  private readonly at: { W: number; H: number; y: number; title: string; line: string; dark: boolean };
  constructor(start: number, ms: number, at: { W: number; H: number; y: number; title: string; line: string; dark: boolean }) {
    super(start, ms);
    this.at = at;
  }
  protected paint(ctx: CanvasRenderingContext2D, k: number, ms: number): void {
    const { W, H, y, title, line, dark } = this.at;
    const open = easeOut(ms / 240) * (1 - easeIn((k - 0.82) / 0.18));
    const size = Math.max(24, Math.min(46, W * 0.085, H * 0.08));
    const h = (line ? size * 2.7 : size * 1.9) * open;
    ctx.fillStyle = dark ? "rgb(43 29 58 / 94%)" : "#fff8ea";
    ctx.fillRect(0, y - h / 2, W, h);
    ctx.fillStyle = dark ? "#e0455e" : "#ffc94d";
    ctx.fillRect(0, y - h / 2, W, 4 * open);
    ctx.fillRect(0, y + h / 2 - 4 * open, W, 4 * open);
    if (open < 0.6) return;
    ctx.globalAlpha = clamp01((open - 0.6) / 0.4);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = dark ? "#ffe9a8" : INK;
    ctx.font = `700 ${size}px ${FONT}`;
    ctx.fillText(title, W / 2, line ? y - size * 0.42 : y, W - 32);
    if (!line) return;
    ctx.font = `600 ${Math.round(size * 0.56)}px ${FONT}`;
    ctx.fillStyle = dark ? "#f3e9ff" : "#7a4a12";
    ctx.fillText(line, W / 2, y + size * 0.72, W - 32);
  }
}

/** A preparação do golpe especial: luz que se junta no herói. */
export class Charge extends Fx {
  private readonly at: { x: number; y: number; r: number; seed: number };
  constructor(start: number, ms: number, at: { x: number; y: number; r: number; seed: number }) {
    super(start, ms, 14);
    this.at = at;
  }
  protected paint(ctx: CanvasRenderingContext2D, k: number): void {
    const { x, y, r, seed } = this.at;
    const glow = ctx.createRadialGradient(x, y, 0, x, y, r * (0.6 + k * 0.7));
    glow.addColorStop(0, `rgb(255 236 150 / ${0.75 * easeOut(k * 2)})`);
    glow.addColorStop(1, "rgb(255 200 80 / 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(x - r * 1.4, y - r * 1.4, r * 2.8, r * 2.8);
    const rnd = seeded(seed);
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#ffe27a";
    for (let i = 0; i < 14; i++) {
      const a = rnd() * Math.PI * 2;
      const u = (k * 1.8 + rnd()) % 1;
      const [d0, d1] = [r * 1.5 * (1 - u), r * 1.5 * (1 - u) + r * 0.22];
      ctx.globalAlpha = Math.sin(Math.PI * u) * easeOut(k * 3);
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * d0, y + Math.sin(a) * d0);
      ctx.lineTo(x + Math.cos(a) * d1, y + Math.sin(a) * d1);
      ctx.stroke();
    }
  }
}
