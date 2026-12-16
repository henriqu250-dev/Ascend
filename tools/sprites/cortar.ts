// Cortador dos personagens do Jogo (executar com Bun: `bun tools/sprites/cortar.ts`).
//
// Recorta das pranchas de referência (art/referencias/, intactas) cada personagem, item e extra, SEM redesenhar:
// os pixels do desenho são copiados byte a byte. Só o fundo da prancha vira transparente:
//   1. preenchimento a partir da borda de cada painel, com a cor de fundo do painel (tolerância pequena);
//   2. manchas do fundo grudadas no contorno (mesma cor do fundo, nunca mais escuras que ele) também saem;
//   3. lobo espiritual, chama azul e as chamas do lich: o halo de brilho de fora vira translúcido
//      ("color to alpha" contra o fundo); composto sobre o fundo original, volta à cor da prancha (±1).
// Pets: além do recorte inteiro, uma versão pela metade (vizinho mais próximo), aprovada para acompanhar o herói.
// Herói: as três fileiras viram folhas de animação de 8 quadros, alinhados pelos pés.
// Saída: public/game/<categoria>/*.png e src/features/game/sprites/manifest.ts (gerado; não editar à mão).
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { decodePng, encodePng, type Image } from "./png.ts";

const root = path.resolve(import.meta.dirname ?? path.dirname(new URL(import.meta.url).pathname), "../..");
export const SOURCES = {
  mestre: "art/referencias/ASCEND_personagens/00_REFERENCIA_COMPLETA_original.png",
  anterior: "art/referencias/prancha-anterior.png",
} as const;
type SourceId = keyof typeof SOURCES;

type Rect = [number, number, number, number];

interface Section {
  id: string;
  category: "protagonista" | "npcs" | "monstros" | "bosses" | "pets" | "equipamentos" | "extras";
  source: SourceId;
  /** Interior do painel na prancha: x0, y0, x1, y1 (fim exclusivo). */
  rect: Rect;
  /** Nomes na ordem de leitura (fileira por fileira, da esquerda para a direita). */
  names: string[];
  /** Quantos itens por fileira (para separar fileiras). */
  rows: number[];
  minPx: number;
  /** Desenhos que se encostam na prancha: cada pixel vai para um lado da linha (nenhum é apagado). */
  splits?: { axis: "x" | "y"; at: number; box: Rect }[];
}

export const SECTIONS: Section[] = [
  {
    id: "protagonista", category: "protagonista", source: "mestre", rect: [28, 62, 748, 437], minPx: 400, rows: [8, 8, 8],
    names: [...[1, 2, 3, 4, 5, 6, 7, 8].map((i) => `frente-${i}`), ...[1, 2, 3, 4, 5, 6, 7, 8].map((i) => `lado-${i}`), ...[1, 2, 3, 4, 5, 6, 7, 8].map((i) => `costas-${i}`)],
  },
  { id: "npcs-moradores", category: "npcs", source: "mestre", rect: [790, 66, 1510, 214], minPx: 400, rows: [7], names: ["camponesa", "anciao", "fazendeiro", "cacadora", "bruxa", "cavaleiro", "sacerdotisa"] },
  { id: "npcs-especiais", category: "npcs", source: "mestre", rect: [790, 268, 1510, 437], minPx: 400, rows: [6], names: ["rei", "princesa", "guerreiro", "encapuzado", "mago", "aventureiro"] },
  {
    id: "monstros", category: "monstros", source: "mestre", rect: [28, 505, 806, 766], minPx: 400, rows: [7, 6],
    names: ["slime", "morcego", "goblin", "lobo", "esqueleto", "aranha", "morcego-pequeno", "javali", "diabrete", "cogumelo", "chama-azul", "flor", "fantasma"],
  },
  { id: "bosses", category: "bosses", source: "mestre", rect: [826, 490, 1510, 766], minPx: 400, rows: [3], names: ["dragao", "golem", "lich"] },
  { id: "pets", category: "pets", source: "mestre", rect: [30, 880, 1500, 1262], minPx: 400, rows: [6], names: ["caramelo", "gato", "raposa", "patinho", "lobo", "dragao"] },
  {
    id: "itens", category: "equipamentos", source: "anterior", rect: [625, 752, 1100, 925], minPx: 150, rows: [6, 5],
    names: ["espada", "arco", "cajado", "escudo", "pocao-vermelha", "pocao-azul", "chapeu", "armadura", "botas", "anel", "amuleto"],
  },
  {
    id: "extras", category: "extras", source: "anterior", rect: [1124, 756, 1652, 905], minPx: 150, rows: [7],
    names: ["bau", "barril", "placa", "poste", "fogueira", "estandarte", "flores"],
    splits: [
      { axis: "x", at: 1478, box: [1380, 756, 1580, 905] },
      { axis: "y", at: 850, box: [1578, 756, 1652, 905] },
    ],
  },
];

