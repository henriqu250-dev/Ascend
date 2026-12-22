// Correções da Etapa 1.1 (docs/rpg-etapa1-1-correcoes.md): as falhas P1 a P7 e P10 da auditoria de 22/12/2026, cada uma
// reproduzida como foi encontrada. A P8 está em rotina-importar.test.ts e a P9 em tests/e2e/game-integridade.test.ts, que repete as dez pela interface.
import { L, S, all, clock, edit, fresh, game, input, mark, named, open, orphans, rowOf, stored, today } from "./apoio/jogo-real.ts";
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import type { AppServices } from "../../src/app/services.ts";
import { settingsStore } from "../../src/app/state.ts";
import { rowsFor } from "../../src/domain/routine/routine.ts";
import { toastStore } from "../../src/ui/toast/toastStore.ts";

const same = (activity: string) => ({ continues: activity });
const another = { continues: null };
const broken = (sv: AppServices): AppServices => ({ ...sv, training: { ...sv.training, loadAll: () => Promise.reject(new Error("treino ilegível")), sessionsInRange: () => Promise.reject(new Error("treino ilegível")) } });

describe("P1: o XP só nasce de um gesto", () => {
  test("mensal feita em 16/12, semanal marcada em 30/12: abrir o app em janeiro não dá XP", async () => {
    const sv = await fresh("2026-12-16");
    await S.createItem(sv, input({ name: "Ler", period: "mes" }));
    await mark(sv, "Ler", 1);
    await open(sv, "2026-12-30");
    await edit(sv, "Ler", { period: "semana" });
    await mark(sv, "Ler", 1);
    const before = await game(sv);
    assert.deepEqual(before.awards, ["2026-12-16 disciplina 50"]);
    for (const day of ["2026-12-31", "2027-01-01", "2027-01-02", "2027-01-05"]) {
      await open(sv, day);
      const now = await game(sv);
      assert.deepEqual([now.awards, now.level, now.xp], [before.awards, before.level, before.xp], day);
    }
  });

  test("semanal feita em 30/12, mensal marcada em 02/01: abrir em 04/01 não dá XP", async () => {
    const sv = await fresh("2026-12-30");
    await S.createItem(sv, input({ name: "Ler", period: "semana" }));
    await mark(sv, "Ler", 1);
    await open(sv, "2027-01-02");
    await edit(sv, "Ler", { period: "mes" });
    await mark(sv, "Ler", 1);
    for (const day of ["2027-01-02", "2027-01-03", "2027-01-04", "2027-01-20"]) {
      await open(sv, day);
      assert.deepEqual((await game(sv)).awards, ["2026-12-30 disciplina 25"], day);
    }
  });

  test("diminuir as vezes é o gesto que conclui: rende no dia da edição mesmo se o app só abrir de novo semanas depois", async () => {
    const sv = await fresh();
    await S.createItem(sv, input({ name: "Meditar", period: "semana", times: 2 }));
    await mark(sv, "Meditar", 1);
    await open(sv, "2026-12-16");
    await edit(sv, "Meditar", { times: 1 });
    await open(sv, "2027-01-10");
    assert.deepEqual((await game(sv)).awards, ["2026-12-16 disciplina 25"]);
  });
});

