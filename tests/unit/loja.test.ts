// Loja, inventário e equipamentos (docs/rpg-equipamentos.md): catálogo, compra, uso, extrato e o efeito da espada e da armadura.
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { simulate, type DayLedger } from "../../src/domain/game/engine.ts";
import { buyItem, gearOf, gearTotals, isGearRecord, itemById, ITEMS, owns, setInUse, spentOf, statusOf, wornOn, type Item } from "../../src/domain/game/itens.ts";
import { missionCoins, type MissionRecord } from "../../src/domain/game/missoes.ts";
import { coinEntries } from "../../src/domain/game/moedas.ts";
import { isGameRecord, newGameRecord, type GameRecord } from "../../src/domain/game/record.ts";
import { existsSync } from "node:fs";
import { artOf } from "../../src/features/game/loja/arte.ts";
import { outfitFiles, outfitKey, outfitOf, isDressed } from "../../src/features/game/heroi/traje.ts";
import { addDays } from "../../src/domain/time/dates.ts";

const BARE = { chapeu: null, armadura: null, botas: null, arma: null, escudo: null, acessorio: null };
const T0 = "2026-12-14";
const NOW = new Date("2026-12-14T12:00:00Z");
const fresh = (): GameRecord => newGameRecord(T0, NOW);
const on = (n: number) => addDays(T0, n);
const day = (n: number, over: Partial<DayLedger> = {}): DayLedger => ({ dayKey: on(n), closed: true, wave: [], bonusXp: 0, bonusLoss: 0, forca: 0, foco: 0, sword: 0, ...over });
const clean = (n: number, over: Partial<DayLedger> = {}) => day(n, { wave: [{ key: `t${n}`, area: "rotina", name: "Ler", status: "feito", xp: 10 }], ...over });
const missed = (n: number, xp: number) => day(n, { wave: [{ key: `t${n}`, area: "rotina", name: "Ler", status: "perdido", xp }] });

/** Uma peça com um preço de teste, para as contas não dependerem da tabela (essa está em loja-economia.test.ts). */
const priced = (id: Parameters<typeof itemById>[0], price: number): Item => ({ ...itemById(id), price });

