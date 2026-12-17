// Esqueleto (Rotina), plano da fase 2, seção 3.1: a montagem, a espera, o dano e a derrota acontecem no lugar (os
// quadros fazem tudo). No ataque ele dá um passo largo até ficar ao alcance da espada do herói, no instante do
// "passo", e chega no "golpe"; depois do golpe fica ali (na cobrança ele se desmonta no mesmo lugar). Os efeitos dos
// encaixes saem na junta de cada encaixe (pixels do oficial).
import { ESQUELETO } from "../dados/esqueleto.ts";
import { easeOut, eventAt, lerp, standStill, type Choreo, type ChoreoContext, type Feet } from "../coreografia.ts";

const A = ESQUELETO.clips.attack;
const STEP = eventAt(A, "passo");
const HIT = eventAt(A, "golpe");

/** Onde ele para para golpear: com a lâmina alcançando o herói. */
export const skeletonStrikeAt = (c: ChoreoContext): Feet => ({ x: c.hero.x + 33, y: c.hero.y - 1 });

const purple = ["purp3", "dusk2", "purp2", "white"] as const;
const spark = (x: number, y: number, n = 3) => ({ kind: "spark" as const, x, y, n, colors: purple });

export const ESQUELETO_CHOREO: Choreo = {
  at(state, ms, c) {
    if (state !== "attack" && state !== "exit") return null;
    const to = skeletonStrikeAt(c);
    if (state === "exit" || ms >= HIT) return { ...to, flip: true };
    if (ms < STEP) return standStill(c.spot);
    const u = easeOut((ms - STEP) / (HIT - STEP));
    return { x: lerp(c.spot.x, to.x, u), y: lerp(c.spot.y, to.y, u), flip: true };
  },
  fx: {
    flutua: [spark(40, 118, 4), spark(70, 120, 4), spark(95, 116, 3)],
    encaixe_pernas: [spark(52, 98), spark(69, 98)],
    encaixe_bacia: [spark(61, 90)],
    encaixe_tronco: [spark(61, 64)],
    encaixe_bracos: [spark(45, 62), spark(78, 63)],
    encaixe_cranio: [spark(62, 58, 5), { kind: "shake", px: 0.4, ms: 90 }],
    espada: [{ kind: "dust", x: -30, y: 126, n: 5, colors: ["stone3", "dirt2", "purp3"] }],
    pega: [{ kind: "spark", x: 13, y: 80, n: 3, colors: ["white", "bone3"] }],
    estalo: [{ kind: "spark", x: 64, y: 60, n: 2, colors: ["white", "bone2"] }],
    passo: [{ kind: "dust", x: 60, y: 126, n: 4 }],
    desmonta: [{ kind: "dust", x: 60, y: 126, n: 6 }, { kind: "shake", px: 0.4, ms: 120 }],
  },
};
