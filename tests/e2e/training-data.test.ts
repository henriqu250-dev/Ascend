// Treino na camada de dados (Etapa A), no Chrome real: migração v4 → v5 com a Alimentação intacta,
// repositório, sessão única, revisão contra duas abas, recuperação, exclusões seguras e backup.
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import type { Browser, Page } from "playwright";
import { startServer, type StaticServer } from "../../tools/serve.ts";
import { buildHarness, launchBrowser, trackErrors } from "./support/browser.ts";
import type { Harness } from "./harness/harness.ts";
import { completeSet, finishSession, updateEntry } from "../../src/domain/training/session.ts";
import { defaultTrainingPrefs, type TrainingSession } from "../../src/domain/training/types.ts";
import { crucifixo, customs, plusMin, program, rosca, start, T0, unwrap } from "../unit/fixtures/training.ts";
import { arroz, DIET, frango, meal, T0 as NT0 } from "../unit/fixtures/nutrition.ts";
import { createDiet } from "../../src/domain/nutrition/plan.ts";
import { defaultSettings } from "../../src/domain/settings/settings.ts";

type W = { __harness: Harness };

let browser: Browser;
let server: StaticServer;
let page: Page;
let errors: string[];

before(async () => {
  server = await startServer(buildHarness());
  browser = await launchBrowser();
  page = await browser.newPage();
  errors = trackErrors(page);
  await page.goto(`${server.url}/index.html`);
  await page.waitForSelector("body[data-ready=true]", { state: "attached" });
});

after(async () => {
  await browser?.close();
  await server?.close();
});

const P = program();
const PREFS = { ...defaultTrainingPrefs(T0), activeProgramId: P.id, loadStep: 2.5 };

function finished(startAt: Date, loads: number[]): TrainingSession {
  let s = start(P, 0, startAt);
  const ex = s.exercises[0]!;
  ex.sets.forEach((set, i) => {
    s = unwrap(updateEntry(s, ex.key, set.id, "principal", { load: loads[i] ?? null, reps: 10 }, startAt));
    // Sem carga informada, a série fica "sem registro" (Etapa 1): concluir pede a confirmação explícita.
    s = unwrap(completeSet(s, ex.key, set.id, startAt, { semRegistro: loads[i] === undefined }));
  });
  return unwrap(finishSession(s, plusMin(startAt, 40), plusMin(startAt, 40)));
}

