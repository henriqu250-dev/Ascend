// Etapa 7, fase 3: o jogo lê as atividades com o código real das telas (banco em memória e relógio do teste), registra um
// evento de cada e devolve as lutas de hoje, sem mudar XP, moedas, nível, vida, atributos, missões nem dia perfeito.
import { L, S, clock, fresh, input, load, mark, named, open, today } from "./apoio/jogo-real.ts";
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import type { AppServices } from "../../src/app/services.ts";
import { emptySeen } from "../../src/domain/game/encontro.ts";
import type { LoadedGame } from "../../src/features/game/load.ts";
import { exportBackup } from "../../src/data/backup/exportBackup.ts";
import { readBackupFile, serializeBackupFile } from "../../src/data/backup/backupFile.ts";
import { restoreBackup } from "../../src/data/backup/restoreBackup.ts";
import { finishSession } from "../../src/domain/training/session.ts";
import { plusMin, program, start, unwrap } from "./fixtures/training.ts";

const create = (sv: AppServices, ...names: string[]) => names.reduce<Promise<unknown>>((p, name) => p.then(() => S.createItem(sv, input({ name }))), Promise.resolve());
const states = (g: LoadedGame) => Object.fromEntries(g.events.map((e) => [e.name, e.state]));
const show = (g: LoadedGame, sv: AppServices) => sv.gameEvents.present(g.events.filter((e) => e.state === "pendente").map((e) => e.id), new Date());
/** Tudo o que o jogo dá e mostra, menos os eventos. */
const progress = (g: LoadedGame) => JSON.stringify([g.state, g.coins, g.days, g.missions, g.record]);

describe("o que o jogo registra ao abrir", () => {
  test("hábito marcado antes de abrir o Jogo: a luta dele é devida; apresentada, não volta", async () => {
    const sv = await fresh();
    await create(sv, "Ler", "Correr");
    await mark(sv, "Ler", 1);
    let g = await load(sv);
    assert.deepEqual(states(g), { Ler: "pendente" });
    assert.deepEqual([g.events[0]!.wave, g.events[0]!.foe, g.events[0]!.xp], [true, `rotina:${named("Ler").id}`, 10]);
    await show(g, sv);
    for (let i = 0; i < 3; i++) assert.deepEqual(states((g = await load(sv))), { Ler: "apresentado" });
    await mark(sv, "Correr", 1);
    assert.deepEqual(states(await load(sv)), { Ler: "apresentado", Correr: "pendente" });
  });

  test("semanal, mensal e dever pontual (o de hoje e o atrasado): evento e luta, fora do placar e do dia perfeito", async () => {
    const sv = await fresh("2026-12-15");
    await create(sv, "Ler");
    await S.createItem(sv, input({ name: "Faxina", period: "semana" }));
    await S.createItem(sv, input({ name: "Contas", period: "mes" }));
    await S.createItem(sv, input({ name: "Banco", kind: "dever", onceDate: "2026-12-15" }));
    await S.createItem(sv, input({ name: "Atrasado", kind: "dever", onceDate: "2026-12-14" }));
    const before = await load(sv);
    for (const n of ["Faxina", "Contas"]) await mark(sv, n, 1);
    const g = await load(sv);
    assert.deepEqual(states(g), { Faxina: "pendente", Contas: "pendente" });
    assert.ok(g.events.every((e) => !e.wave));
    assert.deepEqual(g.state.today!.wave, before.state.today!.wave, "a onda não muda");
    assert.equal(g.state.days.at(-1)!.outcome, before.state.days.at(-1)!.outcome);
    for (const n of ["Banco", "Atrasado"]) await mark(sv, n, 1);
    const late = await load(sv);
    assert.equal(late.state.today!.wave.length, before.state.today!.wave.length);
    assert.deepEqual(states(late), { Faxina: "pendente", Contas: "pendente", Banco: "pendente", Atrasado: "pendente" });
  });

  test("treino feito num dia que a ficha não pede", async () => {
    const sv = await fresh("2026-12-16"); // quarta: a ficha pede segunda, terça, quinta e sexta
    const p = program();
    await sv.db.transaction("trainingPrograms", "readwrite", async (tx) => void tx.objectStore("trainingPrograms").put(p));
    await sv.training.savePrefs({ ...(await sv.training.loadAll(new Date())).prefs, activeProgramId: p.id });
    const at = new Date("2026-12-16T18:00:00-03:00");
    const session = unwrap(finishSession(start(p, 1, at), plusMin(at, 50), plusMin(at, 50)));
    await sv.db.transaction("trainingSessions", "readwrite", async (tx) => void tx.objectStore("trainingSessions").put(session));
    clock("2026-12-16", "19:00:00");
    const g = await load(sv);
    assert.deepEqual(g.events.map((e) => [e.category, e.wave, e.xp, e.state, e.at]), [["treino", false, 20, "pendente", session.finishedAt]]);
    assert.equal(g.state.today!.wave.length, 0, "dia de descanso continua sem inimigos no placar");
  });
});

