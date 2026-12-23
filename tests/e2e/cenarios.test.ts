// Os ambientes no app real (RPG, Etapa 5): a passagem entre a luta e a vila, as camadas e o tamanho da tela.
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import type { Browser, BrowserContextOptions, Page } from "playwright";
import { startServer, type StaticServer } from "../../tools/serve.ts";
import { launchBrowser, MOBILE, trackErrors } from "./support/browser.ts";
import { buildApp } from "./support/app.ts";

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
});
