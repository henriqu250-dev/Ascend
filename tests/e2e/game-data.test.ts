// Jogo, etapa J1 (15/12/2026, docs/jogo.md), no Chrome real: o banco v9 ganha as stores do jogo;
// o registro do jogo é gravado, lido de volta e vai no backup.
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import type { Browser, Page } from "playwright";
import { startServer, type StaticServer } from "../../tools/serve.ts";
import { buildHarness, launchBrowser } from "./support/browser.ts";
import type { Harness } from "./harness/harness.ts";

type W = { __harness: Harness };

let browser: Browser;
let server: StaticServer;
let page: Page;

before(async () => {
  server = await startServer(buildHarness());
  browser = await launchBrowser();
  page = await browser.newPage();
  await page.goto(`${server.url}/index.html`);
  await page.waitForSelector("body[data-ready=true]", { state: "attached" });
});

after(async () => {
  await browser?.close();
  await server?.close();
});

test("banco v9 vira v11: as stores do jogo nascem vazias, o item ganha só o atributo e nada mais muda", async () => {
  const r = await page.evaluate(async () => {
    const x = (window as unknown as W).__harness;
    const storeNames = (name: string) =>
      new Promise<string[]>((resolve, reject) => {
        const req = indexedDB.open(name);
        req.onsuccess = () => {
          const list = [...req.result.objectStoreNames];
          req.result.close();
          resolve(list);
        };
        req.onerror = () => reject(req.error);
      });
    const v9 = await x.openDatabase({ name: "j-v9-v11", migrations: x.MIGRATIONS.slice(0, 9) });
    const item = { id: "r1", name: "Ler", kind: "habito", period: "dia", times: 1, weekdays: null, dueWeekday: null, dueMonthDay: null, time: null, onceDate: null, order: 1, paused: false, createdAt: "2026-12-10T12:00:00.000Z", updatedAt: "2026-12-10T12:00:00.000Z" };
    await v9.transaction(["routineItems"], "readwrite", (tx) => x.requestToPromise(tx.objectStore("routineItems").put(item)));
    v9.close();
    const before = await storeNames("j-v9-v11");
    const db = await x.openDatabase({ name: "j-v9-v11" });
    const items = await db.transaction(["routineItems"], "readonly", (tx) => x.requestToPromise(tx.objectStore("routineItems").getAll()));
    const repo = x.createGameRepository(db);
    const empty = await repo.load();
    const record = x.newGameRecord("2026-12-15", new Date("2026-12-15T19:00:00.000Z"));
    await repo.save(record);
    const loaded = await repo.load();
    const backup = await x.exportBackup(db, { appVersion: "teste", now: new Date("2026-12-15T19:05:00.000Z") });
    db.close();
    const after = await storeNames("j-v9-v11");
    return { version: db.version, added: after.filter((s) => !before.includes(s)), item, items, empty, same: JSON.stringify(loaded) === JSON.stringify(record), backupGame: backup.counts.game, schema: backup.schemaVersion };
  });
  assert.equal(r.version, 14);
  assert.deepEqual(r.added, ["game", "gameDays", "gameEvents", "gameJournal", "missions"]);
  assert.deepEqual(r.items, [{ ...r.item, attribute: null, activity: "r1" }], "a Rotina continua lá");
  assert.equal(r.empty, null, "o jogo só começa quando for ativado");
  assert.ok(r.same);
  assert.equal(r.schema, 14);
  assert.equal(r.backupGame, 1, "o registro vai no backup");
});

test("registro do encontro: grava e lê na meta, mescla, inválido vira null, fica fora do backup e a versão do banco não muda", async () => {
  const r = await page.evaluate(async () => {
    const x = (window as unknown as W).__harness;
    const db = await x.openDatabase({ name: "j-encontro" });
    const last = x.MIGRATIONS.at(-1)!.version;
    const repo = x.createEncounterRepository(db);
    const empty = await repo.load();
    const a = { ...x.emptySeen("2026-12-16"), entered: ["a"], statuses: { a: "pendente" as const }, order: ["a"] };
    await repo.save(a);
    const first = await repo.load();
    // outra aba grava o que ela mostrou: no mesmo dia, as duas contam
    await repo.save({ ...x.emptySeen("2026-12-16"), entered: ["b"], bossIntro: true, statuses: { b: "pendente" as const }, order: ["b"] });
    const merged = await repo.load();
    let refused = false;
    try {
      await repo.save({ ...a, entered: [1] } as unknown as typeof a);
    } catch {
      refused = true;
    }
    // backup: a meta não vai e a restauração não apaga o registro
    const file = await x.exportBackup(db, { appVersion: "teste", now: new Date("2026-12-16T21:00:00.000Z") });
    const read = await x.readBackupFile(JSON.stringify(file));
    if (!read.ok) return { error: read.problem.message };
    await x.restoreBackup(db, read.backup);
    const afterRestore = await repo.load();
    // lixo gravado direto na meta: tratado como vazio, sem quebrar
    await db.transaction(["meta"], "readwrite", (tx) => x.requestToPromise(tx.objectStore("meta").put({ key: "game-encounter", dayKey: "ontem", entered: "x" })));
    const garbage = await repo.load();
    const version = db.version;
    db.close();
    return { empty, first, merged, refused, counts: Object.keys(file.counts), afterRestore, garbage, version, last };
  });
  assert.equal("error" in r, false, JSON.stringify(r));
  assert.equal(r.empty, null);
  assert.deepEqual(r.first?.entered, ["a"]);
  assert.deepEqual(r.merged?.entered, ["a", "b"]);
  assert.equal(r.merged?.bossIntro, true);
  assert.equal(r.refused, true, "registro inválido não é gravado");
  assert.equal(r.counts.includes("meta"), false, "a meta não entra no backup");
  assert.deepEqual(r.afterRestore?.entered, ["a", "b"], "restaurar um backup não apaga o que este aparelho já mostrou");
  assert.equal(r.garbage, null);
  assert.equal(r.version, r.last, "nenhuma versão nova do banco");
});

