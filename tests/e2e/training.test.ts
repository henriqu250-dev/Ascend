// Treino no app real: biblioteca (T1), exercícios personalizados, busca, ajuda, favoritos, recentes,
// fichas, dias, configuração, reordenação, ficha ativa, ajustes, persistência e layout.
// Os personalizados usam nomes que não existem na biblioteca (nomes repetidos são recusados).
// Relógio simulado: terça, 01/12/2026, 10:00.
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import type { Browser, BrowserContext, Locator, Page } from "playwright";
import { startServer, type StaticServer } from "../../tools/serve.ts";
import { launchBrowser, MOBILE, trackErrors } from "./support/browser.ts";
import { buildApp } from "./support/app.ts";
import { auditLayout } from "./support/layout.ts";

let browser: Browser;
let server: StaticServer;
let context: BrowserContext;
let page: Page;
let errors: string[];

before(async () => {
  server = await startServer(buildApp("training").dir);
  browser = await launchBrowser();
  context = await browser.newContext({ ...MOBILE });
  page = await context.newPage();
  errors = trackErrors(page);
  await page.clock.setFixedTime(new Date("2026-12-01T10:00:00-03:00"));
});

after(async () => {
  await context?.close();
  await browser?.close();
  await server?.close();
});

async function go(hash: string) {
  await page.goto(`${server.url}/${hash}`);
  await page.waitForSelector('[data-route="treino"] .training__section');
}

const dialog = (name: string) => page.getByRole("dialog", { name, exact: true });
const text = async (l: Locator) => (await l.innerText()).replace(/\s+/g, " ").trim();
const rows = (scope: Locator | Page = page) => scope.locator(".glist__row .glist__title");
/** Espera a lista mostrar exatamente estes títulos (a gravação é assíncrona). */
async function expectRows(expected: string[], scope: Locator | Page = page) {
  const deadline = Date.now() + 5000;
  let last: string[] = [];
  while (Date.now() < deadline) {
    last = await rows(scope).allInnerTexts();
    if (JSON.stringify(last) === JSON.stringify(expected)) return;
    await page.waitForTimeout(50);
  }
  assert.deepEqual(last, expected);
}
/** Só as linhas dos exercícios cadastrados por você (a biblioteca ocupa o resto da lista). */
const customRows = (scope: Locator | Page = page) => scope.locator(".glist__row").filter({ hasText: "Seu exercício" }).locator(".glist__title");
async function expectCustomRows(expected: string[], scope: Locator | Page = page) {
  const deadline = Date.now() + 5000;
  let last: string[] = [];
  while (Date.now() < deadline) {
    last = await customRows(scope).allInnerTexts();
    if (JSON.stringify(last) === JSON.stringify(expected)) return;
    await page.waitForTimeout(50);
  }
  assert.deepEqual(last, expected);
}
const fichaId = () => page.evaluate(() => new URLSearchParams(location.hash.split("?")[1]).get("ficha"));

async function newExercise(name: string, opts: { group: string; equipment: string; measure?: "Só reps" | "Tempo"; alt?: string; notes?: string }) {
  await page.getByRole("button", { name: "Novo exercício" }).click();
  const f = dialog("Novo exercício");
  await f.getByLabel("Nome", { exact: true }).fill(name);
  if (opts.alt) await f.getByLabel("Outros nomes (opcional)").fill(opts.alt);
  await f.getByRole("group", { name: "Grupo muscular principal" }).getByRole("button", { name: opts.group, exact: true }).click();
  await f.getByRole("group", { name: "Equipamento" }).getByRole("button", { name: opts.equipment, exact: true }).click();
  if (opts.measure) await f.getByText(opts.measure, { exact: true }).click();
  if (opts.notes) await f.getByLabel("Observações (opcional)").fill(opts.notes);
  await f.getByRole("button", { name: "Cadastrar exercício" }).click();
  await f.waitFor({ state: "hidden" });
}

