// Jogo: o único registro guardado (store `game`, banco v10). Pontos não são guardados: saem do histórico.
import { isIsoDateTime, isPlainObject } from "../shared/validation.ts";
import { isDayKey, type DayKey } from "../time/dates.ts";
import { isPetId, isPetPurchase, type PetId, type PetPurchase } from "./pets.ts";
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
  /** Bichinhos comprados na lojinha, na ordem da compra. */
  pets: PetPurchase[];
  /** O bichinho que acompanha o herói (um dos comprados), ou nenhum. */
  companion: PetId | null;
  createdAt: string;
  updatedAt: string;
}

/** Registro de antes da lojinha (0.6.0-dev.1 a dev.3): sem bichinhos. */
type LegacyGameRecord = Omit<GameRecord, "pets" | "companion">;

/** O jogo começa do zero no dia em que é ativado. */
export function newGameRecord(today: DayKey, now: Date): GameRecord {
  const at = now.toISOString();
  return { id: GAME_ID, startDay: today, seen: { level: 1, swordTier: 1, armorTier: 1 }, pets: [], companion: null, createdAt: at, updatedAt: at };
}

export function withSeen(record: GameRecord, seen: GameSeen, now: Date): GameRecord {
  return { ...record, seen, updatedAt: now.toISOString() };
}

const isTier = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v) && v >= 1 && v <= MATERIALS.length;

function isSeen(v: unknown): v is GameSeen {
  if (!isPlainObject(v) || Object.keys(v).sort().join(",") !== "armorTier,level,swordTier") return false;
  return typeof v.level === "number" && Number.isInteger(v.level) && v.level >= 1 && isTier(v.swordTier) && isTier(v.armorTier);
}

function isLegacy(v: Record<string, unknown>): boolean {
  return Object.keys(v).sort().join(",") === "createdAt,id,seen,startDay,updatedAt";
}

function baseOk(v: Record<string, unknown>): boolean {
  return v.id === GAME_ID && isDayKey(v.startDay) && isSeen(v.seen) && isIsoDateTime(v.createdAt) && isIsoDateTime(v.updatedAt);
}

/** O registro atual (com bichinhos). */
export function isGameRecord(v: unknown): v is GameRecord {
  if (!isPlainObject(v) || Object.keys(v).sort().join(",") !== "companion,createdAt,id,pets,seen,startDay,updatedAt") return false;
  if (!baseOk(v) || !Array.isArray(v.pets) || !v.pets.every(isPetPurchase)) return false;
  const ids = v.pets.map((p) => p.id);
  if (new Set(ids).size !== ids.length) return false;
  return v.companion === null || (isPetId(v.companion) && ids.includes(v.companion));
}

/** Aceita também o registro de antes da lojinha (de um backup ou do aparelho). */
export function isStoredGameRecord(v: unknown): v is GameRecord | LegacyGameRecord {
  return isGameRecord(v) || (isPlainObject(v) && isLegacy(v) && baseOk(v));
}

/** Completa o registro antigo: sem bichinhos, nenhum acompanhando. */
export function upgradeGameRecord(v: GameRecord | LegacyGameRecord): GameRecord {
  return "pets" in v ? v : { ...v, pets: [], companion: null };
}

export function withPets(record: GameRecord, pets: PetPurchase[], companion: PetId | null, now: Date): GameRecord {
  return { ...record, pets, companion, updatedAt: now.toISOString() };
}
