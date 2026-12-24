// A praça da vila: lugares dos moradores, câmera e caixa de diálogo (features/game/vila/lugares.ts).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { NPC_IDS } from "../../src/domain/game/missoes.ts";
import { restNear } from "../../src/features/game/vila/caminho.ts";
import { depth, dialogSide, liftFor, openingScroll, placeOf, reachFor, placesFor, scrollTo, SPOTS, VILLAGERS, worldFor } from "../../src/features/game/vila/lugares.ts";

const VIEWS = [[390, 780], [320, 500], [740, 300], [1166, 768], [768, 960], [1920, 1080]] as const;

test("qualquer morador cabe em qualquer ponto: inteiro na vila, sem ninguém tapado, e na proporção do desenho", () => {
  for (const [W, H] of VIEWS) {
    const v = worldFor(W, H);
    assert.ok(v.w >= W && v.h >= H, "a vila cobre a tela");
    for (let turn = 0; turn < 10; turn++) {
     const all = placesFor(NPC_IDS.map((npc, i) => ({ npc, spot: (i + turn) % SPOTS.length })), v);
     for (const p of all) {
      assert.ok(p.x - p.width / 2 >= 0 && p.x + p.width / 2 <= v.w && p.y <= v.h);
      const a = VILLAGERS[p.npc];
      assert.ok(Math.abs(p.width / p.height - a.w / a.h) < 1e-9);
      for (const q of all) {
        if (q === p) continue;
        const ox = Math.min(p.x + p.width / 2, q.x + q.width / 2) - Math.max(p.x - p.width / 2, q.x - q.width / 2);
        const oy = Math.min(p.y, q.y) - Math.max(p.y - p.height, q.y - q.height);
        assert.ok(ox <= 0 || oy <= 0 || ox * oy < p.width * p.height * 0.2, `${p.npc} e ${q.npc}`);
      }
     }
    }
  }
});

test("a câmera e a caixa deixam à vista quem fala", () => {
  for (const [W, H] of VIEWS) {
    const v = worldFor(W, H);
    for (const who of NPC_IDS.flatMap((npc) => SPOTS.map((_, spot) => ({ npc, spot })))) {
      const npc = `${who.npc} no ponto ${who.spot}`;
      const side = dialogSide(who, v);
      const p = placeOf(who, v);
      const x = p.x - scrollTo(who, v, side);
      assert.ok(x - p.width / 2 >= 0 && x + p.width / 2 <= W, `${npc} em ${W}×${H}`);
      if (side === "baixo") {
        const box = H * 0.5;
        const feet = p.y - (v.h - H) - liftFor(who, v, side, box);
        assert.ok(feet <= H - box && feet - p.height >= 0, `${npc} em ${W}×${H}`);
      } else {
        const box = Math.min(W * (H < 480 ? 0.52 : 0.46), 560) + 14;
        assert.ok(side === "direita" ? x + p.width / 2 <= W - box : x - p.width / 2 >= box, `${npc} em ${W}×${H}`);
      }
    }
  }
});

test("ao entrar, o herói e quem ele procura aparecem inteiros na tela, com qualquer turma na praça", () => {
  for (const [W, H] of [...VIEWS, [360, 676], [430, 868]] as const) {
    const v = worldFor(W, H);
    for (let turn = 0; turn < SPOTS.length; turn++) {
      const here = NPC_IDS.slice(0, 4).map((npc, i) => ({ npc, spot: (i * 2 + turn) % SPOTS.length }));
      const hero = restNear(here[0]!, here, reachFor(v));
      const left = openingScroll(here[0]!, hero, v);
      const half = 60 * depth(hero.y) * v.scale;
      const p = placeOf(here[0]!, v);
      assert.ok(hero.x * v.scale - half >= left && hero.x * v.scale + half <= left + W, `herói em ${W}×${H}, vez ${turn}`);
      assert.ok(p.x - p.width / 2 >= left - 1 && p.x + p.width / 2 <= left + W + 1, `morador em ${W}×${H}, vez ${turn}`);
    }
  }
});

test("as medidas batem com os arquivos oficiais", () => {
  for (const npc of NPC_IDS) {
    const b = readFileSync(new URL(`../../public/game/missoes/npcs/${npc}.png`, import.meta.url));
    assert.deepEqual([VILLAGERS[npc].w, VILLAGERS[npc].h], [b.readUInt32BE(16), b.readUInt32BE(20)], npc);
  }
});
