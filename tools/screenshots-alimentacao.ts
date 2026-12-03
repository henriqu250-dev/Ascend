// Capturas da Alimentação com dados digitados pela própria interface e relógio simulado.
// Uso: npm run build && node tools/screenshots-alimentacao.ts [pasta-de-saída]
// Os valores vêm do catálogo embutido (TACO/TBCA) e de um alimento próprio de exemplo cadastrado aqui;
// nada disso é registro real de ninguém.
import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium, type Locator, type Page } from "playwright";
import { startServer } from "./serve.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = path.resolve(root, process.argv[2] ?? "docs/capturas/alimentacao-v2");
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
const page: Page = await context.newPage();
const errors: string[] = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.clock.setFixedTime(new Date("2026-12-01T13:10:00-03:00"));

const dialog = (name: string) => page.getByRole("dialog", { name, exact: true });

async function go(hash: string) {
  await page.goto(`${server.url}/${hash}`);
  await page.waitForSelector(".screen[data-route]");
  await page.evaluate(() => document.fonts.ready);
}

async function shot(name: string, opts: { keepScroll?: boolean } = {}) {
  for (const b of await page.locator(".toast__close").all()) await b.click().catch(() => undefined);
  if (!opts.keepScroll) await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(200);
  await page.screenshot({ path: path.join(out, `${name}.png`) });
  console.log(`capturado ${name}.png`);
}

async function pick(scope: Locator, search: string, name: RegExp, how: { measure?: string; count?: string; grams?: string } = {}, capture?: string) {
  await scope.getByRole("button", { name: "Adicionar alimento" }).click();
  const picker = dialog("Adicionar alimento");
  await picker.getByLabel("Buscar alimento").fill(search);
  if (capture) await shot(`${capture}-busca`, { keepScroll: true });
  await picker.getByRole("button", { name }).first().click();
  const sheet = page.getByRole("dialog").filter({ has: page.locator(".amount") });
  if (how.grams) {
    if ((await sheet.getByRole("button", { name: "gramas", exact: true }).count()) > 0) await sheet.getByRole("button", { name: "gramas", exact: true }).click();
    await sheet.getByLabel("Quantidade", { exact: true }).fill(how.grams);
  }
  if (how.measure) await sheet.getByRole("button", { name: new RegExp(`^${how.measure} \\(`) }).click();
  if (how.count) await sheet.getByRole("button", { name: `${how.count}×`, exact: true }).click();
  if (capture) await shot(`${capture}-quantidade`, { keepScroll: true });
  await sheet.getByRole("button", { name: "Adicionar", exact: true }).click();
  await sheet.waitFor({ state: "hidden" });
}

type FoodStep = [search: string, name: RegExp, how?: { measure?: string; count?: string; grams?: string }, capture?: string];

async function newMeal(name: string, time: string, foods: FoodStep[]) {
  const meal = dialog("Nova refeição");
  await meal.getByLabel("Nome", { exact: true }).fill(name);
  await meal.getByLabel("Horário", { exact: true }).fill(time);
  for (const [search, food, how, capture] of foods) await pick(meal, search, food, how ?? {}, capture);
  return meal;
}

// 1. Primeira abertura.
await go("#/alimentacao");
await shot("01-dia-vazio");

// 2. Um alimento próprio, só com calorias (exemplo).
await go("#/alimentacao/alimentos");
await page.getByRole("button", { name: "Novo alimento" }).click();
const novo = dialog("Novo alimento");
await novo.getByLabel("Nome", { exact: true }).fill("Granola da casa");
await novo.getByLabel("Calorias", { exact: true }).fill("420");
await novo.getByRole("button", { name: "Adicionar medida" }).click();
await novo.getByLabel("Medida", { exact: true }).fill("xícara");
await novo.getByLabel("Quanto pesa (g)").fill("40");
await shot("02-alimento-proprio", { keepScroll: true });
await novo.getByRole("button", { name: "Cadastrar alimento" }).click();
await novo.waitFor({ state: "hidden" });

