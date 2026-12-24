// Backup com dados do Treino: ida e volta, decimais preservados, referências conferidas e backups antigos.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createBackupFile, readBackupFile } from "../../src/data/backup/backupFile.ts";
import { trainingCrossCheck } from "../../src/data/backup/trainingValidators.ts";
import { defaultSettings } from "../../src/domain/settings/settings.ts";
import { softDeleted } from "../../src/domain/training/exercises.ts";
import { completeSet, finishSession, updateEntry } from "../../src/domain/training/session.ts";
import { defaultTrainingPrefs, type TrainingSession } from "../../src/domain/training/types.ts";
import { customs, plusMin, program, rosca, start, supino, T0, unwrap } from "./fixtures/training.ts";

const p = program();
const prefs = { ...defaultTrainingPrefs(T0), activeProgramId: p.id, loadStep: 1.25 };

function finishedSession(): TrainingSession {
  let s = start(p, 0, T0);
  const ex = s.exercises[0]!;
  const loads = [42.5, 1.25, 0.125];
  ex.sets.forEach((set, i) => {
    s = unwrap(updateEntry(s, ex.key, set.id, "principal", { load: loads[i]!, reps: 10 }, T0));
    s = unwrap(completeSet(s, ex.key, set.id, T0));
  });
  return unwrap(finishSession(s, plusMin(T0, 45), plusMin(T0, 45)));
}

const session = finishedSession();

function data(over: Record<string, unknown[]> = {}) {
  return {
    settings: [defaultSettings(T0)],
    customExercises: customs,
    exercisePrefs: [{ exerciseId: supino.id, favorite: true, lastUsedAt: T0.toISOString(), useCount: 3, lastConfig: null }],
    trainingPrograms: [p],
    trainingPrefs: [prefs],
    trainingSessions: [session],
    ...over,
  };
}

async function read(d: Record<string, unknown[]>, schemaVersion = 5) {
  return readBackupFile(JSON.stringify(await createBackupFile({ data: d, schemaVersion, appVersion: "0.4.0-dev.1", now: T0 })));
}

async function problem(d: Record<string, unknown[]>): Promise<string> {
  const r = await read(d);
  assert.equal(r.ok, false, "o backup deveria ser recusado");
  return r.ok ? "" : (r.problem.detail ?? r.problem.message);
}

test("backup com fichas, sessões, personalizados e preferências faz ida e volta completa", async () => {
  const r = await read(data());
  assert.ok(r.ok, r.ok ? "" : (r.problem.detail ?? r.problem.message));
  if (!r.ok) return;
  assert.deepEqual(
    { customExercises: r.backup.counts.customExercises, exercisePrefs: r.backup.counts.exercisePrefs, trainingPrograms: r.backup.counts.trainingPrograms, trainingPrefs: r.backup.counts.trainingPrefs, trainingSessions: r.backup.counts.trainingSessions },
    { customExercises: 5, exercisePrefs: 1, trainingPrograms: 1, trainingPrefs: 1, trainingSessions: 1 },
  );
  assert.deepEqual(r.backup.data.trainingSessions, [session]);
  assert.deepEqual(r.backup.data.trainingPrograms, [p]);
});

test("cargas decimais e passo personalizado chegam exatamente como foram gravados", async () => {
  const r = await read(data());
  assert.ok(r.ok);
  if (!r.ok) return;
  const s = r.backup.data.trainingSessions![0] as TrainingSession;
  assert.deepEqual(s.exercises[0]!.sets.map((x) => x.entries[0]!.load), [42.5, 1.25, 0.125]);
  assert.equal((r.backup.data.trainingPrograms![0] as typeof p).days[0]!.exercises[0]!.sets[0]!.load, 40);
  assert.equal((r.backup.data.trainingPrefs![0] as typeof prefs).loadStep, 1.25);
});

test("backups das versões anteriores (sem treino) continuam importáveis, com o treino vazio", async () => {
  for (const version of [2, 4]) {
    const r = await read({ settings: [defaultSettings(T0)] }, version);
    assert.ok(r.ok, `v${version}`);
    if (r.ok) {
      assert.equal(r.backup.schemaVersion, 14);
      for (const store of ["customExercises", "exercisePrefs", "trainingPrograms", "trainingPrefs", "trainingSessions"]) assert.equal(r.backup.counts[store], 0, store);
    }
  }
});

