// Descanso mínimo de 2 min (14/12/2026, docs/treino-descanso.md), no Chrome real:
// - banco v8 vira v9: fichas, última configuração, padrão e treino em andamento sobem para 2 min; histórico e bi-set ficam;
// - Ajustes: o padrão de exercício novo não aceita menos de 120 s.
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import type { Browser, BrowserContext, Page } from "playwright";
import { startServer, type StaticServer } from "../../tools/serve.ts";
import { buildHarness, launchBrowser, MOBILE, trackErrors } from "./support/browser.ts";
import { buildApp, goToRoute, openRoute } from "./support/app.ts";
import type { Harness } from "./harness/harness.ts";

type W = { __harness: Harness };

let browser: Browser;
let server: StaticServer;
let harnessServer: StaticServer;
let context: BrowserContext;
let page: Page;
let errors: string[];

before(async () => {
  server = await startServer(buildApp("descanso").dir);
  harnessServer = await startServer(buildHarness());
  browser = await launchBrowser();
  context = await browser.newContext(MOBILE);
  page = await context.newPage();
  errors = trackErrors(page);
});

after(async () => {
  await context?.close();
  await browser?.close();
  await server?.close();
  await harnessServer?.close();
});

describe("Descanso mínimo: banco", () => {
  test("banco v8 vira v9: o que estava abaixo de 2 min sobe; histórico, bi-set e o resto ficam", async () => {
    const h = await browser.newPage();
    try {
      await h.goto(`${harnessServer.url}/index.html`);
      await h.waitForSelector("body[data-ready=true]", { state: "attached" });
      const r = await h.evaluate(async () => {
        const x = (window as unknown as W).__harness;
        const sets = [{ warmup: false, technique: null, target: { min: 8, max: 8 }, load: null }];
        const item = (id: string, exerciseId: string, restSec: number, technique = "normal") => ({ id, exerciseId, measure: "carga-reps", technique, restSec, notes: "", loadStep: null, sets });
        const at = "2026-12-14T18:00:00.000Z";
        const exercise = (key: string, restSec: number) => ({
          key,
          exerciseId: "lib:voador",
          name: "Voador",
          group: "peito",
          equipment: "maquina",
          measure: "carga-reps",
          technique: "normal",
          restSec,
          notes: "",
          loadStep: null,
          pairedWithNext: false,
          planned: sets,
          sets: [{ id: `${key}-1`, warmup: false, technique: null, done: false, doneAt: null, note: "", entries: [{ part: "principal", load: null, reps: null, seconds: null, restBeforeSec: null }] }],
        });
        const session = (id: string, status: string, restSec: number) => ({
          id,
          dayKey: "2026-12-14",
          status,
          revision: 1,
          programId: "p1",
          programName: "Ficha",
          dayId: "d1",
          dayName: "Push",
          startedAt: at,
          finishedAt: status === "concluida" ? "2026-12-14T19:00:00.000Z" : null,
          pauses: [],
          durationSec: status === "concluida" ? 3600 : null,
          durationEdited: false,
          current: 0,
          rest: null,
          exercises: [exercise(`${id}-a`, restSec)],
          exerciseIds: ["lib:voador"],
          notes: "",
          createdAt: at,
          updatedAt: at,
        });
        const v8 = await x.openDatabase({ name: "t-v8-v9", migrations: x.MIGRATIONS.slice(0, 8) });
        await v8.transaction(["trainingPrograms", "exercisePrefs", "trainingPrefs", "trainingSessions"], "readwrite", async (tx) => {
          const put = (store: string, v: unknown) => x.requestToPromise(tx.objectStore(store).put(v));
          await put("trainingPrograms", {
            id: "p1",
            name: "Ficha",
            description: "",
            archived: false,
            days: [{ id: "d1", name: "Push", weekdays: [1], estimatedMinutes: null, exercises: [item("a", "lib:supino-reto-barra", 180), item("b", "lib:voador", 60), item("c", "lib:triceps-polia-barra", 15), item("d", "lib:cadeira-extensora", 0, "bi-set"), item("e", "lib:cadeira-flexora", 150)] }],
            createdAt: at,
            updatedAt: at,
          });
          await put("exercisePrefs", { exerciseId: "lib:voador", favorite: false, lastUsedAt: at, useCount: 1, lastConfig: { measure: "carga-reps", technique: "normal", restSec: 60, notes: "", loadStep: null, sets } });
          await put("trainingPrefs", {
            id: "prefs",
            activeProgramId: "p1",
            loadStep: 1,
            defaults: { sets: 3, reps: 10, restSec: 60 },
            restAlert: { vibrate: true, sound: true },
            keepScreenOn: true,
            showEstimate: false,
            reminder: { enabled: true, time: "14:00", dismissedDay: null },
            updatedAt: at,
          });
          await put("trainingSessions", session("feito", "concluida", 60));
          await put("trainingSessions", session("agora", "em-andamento", 60));
        });
        v8.close();
        const v9 = await x.openDatabase({ name: "t-v8-v9", migrations: x.MIGRATIONS.slice(0, 9) });
        const snap = await x.createTrainingRepository(v9).loadAll(new Date("2026-12-14T15:30:00-03:00"));
        const sessions = await v9.transaction(["trainingSessions"], "readonly", (tx) =>
          x.requestToPromise(tx.objectStore("trainingSessions").getAll() as IDBRequest<Array<{ id: string; exercises: Array<{ restSec: number }> }>>),
        );
        v9.close();
        return {
          version: v9.version,
          ficha: snap.programs[0]!.days[0]!.exercises.map((e) => e.restSec),
          ultimo: snap.exercisePrefs.map((p) => p.lastConfig?.restSec),
          padrao: snap.prefs.defaults,
          emAndamento: snap.activeSession?.exercises.map((e) => e.restSec),
          treinos: Object.fromEntries(sessions.map((s) => [s.id, s.exercises.map((e) => e.restSec)])),
        };
      });
      assert.equal(r.version, 9);
      assert.deepEqual(r.ficha, [180, 120, 120, 0, 150], "3 min fica; 1 min e 15 s sobem; bi-set fica; 2 min 30 s fica");
      assert.deepEqual(r.ultimo, [120]);
      assert.deepEqual(r.padrao, { sets: 3, reps: 10, restSec: 120 });
      assert.deepEqual(r.treinos, { feito: [60], agora: [120] }, "concluído é histórico; o em andamento sobe");
      assert.deepEqual(r.emAndamento, [120], "o treino em andamento continua válido para o app");
    } finally {
      await h.close();
    }
  });
});

describe("Descanso mínimo: Ajustes", () => {
  test("o padrão começa em 120 s e não aceita menos", async () => {
    await openRoute(page, server.url);
    await goToRoute(page, "ajustes");
    const rest = page.getByRole("textbox", { name: "Descanso", exact: true });
    assert.equal(await rest.inputValue(), "120");
    await rest.fill("60");
    await page.getByRole("button", { name: "Salvar preferências do treino" }).click();
    await page.getByText("De 120 a 1800 segundos (mínimo de 2 min).").waitFor();
    await rest.fill("150");
    await page.getByRole("button", { name: "Salvar preferências do treino" }).click();
    await page.getByText("Preferências do treino salvas.").waitFor();
    await page.reload();
    await page.waitForSelector("[data-route]");
    await goToRoute(page, "ajustes");
    assert.equal(await page.getByRole("textbox", { name: "Descanso", exact: true }).inputValue(), "150");
    assert.deepEqual(errors, []);
  });
});
