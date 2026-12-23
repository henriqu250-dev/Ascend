// Combate cartoon (RPG, Etapa 3): os desenhos oficiais da prancha de 21/12/2026 (recortados por tools/arte/combate.py), o
// tamanho de cada um na cena, para que lado olha e como entra. As proporções entre largura e altura nunca mudam.
import type { EnemyId } from "../../../domain/game/bestiario.ts";
import type { BossKind } from "../../../domain/game/rules.ts";
import { framedRig, type MonsterRig } from "../anim/monstros/registro.ts";
import type { SpriteKey } from "../sprites/manifest.ts";

export type CreatureId = EnemyId | BossKind;
/** Como chega à luta (e, ao contrário, como vai embora). */
export type Arrival = "salta" | "corre" | "voa" | "brota" | "desce" | "acende" | "cai";

export interface Creature {
  /** Tamanho do desenho oficial, em pixels. */
  w: number;
  h: number;
  /** Altura na cena, em alturas do herói. */
  tall: number;
  /** O desenho olha para a direita: é espelhado para encarar o herói. */
  flip?: boolean;
  /** Voa: altura do chão, em alturas do herói. */
  hover?: number;
  arrival: Arrival;
}

export const CREATURES: Record<CreatureId, Creature> = {
  "slime-verde": { w: 97, h: 75, tall: 0.44, flip: true, arrival: "salta" },
  "slime-azul": { w: 94, h: 75, tall: 0.44, flip: true, arrival: "salta" },
  "slime-roxo": { w: 101, h: 76, tall: 0.44, flip: true, arrival: "salta" },
  "morcego-a": { w: 135, h: 83, tall: 0.42, hover: 0.42, arrival: "voa" },
  "morcego-b": { w: 144, h: 72, tall: 0.38, hover: 0.42, arrival: "voa" },
  "morcego-filhote": { w: 68, h: 42, tall: 0.34, hover: 0.42, arrival: "voa" },
  cogumelo: { w: 101, h: 103, tall: 0.5, arrival: "brota" },
  aranha: { w: 105, h: 81, tall: 0.42, arrival: "desce" },
  "chama-azul": { w: 63, h: 103, tall: 0.52, hover: 0.08, arrival: "acende" },
  "goblin-clava": { w: 95, h: 105, tall: 0.66, arrival: "salta" },
  "goblin-escudo": { w: 73, h: 111, tall: 0.68, arrival: "salta" },
  "goblin-adaga": { w: 72, h: 104, tall: 0.65, arrival: "salta" },
  "esqueleto-espada": { w: 93, h: 111, tall: 0.7, arrival: "brota" },
  "esqueleto-a": { w: 59, h: 115, tall: 0.7, arrival: "brota" },
  "esqueleto-b": { w: 52, h: 106, tall: 0.68, arrival: "brota" },
  "diabrete-tridente": { w: 96, h: 108, tall: 0.68, arrival: "cai" },
  "diabrete-lanca": { w: 85, h: 109, tall: 0.68, arrival: "cai" },
  "lobo-esquerda": { w: 146, h: 111, tall: 0.8, arrival: "corre" },
  "javali-a": { w: 129, h: 99, tall: 0.78, arrival: "corre" },
  "javali-b": { w: 142, h: 103, tall: 0.78, arrival: "corre" },
  golem: { w: 229, h: 198, tall: 1.4, arrival: "brota" },
  dragao: { w: 328, h: 208, tall: 1.35, arrival: "voa" },
  lich: { w: 155, h: 185, tall: 1.35, arrival: "acende" },
};

export const HERO = { lado: { file: "heroi-lado", w: 91, h: 217 }, frente: { file: "heroi-frente", w: 135, h: 224 }, costas: { file: "heroi-costas", w: 117, h: 220 } } as const;
export const CAMPO = { file: "game/combate/campo.png", w: 1672, h: 941 } as const;
export type HeroArt = (typeof HERO)[keyof typeof HERO]["file"];
export const HERO_ART: readonly HeroArt[] = Object.values(HERO).map((h) => h.file);
export const artFile = (id: CreatureId | HeroArt): string => `game/combate/${id}.png`;

/** Tempos (ms do jogo). O golpe do ataque sai no meio dele; o "pouso" da entrada, quando toca o chão. */
export const TIMES = { entrance: 640, land: 520, attack: 760, strike: 380, hit: 260, defeat: 620, exit: 460 } as const;

/**
 * O rig de quem é animado pela malha (corpos.ts): os mesmos estados, eventos e transições dos outros monstros, com um
 * "quadro" só. Quem desenha pergunta há quanto tempo o estado começou.
 */
export function creatureRig(id: CreatureId): MonsterRig {
  const one = (ms: number) => ({ frames: [0], durations: [ms] });
  const c = CREATURES[id];
  return framedRig({
    sprite: id as unknown as SpriteKey,
    size: { w: c.w, h: c.h },
    sheets: [],
    frames: [[0, 0, 0, c.w, c.h, 0, 0]],
    clips: {
      entrance: { frames: [0, 0], durations: [TIMES.land, TIMES.entrance - TIMES.land], events: [{ frame: 0, name: "surge" }, { frame: 1, name: "pouso" }] },
      idle: one(1000),
      attack: { frames: [0, 0], durations: [TIMES.strike, TIMES.attack - TIMES.strike], events: [{ frame: 1, name: "golpe" }] },
      hit: one(TIMES.hit),
      defeat: one(TIMES.defeat),
      exit: one(TIMES.exit),
    },
  });
}
