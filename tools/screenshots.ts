// Capturas de tela para o relatório (usa o build em dist/).
// Uso: node tools/screenshots.ts [pasta-de-saída]
// Gera: as cinco abas + Ajustes em 390×844, prévia e erro de importação, Início em 360 e 1280 de largura.
import { mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium, type Browser, type Page } from "playwright";
import { startServer } from "./serve.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = path.resolve(root, process.argv[2] ?? "docs/capturas/fase-0");
mkdirSync(out, { recursive: true });

const server = await startServer(path.join(root, "dist"));
const browser: Browser = await chromium.launch({ executablePath: process.env.ASCEND_CHROME ?? "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const errors: string[] = [];

async function newPage(width: number, height: number): Promise<Page> {
  const mobile = width < 900;
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 2,
    isMobile: mobile,
    hasTouch: mobile,
    locale: "pt-BR",
    timezoneId: "America/Sao_Paulo",
    reducedMotion: "reduce",
    acceptDownloads: true,
  });
  const page = await context.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  return page;
}

async function go(page: Page, route: string) {
  await page.evaluate((r) => (window.location.hash = `#/${r}`), route);
  await page.waitForSelector(`[data-route="${route}"]`);
}

async function clearToasts(page: Page) {
  for (const b of await page.locator(".toast__close").all()) await b.click().catch(() => undefined);
  await page.waitForTimeout(100);
}

async function shot(page: Page, name: string) {
  await clearToasts(page);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: path.join(out, `${name}.png`) });
  console.log(`capturado ${name}.png`);
}

async function setName(page: Page, name: string) {
  await go(page, "ajustes");
  await page.getByLabel("Como quer ser chamado").fill(name);
  await page.getByRole("button", { name: "Salvar ajustes" }).click();
  await page.getByText("Ajustes salvos.").waitFor();
}

// 1. Primeira abertura (sem nome) e as cinco abas com nome definido.
const page = await newPage(390, 844);
await page.goto(`${server.url}/#/inicio`);
await page.waitForSelector('[data-route="inicio"]');
await page.evaluate(() => document.fonts.ready);
await shot(page, "00-primeira-abertura-390");
await setName(page, "Portador");
const tabs: Array<[string, string]> = [
  ["inicio", "01-inicio"],
  ["alimentacao", "02-alimentacao"],
  ["treino", "03-treino"],
  ["rotina", "04-rotina"],
  ["jornada", "05-jornada"],
  ["ajustes", "06-ajustes"],
];
for (const [route, name] of tabs) {
  await go(page, route);
  await shot(page, `${name}-390`);
}

// 2. Backup: exportar, prévia da importação e arquivo inválido.
await go(page, "ajustes");
const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Exportar backup" }).click()]);
const backupText = readFileSync(await download.path(), "utf8");
await page.getByRole("heading", { name: "Backup" }).scrollIntoViewIfNeeded();
await clearToasts(page);
await page.screenshot({ path: path.join(out, "07-backup-exportado-390.png") });
console.log("capturado 07-backup-exportado-390.png");
const input = page.getByTestId("backup-file-input");
await input.setInputFiles({ name: download.suggestedFilename(), mimeType: "application/json", buffer: Buffer.from(backupText) });
await page.getByRole("dialog", { name: "Substituir dados por este backup?" }).waitFor();
await page.screenshot({ path: path.join(out, "08-importar-previa-390.png") });
console.log("capturado 08-importar-previa-390.png");
await page.getByRole("button", { name: "Cancelar" }).click();
await input.setInputFiles({ name: "backup-alterado.json", mimeType: "application/json", buffer: Buffer.from(backupText.replace('"Portador"', '"Outro"')) });
await page.getByRole("dialog", { name: "Não foi possível importar" }).waitFor();
await page.screenshot({ path: path.join(out, "09-importar-arquivo-alterado-390.png") });
console.log("capturado 09-importar-arquivo-alterado-390.png");

// 3. Responsividade: Início em tela compacta e no desktop.
for (const [w, h] of [
  [360, 740],
  [1280, 800],
] as const) {
  const p = await newPage(w, h);
  await p.goto(`${server.url}/#/inicio`);
  await p.waitForSelector('[data-route="inicio"]');
  await p.evaluate(() => document.fonts.ready);
  await setName(p, "Portador");
  await go(p, "inicio");
  await shot(p, `10-inicio-${w}`);
}

if (errors.length) console.error("Erros de JavaScript:", errors);
await browser.close();
await server.close();
process.exit(errors.length ? 1 : 0);
