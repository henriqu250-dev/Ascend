// Jogo: lê e grava o único registro do jogo (store `game`, v10). O resto do jogo é calculado do histórico.
import { isGameRecord, isStoredGameRecord, upgradeGameRecord, GAME_ID, type GameRecord } from "../../domain/game/record.ts";
import type { Database } from "../db/database.ts";
import { DbError } from "../db/errors.ts";
import { requestToPromise } from "../db/idb.ts";
import { STORES } from "../db/schema.ts";

export interface GameRepository {
  /** O registro do jogo; null enquanto o jogo não foi ativado. */
  load(): Promise<GameRecord | null>;
  save(record: GameRecord): Promise<GameRecord>;
}

export function createGameRepository(db: Database): GameRepository {
  return {
    async load() {
      const stored: unknown = await db.transaction(STORES.game, "readonly", (tx) => requestToPromise(tx.objectStore(STORES.game).get(GAME_ID)));
      if (stored === undefined) return null;
      if (!isStoredGameRecord(stored)) throw new DbError("transaction-failed", "O registro do jogo está em um formato inesperado.");
      return upgradeGameRecord(stored);
    },
    async save(record) {
      if (!isGameRecord(record)) throw new DbError("transaction-failed", "Registro do jogo inválido não pode ser salvo.");
      await db.transaction(STORES.game, "readwrite", (tx) => requestToPromise(tx.objectStore(STORES.game).put(record)));
      return record;
    },
  };
}
