// Catálogo de exercícios (biblioteca + personalizados): busca sem acentos, filtros por grupo e
// equipamento, favoritos, recentes e o conteúdo da página de ajuda. Uma tela só, sem sistemas à parte.
import { searchKeyOf } from "../nutrition/entries.ts";
import { CATEGORY_LABELS, equipmentPhrase, EXECUTION_LABELS, LEVEL_LABELS, MECHANIC_LABELS, MUSCLE_LABELS, PATTERN_LABELS } from "./taxonomy.ts";
import {
  EQUIPMENT_LABELS,
  MEASURE_LABELS,
  MUSCLE_GROUP_LABELS,
  type CustomExercise,
  type Equipment,
  type ExerciseId,
  type ExerciseInfo,
  type ExerciseMedia,
  type ExercisePrefs,
  type LibraryDetail,
  type LibraryExercise,
  type LibrarySource,
  type Measure,
  type MuscleGroup,
} from "./types.ts";

export interface CatalogEntry extends ExerciseInfo {
  kind: "biblioteca" | "personalizado";
  altNames: string[];
  /** Nome original (só biblioteca). */
  sourceName: string | null;
  secondary: MuscleGroup[];
  favorite: boolean;
  lastUsedAt: string | null;
  useCount: number;
  /** Excluído (personalizado com histórico) ou retirado (biblioteca): fora das listas, mas resolvível. */
  hidden: boolean;
  /** Palavras pesquisáveis (sem acentos), de todos os nomes. */
  words: string[];
  library: LibraryExercise | null;
  custom: CustomExercise | null;
}

const wordsOf = (names: readonly string[]): string[] => [...new Set(names.flatMap((n) => searchKeyOf(n).split(" ").filter(Boolean)))];

export function buildCatalog(library: readonly LibraryExercise[], customs: readonly CustomExercise[], prefs: readonly ExercisePrefs[]): Map<ExerciseId, CatalogEntry> {
  const prefsById = new Map(prefs.map((p) => [p.exerciseId, p]));
  const out = new Map<ExerciseId, CatalogEntry>();
  const usage = (id: ExerciseId) => {
    const p = prefsById.get(id);
    return { favorite: p?.favorite ?? false, lastUsedAt: p?.lastUsedAt ?? null, useCount: p?.useCount ?? 0 };
  };
  for (const e of library) {
    out.set(e.id, {
      id: e.id,
      kind: "biblioteca",
      name: e.name,
      altNames: e.altNames,
      sourceName: e.sourceName,
      group: e.group,
      secondary: e.secondary,
      equipment: e.equipment,
      measure: e.measure,
      ...usage(e.id),
      hidden: e.retired,
      words: wordsOf([e.name, ...e.altNames, e.sourceName, e.nameEn]),
      library: e,
      custom: null,
    });
  }
  for (const c of customs) {
    out.set(c.id, {
      id: c.id,
      kind: "personalizado",
      name: c.name,
      altNames: c.altNames,
      sourceName: null,
      group: c.group,
      secondary: c.secondary,
      equipment: c.equipment,
      measure: c.measure,
      ...usage(c.id),
      hidden: c.deletedAt !== null,
      words: wordsOf([c.name, ...c.altNames]),
      library: null,
      custom: c,
    });
  }
  return out;
}

export interface CatalogFilter {
  group: MuscleGroup | null;
  equipment: Equipment | null;
}

export const NO_FILTER: CatalogFilter = { group: null, equipment: null };

const byName = (a: CatalogEntry, b: CatalogEntry) => a.name.localeCompare(b.name, "pt-BR");

function visible(entries: Iterable<CatalogEntry>, filter: CatalogFilter): CatalogEntry[] {
  return [...entries].filter((e) => !e.hidden && (filter.group === null || e.group === filter.group) && (filter.equipment === null || e.equipment === filter.equipment));
}

/** Peso de cada critério da ordenação da busca, do mais forte ao mais fraco. */
export const SEARCH_RANK = { exact: 1000, prefix: 500, nameWords: 300, aliasExact: 150, aliasPrefix: 120, aliasWords: 100, favorite: 40, recent: 20 } as const;

/**
 * Busca sem acentos: cada palavra digitada precisa ser o começo de uma palavra de algum nome
 * (português, outros nomes, nome internacional ou original), em qualquer ordem.
 * Ordem: nome igual ao digitado > nome que começa pelo digitado > todas as palavras no nome; dentro de
 * cada faixa, e para quem só casa pelos outros nomes: outro nome igual > que começa pelo digitado > com
 * todas as palavras. Depois favoritos, recentes e quantas vezes foi usado. As faixas não se sobrepõem.
 */
