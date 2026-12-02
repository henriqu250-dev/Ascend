// Validação dos registros de cada store incluída no backup (no schema atual).
// Cada nova store de BACKUP_STORES precisa de um validador aqui; o tipo garante isso.
import { isSettingsRecord } from "../../domain/settings/settings.ts";
import type { BackupStoreName } from "../db/schema.ts";
import type { StoreValidator } from "./format.ts";

export const STORE_VALIDATORS: Record<BackupStoreName, StoreValidator> = {
  settings: (records) => {
    if (records.length > 1) return "há mais de um registro de ajustes";
    const bad = records.findIndex((r) => !isSettingsRecord(r));
    return bad >= 0 ? `ajustes[${bad}] está em formato inválido` : null;
  },
};
