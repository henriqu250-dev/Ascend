// Desenho com profundidade das demonstrações (12/12/2026): as interseções batem com a geometria
// exata, o mais perto da câmera sempre cobre o mais longe, e, girando a câmera, os músculos aparecem
// e somem aos poucos (sem pular), com o primeiro ângulo de cada exercício mostrando os músculos que
// ele trabalha.
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { libraryById } from "../../src/data/exercises/library.ts";
import { demoFor, EXERCISE_DEMOS, workedFor, type ExerciseDemo } from "../../src/domain/training/demos/catalog.ts";
import { PPL_UPPER_LOWER } from "../../src/domain/training/templates.ts";
import { hitBox, hitCone, hitCylinder, hitSphere, PAINT_FEATHER, Raster, type Hit, type Prim } from "../../src/features/training/library/demoRaster.ts";
import { sceneAt } from "../../src/features/training/library/demoRender.ts";

type V = [number, number, number];
const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a: V) => Math.sqrt(dot(a, a));
const scale = (a: V, k: number): V => [a[0] * k, a[1] * k, a[2] * k];
const add = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const norm = (a: V): V => scale(a, 1 / len(a));

/** Gerador pseudoaleatório fixo, para o teste dar sempre o mesmo resultado. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

// Distâncias exatas até cada forma (fórmulas de I. Quilez), usadas como referência.
function sdRoundCone(p: V, a: V, b: V, r1: number, r2: number): number {
  const ba = sub(b, a);
  const l2 = dot(ba, ba);
  const rr = r1 - r2;
  const a2 = l2 - rr * rr;
  const il2 = 1 / l2;
  const pa = sub(p, a);
  const y = dot(pa, ba);
  const z = y - l2;
  const q = sub(scale(pa, l2), scale(ba, y));
  const x2 = dot(q, q);
  const y2 = y * y * l2;
  const z2 = z * z * l2;
  const k = Math.sign(rr) * rr * rr * x2;
  if (Math.sign(z) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - r2;
  if (Math.sign(y) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - r1;
  return (Math.sqrt(x2 * a2 * il2) + y * rr) * il2 - r1;
}
function sdCylinder(p: V, a: V, b: V, r: number): number {
  const ba = sub(b, a);
  const pa = sub(p, a);
  const baba = dot(ba, ba);
  const paba = dot(pa, ba);
  const x = len(sub(scale(pa, baba), scale(ba, paba))) - r * baba;
  const y = Math.abs(paba - baba * 0.5) - baba * 0.5;
  const x2 = x * x;
  const y2 = y * y * baba;
  const d = Math.max(x, y) < 0 ? -Math.min(x2, y2) : (x > 0 ? x2 : 0) + (y > 0 ? y2 : 0);
  return (Math.sign(d) * Math.sqrt(Math.abs(d))) / baba;
}
function sdBox(p: V, c: V, axes: readonly [V, V, V]): number {
  const d = sub(p, c);
  const q = axes.map((ax) => Math.abs(dot(d, norm(ax))) - len(ax)) as V;
  return len([Math.max(q[0], 0), Math.max(q[1], 0), Math.max(q[2], 0)]) + Math.min(Math.max(q[0], q[1], q[2]), 0);
}

/** Referência: avança pelo raio pela distância exata até encostar na forma. */
function march(sd: (p: V) => number, o: V, d: V): number {
  let t = 0;
  for (let i = 0; i < 2000; i++) {
    const s = sd(add(o, scale(d, t)));
    if (s < 1e-7) return t;
    t += s;
    if (t > 30) return -1;
  }
  return -1;
}
const gradient = (sd: (p: V) => number, p: V): V => {
  const e = 1e-6;
  return norm([sd(add(p, [e, 0, 0])) - sd(sub(p, [e, 0, 0])), sd(add(p, [0, e, 0])) - sd(sub(p, [0, e, 0])), sd(add(p, [0, 0, e])) - sd(sub(p, [0, 0, e]))]);
};

