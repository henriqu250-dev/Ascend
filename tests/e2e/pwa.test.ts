// PWA: manifest, ícones, instalabilidade (critérios do Chrome), offline e atualização com cache versionado.
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, rmSync, symlinkSync } from "node:fs";
import path from "node:path";
import { chromium, type Browser } from "playwright";
import { startServer, type StaticServer } from "../../tools/serve.ts";
import { CHROME, launchBrowser, MOBILE, ROOT, trackErrors } from "./support/browser.ts";
import { buildApp, goToRoute, openRoute, saveDisplayName, screenTitle, tempProfileDir, waitForServiceWorkerControl } from "./support/app.ts";

let browser: Browser;
let server: StaticServer;
let buildA: { dir: string; buildId: string };
let buildB: { dir: string; buildId: string };
const current = path.join(ROOT, ".tmp/pwa-atual");
const errors: string[] = [];

function serve(dir: string) {
  rmSync(current, { force: true });
  symlinkSync(dir, current);
}

before(async () => {
  buildA = buildApp("pwa-a", "versao-a");
  buildB = buildApp("pwa-b", "versao-b");
  mkdirSync(path.dirname(current), { recursive: true });
  serve(buildA.dir);
  server = await startServer(current);
  browser = await launchBrowser();
});

after(async () => {
  await browser?.close();
  await server?.close();
  rmSync(current, { force: true });
});

function pngSize(buffer: Buffer): [number, number] {
  return [buffer.readUInt32BE(16), buffer.readUInt32BE(20)];
}

describe("Manifest e ícones", () => {
  test("manifest completo para instalação em tela cheia", async () => {
    const context = await browser.newContext(MOBILE);
    const res = await context.request.get(`${server.url}/manifest.webmanifest`);
    assert.equal(res.status(), 200);
    assert.match(res.headers()["content-type"] ?? "", /application\/manifest\+json/);
    const m = (await res.json()) as Record<string, unknown>;
    assert.equal(m.name, "ASCEND");
    assert.equal(m.short_name, "ASCEND");
    assert.equal(m.display, "standalone");
    assert.equal(m.start_url, "./");
    assert.equal(m.scope, "./");
    assert.equal(m.lang, "pt-BR");
    assert.equal(m.background_color, "#000000");
    assert.equal(m.theme_color, "#000000");
    await context.close();
  });

  test("ícones em várias resoluções, incluindo maskable, com o tamanho declarado", async () => {
    const context = await browser.newContext(MOBILE);
    const m = (await (await context.request.get(`${server.url}/manifest.webmanifest`)).json()) as {
      icons: Array<{ src: string; sizes: string; type: string; purpose: string }>;
    };
    assert.ok(m.icons.some((i) => i.purpose === "maskable" && i.sizes === "512x512"));
    assert.ok(m.icons.some((i) => i.purpose === "any" && i.sizes === "192x192"));
    for (const icon of m.icons) {
      const res = await context.request.get(`${server.url}/${icon.src}`);
      assert.equal(res.status(), 200, icon.src);
      assert.equal(res.headers()["content-type"], "image/png");
      const [w, h] = pngSize(await res.body());
      assert.equal(`${w}x${h}`, icon.sizes, icon.src);
    }
    for (const extra of ["icons/apple-touch-icon.png", "icons/favicon.svg", "favicon.ico"]) {
      assert.equal((await context.request.get(`${server.url}/${extra}`)).status(), 200, extra);
    }
    await context.close();
  });
});

describe("Instalação", () => {
  test("o Chrome não aponta nenhum impedimento de instalação", async () => {
    const profile = tempProfileDir();
    const context = await chromium.launchPersistentContext(profile.dir, { ...MOBILE, executablePath: CHROME, args: ["--no-sandbox"] });
    try {
      const page = context.pages()[0] ?? (await context.newPage());
      errors.push(...trackErrors(page));
      await openRoute(page, server.url);
      await waitForServiceWorkerControl(page);
      const cdp = await context.newCDPSession(page);
      const manifest = (await cdp.send("Page.getAppManifest")) as { url: string; errors: unknown[] };
      assert.match(manifest.url, /manifest\.webmanifest$/);
      assert.deepEqual(manifest.errors, [], "erros de leitura do manifest");
      const install = (await cdp.send("Page.getInstallabilityErrors")) as { installabilityErrors: Array<{ errorId: string }> };
      assert.deepEqual(
        install.installabilityErrors.map((e) => e.errorId),
        [],
        "critérios de instalação do Chrome",
      );
      // Controle negativo: uma página sem manifest precisa gerar impedimentos na mesma consulta.
      await page.goto(`${server.url}/licenses/FiraSans-OFL.txt`);
      const control = (await cdp.send("Page.getInstallabilityErrors")) as { installabilityErrors: Array<{ errorId: string }> };
      assert.ok(control.installabilityErrors.length > 0, "a verificação detecta páginas não instaláveis");
      console.log("controle negativo:", control.installabilityErrors.map((e) => e.errorId).join(", "));
    } finally {
      await context.close();
      profile.remove();
    }
  });
});

