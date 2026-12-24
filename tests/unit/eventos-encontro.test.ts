// Etapa 7, fase 4: a luta de quem foi feito sem nunca ter sido visto de pé. O plano da visita e o diretor.
import assert from "node:assert/strict";
import { beforeEach, describe, test } from "node:test";
import { awaitingStrike, emptySeen, finishAll, markStarted, observe, planVisit, type EncounterSeen, type VisitInput } from "../../src/domain/game/encontro.ts";
import type { TaskStatus } from "../../src/domain/game/engine.ts";
import { ACT_MS, EncounterDirector, resetEncounterDirector, type ActRunner, type Cue } from "../../src/features/game/anim/encontro.ts";
import { creatureRig } from "../../src/features/game/combate/elenco.ts";
import { stillRig } from "../../src/features/game/anim/monstros/registro.ts";

const D = "2026-12-24";
const input = (tasks: Record<string, TaskStatus>, extra: Partial<VisitInput> = {}): VisitInput => {
  const list = Object.entries(tasks).map(([key, status]) => ({ key, status }));
  return { dayKey: D, tasks: list, visible: list.filter((t) => t.status === "pendente").map((t) => t.key), boss: null, yesterday: null, ...extra };
};
/** Todas as feitas têm luta por mostrar, com lugar para `room`. */
const owing = (tasks: Record<string, TaskStatus>, extra: Partial<VisitInput> = {}, room = 6): VisitInput => {
  const owed = Object.keys(tasks).filter((k) => tasks[k] === "feito");
  return input(tasks, { owed, arriving: owed.slice(0, room), ...extra });
};
const ids = (seen: EncounterSeen, i: VisitInput) => planVisit(seen, i).map((a) => a.id);

describe("plano da visita", () => {
  test("feita antes de abrir o Jogo: chega, luta uma vez, e só depois entram as pendentes", () => {
    const i = owing({ ler: "feito", agua: "pendente" });
    assert.deepEqual(ids(emptySeen(D), i), ["entrada:ler", "golpe:ler", "entrada:agua"]);
    let s = emptySeen(D);
    for (const act of planVisit(s, i)) s = observe(markStarted(s, act, i), i);
    assert.deepEqual(ids(s, i), []);
    assert.equal(s.statuses.ler, "feito");
  });

  test("sem evento por mostrar, vale a regra de sempre: nunca vista, não luta", () => {
    assert.deepEqual(ids(emptySeen(D), input({ ler: "feito" })), []);
    assert.deepEqual(ids(emptySeen(D), input({ ler: "feito" }, { owed: ["outra"], arriving: ["outra"] })), [], "evento sem inimigo em campo é ignorado");
    assert.deepEqual(ids(emptySeen(D), input({ ler: "pendente" }, { owed: ["ler"], arriving: ["ler"] })), ["entrada:ler"], "desmarcada: entra e fica de pé");
  });

  test("fechado entre a chegada e o golpe: na volta só falta o golpe", () => {
    const i = owing({ ler: "feito" });
    const s = observe(markStarted(emptySeen(D), planVisit(emptySeen(D), i)[0]!, i), i);
    assert.ok(awaitingStrike(s, i.tasks[0]!));
    assert.deepEqual(ids(s, i), ["golpe:ler"]);
    assert.deepEqual(s.order, ["ler"]);
  });

  test("ordem com cobrança e chefe; quem já estava de pé cai primeiro; a derrota do chefe espera todas as lutas", () => {
    const yesterday = { missed: ["x"], loss: 5 };
    assert.deepEqual(ids(emptySeen(D), owing({ a: "feito", b: "pendente" }, { boss: "lutando", yesterday })), ["cobranca", "chefe:intro", "entrada:a", "golpe:a", "entrada:b"]);
    const seen = { ...emptySeen(D), bossIntro: true, entered: ["b"], statuses: { b: "pendente" as const }, order: ["b"] };
    assert.deepEqual(ids(seen, owing({ a: "feito", b: "feito" }, { boss: "derrotado" })), ["entrada:a", "golpe:b", "golpe:a", "chefe:derrota"]);
    const four = { a: "feito", b: "feito", c: "feito", d: "feito" } as const;
    assert.ok(!ids(emptySeen(D), owing(four, { boss: "derrotado" }, 3)).includes("chefe:derrota"), "ainda falta uma chegar");
  });

  test("pular ou reduzir movimento: todas contam como mostradas, até as que não tinham lugar", () => {
    const i = owing({ a: "feito", b: "feito", c: "feito", d: "pendente" }, { boss: "derrotado" }, 1);
    const s = finishAll(emptySeen(D), i);
    assert.deepEqual([s.statuses.a, s.statuses.b, s.statuses.c, s.statuses.d, s.bossDefeatShown], ["feito", "feito", "feito", "pendente", true]);
    assert.deepEqual(ids(s, i), []);
  });
});

