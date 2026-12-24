// Os eventos do jogo (RPG, Etapa 7; docs/rpg-etapa7.md): cada atividade real que rendeu algo vira um evento com
// identificador, categoria, data e hora, origem e estado. Puro: sem React e sem banco.
//
// O evento NUNCA é a origem do XP nem das moedas: eles continuam saindo do cálculo do dia (ledger.ts e engine.ts). O
// evento só registra o que aconteceu e se a luta dele já foi apresentada. Por isso ele pode ser refeito a qualquer
// momento a partir da própria atividade, com o mesmo identificador, e gravar de novo não muda nada.
import { isPlainObject, isIsoDateTime } from "../shared/validation.ts";
import { addDays, isDayKey, type DayKey } from "../time/dates.ts";
import { checkId } from "../routine/routine.ts";
import type { Category } from "./bestiario.ts";
import type { GameDay } from "./days.ts";
import type { WaveTask } from "./engine.ts";
import type { GameSources } from "./ledger.ts";
import { activityOf, journalActivityId, periodOf } from "./journal.ts";

/** De onde a atividade veio. */
export type EventOrigin = "rotina" | "alimentacao" | "treino" | "vila";
export const EVENT_CATEGORIES: readonly Category[] = ["habito", "refeicao", "treino", "missao"];
export const EVENT_ORIGINS: readonly EventOrigin[] = ["rotina", "alimentacao", "treino", "vila"];

/**
 * pendente: a luta ainda não foi apresentada · apresentado: já foi · encerrado: o dia virou (ou o evento é de antes do
 * registro) sem apresentar, e não aparece mais · desfeito: a atividade foi desmarcada e o XP saiu.
 */
export type EventState = "pendente" | "apresentado" | "encerrado" | "desfeito";
export const EVENT_STATES: readonly EventState[] = ["pendente", "apresentado", "encerrado", "desfeito"];

/** Um evento gravado (store `gameEvents`, chave `id`). */
export interface GameEvent {
  /** A chave da recompensa, única por atividade e período (ver Award.key): `rotina:…`, `refeicao:…`, `treino:…`, `missao:…`. */
  id: string;
  category: Category;
  origin: EventOrigin;
  /** O nome da atividade quando foi concluída. */
  name: string;
  /** O dia lógico (vira às 04:00) em que ela contou. */
  dayKey: DayKey;
  /** A data e a hora do gesto que a concluiu. */
  at: string;
  state: EventState;
  /** Quando a luta foi apresentada; null se nunca foi. Sobrevive a desmarcar e marcar de novo. */
  shownAt: string | null;
  updatedAt: string;
}

/** Uma atividade concluída, lida das abas: tudo o que o evento precisa, e o que a luta mostra dela. */
export interface ActivityDone {
  id: string;
  category: Category;
  origin: EventOrigin;
  name: string;
  dayKey: DayKey;
  /** null quando a atividade não guarda mais o horário (uma tarefa já excluída, por exemplo). */
  at: string | null;
  /** Quem ela é na luta: o inimigo da onda (`WaveTask.key`) ou, fora da onda, o próprio `id`. */
  foe: string;
  /** Se ela é um inimigo da onda do dia (conta no placar e no dia perfeito). */
  wave: boolean;
  /** Só para mostrar na luta: já está no nível, pelo cálculo de sempre. */
  xp: number;
}

const iso = (v: string | null | undefined): string | null => (isIsoDateTime(v) ? (v as string) : null);

