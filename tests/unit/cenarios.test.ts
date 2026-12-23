// Os ambientes (RPG, Etapa 5; docs/rpg-etapa5.md): onde é a luta, a arte de cada um e a câmera.
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Lens, lensView } from "../../src/features/game/anim/camera.ts";
import { AMBIENTES, available, battleOf, type AmbienteId } from "../../src/features/game/cenarios/ambientes.ts";
import { waveAt } from "../../src/features/game/combate/cena.ts";
import { fieldFor, petHeight, placed, sizeOf } from "../../src/features/game/combate/disposicao.ts";
import { CREATURES, type CreatureId } from "../../src/features/game/combate/elenco.ts";
import { PRANCHA } from "../../src/features/game/itens-arte/prancha.manifest.ts";

const VIEWS = [[320, 504], [390, 779], [740, 296], [820, 1115], [1135, 768], [1690, 1080]] as const;

describe("onde acontece", () => {
  test("chefe na Arena, dia de treino na Masmorra, os outros na Floresta", () => {
    assert.equal(battleOf({ boss: true, training: true }), "arena");
    assert.equal(battleOf({ boss: false, training: true }), "masmorra");
    assert.equal(battleOf({ boss: false, training: false }), "floresta");
  });

  test("sem a arte do lugar, a luta é na Floresta; com ela, no lugar certo, sem mudar mais nada", () => {
    for (const id of ["arena", "masmorra", "floresta"] as const) {
      assert.equal(available(id), AMBIENTES[id].art ? id : "floresta");
      assert.equal(available(id, { ...AMBIENTES, [id]: { ...AMBIENTES[id], art: { file: "x.png", front: null, w: 1672, h: 941 } } }), id);
    }
  });

  test("toda arte registrada existe com as medidas ditas, e o primeiro plano tem as mesmas", () => {
    for (const id of Object.keys(AMBIENTES) as AmbienteId[]) {
      const { art, floor } = AMBIENTES[id];
      assert.ok(floor.top < floor.bottom && floor.bottom < 1);
      for (const file of art ? [art.file, art.front].filter((f) => f !== null) : []) {
        const b = readFileSync(new URL(`../../public/${file}`, import.meta.url));
        assert.deepEqual([b.readUInt32BE(16), b.readUInt32BE(20)], [art!.w, art!.h], file);
      }
    }
  });

  test("os quatro ambientes têm arte própria, e ninguém pisa na parede", () => {
    assert.equal(new Set(Object.values(AMBIENTES).map((a) => a.art!.file)).size, 4);
    for (const id of ["masmorra", "arena"] as const) {
      const { art, floor } = AMBIENTES[id];
      // onde a parede encontra o chão, medido na arte
      const wall = id === "masmorra" ? 355 / 469 : 335 / 469;
      for (const [W, H] of VIEWS) {
        // presa pelo chão: numa tela mais larga que a arte, a parede desce
        const drawn = Math.max(H, (W / art!.w) * art!.h);
        const line = H - drawn * (1 - wall);
        const f = fieldFor(W, H, floor);
        for (const s of [f.hero, f.boss, ...f.slots, ...f.slotsWithBoss]) assert.ok(s.y >= line && s.y <= H * 0.97, `${id} em ${W}×${H}: ${s.y} (parede até ${line.toFixed(0)})`);
      }
    }
  });

  test("o mercador está sempre à vista: inteiro na tela, no chão, com nenhum inimigo nem chefe na frente dele", () => {
    for (const [id, env] of Object.entries(AMBIENTES))
      for (const [W, H] of VIEWS) {
        const f = fieldFor(W, H, env.floor);
        const m = f.merchant;
        const half = (m.h * PRANCHA.mercador.w) / PRANCHA.mercador.h / 2;
        // com o braço aberto no aceno ele passa um pouco mais para a esquerda
        assert.ok(m.x - half * 1.25 >= 0 && m.x + half <= W && m.y - m.h > 0, `${id} ${W}×${H}`);
        assert.ok(m.y >= env.floor.top * H - 1, `${id} ${W}×${H}: no chão`);
        assert.ok(f.stall.x > m.x + half, "a barraca fica ao lado");
        for (const c of Object.keys(CREATURES) as CreatureId[])
          for (const spot of CREATURES[c].tall > 1 ? [f.boss] : [...f.slots, ...f.slotsWithBoss]) {
            const s = sizeOf(c, f);
            const p = placed(spot, s.w, f);
            const wide = Math.max(0, Math.min(p.x + s.w / 2, m.x + half) - Math.max(p.x - s.w / 2, m.x - half));
            const tall = Math.max(0, Math.min(p.y - s.hover, m.y) - Math.max(p.y - s.hover - s.h, m.y - m.h));
            assert.ok((wide * tall) / (half * 2 * m.h) <= 0.15, `${id} ${W}×${H}: ${c} cobre ${((100 * wide * tall) / (half * 2 * m.h)).toFixed(0)}% do mercador`);
          }
      }
  });

  test("o companheiro fica no chão, acima do cartão da Vila e longe dos inimigos", () => {
    for (const env of Object.values(AMBIENTES))
      for (const [W, H] of VIEWS) {
        const f = fieldFor(W, H, env.floor);
        assert.ok(f.pet.y >= f.hero.y - H * 0.04 && f.pet.y <= H * 0.97 && (H <= 420 || f.pet.y <= H - 72), `${W}×${H}`);
        for (const id of Object.keys(PRANCHA.pets) as (keyof typeof PRANCHA.pets)[]) {
          const w = (petHeight(id, f) * PRANCHA.pets[id].w) / PRANCHA.pets[id].h;
          const right = Math.max(w / 2 + 6, f.pet.x) + w / 2;
          for (const spot of [f.boss, ...f.slots, ...f.slotsWithBoss]) assert.ok(right <= spot.x, `${id} em ${W}×${H}`);
        }
      }
  });

  test("o aceno: de tempos em tempos, com o braço subindo, balançando e descendo", () => {
    const at = Array.from({ length: 1300 }, (_, i) => waveAt(i * 10));
    assert.ok(at.some((w) => w.wave === 1 && Math.abs(w.sway) > 0.9) && at.some((w) => w.wave > 0 && w.wave < 1));
    assert.ok(at.filter((w) => w.wave === 0).length > at.length / 2, "na maior parte do tempo ele só respira");
    for (let i = 1; i < at.length; i++) assert.ok(Math.abs(at[i]!.wave - at[i - 1]!.wave) < 0.1, "sem saltos");
  });

  test("os lugares seguem o chão de cada arte", () => {
    for (const [W, H] of VIEWS) {
      const floor = { top: 0.5, bottom: 0.8 };
      const f = fieldFor(W, H, floor);
      for (const s of [f.hero, f.boss, ...f.slots, ...f.slotsWithBoss]) assert.ok(s.y >= floor.top * H - 1 && s.y <= floor.bottom * H + 1);
    }
  });
});

