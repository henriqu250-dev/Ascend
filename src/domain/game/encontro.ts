// Jogo: o que cada visita à aba Jogo apresenta e o que fica lembrado (docs/monstros-animacao.md, seção 7.1).
// Puro: recebe o registro do que já foi mostrado hoje e o estado da onda, devolve os atos em ordem. Cada ato conta
// como mostrado quando começa (markStarted). O registro é deste aparelho (store `meta`), fora do backup.
import { isPlainObject } from "../shared/validation.ts";
import { isDayKey, type DayKey } from "../time/dates.ts";
import type { TaskStatus } from "./engine.ts";

export const ENCOUNTER_KEY = "game-encounter";

export interface EncounterSeen {
  key: typeof ENCOUNTER_KEY;
  /** O dia lógico (vira às 04:00) a que este registro se refere. */
  dayKey: DayKey;
  /** Tarefas cuja entrada já começou hoje. */
  entered: string[];
  bossIntro: boolean;
  bossDefeatShown: boolean;
  /** A cobrança de ontem (monstros das tarefas perdidas atacando) já começou. */
  chargeShown: boolean;
  /** Último estado de cada tarefa já apresentada (para saber o que foi derrubado desde então). */
  statuses: Record<string, TaskStatus>;
  /** Os monstros de pé na tela, na ordem, na última vez que a tela foi vista (para o golpe ir ao lugar certo). */
  order: string[];
}

export interface VisitInput {
  dayKey: DayKey;
  /** A onda de hoje, na ordem. */
  tasks: readonly { key: string; status: TaskStatus }[];
  /** Pendentes com lugar na tela, na ordem (os do "+N" ficam de fora). */
  visible: readonly string[];
  boss: "lutando" | "derrotado" | null;
  /** Ontem: as tarefas perdidas (na ordem da onda) e quanto XP o dia tirou. */
  /** `fell`: a vida zerou (a queda da regra que já existia). */
  yesterday: { missed: readonly string[]; loss: number; fell?: boolean } | null;
  /** Feitas hoje com a luta por mostrar, mesmo que nunca tenham sido vistas de pé (Etapa 7). Sem isso, só cai quem foi visto. */
  owed?: readonly string[];
  /** As de `owed` com lugar em campo agora; as outras esperam a vez. */
  arriving?: readonly string[];
}

export type Act =
  | { id: "cobranca"; kind: "charge"; keys: string[]; amount: number; fell?: boolean }
  | { id: "chefe:intro"; kind: "bossIntro" }
  | { id: `golpe:${string}`; kind: "strike"; key: string }
  | { id: "chefe:derrota"; kind: "bossDefeat" }
  | { id: `entrada:${string}`; kind: "entrance"; key: string };

/** Quantos monstros de ontem atacam na cobrança, no máximo. */
export const CHARGE_MAX = 3;

const STATUSES: readonly TaskStatus[] = ["feito", "pendente", "perdido", "coberto"];

export function emptySeen(dayKey: DayKey): EncounterSeen {
  return { key: ENCOUNTER_KEY, dayKey, entered: [], bossIntro: false, bossDefeatShown: false, chargeShown: false, statuses: {}, order: [] };
}

const isStringList = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === "string");

export function isEncounterSeen(v: unknown): v is EncounterSeen {
  if (!isPlainObject(v)) return false;
  if (Object.keys(v).sort().join(",") !== "bossDefeatShown,bossIntro,chargeShown,dayKey,entered,key,order,statuses") return false;
  if (v.key !== ENCOUNTER_KEY || !isDayKey(v.dayKey)) return false;
  if (!isStringList(v.entered) || !isStringList(v.order)) return false;
  if (typeof v.bossIntro !== "boolean" || typeof v.bossDefeatShown !== "boolean" || typeof v.chargeShown !== "boolean") return false;
  return isPlainObject(v.statuses) && Object.values(v.statuses).every((s) => STATUSES.includes(s as TaskStatus));
}

/** O registro vale só para o dia dele: outro dia começa do zero. */
export function seenForDay(stored: EncounterSeen | null, dayKey: DayKey): EncounterSeen {
  return stored && stored.dayKey === dayKey ? stored : emptySeen(dayKey);
}

/** A luta que falta mostrar de quem foi feita sem nunca ter sido vista de pé. */
const unseen = (seen: EncounterSeen, input: VisitInput, key: string): boolean =>
  seen.statuses[key] === undefined && (input.owed?.includes(key) ?? false) && input.tasks.some((t) => t.key === key && t.status === "feito");

/** Pode levar o golpe agora: foi vista de pé, ou acabou de ter a vez dela em campo. */
export const canFall = (seen: EncounterSeen, input: VisitInput, key: string): boolean =>
  input.tasks.some((t) => t.key === key && awaitingStrike(seen, t)) || ((input.arriving?.includes(key) ?? false) && unseen(seen, input, key));

/** Pode entrar em campo agora: está pendente com lugar, ou já foi feita e chega para lutar. */
export const canEnter = (seen: EncounterSeen, input: VisitInput, key: string): boolean =>
  !seen.entered.includes(key) && (input.visible.includes(key) || ((input.arriving?.includes(key) ?? false) && unseen(seen, input, key)));