describe("migração v4 → v5", () => {
  test("banco da Alimentação v2 (v4) com dados reais vira v5: nada da Alimentação muda, stores do Treino nascem vazias", async () => {
    const almoco = meal("Almoço", "12:30", [
      [arroz, 150],
      [frango, 120],
    ]);
    const fixtures = {
      settings: { ...defaultSettings(NT0), displayName: "Ana" },
      foods: [arroz, frango],
      diet: createDiet("Minha dieta", DIET, NT0),
      meal: almoco,
      prefs: { id: "prefs" as const, activeDietId: DIET, updatedAt: NT0.toISOString() },
      goals: { id: "goals" as const, kcal: 2100, protein: 140, carbs: null, fat: null, updatedAt: NT0.toISOString() },
    };
    const r = await page.evaluate(async (f) => {
      const h = (window as unknown as W).__harness;
      const nutritionStores = ["settings", "foods", "foodPrefs", "diets", "mealPlan", "dayMeals", "nutritionGoals", "nutritionPrefs", "nutritionDays"] as const;
      const dump = (db: Awaited<ReturnType<typeof h.openDatabase>>) =>
        db.transaction([...nutritionStores], "readonly", async (tx) => {
          const out: Record<string, unknown[]> = {};
          for (const s of nutritionStores) out[s] = await h.requestToPromise(tx.objectStore(s).getAll());
          return out;
        });
      const v4 = await h.openDatabase({ name: "t-v4-v5", migrations: h.MIGRATIONS.slice(0, 4) });
      await h.createSettingsRepository(v4).save(f.settings);
      const repo = h.createNutritionRepository(v4);
      for (const food of f.foods) await repo.saveFood(food);
      await repo.saveDiet(f.diet, [f.meal]);
      await repo.savePrefs(f.prefs);
      await repo.saveGoals(f.goals);
      await repo.applyDayChange({ put: [], remove: [], touchFoods: [f.foods[0]!.id] }, new Date("2026-12-01T12:00:00Z"));
      await repo.closeDays([], [{ dayKey: "2026-11-30", closedAt: "2026-12-01T03:00:00.000Z", dietId: null }]);
      const before = await dump(v4);
      v4.close();

      // Até a v5 (a migração deste teste); a v6 (Rotina) tem o teste dela em routine-data.test.ts.
      const v5 = await h.openDatabase({ name: "t-v4-v5", migrations: h.MIGRATIONS.slice(0, 5) });
      const afterDump = await dump(v5);
      const schema = await h.readSchemaInfo(v5);
      const training = await v5.transaction(["customExercises", "exercisePrefs", "trainingPrograms", "trainingSessions", "trainingPrefs"], "readonly", async (tx) => ({
        counts: await Promise.all(["customExercises", "exercisePrefs", "trainingPrograms", "trainingSessions", "trainingPrefs"].map((s) => h.requestToPromise(tx.objectStore(s).count()))),
        sessionIndexes: Array.from(tx.objectStore("trainingSessions").indexNames).sort(),
        multiEntry: tx.objectStore("trainingSessions").index("by_exercise").multiEntry,
      }));
      const snapshot = await h.createTrainingRepository(v5).loadAll(new Date("2026-12-01T12:00:00Z"));
      v5.close();
      return { before, after: afterDump, version: v5.version, history: schema?.history.map((x) => [x.from, x.to]), training, snapshot };
    }, fixtures);
    assert.equal(r.version, 5);
    assert.deepEqual(r.history, [[0, 4], [4, 5]]);
    assert.deepEqual(r.after, r.before, "todos os registros da Alimentação e dos ajustes idênticos");
    assert.equal(r.before.foods!.length, 2);
    assert.equal(r.before.mealPlan!.length, 1);
    assert.deepEqual(r.training.counts, [0, 0, 0, 0, 0]);
    assert.deepEqual(r.training.sessionIndexes, ["by_day", "by_exercise", "by_status"]);
    assert.equal(r.training.multiEntry, true);
    assert.deepEqual([r.snapshot.programs, r.snapshot.activeSession, r.snapshot.prefs.loadStep, r.snapshot.prefs.showEstimate], [[], null, 1, false], "preferências padrão, sem gravar nada");
  });
});

