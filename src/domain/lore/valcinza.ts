// Conteúdo do universo Valcinza aprovado na Etapa 1 (dados estáticos, sem regras de jogo).

export const WORLD_NAME = "Valcinza";

export const PREMISE: readonly string[] = [
  "Em Valcinza, toda força nascia do Lume, uma chama que se alimentava da constância das pessoas: não de grandes feitos, mas do que era feito todos os dias.",
  "Quando os reinos passaram a buscar poder sem pausa, o Lume se esgotou e o Eclipse Cinzento cobriu a terra.",
  "Você é um Portador do Lume: alguém que reacende a chama pela disciplina cotidiana e que sabe que ela também precisa de descanso para não se consumir.",
];

export interface ClassInfo {
  id: "sentinela" | "andarilho" | "tecelao";
  name: string;
  affinity: readonly [string, string];
}

export const CLASSES: readonly ClassInfo[] = [
  { id: "sentinela", name: "Sentinela", affinity: ["Força", "Disciplina"] },
  { id: "andarilho", name: "Andarilho", affinity: ["Resistência", "Vitalidade"] },
  { id: "tecelao", name: "Tecelão do Lume", affinity: ["Técnica", "Vitalidade"] },
];

export interface Region {
  name: string;
  minLevel: number;
}

export const REGIONS: readonly Region[] = [
  { name: "O Limiar", minLevel: 1 },
  { name: "Charco de Cinzalume", minLevel: 5 },
  { name: "Floresta de Ferrocasca", minLevel: 10 },
  { name: "Ulthen, a Cidadela Submersa", minLevel: 20 },
  { name: "Agulhas de Vidro Negro", minLevel: 30 },
  { name: "Pináculo do Alvorecer", minLevel: 40 },
];

/** Região correspondente a um nível (a última cuja faixa começa até esse nível). */
export function regionForLevel(level: number): Region {
  let current = REGIONS[0] as Region;
  for (const r of REGIONS) if (level >= r.minLevel) current = r;
  return current;
}