describe("fechar, reabrir e voltar atrás", () => {
  test("fechado entre guardar o encontro e guardar o evento: a próxima leitura conclui, sem luta repetida", async () => {
    const sv = await fresh();
    await create(sv, "Ler", "Correr");
    await mark(sv, "Ler", 1);
    await mark(sv, "Correr", 1);
    const g = await load(sv);
    const foe = g.events.find((e) => e.name === "Ler")!.foe;
    await sv.encounter.save({ ...emptySeen(today()), entered: [foe], statuses: { [foe]: "feito" } });
    assert.deepEqual(states(await load(sv)), { Ler: "apresentado", Correr: "pendente" });
    assert.deepEqual((await sv.gameEvents.load()).map((e) => [e.name, e.state]).sort(), [["Correr", "pendente"], ["Ler", "apresentado"]]);
  });

  test("fechado no meio da luta (entrou e ainda não caiu): continua devida", async () => {
    const sv = await fresh();
    await create(sv, "Ler");
    await mark(sv, "Ler", 1);
    const { foe } = (await load(sv)).events[0]!;
    await sv.encounter.save({ ...emptySeen(today()), entered: [foe], statuses: { [foe]: "pendente" } });
    assert.deepEqual(states(await load(sv)), { Ler: "pendente" });
  });

  test("desmarcar tira o XP e a luta; marcar de novo devolve os dois, uma vez; a semanal já mostrada não luta de novo", async () => {
    const sv = await fresh();
    await create(sv, "Ler");
    await S.createItem(sv, input({ name: "Faxina", period: "semana" }));
    await mark(sv, "Ler", 1);
    await mark(sv, "Faxina", 1);
    const g = await load(sv);
    const xp = progress(g);
    await sv.gameEvents.present([g.events.find((e) => e.name === "Faxina")!.id], new Date());
    for (let i = 0; i < 3; i++) {
      await mark(sv, "Ler", 0);
      await mark(sv, "Faxina", 0);
      assert.deepEqual(states(await load(sv)), {}, "nada a mostrar");
      assert.deepEqual((await sv.gameEvents.load()).map((e) => e.state), ["desfeito", "desfeito"]);
      await mark(sv, "Ler", 1);
      await mark(sv, "Faxina", 1);
      const back = await load(sv);
      assert.deepEqual(states(back), { Ler: "pendente", Faxina: "apresentado" });
      assert.equal(JSON.stringify([back.state, back.coins]), JSON.stringify([JSON.parse(xp)[0], JSON.parse(xp)[1]]), "o mesmo XP de antes, nem um ponto a mais");
    }
    assert.equal((await sv.gameEvents.load()).length, 2);
  });

  test("editar, renomear e excluir depois de feita: um evento só, com o XP que o diário guarda", async () => {
    const sv = await fresh();
    await create(sv, "Ler", "Correr");
    await mark(sv, "Ler", 1);
    await mark(sv, "Correr", 1);
    await load(sv);
    await S.removeItem(sv, named("Ler").id);
    const g = await load(sv);
    assert.deepEqual(g.events.map((e) => [e.name, e.xp]).sort(), [["Correr", 10], ["Ler", 10]]);
    assert.equal((await sv.gameEvents.load()).length, 2);
  });

  test("o dia vira às 04:00: o que faltou lutar é encerrado e não aparece; reabrir dias depois também não traz nada", async () => {
    const sv = await fresh();
    await create(sv, "Ler", "Correr");
    await mark(sv, "Ler", 1);
    clock("2026-12-15", "03:59:00");
    assert.deepEqual(states(await load(sv)), { Ler: "pendente" }, "ainda é o mesmo dia");
    clock("2026-12-15", "04:00:00");
    assert.deepEqual((await load(sv)).events, []);
    assert.deepEqual((await sv.gameEvents.load()).map((e) => [e.name, e.state, e.dayKey]), [["Ler", "encerrado", "2026-12-14"]]);
    await S.loadRoutine(sv.routine, today());
    await mark(sv, "Correr", 1); // fechado logo depois, sem abrir o Jogo
    await open(sv, "2026-12-19");
    assert.deepEqual((await load(sv)).events, []);
    assert.deepEqual((await sv.gameEvents.load()).map((e) => [e.name, e.state, e.dayKey]).sort(), [["Correr", "encerrado", "2026-12-15"], ["Ler", "encerrado", "2026-12-14"]]);
  });

  test("relógio adiantado e corrigido: nenhum evento novo, nenhum perdido", async () => {
    const sv = await fresh();
    await create(sv, "Ler");
    await mark(sv, "Ler", 1);
    const g = await load(sv);
    await open(sv, "2026-12-15", "04:30:00");
    await open(sv, "2026-12-14", "12:00:00");
    const back = await load(sv);
    assert.equal(JSON.stringify(back.state), JSON.stringify(g.state));
    assert.equal((await sv.gameEvents.load()).length, 1);
    assert.deepEqual(states(back), { Ler: "encerrado" }, "a luta encerrada não volta, e o XP fica");
  });
});