test("referências quebradas são recusadas", async () => {
  assert.match(await problem(data({ customExercises: customs.filter((c) => c.id !== supino.id) })), /ficha "ABC" usa um exercício que não está no backup/);
  assert.match(await problem(data({ trainingPrograms: [], trainingPrefs: [defaultTrainingPrefs(T0)] })), /aponta para uma ficha que não está no backup/);
  assert.match(await problem(data({ trainingSessions: [{ ...session, programId: null, dayId: null }], trainingPrefs: [{ ...prefs, activeProgramId: "sumiu" }] })), /ficha ativa não está no backup/);
  assert.match(await problem(data({ trainingPrograms: [{ ...p, archived: true }] })), /ficha ativa está arquivada/);
  assert.match(await problem(data({ exercisePrefs: [{ exerciseId: "own:sumiu", favorite: true, lastUsedAt: null, useCount: 0, lastConfig: null }] })), /favorito ou recente/);
  assert.match(await problem(data({ customExercises: customs.map((c) => (c.id === rosca.id ? softDeleted(c, T0) : c)) })), /exercício personalizado excluído/);
});

test("mais de uma sessão ativa, ids repetidos ou registros malformados são recusados", async () => {
  const a = start(p, 0, T0);
  const b = { ...start(p, 1, T0) };
  assert.match(await problem(data({ trainingSessions: [a, b] })), /mais de uma sessão de treino em andamento/);
  assert.match(await problem(data({ trainingSessions: [session, session] })), /id de sessão repetido/);
  assert.match(await problem(data({ trainingSessions: [{ ...session, durationSec: null }] })), /sessões de treino\[0\]/);
  assert.match(await problem(data({ trainingPrefs: [prefs, prefs] })), /mais de um registro de preferências do treino/);
  const broken = structuredClone(session);
  broken.exercises[0]!.sets[0]!.entries[0]!.load = 42.5001;
  assert.match(await problem(data({ trainingSessions: [broken] })), /sessões de treino\[0\]/);
});

test("exercício da biblioteca só é aceito se existir na biblioteca (ou como lápide)", () => {
  const withLib = structuredClone(p);
  withLib.days[0]!.exercises[0]!.exerciseId = "lib:Barbell_Bench_Press";
  const base = { customExercises: customs, trainingPrograms: [withLib], trainingPrefs: [prefs], trainingSessions: [], exercisePrefs: [] };
  assert.match(trainingCrossCheck(base, new Set()) ?? "", /não está no backup/, "a biblioteca ainda está vazia na Etapa A");
  assert.equal(trainingCrossCheck(base, new Set(["lib:Barbell_Bench_Press"])), null);
});

test("com a biblioteca preenchida (T1), um backup da 0.4 sem exercícios da biblioteca continua sendo restaurado", async () => {
  const r = readBackupFile(JSON.stringify(await createBackupFile({ data: data(), schemaVersion: 5, appVersion: "0.4.0-dev.3", now: T0 })));
  const ok = await r;
  assert.ok(ok.ok, ok.ok ? "" : (ok.problem.detail ?? ok.problem.message));
  if (ok.ok) assert.deepEqual(ok.backup.data.trainingPrograms, [p]);
});

test("ficha com exercício real da biblioteca faz ida e volta; id que não existe na biblioteca é recusado", async () => {
  const withLib = structuredClone(p);
  withLib.days[0]!.exercises[0]!.exerciseId = "lib:supino-reto-barra";
  const r = await read(data({ trainingPrograms: [withLib], trainingSessions: [] }));
  assert.ok(r.ok, r.ok ? "" : (r.problem.detail ?? r.problem.message));
  const missing = structuredClone(p);
  missing.days[0]!.exercises[0]!.exerciseId = "lib:nao-existe";
  assert.match(await problem(data({ trainingPrograms: [missing], trainingSessions: [] })), /não está no backup/);
});
