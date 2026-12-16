// Interface do Jogo (direção de arte de 16/12/2026): painéis roxo-escuros com moldura dourada, barras, medalha
// de nível, botões com ícone, placar da onda e painel do alvo. Desenhada pixel a pixel na paleta oficial.
import { bigWidth, drawBig, drawText, drawTextCentered, fitText, textWidth } from "./font.ts";
import { C, type ColorName } from "./official.ts";
import { Pix } from "./pix.ts";

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Ícone a partir de uma grade de texto; "." é transparente. */
export function icon(text: string, legend: Readonly<Record<string, ColorName>>): Pix {
  const rows = text.split("\n").filter((r) => r.trim().length > 0);
  const w = Math.max(...rows.map((r) => r.length));
  const p = new Pix(w, rows.length);
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const k = row[x]!;
      if (k === "." || k === " ") continue;
      const name = legend[k];
      if (!name) throw new Error(`ícone: letra ${k} sem cor`);
      p.set(x, y, C[name]);
    }
  });
  return p;
}

const L: Readonly<Record<string, ColorName>> = {
  o: "ink", r: "red1", R: "red2", Q: "red3",
  y: "gold1", g: "gold2", G: "gold3", Y: "gold4",
  a: "stone1", A: "stone2", M: "stone3", I: "stone4",
  w: "wood0", d: "wood1", D: "wood2", F: "wood3",
  p: "paper1", P: "paper2", W: "white",
  s: "sky1", S: "sky2", t: "sky0",
};

export const HEART = icon(`
.oo.oo.
oQRoRRo
oRRRRro
.oRRro.
..oro..
...o...`, L);

export const STAR = icon(`
...o...
..oGo..
ooGYGoo
oyGGGyo
.oyGyo.
.oyoyo.
.oo.oo.`, L);

export const COIN = icon(`
.oooo.
oGYGgo
oYGgyo
oGgGyo
ogyyyo
.oooo.`, L);

export const ICON_SWORD = icon(`
..........oo
.........oIo
........oIMo
.......oIMo.
......oIMo..
.....oIMo...
.oo.oIMo....
.oGoIMo.....
..oGMo......
...oGo......
..oFoGo.....
.oFo.oo.....
oGo.........
.o..........`, L);

export const ICON_HOUSE = icon(`
.......oo.....
......oQRo....
.....oQRRRo...
....oQRRRRRo..
...oQRRRRRRro.
..oQRRRRRRRrro
.ooooooooooooo
..oFFDDDDDDdo.
..oFDoooDDDdo.
..oFDoPsoDDdo.
..oFDosSoDddo.
..oFDoooDDwdo.
..oFDDDDDDwdo.
..ooooooooooo.`, L);

export const ICON_SHOP = icon(`
..oooooooooo..
.oRPRPRPRPRPo.
oRPRPRPRPRPRPo
oRPRPRPRPRPRPo
.ooooooooooooo
..oo......oo..
..oF......Fo..
..oD.oooo.Do..
..oD.oGYo.Do..
..oDoooooooo..
..ooFFDDDDDdo.
..oFDDDDDDddo.
..ooooooooooo.`, L);

export const ICON_BACK = icon(`
....oo....
...oGo....
..oGGoooo.
.oGGGGGGGo
oGGGGGGGGo
.oyGGyyyyo
..oyyoooo.
...oyo....
....oo....`, L);

/** Seta de alvo (sobre o monstro escolhido). */
export const ARROW = icon(`
ooooooooo
oYYGGGGgo
.oGGGGgo.
..oGGgo..
...ogo...
....o....`, L);

const GEM = icon(`
.y.
yGy
.y.`, { y: "gold1", G: "gold4" });