describe("repositório do Treino", () => {
  test("fichas, personalizados, favoritos, recentes e última configuração", async () => {
    const r = await page.evaluate(
      async ({ customs, program, prefs }) => {
        const h = (window as unknown as W).__harness;
        const db = await h.openDatabase({ name: "t-treino-repo" });
        const repo = h.createTrainingRepository(db);
        for (const c of customs) await repo.saveCustomExercise(c);
        const ex = program.days[0]!.exercises[0]!;
        const { id: _id, exerciseId, ...config } = ex;
        const touched = await repo.saveProgram(program, [{ exerciseId, config }], new Date("2026-12-01T13:00:00Z"));
        await repo.savePrefs(prefs);
        const fav = await repo.setFavorite(program.days[0]!.exercises[1]!.exerciseId, true);
        const again = await repo.saveProgram(program, [{ exerciseId, config: null }], new Date("2026-12-02T13:00:00Z"));
        const all = await repo.loadAll(new Date());
        db.close();
        return { touched, fav, again, all };
      },
      { customs, program: P, prefs: PREFS },
    );
    assert.deepEqual(r.all.programs, [P]);
    assert.equal(r.all.customExercises.length, customs.length);
    assert.equal(r.all.prefs.activeProgramId, P.id);
    assert.equal(r.all.prefs.loadStep, 2.5);
    assert.equal(r.touched[0]!.useCount, 1);
    assert.equal(r.touched[0]!.lastConfig?.sets[0]?.load, 40);
    assert.deepEqual([r.again[0]!.useCount, r.again[0]!.lastUsedAt, r.again[0]!.lastConfig?.restSec], [2, "2026-12-02T13:00:00.000Z", 150], "sem nova configuração, mantém a última");
    assert.deepEqual([r.fav.favorite, r.fav.useCount, r.fav.lastUsedAt], [true, 0, null]);
    assert.equal(r.all.exercisePrefs.length, 2);
  });

  test("uma sessão ativa por vez, garantida no banco", async () => {
    const a = start(P, 0, T0);
    const b = start(P, 1, plusMin(T0, 5));
    const done = unwrap(finishSession(a, plusMin(T0, 30), plusMin(T0, 30)));
    const r = await page.evaluate(
      async ({ a, b, done }) => {
        const h = (window as unknown as W).__harness;
        const db = await h.openDatabase({ name: "t-treino-unica" });
        const repo = h.createTrainingRepository(db);
        await repo.startSession(a);
        let blocked = "";
        let existing = "";
        try {
          await repo.startSession(b);
        } catch (e) {
          blocked = (e as Error).name;
          existing = e instanceof h.ActiveSessionError ? e.existing.id : "";
        }
        const active = await repo.activeSession();
        await repo.finishSession({ ...done, revision: 0 }, new Date("2026-12-01T13:30:00Z"));
        const second = await repo.startSession(b);
        const count = await db.transaction("trainingSessions", "readonly", (tx) => h.requestToPromise(tx.objectStore("trainingSessions").count()));
        db.close();
        return { blocked, existing, active: active?.id, second: second.id, count };
      },
      { a, b, done },
    );
    assert.deepEqual(r, { blocked: "ActiveSessionError", existing: a.id, active: a.id, second: b.id, count: 2 });
  });

  test("duas abas: quem grava com revisão antiga recebe o conflito e nada é sobrescrito", async () => {
    const s = start(P, 0, T0);
    const ex = s.exercises[0]!;
    const tabA = unwrap(updateEntry(s, ex.key, ex.sets[0]!.id, "principal", { load: 42.5 }, plusMin(T0, 1)));
    const tabB = unwrap(updateEntry(s, ex.key, ex.sets[0]!.id, "principal", { load: 30 }, plusMin(T0, 1)));
    const r = await page.evaluate(
      async ({ s, tabA, tabB }) => {
        const h = (window as unknown as W).__harness;
        const db1 = await h.openDatabase({ name: "t-treino-abas" });
        const db2 = await h.openDatabase({ name: "t-treino-abas" });
        const repo1 = h.createTrainingRepository(db1);
        const repo2 = h.createTrainingRepository(db2);
        await repo1.startSession(s);
        const saved = await repo1.saveSession(tabA);
        let conflict = "";
        let storedLoad: number | null = null;
        try {
          await repo2.saveSession(tabB);
        } catch (e) {
          conflict = (e as Error).name;
          if (e instanceof h.SessionConflictError) storedLoad = e.stored?.exercises[0]?.sets[0]?.entries[0]?.load ?? null;
        }
        const final = await repo2.getSession(s.id);
        db1.close();
        db2.close();
        return { revision: saved.revision, conflict, storedLoad, finalLoad: final?.exercises[0]?.sets[0]?.entries[0]?.load, finalRevision: final?.revision };
      },
      { s, tabA, tabB },
    );
    assert.deepEqual(r, { revision: 1, conflict: "SessionConflictError", storedLoad: 42.5, finalLoad: 42.5, finalRevision: 1 });
  });

  test("recuperação: fechar e reabrir devolve a sessão no mesmo exercício, com séries e descanso", async () => {
    let s = start(P, 0, T0);
    const ex = s.exercises[0]!;
    s = unwrap(updateEntry(s, ex.key, ex.sets[0]!.id, "principal", { load: 42.5, reps: 9 }, plusMin(T0, 2)));
    s = unwrap(completeSet(s, ex.key, ex.sets[0]!.id, plusMin(T0, 2)));
    const r = await page.evaluate(async (s) => {
      const h = (window as unknown as W).__harness;
      const db = await h.openDatabase({ name: "t-treino-recupera" });
      const repo = h.createTrainingRepository(db);
      const created = await repo.startSession({ ...s, revision: 0 });
      const moved = await repo.saveSession({ ...created, current: 1 });
      db.close();
      const reopened = await h.openDatabase({ name: "t-treino-recupera" });
      const snapshot = await h.createTrainingRepository(reopened).loadAll(new Date());
      reopened.close();
      return { saved: moved, recovered: snapshot.activeSession };
    }, s);
    assert.deepEqual(r.recovered, r.saved);
    assert.equal(r.recovered?.current, 1);
    assert.equal(r.recovered?.exercises[0]?.sets[0]?.done, true);
    assert.equal(r.recovered?.exercises[0]?.sets[0]?.entries[0]?.load, 42.5);
    assert.equal(r.recovered?.rest?.endsAt, s.rest?.endsAt, "descanso pelo horário de término");
  });

  test("exclusões seguras: exercício em ficha bloqueia; com histórico é marcado; sem nada é apagado; ficha excluída mantém as sessões", async () => {
    const session = finished(T0, [40, 42.5, 45]);
    const avulso = { ...crucifixo, id: "own:avulso", name: "Avulso", searchKey: "avulso" };
    const withoutRosca = structuredClone(P);
    withoutRosca.days[0]!.exercises = withoutRosca.days[0]!.exercises.filter((e) => e.exerciseId !== rosca.id);
    const r = await page.evaluate(
      async ({ customs, avulso, program, withoutRosca, session, prefs, rosca }) => {
        const h = (window as unknown as W).__harness;
        const db = await h.openDatabase({ name: "t-treino-exclusoes" });
        const repo = h.createTrainingRepository(db);
        for (const c of [...customs, avulso]) await repo.saveCustomExercise(c);
        await repo.saveProgram(program);
        await repo.savePrefs(prefs);
        await db.transaction("trainingSessions", "readwrite", (tx) => h.requestToPromise(tx.objectStore("trainingSessions").put(session)));
        await repo.setFavorite(avulso.id, true);

        let blocked: string[] = [];
        try {
          await repo.deleteCustomExercise(rosca.id, new Date());
        } catch (e) {
          if (e instanceof h.ExerciseInUseError) blocked = e.places.map((p) => `${p.programName}/${p.dayName}`);
        }
        await repo.saveProgram(withoutRosca);
        const soft = await repo.deleteCustomExercise(rosca.id, new Date("2026-12-02T10:00:00Z"));
        const hard = await repo.deleteCustomExercise(avulso.id, new Date("2026-12-02T10:00:00Z"));
        let refused = "";
        try {
          await repo.saveProgram(program);
        } catch (e) {
          refused = (e as Error).message;
        }
        const nextPrefs = await repo.deleteProgram(program.id, new Date("2026-12-02T11:00:00Z"));
        const all = await repo.loadAll(new Date());
        const kept = await repo.getSession(session.id);
        await repo.deleteSession(session.id);
        const gone = await repo.getSession(session.id);
        db.close();
        return { blocked, soft, hard, refused, nextPrefs, all, kept, gone };
      },
      { customs, avulso, program: P, withoutRosca, session, prefs: PREFS, rosca },
    );
    assert.deepEqual(r.blocked, ["ABC/A — Peito"]);
    assert.equal(r.soft, "soft", "a rosca aparece num treino registrado: fica marcada como excluída");
    assert.equal(r.hard, "hard", "sem ficha e sem histórico: apagado de vez, com favorito");
    assert.ok(r.all.customExercises.find((c) => c.id === rosca.id)?.deletedAt);
    assert.equal(r.all.customExercises.some((c) => c.id === "own:avulso"), false);
    assert.equal(r.all.exercisePrefs.some((p) => p.exerciseId === "own:avulso"), false);
    assert.match(r.refused, /não existe mais/, "ficha não volta a usar exercício excluído");
    assert.equal(r.nextPrefs.activeProgramId, null, "ficha ativa excluída deixa de ser ativa");
    assert.equal(r.all.programs.length, 0);
    assert.deepEqual([r.kept?.programId, r.kept?.dayId, r.kept?.programName, r.kept?.dayName, r.kept?.revision], [null, null, "ABC", "A — Peito", 1], "a sessão continua no histórico com os nomes copiados");
    assert.deepEqual(r.kept?.exercises.map((e) => e.name), ["Supino reto", "Rosca alternada", "Prancha"]);
    assert.equal(r.gone, null);
  });

  test("consultas por período, por exercício e mais recentes usam os índices", async () => {
    const s1 = finished(new Date("2026-11-28T18:00:00-03:00"), [40]);
    const s2 = finished(new Date("2026-11-30T18:00:00-03:00"), [42.5]);
    const s3 = finished(new Date("2026-12-02T02:30:00-03:00"), [45]);
    const r = await page.evaluate(async (list) => {
      const h = (window as unknown as W).__harness;
      const db = await h.openDatabase({ name: "t-treino-consultas" });
      await db.transaction("trainingSessions", "readwrite", async (tx) => {
        for (const s of list) tx.objectStore("trainingSessions").put(s);
      });
      const repo = h.createTrainingRepository(db);
      const range = await repo.sessionsInRange("2026-11-29", "2026-12-01");
      const byExercise = await repo.sessionsWithExercise(list[0]!.exercises[1]!.exerciseId);
      const recent = await repo.recentSessions(2);
      db.close();
      return { range: range.map((s) => s.dayKey), byExercise: byExercise.length, recent: recent.map((s) => s.dayKey) };
    }, [s1, s2, s3]);
    assert.deepEqual(r.range, ["2026-11-30", "2026-12-01"], "a sessão das 02:30 do dia 2 pertence ao dia 1");
    assert.equal(r.byExercise, 3);
    assert.deepEqual(r.recent, ["2026-12-01", "2026-11-30"]);
  });

  test("registro inválido não é gravado e nada muda", async () => {
    const r = await page.evaluate(async (program) => {
      const h = (window as unknown as W).__harness;
      const db = await h.openDatabase({ name: "t-treino-invalido" });
      const repo = h.createTrainingRepository(db);
      const errors: string[] = [];
      for (const bad of [{ ...program, name: "" }, { ...program, days: [{ ...program.days[0]!, weekdays: [7] }] }]) {
        try {
          await repo.saveProgram(bad);
        } catch (e) {
          errors.push((e as Error).name);
        }
      }
      try {
        await repo.savePrefs({ ...h.defaultTrainingPrefs(new Date()), loadStep: 0 });
      } catch (e) {
        errors.push((e as Error).name);
      }
      const all = await repo.loadAll(new Date());
      db.close();
      return { errors, programs: all.programs.length };
    }, P);
    assert.deepEqual(r, { errors: ["DbError", "DbError", "DbError"], programs: 0 });
  });
});

