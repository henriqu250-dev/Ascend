// Pixel art do Jogo (J2, docs/jogo.md): desenhos próprios, pixel a pixel, sem arquivo de fora.
// Cada sprite é uma grade de letras; cada letra é um papel (contorno, pele, armadura...) que vira cor na hora de desenhar.
import type { Material } from "../../../domain/game/rules.ts";

export interface Sprite {
  w: number;
  h: number;
  rows: readonly string[];
}

export function sprite(rows: readonly string[]): Sprite {
  return { w: rows[0]?.length ?? 0, h: rows.length, rows };
}

/** Herói virado para a direita, sem a espada (ela é desenhada por cima, na mão em (10, 8)). */
export const HERO = sprite([
  "....kkkkk.....",
  "...khhhhhk....",
  "..khhhhhhhk...",
  "..khhsssesk...",
  "..kSsssssk....",
  "...kSsssk.....",
  "..kdaaaAak....",
  ".kdaaaaAaak...",
  ".kdaaaaAaask..",
  ".ksdaaaAaak...",
  "..kdddddddk...",
  "..kpppppppk...",
  "..kpppkpppk...",
  "..kpppkpppk...",
  "..kbbbkbbbk...",
  "..kkkkkkkkk...",
]);
export const HERO_HAND = { x: 10, y: 8 };

/** Goblin (Rotina), virado para a esquerda; o pano (c) leva a cor da área. */
export const GOBLIN = sprite([
  "k..........k",
  "kgk.kkkk.kgk",
  ".kgkggggkgk.",
  "..kgeggegk..",
  "..kggGGggk..",
  "...kgkkgk...",
  "..kcccccck..",
  ".kgcCcccCgk.",
  ".kgkccccckgk",
  "...kGGGGk...",
  "...kGkkGk...",
  "...kk..kk...",
]);

/** Gosma (Alimentação): o corpo leva a cor da área. */
export const SLIME = sprite([
  "....kkkk....",
  "..kkllllkk..",
  ".kllbbbbblk.",
  ".klbbbbbbbk.",
  "kbbekbbekbbk",
  "kbbbbbbbbbbk",
  "kbbbbkkbbbbk",
  "kdbbbbbbbbdk",
  ".kkkkkkkkkk.",
]);

/** Orc (Treino), maior, virado para a esquerda; a faixa e o cinto (c) levam a cor da área. */
export const ORC = sprite([
  "....kkkkkk......",
  "...kccccccck....",
  "..kooooooooook..",
  "..koeooooeoook..",
  "..koooOOoooook..",
  "..kotoooooOtok..",
  "...kooooooook...",
  ".kmmkoooooookmmk",
  "kmmmkooooooookmk",
  "kookoooOOooookok",
  "kookccccccccckok",
  ".kkkCcccccccCkk.",
  "...kOOOOOOOOk...",
  "...kOOOkOOOOk...",
  "...kOOOkkOOOk...",
  "..kkkkk..kkkkk..",
]);

export const PINE = sprite([
  "....k....",
  "...kgk...",
  "...kgk...",
  "..kgggk..",
  "..kgGgk..",
  ".kgggggk.",
  "..kgggk..",
  ".kggGggk.",
  "kgggggggk",
  ".kgggggk.",
  "kggGgggGk",
  "kgggggggk",
  "kkkkkkkkk",
  "...ktk...",
  "...ktk...",
  "...kkk...",
]);

export const CLOUD = sprite([
  "....wwww........",
  "..wwwwwwww.www..",
  ".wwwwwwwwwwwwww.",
  "wwwwwwwwwwwwwwww",
  ".LLLLLLLLLLLLLL.",
]);

export const ARMOR = sprite([
  "..kkk......kkk..",
  ".kAaak....kaaAk.",
  "kAaaaakkkkaaaaAk",
  "kAaaaaaaaaaaaadk",
  "kAaaaaaAaaaaaadk",
  ".kAaaaaAaaaaadk.",
  "..kAaaaAaaaaadk.",
  "..kAaaaAaaaaadk.",
  "..kAaaaAaaaaadk.",
  "..kddddddddddk..",
  "..kAaaaAaaaadk..",
  "..kAaaaAaaaadk..",
  "...kkkkkkkkkk...",
]);

export const HOUSE = sprite([
  ".....k.....",
  "....kwk....",
  "...kwwwk...",
  "..kwwwwwk..",
  ".kwwwwwwwk.",
  "kkwwwwwwwkk",
  ".kwwkkkwwk.",
  ".kwwkdkwwk.",
  ".kwwkdkwwk.",
  ".kkkkkkkkk.",
]);