describe("achados do modelo de referência", () => {
  test("regravar a mesma contagem não é um gesto: nada muda", async () => {
    const sv = await fresh();
    await S.createItem(sv, input({ name: "Ler", period: "mes" }));
    await mark(sv, "Ler", 1);
    const before = (await stored(sv)).checks;
    await open(sv, "2026-12-16");
    await S.setCount(sv, rowOf(named("Ler"))!, 1);
    assert.deepEqual((await stored(sv)).checks, before);
  });

  test("L1 por outro caminho: mensal de 2× com uma feita, vira diária e volta de 1×: conclui e rende na edição", async () => {
    const sv = await fresh();
    await S.createItem(sv, input({ name: "Ler", period: "mes", times: 2 }));
    await mark(sv, "Ler", 1);
    await open(sv, "2026-12-16");
    await edit(sv, "Ler", { period: "dia", times: 1 });
    await open(sv, "2026-12-17");
    await edit(sv, "Ler", { period: "mes", times: 1 });
    assert.deepEqual((await game(sv)).awards, ["2026-12-17 disciplina 50"]);
  });

  test("mas a que já estava concluída e não rendeu não ganha nada por ir e voltar", async () => {
    const sv = await fresh("2026-12-16");
    await S.createItem(sv, input({ name: "Ler", period: "mes" }));
    await mark(sv, "Ler", 1);
    await open(sv, "2026-12-30");
    await edit(sv, "Ler", { period: "semana" });
    await mark(sv, "Ler", 1); // coberta pela mensal
    await open(sv, "2027-01-01");
    await edit(sv, "Ler", { period: "dia", times: 3 });
    await edit(sv, "Ler", { period: "semana", times: 1 });
    assert.deepEqual((await game(sv)).awards, ["2026-12-16 disciplina 50"]);
    const old = named("Ler");
    await edit(sv, "Ler", { period: "dia", times: 3 });
    await S.removeItem(sv, old.id);
    await S.createItem(sv, input({ name: "Ler", period: "semana" }), same(old.activity));
    assert.deepEqual((await game(sv)).awards, ["2026-12-16 disciplina 50"], "nem por excluir e recriar");
  });
});

describe("P2 e P3: o nome não é a identidade", () => {
  test("P2: concluir Ler, excluir e renomear Correr para Ler não conclui Correr", async () => {
    const sv = await fresh();
    await S.createItem(sv, input({ name: "Ler" }));
    await S.createItem(sv, input({ name: "Correr" }));
    await open(sv, "2026-12-15");
    await mark(sv, "Ler", 1);
    const before = await game(sv);
    const correr = named("Correr");
    await S.removeItem(sv, named("Ler").id);
    await edit(sv, "Correr", { name: "Ler" });
    const after = await game(sv);
    assert.equal(named("Ler").activity, correr.activity, "renomear não troca a identidade");
    assert.deepEqual([after.level, after.xp, after.result.outcome], [before.level, before.xp, "em-andamento"]);
    assert.deepEqual(after.day.wave.map((t) => t.status).sort(), ["feito", "pendente"]);
    await mark(sv, "Ler", 1);
    const done = await game(sv);
    assert.deepEqual([done.awards.length, done.level], [2, before.level + 1], "fazendo as duas, o dia é perfeito");
  });

  test("P3: Visitar avó e Visitar avô são duas, cada uma com o XP dela", async () => {
    const sv = await fresh();
    await S.createItem(sv, input({ name: "Visitar avó", period: "semana" }));
    await mark(sv, "Visitar avó", 1);
    await S.removeItem(sv, named("Visitar avó").id);
    await S.createItem(sv, input({ name: "Visitar avô", period: "semana" }), another);
    await mark(sv, "Visitar avô", 1);
    assert.deepEqual((await game(sv)).awards, ["2026-12-14 disciplina 25", "2026-12-14 disciplina 25"]);
  });

  test("P3: o nome antigo de uma tarefa renomeada só sugere; a resposta 'é uma nova' vale", async () => {
    const sv = await fresh();
    await S.createItem(sv, input({ name: "Ler", period: "mes" }));
    await mark(sv, "Ler", 1);
    await edit(sv, "Ler", { name: "Estudar" });
    await S.removeItem(sv, named("Estudar").id);
    const [c] = await S.sameNameCandidates(sv, "Ler");
    assert.equal(c!.name, "Estudar", "mostra o nome que ela tinha quando saiu");
    await S.createItem(sv, input({ name: "Ler", period: "mes" }), another);
    await mark(sv, "Ler", 1);
    assert.equal((await game(sv)).awards.length, 2);
  });
});

