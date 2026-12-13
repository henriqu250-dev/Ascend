// Acesso aos dados do Treino. Operações compostas acontecem em uma única transação.
// Regras de segurança (seção 6 do escopo): uma sessão ativa por vez, garantida no banco;
// contador de revisão contra duas abas; exclusões que nunca quebram referências.
import { planExerciseDeletion, placesUsing, softDeleted, type ExercisePlace } from "../../domain/training/exercises.ts";
import { searchKeyOf } from "../../domain/nutrition/entries.ts";
import { prefsAfterProgramRemoved, withActiveProgram } from "../../domain/training/program.ts";
import {
  isCustomExerciseRecord,
  isExerciseConfig,
  isExercisePrefsRecord,
  isProgramRecord,
  isSessionRecord,
  isTrainingPrefsRecord,
} from "../../domain/training/records.ts";
import {
  defaultTrainingPrefs,
  isCustomId,
  type CustomExercise,
  type ExerciseConfig,
  type ExerciseId,
  type ExercisePrefs,
  type TrainingPrefs,
  type TrainingProgram,
  type TrainingSession,
} from "../../domain/training/types.ts";
import type { DayKey } from "../../domain/time/dates.ts";
import type { Database } from "../db/database.ts";
import { DbError } from "../db/errors.ts";
import { requestToPromise } from "../db/idb.ts";
import { STORES } from "../db/schema.ts";

export interface TrainingSnapshot {
  customExercises: CustomExercise[];
  exercisePrefs: ExercisePrefs[];
  programs: TrainingProgram[];
  /** Preferências gravadas, ou as padrão (não gravadas) quando ainda não existem. */
  prefs: TrainingPrefs;
  /** Sessão em andamento ou pausada, se houver. */
  activeSession: TrainingSession | null;
}

/** Exercício usado numa ficha (atualiza recentes e a última configuração). */
export interface ExerciseUse {
  exerciseId: ExerciseId;
  config: ExerciseConfig | null;
}

export interface TrainingRepository {
  loadAll(now: Date): Promise<TrainingSnapshot>;
  saveCustomExercise(exercise: CustomExercise): Promise<void>;
  /**
   * Exclusão segura: recusa (ExerciseInUseError) se estiver em alguma ficha; com histórico, marca como
   * excluído; sem histórico, apaga de vez (com favoritos e recentes). Devolve o que foi feito.
   */
  deleteCustomExercise(id: ExerciseId, now: Date): Promise<"soft" | "hard">;
  setFavorite(exerciseId: ExerciseId, favorite: boolean): Promise<ExercisePrefs>;
  /** Grava a ficha e, juntos, os usos dos exercícios adicionados (recentes e última configuração). */
  saveProgram(program: TrainingProgram, uses?: readonly ExerciseUse[], now?: Date): Promise<ExercisePrefs[]>;
  /** Exclui a ficha; as sessões feitas com ela ficam, com o vínculo vazio e o nome copiado. */
  deleteProgram(id: string, now: Date): Promise<TrainingPrefs>;
  /**
   * Rotina pronta: grava os exercícios próprios (novos ou restaurados), a ficha e a ficha ativa numa
   * transação só. Recusa (TemplateInstalledError) se já existir uma ficha com o mesmo nome.
   */
  installTemplate(program: TrainingProgram, customs: readonly CustomExercise[], now: Date): Promise<TrainingPrefs>;
  savePrefs(prefs: TrainingPrefs): Promise<void>;
  /** Cria a sessão se não houver outra ativa; senão recusa com ActiveSessionError (com a existente). */
  startSession(session: TrainingSession): Promise<TrainingSession>;
  /**
   * Grava uma mudança na sessão se ninguém gravou antes: `session.revision` precisa ser a revisão
   * gravada. Devolve a sessão com a revisão seguinte; senão, SessionConflictError (com a gravada).
   */
  saveSession(session: TrainingSession): Promise<TrainingSession>;
  /** Grava a sessão concluída e marca como recentes os exercícios com séries feitas, tudo junto. */
  finishSession(session: TrainingSession, now: Date): Promise<TrainingSession>;
  deleteSession(id: string): Promise<void>;
  getSession(id: string): Promise<TrainingSession | null>;
  activeSession(): Promise<TrainingSession | null>;
  sessionsInRange(fromKey: DayKey, toKey: DayKey): Promise<TrainingSession[]>;
  sessionsWithExercise(exerciseId: ExerciseId): Promise<TrainingSession[]>;
  /** As `limit` sessões mais recentes pelo dia lógico (qualquer status). */
  recentSessions(limit: number): Promise<TrainingSession[]>;
}

export class ExerciseInUseError extends Error {
  readonly places: ExercisePlace[];
  constructor(places: ExercisePlace[]) {
    super("O exercício está em uma ficha e não pode ser excluído.");
    this.name = "ExerciseInUseError";
    this.places = places;
  }
}

