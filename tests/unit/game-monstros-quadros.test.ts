// Monstros vivos, fase 2 (docs/superpowers/plans/2026-12-16-monstros-fase2.md, seção 5): rigs com quadros próprios.
// O diretor da fase 1 passa a tirar a duração da entrada do rig, transforma os eventos dos quadros em efeitos no
// instante certo e, na derrota com quadros, só desfaz em blocos no fim do clipe. O rig parado continua igual.
import assert from "node:assert/strict";
import { beforeEach, describe, test } from "node:test";
import { emptySeen, type VisitInput } from "../../src/domain/game/encontro.ts";
import type { TaskStatus } from "../../src/domain/game/engine.ts";
import { clipDuration } from "../../src/features/game/anim/clip.ts";
import { EncounterDirector, resetEncounterDirector, type ActRunner, type Cast, type Cue } from "../../src/features/game/anim/encontro.ts";
import { frameRect } from "../../src/features/game/anim/monstros/desenho.ts";
import { framedRig, stillRig, type FramedRigData } from "../../src/features/game/anim/monstros/registro.ts";

const D1 = "2026-12-16";

/** Rig de teste mínimo: 2 quadros de entrada (o 2º com "encaixe"), espera de 2, ataque com "golpe", dano de 2 e derrota de 3. */
const TEST_DATA: FramedRigData = {
  sprite: "monstros/slime",
  size: { w: 96, h: 65 },
  sheets: ["game/animacao/teste/folha.png", "game/animacao/teste/entrada.png"],
  frames: [
    [0, 0, 0, 96, 65, 0, 0],
    [0, 96, 0, 96, 64, 0, 1],
    [0, 192, 0, 90, 60, 3, 5],
    [1, 0, 0, 40, 10, 20, 55],
    [1, 40, 0, 96, 65, 0, 0],
  ],
  clips: {
    entrance: { frames: [3, 4], durations: [300, 200], events: [{ frame: 1, name: "encaixe" }] },
    idle: { frames: [0, 1], durations: [400, 400] },
    attack: { frames: [1, 2, 0], durations: [100, 120, 180], events: [{ frame: 1, name: "golpe" }] },
    hit: { frames: [2, 1], durations: [90, 110] },
    defeat: { frames: [1, 2, 3], durations: [200, 200, 300] },
    exit: { frames: [4, 3], durations: [150, 150] },
  },
};

function input(tasks: [string, TaskStatus][]): VisitInput {
  const list = tasks.map(([key, status]) => ({ key, status }));
  return { dayKey: D1, tasks: list, visible: list.filter((t) => t.status === "pendente").map((t) => t.key), boss: null, yesterday: null };
}

class FakeRunner implements ActRunner {
  cues: { cue: Cue; t: number }[] = [];
  strikeTarget() {
    return { tx: 100, ty: 300 };
  }
  cue(cue: Cue, t: number) {
    this.cues.push({ cue, t });
  }
  of(kind: Cue["kind"]) {
    return this.cues.filter((c) => c.cue.kind === kind);
  }
}

const framedCast: Cast = { spriteOf: () => "monstros/slime", boss: null, rig: () => framedRig(TEST_DATA) };

function run(d: EncounterDirector, r: ActRunner, from: number, to: number) {
  for (let t = from; t <= to; t += 16) d.update(t, t, r, true);
}

beforeEach(() => resetEncounterDirector());

describe("rig com quadros", () => {
  test("os 7 estados vêm dos clipes gerados; só o escondido não é desenhado", () => {
    const rig = framedRig(TEST_DATA);
    assert.deepEqual(rig.states.entrance.clip.frames, [3, 4]);
    assert.deepEqual(rig.states.entrance.clip.events, [{ frame: 1, name: "encaixe" }]);
    assert.equal(rig.states.idle.clip.mode, "loop");
    assert.equal(rig.states.defeat.next, "hidden");
    assert.equal(rig.states.hit.next, "idle");
    assert.equal(rig.frames, 5);
    assert.deepEqual([...rig.drawn].sort(), ["attack", "defeat", "entrance", "hit", "idle", "spawn"]);
    assert.equal(rig.entranceMs, 1 + 500, "a entrada dura o surgir (1 ms) mais o clipe");
    assert.equal(rig.framed, TEST_DATA);
  });

  test("o rig parado continua com a entrada de 520 ms e sem quadros", () => {
    const rig = stillRig();
    assert.equal(rig.entranceMs, 520);
    assert.equal(rig.framed, undefined);
  });

  test("clipe com durações e quadros de tamanhos diferentes é recusado", () => {
    const bad: FramedRigData = { ...TEST_DATA, clips: { ...TEST_DATA.clips, idle: { frames: [0, 1], durations: [400] } } };
    assert.throws(() => framedRig(bad), /idle/);
  });

  test("quadro fora da folha é recusado", () => {
    const bad: FramedRigData = { ...TEST_DATA, clips: { ...TEST_DATA.clips, hit: { frames: [9], durations: [100] } } };
    assert.throws(() => framedRig(bad), /hit/);
  });
});

