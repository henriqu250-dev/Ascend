// Gera a biblioteca de exercícios a partir das fontes copiadas (sources/) e da curadoria (curadoria/).
// Saídas: src/data/exercises/libraryIndex.ts (índice, vai no app), public/library/exercicios-v<N>.json
// (texto da ajuda, guardado no aparelho) e tools/exercises/RELATORIO.md (cobertura e decisões).
// Falha (código 1) se faltar fonte, licença, classificação, tradução, se houver duplicata, se um id
// publicado sumir ou se a cobertura mínima da T1 não for atingida.
//
// Uso:
//   bun tools/exercises/build.ts                  gera e confere tudo
//   bun tools/exercises/build.ts --mostrar a,b    mostra frases numeradas e classificação automática (curadoria)
import fs from "node:fs/promises";
import path from "node:path";
import { searchKeyOf } from "../../src/domain/nutrition/entries.ts";
import { MUSCLE_GROUP_OF, groupsOf } from "../../src/domain/training/taxonomy.ts";
import {
  EQUIPMENT,
  EXECUTIONS,
  EXERCISE_CATEGORIES,
  LOAD_MODES,
  MEASURES,
  MECHANICS,
  MOVEMENT_PATTERNS,
  MUSCLES,
  type Equipment,
  type HelpSentence,
  type LibraryDetail,
  type LibraryExercise,
  type LibraryHelp,
  type LibrarySource,
  type Muscle,
} from "../../src/domain/training/types.ts";
import { decodeEntry, encodeEntry } from "../../src/data/exercises/indexCodec.ts";
import { CURATED } from "./curadoria/index.ts";
import type { Curated, Section } from "./curadoria/tipos.ts";
import {
  LEVEL_OF,
  accessoriesFor,
  categoryFor,
  equipmentFor,
  executionFor,
  fedbSections,
  fineMuscles,
  htmlSentences,
  loadModeFor,
  measureFor,
  mechanicFor,
  patternFor,
  type FedbRecord,
} from "./rules.ts";

/** Sobe quando o conteúdo publicado muda: o nome do arquivo de detalhes muda junto, e o app nunca mistura índice e detalhes de versões diferentes. 1: T1 (360). 2: + elevação lateral na máquina (Saiyan Project). */
export const LIBRARY_VERSION = 2;
const root = path.resolve(import.meta.dir, "../..");
const here = import.meta.dir;

interface WgerRecord {
  id: string;
  name: string;
  description: string;
  license: string;
  author: string;
  url: string;
  muscles: string[];
  musclesSecondary: string[];
  equipment: string[];
}

const fedb = (JSON.parse(await fs.readFile(path.join(here, "sources/free-exercise-db.json"), "utf8")) as { meta: Record<string, string>; records: Record<string, FedbRecord> });
const wger = (JSON.parse(await fs.readFile(path.join(here, "sources/wger.json"), "utf8")) as { meta: Record<string, string>; records: Record<string, WgerRecord> });

// ---------- Leitura de um registro de fonte ----------

interface SourceView {
  name: string;
  sentences: { text: string; section: Section }[];
  source: LibrarySource;
  credit: string;
  fedbForce: string | null;
  fedbMechanic: string | null;
  auto: Partial<LibraryExercise> & { primaryCoarse: string[]; secondaryCoarse: string[] };
}

