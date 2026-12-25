// Estado e ações do Treino. Fichas, exercícios personalizados, preferências e o treino em andamento
// ficam em memória (são poucos); as sessões recentes são lidas do banco quando a tela precisa.
import type { AppServices } from "../../app/services.ts";
import { libraryExercises } from "../../data/exercises/library.ts";
import { SessionConflictError, type ExerciseUse, type TrainingRepository } from "../../data/repositories/trainingRepository.ts";
import { searchKeyOf } from "../../domain/nutrition/entries.ts";
import type { ValidationResult } from "../../domain/shared/validation.ts";
import { lastPerformance } from "../../domain/training/history.ts";
import { buildCatalog, type CatalogEntry } from "../../domain/training/library.ts";
import { setArchived, withActiveProgram } from "../../domain/training/program.ts";
import { finishSession, startFreeSession, startSession } from "../../domain/training/session.ts";
import { instantiateTemplate, type ProgramTemplate } from "../../domain/training/templates.ts";
import {
  defaultTrainingPrefs,
  type CustomExercise,
  type ExerciseId,
  type ExerciseInfo,
  type ExercisePrefs,
  type ProgramDay,
  type SessionExercise,
  type TrainingPrefs,
  type TrainingProgram,
  type TrainingSession,
} from "../../domain/training/types.ts";
import { deviceTimeZone } from "../../domain/time/dates.ts";
import { showToast } from "../../ui/toast/toastStore.ts";
import { createStore, useStore } from "../../ui/store.ts";

export interface TrainingState {
  loaded: boolean;
  customExercises: CustomExercise[];
  exercisePrefs: ExercisePrefs[];
  programs: TrainingProgram[];
  prefs: TrainingPrefs;
  activeSession: TrainingSession | null;
  /** Sessões mais recentes (qualquer status), da mais nova para a mais antiga; null até a primeira leitura. */
  recentSessions: TrainingSession[] | null;
}

export const trainingStore = createStore<TrainingState>({
  loaded: false,
  customExercises: [],
  exercisePrefs: [],
  programs: [],
  prefs: defaultTrainingPrefs(new Date(0)),
  activeSession: null,
  recentSessions: null,
});

export const newId = (): string => crypto.randomUUID();

function patch(p: Partial<TrainingState>): void {
  trainingStore.set((s) => ({ ...s, ...p }));
}

function upsert<T>(list: readonly T[], item: T, same: (a: T) => boolean): T[] {
  return list.some(same) ? list.map((x) => (same(x) ? item : x)) : [...list, item];
}

function mergePrefs(list: readonly ExercisePrefs[], updated: readonly ExercisePrefs[]): ExercisePrefs[] {
  let out = [...list];
  for (const p of updated) out = upsert(out, p, (x) => x.exerciseId === p.exerciseId);
  return out;
}

export async function loadTraining(repo: TrainingRepository): Promise<void> {
  const snap = await repo.loadAll(new Date());
  // Dados novos (abertura ou backup importado): as sessões em memória são lidas de novo por quem as usa.
  patch({ loaded: true, ...snap, recentSessions: null });
}

/** Quantas sessões recentes ficam em memória (semana, próximo treino e histórico). */
export const RECENT_SESSIONS = 200;

export async function loadRecentSessions(services: AppServices, limit = RECENT_SESSIONS): Promise<TrainingSession[]> {
  const sessions = await services.training.recentSessions(limit);
  patch({ recentSessions: sessions });
  return sessions;
}

// ---------- Catálogo ----------

const catalogCache = new WeakMap<CustomExercise[], WeakMap<ExercisePrefs[], Map<ExerciseId, CatalogEntry>>>();

/** Biblioteca + personalizados, com favoritos e recentes (memorizado por versão dos dados). */
export function catalogOf(state: Pick<TrainingState, "customExercises" | "exercisePrefs">): Map<ExerciseId, CatalogEntry> {
  let inner = catalogCache.get(state.customExercises);
  if (!inner) catalogCache.set(state.customExercises, (inner = new WeakMap()));
  let map = inner.get(state.exercisePrefs);
  if (!map) {
    map = buildCatalog(libraryExercises(), state.customExercises, state.exercisePrefs);
    inner.set(state.exercisePrefs, map);
  }
  return map;
}

export function useTraining(): TrainingState {
  return useStore(trainingStore);
}

export function useCatalog(): Map<ExerciseId, CatalogEntry> {
  return catalogOf(useTraining());
}

/** Ficha ativa (se existir e não estiver arquivada). */
export function activeProgram(state: Pick<TrainingState, "programs" | "prefs">): TrainingProgram | null {
  const id = state.prefs.activeProgramId;
  return state.programs.find((p) => p.id === id && !p.archived) ?? null;
}

// ---------- Exercícios personalizados e favoritos ----------

