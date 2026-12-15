// Paleta do Jogo: cada "rampa" tem 5 tons, do mais escuro (0) ao mais claro (4). A luz vem de cima, à esquerda.
import type { Material } from "../../../domain/game/rules.ts";
import { hex, hsl, type RGB } from "./pix.ts";

export type Ramp = readonly [RGB, RGB, RGB, RGB, RGB];

const ramp = (...c: [string, string, string, string, string]): Ramp => c.map(hex) as unknown as Ramp;

/** Contorno de personagens e objetos (roxo bem escuro, mais macio que o preto). */
export const OUTLINE = hex("#22182c");
export const WHITE = hex("#ffffff");

export const RAMPS = {
  skin: ramp("#7a3f2e", "#b8664a", "#e0946a", "#f5bf8e", "#ffe0bd"),
  hair: ramp("#0e0a14", "#1c1626", "#2e263c", "#463a58", "#66587c"),
  cape: ramp("#40101e", "#741a2a", "#aa2c3a", "#d84a52", "#f2847c"),
  tunic: ramp("#18203e", "#263464", "#38508c", "#5472b4", "#80a0d8"),
  leather: ramp("#34200f", "#55361c", "#7a502c", "#a27040", "#c8955c"),
  boots: ramp("#1e120c", "#341f14", "#4f3220", "#6e4a30", "#906844"),
  gold: ramp("#6a460a", "#a4700e", "#d8a420", "#f4d04a", "#fff2a6"),
  goblin: ramp("#24401a", "#3e6a22", "#5e9a2c", "#8cc440", "#c0e66c"),
  orc: ramp("#1a3428", "#2a5236", "#3e7446", "#5c9a56", "#88be70"),
  slime: ramp("#0c5236", "#13804c", "#25b466", "#58dc8c", "#b0f8c8"),
  rotina: ramp("#2a1858", "#442a88", "#6a46bc", "#9c7af6", "#cbb4ff"),
  treino: ramp("#561032", "#8c1e4a", "#c62e68", "#f44c94", "#ff9cc6"),
  bone: ramp("#7c6c50", "#ab9a72", "#d4c69c", "#efe6c8", "#fffbec"),
  steel: ramp("#26262f", "#40404c", "#62626f", "#9090a0", "#cdcdd8"),
  wood: ramp("#36200e", "#5a381a", "#80542a", "#a6763c", "#c89a58"),
  stone: ramp("#2c2c36", "#464652", "#666673", "#8c8c98", "#b8b8c2"),
  moss: ramp("#1c3a1e", "#2c5a28", "#3e7c30", "#5aa03c", "#86c450"),
  red: ramp("#4a0e14", "#8a1a22", "#c8303a", "#f05a5a", "#ff9c94"),
  cream: ramp("#8a7458", "#b49c78", "#d8c49c", "#efe0bc", "#fff8e4"),
  night: ramp("#0e0a18", "#1a1428", "#2a2140", "#3c3058", "#54467a"),
} as const;

const MATERIAL_RAMPS: Record<Exclude<Material, "prisma" | "cromatica">, Ramp> = {
  madeira: ramp("#36200e", "#5c3a1a", "#88582a", "#b07a3c", "#d6a466"),
  pedra: ramp("#2e3038", "#4a4d57", "#6c707b", "#969aa5", "#c4c8d0"),
  ferro: ramp("#2c3846", "#4c5c6e", "#788a9c", "#adbccb", "#e8f0f7"),
  ouro: ramp("#6a3e06", "#a6660c", "#dea020", "#f8d24a", "#fff6b0"),
  diamante: ramp("#0c4658", "#187890", "#30b0c6", "#72e0ec", "#d6fcff"),
};

const PRISM_HUES = [350, 28, 52, 135, 200, 262];

export function hueRamp(h: number): Ramp {
  return [hsl(h, 0.62, 0.22), hsl(h, 0.7, 0.36), hsl(h, 0.78, 0.52), hsl(h, 0.88, 0.7), hsl(h, 0.95, 0.9)];
}

/**
 * Rampa de um material no ponto (x, y) da peça. Prisma: faixas de arco-íris na diagonal.
 * Cromática: as cores correm pela peça; `phase` (graus) gira o arco-íris (para animar depois).
 */
export function materialRamp(material: Material, x = 0, y = 0, phase = 0): Ramp {
  if (material === "prisma") return hueRamp(PRISM_HUES[(((x + y) >> 1) % PRISM_HUES.length + PRISM_HUES.length) % PRISM_HUES.length]!);
  if (material === "cromatica") return hueRamp((((x * 9 + y * 13) * 3 + phase) % 360 + 360) % 360);
  return MATERIAL_RAMPS[material];
}

/** Cor de destaque de cada material para textos e molduras (tom 3). */
export function materialAccent(material: Material): RGB {
  return materialRamp(material, 2, 2)[3];
}

export const AREA_RAMP = { rotina: RAMPS.rotina, treino: RAMPS.treino, alimentacao: RAMPS.slime } as const;
