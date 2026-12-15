// Tela de combate (onda de hoje), em retrato ou paisagem: o cenário inteiro, o herói à esquerda e os monstros
// do dia em até 3 fileiras na estrada; em cima, vida, XP e nível; o placar da onda; os atalhos da espada e da casinha.
import type { Material } from "../../../domain/game/rules.ts";
import { HERO_HAND, heroPix, HOUSE_ICON, iconPix, HEART, STAR, monsterPix, swordGrip, swordIconPix, swordPix, type MonsterKind } from "./art.ts";
import { drawText, drawTextCentered, fitText, textWidth } from "./font.ts";
import { bar, iconButton, marker, panel, woodPlank, type Rect } from "./hud.ts";
import { drawLandscape, groundShadow, type Bands } from "./landscape.ts";
import { OUTLINE, RAMPS } from "./palette.ts";
import { Pix } from "./pix.ts";

export interface BattleEnemy {
  kind: MonsterKind;
  down: boolean;
}

export interface BattleInfo {
  title: string;
  line: string;
  status: string;
  /** Texto do botão (ex.: "ROTINA ›"). */
  go: string;
}

export interface BattleModel {
  sword: Material;
  armor: Material;
  enemies: readonly BattleEnemy[];
  wave: number;
  level: number;
  xp: number;
  xpMax: number;
  hp: number;
  hpMax: number;
  done: number;
  missed: number;
  clean: boolean;
  selected: number | null;
  info: BattleInfo | null;
}

export interface EnemySlot {
  index: number;
  kind: MonsterKind;
  /** Pés (centro embaixo). */
  feet: { x: number; y: number };
  /** Área de toque. */
  hit: Rect;
}

export interface BattleLayout {
  W: number;
  H: number;
  bands: Bands;
  hud: Rect;
  score: Rect;
  sword: Rect;
  house: Rect;
  hero: { x: number; y: number };
  slots: EnemySlot[];
  hidden: number;
  info: Rect;
  go: Rect;
}

const MONSTER_SIZE: Record<MonsterKind, { w: number; h: number }> = { goblin: { w: 22, h: 21 }, orc: { w: 31, h: 29 }, slime: { w: 18, h: 14 } };

export function battleBands(H: number): Bands {
  const soilTop = H - Math.max(14, Math.round(H * 0.09));
  const pathBottom = soilTop - Math.max(14, Math.round(H * 0.07));
  const pathTop = pathBottom - Math.max(44, Math.round(H * 0.15));
  const horizon = pathTop - Math.max(40, Math.round(H * 0.19));
  return { horizon, pathTop, pathBottom, soilTop };
}

