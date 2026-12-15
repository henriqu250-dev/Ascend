// Desenho da cena do Jogo em pixels lógicos (o PixelCanvas amplia sem borrar).
// Céu, montanhas, pinheiros, estrada de terra; o herói à esquerda e os inimigos de hoje à direita.
import type { GameArea } from "../../../domain/game/engine.ts";
import type { Material } from "../../../domain/game/rules.ts";
import { drawText, textWidth } from "./font.ts";
import { AREA_COLORS, CLOUD, GOBLIN, HEART, HERO, HERO_HAND, INK, materialBand, ORC, PINE, shade, SLIME, swordSprite, type Sprite } from "./sprites.ts";

export const SCENE_W = 192;
export const SCENE_H = 128;
const GROUND = 104;

type ColorOf = (ch: string, row: number, col: number) => string | null;

export interface DrawOptions {
  /** Deitado (inimigo derrubado): girado 90° e apoiado no chão. */
  fallen?: boolean;
  alpha?: number;
  /** Espelha na horizontal. */
  flip?: boolean;
}

/** Desenha um sprite com o canto de cima à esquerda em (x, y). */
export function drawSprite(ctx: CanvasRenderingContext2D, s: Sprite, x: number, y: number, colorOf: ColorOf, opts: DrawOptions = {}): void {
  ctx.save();
  ctx.globalAlpha = opts.alpha ?? 1;
  for (let row = 0; row < s.h; row++) {
    for (let col = 0; col < s.w; col++) {
      const ch = s.rows[row]![col]!;
      if (ch === ".") continue;
      const color = colorOf(ch, row, col);
      if (!color) continue;
      ctx.fillStyle = color;
      const c = opts.flip ? s.w - 1 - col : col;
      // Deitado: a coluna vira linha (de baixo para cima) e a linha vira coluna.
      if (opts.fallen) ctx.fillRect(x + row, y + (s.w - 1 - c), 1, 1);
      else ctx.fillRect(x + c, y + row, 1, 1);
    }
  }
  ctx.restore();
}

export interface Gear {
  sword: Material;
  swordTier: number;
  armor: Material;
  armorTier: number;
}

/** Cor de cada papel da armadura (a: base, A: luz, d: sombra), por faixa nos materiais especiais. */
function armorColor(material: Material, ch: string, row: number, phase: number): string | null {
  const tone = ch === "d" ? 0 : ch === "A" ? 2 : 1;
  return materialBand(material, row, tone, phase);
}

export function heroColor(gear: Gear, phase = 0): ColorOf {
  const fixed: Record<string, string> = { k: INK, h: "#3b2a1a", s: "#f1c27d", S: "#d29b62", e: INK, p: "#34345a", b: "#3a2a20" };
  return (ch, row) => (ch === "a" || ch === "A" || ch === "d" ? armorColor(gear.armor, ch, row, phase) : (fixed[ch] ?? null));
}

export function swordColor(material: Material, phase = 0): ColorOf {
  return (ch, row, col) => {
    if (ch === "k") return INK;
    if (ch === "r") return "#5a3a22";
    if (ch === "g") return materialBand(material, row, 0, phase);
    if (ch === "W") return materialBand(material, row + col, 2, phase);
    if (ch === "d") return materialBand(material, row + col, 0, phase);
    return materialBand(material, row + col, 1, phase);
  };
}

/** Herói com a espada na mão; (x, y) é o canto de cima à esquerda do corpo. */
export function drawHero(ctx: CanvasRenderingContext2D, gear: Gear, x: number, y: number, phase = 0): void {
  if (gear.armorTier >= 6 || gear.swordTier >= 6) drawGlow(ctx, x, y, gear, phase);
  drawSprite(ctx, HERO, x, y, heroColor(gear, phase));
  // Espada pequena na mão: cabo, guarda e lâmina na diagonal para cima.
  const hx = x + HERO_HAND.x;
  const hy = y + HERO_HAND.y;
  const px = (dx: number, dy: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(hx + dx, hy + dy, 1, 1);
  };
  // Contorno da lâmina primeiro, depois a lâmina de 2 pixels, a guarda larga e o cabo.
  for (let i = 0; i < 6; i++) {
    px(2 + i, -1 - i, INK);
    px(4 + i, -3 - i, INK);
  }
  px(8, -8, INK);
  for (let i = 0; i < 6; i++) {
    px(2 + i, -2 - i, materialBand(gear.sword, i, 1, phase));
    px(3 + i, -2 - i, materialBand(gear.sword, i, 2, phase));
    px(3 + i, -1 - i, materialBand(gear.sword, i, 0, phase));
  }
  px(8, -7, materialBand(gear.sword, 6, 2, phase));
  const guard = materialBand(gear.sword, 0, 0, phase);
  px(0, -2, guard);
  px(1, -1, guard);
  px(2, 0, guard);
  px(1, 0, "#5a3a22");
  px(0, 1, "#5a3a22");
}

