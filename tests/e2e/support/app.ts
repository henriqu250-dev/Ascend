// Utilitários dos testes ponta a ponta do app (build real de produção).
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import type { Frame, Page } from "playwright";
import { ROOT } from "./browser.ts";

/** Gera um build de produção isolado para o arquivo de teste (sempre a partir do código atual). */
export function buildApp(name: string, label = ""): { dir: string; buildId: string } {
  const dir = path.join(ROOT, ".tmp/builds", name);
  execFileSync("bun", ["tools/build.ts", "--out", dir, ...(label ? ["--label", label] : [])], { cwd: ROOT, stdio: "pipe" });
  const info = JSON.parse(readFileSync(path.join(dir, "build-info.json"), "utf8")) as { buildId: string };
  return { dir, buildId: info.buildId };
}

export async function openRoute(page: Page, baseUrl: string, route = "inicio"): Promise<void> {
  await page.goto(`${baseUrl}/#/${route}`);
  await page.waitForSelector(`[data-route="${route}"]`);
}

/** Navega trocando o hash (como um link interno) e espera a tela aparecer. */
export async function goToRoute(page: Page, route: string): Promise<void> {
  await page.evaluate((r) => (window.location.hash = `#/${r}`), route);
  await page.waitForSelector(`[data-route="${route}"]`);
}

export async function waitForServiceWorkerControl(page: Page): Promise<void> {
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null, null, { timeout: 15_000 });
}

export async function screenTitle(page: Page): Promise<string> {
  return (await page.locator("[data-screen-title]").first().textContent())?.trim() ?? "";
}

/** Grava o nome da saudação pela tela de Ajustes. */
export async function saveDisplayName(page: Page, baseUrl: string, name: string): Promise<void> {
  await openRoute(page, baseUrl, "ajustes");
  await page.getByLabel("Como quer ser chamado").fill(name);
  await page.getByRole("button", { name: "Salvar ajustes" }).click();
  await page.getByText("Ajustes salvos.").waitFor();
}

export function tempProfileDir(): { dir: string; remove: () => void } {
  const dir = mkdtempSync(path.join(os.tmpdir(), "ascend-perfil-"));
  return { dir, remove: () => rmSync(dir, { recursive: true, force: true }) };
}

/** Com o Jogo aberto: se um morador da vila estiver oferecendo a missão do dia, recusa, e o combate aparece. */
export async function passOffer(page: Page | Frame): Promise<void> {
  await page.locator(".talk, .game-stage canvas[role=img]").first().waitFor();
  if ((await page.locator(".talk").count()) === 0) return;
  const refuse = page.getByRole("button", { name: "Recusar", exact: true });
  const next = page.getByRole("button", { name: "Continuar", exact: true });
  while (!(await refuse.isVisible())) await next.click();
  await refuse.click();
  await next.click();
  await page.locator(".talk").waitFor({ state: "detached" });
}

/**
 * A folha que se fecha devolve a entrada dela no histórico um instante depois de sumir; navegar nesse meio-tempo seria
 * desfeito. Com uma folha aberta de propósito, não espera. Uma página recarregada com a folha aberta fica com a entrada
 * para sempre: aí segue depois de 2 s, porque não há volta a caminho.
 */
export async function sheetSettled(page: Page): Promise<void> {
  // pergunta de fora da página: em alguns testes o relógio dela está parado
  const leaving = () => page.evaluate(() => Boolean((history.state as Record<string, unknown> | null)?.ascendSheet) && document.querySelector("dialog[open]") === null).catch(() => false);
  for (const end = Date.now() + 2000; Date.now() < end && (await leaving()); ) await new Promise((ok) => setTimeout(ok, 20));
}