function view(src: string): SourceView {
  const [kind, id] = src.split(/:(.*)/s) as [string, string];
  if (kind === "fedb") {
    const r = fedb.records[id];
    if (!r) throw new Error(`${src}: registro inexistente no Free Exercise DB`);
    const pattern = patternFor(r.name, r.primaryMuscles[0] ?? "");
    const equipment = equipmentFor(r.name, r.equipment);
    const execution = executionFor(r.name);
    const measure = equipment ? measureFor(r.name, r.force, equipment) : undefined;
    return {
      name: r.name,
      sentences: fedbSections(r.instructions).map((s) => ({ text: s.text, section: s.section })),
      source: { name: "Free Exercise DB", url: fedb.meta.url!, license: "Unlicense", author: null, record: r.id },
      credit: "Free Exercise DB (Unlicense)",
      fedbForce: r.force,
      fedbMechanic: r.mechanic,
      auto: {
        pattern: pattern ?? undefined,
        equipment: equipment ?? undefined,
        accessories: equipment ? accessoriesFor(r.name, equipment) : [],
        execution,
        measure,
        loadMode: equipment && measure ? loadModeFor(r.name, equipment, execution, measure) : undefined,
        mechanic: pattern ? mechanicFor(r.mechanic, pattern) : undefined,
        category: equipment && pattern ? categoryFor(r.name, equipment, pattern) : undefined,
        level: LEVEL_OF[r.level] ?? null,
        primaryCoarse: r.primaryMuscles,
        secondaryCoarse: r.secondaryMuscles,
      },
    };
  }
  if (kind === "wger") {
    const r = wger.records[id];
    if (!r) throw new Error(`${src}: registro inexistente na cópia do wger`);
    return {
      name: r.name,
      sentences: htmlSentences(r.description).map((text) => ({ text, section: "m" as Section })),
      source: { name: "wger", url: r.url, license: "CC BY-SA 4.0", author: r.author || null, record: r.id },
      credit: `wger, ${r.author || "colaboradores"} (CC BY-SA 4.0)`,
      fedbForce: null,
      fedbMechanic: null,
      auto: { execution: executionFor(r.name), level: null, accessories: [], primaryCoarse: [], secondaryCoarse: [] },
    };
  }
  throw new Error(`${src}: fonte desconhecida`);
}

// ---------- Montagem de um exercício ----------

const problems: string[] = [];
const fail = (id: string, msg: string) => problems.push(`${id}: ${msg}`);

function uniq<T>(list: T[]): T[] {
  return [...new Set(list)];
}

