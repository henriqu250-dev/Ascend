// As duas telas de dentro: a Casa (cabana de troncos com janela, lareira e o herói no tapete) e o Equipamento
// (arsenal de pedra com tochas, a espada no quadro e a armadura no suporte). Embaixo, os painéis com os números.
import type { DayResult } from "../../../domain/game/engine.ts";
import { MATERIALS, MATERIAL_NAMES, type Equipment, type Material } from "../../../domain/game/rules.ts";
import { armorPix, backIconPix, HERO_HAND, heroPix, lockedPix, swordGrip, swordPix } from "./art.ts";
import { drawText, drawTextCentered, fitText, textWidth } from "./font.ts";
import { bar, iconButton, panel, woodPlank, type Rect } from "./hud.ts";
import { groundShadow, LANDSCAPE_COLORS } from "./landscape.ts";
import { materialAccent, OUTLINE, RAMPS } from "./palette.ts";
import { bayer, hex, mix, Pix, type RGB } from "./pix.ts";

const { SKY, PINE, GRASS } = LANDSCAPE_COLORS;

export interface RoomLayout {
  W: number;
  H: number;
  back: Rect;
  /** Coluna do conteúdo (centrada; em tela larga não passa de ~150). */
  col: { x: number; w: number };
  roomBottom: number;
}

function roomLayout(W: number, H: number, panelsH: number): RoomLayout {
  const colW = Math.min(W - 6, 150);
  return { W, H, back: { x: 3, y: 3, w: 22, h: 22 }, col: { x: Math.round((W - colW) / 2), w: colW }, roomBottom: Math.max(70, H - panelsH - 4) };
}

// ---------- Peças das salas ----------

function logWall(p: Pix, top: number, bottom: number): void {
  const W = RAMPS.wood;
  for (let y = top; y < bottom; y++) {
    const k = (y - top) % 7;
    for (let x = 0; x < p.w; x++) {
      let c: RGB = k === 0 ? W[0] : k === 1 ? W[3] : k === 6 ? W[1] : W[2];
      if (k > 1 && k < 6 && (x * 13 + Math.floor((y - top) / 7) * 29) % 37 < 2) c = W[1];
      if (k === 3 && (x * 7 + y) % 23 < 3) c = W[3];
      p.set(x, y, c);
    }
  }
}

function stoneWall(p: Pix, top: number, bottom: number): void {
  const S = RAMPS.stone;
  for (let y = top; y < bottom; y++) for (let x = 0; x < p.w; x++) p.set(x, y, S[0]);
  for (let row = 0, y = top; y < bottom; row++, y += 8) {
    for (let x = row % 2 ? -7 : 0; x < p.w; x += 14) {
      for (let dy = 1; dy < 8 && y + dy < bottom; dy++) {
        for (let dx = 1; dx < 14; dx++) {
          let c: RGB = S[1];
          if (dy === 1 || dx === 1) c = S[2];
          if (dy === 7 || dx === 13) c = mix(S[0], S[1], 0.5);
          if (dy > 1 && dy < 7 && dx > 1 && dx < 13 && bayer(x + dx, y + dy) < 0.1) c = S[2];
          p.set(x + dx, y + dy, c);
        }
      }
    }
  }
}

function plankFloor(p: Pix, top: number, bottom: number): void {
  const W = RAMPS.wood;
  for (let y = top; y < bottom; y++) {
    const row = Math.floor((y - top) / 5);
    const k = (y - top) % 5;
    for (let x = 0; x < p.w; x++) {
      const seam = (x + row * 17) % 31 === 0;
      let c: RGB = k === 0 ? W[1] : k === 1 ? W[4] : W[3];
      if (seam) c = W[1];
      if (k === 3 && (x * 5 + row) % 19 < 2) c = W[2];
      p.set(x, y, c);
    }
  }
  for (let x = 0; x < p.w; x++) {
    p.set(x, top, W[0]);
    p.set(x, top + 1, W[0], 0.5);
  }
}

