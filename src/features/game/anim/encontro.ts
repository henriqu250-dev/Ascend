// Diretor do encontro (docs/monstros-animacao.md, seções 6.2 e 7.1): vive o dia inteiro, fora da cena — a
// BattleScene é recriada a cada mudança da tela e só pinta o que o diretor manda. Aqui ficam o relógio do jogo, a
// câmera, os efeitos, o herói, os atores dos monstros e a fila de atos da visita (cobrança, chefe, golpes, derrota do
// chefe, entradas), um por vez. Cada ato conta como mostrado quando começa e é gravado no aparelho. Os efeitos de
// cada momento ficam com quem pinta (ActRunner); o diretor só decide o que acontece e quando.
import { canEnter, canFall, finishAll, markStarted, mergeSeen, moreToCome, observe, planVisit, type Act, type EncounterSeen, type VisitInput } from "../../../domain/game/encontro.ts";
import type { DayKey } from "../../../domain/time/dates.ts";
import { Camera, Lens } from "./camera.ts";
import { HERO_STATES } from "./clips/hero.ts";
import { GameClock } from "./clock.ts";
import { FxSystem, slashImpactDelay } from "./fx.ts";
import { FALL_MS } from "../heroi/estados.ts";
import { COMBO_GAP, STRIKE, type DefeatPlan, type StrikeStyle } from "./golpe.ts";
import { clipDuration } from "./clip.ts";
import { Animator } from "./machine.ts";
import { MonsterActor } from "./monstros/actor.ts";
import { rigFor, type MonsterRig, type MonsterState } from "./monstros/registro.ts";

/** Os monstros de ontem na cobrança têm atores próprios ("ontem:<chave>"): um hábito diário tem a mesma chave hoje. */
export const CHARGE_PREFIX = "ontem:";
/** Cobrança com quadros: de pé antes do 1º ataque, intervalo entre o fim de um ataque e o próximo, folga no fim. */
export const CHARGE_MS = { stand: 300, between: 150, after: 120 } as const;

/** Duração de cada ato (ms do jogo). `clear`: o campo se esvazia antes de as próximas lutas de hoje chegarem. A entrada de quem tem quadros próprios dura o que o rig diz (MonsterRig.entranceMs). */
export const ACT_MS = { first: 250, entrance: 520, bossIntro: 520, charge: 1100, bossDefeat: 700, rest: 200, clear: 900 } as const;
/** Golpes um a um, no máximo; os que sobram se desfazem juntos. */
export const STRIKES_ONE_BY_ONE = 3;
/**
 * O maior passo do tempo do jogo entre dois quadros. Fora da tela (outra aba, celular bloqueado, a loja por cima) ninguém
 * pinta: na volta a luta segue de onde estava, em vez de acontecer inteira num quadro só.
 */
export const STEP_MAX = 250;
/** O ator do chefe. */
export const BOSS_KEY = "chefe";

/** Um momento com efeito, para quem pinta. `order` é a fila de monstros de pé na tela naquele instante. */
export type Cue =
  | { kind: "entrance"; key: string }
  | { kind: "bossIntro" }
  | { kind: "charge"; keys: string[]; amount: number | null }
  /** A cobrança zerou a vida: o herói cai e se levanta. */
  | { kind: "fall" }
  | { kind: "slash"; key: string; order: string[] }
  /** Golpe especial: o herói prepara por `ms` antes de bater. */
  | { kind: "windup"; key: string; ms: number }
  /** Golpe que ainda não derruba (`n` a partir de 1). */
  | { kind: "hurt"; key: string; n: number }
  | { kind: "impact"; key: string; order: string[] }
  | { kind: "rest"; keys: string[]; order: string[] }
  | { kind: "bossDefeat" }
  /** Evento de um quadro do ator (encaixe, passo, golpe, pouso...), no instante do quadro. */
  | { kind: "frame"; key: string; state: MonsterState | "exit"; name: string }
  /** Cobrança com quadros: o golpe de um monstro de ontem acerta o herói (o "-N XP" só no primeiro: `amount`). */
  | { kind: "chargeHit"; key: string; amount: number | null }
  /** Fim da derrota com quadros próprios: o último quadro (`frame`) se desfaz em blocos no lugar de `order`. */
  | { kind: "defeatEnd"; key: string; frame: number; order: string[] };

