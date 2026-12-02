import type { WeekStart } from "../time/dates.ts";
import { cleanText, invalid, isIsoDateTime, isPlainObject, ok, type ValidationResult } from "../shared/validation.ts";

export const SETTINGS_ID = "app";
export const DISPLAY_NAME_MAX = 40;

/** Ajustes do aplicativo (registro único no banco). */
export interface Settings {
  id: typeof SETTINGS_ID;
  /** Nome usado na saudação. Vazio = saudação sem nome. */
  displayName: string;
  /** 0 = domingo, 1 = segunda-feira. */
  weekStartsOn: WeekStart;
  updatedAt: string;
}

export interface SettingsInput {
  displayName: string;
  weekStartsOn: WeekStart;
}

export function defaultSettings(now: Date): Settings {
  return { id: SETTINGS_ID, displayName: "", weekStartsOn: 1, updatedAt: now.toISOString() };
}

export function validateSettingsInput(input: { displayName: unknown; weekStartsOn: unknown }): ValidationResult<SettingsInput> {
  const errors: Record<string, string> = {};
  const name = typeof input.displayName === "string" ? cleanText(input.displayName) : "";
  if (typeof input.displayName !== "string") errors.displayName = "Nome inválido.";
  else if (name.length > DISPLAY_NAME_MAX) errors.displayName = `Use no máximo ${DISPLAY_NAME_MAX} caracteres.`;
  if (input.weekStartsOn !== 0 && input.weekStartsOn !== 1) errors.weekStartsOn = "Escolha domingo ou segunda-feira.";
  if (Object.keys(errors).length > 0) return invalid(errors);
  return ok({ displayName: name, weekStartsOn: input.weekStartsOn as WeekStart });
}

export function applySettingsInput(current: Settings, input: SettingsInput, now: Date): Settings {
  return { ...current, displayName: input.displayName, weekStartsOn: input.weekStartsOn, updatedAt: now.toISOString() };
}

/** Validação estrutural completa de um registro de ajustes (usada ao ler do banco e ao importar backup). */
export function isSettingsRecord(value: unknown): value is Settings {
  if (!isPlainObject(value)) return false;
  const keys = Object.keys(value).sort().join(",");
  if (keys !== "displayName,id,updatedAt,weekStartsOn") return false;
  return (
    value.id === SETTINGS_ID &&
    typeof value.displayName === "string" &&
    value.displayName === cleanText(value.displayName) &&
    value.displayName.length <= DISPLAY_NAME_MAX &&
    (value.weekStartsOn === 0 || value.weekStartsOn === 1) &&
    isIsoDateTime(value.updatedAt)
  );
}