function window_(p: Pix, x: number, y: number, w: number, h: number): void {
  // Vista: céu, montanha, pinheiro e grama.
  for (let yy = 0; yy < h; yy++) {
    for (let xx = 0; xx < w; xx++) {
      const t = (yy / h) * (SKY.length - 2);
      let c: RGB = SKY[Math.min(SKY.length - 1, Math.floor(t) + (t % 1 > bayer(xx, yy) ? 1 : 0))]!;
      const ridge = h * 0.5 + Math.abs(xx - w * 0.6) * 0.8;
      if (yy > ridge) c = xx < w * 0.6 + (yy - h * 0.5) * 0.3 ? hex("#9cbfdc") : hex("#7096c0");
      if (yy > h * 0.78) c = yy > h * 0.86 ? GRASS[3]! : GRASS[4]!;
      p.set(x + xx, y + yy, c);
    }
  }
  const tx = x + Math.round(w * 0.25);
  for (let i = 0; i < Math.round(h * 0.5); i++) {
    const half = Math.floor(i / 3);
    for (let dx = -half; dx <= half; dx++) p.set(tx + dx, y + Math.round(h * 0.38) + i, dx < 0 ? PINE[3]! : PINE[2]!);
  }
  // Moldura e cruz.
  const F = RAMPS.wood;
  for (let xx = -2; xx < w + 2; xx++) {
    p.set(x + xx, y - 2, OUTLINE);
    p.set(x + xx, y - 1, F[3]);
    p.set(x + xx, y + h, F[1]);
    p.set(x + xx, y + h + 1, F[3]);
    p.set(x + xx, y + h + 2, OUTLINE);
  }
  for (let yy = -1; yy < h + 2; yy++) {
    p.set(x - 2, y + yy, OUTLINE);
    p.set(x - 1, y + yy, F[3]);
    p.set(x + w, y + yy, F[1]);
    p.set(x + w + 1, y + yy, OUTLINE);
  }
  for (let yy = 0; yy < h; yy++) p.set(x + Math.floor(w / 2), y + yy, F[2]);
  for (let xx = 0; xx < w; xx++) p.set(x + xx, y + Math.floor(h / 2), F[2]);
  // Cortinas.
  const C = RAMPS.cape;
  for (let yy = -2; yy < h + 4; yy++) {
    const cw = yy < 3 ? 4 : 3 - Math.min(2, Math.floor((yy - 3) / 6));
    for (let dx = 0; dx < cw; dx++) {
      p.set(x - 4 + dx, y + yy, dx === 0 ? C[3] : dx === cw - 1 ? C[1] : C[2]);
      p.set(x + w + 3 - dx, y + yy, dx === 0 ? C[1] : dx === cw - 1 ? C[3] : C[2]);
    }
  }
}

function flame(p: Pix, cx: number, base: number, size: number): void {
  const R = RAMPS.red;
  const G = RAMPS.gold;
  for (let i = 0; i < size; i++) {
    const half = Math.max(0, Math.round((size - i) * 0.45 - (i % 3 === 0 ? 1 : 0)));
    for (let dx = -half; dx <= half; dx++) {
      const inner = Math.abs(dx) < half - 1;
      const core = Math.abs(dx) < half - 2 && i < size * 0.6;
      p.set(cx + dx, base - i, core ? G[4] : inner ? G[3] : i > size * 0.7 ? R[3] : R[2]);
    }
  }
  p.set(cx - 1, base - size - 1, R[3]);
}