describe("diretor com rig de quadros", () => {
  test("a entrada dura o que o rig diz (a próxima só começa depois)", () => {
    const d = new EncounterDirector(D1, emptySeen(D1), async () => {});
    const r = new FakeRunner();
    d.sync(input([["a", "pendente"], ["b", "pendente"]]), framedCast, 0);
    run(d, r, 0, 3000);
    const [ta, tb] = r.of("entrance").map((c) => c.t);
    assert.ok(tb! - ta! >= 501, `entrada de b ${tb! - ta!} ms depois da de a`);
    assert.ok(tb! - ta! < 501 + 40, "e não espera além do necessário");
    assert.equal(d.actor("a")?.state, "idle");
  });

  test("os eventos dos quadros chegam como efeitos, uma vez, no instante do quadro", () => {
    const d = new EncounterDirector(D1, emptySeen(D1), async () => {});
    const r = new FakeRunner();
    d.sync(input([["a", "pendente"]]), framedCast, 0);
    run(d, r, 0, 2000);
    const start = r.of("entrance")[0]!.t;
    const frames = r.of("frame");
    assert.deepEqual(frames.map((c) => c.cue), [{ kind: "frame", key: "a", state: "entrance", name: "encaixe" }]);
    const at = frames[0]!.t - start;
    assert.ok(at >= 301 && at < 301 + 17, `encaixe em ${at} ms (o 2º quadro começa em 301)`);
  });

  test("recriar a cena no meio da entrada não repete o evento do quadro", () => {
    const d = new EncounterDirector(D1, emptySeen(D1), async () => {});
    const first = new FakeRunner();
    d.sync(input([["a", "pendente"]]), framedCast, 0);
    run(d, first, 0, 560);
    const second = new FakeRunner();
    d.sync(input([["a", "pendente"]]), framedCast, 560);
    run(d, second, 576, 2000);
    assert.equal(first.of("frame").length + second.of("frame").length, 1);
    assert.equal(second.of("entrance").length, 0);
  });

  test("derrota com quadros: dano inteiro, depois a derrota, e os blocos só no fim do clipe", () => {
    const d = new EncounterDirector(D1, { ...emptySeen(D1), entered: ["a"], statuses: { a: "pendente" }, order: ["a"] }, async () => {});
    const r = new FakeRunner();
    d.sync(input([["a", "pendente"]]), framedCast, 0);
    run(d, r, 0, 200);
    d.sync(input([["a", "feito"]]), framedCast, 200);
    let hitAt = -1;
    let defeatAt = -1;
    for (let t = 216; t <= 4000; t += 16) {
      d.update(t, t, r, true);
      const st = d.actor("a")?.state;
      if (st === "hit" && hitAt < 0) hitAt = t;
      if (st === "defeat" && defeatAt < 0) defeatAt = t;
    }
    const impact = r.of("impact")[0]!.t;
    assert.ok(hitAt >= impact, "o dano começa no impacto");
    assert.ok(defeatAt - impact >= clipDuration(framedRig(TEST_DATA).states.hit.clip), "a derrota espera o dano inteiro (200 ms)");
    const end = r.of("defeatEnd");
    assert.equal(end.length, 1);
    assert.deepEqual(end[0]!.cue, { kind: "defeatEnd", key: "a", frame: 3, order: ["a"] });
    const tEnd = end[0]!.t - impact;
    assert.ok(tEnd >= 200 + 700 && tEnd < 200 + 700 + 40, `blocos ${tEnd} ms depois do impacto (dano 200 + derrota 700)`);
    assert.equal(d.actor("a"), undefined, "no fim da derrota o ator sai da cena");
  });

  test("o rig parado nunca pede blocos no fim (já se desfez no impacto)", () => {
    const d = new EncounterDirector(D1, { ...emptySeen(D1), entered: ["a"], statuses: { a: "pendente" }, order: ["a"] }, async () => {});
    const r = new FakeRunner();
    const cast: Cast = { spriteOf: () => "monstros/slime", boss: null, rig: () => stillRig() };
    d.sync(input([["a", "pendente"]]), cast, 0);
    run(d, r, 0, 200);
    d.sync(input([["a", "feito"]]), cast, 200);
    run(d, r, 216, 4000);
    assert.equal(r.of("impact").length, 1);
    assert.equal(r.of("defeatEnd").length, 0);
  });

  test("o monstro derrotado guarda a fila de pé do golpe (para continuar desenhado no mesmo lugar)", () => {
    const d = new EncounterDirector(D1, { ...emptySeen(D1), entered: ["a", "b"], statuses: { a: "pendente", b: "pendente" }, order: ["a", "b"] }, async () => {});
    const r = new FakeRunner();
    d.sync(input([["a", "pendente"], ["b", "pendente"]]), framedCast, 0);
    run(d, r, 0, 200);
    d.sync(input([["a", "feito"], ["b", "pendente"]]), framedCast, 200);
    run(d, r, 216, 1400);
    assert.equal(d.actor("a")?.state === "hit" || d.actor("a")?.state === "defeat", true);
    assert.deepEqual(d.actor("a")?.placedIn, ["a", "b"]);
    assert.deepEqual(d.standing(), ["b"]);
  });

  test("pular no meio da entrada leva à espera sem efeitos dos quadros que faltavam", () => {
    const d = new EncounterDirector(D1, emptySeen(D1), async () => {});
    const r = new FakeRunner();
    d.sync(input([["a", "pendente"]]), framedCast, 0);
    run(d, r, 0, 300);
    d.skip(300, 300, r);
    run(d, r, 316, 2000);
    assert.equal(r.of("frame").length, 0);
    assert.equal(d.actor("a")?.state, "idle");
  });
});

