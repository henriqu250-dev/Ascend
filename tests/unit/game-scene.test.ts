// Cenário do combate (Etapa 1 de animação, 16/12/2026): montado só com pedaços da arte aprovada.
// O montador (tools/arte/cenario.py) grava, para cada pixel do fundo, de onde ele veio no original
// (art/cenario/proveniencia-*.png). Aqui cada pixel do cenário parado (fundo com as camadas por cima) é conferido
// contra o original; os únicos pixels que não vêm dele são os do céu acrescentado acima do original no retrato.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, test } from "node:test";
import { FOGUEIRA_CHAMA, LAMPIAO_CHAMA, NUVENS, SCENE_GEOMETRY, SCENE_PAISAGEM, SCENE_RETRATO, type SceneComposite } from "../../src/features/game/scene/cenario.manifest.ts";
import { stageFor } from "../../src/features/game/pixel/stage.ts";
import { spritePlace } from "../../src/features/game/scene/paint.ts";
import { houseLayout, housePet } from "../../src/features/game/scene/rooms.ts";
import { PETS } from "../../src/domain/game/pets.ts";
import { HERO_SHEETS, petSprite } from "../../src/features/game/sprites/cast.ts";
import { decodePng, type Image } from "../../tools/sprites/png.ts";

const REFS: Record<string, string> = {
  "art/referencias/cenario-batalha.png": "4eae47b06bbee2a07ea86503fda75c28ad8b77a312e13d2ba4d0cdd6905243a2",
  "art/referencias/referencia-visual-oficial.png": "03623d125a3e659ffa9f9941db6af113013232de1c4d1b4e2176ecf59e0756d1",
};

const png = (path: string): Image => decodePng(new Uint8Array(readFileSync(path)));
const ORIG = png("art/referencias/cenario-batalha.png");
const at = (img: Image, x: number, y: number) => {
  const i = (y * img.width + x) * 4;
  return [img.data[i]!, img.data[i + 1]!, img.data[i + 2]!, img.data[i + 3]!];
};

/** Fundo com as camadas por cima, como fica com o vento parado. */
function still(comp: SceneComposite, dir: string): Image {
  const base = png(`public/game/cenario/${dir}/fundo.png`);
  const out = { width: base.width, height: base.height, data: new Uint8Array(base.data) };
  for (const name of ["copa", "estandarte", "trepadeira"] as const) {
    const r = comp.layers[name];
    const l = png(`public/game/cenario/${dir}/${name}.png`);
    assert.deepEqual([l.width, l.height], [r.w, r.h], `${dir}/${name}: tamanho`);
    let n = 0;
    for (let y = 0; y < l.height; y++) {
      for (let x = 0; x < l.width; x++) {
        const p = at(l, x, y);
        if (p[3] === 0) continue;
        assert.equal(p[3], 255, `${dir}/${name}: sem meio-transparente`);
        n++;
        const i = ((r.y + y) * out.width + (r.x + x)) * 4;
        out.data.set(p, i);
      }
    }
    assert.equal(n, r.pixels, `${dir}/${name}: quantidade de pixels`);
  }
  return out;
}

