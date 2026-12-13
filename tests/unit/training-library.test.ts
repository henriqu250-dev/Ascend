// Treino (Etapa B): catálogo, busca, filtros, favoritos, recentes, ajuda, mídia e textos curtos.
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { browseCatalog, buildCatalog, helpContent, LIBRARY_ADAPTATION, mediaProblem, MISSING_CUSTOM, MISSING_IN_SOURCE, relatedEntries, searchCatalog, RECENTS_MAX } from "../../src/domain/training/library.ts";
import { describeConfig, restLabel, weekdaysShort } from "../../src/domain/training/format.ts";
import { fixedTarget, uniformSets } from "../../src/domain/training/program.ts";
import type { ExerciseMedia, ExercisePrefs, LibraryDetail, LibraryExercise, LibraryHelp } from "../../src/domain/training/types.ts";
import { barraFixa, config, customs, prancha, rosca, supino, T0 } from "./fixtures/training.ts";

/** Entrada de biblioteca só para teste (a biblioteca real é conferida em exercise-library-data.test.ts). */
function lib(id: string, name: string, sourceName: string, over: Partial<LibraryExercise> = {}): LibraryExercise {
  return {
    id: `lib:${id}`,
    name,
    nameEn: sourceName,
    altNames: [],
    sourceName,
    group: "quadriceps",
    secondary: [],
    equipment: "maquina",
    measure: "carga-reps",
    muscles: { primary: ["quadriceps"], secondary: [] },
    accessories: [],
    category: "forca",
    mechanic: "composto",
    pattern: "agachamento",
    execution: "bilateral",
    loadMode: "total",
    level: null,
    family: null,
    credits: ["Free Exercise DB (Unlicense)"],
    media: [],
    retired: false,
    replacedBy: null,
    ...over,
  };
}

const FEDB = { name: "Free Exercise DB", url: "https://github.com/yuhonas/free-exercise-db", license: "Unlicense", author: null };
const emptyHelp: LibraryHelp = { start: [], movement: [], finish: [], tips: [], cautions: [], mistakes: [], original: [] };

const legPress = lib("leg-press", "Leg press", "Leg Press", {
  altNames: ["Leg press 45°"],
  secondary: ["gluteos", "posteriores"],
  muscles: { primary: ["quadriceps"], secondary: ["gluteo-maximo", "isquiotibiais"] },
  family: "leg-press",
});
const legPressDetail: LibraryDetail = {
  id: legPress.id,
  help: {
    start: [{ text: "Sente-se na máquina.", source: 0 }],
    movement: [
      { text: "Empurre a plataforma.", source: 1 },
      { text: "Volte devagar.", source: 2 },
    ],
    finish: [],
    tips: [],
    cautions: [],
    mistakes: [],
    original: ["Sit on the machine.", "Push the platform.", "Return slowly.", "Repeat."],
  },
  sources: [{ ...FEDB, record: "Leg_Press" }],
};
const extensora = lib("cadeira-extensora", "Cadeira extensora", "Leg Extensions", { nameEn: "Leg Extension", pattern: "extensao-joelho", mechanic: "isolado" });
const extensoraDetail: LibraryDetail = { id: extensora.id, help: { ...emptyHelp, tips: [{ text: "Dica.", source: 0 }], original: ["Tip."] }, sources: [{ ...FEDB, record: "Leg_Extensions" }] };
const legPressHack = lib("hack", "Hack", "Hack Squat", { family: "leg-press" });
const retired = lib("antigo", "Exercício antigo", "Old", { retired: true });

const prefs: ExercisePrefs[] = [
  { exerciseId: supino.id, favorite: true, lastUsedAt: null, useCount: 0, lastConfig: null },
  { exerciseId: prancha.id, favorite: false, lastUsedAt: "2026-12-01T10:00:00.000Z", useCount: 2, lastConfig: null },
  { exerciseId: rosca.id, favorite: false, lastUsedAt: "2026-11-30T10:00:00.000Z", useCount: 1, lastConfig: null },
];
const catalog = buildCatalog([legPress, extensora, legPressHack, retired], [...customs, { ...barraFixa, id: "own:apagado", name: "Apagado", searchKey: "apagado", deletedAt: T0.toISOString() }], prefs);
const names = (list: { name: string }[]) => list.map((e) => e.name);