function fireplace(p: Pix, x: number, floor: number, w: number, h: number): void {
  const S = RAMPS.stone;
  const top = floor - h;
  // Chaminé até o teto.
  for (let y = 0; y < top; y++) for (let xx = x + 4; xx < x + w - 4; xx++) p.set(xx, y, (xx - x) % 6 === 0 || y % 5 === 0 ? S[1] : S[2]);
  for (let y = top; y < floor; y++) {
    for (let xx = x; xx < x + w; xx++) {
      const brick = ((xx - x + (Math.floor((y - top) / 4) % 2) * 3) % 6 === 0) || (y - top) % 4 === 0;
      p.set(xx, y, brick ? S[1] : (xx - x) < 2 ? S[3] : S[2]);
    }
  }
  // Boca.
  const mx = x + 5;
  const mw = w - 10;
  const mt = top + 9;
  for (let y = mt; y < floor; y++) for (let xx = mx; xx < mx + mw; xx++) p.set(xx, y, RAMPS.night[0]);
  for (let xx = mx - 1; xx <= mx + mw; xx++) p.set(xx, mt - 1, OUTLINE);
  // Lenha e fogo.
  for (let xx = mx + 2; xx < mx + mw - 2; xx++) {
    p.set(xx, floor - 2, RAMPS.wood[2]);
    p.set(xx, floor - 1, RAMPS.wood[1]);
  }
  flame(p, mx + Math.round(mw / 2), floor - 3, Math.min(12, floor - mt - 4));
  // Brilho no chão.
  for (let xx = mx - 4; xx < mx + mw + 4; xx++) p.set(xx, floor + 1, RAMPS.gold[3], 0.25);
  // Cornija.
  for (let xx = x - 2; xx < x + w + 2; xx++) {
    p.set(xx, top - 1, RAMPS.wood[3]);
    p.set(xx, top, RAMPS.wood[1]);
  }
}

function rug(p: Pix, cx: number, y: number, rx: number): void {
  const ry = Math.max(3, Math.round(rx / 4));
  for (let dy = -ry; dy <= ry; dy++) {
    for (let dx = -rx; dx <= rx; dx++) {
      const d = (dx * dx) / (rx * rx) + (dy * dy) / (ry * ry);
      if (d > 1) continue;
      p.set(cx + dx, y + dy, d > 0.75 ? RAMPS.gold[2] : d > 0.55 ? RAMPS.cape[1] : d > 0.3 ? RAMPS.cape[2] : RAMPS.gold[3]);
    }
  }
}

function shelf(p: Pix, x: number, y: number, w: number): void {
  for (let xx = x; xx < x + w; xx++) {
    p.set(xx, y, RAMPS.wood[4]);
    p.set(xx, y + 1, RAMPS.wood[2]);
    p.set(xx, y + 2, OUTLINE);
  }
  const bottle = (bx: number, c: readonly RGB[]) => {
    for (let yy = 1; yy <= 5; yy++) for (let dx = -1; dx <= 1; dx++) p.set(bx + dx, y - yy, dx < 0 ? c[3]! : dx === 0 ? c[2]! : c[1]!);
    p.set(bx, y - 6, RAMPS.cream[3]);
    p.set(bx, y - 7, RAMPS.wood[2]);
    p.set(bx - 1, y - 4, 0xffffff);
  };
  bottle(x + 3, RAMPS.red);
  bottle(x + 8, RAMPS.tunic);
  bottle(x + w - 4, RAMPS.slime);
}

function torch(p: Pix, x: number, y: number): void {
  for (let yy = 0; yy < 8; yy++) {
    p.set(x, y + yy, RAMPS.wood[3]);
    p.set(x + 1, y + yy, RAMPS.wood[1]);
  }
  for (let dx = -1; dx <= 2; dx++) p.set(x + dx, y + 1, RAMPS.steel[2]);
  flame(p, x, y - 1, 7);
  for (let r = 10; r > 0; r -= 3) for (let a = 0; a < 40; a++) p.set(x + Math.round(Math.cos(a) * r), y - 3 + Math.round(Math.sin(a) * r), RAMPS.gold[4], 0.04);
}

/** Estandarte vermelho com uma espada dourada bordada. */
function banner(p: Pix, cx: number, top: number, h: number): void {
  const C = RAMPS.cape;
  const w = 14;
  for (let x = cx - w / 2 - 2; x < cx + w / 2 + 2; x++) {
    p.set(x, top + 3, RAMPS.wood[3]);
    p.set(x, top + 4, RAMPS.wood[1]);
  }
  for (let y = top + 5; y < top + h; y++) {
    for (let dx = 0; dx < w; dx++) {
      const x = cx - w / 2 + dx;
      const tail = y > top + h - 7 && Math.abs(dx - w / 2 + 0.5) < (y - (top + h - 7)) * 1.2;
      if (tail) continue;
      p.set(x, y, dx === 0 ? C[3] : dx === w - 1 ? C[0] : dx === 1 ? C[3] : dx === w - 2 ? C[1] : C[2]);
    }
  }
  for (let y = top + 9; y < top + h - 10; y++) p.set(cx, y, RAMPS.gold[3]);
  for (let dx = -3; dx <= 3; dx++) p.set(cx + dx, top + h - 15, RAMPS.gold[3]);
  p.set(cx, top + 8, RAMPS.gold[4]);
}

