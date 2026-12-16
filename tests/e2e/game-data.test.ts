// Jogo, etapa J1 (15/12/2026, docs/jogo.md), no Chrome real: o banco v9 vira v10 só ganhando a store do jogo;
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

test("banco v9 vira v10: a store do jogo nasce vazia e nada mais muda", async () => {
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
    const v9 = await x.openDatabase({ name: "j-v9-v10", migrations: x.MIGRATIONS.slice(0, 9) });
    const item = { id: "r1", name: "Ler", kind: "habito", period: "dia", times: 1, weekdays: null, dueWeekday: null, dueMonthDay: null, time: null, onceDate: null, order: 1, paused: false, createdAt: "2026-12-10T12:00:00.000Z", updatedAt: "2026-12-10T12:00:00.000Z" };
    await v9.transaction(["routineItems"], "readwrite", (tx) => x.requestToPromise(tx.objectStore("routineItems").put(item)));
    v9.close();
    const before = await storeNames("j-v9-v10");
    const v10 = await x.openDatabase({ name: "j-v9-v10" });
    const items = await v10.transaction(["routineItems"], "readonly", (tx) => x.requestToPromise(tx.objectStore("routineItems").getAll()));
    const repo = x.createGameRepository(v10);
    const empty = await repo.load();
    const record = x.newGameRecord("2026-12-15", new Date("2026-12-15T19:00:00.000Z"));
    await repo.save(record);
    const loaded = await repo.load();
    const backup = await x.exportBackup(v10, { appVersion: "teste", now: new Date("2026-12-15T19:05:00.000Z") });
    v10.close();
    const after = await storeNames("j-v9-v10");
    return { version: v10.version, added: after.filter((s) => !before.includes(s)), items, empty, same: JSON.stringify(loaded) === JSON.stringify(record), backupGame: backup.counts.game, schema: backup.schemaVersion };
  });
  assert.equal(r.version, 10);
  assert.deepEqual(r.added, ["game"]);
  assert.equal(r.items.length, 1, "a Rotina continua lá");
  assert.equal(r.empty, null, "o jogo só começa quando for ativado");
  assert.ok(r.same);
  assert.equal(r.schema, 10);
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
