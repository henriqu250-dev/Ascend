// Integração da camada de dados no Chrome real (IndexedDB de verdade).
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import type { Browser, Page } from "playwright";
import { startServer, type StaticServer } from "../../tools/serve.ts";
import { buildHarness, launchBrowser, trackErrors } from "./support/browser.ts";
import type { Harness } from "./harness/harness.ts";

type W = { __harness: Harness };

let browser: Browser;
let server: StaticServer;
let page: Page;
let errors: string[];

before(async () => {
  server = await startServer(buildHarness());
  browser = await launchBrowser();
  page = await browser.newPage();
  errors = trackErrors(page);
  await page.goto(`${server.url}/index.html`);
  await page.waitForSelector("body[data-ready=true]", { state: "attached" });
});

after(async () => {
  await browser?.close();
  await server?.close();
});

describe("IndexedDB: schema e migrações", () => {
  test("banco novo nasce na versão atual, com stores, histórico e identificação da instalação", async () => {
    const r = await page.evaluate(async () => {
      const h = (window as unknown as W).__harness;
      const db = await h.openDatabase({ name: "t-novo" });
      const schema = await h.readSchemaInfo(db);
      const install = await h.readInstallInfo(db);
      const stores = await db.transaction("meta", "readonly", async (tx) => Array.from(tx.db.objectStoreNames));
      db.close();
      return { version: db.version, stores, schema, install };
    });
    assert.equal(r.version, 3);
    assert.deepEqual(r.stores.sort(), ["backupLog", "dayMeals", "foods", "mealPlan", "meta", "nutritionDays", "nutritionGoals", "settings"]);
    assert.equal(r.schema?.version, 3);
    assert.deepEqual(r.schema?.history.map((h) => [h.from, h.to]), [[0, 3]]);
    assert.match(r.install?.installId ?? "", /^[0-9a-f-]{36}$/);
  });

  test("migração v1 → v2 preserva os dados e completa os ajustes", async () => {
    const r = await page.evaluate(async () => {
      const h = (window as unknown as W).__harness;
      const v1 = await h.openDatabase({ name: "t-mig", migrations: h.MIGRATIONS.slice(0, 1) });
      await v1.transaction("settings", "readwrite", (tx) =>
        h.requestToPromise(tx.objectStore("settings").put({ id: "app", displayName: "Ana", updatedAt: "2026-12-01T10:00:00.000Z" })),
      );
      v1.close();
      const v2 = await h.openDatabase({ name: "t-mig" });
      const settings = await h.createSettingsRepository(v2).load();
      const schema = await h.readSchemaInfo(v2);
      const stores = await v2.transaction("meta", "readonly", async (tx) => Array.from(tx.db.objectStoreNames));
      v2.close();
      return { version: v2.version, settings, history: schema?.history.map((x) => [x.from, x.to]), stores };
    });
    assert.equal(r.version, 3);
    assert.deepEqual(r.settings, { id: "app", displayName: "Ana", updatedAt: "2026-12-01T10:00:00.000Z", weekStartsOn: 1 });
    assert.deepEqual(r.history, [
      [0, 1],
      [1, 3],
    ]);
    assert.ok(r.stores.includes("backupLog"));
  });

  test("migração com erro é desfeita: banco continua na versão anterior com os dados intactos", async () => {
    const r = await page.evaluate(async () => {
      const h = (window as unknown as W).__harness;
      const v1 = await h.openDatabase({ name: "t-falha", migrations: h.MIGRATIONS.slice(0, 1) });
      await v1.transaction("settings", "readwrite", (tx) =>
        h.requestToPromise(tx.objectStore("settings").put({ id: "app", displayName: "Ana", updatedAt: "2026-12-01T10:00:00.000Z" })),
      );
      v1.close();
      const broken = [
        h.MIGRATIONS[0]!,
        {
          version: 2,
          description: "quebrada",
          upgrade(db: IDBDatabase) {
            db.createObjectStore("parcial");
            throw new Error("falha simulada no meio da migração");
          },
          upgradeBackupData: (d: Record<string, unknown[]>) => d,
        },
      ];
      let code = "";
      try {
        await h.openDatabase({ name: "t-falha", migrations: broken });
      } catch (e) {
        code = (e as { code?: string }).code ?? String(e);
      }
      const again = await h.openDatabase({ name: "t-falha", migrations: h.MIGRATIONS.slice(0, 1) });
      const stores = await again.transaction("meta", "readonly", async (tx) => Array.from(tx.db.objectStoreNames));
      const data = await again.transaction("settings", "readonly", (tx) => h.requestToPromise(tx.objectStore("settings").get("app")));
      again.close();
      return { code, version: again.version, stores, data };
    });
    assert.equal(r.code, "migration-failed");
    assert.equal(r.version, 1);
    assert.deepEqual(r.stores.sort(), ["meta", "settings"]);
    assert.deepEqual(r.data, { id: "app", displayName: "Ana", updatedAt: "2026-12-01T10:00:00.000Z" });
  });

  test("app mais antigo que o banco recebe erro claro em vez de corromper dados", async () => {
    const code = await page.evaluate(async () => {
      const h = (window as unknown as W).__harness;
      (await h.openDatabase({ name: "t-futuro" })).close();
      try {
        await h.openDatabase({ name: "t-futuro", migrations: h.MIGRATIONS.slice(0, 1) });
        return "abriu";
      } catch (e) {
        return (e as { code?: string }).code;
      }
    });
    assert.equal(code, "version-too-new");
  });

  test("conexão antiga é fechada e avisada quando outra aba atualiza o banco", async () => {
    const r = await page.evaluate(async () => {
      const h = (window as unknown as W).__harness;
      let notified = false;
      const old = await h.openDatabase({ name: "t-aba", migrations: h.MIGRATIONS.slice(0, 1), onVersionChange: () => (notified = true) });
      const fresh = await h.openDatabase({ name: "t-aba" });
      let closedCode = "";
      try {
        await old.transaction("settings", "readonly", async () => 1);
      } catch (e) {
        closedCode = (e as { code?: string }).code ?? "";
      }
      fresh.close();
      return { notified, version: fresh.version, closedCode };
    });
    assert.equal(r.notified, true);
    assert.equal(r.version, 3);
    assert.equal(r.closedCode, "closed");
  });
});