export interface ActRunner {
  /** Onde o herói para para golpear o monstro `key` (pixels lógicos), com a tela como está (`order`). */
  strikeTarget(key: string, order: readonly string[]): { tx: number; ty: number; style?: StrikeStyle } | null;
  /** Os efeitos de um momento (montagem, corte, impacto, faíscas, texto...). */
  cue(cue: Cue, t: number, now: number): void;
}

export interface Cast {
  /** O desenho de cada tarefa (quem pinta sabe o que é). */
  spriteOf(key: string): string;
  /** O chefe de hoje (se veio). */
  boss: string | null;
  /** O rig de cada sprite (padrão: o registro; os testes passam um rig próprio). */
  rig?: (sprite: string) => MonsterRig;
  /** O monstro que cada tarefa perdida ontem tinha (para a cobrança); sem isso, a cobrança é a da fase 1. */
  chargeSprite?: (key: string) => string | null;
}

/** Medidas para os testes no navegador (não guardam nada). */
/**
 * Para os testes no navegador: atos começados, se está apresentando, os últimos efeitos disparados ("tipo:chave:nome",
 * no máximo 600) e uma espiada nos atores (modo e quadro agora). Custa um texto por efeito.
 */
export const encounterStats = {
  dayKey: "",
  started: [] as string[],
  presenting: false,
  cues: [] as string[],
  peek: (() => []) as () => { key: string; sprite: string; mode: string; frame: number }[],
};
(globalThis as { __ascendEncounter?: typeof encounterStats }).__ascendEncounter = encounterStats;

interface Scheduled {
  at: number;
  run: (now: number) => void;
}

export class EncounterDirector {
  readonly dayKey: DayKey;
  readonly camera = new Camera();
  /** O enquadramento da luta; quem pinta decide para onde olhar. */
  readonly lens = new Lens();
  fx = new FxSystem();
  /** As faixas de texto: por cima de tudo, fora da câmera. */
  titles = new FxSystem();
  readonly hero = new Animator(HERO_STATES, "parado", 0);
  /** Planos do herói para os golpes já começados (tempo do jogo). */
  strikes: DefeatPlan[] = [];
  /** Atos começados nesta sessão, em ordem. */
  readonly started: string[] = [];
  onPresentingChange: ((presenting: boolean) => void) | null = null;

  private seenNow: EncounterSeen;
  private persist: (seen: EncounterSeen) => Promise<unknown>;
  private clock: GameClock | null = null;
  /** O último quadro pintado (tempo real). */
  private lastFrame = 0;
  private input: VisitInput | null = null;
  private cast: Cast | null = null;
  private readonly actors = new Map<string, MonsterActor>();
  private queue: Act[] = [];
  /** Ids na fila ou já começados (o mesmo ato nunca entra duas vezes). */
  private readonly known = new Set<string>();
  /** Monstros derrubados cujo golpe ainda não chegou ao impacto: continuam de pé no lugar. */
  private readonly awaiting = new Set<string>();
  private current: { act: Act; end: number } | null = null;
  private nextAt = 0;
  private scheduled: Scheduled[] = [];
  private busyUntil = 0;
  private strikesInRun = 0;
  private presentingNow = false;
  /** Atores da cobrança, na ordem dos lugares da fileira da frente. */
  private chargeKeys: string[] = [];
  /** O "-N XP" ainda não saiu nesta cobrança. */
  private chargeAmount: number | null = null;
  private finishedStill = false;
  private warned = false;

  constructor(dayKey: DayKey, seen: EncounterSeen, persist: (seen: EncounterSeen) => Promise<unknown>) {
    if (seen.dayKey !== dayKey) throw new Error(`registro de outro dia (${seen.dayKey}) para o diretor de ${dayKey}`);
    this.dayKey = dayKey;
    this.seenNow = seen;
    this.persist = persist;
  }