/** Ainda há lutas esperando lugar em campo. */
export const moreToCome = (seen: EncounterSeen, input: VisitInput): boolean => (input.owed ?? []).some((k) => !input.arriving?.includes(k) && unseen(seen, input, k));

/** Os atos desta visita, em ordem: cobrança, chefe, chegada de quem já foi feita, golpes, derrota do chefe, entradas. */
export function planVisit(seen: EncounterSeen, input: VisitInput): Act[] {
  const acts: Act[] = [];
  const y = input.yesterday;
  if (!seen.chargeShown && y && (y.loss > 0 || y.fell)) acts.push({ id: "cobranca", kind: "charge", keys: y.missed.slice(0, CHARGE_MAX), amount: y.loss, ...(y.fell ? { fell: true } : {}) });
  if (input.boss === "lutando" && !seen.bossIntro) acts.push({ id: "chefe:intro", kind: "bossIntro" });
  for (const key of input.arriving ?? []) if (!input.visible.includes(key) && canEnter(seen, input, key)) acts.push({ id: `entrada:${key}`, kind: "entrance", key });
  const fallen = input.tasks.filter((t) => canFall(seen, input, t.key)).map((t) => t.key);
  const rank = (k: string) => {
    const i = seen.order.indexOf(k);
    return i < 0 ? seen.order.length + fallen.indexOf(k) : i;
  };
  for (const key of [...fallen].sort((a, b) => rank(a) - rank(b))) acts.push({ id: `golpe:${key}`, kind: "strike", key });
  if (input.boss === "derrotado" && !seen.bossDefeatShown && !moreToCome(seen, input)) acts.push({ id: "chefe:derrota", kind: "bossDefeat" });
  for (const key of input.visible) if (!seen.entered.includes(key)) acts.push({ id: `entrada:${key}`, kind: "entrance", key });
  return acts;
}

/** O ato começou: passa a contar como mostrado. */
export function markStarted(seen: EncounterSeen, act: Act, _input: VisitInput): EncounterSeen {
  switch (act.kind) {
    case "charge":
      return { ...seen, chargeShown: true };
    case "bossIntro":
      return { ...seen, bossIntro: true };
    case "bossDefeat":
      return { ...seen, bossDefeatShown: true };
    case "strike":
      return { ...seen, statuses: { ...seen.statuses, [act.key]: "feito" } };
    case "entrance":
      return {
        ...seen,
        entered: seen.entered.includes(act.key) ? seen.entered : [...seen.entered, act.key],
        statuses: { ...seen.statuses, [act.key]: "pendente" },
      };
  }
}

/** Esperando o golpe: foi vista de pé e já está feita, mas o golpe ainda não começou. */
export const awaitingStrike = (seen: EncounterSeen, t: { key: string; status: TaskStatus }): boolean => t.status === "feito" && seen.statuses[t.key] === "pendente";

/**
 * Atualiza o registro com o que a tela mostra agora: tarefa já apresentada que voltou a ficar pendente (foi
 * desmarcada) volta a "pendente" (pode ser derrubada de novo), tarefas apagadas saem e a ordem da tela é guardada,
 * com quem ainda espera o golpe no lugar onde estava (mesmo que o app feche antes do golpe começar).
 */
export function observe(seen: EncounterSeen, input: VisitInput): EncounterSeen {
  const now = new Map(input.tasks.map((t) => [t.key, t.status]));
  const statuses: Record<string, TaskStatus> = {};
  for (const [key, status] of Object.entries(seen.statuses)) {
    const current = now.get(key);
    // feita antes de entrar e desmarcada depois: nunca foi vista de pé, e ainda vai entrar
    if (current === undefined || (current === "pendente" && !seen.entered.includes(key))) continue;
    statuses[key] = current === "pendente" ? "pendente" : status;
  }
  const order = input.tasks.filter((t) => input.visible.includes(t.key) || awaitingStrike(seen, t)).map((t) => t.key);
  return { ...seen, statuses, order };
}

/** Pular ou "reduzir movimento": tudo o que a visita apresentaria passa a contar como mostrado. */
export function finishAll(seen: EncounterSeen, input: VisitInput): EncounterSeen {
  let s = seen;
  const all = { ...input, arriving: input.owed };
  for (const act of planVisit(s, all)) s = markStarted(s, act, all);
  return observe(s, input);
}

/**
 * Junta o registro guardado com o que chega (duas abas do navegador podem gravar): no mesmo dia, o que qualquer uma
 * mostrou conta; um dia mais novo vence; um registro atrasado de um dia velho não apaga o de hoje.
 */
export function mergeSeen(stored: EncounterSeen | null, incoming: EncounterSeen): EncounterSeen {
  if (!stored || stored.dayKey < incoming.dayKey) return incoming;
  if (stored.dayKey > incoming.dayKey) return stored;
  return {
    key: ENCOUNTER_KEY,
    dayKey: incoming.dayKey,
    entered: [...stored.entered, ...incoming.entered.filter((k) => !stored.entered.includes(k))],
    bossIntro: stored.bossIntro || incoming.bossIntro,
    bossDefeatShown: stored.bossDefeatShown || incoming.bossDefeatShown,
    chargeShown: stored.chargeShown || incoming.chargeShown,
    statuses: { ...stored.statuses, ...incoming.statuses },
    order: [...incoming.order],
  };
}
