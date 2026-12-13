// Biblioteca de exercícios real (T1): tamanho, unicidade, campos obrigatórios, frases com origem,
// buscas exigidas no escopo, limite do índice e carregamento das instruções.
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import { libraryById, libraryExercises, LIBRARY_DETAILS_FILE, LIBRARY_VERSION, loadLibraryDetails, parseDetailsFile, resetLibraryDetailsCache } from "../../src/data/exercises/library.ts";
import { LIBRARY_INDEX_ROWS } from "../../src/data/exercises/libraryIndex.ts";
import { searchKeyOf } from "../../src/domain/nutrition/entries.ts";
import { buildCatalog, helpContent, searchCatalog } from "../../src/domain/training/library.ts";
import { MUSCLE_GROUP_OF } from "../../src/domain/training/taxonomy.ts";
import {
  EQUIPMENT,
  EXECUTIONS,
  EXERCISE_CATEGORIES,
  LEVELS,
  LOAD_MODES,
  MEASURES,
  MECHANICS,
  MOVEMENT_PATTERNS,
  MUSCLE_GROUPS,
  MUSCLES,
  type LibraryDetail,
} from "../../src/domain/training/types.ts";

const root = new URL("../../", import.meta.url);
const all = libraryExercises();
const detailsJson: unknown = JSON.parse(readFileSync(new URL(`public/${LIBRARY_DETAILS_FILE}`, root), "utf8"));
const details = parseDetailsFile(detailsJson);
const catalog = buildCatalog(all, [], []);
const search = (q: string) => searchCatalog(catalog.values(), q).map((e) => e.name);
const has = <T extends string>(list: readonly T[], v: unknown): boolean => (list as readonly unknown[]).includes(v);

describe("tamanho e cobertura", () => {
  // 300 é só o mínimo combinado para a T1. Todos os registros do índice (360 na versão 1, 361 na 2) são lidos e
  // percorridos, um a um, pelos testes de unicidade, campos obrigatórios e instruções abaixo.
  test("todos os registros do índice são lidos; o total passa do mínimo de 300; nenhum retirado nesta versão", () => {
    assert.equal(all.length, LIBRARY_INDEX_ROWS.length, "nenhum registro do índice fica de fora");
    assert.equal(new Set(all.map((e) => e.id)).size, LIBRARY_INDEX_ROWS.length);
    assert.ok(all.length >= 300, `${all.length} exercícios`);
    assert.equal(all.filter((e) => e.retired).length, 0);
  });

  test("todos os grupos musculares do app têm exercícios", () => {
    for (const g of MUSCLE_GROUPS) assert.ok(all.some((e) => e.group === g), g);
  });

  test("os cinco exercícios escolhidos para o protótipo 3D estão na biblioteca", () => {
    for (const id of ["lib:supino-reto-barra", "lib:agachamento-livre", "lib:elevacao-lateral-halteres", "lib:puxada-frontal-aberta", "lib:rosca-direta-barra"]) {
      assert.ok(libraryById().has(id), id);
    }
  });
});