// ---------- RPG, Etapa 1: banco v11 (atributos e dias fechados) ----------

test("banco v10 vira v11 sem perder nada; se a atualização falhar no meio, o banco fica como estava e a próxima tentativa conclui", async () => {
  const r = await page.evaluate(async () => {
    const x = (window as unknown as W).__harness;
    const name = "j-v10-v11";
    const at = "2026-12-10T12:00:00.000Z";
    const item = { id: "r1", name: "Ler", kind: "habito", period: "dia", times: 1, weekdays: null, dueWeekday: null, dueMonthDay: null, time: null, onceDate: null, order: 1, paused: false, createdAt: at, updatedAt: at };
    const check = { id: "r1|2026-12-15", itemId: "r1", periodKey: "2026-12-15", count: 1, lastDay: "2026-12-15", lastAt: at };
    const game = { id: "game", startDay: "2026-12-15", seen: { level: 7, swordTier: 2, armorTier: 3 }, pets: [{ id: "raposa", price: 3, day: "2026-12-16" }], companion: "raposa", createdAt: at, updatedAt: at };
    const session = { id: "s1", dayKey: "2026-12-15", status: "concluido", exerciseIds: [], marca: "intacta" };
    const rows = { routineItems: item, routineChecks: check, game, trainingSessions: session } as const;
    type Store = keyof typeof rows;
    const names = Object.keys(rows) as Store[];
    const dump = async (db: Awaited<ReturnType<typeof x.openDatabase>>) => Object.fromEntries(await Promise.all(names.map(async (s) => [s, await db.transaction([s], "readonly", (tx) => x.requestToPromise(tx.objectStore(s).getAll()))])));
    const v10 = await x.openDatabase({ name, migrations: x.MIGRATIONS.slice(0, 10) });
    await v10.transaction(names, "readwrite", async (tx) => {
      for (const s of names) await x.requestToPromise(tx.objectStore(s).put(rows[s]));
    });
    v10.close();
    const broken = [...x.MIGRATIONS.slice(0, 10), { ...x.MIGRATIONS[10]!, upgrade(db: IDBDatabase, tx: IDBTransaction) { x.MIGRATIONS[10]!.upgrade(db, tx); throw new Error("queda simulada no meio da atualização"); } }];
    let failed = false;
    await x.openDatabase({ name, migrations: broken }).then((d) => d.close(), () => { failed = true; });
    const still = await x.openDatabase({ name, migrations: x.MIGRATIONS.slice(0, 10) });
    const after = { version: still.version, data: await dump(still) };
    still.close();
    const v11 = await x.openDatabase({ name });
    const done = { version: v11.version, data: await dump(v11), days: await x.createGameDaysRepository(v11).load(), game: await x.createGameRepository(v11).load() };
    v11.close();
    return { rows, failed, after, done };
  });
  const each = Object.fromEntries(Object.entries(r.rows).map(([k, v]) => [k, [v]]));
  assert.ok(r.failed, "a falha simulada aconteceu");
  assert.deepEqual(r.after, { version: 10, data: each }, "nada mudou no banco antigo");
  assert.equal(r.done.version, 14);
  assert.deepEqual(r.done.data, { ...each, routineItems: [{ ...r.rows.routineItems, attribute: null, activity: "r1" }], game: [{ ...r.rows.game, curveFrom: null }] });
  assert.deepEqual(r.done.days, []);
  assert.equal(r.done.game?.companion, "raposa");
});