export class ActiveSessionError extends Error {
  readonly existing: TrainingSession;
  constructor(existing: TrainingSession) {
    super("Já existe um treino em andamento.");
    this.name = "ActiveSessionError";
    this.existing = existing;
  }
}

export class TemplateInstalledError extends Error {
  constructor(name: string) {
    super(`"${name}" já está nas suas fichas.`);
    this.name = "TemplateInstalledError";
  }
}

export class SessionConflictError extends Error {
  /** A sessão como está gravada agora (null se foi excluída em outra aba). */
  readonly stored: TrainingSession | null;
  constructor(stored: TrainingSession | null) {
    super(stored ? "O treino foi atualizado em outra aba." : "O treino foi excluído em outra aba.");
    this.name = "SessionConflictError";
    this.stored = stored;
  }
}

function ensure<T>(value: T, valid: (v: unknown) => boolean, what: string): T {
  if (!valid(value)) throw new DbError("transaction-failed", `${what} em formato inválido não pode ser salvo.`);
  return value;
}

/** Os erros de regra são embrulhados em DbError pela transação; aqui voltam a ser o erro original. */
function unwrap(e: unknown): never {
  if (e instanceof DbError && (e.cause instanceof ExerciseInUseError || e.cause instanceof ActiveSessionError || e.cause instanceof SessionConflictError || e.cause instanceof TemplateInstalledError)) throw e.cause;
  throw e;
}

const ACTIVE_STATUSES = ["em-andamento", "pausada"] as const;

async function findActive(tx: IDBTransaction): Promise<TrainingSession | null> {
  const index = tx.objectStore(STORES.trainingSessions).index("by_status");
  for (const status of ACTIVE_STATUSES) {
    const found = (await requestToPromise(index.getAll(status))) as TrainingSession[];
    if (found[0]) return found[0];
  }
  return null;
}

function touchedPrefs(current: ExercisePrefs | undefined, exerciseId: ExerciseId, at: string, config: ExerciseConfig | null): ExercisePrefs {
  return {
    exerciseId,
    favorite: current?.favorite ?? false,
    lastUsedAt: at,
    useCount: (current?.useCount ?? 0) + 1,
    lastConfig: config ?? current?.lastConfig ?? null,
  };
}

