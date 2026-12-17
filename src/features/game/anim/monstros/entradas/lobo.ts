// Lobo (Treino), plano da fase 2, seção 3.2. Entrada: surge no fundo da praça, à direita, e vem em diagonal até o
// lugar dele — rápido no galope, na metade da velocidade no trote, freando até parar na derrapagem (a velocidade cai a
// zero no instante da guarda). Ataque: no "salto" ele acelera em arco até a frente do herói, morde no "golpe", sacode
// e volta num pulo ("volta" → "pouso"). Saída: foge correndo para o fundo, à direita (o desenho vira para lá). Os
// instantes vêm dos eventos do próprio clipe.
import { LOBO } from "../dados/lobo.ts";
import { arc, easeIn, eventAt, lerp, standStill, type Choreo, type ChoreoContext, type Feet, type Pos } from "../coreografia.ts";

const E = LOBO.clips.entrance;
const A = LOBO.clips.attack;
export const WOLF_T = {
  trot: eventAt(E, "trota"),
  skid: eventAt(E, "derrapa"),
  guard: eventAt(E, "rosna"),
  leap: eventAt(A, "salto"),
  bite: eventAt(A, "golpe"),
  back: eventAt(A, "volta"),
  land: eventAt(A, "pouso"),
};

/** De onde ele surge: fora do palco, à direita, no fundo da praça. */
export const wolfStart = (c: ChoreoContext): Feet => ({ x: c.W + 34, y: c.spot.y - 26 });

/** Quanto do caminho da entrada já foi feito (0 a 1) em `ms`: velocidade v no galope, v/2 no trote e, na
 *  derrapagem, de v/2 a zero (desaceleração constante). */
export function wolfEntranceProgress(ms: number): number {
  const { trot, skid, guard } = WOLF_T;
  const total = trot + 0.5 * (skid - trot) + 0.25 * (guard - skid);
  let d: number;
  if (ms <= 0) d = 0;
  else if (ms < trot) d = ms;
  else if (ms < skid) d = trot + 0.5 * (ms - trot);
  else if (ms < guard) {
    const s = ms - skid;
    const len = guard - skid;
    d = trot + 0.5 * (skid - trot) + 0.5 * s - (0.25 * s * s) / len;
  } else d = total;
  return Math.min(1, d / total);
}

/** Onde ele morde: com o focinho (uns 24 px à frente dos pés) encostando na frente do herói. */
export const wolfBiteAt = (c: ChoreoContext): Feet => ({ x: c.hero.x + 36, y: c.hero.y });

/** Velocidade da fuga (pixels lógicos por ms), a do galope de uma entrada típica. */
const FLEE = 0.11;

export const LOBO_CHOREO: Choreo = {
  at(state, ms, c): Pos | null {
    if (state === "entrance") {
      const from = wolfStart(c);
      const u = wolfEntranceProgress(ms);
      return { x: lerp(from.x, c.spot.x, u), y: lerp(from.y, c.spot.y, u), flip: true };
    }
    if (state === "attack") {
      const { leap, bite, back, land } = WOLF_T;
      const to = wolfBiteAt(c);
      if (ms < leap) return standStill(c.spot);
      if (ms < bite) return { ...arc(c.spot, to, easeIn((ms - leap) / (bite - leap)), 12), flip: true };
      if (ms < back) return { ...to, flip: true };
      if (ms < land) return { ...arc(to, c.spot, (ms - back) / (land - back), 8), flip: true };
      return standStill(c.spot);
    }
    if (state === "exit") {
      // foge para o fundo, à direita: vira o desenho e corre
      return { x: c.spot.x + ms * FLEE, y: c.spot.y - Math.min(26, ms * FLEE * 0.25), flip: false };
    }
    return null;
  },
  fx: {
    corre: [{ kind: "dust", x: 14, y: 108, n: 4 }],
    passo: [{ kind: "dust", x: 40, y: 108, n: 2 }],
    pisa: [{ kind: "dust", x: 72, y: 108, n: 2 }],
    derrapa: [
      { kind: "dust", x: 72, y: 108, n: 5, colors: ["stone3", "dirt2", "stone2"] },
      { kind: "dust", x: 108, y: 108, n: 5, colors: ["stone3", "dirt2", "stone2"] },
      { kind: "dust", x: 20, y: 108, n: 3 },
      { kind: "shake", px: 0.3, ms: 90 },
    ],
    arranha: [{ kind: "dust", x: 78, y: 108, n: 3, colors: ["dirt2", "stone3"] }],
    salto: [{ kind: "dust", x: 14, y: 108, n: 5 }],
    golpe: [{ kind: "shake", px: 0.5, ms: 100 }],
    pouso: [{ kind: "dust", x: 60, y: 108, n: 4 }],
    tomba: [{ kind: "dust", x: 60, y: 108, n: 6 }, { kind: "shake", px: 0.5, ms: 120 }],
    foge: [{ kind: "dust", x: 14, y: 108, n: 4 }],
  },
};