/** Brilho em volta do herói nos materiais prisma e cromática. */
function drawGlow(ctx: CanvasRenderingContext2D, x: number, y: number, gear: Gear, phase: number): void {
  ctx.save();
  ctx.globalAlpha = 0.35;
  for (let row = 0; row < HERO.h; row++) {
    for (let col = 0; col < HERO.w; col++) {
      if (HERO.rows[row]![col] !== "k") continue;
      ctx.fillStyle = materialBand(gear.armorTier >= 6 ? gear.armor : gear.sword, row, 2, phase);
      ctx.fillRect(x + col - 1, y + row, 1, 1);
      ctx.fillRect(x + col + 1, y + row, 1, 1);
    }
  }
  ctx.restore();
}

export interface SceneEnemy {
  area: GameArea;
  down: boolean;
}

function enemySprite(area: GameArea): Sprite {
  return area === "treino" ? ORC : area === "alimentacao" ? SLIME : GOBLIN;
}

function enemyColor(area: GameArea): ColorOf {
  const accent = AREA_COLORS[area];
  const maps: Record<GameArea, Record<string, string>> = {
    rotina: { k: INK, g: "#5fae4b", G: "#3f7f35", e: "#ffe14d", c: accent, C: shade(accent, -0.35) },
    alimentacao: { k: INK, l: shade(accent, 0.45), b: accent, d: shade(accent, -0.4), e: "#ffffff" },
    treino: { k: INK, o: "#4f7d3a", O: "#355a26", e: "#ff3b3b", t: "#f0ead2", c: accent, C: shade(accent, -0.35), m: "#9aa3ad" },
  };
  const map = maps[area];
  return (ch) => map[ch] ?? null;
}

/** Inimigo com os pés em (x, GROUND); derrubado, fica deitado e apagado. */
export function drawEnemy(ctx: CanvasRenderingContext2D, e: SceneEnemy, x: number, feet: number): void {
  const s = enemySprite(e.area);
  if (e.down) drawSprite(ctx, s, x, feet - s.w, enemyColor(e.area), { fallen: true, alpha: 0.55 });
  else drawSprite(ctx, s, x, feet - s.h, enemyColor(e.area));
}

/** Onde cada inimigo fica: até 10, em duas fileiras à direita do herói. */
export const MAX_ENEMIES_SHOWN = 10;
export function enemySlots(count: number): Array<{ x: number; feet: number }> {
  const shown = Math.min(count, MAX_ENEMIES_SHOWN);
  const slots: Array<{ x: number; feet: number }> = [];
  for (let i = 0; i < shown; i++) {
    const back = i % 2 === 1;
    const col = Math.floor(i / 2);
    slots.push({ x: 62 + col * 22 + (back ? 11 : 0), feet: back ? GROUND - 4 : GROUND + 4 });
  }
  // Os de trás primeiro, para os da frente ficarem por cima.
  return slots;
}

// ---------- Fundo ----------

const SKY = ["#17284a", "#1d3360", "#243f74", "#2c4f8a", "#365fa0", "#4675b5", "#5b8fca"];
const STARS = [
  [12, 4],
  [37, 9],
  [58, 3],
  [83, 12],
  [121, 5],
  [139, 15],
  [176, 7],
  [98, 20],
];

function ridge(points: ReadonlyArray<readonly [number, number]>, x: number): number {
  for (let i = 0; i < points.length - 1; i++) {
    const [x0, y0] = points[i]!;
    const [x1, y1] = points[i + 1]!;
    if (x >= x0 && x <= x1) return Math.round(y0 + ((y1 - y0) * (x - x0)) / (x1 - x0));
  }
  return points[points.length - 1]![1];
}

const FAR: Array<readonly [number, number]> = [
  [0, 70],
  [22, 52],
  [44, 66],
  [70, 40],
  [96, 62],
  [126, 46],
  [152, 64],
  [176, 44],
  [192, 58],
];
const NEAR: Array<readonly [number, number]> = [
  [0, 78],
  [30, 62],
  [58, 80],
  [92, 58],
  [124, 82],
  [160, 60],
  [192, 76],
];