describe("busca", () => {
  test("sem acentos, por palavras em qualquer ordem, nos nomes em português, populares e originais", () => {
    assert.deepEqual(names(searchCatalog(catalog.values(), "supíno")), ["Supino reto"]);
    assert.deepEqual(names(searchCatalog(catalog.values(), "reto sup")), ["Supino reto"]);
    assert.deepEqual(names(searchCatalog(catalog.values(), "extensions")), ["Cadeira extensora"], "nome original");
    assert.deepEqual(names(searchCatalog(catalog.values(), "45")), ["Leg press"], "nome popular");
    assert.deepEqual(names(searchCatalog(catalog.values(), "leg")), ["Leg press", "Cadeira extensora"]);
  });

  test("filtros de grupo e equipamento combinam com a busca; excluídos e retirados não aparecem", () => {
    assert.deepEqual(names(searchCatalog(catalog.values(), "", { group: "quadriceps", equipment: null })), ["Cadeira extensora", "Hack", "Leg press"]);
    assert.deepEqual(names(searchCatalog(catalog.values(), "leg", { group: "quadriceps", equipment: "maquina" })), ["Leg press", "Cadeira extensora"]);
    assert.deepEqual(names(searchCatalog(catalog.values(), "", { group: null, equipment: "halteres" })), ["Crucifixo", "Rosca alternada"]);
    assert.deepEqual(searchCatalog(catalog.values(), "antigo"), []);
    assert.deepEqual(searchCatalog(catalog.values(), "apagado"), []);
    assert.ok(catalog.get("own:apagado")?.hidden, "continua resolvível para o histórico");
  });

  test("favoritos e recentes sobem na busca", () => {
    const c = buildCatalog([], customs, [{ exerciseId: crucifixoId(), favorite: true, lastUsedAt: null, useCount: 0, lastConfig: null }]);
    assert.deepEqual(names(searchCatalog(c.values(), "c")), ["Crucifixo"]);
    const both = buildCatalog([], [...customs, { ...supino, id: "own:s2", name: "Supino inclinado", searchKey: "supino inclinado" }], [{ exerciseId: "own:s2", favorite: true, lastUsedAt: null, useCount: 0, lastConfig: null }]);
    assert.deepEqual(names(searchCatalog(both.values(), "supino")), ["Supino inclinado", "Supino reto"]);
  });
});

function crucifixoId() {
  return customs.find((c) => c.name === "Crucifixo")!.id;
}

describe("organização", () => {
  test("sem busca: favoritos, recentes (pela última vez usado, até 10) e todos em ordem alfabética", () => {
    const s = browseCatalog(catalog.values());
    assert.deepEqual(names(s.favorites), ["Supino reto"]);
    assert.deepEqual(names(s.recents), ["Prancha", "Rosca alternada"]);
    assert.deepEqual(names(s.all), ["Barra fixa", "Cadeira extensora", "Crucifixo", "Hack", "Leg press", "Prancha", "Rosca alternada", "Supino reto"]);
    const many = buildCatalog(
      [],
      Array.from({ length: 12 }, (_, i) => ({ ...supino, id: `own:x${i}`, name: `Ex ${String(i).padStart(2, "0")}`, searchKey: `ex ${i}` })),
      Array.from({ length: 12 }, (_, i) => ({ exerciseId: `own:x${i}`, favorite: false, lastUsedAt: new Date(T0.getTime() + i * 60_000).toISOString(), useCount: 1, lastConfig: null })),
    );
    const recents = browseCatalog(many.values()).recents;
    assert.equal(recents.length, RECENTS_MAX);
    assert.equal(recents[0]!.name, "Ex 11");
  });
});

