// Quem está na praça da vila (docs/rpg-etapa2.md, "A praça"). De tempos em tempos chegam um ou dois moradores, e cabem três:
// para alguém chegar com a praça cheia, sai quem está há mais tempo. Nada fica contando: o que se guarda é a hora da próxima
// chegada, e ao abrir a vila as chegadas vencidas acontecem de uma vez, cada uma na sua hora. Puro.
import { isPlainObject } from "../shared/validation.ts";
import { NPC_IDS, type NpcId } from "./missoes.ts";

export const SQUARE_KEY = "game-square";
export const MAX_PRESENT = 3;
/** Pontos da praça (os lugares na arte ficam em features/game/vila/lugares.ts). */
export const SPOT_COUNT = 10;
const HOUR = 3_600_000;
export const GAP_MIN = 2 * HOUR;
export const GAP_MAX = 4 * HOUR;
/** Só os ausentes há mais tempo entram no sorteio: quem acabou de sair espera a vez. */
const POOL = 4;
/** Depois de muitos dias fora, basta refazer os últimos: o que veio antes já não muda quem está na praça. */
const LOOK_BACK = 72 * HOUR;

export interface Resident {
  npc: NpcId;
  spot: number;
  since: number;
}

export interface SquareState {
  key: typeof SQUARE_KEY;
  /** Do que chegou há mais tempo ao mais recente. */
  here: Resident[];
  /** Quando cada um saiu pela última vez. */
  left: Partial<Record<NpcId, number>>;
  /** A hora (ms) da próxima chegada. */
  nextAt: number;
}

type Random = () => number;
const pick = <T>(list: readonly T[], random: Random): T => list[Math.min(list.length - 1, Math.floor(random() * list.length))]!;
const gap = (random: Random): number => Math.round(GAP_MIN + random() * (GAP_MAX - GAP_MIN));

/** Põe alguém num ponto livre; se não couber, sai antes quem está há mais tempo (nunca quem está em `keep`). */
function enter(s: SquareState, npc: NpcId, at: number, keep: readonly NpcId[], random: Random): SquareState {
  let { here, left } = s;
  while (here.length >= MAX_PRESENT) {
    const out = here.find((r) => !keep.includes(r.npc))!;
    here = here.filter((r) => r !== out);
    left = { ...left, [out.npc]: at };
  }
  const free = Array.from({ length: SPOT_COUNT }, (_, i) => i).filter((i) => !here.some((r) => r.spot === i));
  return { ...s, left, here: [...here, { npc, spot: pick(free, random), since: at }] };
}

/** Uma chegada: um ou dois moradores que não estavam na praça, de preferência os que não aparecem há mais tempo. */
function arrive(s: SquareState, at: number, host: NpcId | null, random: Random): SquareState {
  const wait = (npc: NpcId) => s.left[npc] ?? -Infinity;
  let absent = NPC_IDS.filter((npc) => !s.here.some((r) => r.npc === npc)).sort((a, b) => (wait(a) === wait(b) ? 0 : wait(a) - wait(b)));
  const keep: NpcId[] = host ? [host] : [];
  let next = s;
  for (let n = random() < 0.5 ? 1 : 2; n > 0; n--) {
    const limit = wait(absent[Math.min(POOL, absent.length) - 1]!);
    const npc = pick(absent.filter((x) => wait(x) <= limit), random);
    absent = absent.filter((x) => x !== npc);
    keep.push(npc);
    next = enter(next, npc, at, keep, random);
  }
  return next;
}

/**
 * A praça agora. `host` é quem tem a missão do dia (pedido novo ou aceito): fica enquanto ela durar e, se ainda não estava,
 * vem com ela, sem contar como chegada nem mexer no horário. Sem nada a fazer, devolve o próprio `stored`.
 */
export function squareAt(stored: SquareState | null, now: number, host: NpcId | null, random: Random): SquareState {
  let s = stored ?? { key: SQUARE_KEY, here: [], left: {}, nextAt: now };
  // o relógio do aparelho voltou: marca de novo, sem chegada
  if (s.nextAt > now + GAP_MAX) s = { ...s, nextAt: now + gap(random) };
  if (s.nextAt < now - LOOK_BACK) s = { ...s, nextAt: now - LOOK_BACK };
  while (s.nextAt <= now) s = { ...arrive(s, s.nextAt, host, random), nextAt: s.nextAt + gap(random) };
  if (host && !s.here.some((r) => r.npc === host)) s = enter(s, host, now, [], random);
  return s;
}

const isTime = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

export function isSquareState(v: unknown): v is SquareState {
  if (!isPlainObject(v) || v.key !== SQUARE_KEY || !isTime(v.nextAt) || !Array.isArray(v.here) || !isPlainObject(v.left)) return false;
  const here = v.here as unknown[];
  if (here.length > MAX_PRESENT) return false;
  if (!here.every((r) => isPlainObject(r) && NPC_IDS.includes(r.npc as NpcId) && Number.isInteger(r.spot) && (r.spot as number) >= 0 && (r.spot as number) < SPOT_COUNT && isTime(r.since))) return false;
  const list = here as Resident[];
  if (new Set(list.map((r) => r.npc)).size < list.length || new Set(list.map((r) => r.spot)).size < list.length) return false;
  return Object.entries(v.left).every(([npc, at]) => NPC_IDS.includes(npc as NpcId) && isTime(at));
}
