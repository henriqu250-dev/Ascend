// Utilitários compartilhados pelos testes no navegador.
import { execFileSync } from "node:child_process";
import { mkdirSync, copyFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium, type Browser, type BrowserContextOptions, type Page } from "playwright";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
export const CHROME = process.env.ASCEND_CHROME ?? "/usr/bin/google-chrome";

export const MOBILE: BrowserContextOptions = {
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  locale: "pt-BR",
  timezoneId: "America/Sao_Paulo",
};

export function launchBrowser(): Promise<Browser> {
  return chromium.launch({ executablePath: CHROME, args: ["--no-sandbox"] });
}

/** Coleta erros de JavaScript e erros do console da página. */
export function trackErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(`console: ${m.text()} [${m.location().url}]`);
  });
  page.on("response", (r) => {
    if (r.status() >= 400) errors.push(`http ${r.status()}: ${r.url()}`);
  });
  return errors;
}

/** Empacota a página de integração da camada de dados (fora do build de produção). */
export function buildHarness(): string {
  const out = path.join(ROOT, ".tmp/harness");
  mkdirSync(out, { recursive: true });
  execFileSync("bun", ["build", "tests/e2e/harness/harness.ts", "--outfile", path.join(out, "harness.js"), "--target", "browser", "--format", "esm"], {
    cwd: ROOT,
    stdio: "pipe",
  });
  copyFileSync(path.join(ROOT, "tests/e2e/harness/index.html"), path.join(out, "index.html"));
  return out;
}

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
