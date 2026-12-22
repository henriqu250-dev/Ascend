// Estado e ações da Rotina. Os itens e as marcações dos períodos de agora ficam em memória; cada
// marcação é gravada na hora do toque (a animação é só o caminho até o estado novo).
import { useEffect } from "react";
import { useNow } from "../../app/hooks.ts";
import type { AppServices } from "../../app/services.ts";
import { closePastDays, keepBeforeChange } from "../game/load.ts";
import { deletedActivityNamed } from "../../domain/game/journal.ts";
import { settingsStore } from "../../app/state.ts";
import type { RoutineRepository } from "../../data/repositories/routineRepository.ts";
import { applyItemInput, checkId, currentKeys, itemFromInput, moved, nextCheck, nextOrder, rowsFor } from "../../domain/routine/routine.ts";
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
  const now = useNow(30_000);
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

function failed(e: unknown): never {
  showToast({ tone: "error", message: "Não foi possível salvar. Tente de novo." });
  throw e;
}

export async function createItem(services: AppServices, input: RoutineItemInput): Promise<RoutineItem> {
  const items = routineStore.get().items;
  // Uma tarefa excluída e criada de novo continua sendo a mesma atividade para o XP.
  const [records, closed] = await Promise.all([services.gameJournal.load(), services.gameDays.load()]).catch(failed);
  const activity = deletedActivityNamed(input.name, records, closed, items) ?? undefined;
  const item = itemFromInput(input, { id: newId(), activity, order: nextOrder(items.filter((i) => i.period === input.period)), now: new Date() });
  await services.routine.saveItem(item).catch(failed);
  patch({ items: [...routineStore.get().items, item] });
  return item;
}

export async function updateItem(services: AppServices, item: RoutineItem, input: RoutineItemInput): Promise<RoutineItem> {
  // O que já virou e o que já foi concluído hoje ficam como foram.
  const game = await keepBeforeChange(services, item, { newName: input.name }).catch(failed);
  let next = applyItemInput(item, input, new Date());
  // Renomear para o nome de uma tarefa excluída também continua a atividade dela, se esta ainda não rendeu nada.
  if (game && input.name !== item.name && item.activity === item.id && !game.days.some((d) => d.awards.some((a) => a.key.startsWith(`rotina:${item.id}|`)))) {
    const same = deletedActivityNamed(input.name, game.sources.journal ?? [], game.sources.frozen ?? [], routineStore.get().items.filter((i) => i.id !== item.id));
    if (same) next = { ...next, activity: same };
  }
  // Mudou de aba: vai para o fim da lista nova.
  if (input.period !== item.period) next = { ...next, order: nextOrder(routineStore.get().items.filter((i) => i.period === input.period && i.id !== item.id)) };
  await services.routine.saveItem(next).catch(failed);
  patch({ items: routineStore.get().items.map((i) => (i.id === item.id ? next : i)) });
  return next;
}

export async function setPaused(services: AppServices, item: RoutineItem, paused: boolean): Promise<void> {
  await keepBeforeChange(services, item).catch(failed);
  const now = new Date();
  // Ao voltar, o item vai para o fim da lista.
  const order = paused ? item.order : nextOrder(routineStore.get().items.filter((i) => i.period === item.period && i.id !== item.id));
  const next = { ...item, paused, order, updatedAt: now.toISOString() };
  await services.routine.saveItem(next).catch(failed);
  patch({ items: routineStore.get().items.map((i) => (i.id === item.id ? next : i)) });
}

export async function removeItem(services: AppServices, id: string): Promise<void> {
  const item = routineStore.get().items.find((i) => i.id === id);
  if (item) await keepBeforeChange(services, item, { deleted: true }).catch(failed);
  await services.routine.deleteItem(id).catch(failed);
  const s = routineStore.get();
  patch({ items: s.items.filter((i) => i.id !== id), checks: s.checks.filter((c) => c.itemId !== id) });
}

export async function moveItem(services: AppServices, id: string, dir: -1 | 1): Promise<void> {
  const changed = moved(routineStore.get().items, id, dir, new Date());
  if (changed.length === 0) return;
  await services.routine.saveItems(changed).catch(failed);
  const byId = new Map(changed.map((i) => [i.id, i]));
  patch({ items: routineStore.get().items.map((i) => byId.get(i.id) ?? i) });
}

/** Muda a contagem do item no período de agora (0 apaga a marcação). Grava na hora. */
export async function setCount(services: AppServices, row: RoutineRow, count: number): Promise<void> {
  const now = new Date();
  const id = checkId(row.item.id, row.key);
  const before = routineStore.get().checks;
  const next = nextCheck(row.item, row.key, count, today(now), now);
  patch({ checks: [...before.filter((c) => c.id !== id), ...(next ? [next] : [])] });
  try {
    const pending = closePastDays(services);
    if (pending) await pending;
    const release = count < (before.find((c) => c.id === id)?.count ?? 0) ? services.gameJournal.release(today(now), row.item.activity, id, count) : null;
    await Promise.all([release, services.routine.setCheck(id, next)]);
  } catch (e) {
    // Não gravou: volta ao que estava.
    patch({ checks: routineStore.get().checks.filter((c) => c.id !== id).concat(before.filter((c) => c.id === id)) });
    failed(e);
  }
}
