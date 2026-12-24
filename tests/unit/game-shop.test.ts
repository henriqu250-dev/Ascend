// Jogo: chefe a cada 10 níveis em rodízio (golem, dragão, lich; pedido de 16/12/2026), moedas por nível e por
// chefe, lojinha de bichinhos (lista de 16/12/2026).
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { simulate, type DayLedger, type TaskStatus, type WaveTask } from "../../src/domain/game/engine.ts";
import { buyPet, coinsSpent, PETS } from "../../src/domain/game/pets.ts";
import { isGameRecord, isStoredGameRecord, newGameRecord, upgradeGameRecord, withPets } from "../../src/domain/game/record.ts";
import { GAME } from "../../src/domain/game/rules.ts";
import { addDays } from "../../src/domain/time/dates.ts";

const T0 = "2026-12-01";
let n = 0;
const task = (status: TaskStatus): WaveTask => ({ key: `t${n++}`, area: "rotina", name: "x", status, xp: 10 });
const day = (i: number, closed: boolean, wave: WaveTask[], extra: Partial<DayLedger> = {}): DayLedger => ({ dayKey: addDays(T0, i), closed, wave, bonusXp: 0, bonusLoss: 0, forca: 0, foco: 0, sword: 0, ...extra });
/** XP que leva do nível 1 ao nível `lvl` (sem contar ondas limpas). */
const xpTo = (lvl: number) => (lvl - 1) * GAME.xpPerLevel;

describe("jogo: chefe a cada 10 níveis", () => {
  test("alcançou o nível 10: o golem chega no dia seguinte (não no mesmo dia)", () => {
    const sameDay = simulate([day(0, false, [task("pendente")], { bonusXp: xpTo(10) })]);
    assert.equal(sameDay.level, 10);
    assert.equal(sameDay.boss, "nenhum");
    assert.equal(sameDay.bossesWaiting, 1);
    assert.equal(sameDay.bossKind, "golem");
    const next = simulate([day(0, true, [], { bonusXp: xpTo(10) }), day(1, false, [task("pendente")])]);
    assert.equal(next.boss, "lutando");
    assert.equal(next.bossKind, "golem");
    assert.equal(next.nextBossLevel, 20);
  });

  test("nível 9 não chama ninguém", () => {
    const s = simulate([day(0, true, [], { bonusXp: xpTo(9) }), day(1, false, [task("pendente")])]);
    assert.equal(s.level, 9);
    assert.equal(s.boss, "nenhum");
    assert.equal(s.bossesWaiting, 0);
    assert.equal(s.nextBossLevel, 10);
  });

  test("onda limpa no dia dele derrota e dá 3 moedas; sem onda limpa, ele volta; dia sem tarefas ele espera", () => {
    const won = simulate([day(0, true, [], { bonusXp: xpTo(10) }), day(1, false, [task("feito")])]);
    assert.equal(won.boss, "derrotado");
    assert.equal(won.bossKind, "golem");
    assert.equal(won.bossesDefeated, 1);
    assert.equal(won.days.at(-1)!.bossDefeated, true);
    // nível 10 pelo XP + 1 pela onda limpa = 11 → 10 moedas dos níveis + 3 do golem.
    assert.equal(won.level, 11);
    assert.equal(won.coinsEarned, 13);
    const ledger = [day(0, true, [], { bonusXp: xpTo(10) }), day(1, true, [task("perdido")]), day(2, true, []), day(3, false, [task("pendente")])];
    const s = simulate(ledger);
    assert.deepEqual(s.days.map((d) => d.boss), [false, true, false, true]);
    assert.equal(s.boss, "lutando");
    assert.equal(s.bossesDefeated, 0);
  });

  test("rodízio: golem no 10, dragão no 20, lich no 30, e recomeça", () => {
    const ledger: DayLedger[] = [];
    const kinds: string[] = [];
    let i = 0;
    for (const target of [10, 20, 30, 40]) {
      // sobe até o marco num dia fechado, e derrota o chefe no dia seguinte (onda limpa)
      const before = simulate([...ledger, day(i, false, [])]);
      ledger.push(day(i++, true, [], { bonusXp: xpTo(target) - xpTo(before.level) - before.xp }));
      const fight = simulate([...ledger, day(i, false, [task("pendente")])]);
      assert.equal(fight.boss, "lutando", `nível ${target}`);
      kinds.push(fight.bossKind);
      ledger.push(day(i++, true, [task("feito")]));
    }
    assert.deepEqual(kinds, ["golem", "dragao", "lich", "golem"]);
    assert.equal(simulate([...ledger, day(i, false, [])]).bossesDefeated, 4);
  });
});