  get seen(): EncounterSeen {
    return this.seenNow;
  }

  get presenting(): boolean {
    return this.presentingNow;
  }

  /** Há lutas de hoje que ainda vão ter a vez delas, depois das que estão em campo. */
  get more(): boolean {
    return this.input !== null && moreToCome(this.seenNow, this.input);
  }

  /** Quem guarda o registro daqui em diante (os dados do jogo foram relidos). */
  keepWith(persist: (seen: EncounterSeen) => Promise<unknown>): void {
    this.persist = persist;
  }

  /** Os monstros de ontem na cobrança (chaves "ontem:..."), na ordem dos lugares da fileira da frente. */
  get chargeOrder(): readonly string[] {
    return this.chargeKeys;
  }

  actor(key: string): MonsterActor | undefined {
    return this.actors.get(key);
  }

  /** Atores na ordem de desenho que interessa a quem pinta (o chefe por último na lista; quem pinta ordena por y). */
  actorList(): MonsterActor[] {
    return [...this.actors.values()];
  }

  /** Tempo do jogo agora (o relógio nasce no primeiro quadro com o cenário pronto). */
  clockAt(now: number): number {
    if (!this.clock) this.clock = new GameClock(now);
    else if (now - this.lastFrame > STEP_MAX) this.clock.freeze(this.lastFrame, now - this.lastFrame - STEP_MAX);
    this.lastFrame = now;
    return this.clock.at(now);
  }

  /** Tempo do jogo agora, sem ligar o relógio (antes do primeiro quadro com cenário, é 0). */
  peekTime(now: number): number {
    return this.clock ? this.clock.at(Math.min(now, this.lastFrame + STEP_MAX)) : 0;
  }

  /** Congela o jogo (impacto). */
  freeze(now: number, ms: number): void {
    this.clock?.freeze(now, ms);
  }

  isFrozen(now: number): boolean {
    return this.clock?.isFrozen(now) ?? false;
  }

  /** O registro relido do aparelho (outra aba pode ter gravado): o que qualquer um mostrou conta. */
  adopt(seen: EncounterSeen): void {
    if (seen.dayKey !== this.dayKey) throw new Error(`registro de outro dia (${seen.dayKey}) para o diretor de ${this.dayKey}`);
    this.seenNow = mergeSeen(seen, this.seenNow);
  }

  /** Monstros de pé na tela, na ordem da onda: os pendentes com lugar e os derrubados esperando o golpe. */
  standing(): string[] {
    const inp = this.input;
    if (!inp) return [];
    return inp.tasks.filter((t) => inp.visible.includes(t.key) || this.awaiting.has(t.key)).map((t) => t.key);
  }

