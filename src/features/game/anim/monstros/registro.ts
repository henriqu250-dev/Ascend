// Monstros vivos (docs/monstros-animacao.md, seção 6): o rig de cada personagem, isto é, os clipes de cada um dos
// 7 estados. Quem tem quadros montados com partes oficiais (fase 2 em diante, gerados por tools/animacao/gerar.py)
// usa o rig com quadros; os outros, o rig "parado": a pose oficial em todos os estados, com a entrada e a derrota
// feitas pelos efeitos da Etapa 1 (montar e desfazer em blocos dos próprios pixels).
import type { ClipEvent } from "../clip.ts";
import type { StateDef } from "../machine.ts";
import type { Choreo } from "./coreografia.ts";
import { ESQUELETO } from "./dados/esqueleto.ts";
import { LOBO } from "./dados/lobo.ts";
import { SLIME } from "./dados/slime.ts";
import { ESQUELETO_CHOREO } from "./entradas/esqueleto.ts";
import { LOBO_CHOREO } from "./entradas/lobo.ts";
import { SLIME_CHOREO } from "./entradas/slime.ts";
import type { SpriteKey } from "../../sprites/manifest.ts";

export type MonsterState = "hidden" | "spawn" | "entrance" | "idle" | "attack" | "hit" | "defeat";
export const MONSTER_STATES: readonly MonsterState[] = ["hidden", "spawn", "entrance", "idle", "attack", "hit", "defeat"];

export interface MonsterRig {
  states: Record<MonsterState, StateDef>;
  /** Quadros da folha do personagem. */
  frames: number;
  /** Estados em que o próprio personagem é desenhado (nos outros, quem desenha são os efeitos). */
  drawn: readonly MonsterState[];
  /** Quanto dura o ato da entrada (ms do jogo): o surgir mais a entrada. */
  entranceMs: number;
  /** Os quadros gerados (só no rig com quadros). */
  framed?: FramedRigData;
  /** Caminho na praça e efeitos dos eventos de quadro (só no rig com quadros). */
  choreo?: Choreo;
}

/** Um clipe gerado: quadros da lista `frames` dos dados, quanto cada um dura (ms) e os eventos. */
export interface FramedClip {
  frames: readonly number[];
  durations: readonly number[];
  events?: readonly ClipEvent[];
}

/** Clipes que o gerador entrega; `exit` é a saída da cobrança (feita com quadros que já existem). */
export type FramedClipName = "entrance" | "idle" | "attack" | "hit" | "defeat" | "exit";

/**
 * Dados gerados de um personagem (src/features/game/anim/monstros/dados/<id>.ts). Cada quadro é um recorte justo de
 * uma das folhas: [folha, sx, sy, w, h, ox, oy], com (ox, oy) o canto do recorte em relação ao canto do sprite
 * oficial, em pixels da imagem (o quadro fica alinhado com o oficial: mesma escala, mesmos pés).
 */
export interface FramedRigData {
  sprite: SpriteKey;
  /** Tamanho do sprite oficial (o espelho reflete dentro dele). */
  size: { w: number; h: number };
  /** 0: espera, ataque, dano e derrota; 1: entrada e saída. */
  sheets: readonly string[];
  frames: readonly (readonly [number, number, number, number, number, number, number])[];
  clips: Readonly<Record<FramedClipName, FramedClip>>;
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
    entranceMs: STILL_MS.entrance,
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

/** Rig a partir dos dados gerados: cada estado toca o seu clipe; o surgir é o primeiro quadro da entrada, por 1 ms. */
export function framedRig(data: FramedRigData, choreo?: Choreo): MonsterRig {
  const n = data.frames.length;
  for (const [name, c] of Object.entries(data.clips)) {
    if (c.frames.length === 0 || c.frames.length !== c.durations.length) throw new Error(`${data.sprite}: clipe ${name} com quadros e durações que não batem`);
    if (c.frames.some((f) => !(f >= 0 && f < n))) throw new Error(`${data.sprite}: clipe ${name} com quadro fora da folha`);
    if (c.events?.some((e) => !(e.frame >= 0 && e.frame < c.frames.length))) throw new Error(`${data.sprite}: clipe ${name} com evento fora do clipe`);
  }
  const c = data.clips;
  const once = (name: FramedClipName) => ({ name, frames: c[name].frames, durations: c[name].durations, mode: "once" as const, events: c[name].events });
  const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + Math.max(1, b), 0);
  return {
    frames: n,
    drawn: ["spawn", "entrance", "idle", "attack", "hit", "defeat"],
    entranceMs: STILL_MS.spawn + sum(c.entrance.durations),
    framed: data,
    choreo,
    states: {
      hidden: { clip: { name: "hidden", frames: [c.entrance.frames[0]!], fps: 1, mode: "loop" }, priority: 0, next: "hidden" },
      spawn: { clip: { name: "spawn", frames: [c.entrance.frames[0]!], durations: [STILL_MS.spawn], mode: "once" }, priority: 2, next: "entrance" },
      entrance: { clip: once("entrance"), priority: 3, next: "idle" },
      idle: { clip: { name: "idle", frames: c.idle.frames, durations: c.idle.durations, mode: "loop", events: c.idle.events }, priority: 1 },
      attack: { clip: once("attack"), priority: 4, next: "idle" },
      hit: { clip: once("hit"), priority: 5, next: "idle" },
      defeat: { clip: once("defeat"), priority: 6, next: "hidden" },
    },
  };
}

/** Personagens com quadros próprios (fase 2 em diante): os dados gerados e a coreografia de cada um. */
const FRAMED: Partial<Record<SpriteKey, { data: FramedRigData; choreo?: Choreo }>> = {
  "monstros/slime": { data: SLIME, choreo: SLIME_CHOREO },
  "monstros/esqueleto": { data: ESQUELETO, choreo: ESQUELETO_CHOREO },
  "monstros/lobo": { data: LOBO, choreo: LOBO_CHOREO },
};

/** Os dados gerados de um sprite (ou nada, se ele ainda usa o rig parado). */
export function framedDataFor(sprite: SpriteKey): FramedRigData | undefined {
  return FRAMED[sprite]?.data;
}

export function rigFor(sprite: string): MonsterRig {
  const f = FRAMED[sprite as SpriteKey];
  return f ? framedRig(f.data, f.choreo) : stillRig();
}