describe("desenho do quadro", () => {
  const place = { left: 1000, top: 500, k: 2 };
  test("sem espelho: o recorte vai para o canto do oficial mais o deslocamento", () => {
    assert.deepEqual(frameRect(TEST_DATA, 2, place, false), { sheet: 0, sx: 192, sy: 0, sw: 90, sh: 60, x: 1006, y: 510, w: 180, h: 120 });
  });
  test("espelhado: o recorte é refletido dentro da largura do oficial", () => {
    // oficial com 96 de largura: o recorte de x 3..93 espelhado ocupa 96-93=3..93 → canto em 96-3-90 = 3
    assert.deepEqual(frameRect(TEST_DATA, 2, place, true), { sheet: 0, sx: 192, sy: 0, sw: 90, sh: 60, x: 1006, y: 510, w: 180, h: 120 });
    assert.equal(frameRect(TEST_DATA, 3, place, true).x, 1000 + (96 - 20 - 40) * 2);
    assert.equal(frameRect(TEST_DATA, 3, place, false).x, 1000 + 20 * 2);
    assert.equal(frameRect(TEST_DATA, 3, place, true).sheet, 1);
  });
});

describe("ponto dos efeitos", () => {
  test("o ponto do desenho acompanha o espelho e vira pixel lógico", async () => {
    const { fxPoint } = await import("../../src/features/game/anim/monstros/coreografia.ts");
    const place = { left: 1000, top: 500, k: 2 };
    // factor 5: pixel lógico = pixel do aparelho / 5
    assert.deepEqual(fxPoint({ x: 10, y: 20 }, place, 96, false, 5), { x: Math.round((1000 + 10.5 * 2) / 5), y: Math.round((500 + 20.5 * 2) / 5) });
    assert.deepEqual(fxPoint({ x: 10, y: 20 }, place, 96, true, 5), { x: Math.round((1000 + 85.5 * 2) / 5), y: Math.round((500 + 20.5 * 2) / 5) });
  });
});