export async function saveCustomExercise(services: AppServices, exercise: CustomExercise): Promise<void> {
  await services.training.saveCustomExercise(exercise);
  patch({ customExercises: upsert(trainingStore.get().customExercises, exercise, (e) => e.id === exercise.id) });
}

/** Exclusão segura (bloqueada se estiver em ficha; marcada se tiver histórico). */
export async function deleteCustomExercise(services: AppServices, id: ExerciseId): Promise<"soft" | "hard"> {
  const now = new Date();
  const result = await services.training.deleteCustomExercise(id, now);
  const s = trainingStore.get();
  if (result === "hard") {
    patch({ customExercises: s.customExercises.filter((e) => e.id !== id), exercisePrefs: s.exercisePrefs.filter((p) => p.exerciseId !== id) });
  } else {
    const at = now.toISOString();
    patch({ customExercises: s.customExercises.map((e) => (e.id === id ? { ...e, deletedAt: at, updatedAt: at } : e)) });
  }
  return result;
}

export async function setFavorite(services: AppServices, id: ExerciseId, favorite: boolean): Promise<void> {
  const updated = await services.training.setFavorite(id, favorite);
  patch({ exercisePrefs: mergePrefs(trainingStore.get().exercisePrefs, [updated]) });
}

// ---------- Fichas ----------

/** Grava a ficha (e, juntos, os exercícios usados: recentes e última configuração). */
export async function saveProgram(services: AppServices, program: TrainingProgram, uses: readonly ExerciseUse[] = []): Promise<void> {
  const updated = await services.training.saveProgram(program, uses, new Date());
  const s = trainingStore.get();
  patch({ programs: upsert(s.programs, program, (p) => p.id === program.id), exercisePrefs: mergePrefs(s.exercisePrefs, updated) });
}

export async function savePrefs(services: AppServices, prefs: TrainingPrefs): Promise<void> {
  await services.training.savePrefs(prefs);
  patch({ prefs });
}

/** Nova ficha: se for a primeira (ou não houver ativa), vira a ativa. */
export async function createProgram(services: AppServices, program: TrainingProgram): Promise<void> {
  await saveProgram(services, program);
  const s = trainingStore.get();
  if (!activeProgram(s)) await savePrefs(services, withActiveProgram(s.prefs, program.id, new Date()));
}

export async function setActiveProgram(services: AppServices, id: string | null): Promise<void> {
  await savePrefs(services, withActiveProgram(trainingStore.get().prefs, id, new Date()));
}

/** Arquivar tira a ficha da lista principal (e de ativa); restaurar devolve. */
export async function archiveProgram(services: AppServices, program: TrainingProgram, archived: boolean): Promise<void> {
  const now = new Date();
  await saveProgram(services, setArchived(program, archived, now));
  const s = trainingStore.get();
  if (archived && s.prefs.activeProgramId === program.id) await savePrefs(services, withActiveProgram(s.prefs, null, now));
}

export async function deleteProgram(services: AppServices, id: string): Promise<void> {
  const prefs = await services.training.deleteProgram(id, new Date());
  const s = trainingStore.get();
  patch({ programs: s.programs.filter((p) => p.id !== id), prefs, activeSession: s.activeSession?.programId === id ? { ...s.activeSession, programId: null, dayId: null, revision: s.activeSession.revision + 1 } : s.activeSession });
}

// ---------- Rotinas prontas ----------

/** Cria a ficha do modelo (com os exercícios próprios que faltarem) e a deixa como ativa. */
export async function installTemplate(services: AppServices, template: ProgramTemplate): Promise<TrainingProgram> {
  const now = new Date();
  const s = trainingStore.get();
  const library = libraryExercises();
  const byId = new Map(library.map((e) => [e.id, e]));
  const r = instantiateTemplate(template, {
    customExercises: s.customExercises,
    libraryMeasure: (id) => {
      const e = byId.get(id);
      return e && !e.retired ? e.measure : undefined;
    },
    libraryNames: new Set(library.flatMap((e) => [searchKeyOf(e.name), ...e.altNames.map(searchKeyOf)])),
    now,
    newId,
  });
  if (!r.ok) throw new Error(Object.values(r.errors)[0] ?? "Modelo inválido.");
  const prefs = await services.training.installTemplate(r.value.program, r.value.customs, now);
  let customExercises = trainingStore.get().customExercises;
  for (const c of r.value.customs) customExercises = upsert(customExercises, c, (e) => e.id === c.id);
  patch({ programs: [...trainingStore.get().programs, r.value.program], customExercises, prefs });
  return r.value.program;
}

// ---------- Treino em andamento ----------

/**
 * Inicia o treino de um dia da ficha. Só a carga é sugerida, e só a da mesma série no registro
 * equivalente (mesma ficha, mesmo dia, mesma ocorrência do exercício); repetições ficam vazias.
 */