export function searchCatalog(entries: Iterable<CatalogEntry>, query: string, filter: CatalogFilter = NO_FILTER, limit = 80): CatalogEntry[] {
  const tokens = searchKeyOf(query).split(" ").filter(Boolean);
  const pool = visible(entries, filter);
  if (tokens.length === 0) return pool.sort(byName).slice(0, limit);
  const q = tokens.join(" ");
  const hasAll = (key: string) => {
    const words = key.split(" ");
    return tokens.every((t) => words.some((w) => w.startsWith(t)));
  };
  const scored = pool
    .filter((e) => tokens.every((t) => e.words.some((w) => w.startsWith(t))))
    .map((e) => {
      const key = searchKeyOf(e.name);
      const aliases = e.altNames.map(searchKeyOf);
      let score = 0;
      if (key === q) score += SEARCH_RANK.exact;
      else if (key.startsWith(q)) score += SEARCH_RANK.prefix;
      else if (hasAll(key)) score += SEARCH_RANK.nameWords;
      if (aliases.includes(q)) score += SEARCH_RANK.aliasExact;
      else if (aliases.some((a) => a.startsWith(q))) score += SEARCH_RANK.aliasPrefix;
      else if (aliases.some(hasAll)) score += SEARCH_RANK.aliasWords;
      if (e.favorite) score += SEARCH_RANK.favorite;
      if (e.lastUsedAt) score += SEARCH_RANK.recent;
      return { e, score, uses: e.useCount };
    });
  return scored
    .sort((a, b) => b.score - a.score || b.uses - a.uses || byName(a.e, b.e))
    .slice(0, limit)
    .map((x) => x.e);
}

export const RECENTS_MAX = 10;

export interface CatalogSections {
  favorites: CatalogEntry[];
  recents: CatalogEntry[];
  all: CatalogEntry[];
}

/** Sem busca: Favoritos, Recentes (até 10, pela última vez usado) e todos em ordem alfabética. */
export function browseCatalog(entries: Iterable<CatalogEntry>, filter: CatalogFilter = NO_FILTER): CatalogSections {
  const pool = visible(entries, filter);
  return {
    favorites: pool.filter((e) => e.favorite).sort(byName),
    recents: pool
      .filter((e) => e.lastUsedAt !== null)
      .sort((a, b) => Date.parse(b.lastUsedAt as string) - Date.parse(a.lastUsedAt as string) || byName(a, b))
      .slice(0, RECENTS_MAX),
    all: pool.sort(byName),
  };
}

/** "Peito, Barra". */
export function entryDetail(e: Pick<ExerciseInfo, "group" | "equipment">): string {
  return `${MUSCLE_GROUP_LABELS[e.group]}, ${EQUIPMENT_LABELS[e.equipment]}`;
}

// ---------- Página de ajuda ----------

export const MISSING_IN_SOURCE = "Não cadastrado na fonte";
export const MISSING_CUSTOM = "Não informado";

export interface HelpItem {
  label: string;
  /** null = ausente (mostra o aviso no lugar). */
  lines: string[] | null;
  ordered?: boolean;
}

export interface HelpContent {
  identity: { label: string; value: string }[];
  execution: HelpItem[];
  /** Orientações; `guidanceMissing` quando todas estão ausentes (uma linha só). */
  guidance: HelpItem[];
  guidanceMissing: string | null;
  muscles: { primary: string; secondary: string };
  notes: string | null;
  source: { text: string; license: string | null; url: string | null; adaptation: string | null };
  /** Original frase a frase, com a tradução ao lado (só biblioteca). */
  original: { source: string; translation: string | null }[];
  /** Biblioteca com as instruções ainda não carregadas (a tela mostra o carregamento ou o erro). */
  pending: boolean;
}

const linesOf = (list: readonly { text: string }[]) => (list.length > 0 ? list.map((s) => s.text) : null);

/** Aviso de adaptação exigido pela CC BY-SA: o que o ASCEND mudou no conteúdo das fontes. */
export const LIBRARY_ADAPTATION = "Tradução para o português, divisão em seções e classificação feitas para o ASCEND, sob CC BY-SA 4.0.";

function sourceText(src: LibrarySource, sourceName: string): string {
  return `${src.name}${src.author ? `, autor: ${src.author}` : ""}. Nome original: ${sourceName}.`;
}

function libraryIdentity(lib: LibraryExercise): { label: string; value: string }[] {
  const rows = [
    { label: "Nome internacional", value: lib.nameEn },
    { label: "Grupo principal", value: MUSCLE_GROUP_LABELS[lib.group] },
    { label: "Padrão de movimento", value: PATTERN_LABELS[lib.pattern] },
    { label: "Categoria", value: `${CATEGORY_LABELS[lib.category]}, ${MECHANIC_LABELS[lib.mechanic].toLowerCase()}` },
    { label: "Execução", value: EXECUTION_LABELS[lib.execution] },
    { label: "Equipamento", value: equipmentPhrase(EQUIPMENT_LABELS[lib.equipment], lib.accessories.map((a) => EQUIPMENT_LABELS[a])) },
    { label: "Registro", value: MEASURE_LABELS[lib.measure] },
  ];
  if (lib.level) rows.push({ label: "Nível (segundo a fonte)", value: LEVEL_LABELS[lib.level] });
  if (lib.altNames.length > 0) rows.unshift({ label: "Também chamado de", value: lib.altNames.join(", ") });
  return rows;
}

/**
 * Conteúdo da ajuda; nada é acrescentado ao que a fonte (ou você) informou. Para a biblioteca, as
 * instruções vêm de `detail` (carregado sob demanda); sem ele, só a identificação e os músculos.
 */