describe("Offline", () => {
  test("depois do primeiro carregamento, o app abre e navega sem internet, com os dados", async () => {
    const context = await browser.newContext(MOBILE);
    const page = await context.newPage();
    errors.push(...trackErrors(page));
    await openRoute(page, server.url);
    await waitForServiceWorkerControl(page);
    await saveDisplayName(page, server.url, "Sem Rede");

    await context.setOffline(true);
    await page.reload();
    await page.waitForSelector('[data-route="ajustes"]');
    for (const route of ["inicio", "alimentacao", "treino", "rotina", "ajustes"]) await goToRoute(page, route);
    await goToRoute(page, "inicio");
    assert.match(await screenTitle(page), /, Sem Rede$/);
    assert.deepEqual(await page.evaluate(() => [document.fonts.check('16px "Fira Sans"'), document.fonts.check('600 28px "Fira Sans"')]), [true, true]);

    // Uma aba nova, ainda offline, também abre (navegação servida pelo cache).
    const second = await context.newPage();
    errors.push(...trackErrors(second));
    await openRoute(second, server.url, "treino");
    assert.equal(await screenTitle(second), "Treino");
    await context.close();
  });
});

describe("Offline: biblioteca de exercícios", () => {
  test("sem internet, a ajuda de um exercício da biblioteca abre com as instruções (arquivo pré-cacheado)", async () => {
    const context = await browser.newContext(MOBILE);
    const page = await context.newPage();
    errors.push(...trackErrors(page));
    await openRoute(page, server.url);
    await waitForServiceWorkerControl(page);

    await context.setOffline(true);
    await openRoute(page, server.url, "treino");
    await page.goto(`${server.url}/#/treino/exercicios`);
    await page.getByLabel("Buscar exercício").fill("rosca direta");
    await page.getByRole("button", { name: /^Rosca direta com barra/ }).first().click();
    const help = page.getByRole("dialog", { name: "Rosca direta com barra", exact: true });
    await help.getByText("Posição inicial", { exact: true }).waitFor();
    await help.getByText(/^Fique em pé, com o tronco ereto, segurando uma barra/).waitFor();
    assert.equal(await help.getByText("Não foi possível abrir as instruções deste exercício.").count(), 0);
    assert.equal(await help.getByText("Abrindo as instruções…").count(), 0);
    await context.close();
  });
});

describe("Atualização", () => {
  test("nova versão é avisada, aplicada ao tocar em Atualizar, e o cache antigo é removido", async () => {
    assert.notEqual(buildA.buildId, buildB.buildId);
    serve(buildA.dir);
    const context = await browser.newContext(MOBILE);
    const page = await context.newPage();
    errors.push(...trackErrors(page));
    await openRoute(page, server.url);
    await waitForServiceWorkerControl(page);
    await saveDisplayName(page, server.url, "Atualizado");
    const cachesBefore = await page.evaluate(() => caches.keys());
    assert.deepEqual(cachesBefore, [`ascend-app-${buildA.buildId}`]);

    serve(buildB.dir);
    await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.getRegistration();
      await reg?.update();
    });
    const notice = page.getByText("Nova versão disponível.");
    await notice.waitFor({ timeout: 15_000 });
    assert.equal(await page.locator('meta[name="ascend-build"]').getAttribute("content"), buildA.buildId, "a versão antiga continua até o usuário confirmar");

    await Promise.all([page.waitForEvent("load"), page.getByRole("button", { name: "Atualizar" }).click()]);
    await page.waitForSelector('[data-route="ajustes"]');
    assert.equal(await page.locator('meta[name="ascend-build"]').getAttribute("content"), buildB.buildId);
    await page.waitForFunction((id) => caches.keys().then((k) => k.length === 1 && k[0] === `ascend-app-${id}`), buildB.buildId);
    await goToRoute(page, "inicio");
    assert.match(await screenTitle(page), /, Atualizado$/, "os dados continuam depois da atualização");
    await context.close();
  });
});

describe("Servidor de produção", () => {
  test("cabeçalhos do _headers: segurança em tudo, cache longo só no que tem hash", async () => {
    const context = await browser.newContext(MOBILE);
    const index = await context.request.get(`${server.url}/`);
    const html = await index.text();
    const js = /src="\.\/(assets\/[^"]+\.js)"/.exec(html)?.[1];
    assert.ok(js);
    const asset = await context.request.get(`${server.url}/${js}`);
    const sw = await context.request.get(`${server.url}/sw.js`);
    const config = await context.request.get(`${server.url}/_headers`);
    const swText = await sw.text();
    await context.close();

    assert.match(index.headers()["content-security-policy"] ?? "", /frame-ancestors 'none'/);
    assert.equal(index.headers()["x-content-type-options"], "nosniff");
    assert.equal(index.headers()["cache-control"], "no-cache");
    assert.equal(sw.headers()["cache-control"], "no-cache");
    assert.equal(asset.headers()["cache-control"], "public, max-age=31536000, immutable");
    assert.equal(asset.headers()["x-frame-options"], "DENY");
    assert.equal(config.status(), 404, "_headers é configuração, não um arquivo publicado");
    assert.ok(!swText.includes("_headers"), "o service worker não tenta guardar _headers");
  });
});

describe("Erros", () => {
  test("nenhum erro de JavaScript ou de rede nos testes de PWA", () => {
    // Recursos que falham por estarem offline de propósito não aparecem: tudo vem do cache.
    assert.deepEqual(errors, []);
  });
});