function build(c: Curated): { entry: LibraryExercise; detail: LibraryDetail; overrides: string[] } | null {
  let v: SourceView;
  try {
    v = view(c.src);
  } catch (e) {
    fail(c.id, (e as Error).message);
    return null;
  }
  const id = `lib:${c.id}`;
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(c.id)) fail(c.id, "id fora do formato (minúsculas, números e hífens)");
  const pattern = c.pattern ?? v.auto.pattern;
  if (!pattern) fail(c.id, `padrão de movimento não resolvido pela regra (nome da fonte: ${v.name})`);
  const equipment = c.equipment ?? v.auto.equipment;
  if (!equipment) fail(c.id, "equipamento não resolvido pela regra");
  if (!pattern || !equipment) return null;

  // Músculos: da fonte pelas regras, ou declarados (com motivo, se contradizem a fonte).
  const autoPrimary = uniq(v.auto.primaryCoarse.flatMap((m) => fineMuscles(m, v.name, pattern, "primary")));
  // Roscas martelo, inversas e Zottman: a fonte marca "bíceps"; a regra passa braquial e braquiorradial
  // a principais e mantém o bíceps como secundário (docs/biblioteca-exercicios.md, seção 4.2).
  const bicepsMoved = v.auto.primaryCoarse.includes("biceps") && autoPrimary.includes("braquial") && !autoPrimary.includes("biceps");
  const autoSecondary = uniq([...(bicepsMoved ? (["biceps"] as Muscle[]) : []), ...v.auto.secondaryCoarse.flatMap((m) => fineMuscles(m, v.name, pattern, "secondary"))]);
  const primary: Muscle[] = c.primary ?? autoPrimary;
  const secondary: Muscle[] = uniq(c.secondary ?? autoSecondary).filter((m) => !primary.includes(m));
  const overrides: string[] = [];
  // Padrão e equipamento resolvidos pela regra e trocados pela curadoria também precisam de motivo.
  if (c.pattern && v.auto.pattern && c.pattern !== v.auto.pattern) overrides.push(`padrão: regra → ${v.auto.pattern}; curadoria → ${c.pattern}`);
  if (c.equipment && v.auto.equipment && c.equipment !== v.auto.equipment) overrides.push(`equipamento: regra → ${v.auto.equipment}; curadoria → ${c.equipment}`);
  if (c.primary && autoPrimary.length > 0 && c.primary.join() !== autoPrimary.join()) overrides.push(`principais: fonte → ${autoPrimary.join(", ")}; curadoria → ${c.primary.join(", ")}`);
  if (c.secondary && autoSecondary.length > 0 && c.secondary.join() !== autoSecondary.join()) overrides.push(`secundários: fonte → ${autoSecondary.join(", ") || "nenhum"}; curadoria → ${c.secondary.join(", ")}`);
  if (overrides.length > 0 && !c.why) fail(c.id, `classificação diferente da fonte sem motivo (${overrides.join(" | ")})`);
  if (primary.length === 0) fail(c.id, "sem músculo principal");
  if ([...primary, ...secondary].some((m) => !(MUSCLES as readonly string[]).includes(m))) fail(c.id, "músculo fora da taxonomia");

  // Regras recalculadas com os valores finais (a curadoria pode ter corrigido padrão, equipamento ou execução).
  const execution = c.execution ?? v.auto.execution ?? "bilateral";
  const measure = c.measure ?? measureFor(v.name, v.fedbForce, equipment);
  const loadMode = c.loadMode ?? loadModeFor(v.name, equipment, execution, measure);
  const mechanic = c.mechanic ?? mechanicFor(v.fedbMechanic, pattern);
  const category = c.category ?? categoryFor(v.name, equipment, pattern);
  const accessories: Equipment[] = c.accessories ?? accessoriesFor(v.name, equipment);
  for (const [k, list, val] of [
    ["padrão", MOVEMENT_PATTERNS, pattern],
    ["equipamento", EQUIPMENT, equipment],
    ["execução", EXECUTIONS, execution],
    ["registro", MEASURES, measure],
    ["carga", LOAD_MODES, loadMode],
    ["mecânica", MECHANICS, mechanic],
    ["categoria", EXERCISE_CATEGORIES, category],
  ] as const) {
    if (!(list as readonly string[]).includes(val)) fail(c.id, `${k} inválido: ${val}`);
  }

  // Tradução frase a frase.
  if (c.pt.length !== v.sentences.length) {
    fail(c.id, `tradução com ${c.pt.length} frases; a fonte tem ${v.sentences.length}`);
    return null;
  }
  const help: LibraryHelp = { start: [], movement: [], finish: [], tips: [], cautions: [], mistakes: [], original: v.sentences.map((s) => s.text) };
  const bucket: Record<Section, HelpSentence[]> = { i: help.start, m: help.movement, f: help.finish, d: help.tips, c: help.cautions, e: help.mistakes };
  c.pt.forEach((text, i) => {
    if (text.trim() === "") fail(c.id, `frase ${i} vazia (use "-" para não exibir)`);
    if (text === "-") return;
    if (/\s{2,}|^\s|\s$/.test(text)) fail(c.id, `frase ${i} com espaços sobrando`);
    if (!/[.!?:)]$/.test(text)) fail(c.id, `frase ${i} sem pontuação final`);
    bucket[c.sec?.[i] ?? v.sentences[i]!.section].push({ text, source: i });
  });
  if (c.pt.every((t) => t === "-") && v.sentences.length > 0) fail(c.id, "nenhuma frase traduzida");
  // Toda frase não exibida tem motivo: técnico (`ocultas`, pendente de validação profissional) ou
  // editorial (`referencias`: algo que não existe no app). Nunca os dois, nunca nenhum.
  for (const [field, list] of [["ocultas", c.ocultas], ["referencias", c.referencias]] as const) {
    for (const [k, why] of Object.entries(list ?? {})) {
      if (c.pt[Number(k)] !== "-") fail(c.id, `frase ${k} em ${field}, mas está traduzida`);
      if (!why.trim()) fail(c.id, `frase ${k} em ${field} sem motivo`);
    }
  }
  c.pt.forEach((t, i) => {
    if (t !== "-") return;
    const technical = c.ocultas?.[i] !== undefined;
    const editorial = c.referencias?.[i] !== undefined;
    if (!technical && !editorial) fail(c.id, `frase ${i} não exibida sem motivo (use ocultas ou referencias)`);
    if (technical && editorial) fail(c.id, `frase ${i} com motivo técnico e editorial ao mesmo tempo`);
  });
  // Ajustes dentro de frases exibidas: só valem para frases traduzidas, e cada frase tem no máximo um.
  for (const [field, list] of [["parciais", c.parciais], ["editoriais", c.editoriais]] as const) {
    for (const [k, why] of Object.entries(list ?? {})) {
      const t = c.pt[Number(k)];
      if (t === undefined) fail(c.id, `frase ${k} em ${field} não existe na fonte`);
      if (t === "-") fail(c.id, `frase ${k} em ${field}, mas não é exibida (use ocultas ou referencias)`);
      if (!why.trim()) fail(c.id, `frase ${k} em ${field} sem motivo`);
      if (field === "parciais" && c.editoriais?.[Number(k)] !== undefined) fail(c.id, `frase ${k} com ajuste técnico e editorial ao mesmo tempo`);
    }
  }

  const entry: LibraryExercise = {
    id,
    name: c.name,
    nameEn: c.en ?? v.name,
    altNames: c.aliases ?? [],
    sourceName: v.name,
    group: MUSCLE_GROUP_OF[primary[0]!],
    equipment,
    measure,
    muscles: { primary, secondary },
    secondary: groupsOf(secondary).filter((g) => !groupsOf(primary).includes(g)),
    accessories,
    category,
    mechanic,
    pattern,
    execution,
    loadMode,
    level: v.auto.level ?? null,
    family: c.family ?? null,
    credits: [v.credit],
    media: [],
    retired: false,
    replacedBy: null,
  };
  return { entry, detail: { id, help, sources: [v.source] }, overrides: overrides.map((o) => `${o} (motivo: ${c.why})`) };
}

