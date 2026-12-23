import { test } from "node:test";
import assert from "node:assert/strict";
import { areaFor, documentTitle, gameHref, hrefFor, nutritionHref, parseHash, parseLocation, tabFor, TAB_ROUTES, trainingHref } from "../../src/app/router.ts";
import { nextStep } from "../../src/features/home/nextStep.ts";
import { formatTime } from "../../src/domain/time/dates.ts";

test("rotas: hash vazio abre o Início; rotas conhecidas e desconhecidas", () => {
  for (const h of ["", "#", "#/", "#/inicio", "#/inicio/"]) assert.equal(parseHash(h), "inicio", h);
  assert.equal(parseHash("#/treino"), "treino");
  assert.equal(parseHash("#/ajustes?x=1"), "ajustes");
  assert.equal(parseHash("#/qualquer-coisa"), "nao-encontrado");
  assert.equal(parseHash("#/TREINO"), "nao-encontrado");
});

test("cinco abas na ordem aprovada (o Jogo por último, 15/12/2026), cada uma com endereço próprio", () => {
  assert.deepEqual([...TAB_ROUTES], ["inicio", "alimentacao", "treino", "rotina", "jogo"]);
  for (const r of TAB_ROUTES) {
    assert.equal(parseHash(hrefFor(r)), r);
    assert.equal(tabFor(r), r);
  }
  assert.equal(tabFor("ajustes"), null);
  assert.equal(tabFor("nao-encontrado"), null);
});

test("título da janela por rota", () => {
  assert.equal(documentTitle("inicio"), "ASCEND");
  assert.equal(documentTitle("alimentacao"), "Alimentação — ASCEND");
});

test("próximo passo: nome, primeira refeição, primeiro backup, depois nada", () => {
  assert.equal(nextStep({ displayName: "", hasPlan: false, hasExported: false })?.id, "name");
  assert.equal(nextStep({ displayName: "  ", hasPlan: true, hasExported: true })?.id, "name");
  assert.equal(nextStep({ displayName: "Ana", hasPlan: false, hasExported: true })?.id, "meal");
  assert.equal(nextStep({ displayName: "Ana", hasPlan: true, hasExported: false })?.id, "backup");
  assert.equal(nextStep({ displayName: "Ana", hasPlan: true, hasExported: true }), null);
});

test("cada aba com a sua área (o Jogo é neutro); endereços antigos da Jornada levam ao Início", () => {
  assert.deepEqual(parseLocation("#/jornada"), { route: "inicio", section: null, params: {} });
  assert.equal(parseHash("#/jornada/personagem"), "inicio");
  assert.deepEqual(
    (["inicio", "alimentacao", "treino", "rotina", "jogo", "ajustes", "nao-encontrado"] as const).map(areaFor),
    ["neutra", "alimentacao", "treino", "rotina", "neutra", "neutra", "neutra"],
  );
});

test("sub-rotas do Jogo: onda de hoje, Equipamento, Casa e Lojinha", () => {
  assert.deepEqual(parseLocation("#/jogo"), { route: "jogo", section: "onda", params: {} });
  assert.equal(parseLocation("#/jogo/equipamento").section, "equipamento");
  assert.equal(parseLocation("#/jogo/casa").section, "casa");
  assert.equal(parseLocation("#/jogo/loja").section, "loja");
  assert.equal(parseLocation("#/jogo/inventario").section, "inventario");
  assert.equal(parseLocation("#/jogo/moedas").section, "moedas");
  assert.equal(parseLocation("#/jogo/evolucao").section, "evolucao");
  assert.equal(parseLocation("#/jogo/mapa").route, "nao-encontrado");
  assert.equal(parseLocation("#/jogo/casa/extra").route, "nao-encontrado");
  assert.equal(gameHref("onda"), "#/jogo");
  assert.equal(gameHref("equipamento"), "#/jogo/equipamento");
  assert.equal(gameHref("casa"), "#/jogo/casa");
  assert.equal(gameHref("loja"), "#/jogo/loja");
  assert.equal(documentTitle("jogo"), "Jogo — ASCEND");
});

test("hora curta no fuso local", () => {
  assert.equal(formatTime(new Date("2026-12-02T00:05:00Z"), "America/Sao_Paulo"), "21:05");
});

test("sub-rotas da Alimentação e parâmetros", () => {
  assert.deepEqual(parseLocation("#/alimentacao"), { route: "alimentacao", section: "dia", params: {} });
  assert.deepEqual(parseLocation("#/alimentacao?dia=2026-12-01"), { route: "alimentacao", section: "dia", params: { dia: "2026-12-01" } });
  assert.deepEqual(parseLocation("#/alimentacao/dietas?nova=1"), { route: "alimentacao", section: "dietas", params: { nova: "1" } });
  assert.deepEqual(parseLocation("#/alimentacao/plano?nova=1"), { route: "alimentacao", section: "dietas", params: { nova: "1" } }, "endereço antigo continua funcionando");
  assert.equal(parseLocation("#/alimentacao/inexistente").route, "nao-encontrado");
  assert.equal(parseLocation("#/alimentacao/plano/extra").route, "nao-encontrado");
  assert.equal(parseLocation("#/treino/plano").route, "nao-encontrado");
  assert.equal(parseHash("#/alimentacao/historico"), "alimentacao");
  assert.equal(nutritionHref(), "#/alimentacao");
  assert.equal(nutritionHref("dia", { dia: "2026-12-01" }), "#/alimentacao?dia=2026-12-01");
  assert.equal(nutritionHref("alimentos"), "#/alimentacao/alimentos");
  assert.equal(nutritionHref("dietas", { nova: undefined }), "#/alimentacao/dietas");
});

test("sub-rotas do Treino (esqueleto da Fase 2) sem afetar as da Alimentação", () => {
  assert.deepEqual(parseLocation("#/treino"), { route: "treino", section: "semana", params: {} });
  assert.deepEqual(parseLocation("#/treino/fichas?ficha=f1"), { route: "treino", section: "fichas", params: { ficha: "f1" } });
  for (const section of ["historico", "exercicios", "sessao"]) assert.equal(parseLocation(`#/treino/${section}`).section, section);
  assert.equal(parseLocation("#/treino/dietas").route, "nao-encontrado", "seções da Alimentação não valem no Treino");
  assert.equal(parseLocation("#/treino/fichas/extra").route, "nao-encontrado");
  assert.equal(parseLocation("#/alimentacao/fichas").route, "nao-encontrado");
  assert.equal(tabFor(parseLocation("#/treino/sessao").route), "treino");
  assert.equal(trainingHref(), "#/treino");
  assert.equal(trainingHref("fichas", { ficha: "f1" }), "#/treino/fichas?ficha=f1");
  assert.equal(hrefFor("treino"), "#/treino");
});
