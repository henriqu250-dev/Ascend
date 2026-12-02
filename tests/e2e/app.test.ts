// Inicialização, navegação, persistência dos ajustes, migração e falhas do banco no app real.
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { chromium, type Browser, type BrowserContext } from "playwright";
import { startServer, type StaticServer } from "../../tools/serve.ts";
import { CHROME, launchBrowser, MOBILE, trackErrors } from "./support/browser.ts";
import { buildApp, goToRoute, openRoute, saveDisplayName, screenTitle, tempProfileDir } from "./support/app.ts";

let browser: Browser;
let server: StaticServer;
const allErrors: string[] = [];
const contexts: BrowserContext[] = [];

async function newPage() {
  const context = await browser.newContext(MOBILE);
  contexts.push(context);
  const page = await context.newPage();
  const errors = trackErrors(page);
  page.on("close", () => allErrors.push(...errors));
  return page;
}

before(async () => {
  server = await startServer(buildApp("app").dir);
  browser = await launchBrowser();
});

after(async () => {
  for (const c of contexts) await c.close().catch(() => undefined);
  await browser?.close();
  await server?.close();
});

describe("Inicialização", () => {
  test("o app abre no Início com saudação, data, sigilo e resumo de hoje", async () => {
    const page = await newPage();
    await openRoute(page, server.url);
    assert.match(await screenTitle(page), /^(Bom dia|Boa tarde|Boa noite)$/);
    assert.equal(await page.title(), "ASCEND");
    assert.ok(await page.getByRole("img", { name: /Nível 1, região O Limiar/ }).isVisible());
    for (const item of ["Alimentação", "Treino", "Rotina", "Missões"]) {
      assert.ok(await page.getByRole("list", { name: "Resumo de hoje" }).getByText(item, { exact: true }).isVisible(), item);
    }
    assert.equal(await page.locator(".boot-splash").count(), 0, "a tela de abertura some depois de montar");
    assert.match((await page.locator('meta[name="ascend-build"]').getAttribute("content")) ?? "", /^[0-9a-f]{12}$/);
    await page.close();
  });

  test("todas as requisições são do próprio app (nenhuma CDN ou serviço externo)", async () => {
    const page = await newPage();
    const urls: string[] = [];
    page.on("request", (r) => urls.push(r.url()));
    await openRoute(page, server.url);
    await page.evaluate(() => document.fonts.ready);
    assert.ok(urls.length > 3);
    const external = urls.filter((u) => !u.startsWith(server.url) && !u.startsWith("data:") && !u.startsWith("blob:"));
    assert.deepEqual(external, []);
    const fonts = await page.evaluate(() => [document.fonts.check('16px "Fira Sans"'), document.fonts.check('30px "Cardo"')]);
    assert.deepEqual(fonts, [true, true]);
    await page.close();
  });
});

