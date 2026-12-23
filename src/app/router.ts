// Rotas por hash (#/treino, #/alimentacao/dietas?dieta=…): funcionam em hospedagem estática e offline.
// Sem React aqui.

export const TAB_ROUTES = ["inicio", "alimentacao", "treino", "rotina", "jogo"] as const;
export type TabRoute = (typeof TAB_ROUTES)[number];
export type RouteId = TabRoute | "ajustes" | "nao-encontrado";
export type NavigableRoute = Exclude<RouteId, "nao-encontrado">;

export const NUTRITION_SECTIONS = ["dia", "dietas", "alimentos", "historico"] as const;
export type NutritionSection = (typeof NUTRITION_SECTIONS)[number];

/** Treino (Fase 2): semana, fichas, histórico, exercícios e a tela do treino em andamento. */
export const TRAINING_SECTIONS = ["semana", "fichas", "historico", "exercicios", "sessao"] as const;
export type TrainingSection = (typeof TRAINING_SECTIONS)[number];

/** Jogo: a onda de hoje, o Equipamento (atalho da espada), a Casa (casinha), a Lojinha (barraquinha), a Evolução, as Missões e a Vila. */
export const GAME_SECTIONS = ["onda", "equipamento", "casa", "loja", "evolucao", "missoes", "vila", "inventario", "moedas"] as const;
export type GameSection = (typeof GAME_SECTIONS)[number];

/** Endereços antigos que continuam funcionando, por tela. */
const SECTION_ALIASES: Partial<Record<RouteId, Record<string, string>>> = { alimentacao: { plano: "dietas" } };

const KNOWN: readonly string[] = [...TAB_ROUTES, "ajustes"];
const SUBSECTIONS: Partial<Record<RouteId, readonly string[]>> = { alimentacao: NUTRITION_SECTIONS, treino: TRAINING_SECTIONS, jogo: GAME_SECTIONS };

export interface AppLocation {
  route: RouteId;
  /** Seção dentro da tela (ex.: "dietas" na Alimentação); null quando a tela não tem seções. */
  section: string | null;
  params: Record<string, string>;
}

const NOT_FOUND: AppLocation = { route: "nao-encontrado", section: null, params: {} };

export function parseLocation(hash: string): AppLocation {
  const raw = hash.replace(/^#\/?/, "");
  const q = raw.indexOf("?");
  const path = q >= 0 ? raw.slice(0, q) : raw;
  const params = Object.fromEntries(new URLSearchParams(q >= 0 ? raw.slice(q + 1) : ""));
  const segments = path.split("/").filter(Boolean);
  const first = segments[0] ?? "";
  if (first === "") return { route: "inicio", section: null, params };
  // A Jornada (RPG) foi removida em dez/2026: endereços antigos levam ao Início.
  if (first === "jornada") return { route: "inicio", section: null, params: {} };
  if (!KNOWN.includes(first)) return NOT_FOUND;
  const sections = SUBSECTIONS[first as RouteId];
  if (sections) {
    const requested = segments[1];
    const section = (requested ? (SECTION_ALIASES[first as RouteId]?.[requested] ?? requested) : sections[0]) ?? null;
    if (segments.length > 2 || (section !== null && !sections.includes(section))) return NOT_FOUND;
    return { route: first as RouteId, section, params };
  }
  if (segments.length > 1) return NOT_FOUND;
  return { route: first as RouteId, section: null, params };
}

export function parseHash(hash: string): RouteId {
  return parseLocation(hash).route;
}

export function hrefFor(route: NavigableRoute): string {
  return `#/${route}`;
}

function query(params: Record<string, string | undefined>): string {
  const entries = Object.entries(params).filter((e): e is [string, string] => e[1] !== undefined && e[1] !== "");
  return entries.length ? `?${new URLSearchParams(entries).toString()}` : "";
}

export function nutritionHref(section: NutritionSection = "dia", params: Record<string, string | undefined> = {}): string {
  return `#/alimentacao${section === "dia" ? "" : `/${section}`}${query(params)}`;
}

export function trainingHref(section: TrainingSection = "semana", params: Record<string, string | undefined> = {}): string {
  return `#/treino${section === "semana" ? "" : `/${section}`}${query(params)}`;
}

export function gameHref(section: GameSection = "onda"): string {
  return `#/jogo${section === "onda" ? "" : `/${section}`}`;
}

/** Aba destacada na navegação para cada rota (Ajustes e páginas inexistentes não destacam nenhuma). */
export function tabFor(route: RouteId): TabRoute | null {
  return (TAB_ROUTES as readonly string[]).includes(route) ? (route as TabRoute) : null;
}

export const ROUTE_TITLES: Record<RouteId, string> = {
  inicio: "Início",
  alimentacao: "Alimentação",
  treino: "Treino",
  rotina: "Rotina",
  jogo: "Jogo",
  ajustes: "Ajustes",
  "nao-encontrado": "Página não encontrada",
};

/** Área (e cor) de cada tela. */
export type Area = "neutra" | "alimentacao" | "treino" | "rotina";
export function areaFor(route: RouteId): Area {
  return route === "alimentacao" || route === "treino" || route === "rotina" ? route : "neutra";
}

export function documentTitle(route: RouteId): string {
  return route === "inicio" ? "ASCEND" : `${ROUTE_TITLES[route]} — ASCEND`;
}