class Runner implements ActRunner {
  log: string[] = [];
  strikeTarget() { return { tx: 100, ty: 300 }; }
  cue(c: Cue) { if (["impact", "rest", "entrance", "bossDefeat"].includes(c.kind)) this.log.push("key" in c ? `${c.kind}:${c.key}` : "keys" in c ? `${c.kind}:${c.keys.join("+")}` : c.kind); }
}
const cast = { spriteOf: () => "monstros/slime" as const, boss: null, rig: () => stillRig() };
const make = (seen = emptySeen(D)) => { const saved: EncounterSeen[] = []; return { saved, d: new EncounterDirector(D, seen, async (s) => void saved.push(s)) }; };
/** Como a tela: a cada apresentação que termina, refaz a lista de quem falta. */
function play(d: EncounterDirector, r: Runner, tasks: Record<string, TaskStatus>, from: number, to: number, room = 6, extra: Partial<VisitInput> = {}) {
  let was = d.presenting;
  const sync = (t: number) => {
    const owed = Object.keys(tasks).filter((k) => tasks[k] === "feito" && d.seen.statuses[k] !== "feito");
    const arriving = owed.slice(0, room);
    const visible = Object.keys(tasks).filter((k) => tasks[k] === "pendente").slice(0, room - arriving.length);
    d.sync(input(tasks, { owed, arriving, visible, ...extra }), cast, t);
  };
  sync(from);
  let most = 0;
  for (let t = from; t <= to; t += 16) {
    d.update(t, t, r, true);
    most = Math.max(most, d.actorList().filter((a) => a.key !== "chefe").length);
    if (was && !d.presenting) sync(t);
    was = d.presenting;
  }
  return most;
}
const done = (n: number) => Object.fromEntries("abcdefghijkl".slice(0, n).split("").map((k) => [k, "feito" as const]));

beforeEach(() => resetEncounterDirector());

