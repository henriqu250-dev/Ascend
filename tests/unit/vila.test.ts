// A praça da vila: lugares dos moradores, câmera e caixa de diálogo (features/game/vila/lugares.ts).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { NPC_IDS } from "../../src/domain/game/missoes.ts";
import { dialogSide, liftFor, placeOf, placesFor, scrollTo, VILLAGERS, worldFor } from "../../src/features/game/vila/lugares.ts";

const VIEWS = [[390, 780], [320, 500], [740, 300], [1166, 768], [768, 960], [1920, 1080]] as const;

test("todos têm lugar próprio, inteiro na vila, sem ninguém tapado, e na proporção do desenho", () => {
  for (const [W, H] of VIEWS) {
    const v = worldFor(W, H);
    assert.ok(v.w >= W && v.h >= H, "a vila cobre a tela");
    const all = placesFor(v);
    assert.equal(new Set(all.map((p) => p.npc)).size, NPC_IDS.length);
    for (const p of all) {
      assert.ok(p.x - p.width / 2 >= 0 && p.x + p.width / 2 <= v.w && p.y <= v.h);
      const a = VILLAGERS[p.npc];
      assert.ok(Math.abs(p.width / p.height - a.w / a.h) < 1e-9);
      for (const q of all) {
        if (q === p) continue;
        const ox = Math.min(p.x + p.width / 2, q.x + q.width / 2) - Math.max(p.x - p.width / 2, q.x - q.width / 2);
        const oy = Math.min(p.y, q.y) - Math.max(p.y - p.height, q.y - q.height);
        assert.ok(ox <= 0 || oy <= 0 || ox * oy < p.width * p.height * 0.15, `${p.npc} e ${q.npc}`);
      }
    }
  }
});

test("a câmera e a caixa deixam à vista quem fala", () => {
  for (const [W, H] of VIEWS) {
    const v = worldFor(W, H);
    for (const npc of NPC_IDS) {
      const side = dialogSide(npc, v);
      const p = placeOf(npc, v);
      const x = p.x - scrollTo(npc, v, side);
      assert.ok(x - p.width / 2 >= 0 && x + p.width / 2 <= W, `${npc} em ${W}×${H}`);
      if (side === "baixo") {
        const box = H * 0.5;
        const feet = p.y - (v.h - H) - liftFor(npc, v, side, box);
        assert.ok(feet <= H - box && feet - p.height >= 0, `${npc} em ${W}×${H}`);
      } else {
        const box = Math.min(W * (H < 480 ? 0.52 : 0.46), 560) + 14;
        assert.ok(side === "direita" ? x + p.width / 2 <= W - box : x - p.width / 2 >= box, `${npc} em ${W}×${H}`);
      }
    }
  }
});

test("as medidas batem com os arquivos oficiais", () => {
  for (const npc of NPC_IDS) {
    const b = readFileSync(new URL(`../../public/game/missoes/npcs/${npc}.png`, import.meta.url));
    assert.deepEqual([VILLAGERS[npc].w, VILLAGERS[npc].h], [b.readUInt32BE(16), b.readUInt32BE(20)], npc);
  }
});