describe("página de ajuda", () => {
  test("biblioteca: só o que a fonte tem, ausências no lugar, original frase a frase com a tradução", () => {
    const h = helpContent(catalog.get(legPress.id)!, legPressDetail);
    assert.equal(h.pending, false);
    assert.deepEqual(
      h.execution.map((x) => [x.label, x.lines]),
      [
        ["Posição inicial", ["Sente-se na máquina."]],
        ["Movimento", ["Empurre a plataforma.", "Volte devagar."]],
        ["Finalização", null],
      ],
    );
    assert.equal(h.guidanceMissing, "Dicas, cuidados e erros comuns não estão cadastrados na fonte.", "uma linha só quando todas as orientações faltam");
    assert.deepEqual(h.guidance, []);
    assert.deepEqual(h.muscles, { primary: "Quadríceps", secondary: "Glúteo máximo, Isquiotibiais" }, "músculos detalhados, não só o grupo");
    assert.deepEqual(h.original, [
      { source: "Sit on the machine.", translation: "Sente-se na máquina." },
      { source: "Push the platform.", translation: "Empurre a plataforma." },
      { source: "Return slowly.", translation: "Volte devagar." },
      { source: "Repeat.", translation: null },
    ]);
    assert.deepEqual(h.source, { text: "Free Exercise DB. Nome original: Leg Press.", license: "Unlicense", url: FEDB.url, adaptation: LIBRARY_ADAPTATION });
    const e = helpContent(catalog.get(extensora.id)!, extensoraDetail);
    assert.equal(e.guidanceMissing, null);
    assert.deepEqual(e.guidance.map((g) => [g.label, g.lines]), [["Dicas", ["Dica."]], ["Cuidados", null], ["Erros comuns", null]]);
    assert.equal(e.muscles.secondary, MISSING_IN_SOURCE);
  });

  test("biblioteca: identificação completa (nome internacional, padrão, categoria, execução, equipamento com acessórios)", () => {
    const supinoLib = lib("supino-reto-barra", "Supino reto com barra", "Barbell Bench Press - Medium Grip", {
      nameEn: "Barbell Bench Press",
      altNames: ["Supino reto"],
      group: "peito",
      equipment: "barra",
      accessories: ["banco"],
      pattern: "empurrar-horizontal",
      level: "iniciante",
    });
    const h = helpContent(buildCatalog([supinoLib], [], []).get(supinoLib.id)!);
    assert.deepEqual(h.identity, [
      { label: "Também chamado de", value: "Supino reto" },
      { label: "Nome internacional", value: "Barbell Bench Press" },
      { label: "Grupo principal", value: "Peito" },
      { label: "Padrão de movimento", value: "Empurrar na horizontal" },
      { label: "Categoria", value: "Força, composto" },
      { label: "Execução", value: "Bilateral" },
      { label: "Equipamento", value: "Barra e banco" },
      { label: "Registro", value: "Carga e repetições" },
      { label: "Nível (segundo a fonte)", value: "Iniciante" },
    ]);
  });

  test("biblioteca sem as instruções carregadas: identificação e músculos na hora, instruções pendentes", () => {
    const h = helpContent(catalog.get(legPress.id)!);
    assert.equal(h.pending, true);
    assert.deepEqual(h.execution, []);
    assert.deepEqual(h.original, []);
    assert.equal(h.muscles.primary, "Quadríceps");
    assert.equal(h.source.text, "Free Exercise DB (Unlicense). Nome original: Leg Press.");
  });

  test("personalizado: só os campos preenchidos; o resto aparece como não informado", () => {
    const h = helpContent(catalog.get(supino.id)!);
    assert.deepEqual(h.execution, [{ label: "Instruções", lines: null }]);
    assert.equal(h.muscles.secondary, MISSING_CUSTOM);
    assert.equal(h.notes, null);
    assert.equal(h.source.text, "Exercício cadastrado por você.");
    assert.deepEqual(h.identity.map((i) => i.label), ["Grupo principal", "Equipamento", "Registro"]);
  });

  test("variações relacionadas pela família da curadoria, sem o próprio e sem retirados", () => {
    assert.deepEqual(names(relatedEntries(catalog.values(), catalog.get(legPress.id)!)), ["Hack"]);
    assert.deepEqual(relatedEntries(catalog.values(), catalog.get(supino.id)!), []);
  });
});

describe("demonstrações visuais (estrutura pronta)", () => {
  const ok: ExerciseMedia = {
    kind: "imagem",
    files: ["exercicios/midia/leg-press/inicio.webp"],
    alt: "Pessoa sentada no leg press",
    credit: { author: "Autor", source: "Fonte", url: "https://exemplo.org/foto", license: "CC-BY-4.0" },
    reviewed: false,
  };
  test("aceita só arquivo local com licença da lista e crédito completo", () => {
    assert.equal(mediaProblem(ok), null);
    assert.match(mediaProblem({ ...ok, credit: { ...ok.credit, license: "" } }) ?? "", /licença de mídia não aceita/);
    assert.match(mediaProblem({ ...ok, credit: { ...ok.credit, license: "Todos os direitos reservados" } }) ?? "", /não aceita/);
    assert.match(mediaProblem({ ...ok, credit: { ...ok.credit, author: " " } }) ?? "", /crédito/);
    assert.match(mediaProblem({ ...ok, files: ["https://exemplo.org/a.png"] }) ?? "", /local/);
    assert.match(mediaProblem({ ...ok, alt: "" }) ?? "", /leitor de tela/);
    assert.match(mediaProblem({ ...ok, files: [] }) ?? "", /sem arquivo/);
  });
});

describe("textos curtos", () => {
  test("configuração, descanso e dias da semana", () => {
    assert.equal(restLabel(0), "Sem descanso");
    assert.equal(restLabel(45), "45 s");
    assert.equal(restLabel(90), "1 min 30 s");
    assert.equal(restLabel(120), "2 min");
    assert.equal(describeConfig(config("carga-reps", "normal", 4, [8, 12], 90)), "4 × 8–12, 1 min 30 s");
    assert.equal(describeConfig(config("carga-reps", "normal", 3, [10, 10], 60, 42.5)), "3 × 10, 1 min, 42,5 kg");
    assert.equal(describeConfig(config("tempo", "isometria", 3, [30, 45], 45)), "3 × 30–45 s, 45 s, Isometria");
    assert.equal(describeConfig(config("tempo", "normal", 2, null, 60)), "2 séries, 1 min");
    const mixed = { ...config("carga-reps", "unilateral", 3, [10, 10], 60), sets: [{ warmup: true, technique: null, target: fixedTarget(15), load: null }, ...uniformSets(3, fixedTarget(10))] };
    assert.equal(describeConfig(mixed), "3 × 10 (+ 1 aquecimento), 1 min, Unilateral");
    assert.equal(weekdaysShort([4, 1], 1), "Seg e qui");
    assert.equal(weekdaysShort([0, 3, 5], 1), "Qua, sex e dom");
    assert.equal(weekdaysShort([0, 1, 2, 3, 4, 5, 6], 0), "Todos os dias");
    assert.equal(weekdaysShort([], 1), null);
  });
});
