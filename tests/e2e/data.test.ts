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
    assert.equal(r.version, 14);
    assert.deepEqual(r.stores.sort(), ["backupLog", "customExercises", "dayMeals", "diets", "exercisePrefs", "foodPrefs", "foods", "game", "gameDays", "gameEvents", "gameJournal", "mealPlan", "meta", "missions", "nutritionDays", "nutritionGoals", "nutritionPrefs", "routineChecks", "routineItems", "settings", "trainingPrefs", "trainingPrograms", "trainingSessions"]);
    assert.equal(r.schema?.version, 14);
    assert.deepEqual(r.schema?.history.map((h) => [h.from, h.to]), [[0, 14]]);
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
    assert.equal(r.version, 14);
    assert.deepEqual(r.settings, { id: "app", displayName: "Ana", updatedAt: "2026-12-01T10:00:00.000Z", weekStartsOn: 1 });
    assert.deepEqual(r.history, [
      [0, 1],
      [1, 14],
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
    assert.equal(r.version, 14);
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

describe("Alimentação no banco (v4)", () => {
  test("banco da Fase 0 (v2) migra para a v4 sem perder os ajustes", async () => {
    const r = await page.evaluate(async () => {
      const h = (window as unknown as W).__harness;
      const v2 = await h.openDatabase({ name: "t-v4", migrations: h.MIGRATIONS.slice(0, 2) });
      const s = await h.createSettingsRepository(v2).load();
      await h.createSettingsRepository(v2).save({ ...s, displayName: "Fase Zero", updatedAt: "2026-12-01T10:00:00.000Z" });
      v2.close();
      const v4 = await h.openDatabase({ name: "t-v4" });
      const settings = await h.createSettingsRepository(v4).load();
      const nutrition = await h.createNutritionRepository(v4).loadAll();
      const schema = await h.readSchemaInfo(v4);
      v4.close();
      return { version: v4.version, name: settings.displayName, foods: nutrition.foods.length, diets: nutrition.diets.length, plan: nutrition.plan.length, history: schema?.history.map((x) => [x.from, x.to]) };
    });
    assert.deepEqual(r, { version: 14, name: "Fase Zero", foods: 0, diets: 0, plan: 0, history: [[0, 2], [2, 14]] });
  });

  test("banco da Fase 1 (v3) com dados reais migra para a v4: o plano vira a dieta ativa, nada se perde", async () => {
    const r = await page.evaluate(async () => {
      const h = (window as unknown as W).__harness;
      const at = "2026-11-28T10:00:00.000Z";
      const v3 = await h.openDatabase({ name: "t-v3-v4", migrations: h.MIGRATIONS.slice(0, 3) });
      // Registros gravados exatamente no formato da v3.
      const per = { kcal: 128, protein: 2.5, carbs: 28.1, fat: 0.2 };
      const snap = { foodId: "f1", name: "Arroz cozido", unit: "g", referenceAmount: 100, per, amount: 150 };
      await v3.transaction(["foods", "mealPlan", "dayMeals", "nutritionDays", "nutritionGoals"], "readwrite", async (tx) => {
        tx.objectStore("foods").put({ id: "f1", name: "Arroz cozido", searchKey: "arroz cozido", unit: "g", referenceAmount: 100, per, notes: "", archived: false, createdAt: at, updatedAt: at, lastUsedAt: "2026-11-30T12:00:00.000Z" });
        tx.objectStore("mealPlan").put({ id: "m1", name: "Almoço", time: "12:30", weekdays: [1, 3, 5], items: [{ id: "i1", foodId: "f1", amount: 150 }], createdAt: at, updatedAt: at });
        tx.objectStore("dayMeals").put({ id: "r1", dayKey: "2026-11-30", planMealId: "m1", name: "Almoço", time: "12:30", status: "consumida", planned: [snap], items: [{ ...snap, id: "i1", eaten: true }], customized: false, statusAt: at, createdAt: at, updatedAt: at });
        tx.objectStore("nutritionDays").put({ dayKey: "2026-11-30", closedAt: at });
        tx.objectStore("nutritionGoals").put({ id: "goals", kcal: 2000, protein: null, carbs: null, fat: null, updatedAt: at });
      });
      v3.close();
      const v4 = await h.openDatabase({ name: "t-v3-v4" });
      const repo = h.createNutritionRepository(v4);
      const all = await repo.loadAll();
      const records = await repo.dayRecords("2026-11-30");
      const schema = await h.readSchemaInfo(v4);
      const indexes = await v4.transaction("foods", "readonly", async (tx) => Array.from(tx.objectStore("foods").indexNames));
      v4.close();
      return { all, records, history: schema?.history.map((x) => [x.from, x.to]), indexes };
    });
    assert.deepEqual(r.history, [[0, 3], [3, 14]]);
    assert.deepEqual(r.all.diets.map((d) => [d.id, d.name]), [["dieta-inicial", "Minha dieta"]]);
    assert.equal(r.all.prefs?.activeDietId, "dieta-inicial");
    // Salto v3 → v7 numa atualização só: as mudanças da v4 (dieta, medida) e da v7 (trocas) valem juntas.
    assert.deepEqual(r.all.plan.map((m) => [m.id, m.dietId, m.weekdays, m.items, m.options]), [["m1", "dieta-inicial", [1, 3, 5], [{ id: "i1", foodId: "f1", amount: 150, portion: null, review: false, alternatives: [] }], []]]);
    assert.deepEqual(r.all.foods.map((f) => [f.id, f.portions, "lastUsedAt" in f]), [["f1", [], false]]);
    assert.deepEqual(r.all.foodPrefs, [{ foodId: "f1", lastUsedAt: "2026-11-30T12:00:00.000Z", useCount: 1, portions: [] }]);
    assert.deepEqual(r.all.days, [{ dayKey: "2026-11-30", closedAt: "2026-11-28T10:00:00.000Z", dietId: null }]);
    assert.equal(r.all.goals?.kcal, 2000);
    assert.equal(r.records[0]?.items[0]?.portion, null);
    assert.equal(r.records[0]?.items[0]?.slot, "i1");
    assert.equal(r.records[0]?.status, "consumida");
    assert.deepEqual(r.indexes, ["by_searchKey"]);
  });

  test("repositório: dietas, refeições, registros por dia e período, uso dos alimentos e encerramento", async () => {
    const r = await page.evaluate(async () => {
      const h = (window as unknown as W).__harness;
      const db = await h.openDatabase({ name: "t-nutri" });
      const repo = h.createNutritionRepository(db);
      const at = "2026-12-01T10:00:00.000Z";
      const food = { id: "f1", name: "Arroz", searchKey: "arroz", unit: "g" as const, referenceAmount: 100, per: { kcal: 128, protein: 2.5, carbs: 28, fat: null }, portions: [{ id: "p1", label: "colher", amount: 25 }], notes: "", archived: false, createdAt: at, updatedAt: at };
      await repo.saveFood(food);
      await repo.saveDiet({ id: "d1", name: "Minha dieta", createdAt: at, updatedAt: at });
      await repo.savePrefs({ id: "prefs", activeDietId: "d1", updatedAt: at });
      await repo.savePlanMeal({ id: "m1", dietId: "d1", name: "Almoço", time: "12:30", weekdays: [0, 1, 2, 3, 4, 5, 6], items: [{ id: "i1", foodId: "f1", amount: 150, portion: null, review: false, alternatives: [] }, { id: "i2", foodId: "taco:3", amount: 100, portion: { label: "colher de servir cheia", amount: 55, count: 2 }, review: false, alternatives: [] }], options: [], createdAt: at, updatedAt: at });
      const snap = { foodId: "f1", name: "Arroz", unit: "g" as const, referenceAmount: 100, per: food.per, amount: 150, portion: null };
      const rec = (id: string, dayKey: string) => ({ id, dayKey, planMealId: "m1", name: "Almoço", time: "12:30", status: "consumida" as const, planned: [snap], items: [{ ...snap, id: "i1", eaten: true, slot: "i1" }], customized: false, statusAt: at, createdAt: at, updatedAt: at });
      const touched = await repo.applyDayChange({ put: [rec("r1", "2026-11-29"), rec("r2", "2026-11-30"), rec("r3", "2026-12-01")], remove: [], touchFoods: ["f1", "taco:3"] }, new Date("2026-12-01T12:00:00Z"));
      const day = (await repo.dayRecords("2026-11-30")).map((x) => x.id);
      const range = (await repo.rangeRecords("2026-11-30", "2026-12-01")).map((x) => x.id).sort();
      const open = await repo.openDaysBefore("2026-12-01");
      await repo.closeDays([], [{ dayKey: "2026-11-29", closedAt: at, dietId: null }]);
      const openAfter = await repo.openDaysBefore("2026-12-01");
      const chosen = await repo.setDayDiet("2026-12-02", "d1");
      const cleared = await repo.setDayDiet("2026-12-02", null);
      const all = await repo.loadAll();
      db.close();
      return { touched: touched.map((p) => [p.foodId, p.useCount]), day, range, open, openAfter, chosen, cleared, days: all.days, plan: all.plan.length, food: all.foods[0]?.per };
    });
    assert.deepEqual(r, {
      touched: [
        ["f1", 1],
        ["taco:3", 1],
      ],
      day: ["r2"],
      range: ["r2", "r3"],
      open: ["2026-11-29", "2026-11-30"],
      openAfter: ["2026-11-30"],
      chosen: { dayKey: "2026-12-02", closedAt: null, dietId: "d1" },
      cleared: null,
      days: [{ dayKey: "2026-11-29", closedAt: "2026-12-01T10:00:00.000Z", dietId: null }],
      plan: 1,
      food: { kcal: 128, protein: 2.5, carbs: 28, fat: null },
    });
  });

  test("excluir dieta leva as refeições dela; dias encerrados ficam, escolhas de dias abertos saem", async () => {
    const r = await page.evaluate(async () => {
      const h = (window as unknown as W).__harness;
      const db = await h.openDatabase({ name: "t-dieta" });
      const repo = h.createNutritionRepository(db);
      const at = "2026-12-01T10:00:00.000Z";
      await repo.saveDiet({ id: "d1", name: "Treino", createdAt: at, updatedAt: at }, [{ id: "m1", dietId: "d1", name: "Almoço", time: "12:30", weekdays: [1], items: [], options: [], createdAt: at, updatedAt: at }]);
      await repo.saveDiet({ id: "d2", name: "Descanso", createdAt: at, updatedAt: at }, [{ id: "m2", dietId: "d2", name: "Jantar", time: "20:00", weekdays: [1], items: [], options: [], createdAt: at, updatedAt: at }]);
      await repo.closeDays([], [{ dayKey: "2026-11-30", closedAt: at, dietId: "d1" }]);
      await repo.setDayDiet("2026-12-05", "d1");
      await repo.deleteDiet("d1", { id: "prefs", activeDietId: "d2", updatedAt: at });
      const all = await repo.loadAll();
      db.close();
      return { diets: all.diets.map((d) => d.id), plan: all.plan.map((m) => m.id), days: all.days, prefs: all.prefs?.activeDietId };
    });
    assert.deepEqual(r, { diets: ["d2"], plan: ["m2"], days: [{ dayKey: "2026-11-30", closedAt: "2026-12-01T10:00:00.000Z", dietId: null }], prefs: "d2" });
  });

  test("alimento usado numa dieta não pode ser excluído; os outros podem", async () => {
    const r = await page.evaluate(async () => {
      const h = (window as unknown as W).__harness;
      const db = await h.openDatabase({ name: "t-excluir" });
      const repo = h.createNutritionRepository(db);
      const at = "2026-12-01T10:00:00.000Z";
      const base = { searchKey: "x", unit: "g" as const, referenceAmount: 100, per: { kcal: 1, protein: 0, carbs: 0, fat: 0 }, portions: [], notes: "", archived: false, createdAt: at, updatedAt: at };
      await repo.saveFood({ ...base, id: "usado", name: "X", searchKey: "x" });
      await repo.saveFood({ ...base, id: "livre", name: "Y", searchKey: "y" });
      await repo.saveFoodPrefs({ foodId: "livre", lastUsedAt: at, useCount: 2, portions: [] });
      await repo.savePlanMeal({ id: "m1", dietId: "d1", name: "Jantar", time: "20:00", weekdays: [1], items: [{ id: "i1", foodId: "usado", amount: 10, portion: null, review: false, alternatives: [] }], options: [], createdAt: at, updatedAt: at });
      let blocked = "";
      try {
        await repo.deleteFood("usado");
      } catch (e) {
        blocked = e instanceof h.FoodInUseError ? "em uso" : String(e);
      }
      await repo.deleteFood("livre");
      const all = await repo.loadAll();
      db.close();
      return { blocked, left: all.foods.map((f) => f.id), prefs: all.foodPrefs.length };
    });
    assert.deepEqual(r, { blocked: "em uso", left: ["usado"], prefs: 0 });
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
    assert.deepEqual(r, { name: "Original", counts: { settings: 1, foods: 0, foodPrefs: 0, diets: 0, mealPlan: 0, dayMeals: 0, nutritionGoals: 0, nutritionPrefs: 0, nutritionDays: 0, customExercises: 0, exercisePrefs: 0, trainingPrograms: 0, trainingPrefs: 0, trainingSessions: 0, routineItems: 0, routineChecks: 0, game: 0, gameDays: 0, gameJournal: 0, missions: 0, gameEvents: 0 } });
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