describe("IndexedDB: transações e repositórios", () => {
  test("erro no meio de uma transação desfaz todas as gravações dela", async () => {
    const r = await page.evaluate(async () => {
      const h = (window as unknown as W).__harness;
      const db = await h.openDatabase({ name: "t-atomico" });
      const repo = h.createSettingsRepository(db);
      const before = await repo.load();
      let code = "";
      try {
        await db.transaction(["settings", "backupLog"], "readwrite", async (tx) => {
          tx.objectStore("backupLog").put({ id: "x", kind: "export", at: "2026-12-01T10:00:00.000Z", schemaVersion: 2, checksum: "", counts: {}, fileName: "" });
          tx.objectStore("settings").put({ ...before, displayName: "Alterado" });
          throw new Error("falha simulada");
        });
      } catch (e) {
        code = (e as { code?: string }).code ?? "";
      }
      const after = await repo.load();
      const logCount = await db.transaction("backupLog", "readonly", (tx) => h.requestToPromise(tx.objectStore("backupLog").count()));
      db.close();
      return { code, same: JSON.stringify(before) === JSON.stringify(after), logCount };
    });
    assert.equal(r.code, "transaction-failed");
    assert.equal(r.same, true);
    assert.equal(r.logCount, 0);
  });

  test("ajustes persistem depois de fechar e reabrir a conexão", async () => {
    const r = await page.evaluate(async () => {
      const h = (window as unknown as W).__harness;
      const db = await h.openDatabase({ name: "t-persist" });
      const repo = h.createSettingsRepository(db);
      const s = await repo.load();
      await repo.save({ ...s, displayName: "Portador", weekStartsOn: 0, updatedAt: "2026-12-01T22:00:00.000Z" });
      db.close();
      const reopened = await h.openDatabase({ name: "t-persist" });
      const loaded = await h.createSettingsRepository(reopened).load();
      reopened.close();
      return loaded;
    });
    assert.equal(r.displayName, "Portador");
    assert.equal(r.weekStartsOn, 0);
  });

  test("ajustes inválidos não são gravados", async () => {
    const r = await page.evaluate(async () => {
      const h = (window as unknown as W).__harness;
      const db = await h.openDatabase({ name: "t-invalido" });
      const repo = h.createSettingsRepository(db);
      const s = await repo.load();
      let rejected = false;
      try {
        await repo.save({ ...s, weekStartsOn: 4 as 0 });
      } catch {
        rejected = true;
      }
      const after = await repo.load();
      db.close();
      return { rejected, week: after.weekStartsOn };
    });
    assert.equal(r.rejected, true);
    assert.equal(r.week, 1);
  });

  test("histórico de backup devolve a entrada mais recente por tipo", async () => {
    const r = await page.evaluate(async () => {
      const h = (window as unknown as W).__harness;
      const db = await h.openDatabase({ name: "t-log" });
      const log = h.createBackupLogRepository(db);
      const base = { schemaVersion: 2, checksum: "c", counts: {}, fileName: "f.json" };
      await log.add({ ...base, id: "1", kind: "export", at: "2026-12-01T10:00:00.000Z" });
      await log.add({ ...base, id: "2", kind: "import", at: "2026-12-01T11:00:00.000Z" });
      await log.add({ ...base, id: "3", kind: "export", at: "2026-11-30T09:00:00.000Z" });
      const latest = await log.latest();
      const latestExport = await log.latest("export");
      db.close();
      return [latest?.id, latestExport?.id];
    });
    assert.deepEqual(r, ["2", "1"]);
  });
});

