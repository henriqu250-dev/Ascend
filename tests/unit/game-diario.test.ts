// Etapa 1.1 (docs/rpg-etapa1-1.md): o diário do jogo no código real de gravação (as ações da Rotina, os repositórios e o
// banco), com o banco em memória do arquivo único. Casos das falhas L1, L2 e L5 e sequências aleatórias de uso.
process.env.TZ = "America/Sao_Paulo";
import { readFileSync } from "node:fs";
import { before, beforeEach, describe, mock, test } from "node:test";
import assert from "node:assert/strict";
import type { AppServices } from "../../src/app/services.ts";
import type { RoutineItem, RoutineItemInput, RoutinePeriod } from "../../src/domain/routine/types.ts";
import { addDays } from "../../src/domain/time/dates.ts";

type State = typeof import("../../src/features/routine/state.ts");
type Load = typeof import("../../src/features/game/load.ts");
type Db = typeof import("../../src/data/db/database.ts");
let S: State;
let L: Load;
let D: Db;
let sv: AppServices;
let today = "2026-12-14";
let n = 0;

before(async () => {
  Object.assign(globalThis, { window: globalThis, location: { protocol: "http:", href: "http://x/" }, document: { documentElement: { dataset: {} } }, addEventListener: () => undefined });
  (globalThis as { IDBKeyRange?: unknown }).IDBKeyRange = class R {
    a: string | null; b: string | null; open: boolean;
    constructor(a: string | null, b: string | null, open = false) { this.a = a; this.b = b; this.open = open; }
    includes(k: string) { return (this.a === null || k >= this.a) && (this.b === null || (this.open ? k < this.b : k <= this.b)); }
    static bound(a: string, b: string) { return new R(a, b); }
    static upperBound(b: string, open = false) { return new R(null, b, open); }
  };
  (0, eval)(readFileSync(new URL("../../tools/single-html-memoria.js", import.meta.url), "utf8"));
  D = await import("../../src/data/db/database.ts");
  S = await import("../../src/features/routine/state.ts");
  L = await import("../../src/features/game/load.ts");
  mock.timers.enable({ apis: ["Date"], now: Date.now() });
});

const clock = (day: string, time = "10:00:00") => { today = day; mock.timers.setTime(new Date(`${day}T${time}-03:00`).getTime()); };

async function fresh() {
  const db = await D.openDatabase({ name: `diario-${n++}` });
  const r = async <T>(file: string, name: string): Promise<T> => ((await import(`../../src/data/repositories/${file}.ts`)) as Record<string, (d: unknown) => T>)[name]!(db);
  sv = {
    db, settings: await r("settingsRepository", "createSettingsRepository"), nutrition: await r("nutritionRepository", "createNutritionRepository"), training: await r("trainingRepository", "createTrainingRepository"),
    routine: await r("routineRepository", "createRoutineRepository"), game: await r("gameRepository", "createGameRepository"), gameDays: await r("gameDaysRepository", "createGameDaysRepository"),
    gameJournal: await r("gameJournalRepository", "createGameJournalRepository"), encounter: await r("encounterRepository", "createEncounterRepository"), missions: await r("missionsRepository", "createMissionsRepository"), gameEvents: await r("gameEventsRepository", "createGameEventsRepository"),
  } as unknown as AppServices;
  clock("2026-12-14");
  await open(today);
}
async function game() {
  const g = await L.loadGame(sv, new Date(), "America/Sao_Paulo", 1);
  const totals: Record<string, number> = {};
  for (const a of g.days.flatMap((d) => d.awards)) totals[a.attribute] = (totals[a.attribute] ?? 0) + a.xp;
  return { g, totals, level: g.state.level, xp: g.state.xp };
}
/** Fecha e abre o app num dia. */
async function open(day: string) { clock(day); await game(); await S.loadRoutine(sv.routine, day); }

