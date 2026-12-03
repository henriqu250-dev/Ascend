// Leitura e conferência das fontes do catálogo de alimentos (TACO e TBCA).
// Usado pelo gerador (tools/catalog/build.ts) e pelo teste que garante que o catálogo do app bate com as fontes.
import { readFileSync } from "node:fs";
import path from "node:path";

export const CATALOG_DIR = path.dirname(new URL(import.meta.url).pathname);

/** Grupos na ordem da TACO; os alimentos da TBCA entram no grupo equivalente. */
export const GROUPS = [
  "Cereais e derivados",
  "Verduras, hortaliças e derivados",
  "Frutas e derivados",
  "Gorduras e óleos",
  "Pescados e frutos do mar",
  "Carnes e derivados",
  "Leite e derivados",
  "Bebidas",
  "Ovos e derivados",
  "Produtos açucarados",
  "Miscelâneas",
  "Outros industrializados",
  "Alimentos preparados",
  "Leguminosas e derivados",
  "Nozes e sementes",
] as const;

/** Faixas de numeração da TACO 4ª ed. por grupo (conferidas com as categorias da fonte A). */
const TACO_GROUP_RANGES: Array<[from: number, to: number, group: number]> = [
  [1, 63, 0],
  [64, 162, 1],
  [163, 258, 2],
  [259, 272, 3],
  [273, 322, 4],
  [323, 445, 5],
  [446, 469, 6],
  [470, 483, 7],
  [484, 490, 8],
  [491, 510, 9],
  [511, 519, 10],
  [520, 524, 11],
  [525, 556, 12],
  [557, 586, 13],
  [587, 597, 14],
];

/** Itens da TACO fora do catálogo, com o motivo. */
export const TACO_EXCLUDED: Record<number, string> = {
  450: "sem valores na planilha da TACO (análise sendo reavaliada)",
  457: "sem valores na planilha da TACO (análise sendo reavaliada); substituído pelo leite desnatado UHT da TBCA",
  458: "sem valores na planilha da TACO (análise sendo reavaliada); substituído pelo leite integral UHT da TBCA",
  516: "sem valores na planilha da TACO",
  517: "sem valores na planilha da TACO",
  519: "ausente da fonte A (não pôde ser conferido entre as duas transcrições)",
  591: "sem valores na planilha da TACO",
};

export interface RawRow {
  id: number;
  name: string;
  values: Array<number | null>; // kcal, proteína, lipídeos, carboidrato
}

export function readRaw(file: string): Map<number, RawRow> {
  const rows = new Map<number, RawRow>();
  for (const line of readFileSync(path.join(CATALOG_DIR, "raw", file), "utf8").split("\n")) {
    if (!line.trim() || line.startsWith("#")) continue;
    const [id, name, ...values] = line.split("|");
    const n = Number(id);
    if (!Number.isInteger(n) || values.length !== 4) throw new Error(`${file}: linha inválida: ${line}`);
    rows.set(n, {
      id: n,
      name: (name ?? "").trim().replace(/\s+/g, " ").replace(/,(\S)/g, ", $1"),
      values: values.map((v) => (v === "EMPTY" ? null : Number(v))),
    });
  }
  return rows;
}

export interface CatalogFood {
  id: string;
  name: string;
  group: number;
  kcal: number;
  protein: number;
  fat: number;
  carbs: number;
  source: "TACO" | "TBCA";
  code: string;
  aliases: string[];
}

export interface CatalogPortion {
  label: string;
  grams: number;
  source: string; // ex.: "TBCA BRC0002A — Pão francês…"
  note: string | null;
}

export interface CatalogBuild {
  foods: CatalogFood[];
  portions: Record<string, CatalogPortion[]>;
  problems: string[];
  warnings: string[];
}

const round = (n: number, d: number) => Math.round(n * 10 ** d) / 10 ** d;

function tacoGroup(id: number): number {
  const range = TACO_GROUP_RANGES.find(([a, b]) => id >= a && id <= b);
  if (!range) throw new Error(`TACO ${id} fora das faixas de grupo`);
  return range[2];
}

interface TbcaFile {
  alimentos: Array<{
    codigo: string;
    nome: string;
    nomeTbca: string;
    grupo: string;
    url: string;
    kcal: number;
    proteina: number;
    lipideos: number;
    carboidrato: number;
    umidade: number;
    cinzas: number;
    apelidos: string[];
  }>;
}

interface PortionsFile {
  medidas: Array<{
    alimentos: string[];
    fonte: { codigo: string; nome: string };
    medidas: Array<{ rotulo: string; gramas: number; original?: string; volumeMl?: number }>;
  }>;
}

function readJson<T>(file: string): T {
  return JSON.parse(readFileSync(path.join(CATALOG_DIR, file), "utf8")) as T;
}

/**
 * Monta o catálogo a partir das fontes e confere:
 * - as duas transcrições da TACO precisam concordar em cada número (tolerância de arredondamento: 0,006);
 * - os nomes precisam coincidir (exceto truncamentos de extração anotados);
 * - os registros da TBCA precisam fechar a soma da composição centesimal (100 g ± 0,5 g);
 * - medidas e apelidos precisam apontar para alimentos existentes.
 */
