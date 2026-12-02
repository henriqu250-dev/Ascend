// Capturas da Alimentação (Fase 1) com dados digitados pela própria interface e relógio simulado.
// Uso: npm run build && node tools/screenshots-alimentacao.ts [pasta-de-saída]
// Os alimentos e valores são exemplos de demonstração, cadastrados aqui mesmo; não vêm de nenhum registro real.
import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium, type Locator, type Page } from "playwright";
import { startServer } from "./serve.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = path.resolve(root, process.argv[2] ?? "docs/capturas/fase-1");
mkdirSync(out, { recursive: true });

const server = await startServer(path.join(root, "dist"));
const browser = await chromium.launch({ executablePath: process.env.ASCEND_CHROME ?? "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  locale: "pt-BR",
  timezoneId: "America/Sao_Paulo",
  reducedMotion: "reduce",
});
const page = await context.newPage();
const errors: string[] = [];
page.on("pageerror", (e) => errors.push(e.message));

const dialog = (name: string) => page.getByRole("dialog", { name, exact: true });

async function at(iso: string, hash = "#/alimentacao") {
  await page.clock.setFixedTime(new Date(iso));
  await page.goto(`${server.url}/${hash}`);
  await page.reload(); // mesmo endereço com outro hash não recarrega: força abrir no novo horário
  await page.waitForSelector(".screen[data-route]");
  await page.evaluate(() => document.fonts.ready);
}

async function go(hash: string) {
  await page.evaluate((h) => (window.location.hash = h), hash);
  await page.waitForTimeout(150);
}

async function clearToasts() {
  for (const b of await page.locator(".toast__close").all()) await b.click().catch(() => undefined);
  await page.waitForTimeout(100);
}

async function shot(name: string, opts: { keepScroll?: boolean } = {}) {
  await clearToasts();
  if (!opts.keepScroll) await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(150);
  await page.screenshot({ path: path.join(out, `${name}.png`) });
  console.log(`capturado ${name}.png`);
}

async function addFood(name: string, ref: string, values: [string, string, string, string], unit?: string) {
  await go("#/alimentacao/alimentos");
  await page.getByRole("button", { name: /^(Novo alimento|Cadastrar primeiro alimento)$/ }).click();
  const d = dialog("Novo alimento");
  await d.getByLabel("Nome", { exact: true }).fill(name);
  if (unit) await d.locator("label", { hasText: unit }).click();
  await d.getByLabel("Porção de referência").fill(ref);
  const [kcal, p, c, g] = values;
  await d.getByLabel("Calorias", { exact: true }).fill(kcal);
  await d.getByLabel("Proteínas").fill(p);
  await d.getByLabel("Carboidratos").fill(c);
  await d.getByLabel("Gorduras").fill(g);
  await d.getByRole("button", { name: "Cadastrar alimento" }).click();
  await d.waitFor({ state: "hidden" });
}

async function pick(scope: Locator, search: string, food: string, amount: string) {
  await scope.getByRole("button", { name: "Adicionar alimento" }).click();
  const picker = dialog("Adicionar alimento");
  await picker.getByLabel("Buscar alimento").fill(search);
  await picker.getByRole("button", { name: new RegExp(`^${food}`) }).click();
  const amountSheet = dialog(food);
  await amountSheet.getByLabel("Quantidade", { exact: true }).fill(amount);
  await amountSheet.getByRole("button", { name: "Adicionar", exact: true }).click();
  await amountSheet.waitFor({ state: "hidden" });
}

async function addMeal(name: string, time: string, items: Array<[string, string, string]>, offDays: string[] = []) {
  await go("#/alimentacao/plano");
  await page.getByRole("button", { name: /^(Nova refeição|Criar primeira refeição)$/ }).click();
  const d = dialog("Nova refeição");
  await d.getByLabel("Nome", { exact: true }).fill(name);
  await d.getByLabel("Horário", { exact: true }).fill(time);
  for (const day of offDays) await d.getByRole("button", { name: day, exact: true }).click();
  for (const [search, food, amount] of items) await pick(d, search, food, amount);
  await d.getByRole("button", { name: "Criar refeição" }).click();
  await d.waitFor({ state: "hidden" });
}

async function toggle(meal: string) {
  await page.getByRole("button", { name: `Marcar ${meal} como consumida` }).click();
  await page.getByRole("button", { name: `Desmarcar ${meal}` }).waitFor();
}

// 1. Primeira abertura da Alimentação: nada predefinido.
await at("2026-11-30T09:00:00-03:00");
await shot("01-dia-vazio-390");

