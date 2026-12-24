// Modelo de referência da progressão da Rotina: as regras escritas de novo, a partir de docs/rpg-etapa1-1-correcoes.md e sem
// usar o cálculo do jogo, contra as ações reais em sequências sorteadas. Cada passo compara todo o XP e todos os dias
// perfeitos. Mais sorteios: SEED=5 ROUNDS=400 node --test tests/unit/game-modelo.test.ts
import { L, S, all, clock, fresh, input, inputOf, load, open, orphans, rowOf, today } from "./apoio/jogo-real.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import type { AppServices } from "../../src/app/services.ts";
import { addDays } from "../../src/domain/time/dates.ts";

type P = "dia" | "semana" | "mes";
const XP: Record<P, number> = { dia: 10, semana: 25, mes: 50 };
const span = (p: P, d: string): [string, string] => {
  if (p === "dia") return [d, d];
  if (p === "mes") return [`${d.slice(0, 7)}-01`, `${d.slice(0, 7)}-31`];
  const monday = addDays(d, -((new Date(`${d}T12:00:00Z`).getUTCDay() + 6) % 7));
  return [monday, addDays(monday, 6)];
};
const within = (d: string, [a, b]: [string, string]) => d >= a && d <= b;

interface Task { act: string; name: string; period: P; times: number; attr: string; paused: boolean; born: string; order: number }
/** `asked`: quanto a tarefa pedia quando saiu deste período. */
interface Mark { n: number; last: string; asked?: number }
/** Um XP ganho: a atividade, o dia do gesto, o trecho que ele cobre e a marcação que o sustenta. */
interface Grant { act: string; day: string; span: [string, string]; xp: number; attr: string; mark: string; n: number }
interface Gone { task: Task; id: string; marks: Map<string, Mark>; order: number; names: Set<string> }

class Model {
  tasks = new Map<string, Task>();
  marks = new Map<string, Mark>();
  grants: Grant[] = [];
  gone: Gone[] = [];
  names = new Map<string, Set<string>>();
  perfect = new Set<string>();
  /** Quantas vezes o dia de hoje pedia de cada atividade antes da primeira mudança nela (0: não pedia). */
  asked = new Map<string, number>();
  clockNow = 0;
  key = (id: string, p: P, d: string) => `${id}|${p}${span(p, d)[0]}`;
  count = (id: string, d: string) => this.marks.get(this.key(id, this.tasks.get(id)!.period, d))?.n ?? 0;
  covered = (act: string, p: P, d: string) => this.grants.some((g) => g.act === act && (within(g.day, span(p, d)) || within(d, g.span)));
  /** Depois de um gesto numa tarefa: se ela ficou concluída hoje e o trecho está livre, rende. */
  settle(id: string, d: string) {
    const t = this.tasks.get(id)!;
    const m = this.marks.get(this.key(id, t.period, d));
    if (!m || m.n < t.times || m.last !== d || (t.period === "dia" && t.paused) || this.covered(t.act, t.period, d)) return;
    this.grants.push({ act: t.act, day: d, span: span(t.period, d), xp: XP[t.period], attr: t.attr, mark: this.key(id, t.period, d), n: t.times });
  }
  mark(id: string, n: number, d: string) {
    const k = this.key(id, this.tasks.get(id)!.period, d);
    if (n === 0) this.marks.delete(k);
    else this.marks.set(k, { n, last: d });
    this.grants = this.grants.filter((g) => !(g.mark === k && g.day === d && n < g.n));
    this.settle(id, d);
  }
  touch(id: string, d: string) {
    const t = this.tasks.get(id)!;
    if (!this.asked.has(t.act)) this.asked.set(t.act, t.period === "dia" && !t.paused && t.born < d ? t.times : 0);
  }
  /** A marcação que sustenta o XP diário de hoje: a linha dela conta como feita. */
  heldToday = (d: string) => this.grants.filter((g) => g.day === d && g.span[0] === d && g.span[1] === d);
  isPerfect(d: string): boolean {
    const held = this.heldToday(d);
    const rows = [...this.tasks].filter(([, t]) => t.period === "dia" && !t.paused && t.born <= d);
    if (rows.length === 0 && held.length === 0) return false;
    if (!rows.every(([id, t]) => this.count(id, d) >= t.times || held.some((g) => g.mark === this.key(id, "dia", d)))) return false;
    return [...this.asked].every(([act, times]) => {
      if (times === 0) return true;
      const g = held.find((x) => x.act === act);
      if (g && g.n >= times) return true;
      const live = rows.find(([, t]) => t.act === act);
      return live !== undefined && (g ? this.count(live[0], d) : Math.max(live[1].times, this.count(live[0], d))) >= times;
    });
  }
  /** O dia acaba: fica como está. Os dias sem abrir o app só têm o que falta fazer. */
  turn(from: string, to: string) {
    for (let d = from; d < to; d = addDays(d, 1)) {
      if (this.isPerfect(d)) this.perfect.add(d);
      this.asked.clear();
    }
  }
}

