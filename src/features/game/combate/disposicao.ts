// Combate cartoon (RPG, Etapa 3): onde cada um fica no campo, em pixels da tela. O chão da arte vai de 61% a 91% da altura.
// Cada inimigo ganha um lugar e fica nele até cair: quem sobra não troca de posição no meio da luta. Puro.
import type { Strength } from "../../../domain/game/bestiario.ts";
import { FLOOR, type Ambiente } from "../cenarios/ambientes.ts";
import { PRANCHA } from "../itens-arte/prancha.manifest.ts";
import { CREATURES, HERO, type CreatureId } from "./elenco.ts";

export interface Spot {
  x: number;
  y: number;
}
export interface Field {
  W: number;
  H: number;
  /** Altura do herói na tela: a régua de todos os outros. */
  tall: number;
  hero: Spot;
  /** O companheiro, à frente e um pouco para trás do herói. */
  pet: Spot;
  /** O mercador e a barraca dele, no fundo do campo, onde o chão começa. */
  merchant: Spot & { h: number };
  stall: Spot & { h: number };
  boss: Spot;
  slots: readonly Spot[];
  /** Com o chefe em campo. */
  slotsWithBoss: readonly Spot[];
}

const STALL = PRANCHA.barraca;
export const SLOTS = 6;
export const SLOTS_WITH_BOSS = 3;

const STANDING = [[0.55, 0.885], [0.7, 0.795], [0.87, 0.885], [0.5, 0.76], [0.9, 0.735], [0.68, 0.675]] as const;
const LYING = [[0.5, 0.9], [0.66, 0.815], [0.82, 0.91], [0.52, 0.735], [0.91, 0.765], [0.74, 0.7]] as const;
/** Onde o chão é baixo (vista de lado), eles se abrem em mais fileiras: o forte atrás, os outros à frente dele, nenhum escondido. */
const LOW_STANDING = [[0.485, 0.9], [0.64, 0.65], [0.9, 0.905], [0.515, 0.74], [0.925, 0.7], [0.69, 0.86]] as const;
const LOW_LYING = [[0.47, 0.9], [0.66, 0.735], [0.83, 0.91], [0.55, 0.8], [0.93, 0.8], [0.71, 0.87]] as const;
const FRONT = [[0.45, 0.9], [0.66, 0.91], [0.88, 0.9]] as const;

/** O quanto a câmera chega perto da arte nesta tela. */
export const nearFor = (W: number, H: number, floor: Ambiente["floor"]): number => (W < H ? (floor.near ?? 1) : 1);

export function fieldFor(W: number, H: number, whole: Ambiente["floor"] = FLOOR): Field {
  const wide = W > H;
  // a arte é presa pelo pé da tela: mais perto, o chão sobe
  const near = nearFor(W, H, whole);
  const up = (y: number) => 1 - (1 - y) * near;
  const floor = { top: up(whole.top), bottom: up(whole.bottom), back: whole.back === undefined ? undefined : up(whole.back) };
  const low = whole.near !== undefined;
  const at = ([x, y]: readonly [number, number]): Spot => ({ x: Math.round(x * W), y: Math.round((floor.top + ((y - FLOOR.top) / (FLOOR.bottom - FLOOR.top)) * (floor.bottom - floor.top)) * H) });
  const tall = Math.round(Math.max(76, Math.min(250, wide ? Math.min(H * 0.27, W * 0.2) : Math.min(H * 0.205, W * 0.42))));
  // o mercador fica à esquerda da barraca: nenhum inimigo nem chefe chega até ele
  const back = floor.back ? Math.round(floor.back * H) : at([0, 0.622]).y;
  const petSpot = at(wide ? [0.155, 0.915] : [0.125, 0.912]);
  if (H > 420) petSpot.y = Math.min(petSpot.y, H - 72);
  if (petSpot.y < H * 0.9 || (low && W < 600)) petSpot.x = 0;
  const hero = at(wide ? [0.24, 0.84] : low ? [0.26, 0.797] : [0.19, 0.81]);
  // em tela baixa de pé, os pés dele também ficam acima do cartão da Vila
  if (!wide) hero.y = Math.min(hero.y, H - 70);
  const merchantX = Math.round(wide ? W * 0.36 : Math.max(0.135 * W, tall * 0.33));
  const stallH = tall * 0.84;
  return {
    W,
    H,
    tall,
    // acima do cartão da Vila, que fica embaixo, à esquerda
    pet: petSpot,
    merchant: { x: merchantX, y: back, h: tall * 0.74 },
    stall: { x: Math.round(merchantX + tall * 0.2 + (stallH * STALL.w) / STALL.h / 2), y: back - 2, h: stallH },
    hero,
    boss: at(wide ? [0.72, 0.8] : [0.67, 0.78]),
    slots: (low ? (wide ? LOW_LYING : LOW_STANDING) : wide ? LYING : STANDING).map(at),
    slotsWithBoss: FRONT.map(at),
  };
}

/** Os fortes ficam no centro; os pequenos, em volta. */
const WANTS: Record<Strength, readonly number[]> = { forte: [1, 0, 2, 4, 3, 5], normal: [0, 2, 1, 4, 3, 5], pequeno: [2, 3, 5, 4, 0, 1] };

/** Os lugares de quem está em campo: quem já tinha um continua nele; quem chega pega o melhor livre para a sua força. */
export function assignSlots(held: ReadonlyMap<string, number>, present: readonly { key: string; strength: Strength }[], count: number): Map<string, number> {
  const out = new Map<string, number>();
  for (const p of present) {
    const slot = held.get(p.key);
    if (slot !== undefined && slot < count && ![...out.values()].includes(slot)) out.set(p.key, slot);
  }
  for (const p of present) {
    if (out.has(p.key)) continue;
    const taken = new Set(out.values());
    const free = WANTS[p.strength].find((i) => i < count && !taken.has(i));
    if (free !== undefined) out.set(p.key, free);
  }
  return out;
}

/** Tamanho na tela: a proporção do desenho nunca muda; se não couber na largura, diminui inteiro. */
export function sizeOf(id: CreatureId, f: Field): { w: number; h: number; hover: number } {
  const c = CREATURES[id];
  let h = c.tall * f.tall;
  let w = (h * c.w) / c.h;
  const max = f.W * (c.tall > 1 ? 0.64 : 0.44);
  if (w > max) {
    h *= max / w;
    w = max;
  }
  return { w, h, hover: (c.hover ?? 0) * f.tall };
}

/** Os pés, com o corpo inteiro dentro da tela. */
export function placed(spot: Spot, w: number, f: Field): Spot {
  return { x: Math.round(Math.max(w / 2 + 6, Math.min(f.W - w / 2 - 6, spot.x))), y: spot.y };
}

export const heroWidth = (f: Field): number => (f.tall * HERO.lado.w) / HERO.lado.h;

/** Quanto o companheiro tem da altura do herói: na prancha eles estão na mesma escala; o maior tem metade. */
export const petShare = (id: keyof typeof PRANCHA.pets): number => (PRANCHA.pets[id].h / 254) * 0.5;
export const petHeight = (id: keyof typeof PRANCHA.pets, f: Field): number => f.tall * petShare(id);
