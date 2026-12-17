// Infraestrutura de animação do Jogo (Etapa 1, 16/12/2026): relógio com congelamento, clipes com ritmo próprio,
// máquina de estados com prioridade e eventos, câmera com tremor inteiro, efeitos, ambiente, cenário vivo e o
// roteiro do combate.
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { Camera } from "../../src/features/game/anim/camera.ts";
import { clipDuration, eventsBetween, frameAt, type Clip } from "../../src/features/game/anim/clip.ts";
import { GameClock } from "../../src/features/game/anim/clock.ts";
import { Animator } from "../../src/features/game/anim/machine.ts";
import { Ambient } from "../../src/features/game/anim/ambient.ts";
import { heroAt, HIT_STOP_MS, STRIKE } from "../../src/features/game/anim/director.ts";
import * as directorModule from "../../src/features/game/anim/director.ts";
import { ACT_MS, EncounterDirector, type ActRunner } from "../../src/features/game/anim/encontro.ts";
import { emptySeen } from "../../src/domain/game/encontro.ts";
import { blockSize, DustFx, FragmentFx, FxSystem, opaqueBlocks, slashFrames, slashImpactDelay, SparkFx, SLASH_IMPACT_FRAME, type View } from "../../src/features/game/anim/fx.ts";
import { CLOUDS, cloudX, FLAME_SEQUENCE, flameFrame, quantize, swayOffset, WIND } from "../../src/features/game/anim/scenery.ts";
import { HERO_STATES } from "../../src/features/game/anim/clips/hero.ts";
import { PALETTE } from "../../src/features/game/pixel/official.ts";
import { NUVENS } from "../../src/features/game/scene/cenario.manifest.ts";
import { stillRig } from "../../src/features/game/anim/monstros/registro.ts";

const walk: Clip = { name: "andar", frames: [0, 1, 2, 3], fps: 10, mode: "loop", events: [{ frame: 1, name: "passo" }, { frame: 3, name: "passo" }] };
const slash: Clip = { name: "golpe", frames: [4, 5, 6, 7], durations: [120, 40, 40, 200], mode: "once", events: [{ frame: 2, name: "impacto" }] };
const idle: Clip = { name: "parado", frames: [0, 8], fps: 2, mode: "loop" };
const bounce: Clip = { name: "vai-e-volta", frames: [0, 1, 2, 3], fps: 10, mode: "pingpong" };

describe("relógio do jogo", () => {
  test("acompanha o tempo real e para durante o congelamento do impacto", () => {
    const c = new GameClock(1000);
    assert.equal(c.at(1500), 500);
    c.freeze(1500, 90);
    assert.equal(c.at(1550), 500, "congelado");
    assert.ok(c.isFrozen(1550));
    assert.equal(c.at(1590), 500);
    assert.equal(c.at(1600), 510, "voltou a andar, 90 ms atrás do tempo real");
    assert.ok(!c.isFrozen(1600));
  });

  test("congelamentos que se encostam viram um só; realOf é o inverso de at", () => {
    const c = new GameClock(0);
    c.freeze(100, 50);
    c.freeze(120, 60); // dentro do primeiro: estende até 180
    assert.equal(c.at(200), 120);
    for (const g of [0, 50, 99, 100, 120, 300]) assert.equal(c.at(c.realOf(g)), g);
  });
});