  /** Os dados mudaram: planeja o que falta apresentar (sem repetir nada) e acerta os atores. */
  sync(input: VisitInput, cast: Cast, t: number): void {
    if (input.dayKey !== this.dayKey) throw new Error(`dados de outro dia (${input.dayKey}) para o diretor de ${this.dayKey}`);
    const wasIdle = this.queue.length === 0 && this.current === null;
    // um grupo de lutas que continua o anterior não ganha outros golpes um a um
    if (wasIdle && !this.more) this.strikesInRun = 0;
    this.input = input;
    this.cast = cast;
    // quem saiu do dia não espera mais o golpe
    for (const key of this.awaiting) if (!input.tasks.some((x) => x.key === key)) this.awaiting.delete(key);
    if (this.more) this.finishedStill = false;
    for (const act of planVisit(this.seenNow, input)) {
      // o golpe só é planejado de novo se a tarefa voltou a ficar de pé, ou se a luta voltou a ser devida
      if (act.kind === "strike" ? this.queue.some((a) => a.id === act.id) : this.known.has(act.id)) continue;
      this.known.add(act.id);
      this.queue.push(act);
      if (act.kind === "strike") this.awaiting.add(act.key);
    }
    if (wasIdle && this.queue.length > 0) this.nextAt = Math.max(this.nextAt, t + ACT_MS.first);

    const entering = new Set(this.queue.filter((a) => a.kind === "entrance").map((a) => (a as { key: string }).key));
    if (this.current?.act.kind === "entrance") entering.add(this.current.act.key);
    for (const key of [...input.visible, ...this.awaiting]) {
      // desmarcada enquanto caía: volta a ficar de pé
      const old = this.actors.get(key)?.state;
      const down = old === "defeat" || (old === "hidden" && !entering.has(key)) || (old === "hit" && input.visible.includes(key));
      if (old !== undefined && !down) continue;
      const sprite = cast.spriteOf(key);
      const a = new MonsterActor(key, sprite, (cast.rig ?? rigFor)(sprite), t);
      if (!entering.has(key)) a.to("idle", t);
      this.actors.set(key, a);
    }
    for (const [key, a] of this.actors) {
      if (key === BOSS_KEY || key.startsWith(CHARGE_PREFIX)) continue;
      const still = a.state === "idle" || a.state === "hidden";
      if (still && !input.visible.includes(key) && !this.awaiting.has(key)) this.actors.delete(key);
    }
    this.syncBoss(input, cast, t);

    const next = observe(this.seenNow, input);
    if (JSON.stringify(next) !== JSON.stringify(this.seenNow)) {
      this.seenNow = next;
      this.save();
    }
    this.setPresenting(this.computePresenting(t));
  }

  private syncBoss(input: VisitInput, cast: Cast, t: number): void {
    const boss = this.actors.get(BOSS_KEY);
    const defeatPending = this.queue.some((a) => a.kind === "bossDefeat") || this.current?.act.kind === "bossDefeat";
    const wanted = cast.boss !== null && (input.boss === "lutando" || defeatPending || (input.boss === "derrotado" && !this.seenNow.bossDefeatShown));
    if (!wanted) {
      if (boss && (boss.state === "idle" || boss.state === "hidden")) this.actors.delete(BOSS_KEY);
      return;
    }
    if (boss) return;
    const a = new MonsterActor(BOSS_KEY, cast.boss!, (cast.rig ?? rigFor)(cast.boss!), t);
    const introPending = this.queue.some((x) => x.kind === "bossIntro") || this.current?.act.kind === "bossIntro";
    if (!introPending) a.to("idle", t);
    this.actors.set(BOSS_KEY, a);
  }

  /** Avança até `t` (tempo do jogo): dispara os momentos marcados, troca os estados e começa o próximo ato. */
  update(t: number, now: number, runner: ActRunner, motion: boolean): void {
    if (!motion) {
      this.finishStill(t);
      return;
    }
    this.runScheduled(t, now);
    for (const [key, a] of this.actors) {
      for (const e of a.update(t)) {
        if (e.name !== "fim") {
          runner.cue({ kind: "frame", key, state: e.state as MonsterState | "exit", name: e.name }, t, now);
          if (e.name === "golpe" && key.startsWith(CHARGE_PREFIX)) {
            runner.cue({ kind: "chargeHit", key, amount: this.chargeAmount }, t, now);
            this.chargeAmount = null;
          }
        } else if (e.state === "defeat" && a.rig.framed) {
          const frame = a.rig.states.defeat.clip.frames.at(-1)!;
          runner.cue({ kind: "defeatEnd", key, frame, order: [...(a.placedIn ?? this.standing())] }, t, now);
        }
      }
      if (a.state === "hidden" && this.wasDefeated(key)) this.actors.delete(key);
      if (a.gone) this.actors.delete(key);
    }
    for (let guard = 0; guard < 16; guard++) {
      if (this.current && t < this.current.end) break;
      this.current = null;
      if (this.queue.length === 0 || t < this.nextAt) break;
      const act = this.queue.shift()!;
      if (!this.valid(act)) {
        this.known.delete(act.id);
        if (act.kind === "strike") this.awaiting.delete(act.key);
        continue;
      }
      this.begin(act, this.nextAt, now, runner);
      this.runScheduled(t, now);
    }
    this.setPresenting(this.computePresenting(t));
  }

