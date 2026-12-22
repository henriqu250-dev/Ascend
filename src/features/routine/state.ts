// Estado e ações da Rotina. Os itens e as marcações dos períodos de agora ficam em memória; cada
// marcação é gravada na hora do toque (a animação é só o caminho até o estado novo).
import { useEffect } from "react";
import { useNow } from "../../app/hooks.ts";
import type { AppServices } from "../../app/services.ts";
import { closePastDays, identitySources, keepBeforeChange } from "../game/load.ts";
import { completedByEdit, earnsAgainOn as earnsAgain, awardsOf, identityCandidates, returningChecks, routineAwardKey, type IdentityCandidate } from "../../domain/game/journal.ts";
import { GAME } from "../../domain/game/rules.ts";
import { settingsStore } from "../../app/state.ts";
import { RoutineConflict, type RoutineRepository } from "../../data/repositories/routineRepository.ts";
import { applyItemInput, checkId, checkKeyFor, currentKeys, itemFromInput, moved, nextCheck, nextOrder, rowsFor } from "../../domain/routine/routine.ts";
import type { RoutineCheck, RoutineItem, RoutineItemInput, RoutinePeriod, RoutineRow } from "../../domain/routine/types.ts";
import { deviceTimeZone, formatTime, logicalDayKey, minutesOf, type DayKey, type WeekStart } from "../../domain/time/dates.ts";
import { showToast } from "../../ui/toast/toastStore.ts";
import { createStore, useStore } from "../../ui/store.ts";

export interface RoutineState {
  loaded: boolean;
  items: RoutineItem[];
  checks: RoutineCheck[];
  /** Chaves das marcações em memória (para recarregar quando o dia, a semana ou o mês vira). */
  keys: string;
}

export const routineStore = createStore<RoutineState>({ loaded: false, items: [], checks: [], keys: "" });

function patch(p: Partial<RoutineState>): void {
  routineStore.set((s) => ({ ...s, ...p }));
}

function weekStart(): WeekStart {
  return settingsStore.get()?.weekStartsOn ?? 1;
}

const today = (now = new Date()): DayKey => logicalDayKey(now, deviceTimeZone());

export async function loadRoutine(repo: RoutineRepository, day: DayKey = today()): Promise<void> {
  const keys = currentKeys(day, weekStart());
  const { items, checks } = await repo.loadAll(keys);
  patch({ loaded: true, items, checks, keys: keys.join(",") });
}

export function useRoutine(): RoutineState {
  return useStore(routineStore);
}

/** Itens de uma aba agora (relê o relógio a cada 30 s: lembretes que sobem, virada do período). */
export function useRows(period: RoutinePeriod, services: AppServices | null): { rows: RoutineRow[]; today: DayKey } {
  useNow(30_000);
  // A hora de agora, não a da última releitura: um toque logo depois da virada já mostra o período novo.
  const now = new Date();
  const state = useRoutine();
  const settings = useStore(settingsStore);
  const ws = settings?.weekStartsOn ?? 1;
  const day = today(now);
  const keys = currentKeys(day, ws).join(",");
  // Virou o dia, a semana ou o mês com o app aberto: lê as marcações do período novo.
  useEffect(() => {
    if (services && state.loaded && state.keys !== keys) void loadRoutine(services.routine, day);
  }, [services, state.loaded, state.keys, keys, day]);
  const minutes = minutesOf(formatTime(now, deviceTimeZone()));
  return { rows: rowsFor(period, state.items, state.checks, { today: day, weekStartsOn: ws, minutes }), today: day };
}

const newId = (): string => crypto.randomUUID();

/** A tarefa foi excluída em outra aba (a Rotina desta já foi relida). */
export const isGone = (e: unknown): boolean => e instanceof RoutineConflict && e.gone;

function failed(e: unknown): never {
  showToast(isGone(e) ? { tone: "info", message: "Esta tarefa foi excluída em outra aba. A Rotina foi atualizada." } : { tone: "error", message: "Não foi possível salvar. Tente de novo." });
  throw e;
}

// ---------- Outras abas ----------

let channel: BroadcastChannel | null = null;

/** Avisa as outras abas que a Rotina mudou. */
export function announceRoutine(): void {
  channel?.postMessage("rotina");
}

/** Mantém a Rotina em memória igual à do banco: quando outra aba avisa e quando esta volta a ser vista. */
export function useRoutineSync(services: AppServices): void {
  useEffect(() => {
    const reload = () => void loadRoutine(services.routine).catch(() => undefined);
    const onVisible = () => {
      if (document.visibilityState === "visible") reload();
    };
    document.addEventListener("visibilitychange", onVisible);
    if (typeof BroadcastChannel === "function") {
      channel = new BroadcastChannel("ascend");
      channel.onmessage = reload;
    }
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      channel?.close();
      channel = null;
    };
  }, [services]);
}