describe("diretor", () => {
  test("uma feita antes de abrir: chega e cai, uma vez; os mesmos dados de novo não repetem", () => {
    const { d, saved } = make();
    const r = new Runner();
    play(d, r, done(1), 0, 6000);
    play(d, r, done(1), 6016, 9000);
    assert.deepEqual(r.log, ["entrance:a", "impact:a"]);
    assert.deepEqual(saved.map((s) => s.statuses.a).filter((x, i, l) => x !== l[i - 1]), ["pendente", "feito"]);
  });

  test("cinco: três golpes um a um e o resto junto, como sempre", () => {
    const { d } = make();
    const r = new Runner();
    play(d, r, done(5), 0, 15000);
    assert.deepEqual(r.log.slice(5), ["impact:a", "impact:b", "impact:c", "rest:d+e"]);
  });

  test("mais do que cabe em campo: todas aparecem, em grupos, nunca além dos lugares; o segundo grupo cai junto", () => {
    const { d } = make();
    const r = new Runner();
    const most = play(d, r, { ...done(9), z: "pendente" }, 0, 30000);
    const falls = r.log.filter((x) => !x.startsWith("entrance"));
    assert.deepEqual(falls, ["impact:a", "impact:b", "impact:c", "rest:d+e+f", "rest:g+h+i"]);
    assert.equal(r.log.filter((x) => x.startsWith("entrance")).length, 10);
    assert.equal(r.log.indexOf("entrance:g") > r.log.indexOf("rest:d+e+f"), true);
    assert.ok(most <= 6, `${most} em campo`);
    assert.equal(d.actor("z")?.state, "idle");
    assert.equal(d.more, false);
  });

  test("dia de chefe com três lugares: a derrota dele só depois da última luta", () => {
    const { d } = make({ ...emptySeen(D), bossIntro: true });
    const r = new Runner();
    const boss = { ...cast, boss: "monstros/chefe" };
    const real = d.sync.bind(d);
    d.sync = (i, _c, t) => real(i, boss, t);
    const most = play(d, r, done(5), 0, 30000, 3, { boss: "derrotado" });
    assert.deepEqual(r.log.filter((x) => !x.startsWith("entrance")), ["impact:a", "impact:b", "impact:c", "rest:d+e", "bossDefeat"]);
    assert.ok(most <= 3);
  });

  test("na visita seguinte os três golpes um a um voltam a valer", () => {
    const { d } = make();
    const r = new Runner();
    play(d, r, done(3), 0, 12000);
    play(d, r, done(4), 12016, 18000);
    assert.equal(r.log.at(-1), "impact:d");
  });

  test("pular no meio do primeiro grupo encerra todas; nada volta depois", () => {
    const { d, saved } = make();
    const r = new Runner();
    const tasks = done(9);
    play(d, r, tasks, 0, 1200);
    d.skip(1200, 1200, r);
    assert.equal(d.presenting, false);
    assert.ok(Object.keys(tasks).every((k) => saved.at(-1)!.statuses[k] === "feito"));
    const n = r.log.length;
    play(d, r, tasks, 1216, 9000);
    assert.equal(r.log.length, n);
  });

  test("reduzir movimento: nada se mexe e tudo fica registrado, também o que é feito com a tela aberta", () => {
    const { d, saved } = make();
    const r = new Runner();
    const still = (t: number, n: number) => { const tasks = done(n); d.sync(input(tasks, { owed: Object.keys(tasks), arriving: [] }), cast, t); d.update(0, t, r, false); };
    still(0, 2);
    still(16, 3);
    assert.deepEqual(r.log, []);
    assert.deepEqual(saved.at(-1)!.statuses, { a: "feito", b: "feito", c: "feito" });
  });

  test("desmarcada no meio da chegada: não leva golpe; se saiu do dia, sai de campo", () => {
    const { d } = make();
    const r = new Runner();
    d.sync(owing(done(2)), cast, 0);
    for (let t = 0; t <= 300; t += 16) d.update(t, t, r, true);
    d.sync(input({ a: "pendente" }), cast, 300);
    for (let t = 316; t <= 6000; t += 16) d.update(t, t, r, true);
    assert.deepEqual(r.log, ["entrance:a"]);
    assert.equal(d.actor("a")?.state, "idle");
    d.sync(input({ a: "pendente" }), cast, 6016);
    assert.equal(d.actor("b"), undefined);
    assert.equal(d.presenting, false);
  });
});

test("os grupos dão tempo de o campo esvaziar", () => assert.ok(ACT_MS.clear >= 880));

describe("revisão da integração: sair e voltar, desmarcar e marcar de novo", () => {
  const goOn = (d: EncounterDirector, r: Runner, tasks: Record<string, TaskStatus>, from: number, to: number) => {
    const at: { t: number; act: string }[] = [];
    const sync = (now: number) => {
      const owed = Object.keys(tasks).filter((k) => tasks[k] === "feito" && d.seen.statuses[k] !== "feito");
      d.sync(input(tasks, { owed, arriving: owed.slice(0, 6) }), cast, d.peekTime(now));
    };
    sync(from);
    let was = d.presenting;
    for (let now = from; now <= to; now += 16) {
      const n = d.started.length;
      d.update(d.clockAt(now), now, r, true);
      for (const act of d.started.slice(n)) at.push({ t: now, act });
      if (was && !d.presenting) sync(now);
      was = d.presenting;
    }
    return at;
  };

  test("sair da luta no meio e voltar um minuto depois: ela segue de onde parou, um ato por vez", () => {
    const whole = make().d;
    const straight = goOn(whole, new Runner(), done(9), 0, 30_000);
    const { d } = make();
    const before = goOn(d, new Runner(), done(9), 0, 1500);
    const after = goOn(d, new Runner(), done(9), 61_504, 100_000);
    assert.deepEqual([...before, ...after].map((a) => a.act), straight.map((a) => a.act), "os mesmos atos, na mesma ordem");
    const singles = after.filter((a) => !a.act.startsWith("golpe") || ["golpe:a", "golpe:b", "golpe:c"].includes(a.act)).map((a) => a.t);
    for (let i = 1; i < singles.length; i++) assert.ok(singles[i]! - singles[i - 1]! >= 300, `dois atos em ${singles[i]! - singles[i - 1]!} ms`);
  });

  test("aparelho lento, com quadros de 400 ms: a luta anda devagar, mas acaba", () => {
    const { d } = make();
    const r = new Runner();
    const tasks = done(3);
    d.sync(input(tasks, { owed: ["a", "b", "c"], arriving: ["a", "b", "c"] }), cast, 0);
    let now = 0;
    for (; now < 120_000 && (now === 0 || d.presenting); now += 400) d.update(d.clockAt(now), now, r, true);
    assert.ok(now < 60_000, `${now} ms`);
    assert.equal(r.log.filter((x) => x.startsWith("impact")).length, 3);
  });

  test("tarefa da onda desmarcada e marcada de novo sem fechar o app: luta de novo", () => {
    const { d } = make();
    const r = new Runner();
    let now = 0;
    for (const status of ["pendente", "feito", "pendente", "feito"] as const) {
      goOn(d, r, { a: status }, now, now + 6000);
      now += 6016;
    }
    assert.deepEqual(r.log, ["entrance:a", "impact:a", "impact:a"]);
    assert.equal(d.seen.statuses.a, "feito");
  });

  test("semanal que saiu do dia e volta com a luta por mostrar: luta, e não fica presa", () => {
    const { d } = make();
    const r = new Runner();
    goOn(d, r, { s: "feito" }, 0, 6000);
    goOn(d, r, {}, 6016, 7000);
    goOn(d, r, { s: "feito" }, 7016, 14_000);
    assert.equal(r.log.filter((x) => x === "impact:s").length, 2);
    assert.equal(d.presenting, false);
    assert.equal(d.seen.statuses.s, "feito");
  });
});