describe("Alimentação no banco (v3)", () => {
  test("banco da Fase 0 (v2) migra para a v3 sem perder os ajustes", async () => {
    const r = await page.evaluate(async () => {
      const h = (window as unknown as W).__harness;
      const v2 = await h.openDatabase({ name: "t-v3", migrations: h.MIGRATIONS.slice(0, 2) });
      const s = await h.createSettingsRepository(v2).load();
      await h.createSettingsRepository(v2).save({ ...s, displayName: "Fase Zero", updatedAt: "2026-12-01T10:00:00.000Z" });
      v2.close();
      const v3 = await h.openDatabase({ name: "t-v3" });
      const settings = await h.createSettingsRepository(v3).load();
      const nutrition = await h.createNutritionRepository(v3).loadAll();
      const schema = await h.readSchemaInfo(v3);
      v3.close();
      return { version: v3.version, name: settings.displayName, foods: nutrition.foods.length, plan: nutrition.plan.length, history: schema?.history.map((x) => [x.from, x.to]) };
    });
    assert.deepEqual(r, { version: 3, name: "Fase Zero", foods: 0, plan: 0, history: [[0, 2], [2, 3]] });
  });

  test("repositório: salvar, consultar por dia e por período, encerrar dias", async () => {
    const r = await page.evaluate(async () => {
      const h = (window as unknown as W).__harness;
      const db = await h.openDatabase({ name: "t-nutri" });
      const repo = h.createNutritionRepository(db);
      const at = "2026-12-01T10:00:00.000Z";
      const food = { id: "f1", name: "Arroz", searchKey: "arroz", unit: "g" as const, referenceAmount: 100, per: { kcal: 128, protein: 2.5, carbs: 28, fat: 0.2 }, notes: "", archived: false, createdAt: at, updatedAt: at, lastUsedAt: null };
      await repo.saveFood(food);
      await repo.savePlanMeal({ id: "m1", name: "Almoço", time: "12:30", weekdays: [0, 1, 2, 3, 4, 5, 6], items: [{ id: "i1", foodId: "f1", amount: 150 }], createdAt: at, updatedAt: at });
      const snap = { foodId: "f1", name: "Arroz", unit: "g" as const, referenceAmount: 100, per: food.per, amount: 150 };
      const rec = (id: string, dayKey: string) => ({ id, dayKey, planMealId: "m1", name: "Almoço", time: "12:30", status: "consumida" as const, planned: [snap], items: [{ ...snap, id: "i1", eaten: true }], customized: false, statusAt: at, createdAt: at, updatedAt: at });
      await repo.applyDayChange({ put: [rec("r1", "2026-11-29"), rec("r2", "2026-11-30"), rec("r3", "2026-12-01")], remove: [], touchFoods: ["f1"] }, new Date("2026-12-01T12:00:00Z"));
      const day = (await repo.dayRecords("2026-11-30")).map((x) => x.id);
      const range = (await repo.rangeRecords("2026-11-30", "2026-12-01")).map((x) => x.id).sort();
      const open = await repo.openDaysBefore("2026-12-01");
      await repo.closeDays([], [{ dayKey: "2026-11-29", closedAt: at }]);
      const openAfter = await repo.openDaysBefore("2026-12-01");
      const all = await repo.loadAll();
      db.close();
      return { day, range, open, openAfter, lastUsed: all.foods[0]?.lastUsedAt, closed: [...all.closedDays] };
    });
    assert.deepEqual(r, {
      day: ["r2"],
      range: ["r2", "r3"],
      open: ["2026-11-29", "2026-11-30"],
      openAfter: ["2026-11-30"],
      lastUsed: "2026-12-01T12:00:00.000Z",
      closed: ["2026-11-29"],
    });
  });

  test("alimento usado no plano não pode ser excluído; os outros podem", async () => {
    const r = await page.evaluate(async () => {
      const h = (window as unknown as W).__harness;
      const db = await h.openDatabase({ name: "t-excluir" });
      const repo = h.createNutritionRepository(db);
      const at = "2026-12-01T10:00:00.000Z";
      const base = { searchKey: "x", unit: "g" as const, referenceAmount: 100, per: { kcal: 1, protein: 0, carbs: 0, fat: 0 }, notes: "", archived: false, createdAt: at, updatedAt: at, lastUsedAt: null };
      await repo.saveFood({ ...base, id: "usado", name: "X", searchKey: "x" });
      await repo.saveFood({ ...base, id: "livre", name: "Y", searchKey: "y" });
      await repo.savePlanMeal({ id: "m1", name: "Jantar", time: "20:00", weekdays: [1], items: [{ id: "i1", foodId: "usado", amount: 10 }], createdAt: at, updatedAt: at });
      let blocked = "";
      try {
        await repo.deleteFood("usado");
      } catch (e) {
        blocked = e instanceof h.FoodInUseError ? "em uso" : String(e);
      }
      await repo.deleteFood("livre");
      const left = (await repo.loadAll()).foods.map((f) => f.id);
      db.close();
      return { blocked, left };
    });
    assert.deepEqual(r, { blocked: "em uso", left: ["usado"] });
  });

  test("registro inválido não é gravado e a transação inteira é desfeita", async () => {
    const r = await page.evaluate(async () => {
      const h = (window as unknown as W).__harness;
      const db = await h.openDatabase({ name: "t-invalido-dia" });
      const repo = h.createNutritionRepository(db);
      let rejected = false;
      try {
        await repo.applyDayChange({ put: [{ id: "x" } as never], remove: [], touchFoods: [] }, new Date());
      } catch {
        rejected = true;
      }
      const count = (await repo.rangeRecords("0000-01-01", "9999-12-31")).length;
      db.close();
      return { rejected, count };
    });
    assert.deepEqual(r, { rejected: true, count: 0 });
  });
});