/**
 * Faz uma mudança sobre a Rotina como está no banco agora, não como esta aba a leu. Se outra aba mudar a mesma tarefa no
 * meio do caminho, a gravação é recusada e tudo é refeito sobre o que ela gravou.
 */
async function onFresh<T>(services: AppServices, now: Date, change: () => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    await loadRoutine(services.routine, today(now));
    try {
      const done = await change();
      announceRoutine();
      return done;
    } catch (e) {
      if (!(e instanceof RoutineConflict) || attempt === 5) throw e;
    }
  }
}

function currentItem(id: string): RoutineItem {
  const item = routineStore.get().items.find((i) => i.id === id);
  if (!item) throw new RoutineConflict(true);
  return item;
}

const SCHEDULE = ["kind", "period", "times", "weekdays", "dueWeekday", "dueMonthDay", "time", "onceDate"] as const;

/** O que foi mudado na folha (de `seen` para `input`) sobre a tarefa de agora. O quando da tarefa muda inteiro, para não misturar períodos. */
function rebased(seen: RoutineItem, current: RoutineItem, input: RoutineItemInput): RoutineItemInput {
  const scheduled = SCHEDULE.some((k) => JSON.stringify(input[k]) !== JSON.stringify(seen[k])) ? input : current;
  return {
    ...(Object.fromEntries(SCHEDULE.map((k) => [k, scheduled[k]])) as Pick<RoutineItemInput, (typeof SCHEDULE)[number]>),
    name: input.name !== seen.name ? input.name : current.name,
    attribute: input.attribute !== seen.attribute ? input.attribute : current.attribute,
  };
}

/**
 * A resposta à pergunta "é a mesma atividade?": a atividade que continua, ou null para uma nova. Sem resposta, gravar uma
 * tarefa com o nome de uma excluída é recusado: o nome nunca decide sozinho.
 */
export interface IdentityChoice {
  continues: string | null;
}

/** As tarefas excluídas que podem ser a mesma que esta. Ao renomear (`item`), só se ela nasceu depois e nunca foi marcada. */
export async function sameNameCandidates(services: AppServices, name: string, item: RoutineItem | null = null, now = new Date()): Promise<IdentityCandidate[]> {
  await loadRoutine(services.routine, today(now)); // outra aba pode ter excluído a tarefa com esse nome
  return candidatesFor(services, name, item, now);
}

async function candidatesFor(services: AppServices, name: string, item: RoutineItem | null, now: Date): Promise<IdentityCandidate[]> {
  const src = await identitySources(services, routineStore.get().items, now);
  const found = identityCandidates(name, src, item);
  if (!item || found.length === 0) return found;
  if (item.activity !== item.id || routineStore.get().checks.some((c) => c.itemId === item.id)) return [];
  return awardsOf(src, item.id).length > 0 ? [] : found;
}

export const earnsAgainOn = (c: IdentityCandidate, period: RoutinePeriod): DayKey => earnsAgain(c.earned, period);

/** Até quando a tarefa não rende porque já rendeu com outro período; null se ela rende normalmente. */
export async function pausedXpUntil(services: AppServices, item: RoutineItem, period: RoutinePeriod, now = new Date()): Promise<DayKey | null> {
  const { records, closed, today: day, weekStartsOn } = await identitySources(services, [], now);
  const done = routineStore.get().checks.filter((c) => c.itemId === item.id && c.lastDay === day && c.count >= item.times && c.periodKey === checkKeyFor(item, day, weekStartsOn));
  const today = done.map((c) => ({ dayKey: c.lastDay, awards: [{ key: routineAwardKey(item, c.periodKey), attribute: "disciplina" as const, xp: GAME.rotinaXp[item.period] }] }));
  const awards = awardsOf({ records, closed: [...closed, ...today] }, item.activity);
  const own = routineAwardKey(item, checkKeyFor({ ...item, period }, day, weekStartsOn));
  if (awards.some((a) => a.key === own)) return null;
  const until = earnsAgain({ activity: item.activity, awards, today: day, weekStartsOn }, period);
  return until > day ? until : null;
}

