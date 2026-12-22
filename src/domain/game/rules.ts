// Jogo (escopo aprovado em 15/12/2026, docs/jogo.md): valores, escada de materiais e tamanho dos recordes.
// Tudo o que é número de balanceamento mora aqui, para ajustar depois de uma semana de uso.
import { toGrams } from "../training/loads.ts";
import type { PersonalRecord } from "../training/prs.ts";

export const GAME = {
  /** XP por nível até a curva nova valer (`curveFrom` no registro do jogo). */
  xpPerLevel: 150,
  /** XP de um item da Rotina pelo período dele (ganho se feito, perda se não feito). */
  rotinaXp: { dia: 10, semana: 25, mes: 50 },
  treinoXp: 20,
  treinoForca: 3,
  refeicaoXp: 5,
  refeicaoFoco: 1,
  /** O máximo de XP e de vida que um dia pode tirar, sem armadura. */
  dayLossCap: 50,
  /** Quanto cada ponto de armadura baixa o teto do dia. */
  armorCapStep: 5,
  minLossCap: 20,
  hpMax: 100,
  /** Vida que volta sozinha quando o dia vira. */
  hpRegen: 10,
  /** Vida que a onda limpa cura. */
  hpCleanHeal: 30,
  /** Vida com que o herói levanta depois de cair. */
  hpAfterKnockout: 50,
  cleanWavesPerArmor: 5,
  /**
   * Um chefe chega a cada 10 níveis alcançados (10, 20, 30…; pedido de 16/12/2026), no dia seguinte, e fica até
   * ser derrotado (onda limpa num dia em que ele está). A ordem é a de BOSSES, em rodízio.
   */
  bossEveryLevels: 10,
  /** Moedas por chefe derrotado. */
  bossCoins: 3,
  /** Moedas por nível subido (nível nunca cai, então moeda ganha não se perde). */
  coinsPerLevel: 1,
} as const;

/** Curvas aprovadas em 21/12/2026: XP de um nível para o próximo (não é o total acumulado). */
export const LEVEL_CURVE = { firstLevel: 1, base: 150, step: 10 } as const;
export const ATTRIBUTE_CURVE = { firstLevel: 1, base: 50, step: 10 } as const;

const curve = (c: { base: number; step: number }, level: number): number => c.base + c.step * (level - 1);
export const levelCost = (level: number): number => curve(LEVEL_CURVE, level);
export const attributeCost = (level: number): number => curve(ATTRIBUTE_CURVE, level);

export type BossKind = "golem" | "dragao" | "lich";

/** Rodízio dos chefes: o 1º derrotado é o golem, depois o dragão, depois o lich, e recomeça. */
export const BOSSES: readonly BossKind[] = ["golem", "dragao", "lich"];

export const BOSS_NAMES: Record<BossKind, string> = { golem: "Golem", dragao: "Dragão", lich: "Lich" };

export type Material = "madeira" | "pedra" | "ferro" | "ouro" | "diamante" | "prisma" | "cromatica";

export const MATERIALS: readonly Material[] = ["madeira", "pedra", "ferro", "ouro", "diamante", "prisma", "cromatica"];

export const MATERIAL_NAMES: Record<Material, string> = {
  madeira: "Madeira",
  pedra: "Pedra",
  ferro: "Ferro",
  ouro: "Ouro",
  diamante: "Diamante",
  prisma: "Prisma",
  cromatica: "Cromática",
};

/** Pontos para cada material, na ordem de MATERIALS. */
export const SWORD_TIERS: readonly number[] = [0, 10, 25, 50, 90, 150, 250];
export const ARMOR_TIERS: readonly number[] = [0, 1, 2, 4, 6, 9, 13];

export interface Equipment {
  material: Material;
  /** 1 (madeira) a 7 (cromática). */
  tier: number;
  points: number;
  /** Pontos do próximo material; null no último. */
  nextAt: number | null;
  nextMaterial: Material | null;
}

export function equipmentFor(points: number, tiers: readonly number[]): Equipment {
  let index = 0;
  tiers.forEach((min, i) => {
    if (points >= min) index = i;
  });
  const last = index === tiers.length - 1;
  return {
    material: MATERIALS[index] ?? "madeira",
    tier: index + 1,
    points,
    nextAt: last ? null : (tiers[index + 1] ?? null),
    nextMaterial: last ? null : (MATERIALS[index + 1] ?? null),
  };
}

/** O máximo que um dia pode tirar com essa armadura. */
export function lossCap(armorPoints: number): number {
  return Math.max(GAME.minLossCap, GAME.dayLossCap - GAME.armorCapStep * armorPoints);
}

export const armorPointsFor = (cleanWaves: number): number => Math.floor(cleanWaves / GAME.cleanWavesPerArmor);

/**
 * Tamanho de um recorde para a espada: 1 normal, 2 forte, 3 insano.
 * Carga: até +5%, até +10%, acima. Repetições: +1–2, +3–4, +5. Tempo: até +10%, até +25%, acima.
 */
export function recordTier(r: PersonalRecord): 1 | 2 | 3 {
  const tierByPct = (gain: number, normal: number, strong: number): 1 | 2 | 3 => (gain <= normal ? 1 : gain <= strong ? 2 : 3);
  if (r.kind === "carga" && r.load !== null && r.previous > 0) {
    // Em gramas, para 52,5 kg sobre 50 kg dar exatamente 5%.
    const pct = ((toGrams(r.load) - toGrams(r.previous)) * 100) / toGrams(r.previous);
    return tierByPct(pct, 5, 10);
  }
  if (r.kind === "tempo" && r.seconds !== null && r.previous > 0) return tierByPct(((r.seconds - r.previous) * 100) / r.previous, 10, 25);
  const delta = (r.reps ?? 0) - r.previous;
  return delta <= 2 ? 1 : delta <= 4 ? 2 : 3;
}
