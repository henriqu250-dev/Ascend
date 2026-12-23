// Personagens do Jogo (docs/jogo.md, "Personagens"): os originais ficam intactos e cada recorte preserva os pixels
// da prancha. Pixel visível = byte a byte igual à prancha; pixel de brilho translúcido (só nos aprovados) = volta à
// cor da prancha quando composto sobre o fundo dela; pets pela metade = vizinho mais próximo.
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { decodePng, type Image } from "../../tools/sprites/png.ts";
import { GLOW, SECTIONS, SOURCES } from "../../tools/sprites/cortar.ts";
import { PANEL_BG, SPRITES, type SpriteEntry } from "../../src/features/game/sprites/manifest.ts";

const ORIGINAIS: Record<string, string> = {
  "art/referencias/ASCEND_personagens/00_REFERENCIA_COMPLETA_original.png": "45de79bd2d18c54f7e9f3a6b72856d9a3ddf5df50d5387477ff25a50338fe329",
  "art/referencias/ASCEND_personagens/01_protagonista_heroi.png": "aa8dee9221ed18f125d351a8b3a5706a0b4a79419f5a19862c5515351e702097",
  "art/referencias/ASCEND_personagens/02_npcs_moradores.png": "23cdf77026d071e78f6ad8b87579c7773ad05fabc7d18728fd4d0a75fb6c7ead",
  "art/referencias/ASCEND_personagens/03_npcs_especiais.png": "429e789e8c5b904cd3e7e1ff9fb97ae57dde1e8c05c1ed8f22b0ebde6657b283",
  "art/referencias/ASCEND_personagens/04_monstros_comuns.png": "659c3379c63ef55061304bcb36c9805d2bb6e2363b1961ac1787bba89fcaf427",
  "art/referencias/ASCEND_personagens/05_bosses.png": "67a36f1da76e017da60ecda4fd3505333a43c0b7d6b91ba7a0ec7b66cea8b0ff",
  "art/referencias/ASCEND_personagens/06_pets.png": "0302a9774874612cb5e09e7e88174b16d39f386d8d9cb07b4fd56d0b7b6b44c2",
  "art/referencias/ASCEND_personagens/LEIA-ME_NAO_ALTERAR_APARENCIA.txt": "41490351ca0b99b3954d3a9a6c396a376027e9d2bfe331b396e15ad150e7926c",
  "art/referencias/prancha-itens-2026-12-23.jpg": "a19423b3f2a4c8f066a06b4eaa647f7ee76eecb4278c08b6d3226a0aac2e0cb0",
  "art/referencias/prancha-anterior.png": "540bb81886772dcd4a263c73298a9637ee7e0a11858b1f6b6998007610ac54eb",
};

const sheets = Object.fromEntries(Object.entries(SOURCES).map(([k, f]) => [k, decodePng(new Uint8Array(readFileSync(f)))])) as Record<keyof typeof SOURCES, Image>;
const load = (e: SpriteEntry) => decodePng(new Uint8Array(readFileSync(`public/${e.file}`)));
const sheetPx = (img: Image, x: number, y: number): [number, number, number] => {
  const o = (y * img.width + x) * 4;
  return [img.data[o]!, img.data[o + 1]!, img.data[o + 2]!];
};

/** Fundo do painel de onde a peça saiu. */
function panelBg(key: string, e: SpriteEntry): readonly number[] {
  const s = SECTIONS.find((sec) => sec.source === e.source && e.src.x >= sec.rect[0] && e.src.x < sec.rect[2] && e.src.y >= sec.rect[1] && e.src.y < sec.rect[3]);
  assert.ok(s, `${key}: painel de origem`);
  return PANEL_BG[s.id as keyof typeof PANEL_BG];
}

describe("referências originais", () => {
  test("estão no repositório e não mudaram (sha256)", () => {
    for (const [file, hash] of Object.entries(ORIGINAIS)) {
      assert.ok(existsSync(file), file);
      assert.equal(createHash("sha256").update(readFileSync(file)).digest("hex"), hash, `${file} foi alterado`);
    }
  });
});

