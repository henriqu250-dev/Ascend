// Jogo, tela (docs/jogo.md): medidas do palco, posições do combate, elenco por área, interface na paleta oficial,
// cenário cobrindo a tela com a praça embaixo dos pés, fonte e lojinha.
import { readFileSync } from "node:fs";
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { attributeStates } from "../../src/domain/game/attributes.ts";
import { PETS } from "../../src/domain/game/pets.ts";
import { fitText, SUPPORTED_CHARS, textWidth } from "../../src/features/game/pixel/font.ts";
import { PALETTE } from "../../src/features/game/pixel/official.ts";
import type { Pix } from "../../src/features/game/pixel/pix.ts";
import { BASE_W, MIN_H, over, stageFor, touchRect, type Stage } from "../../src/features/game/pixel/stage.ts";
import { battleLayout, battleSprites, battleUi, feetLine, type BattleModel, type BattleTask } from "../../src/features/game/scene/battle.ts";
import { armoryUi, houseUi, shopAction, shopLayout, shopUi } from "../../src/features/game/scene/rooms.ts";
import { sceneView } from "../../src/features/game/anim/scenery.ts";
import { SCENE_GEOMETRY } from "../../src/features/game/scene/cenario.manifest.ts";
import { AREA_MONSTERS, monsterFor, monstersForWave, petSprite } from "../../src/features/game/sprites/cast.ts";
import { SPRITES } from "../../src/features/game/sprites/manifest.ts";
import { simulate } from "../../src/domain/game/engine.ts";
import { decodePng } from "../../tools/sprites/png.ts";

const phone = stageFor(360, 735, 3)!; // 1080 × 2205 pixels do aparelho
const short = stageFor(360, 575, 3)!;
const desktop = stageFor(1300, 820, 1)!;

function colorsOf(p: Pix): Set<number> {
  const out = new Set<number>();
  for (let i = 0; i < p.data.length; i += 4) if (p.data[i + 3]! > 0) out.add((p.data[i]! << 16) | (p.data[i + 1]! << 8) | p.data[i + 2]!);
  return out;
}

describe("palco", () => {
  test("192 px de referência ampliados por inteiro; o que sobra dos lados é cenário; altura acompanha a tela", () => {
    assert.deepEqual([phone.factor, phone.W, phone.H, phone.S, phone.spr], [5, 216, 441, 12, 2]);
    assert.equal(short.H, 345);
    for (const s of [phone, short, desktop, stageFor(412, 851, 2.625)!, stageFor(390, 760, 3)!, stageFor(360, 640, 2)!]) {
      assert.ok(s.W >= BASE_W, `largura ${s.W}`);
      assert.ok(s.H >= MIN_H, `altura ${s.H}`);
      assert.ok(Number.isInteger(s.factor) && Number.isInteger(s.spr) && s.spr >= 1);
      assert.ok(s.S + BASE_W <= s.W);
    }
    assert.ok(desktop.H >= MIN_H && desktop.W > BASE_W, "tela deitada: o fator cai para caber a altura");
    assert.equal(stageFor(0, 500, 2), null);
  });

  test("o cenário cobre a tela toda (retrato no celular, deitado no computador) e os pés ficam na praça", () => {
    const screens = [phone, short, desktop, stageFor(412, 851, 2.625)!, stageFor(390, 760, 3)!, stageFor(360, 640, 2)!, stageFor(360, 740, 2)!, stageFor(1920, 1080, 1)!, stageFor(800, 1280, 2)!, stageFor(1280, 800, 2)!];
    for (const s of screens) {
      const v = sceneView(s);
      const devW = s.W * s.factor;
      const devH = s.H * s.factor;
      const w = Math.round(v.comp.w * v.scale);
      const h = Math.round(v.comp.h * v.scale);
      assert.ok(v.left <= 0 && v.left + w >= devW, `largura ${s.W}×${s.H} (${v.mode})`);
      assert.ok(v.top + h === devH || Math.abs(v.top + h - devH) <= 1, "preso pela base");
      if (v.mode === "paisagem") {
        assert.ok(Number.isInteger(v.scale), "deitado: escala inteira");
        assert.ok(v.top <= 0, "deitado: cobre a altura");
      } else {
        assert.ok(v.top <= 0 || s.H > 512, "em pé: só sobra céu em cima em telas muito altas");
      }
      // linha dos pés no original: entre a borda de longe da praça e a de perto
      const row = (feetLine(s.H) * s.factor - v.top) / v.scale;
      const orig = v.mode === "retrato" ? row - SCENE_GEOMETRY.portrait.ext : row + SCENE_GEOMETRY.landscape.y;
      assert.ok(orig >= 615 && orig <= 800, `pés na linha ${orig.toFixed(0)} do original (${s.W}×${s.H})`);
    }
    assert.equal(sceneView(phone).mode, "retrato");
    assert.equal(sceneView(phone).scale, 2, "celular de 1080: 2 pixels do aparelho por pixel do cenário");
    assert.equal(sceneView(desktop).mode, "paisagem");
  });
});