export const HEART = sprite([".kk.kk.", "krrkrrk", "kRrrrrk", "krrrrrk", ".krrrk.", "..krk..", "...k..."]);

/** Espada na diagonal (cabo embaixo à esquerda, ponta em cima à direita), com contorno automático e 1 pixel de margem. */
export function swordSprite(size: number): Sprite {
  const grid = Array.from({ length: size }, () => Array.from({ length: size }, () => "."));
  const set = (x: number, y: number, c: string) => {
    if (x >= 1 && y >= 1 && x < size - 1 && y < size - 1) grid[y]![x] = c;
  };
  // Eixo da espada: (t, size − 1 − t).
  const axis = (t: number): [number, number] => [t, size - 1 - t];
  const hilt = Math.round(size * 0.32);
  const grip = Math.max(1, Math.round(size * 0.12));
  // Lâmina de 3 pixels: sombra, base e luz; ponta clara.
  for (let t = hilt + 1; t <= size - 4; t++) {
    const [x, y] = axis(t);
    set(x, y + 1, "d");
    set(x, y, "w");
    set(x + 1, y, "W");
  }
  const [tx, ty] = axis(size - 3);
  set(tx, ty, "W");
  // Guarda (perpendicular à lâmina), cabo e pomo.
  const [gx, gy] = axis(hilt);
  for (let k = -2; k <= 2; k++) set(gx + k, gy + k, "g");
  for (let i = 1; i <= grip; i++) set(...axis(hilt - i), "r");
  set(...axis(hilt - grip - 1), "g");
  return outlined(grid);
}

/** Acrescenta contorno ("k") em volta de tudo o que está preenchido. */
function outlined(grid: string[][]): Sprite {
  const h = grid.length;
  const w = grid[0]?.length ?? 0;
  const out = grid.map((row) => [...row]);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (grid[y]![x] !== ".") continue;
      const near = [
        [x - 1, y],
        [x + 1, y],
        [x, y - 1],
        [x, y + 1],
      ].some(([nx, ny]) => grid[ny!]?.[nx!] !== undefined && grid[ny!]![nx!] !== ".");
      if (near) out[y]![x] = "k";
    }
  }
  return sprite(out.map((r) => r.join("")));
}

// ---------- Cores ----------

export type Palette = Record<string, string>;

/** Três tons (escuro, base, claro) de cada material. Prisma e cromática usam faixas (veja materialBand). */
export const MATERIAL_TONES: Record<Material, readonly [string, string, string]> = {
  madeira: ["#6b4423", "#9a6634", "#c8955a"],
  pedra: ["#55585e", "#80848b", "#b0b4ba"],
  ferro: ["#5d6b78", "#97a6b4", "#dbe4ec"],
  ouro: ["#9a6b0c", "#e0aa24", "#ffe47a"],
  diamante: ["#1f8ea1", "#5fd4e4", "#d6fbff"],
  prisma: ["#8a5cff", "#ff5d8f", "#ffe36b"],
  cromatica: ["#3a2a7a", "#c86bff", "#ffffff"],
};

const PRISM = ["#ff5d7a", "#ffa94d", "#ffe36b", "#6be08a", "#5bb8ff", "#a07cff"];

/** Cor da faixa `row` de uma peça prisma ou cromática (tom 0 escuro, 1 base, 2 claro). `phase` gira as cores da cromática. */
export function materialBand(material: Material, row: number, tone: 0 | 1 | 2, phase = 0): string {
  if (material === "prisma") return tone === 0 ? shade(PRISM[row % PRISM.length]!, -0.35) : tone === 2 ? shade(PRISM[row % PRISM.length]!, 0.45) : PRISM[row % PRISM.length]!;
  if (material === "cromatica") {
    const hue = (row * 28 + phase) % 360;
    return `hsl(${hue} ${tone === 2 ? 100 : 90}% ${tone === 0 ? 38 : tone === 1 ? 62 : 88}%)`;
  }
  return MATERIAL_TONES[material][tone];
}

/** Clareia (+) ou escurece (−) uma cor #rrggbb. */
export function shade(hex: string, amount: number): string {
  const n = Number.parseInt(hex.slice(1), 16);
  const ch = (v: number) => Math.round(amount >= 0 ? v + (255 - v) * amount : v * (1 + amount));
  const r = ch((n >> 16) & 255);
  const g = ch((n >> 8) & 255);
  const b = ch(n & 255);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

/** Cores das áreas do app (as mesmas do resto do ASCEND). */
export const AREA_COLORS = { rotina: "#a07cff", treino: "#ff4f9a", alimentacao: "#3bd98a" } as const;

export const INK = "#14121c";
