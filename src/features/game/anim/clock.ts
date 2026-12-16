// Relógio do jogo (Etapa 1 de animação, 16/12/2026). Avança junto com o tempo real, mas pode congelar por alguns
// milissegundos (o "congelamento" no impacto de um golpe). Todas as animações do mundo leem este relógio, então
// tudo para junto e volta junto; a interface usa o tempo real. Sem estado global: um relógio por tela.

export class GameClock {
  /** Instante real em que o relógio começou (ms). */
  readonly origin: number;
  /** Intervalos congelados, em tempo real, em ordem e sem sobreposição. */
  private readonly frozen: { start: number; end: number }[] = [];

  constructor(origin: number) {
    this.origin = origin;
  }

  /** Congela o tempo do jogo de `real` até `real + ms` (estende se já houver congelamento em curso). */
  freeze(real: number, ms: number): void {
    if (ms <= 0) return;
    const last = this.frozen.at(-1);
    if (last && real <= last.end) last.end = Math.max(last.end, real + ms);
    else this.frozen.push({ start: real, end: real + ms });
  }

  isFrozen(real: number): boolean {
    return this.frozen.some((f) => real >= f.start && real < f.end);
  }

  /** Tempo do jogo (ms desde o começo) num instante real: o tempo real menos o que ficou congelado. */
  at(real: number): number {
    let paused = 0;
    for (const f of this.frozen) {
      if (real <= f.start) break;
      paused += Math.min(real, f.end) - f.start;
    }
    return Math.max(0, real - this.origin - paused);
  }

  /** Instante real em que o relógio do jogo chega a `game` (para marcar eventos futuros). */
  realOf(game: number): number {
    let real = this.origin + game;
    for (const f of this.frozen) {
      if (real <= f.start) break;
      real += f.end - f.start;
    }
    return real;
  }
}