describe("eventos no primeiro quadro", () => {
  test("disparam quando o estado começa e de novo a cada volta (uma vez por volta)", async () => {
    const { Animator } = await import("../../src/features/game/anim/machine.ts");
    const a = new Animator(
      {
        parado: { clip: { name: "parado", frames: [0], fps: 1, mode: "loop" }, priority: 0 },
        corre: { clip: { name: "corre", frames: [0, 1, 2], durations: [100, 100, 100], mode: "loop", events: [{ frame: 0, name: "passo" }, { frame: 2, name: "meio" }] }, priority: 1 },
        pula: { clip: { name: "pula", frames: [0, 1], durations: [50, 50], mode: "once", events: [{ frame: 0, name: "salto" }] }, priority: 1, next: "corre" },
      },
      "parado",
      0,
    );
    a.play("corre", 1000, { force: true });
    const got: string[] = [];
    for (let t = 1000; t <= 1700; t += 16) got.push(...a.update(t).map((e) => e.name));
    // começa em 1000 (passo), 1200 (meio), 1300 (passo), 1500 (meio), 1600 (passo)
    assert.deepEqual(got, ["passo", "meio", "passo", "meio", "passo"]);
    // a troca automática no fim de um estado de uma vez só também dispara o evento do 1º quadro do próximo
    const b: string[] = [];
    a.play("pula", 2000, { force: true });
    for (let t = 2000; t <= 2160; t += 16) b.push(...a.update(t).map((e) => e.name));
    assert.deepEqual(b, ["salto", "fim", "passo"]);
  });

  test("no diretor: o evento do quadro 0 da entrada chega como efeito, uma vez", () => {
    const data: FramedRigData = { ...TEST_DATA, clips: { ...TEST_DATA.clips, entrance: { frames: [3, 4], durations: [300, 200], events: [{ frame: 0, name: "corre" }, { frame: 1, name: "encaixe" }] } } };
    const cast: Cast = { spriteOf: () => "monstros/slime", boss: null, rig: () => framedRig(data) };
    const d = new EncounterDirector(D1, emptySeen(D1), async () => {});
    const r = new FakeRunner();
    d.sync(input([["a", "pendente"]]), cast, 0);
    run(d, r, 0, 2000);
    assert.deepEqual(r.of("frame").map((c) => (c.cue as { name: string }).name), ["corre", "encaixe"]);
  });
});

describe("saída do ator (cobrança)", () => {
  const data: FramedRigData = { ...TEST_DATA, clips: { ...TEST_DATA.clips, exit: { frames: [4, 3], durations: [150, 150], events: [{ frame: 0, name: "foge" }] } } };

  test("toca o clipe de saída com os eventos (o do 1º quadro também) e some no fim", async () => {
    const { MonsterActor } = await import("../../src/features/game/anim/monstros/actor.ts");
    const a = new MonsterActor("ontem:a", "monstros/slime", framedRig(data), 0);
    a.to("idle", 0);
    assert.equal(a.leave(500), true);
    assert.equal(a.mode, "exit");
    assert.equal(a.frame(520), 4);
    assert.equal(a.frame(700), 3);
    assert.equal(a.elapsed(700), 200);
    const ev: string[] = [];
    for (let t = 500; t <= 900; t += 16) ev.push(...a.update(t).map((e) => `${e.state}:${e.name}`));
    assert.deepEqual(ev, ["exit:foge", "exit:fim"]);
    assert.equal(a.visible(), false, "some depois da saída");
    assert.equal(a.gone, true);
  });

  test("só quem tem quadros sai assim, e uma vez", async () => {
    const { MonsterActor } = await import("../../src/features/game/anim/monstros/actor.ts");
    const still = new MonsterActor("ontem:b", "monstros/slime", stillRig(), 0);
    assert.equal(still.leave(10), false);
    const a = new MonsterActor("ontem:a", "monstros/slime", framedRig(data), 0);
    a.to("idle", 0);
    assert.equal(a.leave(10), true);
    assert.equal(a.leave(20), false);
    assert.equal(a.mode, "exit");
  });
});