// 2. Alimentos e plano montados pela interface.
await addFood("Ovo cozido", "1", ["78", "6,3", "0,6", "5,3"], "Unidade");
await addFood("Pão integral", "50", ["124", "4,7", "21,5", "1,7"]);
await addFood("Café com leite", "200", ["98", "5,4", "8,8", "4,6"], "Mililitros");
await addFood("Arroz cozido", "100", ["128", "2,5", "28,1", "0,2"]);
await addFood("Feijão cozido", "100", ["76", "4,8", "13,6", "0,5"]);
await addFood("Frango grelhado", "100", ["159", "32", "0", "2,5"]);
await addFood("Banana", "1", ["98", "1,3", "26", "0,1"], "Unidade");
await addFood("Iogurte natural", "170", ["105", "6,5", "8", "5,1"], "Mililitros");
await go("#/alimentacao/alimentos");
await shot("02-alimentos-390");
await page.getByRole("button", { name: /^Frango grelhado/ }).click();
await dialog("Editar alimento").waitFor();
await shot("03-alimento-editar-390", { keepScroll: true });
await dialog("Editar alimento").getByRole("button", { name: "Cancelar" }).click();

await addMeal("Café da manhã", "07:00", [["ovo", "Ovo cozido", "2"], ["pão", "Pão integral", "50"], ["café", "Café com leite", "200"]]);
await addMeal("Almoço", "12:30", [["arroz", "Arroz cozido", "150"], ["feijão", "Feijão cozido", "100"], ["frango", "Frango grelhado", "120"]]);
await addMeal("Pré-treino", "17:30", [["banana", "Banana", "1"]], ["ter", "qui", "sáb", "dom"]);
await addMeal("Jantar", "20:00", [["arroz", "Arroz cozido", "100"], ["frango", "Frango grelhado", "100"]]);
await addMeal("Ceia", "23:00", [["iogurte", "Iogurte natural", "170"]]);
await go("#/alimentacao/plano");
await shot("04-plano-390");
await page.getByRole("button", { name: /^Almoço/ }).click();
await dialog("Editar refeição").waitFor();
await shot("05-refeicao-editar-390", { keepScroll: true });
await dialog("Editar refeição").getByRole("button", { name: "Cancelar" }).click();

// 3. Metas opcionais.
await go("#/alimentacao");
await page.getByRole("button", { name: "Metas" }).click();
await dialog("Metas").getByLabel("Calorias", { exact: true }).fill("2.000");
await dialog("Metas").getByLabel("Proteínas").fill("120");
await dialog("Metas").getByRole("button", { name: "Salvar metas" }).click();
await dialog("Metas").waitFor({ state: "hidden" });

// 4. Três dias de registros (segunda e terça completas, quarta em andamento).
for (const meal of ["Café da manhã", "Almoço", "Pré-treino", "Jantar"]) await toggle(meal);
await at("2026-12-01T21:00:00-03:00");
for (const meal of ["Café da manhã", "Almoço", "Jantar", "Ceia"]) await toggle(meal);
await at("2026-12-02T12:50:00-03:00");
await toggle("Café da manhã");
await page.locator(".meal-row__main", { hasText: "Almoço" }).click();
const almoco = dialog("Almoço");
await almoco.locator("label", { hasText: /^Consumida$/ }).click();
await almoco.getByLabel("Comi Feijão cozido").uncheck();
await almoco.getByLabel("Quantidade de Arroz cozido").fill("120");
await shot("06-refeicao-do-dia-390", { keepScroll: true });
await almoco.getByRole("button", { name: "Salvar refeição" }).click();
await almoco.waitFor({ state: "hidden" });
await page.getByRole("button", { name: "Refeição extra" }).click();
const extra = dialog("Refeição extra");
await extra.getByRole("button", { name: "Lanche da manhã" }).click();
await extra.getByLabel("Horário", { exact: true }).fill("10:00");
await pick(extra, "banana", "Banana", "1");
await extra.getByRole("button", { name: "Registrar refeição" }).click();
await extra.waitFor({ state: "hidden" });
await shot("07-dia-390");
await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
await shot("08-dia-fim-390", { keepScroll: true });

// 5. Histórico e Início.
await go("#/alimentacao/historico");
await page.locator(".week-bars").waitFor();
await shot("09-historico-390");
await go("#/inicio");
await page.waitForSelector('[data-route="inicio"]');
await shot("10-inicio-390");

// 6. Larguras extremas.
for (const [w, h] of [
  [360, 780],
  [1280, 860],
] as const) {
  await page.setViewportSize({ width: w, height: h });
  await go("#/alimentacao");
  await page.waitForSelector(".meal-list");
  await shot(`11-dia-${w}`);
}

await browser.close();
await server.close();
if (errors.length) {
  console.error(errors);
  process.exit(1);
}
