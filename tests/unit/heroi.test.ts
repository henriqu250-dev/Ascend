// O herói (RPG, Etapa 4; docs/rpg-etapa4.md): estados, prioridades, passagens, passada e caminho na vila.
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { emptySeen, planVisit, type VisitInput } from "../../src/domain/game/encontro.ts";
import { NPC_IDS } from "../../src/domain/game/missoes.ts";
import { ACT_MS, EncounterDirector, type ActRunner, type Cue } from "../../src/features/game/anim/encontro.ts";
import { COMBO_GAP, STRIKE } from "../../src/features/game/anim/golpe.ts";
import { deform, type BodyId } from "../../src/features/game/combate/corpos.ts";
import { creatureRig, HERO } from "../../src/features/game/combate/elenco.ts";
import { ATTACK, CHEER_MS, FALL_MS, Hero, HERO_ACTS, HURT_MS, type HeroAct, type HeroPose } from "../../src/features/game/heroi/estados.ts";
import { along, blocked, lengthOf, overlap, restNear, route, standBy } from "../../src/features/game/vila/caminho.ts";
import { SPOTS, type Standing } from "../../src/features/game/vila/lugares.ts";

const ACTS = Object.keys(HERO_ACTS) as HeroAct[];
/** Onde fica um ponto do corpo na tela, em alturas do herói. */
const at = (p: HeroPose, id: BodyId, x: number, y: number) => {
  const q = deform(id, x, y, p.motion);
  return { x: p.dx + (p.flip ? -q.x : q.x), y: p.up + q.y };
};

describe("estados", () => {
  test("um só por vez, e o mais importante manda", () => {
    const h = new Hero("direita", 0);
    assert.ok(h.play("correr", 0) && h.play("preparar", 100) && h.play("atacar", 200));
    assert.equal(h.play("correr", 220), false, "o golpe não para no meio");
    assert.equal(h.play("vitoria", 220), false);
    assert.ok(h.play("dano", 300), "o dano corta o golpe depois do acerto");
    assert.equal(h.play("atacar", 320), false);
    assert.ok(h.play("derrota", 330), "a queda corta tudo");
    for (const act of ACTS) if (act !== "derrota") assert.equal(h.play(act, 400), false, act);
    assert.equal(h.act, "derrota");
  });

  test("cada um termina no seu tempo e volta ao certo; o golpe avisa o acerto uma vez", () => {
    for (const [act, ms, then] of [["atacar", ATTACK.strike + ATTACK.follow, "parado"], ["dano", HURT_MS, "parado"], ["vitoria", CHEER_MS, "parado"], ["derrota", FALL_MS, "parado"], ["concordar", 760, "conversar"], ["recusar", 820, "conversar"]] as const) {
      const h = new Hero("direita", 0);
      h.play(act, 0);
      const events: string[] = [];
      for (let t = 0; t < ms - 1; t += 16) events.push(...h.update(t, 0, 0, 100));
      assert.equal(h.act, act);
      events.push(...h.update(ms + 1, 0, 0, 100));
      assert.equal(h.act, then, act);
      assert.deepEqual(events, act === "atacar" ? ["golpe", "fim"] : act === "derrota" ? ["caiu", "fim"] : ["fim"]);
    }
    // o golpe inteiro cabe entre um acerto e o próximo, e antes de voltar
    assert.ok(ATTACK.strike + ATTACK.follow <= COMBO_GAP && ATTACK.follow <= STRIKE.after);
  });

  test("a passagem não salta: nenhuma parte do corpo pula de um quadro para o outro", () => {
    const smooth = ACTS.filter((a) => a !== "atacar" && a !== "dano" && a !== "derrota");
    for (const from of smooth)
      for (const to of smooth) {
        const h = new Hero("direita", 0);
        h.play(from, 0);
        let x = 0;
        let last: HeroPose | null = null;
        for (let t = 0; t < 900; t += 8) {
          if (t === 400) h.play(to, t, { force: true });
          if (h.act === "andar" || h.act === "correr") x += 8 * (h.act === "andar" ? 0.0012 : 0.0028);
          h.update(t, x, 0, 1);
          const p = h.pose(t);
          if (last && p.art === last.art)
            for (const [px, py] of [[0, 0.9], [0, 0.4]] as const) {
              const a = at(last, p.art, px, py);
              const b = at(p, p.art, px, py);
              assert.ok(Math.hypot(a.x - b.x, a.y - b.y) < 0.08, `${from} → ${to} em ${t} ms: ${Math.hypot(a.x - b.x, a.y - b.y).toFixed(3)}`);
            }
          last = p;
        }
      }
  });

  test("virar troca o desenho no meio da volta, quando ele está mais estreito", () => {
    const h = new Hero("direita", 0);
    h.look("esquerda", 1000);
    const widths = [];
    for (let t = 1000; t <= 1160; t += 5) {
      const p = h.pose(t);
      widths.push({ flip: p.flip, w: p.motion.turn! });
    }
    const swap = widths.findIndex((v) => v.flip);
    assert.ok(swap > 0 && widths[swap]!.w <= 0.4);
    assert.equal(widths[0]!.w, 1);
    assert.equal(widths.at(-1)!.w, 1);
  });
});