async function chosen(services: AppServices, name: string, item: RoutineItem | null, identity: IdentityChoice | undefined, now: Date): Promise<IdentityCandidate | null> {
  const found = await candidatesFor(services, name, item, now);
  if (identity === undefined ? found.length === 0 : identity.continues === null) return null;
  const same = found.find((c) => c.activity === identity?.continues);
  if (!same) throw new Error(identity ? "Esta tarefa não pode continuar a atividade escolhida." : "Falta dizer se é a mesma tarefa que foi excluída.");
  return same;
}

/** Grava a tarefa e as marcações que voltam com ela; se continua uma atividade, o XP de hoje passa a ser dela. */
async function saveWith(services: AppServices, item: RoutineItem, checks: readonly RoutineCheck[], same: IdentityCandidate | null, now: Date, seen?: RoutineItem): Promise<void> {
  await services.routine.saveItem(item, checks, seen && { item: seen, checks: routineStore.get().checks });
  if (same) await services.gameJournal.continueAs(today(now), same.activity, item.id);
  const { items, checks: before } = routineStore.get();
  const known = items.some((i) => i.id === item.id);
  const ids = new Set(checks.map((c) => c.id));
  patch({ items: known ? items.map((i) => (i.id === item.id ? item : i)) : [...items, item], checks: [...before.filter((c) => !ids.has(c.id)), ...checks] });
}

export async function createItem(services: AppServices, input: RoutineItemInput, identity?: IdentityChoice): Promise<RoutineItem> {
  const now = new Date();
  try {
    await closePastDays(services, now);
    return await onFresh(services, now, async () => {
      const same = await chosen(services, input.name, null, identity, now);
      const item = itemFromInput(input, { id: newId(), activity: same?.activity, order: nextOrder(routineStore.get().items.filter((i) => i.period === input.period)), now });
      await saveWith(services, item, returningChecks(same?.last ?? null, item, today(now), now), same, now);
      return item;
    });
  } catch (e) {
    return failed(e);
  }
}

/** As marcações que mudam com a edição: a que fica concluída por pedir menos vezes, e a do período de onde a tarefa sai. */
function checksAfterEdit(item: RoutineItem, next: RoutineItem, now: Date): RoutineCheck[] {
  const find = (i: RoutineItem) => routineStore.get().checks.find((c) => c.id === checkId(item.id, checkKeyFor(i, today(now), weekStart())));
  const [left, here] = [find(item), find(next)];
  const moved = checkKeyFor(item, today(now), weekStart()) !== checkKeyFor(next, today(now), weekStart());
  const out: RoutineCheck[] = [];
  if (moved && left) out.push({ ...left, asked: item.times });
  // Vindo de outro período, sem saber o que era pedido, a marcação fica como está.
  if (here && (!moved || here.asked !== undefined)) {
    const after = completedByEdit(here, item.times, next.times, today(now), now);
    if (after !== here) out.push(after);
  }
  return out;
}

/** Muda a tarefa como estava na folha (`seen`) para `edited`; o que outra aba mudou nela e a folha não, fica. */
export async function updateItem(services: AppServices, seen: RoutineItem, edited: RoutineItemInput, identity?: IdentityChoice): Promise<RoutineItem> {
  const now = new Date();
  try {
    return await onFresh(services, now, async () => {
      const item = currentItem(seen.id);
      const input = rebased(seen, item, edited);
      const same = input.name !== item.name ? await chosen(services, input.name, item, identity, now) : null;
      // O que já virou e o que já foi concluído hoje ficam como foram.
      await keepBeforeChange(services, item, { newName: input.name }, now);
      const next: RoutineItem = {
        ...applyItemInput(item, input, now),
        activity: same?.activity ?? item.activity,
        // Mudou de aba: vai para o fim da lista nova.
        order: input.period !== item.period ? nextOrder(routineStore.get().items.filter((i) => i.period === input.period && i.id !== item.id)) : item.order,
      };
      const checks = same ? returningChecks(same.last, next, today(now), now) : checksAfterEdit(item, next, now);
      await saveWith(services, next, checks, same, now, item);
      return next;
    });
  } catch (e) {
    return failed(e);
  }
}

export async function setPaused(services: AppServices, { id }: RoutineItem, paused: boolean): Promise<void> {
  const now = new Date();
  await onFresh(services, now, async () => {
    const item = currentItem(id);
    if (item.paused === paused) return;
    await keepBeforeChange(services, item, {}, now);
    // Ao voltar, o item vai para o fim da lista.
    const order = paused ? item.order : nextOrder(routineStore.get().items.filter((i) => i.period === item.period && i.id !== item.id));
    await saveWith(services, { ...item, paused, order, updatedAt: now.toISOString() }, [], null, now, item);
  }).catch(failed);
}