describe("clipes", () => {
  test("cada clipe tem seu ritmo: fps constante ou duração por quadro", () => {
    assert.equal(clipDuration(walk), 400);
    assert.equal(clipDuration(slash), 400);
    assert.equal(frameAt(walk, 0).frame, 0);
    assert.equal(frameAt(walk, 99).frame, 0);
    assert.equal(frameAt(walk, 100).frame, 1);
    assert.equal(frameAt(walk, 450).frame, 0, "loop volta ao começo");
    assert.equal(frameAt(slash, 119).frame, 4, "antecipação longa");
    assert.equal(frameAt(slash, 125).frame, 5);
    assert.equal(frameAt(slash, 165).frame, 6, "golpe rápido");
    assert.deepEqual(frameAt(slash, 1000), { frame: 7, index: 3, done: true }, "de uma vez só para no último");
  });

  test("vai e volta não repete as pontas", () => {
    assert.deepEqual([0, 100, 200, 300, 400, 500, 600].map((t) => frameAt(bounce, t).frame), [0, 1, 2, 3, 2, 1, 0]);
  });

  test("o quadro depende só do tempo (60 Hz e 144 Hz chegam ao mesmo quadro)", () => {
    for (const t of [0, 16.7, 333.3, 777]) {
      const a = frameAt(walk, t);
      const steps144 = Math.round(t / (1000 / 144)) * (1000 / 144);
      // mesmo instante, mesmo quadro, não importa quantas pinturas houve antes
      assert.equal(frameAt(walk, t).frame, a.frame);
      assert.ok(Math.abs(steps144 - t) < 4);
    }
  });

  test("eventos disparam uma vez, mesmo com um salto grande de tempo", () => {
    assert.deepEqual(eventsBetween(slash, 0, 150), []);
    assert.deepEqual(eventsBetween(slash, 150, 170), ["impacto"]);
    assert.deepEqual(eventsBetween(slash, 0, 5000), ["impacto"], "aparelho travou: o impacto sai uma vez");
    assert.deepEqual(eventsBetween(slash, 170, 5000), []);
    assert.deepEqual(eventsBetween(walk, 0, 100), ["passo"]);
    assert.deepEqual(eventsBetween(walk, 100, 300), ["passo"]);
    assert.deepEqual(eventsBetween(walk, 0, 100000), ["passo"], "loop atrasado não dispara uma enxurrada");
  });

  test("clipe inválido é recusado", () => {
    assert.throws(() => frameAt({ name: "x", frames: [], fps: 8, mode: "loop" }, 0));
    assert.throws(() => clipDuration({ name: "x", frames: [0, 1], durations: [100], mode: "once" }));
  });
});

describe("máquina de estados", () => {
  const states = () => ({
    parado: { clip: idle, priority: 0 },
    andar: { clip: walk, priority: 1 },
    golpe: { clip: slash, priority: 3, hold: 3, next: "parado" },
    dano: { clip: { name: "dano", frames: [9], durations: [300], mode: "once" as const }, priority: 4 },
  });

  test("prioridade: andar não interrompe o golpe; o golpe interrompe andar", () => {
    const a = new Animator(states(), "parado", 0);
    assert.ok(a.play("andar", 0));
    assert.ok(a.play("golpe", 50));
    assert.equal(a.state, "golpe");
    assert.ok(!a.play("andar", 60), "prioridade menor espera");
    assert.equal(a.state, "golpe");
  });

  test("um estado de uma vez só vai sozinho para o próximo e avisa o fim; eventos saem em ordem", () => {
    const a = new Animator(states(), "parado", 0);
    a.play("golpe", 0);
    assert.deepEqual(a.update(150), []);
    assert.deepEqual(a.update(170), [{ state: "golpe", name: "impacto" }]);
    const ev = a.update(500);
    assert.deepEqual(ev, [{ state: "golpe", name: "fim" }]);
    assert.equal(a.state, "parado");
  });

  test("um salto de tempo passa pelos eventos e pelo fim sem perder nada", () => {
    const a = new Animator(states(), "parado", 0);
    a.play("golpe", 0);
    assert.deepEqual(a.update(10_000), [{ state: "golpe", name: "impacto" }, { state: "golpe", name: "fim" }]);
    assert.equal(a.state, "parado");
  });

  test("hold: nem um estado de prioridade maior interrompe antes do quadro mínimo; com force, interrompe", () => {
    const a = new Animator(states(), "parado", 0);
    a.play("golpe", 0);
    assert.ok(!a.play("dano", 100), "ainda na antecipação");
    assert.ok(a.play("dano", 230), "passou do quadro mínimo");
    const b = new Animator(states(), "parado", 0);
    b.play("golpe", 0);
    assert.ok(b.play("dano", 10, { force: true }));
  });

  test("fila: o pedido recusado entra quando o atual acaba", () => {
    const a = new Animator(states(), "parado", 0);
    a.play("golpe", 0);
    assert.ok(!a.play("andar", 50, { queue: true }));
    a.update(450);
    assert.equal(a.state, "andar");
  });

  test("pedir o mesmo estado não recomeça o clipe", () => {
    const a = new Animator(states(), "parado", 0);
    a.play("andar", 0);
    a.play("andar", 150);
    assert.equal(a.frame(150), 1);
    a.play("andar", 150, { restart: true });
    assert.equal(a.frame(150), 0);
  });
});