describe("Navegação", () => {
  const TABS = [
    { label: "Alimentação", route: "alimentacao", title: "Alimentação" },
    { label: "Treino", route: "treino", title: "Treino" },
    { label: "Rotina", route: "rotina", title: "Rotina" },
    { label: "Jornada", route: "jornada", title: "Jornada" },
    { label: "Início", route: "inicio", title: "" },
  ];

  test("as cinco abas funcionam pela navegação inferior e marcam a aba atual", async () => {
    const page = await newPage();
    await openRoute(page, server.url);
    const nav = page.getByRole("navigation", { name: "Navegação principal" });
    assert.equal(await nav.getByRole("link").count(), 5);
    for (const tab of TABS) {
      await nav.getByRole("link", { name: tab.label }).click();
      await page.waitForSelector(`[data-route="${tab.route}"]`);
      assert.equal(new URL(page.url()).hash, `#/${tab.route}`);
      if (tab.title) assert.equal(await screenTitle(page), tab.title);
      const current = await nav.locator('[aria-current="page"]').allTextContents();
      assert.deepEqual(current, [tab.label], `aba atual em ${tab.route}`);
    }
    await page.close();
  });

  test("voltar e avançar do navegador seguem o histórico de telas", async () => {
    const page = await newPage();
    await openRoute(page, server.url);
    await goToRoute(page, "treino");
    await goToRoute(page, "rotina");
    await page.goBack();
    await page.waitForSelector('[data-route="treino"]');
    await page.goForward();
    await page.waitForSelector('[data-route="rotina"]');
    await page.close();
  });

  test("ao trocar de tela, o foco vai para o título (acessibilidade)", async () => {
    const page = await newPage();
    await openRoute(page, server.url);
    await page.getByRole("navigation").getByRole("link", { name: "Treino" }).click();
    await page.waitForSelector('[data-route="treino"]');
    const focused = await page.evaluate(() => document.activeElement?.hasAttribute("data-screen-title") && document.activeElement.textContent);
    assert.equal(focused, "Treino");
    await page.close();
  });

  test("endereço direto abre a tela; endereço inexistente mostra aviso e volta ao início", async () => {
    const page = await newPage();
    await openRoute(page, server.url, "rotina");
    assert.equal(await screenTitle(page), "Rotina");
    await page.goto(`${server.url}/#/caminho-que-nao-existe`);
    await page.waitForSelector('[data-route="nao-encontrado"]');
    assert.equal(await screenTitle(page), "Página não encontrada");
    await page.getByRole("link", { name: "Voltar ao início" }).click();
    await page.waitForSelector('[data-route="inicio"]');
    await page.close();
  });

  test("Ajustes abre pelo ícone do Início e volta pelo link", async () => {
    const page = await newPage();
    await openRoute(page, server.url);
    await page.getByRole("link", { name: "Ajustes" }).click();
    await page.waitForSelector('[data-route="ajustes"]');
    await page.getByRole("link", { name: "Início" }).first().click();
    await page.waitForSelector('[data-route="inicio"]');
    await page.close();
  });
});

describe("Ajustes e persistência", () => {
  test("nome e início da semana são salvos no IndexedDB e sobrevivem à recarga", async () => {
    const page = await newPage();
    await openRoute(page, server.url, "ajustes");
    const save = page.getByRole("button", { name: "Salvar ajustes" });
    assert.equal(await save.isDisabled(), true, "sem alterações, salvar fica desativado");
    await page.getByLabel("Como quer ser chamado").fill("  Portador   do Lume ");
    await page.locator("label", { hasText: "Domingo" }).click(); // toque no rótulo, como o usuário faz
    assert.equal(await page.getByRole("radio", { name: "Domingo" }).isChecked(), true);
    await save.click();
    await page.getByText("Ajustes salvos.").waitFor();
    await page.reload();
    await page.waitForSelector('[data-route="ajustes"]');
    assert.equal(await page.getByLabel("Como quer ser chamado").inputValue(), "Portador do Lume");
    assert.equal(await page.getByRole("radio", { name: "Domingo" }).isChecked(), true);
    await goToRoute(page, "inicio");
    assert.match(await screenTitle(page), /, Portador do Lume$/);
    await goToRoute(page, "treino");
    assert.equal(await page.locator(".week-strip__label").first().textContent(), "dom");
    const stored = await page.evaluate(
      () =>
        new Promise((resolve) => {
          const req = indexedDB.open("ascend");
          req.onsuccess = () => {
            const get = req.result.transaction("settings").objectStore("settings").get("app");
            get.onsuccess = () => resolve(get.result);
          };
        }),
    );
    assert.equal((stored as { displayName: string }).displayName, "Portador do Lume");
    await page.close();
  });

  test("os dados continuam lá depois de fechar e reabrir o navegador", async () => {
    const profile = tempProfileDir();
    try {
      const open = () => chromium.launchPersistentContext(profile.dir, { ...MOBILE, executablePath: CHROME, args: ["--no-sandbox"] });
      let context = await open();
      let page = context.pages()[0] ?? (await context.newPage());
      await saveDisplayName(page, server.url, "Persistente");
      await context.close();
      context = await open();
      page = context.pages()[0] ?? (await context.newPage());
      await openRoute(page, server.url);
      assert.match(await screenTitle(page), /, Persistente$/);
      await context.close();
    } finally {
      profile.remove();
    }
  });

  test("o próximo passo do Início acompanha o estado real", async () => {
    const page = await newPage();
    await openRoute(page, server.url);
    assert.ok(await page.getByText("Escolha como quer ser chamado").isVisible());
    await saveDisplayName(page, server.url, "Ana");
    await goToRoute(page, "inicio");
    assert.ok(await page.getByText("Exporte seu primeiro backup").isVisible());
    await page.close();
  });
});