describe("P4: a decisão é do usuário", () => {
  test("sem resposta, criar com o nome de uma excluída é recusado e nada é gravado", async () => {
    const sv = await fresh();
    await S.createItem(sv, input({ name: "Reunião", period: "mes" }));
    await mark(sv, "Reunião", 1);
    await S.removeItem(sv, named("Reunião").id);
    await assert.rejects(S.createItem(sv, input({ name: "reunião" })));
    assert.deepEqual([(await stored(sv)).items, all()], [[], []]);
    await assert.rejects(S.createItem(sv, input({ name: "reunião" }), same("inventada")), "só vale continuar uma das sugeridas");
  });

  test("a sugestão diz quando a mesma tarefa volta a render, e a nova rende já", async () => {
    const sv = await fresh();
    await S.createItem(sv, input({ name: "Reunião", period: "mes" }));
    await mark(sv, "Reunião", 1);
    const old = named("Reunião");
    await S.removeItem(sv, old.id);
    await open(sv, "2026-12-15");
    const [c, ...rest] = await S.sameNameCandidates(sv, "  REUNIAO ");
    assert.deepEqual([c!.activity, c!.name, c!.period, c!.deletedOn, rest.length], [old.activity, "Reunião", "mes", "2026-12-14", 0]);
    assert.equal(S.earnsAgainOn(c!, "dia"), "2027-01-01");
    await S.createItem(sv, input({ name: "Reunião" }), another);
    await mark(sv, "Reunião", 1);
    assert.deepEqual((await game(sv)).awards, ["2026-12-14 disciplina 50", "2026-12-15 disciplina 10"]);
  });

  test("a mesma tarefa: continua a identidade e não rende de novo no mesmo período", async () => {
    const sv = await fresh();
    await S.createItem(sv, input({ name: "Reunião", period: "mes" }));
    await mark(sv, "Reunião", 1);
    const old = named("Reunião");
    await S.removeItem(sv, old.id);
    await open(sv, "2026-12-15");
    await S.createItem(sv, input({ name: "Reunião" }), same(old.activity));
    await mark(sv, "Reunião", 1);
    assert.deepEqual((await game(sv)).awards, ["2026-12-14 disciplina 50"]);
    await open(sv, "2027-01-01");
    await mark(sv, "Reunião", 1);
    assert.deepEqual((await game(sv)).awards, ["2026-12-14 disciplina 50", "2027-01-01 disciplina 10"]);
  });

  test("renomear só pergunta para uma tarefa criada depois da exclusão e nunca marcada", async () => {
    const sv = await fresh();
    await S.createItem(sv, input({ name: "Faxina", period: "semana" }));
    await S.createItem(sv, input({ name: "Louça", period: "semana" }));
    const old = named("Faxina");
    await mark(sv, "Faxina", 1);
    clock("2026-12-14", "11:00:00");
    await S.removeItem(sv, old.id);
    clock("2026-12-14", "12:00:00");
    assert.deepEqual(await S.sameNameCandidates(sv, "Faxina", named("Louça")), [], "existiram ao mesmo tempo");
    await S.createItem(sv, input({ name: "Provisória", period: "semana" }));
    assert.equal((await S.sameNameCandidates(sv, "Faxina", named("Provisória"))).length, 1);
    await assert.rejects(edit(sv, "Provisória", { name: "Faxina" }));
    await edit(sv, "Provisória", { name: "Faxina" }, same(old.activity));
    assert.equal(rowOf(named("Faxina"))!.done, true, "volta como estava: já feita");
    assert.deepEqual((await game(sv)).awards, ["2026-12-14 disciplina 25"]);
    assert.deepEqual(await orphans(sv), []);
  });
});