describe("os eventos nunca mandam no progresso", () => {
  const off = (sv: AppServices, how: "sync" | "present"): AppServices => ({ ...sv, gameEvents: { ...sv.gameEvents, [how]: () => Promise.reject(new Error("sem espaço")) } });

  test("sem conseguir gravar os eventos, o jogo abre com o mesmo XP, moedas e nível, e completa na próxima vez", async () => {
    const sv = await fresh();
    await create(sv, "Ler", "Correr");
    await mark(sv, "Ler", 1);
    const broken = await load(off(sv, "sync"));
    assert.deepEqual(broken.events, []);
    const g = await load(sv);
    assert.equal(progress(broken), progress(g));
    assert.deepEqual(states(g), { Ler: "pendente" });
    await sv.encounter.save({ ...emptySeen(today()), statuses: { [g.events[0]!.foe]: "feito" } });
    assert.deepEqual((await load(off(sv, "present"))).events, []);
    assert.deepEqual(states(await load(sv)), { Ler: "apresentado" });
  });

  test("vinte dias de uso, com e sem o registro de eventos: tudo o que o jogo dá é idêntico", async () => {
    let seed = 7;
    const rnd = (k: number) => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return Math.floor((seed / 2 ** 32) * k); };
    const sv = await fresh();
    await create(sv, "Ler", "Correr", "Água");
    await S.createItem(sv, input({ name: "Faxina", period: "semana", times: 2 }));
    await S.createItem(sv, input({ name: "Contas", period: "mes" }));
    const names = ["Ler", "Correr", "Água", "Faxina", "Contas"];
    for (let i = 0; i < 20; i++) {
      const day = `2026-12-${String(14 + i).padStart(2, "0")}`;
      if (i > 17) break;
      await open(sv, day);
      for (let k = 0; k < 4; k++) await mark(sv, names[rnd(5)]!, rnd(3) === 0 ? 0 : 1);
      const g = await load(sv);
      assert.equal(progress(await load(off(sv, "sync"))), progress(g), day);
      if (rnd(2)) await show(g, sv);
      assert.equal(progress(await load(sv)), progress(g), `apresentar as lutas não dá nada (${day})`);
    }
    // apagar o registro inteiro também não muda nada: ele se refaz do histórico
    const g = await load(sv);
    const count = (await sv.gameEvents.load()).length;
    await sv.db.transaction("gameEvents", "readwrite", async (tx) => void tx.objectStore("gameEvents").clear());
    const rebuilt = await load(sv);
    assert.equal(progress(rebuilt), progress(g));
    assert.equal((await sv.gameEvents.load()).filter((e) => e.state !== "desfeito").length, g.days.flatMap((d) => d.awards).length);
    assert.ok(count > 10);
  });
});

test("backup com lutas mostradas: noutro aparelho elas não se repetem, e o progresso é o mesmo", async () => {
  const sv = await fresh();
  await create(sv, "Ler", "Correr");
  await mark(sv, "Ler", 1);
  await show(await load(sv), sv);
  await mark(sv, "Correr", 1);
  await L.ensureGameDays(sv);
  const g = await load(sv);
  const read = await readBackupFile(serializeBackupFile(await exportBackup(sv.db, { appVersion: "teste", now: new Date() })));
  assert.ok(read.ok);
  const other = await fresh();
  await restoreBackup(other.db, read.backup);
  const there = await load(other);
  assert.equal(progress(there), progress(g));
  assert.deepEqual(states(there), { Ler: "apresentado", Correr: "pendente" });
});
