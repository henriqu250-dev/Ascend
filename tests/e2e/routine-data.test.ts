// Rotina na camada de dados, no Chrome real (13/12/2026): migração v5 → v6 sem tocar em nada da
// Alimentação e do Treino, repositório (marcações só dos períodos de agora; excluir o item leva as
// marcações dele) e backup com a Rotina.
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

describe("Rotina: banco", () => {
  test("banco v5 com dados vira v6: tudo o que existia fica igual e as stores da Rotina nascem vazias", async () => {
    const r = await page.evaluate(async () => {
      const h = (window as unknown as W).__harness;
      const old = ["settings", "foods", "trainingPrograms", "trainingPrefs"] as const;
      const v5 = await h.openDatabase({ name: "t-v5-v6", migrations: h.MIGRATIONS.slice(0, 5) });
      await h.createSettingsRepository(v5).save({ id: "app", displayName: "Ana", updatedAt: "2026-12-01T10:00:00.000Z", weekStartsOn: 0 });
      await v5.transaction(["foods", "trainingPrefs"], "readwrite", async (tx) => {
        await h.requestToPromise(tx.objectStore("foods").put({ id: "f1", name: "Arroz", searchKey: "arroz" }));
        await h.requestToPromise(tx.objectStore("trainingPrefs").put({ id: "prefs", loadStep: 2.5 }));
      });
      const dump = (db: Awaited<ReturnType<typeof h.openDatabase>>) =>
        db.transaction([...old], "readonly", async (tx) => {
          const out: Record<string, unknown[]> = {};
          for (const s of old) out[s] = await h.requestToPromise(tx.objectStore(s).getAll());
          return out;
        });
      const before = await dump(v5);
      v5.close();
      // Até a v6 (a migração deste teste); a v7 (trocas na dieta) tem o teste dela em nutrition-swaps.test.ts.
      const v6 = await h.openDatabase({ name: "t-v5-v6", migrations: h.MIGRATIONS.slice(0, 6) });
      const afterDump = await dump(v6);
      const schema = await h.readSchemaInfo(v6);
      const idx = await v6.transaction(["routineItems", "routineChecks"], "readonly", async (tx) => ({
        items: await h.requestToPromise(tx.objectStore("routineItems").count()),
        checks: await h.requestToPromise(tx.objectStore("routineChecks").count()),
        indexes: Array.from(tx.objectStore("routineChecks").indexNames).sort(),
      }));
      v6.close();
      return { before, after: afterDump, version: v6.version, history: schema?.history.map((x) => [x.from, x.to]), idx };
    });
    assert.equal(r.version, 6);
    assert.deepEqual(r.history, [[0, 5], [5, 6]]);
    assert.deepEqual(r.after, r.before);
    assert.equal(r.before.foods!.length, 1);
    assert.deepEqual(r.idx, { items: 0, checks: 0, indexes: ["by_item", "by_period"] });
  });

  test("repositório: lê só as marcações dos períodos pedidos; excluir o item leva as marcações; apagar a marcação", async () => {
    const r = await page.evaluate(async () => {
      const h = (window as unknown as W).__harness;
      const d = h.routineDomain;
      const db = await h.openDatabase({ name: "t-rotina" });
      const repo = h.createRoutineRepository(db);
      const now = new Date("2026-12-13T12:00:00.000Z");
      const base = { weekdays: null, dueWeekday: null, dueMonthDay: null, time: null, onceDate: null, attribute: null };
      const a = d.itemFromInput({ ...base, name: "Água", kind: "habito", period: "dia", times: 1 }, { id: "a", order: 0, now });
      const m = d.itemFromInput({ ...base, name: "Meditar", kind: "habito", period: "semana", times: 3 }, { id: "m", order: 0, now });
      await repo.saveItem(a);
      await repo.saveItems([m]);
      const today = "2026-12-13";
      const yesterday = d.nextCheck(a, "2026-12-12", 1, "2026-12-12", now)!;
      const todayCheck = d.nextCheck(a, today, 1, today, now)!;
      const week = d.nextCheck(m, d.periodKeyOf("semana", today, 1), 2, today, now)!;
      for (const c of [yesterday, todayCheck, week]) await repo.setCheck(c.id, c);
      const loaded = await repo.loadAll(d.currentKeys(today, 1));
      await repo.setCheck(todayCheck.id, null);
      const afterUncheck = await repo.loadAll(d.currentKeys(today, 1));
      await repo.deleteItem("a");
      const all = await db.transaction(["routineItems", "routineChecks"], "readonly", async (tx) => ({
        items: ((await h.requestToPromise(tx.objectStore("routineItems").getAll())) as Array<{ id: string }>).map((i) => i.id),
        checks: ((await h.requestToPromise(tx.objectStore("routineChecks").getAll())) as Array<{ id: string }>).map((c) => c.id).sort(),
      }));
      let refused = "";
      try {
        await repo.saveItem({ ...a, times: 0 });
      } catch (e) {
        refused = (e as Error).message;
      }
      db.close();
      return { loaded: loaded.checks.map((c) => c.id).sort(), items: loaded.items.map((i) => i.id).sort(), afterUncheck: afterUncheck.checks.map((c) => c.id), all, refused };
    });
    assert.deepEqual(r.items, ["a", "m"]);
    assert.deepEqual(r.loaded, ["a|2026-12-13", "m|S2026-12-07"], "a marcação de ontem não é lida");
    assert.deepEqual(r.afterUncheck, ["m|S2026-12-07"]);
    assert.deepEqual(r.all, { items: ["m"], checks: ["m|S2026-12-07"] }, "excluir o item levou as duas marcações dele (ontem e hoje)");
    assert.match(r.refused, /inválido/);
  });

  test("nenhum erro de JavaScript", () => {
    assert.deepEqual(errors, []);
  });
});
