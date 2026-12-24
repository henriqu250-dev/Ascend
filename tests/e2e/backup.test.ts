// Backup no app real: exportar, conferir o arquivo, importar com prévia/confirmação, cancelar e recusar arquivos ruins.
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { Browser, BrowserContext, Page } from "playwright";
import { startServer, type StaticServer } from "../../tools/serve.ts";
import { createBackupFile, readBackupFile, serializeBackupFile } from "../../src/data/backup/backupFile.ts";
import path from "node:path";
import { launchBrowser, MOBILE, ROOT, trackErrors } from "./support/browser.ts";
import { buildApp, goToRoute, openRoute, saveDisplayName, screenTitle } from "./support/app.ts";

let browser: Browser;
let server: StaticServer;
const errors: string[] = [];
const contexts: BrowserContext[] = [];

before(async () => {
  server = await startServer(buildApp("backup").dir);
  browser = await launchBrowser();
});

after(async () => {
  for (const c of contexts) await c.close().catch(() => undefined);
  await browser?.close();
  await server?.close();
});

async function newPage(): Promise<Page> {
  const context = await browser.newContext({ ...MOBILE, acceptDownloads: true });
  contexts.push(context);
  const page = await context.newPage();
  const e = trackErrors(page);
  page.on("close", () => errors.push(...e));
  return page;
}

/** Clica em "Exportar backup" e devolve o arquivo baixado. */
async function exportViaUi(page: Page): Promise<{ name: string; text: string }> {
  await goToRoute(page, "ajustes");
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Exportar backup" }).click()]);
  const file = await download.path();
  return { name: download.suggestedFilename(), text: readFileSync(file, "utf8") };
}

/** Escolhe um arquivo pelo botão "Importar backup" (seletor de arquivos real). */
async function chooseBackup(page: Page, name: string, text: string): Promise<void> {
  await goToRoute(page, "ajustes");
  const [chooser] = await Promise.all([page.waitForEvent("filechooser"), page.getByRole("button", { name: "Importar backup" }).click()]);
  await chooser.setFiles({ name, mimeType: "application/json", buffer: Buffer.from(text) });
}

async function storedName(page: Page): Promise<string> {
  // Fechar uma folha volta uma entrada do histórico (voltar do Android); recarregar antes disso aborta a navegação.
  await page.waitForFunction(() => !(history.state && (history.state as Record<string, unknown>).ascendSheet));
  await page.reload();
  await page.waitForSelector("[data-route]");
  await goToRoute(page, "inicio");
  return (await screenTitle(page)).split(", ")[1] ?? "";
}

describe("Exportação", () => {
  test("gera um JSON com versão do schema e checksum SHA-256 que confere", async () => {
    const page = await newPage();
    await openRoute(page, server.url);
    await saveDisplayName(page, server.url, "Exportado");
    const file = await exportViaUi(page);
    assert.match(file.name, /^ascend-backup-\d{4}-\d{2}-\d{2}-\d{4}\.json$/);
    const parsed = JSON.parse(file.text) as { format: string; schemaVersion: number; checksum: { algorithm: string }; counts: unknown };
    assert.equal(parsed.format, "ascend-backup");
    assert.equal(parsed.schemaVersion, 14);
    assert.equal(parsed.checksum.algorithm, "SHA-256");
    assert.deepEqual(parsed.counts, { settings: 1, foods: 0, foodPrefs: 0, diets: 0, mealPlan: 0, dayMeals: 0, nutritionGoals: 0, nutritionPrefs: 0, nutritionDays: 0, customExercises: 0, exercisePrefs: 0, trainingPrograms: 0, trainingPrefs: 0, trainingSessions: 0, routineItems: 0, routineChecks: 0, game: 0, gameDays: 0, gameJournal: 0, missions: 0, gameEvents: 0 });
    // O arquivo é conferido fora do navegador, com o mesmo leitor usado na importação.
    const read = await readBackupFile(file.text);
    assert.ok(read.ok, "o arquivo exportado é válido");
    if (read.ok) assert.equal((read.backup.data.settings?.[0] as { displayName: string }).displayName, "Exportado");

    await page.getByText(/^Backup exportado: ascend-backup-/).waitFor();
    assert.ok(await page.getByText(/^Hoje, \d{2}\/\d{2}\/\d{4} às \d{2}:\d{2}$/).isVisible(), "último backup atualizado");
    await goToRoute(page, "inicio");
    assert.equal(await page.getByText("Exporte seu primeiro backup").count(), 0, "o próximo passo some depois do backup");
    await page.close();
  });
});

