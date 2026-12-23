// Os ambientes do jogo (RPG, Etapa 5; docs/rpg-etapa5.md): a arte oficial de cada um, como cabe na tela e quando aparece. Não
// há mapa nem passeio: são o cenário das lutas e das conversas. Puro.
//
// Masmorra e Arena ainda não têm arte. Para ligar uma delas: pôr o PNG em public/game/cenarios/, preencher `art` (e `front`,
// se tools/arte/cenarios.py separar um primeiro plano) e conferir `floor`. Nada mais muda.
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
  /** null = a arte oficial ainda não chegou. */
  art: Art | null;
  /** O ponto da largura da arte que fica no meio da tela, em pé e deitada (0 a 1). */
  focus: { standing: number; lying: number };
  /** Onde o chão começa e acaba, em alturas da tela. */
  floor: { top: number; bottom: number };
  /** Folhas soltas ao vento. */
  leaves: boolean;
}

/** O chão da Floresta, a medida dos lugares em combate/disposicao.ts. */
export const FLOOR = { top: 0.61, bottom: 0.91 } as const;

export const AMBIENTES: Record<AmbienteId, Ambiente> = {
  floresta: { name: "Floresta", art: { file: "game/combate/campo.png", front: "game/combate/campo-frente.png", w: 1672, h: 941 }, focus: { standing: 0.36, lying: 0.42 }, floor: FLOOR, leaves: true },
  masmorra: { name: "Masmorra", art: null, focus: { standing: 0.5, lying: 0.5 }, floor: FLOOR, leaves: false },
  vila: { name: "Vila", art: { file: "game/missoes/vila.png", front: "game/missoes/vila-frente.png", w: 1672, h: 941 }, focus: { standing: 0.5, lying: 0.5 }, floor: FLOOR, leaves: false },
  arena: { name: "Arena", art: null, focus: { standing: 0.5, lying: 0.5 }, floor: FLOOR, leaves: false },
};

/** Onde é a luta de hoje: chefe na Arena, dia de treino na Masmorra, os outros na Floresta. Não muda no meio do dia. */
export function battleOf(day: { boss: boolean; training: boolean }): BattleId {
  return day.boss ? "arena" : day.training ? "masmorra" : "floresta";
}

/** O ambiente que dá para mostrar: sem a arte dele, a luta acontece na Floresta. */
export const available = (id: BattleId, all: Record<AmbienteId, Ambiente> = AMBIENTES): BattleId => (all[id].art ? id : "floresta");