describe("Começo sem dados", () => {
  test("Treino abre sem nada inventado: semana, \"Monte sua ficha\" e a biblioteca de exercícios pronta", async () => {
    await go("#/treino");
    assert.ok(await page.getByRole("heading", { name: "Monte sua ficha" }).isVisible());
    assert.equal(await page.getByText("Em construção").count(), 0);
    await go("#/treino/fichas");
    assert.ok(await page.getByRole("heading", { name: "Monte sua ficha" }).isVisible());
    await go("#/treino/exercicios");
    assert.deepEqual(await page.locator(".tlist__title").allInnerTexts(), ["Exercícios"]);
    assert.ok((await rows().count()) >= 300, "a biblioteca inteira, em ordem alfabética");
    assert.equal(await page.getByText("ainda está vazia").count(), 0);
    assert.equal(await customRows().count(), 0, "nenhum exercício seu ainda");
  });
});

describe("Exercícios", () => {
  test("cadastrar personalizados com nomes alternativos, grupo, equipamento e forma de registro", async () => {
    await go("#/treino/exercicios");
    await page.getByRole("button", { name: "Novo exercício" }).click();
    const f = dialog("Novo exercício");
    await f.getByRole("button", { name: "Cadastrar exercício" }).click();
    assert.ok(await f.getByText("Dê um nome ao exercício.").isVisible(), "nome obrigatório");
    assert.ok(await f.getByText("Escolha o grupo muscular principal.").isVisible());
    await f.getByRole("button", { name: "Cancelar" }).click();

    await newExercise("Supino caseiro", { group: "Peito", equipment: "Barra", alt: "supino do prédio, banquinho", notes: "Banco no 3" });
    await newExercise("Prancha na escada", { group: "Abdômen", equipment: "Peso corporal", measure: "Tempo" });
    await newExercise("Rosca com galão", { group: "Bíceps", equipment: "Halteres" });
    await newExercise("Barra na porta", { group: "Costas", equipment: "Peso corporal", measure: "Só reps" });
    await expectCustomRows(["Barra na porta", "Prancha na escada", "Rosca com galão", "Supino caseiro"]);

    // Nome igual a um seu ou a um nome (ou outro nome) da biblioteca: recusado, sem diferença de acento.
    for (const taken of ["supíno CASEIRO", "Súpino reto"]) {
      await page.getByRole("button", { name: "Novo exercício" }).click();
      await dialog("Novo exercício").getByLabel("Nome", { exact: true }).fill(taken);
      await dialog("Novo exercício").getByRole("button", { name: "Cadastrar exercício" }).click();
      assert.ok(await dialog("Novo exercício").getByText("Já existe um exercício com esse nome.").isVisible(), taken);
      await dialog("Novo exercício").getByRole("button", { name: "Cancelar" }).click();
    }
  });

  test("busca sem acentos e por nome alternativo; filtros de grupo e equipamento combinados", async () => {
    const search = page.getByLabel("Buscar exercício");
    await search.fill("banquinho");
    assert.deepEqual(await rows().allInnerTexts(), ["Supino caseiro"], "pelo nome alternativo");
    await search.fill("galao");
    assert.deepEqual(await rows().allInnerTexts(), ["Rosca com galão"], "sem acento");
    await search.fill("xyz");
    assert.ok(await page.getByRole("button", { name: 'Cadastrar "xyz"' }).isVisible());
    await search.fill("");
    await page.getByRole("group", { name: "Grupo muscular" }).getByRole("button", { name: "Costas" }).click();
    await expectCustomRows(["Barra na porta"]);
    assert.ok((await rows().count()) > 1, "com os exercícios de costas da biblioteca");
    await page.getByRole("group", { name: "Grupo muscular" }).getByRole("button", { name: "Todos" }).click();
    await page.getByRole("button", { name: "Equipamento: Todos" }).click();
    await dialog("Equipamento").getByRole("button", { name: /^Peso corporal/ }).click();
    await expectCustomRows(["Barra na porta", "Prancha na escada"]);
    await page.getByRole("group", { name: "Grupo muscular" }).getByRole("button", { name: "Abdômen" }).click();
    await expectCustomRows(["Prancha na escada"]);
    assert.ok((await rows().allInnerTexts()).includes("Prancha"), "a prancha da biblioteca também aparece");
    await search.fill("porta");
    assert.ok(await page.getByText('Nada encontrado para "porta" com estes filtros.').isVisible());
    await search.fill("");
    await page.getByRole("button", { name: "Equipamento: Peso corporal" }).click();
    await dialog("Equipamento").getByRole("button", { name: /^Todos/ }).click();
    await page.getByRole("group", { name: "Grupo muscular" }).getByRole("button", { name: "Todos" }).click();
  });

  test("ajuda: só o que foi cadastrado, ausências explícitas, aviso de segurança; favoritar", async () => {
    await page.getByRole("button", { name: /^Supino caseiro/ }).click();
    const help = dialog("Supino caseiro");
    const content = await text(help);
    assert.match(content, /Também chamado de supino do prédio, banquinho/);
    assert.match(content, /Grupo principal Peito/);
    assert.match(content, /Instruções Não informado/);
    assert.match(content, /Secundários: Não informado/);
    assert.match(content, /Suas observações Banco no 3/);
    assert.match(content, /Exercício cadastrado por você\./);
    assert.match(content, /Conteúdo educativo, não substitui a orientação de um profissional/);
    assert.equal(await help.getByText("Não cadastrado na fonte").count(), 0, "exercício seu não fala em fonte");
    await help.getByRole("button", { name: "Favoritar" }).click();
    await help.getByRole("button", { name: "Favorito" }).waitFor();
    await help.getByRole("button", { name: "Fechar" }).click();
    assert.deepEqual(await page.locator(".tlist__title").allInnerTexts(), ["Favoritos", "Todos"]);
    assert.ok(await page.getByRole("list", { name: "Favoritos" }).getByText("Supino caseiro").isVisible());
  });

  test("editar um exercício muda o nome em todas as listas", async () => {
    await page.getByRole("list", { name: "Todos" }).getByRole("button", { name: /^Barra na porta/ }).click();
    await dialog("Barra na porta").getByRole("button", { name: "Editar" }).click();
    await dialog("Editar exercício").getByLabel("Nome", { exact: true }).fill("Barra na porta pronada");
    await dialog("Editar exercício").getByRole("button", { name: "Salvar alterações" }).click();
    await dialog("Editar exercício").waitFor({ state: "hidden" });
    assert.ok(await dialog("Barra na porta pronada").isVisible(), "a ajuda acompanha");
    await dialog("Barra na porta pronada").getByRole("button", { name: "Fechar" }).click();
  });
});