export function drawBackground(ctx: CanvasRenderingContext2D): void {
  const band = Math.ceil(80 / SKY.length);
  SKY.forEach((c, i) => {
    ctx.fillStyle = c;
    ctx.fillRect(0, i * band, SCENE_W, band);
  });
  ctx.fillStyle = "#e9f0ff";
  for (const [x, y] of STARS) ctx.fillRect(x!, y!, 1, 1);
  const cloud: ColorOf = (ch) => (ch === "w" ? "#e8f1fb" : "#b9cde6");
  drawSprite(ctx, CLOUD, 78, 24, cloud);
  drawSprite(ctx, CLOUD, 104, 14, cloud);
  drawSprite(ctx, CLOUD, 150, 30, cloud, { alpha: 0.8 });

  for (let x = 0; x < SCENE_W; x++) {
    const top = ridge(FAR, x);
    ctx.fillStyle = "#4a6c9f";
    ctx.fillRect(x, top, 1, 92 - top);
    ctx.fillStyle = "#5d82b5";
    ctx.fillRect(x, top, 1, 1);
  }
  for (let x = 0; x < SCENE_W; x++) {
    const top = ridge(NEAR, x);
    ctx.fillStyle = "#30507e";
    ctx.fillRect(x, top, 1, 92 - top);
    // Neve só nos picos.
    if (top < 66) {
      ctx.fillStyle = "#dce8f6";
      ctx.fillRect(x, top, 1, Math.min(3, 66 - top));
    }
  }

  const pine: ColorOf = (ch) => ({ k: "#132f1f", g: "#2c6a3a", G: "#3f8a4c", t: "#5a3a22" })[ch] ?? null;
  for (const [x, y] of [
    [2, 72],
    [14, 76],
    [44, 74],
    [56, 78],
    [140, 75],
    [158, 72],
    [178, 77],
  ] as const) {
    drawSprite(ctx, PINE, x, y, pine);
  }

  // Grama, estrada e terra.
  ctx.fillStyle = "#3f8a3c";
  ctx.fillRect(0, 90, SCENE_W, 8);
  ctx.fillStyle = "#57a84a";
  for (let x = 1; x < SCENE_W; x += 7) ctx.fillRect(x, 90, 2, 1);
  ctx.fillStyle = "#f2d16b";
  for (const x of [9, 51, 133, 171]) ctx.fillRect(x, 94, 1, 1);
  ctx.fillStyle = "#c79f68";
  ctx.fillRect(0, 98, SCENE_W, 16);
  ctx.fillStyle = "#8c6a3c";
  ctx.fillRect(0, 98, SCENE_W, 1);
  ctx.fillStyle = "#b08850";
  for (let x = 3; x < SCENE_W; x += 11) ctx.fillRect(x, 103 + (x % 3) * 3, 2, 1);
  ctx.fillStyle = "#6e4426";
  ctx.fillRect(0, 114, SCENE_W, SCENE_H - 114);
  ctx.fillStyle = "#5a361e";
  for (let y = 116; y < SCENE_H; y += 5) for (let x = (y % 2) * 6; x < SCENE_W; x += 12) ctx.fillRect(x, y, 8, 1);
}

export interface SceneModel {
  gear: Gear;
  enemies: SceneEnemy[];
  wave: number;
  level: number;
  xp: number;
  xpMax: number;
  hp: number;
  hpMax: number;
  phase: number;
}

function bar(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, value: number, max: number, fill: string): void {
  ctx.fillStyle = INK;
  ctx.fillRect(x - 1, y - 1, w + 2, 6);
  ctx.fillStyle = "#3a3448";
  ctx.fillRect(x, y, w, 4);
  const filled = max > 0 ? Math.round((w * Math.max(0, Math.min(value, max))) / max) : 0;
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, filled, 4);
  ctx.fillStyle = shade(fill, 0.45);
  ctx.fillRect(x, y, filled, 1);
}

export function drawScene(ctx: CanvasRenderingContext2D, m: SceneModel): void {
  ctx.clearRect(0, 0, SCENE_W, SCENE_H);
  drawBackground(ctx);

  // Placar no alto à esquerda: onda, nível, XP e vida (os atalhos ficam à direita, por cima do canvas).
  drawText(ctx, `ONDA ${m.wave}`, 4, 2, "#ffffff", INK);
  drawText(ctx, `NÍVEL ${m.level}`, 4, 12, "#ffe47a", INK);
  bar(ctx, 4, 25, 60, m.xp, m.xpMax, "#f2c14e");
  drawSprite(ctx, HEART, 4, 32, (ch) => ({ k: INK, r: "#ff4f5e", R: "#ffb3ba" })[ch] ?? null);
  bar(ctx, 13, 33, 51, m.hp, m.hpMax, "#ff4f5e");

  drawHero(ctx, m.gear, 26, GROUND - HERO.h + 2, m.phase);

  const slots = enemySlots(m.enemies.length);
  // Fileira de trás primeiro.
  const order = m.enemies.slice(0, slots.length).map((e, i) => ({ e, slot: slots[i]! }));
  for (const { e, slot } of [...order].sort((a, b) => a.slot.feet - b.slot.feet)) drawEnemy(ctx, e, slot.x, slot.feet);
  if (m.enemies.length > slots.length) {
    const more = `+${m.enemies.length - slots.length}`;
    drawText(ctx, more, SCENE_W - 3 - textWidth(more), 116, "#ffffff", INK);
  }
}

/** Espada grande (Equipamento). */
export function drawBigSword(ctx: CanvasRenderingContext2D, material: Material, size: number, phase = 0): void {
  ctx.clearRect(0, 0, size, size);
  drawSprite(ctx, swordSprite(size), 0, 0, swordColor(material, phase));
}