  /** Tocar na tela: tudo o que falta conta como mostrado; golpes que faltam se desfazem juntos. */
  skip(t: number, now: number, runner: ActRunner): void {
    const strikeKeys = [...this.awaiting];
    this.fx = new FxSystem();
    this.titles = new FxSystem();
    this.lens.reset();
    this.scheduled = [];
    this.strikes = [];
    if (strikeKeys.length > 0) {
      const order = this.standing();
      runner.cue({ kind: "rest", keys: strikeKeys, order }, t, now);
      for (const k of strikeKeys) this.knockOut(k, t, order);
    }
    this.finishAllNow(t);
  }

  private finishStill(t: number): void {
    if (this.finishedStill && this.queue.length === 0 && this.chargeKeys.length === 0) return;
    this.finishedStill = true;
    for (const k of this.awaiting) this.actors.delete(k);
    this.finishAllNow(t);
  }

  private finishAllNow(t: number): void {
    if (this.input) {
      this.seenNow = finishAll(this.seenNow, this.input);
      this.save();
    }
    for (const a of this.queue) this.known.add(a.id);
    if (this.current) this.known.add(this.current.act.id);
    this.queue = [];
    this.current = null;
    this.awaiting.clear();
    this.busyUntil = 0;
    // a cobrança que faltava não aparece mais: os monstros de ontem saem da cena
    for (const k of this.chargeKeys) this.actors.delete(k);
    this.chargeKeys = [];
    this.chargeAmount = null;
    for (const a of this.actors.values()) {
      if (a.state === "spawn") a.to("entrance", t);
      if (a.state === "entrance" || a.state === "hidden") a.to("idle", t);
      // levou o golpe agora mesmo: termina de cair
      if (a.state === "hit" && this.wasDefeated(a.key)) a.to("defeat", t);
    }
    this.setPresenting(false);
  }

  private valid(act: Act): boolean {
    const inp = this.input!;
    const s = this.seenNow;
    switch (act.kind) {
      case "entrance":
        return canEnter(s, inp, act.key) && this.actors.has(act.key);
      case "strike":
        return canFall(s, inp, act.key);
      case "bossIntro":
        return inp.boss === "lutando" && !s.bossIntro;
      case "bossDefeat":
        return inp.boss === "derrotado" && !s.bossDefeatShown;
      case "charge":
        return !s.chargeShown;
    }
  }

  private begin(act: Act, at: number, now: number, runner: ActRunner): void {
    this.mark(act);
    if (act.kind !== "strike" && !(act.kind === "entrance" && this.awaiting.has(act.key))) this.strikesInRun = 0;
    switch (act.kind) {
      case "entrance": {
        const a = this.actors.get(act.key)!;
        a.to("spawn", at);
        runner.cue({ kind: "entrance", key: act.key }, at, now);
        this.finishAt(act, at + a.rig.entranceMs);
        return;
      }
      case "bossIntro": {
        const boss = this.actors.get(BOSS_KEY);
        boss?.to("spawn", at);
        runner.cue({ kind: "bossIntro" }, at, now);
        this.finishAt(act, at + Math.max(ACT_MS.bossIntro, boss?.rig.framed ? boss.rig.entranceMs : 0));
        return;
      }
      case "charge": {
        const charged = this.beginCharge(act, at);
        const end = charged ?? at + ACT_MS.charge;
        if (charged === null) {
          // ninguém de ontem tem quadros próprios: a cobrança da fase 1 (só o dano no herói)
          runner.cue({ kind: "charge", keys: act.keys, amount: act.amount || null }, at, now);
        }
        if (act.fell) this.schedule(end, (n) => runner.cue({ kind: "fall" }, end, n));
        this.finishAt(act, end + (act.fell ? FALL_MS + 100 : 0));
        return;
      }
      case "bossDefeat": {
        runner.cue({ kind: "bossDefeat" }, at, now);
        this.knockOut(BOSS_KEY, at, this.standing());
        this.finishAt(act, at + ACT_MS.bossDefeat);
        return;
      }
      case "strike":
        this.beginStrike(act, at, now, runner);
    }
  }

