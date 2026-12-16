// Herói: estados de animação com as folhas que existem hoje (prancha de 15/12). Só há quadros de frente e de lado;
// "parado" é o primeiro quadro de frente (um desenho parado de verdade, sem sobe e desce falso) e "andar" é o ciclo
// de lado. Ataque, dano, comemorar e dormir chegam com as folhas novas da Etapa 2 (o herói é o piloto).
import type { SpriteKey } from "../../sprites/manifest.ts";
import { HERO_SHEETS } from "../../sprites/cast.ts";
import type { StateDef } from "../machine.ts";

export type HeroState = "parado" | "andar";

/** Folha de cada estado. */
export const HERO_SHEET: Record<HeroState, SpriteKey> = { parado: HERO_SHEETS.frente, andar: HERO_SHEETS.lado };

export const HERO_STATES: Record<HeroState, StateDef> = {
  parado: { clip: { name: "parado", frames: [0], fps: 1, mode: "loop" }, priority: 0 },
  // 8 quadros a 12/s: dois passos por volta (o "passo" solta poeira no pé). Parado e andar têm a mesma prioridade
  // (locomoção: um troca pelo outro a qualquer hora); golpe e dano, quando existirem, ficam acima.
  andar: {
    clip: { name: "andar", frames: [0, 1, 2, 3, 4, 5, 6, 7], fps: 12, mode: "loop", events: [{ frame: 1, name: "passo" }, { frame: 5, name: "passo" }] },
    priority: 0,
  },
};