describe("Importação", () => {
  test("mostra a prévia, pede confirmação e restaura os dados", async () => {
    const page = await newPage();
    await openRoute(page, server.url);
    await saveDisplayName(page, server.url, "Original");
    const file = await exportViaUi(page);
    await saveDisplayName(page, server.url, "Mudou depois");

    await chooseBackup(page, file.name, file.text);
    const dialog = page.getByRole("dialog", { name: "Substituir dados por este backup?" });
    await dialog.waitFor();
    const { version } = JSON.parse(readFileSync(path.join(ROOT, "package.json"), "utf8")) as { version: string };
    for (const text of [file.name, "Verificada (SHA-256)", "Ajustes", version]) {
      assert.ok(await dialog.getByText(text, { exact: true }).first().isVisible(), `prévia mostra ${text}`);
    }
    assert.equal(await dialog.getByRole("row", { name: /Ajustes/ }).locator("td").allTextContents().then((t) => t.join(" | ")), "1 registro | 1 registro");
    await dialog.getByRole("button", { name: "Substituir dados" }).click();
    await page.getByText("Backup importado. Seus dados foram restaurados.").waitFor();
    assert.equal(await dialog.isVisible(), false);
    assert.equal(await page.getByLabel("Como quer ser chamado").inputValue(), "Original", "o formulário acompanha os dados importados");
    assert.equal(await storedName(page), "Original");
    await page.close();
  });

  test("cancelar (botão ou Esc) não altera nada", async () => {
    const page = await newPage();
    await openRoute(page, server.url);
    await saveDisplayName(page, server.url, "Antes");
    const file = await exportViaUi(page);
    await saveDisplayName(page, server.url, "Atual");

    await chooseBackup(page, file.name, file.text);
    const dialog = page.getByRole("dialog", { name: "Substituir dados por este backup?" });
    await dialog.getByRole("button", { name: "Cancelar" }).click();
    await dialog.waitFor({ state: "hidden" });

    await chooseBackup(page, file.name, file.text);
    await dialog.waitFor();
    await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "hidden" });

    assert.equal(await storedName(page), "Atual");
    await page.close();
  });

  test("backup da versão 1 do schema é convertido e importado", async () => {
    const v1 = await createBackupFile({
      data: { settings: [{ id: "app", displayName: "Antigo", updatedAt: "2026-11-01T10:00:00.000Z" }] },
      schemaVersion: 1,
      appVersion: "0.0.9",
      now: new Date("2026-11-01T10:00:00Z"),
    });
    const page = await newPage();
    await openRoute(page, server.url);
    await chooseBackup(page, "backup-v1.json", serializeBackupFile(v1));
    const dialog = page.getByRole("dialog", { name: "Substituir dados por este backup?" });
    await dialog.getByText("0.0.9 (dados da versão 1, convertidos)").waitFor();
    await dialog.getByRole("button", { name: "Substituir dados" }).click();
    await page.getByText("Backup importado. Seus dados foram restaurados.").waitFor();
    assert.equal(await storedName(page), "Antigo");
    await goToRoute(page, "treino");
    assert.equal(await page.locator(".week-strip__label").first().textContent(), "seg", "início da semana preenchido pela migração");
    await page.close();
  });
});

describe("Arquivos inválidos", () => {
  test("cada problema é explicado e os dados existentes ficam intactos", async () => {
    const page = await newPage();
    await openRoute(page, server.url);
    await saveDisplayName(page, server.url, "Intacto");
    const good = await exportViaUi(page);
    const json = JSON.parse(good.text) as Record<string, unknown>;

    const cases: Array<[string, string, RegExp]> = [
      ["texto.json", "isto não é json", /não é um JSON válido/],
      ["outro.json", JSON.stringify({ format: "outro-app", dados: [] }), /não é um backup do ASCEND/],
      ["alterado.json", good.text.replace('"Intacto"', '"Invasor"'), /verificação de integridade \(SHA-256\) não confere/],
      ["futuro.json", JSON.stringify({ ...json, schemaVersion: 99 }), /versão mais nova do ASCEND/],
      ["cripto.json", JSON.stringify({ ...json, content: { kind: "aes-gcm", kdf: {}, iv: "", ciphertext: "" } }), /criptografados ainda não são suportados/],
    ];
    for (const [name, text, message] of cases) {
      await chooseBackup(page, name, text);
      const dialog = page.getByRole("dialog", { name: "Não foi possível importar" });
      await dialog.waitFor();
      assert.ok(await dialog.getByText(message).isVisible(), `${name}: mensagem`);
      assert.ok(await dialog.getByText("Seus dados não foram alterados.").isVisible(), `${name}: aviso`);
      assert.ok(await dialog.getByText(name).isVisible(), `${name}: nome do arquivo`);
      await dialog.getByRole("button", { name: "Fechar" }).click();
      await dialog.waitFor({ state: "hidden" });
    }
    assert.equal(await storedName(page), "Intacto");
    await page.close();
  });
});

describe("Erros", () => {
  test("nenhum erro de JavaScript ou de rede nos testes de backup", async () => {
    for (const c of contexts) for (const p of c.pages()) await p.close();
    assert.deepEqual(errors, []);
  });
});
