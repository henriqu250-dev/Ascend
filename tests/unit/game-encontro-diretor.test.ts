// Monstros vivos, fase 1 (docs/monstros-animacao.md, seções 6.2 e 7.1): o diretor do encontro vive o dia inteiro,
// fora da cena (que é recriada a cada mudança da tela), apresenta um ato por vez, marca cada um quando começa,
// pula, respeita "reduzir movimento" e nunca herda nada de um dia anterior.
import assert from "node:assert/strict";
import { beforeEach, describe, test } from "node:test";
import { emptySeen, type EncounterSeen, type VisitInput } from "../../src/domain/game/encontro.ts";
import type { TaskStatus } from "../../src/domain/game/engine.ts";
import { ACT_MS, encounterDirector, EncounterDirector, resetEncounterDirector, type ActRunner, type Cue } from "../../src/features/game/anim/encontro.ts";
import { STRIKE } from "../../src/features/game/anim/golpe.ts";
import { stillRig } from "../../src/features/game/anim/monstros/registro.ts";

const D1 = "2026-12-16";
const D2 = "2026-12-17";

function input(tasks: [string, TaskStatus][], extra: Partial<VisitInput> = {}): VisitInput {
  const list = tasks.map(([key, status]) => ({ key, status }));
  return { dayKey: D1, tasks: list, visible: list.filter((t) => t.status === "pendente").map((t) => t.key), boss: null, yesterday: null, ...extra };
}

class FakeRunner implements ActRunner {
  cues: { cue: Cue; t: number }[] = [];
  strikeTarget(key: string) {
    return { tx: 100 + key.charCodeAt(0), ty: 300 };
  }
  cue(cue: Cue, t: number) {
    this.cues.push({ cue, t });
  }
  kinds() {
    return this.cues.map((c) => ("key" in c.cue ? `${c.cue.kind}:${c.cue.key}` : "keys" in c.cue ? `${c.cue.kind}:${c.cue.keys.join("+")}` : c.cue.kind));
  }
}

const cast = { spriteOf: () => "monstros/slime" as const, boss: null, rig: () => stillRig() };
// (fase 2: o slime ganhou quadros próprios; estes testes são do rig parado da fase 1, por isso ele é fixado aqui —
// os mesmos comportamentos com quadros estão em game-monstros-quadros.test.ts)

function make(seen: EncounterSeen = emptySeen(D1)) {
  const saved: EncounterSeen[] = [];
  const d = new EncounterDirector(D1, seen, async (s) => {
    saved.push(s);
  });
  return { d, saved };
}

/** Avança o diretor de `from` a `to` em passos de 16 ms (como a tela a 60 quadros por segundo). */
function run(d: EncounterDirector, r: ActRunner, from: number, to: number, motion = true) {
  for (let t = from; t <= to; t += 16) d.update(t, t, r, motion);
}

beforeEach(() => resetEncounterDirector());

