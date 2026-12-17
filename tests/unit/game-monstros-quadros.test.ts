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