describe("interseções exatas", () => {
  const rand = rng(7);
  const r = (lo: number, hi: number) => lo + (hi - lo) * rand();
  const point = (s: number): V => [r(-s, s), r(-s, s), r(-s, s)];

  /** Raios do olho mirando perto da forma; compara distância e normal com a referência. */
  function check(name: string, shape: () => { hit: (o: V, d: V, out: Hit) => number; sd: (p: V) => number; center: V }) {
    test(name, () => {
      let hits = 0;
      for (let n = 0; n < 60; n++) {
        const s = shape();
        for (let k = 0; k < 10; k++) {
          const eye = add(s.center, scale(norm(point(1)), r(1.5, 4)));
          const d = norm(sub(add(s.center, point(0.35)), eye));
          const out: Hit = { t: 0, nx: 0, ny: 0, nz: 0 };
          const t = s.hit(eye, d, out);
          const ref = march(s.sd, eye, d);
          // Raio que só raspa a borda pode dar resultados diferentes por arredondamento: ignora.
          if ((t > 0) !== (ref > 0)) {
            const mid = ref > 0 ? ref : t;
            assert.ok(Math.abs(s.sd(add(eye, scale(d, mid)))) < 1e-5 || mid < 0, `${name}: acerto divergente sem ser na borda`);
            continue;
          }
          if (t <= 0) continue;
          hits++;
          assert.ok(Math.abs(t - ref) < 1e-4, `${name}: distância ${t} × ${ref}`);
          const g = gradient(s.sd, add(eye, scale(d, t)));
          assert.ok(dot(g, [out.nx, out.ny, out.nz]) > 0.995, `${name}: normal`);
        }
      }
      assert.ok(hits > 150, `${name}: poucos acertos (${hits})`);
    });
  }

  check("esfera", () => {
    const c = point(1);
    const rad = r(0.05, 0.5);
    return { center: c, sd: (p) => len(sub(p, c)) - rad, hit: (o, d, out) => hitSphere(o[0], o[1], o[2], d[0], d[1], d[2], c[0], c[1], c[2], rad, out) };
  });
  check("cone de pontas redondas (ossos, músculos e barras)", () => {
    const a = point(1);
    const b = add(a, point(0.8));
    const ra = r(0.02, 0.25);
    const rb = rand() < 0.3 ? ra : r(0.02, 0.25);
    return { center: scale(add(a, b), 0.5), sd: (p) => sdRoundCone(p, a, b, ra, rb), hit: (o, d, out) => hitCone(o[0], o[1], o[2], d[0], d[1], d[2], a, b, ra, rb, out) };
  });
  check("cilindro com tampas (anilhas)", () => {
    const a = point(1);
    const b = add(a, scale(norm(point(1)), r(0.02, 0.6)));
    const rad = r(0.05, 0.4);
    return { center: scale(add(a, b), 0.5), sd: (p) => sdCylinder(p, a, b, rad), hit: (o, d, out) => hitCylinder(o[0], o[1], o[2], d[0], d[1], d[2], a, b, rad, out) };
  });
  check("caixa inclinada (bancos e bases)", () => {
    const c = point(1);
    const u = norm(point(1));
    const v0 = norm(sub(point(1), scale(u, dot(point(1), u))));
    const v = norm(sub(v0, scale(u, dot(v0, u))));
    const w: V = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const axes: [V, V, V] = [scale(u, r(0.05, 0.6)), scale(v, r(0.05, 0.6)), scale(w, r(0.02, 0.6))];
    return { center: c, sd: (p) => sdBox(p, c, axes), hit: (o, d, out) => hitBox(o[0], o[1], o[2], d[0], d[1], d[2], c, axes, out) };
  });
});

describe("faixa exata das esferas", () => {
  test("o desenho testa só a faixa de cada linha que acerta a esfera e não perde nenhum pixel", () => {
    const rand = rng(5);
    const view = { eye: [0, 0, 3] as V, forward: [0, 0, -1] as V, right: [1, 0, 0] as V, up: [0, 1, 0] as V, focal: 120, width: 120, height: 120, tintCenter: 3 };
    const out: Hit = { t: 0, nx: 0, ny: 0, nz: 0 };
    for (let n = 0; n < 30; n++) {
      const c: V = [(rand() - 0.5) * 1.6, (rand() - 0.5) * 1.6, (rand() - 0.5) * 1.6];
      const r = 0.02 + rand() * 0.6;
      const raster = new Raster();
      raster.render(view, [{ kind: "sphere", c, r, color: [255, 0, 0], gloss: 0, contrast: 0, depthTint: false }]);
      for (let py = 0; py < 120; py++) {
        for (let px = 0; px < 120; px++) {
          const d = norm([(px + 0.5 - 60) / 120, (60 - (py + 0.5)) / 120, -1]);
          const t = hitSphere(0, 0, 3, d[0], d[1], d[2], c[0], c[1], c[2], r, out);
          assert.equal(raster.id[py * 120 + px] === 0, t > 0, `esfera ${n}, pixel ${px},${py}`);
        }
      }
    }
  });
});

