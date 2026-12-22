// Os seis atributos do herói (RPG, Etapa 1; docs/jogo.md): cada atividade concluída dá XP a um atributo só, com uma
// chave única. Atributo não perde XP. Puro: sem React e sem banco.
import { ATTRIBUTE_CURVE, attributeCost } from "./rules.ts";

export const ATTRIBUTES = ["forca", "inteligencia", "sabedoria", "disciplina", "social", "vitalidade"] as const;
export type AttributeId = (typeof ATTRIBUTES)[number];

/** O atributo do item da Rotina que não escolheu nenhum. */
export const DEFAULT_ATTRIBUTE: AttributeId = "disciplina";

export const ATTRIBUTE_NAMES: Record<AttributeId, string> = {
  forca: "Força",
  inteligencia: "Inteligência",
  sabedoria: "Sabedoria",
  disciplina: "Disciplina",
  social: "Social",
  vitalidade: "Vitalidade",
};

/** O que faz cada um evoluir (na folha da Rotina e na tela Evolução). */
export const ATTRIBUTE_HINTS: Record<AttributeId, string> = {
  forca: "Treinos e atividades físicas",
  inteligencia: "Estudos e aprendizado",
  sabedoria: "Leitura e desenvolvimento pessoal",
  disciplina: "Organização e hábitos gerais",
  social: "Atividades com outras pessoas",
  vitalidade: "Refeições e cuidados pessoais",
};

export const isAttributeId = (v: unknown): v is AttributeId => ATTRIBUTES.includes(v as AttributeId);

/** XP dado a um atributo por uma atividade concluída. A mesma chave nunca conta duas vezes. */
export interface Award {
  /** `rotina:<atividade>|<período>`, `treino:<sessão>`, `refeicao:<refeição do plano>|<dia>` ou `missao:<dia da oferta>`. */
  key: string;
  attribute: AttributeId;
  xp: number;
}

export interface AttributeState {
  id: AttributeId;
  level: number;
  /** XP na barra do nível atual. */
  xp: number;
  /** XP que o próximo nível pede. */
  xpMax: number;
  /** Tudo o que o atributo já ganhou. */
  total: number;
}

export function attributeFromTotal(id: AttributeId, total: number): AttributeState {
  let level = ATTRIBUTE_CURVE.firstLevel;
  let xp = total;
  while (xp >= attributeCost(level)) {
    xp -= attributeCost(level);
    level += 1;
  }
  return { id, level, xp, xpMax: attributeCost(level), total };
}

/** Os seis atributos, na ordem de ATTRIBUTES. */
export function attributeStates(days: ReadonlyArray<{ awards: readonly Award[] }>): AttributeState[] {
  const totals = new Map<AttributeId, number>(ATTRIBUTES.map((a) => [a, 0]));
  const seen = new Set<string>();
  for (const day of days) {
    for (const a of day.awards) {
      if (seen.has(a.key)) continue;
      seen.add(a.key);
      totals.set(a.attribute, totals.get(a.attribute)! + a.xp);
    }
  }
  return ATTRIBUTES.map((id) => attributeFromTotal(id, totals.get(id)!));
}

/** Topo da escala do radar: o próximo múltiplo de 5 acima do maior nível (no mínimo 5). */
export function radarScale(states: readonly AttributeState[]): number {
  const top = Math.max(1, ...states.map((s) => s.level));
  return Math.max(5, Math.ceil(top / 5) * 5);
}

export interface EvolutionEntry {
  dayKey: string;
  xpGained: number;
  /** Perda pelo que ficou por fazer. */
  xpLost: number;
  /** Perda pela queda; null se o herói não caiu. */
  xpFall: number | null;
  /** O que o dia somou à barra, já com as perdas. */
  balance: number;
  /** Nível geral antes e depois do dia. */
  from: number;
  to: number;
  attributes: Array<{ id: AttributeId; xp: number; from: number; to: number }>;
  /** Tarefas tiradas ou facilitadas no dia sem estarem feitas: ele não conta como perfeito. */
  withdrawn: string[];
}

/** Histórico de evolução: os dias em que algo mudou, do mais recente para o mais antigo. */
export function evolutionHistory(
  days: ReadonlyArray<{ dayKey: string; awards: readonly Award[]; withdrawn?: ReadonlyArray<{ name: string }> }>,
  results: ReadonlyArray<{ xpGained: number; xpLost: number; xpFall: number; knockedOut: boolean; levelAfter: number }>,
): EvolutionEntry[] {
  const totals = new Map<AttributeId, number>();
  const seen = new Set<string>();
  const out: EvolutionEntry[] = [];
  let level = 1;
  days.forEach((day, i) => {
    const r = results[i];
    if (!r) return;
    const gained = new Map<AttributeId, number>();
    for (const a of day.awards) {
      if (seen.has(a.key)) continue;
      seen.add(a.key);
      gained.set(a.attribute, (gained.get(a.attribute) ?? 0) + a.xp);
    }
    const attributes = ATTRIBUTES.filter((id) => gained.has(id)).map((id) => {
      const before = totals.get(id) ?? 0;
      const xp = gained.get(id)!;
      totals.set(id, before + xp);
      return { id, xp, from: attributeFromTotal(id, before).level, to: attributeFromTotal(id, before + xp).level };
    });
    const entry = { dayKey: day.dayKey, xpGained: r.xpGained, xpLost: r.xpLost, xpFall: r.knockedOut ? r.xpFall : null, balance: r.xpGained - r.xpLost - r.xpFall, from: level, to: r.levelAfter, attributes, withdrawn: (day.withdrawn ?? []).map((w) => w.name) };
    level = r.levelAfter;
    if (entry.xpGained > 0 || entry.xpLost > 0 || r.knockedOut || entry.to !== entry.from || attributes.length > 0) out.push(entry);
  });
  return out.reverse();
}
