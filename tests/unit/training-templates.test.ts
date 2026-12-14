// Rotina pronta "Push Pull Legs e Upper Lower": o modelo bate com o programa no Lyfta (12/12/2026),
// usa só exercícios que existem, não duplica nada ao instalar e a troca de exercício preserva a configuração.
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { libraryById, libraryExercises } from "../../src/data/exercises/library.ts";
import { searchKeyOf } from "../../src/domain/nutrition/entries.ts";
import { describeConfig } from "../../src/domain/training/format.ts";
import { replaceExercise } from "../../src/domain/training/program.ts";
import { isCustomExerciseRecord, isProgramRecord } from "../../src/domain/training/records.ts";
import { instantiateTemplate, isTemplateInstalled, PPL_UPPER_LOWER, TEMPLATE_OWN_PREFIX, type TemplateContext } from "../../src/domain/training/templates.ts";
import type { CustomExercise } from "../../src/domain/training/types.ts";

const NOW = new Date("2026-12-12T12:00:00Z");
const library = libraryExercises();
const byId = libraryById();
const libraryNames = new Set(library.flatMap((e) => [searchKeyOf(e.name), ...e.altNames.map(searchKeyOf)]));

function ctx(customExercises: CustomExercise[] = []): TemplateContext {
  let n = 0;
  return {
    customExercises,
    libraryMeasure: (id) => {
      const e = byId.get(id);
      return e && !e.retired ? e.measure : undefined;
    },
    libraryNames,
    now: NOW,
    newId: () => `id-${++n}`,
  };
}

/**
 * Seu programa no Lyfta como está em 12/12/2026 (https://lyfta.app/cp/2yfd0), na ordem de lá:
 * nome no Lyfta, nome no ASCEND e "séries × repetições, descanso". Descansos: os que já estavam
 * no app (sua escolha em 12/12); bicicleta e esteira, 1 série por tempo sem meta, com 1 min (padrão).
 */
const LYFTA: Record<string, [string, string, string][]> = {
  Push: [
    ["Bench Press", "Supino reto com barra", "4 × 8–20, 2 min"],
    ["Incline Bench Press", "Supino inclinado com halteres", "3 × 6, 2 min"],
    ["Lever Seated Fly", "Voador", "2 × 7–8, 1 min"],
    ["Lever Seated Reverse Fly", "Crucifixo inverso na máquina", "3 × 6, 1 min"],
    ["Lever Lateral Raise", "Elevação lateral na máquina", "3 × 6–8, 1 min"],
    ["Triceps Pushdown", "Tríceps na polia com barra", "5 × 3–7, 1 min"],
  ],
  Pull: [
    ["Lever Lying Banded T-bar Row", "Remada cavalinho com apoio no peito", "4 × 8–20, 2 min"],
    ["Lever Lateral Wide Pulldown", "Puxada aberta articulada", "2 × 8, 1 min 30 s"],
    ["Lever Seated Row", "Remada articulada", "2 × 8, 1 min 30 s"],
    ["Cable Standing Lat Pushdown", "Pulldown com braços estendidos", "2 × 8, 1 min 30 s"],
    ["Biceps Curl", "Rosca direta na polia", "5 × 3–7, 1 min"],
  ],
  Legs: [
    ["Sled Closer Hack Squat", "Agachamento hack com base fechada", "3 × 10–15, 2 min"],
    ["Sled 45 degrees Leg Press", "Leg press", "3 × 10, 2 min"],
    ["Lever Leg Extension", "Cadeira extensora", "2 × 15, 1 min"],
    ["Lever Seated Leg Curl", "Cadeira flexora", "3 × 12–15, 1 min"],
    ["Barbell Stiff Legged Deadlift", "Stiff com barra", "2 × 12, 2 min"],
    ["Lever Seated Hip Abduction", "Cadeira abdutora", "2 × 15, 1 min"],
    ["Standing Calf Raise", "Panturrilha em pé com halteres", "2 × 15, 1 min"],
    ["Lever Total Abdominal Crunch", "Abdominal na máquina", "2 × 10–12, 1 min"],
    ["Stationary Bike Run", "Bicicleta ergométrica", "1 série, 1 min"],
  ],
  Upper: [
    ["Lever Lying Chest Press", "Supino deitado articulado", "4 × 6–20, 2 min"],
    ["Lever Incline Fly (male)", "Crucifixo inclinado na máquina", "2 × 7–8, 1 min"],
    ["Lever Lying Banded T-bar Row", "Remada cavalinho com apoio no peito", "4 × 8–20, 2 min"],
    ["Lever Lateral Wide Pulldown", "Puxada aberta articulada", "2 × 8, 1 min 30 s"],
    ["Lever Lateral Raise", "Elevação lateral na máquina", "3 × 10, 1 min"],
    ["Biceps Curl", "Rosca direta na polia", "5 × 3–7, 1 min"],
    ["Triceps Pushdown", "Tríceps na polia com barra", "5 × 3–7, 1 min"],
    ["Walking on Treadmill", "Caminhada na esteira", "1 série, 1 min"],
  ],
  Lower: [
    ["Sled Hack Squat", "Agachamento hack na máquina", "3 × 12–15, 2 min"],
    ["Bulgarian Split Squat", "Agachamento búlgaro sem carga", "2 × 10, 2 min"],
    ["Lever Lying Leg Curl", "Mesa flexora", "2 × 10, 1 min"],
    ["Lever Kneeling Leg Curl", "Flexora ajoelhada", "2 × 10, 1 min"],
    ["Lever Lying Crunch", "Abdominal deitado na máquina", "3 × 10, 1 min"],
  ],
};

