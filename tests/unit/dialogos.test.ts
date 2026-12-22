// As falas dos moradores (RPG, Etapa 2): o que dizem conforme o histórico, a hora e o andamento da missão.
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { chatTalk, checkTalk, doneLine, nextBeat, offerTalk, residents, type TalkContext } from "../../src/domain/game/dialogos.ts";
import { NPC_IDS, type MissionRecord } from "../../src/domain/game/missoes.ts";
import { missionById, MISSIONS } from "../../src/domain/game/missoes-lista.ts";
import { VOICES } from "../../src/domain/game/vozes.ts";
import { addDays } from "../../src/domain/time/dates.ts";

const TODAY = "2026-12-20";
const rec = (day: string, mission: string, status: MissionRecord["status"], over: Partial<MissionRecord> = {}): MissionRecord => {
  const m = missionById(mission)!;
  const at = `${day}T13:00:00.000Z`;
  return { id: `missao:${day}`, day, mission, npc: m.npc, title: m.title, objective: m.objective, attribute: m.attribute, xp: m.reward.xp, coins: m.reward.coins, expiresOn: day, status, offeredAt: at, completedOn: status === "concluida" ? day : null, updatedAt: at, ...over };
};
const ctx = (records: MissionRecord[], over: Partial<TalkContext> = {}): TalkContext => ({ today: TODAY, period: "manha", records, name: "Henrique", ...over });
const offer = rec(TODAY, "flexoes", "apresentada");
const opening = (past: MissionRecord[], over: Partial<TalkContext> = {}) => offerTalk(offer, ctx([...past, offer], over)).opening;
const V = VOICES.cavaleiro;

describe("a recepção muda com a história de vocês", () => {
  test("primeiro encontro, recusa, prazo perdido, saudade", () => {
    assert.equal(opening([]), `Saudações! ${V.meet}`);
    assert.equal(opening([rec("2026-12-19", "agua", "concluida")]), `Saudações! ${V.meet}`, "conhecer outra pessoa não conta");
    assert.equal(opening([rec("2026-12-18", "flexoes", "recusada")]), `Saudações! ${V.declined[0]}`);
    assert.equal(opening([rec("2026-12-18", "flexoes", "aceita")]), `Saudações! ${V.expired[0]}`);
    assert.equal(opening([rec("2026-11-10", "flexoes", "concluida")]), `Saudações! ${V.away}`);
    assert.equal(opening([rec("2026-12-18", "flexoes", "disponivel")]), `Saudações! ${V.meet}`, "oferta que ninguém viu não é encontro");
  });

  test("lembra do último pedido que você fez, sem repetir a mesma recepção em seguida, e vira amizade", () => {
    const past: MissionRecord[] = [];
    const seen: string[] = [];
    for (let i = 0; i < 6; i++) {
      past.push(rec(addDays("2026-12-05", i * 2), i % 2 ? "vespera" : "flexoes", "concluida"));
      seen.push(opening(past));
    }
    assert.equal(seen[0], `Saudações! ${missionById("flexoes")!.lines.recall}`);
    for (let i = 1; i < seen.length; i++) assert.notEqual(seen[i], seen[i - 1]);
    assert.ok(seen[3]!.includes("Henrique"), "depois de três, ele chama pelo nome");
    assert.ok(opening(past.slice(0, 4), { name: " " }).includes("chamaria você, aventureiro."), "sem nome cadastrado");
    const friend = [1, 2, 3, 4].map((d) => rec(`2026-12-1${d}`, "agua", "concluida"));
    const apple = rec(TODAY, "fruta", "apresentada");
    assert.match(offerTalk(apple, ctx([...friend, apple], { name: "" })).opening, /! (Aventureiro!|Olha quem veio, aventureiro!)/);
  });

  test("a saudação acompanha a hora; recarregar dá as mesmas falas; uma oferta de ontem não se confunde com encontro", () => {
    assert.ok(opening([rec("2026-12-18", "flexoes", "recusada")], { period: "noite" }).startsWith(V.hello.noite));
    assert.equal(opening([], { period: "noite" }), `Boa noite. ${V.meet}`, "a quem não conhece, só o cumprimento");
    assert.deepEqual(offerTalk(offer, ctx([offer])), offerTalk(offer, ctx([offer])));
    const late = rec("2026-12-19", "mensagem", "apresentada", { expiresOn: TODAY });
    assert.ok(offerTalk(late, ctx([late])).opening.endsWith(VOICES.ancia.meet));
  });
});

