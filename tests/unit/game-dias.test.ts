// RPG, Etapa 1: o dia fechado. Depois da virada, nada do que se faz na Rotina, na dieta ou na ficha muda o que o dia
// valeu; o que já deu XP não dá de novo; só um treino pode somar depois.
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { attributeStates } from "../../src/domain/game/attributes.ts";
import { daysToFreeze, isFrozenDay, type FrozenDay } from "../../src/domain/game/days.ts";
import { simulate } from "../../src/domain/game/engine.ts";
import { buildLedger, type GameSources } from "../../src/domain/game/ledger.ts";
import { itemFromInput, nextCheck } from "../../src/domain/routine/routine.ts";
import type { RoutineCheck, RoutineItem, RoutineItemInput } from "../../src/domain/routine/types.ts";
import { addDays, logicalDayKey } from "../../src/domain/time/dates.ts";
import { finishSession } from "../../src/domain/training/session.ts";
import { plusMin, program, start, TZ, unwrap } from "./fixtures/training.ts";

const MON = "2026-11-30";
const at = (day: string, time = "10:00:00") => new Date(`${day}T${time}-03:00`);
const NOW = at("2026-12-21");
const base = (over: Partial<GameSources> = {}): GameSources => ({
  startDay: "2026-12-01", today: "2026-12-21", timeZone: TZ, weekStartsOn: 1, routineItems: [], routineChecks: [], program: null, sessions: [], planMeals: [], activeDietId: null, dayMeals: [], nutritionDays: [], curveFrom: null, ...over,
});
const item = (id: string, over: Partial<RoutineItemInput> = {}): RoutineItem =>
  itemFromInput({ name: id, kind: "habito", period: "dia", times: 1, weekdays: null, dueWeekday: null, dueMonthDay: null, time: null, onceDate: null, attribute: null, ...over }, { id, order: 0, now: at(MON, "08:00:00") });
const check = (it: RoutineItem, key: string, day: string): RoutineCheck => nextCheck(it, key, it.times, day, at(day))!;
/** Uma abertura do app: calcula com o que está gravado e grava o que falta. */
function open(src: GameSources, frozen: FrozenDay[]): { frozen: FrozenDay[]; changes: number; view: unknown; days: ReturnType<typeof buildLedger> } {
  const days = buildLedger({ ...src, frozen });
  const changes = daysToFreeze(days, frozen, NOW);
  const stored = new Map(frozen.map((f) => [f.dayKey, f]));
  for (const { next } of changes) { assert.ok(isFrozenDay(next), next.dayKey); stored.set(next.dayKey, JSON.parse(JSON.stringify(next)) as FrozenDay); }
  const s = simulate(days, src.curveFrom ?? null);
  return { frozen: [...stored.values()].sort((a, b) => (a.dayKey < b.dayKey ? -1 : 1)), changes: changes.length, days, view: { level: s.level, xp: s.xp, hp: s.hp, coins: s.coinsEarned, armor: s.armor, sword: s.sword, attributes: attributeStates(days) } };
}

