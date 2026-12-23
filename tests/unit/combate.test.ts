// Combate por categoria (RPG, Etapa 3; docs/rpg-etapa3.md): quem se enfrenta, onde fica, como se move e como se vence.
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { AREA_STRENGTH, enemyFor, missionStrength, SPECIES, STRENGTH, type EnemyId, type Strength } from "../../src/domain/game/bestiario.ts";
import { emptySeen, type EncounterSeen, type VisitInput } from "../../src/domain/game/encontro.ts";
import { EncounterDirector, type ActRunner, type Cue } from "../../src/features/game/anim/encontro.ts";
import { COMBO_GAP, STRIKE, type StrikeStyle } from "../../src/features/game/anim/golpe.ts";
import { deform, type BodyId } from "../../src/features/game/combate/corpos.ts";
import { assignSlots, fieldFor, placed, sizeOf, SLOTS } from "../../src/features/game/combate/disposicao.ts";
import { NPC_IDS } from "../../src/domain/game/missoes.ts";
import { VILLAGERS } from "../../src/features/game/vila/lugares.ts";
import { artFile, CREATURES, creatureRig, HERO, HERO_ART, TIMES, type CreatureId } from "../../src/features/game/combate/elenco.ts";

const pngSize = (file: string) => {
  const b = readFileSync(new URL(`../../public/${file}`, import.meta.url));
  return [b.readUInt32BE(16), b.readUInt32BE(20)];
};
const IDS = Object.keys(CREATURES) as CreatureId[];

describe("quem se enfrenta", () => {
  test("hábito: pequeno, um golpe; refeição: comum, dois; treino: o mais forte, golpe especial; missão: pela recompensa", () => {
    assert.deepEqual([AREA_STRENGTH.rotina, AREA_STRENGTH.alimentacao, AREA_STRENGTH.treino], ["pequeno", "normal", "forte"]);
    assert.deepEqual([STRENGTH.pequeno.hits, STRENGTH.normal.hits, STRENGTH.forte.special], [1, 2, true]);
    assert.deepEqual([missionStrength({ coins: 0 }), missionStrength({ coins: 1 })], ["pequeno", "normal"]);
  });

  test("o inimigo é fixo no dia, muda com os dias, e todos os desenhos aparecem", () => {
    assert.deepEqual(enemyFor("pequeno", "rotina:a", "2026-12-15"), enemyFor("pequeno", "rotina:a", "2026-12-15"));
    const seen = new Set<EnemyId>();
    for (const s of ["pequeno", "normal", "forte"] as Strength[])
      for (let i = 0; i < 600; i++) {
        const e = enemyFor(s, `rotina:item-${i % 20}`, `2026-01-${i}`);
        assert.ok(STRENGTH[s].species.includes(e.species) && SPECIES[e.species].looks.includes(e.id) && e.name.length > 0);
        seen.add(e.id);
      }
    assert.deepEqual([...seen].sort(), Object.values(SPECIES).flatMap((x) => x.looks).sort());
  });

  test("todo desenho existe, com as medidas oficiais (a proporção não muda)", () => {
    for (const id of IDS) {
      assert.ok(existsSync(new URL(`../../public/${artFile(id)}`, import.meta.url)), id);
      assert.deepEqual(pngSize(artFile(id)), [CREATURES[id].w, CREATURES[id].h], id);
      const s = sizeOf(id, fieldFor(390, 779));
      assert.ok(Math.abs(s.w / s.h - CREATURES[id].w / CREATURES[id].h) < 1e-9, id);
    }
    for (const h of Object.values(HERO)) assert.deepEqual(pngSize(`game/combate/${h.file}.png`), [h.w, h.h]);
  });
});

describe("onde cada um fica", () => {
  test("ninguém sai da tela, do celular pequeno ao monitor grande", () => {
    for (const [W, H] of [[320, 504], [390, 779], [412, 850], [740, 296], [820, 1115], [1135, 768], [1690, 1080]] as const) {
      const f = fieldFor(W, H);
      for (const id of IDS)
        for (const spot of [...f.slots, ...f.slotsWithBoss, f.boss]) {
          const s = sizeOf(id, f);
          const p = placed(spot, s.w, f);
          assert.ok(p.x - s.w / 2 >= 0 && p.x + s.w / 2 <= W && p.y <= H && p.y - s.hover - s.h > 0, `${id} em ${W}x${H}`);
        }
    }
  });

  test("quem está em campo não troca de lugar quando outro cai ou chega; o forte fica no centro", () => {
    const wave = [
      { key: "a", strength: "pequeno" as const },
      { key: "b", strength: "forte" as const },
      { key: "c", strength: "normal" as const },
    ];
    const first = assignSlots(new Map(), wave, SLOTS);
    assert.equal(first.get("b"), 1);
    assert.equal(new Set(first.values()).size, 3);
    const next = assignSlots(first, [wave[1]!, wave[2]!, { key: "d", strength: "pequeno" }], SLOTS);
    assert.deepEqual([next.get("b"), next.get("c")], [first.get("b"), first.get("c")]);
    assert.ok(next.has("d") && new Set(next.values()).size === 3);
    const full = assignSlots(new Map(), Array.from({ length: 9 }, (_, i) => ({ key: `k${i}`, strength: "normal" as const })), SLOTS);
    assert.equal(full.size, SLOTS);
  });
});

