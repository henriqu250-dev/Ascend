// Jogo: quem está na praça da vila e a hora da próxima chegada. Fica na store `meta` (chave "game-square"), como o encontro:
// não entra no backup e não pede versão nova do banco. Ler, calcular e gravar acontecem numa transação só: duas abas abertas
// não fazem a mesma chegada duas vezes.
import type { NpcId } from "../../domain/game/missoes.ts";
import { isSquareState, SQUARE_KEY, squareAt, type SquareState } from "../../domain/game/praca.ts";
import type { Database } from "../db/database.ts";
import { requestToPromise } from "../db/idb.ts";
import { STORES } from "../db/schema.ts";

export interface SquareRepository {
  /** A praça agora, com as chegadas que venceram; só grava se algo mudou. */
  visit(now: Date, host: NpcId | null, random?: () => number): Promise<SquareState>;
}

export function createSquareRepository(db: Database): SquareRepository {
  return {
    async visit(now, host, random = Math.random) {
      return db.transaction(STORES.meta, "readwrite", async (tx) => {
        const os = tx.objectStore(STORES.meta);
        const found: unknown = await requestToPromise(os.get(SQUARE_KEY));
        const stored = isSquareState(found) ? found : null;
        const next = squareAt(stored, now.getTime(), host, random);
        if (next !== stored) await requestToPromise(os.put(next));
        return next;
      });
    },
  };
}
