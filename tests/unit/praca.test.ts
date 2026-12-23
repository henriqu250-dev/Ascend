// A praça dinâmica (domain/game/praca.ts e data/repositories/squareRepository.ts): sorteio, limite, variedade, horário
// gravado, missão, relógio e duas abas.
process.env.TZ = "America/Sao_Paulo";
import { readFileSync } from "node:fs";
import { before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { NPC_IDS, type NpcId } from "../../src/domain/game/missoes.ts";
import { GAP_MAX, GAP_MIN, isSquareState, MAX_PRESENT, SPOT_COUNT, squareAt, type SquareState } from "../../src/domain/game/praca.ts";
import type { SquareRepository } from "../../src/data/repositories/squareRepository.ts";
import { SPOTS } from "../../src/features/game/vila/lugares.ts";

const HOUR = 3_600_000;
const T0 = new Date("2026-12-22T10:00:00-03:00").getTime();
/** Sorteio repetível. */
function dice(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const names = (s: SquareState) => s.here.map((r) => r.npc);
/** Uma chegada por vez, na hora exata de cada uma. */
function* arrivals(seed: number, count: number, host: NpcId | null = null) {
  const random = dice(seed);
  let s = squareAt(null, T0, host, random);
  yield { before: null as SquareState | null, after: s, at: T0 };
  for (let i = 0; i < count; i++) {
    const [before, at] = [s, s.nextAt];
    s = squareAt(before, at, host, random);
    yield { before, after: s, at };
  }
}

describe("sorteio", () => {
  test("em milhares de chegadas: até três, um ou dois por vez, sem repetido, cada um num ponto só, de 2 a 4 horas", () => {
    assert.equal(SPOTS.length, SPOT_COUNT);
    const [counts, gaps, spots] = [new Set<number>(), [] as number[], new Set<number>()];
    for (let seed = 1; seed <= 40; seed++)
      for (const { before, after, at } of arrivals(seed, 100)) {
        assert.ok(isSquareState(after));
        assert.ok(after.here.length >= 1 && after.here.length <= MAX_PRESENT);
        const came = after.here.filter((r) => !before?.here.includes(r));
        assert.ok(came.length === 1 || came.length === 2, `${came.length} chegaram`);
        assert.ok(came.every((r) => r.since === at && !before?.here.some((b) => b.npc === r.npc)), "quem chega não estava lá");
        // quem fica não muda de ponto; e só sai alguém se não coubesse
        const gone = (before?.here ?? []).filter((r) => !after.here.includes(r));
        assert.equal(gone.length, Math.max(0, (before?.here.length ?? 0) + came.length - MAX_PRESENT));
        assert.deepEqual(gone, (before?.here ?? []).slice(0, gone.length), "sai quem está há mais tempo");
        counts.add(came.length);
        gaps.push(after.nextAt - at);
        for (const r of came) spots.add(r.spot);
      }
    assert.deepEqual([...counts].sort(), [1, 2]);
    assert.ok(Math.min(...gaps) >= GAP_MIN && Math.max(...gaps) <= GAP_MAX);
    assert.ok(Math.min(...gaps) < 2.1 * HOUR && Math.max(...gaps) > 3.9 * HOUR, "usa a faixa toda");
    assert.equal(spots.size, SPOT_COUNT);
  });

  test("variedade: quem saiu há pouco espera, e em poucos dias passam todos", () => {
    for (let seed = 1; seed <= 40; seed++) {
      const last = new Map<NpcId, number>();
      const seen = new Set<NpcId>();
      let i = 0;
      for (const { before, after } of arrivals(seed, 60)) {
        for (const r of before?.here ?? []) if (!after.here.includes(r)) last.set(r.npc, i);
        for (const r of after.here)
          if (!before?.here.includes(r)) {
            const absent = NPC_IDS.filter((n) => !before?.here.some((b) => b.npc === n));
            const waitingLonger = absent.filter((n) => (before?.left[n] ?? -Infinity) < (before?.left[r.npc] ?? -Infinity)).length;
            assert.ok(waitingLonger < 5, `${r.npc} voltou na frente de ${waitingLonger}`);
          }
        if (i++ < 25) for (const n of names(after)) seen.add(n);
      }
      assert.equal(seen.size, NPC_IDS.length, `semente ${seed}: ${[...seen]}`);
    }
  });
});

describe("tempo", () => {
  test("antes da hora nada muda, por mais que se abra a vila; na hora, uma chegada só", () => {
    const random = dice(7);
    const s = squareAt(null, T0, null, random);
    for (let t = T0; t < s.nextAt; t += 60_000) assert.equal(squareAt(s, t, null, random), s);
    const next = squareAt(s, s.nextAt, null, random);
    assert.notEqual(next, s);
    assert.equal(squareAt(next, s.nextAt, null, random), next);
  });

  test("app fechado: ao voltar, o resultado é o mesmo de quem ficou olhando", () => {
    for (const hours of [3, 9, 24, 70]) {
      const [a, b] = [dice(hours), dice(hours)];
      let watched = squareAt(null, T0, null, a);
      const start = squareAt(null, T0, null, b);
      for (let t = T0; t <= T0 + hours * HOUR; t += 60_000) watched = squareAt(watched, t, null, a);
      const back = squareAt(start, T0 + hours * HOUR, null, b);
      assert.deepEqual(back, watched);
      assert.ok(back.nextAt > T0 + hours * HOUR);
    }
  });

  test("um ano fora, e o relógio do aparelho atrasado", () => {
    const random = dice(3);
    const s = squareAt(null, T0, null, random);
    const year = squareAt(s, T0 + 365 * 24 * HOUR, null, random);
    assert.ok(isSquareState(year) && year.nextAt > T0 + 365 * 24 * HOUR && year.nextAt <= T0 + 365 * 24 * HOUR + GAP_MAX);
    const back = squareAt(year, T0, null, random);
    assert.deepEqual(back.here, year.here, "ninguém chega por causa do relógio");
    assert.ok(back.nextAt >= T0 + GAP_MIN && back.nextAt <= T0 + GAP_MAX);
  });

  test("04:00 não é nada de especial para a praça", () => {
    const random = dice(5);
    const at = (t: string) => new Date(`2026-12-23T${t}-03:00`).getTime();
    const s = squareAt(null, at("03:30:00"), null, random);
    assert.equal(squareAt(s, at("04:00:01"), null, random), s);
  });
});

describe("missões", () => {
  test("quem tem a missão vem com ela, uma vez, sem mexer no horário, e fica enquanto ela durar", () => {
    for (let seed = 1; seed <= 40; seed++) {
      const random = dice(seed);
      let s = squareAt(null, T0, null, random);
      while (s.here.length < MAX_PRESENT) s = squareAt(s, s.nextAt, null, random);
      const host = NPC_IDS.find((n) => !names(s).includes(n))!;
      const now = s.nextAt - 60_000;
      const next = squareAt(s, now, host, random);
      assert.ok(names(next).includes(host) && next.here.length === MAX_PRESENT);
      assert.equal(next.nextAt, s.nextAt);
      assert.equal(squareAt(next, now, host, random), next, "abrir de novo não traz mais ninguém");
      let t = next;
      for (let i = 0; i < 50; i++) {
        t = squareAt(t, t.nextAt, host, random);
        assert.ok(names(t).includes(host) && t.here.length <= MAX_PRESENT && new Set(names(t)).size === t.here.length);
      }
      for (let i = 0; i < 4; i++) t = squareAt(t, t.nextAt, null, random);
      assert.ok(!names(t).includes(host) || t.here.find((r) => r.npc === host)!.since > now, "sem a missão, volta a revezar");
    }
  });
});

describe("gravação", () => {
  let repo: (name: string) => Promise<SquareRepository>;
  before(async () => {
    Object.assign(globalThis, { window: globalThis, location: { protocol: "http:", href: "http://x/" }, document: { documentElement: { dataset: {} } }, addEventListener: () => undefined });
    (globalThis as { IDBKeyRange?: unknown }).IDBKeyRange = class R {
      static bound() { return new R(); }
      static upperBound() { return new R(); }
      includes() { return true; }
    };
    (0, eval)(readFileSync(new URL("../../tools/single-html-memoria.js", import.meta.url), "utf8"));
    const { openDatabase } = await import("../../src/data/db/database.ts");
    const { createSquareRepository } = await import("../../src/data/repositories/squareRepository.ts");
    repo = async (name) => createSquareRepository(await openDatabase({ name }));
  });

  test("continua de onde parou, e duas abas ao mesmo tempo fazem uma chegada só", async () => {
    const random = dice(11);
    const r = await repo("praca");
    const [a, b] = await Promise.all([r.visit(new Date(T0), null, random), r.visit(new Date(T0), null, random)]);
    assert.deepEqual(a, b);
    assert.deepEqual(await r.visit(new Date(a.nextAt - 1), null, random), a, "reabrir antes da hora");
    const [c, d] = await Promise.all([r.visit(new Date(a.nextAt), null, random), r.visit(new Date(a.nextAt), null, random)]);
    assert.deepEqual(c, d);
    assert.notDeepEqual(c.here, a.here);
  });

  test("registro estragado vale como praça nova", () => {
    const s = squareAt(null, T0, "mago", dice(1));
    const r = s.here[0]!;
    for (const bad of [null, {}, { ...s, nextAt: "x" }, { ...s, here: [r, r] }, { ...s, here: [{ ...r, npc: "rei" }] }, { ...s, here: [{ ...r, spot: 10 }] }, { ...s, left: { rei: 1 } }]) assert.equal(isSquareState(bad), false);
  });
});
