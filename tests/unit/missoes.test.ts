// Missões secundárias (RPG, Etapa 2; docs/rpg-etapa2.md): a lista, o sorteio, os estados e a recompensa, com o banco e o
// motor de verdade.
import { clock, fresh, game, input, load, mark, open, S, today } from "./apoio/jogo-real.ts";
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import type { AppServices } from "../../src/app/services.ts";
import { activeMission, advance, drawMission, eligibleMissions, isMissionRecord, statusOn, type Mission, type MissionRecord } from "../../src/domain/game/missoes.ts";
import { MISSIONS, MISSIONS_FROM_LEVEL, NPCS } from "../../src/domain/game/missoes-lista.ts";
import { addDays } from "../../src/domain/time/dates.ts";
import { offerMission, stepMission } from "../../src/features/game/missoes/actions.ts";
import { exportBackup } from "../../src/data/backup/exportBackup.ts";
import { readBackupFile, serializeBackupFile } from "../../src/data/backup/backupFile.ts";

const NOW = new Date("2026-12-15T13:00:00.000Z");
const ctx = { today: "2026-12-15", level: 10, taskNames: [] as string[] };
const draw = (records: MissionRecord[], o: Partial<typeof ctx> = {}, random = () => 0, list: readonly Mission[] = MISSIONS) => drawMission(list, records, { ...ctx, ...o }, NOW, random);
const done = (r: MissionRecord, day = r.day): MissionRecord => ({ ...r, status: "concluida", completedOn: day });

test("a lista: ids únicos, personagem com arte, textos, recompensa válida e um atributo só", () => {
  assert.equal(new Set(MISSIONS.map((m) => m.id)).size, MISSIONS.length);
  for (const m of MISSIONS) {
    assert.ok(NPCS[m.npc] && existsSync(new URL(`../../public/game/missoes/npcs/${m.npc}.png`, import.meta.url)), m.id);
    assert.ok([m.lines.pitch, m.lines.accepted, m.lines.declined, m.lines.done].every((l) => l.length >= 2) && [...m.lines.pitch, m.lines.why, ...m.lines.accepted, ...m.lines.declined, ...m.lines.done, m.lines.recall, m.title, m.objective].every((t) => t.trim().length > 0), m.id);
    assert.ok(m.minLevel >= MISSIONS_FROM_LEVEL && m.repeatAfterDays >= 1 && (m.days === null || m.days >= 1), m.id);
    assert.ok(isMissionRecord(draw([], { level: 99 }, () => 0, [m])), m.id);
  }
});

describe("sorteio", () => {
  test("alcança todas as missões possíveis e só elas", () => {
    const got = new Set(Array.from({ length: 400 }, (_, i) => draw([], {}, () => i / 400)!.mission));
    assert.deepEqual([...got].sort(), MISSIONS.map((m) => m.id).sort());
    assert.equal(draw([], { level: 1 }), null, "antes do nível em que elas começam");
    assert.ok(!eligibleMissions(MISSIONS, [], { ...ctx, level: 4 }).some((m) => m.minLevel > 4));
    assert.equal(draw([], {}, () => 0, []), null, "lista vazia");
  });

  test("no máximo uma por dia, e nenhuma enquanto outra está em andamento", () => {
    const r = draw([])!;
    assert.equal(r.id, "missao:2026-12-15");
    for (const status of ["disponivel", "aceita", "recusada"] as const) assert.equal(draw([{ ...r, status }]), null, status);
    assert.equal(draw([done(r)]), null);
    const open3 = { ...r, status: "aceita" as const, expiresOn: "2026-12-17" };
    assert.equal(draw([open3], { today: "2026-12-16" }), null);
    assert.ok(draw([open3], { today: "2026-12-18" }), "o prazo dela acabou");
  });

  test("não repete a que foi concluída há pouco, nem as últimas oferecidas, nem o que a Rotina já tem", () => {
    const ids = (records: MissionRecord[], o: Partial<typeof ctx> = {}) => eligibleMissions(MISSIONS, records, { ...ctx, ...o }).map((m) => m.id);
    const agua = done({ ...draw([], {}, () => 0)!, mission: "agua", day: "2026-12-10", id: "missao:2026-12-10" });
    const others = ["flexoes", "mesa", "leitura"].map((mission, i) => ({ ...agua, mission, status: "recusada" as const, completedOn: null, day: `2026-12-1${i + 1}`, id: `missao:2026-12-1${i + 1}` }));
    assert.ok(!ids([agua], { today: "2026-12-12" }).includes("agua"));
    assert.ok(ids([agua, ...others], { today: "2026-12-14" }).includes("agua"), "volta depois do intervalo");
    assert.ok(!ids([agua, ...others], { today: "2026-12-14" }).some((id) => ["flexoes", "mesa", "leitura"].includes(id)));
    assert.ok(!ids([], { taskNames: ["Beber ÁGUA de manhã"] }).includes("agua"));
    assert.ok(!ids([], { taskNames: ["10 flexoes"] }).includes("flexoes"));
    const only = MISSIONS.filter((m) => m.id === "mesa");
    assert.equal(eligibleMissions(only, others, ctx).length, 1, "com uma só na lista, ela pode voltar");
  });
});