function backButton(p: Pix, L: RoomLayout): void {
  iconButton(p, L.back, backIconPix());
}

// ---------- Casa ----------

export interface HouseModel {
  name: string;
  sword: Material;
  armor: Material;
  level: number;
  hp: number;
  hpMax: number;
  xp: number;
  xpMax: number;
  xpToNext: number;
  forca: number;
  foco: number;
  cleanWaves: number;
  knockouts: number;
  days: readonly DayResult[];
}

const HOUSE_PANEL_H = 106;

export function houseLayout(W: number, H: number): RoomLayout {
  return roomLayout(W, H, HOUSE_PANEL_H + 24);
}

export function drawHouse(p: Pix, L: RoomLayout, m: HouseModel): void {
  const floorTop = Math.round(L.roomBottom * 0.68);
  logWall(p, 0, floorTop);
  plankFloor(p, floorTop, L.H);
  const { x: cx0, w: cw } = L.col;
  // Janela à esquerda, lareira à direita, prateleira no meio.
  const winW = Math.round(cw * 0.26);
  const winH = Math.round(Math.min(floorTop * 0.42, winW * 0.85));
  window_(p, cx0 + 8, Math.round(floorTop * 0.34), winW, winH);
  const fpW = Math.round(cw * 0.3);
  fireplace(p, cx0 + cw - fpW - 2, floorTop + 6, fpW, Math.round(floorTop * 0.48) + 6);
  shelf(p, Math.round(cx0 + cw / 2 - 8), Math.round(floorTop * 0.36), 17);
  // Herói no tapete, com o dobro de detalhe (se couber).
  const feet = L.roomBottom - 6;
  const big = feet - floorTop > 20 && L.roomBottom > 110 ? 2 : 1;
  const hero = heroPix(m.armor, 0, big);
  rug(p, Math.round(L.W / 2), feet, 14 * big);
  const hx = Math.round(L.W / 2 - hero.w / 2 - 4 * big);
  const hy = feet - hero.h + 1;
  groundShadow(p, Math.round(L.W / 2), feet - 1, 9 * big);
  const sz = 16 * big;
  const grip = swordGrip(sz);
  p.blit(swordPix(m.sword, sz), hx + HERO_HAND.x * big + 1 - grip.x, hy + HERO_HAND.y * big + 1 - grip.y);
  p.blit(hero, hx, hy);
  backButton(p, L);

  // Placa com o nome e o nível.
  const name = fitText((m.name || "Herói").toUpperCase(), cw - 16);
  const plank: Rect = { x: cx0 + 4, y: L.roomBottom + 1, w: cw - 8, h: 22 };
  woodPlank(p, plank);
  drawTextCentered(p, name, L.W / 2, plank.y + 1, RAMPS.cream[4], OUTLINE);
  drawTextCentered(p, `NÍVEL ${m.level}`, L.W / 2, plank.y + 10, RAMPS.gold[4], OUTLINE);

  // Painel: vida, XP, o que falta, atributos e últimas ondas.
  const r: Rect = { x: cx0 + 2, y: plank.y + plank.h + 2, w: cw - 4, h: Math.min(HOUSE_PANEL_H, L.H - plank.y - plank.h - 4) };
  panel(p, r);
  const ix = r.x + 5;
  const iw = r.w - 10;
  let y = r.y + 2;
  const line = (label: string, value: string) => {
    drawText(p, label, ix, y, RAMPS.cream[4], OUTLINE);
    drawText(p, value, ix + iw - textWidth(value), y, RAMPS.cream[3]);
  };
  line("VIDA", `${m.hp}/${m.hpMax}`);
  bar(p, { x: ix, y: y + 10, w: iw, h: 6 }, m.hp / m.hpMax, RAMPS.red);
  y += 18;
  line("XP", `${m.xp}/${m.xpMax}`);
  bar(p, { x: ix, y: y + 10, w: iw, h: 6 }, m.xp / m.xpMax, RAMPS.gold);
  y += 17;
  drawText(p, fitText(`NÍVEL ${m.level + 1} EM ${m.xpToNext} XP`, iw), ix, y, RAMPS.gold[3]);
  y += 12;
  const stats: Array<[string, number]> = [
    ["FORÇA", m.forca],
    ["FOCO", m.foco],
    ["ONDAS LIMPAS", m.cleanWaves],
    ["QUEDAS", m.knockouts],
  ];
  for (const [label, value] of stats) {
    drawText(p, label, ix, y, RAMPS.cream[3]);
    const v = String(value);
    const vx = ix + iw - textWidth(v);
    for (let dx = ix + textWidth(label) + 3; dx < vx - 3; dx += 3) p.set(dx, y + 8, RAMPS.night[4]);
    drawText(p, v, vx, y, RAMPS.gold[4], OUTLINE);
    y += 10;
  }
  y += 2;
  drawText(p, "ÚLTIMAS ONDAS", ix, y, RAMPS.cream[3]);
  const last = m.days.slice(-7);
  const step = Math.min(13, Math.floor((iw - textWidth("ÚLTIMAS ONDAS") - 6) / 7));
  const fx = ix + iw - step * 7 + 2;
  last.forEach((d, i) => waveFlag(p, fx + i * step, y + 1, d.outcome));
}