export function battleLayout(W: number, H: number, kinds: readonly MonsterKind[]): BattleLayout {
  const bands = battleBands(H);
  const hud: Rect = { x: 3, y: 3, w: Math.min(100, Math.round(W * 0.58)), h: 36 };
  const btn = 22;
  const sword: Rect = { x: W - btn - 3, y: 3, w: btn, h: btn };
  const house: Rect = { x: W - btn - 3, y: 3 + btn + 3, w: btn, h: btn };
  const score: Rect = { x: Math.round(W / 2 - 34), y: hud.y + hud.h + 6, w: 68, h: 30 };

  const pathH = bands.pathBottom - bands.pathTop;
  const heroFeet = bands.pathTop + Math.round(pathH * 0.66);
  const hero = { x: Math.max(4, Math.round(W * 0.05)), y: heroFeet - 33 };

  // Monstros: fileira do meio primeiro, depois a da frente, depois a de trás.
  const startX = hero.x + 46;
  const avail = W - 6 - startX;
  const perRow = Math.max(2, Math.floor(avail / 21));
  const rowFeet = [bands.pathTop + Math.round(pathH * 0.66), bands.pathTop + Math.round(pathH * 0.95), bands.pathTop + Math.round(pathH * 0.36)];
  const shown = Math.min(kinds.length, perRow * 3);
  const rows: number[][] = [[], [], []];
  for (let i = 0; i < shown; i++) rows[[0, 1, 2][Math.floor(i / perRow)]!]!.push(i);
  // Equilibra: se a fileira do meio está cheia e a da frente vazia, divide.
  if (rows[1]!.length === 0 && rows[0]!.length > 3) rows[1] = rows[0]!.splice(Math.ceil(rows[0]!.length / 2));
  const slots: EnemySlot[] = [];
  rows.forEach((members, r) => {
    const n = members.length;
    const total = members.reduce((sum, i) => sum + MONSTER_SIZE[kinds[i]!].w, 0);
    const gap = Math.max(1, (avail - total) / Math.max(n, 1));
    let cursor = startX + gap / 2 + (r === 1 ? -4 : r === 2 ? 5 : 0);
    members.forEach((index) => {
      const kind = kinds[index]!;
      const size = MONSTER_SIZE[kind];
      const cx = Math.round(cursor + size.w / 2);
      cursor += size.w + gap;
      const feet = { x: cx, y: rowFeet[r]! };
      const hw = Math.max(size.w, 21);
      const hh = Math.max(size.h, 21);
      slots.push({ index, kind, feet, hit: { x: cx - Math.round(hw / 2), y: feet.y - hh, w: hw, h: hh } });
    });
  });
  const infoH = Math.min(H - bands.pathBottom - 1, 44);
  const info: Rect = { x: 3, y: H - infoH - 3, w: W - 6, h: infoH };
  const go: Rect = { x: info.x + info.w - 46, y: info.y + Math.round((info.h - 22) / 2), w: 42, h: 22 };
  return { W, H, bands, hud, score, sword, house, hero, slots, hidden: kinds.length - shown, info, go };
}

let backdrop: { key: string; pix: Pix } | null = null;

/** Cenário pronto para o tamanho (fica guardado: é o desenho mais caro). */
function landscapeFor(W: number, H: number, bands: Bands): Pix {
  const key = `${W}x${H}`;
  if (backdrop?.key !== key) {
    const p = new Pix(W, H);
    drawLandscape(p, bands, 11);
    backdrop = { key, pix: p };
  }
  return backdrop.pix;
}

export function drawBattle(p: Pix, L: BattleLayout, m: BattleModel): void {
  p.blit(landscapeFor(L.W, L.H, L.bands), 0, 0);

  // Personagens de trás para a frente (pela altura dos pés).
  type Actor = { y: number; draw: () => void };
  const actors: Actor[] = [];
  const heroFeetY = L.hero.y + 33;
  actors.push({
    y: heroFeetY,
    draw: () => {
      groundShadow(p, L.hero.x + 12, heroFeetY - 1, 9);
      const sz = 16;
      const grip = swordGrip(sz);
      p.blit(swordPix(m.sword, sz), L.hero.x + HERO_HAND.x + 1 - grip.x, L.hero.y + HERO_HAND.y + 1 - grip.y);
      p.blit(heroPix(m.armor), L.hero.x, L.hero.y);
    },
  });
  for (const s of L.slots) {
    const e = m.enemies[s.index]!;
    actors.push({
      y: s.feet.y,
      draw: () => {
        const img = monsterPix(e.kind, e.down);
        groundShadow(p, s.feet.x, s.feet.y - 1, Math.round(img.w / 2) - 2);
        p.blit(img, s.feet.x - Math.round(img.w / 2), s.feet.y - img.h + 1);
      },
    });
  }
  actors.sort((a, b) => a.y - b.y).forEach((a) => a.draw());

  if (L.hidden > 0) {
    const last = L.slots.reduce((a, b) => (b.feet.x > a.feet.x ? b : a), L.slots[0]!);
    const txt = `+${L.hidden}`;
    panel(p, { x: L.W - textWidth(txt) - 9, y: last.feet.y - 34, w: textWidth(txt) + 6, h: 12 });
    drawText(p, txt, L.W - textWidth(txt) - 6, last.feet.y - 33, RAMPS.gold[4]);
  }

  if (m.selected !== null) {
    const s = L.slots.find((x) => x.index === m.selected);
    if (s) marker(p, s.feet.x, s.feet.y - monsterPix(s.kind, m.enemies[s.index]!.down).h - 5);
  }

  if (m.enemies.length === 0) {
    const t = "DIA DE DESCANSO";
    const w = textWidth(t) + 12;
    const x = Math.round(L.hero.x + 30 + (L.W - L.hero.x - 30 - w) / 2);
    woodPlank(p, { x, y: L.bands.pathTop + 6, w, h: 18 });
    drawText(p, t, x + 6, L.bands.pathTop + 9, RAMPS.cream[4], OUTLINE);
  }

  drawHud(p, L, m);
  drawScore(p, L, m);
  iconButton(p, L.sword, swordIconPix());
  iconButton(p, L.house, iconPix(HOUSE_ICON));
  if (m.info) drawInfo(p, L, m.info);
}