  private beginStrike(act: Extract<Act, { kind: "strike" }>, at: number, now: number, runner: ActRunner): void {
    const order = this.standing();
    const target = this.strikesInRun < STRIKES_ONE_BY_ONE ? runner.strikeTarget(act.key, order) : null;
    if (!target) {
      // além do 3º (ou sem lugar para o herói ir): este e os golpes que faltam se desfazem juntos
      const rest = [act.key];
      for (const a of [...this.queue]) {
        if (a.kind !== "strike" || !this.valid(a)) continue;
        this.queue.splice(this.queue.indexOf(a), 1);
        this.mark(a);
        rest.push(a.key);
      }
      runner.cue({ kind: "rest", keys: rest, order }, at, now);
      for (const k of rest) this.knockOut(k, at, order);
      this.finishAt(act, at + (this.more ? ACT_MS.clear : ACT_MS.rest));
      return;
    }
    this.strikesInRun += 1;
    const go = at;
    const arrive = go + STRIKE.walk;
    const { hits: count, windup } = target.style ?? { hits: 1, windup: 0 };
    const first = arrive + STRIKE.wait + windup;
    const hits = Array.from({ length: count }, (_, i) => first + slashImpactDelay() + i * COMBO_GAP);
    const impact = hits.at(-1)!;
    const back = impact + STRIKE.after;
    const plan: DefeatPlan = { key: act.key, go, arrive, impact, hits, back, home: back + STRIKE.back, tx: target.tx, ty: target.ty };
    this.strikes.push(plan);
    if (windup > 0) this.schedule(arrive + STRIKE.wait, (n) => runner.cue({ kind: "windup", key: act.key, ms: windup }, arrive + STRIKE.wait, n));
    hits.forEach((h, i) => {
      const slash = h - slashImpactDelay();
      this.schedule(slash, (n) => runner.cue({ kind: "slash", key: act.key, order }, slash, n));
      if (h === impact) return;
      this.schedule(h, (n) => {
        this.actors.get(act.key)?.to("hit", h);
        runner.cue({ kind: "hurt", key: act.key, n: i + 1 }, h, n);
      });
    });
    this.schedule(impact, (n) => {
      // desmarcada com o golpe no ar: ele não acerta
      if (this.seenNow.statuses[act.key] === "pendente") {
        if (!this.queue.some((x) => x.kind === "strike" && x.key === act.key)) this.awaiting.delete(act.key);
        return;
      }
      runner.cue({ kind: "impact", key: act.key, order }, impact, n);
      this.knockOut(act.key, impact, order);
    });
    this.busyUntil = Math.max(this.busyUntil, plan.home);
    this.finishAt(act, Math.max(go + STRIKE.gap, plan.home + 80, this.more ? impact + ACT_MS.clear : 0));
  }

  /**
   * Cobrança com quadros (plano da fase 2, seção 4): os monstros de ontem que têm quadros próprios aparecem de pé na
   * fileira da frente e atacam o herói um por vez; o dano sai no quadro do golpe ("golpe"); cada um vai embora do
   * jeito dele assim que o ataque dele termina. Devolve o fim do ato, ou `null` se nenhum deles tem quadros.
   */
  private beginCharge(act: Extract<Act, { kind: "charge" }>, at: number): number | null {
    const cast = this.cast;
    const rigOf = cast?.rig ?? rigFor;
    const cast2 = act.keys.flatMap((k) => {
      const sprite = cast?.chargeSprite?.(k) ?? null;
      if (!sprite) return [];
      const rig = rigOf(sprite);
      return rig.framed ? [{ key: CHARGE_PREFIX + k, sprite, rig }] : [];
    });
    if (cast2.length === 0) return null;
    this.chargeKeys = cast2.map((c) => c.key);
    this.chargeAmount = act.amount || null;
    let t0 = at + CHARGE_MS.stand;
    let end = t0;
    for (const c of cast2) {
      const a = new MonsterActor(c.key, c.sprite, c.rig, at);
      a.to("idle", at);
      this.actors.set(c.key, a);
      const attackMs = clipDuration(c.rig.states.attack.clip);
      const exit = c.rig.framed!.clips.exit;
      const exitMs = exit.durations.reduce((x, y) => x + y, 0);
      const go = t0;
      this.schedule(go, () => a.to("attack", go));
      this.schedule(go + attackMs, () => a.leave(go + attackMs));
      end = Math.max(end, go + attackMs + exitMs);
      t0 = go + attackMs + CHARGE_MS.between;
    }
    return end + CHARGE_MS.after;
  }