describe("Backup na camada de dados", () => {
  test("exportar e restaurar devolve exatamente os mesmos dados", async () => {
    const r = await page.evaluate(async () => {
      const h = (window as unknown as W).__harness;
      const db = await h.openDatabase({ name: "t-backup" });
      const repo = h.createSettingsRepository(db);
      const s = await repo.load();
      await repo.save({ ...s, displayName: "Original", updatedAt: "2026-12-01T20:00:00.000Z" });
      const file = await h.exportBackup(db, { appVersion: "0.1.0", now: new Date("2026-12-01T21:00:00Z") });
      await repo.save({ ...s, displayName: "Mudou depois", updatedAt: "2026-12-01T21:30:00.000Z" });
      const read = await h.readBackupFile(JSON.stringify(file));
      if (!read.ok) return { error: read.problem.code };
      await h.restoreBackup(db, read.backup);
      const restored = await repo.load();
      db.close();
      return { name: restored.displayName, counts: file.counts };
    });
    assert.deepEqual(r, { name: "Original", counts: { settings: 1, foods: 0, mealPlan: 0, dayMeals: 0, nutritionGoals: 0, nutritionDays: 0 } });
  });

  test("restauração que falha no meio não altera os dados existentes", async () => {
    const r = await page.evaluate(async () => {
      const h = (window as unknown as W).__harness;
      const db = await h.openDatabase({ name: "t-restore-falha" });
      const repo = h.createSettingsRepository(db);
      const s = await repo.load();
      await repo.save({ ...s, displayName: "Intacto", updatedAt: "2026-12-01T20:00:00.000Z" });
      // Backup forjado sem passar pela validação: o registro não tem a chave primária "id".
      const forged = {
        createdAt: "2026-12-01T21:00:00.000Z",
        appVersion: "0.1.0",
        sourceSchemaVersion: 3,
        schemaVersion: 3,
        checksum: "",
        counts: { settings: 1 },
        data: { settings: [{ displayName: "Invasor" }] },
      };
      let failed = false;
      try {
        await h.restoreBackup(db, forged);
      } catch {
        failed = true;
      }
      const after = await repo.load();
      db.close();
      return { failed, name: after.displayName };
    });
    assert.deepEqual(r, { failed: true, name: "Intacto" });
  });

  test("erro ao desenhar uma tela fica contido e a tela pode tentar de novo", async () => {
    const before = errors.length;
    const r = await page.evaluate(async () => {
      const h = (window as unknown as W).__harness;
      const host = document.createElement("div");
      document.body.append(host);
      const crash = h.mountCrash(host);
      await new Promise((resolve) => setTimeout(resolve, 50));
      const fallback = host.querySelector('[role="alert"]')?.textContent ?? null;
      const sibling = host.querySelector('[data-testid="sibling"]')?.textContent ?? null;
      crash.heal();
      host.querySelector<HTMLButtonElement>("button")?.click();
      await new Promise((resolve) => setTimeout(resolve, 50));
      const recovered = host.querySelector('[data-testid="recovered"]')?.textContent ?? null;
      host.remove();
      return { fallback, sibling, recovered, logged: crash.errors() };
    });
    assert.equal(r.fallback, "Falha simulada ao desenharTentar de novo");
    assert.equal(r.sibling, "Menu continua de pé");
    assert.equal(r.recovered, "Tela recuperada");
    assert.ok(r.logged.includes("tela: Falha simulada ao desenhar"));
    // O React registra no console o erro capturado; é o esperado neste teste.
    const added = errors.splice(before);
    assert.ok(added.every((e) => e.includes("Falha simulada")), added.join("\n"));
  });

  test("nenhum erro de JavaScript na página de integração", () => {
    assert.deepEqual(errors, []);
  });
});
