// Jogo: o que este aparelho já mostrou hoje na aba Jogo (docs/monstros-animacao.md, seção 6.2). Fica na store
// `meta` (chave "game-encounter"), que não entra no backup e já existe: nenhuma versão nova do banco. Gravar mescla
// com o que já está lá (duas abas do navegador podem gravar), dentro de uma transação só.
import { ENCOUNTER_KEY, isEncounterSeen, mergeSeen, type EncounterSeen } from "../../domain/game/encontro.ts";
import type { Database } from "../db/database.ts";
import { DbError } from "../db/errors.ts";
import { requestToPromise } from "../db/idb.ts";
import { STORES } from "../db/schema.ts";

export interface EncounterRepository {
  /** O registro guardado; null se não há ou se está num formato inesperado (vale como "nada mostrado"). */
  load(): Promise<EncounterSeen | null>;
  /** Grava mesclando com o guardado; devolve o que ficou gravado. */
  save(seen: EncounterSeen): Promise<EncounterSeen>;
}

export function createEncounterRepository(db: Database): EncounterRepository {
  return {
    async load() {
      const stored: unknown = await db.transaction(STORES.meta, "readonly", (tx) => requestToPromise(tx.objectStore(STORES.meta).get(ENCOUNTER_KEY)));
      return isEncounterSeen(stored) ? stored : null;
    },
    async save(seen) {
      if (!isEncounterSeen(seen)) throw new DbError("transaction-failed", "Registro do encontro inválido não pode ser salvo.");
      return db.transaction(STORES.meta, "readwrite", async (tx) => {
        const os = tx.objectStore(STORES.meta);
        const stored: unknown = await requestToPromise(os.get(ENCOUNTER_KEY));
        const merged = mergeSeen(isEncounterSeen(stored) ? stored : null, seen);
        await requestToPromise(os.put(merged));
        return merged;
      });
    },
  };
}