export async function removeItem(services: AppServices, id: string): Promise<void> {
  const now = new Date();
  await onFresh(services, now, async () => {
    const item = routineStore.get().items.find((i) => i.id === id);
    if (!item) return; // outra aba já excluiu
    await keepBeforeChange(services, item, { deleted: true }, now);
    await services.routine.deleteItem(id);
    const s = routineStore.get();
    patch({ items: s.items.filter((i) => i.id !== id), checks: s.checks.filter((c) => c.itemId !== id) });
  }).catch(failed);
}

export async function moveItem(services: AppServices, id: string, dir: -1 | 1): Promise<void> {
  const now = new Date();
  await onFresh(services, now, async () => {
    const changed = moved(routineStore.get().items, id, dir, now);
    if (changed.length === 0) return;
    await services.routine.saveOrder(changed);
    const byId = new Map(changed.map((i) => [i.id, i]));
    patch({ items: routineStore.get().items.map((i) => byId.get(i.id) ?? i) });
  }).catch(failed);
}

const TURNED: Record<RoutinePeriod, string> = {
  dia: "O dia virou às 04:00: a marcação vale para hoje.",
  semana: "A semana virou às 04:00: a marcação vale para a semana nova.",
  mes: "O mês virou às 04:00: a marcação vale para o mês novo.",
};

/**
 * O toque foi numa tela de antes da virada: ele vale agora, no período em que aconteceu. Devolve a linha de agora e a
 * contagem com o mesmo gesto (uma vez a mais ou a menos), ou null se não há o que marcar.
 */
async function onCurrentPeriod(services: AppServices, row: RoutineRow, count: number, now: Date): Promise<{ row: RoutineRow; count: number } | null> {
  await closePastDays(services, now);
  await loadRoutine(services.routine, today(now));
  const { items, checks } = routineStore.get();
  const current = rowsFor(row.item.period, items, checks, { today: today(now), weekStartsOn: weekStart(), minutes: 0 }).find((r) => r.item.id === row.item.id);
  const step = count - row.count;
  if (step <= 0) return null; // desmarcar o que já fechou não muda nada
  showToast({ tone: "info", message: current ? TURNED[row.item.period] : `O dia virou às 04:00: "${row.item.name}" não é de hoje.` });
  if (!current || current.done) return null;
  return { row: current, count: current.count + step };
}

/** Outra aba mudou a tarefa ou a contagem: o mesmo gesto (vezes a mais ou a menos) sobre o que está gravado, ou null se não há o que mudar. */
async function onCurrentCount(services: AppServices, row: RoutineRow, step: number, now: Date): Promise<{ row: RoutineRow; count: number } | null> {
  await loadRoutine(services.routine, today(now));
  const { items, checks } = routineStore.get();
  const item = currentItem(row.item.id);
  const current = rowsFor(item.period, items, checks, { today: today(now), weekStartsOn: weekStart(), minutes: 0 }).find((r) => r.item.id === item.id);
  if (!current) showToast({ tone: "info", message: `"${item.name}" mudou em outra aba. A Rotina foi atualizada.` });
  if (!current || (step > 0 && current.done)) return null;
  return { row: current, count: Math.max(0, Math.min(item.times, current.count + step)) };
}

/** Muda a contagem do item no período de agora (0 apaga a marcação). Grava na hora. */
export async function setCount(services: AppServices, seen: RoutineRow, wanted: number): Promise<void> {
  const now = new Date();
  const late = seen.key !== checkKeyFor(seen.item, today(now), weekStart());
  let at = late ? await onCurrentPeriod(services, seen, wanted, now).catch(failed) : { row: seen, count: wanted };
  for (let attempt = 1; at; attempt++) {
    const { row, count } = at;
    const id = checkId(row.item.id, row.key);
    const before = routineStore.get().checks.find((c) => c.id === id);
    const had = before?.count ?? 0;
    if (count === had) return; // nada mudou
    const next = nextCheck(row.item, row.key, count, today(now), now);
    const show = (check: RoutineCheck | null | undefined) => patch({ checks: [...routineStore.get().checks.filter((c) => c.id !== id), ...(check ? [check] : [])] });
    show(next);
    try {
      const pending = closePastDays(services, now);
      if (pending) await pending;
      await services.routine.setCheck(id, next, { item: row.item, count: had });
      if (count < had) await services.gameJournal.release(today(now), row.item.activity, id, count);
      announceRoutine();
      return;
    } catch (e) {
      // Não gravou: volta ao que estava.
      show(before);
      if (!(e instanceof RoutineConflict) || attempt === 5) failed(e);
      at = await onCurrentCount(services, row, count - had, now).catch(failed);
    }
  }
}
