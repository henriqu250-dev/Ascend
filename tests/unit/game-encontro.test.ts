// Monstros vivos, fase 1 (docs/monstros-animacao.md, seção 7.1): o que cada visita à aba Jogo apresenta e o que fica
// lembrado. Regras puras: uma entrada por encontro e por dia, o dia vira às 04:00 (o dayKey já vem lógico), cada ato
// conta quando começa, derrota só de monstro já visto de pé, pular e "reduzir movimento" marcam tudo.
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import type { TaskStatus } from "../../src/domain/game/engine.ts";
import {
  emptySeen,
  ENCOUNTER_KEY,
  finishAll,
  isEncounterSeen,
  markStarted,
  mergeSeen,
  observe,
  planVisit,
  seenForDay,
  type Act,
  type EncounterSeen,
  type VisitInput,
} from "../../src/domain/game/encontro.ts";

const D1 = "2026-12-16";
const D2 = "2026-12-17";

function input(tasks: [string, TaskStatus][], extra: Partial<VisitInput> = {}): VisitInput {
  const list = tasks.map(([key, status]) => ({ key, status }));
  return { dayKey: D1, tasks: list, visible: list.filter((t) => t.status === "pendente").map((t) => t.key), boss: null, yesterday: null, ...extra };
}
const ids = (acts: Act[]) => acts.map((a) => a.id);
/** Aplica todos os atos (como se cada um tivesse começado) e observa. */
function play(seen: EncounterSeen, inp: VisitInput): EncounterSeen {
  let s = seen;
  for (const a of planVisit(s, inp)) s = markStarted(s, a, inp);
  return observe(s, inp);
}

describe("encontro: o que a visita apresenta", () => {
  test("primeira visita do dia: cobrança, chefe, entradas na ordem", () => {
    const inp = input([["a", "pendente"], ["b", "pendente"], ["c", "pendente"]], { boss: "lutando", yesterday: { missed: ["x", "y", "z", "w"], loss: 30 } });
    const acts = planVisit(emptySeen(D1), inp);
    assert.deepEqual(ids(acts), ["cobranca", "chefe:intro", "entrada:a", "entrada:b", "entrada:c"]);
    const charge = acts[0]!;
    assert.equal(charge.kind, "charge");
    assert.deepEqual(charge.kind === "charge" && charge.keys, ["x", "y", "z"], "no máximo 3 monstros na cobrança");
    assert.equal(charge.kind === "charge" && charge.amount, 30);
  });

  test("cobrança só com perda maior que zero; perda sem monstro perdido vira cobrança sem monstros", () => {
    assert.deepEqual(ids(planVisit(emptySeen(D1), input([], { yesterday: { missed: ["x"], loss: 0 } }))), []);
    const only = planVisit(emptySeen(D1), input([], { yesterday: { missed: [], loss: 12 } }));
    assert.deepEqual(ids(only), ["cobranca"]);
    assert.deepEqual(only[0]!.kind === "charge" && only[0]!.keys, []);
  });

  test("entrada já começada não volta; tarefa nova no meio do dia só traz a dela", () => {
    const first = input([["a", "pendente"], ["b", "pendente"]]);
    const seen = play(emptySeen(D1), first);
    assert.deepEqual(planVisit(seen, first), [], "recarregar não apresenta de novo");
    const later = input([["a", "pendente"], ["b", "pendente"], ["n", "pendente"]]);
    assert.deepEqual(ids(planVisit(seen, later)), ["entrada:n"]);
  });

  test("monstro escondido no +N entra quando ganha lugar", () => {
    const tasks: [string, TaskStatus][] = [["a", "pendente"], ["h", "pendente"]];
    const seen = play(emptySeen(D1), input(tasks, { visible: ["a"] }));
    assert.deepEqual(seen.entered, ["a"]);
    const freed = input([["a", "feito"], ["h", "pendente"]]);
    assert.deepEqual(ids(planVisit(seen, freed)), ["golpe:a", "entrada:h"], "golpes antes das entradas");
  });

  test("o dia vira às 04:00: o registro de outro dia não vale (tudo zera)", () => {
    const seen = play(emptySeen(D1), input([["a", "pendente"]], { boss: "lutando" }));
    const next = seenForDay(seen, D2);
    assert.deepEqual(next, emptySeen(D2));
    assert.equal(seenForDay(seen, D1), seen, "mesmo dia: o mesmo registro");
    assert.deepEqual(seenForDay(null, D2), emptySeen(D2));
  });

  test("derrota só de tarefa que já foi vista de pé; nunca vista não derrota", () => {
    const seen = play(emptySeen(D1), input([["a", "pendente"]]));
    assert.deepEqual(ids(planVisit(seen, input([["a", "feito"], ["b", "feito"]]))), ["golpe:a"]);
  });

  test("golpes seguem a ordem em que os monstros estavam na tela", () => {
    const seen = play(emptySeen(D1), input([["a", "pendente"], ["b", "pendente"], ["c", "pendente"]]));
    assert.deepEqual(seen.order, ["a", "b", "c"]);
    assert.deepEqual(ids(planVisit(seen, input([["c", "feito"], ["a", "feito"], ["b", "pendente"]]))), ["golpe:a", "golpe:c"]);
  });

  test("a derrota fica lembrada (golpe não repete) e desmarcar e marcar de novo derrota de novo", () => {
    let seen = play(emptySeen(D1), input([["a", "pendente"]]));
    const done = input([["a", "feito"]]);
    seen = play(seen, done);
    assert.equal(seen.statuses.a, "feito");
    assert.deepEqual(planVisit(seen, done), [], "golpe já mostrado");
    const undone = input([["a", "pendente"]]);
    assert.deepEqual(planVisit(seen, undone), [], "já entrou hoje: volta sem entrada");
    seen = observe(seen, undone);
    assert.equal(seen.statuses.a, "pendente");
    assert.deepEqual(ids(planVisit(seen, done)), ["golpe:a"]);
  });

  test("chefe: apresentação uma vez; derrota uma vez; derrotado antes de abrir só mostra a derrota", () => {
    const fight = input([["a", "pendente"]], { boss: "lutando" });
    let seen = play(emptySeen(D1), fight);
    assert.equal(seen.bossIntro, true);
    assert.deepEqual(planVisit(seen, fight), []);
    const won = input([["a", "feito"]], { boss: "derrotado" });
    assert.deepEqual(ids(planVisit(seen, won)), ["golpe:a", "chefe:derrota"]);
    seen = play(seen, won);
    assert.deepEqual(planVisit(seen, won), []);
    assert.deepEqual(ids(planVisit(emptySeen(D1), input([["a", "feito"]], { boss: "derrotado" }))), ["chefe:derrota"]);
  });

  test("pular ou reduzir movimento: finishAll marca tudo e nada mais aparece", () => {
    const inp = input([["a", "pendente"], ["b", "pendente"]], { boss: "lutando", yesterday: { missed: ["x"], loss: 5 } });
    const seen = finishAll(emptySeen(D1), inp);
    assert.deepEqual(planVisit(seen, inp), []);
    assert.deepEqual(seen.entered, ["a", "b"]);
    assert.equal(seen.chargeShown && seen.bossIntro, true);
    assert.deepEqual(seen.statuses, { a: "pendente", b: "pendente" });
  });

  test("observe esquece tarefas apagadas e guarda a ordem da tela", () => {
    const seen = play(emptySeen(D1), input([["a", "pendente"], ["b", "pendente"]]));
    const after = observe(seen, input([["b", "pendente"]]));
    assert.deepEqual(after.statuses, { b: "pendente" });
    assert.deepEqual(after.order, ["b"]);
  });

  test("observe mantém na ordem quem ainda espera o golpe (app fechado antes do golpe começar)", () => {
    const seen = play(emptySeen(D1), input([["a", "pendente"], ["b", "pendente"], ["c", "pendente"]]));
    const doneClosed = input([["a", "pendente"], ["b", "feito"], ["c", "pendente"]]);
    const kept = observe(seen, doneClosed);
    assert.deepEqual(kept.order, ["a", "b", "c"], "b continua no lugar dele até o golpe");
    assert.deepEqual(ids(planVisit(kept, doneClosed)), ["golpe:b"]);
    const struck = observe(markStarted(kept, planVisit(kept, doneClosed)[0]!, doneClosed), doneClosed);
    assert.deepEqual(struck.order, ["a", "c"], "depois do golpe sai da ordem");
  });

  test("as funções não mexem no registro que recebem", () => {
    const seen = emptySeen(D1);
    const copy = structuredClone(seen);
    const inp = input([["a", "pendente"]], { boss: "lutando" });
    for (const a of planVisit(seen, inp)) markStarted(seen, a, inp);
    observe(seen, inp);
    finishAll(seen, inp);
    assert.deepEqual(seen, copy);
  });
});