function drawHud(p: Pix, L: BattleLayout, m: BattleModel): void {
  const r = L.hud;
  panel(p, r);
  drawText(p, `NÍVEL ${m.level}`, r.x + 5, r.y + 2, RAMPS.gold[4], OUTLINE);
  const barX = r.x + 14;
  const numW = 19;
  const barW = r.w - (barX - r.x) - numW - 6;
  p.blit(iconPix(HEART), r.x + 4, r.y + 14);
  bar(p, { x: barX, y: r.y + 15, w: barW, h: 6 }, m.hp / m.hpMax, RAMPS.red);
  drawText(p, String(m.hp), barX + barW + 3, r.y + 12, RAMPS.cream[4], OUTLINE);
  p.blit(iconPix(STAR), r.x + 4, r.y + 24);
  bar(p, { x: barX, y: r.y + 25, w: barW, h: 6 }, m.xp / m.xpMax, RAMPS.gold);
  drawText(p, String(m.xp), barX + barW + 3, r.y + 22, RAMPS.cream[4], OUTLINE);
}

/** Placar da onda, como no futebol: feitos × perdidos. */
function drawScore(p: Pix, L: BattleLayout, m: BattleModel): void {
  const r = L.score;
  woodPlank(p, r);
  drawTextCentered(p, `ONDA ${m.wave}`, r.x + r.w / 2, r.y + 1, RAMPS.cream[4], OUTLINE);
  const score = `${m.done}×${m.missed}`;
  drawTextCentered(p, score, r.x + r.w / 2, r.y + 10, RAMPS.gold[4], OUTLINE, 2);
  if (m.clean) {
    const t = "ONDA LIMPA!";
    const w = textWidth(t) + 10;
    const x = Math.round(r.x + r.w / 2 - w / 2);
    const y = r.y + r.h + 3;
    panel(p, { x, y, w, h: 13 });
    drawText(p, t, x + 5, y + 1, RAMPS.gold[4]);
  }
}

function drawInfo(p: Pix, L: BattleLayout, info: BattleInfo): void {
  const r = L.info;
  panel(p, r, 0.96);
  const textMax = L.go.x - r.x - 10;
  drawText(p, fitText(info.title.toUpperCase(), textMax), r.x + 5, r.y + 3, RAMPS.cream[4], OUTLINE);
  drawText(p, fitText(info.line.toUpperCase(), textMax), r.x + 5, r.y + 14, RAMPS.cream[2]);
  drawText(p, fitText(info.status.toUpperCase(), textMax), r.x + 5, r.y + 25, info.status.toLowerCase().includes("derrub") ? RAMPS.slime[4] : RAMPS.gold[4]);
  woodPlank(p, L.go);
  drawTextCentered(p, fitText(info.go.toUpperCase(), L.go.w - 6), L.go.x + L.go.w / 2, L.go.y + 5, RAMPS.cream[4], OUTLINE);
}