// ---------- Modo de curadoria: mostrar fontes ----------

const mostrar = process.argv.indexOf("--mostrar");
if (mostrar >= 0) {
  for (const src of (process.argv[mostrar + 1] ?? "").split(",").filter(Boolean)) {
    const v = view(src.includes(":") ? src : `fedb:${src}`);
    const pattern = v.auto.pattern;
    const pr = pattern ? uniq(v.auto.primaryCoarse.flatMap((m) => fineMuscles(m, v.name, pattern, "primary"))) : [];
    const se = pattern ? uniq(v.auto.secondaryCoarse.flatMap((m) => fineMuscles(m, v.name, pattern, "secondary"))) : [];
    console.log(`\n## ${src} — ${v.name}`);
    console.log(`   ${pattern ?? "PADRÃO?"} | ${v.auto.equipment ?? "EQUIP?"} ${v.auto.accessories?.join("+") ?? ""} | ${v.auto.execution} | ${v.auto.measure ?? "?"} | ${v.auto.loadMode ?? "?"} | P: ${pr.join(",")} S: ${se.join(",")}`);
    v.sentences.forEach((s, i) => console.log(`   ${i} [${s.section}] ${s.text}`));
  }
  process.exit(0);
}

// ---------- Geração ----------

const built = CURATED.map((c) => ({ c, r: build(c) }));
const entries = built.flatMap((b) => (b.r ? [b.r.entry] : []));
const details = built.flatMap((b) => (b.r ? [b.r.detail] : []));

// Duplicatas: id, nome e outros nomes (normalizados), e o mesmo registro de fonte usado duas vezes.
{
  const seen = new Map<string, string>();
  const srcSeen = new Map<string, string>();
  for (const { c } of built) {
    if (srcSeen.has(c.src)) fail(c.id, `mesma fonte de ${srcSeen.get(c.src)} (${c.src})`);
    srcSeen.set(c.src, c.id);
  }
  for (const e of entries) {
    for (const n of [e.name, ...e.altNames]) {
      const k = searchKeyOf(n);
      const other = seen.get(k);
      if (other && other !== e.id) fail(e.id, `nome "${n}" repete ${other}`);
      seen.set(k, e.id);
    }
  }
  const ids = entries.map((e) => e.id);
  if (new Set(ids).size !== ids.length) problems.push("ids repetidos");
}

// Ids publicados nunca somem.
const publishedFile = path.join(here, "ids-publicados.json");
const published: string[] = await fs.readFile(publishedFile, "utf8").then((t) => JSON.parse(t) as string[], () => []);
for (const id of published) if (!entries.some((e) => e.id === id)) problems.push(`${id}: id publicado sumiu (use retired/replacedBy em vez de apagar)`);