export async function startDaySession(services: AppServices, program: TrainingProgram, day: ProgramDay): Promise<TrainingSession> {
  const now = new Date();
  const catalog = catalogOf(trainingStore.get());
  const ids = [...new Set(day.exercises.map((e) => e.exerciseId))];
  const histories = new Map<ExerciseId, TrainingSession[]>(await Promise.all(ids.map(async (id) => [id, await services.training.sessionsWithExercise(id)] as const)));
  const previous = (exerciseId: ExerciseId, occurrence: number): SessionExercise | undefined =>
    lastPerformance(histories.get(exerciseId) ?? [], { exerciseId, programId: program.id, dayId: day.id, occurrence });
  const r = startSession({ program, day, exerciseInfo: (id) => catalog.get(id), previous, now, timeZone: deviceTimeZone(), newId });
  if (!r.ok) throw new Error(Object.values(r.errors)[0] ?? "Não foi possível iniciar o treino.");
  const saved = await services.training.startSession(r.value);
  patch({ activeSession: saved });
  return saved;
}

/** Inicia um treino livre com os exercícios escolhidos: nada é lido nem gravado nas fichas. */
export async function startFreeWorkout(services: AppServices, exercises: readonly ExerciseInfo[]): Promise<TrainingSession> {
  const r = startFreeSession({ exercises, defaults: trainingStore.get().prefs.defaults, now: new Date(), timeZone: deviceTimeZone(), newId });
  if (!r.ok) throw new Error(Object.values(r.errors)[0] ?? "Não foi possível iniciar o treino.");
  const saved = await services.training.startSession(r.value);
  patch({ activeSession: saved });
  return saved;
}

// Gravação em fila: cada mudança aparece na hora e é gravada em seguida, uma de cada vez, sempre
// com a versão mais nova da sessão. A revisão gravada volta para a memória para a próxima gravação.
let persistChain: Promise<void> = Promise.resolve();
let dirty = false;

function schedulePersist(services: AppServices): Promise<void> {
  dirty = true;
  persistChain = persistChain.then(async () => {
    if (!dirty) return;
    dirty = false;
    const current = trainingStore.get().activeSession;
    if (!current || current.status === "concluida") return;
    try {
      const saved = await services.training.saveSession(current);
      trainingStore.set((s) => (s.activeSession?.id === saved.id ? { ...s, activeSession: { ...s.activeSession, revision: saved.revision } } : s));
    } catch (e) {
      if (e instanceof SessionConflictError) {
        // Outra aba mudou o treino: vale o que está gravado.
        patch({ activeSession: e.stored && e.stored.status !== "concluida" ? e.stored : null });
        showToast({ tone: "info", message: e.message });
      } else {
        showToast({ tone: "error", message: "Não foi possível salvar a última mudança do treino. Tente de novo." });
      }
    }
  });
  return persistChain;
}

/** Espera as gravações pendentes do treino. */
export function flushSession(): Promise<void> {
  return persistChain;
}

/**
 * Aplica uma mudança ao treino em andamento (função pura do domínio) e grava.
 * Devolve a mensagem de erro de validação, ou null se deu certo.
 */
export function changeSession(services: AppServices, change: (session: TrainingSession, now: Date) => ValidationResult<TrainingSession>): string | null {
  const current = trainingStore.get().activeSession;
  if (!current) return "Nenhum treino em andamento.";
  const r = change(current, new Date());
  if (!r.ok) return Object.values(r.errors)[0] ?? "Não foi possível registrar.";
  patch({ activeSession: r.value });
  void schedulePersist(services);
  return null;
}

/** Finaliza o treino no horário escolhido; devolve a sessão concluída. */
export async function finishActiveSession(services: AppServices, endAt: Date): Promise<TrainingSession> {
  await flushSession();
  const current = trainingStore.get().activeSession;
  if (!current) throw new Error("Nenhum treino em andamento.");
  const now = new Date();
  const r = finishSession(current, endAt, now);
  if (!r.ok) throw new Error(Object.values(r.errors)[0] ?? "Não foi possível finalizar.");
  const saved = await services.training.finishSession(r.value, now);
  const s = trainingStore.get();
  patch({ activeSession: null, recentSessions: s.recentSessions ? [saved, ...s.recentSessions.filter((x) => x.id !== saved.id)] : null });
  // Recentes e favoritos mudaram no banco ao finalizar.
  const snap = await services.training.loadAll(now);
  patch({ exercisePrefs: snap.exercisePrefs });
  return saved;
}

/** Descarta o treino em andamento (iniciado por engano): nada fica no histórico. */
export async function discardActiveSession(services: AppServices): Promise<void> {
  await flushSession();
  const current = trainingStore.get().activeSession;
  if (!current) return;
  await services.training.deleteSession(current.id);
  const s = trainingStore.get();
  patch({ activeSession: null, recentSessions: s.recentSessions ? s.recentSessions.filter((x) => x.id !== current.id) : null });
}