/** Moldura dourada de 2 px com fundo roxo-escuro e losangos nos cantos. Devolve a área de dentro. */
export function frame(p: Pix, r: Rect, inner: ColorName = "purp0"): Rect {
  const { x, y, w, h } = r;
  p.rect(x + 1, y, w - 2, h, C.ink);
  p.rect(x, y + 1, w, h - 2, C.ink);
  p.rect(x + 1, y + 1, w - 2, h - 2, C.gold2);
  p.rect(x + 2, y + 1, w - 4, 1, C.gold4);
  p.rect(x + 1, y + 2, 1, h - 4, C.gold3);
  p.rect(x + 2, y + h - 2, w - 4, 1, C.gold0);
  p.rect(x + w - 2, y + 2, 1, h - 4, C.gold1);
  p.rect(x + 2, y + 2, w - 4, 1, C.gold3);
  const ir = { x: x + 4, y: y + 4, w: w - 8, h: h - 8 };
  p.rect(ir.x - 1, ir.y - 1, ir.w + 2, ir.h + 2, C.ink);
  p.rect(ir.x, ir.y, ir.w, ir.h, C[inner]);
  p.rect(ir.x, ir.y, ir.w, 1, C.purp1);
  for (const [gx, gy] of [
    [x - 1, y - 1],
    [x + w - 2, y - 1],
    [x - 1, y + h - 2],
    [x + w - 2, y + h - 2],
  ] as const)
    p.blit(GEM, gx, gy);
  return ir;
}

export type BarColor = "red" | "sky" | "gold" | "leaf";

/** Barra de 7 px: contorno, fundo escuro, preenchimento com brilho em cima e sombra embaixo. */
export function bar(p: Pix, x: number, y: number, w: number, frac: number, color: BarColor): void {
  const h = 7;
  const [dark, mid, base, light] = (
    {
      red: ["red0", "red1", "red2", "red3"],
      sky: ["sky0", "sky1", "sky2", "sky3"],
      gold: ["gold0", "gold1", "gold2", "gold3"],
      leaf: ["leaf0", "leaf2", "leaf3", "leaf4"],
    } as const
  )[color];
  p.rect(x + 1, y, w - 2, h, C.ink);
  p.rect(x, y + 1, w, h - 2, C.ink);
  p.rect(x + 1, y + 1, w - 2, h - 2, C[dark]);
  const fw = Math.max(0, Math.min(w - 2, Math.round((w - 2) * Math.max(0, Math.min(1, frac)))));
  if (fw > 0) {
    p.rect(x + 1, y + 1, fw, h - 2, C[base]);
    p.rect(x + 1, y + 1, fw, 1, C[light]);
    p.rect(x + 1, y + h - 2, fw, 1, C[mid]);
    if (fw > 3) p.set(x + 2, y + 2, C.white);
  }
}

const MEDAL = icon(`
......oooooooo......
....ooYYGGGGGgoo....
...oYYGGGGGGGGgyo...
..oYGGggggggggGgyo..
.oYGgg........ggyyo.
.oYGg..........gyyo.
oYGg............gyyo
oYGg............gyyo
oGGg............gyyo
oGGg............gyyo
oGGg............gyyo
oGGg............gyyo
oGgg............gyyo
oGgy............yyyo
.oGgy..........yyyo.
.oggyy........yyyyo.
..oggyyyyyyyyyyyyo..
...oyyyyyyyyyyyyo...
....ooyyyyyyyyoo....
......oooooooo......`, L);

/** Medalha de nível (20 × 20). */
export function medallion(p: Pix, x: number, y: number, level: number): void {
  p.blit(MEDAL, x, y);
  for (let yy = 4; yy < 16; yy++) for (let xx = 4; xx < 16; xx++) if ((xx - 9.5) ** 2 + (yy - 9.5) ** 2 <= 36) p.set(x + xx, y + yy, C.gold1);
  const s = String(level);
  if (s.length <= 2) drawBig(p, s, x + 10 - Math.floor(bigWidth(s) / 2), y + 5, C.paper2, C.white, C.gold0);
  else drawTextCentered(p, s, x + 10, y + 7, C.paper2, C.gold0);
}

/** Botão quadrado com ícone no meio. */
export function iconButton(p: Pix, r: Rect, ic: Pix): void {
  frame(p, r);
  p.blit(ic, r.x + Math.floor((r.w - ic.w) / 2), r.y + Math.floor((r.h - ic.h) / 2));
}

