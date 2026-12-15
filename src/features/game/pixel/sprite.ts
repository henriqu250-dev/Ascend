// Sprites: grades de letras. Cada letra é uma parte (cabelo, armadura, capa...) que recebe uma rampa de cor;
// o sombreado sai da forma (luz de cima à esquerda: borda de cima/esquerda clareia, de baixo/direita escurece)
// e o contorno é posto em volta de tudo. Assim a armadura troca de material sem redesenhar o herói.
import { OUTLINE, type Ramp } from "./palette.ts";
import { Pix, type RGB } from "./pix.ts";

export interface Sprite {
  readonly w: number;
  readonly h: number;
  readonly rows: readonly string[];
}

export function sprite(text: string): Sprite {
  const rows = text
    .split("\n")
    .map((r) => r.trimEnd())
    .filter((r) => r.trim().length > 0)
    .map((r) => r.trim());
  const w = Math.max(...rows.map((r) => r.length));
  return { w, h: rows.length, rows: rows.map((r) => r.padEnd(w, ".")) };
}

/** A mesma grade com cada letra repetida f × f: o sombreado e o contorno, feitos depois, continuam finos (1 pixel). */
export function upscaleGrid(s: Sprite, f: number): Sprite {
  if (f === 1) return s;
  const rows: string[] = [];
  for (const row of s.rows) {
    const wide = [...row].map((c) => c.repeat(f)).join("");
    for (let i = 0; i < f; i++) rows.push(wide);
  }
  return { w: s.w * f, h: s.h * f, rows };
}

/**
 * Como pintar uma letra:
 * - `color`: cor fixa;
 * - `ramp`: rampa (ou função da posição, para prisma e cromática) com sombreado automático a partir de `base` (padrão 2);
 *   `shade` fixa o tom e desliga o automático; `region` junta letras na mesma parte (para o sombreado).
 */
export type Paint = { color: RGB } | { ramp: Ramp | ((x: number, y: number) => Ramp); base?: number; shade?: number; region?: string };
export type Legend = Readonly<Record<string, Paint>>;

export interface RenderOptions {
  /** Contorno em volta (padrão: o contorno escuro do jogo; `null` desliga). */
  outline?: RGB | null;
}

/** Desenha o sprite num quadro novo do tamanho dele + 1 pixel de margem para o contorno. */
export function renderSprite(s: Sprite, legend: Legend, opts: RenderOptions = {}): Pix {
  const out = new Pix(s.w + 2, s.h + 2);
  const at = (x: number, y: number) => (y >= 0 && y < s.h && x >= 0 && x < s.w ? s.rows[y]![x]! : ".");
  const regionOf = (ch: string): string | null => {
    if (ch === ".") return null;
    const p = legend[ch];
    if (!p) return null;
    return "region" in p && p.region ? p.region : ch;
  };
  for (let y = 0; y < s.h; y++) {
    for (let x = 0; x < s.w; x++) {
      const ch = at(x, y);
      const p = legend[ch];
      if (!p) continue;
      if ("color" in p) {
        out.set(x + 1, y + 1, p.color);
        continue;
      }
      const r = typeof p.ramp === "function" ? p.ramp(x, y) : p.ramp;
      let idx = p.base ?? 2;
      if (p.shade !== undefined) idx = p.shade;
      else {
        const me = regionOf(ch);
        const same = (nx: number, ny: number) => regionOf(at(nx, ny)) === me;
        const up = !same(x, y - 1);
        const left = !same(x - 1, y);
        const down = !same(x, y + 1);
        const right = !same(x + 1, y);
        if (up) idx += 1;
        if (left) idx += 1;
        if (down) idx -= 1;
        if (right) idx -= 1;
        if (up && left && !down && !right) idx = Math.max(idx, (p.base ?? 2) + 2);
      }
      out.set(x + 1, y + 1, r[Math.max(0, Math.min(4, idx)) as 0 | 1 | 2 | 3 | 4]);
    }
  }
  const outline = opts.outline === undefined ? OUTLINE : opts.outline;
  if (outline !== null) addOutline(out, outline);
  return out;
}

/** Contorno: pinta os pixels vazios encostados (em cruz) em algo desenhado. */
export function addOutline(p: Pix, color: RGB): void {
  const filled = (x: number, y: number) => p.inside(x, y) && p.data[(y * p.w + x) * 4 + 3]! > 0;
  const marks: number[] = [];
  for (let y = 0; y < p.h; y++) {
    for (let x = 0; x < p.w; x++) {
      if (filled(x, y)) continue;
      if (filled(x - 1, y) || filled(x + 1, y) || filled(x, y - 1) || filled(x, y + 1)) marks.push(x, y);
    }
  }
  for (let i = 0; i < marks.length; i += 2) p.set(marks[i]!, marks[i + 1]!, color);
}

/** Espelha na horizontal. */
export function flipX(src: Pix): Pix {
  const out = new Pix(src.w, src.h);
  for (let y = 0; y < src.h; y++) {
    for (let x = 0; x < src.w; x++) {
      const i = (y * src.w + x) * 4;
      const j = (y * src.w + (src.w - 1 - x)) * 4;
      out.data[j] = src.data[i]!;
      out.data[j + 1] = src.data[i + 1]!;
      out.data[j + 2] = src.data[i + 2]!;
      out.data[j + 3] = src.data[i + 3]!;
    }
  }
  return out;
}

/** Gira 90° (sentido horário com `cw`), para o monstro derrubado deitar. */
export function rotate90(src: Pix, cw = true): Pix {
  const out = new Pix(src.h, src.w);
  for (let y = 0; y < src.h; y++) {
    for (let x = 0; x < src.w; x++) {
      const i = (y * src.w + x) * 4;
      const nx = cw ? src.h - 1 - y : y;
      const ny = cw ? x : src.w - 1 - x;
      const j = (ny * out.w + nx) * 4;
      for (let k = 0; k < 4; k++) out.data[j + k] = src.data[i + k]!;
    }
  }
  return out;
}

/** Tira parte da cor (mistura com cinza) e escurece: o derrubado fica apagado. */
export function faded(src: Pix, amount = 0.55): Pix {
  const out = src.clone();
  for (let i = 0; i < out.data.length; i += 4) {
    if (out.data[i + 3] === 0) continue;
    const g = (out.data[i]! * 0.3 + out.data[i + 1]! * 0.59 + out.data[i + 2]! * 0.11) * 0.8;
    for (let k = 0; k < 3; k++) out.data[i + k] = out.data[i + k]! + (g - out.data[i + k]!) * amount;
  }
  return out;
}

/** Amplia por um fator inteiro (cada pixel vira um quadrado). */
export function scaled(src: Pix, f: number): Pix {
  const out = new Pix(src.w * f, src.h * f);
  for (let y = 0; y < out.h; y++) {
    for (let x = 0; x < out.w; x++) {
      const i = (((y / f) | 0) * src.w + ((x / f) | 0)) * 4;
      const j = (y * out.w + x) * 4;
      for (let k = 0; k < 4; k++) out.data[j + k] = src.data[i + k]!;
    }
  }
  return out;
}