test("estados: só os passos que cabem; prazo vencido não aceita nem conclui; concluída não volta atrás", () => {
  const r = draw([])!;
  const step = (x: MissionRecord, s: Parameters<typeof advance>[1], day = ctx.today) => advance(x, s, day, NOW);
  assert.equal(step(r, "concluir"), null, "sem aceitar não conclui");
  const shown = step(r, "apresentar")!;
  assert.equal(step(shown, "apresentar"), null);
  const taken = step(shown, "aceitar")!;
  assert.deepEqual([taken.status, step(taken, "recusar"), step(taken, "aceitar")], ["aceita", null, null]);
  const end = step(taken, "concluir")!;
  assert.deepEqual([end.status, end.completedOn], ["concluida", ctx.today]);
  for (const s of ["apresentar", "aceitar", "recusar", "concluir"] as const) assert.equal(step(end, s), null, s);
  const late = addDays(taken.expiresOn!, 1);
  assert.deepEqual([statusOn(taken, taken.expiresOn!), statusOn(taken, late), step(taken, "concluir", late), activeMission([taken], late)], ["aceita", "expirada", null, null]);
  assert.equal(statusOn(end, late), "concluida");
  assert.equal(step({ ...taken, expiresOn: null }, "concluir", "2027-06-01")!.status, "concluida", "sem prazo");
});