// Cobertura mínima da T1 (docs/biblioteca-exercicios.md, seção 13).
const has = (e: LibraryExercise, ...m: Muscle[]) => m.some((x) => e.muscles.primary.includes(x));
const REGIONS: [string, number, number, (e: LibraryExercise) => boolean][] = [
  ["Peitoral superior", 9, 15, (e) => has(e, "peitoral-superior")],
  ["Peitoral médio (supinos, flexões)", 10, 18, (e) => has(e, "peitoral-medio") && e.pattern === "empurrar-horizontal"],
  ["Peitoral inferior", 5, 8, (e) => has(e, "peitoral-inferior")],
  ["Adução de peito (crucifixos, crossover, voador)", 8, 14, (e) => e.pattern === "aducao-ombro"],
  ["Dorsal (puxadas, barra fixa, pullover)", 15, 25, (e) => has(e, "dorsal")],
  ["Remadas (romboides, trapézio médio)", 18, 30, (e) => e.pattern === "puxar-horizontal"],
  ["Trapézio superior", 6, 10, (e) => has(e, "trapezio-superior")],
  ["Lombar e eretores", 6, 10, (e) => has(e, "eretores")],
  ["Deltoide anterior", 12, 20, (e) => has(e, "deltoide-anterior")],
  ["Deltoide lateral", 8, 14, (e) => has(e, "deltoide-lateral")],
  ["Deltoide posterior", 7, 12, (e) => has(e, "deltoide-posterior")],
  ["Manguito rotador", 3, 5, (e) => has(e, "manguito-rotador")],
  ["Bíceps", 18, 28, (e) => has(e, "biceps")],
  ["Braquial e braquiorradial", 6, 10, (e) => has(e, "braquial", "braquiorradial")],
  ["Tríceps", 20, 32, (e) => has(e, "triceps")],
  ["Antebraços", 8, 14, (e) => has(e, "flexores-punho", "extensores-punho")],
  ["Quadríceps", 30, 48, (e) => has(e, "quadriceps")],
  ["Posteriores de coxa", 14, 24, (e) => has(e, "isquiotibiais")],
  ["Glúteos", 20, 32, (e) => has(e, "gluteo-maximo")],
  ["Adutores", 4, 8, (e) => has(e, "adutores")],
  ["Abdutores", 4, 8, (e) => has(e, "gluteo-medio")],
  ["Panturrilhas", 8, 14, (e) => has(e, "gastrocnemio", "soleo")],
  ["Reto abdominal", 12, 20, (e) => has(e, "reto-abdominal") && e.pattern !== "estabilizacao"],
  ["Oblíquos", 7, 12, (e) => has(e, "obliquos")],
  ["Transverso e estabilização", 7, 12, (e) => has(e, "transverso") || e.pattern === "estabilizacao"],
  ["Corpo inteiro, carregamentos e funcionais", 10, 20, (e) => e.category === "funcional"],
];
const MIN_TOTAL = 300;
/**
 * Regiões que ficam abaixo do mínimo por falta de conteúdo licenciado, nunca por escolha. Cada exceção
 * precisa de motivo, aparece no relatório e fica pendente de decisão (nova fonte ou revisão do mínimo).
 */
const COVERAGE_EXCEPTIONS: Record<string, string> = {
  Adutores:
    "As fontes licenciadas (Free Exercise DB e wger em CC BY-SA 4.0) só têm três exercícios de força distintos para adutores: cadeira adutora, adução na polia e Copenhagen. Os demais registros são alongamentos, liberação miofascial ou repetições desses três (o \"Band Hip Adductions\" da fonte, apesar do nome, descreve uma abdução). Nenhum exercício foi inventado para completar o mínimo; a decisão fica pendente (nova fonte na T3 ou revisão do mínimo).",
};
const live = entries.filter((e) => !e.retired);
const coverage = REGIONS.map(([name, min, goal, f]) => ({ name, min, goal, count: live.filter(f).length }));
const skipGoals = process.argv.includes("--sem-metas");
if (!skipGoals) {
  if (live.length < MIN_TOTAL) problems.push(`cobertura: ${live.length} exercícios, mínimo ${MIN_TOTAL}`);
  for (const r of coverage) if (r.count < r.min && !COVERAGE_EXCEPTIONS[r.name]) problems.push(`cobertura: ${r.name} com ${r.count}, mínimo ${r.min}`);
  for (const name of Object.keys(COVERAGE_EXCEPTIONS)) if (!coverage.some((r) => r.name === name)) problems.push(`exceção de cobertura para região inexistente: ${name}`);
}

// ---------- Saídas ----------