describe("P5: a Rotina não depende do Treino", () => {
  test("com o Treino ilegível dá para marcar, editar, pausar e excluir, e o XP de hoje fica", async () => {
    const ok = await fresh();
    for (const name of ["Ler", "Correr", "Meditar"]) await S.createItem(ok, input({ name }));
    await open(ok, "2026-12-15");
    const sv = broken(ok);
    await mark(sv, "Ler", 1);
    await edit(sv, "Ler", { attribute: "sabedoria" });
    await S.setPaused(sv, named("Correr"), true);
    await S.removeItem(sv, named("Ler").id);
    assert.deepEqual(all().map((i) => i.name).sort(), ["Correr", "Meditar"]);
    const now = await game(ok);
    assert.deepEqual(now.awards, ["2026-12-15 disciplina 10"]);
    assert.deepEqual(now.day.withdrawn?.map((w) => w.name), ["Correr"]);
  });

  test("se o dia virou com o Treino ilegível, excluir hoje não apaga o XP de ontem nem a falta de ontem", async () => {
    const ok = await fresh();
    await S.createItem(ok, input({ name: "Ler" }));
    await S.createItem(ok, input({ name: "Correr" }));
    await S.createItem(ok, input({ name: "Faxina", period: "semana" }));
    await mark(ok, "Ler", 1);
    await mark(ok, "Faxina", 1);
    const sv = broken(ok);
    clock("2026-12-15");
    await L.ensureGameDays(sv);
    await S.loadRoutine(sv.routine, today());
    await mark(sv, "Faxina", 0);
    await S.removeItem(sv, named("Ler").id);
    await S.removeItem(sv, named("Correr").id);
    await open(ok, "2026-12-16");
    const { awards, g } = await game(ok);
    assert.deepEqual(awards.sort(), ["2026-12-14 disciplina 10", "2026-12-14 disciplina 25"]);
    assert.deepEqual(g.days[0]!.wave.map((t) => [t.name, t.status]), [["Ler", "feito"], ["Correr", "perdido"]]);
  });
});

describe("P6: relógio que volta depois de o dia fechar", () => {
  test("a tarefa feita e excluída antes da virada continua com o XP", async () => {
    const sv = await fresh();
    await S.createItem(sv, input({ name: "Ler", attribute: "sabedoria" }));
    await S.createItem(sv, input({ name: "Correr" }));
    await open(sv, "2026-12-15");
    await mark(sv, "Ler", 1);
    await S.removeItem(sv, named("Ler").id);
    await S.removeItem(sv, named("Correr").id);
    const before = await game(sv);
    await open(sv, "2026-12-16", "04:30:00");
    await open(sv, "2026-12-16", "03:30:00");
    const after = await game(sv);
    assert.deepEqual([after.awards, after.level, after.xp], [before.awards, before.level, before.xp]);
    assert.deepEqual(after.day.withdrawn, before.day.withdrawn, "nem vira dia perfeito");
  });

  test("a tarefa feita ontem e excluída depois da virada também", async () => {
    const sv = await fresh();
    await S.createItem(sv, input({ name: "Ler" }));
    await S.createItem(sv, input({ name: "Correr" }));
    await S.createItem(sv, input({ name: "Faxina", period: "semana" }));
    await open(sv, "2026-12-15");
    await mark(sv, "Ler", 1);
    await mark(sv, "Faxina", 1);
    const before = await game(sv);
    await open(sv, "2026-12-16", "04:30:00");
    for (const i of [...all()]) await S.removeItem(sv, i.id);
    await open(sv, "2026-12-16", "03:30:00");
    const after = await game(sv);
    assert.deepEqual([after.awards.sort(), after.level, after.xp], [before.awards.sort(), before.level, before.xp]);
    assert.equal(after.result.outcome, "em-andamento");
    await open(sv, "2026-12-16", "04:40:00");
    assert.deepEqual((await game(sv)).awards.sort(), before.awards.sort());
  });
});