const broken = (sv: AppServices): AppServices => ({ ...sv, training: { ...sv.training, loadAll: () => Promise.reject(new Error("ilegível")) } });

test("sequências sorteadas: XP e dias perfeitos iguais aos do modelo de referência, e abrir o app nunca dá nada", async () => {
  let seed = Number(process.env.SEED ?? 20261222);
  const rnd = (k: number) => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return Math.floor((seed / 2 ** 32) * k); };
  const pick = <T>(l: readonly T[]) => l[rnd(l.length)]!;
  const used = new Map<string, number>();
  for (let round = 0; round < Number(process.env.ROUNDS ?? 14); round++) {
    const good = await fresh(pick(["2026-12-14", "2026-12-26", "2027-01-27"]));
    let sv = good;
    const M = new Model();
    const trail: string[] = [];
    const shown = new Set<string>();
    for (let step = 0; step < 45; step++) {
      const d = today();
      const items = all();
      const op = items.length < 2 ? "criar" : pick(["marcar", "marcar", "marcar", "menos", "desmarcar", "editar", "editar", "renomear", "excluir", "criar", "criar", "pausar", "virar", "virar", "tela velha", "relógio", "treino"]);
      const item = items.length > 0 ? pick(items) : null;
      M.clockNow += 1;
      clock(d, `10:00:${String(step).padStart(2, "0")}`); // gestos em instantes diferentes
      let note = item?.name ?? "";
      const seen = sv === good ? await load(good) : null;
      const reads = (g: Awaited<ReturnType<typeof load>>) => JSON.stringify([g.days.flatMap((x) => x.awards), g.state.days.filter((x) => x.outcome === "limpa").map((x) => x.dayKey)]);

      /** Responde à pergunta, se houver, como o usuário: às vezes é a mesma, às vezes não. */
      const answer = async (name: string, forItem = item) => {
        const found = await S.sameNameCandidates(sv, name, op === "criar" ? null : forItem);
        const expected = M.gone.filter((g) => ![...M.tasks.values()].some((t) => t.act === g.task.act) && g.names.has(name));
        if (op === "criar") assert.deepEqual(found.map((c) => c.activity).sort(), expected.map((g) => g.task.act).sort(), `${trail.join("\n")}\n sugestões para ${name}`);
        else for (const c of found) assert.ok(expected.some((g) => g.task.act === c.activity && g.order < M.tasks.get(forItem!.id)!.order), "coexistiram");
        if (found.length === 0) return undefined;
        await assert.rejects(op === "criar" ? S.createItem(sv, input({ name })) : S.updateItem(sv, forItem!, { ...inputOf(forItem!), name }), "sem resposta não grava");
        return { continues: rnd(3) === 0 ? null : pick(found).activity };
      };
      /** A mesma atividade volta com as marcações dos períodos que ainda correm. */
      const resume = (id: string, act: string) => {
        const g = M.gone.find((x) => x.task.act === act)!;
        const t = M.tasks.get(id)!;
        for (const [k, m] of g.marks) {
          const [, p, start] = /\|(dia|semana|mes)(.+)$/.exec(k)! as unknown as [string, P, string];
          if (span(p, d)[0] !== start) continue;
          const completed = p === t.period && m.n < (m.asked ?? g.task.times) && m.n >= t.times;
          M.marks.set(`${id}|${p}${start}`, p !== t.period ? { ...m } : { n: m.n, last: completed ? d : m.last });
          for (const x of M.grants) if (x.mark === k && x.day === d) x.mark = `${id}|${p}${start}`;
        }
        for (const x of M.grants) if (x.day === d && x.mark.startsWith(`${g.id}|`)) x.mark = x.mark.replace(g.id, id);
        t.act = act;
        M.settle(id, d);
      };

      if (op === "criar") {
        const name = pick(["Ler", "Correr", "Faxina", "Estudar"]);
        const o = { name, period: pick(["dia", "dia", "semana", "mes"] as P[]), times: 1 + rnd(3), attribute: pick([null, "forca", "social"] as const) };
        const identity = await answer(name);
        const c = await S.createItem(sv, input(o), identity);
        M.tasks.set(c.id, { act: c.id, name, period: o.period, times: o.times, attr: o.attribute ?? "disciplina", paused: false, born: d, order: M.clockNow });
        M.names.set(identity?.continues ?? c.id, (M.names.get(identity?.continues ?? c.id) ?? new Set()).add(name));
        if (identity?.continues) resume(c.id, identity.continues);
        note = `${JSON.stringify(o)} ${JSON.stringify(identity)}`;
      } else if (op === "marcar" || op === "menos" || op === "desmarcar") {
        const row = rowOf(item!);
        if (!row) continue;
        const old = M.count(item!.id, d);
        const n = op === "marcar" ? Math.min(item!.times, old + 1 + rnd(2)) : op === "menos" ? Math.min(item!.times, old) - 1 : 0;
        if (n < 0 || n === old) continue;
        await S.setCount(sv, row, n);
        M.mark(item!.id, n, d);
        note += ` ${old}→${n}`;
      } else if (op === "editar") {
        const o = { period: pick(["dia", "semana", "mes"] as P[]), times: 1 + rnd(3), attribute: pick([null, "forca", "social"] as const) };
        const t = M.tasks.get(item!.id)!;
        M.touch(item!.id, d);
        const before = { ...t };
        await S.updateItem(sv, item!, { ...inputOf(item!), ...o });
        Object.assign(t, { period: o.period, times: o.times, attr: o.attribute ?? "disciplina" });
        const m = M.marks.get(M.key(item!.id, t.period, d));
        const wanted = before.period === t.period ? before.times : m?.asked;
        if (m && wanted !== undefined && m.n < wanted && m.n >= t.times) m.last = d;
        if (m) delete m.asked;
        const left = M.marks.get(M.key(item!.id, before.period, d));
        if (left && before.period !== t.period) left.asked = before.times;
        M.settle(item!.id, d);
        note += ` ${before.period} ${before.times}× → ${JSON.stringify(o)}`;
      } else if (op === "renomear") {
        const name = pick(["Ler", "Correr", "Faxina", "Estudar"].filter((x) => x !== item!.name));
        const identity = await answer(name);
        const t = M.tasks.get(item!.id)!;
        M.touch(item!.id, d);
        await S.updateItem(sv, item!, { ...inputOf(item!), name }, identity);
        t.name = name;
        M.names.set(identity?.continues ?? t.act, (M.names.get(identity?.continues ?? t.act) ?? new Set()).add(name));
        if (identity?.continues) {
          // O que o dia pedia da tarefa renomeada continua sendo dela.
          if (!M.asked.get(identity.continues)) M.asked.set(identity.continues, M.asked.get(t.act) ?? 0);
          M.asked.delete(t.act);
          resume(item!.id, identity.continues);
        }
        note += ` → ${name} ${JSON.stringify(identity)}`;
      } else if (op === "excluir") {
        const t = M.tasks.get(item!.id)!;
        M.touch(item!.id, d);
        await S.removeItem(sv, item!.id);
        const marks = new Map([...M.marks].filter(([k]) => k.startsWith(`${item!.id}|`)));
        for (const k of marks.keys()) M.marks.delete(k);
        M.gone = M.gone.filter((g) => g.task.act !== t.act).concat({ task: { ...t }, id: item!.id, marks, order: M.clockNow, names: M.names.get(t.act)! });
        M.tasks.delete(item!.id);
      } else if (op === "pausar") {
        const t = M.tasks.get(item!.id)!;
        M.touch(item!.id, d);
        await S.setPaused(sv, item!, !item!.paused);
        t.paused = !t.paused;
        M.settle(item!.id, d);
        note += t.paused ? " pausada" : " retomada";
      } else if (op === "virar") {
        const to = addDays(d, 1 + rnd(4));
        M.turn(d, to);
        clock(to);
        await L.ensureGameDays(sv);
        await S.loadRoutine(sv.routine, to);
        note = to;
      } else if (op === "tela velha") {
        const row = rowOf(item!);
        if (!row) continue;
        const to = addDays(d, 1);
        const n = Math.min(item!.times, row.count + 1);
        clock(to, "04:00:10");
        await S.setCount(sv, row, n);
        M.turn(d, to);
        if (n > row.count) { const c = M.count(item!.id, to); if (c < item!.times) M.mark(item!.id, c + 1, to); }
        await S.loadRoutine(sv.routine, to);
        note += ` ${row.count}→${n}, já em ${to}`;
      } else if (op === "relógio") {
        if (sv !== good) continue;
        await open(good, addDays(d, 1), "04:30:00");
        await open(good, addDays(d, 1), "03:30:00");
        assert.equal(today(), d);
      } else {
        sv = sv === good ? broken(good) : good;
        note = sv === good ? "voltou" : "ilegível";
      }
      used.set(op, (used.get(op) ?? 0) + 1);
      trail.push(`${d} ${op}: ${note}`);
      if (sv !== good) continue; // com o Treino ilegível o jogo não abre: confere tudo quando ele volta
      const g = await load(good);
      const where = `rodada ${round}\n  ${trail.slice(-25).join("\n  ")}`;
      assert.deepEqual(g.days.flatMap((x) => x.awards.map((a) => `${x.dayKey} ${a.xp} ${a.attribute}`)).sort(), M.grants.map((x) => `${x.day} ${x.xp} ${x.attr}`).sort(), `XP, ${where}`);
      assert.deepEqual(g.state.days.filter((x) => x.outcome === "limpa").map((x) => x.dayKey), [...M.perfect, ...(M.isPerfect(today()) ? [today()] : [])].sort(), `dias perfeitos, ${where}`);
      // Etapa 7: um evento por XP ganho, nem a mais nem a menos; a luta já apresentada não volta a ser devida.
      const events = await good.gameEvents.load();
      assert.deepEqual(events.filter((e) => e.state !== "desfeito" && e.dayKey <= today()).map((e) => `${e.dayKey} ${e.id}`).sort(), g.days.flatMap((x) => x.awards.map((w) => `${x.dayKey} ${w.key}`)).sort(), `eventos, ${where}`);
      for (const e of events) assert.ok(e.state !== "pendente" || (e.dayKey === today() && e.shownAt === null), `pendente indevido: ${JSON.stringify(e)}, ${where}`);
      const due = g.events.filter((e) => e.state === "pendente").map((e) => e.id);
      for (const id of due) assert.ok(!shown.has(id), `luta repetida: ${id}, ${where}`);
      if (due.length > 0 && rnd(2) === 0) {
        await good.gameEvents.present(due, new Date());
        for (const id of due) shown.add(id);
      }
      if (seen && op === "virar") assert.equal(reads(g), reads(seen), `abrir deu algo, ${where}`);
      if (seen && op === "relógio") assert.equal(reads(g), reads(seen), `o relógio mudou algo, ${where}`);
      assert.deepEqual(await orphans(good), [], where);
    }
  }
  assert.ok(used.size === 12, `todas as operações foram sorteadas: ${[...used].join(" ")}`);
  if (process.env.ROUNDS) console.log([...used].map(([k, v]) => `${k} ${v}`).join(", "));
});
