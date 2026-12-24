// Apoio dos testes que usam o código real de gravação (ações da Rotina, repositórios e banco), com o banco em memória do
// arquivo único e o relógio do teste.
process.env.TZ = "America/Sao_Paulo";
import { readFileSync } from "node:fs";
import { mock } from "node:test";
import type { AppServices } from "../../../src/app/services.ts";
import type { RoutineCheck, RoutineItem, RoutineItemInput } from "../../../src/domain/routine/types.ts";

Object.assign(globalThis, { window: globalThis, location: { protocol: "http:", href: "http://x/" }, document: { documentElement: { dataset: {} } }, addEventListener: () => undefined });
(globalThis as { IDBKeyRange?: unknown }).IDBKeyRange = class R {
  a: string | null; b: string | null; open: boolean;
  constructor(a: string | null, b: string | null, open = false) { this.a = a; this.b = b; this.open = open; }
  includes(k: string) { return (this.a === null || k >= this.a) && (this.b === null || (this.open ? k < this.b : k <= this.b)); }
  static bound(a: string, b: string) { return new R(a, b); }
  static upperBound(b: string, open = false) { return new R(null, b, open); }
};
// O banco em memória adia cada resposta com setTimeout(0), que espera pelo menos 1 ms; aqui a vez seguinte basta.
const later = globalThis.setTimeout;
(globalThis as { setTimeout: unknown }).setTimeout = (f: () => void, ms?: number, ...rest: unknown[]) => (ms ? (later(f, ms, ...rest) as unknown as { unref(): unknown }).unref() : setImmediate(f));
(0, eval)(readFileSync(new URL("../../../tools/single-html-memoria.js", import.meta.url), "utf8"));

const { openDatabase } = await import("../../../src/data/db/database.ts");
const { requestToPromise } = await import("../../../src/data/db/idb.ts");
const { rowsFor } = await import("../../../src/domain/routine/routine.ts");
const { logicalDayKey } = await import("../../../src/domain/time/dates.ts");
export const S = await import("../../../src/features/routine/state.ts");
export const L = await import("../../../src/features/game/load.ts");
mock.timers.enable({ apis: ["Date"], now: Date.now() });

const ZONE = "America/Sao_Paulo";
let n = 0;
export const today = () => logicalDayKey(new Date(), ZONE);
export const clock = (day: string, time = "10:00:00") => mock.timers.setTime(new Date(`${day}T${time}-03:00`).getTime());

export async function services(): Promise<AppServices> {
  const db = await openDatabase({ name: `real-${n++}` });
  const r = async <T>(name: string): Promise<T> => ((await import(`../../../src/data/repositories/${name}Repository.ts`)) as Record<string, (d: unknown) => T>)[`create${name[0]!.toUpperCase()}${name.slice(1)}Repository`]!(db);
  const names = ["settings", "nutrition", "training", "routine", "game", "gameDays", "gameJournal", "missions", "gameEvents", "encounter", "backupLog"];
  return { db, ...Object.fromEntries(await Promise.all(names.map(async (x) => [x, await r(x)] as const))) } as unknown as AppServices;
}

/** Um aparelho novo, com o jogo começando no dia pedido. */
export async function fresh(day = "2026-12-14"): Promise<AppServices> {
  const sv = await services();
  await open(sv, day);
  return sv;
}

export const load = (sv: AppServices) => L.loadGame(sv, new Date(), ZONE, 1);
/** Fecha e abre o app num dia: nenhum gesto. */
export async function open(sv: AppServices, day: string, time?: string): Promise<void> {
  clock(day, time);
  await L.ensureGameDays(sv);
  await load(sv);
  await S.loadRoutine(sv.routine, today());
}

export async function game(sv: AppServices) {
  const g = await load(sv);
  const awards = g.days.flatMap((d) => d.awards.map((a) => `${d.dayKey} ${a.attribute} ${a.xp}`));
  return { g, awards, level: g.state.level, xp: g.state.xp, day: g.days.at(-1)!, result: g.state.days.at(-1)! };
}

export const input = (o: Partial<RoutineItemInput> = {}): RoutineItemInput => ({ name: "Tarefa", kind: "habito", period: "dia", times: 1, weekdays: null, dueWeekday: null, dueMonthDay: null, time: null, onceDate: null, attribute: null, ...o });
export const all = () => S.routineStore.get().items;
export const named = (name: string) => all().find((i) => i.name === name)!;
export const inputOf = (i: RoutineItem): RoutineItemInput => ({ name: i.name, kind: i.kind, period: i.period, times: i.times, weekdays: i.weekdays, dueWeekday: i.dueWeekday, dueMonthDay: i.dueMonthDay, time: i.time, onceDate: i.onceDate, attribute: i.attribute });
export const edit = (sv: AppServices, name: string, o: Partial<RoutineItemInput>, identity?: { continues: string | null }) => S.updateItem(sv, named(name), { ...inputOf(named(name)), ...o }, identity);
export const rowOf = (item: RoutineItem, day = today()) => rowsFor(item.period, all(), S.routineStore.get().checks, { today: day, weekStartsOn: 1, minutes: 600 }).find((r) => r.item.id === item.id);
export async function mark(sv: AppServices, name: string, count: number): Promise<void> {
  const row = rowOf(named(name));
  if (row) await S.setCount(sv, row, count);
}

export async function stored(sv: AppServices) {
  return sv.db.transaction(["routineItems", "routineChecks"], "readonly", async (tx) => ({
    items: (await requestToPromise(tx.objectStore("routineItems").getAll())) as RoutineItem[],
    checks: (await requestToPromise(tx.objectStore("routineChecks").getAll())) as RoutineCheck[],
  }));
}
/** Marcações de tarefas que não existem. */
export async function orphans(sv: AppServices): Promise<string[]> {
  const { items, checks } = await stored(sv);
  const ids = new Set(items.map((i) => i.id));
  return checks.filter((c) => !ids.has(c.itemId)).map((c) => c.id);
}
