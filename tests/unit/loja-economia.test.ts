// Economia da loja (docs/rpg-economia.md): a tabela que Henrique mandou em 24/12/2026, dividida por 5 como ele aprovou.
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { coinEntries } from "../../src/domain/game/moedas.ts";
import { buyItem, gearOf, inRack, isGearRecord, itemById, ITEMS, owns, setInUse, spentOf, statusOf, wornOn, type Item, type ItemId } from "../../src/domain/game/itens.ts";
import { RARITIES, type Rarity } from "../../src/domain/game/precos.ts";
import { isGameRecord, newGameRecord, type GameRecord } from "../../src/domain/game/record.ts";

const T0 = "2026-12-24";
const NOW = new Date("2026-12-24T12:00:00Z");
const fresh = (): GameRecord => newGameRecord(T0, NOW);

/** Item, raridade e o preço da tabela ORIGINAL dele. O do jogo é este dividido por 5. */
const TABLE: readonly (readonly [ItemId, Rarity, number])[] = [
  ["espada-ferro", "comum", 40], ["espada-aco", "incomum", 75], ["espada-elfica", "incomum", 95], ["espada-cavaleiro", "rara", 140], ["espada-runica", "epica", 220],
  ["espada-gelida", "epica", 250], ["espada-vulcanica", "epica", 250], ["espada-relampago", "epica", 280], ["espada-elemental", "epica", 330], ["espada-celestial", "lendaria", 500],
  ["elmo-couro", "comum", 40], ["elmo-cacador", "incomum", 70], ["elmo-ferro", "incomum", 90], ["elmo-aco", "rara", 130], ["elmo-paladino", "rara", 170],
  ["elmo-sombra", "epica", 220], ["elmo-druida", "epica", 220], ["elmo-gelido", "epica", 280], ["elmo-magico", "epica", 330], ["elmo-celestial", "lendaria", 450],
  ["armadura-couro", "comum", 50], ["armadura-cacador", "incomum", 80], ["armadura-ferro", "incomum", 100], ["armadura-aco", "rara", 150], ["armadura-paladino", "rara", 180],
  ["armadura-sombra", "epica", 240], ["armadura-druida", "epica", 240], ["armadura-gelido", "epica", 300], ["armadura-magico", "epica", 350], ["armadura-celestial", "lendaria", 550],
  ["botas-couro", "comum", 35], ["botas-cacador", "incomum", 65], ["botas-ferro", "incomum", 85], ["botas-aco", "rara", 120], ["botas-paladino", "rara", 160],
  ["botas-sombra", "epica", 200], ["botas-druida", "epica", 200], ["botas-gelido", "epica", 260], ["botas-magico", "epica", 300], ["botas-celestial", "lendaria", 420],
  ["coruja", "rara", 120], ["slime", "comum", 50], ["coelho", "comum", 60], ["golem", "rara", 180], ["fenix", "epica", 280], ["grifo", "epica", 300], ["ourico", "rara", 180], ["treant", "rara", 200],
];
const APRENDIZ = ["elmo-tecido", "armadura-tecido", "botas-tecido"] as const;
const STARTING: readonly ItemId[] = ["espada", "armadura", ...APRENDIZ];
/** Os seis que ele definiu à parte, em 24/12/2026 às 21:59: valem como estão, sem conta. */
const SIX: readonly (readonly [ItemId, Rarity, number])[] = [["pinguim", "incomum", 18], ["tartaruga", "rara", 30], ["gato", "comum", 3], ["raposa", "comum", 3], ["lobo", "incomum", 15], ["dragao", "epica", 56]];
/** Os descontinuados: sem desenho no estilo do jogo. */
const OUT: readonly ItemId[] = ["patinho", "capivara", "caramelo", "biscoito", "panda"];
const forSale = (): Item[] => ITEMS.filter((i) => ["a-venda", "sem-moedas"].includes(statusOf(i, fresh(), 0, T0).kind));

