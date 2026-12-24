// Aviso do treino e recordes (14/12/2026), no Chrome real, com a rotina "Push Pull Legs e Upper Lower"
// (seg Push, ter Pull, qua Legs, sex Upper, sáb Lower):
// - banco v7 vira v8 (aviso ligado às 14:00);
// - o aviso aparece a partir das 14:00 nos dias de treino, com o anel da semana; "Agora não" vale até o próximo dia;
// - "Começar treino" inicia o treino do dia; treino em andamento ou feito esconde o aviso;
// - PR ao concluir a série que passa a carga, sem repetir depois de recarregar; recordes no fim do treino e na Semana;
// - Ajustes: horário, desligar e a agenda do celular (.ics).
// Relógio simulado: terça, 08/12/2026.
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { Browser, BrowserContext, Locator, Page } from "playwright";
import { startServer, type StaticServer } from "../../tools/serve.ts";
import { buildHarness, launchBrowser, MOBILE, trackErrors } from "./support/browser.ts";
import { buildApp } from "./support/app.ts";
import type { Harness } from "./harness/harness.ts";

type W = { __harness: Harness };

let browser: Browser;
let server: StaticServer;
let harnessServer: StaticServer;
let context: BrowserContext;
let page: Page;
let errors: string[];

before(async () => {
  server = await startServer(buildApp("aviso-recordes").dir);
  harnessServer = await startServer(buildHarness());
  browser = await launchBrowser();
  context = await browser.newContext({ ...MOBILE, acceptDownloads: true });
  page = await context.newPage();
  errors = trackErrors(page);
  await page.clock.setFixedTime(new Date("2026-12-08T13:00:00-03:00"));
});

after(async () => {
  await context?.close();
  await browser?.close();
  await server?.close();
  await harnessServer?.close();
});

const PROGRAM = "Push Pull Legs e Upper Lower";
const at = (iso: string) => page.clock.setFixedTime(new Date(`${iso}-03:00`));
const text = async (l: Locator) => (await l.innerText()).replace(/\s+/g, " ").trim();
const dialog = (name: string) => page.getByRole("dialog", { name, exact: true });
const reminder = () => page.getByRole("region", { name: "Aviso do treino", exact: true });
const settled = () => page.waitForFunction(() => !(history.state && (history.state as Record<string, unknown>).ascendSheet) || document.querySelector("dialog[open]") !== null);

/**
 * Abre o app numa tela, sempre carregando de novo, como abrir o app: o aviso confere o relógio ao abrir.
 * (Ir para o mesmo endereço com só o "#" igual não recarrega, e o app só veria o relógio novo no próximo minuto.)
 */
async function open(hash: string, route: string) {
  await settled();
  await page.goto("about:blank");
  await page.goto(`${server.url}/${hash}`);
  await page.waitForSelector(`[data-route="${route}"]`);
}
/** Espera o app decidir (sessões carregadas) e diz se o aviso está na tela. */
async function reminderShown(): Promise<boolean> {
  await page.waitForTimeout(400);
  return (await reminder().count()) === 1;
}

const firstCard = () => page.locator(".sx").first();
async function logFirstSet(load: string, reps: string) {
  const c = firstCard();
  await c.getByRole("textbox", { name: /^Carga( extra)? da série 1, em kg$/ }).fill(load);
  await c.getByRole("textbox", { name: "Repetições da série 1" }).fill(reps);
  await c.getByRole("button", { name: /^Concluir série 1$/ }).click();
}
async function finishWorkout() {
  await page.getByRole("button", { name: "Finalizar", exact: true }).click();
  await dialog("Finalizar treino?").getByRole("button", { name: "Finalizar agora" }).click();
  await page.getByText("Treino concluído").waitFor();
}