  /** Dano e derrota de um ator (o rig decide quanto tempo cada um dura); `order` é a tela no instante do golpe. */
  private knockOut(key: string, t: number, order: readonly string[]): void {
    this.awaiting.delete(key);
    const a = this.actors.get(key);
    if (!a) return;
    a.placedIn = [...order];
    if (a.state === "spawn") a.to("entrance", t);
    if (a.state === "entrance" || a.state === "hidden") a.to("idle", t);
    a.to("hit", t);
    const hitMs = clipDuration(a.rig.states.hit.clip);
    this.schedule(t + hitMs, () => a.to("defeat", t + hitMs));
  }

  private wasDefeated(key: string): boolean {
    const s = this.seenNow;
    return key === BOSS_KEY ? s.bossDefeatShown : s.statuses[key] === "feito";
  }

  private finishAt(act: Act, end: number): void {
    this.current = { act, end };
    this.nextAt = end;
  }

  private mark(act: Act): void {
    this.seenNow = markStarted(this.seenNow, act, this.input!);
    this.started.push(act.id);
    encounterStats.started.push(act.id);
    this.save();
  }

  private schedule(at: number, run: (now: number) => void): void {
    this.scheduled.push({ at, run });
    this.scheduled.sort((a, b) => a.at - b.at);
  }

  private runScheduled(t: number, now: number): void {
    while (this.scheduled.length > 0 && this.scheduled[0]!.at <= t) this.scheduled.shift()!.run(now);
  }

  private computePresenting(t: number): boolean {
    return this.queue.length > 0 || this.current !== null || this.scheduled.length > 0 || t < this.busyUntil;
  }

  private setPresenting(p: boolean): void {
    encounterStats.presenting = p;
    if (p === this.presentingNow) return;
    this.presentingNow = p;
    this.onPresentingChange?.(p);
  }

  private save(): void {
    const snapshot = this.seenNow;
    void this.persist(snapshot).catch((err: unknown) => {
      if (this.warned) return;
      this.warned = true;
      console.warn("Jogo: não deu para guardar o que já foi mostrado; no pior caso uma apresentação repete.", err);
    });
  }
}

let active: EncounterDirector | null = null;

/** O diretor do dia: a cena recriada pega o mesmo; um dia novo começa outro, sem nada do anterior. */
export function encounterDirector(dayKey: DayKey, seen: EncounterSeen, persist: (seen: EncounterSeen) => Promise<unknown>): EncounterDirector {
  if (active && active.dayKey === dayKey) {
    active.adopt(seen);
    active.keepWith(persist);
    return active;
  }
  const next = new EncounterDirector(dayKey, seen, persist);
  active = next;
  encounterStats.dayKey = dayKey;
  encounterStats.started = [];
  encounterStats.presenting = false;
  encounterStats.cues = [];
  encounterStats.peek = () => {
    const t = next.peekTime(performance.now());
    return next.actorList().map((a) => ({ key: a.key, sprite: a.sprite, mode: a.mode, frame: a.frame(t) }));
  };
  return next;
}

/** Para os testes: esquece o diretor ativo. */
export function resetEncounterDirector(): void {
  active = null;
}