describe("rosa dos músculos", () => {
  // Bem de perto: cada pixel mede 5 mm na frente da esfera, menos que a faixa de passagem do rosa.
  const view = { eye: [0, 0, 5] as V, forward: [0, 0, -1] as V, right: [1, 0, 0] as V, up: [0, 1, 0] as V, focal: 800, width: 80, height: 80, tintCenter: 5 };
  const pink: [number, number, number] = [255, 79, 154];
  const light: [number, number, number] = [252, 160, 198];
  const skin = { color: [206, 206, 214] as [number, number, number], gloss: 0, contrast: 0, depthTint: false };
  const at = (r: Raster, x: number) => [...r.rgba.slice((40 * 80 + x) * 4, (40 * 80 + x) * 4 + 3)];

  test("dentro da pintura, a cor do músculo; fora, a pele; na borda, uma passagem suave", () => {
    // Esfera do corpo vista de frente; a pintura é uma esfera menor na frente dela, à esquerda.
    const r = new Raster();
    const body: Prim = { kind: "sphere", c: [0, 0, 0], r: 1, ...skin, paint: [{ kind: "sphere", c: [-0.1, 0, 1], r: 0.08, level: 2, color: pink, gloss: 0, contrast: 0, depthTint: false }] };
    r.render(view, [body]);
    assert.deepEqual(at(r, 12), pink, "no meio da pintura, rosa forte");
    assert.deepEqual(at(r, 70), skin.color, "longe dela, pele");
    // Entre os dois, a cor passa aos poucos (a faixa é PAINT_FEATHER): nenhum salto do rosa para a pele.
    // Borda dura seria um salto do verde do rosa (79) direto para o da pele num pixel só.
    const total = skin.color[1] - pink[1];
    let worst = 0;
    for (let x = 12; x < 70; x++) worst = Math.max(worst, Math.abs(at(r, x + 1)[1]! - at(r, x)[1]!));
    assert.ok(worst < total * 0.6, `salto de ${worst} (de ${total}) no verde entre pixels vizinhos`);
    assert.ok(PAINT_FEATHER > 0.005 && PAINT_FEATHER < 0.03);
  });

  test("o principal (rosa forte) fica por cima do secundário (rosa claro) onde os dois se encontram", () => {
    const r = new Raster();
    const both: Prim = {
      kind: "sphere",
      c: [0, 0, 0],
      r: 1,
      ...skin,
      paint: [
        { kind: "sphere", c: [0, 0, 1], r: 0.12, level: 1, color: light, gloss: 0, contrast: 0, depthTint: false },
        { kind: "sphere", c: [0, 0, 1], r: 0.06, level: 2, color: pink, gloss: 0, contrast: 0, depthTint: false },
      ],
    };
    r.render(view, [both]);
    assert.deepEqual(at(r, 40), pink, "no meio, o principal");
    assert.deepEqual(at(r, 58), light, "em volta, o secundário");
  });
});

describe("profundidade por pixel", () => {
  const view = { eye: [0, 0, 5] as V, forward: [0, 0, -1] as V, right: [1, 0, 0] as V, up: [0, 1, 0] as V, focal: 100, width: 80, height: 80, tintCenter: 5 };
  const finish = (color: [number, number, number]) => ({ color, gloss: 0, contrast: 0, depthTint: false });
  const red: Prim = { kind: "sphere", c: [0, 0, 1], r: 0.5, ...finish([255, 0, 0]) };
  const blue: Prim = { kind: "sphere", c: [0.6, 0, -1], r: 1, ...finish([0, 0, 255]) };

  test("o mais perto cobre o mais longe, em qualquer ordem da lista", () => {
    for (const prims of [
      [red, blue],
      [blue, red],
    ]) {
      const r = new Raster();
      r.render(view, prims);
      const center = (40 * 80 + 40) * 4;
      assert.deepEqual([r.rgba[center], r.rgba[center + 2]], [255, 0], "no meio, a esfera vermelha (mais perto)");
      // Ao lado da vermelha, a azul aparece (fora do contorno, que pode ter alguns pixels de largura).
      const blueRun: number[] = [...Array(80).keys()].filter((x: number) => r.id[40 * 80 + x] === prims.indexOf(blue));
      assert.ok(blueRun.length > 8, "a azul aparece ao lado da vermelha");
      assert.ok(blueRun.some((x: number) => r.rgba[(40 * 80 + x) * 4 + 2] === 255), "fora da vermelha, aparece a azul atrás");
      assert.equal(r.rgba[3], 0, "fundo transparente");
    }
  });

  test("contorno escuro só na borda que fica na frente", () => {
    const r = new Raster();
    r.render(view, [red, blue]);
    // A borda da vermelha (na frente da azul) escurece; a azul logo ao lado, não.
    let edge = -1;
    for (let x = 40; x < 80; x++) {
      if (r.id[40 * 80 + x] !== 0) {
        edge = x - 1;
        break;
      }
    }
    assert.ok(edge > 40);
    assert.ok(r.rgba[(40 * 80 + edge) * 4]! < 255 * 0.5, "borda da vermelha escurecida");
    assert.equal(r.rgba[(40 * 80 + edge + 1) * 4 + 2], 255, "azul vizinha sem contorno");
  });
});