test("o corpo se mexe por dentro sem sair do lugar: pés no chão, partes por perto, nada parado", () => {
  const all: BodyId[] = [...IDS, ...NPC_IDS, ...HERO_ART];
  for (const id of all) {
    const size = Object.values(HERO).find((h) => h.file === id) ?? ({ ...CREATURES, ...VILLAGERS } as Record<string, { w: number; h: number }>)[id]!;
    const aspect = size.w / size.h;
    let moved = 0;
    for (let t = 0; t < 6000; t += 170)
      for (let i = 0; i <= 8; i++)
        for (let j = 0; j <= 8; j++) {
          const [x, y] = [(i / 8 - 0.5) * aspect, j / 8];
          const p = deform(id, x, y, { t });
          assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y));
          const d = Math.hypot(p.x - x, p.y - y);
          assert.ok(d < 0.3 * Math.max(1, aspect), `${id} em (${x.toFixed(2)}, ${y}) andou ${d.toFixed(2)}`);
          moved = Math.max(moved, d);
          if (y === 0 && Math.abs(x) < 0.12 && !/morcego|chama/.test(id)) assert.ok(Math.abs(p.y) < 0.03, `${id}: pé a ${p.y} do chão`);
        }
    assert.ok(moved > 0.012, `${id} está parado (${moved})`);
  }
});

describe("como se vence, no diretor do encontro", () => {
  const D = "2026-12-15";
  function fight(style: StrikeStyle) {
    const seen: EncounterSeen = { ...emptySeen(D), entered: ["a"], statuses: { a: "pendente" }, order: ["a"] };
    const saved: EncounterSeen[] = [];
    const d = new EncounterDirector(D, seen, async (s) => void saved.push(s));
    const cues: (Cue & { at: number })[] = [];
    const runner: ActRunner = { strikeTarget: () => ({ tx: 100, ty: 100, style }), cue: (c, t) => void cues.push({ ...c, at: t }) };
    const input: VisitInput = { dayKey: D, tasks: [{ key: "a", status: "feito" }], visible: [], boss: null, yesterday: null };
    const cast = { spriteOf: () => "lobo-esquerda", boss: null, rig: () => creatureRig("lobo-esquerda") };
    d.sync(input, cast, 0);
    for (let now = 0; now <= 6000; now += 10) d.update(d.clockAt(now), now, runner, true);
    return { d, cues, saved, again: () => d.sync(input, cast, 6000) };
  }
  const kinds = (cues: readonly Cue[]) => cues.filter((c) => c.kind !== "frame").map((c) => c.kind);

  test("dois golpes: o primeiro só machuca, o segundo derruba; um registro só", () => {
    const { d, cues, saved, again } = fight({ hits: 2, windup: 0 });
    assert.deepEqual(kinds(cues), ["slash", "hurt", "slash", "impact", "defeatEnd"]);
    const [hurt, impact, end] = ["hurt", "impact", "defeatEnd"].map((k) => cues.find((c) => c.kind === k)!.at);
    assert.equal(impact! - hurt!, COMBO_GAP);
    assert.ok(end! - impact! >= TIMES.hit + TIMES.defeat - 20);
    assert.equal(saved.at(-1)!.statuses.a, "feito");
    assert.equal(d.actorList().length, 0);
    again();
    assert.equal(d.presenting, false, "o mesmo evento não luta de novo");
  });

  test("golpe especial: prepara antes de bater e derruba de uma vez", () => {
    const { cues } = fight({ hits: 1, windup: 620 });
    assert.deepEqual(kinds(cues), ["windup", "slash", "impact", "defeatEnd"]);
    assert.equal(cues[1]!.at - cues[0]!.at, 620);
  });

  test("sem estilo, o golpe é o de sempre", () => {
    const { cues, d } = fight({ hits: 1, windup: 0 });
    assert.deepEqual(kinds(cues), ["slash", "impact", "defeatEnd"]);
    assert.equal(d.strikes[0]!.arrive - d.strikes[0]!.go, STRIKE.walk);
  });
});