describe("dia fechado", () => {
  const read = item("ler", { attribute: "sabedoria" });
  const water = item("agua");
  const desk = item("mesa");
  const checks: RoutineCheck[] = [];
  for (let d = "2026-12-01"; d < "2026-12-21"; d = addDays(d, 1)) checks.push(check(read, d, d), check(water, d, d));
  const src = base({ routineItems: [read, water, desk], routineChecks: checks });

  test("a primeira gravação guarda o histórico como ele é, e abrir de novo não muda nem grava nada", () => {
    const plain = simulate(buildLedger(src));
    const first = open(src, []);
    assert.equal(first.changes, 20, "hoje fica aberto");
    assert.deepEqual([(first.view as { level: number }).level, (first.view as { xp: number }).xp], [plain.level, plain.xp]);
    const again = open(src, first.frozen);
    assert.equal(again.changes, 0);
    assert.deepEqual(again.view, first.view);
    assert.deepEqual(again.frozen, first.frozen);
  });

  test("pausar, excluir, trocar o atributo ou os dias de um item não muda o passado", () => {
    const first = open(src, []);
    const without = (id: string) => ({ ...src, routineItems: src.routineItems.filter((i) => i.id !== id), routineChecks: checks.filter((c) => c.itemId !== id) });
    const edit = (it: RoutineItem, p: Partial<RoutineItem>) => ({ ...src, routineItems: src.routineItems.map((i) => (i.id === it.id ? { ...i, ...p } : i)) });
    for (const [what, s] of [
      ["pausar o feito", edit(water, { paused: true })], ["excluir o feito", without("agua")], ["excluir o nunca feito", without("mesa")],
      ["trocar o atributo", edit(read, { attribute: "social" })], ["trocar os dias", edit(desk, { weekdays: [0] })], ["pedir mais vezes", edit(water, { times: 5 })],
      ["virar semanal", edit(water, { period: "semana" })], ["apagar tudo", { ...src, routineItems: [], routineChecks: [] }],
    ] as [string, GameSources][]) assert.deepEqual(open(s, first.frozen).view, first.view, what);
  });

  test("sem a gravação, os mesmos gestos mudavam o nível (o defeito que isto corrige)", () => {
    const level = (s: GameSources) => simulate(buildLedger(s)).level;
    const noDesk = { ...src, routineItems: [read, water] };
    assert.ok(level(noDesk) > level(src) + 10);
  });

  test("hoje continua vivo: desmarcar tira, marcar de novo não soma duas vezes, e o atributo novo vale de hoje em diante", () => {
    const first = open(src, []);
    const done = { ...src, routineChecks: [...checks, check(read, "2026-12-21", "2026-12-21")] };
    const sab = (v: unknown) => (v as { attributes: { id: string; total: number }[] }).attributes.find((a) => a.id === "sabedoria")!.total;
    const soc = (v: unknown) => (v as { attributes: { id: string; total: number }[] }).attributes.find((a) => a.id === "social")!.total;
    assert.deepEqual([src, done, src, done].map((s) => sab(open(s, first.frozen).view)), [200, 210, 200, 210]);
    const swapped = open({ ...done, routineItems: [{ ...read, attribute: "social" }, water, desk] }, first.frozen).view;
    assert.deepEqual([sab(swapped), soc(swapped)], [200, 10]);
  });

  test("semanal feito num dia fechado: desmarcar e refazer depois não dá XP de novo nem tira no fim da semana", () => {
    const weekly = item("feira", { period: "semana" });
    const tue = base({ startDay: "2026-12-14", today: "2026-12-16", routineItems: [weekly], routineChecks: [check(weekly, "S2026-12-14", "2026-12-15")] });
    const a = open(tue, []);
    const undone = open({ ...tue, routineChecks: [] }, a.frozen);
    const redone = open({ ...tue, routineChecks: [check(weekly, "S2026-12-14", "2026-12-16")] }, undone.frozen);
    assert.deepEqual([undone.view, redone.view], [a.view, a.view]);
    const nextWeek = open({ ...tue, today: "2026-12-21", routineChecks: [] }, redone.frozen);
    assert.equal(nextWeek.days.reduce((n, d) => n + d.bonusLoss, 0), 0);
  });

  test("app fechado por vários dias: grava todos na volta; ausência maior que 30 dias espera a próxima atividade", () => {
    const few = open({ ...src, today: "2026-12-26" }, []);
    assert.equal(few.changes, 25);
    const wrongClock = open({ ...src, today: "2027-06-01" }, []);
    assert.equal(wrongClock.frozen.at(-1)!.dayKey, "2026-12-20", "dias que o relógio adiantado inventou não são gravados");
    const back = open({ ...src, today: "2027-06-01", routineChecks: [...checks, check(read, "2027-06-01", "2027-06-01")] }, []);
    assert.equal(back.frozen.at(-1)!.dayKey, "2027-05-31");
  });

  test("relógio atrasado: um dia gravado que ainda não virou é calculado ao vivo", () => {
    const first = open(src, []);
    const late = open({ ...src, today: "2026-12-20", routineChecks: checks.filter((c) => c.lastDay < "2026-12-20") }, first.frozen);
    const last = late.days.at(-1)!;
    assert.deepEqual([last.dayKey, last.closed, last.awards.length], ["2026-12-20", false, 0]);
  });

  test("virada às 04:00: 03:59 ainda é o dia anterior, 04:00 já fecha", () => {
    const on = (time: string) => logicalDayKey(at("2026-12-22", time), TZ);
    assert.deepEqual([on("03:59:59"), on("04:00:00")], ["2026-12-21", "2026-12-22"]);
    const first = open({ ...src, today: on("03:59:59") }, []);
    assert.equal(first.frozen.at(-1)!.dayKey, "2026-12-20");
    assert.equal(open({ ...src, today: on("04:00:00") }, first.frozen).changes, 1);
  });
});