/** Botão de texto dourado (ação principal). */
export function goldButton(p: Pix, r: Rect, label: string): void {
  const { x, y, w, h } = r;
  p.rect(x + 1, y, w - 2, h, C.ink);
  p.rect(x, y + 1, w, h - 2, C.ink);
  p.rect(x + 1, y + 1, w - 2, h - 2, C.gold2);
  p.rect(x + 1, y + 1, w - 2, 1, C.gold4);
  p.rect(x + 1, y + 2, 1, h - 4, C.gold3);
  p.rect(x + 1, y + h - 3, w - 2, 2, C.gold1);
  const t = fitText(label, w - 8);
  drawText(p, t, x + Math.round((w - textWidth(t)) / 2), y + Math.round((h - 7) / 2) - 1, C.ink, C.gold3);
}

/** Botão de texto apagado (indisponível ou secundário). */
export function plainButton(p: Pix, r: Rect, label: string): void {
  const { x, y, w, h } = r;
  p.rect(x + 1, y, w - 2, h, C.ink);
  p.rect(x, y + 1, w, h - 2, C.ink);
  p.rect(x + 1, y + 1, w - 2, h - 2, C.purp1);
  p.rect(x + 1, y + 1, w - 2, 1, C.purp2);
  const t = fitText(label, w - 8);
  drawText(p, t, x + Math.round((w - textWidth(t)) / 2), y + Math.round((h - 7) / 2) - 1, C.purp3);
}

/** Selo (status): fundo colorido, texto claro. */
export function chip(p: Pix, x: number, y: number, label: string, color: "red" | "leaf" | "gold" | "purp"): number {
  const w = textWidth(label) + 8;
  const [bg, top] = ({ red: ["red1", "red2"], leaf: ["leaf1", "leaf2"], gold: ["gold0", "gold1"], purp: ["purp1", "purp2"] } as const)[color];
  p.rect(x + 1, y, w - 2, 11, C.ink);
  p.rect(x, y + 1, w, 9, C.ink);
  p.rect(x + 1, y + 1, w - 2, 9, C[bg]);
  p.rect(x + 1, y + 1, w - 2, 1, C[top]);
  drawText(p, label, x + 4, y + 2, C.paper2);
  return w;
}

/** Vida, XP, moedas e nível (canto de cima à esquerda): 104 × 40. */
export function hud(p: Pix, x: number, y: number, m: { hp: number; hpMax: number; xp: number; xpMax: number; coins: number; level: number }): Rect {
  const r = { x, y, w: 104, h: 40 };
  const ir = frame(p, r);
  medallion(p, x - 1, y + 11, m.level);
  const tx = x + 23;
  p.blit(HEART, tx, ir.y + 3);
  bar(p, tx + 9, ir.y + 3, 46, m.hp / m.hpMax, "red");
  drawText(p, String(m.hp), tx + 58, ir.y + 3, C.paper2);
  p.blit(STAR, tx, ir.y + 12);
  bar(p, tx + 9, ir.y + 12, 46, m.xp / m.xpMax, "sky");
  drawText(p, String(m.xp), tx + 58, ir.y + 12, C.paper2);
  p.blit(COIN, tx + 1, ir.y + 22);
  drawText(p, String(m.coins), tx + 10, ir.y + 21, C.gold3);
  drawText(p, m.coins === 1 ? "moeda" : "moedas", tx + 13 + textWidth(String(m.coins)), ir.y + 21, C.purp3);
  return r;
}

/** Placar da onda, como no futebol: feitos × perdidos. 54 × 36. */
export function waveSign(p: Pix, cx: number, y: number, wave: number, done: number, missed: number): Rect {
  const w = 54;
  const r = { x: cx - w / 2, y, w, h: 36 };
  frame(p, r);
  drawTextCentered(p, `Onda ${wave}`, cx, y + 5, C.purp3);
  const s = `${done}×${missed}`;
  drawBig(p, s, Math.round(cx - bigWidth(s) / 2), y + 17, C.gold3, C.gold4, C.ink);
  return r;
}

/** Faixa de aviso centrada (onda limpa, dia de descanso, chefe chegou). */
export function banner(p: Pix, cx: number, y: number, text: string, color: "gold" | "red" | "purp" = "gold"): Rect {
  const w = textWidth(text) + 16;
  const r = { x: Math.round(cx - w / 2), y, w, h: 19 };
  const ir = frame(p, r, color === "red" ? "red0" : "purp0");
  void ir;
  drawText(p, text, r.x + 8, y + 6, color === "red" ? C.paper2 : C.gold3, C.ink);
  return r;
}
