// Jogo: o único registro guardado (store `game`, banco v10). Pontos não são guardados: saem do histórico.
import { isIsoDateTime, isPlainObject } from "../shared/validation.ts";
import { addDays, isDayKey, type DayKey } from "../time/dates.ts";
import { isGearRecord, type GearRecord } from "./itens.ts";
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
  /** O primeiro dia da curva nova de XP; null até a primeira abertura depois da atualização (load.ts preenche). */
  curveFrom: DayKey | null;
  /** Peças compradas e trocas de equipamento (Etapa 6); ausente até a primeira. */
  gear?: GearRecord;
  createdAt: string;
  updatedAt: string;
}

/** Registro de antes da lojinha (0.6.0-dev.1 a dev.3): sem bichinhos. */
type LegacyGameRecord = Omit<GameRecord, "pets" | "companion" | "curveFrom">;
/** Registro de antes dos atributos (banco v10): sem a curva nova. */
type V10GameRecord = Omit<GameRecord, "curveFrom">;

/** O jogo começa do zero no dia em que é ativado, já na curva nova. */
export function newGameRecord(today: DayKey, now: Date): GameRecord {
  const at = now.toISOString();
  return { id: GAME_ID, startDay: today, seen: { level: 1, swordTier: 1, armorTier: 1 }, pets: [], companion: null, curveFrom: today, createdAt: at, updatedAt: at };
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
  if (!isPlainObject(v)) return false;
  const { gear, ...rest } = v;
  if (Object.keys(rest).sort().join(",") !== "companion,createdAt,curveFrom,id,pets,seen,startDay,updatedAt") return false;
  if ("gear" in v && !isGearRecord(gear)) return false;
  if (v.curveFrom !== null && !isDayKey(v.curveFrom)) return false;
  if (!baseOk(v) || !Array.isArray(v.pets) || !v.pets.every(isPetPurchase)) return false;
  const ids = v.pets.map((p) => p.id);
  if (new Set(ids).size !== ids.length) return false;
  return v.companion === null || (isPetId(v.companion) && ids.includes(v.companion));
}

/** Aceita também os registros de antes da lojinha e de antes dos atributos (de um backup ou do aparelho). */
export function isStoredGameRecord(v: unknown): v is GameRecord | V10GameRecord | LegacyGameRecord {
  if (isGameRecord(v)) return true;
  if (!isPlainObject(v) || "curveFrom" in v) return false;
  return isGameRecord({ ...v, curveFrom: null }) || (isLegacy(v) && baseOk(v));
}

/** Completa o registro antigo: sem bichinhos, nenhum acompanhando, curva nova ainda por começar. */
export function upgradeGameRecord(v: GameRecord | V10GameRecord | LegacyGameRecord): GameRecord {
  return "curveFrom" in v ? v : { pets: [], companion: null, curveFrom: null, ...v };
}

/**
 * A curva nova começa amanhã: hoje termina na antiga, e o nível e o XP passam iguais. Depois de escolhida, a data não
 * muda (mudar para trás encareceria níveis já ganhos).
 */
export function withCurve(record: GameRecord, today: DayKey, now: Date): GameRecord {
  if (record.curveFrom !== null) return record;
  return { ...record, curveFrom: addDays(today, 1), updatedAt: now.toISOString() };
}

export function withPets(record: GameRecord, pets: PetPurchase[], companion: PetId | null, now: Date): GameRecord {
  return { ...record, pets, companion, updatedAt: now.toISOString() };
}