let n = 0;
const task = (area: BattleTask["area"], status: BattleTask["status"] = "pendente"): BattleTask => ({ key: `tarefa-${n++}`, area, name: "Tarefa", status, xp: 10 });
const model = (tasks: BattleTask[], extra: Partial<BattleModel> = {}): BattleModel => ({
  tasks, level: 3, xp: 40, xpMax: 150, hp: 80, hpMax: 100, coins: 2, wave: 4, done: 0, missed: 0, clean: false, boss: null, pet: null, selected: null, info: null, ...extra,
});

describe("combate", () => {
  test("monstros na praça, dentro da área segura, abaixo da interface; toque de pelo menos 24 px", () => {
    for (const s of [phone, short]) {
      const tasks = [task("treino"), task("rotina"), task("alimentacao"), task("rotina"), task("rotina"), task("treino"), task("alimentacao"), task("rotina", "feito")];
      const L = battleLayout(s, model(tasks));
      assert.equal(L.slots.length, 6);
      assert.equal(L.hidden.length, 1, "uma pendente não coube; a feita não aparece");
      for (const sl of L.slots) {
        assert.ok(sl.x > L.hero.x + 30 && sl.x < s.S + 192, `x ${sl.x}`);
        assert.ok(Math.abs(sl.y - feetLine(s.H)) <= 40, `pés em ${sl.y}`);
        assert.ok(sl.hit.w >= 24 && sl.hit.h >= 24);
        assert.ok(sl.hit.y > L.hud.y + L.hud.h - 10, "abaixo do painel de vida e XP");
      }
    }
  });

  test("com chefe na onda: ele fica atrás e só a fileira da frente tem monstros", () => {
    const L = battleLayout(phone, model([task("treino"), task("rotina"), task("rotina"), task("rotina")], { boss: { kind: "dragao", state: "lutando" } }));
    assert.equal(L.boss?.sprite, "bosses/dragao");
    assert.equal(L.slots.length, 3);
    assert.ok(L.slots.every((sl) => sl.y > L.boss!.y));
    const derrotado = battleLayout(phone, model([task("treino")], { boss: { kind: "golem", state: "derrotado" } }));
    assert.equal(derrotado.boss, null);
  });

  test("classificação por força (16/12/2026): dieta = fracos, rotina = médios, treino = fortes", () => {
    assert.deepEqual(AREA_MONSTERS.alimentacao, ["slime", "cogumelo", "flor", "morcego-pequeno", "chama-azul"]);
    assert.deepEqual(AREA_MONSTERS.rotina, ["esqueleto", "fantasma", "aranha", "morcego"]);
    assert.deepEqual(AREA_MONSTERS.treino, ["lobo", "javali", "goblin", "diabrete"]);
  });

  test("cada tarefa vira sempre o mesmo monstro, do grupo da área dela", () => {
    for (const area of ["treino", "rotina", "alimentacao"] as const) {
      for (let i = 0; i < 40; i++) {
        const m = monsterFor(area, `k${i}`);
        assert.ok(AREA_MONSTERS[area].includes(m));
        assert.equal(monsterFor(area, `k${i}`), m);
      }
      for (const m of AREA_MONSTERS[area]) assert.ok(`monstros/${m}` in SPRITES, m);
    }
    const all = Object.values(AREA_MONSTERS).flat();
    assert.equal(new Set(all).size, 13, "os 13 monstros da prancha, cada um num grupo só");
  });

  test("alvos de toque de pelo menos 44 px CSS mesmo com 1,5 px de tela por pixel da arte; os 3 botões não se sobrepõem", () => {
    const compact = stageFor(360, 740, 2)!; // Android compacto
    assert.equal(compact.css, 1.5);
    const L = battleLayout(compact, model([]));
    const hits = [L.sword, L.house, L.shop].map((r) => touchRect(r, compact));
    for (const h of hits) {
      assert.ok(h.w * compact.css >= 44 && h.h * compact.css >= 44, JSON.stringify(h));
      assert.ok(h.x >= 0 && h.y >= 0 && h.x + h.w <= compact.W && h.y + h.h <= compact.H);
    }
    for (let i = 1; i < hits.length; i++) assert.ok(hits[i]!.y >= hits[i - 1]!.y + hits[i - 1]!.h, "sem sobreposição");
    const style = over({ x: 10, y: 10, w: 24, h: 24 }, compact);
    assert.ok(parseFloat(String(style.width)) >= 44 && parseFloat(String(style.height)) >= 44);
    const big = touchRect({ x: 10, y: 10, w: 80, h: 60 }, compact);
    assert.deepEqual(big, { x: 10, y: 10, w: 80, h: 60 }, "o que já é grande fica igual");
  });

  test("as imagens da batalha incluem os monstros que vão se desfazer (já derrotados, fora da onda de pé)", () => {
    const s = phone;
    const L = battleLayout(s, model([]));
    const gone = { key: "x", sprite: "monstros/slime" as const, x: 100, y: 300, scale: 2, xp: 10 };
    assert.ok(!battleSprites(L).includes("monstros/slime"));
    assert.ok(battleSprites(L, [gone]).includes("monstros/slime"));
  });

  test("na mesma onda, o monstro só repete quando a área tem mais tarefas que monstros", () => {
    const wave = [...Array.from({ length: 4 }, (_, i) => ({ key: `a${i}`, area: "alimentacao" as const })), ...Array.from({ length: 6 }, (_, i) => ({ key: `r${i}`, area: "rotina" as const }))];
    const m = monstersForWave(wave);
    const food = wave.filter((t) => t.area === "alimentacao").map((t) => m.get(t.key));
    assert.equal(new Set(food).size, 4, "4 tarefas, 4 monstros diferentes");
    const routine = wave.filter((t) => t.area === "rotina").map((t) => m.get(t.key));
    assert.equal(new Set(routine).size, AREA_MONSTERS.rotina.length, "6 tarefas, 4 monstros no grupo (sem o zumbi por enquanto): repetem só os que faltam");
    assert.deepEqual(monstersForWave(wave), m, "igual a cada vez");
  });

  test("as imagens pedidas existem; a interface só usa cores da paleta", () => {
    const m = model([task("treino"), task("rotina")], { pet: "raposa", selected: null });
    const L = battleLayout(phone, m);
    for (const k of battleSprites(L)) assert.ok(k in SPRITES, k);
    const t = m.tasks[0]!;
    const sel = { ...m, selected: t.key, info: { title: "Treino Pull", line: "Esqueleto · Treino · 20 XP", status: "De pé", statusColor: "red" as const, go: "Treino ›" } };
    const Ls = battleLayout(phone, sel);
    const pal = new Set(PALETTE);
    for (const c of colorsOf(battleUi(phone, Ls, sel))) assert.ok(pal.has(c), `#${c.toString(16)}`);
    assert.ok(Ls.go && Ls.info && Ls.go.y >= Ls.info.y);
  });
});