export function helpContent(entry: CatalogEntry, detail: LibraryDetail | null = null): HelpContent {
  const lib = entry.library;
  if (!lib) {
    const identity = [
      { label: "Grupo principal", value: MUSCLE_GROUP_LABELS[entry.group] },
      { label: "Equipamento", value: EQUIPMENT_LABELS[entry.equipment] },
      { label: "Registro", value: MEASURE_LABELS[entry.measure as Measure] },
    ];
    if (entry.altNames.length > 0) identity.unshift({ label: "Também chamado de", value: entry.altNames.join(", ") });
    return {
      identity,
      execution: [{ label: "Instruções", lines: null }],
      guidance: [],
      guidanceMissing: null,
      muscles: {
        primary: MUSCLE_GROUP_LABELS[entry.group],
        secondary: entry.secondary.length > 0 ? entry.secondary.map((g) => MUSCLE_GROUP_LABELS[g]).join(", ") : MISSING_CUSTOM,
      },
      notes: entry.custom?.notes.trim() ? entry.custom.notes.trim() : null,
      source: { text: "Exercício cadastrado por você.", license: null, url: null, adaptation: null },
      original: [],
      pending: false,
    };
  }
  const muscles = {
    primary: lib.muscles.primary.map((m) => MUSCLE_LABELS[m]).join(", "),
    secondary: lib.muscles.secondary.length > 0 ? lib.muscles.secondary.map((m) => MUSCLE_LABELS[m]).join(", ") : MISSING_IN_SOURCE,
  };
  const src = detail?.sources[0] ?? null;
  const source = src
    ? { text: sourceText(src, lib.sourceName), license: src.license, url: src.url, adaptation: LIBRARY_ADAPTATION }
    : { text: `${lib.credits.join("; ")}. Nome original: ${lib.sourceName}.`, license: null, url: null, adaptation: LIBRARY_ADAPTATION };
  if (!detail) {
    return { identity: libraryIdentity(lib), execution: [], guidance: [], guidanceMissing: null, muscles, notes: null, source, original: [], pending: true };
  }
  const h = detail.help;
  const guidance: HelpItem[] = [
    { label: "Dicas", lines: linesOf(h.tips) },
    { label: "Cuidados", lines: linesOf(h.cautions) },
    { label: "Erros comuns", lines: linesOf(h.mistakes) },
  ];
  const translations = new Map<number, string>();
  for (const sentence of [...h.start, ...h.movement, ...h.finish, ...h.tips, ...h.cautions, ...h.mistakes]) translations.set(sentence.source, sentence.text);
  return {
    identity: libraryIdentity(lib),
    execution: [
      { label: "Posição inicial", lines: linesOf(h.start) },
      { label: "Movimento", lines: linesOf(h.movement), ordered: true },
      { label: "Finalização", lines: linesOf(h.finish) },
    ],
    guidance: guidance.every((g) => g.lines === null) ? [] : guidance,
    guidanceMissing: guidance.every((g) => g.lines === null) ? "Dicas, cuidados e erros comuns não estão cadastrados na fonte." : null,
    muscles,
    notes: null,
    source,
    original: h.original.map((sentence, i) => ({ source: sentence, translation: translations.get(i) ?? null })),
    pending: false,
  };
}

export const SAFETY_NOTICE =
  "Conteúdo educativo, não substitui a orientação de um profissional. Se sentir dor ou desconforto, ou tiver dúvida sobre a execução, interrompa e procure um profissional.";

/** Variações relacionadas: outros exercícios visíveis da mesma família de movimento. */
export function relatedEntries(entries: Iterable<CatalogEntry>, entry: CatalogEntry): CatalogEntry[] {
  const family = entry.library?.family ?? null;
  if (!family) return [];
  return [...entries].filter((e) => e.id !== entry.id && !e.hidden && e.library?.family === family).sort(byName);
}

// ---------- Demonstrações visuais (estrutura pronta, vazia na v1) ----------

/** Licenças aceitas para mídia (seção 3.4 do escopo). */
export const ACCEPTED_MEDIA_LICENSES = ["CC0-1.0", "Domínio público", "CC-BY-4.0", "CC-BY-SA-4.0", "Obra própria"] as const;

/** Motivo para recusar uma mídia no build, ou null se ela pode entrar. */
export function mediaProblem(media: ExerciseMedia): string | null {
  if (media.files.length === 0) return "mídia sem arquivo";
  if (media.files.some((f) => !/^exercicios\/midia\/[\w.-]+\/[\w.-]+\.(webp|png|jpg|jpeg|svg|mp4|webm)$/i.test(f))) return "mídia fora da pasta local exercicios/midia";
  if (media.alt.trim() === "") return "mídia sem descrição para leitor de tela";
  const c = media.credit;
  if (!c.author.trim() || !c.source.trim() || !c.url.trim()) return "mídia sem crédito completo (autor, fonte e endereço)";
  if (!(ACCEPTED_MEDIA_LICENSES as readonly string[]).includes(c.license)) return `licença de mídia não aceita: ${c.license || "não informada"}`;
  return null;
}