describe("P7: marcar com a tela de antes da virada", () => {
  test("semanal: vale na semana nova, uma vez, e a velha não muda", async () => {
    const sv = await fresh();
    await S.createItem(sv, input({ name: "Faxina", period: "semana", times: 2 }));
    await mark(sv, "Faxina", 1);
    await open(sv, "2026-12-20");
    const row = rowOf(named("Faxina"))!;
    clock("2026-12-21", "04:00:10");
    await S.setCount(sv, row, 2);
    assert.match(toastStore.get().at(-1)!.message, /virou/);
    assert.equal(rowOf(named("Faxina"))!.count, 1, "um toque: uma vez na semana nova");
    assert.deepEqual((await stored(sv)).checks.map((c) => [c.periodKey, c.count]).sort(), [["S2026-12-14", 1], ["S2026-12-21", 1]]);
    await open(sv, "2026-12-23");
    await mark(sv, "Faxina", 2);
    assert.deepEqual((await game(sv)).awards, ["2026-12-23 disciplina 25"]);
  });

  test("diário e mensal também; e desmarcar na tela velha não mexe no que fechou", async () => {
    const sv = await fresh("2026-12-31");
    await S.createItem(sv, input({ name: "Ler" }));
    await S.createItem(sv, input({ name: "Conta", period: "mes" }));
    await mark(sv, "Ler", 1);
    const [ler, conta] = [rowOf(named("Ler"))!, rowOf(named("Conta"))!];
    clock("2027-01-01", "04:00:10");
    await S.setCount(sv, conta, 1);
    await S.setCount(sv, ler, 0);
    assert.deepEqual((await game(sv)).awards, ["2026-12-31 disciplina 10", "2027-01-01 disciplina 50"]);
    assert.equal(rowOf(named("Ler"))!.count, 0);
  });

  test("tarefa que não é de hoje: avisa e não grava nada", async () => {
    const sv = await fresh("2026-12-20");
    await S.createItem(sv, input({ name: "Feira", weekdays: [0] }));
    const row = rowOf(named("Feira"))!;
    clock("2026-12-21", "04:00:10");
    await S.setCount(sv, row, 1);
    assert.deepEqual((await stored(sv)).checks, []);
  });

  test("dados gravados pela falha antiga: a semana velha marcada depois da virada não tira o XP da nova", async () => {
    const sv = await fresh();
    await S.createItem(sv, input({ name: "Faxina", period: "semana" }));
    const row = rowOf(named("Faxina"))!;
    // Como a 1.1 gravava: a chave da semana de 14/12 com o gesto em 21/12.
    clock("2026-12-21", "04:00:10");
    const at = new Date().toISOString();
    await sv.routine.setCheck(`${row.item.id}|${row.key}`, { id: `${row.item.id}|${row.key}`, itemId: row.item.id, periodKey: row.key, count: 1, lastDay: "2026-12-21", lastAt: at });
    await open(sv, "2026-12-23");
    await mark(sv, "Faxina", 1);
    assert.deepEqual((await game(sv)).awards, ["2026-12-21 disciplina 25", "2026-12-23 disciplina 25"]);
    await open(sv, "2026-12-28");
    assert.equal((await game(sv)).awards.length, 2);
  });

  test("o toque às 03:59:59 vale no dia que está acabando", async () => {
    const sv = await fresh();
    await S.createItem(sv, input({ name: "Ler" }));
    clock("2026-12-15", "03:59:59");
    await mark(sv, "Ler", 1);
    await open(sv, "2026-12-15", "04:00:00");
    assert.deepEqual((await game(sv)).awards, ["2026-12-14 disciplina 10"]);
  });
});

