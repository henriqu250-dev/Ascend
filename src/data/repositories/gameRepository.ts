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
  /**
   * Lê, muda e grava numa transação só: duas abas (ou dois toques) nunca partem do mesmo registro. `change` devolve null
   * para não mudar nada; aí o resultado também é null.
   */
  update(change: (current: GameRecord) => GameRecord | null): Promise<GameRecord | null>;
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
    async update(change) {
      return db.transaction(STORES.game, "readwrite", async (tx) => {
        const store = tx.objectStore(STORES.game);
        const stored: unknown = await requestToPromise(store.get(GAME_ID));
        if (!isStoredGameRecord(stored)) throw new DbError("transaction-failed", "O registro do jogo está em um formato inesperado.");
        const next = change(upgradeGameRecord(stored));
        if (next === null) return null;
        if (!isGameRecord(next)) throw new DbError("transaction-failed", "Registro do jogo inválido não pode ser salvo.");
        await requestToPromise(store.put(next));
        return next;
      });
    },
  };
}