describe("tabela de preços e raridades", () => {
  test("cada item da tabela tem a raridade dela e exatamente um quinto do preço", () => {
    for (const [id, rarity, original] of TABLE) {
      assert.equal(itemById(id).rarity, rarity, id);
      assert.equal(itemById(id).price! * 5, original, id);
    }
  });
  test("o catálogo inteiro está contado: 48 da tabela, 6 companheiros definidos à parte, 5 iniciais, 5 descontinuados", () => {
    const all = [...TABLE.map(([id]) => id), ...SIX.map(([id]) => id), ...STARTING, ...OUT];
    assert.equal(new Set(all).size, all.length);
    assert.deepEqual([...all].sort(), ITEMS.map((i) => i.id).sort());
  });
  test("tudo o que está à venda tem preço inteiro e positivo e uma das cinco raridades", () => {
    assert.deepEqual(forSale().map((i) => i.id).sort(), [...TABLE.map(([id]) => id), ...SIX.map(([id]) => id)].sort());
    for (const i of forSale()) assert.ok(Number.isInteger(i.price) && i.price! > 0, i.id);
    for (const i of forSale()) assert.ok(i.rarity !== null && RARITIES.includes(i.rarity), i.id);
  });
  test("Pinguim, Tartaruga, Gato, Raposa, Lobo e Dragão com a raridade e o preço que ele definiu", () => {
    for (const [id, rarity, price] of SIX) assert.deepEqual([itemById(id).rarity, itemById(id).price], [rarity, price], id);
  });
  test("os nomes do app continuam: Ouriço das Fadas e Pequeno Treant", () => {
    assert.deepEqual([itemById("ourico").name, itemById("treant").name], ["Ouriço das Fadas", "Pequeno Treant"]);
  });
});

describe("compra de tudo o que está à venda", () => {
  test("com uma moeda a menos não compra; com o preço exato compra, desconta só ele, e a segunda vez não passa", () => {
    for (const item of forSale()) {
      const price = item.price!;
      assert.deepEqual(statusOf(item, fresh(), price - 1, T0), { kind: "sem-moedas", missing: 1 }, item.id);
      assert.equal(buyItem(item, fresh(), price - 1, T0, NOW), null, item.id);
      const r = buyItem(item, fresh(), price, T0, NOW)!;
      assert.ok(isGameRecord(r) && owns(r, item), item.id);
      assert.equal(spentOf(r), price, item.id);
      assert.equal(buyItem(item, r, 9999, T0, NOW), null, `${item.id}: já é dele`);
    }
  });
  test("o que foi comprado antes continua com o preço que foi pago", () => {
    // preços de outra época: 5 pela Coruja, 7 pela Lâmina Élfica, 3 pelo Gato
    const old: GameRecord = { ...fresh(), pets: [{ id: "coruja", price: 5, day: T0 }, { id: "gato", price: 3, day: T0 }], companion: "coruja", gear: { bought: [{ id: "espada-elfica", price: 7, day: T0 }], changes: [] } };
    assert.ok(isGameRecord(old));
    assert.equal(spentOf(old), 15);
    const next = buyItem(itemById("slime"), old, 10, T0, NOW)!;
    assert.deepEqual([next.pets.slice(0, 2), next.gear], [old.pets, old.gear], "comprar outra coisa não mexe nas compras antigas");
    assert.equal(spentOf(next), 25);
    assert.deepEqual(coinEntries([], [], next).map((e) => e.amount).sort((a, b) => a - b), [-10, -7, -5, -3]);
  });
});

