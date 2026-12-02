// Rotas por hash (#/treino): funcionam em hospedagem estática e offline. Sem React aqui.

export const TAB_ROUTES = ["inicio", "alimentacao", "treino", "rotina", "jornada"] as const;
export type TabRoute = (typeof TAB_ROUTES)[number];
export type RouteId = TabRoute | "ajustes" | "nao-encontrado";
export type NavigableRoute = Exclude<RouteId, "nao-encontrado">;

const KNOWN: readonly string[] = [...TAB_ROUTES, "ajustes"];

export function parseHash(hash: string): RouteId {
  const path = (hash.replace(/^#\/?/, "").split(/[?#]/)[0] ?? "").replace(/\/+$/, "");
  if (path === "") return "inicio";
  return KNOWN.includes(path) ? (path as RouteId) : "nao-encontrado";
}

export function hrefFor(route: NavigableRoute): string {
  return `#/${route}`;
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
  jornada: "Jornada",
  ajustes: "Ajustes",
  "nao-encontrado": "Página não encontrada",
};

export function documentTitle(route: RouteId): string {
  return route === "inicio" ? "ASCEND" : `${ROUTE_TITLES[route]} — ASCEND`;
}
