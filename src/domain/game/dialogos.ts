// O que cada morador diz, conforme o que já aconteceu entre ele e o jogador, a hora do dia e o andamento da missão.
// Tudo sai do histórico de missões que já existe: nada novo é gravado. Puro e determinístico: recarregar no meio de uma
// conversa mostra as mesmas falas, e as variações se alternam a cada encontro em vez de serem sorteadas.
import { daysBetweenKeys, type DayKey, type DayPeriod } from "../time/dates.ts";
import { NPC_IDS, statusOn, type MissionRecord, type NpcId } from "./missoes.ts";
import { missionById } from "./missoes-lista.ts";
import { VOICES } from "./vozes.ts";

export interface TalkContext {
  today: DayKey;
  period: DayPeriod;
  records: readonly MissionRecord[];
  /** O nome do jogador; vazio se ele não disse. */
  name: string;
}

/** Quantas missões concluídas até um morador tratar o jogador como amigo. */
export const FRIEND_AFTER = 3;
/** Dias sem se verem até o reencontro ser de saudade. */
export const AWAY_AFTER = 21;

const nth = (lines: readonly string[], n: number): string => lines[n % lines.length]!;
/** Põe o nome do jogador na fala. Sem nome cadastrado, "aventureiro", com maiúscula no começo da frase. */
function named(line: string, name: string): string {
  const known = name.trim();
  return known ? line.replaceAll("{nome}", known) : line.replace(/(^|[.!?…] )\{nome\}/g, "$1Aventureiro").replaceAll("{nome}", "aventureiro");
}

/** Os encontros com um morador antes de um dia, do mais antigo ao mais novo. Oferta que ninguém viu não é encontro. */
function encounters(npc: NpcId, records: readonly MissionRecord[], before: DayKey): MissionRecord[] {
  return records.filter((r) => r.npc === npc && r.day < before && r.status !== "disponivel").sort((a, b) => (a.day < b.day ? -1 : 1));
}
const doneCount = (records: readonly MissionRecord[]): number => records.filter((r) => r.status === "concluida").length;

/** Com que palavras ele recebe o jogador, pelo que viveram até aqui. */
function welcome(npc: NpcId, ctx: TalkContext): string {
  const voice = VOICES[npc];
  const past = encounters(npc, ctx.records, ctx.today);
  const last = past.at(-1);
  if (!last) return voice.meet;
  const n = past.length - 1;
  if (daysBetweenKeys(last.completedOn ?? last.day, ctx.today) >= AWAY_AFTER) return voice.away;
  const status = statusOn(last, ctx.today);
  if (status === "recusada") return nth(voice.declined, n);
  if (status === "expirada") return nth(voice.expired, n);
  const recall = missionById(last.mission)?.lines.recall;
  if (n % 2 === 0 && recall) return recall;
  return nth(doneCount(past) >= FRIEND_AFTER ? voice.friend : voice.again, Math.floor(n / 2));
}

/** A saudação da hora e o que vem depois. Para quem ele ainda não conhece, só o cumprimento, sem o assunto de casa. */
function hello(npc: NpcId, ctx: TalkContext, body: string): string {
  const full = VOICES[npc].hello[ctx.period];
  return named(`${body === VOICES[npc].meet ? full.split(/(?<=[.!?]) /)[0]! : full} ${body}`, ctx.name);
}

export interface OfferTalk {
  opening: string;
  pitch: string;
  /** A resposta a "Por que isso?"; null se a missão saiu da lista. */
  why: string | null;
  accepted: string;
  declined: string;
}

/** As falas de uma oferta. Se a missão volta, o pedido vem com outras palavras. */
export function offerTalk(record: MissionRecord, ctx: TalkContext): OfferTalk {
  const lines = missionById(record.mission)?.lines;
  const times = ctx.records.filter((r) => r.mission === record.mission && r.day < record.day && r.status !== "disponivel").length;
  return {
    // a oferta em cena não conta como encontro anterior, nem quando ficou de ontem
    opening: hello(record.npc, ctx, welcome(record.npc, { ...ctx, records: ctx.records.filter((r) => r.id !== record.id) })),
    pitch: lines ? nth(lines.pitch, times) : "Tenho um pedido para você.",
    why: lines?.why ?? null,
    accepted: lines ? nth(lines.accepted, times) : "Combinado!",
    declined: lines ? nth(lines.declined, times) : "Tudo bem, fica para outro dia.",
  };
}