const detailsFile = `library/exercicios-v${LIBRARY_VERSION}.json`;
// Formato compacto (src/data/exercises/indexCodec.ts); a volta é conferida para não haver divergência.
const rows = entries.map((e) => {
  const row = encodeEntry(e);
  if (JSON.stringify(decodeEntry(row)) !== JSON.stringify(e)) problems.push(`${e.id}: codificação do índice não reproduz o registro`);
  return row;
});
const indexJson = "[\n" + rows.map((r) => JSON.stringify(r)).join(",\n") + "\n]";
const indexTs = `// Gerado por tools/exercises/build.ts. Não edite à mão: mude a curadoria e gere de novo.
// ${entries.length} exercícios. Fontes: Free Exercise DB (Unlicense) e wger (CC BY-SA 4.0, autor por registro).
import type { IndexRow } from "./indexCodec.ts";

export const LIBRARY_VERSION = ${LIBRARY_VERSION};
export const LIBRARY_DETAILS_FILE = ${JSON.stringify(detailsFile)};

export const LIBRARY_INDEX_ROWS: readonly IndexRow[] = ${indexJson};
`;
const indexBytes = Buffer.byteLength(indexTs);
if (indexBytes > 150_000) problems.push(`índice com ${indexBytes} bytes (limite 150.000)`);

if (problems.length > 0) {
  console.error(`Biblioteca NÃO gerada (${problems.length} problemas):\n- ${problems.join("\n- ")}`);
  process.exit(1);
}

await fs.writeFile(path.join(root, "src/data/exercises/libraryIndex.ts"), indexTs);
await fs.mkdir(path.join(root, "public/library"), { recursive: true });
for (const old of await fs.readdir(path.join(root, "public/library"))) if (old !== path.basename(detailsFile)) await fs.rm(path.join(root, "public/library", old));
await fs.writeFile(path.join(root, "public", detailsFile), JSON.stringify({ version: LIBRARY_VERSION, exercises: details }));
const allIds = [...new Set([...published, ...entries.map((e) => e.id)])].sort();
await fs.writeFile(publishedFile, JSON.stringify(allIds, null, 1) + "\n");

// Relatório
const count = <K extends string>(f: (e: LibraryExercise) => K | K[]) => {
  const m = new Map<K, number>();
  for (const e of live) for (const k of ([] as K[]).concat(f(e))) m.set(k, (m.get(k) ?? 0) + 1);
  return [...m].sort((a, b) => b[1] - a[1]);
};
const overrides = built.flatMap((b) => (b.r && b.r.overrides.length > 0 ? [`- \`${b.r.entry.id}\` ${b.r.entry.name}: ${b.r.overrides.join("; ")}`] : []));
const wgerClassified = built.flatMap(({ c, r }) => {
  if (!r || !c.src.startsWith("wger:")) return [];
  const rec = wger.records[c.src.slice(5)]!;
  const src = `${rec.muscles.join(", ") || "nenhum"}${rec.musclesSecondary.length > 0 ? ` (secundários: ${rec.musclesSecondary.join(", ")})` : ""}`;
  const mine = `${r.entry.muscles.primary.join(", ")}${r.entry.muscles.secondary.length > 0 ? ` (secundários: ${r.entry.muscles.secondary.join(", ")})` : ""}`;
  return [`- \`${r.entry.id}\` ${r.entry.name}: registro → ${src}; curadoria → ${mine}${c.why ? ` (motivo: ${c.why})` : ""}`];
});
const hiddenLines = (field: "ocultas" | "referencias" | "parciais" | "editoriais") =>
  CURATED.flatMap((c) => Object.entries(c[field] ?? {}).map(([k, why]) => `- \`lib:${c.id}\` frase ${k}: ${why}`));
