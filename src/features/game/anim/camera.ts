// Câmera do mundo do Jogo: por enquanto só o tremor discreto no impacto. O deslocamento é em pixels inteiros do
// aparelho (nunca fracionário, para a arte não "nadar"), decai até zero e não é aleatório (mesmo resultado sempre).
// A interface não passa pela câmera: só o cenário, os personagens e os efeitos tremem.

interface Shake {
  start: number;
  duration: number;
  /** Amplitude máxima em pixels do aparelho. */
  amplitude: number;
}

export class Camera {
  private shakes: Shake[] = [];

  shake(now: number, amplitude: number, duration: number): void {
    if (amplitude <= 0 || duration <= 0) return;
    this.shakes.push({ start: now, duration, amplitude });
  }

  /** Há tremor em curso? */
  busy(now: number): boolean {
    return this.shakes.some((s) => now >= s.start && now < s.start + s.duration);
  }

  /**
   * Deslocamento do mundo agora. Horizontal para os dois lados; vertical só para baixo (o cenário tem margem em cima,
   * não embaixo), então nenhuma borda vazia aparece.
   */
  offset(now: number): { x: number; y: number } {
    this.shakes = this.shakes.filter((s) => now < s.start + s.duration);
    let x = 0;
    let y = 0;
    for (const s of this.shakes) {
      const t = now - s.start;
      if (t < 0) continue;
      const k = 1 - t / s.duration;
      const a = s.amplitude * k * k;
      x += a * Math.sin(t * 0.09 + 1.3) * Math.cos(t * 0.031);
      y += a * Math.abs(Math.sin(t * 0.073 + 0.4));
    }
    return { x: Math.round(x), y: Math.round(y) };
  }
}

/** O que a câmera enquadra: o ponto do palco e a aproximação (1 = o palco inteiro). */
export interface Framing {
  x: number;
  y: number;
  z: number;
}
/** Quanto leva para chegar, quanto fica e quanto leva para voltar (ms). */
export interface Shot {
  into: number;
  hold: number;
  out: number;
}
const glide = (k: number) => (k < 0.5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2);

/**
 * O enquadramento (RPG, Etapa 5): aproxima num momento da luta e volta ao palco inteiro sozinho. Um pedido novo parte de onde
 * a câmera está, sem corte.
 */
export class Lens {
  private from: Framing = { x: 0, y: 0, z: 1 };
  private to: Framing = { x: 0, y: 0, z: 1 };
  private shot: Shot = { into: 0, hold: 0, out: 0 };
  private start = -Infinity;

  aim(t: number, to: Framing, shot: Shot): void {
    const now = this.at(t);
    this.from = now.z === 1 ? { ...to, z: 1 } : now;
    this.to = to;
    this.shot = shot;
    this.start = t;
  }

  /** Começa de perto e abre. */
  open(t: number, from: Framing, ms: number): void {
    this.from = this.to = from;
    this.shot = { into: 0, hold: 0, out: ms };
    this.start = t;
  }

  reset(): void {
    this.start = -Infinity;
  }

  busy(t: number): boolean {
    return t < this.start + this.shot.into + this.shot.hold + this.shot.out;
  }

  at(t: number): Framing {
    if (!this.busy(t)) return { ...this.to, z: 1 };
    const { into, hold, out } = this.shot;
    const e = Math.max(0, t - this.start);
    const mix = (a: Framing, b: Framing, k: number): Framing => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k });
    if (e < into) return mix(this.from, this.to, glide(e / into));
    if (e < into + hold) return this.to;
    return mix(this.to, { ...this.to, z: 1 }, glide((e - into - hold) / out));
  }
}

/** Da medida do palco para a tela: `p * z + (x, y)`. A borda do palco nunca entra no quadro. */
export function lensView(f: Framing, W: number, H: number, depth = 1): Framing {
  const z = 1 + (f.z - 1) * depth;
  const fit = (size: number, at: number, mid: number) => Math.max(size - size * z, Math.min(0, size * mid - at * z));
  return { x: fit(W, f.x, 0.5), y: fit(H, f.y, 0.58), z };
}
