// Regras da Rotina (escopo aprovado em 13/12/2026, docs/rotina-escopo.md).
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import {
  applyItemInput,
  checkKeyFor,
  currentKeys,
  homeSummary,
  itemFromInput,
  isRoutineCheckRecord,
  isRoutineItemRecord,
  metaLabel,
  moved,
  nextCheck,
  periodKeyOf,
  progressOf,
  rowsFor,
  validateItemInput,
} from "../../src/domain/routine/routine.ts";
import { LAST_DAY, type RoutineCheck, type RoutineItem, type RoutineItemInput } from "../../src/domain/routine/types.ts";

const NOW = new Date("2026-12-13T12:00:00.000Z");
let seq = 0;
function item(p: Partial<RoutineItemInput> & { name?: string; order?: number; paused?: boolean } = {}): RoutineItem {
  const input: RoutineItemInput = { name: "Item", kind: "habito", period: "dia", times: 1, weekdays: null, dueWeekday: null, dueMonthDay: null, time: null, onceDate: null, attribute: null, ...p };
  const it = itemFromInput(input, { id: `i${++seq}`, order: p.order ?? seq, now: NOW });
  return { ...it, paused: p.paused ?? false };
}
function mark(it: RoutineItem, today: string, count: number, weekStartsOn: 0 | 1 = 1): RoutineCheck {
  return nextCheck(it, checkKeyFor(it, today, weekStartsOn), count, today, NOW)!;
}
// 13/12/2026 é domingo.
const SUN = "2026-12-13";
const ctx = (today: string, minutes = 12 * 60, weekStartsOn: 0 | 1 = 1) => ({ today, minutes, weekStartsOn });

describe("Rotina: períodos", () => {
  test("cada período tem a sua chave, e as viradas trocam a chave", () => {
    assert.equal(periodKeyOf("dia", SUN, 1), "2026-12-13");
    // Semana começando na segunda: o domingo 13 é o último dia da semana de 07/12.
    assert.equal(periodKeyOf("semana", SUN, 1), "S2026-12-07");
    assert.equal(periodKeyOf("semana", "2026-12-14", 1), "S2026-12-14");
    // Começando no domingo: o domingo 13 abre a semana.
    assert.equal(periodKeyOf("semana", SUN, 0), "S2026-12-13");
    assert.equal(periodKeyOf("semana", "2026-12-12", 0), "S2026-12-06");
    assert.equal(periodKeyOf("mes", "2026-12-31", 1), "M2026-12");
    assert.equal(periodKeyOf("mes", "2027-01-01", 1), "M2027-01");
    assert.deepEqual(currentKeys(SUN, 1), ["2026-12-13", "S2026-12-07", "M2026-12", "U"]);
  });

  test("a marcação de ontem não conta hoje; a da semana passada não conta nesta", () => {
    const d = item({ name: "Água" });
    const w = item({ name: "Roupa", period: "semana", kind: "dever" });
    const checks = [mark(d, "2026-12-12", 1), mark(w, "2026-12-12", 1)];
    assert.equal(rowsFor("dia", [d], checks, ctx(SUN))[0]!.done, false);
    // Sábado 12 e domingo 13 são a mesma semana (começa na segunda)…
    assert.equal(rowsFor("semana", [w], checks, ctx(SUN))[0]!.done, true);
    // …e a segunda 14 já é outra.
    assert.equal(rowsFor("semana", [w], checks, ctx("2026-12-14"))[0]!.done, false);
  });
});