describe("backup completo com Treino", () => {
  test("exportar e restaurar devolve fichas, sessões, personalizados e preferências exatamente, com decimais", async () => {
    const session = finished(T0, [42.5, 1.25, 0.125]);
    const r = await page.evaluate(
      async ({ customs, program, prefs, session }) => {
        const h = (window as unknown as W).__harness;
        const db = await h.openDatabase({ name: "t-treino-backup" });
        const repo = h.createTrainingRepository(db);
        for (const c of customs) await repo.saveCustomExercise(c);
        await repo.saveProgram(program);
        await repo.savePrefs(prefs);
        await repo.setFavorite(customs[0]!.id, true);
        await db.transaction("trainingSessions", "readwrite", (tx) => h.requestToPromise(tx.objectStore("trainingSessions").put(session)));
        const before = await repo.loadAll(new Date());
        const beforeSession = await repo.getSession(session.id);
        const file = await h.exportBackup(db, { appVersion: "0.4.0-dev.1", now: new Date("2026-12-01T21:00:00Z") });
        await repo.deleteSession(session.id);
        await repo.deleteProgram(program.id, new Date());
        const read = await h.readBackupFile(JSON.stringify(file));
        if (!read.ok) return { error: read.problem.detail ?? read.problem.message };
        await h.restoreBackup(db, read.backup);
        const afterAll = await repo.loadAll(new Date());
        const afterSession = await repo.getSession(session.id);
        db.close();
        return { counts: file.counts, before, after: afterAll, beforeSession, afterSession };
      },
      { customs, program: P, prefs: PREFS, session },
    );
    assert.ok(!("error" in r), JSON.stringify(r));
    if ("error" in r) return;
    assert.deepEqual(
      [r.counts.customExercises, r.counts.exercisePrefs, r.counts.trainingPrograms, r.counts.trainingPrefs, r.counts.trainingSessions],
      [customs.length, 1, 1, 1, 1],
    );
    assert.deepEqual(r.after, r.before);
    assert.deepEqual(r.afterSession, r.beforeSession);
    assert.deepEqual(r.afterSession?.exercises[0]?.sets.map((s) => s.entries[0]?.load), [42.5, 1.25, 0.125]);
  });
});

test("nenhum erro de JavaScript na página de integração do Treino", () => {
  assert.deepEqual(errors, []);
});