const input = (o: Partial<RoutineItemInput> = {}): RoutineItemInput => ({ name: "Tarefa", kind: "habito", period: "dia", times: 1, weekdays: null, dueWeekday: null, dueMonthDay: null, time: null, onceDate: null, attribute: null, ...o });
const all = () => S.routineStore.get().items;
const named = (name: string) => all().find((i) => i.name === name)!;
const inputOf = (i: RoutineItem): RoutineItemInput => ({ name: i.name, kind: i.kind, period: i.period, times: i.times, weekdays: i.weekdays, dueWeekday: i.dueWeekday, dueMonthDay: i.dueMonthDay, time: i.time, onceDate: i.onceDate, attribute: i.attribute });
const edit = (name: string, o: Partial<RoutineItemInput>, identity?: { continues: string | null }) => S.updateItem(sv, named(name), { ...inputOf(named(name)), ...o }, identity);
/** Quem usa o app responde "é a mesma" quando o nome é de uma excluída. */
async function theSame(name: string) { const [c] = await S.sameNameCandidates(sv, name); return c && { continues: c.activity }; }
async function mark(item: RoutineItem, count: number) {
  const { rowsFor } = await import("../../src/domain/routine/routine.ts");
  const row = rowsFor(item.period, all(), S.routineStore.get().checks, { today, weekStartsOn: 1, minutes: 600 }).find((r) => r.item.id === item.id);
  if (row) await S.setCount(sv, row, count);
}