describe("Rotina: o que aparece e em que ordem", () => {
  test("cada aba mostra só o seu período; pausado não aparece; dias da semana no diário", () => {
    const a = item({ name: "Todo dia" });
    const b = item({ name: "Seg e qua", weekdays: [1, 3] });
    const c = item({ name: "Pausado", paused: true });
    const d = item({ name: "Semanal", period: "semana" });
    assert.deepEqual(rowsFor("dia", [a, b, c, d], [], ctx(SUN)).map((r) => r.item.name), ["Todo dia"]);
    assert.deepEqual(rowsFor("dia", [a, b, c, d], [], ctx("2026-12-14")).map((r) => r.item.name), ["Todo dia", "Seg e qua"]);
    assert.deepEqual(rowsFor("semana", [a, b, c, d], [], ctx(SUN)).map((r) => r.item.name), ["Semanal"]);
  });

  test("marcar não muda a ordem da lista", () => {
    const a = item({ name: "A", order: 0 });
    const b = item({ name: "B", order: 1 });
    const c = item({ name: "C", order: 2 });
    const rows = rowsFor("dia", [c, a, b], [mark(a, SUN, 1)], ctx(SUN));
    assert.deepEqual(rows.map((r) => r.item.name), ["A", "B", "C"]);
    assert.deepEqual(rows.map((r) => r.done), [true, false, false]);
  });

  test("lembrete sobe para o topo a partir de 1 h antes, só no dia dele, e desce ao ser feito", () => {
    const a = item({ name: "Ler", order: 0 });
    const r = item({ name: "Creatina", kind: "lembrete", time: "20:00", order: 5 });
    assert.deepEqual(rowsFor("dia", [a, r], [], ctx(SUN, 18 * 60 + 59)).map((x) => x.item.name), ["Ler", "Creatina"]);
    assert.deepEqual(rowsFor("dia", [a, r], [], ctx(SUN, 19 * 60)).map((x) => x.item.name), ["Creatina", "Ler"]);
    assert.equal(rowsFor("dia", [a, r], [], ctx(SUN, 19 * 60))[0]!.near, true);
    // Depois da meia-noite (antes das 04:00) ainda é o mesmo dia lógico: continua em cima.
    assert.equal(rowsFor("dia", [a, r], [], ctx(SUN, 2 * 60))[0]!.item.name, "Creatina");
    assert.deepEqual(rowsFor("dia", [a, r], [mark(r, SUN, 1)], ctx(SUN, 19 * 60)).map((x) => x.item.name), ["Ler", "Creatina"]);
    // Semanal: só no dia da semana dele (domingo).
    const w = item({ name: "Família", kind: "lembrete", period: "semana", dueWeekday: 0, time: "19:00" });
    assert.equal(rowsFor("semana", [w], [], ctx(SUN, 18 * 60 + 30))[0]!.near, true);
    assert.equal(rowsFor("semana", [w], [], ctx("2026-12-12", 18 * 60 + 30))[0]!.near, false);
    // Mensal no último dia.
    const m = item({ name: "Backup", kind: "lembrete", period: "mes", dueMonthDay: LAST_DAY, time: "20:00" });
    assert.equal(rowsFor("mes", [m], [], ctx("2026-12-31", 19 * 60 + 30))[0]!.near, true);
    assert.equal(rowsFor("mes", [m], [], ctx("2026-12-30", 19 * 60 + 30))[0]!.near, false);
  });

  test("dever de uma vez só: escondido antes do período da data; atrasado fica com \"desde\"; feito some no período seguinte", () => {
    const once = item({ name: "Renovar a CNH", kind: "dever", onceDate: "2026-12-20" });
    assert.equal(rowsFor("dia", [once], [], ctx(SUN)).length, 0, "data futura: ainda não aparece");
    assert.equal(rowsFor("dia", [once], [], ctx("2026-12-20")).length, 1);
    const late = rowsFor("dia", [once], [], ctx("2026-12-22"))[0]!;
    assert.equal(late.overdueSince, "2026-12-20");
    assert.equal(late.meta, "Dever · desde 20/12");
    const done = [mark(once, "2026-12-22", 1)];
    assert.equal(rowsFor("dia", [once], done, ctx("2026-12-22"))[0]!.done, true, "feito: fica marcado no dia");
    assert.equal(rowsFor("dia", [once], done, ctx("2026-12-23")).length, 0, "no dia seguinte some");
    // Semanal: aparece na semana da data.
    const w = item({ name: "Dentista", kind: "dever", period: "semana", onceDate: "2026-12-18" });
    assert.equal(rowsFor("semana", [w], [], ctx("2026-12-07")).length, 0);
    assert.equal(rowsFor("semana", [w], [], ctx("2026-12-14")).length, 1);
  });

  test("\"X vezes\": só conta como feito ao chegar em X; o progresso conta itens feitos", () => {
    const m = item({ name: "Meditar", period: "semana", times: 3 });
    const r = item({ name: "Roupa", kind: "dever", period: "semana" });
    let rows = rowsFor("semana", [m, r], [mark(m, SUN, 2)], ctx(SUN));
    assert.equal(rows[0]!.count, 2);
    assert.equal(rows[0]!.done, false);
    assert.deepEqual(progressOf(rows), { done: 0, total: 2 });
    rows = rowsFor("semana", [m, r], [mark(m, SUN, 3), mark(r, SUN, 1)], ctx(SUN));
    assert.deepEqual(progressOf(rows), { done: 2, total: 2 });
  });

  test("o Início mostra o progresso e até três pendentes, com o lembrete próximo primeiro", () => {
    const list = ["A", "B", "C", "D"].map((name, i) => item({ name, order: i }));
    const r = item({ name: "Creatina", kind: "lembrete", time: "13:00", order: 9 });
    const rows = rowsFor("dia", [...list, r], [mark(list[0]!, SUN, 1)], ctx(SUN, 12 * 60 + 30));
    assert.deepEqual(homeSummary(rows), { done: 1, total: 5, pending: ["Creatina", "B", "C"] });
  });
});