describe("catálogo", () => {
  test("11 espadas, 11 conjuntos de três peças, 14 companheiros da prancha: cada um com o seu desenho; ids não se repetem", () => {
    assert.equal(new Set(ITEMS.map((i) => i.id)).size, ITEMS.length);
    const count = (c: Item["category"]) => ITEMS.filter((i) => i.category === c && i.drawn).length;
    assert.deepEqual([count("arma"), count("elmo"), count("armadura"), count("botas"), count("companheiro")], [11, 11, 12, 11, 14]);
    // quem ainda não foi remodelado continua com o desenho que tinha (só para quem já é dono)
    for (const i of ITEMS) if (i.drawn || ["patinho", "caramelo"].includes(i.id)) assert.ok(existsSync(`public/${artOf(i)}`), `${i.id}: ${artOf(i)}`);
    assert.equal(new Set(ITEMS.filter((i) => i.drawn).map(artOf)).size, ITEMS.filter((i) => i.drawn).length, "nenhum desenho repetido");
  });
  test("os quatro remodelados são os mesmos companheiros de antes: mesmo id, e a compra antiga, com o preço da época, continua valendo", () => {
    for (const [id, price] of [["gato", 3], ["raposa", 3], ["dragao", 10], ["lobo", 15]] as const) {
      assert.match(artOf(itemById(id)), /^game\/companheiros\//);
      const old = { ...fresh(), pets: [{ id, price, day: T0 }], companion: id };
      assert.ok(isGameRecord(old));
      assert.equal(statusOf(itemById(id), old, 99, T0).kind, "em-uso");
    }
    assert.equal(new Set(ITEMS.filter((i) => i.category === "companheiro").map((i) => i.name)).size, 19);
  });
  test("só está à venda o que tem o preço de Henrique e desenho; o resto não se compra", () => {
    assert.deepEqual(ITEMS.filter((i) => statusOf(i, fresh(), 999, T0).kind === "a-venda"), ITEMS.filter((i) => i.price !== null && i.drawn));
    // todo item com desenho já tem preço: a regra de quem ainda não tem vale para os próximos
    assert.deepEqual(statusOf({ ...itemById("gato"), price: null }, fresh(), 999, T0), { kind: "sem-preco" });
    assert.equal(buyItem({ ...itemById("gato"), price: null }, fresh(), 999, T0, NOW), null);
    for (const i of ITEMS.filter((x) => x.price === null || !x.drawn)) assert.equal(buyItem(i, fresh(), 999, T0, NOW), null, i.id);
  });
  test("as raridades que a prancha traz escritas continuam as mesmas", () => {
    const now = new Set(ITEMS.map((i) => `${i.set ?? i.id}: ${i.rarity}`));
    for (const r of ["aco: rara", "cacador: incomum", "celestial: lendaria", "couro: comum", "espada-celestial: lendaria", "magico: epica"]) assert.ok(now.has(r), r);
  });
});

describe("compra", () => {
  test("sem saldo não compra; com saldo exato compra, gasta o preço e já leva; não compra duas vezes", () => {
    const gato = itemById("gato");
    assert.deepEqual(statusOf(gato, fresh(), 1, T0), { kind: "sem-moedas", missing: 2 });
    assert.equal(buyItem(gato, fresh(), 2, T0, NOW), null);
    assert.equal(buyItem(gato, fresh(), -1, T0, NOW), null, "saldo negativo não compra");
    const r = buyItem(gato, fresh(), 3, T0, NOW)!;
    assert.ok(isGameRecord(r));
    assert.deepEqual([r.pets, r.companion, spentOf(r)], [[{ id: "gato", price: 3, day: T0 }], "gato", 3]);
    assert.equal(statusOf(gato, r, 0, T0).kind, "em-uso");
    assert.equal(buyItem(gato, r, 99, T0, NOW), null);
  });
  test("uma peça comprada ocupa o espaço dela e devolve a anterior ao inventário", () => {
    const elfica = priced("espada-elfica", 4);
    const r = buyItem(elfica, fresh(), 4, T0, NOW)!;
    assert.ok(isGameRecord(r));
    assert.equal(spentOf(r), 4);
    assert.deepEqual(wornOn(gearOf(r).changes, T0), { ...BARE, arma: "espada-elfica", armadura: "armadura" });
    assert.equal(statusOf(itemById("espada"), r, 0, T0).kind, "guardado");
    const back = setInUse(itemById("espada"), r, true, on(1), NOW)!;
    assert.equal(wornOn(gearOf(back).changes, on(1)).arma, "espada");
    assert.equal(wornOn(gearOf(back).changes, T0).arma, "espada-elfica", "ontem continua como foi");
    assert.ok(isGameRecord(back) && owns(back, elfica));
  });
});

describe("equipar", () => {
  const armadura = itemById("armadura");
  test("começa com espada e armadura; desequipar e equipar no mesmo dia não deixa rastro", () => {
    assert.deepEqual(wornOn([], T0), { ...BARE, arma: "espada", armadura: "armadura" });
    const off = setInUse(armadura, fresh(), false, T0, NOW)!;
    assert.deepEqual(gearOf(off).changes, [{ slot: "armadura", item: null, day: T0 }]);
    assert.deepEqual(gearOf(setInUse(armadura, off, true, T0, NOW)!).changes, []);
    assert.equal(setInUse(armadura, fresh(), true, T0, NOW)!.gear, undefined, "já estava equipada: nada muda");
  });
  test("não equipa o que não é dele; companheiro só dos comprados", () => {
    assert.equal(setInUse(itemById("elmo-aco"), fresh(), true, T0, NOW), null);
    assert.equal(setInUse(itemById("lobo"), fresh(), true, T0, NOW), null);
  });
  test("relógio que voltou: a escolha de agora vale", () => {
    const later = setInUse(armadura, fresh(), false, on(5), NOW)!;
    const now = setInUse(armadura, setInUse(armadura, later, false, on(1), NOW)!, true, on(1), NOW)!;
    assert.equal(wornOn(gearOf(now).changes, on(9)).armadura, "armadura");
    assert.ok(isGameRecord(now));
  });
  test("registro estranho é recusado; o antigo, sem a parte nova, continua valendo", () => {
    assert.ok(isGameRecord(fresh()) && !("gear" in fresh()));
    const change = { slot: "arma", item: null, day: T0 };
    assert.ok(isGearRecord({ bought: [], changes: [change] }));
    for (const bad of [null, {}, { bought: [], changes: [change, change] }, { bought: [], changes: [{ ...change, item: "espada-aco" }] }, { bought: [], changes: [{ ...change, item: "armadura" }] }, { bought: [{ id: "espada", price: 1, day: T0 }], changes: [] }, { bought: [{ id: "espada-aco", price: -1, day: T0 }], changes: [] }, { bought: [], changes: [{ ...change, day: on(2) }, { ...change, slot: "armadura" }] }]) {
      assert.equal(isGearRecord(bad), false, JSON.stringify(bad));
      assert.equal(isGameRecord({ ...fresh(), gear: bad }), false);
    }
  });
});

describe("espaços", () => {
  test("elmo, armadura e botas ocupam o próprio espaço e se misturam entre conjuntos", () => {
    let r = fresh();
    for (const id of ["elmo-ferro", "armadura-cacador", "botas-celestial"] as const) r = buyItem(priced(id, 1), r, 9, T0, NOW)!;
    assert.deepEqual(wornOn(gearOf(r).changes, T0), { ...BARE, chapeu: "elmo-ferro", armadura: "armadura-cacador", botas: "botas-celestial", arma: "espada" });
    assert.ok(isGameRecord(r));
    assert.equal(isGameRecord({ ...r, gear: { ...r.gear!, changes: [{ slot: "botas", item: "elmo-ferro", day: T0 }] } }), false, "elmo não entra no lugar das botas");
    // e é isso que aparece no herói, com cada desenho pedido uma vez
    const look = outfitOf(wornOn(gearOf(r).changes, T0));
    assert.equal(outfitKey(look), "madeira|ferro|cacador|celestial");
    const files = outfitFiles(look).map(([, f]) => f);
    assert.equal(new Set(files).size, files.length);
    for (const f of files) assert.ok(existsSync(`public/${f}`), f);
    assert.deepEqual([isDressed(look), isDressed(outfitOf(wornOn([], T0)))], [true, false]);
  });
  test("todo traje possível tem os seus arquivos", () => {
    const sets = ITEMS.filter((i) => i.category === "elmo").map((i) => i.set!);
    for (const set of sets) for (const [, f] of outfitFiles({ arma: null, elmo: set, corpo: set, botas: set })) assert.ok(existsSync(`public/${f}`), f);
    for (const i of ITEMS.filter((x) => x.category === "arma")) assert.equal(outfitFiles(outfitOf({ ...BARE, arma: i.id as "espada" })).length, 1);
  });
  test("a força dos recordes e a proteção valem com qualquer espada e qualquer armadura: trocar de peça não tira progresso", () => {
    const ledger = [0, 1, 2, 3, 4].map((n) => clean(n, { sword: 3, forca: 1 }));
    const [plain, other] = [simulate(ledger), simulate(ledger, null, [{ slot: "arma", item: "espada-runica", day: T0 }, { slot: "armadura", item: "armadura-aco", day: T0 }])];
    assert.deepEqual([other.forca, other.lossCap, other.level, other.coinsEarned], [plain.forca, plain.lossCap, plain.level, plain.coinsEarned]);
  });
  test("registro gravado antes dos espaços novos continua valendo", () => {
    const old = { bought: [], changes: [{ slot: "arma", item: null, day: T0 }, { slot: "armadura", item: null, day: T0 }] };
    assert.ok(isGearRecord(old));
    assert.deepEqual(wornOn(old.changes as Parameters<typeof wornOn>[0], T0), BARE);
  });
  test("totais do equipamento e a prévia de uma troca, iguais aos que o jogo calcula", () => {
    const ledger = [0, 1, 2, 3, 4].map((n) => clean(n, { sword: 3, forca: 1 }));
    const [full, none] = [simulate(ledger), simulate(ledger, null, [{ slot: "arma", item: null, day: T0 }, { slot: "armadura", item: null, day: T0 }])];
    const all = wornOn([], T0);
    assert.deepEqual(gearTotals(full, all), { forca: full.forca, lossCap: full.lossCap });
    assert.deepEqual(gearTotals(full, all, BARE), { forca: none.forca, lossCap: none.lossCap });
    assert.deepEqual(gearTotals(none, BARE, all), { forca: full.forca, lossCap: full.lossCap });
  });
});

describe("efeito", () => {
  const five = [0, 1, 2, 3, 4].map((n) => clean(n)); // 5 ondas limpas = 1 ponto de armadura (perda máxima 45)
  test("a armadura só protege nos dias em que está com o herói, e trocar hoje não muda ontem", () => {
    const ledger = [...five, missed(5, 80), missed(6, 80), day(7, { closed: false })];
    const lost = (changes: Parameters<typeof simulate>[2]) => simulate(ledger, null, changes).days.slice(5, 7).map((d) => d.hpLost);
    assert.deepEqual(lost([]), [45, 45]);
    assert.deepEqual(lost([{ slot: "armadura", item: null, day: on(6) }]), [45, 50]);
    assert.deepEqual(lost([{ slot: "armadura", item: null, day: on(7) }]), [45, 45]);
    assert.equal(simulate(ledger, null, [{ slot: "armadura", item: null, day: on(7) }]).lossCap, 50);
  });
  test("a espada guardada deixa de somar força, sem perder pontos; nível e moedas não mudam", () => {
    const ledger = [clean(0, { sword: 12, forca: 3 }), day(1, { closed: false })];
    const [a, b] = [simulate(ledger), simulate(ledger, null, [{ slot: "arma", item: null, day: on(1) }])];
    assert.deepEqual([a.forca, b.forca, b.sword.points], [15, 3, 12]);
    assert.deepEqual([a.level, a.xp, a.coinsEarned], [b.level, b.xp, b.coinsEarned]);
  });
});

describe("extrato", () => {
  test("a soma das linhas é o saldo, com níveis, chefe, missão e compras", () => {
    const ledger = [day(0, { bonusXp: 1500 }), clean(1), clean(2), day(3, { closed: false })];
    const state = simulate(ledger);
    assert.equal(state.bossesDefeated, 1);
    const mission = (over: Partial<MissionRecord>): MissionRecord => ({ id: "missao:x", day: on(1), mission: "flexoes", npc: "cavaleiro", title: "Dez flexões", objective: "Faça", attribute: "forca", xp: 15, coins: 1, expiresOn: null, status: "concluida", offeredAt: NOW.toISOString(), completedOn: on(2), updatedAt: NOW.toISOString(), ...over });
    const missions = [mission({}), mission({ id: "missao:y", status: "recusada", completedOn: null })];
    let r = buyItem(itemById("raposa"), fresh(), 9, on(2), NOW)!;
    r = buyItem(priced("botas-couro", 2), r, 9, on(3), NOW)!;
    const list = coinEntries(state.days, missions, r);
    assert.equal(list.reduce((n, e) => n + e.amount, 0), state.coinsEarned + missionCoins(missions) - spentOf(r));
    assert.deepEqual(list.map((e) => `${e.day.slice(8)} ${e.amount} ${e.title}`), ["17 -2 Botas de Couro", "16 -3 Raposa Mágica", "16 1 Dez flexões", "16 1 Nível 13 alcançado", "15 3 Golem derrotado", "15 1 Nível 12 alcançado", "14 10 Do nível 1 ao 11"]);
    assert.equal(new Set(list.map((e) => e.key)).size, list.length);
  });
});