describe("revisão da integração: entrar, sair, marcar e desmarcar em qualquer hora", () => {
  /** A tela do Jogo sobre um diretor: refaz a lista do que falta como o CombatView, a cada mudança e a cada apresentação que termina. */
  class Screen {
    d: EncounterDirector;
    r = new Runner();
    tasks: Record<string, TaskStatus>;
    now = 0;
    constructor(tasks: Record<string, TaskStatus>, seen?: EncounterSeen) { this.tasks = tasks; this.d = make(seen).d; }
    sync() {
      const { d, tasks } = this;
      const owed = Object.keys(tasks).filter((k) => tasks[k] === "feito" && d.seen.statuses[k] !== "feito");
      const arriving = owed.slice(0, 6);
      d.sync(input(tasks, { owed, arriving, visible: Object.keys(tasks).filter((k) => tasks[k] === "pendente").slice(0, 6 - arriving.length) }), cast, d.peekTime(this.now));
    }
    /** Fica na tela por `ms`; devolve quanto desse tempo passou apresentando. */
    stay(ms: number, step = 16) {
      this.sync();
      let was = this.d.presenting;
      let busy = 0;
      for (const end = this.now + ms; this.now < end; this.now += step) {
        this.d.update(this.d.clockAt(this.now), this.now, this.r, true);
        if (was && !this.d.presenting) this.sync();
        was = this.d.presenting;
        if (was) busy += step;
      }
      return busy;
    }
    away(ms: number) { this.now += ms; }
    invisible = () => Object.keys(this.tasks).filter((k) => this.tasks[k] === "pendente").slice(0, 6).filter((k) => !this.d.actor(k)?.visible());
  }

  test("marcada antes de entrar e desmarcada depois: ela aparece, e a apresentação acaba (também com o registro já gravado assim)", () => {
    const tasks: Record<string, TaskStatus> = { ...done(4), h: "pendente" };
    const s = new Screen(tasks);
    s.stay(700);
    s.away(3000);
    tasks.h = "feito";
    s.stay(20_000);
    tasks.h = "pendente";
    assert.ok(s.stay(20_000) < 5000, "apresentando sem parar");
    assert.deepEqual(s.invisible(), []);
    const old = new Screen({ h: "pendente" }, { ...emptySeen(D), statuses: { h: "feito" } });
    assert.ok(old.stay(20_000) < 5000);
    assert.deepEqual(old.r.log, ["entrance:h"]);
  });

  test("desmarcada com o golpe no ar, ou já caindo: não leva o golpe e continua de pé, à vista", () => {
    for (const when of [900, 1150, 1400, 1600, 1900, 2200, 2600]) {
      const tasks: Record<string, TaskStatus> = { a: "feito", f: "pendente" };
      const s = new Screen(tasks);
      s.stay(when);
      s.away(2000);
      tasks.a = "pendente";
      s.stay(8000);
      assert.deepEqual(s.invisible(), [], `saiu aos ${when} ms`);
      tasks.a = "feito";
      s.stay(8000);
      assert.equal(s.d.seen.statuses.a, "feito", `saiu aos ${when} ms`);
      assert.equal(s.d.actor("a"), undefined);
    }
  });

  test("desmarcada com o golpe no ar: não fica esperando o golpe, e pular não a derruba", () => {
    let checked = 0;
    for (let when = 900; when <= 2400; when += 50) {
      const tasks: Record<string, TaskStatus> = { a: "feito", b: "pendente" };
      const s = new Screen(tasks);
      s.stay(when);
      if (!s.d.started.includes("golpe:a") || s.r.log.includes("impact:a")) continue;
      checked++;
      s.away(500);
      tasks.a = "pendente";
      s.stay(8000);
      s.d.skip(s.d.clockAt(s.now), s.now, s.r);
      assert.deepEqual(s.r.log.filter((x) => /^(impact|rest)/.test(x)), [], `saiu aos ${when} ms`);
      assert.deepEqual(s.invisible(), []);
    }
    assert.ok(checked > 3, `${checked} instantes com o golpe no ar`);
  });

  test("pular logo depois do impacto: o derrubado não fica de pé", () => {
    // com os tempos dos inimigos do combate: o dano dura 260 ms antes da queda
    const real = { ...cast, rig: () => creatureRig("slime-verde") };
    let checked = 0;
    for (let when = 900; when <= 4000; when += 48) {
      const { d } = make();
      const r = new Runner();
      const tasks: Record<string, TaskStatus> = { a: "feito", b: "pendente" };
      d.sync(input(tasks, { owed: ["a"], arriving: ["a"], visible: ["b"] }), real, 0);
      let now = 0;
      const run = (until: number) => { for (; now <= until; now += 16) d.update(d.clockAt(now), now, r, true); };
      run(when);
      if (d.actor("a")?.state !== "hit") continue;
      checked++;
      d.skip(d.clockAt(now), now, r);
      run(when + 3000);
      assert.equal(d.actor("a"), undefined, `pulou aos ${when} ms`);
    }
    assert.ok(checked > 1, `${checked} instantes logo depois do impacto`);
  });

  test("600 sequências sorteadas: a apresentação sempre acaba, toda pendente aparece, toda feita luta, nenhuma luta a mais", () => {
    let seed = Number(process.env.SEED ?? 20261224);
    const rnd = (k: number) => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return Math.floor((seed / 2 ** 32) * k); };
    for (let round = 0; round < Number(process.env.ROUNDS ?? 600); round++) {
      const keys = "abcdefghij".slice(0, 1 + rnd(10)).split("");
      const tasks: Record<string, TaskStatus> = Object.fromEntries(keys.map((k) => [k, rnd(2) ? "feito" : "pendente"]));
      const marks = new Map(keys.map((k) => [k, tasks[k] === "feito" ? 1 : 0]));
      const s = new Screen(tasks);
      const trail: string[] = [];
      for (let i = 0; i < 6; i++) {
        const [ms, step] = [rnd(6000), rnd(5) === 0 ? 400 : 16];
        s.stay(ms, step);
        if (rnd(8) === 0) { s.d.skip(s.d.clockAt(s.now), s.now, s.r); trail.push("pulou"); }
        s.away(rnd(3) === 0 ? rnd(60_000) : 0);
        for (let n = rnd(4); n > 0; n--) {
          const k = keys[rnd(keys.length)]!;
          tasks[k] = tasks[k] === "feito" ? "pendente" : "feito";
          if (tasks[k] === "feito") marks.set(k, marks.get(k)! + 1);
          trail.push(`${ms}ms ${k}→${tasks[k]}`);
        }
      }
      const where = `rodada ${round}: ${trail.join(", ")}`;
      s.stay(60_000);
      assert.equal(s.stay(3000), 0, `não acaba. ${where}`);
      assert.deepEqual(s.invisible(), [], `pendente sem aparecer. ${where}`);
      assert.deepEqual(s.d.standing().filter((k) => tasks[k] === "feito"), [], `feita ainda em campo. ${where}`);
      assert.deepEqual(s.d.actorList().map((x) => x.key).filter((k) => tasks[k] === "feito"), [], `sobrou quem já caiu. ${where}`);
      for (const k of keys) if (tasks[k] === "feito") assert.equal(s.d.seen.statuses[k], "feito", `${k} não lutou. ${where}`);
      for (const k of keys) assert.ok(s.d.started.filter((x) => x === `golpe:${k}`).length <= marks.get(k)!, `${k} lutou a mais. ${where}`);
    }
  });
});
