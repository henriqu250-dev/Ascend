// Os ambientes (RPG, Etapa 5; docs/rpg-etapa5.md): onde é a luta, a arte de cada um e a câmera.
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Lens, lensView } from "../../src/features/game/anim/camera.ts";
import { AMBIENTES, available, battleOf, type AmbienteId } from "../../src/features/game/cenarios/ambientes.ts";
import { fieldFor } from "../../src/features/game/combate/disposicao.ts";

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
