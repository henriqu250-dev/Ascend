// V1 da validação da Etapa 1.1: duas abas com o mesmo banco, cada uma com a Rotina que leu. A que ficou para trás não
// desfaz o que a outra fez: não ressuscita, não apaga edição, pausa, ordem ou marcação.
import { L, S as A, clock, fresh, game, input, inputOf, orphans, stored } from "./apoio/jogo-real.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import type { AppServices } from "../../src/app/services.ts";
import type { RoutineItem, RoutineItemInput } from "../../src/domain/routine/types.ts";
import { rowsFor } from "../../src/domain/routine/routine.ts";

const second = "../../src/features/routine/state.ts?outra-aba";
const B = (await import(second)) as typeof A;
type Tab = typeof A;
const DAY = "2026-12-14";
const of = (t: Tab, name: string) => t.routineStore.get().items.find((i) => i.name === name)!;
const row = (t: Tab, name: string) => rowsFor(of(t, name).period, t.routineStore.get().items, t.routineStore.get().checks, { today: DAY, weekStartsOn: 1, minutes: 600 }).find((r) => r.item.name === name)!;
const save = (t: Tab, sv: AppServices, name: string, o: Partial<RoutineItemInput>) => t.updateItem(sv, of(t, name), { ...inputOf(of(t, name)), ...o });
const inDb = async (sv: AppServices, name: string): Promise<RoutineItem | undefined> => (await stored(sv)).items.find((i) => i.name === name);

/** Ler, Correr e Água (3×) na Rotina das duas abas; daqui em diante a B só sabe disto. */
async function twoTabs(): Promise<AppServices> {
  const sv = await fresh(DAY);
  await A.createItem(sv, input({ name: "Ler" }));
  await A.createItem(sv, input({ name: "Correr" }));
  await A.createItem(sv, input({ name: "Água", times: 3 }));
  await B.loadRoutine(sv.routine, DAY);
  clock(DAY, "10:05:00");
  return sv;
}

for (const [what, act] of [
  ["editar", (sv: AppServices) => save(B, sv, "Ler", { attribute: "social" })],
  ["pausar", (sv: AppServices) => B.setPaused(sv, of(B, "Ler"), true)],
  ["marcar", (sv: AppServices) => B.setCount(sv, row(B, "Ler"), 1)],
] as const) {
  test(`${what} numa aba a tarefa que a outra excluiu não a traz de volta`, async () => {
    const sv = await twoTabs();
    await A.setCount(sv, row(A, "Ler"), 1);
    await A.removeItem(sv, of(A, "Ler").id);
    const before = (await game(sv)).awards;
    await assert.rejects(act(sv));
    assert.equal(await inDb(sv, "Ler"), undefined);
    assert.equal(of(B, "Ler"), undefined, "a aba atrasada passa a mostrar a Rotina de agora");
    assert.deepEqual([(await game(sv)).awards, await orphans(sv)], [before, []]);
  });
}

test("reordenar na aba atrasada não traz a excluída de volta nem desfaz a edição da outra", async () => {
  const sv = await twoTabs();
  await A.removeItem(sv, of(A, "Ler").id);
  await save(A, sv, "Correr", { attribute: "forca" });
  await B.moveItem(sv, of(B, "Água").id, -1);
  assert.equal(await inDb(sv, "Ler"), undefined);
  const [correr, agua] = [(await inDb(sv, "Correr"))!, (await inDb(sv, "Água"))!];
  assert.ok(correr.attribute === "forca" && agua.order < correr.order);
});

test("excluir numa aba a que a outra já excluiu: continua excluída, sem erro, e a identidade fica como estava", async () => {
  const sv = await twoTabs();
  const id = of(A, "Ler").id;
  await A.setCount(sv, row(A, "Ler"), 1);
  await A.removeItem(sv, id);
  const journal = await sv.gameJournal.load();
  await B.removeItem(sv, id);
  assert.deepEqual(await sv.gameJournal.load(), journal);
  assert.equal(of(B, "Ler"), undefined);
});

