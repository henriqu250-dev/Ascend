// Formato compacto do índice da biblioteca: uma lista por exercício, sem repetir nomes de campos nem
// o que dá para derivar (grupo, grupos secundários, prefixo do id, créditos). Mantém o índice pequeno
// dentro do app. O gerador (tools/exercises/build.ts) codifica; o app decodifica uma vez ao abrir.
import { MUSCLE_GROUP_OF, groupsOf } from "../../domain/training/taxonomy.ts";
import type { Equipment, ExerciseCategory, Execution, LibraryExercise, Level, LoadMode, Measure, Mechanic, MovementPattern, Muscle } from "../../domain/training/types.ts";

/**
 * [slug, nome, nome em inglês ("" = igual ao da fonte), outros nomes, nome na fonte, equipamento,
 *  registro, principais, secundários, acessórios, categoria, mecânica, padrão, execução, carga,
 *  nível ("" = sem), família ("" = sem), crédito ("fedb" ou "wger:<autor>")]
 */
export type IndexRow = readonly [
  string,
  string,
  string,
  readonly string[],
  string,
  string,
  string,
  readonly string[],
  readonly string[],
  readonly string[],
  string,
  string,
  string,
  string,
  string,
  string,
  string,
  string,
];

export function creditOf(key: string): string {
  if (key === "fedb") return "Free Exercise DB (Unlicense)";
  if (key.startsWith("wger:")) return `wger, ${key.slice(5) || "colaboradores"} (CC BY-SA 4.0)`;
  throw new Error(`crédito desconhecido: ${key}`);
}

export function creditKeyOf(credit: string): string {
  if (credit === "Free Exercise DB (Unlicense)") return "fedb";
  const m = /^wger, (.*) \(CC BY-SA 4\.0\)$/.exec(credit);
  if (m) return `wger:${m[1] === "colaboradores" ? "" : m[1]}`;
  throw new Error(`crédito sem código: ${credit}`);
}

export function encodeEntry(e: LibraryExercise): IndexRow {
  return [
    e.id.slice(4),
    e.name,
    e.nameEn === e.sourceName ? "" : e.nameEn,
    e.altNames,
    e.sourceName,
    e.equipment,
    e.measure,
    e.muscles.primary,
    e.muscles.secondary,
    e.accessories,
    e.category,
    e.mechanic,
    e.pattern,
    e.execution,
    e.loadMode,
    e.level ?? "",
    e.family ?? "",
    creditKeyOf(e.credits[0]!),
  ];
}

export function decodeEntry(r: IndexRow): LibraryExercise {
  const primary = r[7] as Muscle[];
  const secondary = r[8] as Muscle[];
  const primaryGroups = groupsOf(primary);
  return {
    id: `lib:${r[0]}`,
    name: r[1],
    nameEn: r[2] || r[4],
    altNames: [...r[3]],
    sourceName: r[4],
    group: MUSCLE_GROUP_OF[primary[0]!],
    equipment: r[5] as Equipment,
    measure: r[6] as Measure,
    muscles: { primary: [...primary], secondary: [...secondary] },
    secondary: groupsOf(secondary).filter((g) => !primaryGroups.includes(g)),
    accessories: [...(r[9] as Equipment[])],
    category: r[10] as ExerciseCategory,
    mechanic: r[11] as Mechanic,
    pattern: r[12] as MovementPattern,
    execution: r[13] as Execution,
    loadMode: r[14] as LoadMode,
    level: (r[15] || null) as Level | null,
    family: r[16] || null,
    credits: [creditOf(r[17])],
    media: [],
    retired: false,
    replacedBy: null,
  };
}