/** Brilho translúcido (aprovado em 16/12/2026). Áreas em coordenadas da prancha; sem área = halo inteiro de fora. */
export const GLOW: Record<string, Rect[] | "todo"> = {
  "pets/lobo": "todo",
  "monstros/chama-azul": "todo",
  "bosses/lich": [
    [1307, 505, 1363, 608],
    [1445, 492, 1512, 592],
  ],
};

export const BG_TOLERANCE = 16;
export const STAIN_DISTANCE = 34;

// ---------- utilidades ----------

function px(img: Image, x: number, y: number): [number, number, number, number] {
  const o = (y * img.width + x) * 4;
  return [img.data[o]!, img.data[o + 1]!, img.data[o + 2]!, img.data[o + 3]!];
}

/** Cor de fundo do painel: a mais comum na borda dele. */
export function panelBackground(img: Image, r: Rect): [number, number, number] {
  const count = new Map<string, number>();
  const add = (x: number, y: number) => {
    const [a, b, c] = px(img, x, y);
    const k = `${a},${b},${c}`;
    count.set(k, (count.get(k) ?? 0) + 1);
  };
  for (let x = r[0]; x < r[2]; x++) {
    add(x, r[1]);
    add(x, r[3] - 1);
  }
  for (let y = r[1]; y < r[3]; y++) {
    add(r[0], y);
    add(r[2] - 1, y);
  }
  const best = [...count.entries()].sort((a, b) => b[1] - a[1])[0]![0];
  return best.split(",").map(Number) as [number, number, number];
}

const dist = (c: ArrayLike<number>, bg: readonly number[]) => Math.sqrt((c[0]! - bg[0]!) ** 2 + (c[1]! - bg[1]!) ** 2 + (c[2]! - bg[2]!) ** 2);
const lum = (c: ArrayLike<number>) => 0.3 * c[0]! + 0.59 * c[1]! + 0.11 * c[2]!;

interface Piece {
  name: string;
  /** Retângulo na prancha (x, y, largura, altura). */
  src: { x: number; y: number; w: number; h: number };
  img: Image;
}