describe("P10: a mesma tarefa volta como estava", () => {
  test("feita, excluída e recriada: aparece feita; desmarcar devolve o XP e o dia; nada fica órfão", async () => {
    const sv = await fresh();
    await S.createItem(sv, input({ name: "Ler" }));
    await open(sv, "2026-12-15");
    const start = await game(sv);
    await mark(sv, "Ler", 1);
    const done = await game(sv);
    const old = named("Ler");
    await S.removeItem(sv, old.id);
    await S.createItem(sv, input({ name: "Ler" }), same(old.activity));
    assert.equal(rowOf(named("Ler"))!.count, 1);
    const back = await game(sv);
    assert.deepEqual([back.awards, back.level, back.xp, back.day.wave.length], [done.awards, done.level, done.xp, 1]);
    await mark(sv, "Ler", 0);
    const undone = await game(sv);
    assert.deepEqual([undone.awards, undone.level, undone.xp, undone.result.outcome], [[], start.level, start.xp, "em-andamento"]);
    await mark(sv, "Ler", 1);
    assert.deepEqual((await game(sv)).awards, ["2026-12-15 disciplina 10"]);
    assert.deepEqual(await orphans(sv), []);
  });

  test("progresso parcial e semanal concluída noutro dia também voltam", async () => {
    const sv = await fresh();
    await S.createItem(sv, input({ name: "Água", times: 3 }));
    await S.createItem(sv, input({ name: "Faxina", period: "semana" }));
    await mark(sv, "Faxina", 1);
    await open(sv, "2026-12-16");
    await mark(sv, "Água", 2);
    const ids = ["Água", "Faxina"].map((x) => named(x).activity);
    for (const i of [...all()]) await S.removeItem(sv, i.id);
    await S.createItem(sv, input({ name: "Água", times: 3 }), same(ids[0]!));
    await S.createItem(sv, input({ name: "Faxina", period: "semana" }), same(ids[1]!));
    assert.deepEqual([rowOf(named("Água"))!.count, rowOf(named("Faxina"))!.count], [2, 1]);
    await mark(sv, "Água", 3);
    assert.deepEqual((await game(sv)).awards, ["2026-12-14 disciplina 25", "2026-12-16 disciplina 10"]);
    await open(sv, "2026-12-21");
    assert.equal(rowOf(named("Faxina"))!.count, 0, "na semana nova começa do zero");
  });

  test("a mesma tarefa, pendente quando saiu: hoje volta a poder ser perfeito", async () => {
    const sv = await fresh();
    await S.createItem(sv, input({ name: "Ler" }));
    await open(sv, "2026-12-15");
    const { level } = await game(sv);
    const old = named("Ler");
    await S.removeItem(sv, old.id);
    await S.createItem(sv, input({ name: "Ler" }), same(old.activity));
    assert.equal((await game(sv)).level, level);
    await mark(sv, "Ler", 1);
    assert.equal((await game(sv)).level, level + 1);
  });
});

test("trocar o início da semana, nos dois sentidos, não apaga o XP de hoje nem deixa ganhar de novo", async () => {
  const at = (sv: AppServices, ws: 0 | 1) => L.loadGame(sv, new Date(), "America/Sao_Paulo", ws).then((g) => g.days.flatMap((d) => d.awards.map((a) => `${d.dayKey} ${a.xp}`)));
  const adjust = async (sv: AppServices, ws: 0 | 1) => {
    settingsStore.set({ weekStartsOn: ws } as never);
    await S.loadRoutine(sv.routine, today());
  };
  const tap = (sv: AppServices, ws: 0 | 1) => S.setCount(sv, rowsFor("semana", all(), S.routineStore.get().checks, { today: today(), weekStartsOn: ws, minutes: 600 })[0]!, 1);
  try {
    for (const [from, to] of [[1, 0], [0, 1]] as const) {
      const sv = await fresh();
      await adjust(sv, from);
      await S.createItem(sv, input({ name: "Faxina", period: "semana" }));
      await tap(sv, from);
      await adjust(sv, to);
      assert.deepEqual(await at(sv, to), ["2026-12-14 25"], "o de hoje fica");
      await tap(sv, to);
      assert.deepEqual(await at(sv, to), ["2026-12-14 25"], "marcar de novo não rende");
      clock("2026-12-15");
      assert.deepEqual(await at(sv, to), ["2026-12-14 25"], "nem depois que o dia fecha");
    }
  } finally {
    settingsStore.set(null);
  }
});