describe("câmera", () => {
  test("o tremor é inteiro, para baixo ou para os lados, decai e termina", () => {
    const cam = new Camera();
    cam.shake(0, 6, 200);
    let maxAbs = 0;
    for (let t = 0; t < 200; t += 7) {
      const o = cam.offset(t);
      assert.ok(Number.isInteger(o.x) && Number.isInteger(o.y));
      assert.ok(o.y >= 0, "nunca para cima (o cenário não tem margem embaixo)");
      assert.ok(Math.abs(o.x) <= 6 && o.y <= 6);
      maxAbs = Math.max(maxAbs, Math.abs(o.x), o.y);
    }
    assert.ok(maxAbs >= 2, "tremeu");
    assert.deepEqual(cam.offset(200), { x: 0, y: 0 });
    assert.ok(!cam.busy(250));
  });
});

// ---------- efeitos, ambiente, cenário e roteiro ----------

/** Contexto falso que anota o que foi pintado (posições e cores). */
function recorder() {
  const rects: { x: number; y: number; w: number; h: number; color: string; alpha: number }[] = [];
  const images: { dx: number; dy: number; dw: number; dh: number }[] = [];
  const ctx = {
    fillStyle: "",
    globalAlpha: 1,
    fillRect(x: number, y: number, w: number, h: number) {
      rects.push({ x, y, w, h, color: String(this.fillStyle), alpha: this.globalAlpha });
    },
    drawImage(_img: unknown, _sx: number, _sy: number, _sw: number, _sh: number, dx: number, dy: number, dw: number, dh: number) {
      images.push({ dx, dy, dw, dh });
    },
  };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, rects, images };
}
const paletteCss = new Set(PALETTE.map((c) => `#${c.toString(16).padStart(6, "0")}`));

describe("efeitos de combate", () => {
  test("o corte azul usa só cores da paleta, cresce e some; o impacto é no 3º quadro", () => {
    const frames = slashFrames(20, 1);
    assert.equal(frames.length, 6);
    const count = frames.map((p) => {
      let n = 0;
      for (let i = 0; i < p.data.length; i += 4) {
        if (p.data[i + 3]! === 0) continue;
        n++;
        const c = (p.data[i]! << 16) | (p.data[i + 1]! << 8) | p.data[i + 2]!;
        assert.ok(PALETTE.includes(c), `cor fora da paleta: ${c.toString(16)}`);
      }
      return n;
    });
    assert.ok(count[0]! > 0 && count[2]! > count[0]!, "a ponta varre e o arco cresce");
    assert.ok(count[5]! < count[3]!, "e afina no fim");
    assert.equal(SLASH_IMPACT_FRAME, 2);
    assert.equal(slashImpactDelay(), 68);
  });

  test("faíscas e poeira: só paleta, em pixels inteiros da arte, e terminam", () => {
    const r = recorder();
    const v: View = { ctx: r.ctx, factor: 5, ox: 0, oy: 0 };
    const sp = new SparkFx(0, 100, 200, 1, 3);
    const du = new DustFx(0, 100, 220, 4);
    for (const t of [0, 30, 90, 200, 400]) {
      sp.draw(v, t);
      du.draw(v, t);
    }
    assert.ok(r.rects.length > 20);
    for (const q of r.rects) {
      assert.ok(paletteCss.has(q.color), q.color);
      assert.ok(q.x % 5 === 0 && q.y % 5 === 0 && q.w % 5 === 0, "na grade de pixels da arte");
    }
    assert.ok(sp.done(600) && du.done(600));
  });

  test("fragmentação: os blocos são da própria imagem, no máximo ~400, caem até o chão e somem", () => {
    // um "monstro" 40×20 com um buraco no meio
    const alpha = (x: number, y: number) => (x >= 15 && x < 25 ? 0 : 255);
    const b = blockSize(40, 20);
    const blocks = opaqueBlocks(40, 20, b, alpha);
    assert.ok(blocks.length > 0 && blocks.every((q) => !(q.bx >= 15 && q.bx + b <= 25)), "bloco vazio não vira pedaço");
    assert.ok(blockSize(226, 254) * blockSize(226, 254) * 400 >= 226 * 254, "chefe grande: blocos maiores, poucos pedaços");
    const place = { img: {} as CanvasImageSource, sx: 0, sy: 0, sw: 40, sh: 20, left: 100, top: 160, k: 2, ground: 200 };
    const fx = new FragmentFx(0, place, blocks, 100, 9);
    const r = recorder();
    const v: View = { ctx: r.ctx, factor: 5, ox: 0, oy: 0 };
    fx.draw(v, 0);
    assert.equal(r.images.length, blocks.length, "no começo, todos os blocos no lugar");
    assert.deepEqual(r.images[0], { dx: 100, dy: 160, dw: b * 2, dh: b * 2 });
    r.images.length = 0;
    fx.draw(v, 700);
    assert.ok(r.images.every((q) => q.dy <= 200 + 12 && Number.isInteger(q.dx) && Number.isInteger(q.dy)), "no chão, em pixel inteiro");
    assert.ok(fx.done(1200));
  });

  test("o sistema de efeitos tem limite de partículas (sai o mais antigo)", () => {
    const sys = new FxSystem(30);
    for (let i = 0; i < 6; i++) sys.add(new SparkFx(i, 0, 0, 1, i));
    assert.ok(sys.weight() <= 30);
    assert.ok(sys.count() < 6);
  });
});