describe("diretor do encontro", () => {
  test("uma entrada por vez, em ordem, cada uma marcada quando começa", () => {
    const { d, saved } = make();
    const r = new FakeRunner();
    d.sync(input([["a", "pendente"], ["b", "pendente"], ["c", "pendente"]]), cast, 0);
    run(d, r, 0, 300);
    assert.deepEqual(d.started, ["entrada:a"]);
    assert.deepEqual(saved.at(-1)?.entered, ["a"], "a entrada conta quando começa");
    assert.equal(d.presenting, true);
    run(d, r, 316, 3000);
    assert.deepEqual(d.started, ["entrada:a", "entrada:b", "entrada:c"]);
    const times = r.cues.filter((c) => c.cue.kind === "entrance").map((c) => c.t);
    for (let i = 1; i < times.length; i++) assert.ok(times[i]! - times[i - 1]! >= ACT_MS.entrance, "a próxima só começa quando a anterior acabou");
    assert.equal(d.presenting, false);
    assert.equal(d.actor("a")?.state, "idle");
  });

  test("recriar a cena (outro pintor chamando update) não repete nenhum ato nem efeito", () => {
    const { d } = make();
    const first = new FakeRunner();
    d.sync(input([["a", "pendente"], ["b", "pendente"]]), cast, 0);
    run(d, first, 0, 400);
    const second = new FakeRunner();
    d.sync(input([["a", "pendente"], ["b", "pendente"]]), cast, 400);
    run(d, second, 416, 3000);
    assert.deepEqual(first.kinds(), ["entrance:a"]);
    assert.deepEqual(second.kinds(), ["entrance:b"]);
    assert.deepEqual(d.started, ["entrada:a", "entrada:b"]);
  });

  test("sync repetido com os mesmos dados não enfileira de novo", () => {
    const { d } = make();
    const r = new FakeRunner();
    const inp = input([["a", "pendente"]]);
    for (let i = 0; i < 5; i++) d.sync(inp, cast, i);
    run(d, r, 0, 2000);
    for (let i = 0; i < 5; i++) d.sync(inp, cast, 2000 + i);
    run(d, r, 2000, 4000);
    assert.deepEqual(d.started, ["entrada:a"]);
  });

  test("registro: no mesmo dia devolve o mesmo diretor; dia novo cria outro, sem atores nem fila do dia anterior", () => {
    const save = async () => undefined;
    const a = encounterDirector(D1, emptySeen(D1), save);
    a.sync(input([["a", "pendente"], ["b", "pendente"]]), cast, 0);
    a.update(300, 300, new FakeRunner(), true);
    assert.equal(encounterDirector(D1, emptySeen(D1), save), a, "a cena recriada pega o mesmo diretor");
    const b = encounterDirector(D2, emptySeen(D2), save);
    assert.notEqual(b, a);
    assert.equal(b.dayKey, D2);
    assert.equal(b.actor("a"), undefined);
    assert.equal(b.presenting, false);
    assert.deepEqual(b.started, []);
    assert.throws(() => encounterDirector(D2, emptySeen(D1), save), /dia/, "registro de outro dia é recusado");
  });

  test("o registro relido no mesmo dia (outra aba gravou) se junta ao do diretor, sem repetir", () => {
    const save = async () => undefined;
    const a = encounterDirector(D1, emptySeen(D1), save);
    a.sync(input([["a", "pendente"]]), cast, 0);
    run(a, new FakeRunner(), 0, 1000);
    const again = encounterDirector(D1, { ...emptySeen(D1), entered: ["x"] }, save);
    assert.equal(again, a);
    assert.deepEqual(a.seen.entered, ["x", "a"]);
  });

  test("tarefa apagada ou feita antes da vez dela: a entrada é descartada", () => {
    const { d } = make();
    const r = new FakeRunner();
    d.sync(input([["a", "pendente"], ["b", "pendente"], ["c", "pendente"]]), cast, 0);
    run(d, r, 0, 300);
    d.sync(input([["a", "pendente"], ["c", "feito"]]), cast, 300);
    run(d, r, 316, 4000);
    assert.deepEqual(d.started, ["entrada:a"], "b apagada e c feita antes de aparecer: nenhuma das duas entra (c nunca foi vista)");
    assert.equal(d.actor("b"), undefined);
  });

  test("4 derrotas: 3 golpes um a um e o resto se desfaz junto", () => {
    const keys = ["a", "b", "c", "e"];
    const seen = { ...emptySeen(D1), entered: keys, statuses: Object.fromEntries(keys.map((k) => [k, "pendente" as const])), order: keys };
    const { d } = make(seen);
    const r = new FakeRunner();
    d.sync(input(keys.map((k) => [k, "feito"] as [string, TaskStatus])), cast, 0);
    run(d, r, 0, 8000);
    assert.deepEqual(r.kinds(), ["slash:a", "impact:a", "slash:b", "impact:b", "slash:c", "impact:c", "rest:e"]);
    const starts = d.strikes.map((p) => p.go);
    assert.equal(starts[1]! - starts[0]!, STRIKE.gap);
    const p = d.strikes[0]!;
    assert.ok(p.go < p.arrive && p.arrive < p.impact && p.impact < p.back && p.back < p.home);
    assert.equal(p.tx, 100 + "a".charCodeAt(0));
    assert.equal(d.actor("a"), undefined, "derrotado some: depois da derrota o ator sai da cena");
  });

  test("pular: marca tudo, o resto dos golpes se desfaz junto e a apresentação acaba", () => {
    const { d, saved } = make();
    const r = new FakeRunner();
    const changes: boolean[] = [];
    d.onPresentingChange = (p) => changes.push(p);
    const inp = input([["a", "pendente"], ["b", "pendente"], ["c", "pendente"]], { boss: "lutando", yesterday: { missed: ["x"], loss: 7 } });
    d.sync(inp, { ...cast, boss: "bosses/golem" }, 0);
    run(d, r, 0, 300);
    d.skip(300, 300, r);
    assert.equal(d.presenting, false);
    assert.deepEqual(changes, [true, false]);
    const last = saved.at(-1)!;
    assert.deepEqual(last.entered, ["a", "b", "c"]);
    assert.equal(last.bossIntro && last.chargeShown, true);
    assert.equal(d.actor("b")?.state, "idle");
    assert.equal(d.actor("chefe")?.state, "idle");
    run(d, r, 316, 3000);
    assert.deepEqual(d.started, ["cobranca"], "depois de pular nada mais começa");
  });

  test("reduzir movimento: nada começa, tudo fica marcado e os monstros já estão na espera", () => {
    const { d, saved } = make();
    const r = new FakeRunner();
    d.sync(input([["a", "pendente"], ["b", "pendente"]]), cast, 0);
    run(d, r, 0, 3000, false);
    assert.deepEqual(d.started, []);
    assert.deepEqual(r.cues, []);
    assert.deepEqual(saved.at(-1)?.entered, ["a", "b"]);
    assert.equal(d.actor("a")?.state, "idle");
    assert.equal(d.presenting, false);
  });

  test("gravar falha (cota, modo privado): o jogo segue e o ato não repete", async () => {
    let calls = 0;
    const d = new EncounterDirector(D1, emptySeen(D1), () => {
      calls += 1;
      return Promise.reject(new Error("cota cheia"));
    });
    const warn = console.warn;
    const warnings: unknown[] = [];
    console.warn = (...a: unknown[]) => warnings.push(a);
    try {
      const r = new FakeRunner();
      d.sync(input([["a", "pendente"], ["b", "pendente"]]), cast, 0);
      run(d, r, 0, 3000);
      await new Promise((ok) => setTimeout(ok, 0));
      assert.deepEqual(d.started, ["entrada:a", "entrada:b"]);
      assert.ok(calls >= 2);
      assert.equal(warnings.length, 1, "avisa uma vez só");
    } finally {
      console.warn = warn;
    }
  });

  test("monstro já apresentado hoje aparece direto na espera; o que espera o golpe fica de pé no lugar", () => {
    const seen = { ...emptySeen(D1), entered: ["a", "b"], statuses: { a: "pendente" as const, b: "pendente" as const }, order: ["a", "b"] };
    const { d } = make(seen);
    d.sync(input([["a", "feito"], ["b", "pendente"]]), cast, 0);
    assert.equal(d.actor("b")?.state, "idle");
    assert.equal(d.actor("a")?.state, "idle");
    assert.deepEqual(d.standing(), ["a", "b"], "a ainda ocupa o lugar dele até o golpe");
    run(d, new FakeRunner(), 0, 4000);
    assert.deepEqual(d.standing(), ["b"]);
  });
});