describe("Aviso do treino: banco", () => {
  test("banco v7 vira v8: as preferências do treino ganham o aviso ligado às 14:00", async () => {
    const h = await browser.newPage();
    try {
      await h.goto(`${harnessServer.url}/index.html`);
      await h.waitForSelector("body[data-ready=true]", { state: "attached" });
      const r = await h.evaluate(async () => {
        const x = (window as unknown as W).__harness;
        const v7 = await x.openDatabase({ name: "t-v7-v8", migrations: x.MIGRATIONS.slice(0, 7) });
        await v7.transaction(["trainingPrefs"], "readwrite", async (tx) => {
          await x.requestToPromise(
            tx.objectStore("trainingPrefs").put({
              id: "prefs",
              activeProgramId: null,
              loadStep: 2.5,
              defaults: { sets: 3, reps: 10, restSec: 60 },
              restAlert: { vibrate: true, sound: false },
              keepScreenOn: true,
              showEstimate: false,
              updatedAt: "2026-12-01T10:00:00.000Z",
            }),
          );
        });
        v7.close();
        const v8 = await x.openDatabase({ name: "t-v7-v8", migrations: x.MIGRATIONS.slice(0, 8) });
        const snap = await x.createTrainingRepository(v8).loadAll(new Date("2026-12-08T13:00:00-03:00"));
        v8.close();
        return { version: v8.version, prefs: snap.prefs };
      });
      assert.equal(r.version, 8);
      assert.deepEqual(r.prefs.reminder, { enabled: true, time: "14:00", dismissedDay: null });
      assert.equal(r.prefs.loadStep, 2.5, "o resto fica como estava");
    } finally {
      await h.close();
    }
  });
});

describe("Aviso do treino no app", () => {
  test("antes das 14:00 nada; às 14:00 da terça aparece o Pull com o anel da semana", async () => {
    await open("#/treino/fichas", "treino");
    await page.getByRole("region", { name: `Rotina pronta: ${PROGRAM}`, exact: true }).getByRole("button", { name: "Adicionar às minhas fichas" }).click();
    await page.getByRole("heading", { name: PROGRAM, exact: true }).waitFor();
    await page.waitForFunction(() => location.hash.includes("ficha=")); // só então o app terminou de abrir a ficha
    await open("#/inicio", "inicio");
    assert.equal(await reminderShown(), false, "13:00");

    await at("2026-12-08T14:00:00");
    await open("#/inicio", "inicio");
    await reminder().waitFor();
    assert.equal(await text(reminder()), "0/5 Hora do treino Hoje: Pull 0 de 5 treinos nesta semana Começar treino Agora não");
    assert.equal(await reminder().getByRole("img").getAttribute("aria-label"), "0 de 5 treinos nesta semana");
    // Aparece em qualquer tela, menos no treino em andamento.
    await open("#/alimentacao", "alimentacao");
    await reminder().waitFor();
  });

  test("'Agora não' esconde até o próximo dia de treino, mesmo recarregando", async () => {
    await reminder().getByRole("button", { name: "Agora não" }).click();
    await reminder().waitFor({ state: "hidden" });
    await open("#/inicio", "inicio");
    assert.equal(await reminderShown(), false);
    await at("2026-12-09T14:30:00");
    await open("#/inicio", "inicio");
    await reminder().waitFor();
    assert.match(await text(reminder()), /Hoje: Legs/);
  });

  test("'Começar treino' abre o treino do dia; em andamento e depois de feito, o aviso some", async () => {
    await reminder().getByRole("button", { name: "Começar treino" }).click();
    await page.locator(".session").waitFor();
    assert.equal(await text(page.locator(".session-head__day")), "Legs");
    assert.equal(await reminderShown(), false, "durante o treino");
    await open("#/inicio", "inicio");
    assert.equal(await reminderShown(), false, "treino em andamento");
    await open("#/treino/sessao", "treino");
    await logFirstSet("40", "10");
    await finishWorkout();
    await open("#/inicio", "inicio");
    assert.equal(await reminderShown(), false, "treino feito hoje");
  });

  test("quinta não tem treino; na sexta o anel conta o Legs feito", async () => {
    await at("2026-12-10T15:00:00");
    await open("#/inicio", "inicio");
    assert.equal(await reminderShown(), false);
    await at("2026-12-11T15:00:00");
    await open("#/inicio", "inicio");
    await reminder().waitFor();
    assert.match(await text(reminder()), /^1\/5 Hora do treino Hoje: Upper 1 de 5 treinos nesta semana/);
    await reminder().getByRole("button", { name: "Agora não" }).click();
    await reminder().waitFor({ state: "hidden" });
  });
});

