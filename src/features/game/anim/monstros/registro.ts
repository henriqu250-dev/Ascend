// Monstros vivos (docs/monstros-animacao.md, seção 6): o rig de cada personagem, isto é, os clipes de cada um dos
// 7 estados. Os quadros montados com partes oficiais chegam na fase 2 (gerados por tools/animacao); até lá, e para
// quem ainda não tem, vale o rig "parado": a pose oficial em todos os estados, com a entrada e a derrota feitas pelos
// efeitos da Etapa 1 (montar e desfazer em blocos dos próprios pixels).
import type { StateDef } from "../machine.ts";
import type { SpriteKey } from "../../sprites/manifest.ts";

export type MonsterState = "hidden" | "spawn" | "entrance" | "idle" | "attack" | "hit" | "defeat";
export const MONSTER_STATES: readonly MonsterState[] = ["hidden", "spawn", "entrance", "idle", "attack", "hit", "defeat"];

export interface MonsterRig {
  states: Record<MonsterState, StateDef>;
  /** Quadros da folha do personagem. */
  frames: number;
  /** Estados em que o próprio personagem é desenhado (nos outros, quem desenha são os efeitos). */
  drawn: readonly MonsterState[];
}

/**
 * Duração (ms) dos estados de uma vez só no rig parado: a entrada é a montagem em blocos da Etapa 1, e o dano é o
 * próprio impacto (faíscas, congelamento e os blocos se desfazendo), sem pose própria — por isso dura 1 ms.
 */
export const STILL_MS = { spawn: 1, entrance: 520, attack: 400, hit: 1, defeat: 600 } as const;

export function stillRig(): MonsterRig {
  const once = (name: string, ms: number) => ({ name, frames: [0], durations: [ms], mode: "once" as const });
  const loop = (name: string) => ({ name, frames: [0], fps: 1, mode: "loop" as const });
  return {
    frames: 1,
    drawn: ["idle", "attack"],
    states: {
      hidden: { clip: loop("hidden"), priority: 0, next: "hidden" },
      spawn: { clip: once("spawn", STILL_MS.spawn), priority: 2, next: "entrance" },
      entrance: { clip: once("entrance", STILL_MS.entrance), priority: 3, next: "idle" },
      idle: { clip: loop("idle"), priority: 1 },
      attack: { clip: once("attack", STILL_MS.attack), priority: 4, next: "idle" },
      hit: { clip: once("hit", STILL_MS.hit), priority: 5, next: "idle" },
      defeat: { clip: once("defeat", STILL_MS.defeat), priority: 6, next: "hidden" },
    },
  };
}

/** Rigs com quadros próprios (fase 2 em diante). */
const RIGS: Partial<Record<SpriteKey, () => MonsterRig>> = {};

export function rigFor(sprite: SpriteKey): MonsterRig {
  return RIGS[sprite]?.() ?? stillRig();
}