describe("passada", () => {
  test("o passo sai do chão andado: parado não mexe as pernas, e a velocidade não muda o número de passos", () => {
    const steps = (speed: number, act: "andar" | "correr") => {
      const h = new Hero("direita", 0);
      h.play(act, 0);
      let n = 0;
      for (let x = 0, t = 0; x <= 6; x += speed * 10, t += 10) n += h.update(t, x, 0, 1).filter((e) => e === "passo").length;
      return n;
    };
    assert.equal(steps(0.001, "andar"), steps(0.002, "andar"));
    assert.ok(steps(0.001, "andar") > steps(0.001, "correr"));
    const still = new Hero("direita", 0);
    still.play("andar", 0);
    for (let t = 0; t < 2000; t += 10) assert.deepEqual(still.update(t, 5, 5, 1), []);
  });

  test("um pé sempre está no chão ao andar, e nenhum afunda", () => {
    const h = new Hero("direita", 0);
    h.play("andar", 0);
    for (let t = 0, x = 0; t < 2000; t += 20, x += 0.02) {
      h.update(t, x, 0, 1);
      if (t < 300) continue;
      const p = h.pose(t);
      const soles = (["heroi-lado#perto", "heroi-lado#longe"] as const).map((id) => Math.min(...[-0.06, 0, 0.05].map((sx) => at(p, id, sx + (id === "heroi-lado#longe" ? 0.05 : 0), 0.005).y)));
      assert.ok(Math.min(...soles) < 0.035 && Math.min(...soles) > -0.045, `${t}: ${soles.map((s) => s.toFixed(3))}`);
    }
  });

  test("sem movimento, cada peça fica exatamente onde está no desenho oficial", () => {
    for (const id of ["heroi-lado#longe", "heroi-lado#perto", "heroi-lado#braco", "heroi-frente#bracos"] as const)
      for (const [x, y] of [[-0.1, 0.1], [0.05, 0.3], [0, 0]] as const) {
        const p = deform(id, x, y, { t: 0 });
        assert.ok(Math.hypot(p.x - x, p.y - y) < 0.004, id);
      }
    assert.deepEqual(HERO.costas, { file: "heroi-costas", w: 117, h: 220 });
  });
});

describe("a queda", () => {
  const D = "2026-12-15";
  const input = (fell: boolean, loss: number): VisitInput => ({ dayKey: D, tasks: [], visible: [], boss: null, yesterday: { missed: ["a"], loss, fell } });
  test("só quando a vida zerou, depois da cobrança, uma vez; a cobrança comum continua igual", () => {
    assert.deepEqual(planVisit(emptySeen(D), input(false, 10)), [{ id: "cobranca", kind: "charge", keys: ["a"], amount: 10 }]);
    assert.deepEqual(planVisit(emptySeen(D), input(false, 0)), []);
    assert.equal(planVisit(emptySeen(D), input(true, 0)).length, 1, "com a barra de XP vazia a queda também aparece");
    const cues: (Cue & { at: number })[] = [];
    const runner: ActRunner = { strikeTarget: () => null, cue: (c, t) => void cues.push({ ...c, at: t }) };
    const d = new EncounterDirector(D, emptySeen(D), async () => undefined);
    const cast = { spriteOf: () => "goblin-clava", boss: null, chargeSprite: () => "goblin-clava", rig: () => creatureRig("goblin-clava") };
    d.sync(input(true, 10), cast, 0);
    for (let now = 0; now <= 9000; now += 10) d.update(d.clockAt(now), now, runner, true);
    const kinds = cues.filter((c) => c.kind !== "frame").map((c) => c.kind);
    assert.deepEqual(kinds, ["chargeHit", "fall"]);
    assert.ok(cues.at(-1)!.at + FALL_MS > ACT_MS.charge);
    d.sync(input(true, 10), cast, 9000);
    assert.equal(d.presenting, false);
  });
});

describe("na vila", () => {
  const everyone = NPC_IDS.flatMap((npc) => SPOTS.map((_, spot): Standing => ({ npc, spot })));
  test("há lugar livre ao lado de qualquer morador, em qualquer ponto, sem cobri-lo", () => {
    for (const who of everyone) {
      const p = standBy(who, [who], { x: 890, y: 905 });
      assert.ok(!blocked(p), `${who.npc} em ${who.spot}: ${JSON.stringify(p)}`);
      assert.equal(overlap(p, who), 0);
      assert.ok(Math.abs(p.x - SPOTS[who.spot]!.x) < 175, "perto o bastante para conversar");
    }
  });

  test("o caminho nunca atravessa o chafariz, de qualquer lugar a qualquer lugar", () => {
    const stops = [...everyone.filter((w) => w.npc === "guerreira").map((w) => standBy(w, [w], { x: 890, y: 905 })), restNear(null, []), restNear(everyone[0]!, [])];
    for (const a of stops)
      for (const b of stops) {
        const path = route(a, b);
        const n = lengthOf(path);
        for (let d = 0; d <= n; d += 10) assert.ok(!blocked(along(path, d)), `${JSON.stringify([a, b])} em ${d}`);
        const end = along(path, n);
        assert.ok(Math.hypot(end.x - b.x, end.y - b.y) < 0.01);
        assert.ok(n < 1700);
      }
  });

  test("com três na praça, quase sempre ele espera sem tapar ninguém", () => {
    for (let a = 0; a < 10; a++)
      for (let b = 0; b < a; b++)
        for (let c = 0; c < b; c++) {
          const here: Standing[] = [{ npc: "mago", spot: a }, { npc: "ferreiro", spot: b }, { npc: "guerreira", spot: c }];
          const p = restNear(here[0]!, here);
          assert.ok(here.every((r) => overlap(p, r) < 25), JSON.stringify([a, b, c, p]));
        }
  });
});