/** Recorta um painel: devolve as peças (personagens) na ordem de leitura. */
export function cutSection(sheet: Image, s: Section): { pieces: Piece[]; bg: [number, number, number]; dropped: number; droppedBoxes: string[] } {
  const [x0, y0, x1, y1] = s.rect;
  const w = x1 - x0;
  const h = y1 - y0;
  const bg = panelBackground(sheet, s.rect);
  const at = (x: number, y: number) => px(sheet, x0 + x, y0 + y);

  // 1. fundo por preenchimento a partir da borda
  const isBg = new Uint8Array(w * h);
  const near = (x: number, y: number) => dist(at(x, y), bg) <= BG_TOLERANCE;
  const stack: number[] = [];
  const seed = (x: number, y: number) => {
    const i = y * w + x;
    if (!isBg[i] && near(x, y)) {
      isBg[i] = 1;
      stack.push(i);
    }
  };
  for (let x = 0; x < w; x++) {
    seed(x, 0);
    seed(x, h - 1);
  }
  for (let y = 0; y < h; y++) {
    seed(0, y);
    seed(w - 1, y);
  }
  while (stack.length) {
    const i = stack.pop()!;
    const x = i % w;
    const y = (i - x) / w;
    if (x > 0) seed(x - 1, y);
    if (x < w - 1) seed(x + 1, y);
    if (y > 0) seed(x, y - 1);
    if (y < h - 1) seed(x, y + 1);
  }

  // 2. componentes do primeiro plano (vizinhança de 8)
  const label = new Int32Array(w * h);
  let next = 0;
  for (let start = 0; start < w * h; start++) {
    if (isBg[start] || label[start]) continue;
    const id = ++next;
    label[start] = id;
    const st = [start];
    while (st.length) {
      const i = st.pop()!;
      const x = i % w;
      const y = (i - x) / w;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx;
          const yy = y + dy;
          if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
          const j = yy * w + xx;
          if (!isBg[j] && !label[j]) {
            label[j] = id;
            st.push(j);
          }
        }
    }
  }
  for (const sp of s.splits ?? []) {
    const fresh = new Map<number, number>();
    for (let y = Math.max(0, sp.box[1] - y0); y < Math.min(h, sp.box[3] - y0); y++)
      for (let x = Math.max(0, sp.box[0] - x0); x < Math.min(w, sp.box[2] - x0); x++) {
        const i = y * w + x;
        const l = label[i]!;
        if (!l) continue;
        const far = sp.axis === "x" ? x0 + x >= sp.at : y0 + y >= sp.at;
        if (!far) continue;
        if (!fresh.has(l)) fresh.set(l, ++next);
        label[i] = fresh.get(l)!;
      }
  }
  const stats = new Map<number, { id: number; n: number; x0: number; y0: number; x1: number; y1: number }>();
  for (let i = 0; i < w * h; i++) {
    const l = label[i]!;
    if (!l) continue;
    const x = i % w;
    const y = (i - x) / w;
    const c = stats.get(l) ?? { id: l, n: 0, x0: w, y0: h, x1: 0, y1: 0 };
    c.n++;
    c.x0 = Math.min(c.x0, x);
    c.y0 = Math.min(c.y0, y);
    c.x1 = Math.max(c.x1, x);
    c.y1 = Math.max(c.y1, y);
    stats.set(l, c);
  }
  const comps = [...stats.values()];
  // peças grandes; tiras de borda e títulos (baixas e largas) ficam de fora
  const big = comps.filter((c) => c.n >= s.minPx && c.y1 - c.y0 >= 24 && (c.x1 - c.x0) / (c.y1 - c.y0 + 1) < 6);
  const small = comps.filter((c) => !big.includes(c));
  // partículas soltas (faíscas, gotas, brilhos) vão para a peça grande mais próxima
  const owner = new Map<number, number>();
  let dropped = 0;
  const droppedBoxes: string[] = [];
  for (const sm of small) {
    // tiras finas (bordas, títulos) e o que encosta na borda do painel nunca são parte de um desenho
    const sw = sm.x1 - sm.x0 + 1;
    const sh = sm.y1 - sm.y0 + 1;
    const strip = sw / sh > 6 || sh / sw > 6 || sm.x0 === 0 || sm.y0 === 0 || sm.x1 === w - 1 || sm.y1 === h - 1;
    const host = strip ? undefined : big.find((b) => sm.x0 >= b.x0 - 14 && sm.x1 <= b.x1 + 14 && sm.y0 >= b.y0 - 30 && sm.y1 <= b.y1 + 8);
    if (host) owner.set(sm.id, host.id);
    else {
      dropped += sm.n;
      droppedBoxes.push(`x${x0 + sm.x0}-${x0 + sm.x1} y${y0 + sm.y0}-${y0 + sm.y1} (${sm.n}px)`);
    }
  }
  // ordem de leitura: fileiras pela altura do centro, depois da esquerda para a direita
  const byY = [...big].sort((a, b) => a.y0 + a.y1 - (b.y0 + b.y1));
  const ordered: typeof big = [];
  let k = 0;
  for (const n of s.rows) {
    ordered.push(...byY.slice(k, k + n).sort((a, b) => a.x0 + a.x1 - (b.x0 + b.x1)));
    k += n;
  }
  if (big.length !== s.names.length) throw new Error(`${s.id}: achei ${big.length} peças, esperava ${s.names.length}`);

  const pieces: Piece[] = ordered.map((b, idx) => {
    const ids = new Set([b.id, ...[...owner.entries()].filter(([, o]) => o === b.id).map(([sid]) => sid)]);
    let bx0 = w, by0 = h, bx1 = 0, by1 = 0;
    for (let i = 0; i < w * h; i++)
      if (ids.has(label[i]!)) {
        const x = i % w;
        const y = (i - x) / w;
        bx0 = Math.min(bx0, x);
        by0 = Math.min(by0, y);
        bx1 = Math.max(bx1, x);
        by1 = Math.max(by1, y);
      }
    const pw = bx1 - bx0 + 1;
    const ph = by1 - by0 + 1;
    const data = new Uint8Array(pw * ph * 4);
    for (let y = 0; y < ph; y++)
      for (let x = 0; x < pw; x++) {
        const i = (by0 + y) * w + (bx0 + x);
        if (!ids.has(label[i]!)) continue;
        const c = at(bx0 + x, by0 + y);
        const o = (y * pw + x) * 4;
        data[o] = c[0];
        data[o + 1] = c[1];
        data[o + 2] = c[2];
        data[o + 3] = 255;
      }
    const img = { width: pw, height: ph, data };
    return { name: s.names[idx]!, src: { x: x0 + bx0, y: y0 + by0, w: pw, h: ph }, img };
  });
  return { pieces, bg, dropped, droppedBoxes };
}