// 3. Dieta "Dia de treino" montada pela busca no catálogo.
await go("#/alimentacao/dietas?nova=1");
await dialog("Nova dieta").getByRole("button", { name: "Dia de treino" }).click();
await dialog("Nova dieta").getByRole("button", { name: "Criar dieta" }).click();
let meal = await newMeal("Café da manhã", "07:00", [
  ["pao frances", /^Pão, trigo, francês/, { count: "2" }, "03-pao"],
  ["ovo cozido", /^Ovo, de galinha, inteiro, cozido/, { count: "2" }],
  ["granola", /^Granola da casa/, {}],
]);
await shot("04-refeicao", { keepScroll: true });
await meal.getByRole("button", { name: "Criar refeição" }).click();
await meal.waitFor({ state: "hidden" });
await page.getByRole("button", { name: "Nova refeição" }).click();
meal = await newMeal("Almoço", "12:30", [
  ["arroz branco", /^Arroz, tipo 1, cozido/, { measure: "escumadeira cheia", count: "2" }],
  ["feijao carioca", /^Feijão, carioca, cozido/, { measure: "concha cheia" }],
  ["frango peito grelhado", /^Frango, peito, sem pele, grelhado/, { grams: "120" }],
  ["alface", /^Alface, crespa, crua/, { grams: "40" }],
]);
await meal.getByRole("button", { name: "Criar refeição" }).click();
await meal.waitFor({ state: "hidden" });
await page.getByRole("button", { name: "Nova refeição" }).click();
meal = await newMeal("Lanche da tarde", "16:00", [
  ["banana prata", /^Banana, prata, crua/, { count: "2" }],
  ["iogurte natural", /^Iogurte, natural(?!,)/, { grams: "170" }],
]);
await meal.getByRole("button", { name: "Criar refeição" }).click();
await meal.waitFor({ state: "hidden" });
await page.getByRole("button", { name: "Nova refeição" }).click();
meal = await newMeal("Jantar", "20:00", [
  ["macarrao cozido", /^Macarrão, trigo refinado, cozido/, { grams: "200" }],
  ["carne moida", /^Carne, bovina, acém, moído, cozido/, { grams: "100" }],
]);
await meal.getByRole("button", { name: "Criar refeição" }).click();
await meal.waitFor({ state: "hidden" });
await shot("05-dieta");

// 4. Metas opcionais e o dia.
await go("#/alimentacao");
await page.getByRole("button", { name: "Metas" }).click();
await dialog("Metas").getByLabel("Calorias", { exact: true }).fill("2.200");
await dialog("Metas").getByLabel("Proteínas").fill("130");
await dialog("Metas").getByRole("button", { name: "Salvar metas" }).click();
await dialog("Metas").waitFor({ state: "hidden" });
await page.getByRole("button", { name: "Marcar Café da manhã como consumida" }).click();
await page.locator(".meal-row__main", { hasText: "Almoço" }).click();
const almoco = dialog("Almoço");
await almoco.locator("label", { hasText: /^Consumida$/ }).click();
await almoco.getByLabel("Comi Alface, crespa, crua").uncheck();
await shot("06-refeicao-do-dia", { keepScroll: true });
await almoco.getByRole("button", { name: "Salvar refeição" }).click();
await almoco.waitFor({ state: "hidden" });
await shot("07-dia");
await page.locator(".distribution").scrollIntoViewIfNeeded();
await shot("08-dia-distribuicao", { keepScroll: true });

// 5. Catálogo e trocar a dieta de um dia.
await go("#/alimentacao/alimentos");
await page.getByLabel("Buscar alimento").fill("feijao");
await shot("09-catalogo");
await page.getByRole("button", { name: /^Feijão, carioca, cozido/ }).first().click();
await shot("10-alimento-catalogo", { keepScroll: true });
await dialog("Feijão, carioca, cozido").getByRole("button", { name: "Fechar" }).click();
await go("#/alimentacao?dia=2026-12-02");
await page.getByRole("button", { name: "Trocar" }).click();
await shot("11-dieta-do-dia", { keepScroll: true });
await dialog("Dieta deste dia").getByRole("button", { name: "Cancelar" }).click();

// 6. Larguras extremas.
for (const [w, h] of [
  [360, 780],
  [1280, 860],
] as const) {
  await page.setViewportSize({ width: w, height: h });
  await go("#/alimentacao");
  await page.waitForSelector(".meal-list");
  await shot(`12-dia-${w}`);
}

await browser.close();
await server.close();
if (errors.length) {
  console.error(errors);
  process.exit(1);
}