describe("os seis companheiros", () => {
  test("cada compra gasta o preço, sai uma vez só no extrato e não mexe no que já foi ganho", () => {
    const days = [{ dayKey: T0, levelAfter: 126, bossDefeated: false }] as unknown as Parameters<typeof coinEntries>[0]; // 125 moedas, a soma dos seis
    let r = fresh();
    let balance = 125;
    for (const [id, , price] of SIX) {
      r = buyItem(itemById(id), r, balance, T0, NOW)!;
      balance -= price;
      assert.equal(buyItem(itemById(id), r, 9999, T0, NOW), null, `${id}: uma vez só`);
      const entries = coinEntries(days, [], r);
      assert.deepEqual(entries.filter((e) => e.title === itemById(id).name).map((e) => [e.amount, e.from]), [[-price, "compra"]], id);
      assert.deepEqual(entries.filter((e) => e.amount > 0).map((e) => e.amount), [125], `${id}: comprar não rende nem repete recompensa`);
      assert.equal(entries.reduce((n, e) => n + e.amount, 0), balance, `${id}: a soma do extrato é o saldo`);
      assert.equal(r.companion, id, "o que se compra já vem junto");
    }
    assert.deepEqual([balance, spentOf(r), r.pets.length, isGameRecord(r)], [0, 125, 6, true]);
  });
  test("levar comigo e deixar descansando", () => {
    let r = buyItem(itemById("pinguim"), buyItem(itemById("tartaruga"), fresh(), 48, T0, NOW)!, 18, T0, NOW)!;
    r = setInUse(itemById("tartaruga"), r, true, T0, NOW)!;
    assert.deepEqual([r.companion, statusOf(itemById("pinguim"), r, 0, T0).kind], ["tartaruga", "guardado"]);
    r = setInUse(itemById("tartaruga"), r, false, T0, NOW)!;
    assert.deepEqual([r.companion, r.pets.length], [null, 2]);
    assert.equal(setInUse(itemById("dragao"), r, true, T0, NOW), null, "não leva quem não é dele");
  });
  test("o Dragão comprado por 10, antes do preço novo, continua dele e continua valendo 10 no extrato", () => {
    const old: GameRecord = { ...fresh(), pets: [{ id: "dragao", price: 10, day: T0 }], companion: "dragao" };
    assert.ok(isGameRecord(old));
    assert.deepEqual([spentOf(old), statusOf(itemById("dragao"), old, 99, T0).kind, coinEntries([], [], old).map((e) => e.amount)], [10, "em-uso", [-10]]);
  });
});

describe("os cinco descontinuados", () => {
  const rack = (r: GameRecord): ItemId[] => ITEMS.filter((i) => i.category === "companheiro" && inRack(i, r)).map((i) => i.id);
  const owner = (): GameRecord => ({ ...fresh(), pets: [{ id: "patinho", price: 2, day: T0 }, { id: "caramelo", price: 5, day: T0 }], companion: "patinho" });

  test("quem não tem nenhum não vê nenhum no Equipamento, e não há como comprar", () => {
    assert.equal(rack(fresh()).length, 14);
    for (const id of OUT) {
      assert.equal(rack(fresh()).includes(id), false, id);
      assert.equal(buyItem(itemById(id), fresh(), 9999, T0, NOW), null, id);
    }
  });
  test("quem já tem um continua com ele: vê só os dele, troca, deixa descansando e leva de novo, sem perder nem pagar nada", () => {
    let r = owner();
    assert.ok(isGameRecord(r));
    const mine = (x: GameRecord) => rack(x).filter((id) => OUT.includes(id));
    assert.deepEqual([rack(r).length, mine(r)], [16, ["patinho", "caramelo"]]);
    for (const [id, on, companion] of [["caramelo", true, "caramelo"], ["patinho", true, "patinho"], ["patinho", false, null], ["patinho", true, "patinho"]] as const) {
      r = setInUse(itemById(id), r, on, T0, NOW)!;
      assert.equal(r.companion, companion);
      assert.deepEqual(mine(r), ["patinho", "caramelo"], "continuam na lista, em uso ou não");
    }
    r = buyItem(itemById("gato"), r, 3, T0, NOW)!;
    assert.deepEqual([r.companion, r.pets.slice(0, 2), spentOf(r), isGameRecord(r)], ["gato", owner().pets, 10, true]);
    for (const id of OUT) assert.equal(buyItem(itemById(id), r, 9999, T0, NOW), null, `${id}: não se compra de novo`);
  });
  test("o filtro só fala de companheiros: toda peça continua na lista do espaço dela", () => {
    assert.deepEqual(ITEMS.filter((i) => !inRack(i, fresh())).map((i) => i.id).sort(), [...OUT].sort());
  });
});

