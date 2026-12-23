// A vila (RPG, Etapa 2, ajuste de 22/12/2026): onde cada morador fica na praça e como a câmera e a caixa de diálogo se
// arrumam. As posições são os pés, em pixels da arte oficial (1672×941), sempre em chão livre. Puro.
import { NPC_IDS, type NpcId } from "../../../domain/game/missoes.ts";

export const VILA = { file: "game/missoes/vila.png", w: 1672, h: 941 } as const;

/** Desenho oficial de cada um: medidas do arquivo. */
export const VILLAGERS: Record<NpcId, { x: number; y: number; w: number; h: number }> = {
  ancia: { x: 455, y: 650, w: 89, h: 151 },
  criada: { x: 628, y: 598, w: 93, h: 158 },
  camponesa: { x: 372, y: 800, w: 113, h: 155 },
  viajante: { x: 600, y: 842, w: 101, h: 159 },
  guerreira: { x: 800, y: 812, w: 102, h: 182 },
  arqueiro: { x: 985, y: 858, w: 96, h: 160 },
  mago: { x: 1185, y: 790, w: 141, h: 177 },
  ferreiro: { x: 1208, y: 612, w: 136, h: 181 },
  estudioso: { x: 1408, y: 672, w: 113, h: 187 },
  cavaleiro: { x: 1580, y: 716, w: 96, h: 179 },
};

/** Quem está no fundo da praça é menor; a proporção do desenho nunca muda. */
const depth = (y: number): number => 0.72 + ((y - 590) / 280) * 0.3;

export interface World {
  /** A janela e a vila inteira, em pixels da tela. */
  W: number;
  H: number;
  w: number;
  h: number;
  scale: number;
}

export function worldFor(W: number, H: number): World {
  // no celular deitado a vila inteira caberia, mas miúda: chega mais perto, e a câmera ganha espaço para tirar o morador de
  // trás da caixa
  const scale = Math.max(W / VILA.w, H / VILA.h) * (W > H && H < 480 ? 1.2 : 1);
  return { W, H, scale, w: Math.round(VILA.w * scale), h: Math.round(VILA.h * scale) };
}

export interface Place {
  npc: NpcId;
  /** Pés, em pixels da tela, dentro da vila (a origem é o canto da arte). */
  x: number;
  y: number;
  width: number;
  height: number;
}

export function placeOf(npc: NpcId, v: World): Place {
  const a = VILLAGERS[npc];
  const k = depth(a.y) * v.scale;
  return { npc, x: a.x * v.scale, y: a.y * v.scale, width: a.w * k, height: a.h * k };
}

/** Todos, do fundo para a frente. */
export const placesFor = (v: World): Place[] => NPC_IDS.map((npc) => placeOf(npc, v)).sort((a, b) => a.y - b.y);

const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

export type Side = "baixo" | "esquerda" | "direita";

/** Na tela em pé a caixa fica embaixo, de ponta a ponta; na larga, embaixo e do lado oposto ao morador. */
export function dialogSide(npc: NpcId, v: World): Side {
  if (v.W <= v.H) return "baixo";
  return VILLAGERS[npc].x < VILA.w / 2 ? "direita" : "esquerda";
}

/** Até onde rolar a vila para ver um morador: no meio, ou na metade livre quando há caixa ao lado. */
export function scrollTo(npc: NpcId, v: World, side: Side | null): number {
  const at = side === "direita" ? 0.26 : side === "esquerda" ? 0.74 : 0.5;
  return Math.round(clamp(placeOf(npc, v).x - v.W * at, 0, Math.max(0, v.w - v.W)));
}

/** Quanto a vila sobe para a caixa embaixo não cobrir o morador (o vão que sobra fica atrás da caixa). */
export function liftFor(npc: NpcId, v: World, side: Side | null, dialogHeight: number): number {
  if (side !== "baixo") return 0;
  const feet = placeOf(npc, v).y - (v.h - v.H);
  return Math.round(clamp(feet + 30 - (v.H - dialogHeight), 0, dialogHeight));
}