describe("Banco de dados no app real", () => {
  test("um banco da versão 1 é migrado ao abrir o app, sem perder dados", async () => {
    const page = await newPage();
    await page.goto(`${server.url}/manifest.webmanifest`);
    await page.evaluate(
      () =>
        new Promise<void>((resolve, reject) => {
          const req = indexedDB.open("ascend", 1);
          req.onupgradeneeded = () => {
            const db = req.result;
            db.createObjectStore("meta", { keyPath: "key" }).put({ key: "schema", version: 1, history: [{ from: 0, to: 1, at: "2026-11-01T10:00:00.000Z" }] });
            db.createObjectStore("settings", { keyPath: "id" }).put({ id: "app", displayName: "Veterano", updatedAt: "2026-11-01T10:00:00.000Z" });
          };
          req.onsuccess = () => {
            req.result.close();
            resolve();
          };
          req.onerror = () => reject(req.error);
        }),
    );
    await openRoute(page, server.url);
    assert.match(await screenTitle(page), /, Veterano$/);
    const after = await page.evaluate(
      () =>
        new Promise<{ version: number; stores: string[]; settings: unknown; history: unknown }>((resolve) => {
          const req = indexedDB.open("ascend");
          req.onsuccess = () => {
            const db = req.result;
            const tx = db.transaction(["settings", "meta"]);
            const s = tx.objectStore("settings").get("app");
            const m = tx.objectStore("meta").get("schema");
            tx.oncomplete = () =>
              resolve({ version: db.version, stores: Array.from(db.objectStoreNames), settings: s.result, history: (m.result as { history: unknown }).history });
          };
        }),
    );
    assert.equal(after.version, 3);
    assert.ok(after.stores.includes("backupLog"));
    assert.deepEqual(after.settings, { id: "app", displayName: "Veterano", updatedAt: "2026-11-01T10:00:00.000Z", weekStartsOn: 1 });
    assert.equal((after.history as unknown[]).length, 2);
    await page.close();
  });

  test("banco de uma versão mais nova mostra uma tela de erro clara, sem quebrar", async () => {
    const page = await newPage();
    await page.goto(`${server.url}/manifest.webmanifest`);
    await page.evaluate(
      () =>
        new Promise<void>((resolve) => {
          const req = indexedDB.open("ascend", 99);
          req.onsuccess = () => {
            req.result.close();
            resolve();
          };
        }),
    );
    await page.goto(`${server.url}/#/inicio`);
    await page.getByRole("heading", { name: "Versão do app desatualizada" }).waitFor();
    assert.ok(await page.getByRole("button", { name: "Recarregar" }).isVisible());
    await page.close();
  });
});

describe("Navegadores que bloqueiam APIs", () => {
  test("sem service worker (ex.: frame isolado, janela anônima), o app funciona e Ajustes informa", async () => {
    const page = await newPage();
    await page.addInitScript(() => {
      Object.defineProperty(Navigator.prototype, "serviceWorker", {
        get() {
          throw new DOMException("bloqueado", "SecurityError");
        },
      });
    });
    await openRoute(page, server.url);
    await saveDisplayName(page, server.url, "Sem SW");
    const offlineRow = page.getByRole("listitem").filter({ hasText: "Uso sem internet" });
    assert.match((await offlineRow.textContent()) ?? "", /Indisponível/);
    await goToRoute(page, "inicio");
    assert.match(await screenTitle(page), /, Sem SW$/);
    await page.close();
  });

  test("com o armazenamento bloqueado, aparece a tela 'Armazenamento indisponível' com orientação", async () => {
    const page = await newPage();
    await page.addInitScript(() => {
      Object.defineProperty(window, "indexedDB", {
        get() {
          throw new DOMException("bloqueado", "SecurityError");
        },
      });
    });
    await page.goto(`${server.url}/#/inicio`);
    await page.getByRole("heading", { name: "Armazenamento indisponível" }).waitFor();
    assert.ok(await page.getByRole("button", { name: "Recarregar" }).isVisible());
    await page.close();
  });
});

describe("Erros", () => {
  test("nenhum erro de JavaScript ou de console em toda a suíte", async () => {
    for (const c of contexts) for (const p of c.pages()) await p.close();
    assert.deepEqual(allErrors, []);
  });
});