describe("recortes", () => {
  const entries = Object.entries(SPRITES) as [string, SpriteEntry][];

  test("cada personagem, item e extra da prancha tem o seu arquivo", () => {
    const expected = SECTIONS.flatMap((s) => (s.category === "protagonista" ? ["protagonista/frente", "protagonista/lado", "protagonista/costas", ...s.names.map((n) => `protagonista/quadros/${n}`)] : s.names.map((n) => `${s.category}/${n}`)));
    for (const k of expected) assert.ok(k in SPRITES, `falta ${k}`);
    for (const p of SECTIONS.find((s) => s.id === "pets")!.names) assert.ok(`pets/${p}-metade` in SPRITES, `falta pets/${p}-metade`);
    assert.equal(SECTIONS.find((s) => s.id === "monstros")!.names.length, 13);
    assert.equal(SECTIONS.filter((s) => s.category === "npcs").reduce((n, s) => n + s.names.length, 0), 13);
    for (const [k, e] of entries) assert.ok(existsSync(`public/${e.file}`), `${k}: ${e.file}`);
  });

  test("pixel visível igual à prancha; brilho translúcido só nos aprovados e fiel sobre o fundo dela", () => {
    let checked = 0;
    for (const [key, e] of entries) {
      if (e.frames) continue; // folhas de animação: conferidas contra os quadros no teste seguinte
      const img = load(e);
      assert.equal(img.width, e.w, `${key}: largura`);
      assert.equal(img.height, e.h, `${key}: altura`);
      const sheet = sheets[e.source];
      const bg = panelBg(key, e);
      const glowKey = key.replace(/-metade$/, "");
      for (let y = 0; y < img.height; y++)
        for (let x = 0; x < img.width; x++) {
          const o = (y * img.width + x) * 4;
          const a = img.data[o + 3]!;
          if (a === 0) continue;
          const [sr, sg, sb] = e.half ? sheetPx(sheet, e.src.x + 2 * x, e.src.y + 2 * y) : sheetPx(sheet, e.src.x + x, e.src.y + y);
          if (a === 255) {
            assert.ok(img.data[o] === sr && img.data[o + 1] === sg && img.data[o + 2] === sb, `${key} (${x},${y}) mudou de cor`);
          } else {
            assert.ok(e.glow && GLOW[glowKey], `${key} (${x},${y}): translúcido fora dos aprovados`);
            const al = a / 255;
            const comp = [0, 1, 2].map((c) => img.data[o + c]! * al + bg[c]! * (1 - al));
            assert.ok(Math.abs(comp[0]! - sr) <= 1.5 && Math.abs(comp[1]! - sg) <= 1.5 && Math.abs(comp[2]! - sb) <= 1.5, `${key} (${x},${y}): brilho não volta à cor da prancha`);
          }
          checked++;
        }
    }
    assert.ok(checked > 500_000, `conferi ${checked} pixels`);
  });

  test("as folhas do herói são os quadros originais lado a lado, pés alinhados", () => {
    for (const dir of ["frente", "lado", "costas"] as const) {
      const sheet = SPRITES[`protagonista/${dir}`];
      const img = load(sheet);
      assert.equal(sheet.frames, 8);
      for (let i = 1; i <= 8; i++) {
        const fr = SPRITES[`protagonista/quadros/${dir}-${i}` as keyof typeof SPRITES];
        const f = load(fr);
        const ox = (i - 1) * sheet.cell.w + sheet.feet.x - fr.feet.x;
        const oy = sheet.feet.y - fr.feet.y;
        for (let y = 0; y < f.height; y++)
          for (let x = 0; x < f.width; x++) {
            const s = (y * f.width + x) * 4;
            const d = ((oy + y) * img.width + ox + x) * 4;
            for (let c = 0; c < 4; c++) assert.equal(img.data[d + c], f.data[s + c], `${dir}-${i} (${x},${y})`);
          }
      }
    }
  });
});