/** Tira manchas do fundo grudadas por fora: pixels da cor do fundo (nunca mais escuros) ligados à transparência. */
export function removeStains(img: Image, bg: readonly number[]): number {
  const { width: w, height: h, data } = img;
  const bgLum = lum(bg);
  const stainlike = (i: number) => data[i * 4 + 3] === 255 && dist(data.subarray(i * 4, i * 4 + 3), bg) <= STAIN_DISTANCE && lum(data.subarray(i * 4, i * 4 + 3)) >= bgLum - 2;
  const transparent = (x: number, y: number) => x < 0 || y < 0 || x >= w || y >= h || data[(y * w + x) * 4 + 3] === 0;
  const st: number[] = [];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (stainlike(i) && (transparent(x - 1, y) || transparent(x + 1, y) || transparent(x, y - 1) || transparent(x, y + 1))) st.push(i);
    }
  let removed = 0;
  while (st.length) {
    const i = st.pop()!;
    if (data[i * 4 + 3] === 0) continue;
    data[i * 4] = data[i * 4 + 1] = data[i * 4 + 2] = data[i * 4 + 3] = 0;
    removed++;
    const x = i % w;
    const y = (i - x) / w;
    for (const [xx, yy] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]] as const)
      if (xx >= 0 && yy >= 0 && xx < w && yy < h && stainlike(yy * w + xx)) st.push(yy * w + xx);
  }
  return removed;
}