describe("Biblioteca de exercícios", () => {
  test("busca pelos nomes usados no Brasil, pelos outros nomes e pelo nome internacional", async () => {
    await go("#/treino/exercicios");
    const search = page.getByLabel("Buscar exercício");
    for (const [q, first] of [
      ["supino reto", "Supino reto com barra"],
      ["voador", "Voador"],
      ["stiff", "Stiff com barra"],
      ["rosca martelo", "Rosca martelo"],
    ] as const) {
      await search.fill(q);
      assert.equal((await rows().allInnerTexts())[0], first, q);
    }
    await search.fill("puxada");
    assert.match((await rows().allInnerTexts())[0] ?? "", /^Puxada/);
    await search.fill("pulldown");
    assert.ok((await rows().allInnerTexts()).slice(0, 5).includes("Puxada frontal aberta"), "pulldown");
    await search.fill("");
  });

  test("ajuda de um exercício da biblioteca: instruções traduzidas, músculos detalhados, fonte, licença e original", async () => {
    await page.getByLabel("Buscar exercício").fill("supino reto");
    await page.getByRole("button", { name: /^Supino reto com barra/ }).first().click();
    const help = dialog("Supino reto com barra");
    await help.getByText("Deite-se de costas num banco reto.").waitFor();
    const content = await text(help);
    assert.match(content, /Também chamado de Supino reto, Supino com barra, Bench press/);
    assert.match(content, /Nome internacional Barbell Bench Press/);
    assert.match(content, /Padrão de movimento Empurrar na horizontal/);
    assert.match(content, /Equipamento Barra e banco/);
    assert.match(content, /Principal: Peitoral médio/);
    assert.match(content, /Secundários: Deltoide anterior, Tríceps/);
    assert.match(content, /Free Exercise DB\. Nome original: Barbell Bench Press - Medium Grip\./);
    assert.match(content, /Licença: Unlicense/);
    assert.match(content, /Conteúdo educativo, não substitui a orientação de um profissional/);
    assert.equal(await help.getByText("Não foi possível abrir as instruções").count(), 0);
    await help.getByRole("button", { name: "Ver texto original" }).click();
    assert.ok(await help.getByText(/^Lie back on a flat bench\./).isVisible());
    await help.getByRole("button", { name: "Fechar" }).click();
    await help.waitFor({ state: "hidden" });
    await page.getByLabel("Buscar exercício").fill("");
    await page.locator(".tlist__title").first().waitFor();
  });
});