export interface CheckTalk {
  asking: string;
  confirm: string;
  notYet: string;
}

/** Passar para falar com quem está esperando a missão. `visit`: quantas vezes já passou desde que abriu o app. */
export function checkTalk(record: MissionRecord, ctx: TalkContext, visit: number): CheckTalk {
  const voice = VOICES[record.npc];
  return {
    asking: record.expiresOn === ctx.today && ctx.period === "noite" ? voice.lastCall : nth(voice.waiting, visit),
    confirm: voice.check,
    notYet: nth(voice.notYet, visit),
  };
}

export function doneLine(record: MissionRecord, records: readonly MissionRecord[]): string {
  const lines = missionById(record.mission)?.lines.done;
  if (!lines) return "Muito bem!";
  return nth(lines, records.filter((r) => r.mission === record.mission && r.day < record.day && r.status === "concluida").length);
}

/** Conversa sem missão: a recepção e os causos, começando por um diferente a cada dia e a cada visita. */
export function chatTalk(npc: NpcId, ctx: TalkContext, visit: number): { opening: string; stories: string[] } {
  const voice = VOICES[npc];
  const todays = ctx.records.find((r) => r.npc === npc && (r.completedOn === ctx.today || (r.day === ctx.today && r.status === "recusada")));
  const past = ctx.records.filter((r) => r.npc === npc && r.status !== "disponivel");
  const day = daysBetweenKeys("2026-01-01", ctx.today);
  // na praça dá para puxar conversa com quem ainda não trouxe pedido: ele se apresenta
  const body = past.length === 0 && visit === 0 ? voice.meet : todays && visit === 0 ? (todays.status === "recusada" ? voice.declinedToday : voice.doneToday) : nth(doneCount(past) >= FRIEND_AFTER ? voice.friend : voice.again, day + visit);
  const from = (((day + visit * STORIES_PER_VISIT) % voice.chat.length) + voice.chat.length) % voice.chat.length;
  return { opening: hello(npc, ctx, body), stories: Array.from({ length: STORIES_PER_VISIT }, (_, i) => nth(voice.chat, from + i)) };
}
/** Quantos causos cada um conta antes de voltar ao trabalho. */
export const STORIES_PER_VISIT = 2;

export interface Resident {
  npc: NpcId;
  done: number;
  friend: boolean;
}

/** Os moradores que o jogador já conheceu, na ordem em que os conheceu. */
export function residents(records: readonly MissionRecord[]): Resident[] {
  const met = [...records].filter((r) => r.status !== "disponivel").sort((a, b) => (a.day < b.day ? -1 : 1));
  const order = NPC_IDS.filter((npc) => met.some((r) => r.npc === npc)).sort((a, b) => met.findIndex((r) => r.npc === a) - met.findIndex((r) => r.npc === b));
  return order.map((npc) => {
    const done = doneCount(met.filter((r) => r.npc === npc));
    return { npc, done, friend: done >= FRIEND_AFTER };
  });
}

export type Pace = "corrido" | "normal" | "calmo";
const PACE: Partial<Record<NpcId, Pace>> = { camponesa: "corrido", viajante: "corrido", guerreira: "corrido", ancia: "calmo", mago: "calmo", ferreiro: "calmo" };
const STEP_MS: Record<Pace, number> = { corrido: 22, normal: 28, calmo: 38 };

/** O próximo trecho de uma fala que aparece aos poucos: até onde vai e quanto espera. Respira na pontuação. */
export function nextBeat(text: string, n: number, npc: NpcId): { to: number; wait: number } {
  const step = STEP_MS[PACE[npc] ?? "normal"];
  const before = text[n - 1] ?? "";
  const pause = text[n] === " " ? (/[.!?…]/.test(before) ? 300 : /[,:;]/.test(before) ? 130 : 0) : 0;
  // de dois em dois caracteres, mas sem passar por cima de uma pontuação
  return { to: Math.min(text.length, /[.!?…,:;]/.test(text[n] ?? "") ? n + 1 : n + 2), wait: step + pause };
}
