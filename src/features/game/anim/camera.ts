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