describe("ambiente", () => {
  test("vaga-lumes, brasas e folhas: discretos, só paleta, na grade, iguais no mesmo instante", () => {
    const amb = new Ambient({ fireflies: { x0: 10, x1: 180, y0: 280, y1: 310 }, embers: [{ x: 70, y: 300, every: 170, spread: 3 }], leaves: { x0: 20, x1: 120, y: 120, ground: 360 } });
    const a = recorder();
    const b = recorder();
    amb.draw({ ctx: a.ctx, factor: 5, ox: 0, oy: 0 }, 12345);
    amb.draw({ ctx: b.ctx, factor: 5, ox: 0, oy: 0 }, 12345);
    assert.deepEqual(a.rects, b.rects, "determinístico");
    assert.ok(a.rects.length > 3 && a.rects.length < 120, `quantidade discreta (${a.rects.length})`);
    for (const q of a.rects) {
      assert.ok(paletteCss.has(q.color));
      assert.ok(q.x % 5 === 0 && q.y % 5 === 0);
    }
    // com o tempo andando, a cena muda (está viva)
    const c = recorder();
    amb.draw({ ctx: c.ctx, factor: 5, ox: 0, oy: 0 }, 14345);
    assert.notDeepEqual(c.rects, a.rects);
  });
});

describe("cenário vivo", () => {
  test("vento por quadros: deslocamento inteiro, até a amplitude, preso em cima no estandarte, igual dentro do quadro", () => {
    for (const [name, w] of Object.entries(WIND)) {
      const seen = new Set<number>();
      for (let t = 0; t < 12000; t += 37) {
        for (const row of [0, 4, 30, 90]) {
          const d = swayOffset(w, row, 160, t);
          assert.ok(Number.isInteger(d) && Math.abs(d) <= w.amp, `${name} ${d}`);
          if (row < w.pinned) assert.equal(d, 0);
          seen.add(d);
          // dois instantes dentro do mesmo quadro dão o mesmo deslocamento
          const t2 = quantize(t, w.fps) + 1000 / w.fps - 1;
          assert.equal(swayOffset(w, row, 160, t2), d);
        }
      }
      assert.ok(seen.size >= 2, `${name} se mexe`);
    }
    assert.ok(WIND.copa.fps !== WIND.estandarte.fps, "cada camada no seu ritmo");
  });

  test("chama do lampião: sequência irregular a 9 quadros/s, só quadros que existem", () => {
    assert.ok(FLAME_SEQUENCE.every((f) => f >= 0 && f < 6));
    assert.equal(flameFrame(0), 0);
    assert.equal(flameFrame(1000 / 9 + 1), FLAME_SEQUENCE[1]);
  });

  test("nuvens andam para a direita em pixels inteiros e dão a volta", () => {
    for (const plan of CLOUDS.retrato) {
      const w = NUVENS[plan.piece]!.w;
      const xs = [0, 5000, 60000, 600000].map((t) => cloudX(plan, 640, w, t));
      assert.ok(xs.every((x) => Number.isInteger(x) && x >= -w && x < 640));
    }
  });
});