describe("a câmera", () => {
  test("nunca mostra a borda do palco, em nenhum ponto nem tela", () => {
    for (const [W, H] of VIEWS)
      for (const z of [1, 1.1, 1.25])
        for (const x of [0, W * 0.2, W / 2, W])
          for (const y of [0, H * 0.7, H])
            for (const depth of [1, 1.6]) {
              const v = lensView({ x, y, z }, W, H, depth);
              assert.ok(v.x <= 0 && v.y <= 0 && v.x + W * v.z >= W - 1e-6 && v.y + H * v.z >= H - 1e-6);
            }
    assert.deepEqual(lensView({ x: 50, y: 50, z: 1 }, 390, 780), { x: 0, y: 0, z: 1 });
  });

  test("aproxima, fica, volta sozinha ao palco inteiro, e um pedido novo não corta", () => {
    const l = new Lens();
    assert.equal(l.at(0).z, 1);
    l.aim(100, { x: 200, y: 500, z: 1.2 }, { into: 300, hold: 400, out: 300 });
    assert.equal(l.at(100).z, 1);
    assert.equal(l.at(500).z, 1.2);
    l.aim(600, { x: 60, y: 500, z: 1.15 }, { into: 300, hold: 100, out: 300 });
    let last = lensView(l.at(600), 390, 780);
    for (let t = 616; t < 1500; t += 16) {
      const v = lensView(l.at(t), 390, 780);
      assert.ok(Math.abs(v.x - last.x) < 14 && Math.abs(v.z - last.z) < 0.03, `corte em ${t}`);
      last = v;
    }
    assert.equal(l.busy(1300), false);
    assert.equal(l.at(1300).z, 1);
    l.open(2000, { x: 195, y: 600, z: 1.14 }, 900);
    assert.equal(l.at(2000).z, 1.14);
    l.reset();
    assert.equal(l.at(2100).z, 1);
  });
});