describe("Casa, Equipamento e Lojinha", () => {
  const state = simulate([]);
  test("painéis só com cores da paleta", () => {
    const pal = new Set(PALETTE);
    const pix = [houseUi(phone, { name: "Henrique", state, attributes: attributeStates([]), pet: null }), armoryUi(phone, { sword: state.sword, armor: state.armor, cleanToNext: 5, lossCap: 50 }), shopUi(phone, { balance: 4, owned: ["raposa"], companion: "raposa", selected: "gato" })];
    for (const p of pix) for (const c of colorsOf(p)) assert.ok(pal.has(c), `#${c.toString(16)}`);
  });

  test("lojinha: 9 bichinhos na grade; quem não tem desenho fica 'em breve'", () => {
    for (const s of [phone, short]) {
      const L = shopLayout(s);
      assert.equal(L.cells.length, 9);
      for (const c of L.cells) assert.ok(c.rect.y >= L.panel.y && c.rect.y + c.rect.h <= L.detail.y + 1, `${s.H}: ${c.id}`);
    }
    assert.deepEqual(PETS.filter((p) => !petSprite(p.id, true)).map((p) => p.id), ["capivara", "biscoito", "panda"]);
    const base = { balance: 3, owned: [] as never[], companion: null, selected: null };
    assert.equal(shopAction(base, "gato").kind, "comprar");
    assert.equal(shopAction(base, "lobo").kind, "sem-moedas");
    assert.equal(shopAction(base, "panda").kind, "em-breve");
    assert.equal(shopAction({ ...base, owned: ["gato"], companion: "gato" }, "gato").kind, "deixar");
    assert.equal(shopAction({ ...base, owned: ["gato"], companion: null }, "gato").kind, "levar");
  });
});

describe("fonte", () => {
  test("acentos do português e sinais usados na tela", () => {
    for (const ch of "áàâãéêíóôõúçÁÉÓÇ×›·0123456789") assert.ok(SUPPORTED_CHARS.includes(ch), ch);
    assert.ok(textWidth("Onda limpa!") > 0);
    assert.ok(textWidth(fitText("Um nome de tarefa muito comprido mesmo", 60)) <= 60);
    assert.ok(textWidth("ab", true) > textWidth("ab"));
  });
});
