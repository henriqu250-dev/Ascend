// O herói (RPG, Etapa 4; docs/rpg-etapa4.md): o que ele faz, com que prioridade e como passa de uma coisa para a outra. Usa a
// máquina de estados que o jogo já tinha (anim/machine.ts); vale na luta e na vila. Os desenhos são os três oficiais (frente,
// lado e costas) e o movimento é por dentro deles (combate/corpos.ts). Puro: sem canvas.
//
// - O passo sai do chão andado, não do relógio: o pé não patina, e ele para no meio do passo se o herói parar.
// - Trocar de estado mistura a pose de antes com a nova; trocar de lado (ou de desenho) dá a volta no corpo.
import { Animator, type StateDef } from "../anim/machine.ts";
import type { Motion } from "../combate/corpos.ts";
import type { HeroArt } from "../combate/elenco.ts";

export type HeroAct = "parado" | "andar" | "correr" | "preparar" | "atacar" | "dano" | "vitoria" | "derrota" | "conversar" | "concordar" | "recusar";
export type Face = "frente" | "costas" | "direita" | "esquerda";

const clip = (name: string, durations: readonly number[], mode: "loop" | "once", events: { frame: number; name: string }[] = []) => ({ name, frames: durations.map((_, i) => i), durations, mode, events });

/** Tempos (ms) dos estados de uma vez só. O golpe acerta em `ATTACK.strike`; a queda tem o tombo, o tempo no chão e o levantar. */
export const ATTACK = { strike: 70, follow: 250 } as const;
export const HURT_MS = 360;
export const CHEER_MS = 1150;
export const FALL = { down: 280, stay: 1140, up: 520 } as const;
export const FALL_MS = FALL.down + FALL.stay + FALL.up;

/**
 * Prioridade: um estado só interrompe outro de prioridade igual ou menor. Locomoção, conversa e comemoração cedem umas às
 * outras; o golpe não para antes de acertar (`hold`); o dano corta o golpe; a queda corta tudo.
 */
export const HERO_ACTS: Record<HeroAct, StateDef> = {
  parado: { clip: clip("parado", [1000], "loop"), priority: 0 },
  andar: { clip: clip("andar", [1000], "loop"), priority: 1 },
  correr: { clip: clip("correr", [1000], "loop"), priority: 1 },
  conversar: { clip: clip("conversar", [1000], "loop"), priority: 1 },
  concordar: { clip: clip("concordar", [760], "once"), priority: 1, next: "conversar" },
  recusar: { clip: clip("recusar", [820], "once"), priority: 1, next: "conversar" },
  vitoria: { clip: clip("vitoria", [CHEER_MS], "once"), priority: 1 },
  preparar: { clip: clip("preparar", [1000], "loop"), priority: 2 },
  atacar: { clip: clip("atacar", [ATTACK.strike, ATTACK.follow], "once", [{ frame: 1, name: "golpe" }]), priority: 3, hold: 1 },
  dano: { clip: clip("dano", [HURT_MS], "once"), priority: 4 },
  derrota: { clip: clip("derrota", [FALL.down, FALL.stay, FALL.up], "once", [{ frame: 1, name: "caiu" }]), priority: 5 },
};

/** A pose, em números que se misturam. `dx` e `up` em alturas do herói. */
type Key = "dx" | "up" | "lean" | "squash" | "run" | "swing" | "crouch" | "stance" | "raise" | "nod" | "shake";
type Numbers = Record<Key, number>;
const REST: Numbers = { dx: 0, up: 0, lean: 0, squash: 1, run: 0, swing: 0, crouch: 0, stance: 0, raise: 0, nod: 0, shake: 0 };
const KEYS = Object.keys(REST) as Key[];

const clamp01 = (k: number) => Math.max(0, Math.min(1, k));
const ease = (k: number) => 1 - (1 - clamp01(k)) ** 3;
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

/** Quanto tempo a pose de antes leva para virar a de cada estado. O golpe e o dano entram secos. */
const BLEND: Partial<Record<HeroAct, number>> = { atacar: 0, dano: 40, derrota: 120, preparar: 90, correr: 140 };
const BLEND_MS = 150;
export const TURN_MS = 150;
/** Um passo (meia volta das pernas), em alturas do herói. */
const STRIDE = { andar: 0.3, correr: 0.5 } as const;