export function createTrainingRepository(db: Database): TrainingRepository {
  const sessionsByIndex = (index: string, query: IDBValidKey | IDBKeyRange) =>
    db.transaction(STORES.trainingSessions, "readonly", async (tx) => {
      return (await requestToPromise(tx.objectStore(STORES.trainingSessions).index(index).getAll(query))) as TrainingSession[];
    });

  return {
    async loadAll(now) {
      const stores = [STORES.customExercises, STORES.exercisePrefs, STORES.trainingPrograms, STORES.trainingPrefs, STORES.trainingSessions];
      return db.transaction(stores, "readonly", async (tx) => {
        const [customExercises, exercisePrefs, programs, prefs] = await Promise.all([
          requestToPromise(tx.objectStore(STORES.customExercises).getAll()),
          requestToPromise(tx.objectStore(STORES.exercisePrefs).getAll()),
          requestToPromise(tx.objectStore(STORES.trainingPrograms).getAll()),
          requestToPromise(tx.objectStore(STORES.trainingPrefs).get("prefs")),
        ]);
        return {
          customExercises: customExercises as CustomExercise[],
          exercisePrefs: exercisePrefs as ExercisePrefs[],
          programs: programs as TrainingProgram[],
          prefs: (prefs as TrainingPrefs | undefined) ?? defaultTrainingPrefs(now),
          activeSession: await findActive(tx),
        };
      });
    },

    async saveCustomExercise(exercise) {
      ensure(exercise, isCustomExerciseRecord, "Exercício");
      await db.transaction(STORES.customExercises, "readwrite", (tx) => requestToPromise(tx.objectStore(STORES.customExercises).put(exercise)));
    },

    async deleteCustomExercise(id, now) {
      return db
        .transaction([STORES.customExercises, STORES.exercisePrefs, STORES.trainingPrograms, STORES.trainingSessions], "readwrite", async (tx) => {
          const store = tx.objectStore(STORES.customExercises);
          const existing = (await requestToPromise(store.get(id))) as CustomExercise | undefined;
          if (!existing) throw new DbError("transaction-failed", "Exercício não encontrado.");
          const programs = (await requestToPromise(tx.objectStore(STORES.trainingPrograms).getAll())) as TrainingProgram[];
          const historyCount = await requestToPromise(tx.objectStore(STORES.trainingSessions).index("by_exercise").count(id));
          const plan = planExerciseDeletion(placesUsing(programs, id), historyCount > 0);
          if (plan.kind === "blocked") throw new ExerciseInUseError(plan.places);
          if (plan.kind === "soft") {
            store.put(softDeleted(existing, now));
            return "soft" as const;
          }
          store.delete(id);
          tx.objectStore(STORES.exercisePrefs).delete(id);
          return "hard" as const;
        })
        .catch(unwrap);
    },

    async setFavorite(exerciseId, favorite) {
      return db.transaction(STORES.exercisePrefs, "readwrite", async (tx) => {
        const store = tx.objectStore(STORES.exercisePrefs);
        const current = (await requestToPromise(store.get(exerciseId))) as ExercisePrefs | undefined;
        const next: ExercisePrefs = current ? { ...current, favorite } : { exerciseId, favorite, lastUsedAt: null, useCount: 0, lastConfig: null };
        ensure(next, isExercisePrefsRecord, "Favorito");
        store.put(next);
        return next;
      });
    },

    async saveProgram(program, uses = [], now = new Date()) {
      ensure(program, isProgramRecord, "Ficha");
      for (const u of uses) if (u.config !== null) ensure(u.config, isExerciseConfig, "Configuração do exercício");
      return db.transaction([STORES.trainingPrograms, STORES.exercisePrefs, STORES.customExercises], "readwrite", async (tx) => {
        // Uma ficha não pode usar um exercício personalizado excluído.
        const customs = tx.objectStore(STORES.customExercises);
        for (const id of new Set(program.days.flatMap((d) => d.exercises.map((e) => e.exerciseId)))) {
          if (!isCustomId(id)) continue;
          const custom = (await requestToPromise(customs.get(id))) as CustomExercise | undefined;
          if (!custom || custom.deletedAt !== null) throw new DbError("transaction-failed", "A ficha usa um exercício personalizado que não existe mais.");
        }
        tx.objectStore(STORES.trainingPrograms).put(program);
        const prefsStore = tx.objectStore(STORES.exercisePrefs);
        const at = now.toISOString();
        const updated: ExercisePrefs[] = [];
        for (const u of uses) {
          const current = (await requestToPromise(prefsStore.get(u.exerciseId))) as ExercisePrefs | undefined;
          const next = touchedPrefs(current, u.exerciseId, at, u.config);
          prefsStore.put(next);
          updated.push(next);
        }
        return updated;
      });
    },

    async deleteProgram(id, now) {
      return db.transaction([STORES.trainingPrograms, STORES.trainingSessions, STORES.trainingPrefs], "readwrite", async (tx) => {
        const sessions = tx.objectStore(STORES.trainingSessions);
        const all = (await requestToPromise(sessions.getAll())) as TrainingSession[];
        for (const s of all) {
          // A revisão avança: uma aba com a sessão aberta recarrega em vez de restaurar o vínculo.
          if (s.programId === id) sessions.put({ ...s, programId: null, dayId: null, revision: s.revision + 1 });
        }
        tx.objectStore(STORES.trainingPrograms).delete(id);
        const prefsStore = tx.objectStore(STORES.trainingPrefs);
        const current = ((await requestToPromise(prefsStore.get("prefs"))) as TrainingPrefs | undefined) ?? defaultTrainingPrefs(now);
        const next = prefsAfterProgramRemoved(current, id, now);
        if (next !== current) prefsStore.put(next);
        return next;
      });
    },

    async installTemplate(program, customs, now) {
      ensure(program, isProgramRecord, "Ficha");
      for (const c of customs) ensure(c, isCustomExerciseRecord, "Exercício");
      return db
        .transaction([STORES.customExercises, STORES.trainingPrograms, STORES.trainingPrefs], "readwrite", async (tx) => {
          const programs = tx.objectStore(STORES.trainingPrograms);
          const existing = (await requestToPromise(programs.getAll())) as TrainingProgram[];
          if (existing.some((p) => searchKeyOf(p.name) === searchKeyOf(program.name))) throw new TemplateInstalledError(program.name);
          const customStore = tx.objectStore(STORES.customExercises);
          for (const c of customs) customStore.put(c);
          // Todo exercício próprio usado pela ficha precisa existir e não estar excluído.
          for (const id of new Set(program.days.flatMap((d) => d.exercises.map((e) => e.exerciseId)))) {
            if (!isCustomId(id) || customs.some((c) => c.id === id)) continue;
            const custom = (await requestToPromise(customStore.get(id))) as CustomExercise | undefined;
            if (!custom || custom.deletedAt !== null) throw new DbError("transaction-failed", "A rotina usa um exercício personalizado que não existe mais.");
          }
          programs.put(program);
          const prefsStore = tx.objectStore(STORES.trainingPrefs);
          const current = ((await requestToPromise(prefsStore.get("prefs"))) as TrainingPrefs | undefined) ?? defaultTrainingPrefs(now);
          const next = withActiveProgram(current, program.id, now);
          ensure(next, isTrainingPrefsRecord, "Preferências do treino");
          prefsStore.put(next);
          return next;
        })
        .catch(unwrap);
    },

    async savePrefs(prefs) {
      ensure(prefs, isTrainingPrefsRecord, "Preferências do treino");
      await db.transaction(STORES.trainingPrefs, "readwrite", (tx) => requestToPromise(tx.objectStore(STORES.trainingPrefs).put(prefs)));
    },

    async startSession(session) {
      const fresh: TrainingSession = { ...session, revision: 0 };
      ensure(fresh, isSessionRecord, "Sessão de treino");
      if (fresh.status === "concluida") throw new DbError("transaction-failed", "Uma sessão nova não pode começar concluída.");
      return db
        .transaction(STORES.trainingSessions, "readwrite", async (tx) => {
          const existing = await findActive(tx);
          if (existing) throw new ActiveSessionError(existing);
          tx.objectStore(STORES.trainingSessions).add(fresh);
          return fresh;
        })
        .catch(unwrap);
    },

    async saveSession(session) {
      const next: TrainingSession = { ...session, revision: session.revision + 1 };
      ensure(next, isSessionRecord, "Sessão de treino");
      return db
        .transaction(STORES.trainingSessions, "readwrite", async (tx) => {
          const store = tx.objectStore(STORES.trainingSessions);
          const stored = (await requestToPromise(store.get(session.id))) as TrainingSession | undefined;
          if (!stored || stored.revision !== session.revision) throw new SessionConflictError(stored ?? null);
          if (stored.status === "concluida" && next.status !== "concluida") throw new DbError("transaction-failed", "Um treino finalizado não volta a ficar em andamento.");
          if (stored.status !== "concluida" && next.status === "concluida") throw new DbError("transaction-failed", "Use a finalização para concluir o treino.");
          if (stored.status !== "concluida" && next.status !== "concluida") {
            // Só esta sessão pode estar ativa.
            const other = await findActive(tx);
            if (other && other.id !== session.id) throw new ActiveSessionError(other);
          }
          store.put(next);
          return next;
        })
        .catch(unwrap);
    },

    async finishSession(session, now) {
      const next: TrainingSession = { ...session, revision: session.revision + 1 };
      ensure(next, isSessionRecord, "Sessão de treino");
      if (next.status !== "concluida") throw new DbError("transaction-failed", "A sessão precisa estar finalizada.");
      return db
        .transaction([STORES.trainingSessions, STORES.exercisePrefs], "readwrite", async (tx) => {
          const store = tx.objectStore(STORES.trainingSessions);
          const stored = (await requestToPromise(store.get(session.id))) as TrainingSession | undefined;
          if (!stored || stored.revision !== session.revision) throw new SessionConflictError(stored ?? null);
          store.put(next);
          const used = new Set(next.exercises.filter((e) => e.sets.some((s) => s.done)).map((e) => e.exerciseId));
          const prefsStore = tx.objectStore(STORES.exercisePrefs);
          const at = now.toISOString();
          for (const id of used) {
            const current = (await requestToPromise(prefsStore.get(id))) as ExercisePrefs | undefined;
            prefsStore.put(touchedPrefs(current, id, at, null));
          }
          return next;
        })
        .catch(unwrap);
    },

    async deleteSession(id) {
      await db.transaction(STORES.trainingSessions, "readwrite", (tx) => requestToPromise(tx.objectStore(STORES.trainingSessions).delete(id)));
    },

    async getSession(id) {
      return db.transaction(STORES.trainingSessions, "readonly", async (tx) => {
        return ((await requestToPromise(tx.objectStore(STORES.trainingSessions).get(id))) as TrainingSession | undefined) ?? null;
      });
    },

    async activeSession() {
      return db.transaction(STORES.trainingSessions, "readonly", findActive);
    },

    sessionsInRange: (fromKey, toKey) => sessionsByIndex("by_day", IDBKeyRange.bound(fromKey, toKey)),

    sessionsWithExercise: (exerciseId) => sessionsByIndex("by_exercise", exerciseId),

    async recentSessions(limit) {
      return db.transaction(STORES.trainingSessions, "readonly", async (tx) => {
        const out: TrainingSession[] = [];
        if (limit <= 0) return out;
        await new Promise<void>((resolve, reject) => {
          const req = tx.objectStore(STORES.trainingSessions).index("by_day").openCursor(null, "prev");
          req.onerror = () => reject(req.error);
          req.onsuccess = () => {
            const cursor = req.result;
            if (!cursor) return resolve();
            out.push(cursor.value as TrainingSession);
            if (out.length >= limit) return resolve();
            cursor.continue();
          };
        });
        return out;
      });
    },
  };
}
