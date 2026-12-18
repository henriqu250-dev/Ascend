// Máquina de estados de animação de um personagem (Etapa 1 de animação, 16/12/2026).
// Cada estado tem um clipe e uma prioridade. Um pedido de troca só interrompe o estado atual se tiver prioridade
// igual ou maior e se o atual já passou do quadro mínimo (`hold`); senão pode esperar na fila. Um estado de uma vez
// só passa sozinho para o próximo (`next`, ou o inicial) quando termina. Os eventos dos quadros (por exemplo, o
// quadro do impacto) saem de `update` para quem cuida dos efeitos.
import { clipDuration, eventsBetween, frameAt, type Clip } from "./clip.ts";

export interface StateDef {
  clip: Clip;
  /** Maior = mais importante (parado 0, andar 1, golpe 3, dano 4…). */
  priority: number;
  /** Próximo estado quando um clipe de uma vez só termina (padrão: o estado inicial). */
  next?: string;
  /** Posição na lista de quadros antes da qual o estado não pode ser interrompido. */
  hold?: number;
}

export interface AnimEvent {
  state: string;
  /** Nome do evento do quadro, ou "fim" quando um estado de uma vez só termina. */
  name: string;
}

export class Animator {
  readonly states: Readonly<Record<string, StateDef>>;
  readonly initial: string;
  private current: string;
  private started: number;
  private lastUpdate: number;
  /** O estado acabou de começar e ainda não passou por update: o evento do 1º quadro (no instante 0) ainda falta. */
  private fresh = true;
  private queued: string | null = null;

  constructor(states: Record<string, StateDef>, initial: string, now: number) {
    if (!states[initial]) throw new Error(`estado inicial desconhecido: ${initial}`);
    this.states = states;
    this.initial = initial;
    this.current = initial;
    this.started = now;
    this.lastUpdate = now;
  }

  get state(): string {
    return this.current;
  }

  /** Há quanto tempo o estado atual começou (ms). */
  elapsed(now: number): number {
    return Math.max(0, now - this.started);
  }

  private def(name: string): StateDef {
    const d = this.states[name];
    if (!d) throw new Error(`estado desconhecido: ${name}`);
    return d;
  }

  /** O estado atual pode ser trocado por `name` agora? */
  canPlay(name: string, now: number): boolean {
    const cur = this.def(this.current);
    const next = this.def(name);
    const f = frameAt(cur.clip, now - this.started);
    if (cur.clip.mode === "once" && f.done) return true;
    if (next.priority < cur.priority) return false;
    return f.index >= (cur.hold ?? 0) || f.done;
  }

  /**
   * Pede o estado `name`. Troca se puder (ou se `force`); se não puder e `queue`, troca assim que o atual acabar.
   * Pedir o estado que já está tocando não recomeça (a não ser com `restart`).
   */
  play(name: string, now: number, opts: { force?: boolean; queue?: boolean; restart?: boolean } = {}): boolean {
    this.def(name);
    if (name === this.current && !opts.restart) return true;
    if (opts.force || this.canPlay(name, now)) {
      this.current = name;
      this.started = now;
      this.lastUpdate = now;
      this.fresh = true;
      this.queued = null;
      return true;
    }
    if (opts.queue) this.queued = name;
    return false;
  }

  /** Avança até `now`: dispara os eventos de quadro e as trocas automáticas, em ordem. */
  update(now: number): AnimEvent[] {
    const out: AnimEvent[] = [];
    for (let guard = 0; guard < 8; guard++) {
      const def = this.def(this.current);
      // o intervalo é (t0, t1]; num estado que acabou de começar, t0 fica antes do 0 para incluir o 1º quadro
      const t0 = this.fresh ? -1 : this.lastUpdate - this.started;
      this.fresh = false;
      const t1 = now - this.started;
      for (const name of eventsBetween(def.clip, t0, t1)) out.push({ state: this.current, name });
      if (def.clip.mode !== "once") break;
      const total = clipDuration(def.clip);
      if (t1 < total) break;
      out.push({ state: this.current, name: "fim" });
      const endAt = this.started + total;
      const next = this.queued ?? def.next ?? this.initial;
      this.queued = null;
      this.current = next;
      this.started = endAt;
      this.lastUpdate = endAt;
      this.fresh = true;
    }
    this.lastUpdate = now;
    if (this.queued && this.canPlay(this.queued, now)) this.play(this.queued, now);
    return out;
  }

  /** Quadro da folha agora. */
  frame(now: number): number {
    return frameAt(this.def(this.current).clip, now - this.started).frame;
  }

  /** Clipe do estado atual (a folha a usar vem da configuração do personagem). */
  clip(): Clip {
    return this.def(this.current).clip;
  }
}
