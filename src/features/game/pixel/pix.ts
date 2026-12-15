// Tela de pixels do Jogo: um quadro RGBA na resolução da arte. Tudo é desenhado aqui, pixel a pixel,
// e só no fim vira imagem no canvas (ampliada sem borrar). Funciona igual no navegador e nos testes.

/** Cor 0xRRGGBB. */
export type RGB = number;

export class Pix {
  readonly w: number;
  readonly h: number;
  readonly data: Uint8ClampedArray<ArrayBuffer>;
  constructor(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.data = new Uint8ClampedArray(Math.max(0, w * h * 4));
  }

  inside(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < this.w && y < this.h;
  }

  /** Pinta um pixel; com `a` < 1, mistura com o que já está lá. */
  set(x: number, y: number, c: RGB, a = 1): void {
    x |= 0;
    y |= 0;
    if (!this.inside(x, y) || a <= 0) return;
    const i = (y * this.w + x) * 4;
    const r = (c >> 16) & 255;
    const g = (c >> 8) & 255;
    const b = c & 255;
    if (a >= 1 || this.data[i + 3] === 0) {
      this.data[i] = r;
      this.data[i + 1] = g;
      this.data[i + 2] = b;
      this.data[i + 3] = a >= 1 ? 255 : Math.round(a * 255);
      return;
    }
    this.data[i] = this.data[i]! + (r - this.data[i]!) * a;
    this.data[i + 1] = this.data[i + 1]! + (g - this.data[i + 1]!) * a;
    this.data[i + 2] = this.data[i + 2]! + (b - this.data[i + 2]!) * a;
    this.data[i + 3] = 255;
  }

  /** Cor do pixel, ou −1 se estiver vazio ou fora. */
  get(x: number, y: number): RGB {
    if (!this.inside(x, y)) return -1;
    const i = (y * this.w + x) * 4;
    if (this.data[i + 3] === 0) return -1;
    return (this.data[i]! << 16) | (this.data[i + 1]! << 8) | this.data[i + 2]!;
  }

  rect(x: number, y: number, w: number, h: number, c: RGB, a = 1): void {
    for (let yy = Math.max(0, y); yy < Math.min(this.h, y + h); yy++) for (let xx = Math.max(0, x); xx < Math.min(this.w, x + w); xx++) this.set(xx, yy, c, a);
  }

  /** Copia outro quadro por cima (pixels vazios não apagam). */
  blit(src: Pix, x: number, y: number): void {
    for (let yy = 0; yy < src.h; yy++) {
      for (let xx = 0; xx < src.w; xx++) {
        const i = (yy * src.w + xx) * 4;
        const a = src.data[i + 3]!;
        if (a === 0) continue;
        this.set(x + xx, y + yy, (src.data[i]! << 16) | (src.data[i + 1]! << 8) | src.data[i + 2]!, a / 255);
      }
    }
  }

  clone(): Pix {
    const p = new Pix(this.w, this.h);
    p.data.set(this.data);
    return p;
  }
}

export function hex(s: string): RGB {
  return Number.parseInt(s.replace("#", ""), 16);
}

/** Mistura a → b (t de 0 a 1). */
export function mix(a: RGB, b: RGB, t: number): RGB {
  const ch = (s: number) => Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * t);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

export function css(c: RGB): string {
  return `#${(c | (1 << 24)).toString(16).slice(1)}`;
}

/** Cor a partir de matiz (0–360), saturação e luz (0–1). */
export function hsl(h: number, s: number, l: number): RGB {
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))));
  return (f(0) << 16) | (f(8) << 8) | f(4);
}

/** Números pseudoaleatórios repetíveis: a mesma semente desenha sempre o mesmo cenário. */
export function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Xadrez 2×2 para transições entre faixas de cor (dither). */
export function checker(x: number, y: number): boolean {
  return ((x + y) & 1) === 0;
}

/** Matriz de Bayer 4×4 (0–15), para degradês com pontilhado. */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export function bayer(x: number, y: number): number {
  return (BAYER[(y & 3) * 4 + (x & 3)]! + 0.5) / 16;
}
