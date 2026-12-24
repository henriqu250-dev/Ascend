// A vila (RPG, Etapa 2, ajuste de 22/12/2026): os pontos da praça onde os moradores ficam e como a câmera e a caixa de diálogo se
// arrumam. As posições são os pés, em pixels da arte oficial (1672×941), sempre em chão livre. Puro.
import type { NpcId } from "../../../domain/game/missoes.ts";
import { AMBIENTES } from "../cenarios/ambientes.ts";

export const VILA = AMBIENTES.vila.art!;

/** Desenho oficial de cada um: medidas do arquivo. */
export const VILLAGERS: Record<NpcId, { w: number; h: number }> = {
  ancia: { w: 89, h: 151 },
  criada: { w: 93, h: 158 },
  camponesa: { w: 113, h: 155 },
  viajante: { w: 101, h: 159 },
  guerreira: { w: 102, h: 182 },
  arqueiro: { w: 96, h: 160 },
  mago: { w: 141, h: 177 },
  ferreiro: { w: 136, h: 181 },
  estudioso: { w: 113, h: 187 },
  cavaleiro: { w: 96, h: 179 },
};

/** Os dez pontos da praça, em chão livre. Quem chega fica em qualquer um que esteja vago (domain/game/praca.ts). */
export const SPOTS: readonly { x: number; y: number }[] = [
  { x: 455, y: 650 },
  { x: 628, y: 598 },
  { x: 372, y: 800 },
  { x: 600, y: 842 },
  { x: 800, y: 812 },
  { x: 985, y: 858 },
  { x: 1185, y: 790 },
  { x: 1208, y: 612 },
  { x: 1408, y: 672 },
  { x: 1580, y: 716 },
];

/** Quem está no fundo da praça é menor; a proporção do desenho nunca muda. */
export const depth = (y: number): number => 0.72 + ((y - 590) / 280) * 0.3;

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

/** Meia largura do herói vestido e com a espada, em pixels da arte. */
const HERO_HALF = 68;

export interface Place {
  npc: NpcId;
  /** Pés, em pixels da tela, dentro da vila (a origem é o canto da arte). */
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Alguém num dos pontos da praça. */
export interface Standing {
  npc: NpcId;
  spot: number;
}

export function placeOf({ npc, spot }: Standing, v: World): Place {
  const [a, at] = [VILLAGERS[npc], SPOTS[spot]!];
  const k = depth(at.y) * v.scale;
  return { npc, x: at.x * v.scale, y: at.y * v.scale, width: a.w * k, height: a.h * k };
}

/** Quem está na praça, do fundo para a frente. */
export const placesFor = (here: readonly Standing[], v: World): Place[] => here.map((r) => placeOf(r, v)).sort((a, b) => a.y - b.y);

const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

export type Side = "baixo" | "esquerda" | "direita";

/** Na tela em pé a caixa fica embaixo, de ponta a ponta; na larga, embaixo e do lado oposto ao morador. */
export function dialogSide(who: Standing, v: World): Side {
  if (v.W <= v.H) return "baixo";
  return SPOTS[who.spot]!.x < VILA.w / 2 ? "direita" : "esquerda";
}

/** Até onde rolar a vila para ver um morador: no meio, ou na metade livre quando há caixa ao lado. */
export function scrollTo(who: Standing, v: World, side: Side | null): number {
  const at = side === "direita" ? 0.26 : side === "esquerda" ? 0.74 : 0.5;
  return Math.round(clamp(placeOf(who, v).x - v.W * at, 0, Math.max(0, v.w - v.W)));
}

/** Ao entrar: o morador e o herói, os dois inteiros na tela. */
export function openingScroll(who: Standing, hero: { x: number; y: number }, v: World): number {
  const a = placeOf(who, v);
  const half = HERO_HALF * depth(hero.y) * v.scale;
  const x = hero.x * v.scale;
  const [left, right] = [Math.min(a.x - a.width / 2, x - half), Math.max(a.x + a.width / 2, x + half)];
  return Math.round(clamp((left + right) / 2 - v.W / 2, 0, Math.max(0, v.w - v.W)));
}

/** Até onde, na arte, o herói pode esperar para os dois caberem juntos na tela. */
export const reachFor = (v: World): number => v.W / v.scale - 2 * HERO_HALF;

/** Quanto a vila sobe para a caixa embaixo não cobrir o morador (o vão que sobra fica atrás da caixa). */
export function liftFor(who: Standing, v: World, side: Side | null, dialogHeight: number): number {
  if (side !== "baixo") return 0;
  const feet = placeOf(who, v).y - (v.h - v.H);
  return Math.round(clamp(feet + 30 - (v.H - dialogHeight), 0, dialogHeight));
}
