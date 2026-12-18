// Lobo (fase 2, seção 3.2): o caminho na praça. A entrada vem do fundo à direita até o lugar dele, rápida no galope,
// mais lenta no trote e freando até parar na derrapagem; o ataque salta acelerando até a frente do herói e volta; a
// saída foge para o fundo, virada para lá. Os quadros (galope, trote, derrapagem...) são testados no gerador
// (tools/animacao/testes/test_lobo.py).
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { clipDuration } from "../../src/features/game/anim/clip.ts";
import { LOBO } from "../../src/features/game/anim/monstros/dados/lobo.ts";
import { LOBO_CHOREO, WOLF_T, wolfBiteAt, wolfEntranceProgress, wolfStart } from "../../src/features/game/anim/monstros/entradas/lobo.ts";
import { rigFor } from "../../src/features/game/anim/monstros/registro.ts";

const c = { spot: { x: 140, y: 340 }, hero: { x: 50, y: 330 }, S: 12, W: 216 };
const at = (state: Parameters<NonNullable<typeof LOBO_CHOREO.at>>[0], ms: number) => LOBO_CHOREO.at!(state, ms, c)!;
const speed = (ms: number, dt = 16) => (wolfEntranceProgress(ms + dt) - wolfEntranceProgress(ms)) / dt;

describe("lobo: rig", () => {
  test("tem quadros próprios em todos os estados e a entrada é galope, trote, derrapagem e guarda, nessa ordem", () => {
    const rig = rigFor("monstros/lobo");
    assert.equal(rig.framed, LOBO);
    const names = LOBO.clips.entrance.events!.map((e) => e.name);
    assert.deepEqual([names[0], names.indexOf("trota") > 0, names.indexOf("derrapa") > names.indexOf("trota"), names.at(-1)], ["corre", true, true, "rosna"]);
    assert.ok(WOLF_T.trot > 0 && WOLF_T.skid > WOLF_T.trot && WOLF_T.guard > WOLF_T.skid);
    assert.equal(rig.entranceMs, 1 + clipDuration(rig.states.entrance.clip));
  });
});

describe("lobo: entrada", () => {
  test("surge fora do palco, à direita e no fundo, e termina exatamente no lugar dele", () => {
    const p0 = at("entrance", 0);
    assert.ok(p0.x > c.W, "começa fora do palco");
    assert.ok(p0.y < c.spot.y, "começa no fundo da praça");
    assert.equal(p0.flip, true, "olhando para o herói");
    const end = at("entrance", WOLF_T.guard);
    assert.deepEqual([end.x, end.y], [c.spot.x, c.spot.y]);
    assert.deepEqual([at("entrance", WOLF_T.guard + 500).x, at("entrance", WOLF_T.guard + 500).y], [c.spot.x, c.spot.y]);
    assert.deepEqual(wolfStart(c), { x: p0.x, y: p0.y });
  });

  test("anda sempre para a frente: rápido no galope, metade no trote, freando até parar na derrapagem", () => {
    let prev = -1;
    for (let ms = 0; ms <= WOLF_T.guard; ms += 10) {
      const u = wolfEntranceProgress(ms);
      assert.ok(u >= prev, `voltou para trás em ${ms} ms`);
      prev = u;
    }
    const gallop = speed(WOLF_T.trot / 2);
    const trot = speed((WOLF_T.trot + WOLF_T.skid) / 2);
    assert.ok(Math.abs(trot / gallop - 0.5) < 0.01, `trote a ${(trot / gallop).toFixed(2)} do galope`);
    // a derrapagem começa na velocidade do trote e cai sem parar até zero
    assert.ok(Math.abs(speed(WOLF_T.skid) / trot - 1) < 0.1);
    let last = Infinity;
    for (let ms = WOLF_T.skid; ms < WOLF_T.guard - 16; ms += 16) {
      const v = speed(ms);
      assert.ok(v < last, `não desacelerou em ${ms} ms`);
      last = v;
    }
    assert.ok(speed(WOLF_T.guard - 16) < trot * 0.1, "chega parado");
  });
});

describe("lobo: ataque", () => {
  test("antecipa no lugar, salta acelerando até a frente do herói, morde lá e volta num pulo", () => {
    assert.deepEqual(at("attack", WOLF_T.leap - 1), { ...c.spot, flip: true });
    const bite = wolfBiteAt(c);
    const hit = at("attack", WOLF_T.bite);
    assert.deepEqual([hit.x, hit.y], [bite.x, bite.y]);
    assert.ok(bite.x - c.hero.x >= 30 && bite.x - c.hero.x <= 42, "na frente do herói, com o focinho encostando e sem entrar nele");
    // acelera: a segunda metade do salto cobre mais chão que a primeira
    const mid = at("attack", (WOLF_T.leap + WOLF_T.bite) / 2);
    assert.ok(Math.abs(mid.x - c.spot.x) < Math.abs(bite.x - mid.x), "acelera até a mordida");
    assert.ok(mid.y < Math.min(c.spot.y, bite.y), "em arco (no ar)");
    const back = at("attack", WOLF_T.land);
    assert.deepEqual([back.x, back.y], [c.spot.x, c.spot.y]);
  });
});

describe("lobo: saída", () => {
  test("foge virado para o fundo à direita e sai do palco antes de o clipe acabar", () => {
    const p = at("exit", 200);
    assert.equal(p.flip, false, "virado para longe do herói");
    const end = at("exit", clipDuration({ name: "exit", frames: LOBO.clips.exit.frames, durations: LOBO.clips.exit.durations, mode: "once" }));
    assert.ok(end.x > c.W + 20, `termina em x ${end.x.toFixed(0)}`);
    assert.ok(end.y < c.spot.y, "indo para o fundo");
  });
});