describe("jogo: moedas e lojinha", () => {
  test("1 moeda por nível subido (o nível nunca cai, então moeda não se perde)", () => {
    const s = simulate([day(0, true, [], { bonusXp: 320 }), day(1, true, [task("perdido")]), day(2, false, [])]);
    assert.equal(s.level, 3);
    assert.equal(s.coinsEarned, 2);
  });

  test("preços da lojinha, do mais barato ao mais caro", () => {
    assert.deepEqual(PETS.filter((p) => p.price !== null).map((p) => [p.id, p.price]).sort((a, b) => (a[1] as number) - (b[1] as number)), [["patinho", 2], ["capivara", 2], ["gato", 3], ["raposa", 3], ["caramelo", 5], ["biscoito", 7], ["dragao", 10], ["slime", 10], ["panda", 12], ["coelho", 12], ["lobo", 15], ["coruja", 24], ["golem", 36], ["ourico", 36], ["treant", 40], ["fenix", 56], ["grifo", 60]]);
    assert.deepEqual(PETS.filter((p) => p.price === null).map((p) => p.id), ["pinguim", "tartaruga"], "estes dois esperam o preço");
    assert.deepEqual(buyPet([], "pinguim", 99, T0), { ok: false, reason: "sem-moedas", missing: 0 });
  });

  test("comprar: precisa de moedas, não compra duas vezes e já leva o bichinho junto", () => {
    assert.deepEqual(buyPet([], "raposa", 2, T0), { ok: false, reason: "sem-moedas", missing: 1 });
    const first = buyPet([], "raposa", 3, T0);
    assert.ok(first.ok);
    if (!first.ok) return;
    assert.deepEqual(first.pets, [{ id: "raposa", price: 3, day: T0 }]);
    assert.equal(first.companion, "raposa");
    assert.deepEqual(buyPet(first.pets, "raposa", 99, T0), { ok: false, reason: "ja-tem", missing: 0 });
    const second = buyPet(first.pets, "capivara", 5 - coinsSpent(first.pets) + 3, T0);
    assert.ok(second.ok);
    if (second.ok) assert.equal(coinsSpent(second.pets), 5);
  });

  test("registro: novo vem sem bichinhos; o antigo (sem lojinha) é aceito e completado; companhia só de bichinho comprado", () => {
    const now = new Date("2026-12-15T12:00:00Z");
    const fresh = newGameRecord(T0, now);
    assert.deepEqual([fresh.pets, fresh.companion], [[], null]);
    assert.ok(isGameRecord(fresh));
    const { pets: _p, companion: _c, curveFrom: _f, ...legacy } = fresh;
    assert.equal(isGameRecord(legacy), false);
    assert.ok(isStoredGameRecord(legacy));
    assert.deepEqual(upgradeGameRecord(legacy), { ...fresh, curveFrom: null });
    const bought = withPets(fresh, [{ id: "lobo", price: 15, day: T0 }], "lobo", now);
    assert.ok(isGameRecord(bought));
    assert.equal(isGameRecord({ ...bought, companion: "panda" }), false, "não acompanha bichinho que não comprou");
    assert.equal(isGameRecord({ ...bought, pets: [...bought.pets, ...bought.pets] }), false, "sem compra repetida");
    assert.equal(isGameRecord({ ...bought, pets: [{ id: "unicórnio", price: 1, day: T0 }] }), false);
    assert.ok(isGameRecord(withPets(bought, bought.pets, null, now)), "pode deixar em casa");
  });
});