describe("cena do combate e diretor", () => {
  test("num dia de chefe, o golpe e a entrada miram os monstros onde eles estão desenhados (fileira da frente)", async () => {
    const { BattleScene } = await import("../../src/features/game/anim/director.ts");
    const { battleLayout } = await import("../../src/features/game/scene/battle.ts");
    const { stageFor } = await import("../../src/features/game/pixel/stage.ts");
    const phone = stageFor(360, 735, 3)!;
    const tasks = ["a", "b"].map((key) => ({ key, area: "rotina" as const, name: key, status: "pendente" as const, xp: 10 }));
    const model = { tasks, level: 10, xp: 0, xpMax: 150, hp: 100, hpMax: 100, coins: 0, wave: 3, done: 0, missed: 0, clean: false, boss: { kind: "golem" as const, state: "lutando" as const }, pet: null, selected: null, info: null };
    const d = new EncounterDirector(D1, { ...emptySeen(D1), bossIntro: true, entered: ["a", "b"], statuses: { a: "pendente", b: "pendente" }, order: ["a", "b"] }, async () => undefined);
    d.sync({ dayKey: D1, tasks: tasks.map((t) => ({ key: t.key, status: t.status })), visible: ["a", "b"], boss: "lutando", yesterday: null }, { spriteOf: () => "monstros/esqueleto", boss: "bosses/golem" }, 0);
    const scene = new BattleScene(model, d, {}, null);
    const drawn = battleLayout(phone, model).slots.map((x) => [x.key, x.x, x.y]);
    const aimed = scene.layoutFor(phone, ["a", "b"]).slots.map((x) => [x.key, x.x, x.y]);
    assert.deepEqual(aimed, drawn);
  });
});