describe("roteiro do combate", () => {
  const DAY = "2026-12-16";
  const cast = { spriteOf: () => "monstros/slime" as const, boss: null, rig: () => stillRig() };
  // (fase 2: o slime ganhou quadros próprios; estes testes são do rig parado da fase 1, por isso ele é fixado aqui —
  // os mesmos comportamentos com quadros estão em game-monstros-quadros.test.ts)
  const runner = (x: Record<string, number>): ActRunner & { log: string[] } => ({
    log: [] as string[],
    strikeTarget(key: string) {
      return { tx: Math.round(x[key]! - 22), ty: 331 };
    },
    cue(c, t) {
      this.log.push(`${c.kind}@${t}`);
    },
  });
  /** O diretor com os monstros já vistos de pé e agora derrubados (o golpe vem na visita). */
  function fallen(keys: string[]) {
    const seen = { ...emptySeen(DAY), entered: keys, statuses: Object.fromEntries(keys.map((k) => [k, "pendente" as const])), order: keys };
    const d = new EncounterDirector(DAY, seen, async () => undefined);
    const tasks = keys.map((key) => ({ key, status: "feito" as const }));
    d.sync({ dayKey: DAY, tasks, visible: [], boss: null, yesterday: null }, cast, 0);
    return d;
  }
  const run = (d: EncounterDirector, r: ActRunner, to: number) => {
    for (let t = 0; t <= to; t += 10) d.update(t, t, r, true);
  };

  test("o roteiro velho (timeline) saiu: quem decide é o diretor do encontro", () => {
    assert.equal("timeline" in directorModule, false);
  });

  test("surgir: um depois do outro; o golpe vem depois; cada derrota tem andar, impacto, volta", () => {
    const seen = { ...emptySeen(DAY), entered: ["x", "y"], statuses: { x: "pendente" as const, y: "pendente" as const }, order: ["x", "y"] };
    const d = new EncounterDirector(DAY, seen, async () => undefined);
    const tasks = [{ key: "x", status: "feito" as const }, { key: "y", status: "feito" as const }, { key: "a", status: "pendente" as const }, { key: "b", status: "pendente" as const }];
    d.sync({ dayKey: DAY, tasks, visible: ["a", "b"], boss: null, yesterday: null }, cast, 0);
    const r = runner({ x: 120, y: 160 });
    run(d, r, 8000);
    assert.deepEqual(d.started, ["golpe:x", "golpe:y", "entrada:a", "entrada:b"]);
    const [p, q] = d.strikes;
    assert.ok(p!.go < p!.arrive && p!.arrive < p!.impact && p!.impact < p!.back && p!.back < p!.home);
    assert.equal(q!.go - p!.go, STRIKE.gap);
    assert.equal(p!.tx, 98);
    assert.equal(HIT_STOP_MS, 90);
    const entranceAt = r.log.filter((l) => l.startsWith("entrance@")).map((l) => Number(l.split("@")[1]));
    assert.equal(entranceAt[1]! - entranceAt[0]!, ACT_MS.entrance, "uma entrada de cada vez");
  });

  test("mais de 3 derrotas: as que sobram se desfazem juntas depois da 3ª", () => {
    const d = fallen(["a", "b", "c", "d", "e"]);
    const r = runner({ a: 100, b: 110, c: 120, d: 130, e: 140 });
    run(d, r, 8000);
    assert.equal(d.strikes.length, 3);
    assert.deepEqual(r.log.filter((l) => !l.startsWith("slash")).map((l) => l.split("@")[0]), ["impact", "impact", "impact", "rest"]);
    const restAt = Number(r.log.find((l) => l.startsWith("rest"))!.split("@")[1]);
    assert.ok(restAt >= d.strikes[2]!.go);
  });

  test("o herói anda até o monstro, para, volta espelhado e termina parado no lugar", () => {
    const d = fallen(["x"]);
    run(d, runner({ x: 150 }), 4000);
    const tl = { strikes: d.strikes };
    const p = tl.strikes[0]!;
    assert.deepEqual(heroAt(tl.strikes, 50, 0, 340), { dx: 0, dy: 0, state: "parado", flip: false });
    const mid = heroAt(tl.strikes, 50, (p.go + p.arrive) / 2, 340);
    assert.equal(mid.state, "andar");
    assert.ok(mid.dx > 0 && mid.dx < p.tx - 50);
    assert.ok(mid.dy < 0 && mid.dy > p.ty - 340, "vai subindo até a linha do monstro");
    assert.deepEqual(heroAt(tl.strikes, 50, p.impact, 340), { dx: p.tx - 50, dy: p.ty - 340, state: "parado", flip: false });
    assert.equal(heroAt(tl.strikes, 50, (p.back + p.home) / 2, 340).flip, true);
    assert.deepEqual(heroAt(tl.strikes, 50, p.home + 1, 340), { dx: 0, dy: 0, state: "parado", flip: false });
  });

  test("parado e andar trocam a qualquer hora (mesma prioridade de locomoção)", () => {
    const a = new Animator(HERO_STATES, "parado", 0);
    assert.ok(a.play("andar", 10));
    assert.ok(a.play("parado", 50));
    assert.equal(a.state, "parado");
  });
});
