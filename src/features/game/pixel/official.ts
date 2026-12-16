// Paleta oficial do Jogo (direção de arte aprovada em 15/12/2026, com os 4 tons de pôr do sol de 16/12/2026).
// A interface e os efeitos do Jogo usam só estas cores; os personagens e o cenário são as imagens aprovadas.
import { hex, type RGB } from "./pix.ts";

const RAMPS = {
  ink: ["#2a1d2e"],
  skin: ["#6e3a3a", "#b8664e", "#e89c74", "#f8cca4", "#fff0dc"],
  hair: ["#3c2228", "#66382c", "#94573a", "#c07c4c"],
  leaf: ["#1d3a3a", "#26573f", "#357a44", "#5a9e46", "#94c454", "#d0e47a"],
  dirt: ["#4e2c2c", "#82503a", "#b07c50", "#d8aa6c", "#f2d698"],
  wood: ["#3a2228", "#643a2c", "#925a36", "#bc8248"],
  stone: ["#2c2a40", "#474861", "#6b7088", "#969cb0", "#c6cbd8"],
  sky: ["#2c3e7a", "#3a64b0", "#5592d4", "#8cc2ea", "#cdeef8"],
  red: ["#4c1a30", "#8e2638", "#cc4440", "#ee7c5c"],
  gold: ["#6e3e1c", "#b0702a", "#e0aa3c", "#f8dc6e", "#fff7c4"],
  purp: ["#241a3c", "#3e2c66", "#6a4a9c", "#a684d0"],
  rot: ["#2a3a2e", "#46583e", "#6e7c52", "#9aa470"],
  bone: ["#6a5e58", "#a69a86", "#d6ccb4", "#f4eee0"],
  paper: ["#c8a878", "#e8d4a8", "#f8eccc"],
  white: ["#ffffff"],
  dusk: ["#5a2f6e", "#9a4682", "#d8667e", "#f6a77a"],
} as const;

type RampName = keyof typeof RAMPS;
type Index<R extends RampName> = Exclude<keyof (typeof RAMPS)[R], keyof readonly unknown[]>;
export type ColorName = { [R in RampName]: (typeof RAMPS)[R] extends readonly [string] ? R : `${R}${Index<R> & string}` }[RampName];

/** Cor pelo nome: "gold3", "purp0", "ink", "white"… */
export const C = Object.fromEntries(
  Object.entries(RAMPS).flatMap(([name, ramp]) => (ramp.length === 1 ? [[name, hex(ramp[0]!)]] : ramp.map((h, i) => [`${name}${i}`, hex(h)]))),
) as Record<ColorName, RGB>;

/** Todas as cores da paleta (64). */
export const PALETTE: readonly RGB[] = Object.values(RAMPS).flatMap((r) => r.map((h) => hex(h)));