describe("conjunto de Aprendiz", () => {
  test("é do herói desde o começo, guardado; a roupa de sempre continua sendo a Túnica", () => {
    for (const id of APRENDIZ) {
      assert.ok(owns(fresh(), itemById(id)), id);
      assert.equal(statusOf(itemById(id), fresh(), 0, T0).kind, "guardado", id);
    }
    assert.deepEqual(wornOn([], T0), { chapeu: null, armadura: "armadura", botas: null, arma: "espada", escudo: null, acessorio: null });
    assert.deepEqual([spentOf(fresh()), "gear" in fresh()], [0, false], "nada é gravado nem gasto por isso");
  });
  test("vale também para quem já jogava, sem mexer no registro dele", () => {
    const old: GameRecord = { ...fresh(), gear: { bought: [{ id: "elmo-aco", price: 3, day: T0 }], changes: [{ slot: "chapeu", item: "elmo-aco", day: T0 }] } };
    assert.ok(APRENDIZ.every((id) => owns(old, itemById(id))));
    assert.equal(wornOn(gearOf(old).changes, T0).chapeu, "elmo-aco");
  });
  test("nunca está à venda e não tem raridade: inicial não é raridade", () => {
    for (const id of STARTING) {
      assert.deepEqual([itemById(id).starting, itemById(id).rarity, itemById(id).price], [true, null, null], id);
      assert.equal(buyItem(itemById(id), fresh(), 9999, T0, NOW), null, id);
    }
    assert.equal((RARITIES as readonly string[]).includes("inicial"), false);
  });
  test("cada peça se equipa e desequipa, e o registro vale", () => {
    let r = fresh();
    for (const id of APRENDIZ) r = setInUse(itemById(id), r, true, T0, NOW)!;
    assert.ok(isGameRecord(r));
    assert.deepEqual(wornOn(gearOf(r).changes, T0), { chapeu: "elmo-tecido", armadura: "armadura-tecido", botas: "botas-tecido", arma: "espada", escudo: null, acessorio: null });
    r = setInUse(itemById("armadura"), r, true, T0, NOW)!;
    r = setInUse(itemById("elmo-tecido"), r, false, T0, NOW)!;
    assert.deepEqual([wornOn(gearOf(r).changes, T0).armadura, wornOn(gearOf(r).changes, T0).chapeu], ["armadura", null]);
    assert.ok(isGameRecord(r));
  });
  test("vestir uma peça de Aprendiz deixa um registro que a versão publicada antes desta também lê, sem gastar nem aparecer no extrato", () => {
    // a regra dela: toda peça usada ou é a espada e a túnica, ou está entre as compradas
    const readable = (r: GameRecord) => gearOf(r).changes.every((c) => c.item === null || ["espada", "armadura"].includes(c.item) || gearOf(r).bought.some((b) => b.id === c.item));
    let r = setInUse(itemById("elmo-tecido"), fresh(), true, T0, NOW)!;
    assert.ok(readable(r) && isGameRecord(r));
    r = setInUse(itemById("elmo-tecido"), r, false, "2026-12-25", NOW)!;
    r = setInUse(itemById("elmo-tecido"), r, true, "2026-12-26", NOW)!;
    assert.ok(readable(r) && isGameRecord(r), "vestir de novo não repete a peça");
    assert.deepEqual([spentOf(r), coinEntries([], [], r)], [0, []]);
    assert.deepEqual(setInUse(itemById("espada"), setInUse(itemById("espada"), fresh(), false, T0, NOW)!, true, T0, NOW)!.gear!.bought, [], "a espada e a túnica não precisam disso");
  });
  test("um registro das cópias de teste que comprou uma peça de Aprendiz continua abrindo, com o que foi pago", () => {
    const old: GameRecord = { ...fresh(), gear: { bought: [{ id: "armadura-tecido", price: 2, day: T0 }], changes: [{ slot: "armadura", item: "armadura-tecido", day: T0 }] } };
    assert.ok(isGearRecord(old.gear) && isGameRecord(old));
    assert.equal(spentOf(old), 2);
    assert.equal(isGearRecord({ bought: [{ id: "armadura", price: 2, day: T0 }], changes: [] }), false, "a Túnica e a Espada de Treino nunca foram vendidas");
  });
});