/** Bandeirinha da onda: verde (limpa), vermelha (inimigos de pé), cinza (sem onda), dourada (hoje). */
function waveFlag(p: Pix, x: number, y: number, outcome: DayResult["outcome"]): void {
  const ramp = outcome === "limpa" ? RAMPS.slime : outcome === "incompleta" ? RAMPS.red : outcome === "em-andamento" ? RAMPS.gold : RAMPS.stone;
  for (let yy = 0; yy < 10; yy++) p.set(x, y + yy, RAMPS.wood[1]);
  for (let yy = 0; yy < 6; yy++) {
    const len = 9 - Math.floor(yy / 2) - (yy > 3 ? 1 : 0);
    for (let xx = 1; xx < len; xx++) p.set(x + xx, y + yy, yy === 0 ? ramp[4] : yy === 5 ? ramp[1] : xx === len - 1 ? ramp[1] : ramp[2]);
  }
  p.set(x, y - 1, RAMPS.gold[3]);
}

// ---------- Equipamento ----------

export interface ArmoryModel {
  sword: Equipment;
  armor: Equipment;
  cleanToNext: number | null;
  lossCap: number;
}

const ARMORY_PANEL_H = 58;

export function armoryLayout(W: number, H: number): RoomLayout {
  return roomLayout(W, H, ARMORY_PANEL_H * 2 + 4);
}