const hidden = hiddenLines("ocultas");
const references = hiddenLines("referencias");
const hiddenExercises = CURATED.filter((c) => Object.keys(c.ocultas ?? {}).length > 0).length;
const partial = hiddenLines("parciais");
const partialExercises = CURATED.filter((c) => Object.keys(c.parciais ?? {}).length > 0).length;
const editorial = hiddenLines("editoriais");
const detailsBytes = (await fs.stat(path.join(root, "public", detailsFile))).size;
const report = `# Biblioteca de exercícios — relatório da geração

Gerado por \`tools/exercises/build.ts\` (versão ${LIBRARY_VERSION}). Não edite à mão.

- Exercícios: **${live.length}** (mínimo da T1: ${MIN_TOTAL}; meta: ~500)
- Fontes: ${count((e) => e.credits.map((c) => c.replace(/, .*\(/, " (")) as string[]).map(([k, n]) => `${k}: ${n}`).join("; ")}
- Índice no app: ${indexBytes.toLocaleString("pt-BR")} bytes; detalhes: ${detailsBytes.toLocaleString("pt-BR")} bytes
- Frases traduzidas: ${details.reduce((n, d) => n + d.help.original.length, 0)} frases de origem

## Cobertura por região (músculo principal)

| Região | Exercícios | Mínimo T1 | Meta |
| --- | --- | --- | --- |
${coverage.map((r) => `| ${r.name} | ${r.count}${r.count < r.min ? (COVERAGE_EXCEPTIONS[r.name] ? " ⚠ (exceção registrada)" : " ⚠") : ""} | ${r.min} | ${r.goal} |`).join("\n")}
${Object.keys(COVERAGE_EXCEPTIONS).length > 0 ? "\n### Exceções de cobertura\n\n" + Object.entries(COVERAGE_EXCEPTIONS).map(([k, v]) => `- **${k}:** ${v}`).join("\n") + "\n" : ""}

## Equipamentos

${count((e) => e.equipment).map(([k, n]) => `${k}: ${n}`).join(" · ")}

## Padrões de movimento

${count((e) => e.pattern).map(([k, n]) => `${k}: ${n}`).join(" · ")}

## Categoria, registro e execução

${count((e) => e.category).map(([k, n]) => `${k}: ${n}`).join(" · ")}
${count((e) => e.measure).map(([k, n]) => `${k}: ${n}`).join(" · ")}
${count((e) => e.execution).map(([k, n]) => `${k}: ${n}`).join(" · ")}

## Correções de classificação em relação à fonte

**Situação: pendentes de validação profissional.** Cada correção tem motivo tirado do texto da fonte, mas nenhuma foi conferida por profissional de Educação Física ainda.

${overrides.length > 0 ? overrides.join("\n") : "Nenhuma."}

## Classificação dos registros do wger

O wger não traz padrão de movimento nem equipamento no formato do app, e os músculos dele são grupos amplos. A curadoria define a classificação a partir do texto do autor; a lista abaixo mostra o que o registro diz e o que foi adotado.

${wgerClassified.join("\n")}

## Frases da fonte não exibidas

Toda frase não exibida tem motivo registrado; o texto original continua visível em "Ver texto original".

### Por motivo técnico (${hidden.length} frases em ${hiddenExercises} exercícios)

**Situação: pendentes de validação profissional.** São decisões da curadoria, não conclusões validadas.

${hidden.length > 0 ? hidden.join("\n") : "Nenhuma."}

### Por serem referências a algo que não existe no app (${references.length} frases)

Decisão editorial: seções de livro, vídeos externos e numeração solta da fonte.

${references.length > 0 ? references.join("\n") : "Nenhuma."}

## Trechos alterados dentro de frases exibidas

A frase aparece no app, mas sem um trecho da fonte ou com ele corrigido. O texto original completo continua visível em "Ver texto original".

Como foram encontrados: notas da curadoria e duas varreduras automáticas (frases traduzidas bem mais curtas que o original; palavras-chave de respiração, graus, negação, números, unidades, referências e parênteses que somem na tradução). A busca não é uma revisão manual de todas as frases: frases condensadas que não caíram nesses filtros só serão conferidas na revisão profissional.

### Trecho técnico (${partial.length} frases em ${partialExercises} exercícios)

**Situação: pendentes de validação profissional.** O trecho foi tirado ou corrigido por decisão da curadoria; nada aqui está validado.

${partial.length > 0 ? partial.join("\n") : "Nenhum."}

### Ajuste editorial (${editorial.length} frases)

Sem efeito técnico: referência a seção de livro, erro de digitação, frase truncada, repetição de outra frase ou título solto.

${editorial.length > 0 ? editorial.join("\n") : "Nenhum."}

### Ajustes aplicados a todas as frases

Não são listados um a um: rótulos "Tip:" e "Note:" viram a seção de dicas; medidas em polegadas, pés e libras viram centímetros e quilos aproximados (às vezes com o valor original entre parênteses); a primeira pessoa da fonte ("my preference", "we recommend") vira "o autor da fonte" ou "a fonte".
`;
await fs.writeFile(path.join(here, "RELATORIO.md"), report);
console.log(`Biblioteca gerada: ${live.length} exercícios, índice ${indexBytes} bytes, detalhes ${detailsBytes} bytes.`);