test("dias fechados: gravar de novo não troca o que outra aba gravou; só o que parte do que está lá entra; dia que ainda não virou é reaberto", async () => {
  const r = await page.evaluate(async () => {
    const x = (window as unknown as W).__harness;
    const db = await x.openDatabase({ name: "j-dias" });
    const repo = x.createGameDaysRepository(db);
    const make = (dayKey: string, xp: number) => ({ dayKey, ledger: { dayKey, closed: true, wave: [], bonusXp: xp, bonusLoss: 0, forca: 0, foco: 0, sword: 0 }, awards: [], closedAt: "2026-12-16T12:00:00.000Z" });
    const xp = async () => (await repo.load()).map((d) => [d.dayKey, d.ledger.bonusXp]);
    const a = make("2026-12-15", 10);
    await repo.save([{ next: a, base: null }], "2026-12-16");
    await repo.save([{ next: make("2026-12-15", 99), base: null }], "2026-12-16");
    const second = await xp();
    await repo.save([{ next: make("2026-12-15", 77), base: make("2026-12-15", 5) }], "2026-12-16");
    const stale = await xp();
    await repo.save([{ next: make("2026-12-15", 30), base: a }], "2026-12-16");
    const grown = await xp();
    await repo.save([{ next: make("2026-12-16", 1), base: null }, { next: make("2026-12-17", 1), base: null }], "2026-12-18");
    await repo.save([], "2026-12-17");
    const reopened = await xp();
    const refused = await repo.save([{ next: { ...a, awards: "x" } as never, base: a }], "2026-12-18").then(() => false, () => true);
    const backup = await x.exportBackup(db, { appVersion: "teste", now: new Date("2026-12-18T19:05:00.000Z") });
    db.close();
    return { second, stale, grown, reopened, refused, inBackup: backup.counts.gameDays };
  });
  assert.deepEqual(r, { second: [["2026-12-15", 10]], stale: [["2026-12-15", 10]], grown: [["2026-12-15", 30]], reopened: [["2026-12-15", 30], ["2026-12-16", 1]], refused: true, inBackup: 2 });
});

test("banco v11 vira v12 sem perder nada: dias fechados, registro do jogo, itens e marcações iguais; falha no meio não muda o banco", async () => {
  const r = await page.evaluate(async () => {
    const x = (window as unknown as W).__harness;
    const name = "j-v11-v12";
    const at = "2026-12-20T12:00:00.000Z";
    const item = { id: "r1", name: "Ler", kind: "habito", period: "dia", times: 1, weekdays: null, dueWeekday: null, dueMonthDay: null, time: null, onceDate: null, attribute: "sabedoria", order: 1, paused: false, createdAt: at, updatedAt: at };
    const rows = {
      routineItems: item,
      routineChecks: { id: "r1|2026-12-21", itemId: "r1", periodKey: "2026-12-21", count: 1, lastDay: "2026-12-21", lastAt: at },
      game: { id: "game", startDay: "2026-12-20", seen: { level: 1, swordTier: 1, armorTier: 1 }, pets: [], companion: null, curveFrom: "2026-12-20", createdAt: at, updatedAt: at },
      gameDays: { dayKey: "2026-12-20", ledger: { dayKey: "2026-12-20", closed: true, wave: [], bonusXp: 10, bonusLoss: 0, forca: 0, foco: 0, sword: 0 }, awards: [{ key: "rotina:r1|2026-12-20", attribute: "sabedoria", xp: 10 }], closedAt: at },
    } as const;
    type Store = keyof typeof rows;
    const names = Object.keys(rows) as Store[];
    const dump = async (db: Awaited<ReturnType<typeof x.openDatabase>>) => Object.fromEntries(await Promise.all(names.map(async (s) => [s, await db.transaction([s], "readonly", (tx) => x.requestToPromise(tx.objectStore(s).getAll()))])));
    const old = await x.openDatabase({ name, migrations: x.MIGRATIONS.slice(0, 11) });
    await old.transaction(names, "readwrite", async (tx) => {
      for (const s of names) await x.requestToPromise(tx.objectStore(s).put(rows[s]));
    });
    old.close();
    const broken = [...x.MIGRATIONS.slice(0, 11), { ...x.MIGRATIONS[11]!, upgrade(db: IDBDatabase, tx: IDBTransaction) { x.MIGRATIONS[11]!.upgrade(db, tx); throw new Error("queda simulada"); } }];
    const failed = await x.openDatabase({ name, migrations: broken }).then((d) => (d.close(), false), () => true);
    const still = await x.openDatabase({ name, migrations: x.MIGRATIONS.slice(0, 11) });
    const untouched = await dump(still);
    still.close();
    const v12 = await x.openDatabase({ name });
    const data = await dump(v12);
    const days = await x.createGameDaysRepository(v12).load();
    const version = v12.version;
    v12.close();
    return { rows, failed, untouched, data, days, version };
  });
  const each = Object.fromEntries(Object.entries(r.rows).map(([k, v]) => [k, [v]]));
  assert.ok(r.failed);
  assert.deepEqual(r.untouched, each);
  assert.equal(r.version, 14);
  assert.deepEqual(r.data, { ...each, routineItems: [{ ...r.rows.routineItems, activity: "r1" }] });
  assert.deepEqual(r.days, [r.rows.gameDays], "o dia fechado continua valendo");
});

