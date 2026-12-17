// Slime (Dieta), plano da fase 2, seção 3.3: a entrada, a espera, o dano e a derrota acontecem no lugar (os quadros
// fazem tudo: gotas, poça, subir, quicar). No ataque ele salta em arco até a frente do herói, esborracha e volta
// quicando; os instantes vêm dos eventos do próprio clipe ("salto", "golpe", "pouso").
import { SLIME } from "../dados/slime.ts";
import { arc, eventAt, standStill, type Choreo } from "../coreografia.ts";

const A = SLIME.clips.attack;
const LAUNCH = eventAt(A, "salto");
const HIT = eventAt(A, "golpe");
const LAND = eventAt(A, "pouso");
/** Quanto tempo fica esborrachado no herói antes de voltar. */
const STUCK = 90;

export const SLIME_CHOREO: Choreo = {
  at(state, ms, c) {
    if (state !== "attack") return null;
    const target = { x: c.hero.x + 17, y: c.hero.y - 1 };
    if (ms < LAUNCH) return standStill(c.spot);
    if (ms < HIT) return { ...arc(c.spot, target, (ms - LAUNCH) / (HIT - LAUNCH), 14), flip: true };
    if (ms < HIT + STUCK) return { ...target, flip: true };
    if (ms < LAND) return { ...arc(target, c.spot, (ms - HIT - STUCK) / (LAND - HIT - STUCK), 9), flip: true };
    return standStill(c.spot);
  },
  fx: {
    gota: [{ kind: "dust", x: 49, y: 63, n: 3, colors: ["leaf3", "leaf4", "leaf2"] }],
    pouso: [
      { kind: "dust", x: 20, y: 63, n: 3, colors: ["stone3", "leaf3"] },
      { kind: "dust", x: 80, y: 63, n: 3, colors: ["stone3", "leaf3"] },
    ],
    salto: [{ kind: "dust", x: 49, y: 63, n: 4, colors: ["stone3", "purp3"] }],
    espirro: [{ kind: "spark", x: 49, y: 30, n: 5, colors: ["leaf4", "leaf3", "leaf5"] }],
  },
};
