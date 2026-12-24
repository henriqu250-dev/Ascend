// Etapa 7, fase 4: a luta de quem foi feito sem nunca ter sido visto de pé. O plano da visita e o diretor.
import assert from "node:assert/strict";
import { beforeEach, describe, test } from "node:test";
import { awaitingStrike, emptySeen, finishAll, markStarted, observe, planVisit, type EncounterSeen, type VisitInput } from "../../src/domain/game/encontro.ts";
import type { TaskStatus } from "../../src/domain/game/engine.ts";
import { ACT_MS, EncounterDirector, resetEncounterDirector, type ActRunner, type Cue } from "../../src/features/game/anim/encontro.ts";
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

  test("semanal que saiu do dia e volta com a luta por mostrar (backup restaurado): luta, e não fica presa", () => {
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
