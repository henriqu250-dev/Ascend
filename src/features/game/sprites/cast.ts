// Elenco do Jogo (16/12/2026): quem aparece na tela, com as imagens da prancha (manifest.ts). Nada aqui muda a
// aparência dos personagens; só escolhe qual imagem usar, em que escala inteira, e em que ordem.
import type { GameArea } from "../../../domain/game/engine.ts";
import type { PetId } from "../../../domain/game/pets.ts";
import type { BossKind } from "../../../domain/game/rules.ts";
import { SPRITES, type SpriteKey } from "./manifest.ts";

export type MonsterId =
  | "slime" | "morcego" | "goblin" | "lobo" | "esqueleto" | "aranha" | "morcego-pequeno"
  | "javali" | "diabrete" | "cogumelo" | "chama-azul" | "flor" | "fantasma";

/**
 * Grupos de monstros por área, pela força (aprovados em 16/12/2026, 18:25): dieta = os mais fracos, rotina = os
 * médios, treino = os mais fortes. O zumbi (rotina) entra quando a arte oficial dele chegar.
 */
export const AREA_MONSTERS: Record<GameArea, readonly MonsterId[]> = {
  alimentacao: ["slime", "cogumelo", "flor", "morcego-pequeno", "chama-azul"],
  rotina: ["esqueleto", "fantasma", "aranha", "morcego"],
  treino: ["lobo", "javali", "goblin", "diabrete"],
};

export const MONSTER_NAMES: Record<MonsterId, string> = {
  slime: "Slime",
  morcego: "Morcego",
  goblin: "Goblin",
  lobo: "Lobo",
  esqueleto: "Esqueleto",
  aranha: "Aranha",
  "morcego-pequeno": "Morceguinho",
  javali: "Javali",
  diabrete: "Diabrete",
  cogumelo: "Cogumelo",
  "chama-azul": "Chama azul",
  flor: "Flor carnívora",
  fantasma: "Fantasma",
};

/** Número estável a partir do texto (FNV-1a): a mesma tarefa vira sempre o mesmo monstro. */
function stableHash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

/** Monstro de uma tarefa: sorteado de forma fixa dentro do grupo da área. */
export function monsterFor(area: GameArea, taskKey: string): MonsterId {
  const pool = AREA_MONSTERS[area];
  return pool[stableHash(taskKey) % pool.length]!;
}

/**
 * Monstros da onda inteira (na ordem da onda): cada tarefa começa pelo sorteio fixo dela e, se esse monstro já
 * está na onda, passa para o próximo do grupo; só repete quando a área tem mais tarefas que monstros.
 * Fica igual o dia todo, porque usa todas as tarefas da onda, feitas ou não.
 */
export function monstersForWave(tasks: readonly { key: string; area: GameArea }[]): Map<string, MonsterId> {
  const out = new Map<string, MonsterId>();
  const used = new Set<MonsterId>();
  for (const t of tasks) {
    const pool = AREA_MONSTERS[t.area];
    const start = stableHash(t.key) % pool.length;
    let pick = pool[start]!;
    for (let i = 0; i < pool.length; i++) {
      const m = pool[(start + i) % pool.length]!;
      if (!used.has(m)) {
        pick = m;
        break;
      }
    }
    used.add(pick);
    out.set(t.key, pick);
  }
  return out;
}

export const monsterSprite = (m: MonsterId): SpriteKey => `monstros/${m}`;
export const bossSprite = (b: BossKind): SpriteKey => `bosses/${b}`;

/** Bichinhos com desenho na prancha. Capivara, panda e biscoito continuam na lojinha, aguardando o desenho. */
export function petSprite(id: PetId, small: boolean): SpriteKey | null {
  const key = `pets/${id}${small ? "-metade" : ""}`;
  return key in SPRITES ? (key as SpriteKey) : null;
}

export const HERO_SHEETS = { frente: "protagonista/frente", lado: "protagonista/lado", costas: "protagonista/costas" } as const satisfies Record<string, SpriteKey>;

/** Tamanho na tela relativo ao herói: pets (já pela metade) e objetos de cena usam metade da escala. */
export function scaleFor(key: SpriteKey, spr: number): number {
  const half = key.startsWith("extras/") || key.startsWith("equipamentos/") || key.endsWith("-metade");
  return half ? Math.max(1, Math.round(spr / 2)) : spr;
}