/** Todas as atividades que renderam algo, do primeiro dia a hoje. Uma por recompensa; sem recompensa, sem evento. */
export function activitiesOf(days: readonly GameDay[], src: GameSources): ActivityDone[] {
  const items = new Map(src.routineItems.map((i) => [i.activity, i]));
  const checks = new Map(src.routineChecks.map((c) => [c.id, c]));
  const sessions = new Map(src.sessions.map((s) => [s.id, s]));
  const missions = new Map((src.missions ?? []).map((m) => [m.id, m]));
  const meals = new Map(src.dayMeals.filter((m) => m.planMealId !== null).map((m) => [`${m.planMealId}|${m.dayKey}`, m]));
  const journal = new Map((src.journal ?? []).map((r) => [r.id, r]));

  const out: ActivityDone[] = [];
  for (const day of days) {
    const { dayKey } = day;
    const kept = journal.get(`dia:${dayKey}`);
    const changes = kept?.kind === "dia" ? kept.changes : [];
    const fallen = new Map(day.wave.filter((t) => t.status === "feito").map((t) => [t.key, t]));
    // O treino do dia é o primeiro que rendeu nele; os outros cobrem dias diferentes da semana.
    let trained = false;
    for (const a of day.awards) {
      const base = { id: a.key, dayKey, xp: a.xp };
      const rest = a.key.slice(a.key.indexOf(":") + 1);
      if (a.key.startsWith("rotina:")) {
        const activity = activityOf(a.key);
        const period = periodOf(a.key).split("@")[0]!;
        const item = items.get(activity);
        const award = changes.find((c) => c.activity === activity)?.award ?? null;
        const task = period === dayKey ? (fallen.get(award?.task?.key ?? "") ?? (item && fallen.get(`rotina:${item.id}`))) : undefined;
        const left = journal.get(journalActivityId(activity));
        const check = (item && checks.get(checkId(item.id, period))) ?? (left?.kind === "atividade" ? left.last?.checks.find((c) => c.periodKey === period) : undefined);
        const name = task?.name ?? item?.name ?? (left?.kind === "atividade" ? (left.last?.name ?? left.names.at(-1)) : undefined) ?? "Tarefa da Rotina";
        out.push({ ...base, category: "habito", origin: "rotina", name, at: check?.lastDay === dayKey ? iso(check.lastAt) : null, foe: task?.key ?? a.key, wave: task !== undefined });
      } else if (a.key.startsWith("refeicao:")) {
        const task = fallen.get(`refeicao:${rest.slice(0, rest.lastIndexOf("|"))}`);
        const meal = meals.get(rest);
        out.push({ ...base, category: "refeicao", origin: "alimentacao", name: task?.name ?? meal?.name ?? "Refeição", at: iso(meal?.statusAt ?? meal?.updatedAt), foe: task?.key ?? a.key, wave: task !== undefined });
      } else if (a.key.startsWith("treino:")) {
        const task: WaveTask | undefined = trained ? undefined : fallen.get(`treino:${dayKey}`);
        trained ||= task !== undefined;
        const s = sessions.get(rest);
        out.push({ ...base, category: "treino", origin: "treino", name: task?.name ?? (s?.dayName || "Treino"), at: iso(s?.finishedAt ?? s?.startedAt), foe: task?.key ?? a.key, wave: task !== undefined });
      } else if (a.key.startsWith("missao:")) {
        const m = missions.get(a.key);
        out.push({ ...base, category: "missao", origin: "vila", name: m?.title ?? "Missão", at: iso(m?.updatedAt), foe: a.key, wave: false });
      }
    }
  }
  return out;
}

/** Uma atividade de hoje com o estado da luta dela. */
export interface TodayEvent extends ActivityDone {
  state: EventState;
}

/** As atividades de hoje que têm evento gravado, na ordem em que aconteceram. Sem registro, sem luta a mais. */
export function eventsOfToday(done: readonly ActivityDone[], events: readonly GameEvent[], today: DayKey): TodayEvent[] {
  const states = new Map(events.map((e) => [e.id, e.state]));
  return done
    .filter((a) => a.dayKey === today && states.has(a.id))
    .map((a) => ({ ...a, state: states.get(a.id)! }))
    .sort((a, b) => (a.at ?? "").localeCompare(b.at ?? ""));
}

/** Os que ainda esperam a luta, mas o aparelho já mostrou: o app fechou entre guardar o encontro e guardar o evento. */
export const alreadyShown = (events: readonly TodayEvent[], shown: (foe: string) => boolean): string[] => events.filter((e) => e.state === "pendente" && shown(e.foe)).map((e) => e.id);

