// Giro das demonstrações (12/12/2026, pedido das 18:56): arrastar gira o boneco junto com o dedo, um
// toque curto não gira, soltar no meio do movimento deixa um embalo que vai parando, e os botões e as
// setas levam até o ângulo numa passagem suave, pelo caminho mais curto. Com "reduzir movimento",
// tudo é instantâneo e sem embalo.
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { DEG_PER_PX, NUDGE_DEG, TAP_PX, Turntable } from "../../src/features/training/library/turntable.ts";

/** Avança o tempo em passos de 1/60 s até `ms`, como os quadros do navegador. */
function run(t: Turntable, from: number, ms: number): number {
  let now = from;
  while (now < from + ms) {
    now += 1000 / 60;
    t.step(now, 1 / 60);
  }
  return now;
}

describe("Giro das demonstrações", () => {
  test("arrastar gira junto com o dedo; para a direita, o boneco vira para a direita (a câmera vai para a esquerda)", () => {
    const t = new Turntable({ yaw: 90, pitch: 10 });
    t.grab(1, 100, 0);
    assert.equal(t.drag(1, 150, 16), true);
    assert.equal(t.camera.yaw, 90 - 50 * DEG_PER_PX);
    assert.equal(t.camera.pitch, 10, "o arraste não muda a altura da câmera");
    assert.equal(t.drag(2, 300, 20), false, "outro dedo não mexe");
  });

  test("um toque curto não gira", () => {
    const t = new Turntable({ yaw: 0, pitch: 20 });
    t.grab(1, 100, 0);
    assert.equal(t.drag(1, 100 + TAP_PX - 1, 30), false);
    t.release(1, 40);
    run(t, 40, 500);
    assert.equal(t.camera.yaw, 0);
  });

  test("soltar ainda em movimento deixa um embalo que vai parando; soltar parado, não", () => {
    const t = new Turntable({ yaw: 0, pitch: 20 });
    t.grab(1, 0, 0);
    for (let i = 1; i <= 10; i++) t.drag(1, i * 10, i * 16);
    const yaw = t.camera.yaw;
    t.release(1, 165);
    let now = run(t, 165, 200);
    const early = t.camera.yaw;
    assert.ok(early < yaw - 5, `continua girando no mesmo sentido: ${yaw} → ${early}`);
    now = run(t, now, 3000);
    const settled = t.camera.yaw;
    run(t, now, 500);
    assert.equal(t.camera.yaw, settled, "o embalo para");

    const still = new Turntable({ yaw: 0, pitch: 20 });
    still.grab(1, 0, 0);
    still.drag(1, 80, 16);
    still.release(1, 400);
    run(still, 400, 500);
    assert.equal(still.camera.yaw, -80 * DEG_PER_PX, "parado ao soltar: sem embalo");
  });

  test("os botões levam até o ângulo numa passagem suave, pelo caminho mais curto", () => {
    const t = new Turntable({ yaw: 350, pitch: 10 });
    t.aim({ yaw: 20, pitch: 30 }, 0);
    t.step(100, 0.1);
    assert.ok(t.camera.yaw > 350 && t.camera.yaw < 380, `no meio do caminho: ${t.camera.yaw}`);
    run(t, 100, 600);
    assert.equal(t.camera.yaw, 380, "30 graus para a frente, não 330 para trás");
    assert.equal(t.camera.pitch, 30);
  });

  test("as setas giram 30 graus por vez, somando quando apertadas seguidas", () => {
    const t = new Turntable({ yaw: 0, pitch: 10 });
    t.nudge(1, 0);
    t.nudge(1, 10);
    run(t, 10, 700);
    assert.equal(t.camera.yaw, -2 * NUDGE_DEG);
    t.nudge(-1, 800);
    run(t, 800, 700);
    assert.equal(t.camera.yaw, -NUDGE_DEG);
  });

  test("arrastar interrompe a passagem e o embalo", () => {
    const t = new Turntable({ yaw: 0, pitch: 10 });
    t.aim({ yaw: 90, pitch: 10 }, 0);
    t.step(100, 0.1);
    t.grab(1, 0, 100);
    t.drag(1, 20, 116);
    const yaw = t.camera.yaw;
    run(t, 116, 300);
    assert.equal(t.camera.yaw, yaw, "segurando, a câmera fica onde o dedo deixou");
  });

  test("com \"reduzir movimento\": ângulo na hora e sem embalo", () => {
    const t = new Turntable({ yaw: 0, pitch: 10 }, true);
    t.aim({ yaw: 170, pitch: 40 }, 0);
    assert.deepEqual(t.camera, { yaw: 170, pitch: 40 });
    t.grab(1, 0, 0);
    for (let i = 1; i <= 10; i++) t.drag(1, i * 10, i * 16);
    t.release(1, 165);
    const yaw = t.camera.yaw;
    run(t, 165, 500);
    assert.equal(t.camera.yaw, yaw);
  });
});