describe("Recordes", () => {
  let exercise = "";

  test("na quarta seguinte, mais carga no mesmo exercício avisa 'Bateu PR' ao concluir a série", async () => {
    await at("2026-12-16T14:10:00");
    await open("#/inicio", "inicio");
    await reminder().waitFor();
    assert.match(await text(reminder()), /^0\/5 .*Hoje: Legs/, "semana nova");
    await reminder().getByRole("button", { name: "Começar treino" }).click();
    await page.locator(".session").waitFor();
    exercise = (await firstCard().locator("h3, .sx__name").first().innerText()).trim();
    // O Anterior chega um instante depois (lê o histórico).
    await firstCard().getByRole("button", { name: /^Usar o anterior na série 1: 40 × 10/ }).waitFor();
    await logFirstSet("42,5", "10");
    await page.getByText(`Bateu PR em ${exercise}: 42,5 kg × 10 (antes 40 kg)`).waitFor();
  });

  test("recarregar no meio do treino não repete o aviso do PR", async () => {
    await page.reload();
    await page.locator(".session").waitFor();
    await page.waitForTimeout(800);
    assert.equal(await page.getByText(/Bateu PR/).count(), 0);
  });

  test("o fim do treino mostra o recorde; a Semana guarda a lista com data e exercício", async () => {
    await finishWorkout();
    const records = page.getByRole("region", { name: "Recordes deste treino" });
    await records.waitFor();
    assert.equal(await text(records), `1 recorde neste treino ${exercise} Carga: 42,5 kg × 10 (antes 40 kg)`);

    await open("#/treino", "treino");
    const section = page.locator("#recordes");
    await section.locator(".record-row").first().waitFor();
    assert.equal(await text(section.locator(".section__description")), "1 recorde batido, dos mais recentes primeiro.");
    assert.equal(await text(section.locator(".record-row").first()), `${exercise} Carga: 42,5 kg × 10 (antes 40 kg) qua, 16/12`);
  });
});

describe("Ajustes do aviso", () => {
  test("horário novo, desligar e a agenda do celular com os 5 dias da ficha", async () => {
    await open("#/ajustes", "ajustes");
    // A seção dos Ajustes (o cartão do aviso, quando aparece, tem o mesmo nome e fica fora da tela principal).
    const section = page.locator("main section", { has: page.getByRole("heading", { name: "Aviso do treino" }) });
    await section.getByLabel("A partir de").fill("15:00");
    await page.getByText("Aviso às 15:00.").waitFor();

    const [download] = await Promise.all([page.waitForEvent("download"), section.getByRole("button", { name: "Adicionar à agenda do celular" }).click()]);
    assert.equal(download.suggestedFilename(), "ascend-treinos.ics");
    const ics = readFileSync(await download.path(), "utf8");
    assert.equal((ics.match(/BEGIN:VEVENT/g) ?? []).length, 5);
    assert.match(ics, /SUMMARY:Treino: Pull\r\n/);
    // Quarta, 16/12: o primeiro Pull é na terça seguinte, às 15:00.
    assert.match(ics, /DTSTART:20261222T150000\r\nDTEND:\d{8}T\d{6}\r\nRRULE:FREQ=WEEKLY;BYDAY=TU\r\n/);

    // Sábado (Lower) às 15:30: com o aviso ligado aparece; desligado, não.
    await at("2026-12-19T15:30:00");
    await open("#/inicio", "inicio");
    await reminder().waitFor();
    await open("#/ajustes", "ajustes");
    await section.getByText("Desligado", { exact: true }).click();
    await page.getByText("Aviso do treino desligado.").waitFor();
    await open("#/inicio", "inicio");
    assert.equal(await reminderShown(), false);
  });

  test("no menor celular (360 px) o aviso cabe, com botões de 40 px, e nenhum erro", async () => {
    await open("#/ajustes", "ajustes");
    await page.locator("main section", { has: page.getByRole("heading", { name: "Aviso do treino" }) }).getByText("Ligado", { exact: true }).click();
    await page.getByText("Aviso do treino ligado.").waitFor();
    await page.setViewportSize({ width: 360, height: 800 });
    await open("#/inicio", "inicio");
    await reminder().waitFor();
    const m = await reminder().evaluate((el) => {
      const r = el.getBoundingClientRect();
      const buttons = Array.from(el.querySelectorAll("button, a")).map((b) => Math.round(b.getBoundingClientRect().height));
      return { left: r.left, right: r.right, width: window.innerWidth, overflow: el.scrollWidth - el.clientWidth, buttons };
    });
    assert.ok(m.left >= 0 && m.right <= m.width, `cabe na tela: ${m.left}–${m.right} de ${m.width}`);
    assert.equal(m.overflow, 0);
    assert.ok(m.buttons.every((h) => h >= 40), `botões: ${m.buttons.join(", ")}`);
    assert.deepEqual(errors, []);
  });
});