test("edições de campos diferentes nas duas abas ficam as duas; no mesmo campo vale a última", async () => {
  const sv = await twoTabs();
  await save(A, sv, "Ler", { attribute: "sabedoria" });
  await A.setPaused(sv, of(A, "Ler"), true);
  await save(B, sv, "Ler", { name: "Leitura" });
  let i = (await inDb(sv, "Leitura"))!;
  assert.deepEqual([i.attribute, i.paused], ["sabedoria", true]);
  await save(A, sv, "Ler", { attribute: "social" });
  i = (await inDb(sv, "Leitura"))!;
  assert.deepEqual([i.name, i.attribute], ["Leitura", "social"], "a aba A não sabia do nome novo e não o desfaz");
});

test("pausar e retomar: o pedido da aba atrasada não desfaz a edição da outra", async () => {
  const sv = await twoTabs();
  await save(A, sv, "Ler", { period: "semana", times: 2 });
  await B.setPaused(sv, of(B, "Ler"), true);
  const i = (await inDb(sv, "Ler"))!;
  assert.deepEqual([i.period, i.times, i.paused], ["semana", 2, true]);
});

test("marcações das duas abas se somam, e desfazer só tira o que o toque pôs", async () => {
  const sv = await twoTabs();
  await A.setCount(sv, row(A, "Água"), 2);
  await B.setCount(sv, row(B, "Água"), 1);
  assert.equal((await stored(sv)).checks[0]!.count, 3, "2 de uma aba e 1 da outra");
  assert.equal(row(B, "Água").count, 3, "a aba atrasada mostra o total");
  assert.equal((await game(sv)).awards.length, 1);
  await A.setCount(sv, row(A, "Água"), 1);
  assert.equal((await stored(sv)).checks[0]!.count, 2);
  assert.equal((await game(sv)).awards.length, 0, "abaixo das 3 vezes o XP volta");
});

test("concluir a que a outra aba já concluiu: continua concluída, com um XP só", async () => {
  const sv = await twoTabs();
  await A.setCount(sv, row(A, "Ler"), 1);
  const check = (await stored(sv)).checks;
  await B.setCount(sv, row(B, "Ler"), 1);
  assert.deepEqual((await stored(sv)).checks, check);
  assert.deepEqual([row(B, "Ler").done, (await game(sv)).awards.length], [true, 1]);
});

test("marcar com a versão antiga da tarefa vale no período que ela tem agora", async () => {
  const sv = await twoTabs();
  await save(A, sv, "Ler", { period: "semana" });
  await B.setCount(sv, row(B, "Ler"), 1);
  assert.deepEqual((await stored(sv)).checks.map((c) => c.periodKey), ["S2026-12-14"]);
  assert.deepEqual((await game(sv)).awards, ["2026-12-14 disciplina 25"]);
});

test("criar com o nome da que a outra aba excluiu: a aba atrasada também pergunta", async () => {
  const sv = await twoTabs();
  const old = of(A, "Ler");
  await A.removeItem(sv, old.id);
  assert.deepEqual((await B.sameNameCandidates(sv, "Ler")).map((c) => c.activity), [old.activity]);
  await assert.rejects(B.createItem(sv, input({ name: "Ler" })));
  await B.createItem(sv, input({ name: "Ler" }), { continues: old.activity });
  assert.equal((await inDb(sv, "Ler"))!.activity, old.activity);
});

test("as duas abas gravando ao mesmo tempo: nada se perde", async () => {
  for (let i = 0; i < 20; i++) {
    const sv = await twoTabs();
    const id = of(A, "Ler").id;
    await Promise.allSettled([A.removeItem(sv, id), save(B, sv, "Ler", { attribute: "social" }), save(A, sv, "Correr", { attribute: "forca" }), save(B, sv, "Correr", { name: "Corrida" }), A.setCount(sv, row(A, "Água"), 1), B.setCount(sv, row(B, "Água"), 1)]);
    const { items, checks } = await stored(sv);
    assert.ok(!items.some((x) => x.id === id), "a excluída não volta");
    assert.deepEqual(items.filter((x) => x.name === "Corrida").map((x) => x.attribute), ["forca"]);
    assert.deepEqual([checks.map((c) => c.count), await orphans(sv)], [[2], []]);
    await L.ensureGameDays(sv);
  }
});
