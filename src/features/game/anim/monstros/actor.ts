// Monstros vivos (docs/monstros-animacao.md, seção 6.2): um ator por monstro na tela, com os 7 estados na máquina
// de estados da Etapa 1. As transições permitidas ficam aqui; as automáticas (fim da entrada vira espera, fim da
// derrota vira escondido) vêm do `next` de cada estado no rig.
import { clipDuration, eventsBetween, frameAt, type Clip } from "../clip.ts";
import { Animator, type AnimEvent } from "../machine.ts";
import type { SpriteKey } from "../../sprites/manifest.ts";
import { MONSTER_STATES, type MonsterRig, type MonsterState } from "./registro.ts";

export { MONSTER_STATES, type MonsterState } from "./registro.ts";

const ALLOWED: Record<MonsterState, readonly MonsterState[]> = {
  hidden: ["spawn", "idle"],
  spawn: ["entrance"],
  entrance: ["idle"],
  idle: ["attack", "hit", "defeat"],
  attack: ["idle", "defeat"],
  hit: ["idle", "defeat"],
  defeat: [],
};

export class MonsterActor {
  readonly key: string;
  readonly sprite: SpriteKey;
  readonly rig: MonsterRig;
  /** A fila de monstros de pé quando ele foi derrubado: continua desenhado naquele lugar durante o dano e a derrota. */
  placedIn: readonly string[] | null = null;
  private readonly anim: Animator;
  /** Saída da cobrança (fora dos 7 estados): o clipe "exit" dos quadros, desde `exitAt`. */
  private exitClip: Clip | null = null;
  private exitAt = 0;
  private exitLast = 0;
  private exitFresh = false;
  private exitDone = false;

  constructor(key: string, sprite: SpriteKey, rig: MonsterRig, t: number) {
    for (const s of MONSTER_STATES) if (!rig.states[s]) throw new Error(`rig de ${sprite} sem o estado ${s}`);
    this.key = key;
    this.sprite = sprite;
    this.rig = rig;
    this.anim = new Animator(rig.states, "hidden", t);
  }

  get state(): MonsterState {
    return this.anim.state as MonsterState;
  }

  /** Pede uma troca de estado; recusa as que não fazem sentido (ex.: atacar escondido, levantar depois de derrotado). */
  to(state: MonsterState, t: number): boolean {
    if (state === this.state) return true;
    if (!ALLOWED[this.state].includes(state)) return false;
    return this.anim.play(state, t, { force: true });
  }

  /**
   * Vai embora (cobrança): toca a saída dos quadros a partir de `t` — o lobo foge, o esqueleto se desmonta, o slime
   * volta para a poça — e some no fim. Só quem tem quadros próprios; uma vez só.
   */
  leave(t: number): boolean {
    const c = this.rig.framed?.clips.exit;
    if (!c || this.exitClip) return false;
    this.exitClip = { name: "exit", frames: c.frames, durations: c.durations, mode: "once", events: c.events };
    this.exitAt = t;
    this.exitLast = t;
    this.exitFresh = true;
    return true;
  }

  /** O estado, ou "exit" durante a saída. */
  get mode(): MonsterState | "exit" {
    return this.exitClip ? "exit" : this.state;
  }

  /** A saída terminou. */
  get gone(): boolean {
    return this.exitDone;
  }

  /** Avança até `t`; devolve os eventos dos quadros (e "fim" de cada estado de uma vez só). */
  update(t: number): AnimEvent[] {
    if (!this.exitClip) return this.anim.update(t);
    if (this.exitDone) return [];
    const c = this.exitClip;
    // o 1º update da saída inclui o evento do 1º quadro (instante 0)
    const from = this.exitFresh ? -1 : this.exitLast - this.exitAt;
    this.exitFresh = false;
    const out: AnimEvent[] = eventsBetween(c, from, t - this.exitAt).map((name) => ({ state: "exit", name }));
    this.exitLast = t;
    if (t - this.exitAt >= clipDuration(c)) {
      this.exitDone = true;
      out.push({ state: "exit", name: "fim" });
    }
    return out;
  }

  /** Há quanto tempo o estado atual (ou a saída) começou (ms do jogo). */
  elapsed(t: number): number {
    return this.exitClip ? Math.max(0, t - this.exitAt) : this.anim.elapsed(t);
  }

  frame(t: number): number {
    return this.exitClip ? frameAt(this.exitClip, t - this.exitAt).frame : this.anim.frame(t);
  }

  /** A pose do próprio personagem aparece agora? */
  visible(): boolean {
    if (this.exitClip) return !this.exitDone;
    return this.rig.drawn.includes(this.state);
  }
}