export function buildCatalog(): CatalogBuild {
  const a = readRaw("taco-fonte-a.txt");
  const b = readRaw("taco-fonte-b.txt");
  const problems: string[] = [];
  const warnings: string[] = [];
  const aliases = readJson<{ apelidos: Record<string, string[]> }>("apelidos.json").apelidos;
  const foods: CatalogFood[] = [];

  for (let id = 1; id <= 597; id++) {
    if (TACO_EXCLUDED[id]) continue;
    const ra = a.get(id);
    const rb = b.get(id);
    if (!ra || !rb) {
      problems.push(`TACO ${id}: ausente em ${!ra ? "A" : "B"}`);
      continue;
    }
    if (ra.name !== rb.name && rb.name.length > 2) problems.push(`TACO ${id}: nomes diferentes (${ra.name} / ${rb.name})`);
    if (ra.name !== rb.name) warnings.push(`TACO ${id}: nome truncado na fonte B ("${rb.name}"); usado o da fonte A ("${ra.name}")`);
    const values: number[] = [];
    for (let i = 0; i < 4; i++) {
      const va = ra.values[i];
      const vb = rb.values[i];
      if ((va === null) !== (vb === null)) {
        problems.push(`TACO ${id} coluna ${i}: vazio em só uma fonte`);
        continue;
      }
      if (va === undefined || vb === undefined) {
        problems.push(`TACO ${id}: coluna ${i} ausente`);
        continue;
      }
      if (va === null || vb === null) {
        if (i === 0) problems.push(`TACO ${id}: sem energia`);
        // Macro vazio com energia informada = "NA" (não aplicável) na TACO, ex.: proteína de óleos.
        values.push(0);
        continue;
      }
      const clamped = Math.max(0, va);
      if (Math.abs(clamped - vb) > 0.006) problems.push(`TACO ${id} coluna ${i}: ${va} × ${vb}`);
      values.push(clamped);
    }
    if (values.length !== 4) continue;
    const [kcal, protein, fat, carbs] = values as [number, number, number, number];
    foods.push({
      id: `taco:${id}`,
      name: ra.name,
      group: tacoGroup(id),
      // Mesma precisão da publicação da TACO: energia inteira, macronutrientes com uma casa.
      kcal: round(kcal, 0),
      protein: round(protein, 1),
      fat: round(fat, 1),
      carbs: round(carbs, 1),
      source: "TACO",
      code: String(id),
      aliases: aliases[`taco:${id}`] ?? [],
    });
  }

  for (const t of readJson<TbcaFile>("tbca.json").alimentos) {
    const total = t.umidade + t.proteina + t.lipideos + t.carboidrato + t.cinzas;
    if (Math.abs(total - 100) > 0.5) problems.push(`TBCA ${t.codigo}: composição soma ${total.toFixed(2)} g`);
    const group = GROUPS.indexOf(t.grupo as (typeof GROUPS)[number]);
    if (group < 0) problems.push(`TBCA ${t.codigo}: grupo desconhecido ${t.grupo}`);
    foods.push({
      id: `tbca:${t.codigo}`,
      name: t.nome,
      group,
      kcal: t.kcal,
      protein: t.proteina,
      fat: t.lipideos,
      carbs: t.carboidrato,
      source: "TBCA",
      code: t.codigo,
      aliases: t.apelidos,
    });
  }

  const ids = new Set(foods.map((f) => f.id));
  if (ids.size !== foods.length) problems.push("ids repetidos no catálogo");
  for (const id of Object.keys(aliases)) if (!ids.has(id)) problems.push(`apelido para alimento inexistente: ${id}`);

  const portions: Record<string, CatalogPortion[]> = {};
  for (const entry of readJson<PortionsFile>("medidas.json").medidas) {
    for (const foodId of entry.alimentos) {
      if (!ids.has(foodId)) {
        problems.push(`medida para alimento inexistente: ${foodId}`);
        continue;
      }
      const list = (portions[foodId] ??= []);
      for (const m of entry.medidas) {
        if (!(m.gramas > 0)) problems.push(`${foodId}: medida ${m.rotulo} sem peso`);
        if (list.some((p) => p.label === m.rotulo)) problems.push(`${foodId}: medida repetida ${m.rotulo}`);
        const notes = [m.original && m.original !== m.rotulo ? `TBCA: ${m.original}` : null, m.volumeMl ? `${m.volumeMl} mL convertidos como 1 mL ≈ 1 g` : null].filter(Boolean);
        list.push({
          label: m.rotulo,
          grams: m.gramas,
          source: `TBCA ${entry.fonte.codigo} — ${entry.fonte.nome}`,
          note: notes.length ? notes.join("; ") : null,
        });
      }
    }
  }

  // Conferência de plausibilidade (não bloqueia: a TACO usa fatores de conversão específicos por alimento).
  for (const f of foods) {
    const atwater = 4 * f.protein + 4 * f.carbs + 9 * f.fat;
    if (f.kcal > 50 && Math.abs(atwater - f.kcal) / f.kcal > 0.15) warnings.push(`${f.id} ${f.name}: ${f.kcal} kcal × ${atwater.toFixed(0)} pelos fatores 4-4-9`);
  }

  return { foods, portions, problems, warnings };
}
