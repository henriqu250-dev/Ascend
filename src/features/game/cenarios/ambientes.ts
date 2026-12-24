// Os ambientes do jogo (RPG, Etapa 5; docs/rpg-etapa5.md): a arte oficial de cada um, como cabe na tela e quando aparece. Não
// há mapa nem passeio: são o cenário das lutas e das conversas. Puro.
export type AmbienteId = "floresta" | "masmorra" | "vila" | "arena";
export type BattleId = Exclude<AmbienteId, "vila">;

export interface Art {
  file: string;
  /** O primeiro plano, recortado do mesmo arquivo: passa na frente dos personagens. */
  front: string | null;
  w: number;
  h: number;
}

export interface Ambiente {
  name: string;
  /** null = sem arte oficial: a luta fica na Floresta. */
  art: Art | null;
  /** O ponto da largura da arte que fica no meio da tela, em pé e deitada (0 a 1). */
  focus: { standing: number; lying: number };
  /** Onde o chão começa e acaba, em alturas da tela. */
  floor: { top: number; bottom: number; /** Onde o mercador pisa, se a parede desce mais que o começo do chão. */ back?: number; /** Arte larga e baixa: quanto a câmera chega perto na tela em pé, para o chão ter espaço para todos (1 = inteira). */ near?: number };
  /** Folhas soltas ao vento. */
  leaves: boolean;
  /** Tochas, em pixels da arte: a luz delas treme. */
  torches?: readonly { x: number; y: number }[];
}

/** O chão da Floresta, a medida dos lugares em combate/disposicao.ts. */
export const FLOOR = { top: 0.61, bottom: 0.91 } as const;

export const AMBIENTES: Record<AmbienteId, Ambiente> = {
  floresta: { name: "Floresta", art: { file: "game/combate/campo.png", front: "game/combate/campo-frente.png", w: 1672, h: 941 }, focus: { standing: 0.36, lying: 0.42 }, floor: FLOOR, leaves: true },
  // vista de lado: a parede vai até 3/4 da altura, e o chão é a faixa de baixo
  masmorra: { name: "Masmorra", art: { file: "game/cenarios/masmorra.png", front: null, w: 1672, h: 469 }, focus: { standing: 0.33, lying: 0.5 }, floor: { top: 0.74, bottom: 0.965, back: 0.768, near: 1.16 }, leaves: false, torches: [{ x: 491, y: 186 }, { x: 1228, y: 188 }] },
  vila: { name: "Vila", art: { file: "game/missoes/vila.png", front: "game/missoes/vila-frente.png", w: 1672, h: 941 }, focus: { standing: 0.5, lying: 0.5 }, floor: FLOOR, leaves: false },
  arena: { name: "Arena", art: { file: "game/cenarios/arena.png", front: null, w: 1672, h: 469 }, focus: { standing: 0.498, lying: 0.498 }, floor: { top: 0.71, bottom: 0.965, near: 1.08 }, leaves: false },
};

/** Onde é a luta de hoje: chefe na Arena, dia de treino na Masmorra, os outros na Floresta. Não muda no meio do dia. */
export function battleOf(day: { boss: boolean; training: boolean }): BattleId {
  return day.boss ? "arena" : day.training ? "masmorra" : "floresta";
}

/** O ambiente que dá para mostrar: sem a arte dele, a luta acontece na Floresta. */
export const available = (id: BattleId, all: Record<AmbienteId, Ambiente> = AMBIENTES): BattleId => (all[id].art ? id : "floresta");
