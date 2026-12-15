// Jogo, arte em pixel (docs/jogo.md): tamanho do palco, posições do combate, sprites e fonte.
import { test } from "node:test";
import assert from "node:assert/strict";
import { heroPix, monsterPix, swordPix } from "../../src/features/game/pixel/art.ts";
import { battleLayout, drawBattle } from "../../src/features/game/pixel/battle.ts";
import { fitText, textWidth } from "../../src/features/game/pixel/font.ts";
import { Pix } from "../../src/features/game/pixel/pix.ts";
import { stageFor } from "../../src/features/game/pixel/stage.ts";
import { armoryLayout, houseLayout } from "../../src/features/game/pixel/rooms.ts";
import { renderSprite, sprite, upscaleGrid } from "../../src/features/game/pixel/sprite.ts";
import { MATERIALS } from "../../src/domain/game/rules.ts";

test("palco: pixels inteiros do aparelho, cobrindo a tela toda, com altura mínima", () => {
  const s = stageFor(390, 780, 2.625, 170, 220)!;
  assert.equal(s.factor, 6);
  assert.ok(s.W * s.factor >= 390 * 2.625 && (s.W - 1) * s.factor < 390 * 2.625, "cobre a largura sem sobrar um pixel inteiro");
  assert.ok(s.H * s.factor >= 780 * 2.625);
  assert.equal(s.css, 6 / 2.625);
  // Tela larga e baixa: o fator cai para caber a altura mínima.
  const wide = stageFor(1040, 800, 1, 170, 220)!;
  assert.ok(wide.H >= 220, `altura ${wide.H}`);
  assert.equal(stageFor(0, 500, 2, 170, 220), null);
});

test("combate: monstros na estrada, sem encostar no painel de cima nem nos botões; áreas de toque de pelo menos 21 pixels", () => {
  for (const [W, H] of [
    [156, 310],
    [171, 337],
    [144, 250],
    [347, 267],
  ] as const) {
    const kinds = ["orc", ...Array.from({ length: 6 }, () => "slime" as const), "goblin", "goblin"] as const;
    const L = battleLayout(W, H, kinds);
    assert.equal(L.slots.length + L.hidden, kinds.length);
    for (const s of L.slots) {
      assert.ok(s.feet.y >= L.bands.pathTop && s.feet.y <= L.bands.pathBottom + 2, `${W}×${H}: pés em ${s.feet.y}`);
      assert.ok(s.feet.x > L.hero.x + 24 && s.feet.x < W, `${W}×${H}: x ${s.feet.x}`);
      assert.ok(s.hit.w >= 21 && s.hit.h >= 21);
      assert.ok(s.hit.y > L.hud.y + L.hud.h, "abaixo do painel de vida e XP");
    }
    assert.ok(L.sword.y + L.sword.h < L.house.y, "a espada em cima, a casinha embaixo");
    assert.ok(L.sword.x + L.sword.w <= W && L.house.x + L.house.w <= W);
    assert.ok(L.hud.x + L.hud.w < L.sword.x, "o painel não encosta nos botões");
    assert.ok(L.go.x + L.go.w <= L.info.x + L.info.w && L.go.y + L.go.h <= L.info.y + L.info.h, "o botão IR fica dentro do painel");
  }
});

test("combate: muitos monstros viram +N; dia sem tarefas desenha sem erro", () => {
  const many = battleLayout(156, 310, Array.from({ length: 30 }, () => "goblin" as const));
  assert.ok(many.hidden > 0);
  const p = new Pix(156, 310);
  drawBattle(p, battleLayout(156, 310, []), { sword: "ouro", armor: "diamante", enemies: [], wave: 3, level: 2, xp: 10, xpMax: 150, hp: 50, hpMax: 100, done: 0, missed: 0, clean: false, selected: null, info: null });
  // Tudo pintado (nenhum pixel transparente): o cenário cobre o palco inteiro.
  let empty = 0;
  for (let i = 3; i < p.data.length; i += 4) if (p.data[i] === 0) empty++;
  assert.equal(empty, 0);
});

test("salas: botão de voltar no canto e espaço para a sala acima dos painéis", () => {
  for (const [W, H] of [
    [156, 310],
    [144, 250],
    [347, 267],
  ] as const) {
    for (const L of [houseLayout(W, H), armoryLayout(W, H)]) {
      assert.deepEqual(L.back, { x: 3, y: 3, w: 22, h: 22 });
      assert.ok(L.roomBottom >= 70);
      assert.ok(L.col.x >= 0 && L.col.x + L.col.w <= W && L.col.w <= 150);
    }
  }
});

test("sprites: contorno em volta, armadura e espada mudam com o material; derrubado deita", () => {
  const s = sprite(`
    .a.
    aaa
  `);
  const p = renderSprite(s, { a: { color: 0xff0000 } });
  assert.equal(p.w, 5);
  assert.equal(p.h, 4);
  assert.equal(p.get(2, 0), 0x22182c, "contorno em cima");
  assert.equal(p.get(0, 0), -1, "canto vazio");
  assert.equal(p.get(2, 1), 0xff0000);
  assert.deepEqual(upscaleGrid(s, 2).rows, ["..aa..", "..aa..", "aaaaaa", "aaaaaa"]);

  const heroes = MATERIALS.map((m) => heroPix(m));
  for (let i = 1; i < heroes.length; i++) assert.notDeepEqual(heroes[i]!.data, heroes[i - 1]!.data, `${MATERIALS[i]} difere de ${MATERIALS[i - 1]}`);
  const swords = MATERIALS.map((m) => swordPix(m, 16));
  for (let i = 1; i < swords.length; i++) assert.notDeepEqual(swords[i]!.data, swords[i - 1]!.data);
  const orc = monsterPix("orc");
  const down = monsterPix("orc", true);
  assert.equal(down.w, orc.h, "deitado: largura e altura trocam");
  assert.equal(heroPix("ferro", 0, 2).h, (heroPix("ferro").h - 2) * 2 + 2, "o dobro de detalhe na Casa");
});

test("fonte: corta com reticências para caber", () => {
  assert.equal(textWidth("ABC"), 17);
  assert.equal(fitText("CAFÉ DA MANHÃ", 200), "CAFÉ DA MANHÃ");
  const cut = fitText("BEBER TRÊS LITROS DE ÁGUA", 60);
  assert.ok(cut.endsWith("…") && textWidth(cut) <= 60, cut);
});