/** A pose de um estado, `e` ms depois de começar. `step` é a fase da passada. */
function numbers(act: HeroAct, e: number, t: number, step: number, hit: number): Partial<Numbers> {
  switch (act) {
    case "parado":
      return {};
    case "andar":
      return { run: 0.6, lean: 0.05 };
    case "correr":
      return { run: 1, lean: 0.16, up: Math.abs(Math.cos(step)) * 0.05 };
    case "conversar":
      return { lean: 0.03 + 0.012 * Math.sin(t / 900), swing: 0.16 + 0.16 * Math.sin(t / 620), nod: 0.12 * Math.max(0, Math.sin(t / 1100)) };
    case "concordar": {
      const k = e / 760;
      return { lean: 0.05, nod: Math.abs(Math.sin(k * Math.PI * 2)) * 0.75, swing: 0.5 * Math.sin(k * Math.PI), squash: 1 - 0.02 * Math.abs(Math.sin(k * Math.PI * 2)) };
    }
    case "recusar": {
      const k = e / 820;
      return { lean: -0.05 * Math.sin(k * Math.PI), nod: 0.25 * Math.sin(k * Math.PI), shake: Math.sin(k * Math.PI * 4) * (1 - k) };
    }
    case "preparar": {
      const k = ease(e / 220);
      // carregado: treme de leve
      const shiver = e > 260 ? Math.sin(t / 18) * 0.012 : 0;
      return { dx: -0.06 * k + shiver * 0.4, lean: -0.18 * k + shiver, swing: -k, crouch: 0.75 * k, stance: 0.8 * k, squash: 1 - 0.03 * k };
    }
    case "atacar": {
      // golpes seguidos alternam: o braço desce, depois sobe
      const dir = hit % 2 === 0 ? 1 : -1;
      if (e < ATTACK.strike) {
        const k = e / ATTACK.strike;
        return { dx: lerp(-0.06, 0.16, k), lean: lerp(-0.18, 0.4, k), swing: dir * lerp(-1, 1.25, k), crouch: lerp(0.75, 0.35, k), stance: lerp(0.8, 1.5, k), squash: lerp(0.97, 1.04, k) };
      }
      const k = ease((e - ATTACK.strike) / ATTACK.follow);
      return { dx: 0.16 * (1 - k * 0.8), lean: lerp(0.4, 0.1, k), swing: dir * lerp(1.25, 0.2, k), crouch: lerp(0.55, 0.2, k), stance: lerp(1.5, 0.5, k) };
    }
    case "dano": {
      const k = clamp01(e / HURT_MS);
      return { dx: -0.12 * Math.sin(k * Math.PI), lean: -0.32 * (1 - ease(k)), nod: -0.4 * (1 - k), swing: -0.7 * (1 - k), crouch: 0.5 * Math.sin(k * Math.PI), stance: 0.6 * (1 - k) };
    }
    case "vitoria": {
      const k = clamp01(e / CHEER_MS);
      const hop = k < 0.72 ? Math.abs(Math.sin((k / 0.72) * Math.PI * 2)) : 0;
      const held = ease(k / 0.14) * (1 - ease((k - 0.82) / 0.18));
      return { up: hop * 0.16 * (1 - k * 0.4), raise: held, nod: -0.5 * held, crouch: k < 0.72 ? 0.4 * (1 - hop) ** 3 : 0, squash: 1 + hop * 0.03 };
    }
    case "derrota": {
      const down = ease(e / FALL.down);
      const up = ease((e - FALL.down - FALL.stay) / FALL.up);
      const k = down * (1 - up);
      const breath = Math.sin(e / 170) * 0.03 * k;
      return { dx: -0.05 * k, lean: 0.24 * k + breath, crouch: 1.35 * k, nod: 0.95 * k, swing: 0.45 * k, stance: 0.5 * k, squash: 1 - 0.1 * k - breath * 0.4 };
    }
  }
}