describe("cenário montado da arte aprovada", () => {
  test("as referências estão no repositório e não mudaram (sha256)", () => {
    for (const [path, hash] of Object.entries(REFS)) assert.equal(createHash("sha256").update(readFileSync(path)).digest("hex"), hash, path);
    assert.deepEqual([ORIG.width, ORIG.height], [1672, 941]);
  });

  for (const [dir, comp] of [["retrato", SCENE_RETRATO], ["paisagem", SCENE_PAISAGEM]] as const) {
    test(`${dir}: cada pixel do cenário parado é o pixel do original de onde veio; só o céu acrescentado é novo`, () => {
      const img = still(comp, dir);
      const prov = png(`art/cenario/proveniencia-${dir}.png`);
      assert.deepEqual([img.width, img.height], [comp.w, comp.h]);
      assert.deepEqual([prov.width, prov.height], [comp.w, comp.h]);
      let fromOrig = 0;
      let added = 0;
      for (let y = 0; y < comp.h; y++) {
        for (let x = 0; x < comp.w; x++) {
          const p = at(prov, x, y);
          if (p[3] === 0) {
            added++;
            assert.ok(dir === "retrato" && y < SCENE_GEOMETRY.portrait.ext, `pixel novo fora do céu acrescentado em ${x},${y}`);
            continue;
          }
          const ox = p[0]! | ((p[1]! & 15) << 8);
          const oy = p[2]! | ((p[1]! >> 4) << 8);
          const want = at(ORIG, ox, oy);
          const got = at(img, x, y);
          if (got[0] !== want[0] || got[1] !== want[1] || got[2] !== want[2]) assert.fail(`${dir} ${x},${y} difere do original ${ox},${oy}`);
          fromOrig++;
        }
      }
      assert.ok(fromOrig > 0.75 * comp.w * comp.h, `quase tudo do original (${fromOrig})`);
      if (dir === "paisagem") {
        assert.equal(added, 0);
        // deitado: é o próprio original recortado, sem mudar de lugar
        const p = at(prov, 10, 20);
        assert.deepEqual([p[0]! | ((p[1]! & 15) << 8), p[2]! | ((p[1]! >> 4) << 8)], [SCENE_GEOMETRY.landscape.x + 10, SCENE_GEOMETRY.landscape.y + 20]);
      }
    });
  }

  test("o céu acrescentado é um degradê do topo do original para um violeta mais fundo, sem desenho novo", () => {
    const img = png("public/game/cenario/retrato/fundo.png");
    const prov = png("art/cenario/proveniencia-retrato.png");
    // numa coluna sem copa, o céu acrescentado escurece para cima, linha a linha
    const x = 600;
    let prev = -1;
    for (let y = SCENE_GEOMETRY.portrait.ext - 1; y >= 0; y -= 20) {
      assert.equal(at(prov, x, y)[3], 0);
      const lum = at(img, x, y).slice(0, 3).reduce((a, b) => a + b, 0);
      if (prev >= 0) assert.ok(lum <= prev, "escurece para cima");
      prev = lum;
    }
  });

  test("chama do lampião e da fogueira: o 1º quadro é o original; os outros só mudam o brilho da chama", () => {
    const lamp = png("public/game/cenario/lampiao-chama.png");
    assert.deepEqual([lamp.width, lamp.height], [LAMPIAO_CHAMA.w * LAMPIAO_CHAMA.frames, LAMPIAO_CHAMA.h]);
    let n = 0;
    for (let y = 0; y < LAMPIAO_CHAMA.h; y++) {
      for (let x = 0; x < LAMPIAO_CHAMA.w; x++) {
        const p = at(lamp, x, y);
        for (let f = 1; f < LAMPIAO_CHAMA.frames; f++) assert.equal(at(lamp, f * LAMPIAO_CHAMA.w + x, y)[3], p[3], "mesmo contorno em todos os quadros");
        if (p[3] === 0) continue;
        n++;
        assert.deepEqual(p.slice(0, 3), at(ORIG, LAMPIAO_CHAMA.origX + x, LAMPIAO_CHAMA.origY + y).slice(0, 3));
      }
    }
    assert.equal(n, LAMPIAO_CHAMA.pixels);
    const fire = png("public/game/cenario/fogueira-chama.png");
    const sprite = png("public/game/extras/fogueira.png");
    assert.deepEqual([fire.width, fire.height], [FOGUEIRA_CHAMA.w * FOGUEIRA_CHAMA.frames, FOGUEIRA_CHAMA.h]);
    for (let y = 0; y < FOGUEIRA_CHAMA.h; y++) {
      for (let x = 0; x < FOGUEIRA_CHAMA.w; x++) {
        const p = at(fire, x, y);
        if (p[3] === 0) continue;
        assert.deepEqual(p, at(sprite, x, y), "1º quadro = a fogueira aprovada");
      }
    }
  });

  test("as nuvens soltas são recortes do céu do original", () => {
    const sheet = png("public/game/cenario/nuvens.png");
    for (const c of NUVENS) {
      let n = 0;
      for (let y = 0; y < c.h; y++) {
        for (let x = 0; x < c.w; x++) {
          const p = at(sheet, c.sx + x, y);
          if (p[3] === 0) continue;
          n++;
          assert.deepEqual(p.slice(0, 3), at(ORIG, c.origX + x, c.origY + y).slice(0, 3));
        }
      }
      assert.ok(n > 30, "nuvem não vazia");
    }
  });
});

test("Casa: o herói inteiro cabe à esquerda dos números e acima dos atributos, em qualquer janela (V2)", () => {
  // o que aparece do herói no primeiro quadro (a imagem tem margem transparente)
  const img = decodePng(readFileSync(new URL("../../public/game/protagonista/frente.png", import.meta.url)));
  const seen = { left: 83, top: 124, right: 0 };
  for (let y = 0; y < 124; y++) for (let x = 0; x < 83; x++) if (img.data[(y * img.width + x) * 4 + 3]! > 0) Object.assign(seen, { left: Math.min(seen.left, x), top: Math.min(seen.top, y), right: Math.max(seen.right, x) });
  assert.ok(seen.right > 60);
  const sizes: Array<[number, number]> = [[1366, 820], [1280, 720], [1366, 768], [1366, 650], [1280, 600], [1024, 560], [1536, 730], [1920, 1080], [1440, 900], [390, 760], [360, 560], [412, 830], [768, 940], [844, 390]];
  for (const [w, h] of sizes) for (const dpr of [1, 1.25, 1.5, 2, 2.625, 3]) {
    const s = stageFor(w, h, dpr)!;
    const L = houseLayout(s);
    const p = spritePlace(s, { key: HERO_SHEETS.frente, ...L.hero, frame: 0 }); // onde ele é desenhado de verdade
    const [left, top, right, foot] = [p.left + seen.left * p.k, p.top + seen.top * p.k, p.left + (seen.right + 1) * p.k, p.ground].map((v) => v / s.factor) as [number, number, number, number];
    const where = `${w}x${h}@${dpr}: escala ${L.hero.scale}, fator ${s.factor}`;
    assert.ok(left >= L.panel.x && right <= L.numbers.x, `${where}: largura`);
    assert.ok(top >= L.panel.y && foot <= L.numbers.bottom, `${where}: altura`);
    for (const { id } of PETS) {
      const key = petSprite(id, true);
      if (!key) continue;
      const pet = spritePlace(s, housePet(s, key));
      assert.ok(pet.left / s.factor >= L.panel.x && (pet.left + pet.sw * pet.k) / s.factor <= L.numbers.x && pet.top / s.factor >= L.panel.y, `${where}: ${id}`);
    }
  }
});