// ---------- Etapa 7: banco v14 (eventos das atividades) ----------

test("banco v13 vira v14 sem perder nada; se a atualização falhar no meio, fica como estava; duas abas conferindo ao mesmo tempo dão um evento de cada", async () => {
  const r = await page.evaluate(async () => {
    const x = (window as unknown as W).__harness;
    const name = "j-v13-v14";
    const at = "2026-12-23T12:00:00.000Z";
    const rows = {
      routineItems: { id: "r1", activity: "r1", name: "Ler", kind: "habito", period: "dia", times: 1, weekdays: null, dueWeekday: null, dueMonthDay: null, time: null, onceDate: null, attribute: null, order: 1, paused: false, createdAt: at, updatedAt: at },
      routineChecks: { id: "r1|2026-12-23", itemId: "r1", periodKey: "2026-12-23", count: 1, lastDay: "2026-12-23", lastAt: at },
      game: { id: "game", startDay: "2026-12-15", seen: { level: 7, swordTier: 2, armorTier: 3 }, pets: [], companion: null, curveFrom: "2026-12-15", createdAt: at, updatedAt: at },
      trainingSessions: { id: "s1", dayKey: "2026-12-15", status: "concluido", exerciseIds: [], marca: "intacta" },
      missions: { id: "missao:2026-12-22", marca: "intacta" },
      gameJournal: { id: "dia:2026-12-23", marca: "intacta" },
    } as const;
    type Store = keyof typeof rows;
    const names = Object.keys(rows) as Store[];
    const dump = async (db: Awaited<ReturnType<typeof x.openDatabase>>) => Object.fromEntries(await Promise.all(names.map(async (s) => [s, await db.transaction([s], "readonly", (tx) => x.requestToPromise(tx.objectStore(s).getAll()))])));
    const v13 = await x.openDatabase({ name, migrations: x.MIGRATIONS.slice(0, 13) });
    await v13.transaction(names, "readwrite", async (tx) => {
      for (const s of names) await x.requestToPromise(tx.objectStore(s).put(rows[s]));
    });
    v13.close();
    const broken = [...x.MIGRATIONS.slice(0, 13), { ...x.MIGRATIONS[13]!, upgrade(db: IDBDatabase, tx: IDBTransaction) { x.MIGRATIONS[13]!.upgrade(db, tx); throw new Error("queda simulada no meio da atualização"); } }];
    let failed = false;
    await x.openDatabase({ name, migrations: broken }).then((d) => d.close(), () => { failed = true; });
    const still = await x.openDatabase({ name, migrations: x.MIGRATIONS.slice(0, 13) });
    const after = { version: still.version, data: await dump(still) };
    still.close();
    const a = await x.openDatabase({ name });
    const b = await x.openDatabase({ name });
    const done = { version: a.version, data: await dump(a), events: await x.createGameEventsRepository(a).load() };
    const activity = { id: "rotina:r1|2026-12-24", category: "habito" as const, origin: "rotina" as const, name: "Ler", dayKey: "2026-12-24", at: "2026-12-24T12:00:00.000Z", foe: "rotina:r1", wave: true, xp: 10 };
    const now = new Date("2026-12-24T12:01:00.000Z");
    const [ra, rb] = [x.createGameEventsRepository(a), x.createGameEventsRepository(b)];
    await Promise.all([ra.sync([activity], "2026-12-24", now), rb.sync([activity], "2026-12-24", now), ra.sync([activity], "2026-12-24", now)]);
    await Promise.all([ra.present([activity.id], now), rb.present([activity.id], new Date(now.getTime() + 9000)), rb.sync([activity], "2026-12-24", now)]);
    const events = await rb.load();
    a.close();
    b.close();
    return { rows, failed, after, done, events };
  });
  const each = Object.fromEntries(Object.entries(r.rows).map(([k, v]) => [k, [v]]));
  assert.ok(r.failed, "a falha simulada aconteceu");
  assert.deepEqual(r.after, { version: 13, data: each }, "nada mudou no banco antigo");
  assert.deepEqual(r.done, { version: 14, data: each, events: [] });
  assert.deepEqual(r.events.map((e) => [e.id, e.state, e.shownAt]), [["rotina:r1|2026-12-24", "apresentado", "2026-12-24T12:01:00.000Z"]]);
});