describe("encontro: registro guardado", () => {
  test("registro válido passa; inválido é recusado", () => {
    const ok = play(emptySeen(D1), input([["a", "pendente"]]));
    assert.equal(ok.key, ENCOUNTER_KEY);
    assert.equal(isEncounterSeen(ok), true);
    assert.equal(isEncounterSeen(emptySeen(D1)), true);
    const bad: unknown[] = [
      null,
      "x",
      { ...ok, extra: 1 },
      { ...ok, key: "outro" },
      { ...ok, dayKey: "16/12/2026" },
      { ...ok, entered: [1] },
      { ...ok, bossIntro: "sim" },
      { ...ok, statuses: { a: "talvez" } },
      { ...ok, statuses: [] },
      { ...ok, order: "a" },
      (({ chargeShown: _c, ...rest }) => rest)(ok),
    ];
    for (const b of bad) assert.equal(isEncounterSeen(b), false, JSON.stringify(b));
  });

  test("mergeSeen: no mesmo dia une o que foi mostrado; dia novo vence; dia velho não sobrescreve", () => {
    const a = { ...emptySeen(D1), entered: ["a"], bossIntro: true, statuses: { a: "pendente" as const }, order: ["a"] };
    const b = { ...emptySeen(D1), entered: ["b"], chargeShown: true, statuses: { b: "pendente" as const }, order: ["b"] };
    const m = mergeSeen(a, b);
    assert.deepEqual(m.entered, ["a", "b"]);
    assert.equal(m.bossIntro && m.chargeShown, true);
    assert.deepEqual(m.statuses, { a: "pendente", b: "pendente" });
    assert.deepEqual(m.order, ["b"]);
    const newer = emptySeen(D2);
    assert.deepEqual(mergeSeen(a, newer), newer);
    assert.deepEqual(mergeSeen(newer, a), newer, "um registro de ontem chegando atrasado não apaga o de hoje");
    assert.deepEqual(mergeSeen(null, a), a);
  });
});
