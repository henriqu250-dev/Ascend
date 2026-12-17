// Monstros vivos (docs/monstros-animacao.md, seção 6.2): um ator por monstro na tela, com os 7 estados na máquina
// de estados da Etapa 1. As transições permitidas ficam aqui; as automáticas (fim da entrada vira espera, fim da
// derrota vira escondido) vêm do `next` de cada estado no rig.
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

  /** Avança até `t`; devolve os eventos dos quadros (e "fim" de cada estado de uma vez só). */
  update(t: number): AnimEvent[] {
    return this.anim.update(t);
  }

  /** Há quanto tempo o estado atual começou (ms do jogo). */
  elapsed(t: number): number {
    return this.anim.elapsed(t);
  }

  frame(t: number): number {
    return this.anim.frame(t);
  }

  /** A pose do próprio personagem aparece agora? */
  visible(): boolean {
    return this.rig.drawn.includes(this.state);
  }
}