describe("diário do jogo", () => {
  beforeEach(fresh);

  test("marcar, desmarcar e remarcar: o XP entra, sai e entra uma vez; depois de editada, desmarcar também devolve", async () => {
    await S.createItem(sv, input({ name: "Ler", attribute: "sabedoria" }));
    for (const [c, want] of [[1, 10], [0, undefined], [1, 10]] as const) { await mark(named("Ler"), c); assert.equal((await game()).totals.sabedoria, want); }
    await edit("Ler", { attribute: "social" });
    assert.deepEqual((await game()).totals, { sabedoria: 10 }, "feita como Sabedoria");
    await mark(named("Ler"), 0);
    assert.deepEqual((await game()).totals, {}, "desmarcada");
    await mark(named("Ler"), 1);
    assert.deepEqual((await game()).totals, { social: 10 }, "concluída de novo, agora como Social");
  });

  test("L1 nos dois sentidos: diminuir as vezes conclui e rende; aumentar não tira o que já rendeu", async () => {
    await S.createItem(sv, input({ name: "Meditar", period: "semana", times: 2 }));
    await mark(named("Meditar"), 1);
    await edit("Meditar", { times: 1 });
    assert.equal((await game()).totals.disciplina, 25, "no mesmo dia");
    await edit("Meditar", { times: 3 });
    assert.equal((await game()).totals.disciplina, 25);
    await open("2026-12-16");
    await mark(named("Meditar"), 3);
    await open("2026-12-22");
    const end = await game();
    assert.deepEqual([end.totals.disciplina, end.g.days.reduce((s, d) => s + d.bonusLoss, 0)], [25, 0]);
  });

  test("L1: diminuir as vezes num dia seguinte rende no dia da edição, uma vez, e fica gravado nele", async () => {
    await S.createItem(sv, input({ name: "Meditar", period: "semana", times: 2 }));
    await mark(named("Meditar"), 1);
    await open("2026-12-16");
    await edit("Meditar", { times: 1 });
    await open("2026-12-22");
    const { g, totals } = await game();
    assert.equal(totals.disciplina, 25);
    assert.deepEqual(g.days.filter((d) => d.awards.length > 0).map((d) => d.dayKey), ["2026-12-16"]);
  });

  test("L1: diminuir as vezes depois que a semana acabou não muda a semana fechada", async () => {
    await S.createItem(sv, input({ name: "Meditar", period: "semana", times: 2 }));
    await mark(named("Meditar"), 1);
    await open("2026-12-21");
    const closed = (await game()).g.days.slice(0, 7);
    await edit("Meditar", { times: 1 });
    const now = await game();
    assert.deepEqual(now.g.days.slice(0, 7), closed);
    assert.deepEqual(now.totals, {});
  });

  test("L2: qualquer troca de período não rende no mesmo trecho; no trecho seguinte volta a render", async () => {
    for (const [from, to] of [["dia", "semana"], ["dia", "mes"], ["semana", "mes"], ["semana", "dia"], ["mes", "semana"], ["mes", "dia"]] as [RoutinePeriod, RoutinePeriod][]) {
      await fresh();
      await S.createItem(sv, input({ name: "X", period: from }));
      await mark(named("X"), 1);
      const once = (await game()).totals;
      await open("2026-12-15");
      await edit("X", { period: to });
      await mark(named("X"), 1);
      assert.deepEqual((await game()).totals, once, `${from} → ${to}, no dia seguinte`);
      await open("2027-01-04");
      await mark(named("X"), 1);
      assert.ok((await game()).totals.disciplina! > once.disciplina!, `${from} → ${to}, semana e mês novos`);
    }
  });

  test("L2: criada de novo, a tarefa continua a mesma; duas vivas com o mesmo nome são duas; outro nome é outra", async () => {
    await S.createItem(sv, input({ name: "Faxina", period: "semana" }));
    const first = named("Faxina");
    await S.createItem(sv, input({ name: "Faxina", period: "semana" }));
    assert.notEqual(all()[1]!.activity, first.activity, "vivas ao mesmo tempo: atividades diferentes");
    await S.removeItem(sv, all()[1]!.id);
    await mark(first, 1);
    await edit("Faxina", { name: "Limpeza" });
    await S.removeItem(sv, named("Limpeza").id);
    for (const [name, same] of [["  FAXINA ", true], ["limpéza", true], ["Lavar roupa", false]] as const) {
      const item = await S.createItem(sv, input({ name, period: "semana" }), same ? { continues: first.activity } : undefined);
      assert.equal(item.activity === first.activity, same, name);
      await mark(item, 1);
      assert.equal((await game()).totals.disciplina, same ? 25 : 50, name);
      await S.removeItem(sv, item.id);
    }
  });

  test("L2: criar com outro nome e depois renomear para o da excluída também é a mesma", async () => {
    await S.createItem(sv, input({ name: "Faxina", period: "semana" }));
    await mark(named("Faxina"), 1);
    await S.removeItem(sv, named("Faxina").id);
    await S.createItem(sv, input({ name: "Provisória", period: "semana" }));
    await edit("Provisória", { name: "Faxina" }, await theSame("Faxina"));
    await mark(named("Faxina"), 1);
    assert.equal((await game()).totals.disciplina, 25);
  });

  test("L5: criada e excluída hoje não deixa rastro; a que já existia impede o dia perfeito, mas não tira XP nem vida", async () => {
    await S.createItem(sv, input({ name: "Ler" }));
    await S.createItem(sv, input({ name: "Correr" }));
    await open("2026-12-15");
    await mark(named("Ler"), 1);
    await mark(named("Correr"), 1);
    const perfect = await game();
    await S.createItem(sv, input({ name: "Engano" }));
    await S.removeItem(sv, named("Engano").id);
    assert.deepEqual([(await game()).level, (await game()).xp], [perfect.level, perfect.xp]);
    await open("2026-12-16");
    await mark(named("Ler"), 1);
    const before = await game();
    await S.removeItem(sv, named("Correr").id);
    assert.equal((await game()).level, before.level);
    await open("2026-12-17");
    const day = (await game()).g.state.days[2]!;
    assert.deepEqual([day.outcome, day.xpLost, day.hpLost, day.levelAfter], ["incompleta", 0, 0, before.level]);
    await mark(named("Ler"), 1);
    assert.equal((await game()).level, before.level + 1, "no dia seguinte a rotina nova já vale para o dia perfeito");
  });

  test("L5: voltar atrás na edição devolve a chance do dia perfeito", async () => {
    await S.createItem(sv, input({ name: "Ler", times: 3 }));
    await S.createItem(sv, input({ name: "Correr" }));
    await open("2026-12-15");
    const start = (await game()).level;
    await mark(named("Ler"), 1);
    await edit("Ler", { times: 1 });
    await edit("Ler", { attribute: "social" });
    await S.setPaused(sv, named("Correr"), true);
    assert.equal((await game()).level, start);
    await S.setPaused(sv, named("Correr"), false);
    await mark(named("Correr"), 1);
    await edit("Ler", { times: 3 });
    assert.equal((await game()).level, start, "ainda falta");
    await mark(named("Ler"), 3);
    assert.equal((await game()).level, start + 1);
  });

  test("sequências aleatórias: nada rende duas vezes, editar não tira nem dá nível, e dia fechado não muda", async () => {
    let seed = 20261222;
    const rnd = (k: number) => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return Math.floor((seed / 2 ** 32) * k); };
    const pick = <T>(l: readonly T[]) => l[rnd(l.length)]!;
    const names = ["Ler", "Correr", "Faxina", "Estudar"];
    const periods: RoutinePeriod[] = ["dia", "dia", "semana", "mes"];
    const attributes = ["forca", "social", null] as const;
    for (let round = 0; round < 6; round++) {
      await fresh();
      let closed = new Map<string, string>();
      for (let step = 0; step < 45; step++) {
        const before = await game();
        const count = (g: typeof before) => g.g.days.flatMap((d) => d.awards).length;
        const items = all();
        const op = items.length === 0 ? "criar" : pick(["criar", "marcar", "marcar", "marcar", "desmarcar", "editar", "editar", "excluir", "pausar", "virar"]);
        const item = pick(items.length ? items : [null as never]);
        const trail = `rodada ${round}, passo ${step}, ${op} ${item?.name ?? ""} em ${today}`;
        if (op === "criar") {
          const living = new Set(items.map((i) => i.name));
          const name = names.find((x) => !living.has(x));
          if (name) await S.createItem(sv, input({ name, period: pick(periods), times: 1 + rnd(2), attribute: pick(attributes) }), await theSame(name));
        } else if (op === "marcar") await mark(item, item.times);
        else if (op === "desmarcar") await mark(item, 0);
        else if (op === "editar") await S.updateItem(sv, item, { ...inputOf(item), period: pick(periods), times: 1 + rnd(3), attribute: pick(attributes) });
        else if (op === "excluir") await S.removeItem(sv, item.id);
        else if (op === "pausar") await S.setPaused(sv, item, !item.paused);
        else await open(addDays(today, 1 + rnd(4)));
        const after = await game();
        // 1. Uma atividade não rende duas vezes no mesmo trecho.
        const spans = new Map<string, Array<[string, string, string]>>();
        for (const d of after.g.days) for (const a of d.awards) {
          const [activity, period] = [a.key.slice(0, a.key.lastIndexOf("|")), a.key.slice(a.key.lastIndexOf("|") + 1)];
          const span: [string, string, string] = period.startsWith("S") ? [period.slice(1), addDays(period.slice(1), 6), d.dayKey] : period.startsWith("M") ? [`${period.slice(1)}-01`, `${period.slice(1)}-31`, d.dayKey] : [period, period, d.dayKey];
          for (const o of spans.get(activity) ?? []) assert.ok(!(span[2] >= o[0] && span[2] <= o[1]) && !(o[2] >= span[0] && o[2] <= span[1]), `${trail}: ${a.key} repete ${o.join("/")}`);
          spans.set(activity, [...(spans.get(activity) ?? []), span]);
        }
        // 2. Editar, pausar e excluir não apagam XP de atributo já ganho, nem dão dia perfeito a um dia incompleto.
        if (op === "editar" || op === "excluir" || op === "pausar") {
          for (const [k, v] of Object.entries(before.totals)) assert.ok((after.totals[k] ?? 0) >= v, `${trail}: ${k} caiu de ${v} para ${after.totals[k] ?? 0}`);
          assert.ok(count(after) - count(before) <= (op === "editar" ? 1 : 0), `${trail}: rendeu ao mexer`);
          const clean = (g: typeof before) => g.g.state.days.at(-1)!.outcome === "limpa";
          const existed = items.some((i) => i.period === "dia" && !i.paused && i.createdAt.slice(0, 10) < today);
          if (existed && !clean(before) && op !== "editar") assert.ok(!clean(after) || (before.g.days.at(-1)!.wave.some((t) => t.status === "pendente" && items.find((i) => `rotina:${i.id}` === t.key)!.createdAt.slice(0, 10) === today)), `${trail}: virou perfeito`);
        }
        // 3. Dia fechado não muda.
        const now = new Map((await sv.gameDays.load()).map((f) => [f.dayKey, JSON.stringify(f)]));
        for (const [k, v] of closed) assert.equal(now.get(k), v, `${trail}: ${k} mudou`);
        closed = now;
      }
    }
  });
});