/** Brilho translúcido no halo de fora (contorno escuro, partes claras e 3 px em volta delas ficam como estão). */
export function glowToAlpha(img: Image, bg: readonly number[], src: { x: number; y: number }, areas: Rect[] | "todo"): number {
  const { width: w, height: h, data } = img;
  const n = w * h;
  const alphaOf = (i: number) => {
    let a = 0;
    for (let c = 0; c < 3; c++) {
      const v = data[i * 4 + c]!;
      const b = bg[c]!;
      a = Math.max(a, v > b ? (v - b) / (255 - b) : v < b ? (b - v) / b : 0);
    }
    return a;
  };
  const inArea = (x: number, y: number) => areas === "todo" || areas.some(([ax0, ay0, ax1, ay1]) => src.x + x >= ax0 && src.x + x < ax1 && src.y + y >= ay0 && src.y + y < ay1);
  const opaque = (i: number) => data[i * 4 + 3] === 255;
  const darker = (i: number) => data[i * 4]! <= bg[0]! + 2 && data[i * 4 + 1]! <= bg[1]! + 2 && data[i * 4 + 2]! <= bg[2]! + 2;
  let prot = new Uint8Array(n);
  for (let i = 0; i < n; i++) if (opaque(i) && (alphaOf(i) >= 0.85 || darker(i))) prot[i] = 1;
  for (let r = 0; r < 3; r++) {
    const nx = prot.slice();
    for (let i = 0; i < n; i++) {
      if (!prot[i]) continue;
      const x = i % w;
      if (x > 0) nx[i - 1] = 1;
      if (x < w - 1) nx[i + 1] = 1;
      if (i >= w) nx[i - w] = 1;
      if (i < n - w) nx[i + w] = 1;
    }
    prot = nx;
  }
  // reaplica "mais escuro que o fundo" (contorno) depois da dilatação, sem dilatar
  const flood = new Uint8Array(n);
  const can = (i: number) => opaque(i) && !prot[i] && !darker(i) && inArea(i % w, Math.floor(i / w));
  const st: number[] = [];
  for (let i = 0; i < n; i++) {
    if (!can(i)) continue;
    const x = i % w;
    const y = (i - x) / w;
    const outside = (xx: number, yy: number) => xx < 0 || yy < 0 || xx >= w || yy >= h || !opaque(yy * w + xx);
    if (outside(x - 1, y) || outside(x + 1, y) || outside(x, y - 1) || outside(x, y + 1)) {
      flood[i] = 1;
      st.push(i);
    }
  }
  while (st.length) {
    const i = st.pop()!;
    const x = i % w;
    for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) {
      if (j < 0 || j >= n || flood[j] || !can(j)) continue;
      flood[j] = 1;
      st.push(j);
    }
  }
  let changed = 0;
  for (let i = 0; i < n; i++) {
    if (!flood[i]) continue;
    const a = Math.max(alphaOf(i), 1e-6);
    for (let c = 0; c < 3; c++) {
      const v = (data[i * 4 + c]! - bg[c]!) / a + bg[c]!;
      data[i * 4 + c] = Math.max(0, Math.min(255, Math.round(v)));
    }
    data[i * 4 + 3] = Math.round(a * 255);
    changed++;
  }
  return changed;
}

/** Metade do tamanho, pelo vizinho mais próximo (pega o pixel de cima à esquerda de cada bloco 2x2). */
export function halve(img: Image): Image {
  const w = Math.floor(img.width / 2);
  const h = Math.floor(img.height / 2);
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) data.set(img.data.subarray(((2 * y) * img.width + 2 * x) * 4, ((2 * y) * img.width + 2 * x) * 4 + 4), (y * w + x) * 4);
  return { width: w, height: h, data };
}

/** Pés: centro da linha mais baixa com pixel opaco. */
function feetOf(img: Image): { x: number; y: number } {
  for (let y = img.height - 1; y >= 0; y--) {
    let minX = -1;
    let maxX = -1;
    for (let x = 0; x < img.width; x++)
      if (img.data[(y * img.width + x) * 4 + 3]! > 0) {
        if (minX < 0) minX = x;
        maxX = x;
      }
    if (minX >= 0) return { x: Math.round((minX + maxX) / 2), y };
  }
  return { x: Math.round(img.width / 2), y: img.height - 1 };
}

/** Folha de animação: quadros lado a lado em células iguais, pés no mesmo ponto. */
function sheetOf(frames: Image[]): { img: Image; cell: { w: number; h: number }; feet: { x: number; y: number } } {
  const feet = frames.map(feetOf);
  const left = Math.max(...feet.map((f) => f.x));
  const up = Math.max(...feet.map((f) => f.y));
  const cw = Math.max(...frames.map((f, i) => left - feet[i]!.x + f.width));
  const ch = Math.max(...frames.map((f, i) => up - feet[i]!.y + f.height));
  const data = new Uint8Array(cw * frames.length * ch * 4);
  frames.forEach((f, i) => {
    const ox = i * cw + (left - feet[i]!.x);
    const oy = up - feet[i]!.y;
    for (let y = 0; y < f.height; y++)
      for (let x = 0; x < f.width; x++) {
        const s = (y * f.width + x) * 4;
        const d = ((oy + y) * cw * frames.length + ox + x) * 4;
        data.set(f.data.subarray(s, s + 4), d);
      }
  });
  return { img: { width: cw * frames.length, height: ch, data }, cell: { w: cw, h: ch }, feet: { x: left, y: up } };
}

// ---------- execução ----------