describe("músculos ao girar a câmera", () => {
  const lib = libraryById();
  const entries = new Map<string, Parameters<typeof workedFor>[1]>();
  for (const day of PPL_UPPER_LOWER.days) {
    for (const item of day.items) {
      const o = PPL_UPPER_LOWER.own.find((x) => `modelo:${x.key}` === item.exercise);
      const e = o
        ? { id: "own:x", name: o.name, altNames: o.altNames, library: null, group: o.group, secondary: o.secondary }
        : { id: item.exercise, name: lib.get(item.exercise)!.name, altNames: [], library: lib.get(item.exercise)!, group: lib.get(item.exercise)!.group, secondary: [] };
      const d = demoFor(e);
      if (d) entries.set(d.key, e);
    }
  }
  const raster = new Raster();
  const W = 300;
  const H = 225;
  /** Pixels rosa (músculos trabalhados) num instante e ângulo; `bodyOnly` tira os aparelhos. */
  const pink = (d: ExerciseDemo, time: number, yaw: number, pitch: number, primaryOnly: boolean, bodyOnly: boolean) => {
    const w = workedFor(d, entries.get(d.key)!);
    const worked = primaryOnly ? { primary: w.primary, secondary: [] } : w;
    const sc = sceneAt(d, time, { yaw, pitch }, W, H, { accent: "#ff4f9a", worked, side: d.workingSide });
    raster.render(sc.view, bodyOnly ? sc.prims.filter((p) => p.depthTint || p.contrast < 0.5) : sc.prims);
    let n = 0;
    const px = raster.rgba;
    for (let i = 0; i < px.length; i += 4) if (px[i + 3]! > 0 && px[i]! > 150 && px[i]! - px[i + 1]! > 50 && px[i + 2]! > px[i + 1]!) n++;
    return n;
  };

  for (const demo of EXERCISE_DEMOS) {
    test(`${demo.key}: ângulos fixos de desenho 2D, e o primeiro é o que melhor mostra o músculo principal`, () => {
      // Só ângulos de frente, de lado e de trás (sem diagonal), sem repetir.
      const labels = demo.camera.views.map((v) => v.label);
      assert.deepEqual([...labels].sort(), ["Frente", "Lado", "Trás"], `${demo.key}: ${labels.join(", ")}`);
      for (const v of demo.camera.views) assert.equal(((v.yaw % 90) + 90) % 90, 0, `${demo.key}: ${v.label} em ${v.yaw}°`);
      const front = demo.camera.views.find((v) => v.label === "Frente")!.yaw;
      const back = demo.camera.views.find((v) => v.label === "Trás")!.yaw;
      assert.equal(((front - back) % 360 + 360) % 360, 180, `${demo.key}: frente e trás opostas`);

      // O rosa aparece aos poucos ao mudar o ângulo (o desenho não tem saltos entre ângulos vizinhos).
      const v = demo.camera.views[0]!;
      const series: number[] = [];
      for (let yaw = 0; yaw <= 360; yaw += 4) series.push(pink(demo, demo.cycleSec * 0.4, v.yaw + yaw, v.pitch, false, true));
      const top = Math.max(...series);
      assert.ok(top > W * H * 0.001, `quase nada rosa em volta toda (${top} px)`);
      const jump = Math.max(...series.slice(1).map((x, i) => Math.abs(x - series[i]!)));
      assert.ok(jump / top <= 0.3, `salto de ${Math.round((jump / top) * 100)}% do rosa em 4 graus`);

      // Primeiro ângulo: o que mais mostra o músculo principal entre os três (com os aparelhos), e com
      // o músculo bem visível.
      const times = [0.1, 0.35, 0.6, 0.85].map((f) => demo.cycleSec * f);
      const at = (yaw: number, pitch: number) => times.reduce((n, t) => n + pink(demo, t, yaw, pitch, true, false), 0);
      const shown = demo.camera.views.map((x) => at(x.yaw, x.pitch));
      assert.equal(shown[0], Math.max(...shown), `${demo.key}: ${demo.camera.views.map((x, i) => `${x.label} ${shown[i]}`).join(", ")}`);
      assert.ok(shown[0]! / times.length > W * H * 0.0015, `${demo.key}: músculo principal pequeno demais no primeiro ângulo (${Math.round(shown[0]! / times.length)} px)`);
    });
  }
});
