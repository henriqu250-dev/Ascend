// Quem o herói enfrenta (RPG, Etapa 3; docs/rpg-etapa3.md): cada atividade tem uma categoria, e a categoria diz a força
// do inimigo e como a luta acontece. Tudo configurável aqui. Puro: sem React, sem banco e sem imagens.
//
// A força é só apresentação: XP, vida, moedas e níveis continuam vindo das regras da Etapa 1 (rules.ts).
import type { GameArea } from "./engine.ts";
import type { MissionRecord } from "./missoes.ts";
import type { BossKind } from "./rules.ts";

export type Category = "habito" | "refeicao" | "treino" | "missao";

export type SpeciesId = "slime" | "morcego" | "cogumelo" | "aranha" | "chama-azul" | "goblin" | "esqueleto" | "diabrete" | "lobo" | "javali";
/** Um desenho da prancha oficial. */
export type EnemyId =
  | "slime-verde" | "slime-azul" | "slime-roxo" | "morcego-a" | "morcego-b" | "morcego-filhote" | "cogumelo" | "aranha" | "chama-azul"
  | "goblin-clava" | "goblin-escudo" | "goblin-adaga" | "esqueleto-espada" | "esqueleto-a" | "esqueleto-b" | "diabrete-tridente" | "diabrete-lanca"
  | "lobo-esquerda" | "javali-a" | "javali-b";

export const SPECIES: Record<SpeciesId, { name: string; looks: readonly EnemyId[] }> = {
  slime: { name: "Slime", looks: ["slime-verde", "slime-azul", "slime-roxo"] },
  morcego: { name: "Morcego", looks: ["morcego-a", "morcego-b", "morcego-filhote"] },
  cogumelo: { name: "Cogumelo", looks: ["cogumelo"] },
  aranha: { name: "Aranha", looks: ["aranha"] },
  "chama-azul": { name: "Chama azul", looks: ["chama-azul"] },
  goblin: { name: "Goblin", looks: ["goblin-clava", "goblin-escudo", "goblin-adaga"] },
  esqueleto: { name: "Esqueleto", looks: ["esqueleto-espada", "esqueleto-a", "esqueleto-b"] },
  diabrete: { name: "Diabrete", looks: ["diabrete-tridente", "diabrete-lanca"] },
  lobo: { name: "Lobo", looks: ["lobo-esquerda"] },
  javali: { name: "Javali", looks: ["javali-a", "javali-b"] },
};

export type Strength = "pequeno" | "normal" | "forte";

/** Como se vence cada força: quantos golpes, e se o último é o golpe especial (com preparação). */
export const STRENGTH: Record<Strength, { name: string; hits: number; special: boolean; species: readonly SpeciesId[] }> = {
  pequeno: { name: "Inimigo pequeno", hits: 1, special: false, species: ["slime", "morcego", "cogumelo", "aranha", "chama-azul"] },
  normal: { name: "Inimigo comum", hits: 2, special: false, species: ["goblin", "esqueleto", "diabrete"] },
  forte: { name: "Inimigo forte", hits: 1, special: true, species: ["lobo", "javali"] },
};

/** Hábito: monstro pequeno. Refeição: monstro comum. Treino: o mais forte. Missão: conforme a recompensa dela. */
export const AREA_STRENGTH: Record<GameArea, Strength> = { rotina: "pequeno", alimentacao: "normal", treino: "forte" };
export const missionStrength = (m: Pick<MissionRecord, "coins">): Strength => (m.coins > 0 ? "normal" : "pequeno");

export interface Enemy {
  id: EnemyId;
  species: SpeciesId;
  name: string;
  strength: Strength;
}

/** Número estável a partir do texto (FNV-1a). */
function stableHash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  // mistura final: chaves parecidas (hábitos com id em sequência) não caem no mesmo bicho
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) >>> 0;
  return (h ^ (h >>> 13)) >>> 0;
}

/**
 * O inimigo de uma atividade num dia: fixo o dia todo e só dela. Não depende das outras tarefas, então criar, apagar ou
 * ignorar uma não troca o bicho das demais.
 */
export function enemyFor(strength: Strength, key: string, day: string): Enemy {
  const h = stableHash(`${day}|${key}`);
  const pool = STRENGTH[strength].species;
  const species = pool[h % pool.length]!;
  const { name, looks } = SPECIES[species];
  return { id: looks[Math.floor(h / pool.length) % looks.length]!, species, name, strength };
}

/** O que os chefes têm de próprio. A vida deles é a onda: esvazia a cada tarefa feita no dia. */
export const BOSS_TITLES: Record<BossKind, string> = { golem: "O guardião de pedra", dragao: "O terror dos céus", lich: "O senhor das sombras" };
