// Peças da interface do Jogo em pixel: painel com moldura, barra (vida, XP), botão e placa de madeira.
import { OUTLINE, RAMPS, type Ramp } from "./palette.ts";
import { hex, Pix, type RGB } from "./pix.ts";

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const PANEL = { fill: hex("#2a2140"), light: hex("#4d4170"), dark: hex("#18122a") };

/** Painel escuro com moldura chanfrada (luz em cima à esquerda). */
export function panel(p: Pix, r: Rect, alpha = 0.92): void {
  const { x, y, w, h } = r;
  for (let yy = y + 1; yy < y + h - 1; yy++) for (let xx = x + 1; xx < x + w - 1; xx++) p.set(xx, yy, PANEL.fill, alpha);
  for (let xx = x + 1; xx < x + w - 1; xx++) {
    p.set(xx, y, OUTLINE);
    p.set(xx, y + h - 1, OUTLINE);
    p.set(xx, y + 1, PANEL.light);
    p.set(xx, y + h - 2, PANEL.dark);
  }
  for (let yy = y + 1; yy < y + h - 1; yy++) {
    p.set(x, yy, OUTLINE);
    p.set(x + w - 1, yy, OUTLINE);
    p.set(x + 1, yy, PANEL.light);
    p.set(x + w - 2, yy, PANEL.dark);
  }
}

/** Placa de madeira com pregos (títulos e placar). */
export function woodPlank(p: Pix, r: Rect): void {
  const W = RAMPS.wood;
  const { x, y, w, h } = r;
  for (let yy = y; yy < y + h; yy++) {
    for (let xx = x; xx < x + w; xx++) {
      const edge = xx === x || xx === x + w - 1 || yy === y || yy === y + h - 1;
      const corner = (xx === x || xx === x + w - 1) && (yy === y || yy === y + h - 1);
      if (corner) continue;
      let c: RGB = edge ? OUTLINE : W[2];
      if (!edge) {
        if (yy === y + 1) c = W[4];
        else if (yy === y + h - 2) c = W[1];
        else if (xx === x + 1) c = W[3];
        else if (xx === x + w - 2) c = W[1];
        // Veios da madeira.
        else if ((yy - y) % 5 === 0 && (xx * 7 + yy) % 11 > 2) c = W[1];
      }
      p.set(xx, yy, c);
    }
  }
  for (const [nx, ny] of [
    [x + 3, y + 3],
    [x + w - 4, y + 3],
    [x + 3, y + h - 4],
    [x + w - 4, y + h - 4],
  ] as const) {
    p.set(nx, ny, RAMPS.steel[4]);
    p.set(nx + 1, ny + 1, RAMPS.steel[1]);
  }
}

/** Barra com moldura; `frac` de 0 a 1. */
export function bar(p: Pix, r: Rect, frac: number, ramp: Ramp): void {
  const { x, y, w, h } = r;
  for (let xx = x; xx < x + w; xx++) {
    p.set(xx, y, OUTLINE);
    p.set(xx, y + h - 1, OUTLINE);
  }
  for (let yy = y; yy < y + h; yy++) {
    p.set(x, yy, OUTLINE);
    p.set(x + w - 1, yy, OUTLINE);
  }
  const inner = w - 2;
  const fill = Math.round(Math.max(0, Math.min(1, frac)) * inner);
  for (let yy = y + 1; yy < y + h - 1; yy++) {
    for (let xx = x + 1; xx < x + w - 1; xx++) {
      const i = xx - x - 1;
      let c: RGB = RAMPS.night[1];
      if (i < fill) {
        c = yy === y + 1 ? ramp[4] : yy === y + h - 2 ? ramp[1] : ramp[2];
        if (yy === y + 2 && h > 4) c = ramp[3];
      } else if (yy === y + 1) c = RAMPS.night[0];
      p.set(xx, yy, c);
    }
  }
}

/** Botão quadrado de pedra clara com o ícone no meio (atalhos). */
export function iconButton(p: Pix, r: Rect, icon: Pix, pressed = false): void {
  const S = RAMPS.stone;
  const { x, y, w, h } = r;
  for (let yy = y; yy < y + h; yy++) {
    for (let xx = x; xx < x + w; xx++) {
      const edge = xx === x || xx === x + w - 1 || yy === y || yy === y + h - 1;
      const corner = (xx === x || xx === x + w - 1) && (yy === y || yy === y + h - 1);
      if (corner) continue;
      let c: RGB = edge ? OUTLINE : pressed ? S[1] : S[2];
      if (!edge) {
        if (yy === y + 1 || xx === x + 1) c = pressed ? S[0] : S[4];
        else if (yy >= y + h - 3 || xx === x + w - 2) c = pressed ? S[2] : S[0];
        else if (yy === y + h - 4) c = S[1];
      }
      p.set(xx, yy, c);
    }
  }
  p.blit(icon, x + Math.floor((w - icon.w) / 2), y + Math.floor((h - 2 - icon.h) / 2) + (pressed ? 1 : 0));
}

/** Setinha dourada apontando para baixo (monstro escolhido). */
export function marker(p: Pix, cx: number, y: number): void {
  const G = RAMPS.gold;
  const rows = ["ooooooo", "oyyyyyo", ".oyyyo.", "..oyo..", "...o..."];
  rows.forEach((row, dy) => {
    [...row].forEach((ch, dx) => {
      if (ch === ".") return;
      p.set(cx - 3 + dx, y + dy, ch === "o" ? OUTLINE : dx < 3 ? G[4] : G[2]);
    });
  });
}