describe("treino depois da virada", () => {
  const p = program(); // segunda, terça, quinta e sexta
  const workout = (day: string, i: number, time = "10:00:00") => { const w = at(day, time); return unwrap(finishSession(start(p, i, w), plusMin(w, 60), plusMin(w, 60))); };
  const wk = (today: string, over: Partial<GameSources>) => base({ startDay: MON, today, program: p, ...over });
  const status = (days: ReturnType<typeof buildLedger>) => days.flatMap((d) => d.wave.map((t) => t.status));

  test("o treino que atravessou as 04:00 entra no dia em que começou, uma vez só", () => {
    const s = unwrap(finishSession(start(p, 0, at("2026-12-01", "03:30:00")), at("2026-12-01", "04:30:00"), at("2026-12-01", "04:30:00")));
    assert.equal(s.dayKey, MON);
    const before = open(wk("2026-12-01", {}), []);
    assert.equal(status(before.days)[0], "perdido");
    const after = open(wk("2026-12-01", { sessions: [s] }), before.frozen);
    assert.deepEqual([status(after.days)[0], after.days[0]!.forca, after.days[0]!.bonusXp, after.changes], ["feito", 3, 0, 1]);
    assert.equal(open(wk("2026-12-01", { sessions: [s] }), after.frozen).changes, 0);
  });

  test("treino em outro dia da semana cobre o dia perdido já fechado e dá Força uma vez", () => {
    const first = open(wk("2026-12-02", {}), []);
    const s = workout("2026-12-02", 0);
    const cover = open(wk("2026-12-02", { sessions: [s] }), first.frozen);
    assert.deepEqual(status(cover.days).slice(0, 2), ["coberto", "perdido"]);
    const later = open(wk("2026-12-07", { sessions: [s] }), cover.frozen);
    assert.equal(later.days.flatMap((d) => d.awards).filter((a) => a.attribute === "forca").length, 1);
    assert.equal(later.days.reduce((n, d) => n + d.bonusXp, 0), 20);
  });

  test("trocar ou arquivar a ficha não mexe nos treinos de dias fechados", () => {
    const sessions = [workout(MON, 0), workout("2026-12-01", 1)];
    const first = open(wk("2026-12-03", { sessions }), []);
    const gone = open(wk("2026-12-07", { sessions, program: null }), first.frozen);
    assert.deepEqual(gone.days.slice(0, 3), first.days.slice(0, 3));
    assert.equal(attributeStates(gone.days).find((a) => a.id === "forca")!.total, 40);
  });
});

test("registro do dia: aceita o que foi gravado e recusa o que está quebrado", () => {
  const { frozen } = open(base({ routineItems: [item("a")], today: "2026-12-03" }), []);
  const ok = frozen[0]!;
  assert.ok(isFrozenDay(ok));
  for (const bad of [
    { ...ok, dayKey: "2026-13-01" }, { ...ok, ledger: { ...ok.ledger, closed: false } }, { ...ok, ledger: { ...ok.ledger, dayKey: "2026-12-02" } },
    { ...ok, awards: [{ key: "x", attribute: "carisma", xp: 1 }] }, { ...ok, awards: [{ key: "x", attribute: "forca", xp: -1 }] },
    { ...ok, awards: [{ key: "x", attribute: "forca", xp: 1 }, { key: "x", attribute: "forca", xp: 1 }] }, { ...ok, closedAt: "ontem" },
  ]) assert.equal(isFrozenDay(bad), false);
});