describe("cobrança com os monstros de ontem", () => {
  const data: FramedRigData = { ...TEST_DATA, clips: { ...TEST_DATA.clips, exit: { frames: [4, 3], durations: [150, 150], events: [{ frame: 0, name: "foge" }] } } };
  const ATTACK = 400; // 100 + 120 + 180
  const EXIT = 300;
  function visit(missed: string[], tasks: [string, TaskStatus][] = []): VisitInput {
    return { ...input(tasks), yesterday: { missed, loss: 7 } };
  }
  const framedCharge: Cast = { spriteOf: () => "monstros/slime", boss: null, rig: (s) => (s === "monstros/esqueleto" ? stillRig() : framedRig(data)), chargeSprite: () => "monstros/slime" };

  test("ficam nos lugares da onda (frente, trás, frente; só a frente num dia de chefe), sem se amontoar", async () => {
    const { BattleScene } = await import("../../src/features/game/anim/director.ts");
    const { battleLayout, feetLine } = await import("../../src/features/game/scene/battle.ts");
    const { stageFor } = await import("../../src/features/game/pixel/stage.ts");
    const phone = stageFor(360, 735, 3)!;
    const { S } = phone;
    const FY = feetLine(phone.H);
    const keys = ["ontem:rotina:a", "ontem:rotina:b", "ontem:rotina:c"];
    const where = (boss: "lutando" | null) => {
      const d = new EncounterDirector(D1, { ...emptySeen(D1), bossIntro: true }, async () => {});
      d.sync({ ...visit(["rotina:a", "rotina:b", "rotina:c"]), boss }, framedCharge, 0);
      const r = new FakeRunner();
      for (let t = 0; t <= 2000 && !keys.every((k) => d.actor(k)); t += 16) d.update(t, t, r, true);
      const model = { tasks: [], level: 1, xp: 0, xpMax: 150, hp: 100, hpMax: 100, coins: 0, wave: 2, done: 0, missed: 0, clean: false, boss: boss ? { kind: "golem" as const, state: boss } : null, pet: null, selected: null, info: null };
      const scene = new BattleScene(model, d, {}, null) as unknown as { spotFor(s: typeof phone, P: ReturnType<typeof battleLayout>, a: unknown): { x: number; y: number } | null };
      const P = battleLayout(phone, model);
      return keys.map((k) => { const p = scene.spotFor(phone, P, d.actor(k)); return p && [p.x, p.y]; });
    };
    assert.deepEqual(where(null), [[S + 88, FY + 36], [S + 106, FY - 18], [S + 126, FY + 36]]);
    assert.deepEqual(where("lutando"), [[S + 88, FY + 36], [S + 126, FY + 36], [S + 164, FY + 36]]);
  });

  test("aparecem de pé, atacam um por vez, o dano sai no golpe e cada um vai embora", () => {
    const d = new EncounterDirector(D1, emptySeen(D1), async () => {});
    const r = new FakeRunner();
    d.sync(visit(["rotina:a", "rotina:b"]), framedCharge, 0);
    const states: Record<string, string[]> = { "ontem:rotina:a": [], "ontem:rotina:b": [] };
    let start = -1;
    for (let t = 0; t <= 4000; t += 16) {
      d.update(t, t, r, true);
      if (start < 0 && d.actor("ontem:rotina:a")) start = t;
      for (const k of Object.keys(states)) {
        const m = d.actor(k)?.mode ?? "gone";
        if (states[k]!.at(-1) !== m) states[k]!.push(m);
      }
    }
    assert.deepEqual(d.chargeOrder, ["ontem:rotina:a", "ontem:rotina:b"]);
    assert.deepEqual(states["ontem:rotina:a"], ["gone", "idle", "attack", "exit", "gone"]);
    assert.deepEqual(states["ontem:rotina:b"], ["gone", "idle", "attack", "exit", "gone"]);
    assert.equal(r.of("charge").length, 0, "sem o dano solto da fase 1");
    const hits = r.of("chargeHit");
    assert.deepEqual(hits.map((h) => h.cue), [
      { kind: "chargeHit", key: "ontem:rotina:a", amount: 7 },
      { kind: "chargeHit", key: "ontem:rotina:b", amount: null },
    ]);
    // o golpe sai no quadro do golpe (100 ms depois do começo do ataque) e o segundo só ataca depois que o primeiro terminou
    const [h1, h2] = hits.map((h) => h.t);
    assert.ok(h2! - h1! >= ATTACK, `o segundo golpe veio ${h2! - h1!} ms depois do primeiro`);
    // os eventos da saída também chegam (o do 1º quadro incluído)
    assert.deepEqual(r.of("frame").filter((c) => (c.cue as { name: string }).name === "foge").length, 2);
    assert.equal(d.presenting, false, "a cobrança acabou");
    assert.equal(d.seen.chargeShown, true);
  });

  test("a cobrança dura o que os ataques e as saídas duram", () => {
    const d = new EncounterDirector(D1, emptySeen(D1), async () => {});
    const r = new FakeRunner();
    d.sync(visit(["rotina:a"]), framedCharge, 0);
    let endAt = -1;
    for (let t = 0; t <= 4000; t += 16) {
      d.update(t, t, r, true);
      if (endAt < 0 && t > 300 && !d.presenting) endAt = t;
    }
    // começa em 250, fica de pé 300, ataca 400 e sai 300 (+ uma folga curta)
    assert.ok(endAt >= 250 + 300 + ATTACK + EXIT, `acabou em ${endAt}`);
    assert.ok(endAt <= 250 + 300 + ATTACK + EXIT + 200, `acabou tarde demais (${endAt})`);
  });

  test("monstros de ontem sem quadros próprios: a cobrança da fase 1 (só o dano no herói)", () => {
    const d = new EncounterDirector(D1, emptySeen(D1), async () => {});
    const r = new FakeRunner();
    d.sync(visit(["rotina:a"]), { ...framedCharge, chargeSprite: () => "monstros/esqueleto" }, 0);
    run(d, r, 0, 2000);
    assert.equal(r.of("charge").length, 1);
    assert.equal(r.of("chargeHit").length, 0);
    assert.deepEqual(d.chargeOrder, []);
    assert.equal(d.actor("ontem:rotina:a"), undefined);
  });

  test("o hábito de ontem e o de hoje com a mesma chave são dois atores (o de hoje continua na fila de hoje)", () => {
    const d = new EncounterDirector(D1, emptySeen(D1), async () => {});
    const r = new FakeRunner();
    d.sync(visit(["rotina:a"], [["rotina:a", "pendente"]]), framedCharge, 0);
    run(d, r, 0, 700);
    assert.ok(d.actor("ontem:rotina:a"), "o de ontem está na cobrança");
    assert.ok(d.actor("rotina:a"), "o de hoje espera a entrada dele");
    assert.deepEqual(d.standing(), ["rotina:a"]);
    // um sync no meio da cobrança não apaga o de ontem
    d.sync(visit(["rotina:a"], [["rotina:a", "pendente"]]), framedCharge, 700);
    assert.ok(d.actor("ontem:rotina:a"));
    run(d, r, 716, 4000);
    assert.equal(r.of("entrance").length, 1, "depois da cobrança, a entrada do de hoje");
  });

  test("pular no meio da cobrança tira os monstros de ontem e não repete nada", () => {
    const d = new EncounterDirector(D1, emptySeen(D1), async () => {});
    const r = new FakeRunner();
    d.sync(visit(["rotina:a", "rotina:b"]), framedCharge, 0);
    run(d, r, 0, 700);
    d.skip(700, 700, r);
    run(d, r, 716, 4000);
    assert.equal(d.actor("ontem:rotina:a"), undefined);
    assert.equal(d.actor("ontem:rotina:b"), undefined);
    assert.deepEqual(d.chargeOrder, []);
    assert.ok(r.of("chargeHit").length <= 1);
    assert.equal(d.seen.chargeShown, true);
  });

  test("recriar a cena no meio da cobrança não repete golpes nem saídas", () => {
    const d = new EncounterDirector(D1, emptySeen(D1), async () => {});
    const first = new FakeRunner();
    d.sync(visit(["rotina:a", "rotina:b"]), framedCharge, 0);
    run(d, first, 0, 800);
    const second = new FakeRunner();
    d.sync(visit(["rotina:a", "rotina:b"]), framedCharge, 800);
    run(d, second, 816, 4000);
    assert.equal(first.of("chargeHit").length + second.of("chargeHit").length, 2);
    const foge = (r: FakeRunner) => r.of("frame").filter((c) => (c.cue as { name: string }).name === "foge").length;
    assert.equal(foge(first) + foge(second), 2);
  });

  test("reduzir movimento: nada de cobrança na tela", () => {
    const d = new EncounterDirector(D1, emptySeen(D1), async () => {});
    const r = new FakeRunner();
    d.sync(visit(["rotina:a"]), framedCharge, 0);
    for (let t = 0; t <= 2000; t += 16) d.update(t, t, r, false);
    assert.equal(d.actor("ontem:rotina:a"), undefined);
    assert.equal(r.cues.length, 0);
    assert.equal(d.seen.chargeShown, true);
  });
});