describe("Push Pull Legs e Upper Lower: modelo", () => {
  test("cinco dias na ordem do Lyfta, com os exercícios, séries e repetições de lá; descanso de pelo menos 2 min", () => {
    const r = instantiateTemplate(PPL_UPPER_LOWER, ctx());
    assert.ok(r.ok, JSON.stringify(!r.ok && r.errors));
    const names = new Map<string, string>([...library.map((e) => [e.id, e.name] as const), ...r.value.customs.map((c) => [c.id, c.name] as const)]);
    assert.deepEqual(
      r.value.program.days.map((d) => d.name),
      ["Push", "Pull", "Legs", "Upper", "Lower"],
    );
    for (const day of r.value.program.days) {
      const actual = day.exercises.map((e) => [names.get(e.exerciseId), describeConfig(e)]);
      // A tabela guarda o descanso do Lyfta; na ficha, o que é menor que 2 min entra com 2 min (docs/treino-descanso.md).
      const minimo = (config: string) => config.replace(/, (?:1 min(?: \d+ s)?|\d+ s)$/, ", 2 min");
      assert.deepEqual(actual, LYFTA[day.name]!.map(([, name, config]) => [name, minimo(config)]), day.name);
    }
    for (const day of PPL_UPPER_LOWER.days) {
      assert.deepEqual(
        day.items.map((i) => i.origin),
        LYFTA[day.name]!.map(([origin]) => origin),
        `${day.name}: nomes do Lyfta`,
      );
    }
    assert.equal(r.value.program.days.reduce((n, d) => n + d.exercises.length, 0), 33);
    assert.equal(r.value.program.name, "Push Pull Legs e Upper Lower");
  });

  test("seg Push, ter Pull, qua Legs, sex Upper, sáb Lower; qui e dom sem treino", () => {
    const r = instantiateTemplate(PPL_UPPER_LOWER, ctx());
    assert.ok(r.ok);
    assert.deepEqual(
      r.value.program.days.map((d) => [d.name, d.weekdays]),
      [
        ["Push", [1]],
        ["Pull", [2]],
        ["Legs", [3]],
        ["Upper", [5]],
        ["Lower", [6]],
      ],
    );
    const used = r.value.program.days.flatMap((d) => d.weekdays);
    assert.equal(used.includes(4), false, "quinta");
    assert.equal(used.includes(0), false, "domingo");
  });

  test("cardio: 1 série por tempo, sem meta (o Lyfta não mostra o tempo)", () => {
    const r = instantiateTemplate(PPL_UPPER_LOWER, ctx());
    assert.ok(r.ok);
    const cardio = r.value.program.days.flatMap((d) => d.exercises).filter((e) => e.measure === "tempo");
    assert.equal(cardio.length, 2);
    for (const e of cardio) assert.deepEqual(e.sets, [{ warmup: false, technique: null, target: null, load: null }]);
  });

  test("todo exercício da biblioteca existe, não está retirado e usa a forma de registro da biblioteca", () => {
    for (const day of PPL_UPPER_LOWER.days) {
      for (const item of day.items) {
        if (item.exercise.startsWith(TEMPLATE_OWN_PREFIX)) continue;
        const e = byId.get(item.exercise);
        assert.ok(e, `${item.exercise} existe`);
        assert.equal(e.retired, false, `${item.exercise} não retirado`);
      }
    }
    const r = instantiateTemplate(PPL_UPPER_LOWER, ctx());
    assert.ok(r.ok);
    for (const day of r.value.program.days) for (const item of day.exercises) if (item.exerciseId.startsWith("lib:")) assert.equal(item.measure, byId.get(item.exerciseId)?.measure);
  });

  test("sem exercício repetido no mesmo dia; exercícios próprios com nomes que não existem na biblioteca", () => {
    for (const day of PPL_UPPER_LOWER.days) {
      const ids = day.items.map((i) => i.exercise);
      assert.equal(new Set(ids).size, ids.length, day.name);
    }
    for (const own of PPL_UPPER_LOWER.own) {
      assert.equal(libraryNames.has(searchKeyOf(own.name)), false, own.name);
      assert.ok(PPL_UPPER_LOWER.days.some((d) => d.items.some((i) => i.exercise === `${TEMPLATE_OWN_PREFIX}${own.key}`)), `${own.name} é usado`);
    }
    const ownNames = PPL_UPPER_LOWER.own.map((o) => searchKeyOf(o.name));
    assert.equal(new Set(ownNames).size, ownNames.length);
  });
});

