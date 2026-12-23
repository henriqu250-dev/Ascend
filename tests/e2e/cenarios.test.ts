// Os ambientes no app real (RPG, Etapa 5): a passagem entre a luta e a vila, as camadas e o tamanho da tela.
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import type { Browser, BrowserContextOptions, Page } from "playwright";
import { startServer, type StaticServer } from "../../tools/serve.ts";
import { launchBrowser, MOBILE, trackErrors } from "./support/browser.ts";
import { readFileSync } from "node:fs";
import { buildApp } from "./support/app.ts";
import { cobrancaBackup } from "./support/cobranca.ts";

let browser: Browser;
let server: StaticServer;
before(async () => {
  server = await startServer(buildApp("cenarios").dir);
  browser = await launchBrowser();
});
after(async () => {
  await browser?.close();
  await server?.close();
});

const passage = (page: Page) => page.locator(".passage");
async function open(options: BrowserContextOptions, run: (page: Page) => Promise<void>) {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  page.setDefaultTimeout(12_000);
  const errors = trackErrors(page);
  try {
    await page.goto(`${server.url}/#/jogo`);
    await page.locator(".fight canvas[role=img]").waitFor();
    await run(page);
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
}
/** Há desenho nesta tela? (algum ponto pintado) */
const painted = (page: Page, sel: string) =>
  page.locator(sel).evaluate((c) => {
    const { width, height } = c as HTMLCanvasElement;
    const d = (c as HTMLCanvasElement).getContext("2d")!.getImageData(0, Math.floor(height * 0.8), width, Math.floor(height * 0.2)).data;
    let n = 0;
    for (let i = 3; i < d.length; i += 4) if (d[i]! > 200) n += 1;
    return n / (d.length / 4);
  });

describe("cenários", () => {
  test("a passagem diz o nome do lugar, some sozinha, não segura toques e não repete na volta de uma sala", () =>
    open(MOBILE, async (page) => {
      await page.waitForFunction(() => !document.querySelector(".passage"));
      assert.equal(await page.locator(".fight").getAttribute("data-ambiente"), "floresta");
      await page.locator(".village-badge").click();
      await passage(page).getByText("Vila").waitFor();
      // no meio da passagem o toque já vale
      await page.getByRole("link", { name: "‹ Jogo" }).click();
      await passage(page).getByText("Floresta").waitFor();
      await page.waitForFunction(() => !document.querySelector(".passage"));
      await page.getByRole("link", { name: /^Casa/ }).click();
      await page.locator('.game-stage[data-section="casa"]').waitFor();
      await page.goBack();
      await page.locator(".fight canvas[role=img]").waitFor();
      await page.waitForTimeout(150);
      assert.equal(await passage(page).count(), 0, "voltar da Casa não troca de lugar");
    }));

  test("com reduzir movimento não há passagem, e o cenário aparece inteiro", () =>
    open({ ...MOBILE, reducedMotion: "reduce" }, async (page) => {
      assert.equal(await passage(page).count(), 0);
      await page.locator(".village-badge").click();
      await page.locator(".square__npc").first().waitFor();
      assert.equal(await passage(page).count(), 0);
    }));

  for (const [name, viewport] of [["celular pequeno", { width: 320, height: 568 }], ["celular", { width: 390, height: 844 }], ["celular deitado", { width: 740, height: 360 }], ["tablet", { width: 820, height: 1180 }], ["computador", { width: 1366, height: 768 }]] as const)
    test(`o fundo e o primeiro plano cobrem a tela, sem borda nem rolagem: ${name}`, () =>
      open({ ...MOBILE, isMobile: false, viewport }, async (page) => {
        await page.waitForFunction(() => !document.querySelector(".passage"));
        await page.waitForTimeout(300);
        const [back, front] = [".fight canvas:nth-of-type(1)", ".fight canvas:nth-of-type(3)"];
        assert.ok((await painted(page, back)) > 0.999, "fundo sem buraco");
        const part = await painted(page, front);
        assert.ok(part > 0.005 && part < 0.5, `primeiro plano: ${part}`);
        const fight = (await page.locator(".fight").boundingBox())!;
        const b = (await page.locator(back).boundingBox())!;
        assert.ok(b.x <= fight.x && b.y <= fight.y && b.x + b.width >= fight.x + fight.width && b.y + b.height >= fight.y + fight.height);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight));
      }));

  const version = (JSON.parse(readFileSync(new URL("../../package.json", import.meta.url), "utf8")) as { version: string }).version;
  const DAY = "2026-12-18";
  /** Um dia com treino na onda; com `boss`, também com o chefe. */
  async function fightDay(page: Page, boss: boolean) {
    const f = await cobrancaBackup(DAY, version);
    await page.goto("about:blank");
    await page.clock.setFixedTime(new Date(`${DAY}T10:00:00-03:00`));
    await page.goto(`${server.url}/#/ajustes`);
    const [chooser] = await Promise.all([page.waitForEvent("filechooser"), page.getByRole("button", { name: "Importar backup" }).click()]);
    await chooser.setFiles({ name: f.name, mimeType: "application/json", buffer: Buffer.from(f.text) });
    await page.getByRole("button", { name: "Substituir dados" }).last().click();
    await page.getByText("Backup importado.").first().waitFor();
    if (boss)
      await page.evaluate(
        () =>
          new Promise<void>((ok) => {
            const q = indexedDB.open("ascend");
            q.onsuccess = () => {
              const tx = q.result.transaction("gameDays", "readwrite");
              const ledger = { dayKey: "2026-12-16", closed: true, wave: [{ key: "x", area: "rotina", name: "X", status: "feito", xp: 10 }], forca: 0, foco: 0, sword: 0, bonusLoss: 0, bonusXp: 9000 };
              tx.objectStore("gameDays").put({ dayKey: "2026-12-16", ledger, awards: [], closedAt: "2026-12-17T08:00:00.000Z" });
              tx.oncomplete = () => {
                q.result.close();
                ok();
              };
            };
          }),
      );
    await page.goto("about:blank");
    await page.goto(`${server.url}/#/jogo`);
    await page.locator(".fight canvas[role=img]").waitFor();
  }
  const idle = (page: Page) => page.waitForFunction(() => !(globalThis as unknown as { __ascendEncounter: { presenting: boolean } }).__ascendEncounter.presenting && !document.querySelector(".passage"), undefined, { timeout: 40_000 });

  for (const [name, viewport] of [["celular", { width: 390, height: 844 }], ["celular deitado", { width: 740, height: 360 }], ["computador", { width: 1366, height: 768 }]] as const)
    test(`dia de treino na Masmorra, chefe na Arena, com ida e volta à vila: ${name}`, () =>
      open({ ...MOBILE, isMobile: false, viewport }, async (page) => {
        for (const [boss, id, title] of [[false, "masmorra", "Masmorra"], [true, "arena", "Arena"]] as const) {
          await fightDay(page, boss);
          assert.equal(await page.locator(".fight").getAttribute("data-ambiente"), id);
          await idle(page);
          assert.ok((await painted(page, ".fight canvas:nth-of-type(1)")) > 0.999, "o fundo cobre a tela");
          assert.equal(await page.locator(".fight__boss").count(), boss ? 1 : 0);
          // os três inimigos em campo, inteiros na tela e tocáveis
          const stage = (await page.locator(".fight").boundingBox())!;
          const foes = page.locator(".fight button.game-hit");
          assert.equal(await foes.count(), 3);
          for (const b of await foes.all()) {
            const r = (await b.boundingBox())!;
            assert.ok(r.x >= stage.x - 8 && r.x + r.width <= stage.x + stage.width + 8 && r.y >= stage.y && r.y + r.height <= stage.y + stage.height, JSON.stringify(r));
          }
          await page.locator(".village-badge").click();
          await passage(page).getByText("Vila").waitFor();
          await page.locator(".square__npc").first().waitFor();
          await page.getByRole("link", { name: "‹ Jogo" }).click();
          await passage(page).getByText(title).waitFor();
        }
      }));
});
