// Clipe de animação: quadros de uma folha com ritmo próprio. O quadro sai do tempo (não da tela), então o mesmo
// clipe roda igual em 60, 90 ou 120 Hz e em aparelhos lentos. Cada clipe tem o seu ritmo: quadros por segundo
// constantes (`fps`) ou uma duração para cada quadro (`durations`, para antecipação e desaceleração).

export type LoopMode = "loop" | "once" | "pingpong";

export interface ClipEvent {
  /** Posição na lista de quadros em que o evento dispara (quando o quadro começa). */
  frame: number;
  name: string;
}

export interface Clip {
  name: string;
  /** Índices dos quadros na folha, na ordem em que aparecem. */
  frames: readonly number[];
  fps?: number;
  /** Milissegundos de cada quadro (mesmo tamanho de `frames`); vence `fps`. */
  durations?: readonly number[];
  mode: LoopMode;
  events?: readonly ClipEvent[];
}

/** Duração de cada quadro (ms). */
export function frameDurations(c: Clip): number[] {
  if (c.durations) {
    if (c.durations.length !== c.frames.length) throw new Error(`clipe ${c.name}: durações e quadros não batem`);
    return c.durations.map((d) => Math.max(1, d));
  }
  const fps = c.fps ?? 8;
  if (!(fps > 0)) throw new Error(`clipe ${c.name}: fps inválido`);
  return c.frames.map(() => 1000 / fps);
}

/** Sequência de posições percorrida numa volta (vai e volta repete as pontas uma vez só). */
function order(c: Clip): number[] {
  const n = c.frames.length;
  const fwd = Array.from({ length: n }, (_, i) => i);
  return c.mode === "pingpong" && n > 2 ? [...fwd, ...fwd.slice(1, -1).reverse()] : fwd;
}

/** Duração de uma volta inteira (ms). */
export function clipDuration(c: Clip): number {
  const d = frameDurations(c);
  return order(c).reduce((s, i) => s + d[i]!, 0);
}

export interface FrameAt {
  /** Quadro da folha. */
  frame: number;
  /** Posição na lista `frames`. */
  index: number;
  /** Clipe de uma vez só que já terminou (fica no último quadro). */
  done: boolean;
}

/** Quadro do clipe `t` ms depois de começar. */
export function frameAt(c: Clip, t: number): FrameAt {
  if (c.frames.length === 0) throw new Error(`clipe ${c.name} sem quadros`);
  const d = frameDurations(c);
  const seq = order(c);
  const total = seq.reduce((s, i) => s + d[i]!, 0);
  let local = Math.max(0, t);
  if (c.mode === "once") {
    if (local >= total) {
      const index = seq.at(-1)!;
      return { frame: c.frames[index]!, index, done: true };
    }
  } else {
    local %= total;
  }
  for (const index of seq) {
    if (local < d[index]!) return { frame: c.frames[index]!, index, done: false };
    local -= d[index]!;
  }
  const index = seq.at(-1)!;
  return { frame: c.frames[index]!, index, done: c.mode === "once" };
}

/** Instantes (ms desde o começo do clipe, na primeira volta) em que cada posição começa. */
function starts(c: Clip): { index: number; at: number }[] {
  const d = frameDurations(c);
  let at = 0;
  return order(c).map((index) => {
    const s = { index, at };
    at += d[index]!;
    return s;
  });
}

/**
 * Eventos que disparam no intervalo (t0, t1] do clipe, em ordem, mesmo que o intervalo seja grande (um aparelho
 * travou): num loop, no máximo uma vez por volta; num clipe de uma vez só, cada evento no máximo uma vez.
 */
export function eventsBetween(c: Clip, t0: number, t1: number): string[] {
  if (!c.events?.length || t1 <= t0) return [];
  const total = clipDuration(c);
  const marks = starts(c);
  const out: { at: number; name: string }[] = [];
  // voltas que o intervalo toca (num salto enorme, só as duas últimas importam)
  const kEnd = c.mode === "once" ? 0 : Math.floor(t1 / total);
  const kStart = c.mode === "once" ? 0 : Math.max(Math.floor(Math.max(0, t0) / total), kEnd - 1);
  for (let k = kStart; k <= kEnd; k++) {
    for (const e of c.events) {
      for (const m of marks) {
        if (m.index !== e.frame) continue;
        const at = k * total + m.at;
        if (at > t0 && at <= t1) out.push({ at, name: e.name });
      }
    }
  }
  out.sort((a, b) => a.at - b.at);
  // um loop muito atrasado não repete o mesmo evento várias vezes
  const seen = new Set<string>();
  return out.filter((e) => (c.mode === "once" || !seen.has(e.name) ? (seen.add(e.name), true) : false)).map((e) => e.name);
}