describe("Push Pull Legs e Upper Lower: instalação", () => {
  test("ficha e exercícios próprios válidos, com ids únicos", () => {
    const r = instantiateTemplate(PPL_UPPER_LOWER, ctx());
    assert.ok(r.ok);
    assert.ok(isProgramRecord(r.value.program));
    assert.equal(r.value.customs.length, 8);
    for (const c of r.value.customs) assert.ok(isCustomExerciseRecord(c), c.name);
    const ids = [r.value.program.id, ...r.value.program.days.map((d) => d.id), ...r.value.program.days.flatMap((d) => d.exercises.map((e) => e.id)), ...r.value.customs.map((c) => c.id)];
    assert.equal(new Set(ids).size, ids.length);
    assert.equal(r.value.program.name, "Push Pull Legs e Upper Lower");
  });

  test("exercício próprio com o mesmo nome é reaproveitado; excluído com histórico volta a valer; nada duplica", () => {
    const first = instantiateTemplate(PPL_UPPER_LOWER, ctx());
    assert.ok(first.ok);
    const [a, b, ...rest] = first.value.customs as [CustomExercise, CustomExercise, ...CustomExercise[]];
    const deleted = { ...b, deletedAt: "2026-12-01T00:00:00.000Z" };
    const again = instantiateTemplate(PPL_UPPER_LOWER, ctx([a, deleted, ...rest]));
    assert.ok(again.ok);
    assert.deepEqual(again.value.customs.map((c) => [c.id, c.deletedAt]), [[b.id, null]], "só o excluído volta a ser gravado");
    assert.equal(again.value.reused.length, 7);
    const used = new Set(again.value.program.days.flatMap((d) => d.exercises.map((e) => e.exerciseId)).filter((id) => id.startsWith("own:")));
    assert.deepEqual([...used].sort(), first.value.customs.map((c) => c.id).sort());
  });

  test("reconhece a rotina já instalada pelo nome, sem acento nem maiúsculas", () => {
    const r = instantiateTemplate(PPL_UPPER_LOWER, ctx());
    assert.ok(r.ok);
    assert.equal(isTemplateInstalled([], PPL_UPPER_LOWER), false);
    assert.equal(isTemplateInstalled([{ ...r.value.program, name: "push pull LEGS e upper lower" }], PPL_UPPER_LOWER), true);
    assert.equal(isTemplateInstalled([{ ...r.value.program, name: "Saiyan Project" }], PPL_UPPER_LOWER), false, "a ficha antiga não esconde a nova");
  });

  test("recusa exercício da biblioteca inexistente", () => {
    const broken = { ...PPL_UPPER_LOWER, days: [{ name: "X", weekdays: [], items: [{ exercise: "lib:nao-existe", sets: 1, reps: [5, 5] as const, restSec: 60, origin: "X" }] }] };
    assert.equal(instantiateTemplate(broken, ctx()).ok, false);
  });
});

describe("Trocar exercício na ficha", () => {
  test("mantém séries, metas, descanso e o id do item; recusa o mesmo exercício", () => {
    const r = instantiateTemplate(PPL_UPPER_LOWER, ctx());
    assert.ok(r.ok);
    const program = r.value.program;
    const day = program.days[0]!;
    const item = day.exercises[1]!;
    const swapped = replaceExercise(program, day.id, item.id, "lib:supino-inclinado-barra", NOW);
    assert.ok(swapped.ok);
    const after = swapped.value.days[0]!.exercises[1]!;
    assert.equal(after.exerciseId, "lib:supino-inclinado-barra");
    assert.equal(after.id, item.id);
    assert.deepEqual({ ...after, exerciseId: item.exerciseId }, item);
    assert.equal(replaceExercise(program, day.id, item.id, item.exerciseId, NOW).ok, false);
    assert.equal(replaceExercise(program, day.id, "nao-existe", "lib:voador", NOW).ok, false);
  });
});