describe("Fichas", () => {
  test("criar ficha (vira a ativa), dias com dias da semana e duração, e adicionar vários exercícios de uma vez", async () => {
    await go("#/treino");
    await page.getByRole("link", { name: "Criar ficha" }).click();
    const nova = dialog("Nova ficha");
    await nova.getByLabel("Nome da ficha").fill("ABC");
    await nova.getByRole("button", { name: "Criar ficha" }).click();
    await page.getByRole("heading", { name: "ABC" }).waitFor();
    assert.ok(await page.getByText("Ficha ativa", { exact: true }).isVisible());

    await page.getByRole("button", { name: "Adicionar dia" }).click();
    const dia = dialog("Novo dia");
    await dia.getByLabel("Nome do dia").fill("A — Peito");
    await dia.getByRole("button", { name: "seg" }).click();
    await dia.getByRole("button", { name: "qui" }).click();
    await dia.getByLabel("Duração estimada (opcional)").fill("60");
    await dia.getByRole("button", { name: "Criar dia" }).click();
    await page.getByRole("heading", { name: "A — Peito" }).waitFor();
    assert.ok(await page.getByText("Seg e qui, 0 exercícios, cerca de 60 min").isVisible());

    await page.getByRole("button", { name: "Adicionar exercícios" }).click();
    const picker = dialog("Adicionar a A — Peito");
    await picker.getByRole("button", { name: "Ajuda de Prancha na escada", exact: true }).click();
    await dialog("Prancha na escada").getByRole("button", { name: "Selecionar" }).click();
    await picker.getByRole("list", { name: "Favoritos" }).getByRole("button", { name: /^Supino caseiro/ }).click();
    await picker.getByRole("list", { name: "Todos" }).getByRole("button", { name: /^Rosca com galão/ }).click();
    await picker.getByRole("button", { name: "Adicionar (3)" }).click();
    await picker.waitFor({ state: "hidden" });
    await expectRows(["Prancha na escada", "Supino caseiro", "Rosca com galão"]);
    assert.deepEqual(await page.locator(".glist__detail").allInnerTexts(), ["3 séries, 2 min", "3 × 10, 2 min", "3 × 10, 2 min"], "padrões: 3 séries, 10 repetições, 2 min; por tempo, sem meta inventada");
  });

  test("configurar: faixa, séries, descanso, passo e carga planejada decimais; erros explicados", async () => {
    await page.getByRole("button", { name: /^Supino caseiro/ }).click();
    const cfg = dialog("Supino caseiro");
    await cfg.getByText("Faixa", { exact: true }).click();
    await cfg.getByLabel("Mínimo").fill("12");
    await cfg.getByLabel("Máximo").fill("8");
    await cfg.getByRole("button", { name: "Salvar" }).click();
    assert.ok(await cfg.getByText("O mínimo não pode passar do máximo.").isVisible());
    await cfg.getByLabel("Mínimo").fill("8");
    await cfg.getByLabel("Máximo").fill("12");
    await cfg.getByRole("button", { name: "Aumentar séries" }).click();
    // Descanso mínimo de 2 min (docs/treino-descanso.md): 90 s é recusado; os atalhos vão de 2 a 4 min.
    assert.deepEqual(await cfg.getByRole("group", { name: "Atalhos de descanso" }).getByRole("button").allInnerTexts(), ["2 min", "2 min 30 s", "3 min", "4 min"]);
    await cfg.getByLabel("Descanso entre séries (segundos)").fill("90");
    await cfg.getByLabel("Carga planejada (opcional)").fill("42,5");
    await cfg.getByText("Outro", { exact: true }).click();
    await cfg.getByLabel("Passo personalizado").fill("1,255");
    await cfg.getByRole("button", { name: "Salvar" }).click();
    assert.ok(await cfg.getByText("Use no máximo 2 casas decimais.").isVisible());
    await cfg.getByLabel("Passo personalizado").fill("1,25");
    await cfg.getByRole("button", { name: "Salvar" }).click();
    await cfg.getByText("O descanso vai de 2 a 30 minutos (120 a 1800 segundos).").waitFor();
    await cfg.getByRole("button", { name: "2 min 30 s", exact: true }).click();
    await cfg.getByRole("button", { name: "Salvar" }).click();
    await cfg.waitFor({ state: "hidden" });
    assert.equal(await text(page.locator(".glist__row").nth(1).locator(".glist__detail")), "4 × 8–12, 2 min 30 s, 42,5 kg");
    await page.getByRole("button", { name: /^Supino caseiro/ }).click();
    assert.equal(await cfg.getByLabel("Passo personalizado").inputValue(), "1,25", "decimal preservado");
    assert.equal(await cfg.getByLabel("Carga planejada (opcional)").inputValue(), "42,5");
    await cfg.getByRole("button", { name: "Cancelar" }).click();
  });

  test("métodos: isometria passa o registro para segundos; unilateral; séries uma a uma com aquecimento", async () => {
    await page.getByRole("button", { name: /^Prancha na escada/ }).click();
    const p = dialog("Prancha na escada");
    await p.getByRole("button", { name: "Isometria" }).click();
    assert.ok(await p.getByText("Cada série registra segundos; carga extra é opcional.").isVisible());
    await p.getByText("Fixa", { exact: true }).click();
    await p.getByLabel("Segundos", { exact: true }).fill("45");
    await p.getByRole("button", { name: "Salvar" }).click();
    await p.waitFor({ state: "hidden" });
    assert.equal(await text(page.locator(".glist__row").nth(0).locator(".glist__detail")), "3 × 45 s, 2 min, Isometria");

    await page.getByRole("button", { name: /^Rosca com galão/ }).click();
    const r = dialog("Rosca com galão");
    await r.getByRole("button", { name: "Unilateral" }).click();
    await r.getByLabel("Ajustar séries uma a uma").check();
    await r.getByLabel("Aquecimento").first().check();
    await r.getByLabel("Meta mínima da série 1").fill("15");
    await r.getByLabel("Meta máxima da série 1").fill("15");
    await r.getByRole("button", { name: "Salvar" }).click();
    await r.waitFor({ state: "hidden" });
    assert.equal(await text(page.locator(".glist__row").nth(2).locator(".glist__detail")), "2 × 10 (+ 1 aquecimento), 2 min, Unilateral");
  });

  test("reordenar exercícios e dias; editar, duplicar e excluir dia", async () => {
    await page.getByRole("button", { name: "Descer Prancha na escada" }).click();
    await expectRows(["Supino caseiro", "Prancha na escada", "Rosca com galão"]);
    await page.getByRole("button", { name: "Descer Prancha na escada" }).click();
    await expectRows(["Supino caseiro", "Rosca com galão", "Prancha na escada"]);
    assert.ok(await page.getByRole("button", { name: "Descer Prancha na escada" }).isDisabled(), "na ponta, o botão fica desativado");

    await page.getByRole("button", { name: "Duplicar dia" }).click();
    await page.getByText("Dia duplicado.").waitFor();
    await page.getByRole("link", { name: "ABC" }).click();
    await expectRows(["A — Peito", "A — Peito (cópia)"]);
    await page.getByRole("button", { name: "Subir A — Peito (cópia)" }).click();
    await expectRows(["A — Peito (cópia)", "A — Peito"]);

    await page.getByRole("link", { name: /^A — Peito \(cópia\)/ }).click();
    await page.getByRole("button", { name: "Editar dia" }).click();
    const edit = dialog("Editar dia");
    await edit.getByLabel("Nome do dia").fill("B — Costas");
    await edit.getByRole("button", { name: "seg" }).click();
    await edit.getByRole("button", { name: "qui" }).click();
    await edit.getByRole("button", { name: "ter" }).click();
    await edit.getByRole("button", { name: "Salvar" }).click();
    await page.getByRole("heading", { name: "B — Costas" }).waitFor();
    assert.equal(await page.locator(".glist__row").count(), 3, "a cópia tem os mesmos exercícios");
    await page.getByRole("button", { name: /^Supino caseiro/ }).click();
    await dialog("Supino caseiro").getByRole("button", { name: "Tirar do dia" }).click();
    await page.getByRole("dialog", { name: 'Tirar "Supino caseiro" deste dia?' }).getByRole("button", { name: "Tirar do dia" }).click();
    await dialog("Supino caseiro").waitFor({ state: "hidden" });
    await expectRows(["Rosca com galão", "Prancha na escada"]);
    await page.getByRole("link", { name: "ABC" }).click();
  });

  test("semana mostra o planejado para hoje (terça) e a ficha ativa", async () => {
    await go("#/treino");
    const card = page.getByRole("region", { name: "Treino de hoje" });
    assert.match(await text(card), /^Planejado para hoje B — Costas 2 exercícios, cerca de 60 min Iniciar B — Costas Ficha ativa: ABC$/);
    assert.ok(await card.getByRole("button", { name: "Iniciar B — Costas" }).isVisible(), "o treino planejado começa direto do cartão");
  });

  test("duplicar, arquivar (deixa de ser ativa), restaurar e excluir fichas", async () => {
    await go("#/treino/fichas");
    await page.getByRole("link", { name: /^ABC/ }).click();
    const id = await fichaId();
    await page.getByRole("button", { name: "Duplicar ficha" }).click();
    await page.getByText("Ficha duplicada.").waitFor();
    await page.getByRole("link", { name: "Todas as fichas" }).click();
    await expectRows(["ABC", "ABC (cópia)"]);
    await page.getByRole("link", { name: /^ABC \(cópia\)/ }).click();
    await page.getByRole("button", { name: "Usar como ficha ativa" }).click();
    await page.getByText("Ficha ativa", { exact: true }).waitFor();
    await page.getByRole("button", { name: "Arquivar" }).click();
    await page.getByText("Ficha arquivada: não aparece na lista principal nem pode ser a ativa.").waitFor();
    await page.getByRole("link", { name: "Todas as fichas" }).click();
    await expectRows(["ABC"]);
    await go("#/treino");
    assert.ok(await page.getByRole("heading", { name: "Nenhuma ficha ativa" }).isVisible(), "arquivar a ativa tira a ficha ativa");
    await go("#/treino/fichas");
    await page.getByRole("button", { name: "Arquivadas (1)" }).click();
    await page.getByRole("link", { name: /^ABC \(cópia\)/ }).click();
    await page.getByRole("button", { name: "Excluir ficha" }).click();
    await page.getByRole("dialog", { name: 'Excluir "ABC (cópia)"?' }).getByRole("button", { name: "Excluir ficha" }).click();
    await page.getByRole("button", { name: "Nova ficha" }).waitFor();
    await expectRows(["ABC"]);
    await go(`#/treino/fichas?ficha=${id}`);
    await page.getByRole("button", { name: "Usar como ficha ativa" }).click();
    await page.getByText("Ficha ativa", { exact: true }).waitFor();
  });

  test("exercício em uso não pode ser excluído; recentes aparecem na biblioteca", async () => {
    await go("#/treino/exercicios");
    assert.deepEqual(await page.locator(".tlist__title").allInnerTexts(), ["Favoritos", "Recentes", "Todos"]);
    assert.deepEqual(await rows(page.getByRole("list", { name: "Recentes" })).allInnerTexts(), ["Prancha na escada", "Rosca com galão", "Supino caseiro"]);
    await page.getByRole("list", { name: "Todos" }).getByRole("button", { name: /^Prancha na escada/ }).click();
    await dialog("Prancha na escada").getByRole("button", { name: "Excluir" }).click();
    const blocked = dialog("Este exercício está em uso");
    assert.match(await text(blocked), /ABC: A — Peito/);
    assert.match(await text(blocked), /ABC: B — Costas/);
    await blocked.getByRole("button", { name: "Entendi" }).click();
    await dialog("Prancha na escada").getByRole("button", { name: "Fechar" }).click();
    await page.getByRole("list", { name: "Todos" }).getByRole("button", { name: /^Barra na porta pronada/ }).click();
    await dialog("Barra na porta pronada").getByRole("button", { name: "Excluir" }).click();
    await page.getByRole("dialog", { name: 'Excluir "Barra na porta pronada"?' }).getByRole("button", { name: "Excluir exercício" }).click();
    await dialog("Barra na porta pronada").waitFor({ state: "hidden" });
    assert.equal(await page.getByRole("list", { name: "Todos" }).getByText("Barra na porta pronada").count(), 0);
  });

  test("ajustes do treino: passo 2,5 kg e padrões ao adicionar; tudo continua depois de recarregar", async () => {
    await page.goto(`${server.url}/#/ajustes`);
    await page.waitForSelector('[data-route="ajustes"]');
    await page.getByText("2,5 kg", { exact: true }).click();
    await page.getByLabel("Séries", { exact: true }).fill("5");
    await page.getByRole("button", { name: "Salvar preferências do treino" }).click();
    await page.getByText("Preferências do treino salvas.").waitFor();
    await page.reload();
    await page.waitForSelector('[data-route="ajustes"]');
    assert.ok(await page.getByRole("radio", { name: "2,5 kg" }).isChecked());
    assert.equal(await page.getByLabel("Séries", { exact: true }).inputValue(), "5");

    await go("#/treino/fichas");
    await page.getByRole("link", { name: /^ABC/ }).click();
    await expectRows(["B — Costas", "A — Peito"]);
    await page.getByRole("link", { name: /^A — Peito/ }).click();
    await page.getByRole("heading", { name: "A — Peito" }).waitFor();
    assert.deepEqual(await page.locator(".glist__detail").allInnerTexts(), ["4 × 8–12, 2 min 30 s, 42,5 kg", "2 × 10 (+ 1 aquecimento), 2 min, Unilateral", "3 × 45 s, 2 min, Isometria"]);
    await page.getByRole("button", { name: /^Supino caseiro/ }).click();
    // A folha monta o formulário logo depois de abrir: espera o texto em vez de ler na hora.
    await dialog("Supino caseiro").getByText(/Padrão: 2,5 kg \(Ajustes\)/).waitFor();
    await dialog("Supino caseiro").getByRole("button", { name: "Cancelar" }).click();
  });

  test("a última configuração de um exercício vira o padrão ao adicioná-lo de novo", async () => {
    await page.getByRole("link", { name: "ABC" }).click();
    await page.getByRole("link", { name: /^B — Costas/ }).click();
    await page.getByRole("button", { name: "Adicionar exercícios" }).click();
    const picker = dialog("Adicionar a B — Costas");
    await picker.getByLabel("Buscar exercício").fill("caseiro");
    await picker.getByRole("button", { name: /^Supino caseiro/ }).click();
    await picker.getByRole("button", { name: "Adicionar (1)" }).click();
    await picker.waitFor({ state: "hidden" });
    assert.equal(await text(page.locator(".glist__row").last().locator(".glist__detail")), "4 × 8–12, 2 min 30 s, 42,5 kg");
  });

  test("adicionar um exercício da biblioteca a um dia da ficha", async () => {
    await page.getByRole("button", { name: "Adicionar exercícios" }).click();
    const picker = dialog("Adicionar a B — Costas");
    await picker.getByLabel("Buscar exercício").fill("puxada frontal");
    await picker.getByRole("button", { name: /^Puxada frontal aberta/ }).click();
    await picker.getByRole("button", { name: "Adicionar (1)" }).click();
    await picker.waitFor({ state: "hidden" });
    assert.equal(await text(page.locator(".glist__row").last().locator(".glist__title")), "Puxada frontal aberta");
    assert.equal(await text(page.locator(".glist__row").last().locator(".glist__detail")), "5 × 10, 2 min", "padrões dos Ajustes (5 séries)");
    await page.reload();
    await page.waitForSelector('[data-route="treino"] .training__section');
    assert.equal(await text(page.locator(".glist__row").last().locator(".glist__title")), "Puxada frontal aberta", "continua depois de recarregar");
  });
});

