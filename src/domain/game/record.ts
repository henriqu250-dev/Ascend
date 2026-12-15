// Jogo: o único registro guardado (store `game`, banco v10). Pontos não são guardados: saem do histórico.
import { isIsoDateTime, isPlainObject } from "../shared/validation.ts";
import { isDayKey, type DayKey } from "../time/dates.ts";
import { MATERIALS } from "./rules.ts";

export const GAME_ID = "game";

/** O que a tela já mostrou, para cada animação da J3 aparecer uma vez só. */
export interface GameSeen {
  level: number;
  /** 1 (madeira) a 7 (cromática). */
  swordTier: number;
  armorTier: number;
}

export interface GameRecord {
  id: typeof GAME_ID;
  /** O dia em que o jogo começou (onda 1). */
  startDay: DayKey;
  seen: GameSeen;
  createdAt: string;
  updatedAt: string;
}

/** O jogo começa do zero no dia em que é ativado. */
export function newGameRecord(today: DayKey, now: Date): GameRecord {
  const at = now.toISOString();
  return { id: GAME_ID, startDay: today, seen: { level: 1, swordTier: 1, armorTier: 1 }, createdAt: at, updatedAt: at };
}

export function withSeen(record: GameRecord, seen: GameSeen, now: Date): GameRecord {
  return { ...record, seen, updatedAt: now.toISOString() };
}

const isTier = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v) && v >= 1 && v <= MATERIALS.length;

function isSeen(v: unknown): v is GameSeen {
  if (!isPlainObject(v) || Object.keys(v).sort().join(",") !== "armorTier,level,swordTier") return false;
  return typeof v.level === "number" && Number.isInteger(v.level) && v.level >= 1 && isTier(v.swordTier) && isTier(v.armorTier);
}

export function isGameRecord(v: unknown): v is GameRecord {
  if (!isPlainObject(v) || Object.keys(v).sort().join(",") !== "createdAt,id,seen,startDay,updatedAt") return false;
  return v.id === GAME_ID && isDayKey(v.startDay) && isSeen(v.seen) && isIsoDateTime(v.createdAt) && isIsoDateTime(v.updatedAt);
}
