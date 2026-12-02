// Capturas de tela das telas principais em viewport de celular (usa o build em dist/).
// Uso: node tools/screenshots.ts [pasta-de-saída] [largura] [altura]
import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { startServer } from "./serve.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = path.resolve(root, process.argv[2] ?? "docs/capturas/fase-0");
const width = Number(process.argv[3] ?? 390);
const height = Number(process.argv[4] ?? 844);
mkdirSync(out, { recursive: true });

const server = await startServer(path.join(root, "dist"));
const browser = await chromium.launch({ executablePath: process.env.ASCEND_CHROME ?? "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const context = await browser.newContext({
  viewport: { width, height },
  deviceScaleFactor: 2,
  isMobile: width < 900,
  hasTouch: width < 900,
  locale: "pt-BR",
  timezoneId: "America/Sao_Paulo",
  reducedMotion: "reduce",
});
const page = await context.newPage();
const errors: string[] = [];
page.on("pageerror", (e) => errors.push(e.message));

await page.goto(`${server.url}/#/inicio`);
await page.waitForSelector("[data-route=inicio]");
await page.evaluate(() => document.fonts.ready);

const shots: Array<[string, string]> = [
  ["inicio", "01-inicio"],
  ["alimentacao", "02-alimentacao"],
  ["treino", "03-treino"],
  ["rotina", "04-rotina"],
  ["jornada", "05-jornada"],
  ["ajustes", "06-ajustes"],
];
for (const [route, name] of shots) {
  await page.evaluate((r) => (window.location.hash = `#/${r}`), route);
  await page.waitForSelector(`[data-route=${route}]`);
  await page.waitForTimeout(150);
  await page.screenshot({ path: path.join(out, `${name}-${width}.png`), fullPage: process.argv.includes("--full") });
  console.log(`capturado ${name}-${width}.png`);
}
if (errors.length) console.error("Erros de JavaScript:", errors);
await browser.close();
await server.close();