describe("Rotina: edição depois de marcar", () => {
  test("de 3× para 1× com duas marcadas: conta como feito", () => {
    const m = item({ name: "Meditar", period: "semana", times: 3 });
    const checks = [mark(m, SUN, 2)];
    const edited = applyItemInput(m, { ...m, times: 1 }, NOW);
    const row = rowsFor("semana", [edited], checks, ctx(SUN))[0]!;
    assert.equal(row.count, 1);
    assert.equal(row.done, true);
  });

  test("trocar de semanal para mensal começa sem marca (outro período)", () => {
    const m = item({ name: "Faxina", kind: "dever", period: "semana" });
    const checks = [mark(m, SUN, 1)];
    const edited = applyItemInput(m, { ...m, period: "mes", dueWeekday: null }, NOW);
    assert.equal(rowsFor("mes", [edited], checks, ctx(SUN))[0]!.done, false);
  });

  test("a marcação fica entre 0 e as vezes do item; 0 apaga", () => {
    const m = item({ name: "Ler", times: 2 });
    assert.equal(nextCheck(m, SUN, 0, SUN, NOW), null);
    assert.equal(nextCheck(m, SUN, 5, SUN, NOW)!.count, 2);
    assert.equal(nextCheck(m, SUN, 1, SUN, NOW)!.id, `${m.id}|${SUN}`);
  });

  test("reordenar troca com o vizinho da mesma aba (pulando os pausados)", () => {
    const a = item({ name: "A", order: 0 });
    const p = item({ name: "P", order: 1, paused: true });
    const b = item({ name: "B", order: 2 });
    const w = item({ name: "W", order: 3, period: "semana" });
    const out = moved([a, p, b, w], b.id, -1, NOW);
    assert.deepEqual(out.map((i) => [i.name, i.order]), [["B", 0], ["A", 2]]);
    assert.deepEqual(moved([a, p, b, w], a.id, -1, NOW), [], "o primeiro não sobe");
  });
});

describe("Rotina: rótulos", () => {
  const cases: Array<[Partial<RoutineItemInput>, string]> = [
    [{}, "Hábito"],
    [{ period: "semana", times: 3 }, "Hábito · 3× na semana"],
    [{ period: "mes", times: 2 }, "Hábito · 2× no mês"],
    [{ times: 8 }, "Hábito · 8× por dia"],
    [{ weekdays: [5, 1, 3] }, "Hábito · seg, qua, sex"],
    [{ weekdays: [0, 6] }, "Hábito · sáb, dom"],
    [{ kind: "dever", period: "semana", dueWeekday: 6 }, "Dever · até sábado"],
    [{ kind: "dever", period: "mes", dueMonthDay: 10 }, "Dever · até dia 10"],
    [{ kind: "dever", period: "mes", dueMonthDay: LAST_DAY }, "Dever · até o último dia"],
    [{ kind: "dever", onceDate: "2026-12-20" }, "Dever · 20/12"],
    [{ kind: "dever", onceDate: "2026-12-10" }, "Dever · desde 10/12"],
    [{ kind: "lembrete", time: "08:00" }, "Lembrete · 08:00"],
    [{ kind: "lembrete", period: "semana", dueWeekday: 0, time: "19:00" }, "Lembrete · domingo, 19:00"],
    [{ kind: "lembrete", period: "mes", dueMonthDay: 1, time: "20:00" }, "Lembrete · dia 1, 20:00"],
    [{ kind: "habito", time: "07:00" }, "Hábito · 07:00"],
  ];
  for (const [p, label] of cases) test(label, () => assert.equal(metaLabel(item(p), SUN), label));
});