export interface HeroPose {
  art: HeroArt;
  flip: boolean;
  /** Deslocamento do corpo e altura do pulo, em alturas do herói. */
  dx: number;
  up: number;
  motion: Motion;
}

export type HeroEvent = "passo" | "golpe" | "caiu" | "fim";

const ART: Record<Face, HeroArt> = { frente: "heroi-frente", costas: "heroi-costas", direita: "heroi-lado", esquerda: "heroi-lado" };

export class Hero {
  readonly anim: Animator;
  private face: Face;
  private turnFrom: Face;
  private turnAt = -Infinity;
  private from: Numbers = REST;
  private changedAt = -Infinity;
  private step = 0;
  private at: { x: number; y: number } | null = null;
  /** Quantos golpes seguidos (alterna o lado). */
  private hits = 0;

  constructor(face: Face, t: number) {
    this.anim = new Animator(HERO_ACTS, "parado", t);
    this.face = face;
    this.turnFrom = face;
  }

  get act(): HeroAct {
    return this.anim.state as HeroAct;
  }

  get facing(): Face {
    return this.face;
  }

  /** Pede um estado; devolve se ele entrou. Pedir o que já está tocando não recomeça, a não ser com `restart`. */
  play(act: HeroAct, t: number, opts: { restart?: boolean; queue?: boolean; force?: boolean } = {}): boolean {
    if (act === this.act && !opts.restart) return true;
    const before = this.mixed(t);
    if (!this.anim.play(act, t, opts)) return false;
    this.hits = act === "atacar" ? this.hits + 1 : act === "preparar" ? this.hits : 0;
    this.from = before;
    this.changedAt = t;
    return true;
  }

  /** Vira para um lado. */
  look(face: Face, t: number): void {
    if (face === this.face) return;
    this.turnFrom = this.shownFace(t);
    this.face = face;
    this.turnAt = t;
  }

  /** Avança até `t`, com os pés em (x, y) e o corpo com `tall` de altura (na mesma medida). */
  update(t: number, x: number, y: number, tall: number): HeroEvent[] {
    const out: HeroEvent[] = [];
    const act = this.act;
    if (this.at && (act === "andar" || act === "correr")) {
      const walked = Math.hypot(x - this.at.x, y - this.at.y) / tall;
      const next = this.step + (walked / STRIDE[act]) * Math.PI;
      // um pé toca o chão a cada meia volta
      if (Math.floor(next / Math.PI) > Math.floor(this.step / Math.PI)) out.push("passo");
      this.step = next;
    }
    this.at = { x, y };
    const before = this.mixed(t);
    for (const e of this.anim.update(t)) out.push(e.name as HeroEvent);
    if (this.act !== act) {
      this.from = before;
      this.changedAt = t;
    }
    return out;
  }

  private mixed(t: number): Numbers {
    const act = this.act;
    const now = { ...REST, ...numbers(act, this.anim.elapsed(t), t, this.step, this.hits - 1) };
    const ms = BLEND[act] ?? BLEND_MS;
    const k = ms === 0 ? 1 : ease((t - this.changedAt) / ms);
    if (k >= 1) return now;
    const out = { ...now };
    for (const key of KEYS) out[key] = lerp(this.from[key], now[key], k);
    return out;
  }

  private shownFace(t: number): Face {
    return t - this.turnAt < TURN_MS / 2 ? this.turnFrom : this.face;
  }

  pose(t: number): HeroPose {
    const n = this.mixed(t);
    const face = this.shownFace(t);
    const flip = face === "esquerda";
    const u = clamp01((t - this.turnAt) / TURN_MS);
    const { dx, up, ...body } = n;
    // de frente e de costas não há "para a frente" na tela
    const side = face === "direita" || face === "esquerda";
    return {
      art: ART[face],
      flip,
      dx: side ? (flip ? -dx : dx) : 0,
      up,
      motion: { t, step: this.step, ...body, lean: side ? body.lean : 0, turn: u < 1 ? Math.max(0.4, Math.abs(Math.cos(u * Math.PI))) : 1 },
    };
  }
}