/** Quantos dias para trás são conferidos por inteiro; antes disso, só se completa o que falta e se fecha o que ficou aberto. */
export const EVENT_WINDOW_DAYS = 31;
export const windowStart = (today: DayKey): DayKey => addDays(today, -EVENT_WINDOW_DAYS);

/**
 * O que precisa ser gravado para o registro dizer o que as atividades dizem. Repetir com o resultado já gravado não muda
 * nada. `stored`: os eventos da janela e os que ficaram pendentes ou desfeitos em qualquer dia; `known`: os identificadores
 * de todos os que existem.
 */
export function reconcile(stored: readonly GameEvent[], known: ReadonlySet<string>, done: readonly ActivityDone[], today: DayKey, now: Date): GameEvent[] {
  const byId = new Map(stored.map((e) => [e.id, e]));
  const stamp = now.toISOString();
  const out: GameEvent[] = [];
  const derived = new Set<string>();
  for (const a of done) {
    if (a.dayKey > today || derived.has(a.id)) continue;
    derived.add(a.id);
    const e = byId.get(a.id);
    const past = a.dayKey < today;
    if (!e) {
      // existe, mas é antigo e já está resolvido
      if (known.has(a.id)) continue;
      out.push({ id: a.id, category: a.category, origin: a.origin, name: a.name, dayKey: a.dayKey, at: a.at ?? stamp, state: past ? "encerrado" : "pendente", shownAt: null, updatedAt: stamp });
      continue;
    }
    const redone = e.state === "desfeito";
    const open: EventState = e.shownAt !== null ? "apresentado" : past ? "encerrado" : "pendente";
    const state = redone || e.state === "pendente" ? open : e.state;
    if (state === e.state && e.dayKey === a.dayKey) continue;
    out.push({ ...e, dayKey: a.dayKey, ...(redone ? { name: a.name, at: a.at ?? stamp } : {}), state, updatedAt: stamp });
  }
  const from = windowStart(today);
  for (const e of stored) {
    if (derived.has(e.id) || e.state === "desfeito" || e.dayKey > today) continue;
    // Fora da janela nada é desfeito: só se encerra o que ficou esperando.
    if (e.dayKey >= from) out.push({ ...e, state: "desfeito", updatedAt: stamp });
    else if (e.state === "pendente") out.push({ ...e, state: "encerrado", updatedAt: stamp });
  }
  return out;
}

/** A luta foi apresentada; null se não havia nada a apresentar (já foi, foi desfeito ou o dia virou). */
export const presented = (e: GameEvent, now: Date): GameEvent | null => (e.state === "pendente" ? { ...e, state: "apresentado", shownAt: now.toISOString(), updatedAt: now.toISOString() } : null);

const isText = (v: unknown): v is string => typeof v === "string" && v.length > 0;
const ORIGIN_OF: Record<Category, EventOrigin> = { habito: "rotina", refeicao: "alimentacao", treino: "treino", missao: "vila" };
const PREFIX_OF: Record<Category, string> = { habito: "rotina:", refeicao: "refeicao:", treino: "treino:", missao: "missao:" };

export function isGameEvent(v: unknown): v is GameEvent {
  if (!isPlainObject(v) || !isText(v.id) || !isText(v.name) || !isDayKey(v.dayKey)) return false;
  if (!EVENT_CATEGORIES.includes(v.category as Category) || v.origin !== ORIGIN_OF[v.category as Category] || !v.id.startsWith(PREFIX_OF[v.category as Category])) return false;
  if (!EVENT_STATES.includes(v.state as EventState) || !isIsoDateTime(v.at) || !isIsoDateTime(v.updatedAt)) return false;
  if (v.shownAt !== null && !isIsoDateTime(v.shownAt)) return false;
  return v.state === "apresentado" ? v.shownAt !== null : v.state === "desfeito" || v.shownAt === null;
}
