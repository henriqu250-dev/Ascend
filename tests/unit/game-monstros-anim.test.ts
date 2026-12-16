// Monstros vivos, fase 1 (docs/monstros-animacao.md, seção 6.2): cada monstro na tela é um ator com 7 estados
// (hidden, spawn, entrance, idle, attack, hit, defeat) na máquina de estados da Etapa 1. Sem quadros novos ainda
// (fase 2): todos usam o rig "parado" (a pose oficial), e as transições já seguem as regras.
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { MonsterActor, MONSTER_STATES } from "../../src/features/game/anim/monstros/actor.ts";
import { rigFor, stillRig } from "../../src/features/game/anim/monstros/registro.ts";
import { bossSprite, monsterSprite, AREA_MONSTERS } from "../../src/features/game/sprites/cast.ts";
import { BOSSES } from "../../src/domain/game/rules.ts";

const sprites = [...Object.values(AREA_MONSTERS).flat().map(monsterSprite), ...BOSSES.map(bossSprite)];
const actor = (t = 0) => new MonsterActor("k", "monstros/slime", stillRig(), t);

describe("ator do monstro", () => {
  test("os 7 estados existem para todo monstro e todo chefe", () => {
    assert.deepEqual([...MONSTER_STATES], ["hidden", "spawn", "entrance", "idle", "attack", "hit", "defeat"]);
    for (const s of sprites) {
      const rig = rigFor(s);
      for (const st of MONSTER_STATES) assert.ok(rig.states[st], `${s}: ${st}`);
    }
  });

  test("transições permitidas e recusadas", () => {
    const a = actor();
    assert.equal(a.state, "hidden");
    assert.equal(a.to("attack", 0), false, "escondido não ataca");
    assert.equal(a.to("entrance", 0), false, "a entrada passa pelo surgir");
    assert.equal(a.to("spawn", 0), true);
    assert.equal(a.to("idle", 0), false, "surgindo não pula para a espera");
    assert.equal(a.to("entrance", 0), true);
    assert.equal(a.to("hit", 10), false, "não apanha no meio da entrada");
    assert.equal(a.to("idle", 20), true, "pular: da entrada direto para a espera");
    assert.equal(a.to("attack", 30), true);
    assert.equal(a.to("hit", 35), false, "no meio do ataque não apanha (ataque e dano nunca se cruzam)");
    assert.equal(a.to("idle", 38), true);
    assert.equal(a.to("hit", 40), true);
    assert.equal(a.to("defeat", 50), true);
    assert.equal(a.to("idle", 60), false, "derrotado não levanta");
    const b = actor();
    assert.equal(b.to("idle", 0), true, "já apresentado: aparece direto na espera");
  });

  test("a entrada termina sozinha na espera, com o evento de fim", () => {
    const a = actor();
    a.to("spawn", 0);
    const ev = a.update(600);
    assert.equal(a.state, "idle");
    assert.ok(ev.some((e) => e.state === "entrance" && e.name === "fim"));
  });

  test("a derrota termina escondida e não volta", () => {
    const a = actor();
    a.to("idle", 0);
    a.to("defeat", 10);
    a.update(5000);
    assert.equal(a.state, "hidden");
    a.update(60000);
    assert.equal(a.state, "hidden");
    assert.equal(a.to("hit", 60000), false);
  });

  test("a espera não termina nunca (loop)", () => {
    const a = actor();
    a.to("idle", 0);
    const ev = a.update(3_600_000);
    assert.equal(a.state, "idle");
    assert.deepEqual(ev.filter((e) => e.name === "fim"), []);
  });

  test("com o rig parado, a pose oficial só é desenhada na espera, no ataque e no dano (a entrada e a derrota são efeitos)", () => {
    const a = actor();
    assert.equal(a.visible(), false);
    a.to("spawn", 0);
    assert.equal(a.visible(), false);
    a.to("entrance", 0);
    assert.equal(a.visible(), false);
    a.to("idle", 1);
    assert.equal(a.visible(), true);
    a.to("defeat", 2);
    assert.equal(a.visible(), false);
    assert.equal(a.frame(3), 0);
  });
});