describe("Celular e desktop", () => {
  test("telas do Treino sem transbordo, com alvos de toque e texto legíveis em 360, 390, 430, 768 e 1280 px", async () => {
    await go("#/treino/fichas");
    await page.getByRole("link", { name: /^ABC/ }).click();
    const ficha = `#/treino/fichas?ficha=${await fichaId()}`;
    await page.getByRole("link", { name: /^A — Peito/ }).click();
    const dia = await page.evaluate(() => location.hash);
    for (const width of [360, 390, 430, 768, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      for (const hash of ["#/treino", "#/treino/fichas", ficha, dia, "#/treino/exercicios"]) {
        await go(hash);
        const a = await auditLayout(page);
        assert.ok(a.overflowX <= 0, `${hash} @${width}: transborda ${a.overflowX}px`);
        assert.ok(a.minFont.size >= 13, `${hash} @${width}: texto de ${a.minFont.size}px ("${a.minFont.text}")`);
        assert.deepEqual(a.smallTargets, [], `${hash} @${width}`);
      }
    }
    await page.setViewportSize({ width: 360, height: 740 });
    await go(dia);
    await page.getByRole("button", { name: /^Rosca com galão/ }).click();
    const sheet = dialog("Rosca com galão");
    const box = await sheet.boundingBox();
    assert.ok(box && box.width <= 360, "a folha cabe na largura");
    const scroll = await sheet.evaluate((el) => ({ sw: el.scrollWidth, cw: el.clientWidth }));
    assert.ok(scroll.sw <= scroll.cw, "nada transborda na configuração (séries uma a uma)");
    const targets = await sheet.evaluate((el) =>
      Array.from(el.querySelectorAll<HTMLElement>("button, input:not(.segmented__input):not([type=checkbox])"))
        .filter((b) => b.getClientRects().length > 0 && b.getBoundingClientRect().height < 40)
        .map((b) => b.textContent ?? b.getAttribute("aria-label")),
    );
    assert.deepEqual(targets, [], "alvos de toque na folha");
    await sheet.getByRole("button", { name: "Cancelar" }).click();
    await page.setViewportSize(MOBILE.viewport!);
  });

  test("nenhum erro de JavaScript", () => {
    assert.deepEqual(errors, []);
  });
});