describe("unicidade", () => {
  test("ids no formato lib:<slug>, sem repetição", () => {
    const ids = all.map((e) => e.id);
    assert.equal(new Set(ids).size, ids.length);
    for (const id of ids) assert.match(id, /^lib:[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  test("nenhum nome ou outro nome se repete entre exercícios (sem diferença de acento e maiúsculas)", () => {
    const owner = new Map<string, string>();
    for (const e of all) {
      const keys = new Set([e.name, ...e.altNames].map(searchKeyOf));
      assert.equal(keys.size, 1 + e.altNames.length, `${e.id}: nome ou outro nome repetido dentro do próprio exercício`);
      for (const k of keys) {
        const prev = owner.get(k);
        assert.equal(prev, undefined, `"${k}" está em ${prev} e em ${e.id}`);
        owner.set(k, e.id);
      }
    }
  });
});

describe("campos obrigatórios", () => {
  test("toda entrada tem fonte, licença, grupo, músculo principal, equipamento, padrão e registro válidos", () => {
    for (const e of all) {
      const where = e.id;
      assert.ok(e.name.trim() && e.nameEn.trim() && e.sourceName.trim(), `${where}: nomes`);
      assert.ok(e.credits.length > 0 && e.credits.every((c) => /\((Unlicense|CC BY-SA 4\.0)\)$/.test(c)), `${where}: crédito com licença`);
      assert.ok(e.muscles.primary.length > 0, `${where}: músculo principal`);
      for (const m of [...e.muscles.primary, ...e.muscles.secondary]) assert.ok(has(MUSCLES, m), `${where}: músculo ${m}`);
      assert.equal(e.group, MUSCLE_GROUP_OF[e.muscles.primary[0]!], `${where}: grupo derivado do primeiro músculo principal`);
      assert.ok(!e.muscles.secondary.some((m) => e.muscles.primary.includes(m)), `${where}: músculo principal repetido nos secundários`);
      assert.ok(has(EQUIPMENT, e.equipment) && e.accessories.every((a) => has(EQUIPMENT, a) && a !== e.equipment), `${where}: equipamento`);
      assert.ok(has(MOVEMENT_PATTERNS, e.pattern), `${where}: padrão`);
      assert.ok(has(MEASURES, e.measure), `${where}: registro`);
      assert.ok(has(EXERCISE_CATEGORIES, e.category) && has(MECHANICS, e.mechanic) && has(EXECUTIONS, e.execution) && has(LOAD_MODES, e.loadMode), `${where}: classificação`);
      assert.ok(e.level === null || has(LEVELS, e.level), `${where}: nível`);
    }
  });
});

describe("instruções", () => {
  test("todo exercício tem instruções no arquivo da versão, com fonte, licença e endereço do registro", () => {
    assert.equal(details.size, all.length);
    for (const e of all) {
      const d = details.get(e.id);
      assert.ok(d, `${e.id}: sem instruções`);
      const s = d.sources[0]!;
      assert.ok(s.name && s.record && /^https:\/\//.test(s.url), `${e.id}: fonte`);
      if (s.name === "wger") assert.equal(s.license, "CC BY-SA 4.0", `${e.id}: licença do wger`);
      else assert.equal(s.license, "Unlicense", `${e.id}: licença do Free Exercise DB`);
    }
  });

  test("nenhuma frase sem origem: cada tradução aponta uma frase do original, uma vez só", () => {
    let translated = 0;
    for (const [id, d] of details) {
      const h = d.help;
      assert.ok(h.original.length > 0, `${id}: original vazio`);
      const sentences = [...h.start, ...h.movement, ...h.finish, ...h.tips, ...h.cautions, ...h.mistakes];
      assert.ok(sentences.length > 0, `${id}: nenhuma frase traduzida`);
      const seen = new Set<number>();
      for (const s of sentences) {
        assert.ok(Number.isInteger(s.source) && s.source >= 0 && s.source < h.original.length, `${id}: frase sem origem válida (${s.source})`);
        assert.ok(!seen.has(s.source), `${id}: frase ${s.source} em duas seções`);
        seen.add(s.source);
        assert.ok(s.text.trim() === s.text && /[.!?:)]$/.test(s.text), `${id}: frase mal formada: "${s.text}"`);
      }
      translated += sentences.length;
    }
    assert.ok(translated > 3000, `${translated} frases traduzidas`);
  });

  test("a ajuda de um exercício real mostra execução, músculos detalhados e a fonte", () => {
    const entry = catalog.get("lib:supino-reto-barra")!;
    const h = helpContent(entry, details.get(entry.id)!);
    assert.equal(h.pending, false);
    assert.ok(h.execution.find((x) => x.label === "Movimento")?.lines?.length, "movimento traduzido");
    assert.equal(h.muscles.primary, "Peitoral médio");
    assert.match(h.source.text, /^Free Exercise DB\. Nome original: /);
    assert.equal(h.source.license, "Unlicense");
  });
});

describe("busca na biblioteca real", () => {
  test("encontra os termos exigidos no escopo", () => {
    assert.equal(search("supino reto")[0], "Supino reto com barra");
    assert.match(search("puxada")[0] ?? "", /^Puxada/);
    assert.equal(search("voador")[0], "Voador");
    assert.equal(search("stiff")[0], "Stiff com barra");
    assert.ok(search("pulldown").slice(0, 5).includes("Puxada frontal aberta"), "pulldown pelo outro nome e pelo nome internacional");
    assert.equal(search("rosca martelo")[0], "Rosca martelo");
  });

  test("sem acento, pelo nome internacional e pelo nome original", () => {
    assert.equal(search("triceps corda")[0], "Tríceps corda");
    assert.ok(search("bench press").includes("Supino reto com barra"));
    assert.ok(search("romanian").includes("Levantamento terra romeno"));
  });
});

describe("limites técnicos", () => {
  test("o índice embutido no app tem no máximo 150 KB", () => {
    const bytes = statSync(new URL("src/data/exercises/libraryIndex.ts", root)).size;
    assert.ok(bytes <= 150_000, `${bytes} bytes`);
  });

  test("instruções: carregadas uma vez, nova tentativa depois de falha, versão errada recusada", async () => {
    resetLibraryDetailsCache();
    let calls = 0;
    const failing = async () => {
      calls++;
      throw new Error("sem rede");
    };
    await assert.rejects(loadLibraryDetails(failing), /sem rede/);
    const ok = async () => {
      calls++;
      return detailsJson;
    };
    const first = await loadLibraryDetails(ok);
    const second = await loadLibraryDetails(ok);
    assert.equal(first, second, "mesmo resultado sem ler de novo");
    assert.equal(calls, 2);
    resetLibraryDetailsCache();
    await assert.rejects(loadLibraryDetails(async () => ({ version: 999, exercises: [] })), /versão 999/);
    resetLibraryDetailsCache();
    await assert.rejects(loadLibraryDetails(async () => ({ version: LIBRARY_VERSION, exercises: [{ id: 1 } as unknown as LibraryDetail] })), /registro inválido/);
    resetLibraryDetailsCache();
  });
});