test("quando a missão volta, o pedido, as respostas e o agradecimento vêm com outras palavras", () => {
  const before = rec("2026-12-10", "flexoes", "concluida");
  const [a, b] = [offerTalk(offer, ctx([offer])), offerTalk(offer, ctx([before, offer]))];
  for (const k of ["pitch", "accepted", "declined"] as const) assert.notEqual(a[k], b[k], k);
  assert.notEqual(doneLine(offer, [offer]), doneLine(offer, [before, offer]));
});

test("uma missão que saiu da lista ainda tem conversa", () => {
  const old = { ...offer, mission: "extinta" };
  const t = offerTalk(old, ctx([old]));
  assert.ok(t.pitch && t.accepted && t.declined && t.why === null && doneLine(old, [old]));
  assert.ok(opening([{ ...rec("2026-12-18", "flexoes", "concluida"), mission: "extinta" }]).length > 12);
});

test("com a missão aceita: varia a cada visita, e na última noite avisa sem cobrar", () => {
  const taken = { ...offer, status: "aceita" as const };
  assert.notEqual(checkTalk(taken, ctx([taken]), 0).asking, checkTalk(taken, ctx([taken]), 1).asking);
  assert.equal(checkTalk(taken, ctx([taken], { period: "noite" }), 0).asking, V.lastCall);
  assert.notEqual(checkTalk({ ...taken, expiresOn: addDays(TODAY, 1) }, ctx([taken], { period: "noite" }), 0).asking, V.lastCall);
});

test("conversa sem missão: comenta o dia, depois conta causos que não se repetem de uma visita para a outra", () => {
  const done = rec(TODAY, "flexoes", "concluida");
  assert.ok(chatTalk("cavaleiro", ctx([done]), 0).opening.endsWith(V.doneToday));
  assert.ok(chatTalk("cavaleiro", ctx([rec(TODAY, "flexoes", "recusada")]), 0).opening.endsWith(V.declinedToday));
  const [a, b] = [chatTalk("cavaleiro", ctx([done]), 0).stories, chatTalk("cavaleiro", ctx([done]), 1).stories];
  assert.equal(new Set([...a, ...b]).size, 4);
  assert.ok(chatTalk("cavaleiro", ctx([done], { today: "2025-03-03" }), 0).stories.every(Boolean), "relógio atrasado");
});

test("moradores conhecidos: na ordem em que apareceram, com a amizade de quem ajudou três vezes", () => {
  const list = residents([rec("2026-12-12", "agua", "concluida"), rec("2026-12-10", "mesa", "recusada"), rec("2026-12-13", "fruta", "concluida"), rec("2026-12-14", "agua", "concluida"), rec("2026-12-15", "estudo", "disponivel")]);
  assert.deepEqual(list, [
    { npc: "ferreiro", done: 0, friend: false },
    { npc: "camponesa", done: 3, friend: true },
  ]);
});

test("o texto: tudo preenchido, sem falas repetidas entre moradores e curto o bastante para o balão", () => {
  const all: string[] = [];
  for (const npc of NPC_IDS) {
    const v = VOICES[npc];
    assert.ok(MISSIONS.filter((m) => m.npc === npc).length >= 2, `${npc} tem mais de um pedido`);
    const hello = Object.values(v.hello).sort((a, b) => b.length - a.length)[0]!;
    const recalls = MISSIONS.filter((m) => m.npc === npc).map((m) => m.lines.recall);
    for (const body of [v.meet, v.away, v.doneToday, v.declinedToday, ...v.again, ...v.friend, ...v.declined, ...v.expired, ...recalls]) assert.ok(`${hello} ${body}`.length <= 150, `${npc}: ${body} (${hello.length + body.length})`);
    all.push(v.meet, v.away, v.lastCall, v.check, v.doneToday, v.declinedToday, ...v.again, ...v.friend, ...v.declined, ...v.expired, ...v.waiting, ...v.notYet, ...v.chat);
  }
  for (const m of MISSIONS) all.push(...m.lines.pitch, m.lines.why, ...m.lines.accepted, ...m.lines.declined, ...m.lines.done, m.lines.recall);
  assert.equal(new Set(all).size, all.length);
  for (const line of all) assert.ok(line.trim() === line && line.length > 0 && line.length <= 135 && !/[—–]|undefined|\$\{/.test(line), `${line.length}: ${line}`);
});

test("o ritmo respira na pontuação e sempre chega ao fim", () => {
  const text = "Shh. Bom dia, você.";
  let [n, total, pauses] = [0, 0, 0];
  while (n < text.length) {
    const b = nextBeat(text, n, "arqueiro");
    assert.ok(b.to > n);
    if (b.wait > 100) pauses++;
    [n, total] = [b.to, total + b.wait];
  }
  assert.deepEqual([n, pauses], [text.length, 2]);
  assert.ok(nextBeat("abc", 1, "ancia").wait > nextBeat("abc", 1, "camponesa").wait);
});