describe("Rotina: folha de criar e editar", () => {
  const base = { name: "Meditar", kind: "habito", period: "semana", times: 3, weekdays: null, dueWeekday: null, dueMonthDay: null, time: null, onceDate: null };

  test("só o nome é obrigatório; espaços são limpos", () => {
    const r = validateItemInput({ ...base, name: "  Ler   10 páginas " });
    assert.ok(r.ok);
    assert.equal(r.value.name, "Ler 10 páginas");
    const empty = validateItemInput({ ...base, name: "   " });
    assert.ok(!empty.ok);
    assert.equal(empty.errors.name, "Dê um nome.");
    const long = validateItemInput({ ...base, name: "x".repeat(61) });
    assert.ok(!long.ok);
    assert.equal(long.errors.name, "Use até 60 caracteres.");
  });

  test("lembrete pede horário e, no semanal e no mensal, o dia", () => {
    const r = validateItemInput({ ...base, kind: "lembrete", period: "semana", times: 1 });
    assert.ok(!r.ok);
    assert.equal(r.errors.time, "Escolha o horário do lembrete.");
    assert.equal(r.errors.dueWeekday, "Escolha o dia do lembrete.");
    const m = validateItemInput({ ...base, kind: "lembrete", period: "mes", time: "20:00" });
    assert.ok(!m.ok);
    assert.equal(m.errors.dueMonthDay, "Escolha o dia do lembrete.");
  });

  test("vezes de 1 a 20 só no hábito; dever e lembrete ficam com 1", () => {
    const bad = validateItemInput({ ...base, times: 21 });
    assert.ok(!bad.ok);
    assert.equal(bad.errors.times, "Escolha de 1 a 20 vezes.");
    const d = validateItemInput({ ...base, kind: "dever", times: 7 });
    assert.ok(d.ok);
    assert.equal(d.value.times, 1);
  });

  test("dever de uma vez só pede a data e ignora prazo e dias", () => {
    const missing = validateItemInput({ ...base, kind: "dever", onceDate: "" });
    assert.ok(!missing.ok);
    assert.equal(missing.errors.onceDate, "Escolha a data.");
    const r = validateItemInput({ ...base, kind: "dever", period: "semana", dueWeekday: 3, onceDate: "2026-12-20" });
    assert.ok(r.ok);
    assert.equal(r.value.dueWeekday, null);
    assert.equal(r.value.onceDate, "2026-12-20");
  });

  test("dias da semana só no diário; todos os sete = todo dia; nenhum = erro", () => {
    const all = validateItemInput({ ...base, period: "dia", weekdays: [0, 1, 2, 3, 4, 5, 6] });
    assert.ok(all.ok);
    assert.equal(all.value.weekdays, null);
    const none = validateItemInput({ ...base, period: "dia", weekdays: [] });
    assert.ok(!none.ok);
    assert.equal(none.errors.weekdays, "Escolha ao menos um dia.");
    const weekly = validateItemInput({ ...base, period: "semana", weekdays: [1] });
    assert.ok(weekly.ok);
    assert.equal(weekly.value.weekdays, null);
  });

  test("hábito não guarda prazo; o registro gravado passa na conferência do banco", () => {
    const r = validateItemInput({ ...base, dueWeekday: 2, dueMonthDay: 5 });
    assert.ok(r.ok);
    assert.equal(r.value.dueWeekday, null);
    const it = itemFromInput(r.value, { id: "x", order: 0, now: NOW });
    assert.ok(isRoutineItemRecord(it));
    assert.ok(isRoutineCheckRecord(nextCheck(it, "S2026-12-07", 1, SUN, NOW)));
    assert.ok(!isRoutineCheckRecord({ ...nextCheck(it, "S2026-12-07", 1, SUN, NOW)!, id: "outro" }));
    assert.ok(!isRoutineItemRecord({ ...it, times: 0 }));
  });
});