export interface ManifestEntry {
  file: string;
  w: number;
  h: number;
  /** Pés (ponto de apoio) dentro da imagem. */
  feet: { x: number; y: number };
  /** De onde saiu na prancha. */
  source: SourceId;
  src: { x: number; y: number; w: number; h: number };
  /** Quantos quadros (folhas de animação) e o tamanho de cada um. */
  frames?: number;
  cell?: { w: number; h: number };
  half?: boolean;
  glow?: boolean;
}

function main() {
  // limpa só o que este script gera (o cenário, em public/game/cenario, vem de tools/arte/cenario.py)
  for (const dir of ["protagonista", "npcs", "monstros", "bosses", "pets", "equipamentos", "extras"]) rmSync(path.join(root, "public/game", dir), { recursive: true, force: true });
  const sheets = Object.fromEntries(Object.entries(SOURCES).map(([k, f]) => [k, decodePng(new Uint8Array(readFileSync(path.join(root, f))))])) as Record<SourceId, Image>;
  const manifest: Record<string, ManifestEntry> = {};
  const write = (key: string, img: Image, extra: Omit<ManifestEntry, "file" | "w" | "h">) => {
    const file = `game/${key}.png`;
    mkdirSync(path.dirname(path.join(root, "public", file)), { recursive: true });
    writeFileSync(path.join(root, "public", file), encodePng(img));
    manifest[key] = { file, w: img.width, h: img.height, ...extra };
  };
  const report: string[] = [];
  for (const s of SECTIONS) {
    const { pieces, bg, dropped, droppedBoxes } = cutSection(sheets[s.source], s);
    report.push(`${s.id}: ${pieces.length} peças, fundo ${bg.join(",")}, pixels soltos descartados: ${dropped}`);
    if (process.env.DEBUG_CORTE) for (const b of droppedBoxes) report.push(`    descartado ${b}`);
    for (const p of pieces) {
      const glow = GLOW[`${s.category}/${p.name}`];
      if (glow) report.push(`  ${s.category}/${p.name}: ${glowToAlpha(p.img, bg, p.src, glow)} pixels de brilho translúcido`);
      removeStains(p.img, bg);
    }
    if (s.category === "protagonista") {
      for (const dir of ["frente", "lado", "costas"]) {
        const frames = pieces.filter((p) => p.name.startsWith(`${dir}-`));
        const sh = sheetOf(frames.map((p) => p.img));
        write(`protagonista/${dir}`, sh.img, { feet: sh.feet, source: s.source, src: frames[0]!.src, frames: frames.length, cell: sh.cell });
        for (const p of frames) write(`protagonista/quadros/${p.name}`, p.img, { feet: feetOf(p.img), source: s.source, src: p.src });
      }
      continue;
    }
    for (const p of pieces) {
      const key = `${s.category}/${p.name}`;
      const glow = GLOW[key];
      write(key, p.img, { feet: feetOf(p.img), source: s.source, src: p.src, ...(glow ? { glow: true } : {}) });
      if (s.category === "pets") {
        const half = halve(p.img);
        write(`${key}-metade`, half, { feet: feetOf(half), source: s.source, src: p.src, half: true, ...(glow ? { glow: true } : {}) });
      }
    }
  }
  const backgrounds = Object.fromEntries(SECTIONS.map((s) => [s.id, panelBackground(sheets[s.source], s.rect)]));
  const ts = [
    "// GERADO por tools/sprites/cortar.ts a partir de art/referencias/. Não editar à mão.",
    "export interface SpriteEntry { file: string; w: number; h: number; feet: { x: number; y: number }; source: \"mestre\" | \"anterior\"; src: { x: number; y: number; w: number; h: number }; frames?: number; cell?: { w: number; h: number }; half?: boolean; glow?: boolean }",
    `export const SPRITES = ${JSON.stringify(manifest, null, 2)} as const satisfies Record<string, SpriteEntry>;`,
    "export type SpriteKey = keyof typeof SPRITES;",
    `/** Cor de fundo de cada painel da prancha (usada no teste de fidelidade). */`,
    `export const PANEL_BG = ${JSON.stringify(backgrounds)} as const;`,
    "",
  ].join("\n");
  writeFileSync(path.join(root, "src/features/game/sprites/manifest.ts"), ts);
  console.log(report.join("\n"));
  console.log(`${Object.keys(manifest).length} imagens em public/game/`);
}

if (import.meta.main) main();