export function drawArmory(p: Pix, L: RoomLayout, m: ArmoryModel): void {
  const floorTop = L.roomBottom - 10;
  stoneWall(p, 0, floorTop);
  for (let y = floorTop; y < L.H; y++) for (let x = 0; x < L.W; x++) p.set(x, y, (y - floorTop) % 6 === 0 || (x + Math.floor((y - floorTop) / 6) * 5) % 12 === 0 ? RAMPS.stone[1] : RAMPS.stone[2]);
  for (let x = 0; x < L.W; x++) p.set(x, floorTop, OUTLINE);
  const { x: cx0, w: cw } = L.col;
  const mid = Math.round(L.W / 2);

  // Faixa na parede, quadro com a espada (à esquerda) e armadura no suporte (à direita).
  banner(p, mid, 0, Math.round(floorTop * 0.42));
  const space = floorTop - 30;
  const swordSize = Math.max(20, Math.min(44, Math.round(Math.min(space * 0.7, cw * 0.36))));
  const board: Rect = { x: Math.round(cx0 + cw * 0.27 - swordSize / 2 - 4), y: Math.round(28 + (space - swordSize) * 0.45), w: swordSize + 8, h: swordSize + 8 };
  woodPlank(p, board);
  p.blit(swordPix(m.sword.material, swordSize), board.x + 3, board.y + 3);
  const scale = space > 70 && cw > 120 ? 2 : 1;
  const armor = armorPix(m.armor.material, false, 0, scale);
  const ax = Math.round(cx0 + cw * 0.73 - armor.w / 2);
  const ay = floorTop - armor.h - 12 * scale;
  const pole = ax + Math.floor(armor.w / 2);
  for (let y = ay + armor.h - 3; y < floorTop; y++) {
    p.set(pole - 1, y, RAMPS.wood[3]);
    p.set(pole, y, RAMPS.wood[2]);
    p.set(pole + 1, y, RAMPS.wood[1]);
  }
  for (let dx = -7; dx <= 7; dx++) {
    p.set(pole + dx, floorTop - 2, RAMPS.wood[3]);
    p.set(pole + dx, floorTop - 1, RAMPS.wood[1]);
  }
  p.blit(armor, ax, ay);
  // Tochas.
  torch(p, cx0 + 5, Math.round(floorTop * 0.3));
  torch(p, cx0 + cw - 7, Math.round(floorTop * 0.3));
  backButton(p, L);

  // Painéis.
  const top = L.roomBottom + 2;
  gearPanel(p, { x: cx0 + 2, y: top, w: cw - 4, h: ARMORY_PANEL_H }, "ESPADA", m.sword, [
    `PODER ${m.sword.points} · +${m.sword.points} FORÇA`,
    m.sword.nextAt === null || m.sword.nextMaterial === null ? "MATERIAL MAIS ALTO" : `${m.sword.points}/${m.sword.nextAt} PARA ${MATERIAL_NAMES[m.sword.nextMaterial].toUpperCase()}`,
  ], (mat) => swordPix(mat, 12));
  gearPanel(p, { x: cx0 + 2, y: top + ARMORY_PANEL_H + 2, w: cw - 4, h: ARMORY_PANEL_H }, "ARMADURA", m.armor, [
    `${m.armor.points} PONTOS · MÁX ${m.lossCap}/DIA`,
    m.cleanToNext === null || m.armor.nextMaterial === null ? "MATERIAL MAIS ALTO" : `${m.cleanToNext} ONDAS P/ ${MATERIAL_NAMES[m.armor.nextMaterial].toUpperCase()}`,
  ], (mat) => armorPix(mat, true));
}

function gearPanel(p: Pix, r: Rect, kind: string, eq: Equipment, lines: [string, string], icon: (m: Material) => Pix): void {
  panel(p, r);
  const ix = r.x + 5;
  const iw = r.w - 10;
  drawText(p, kind, ix, r.y + 3, RAMPS.cream[4], OUTLINE);
  const mat = MATERIAL_NAMES[eq.material].toUpperCase();
  drawText(p, mat, ix + iw - textWidth(mat), r.y + 3, materialAccent(eq.material), OUTLINE);
  drawText(p, fitText(lines[0], iw), ix, r.y + 14, RAMPS.cream[2]);
  drawText(p, fitText(lines[1], iw), ix, r.y + 24, RAMPS.cream[2]);
  // Escada dos 7 materiais.
  const step = Math.floor(iw / 7);
  MATERIALS.forEach((m, i) => {
    const img = icon(m);
    const x = ix + i * step + Math.floor((step - img.w) / 2);
    const y = r.y + r.h - img.h - 4;
    const reached = i < eq.tier;
    p.blit(reached ? img : lockedPix(`${kind}:${m}`, img), x, y);
    if (i === eq.tier - 1) {
      const fx = ix + i * step;
      for (let xx = fx; xx < fx + step - 1; xx++) {
        p.set(xx, y - 2, RAMPS.gold[4]);
        p.set(xx, r.y + r.h - 3, RAMPS.gold[4]);
      }
    }
  });
}