describe("com o banco e o jogo", () => {
  /** Um jogo no nível 2 (um dia perfeito), em 15/12. */
  async function levelTwo(): Promise<AppServices> {
    const sv = await fresh();
    await S.createItem(sv, input({ name: "Correr" }));
    await mark(sv, "Correr", 1);
    await open(sv, "2026-12-15");
    return sv;
  }
  const offer = async (sv: AppServices, random = () => 0) => offerMission(sv, await load(sv), new Date(), random);
  const pick = async (sv: AppServices, id: string) => {
    const g = await load(sv);
    const names = MISSIONS.filter((m) => eligibleMissions(MISSIONS, g.missions, { today: today(), level: g.state.level, taskNames: ["Correr"] }).includes(m)).map((m) => m.id);
    return (await offer(sv, () => (names.indexOf(id) + 0.5) / names.length)).at(-1)!;
  };

  test("receber, aceitar, concluir: XP no nível e no atributo, moeda, e nada disso só por oferecer ou aceitar", async () => {
    const sv = await levelTwo();
    const before = await game(sv);
    const r = await pick(sv, "flexoes");
    assert.deepEqual([r.mission, r.npc, r.status], ["flexoes", "cavaleiro", "disponivel"]);
    assert.equal((await stepMission(sv, r.id, "apresentar")).changed, true);
    assert.equal((await stepMission(sv, r.id, "aceitar")).changed, true);
    const mid = await game(sv);
    assert.deepEqual([mid.awards, mid.level, mid.xp, mid.g.coins], [before.awards, before.level, before.xp, before.g.coins]);
    assert.equal((await stepMission(sv, r.id, "concluir")).changed, true);
    const after = await game(sv);
    assert.deepEqual([after.awards.slice(before.awards.length), after.level, after.xp, after.g.coins], [["2026-12-15 forca 15"], before.level, before.xp + 15, before.g.coins + 1]);
    assert.equal(after.result.outcome, "em-andamento", "missão não conta como tarefa do dia perfeito");
    // virar o dia e reabrir não dá nem tira nada da missão
    for (const day of ["2026-12-16", "2026-12-17"]) {
      await open(sv, day);
      const later = await game(sv);
      assert.deepEqual([later.awards, later.g.coins], [after.awards, after.g.coins], day);
    }
  });

  test("concluir várias vezes, ao mesmo tempo ou depois, recompensa uma vez", async () => {
    const sv = await levelTwo();
    const r = await pick(sv, "flexoes");
    await stepMission(sv, r.id, "aceitar");
    const all = await Promise.all(Array.from({ length: 8 }, () => stepMission(sv, r.id, "concluir")));
    assert.equal(all.filter((x) => x.changed).length, 1);
    clock("2026-12-16");
    assert.equal((await stepMission(sv, r.id, "concluir")).changed, false);
    await open(sv, "2026-12-16");
    assert.equal((await game(sv)).awards.filter((a) => a === "2026-12-15 forca 15").length, 1);
    assert.equal((await load(sv)).coins, 2, "uma do nível e uma da missão");
  });

  test("recusar e deixar vencer não custam nada; amanhã vem outra", async () => {
    const sv = await levelTwo();
    const r = await pick(sv, "mesa");
    await stepMission(sv, r.id, "recusar");
    assert.equal((await offer(sv)).length, 1, "hoje não insiste");
    await open(sv, "2026-12-16");
    const next = (await offer(sv)).at(-1)!;
    assert.ok(next.day === "2026-12-16" && next.mission !== "mesa");
    await stepMission(sv, next.id, "aceitar");
    const before = await game(sv);
    await open(sv, addDays(next.expiresOn!, 1));
    assert.equal((await stepMission(sv, next.id, "concluir")).changed, false, "o prazo passou");
    const after = await game(sv);
    assert.deepEqual([after.awards, after.g.coins], [before.awards, before.g.coins]);
  });

  test("duas abas sorteando ao mesmo tempo: vale uma oferta só", async () => {
    const sv = await levelTwo();
    const [a, b] = await Promise.all([offer(sv, () => 0), offer(sv, () => 0.99)]);
    assert.deepEqual(a.at(-1), b.at(-1));
    assert.equal((await sv.missions.load()).length, 1);
  });

  test("a virada das 04:00: 03:59 vale no dia que acaba e fica gravado nele; um relógio que volta não perde nem repete", async () => {
    const sv = await levelTwo();
    const r = await pick(sv, "flexoes");
    await stepMission(sv, r.id, "aceitar");
    clock("2026-12-16", "03:59:00");
    assert.equal((await stepMission(sv, r.id, "concluir")).record.completedOn, "2026-12-15");
    await open(sv, "2026-12-16", "04:01:00");
    const closed = (await sv.gameDays.load()).find((d) => d.dayKey === "2026-12-15")!;
    assert.deepEqual(closed.awards.map((a) => a.key), ["missao:2026-12-15"]);
    const after = await game(sv);
    await open(sv, "2026-12-16", "03:30:00");
    const back = await game(sv);
    assert.deepEqual([back.awards, back.g.coins], [after.awards, after.g.coins]);
    await open(sv, "2026-12-16", "04:30:00");
    assert.deepEqual((await game(sv)).awards, after.awards);
  });

  test("backup: vai e volta com as missões; registro quebrado, repetido ou com recompensa inválida é recusado", async () => {
    const sv = await levelTwo();
    const r = await pick(sv, "agua");
    await stepMission(sv, r.id, "aceitar");
    await stepMission(sv, r.id, "concluir");
    const file = await exportBackup(sv.db, { appVersion: "teste", now: new Date() });
    const read = await readBackupFile(serializeBackupFile(file));
    assert.ok(read.ok);
    assert.deepEqual(read.backup.data.missions, await sv.missions.load());
    const ok = (await sv.missions.load())[0]!;
    for (const bad of [{ ...ok, id: "missao:2026-01-01" }, { ...ok, xp: -5 }, { ...ok, xp: 99999 }, { ...ok, status: "expirada" }, { ...ok, completedOn: null }, { ...ok, npc: "ninguem" }, { ...ok, attribute: "sorte" }]) assert.equal(isMissionRecord(bad), false, JSON.stringify(bad));
  });

  test("com a gravação das missões falhando, o jogo abre sem oferta", async () => {
    const sv = await levelTwo();
    const broken = { ...sv, missions: { ...sv.missions, offer: () => Promise.reject(new Error("cheio")) } };
    assert.deepEqual(await offerMission(broken, await load(sv), new Date(), () => 0), []);
  });
});
