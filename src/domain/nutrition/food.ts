// Alimentos: validação do formulário, busca e cópias para registros.
import { cleanText, invalid, isIsoDateTime, isPlainObject, ok, type FieldErrors, type ValidationResult } from "../shared/validation.ts";
import { parseDecimal, toInputText } from "./numbers.ts";
import { FOOD_UNITS, type Food, type FoodUnit, type ItemSnapshot, type Nutrients } from "./types.ts";

export const FOOD_NAME_MAX = 60;
export const FOOD_NOTES_MAX = 200;
export const REFERENCE_MAX = 10_000;
export const KCAL_MAX = 10_000;
export const MACRO_MAX = 1_000;

export interface FoodForm {
  name: string;
  unit: FoodUnit;
  referenceAmount: string;
  kcal: string;
  protein: string;
  carbs: string;
  fat: string;
  notes: string;
}

export interface FoodData {
  name: string;
  unit: FoodUnit;
  referenceAmount: number;
  per: Nutrients;
  notes: string;
}

export const UNIT_LABELS: Record<FoodUnit, string> = { g: "g", ml: "ml", un: "un" };

export function emptyFoodForm(name = ""): FoodForm {
  return { name, unit: "g", referenceAmount: "100", kcal: "", protein: "", carbs: "", fat: "", notes: "" };
}

export function foodFormFrom(food: Food): FoodForm {
  return {
    name: food.name,
    unit: food.unit,
    referenceAmount: toInputText(food.referenceAmount),
    kcal: toInputText(food.per.kcal),
    protein: toInputText(food.per.protein),
    carbs: toInputText(food.per.carbs),
    fat: toInputText(food.per.fat),
    notes: food.notes,
  };
}

function readNumber(raw: string, field: string, max: number, errors: FieldErrors, opts: { positive?: boolean } = {}): number {
  const n = parseDecimal(raw);
  if (n === null) {
    errors[field] = raw.trim() === "" ? "Informe um valor." : "Use apenas números, com vírgula para decimais.";
    return 0;
  }
  if (opts.positive && n <= 0) errors[field] = "Precisa ser maior que zero.";
  else if (n > max) errors[field] = `Use no máximo ${max.toLocaleString("pt-BR")}.`;
  return n;
}

export function validateFoodForm(form: FoodForm): ValidationResult<FoodData> {
  const errors: FieldErrors = {};
  const name = cleanText(form.name);
  if (name.length === 0) errors.name = "Dê um nome ao alimento.";
  else if (name.length > FOOD_NAME_MAX) errors.name = `Use no máximo ${FOOD_NAME_MAX} caracteres.`;
  if (!FOOD_UNITS.includes(form.unit)) errors.unit = "Escolha g, ml ou unidade.";
  const referenceAmount = readNumber(form.referenceAmount, "referenceAmount", REFERENCE_MAX, errors, { positive: true });
  const kcal = readNumber(form.kcal, "kcal", KCAL_MAX, errors);
  const protein = readNumber(form.protein, "protein", MACRO_MAX, errors);
  const carbs = readNumber(form.carbs, "carbs", MACRO_MAX, errors);
  const fat = readNumber(form.fat, "fat", MACRO_MAX, errors);
  if (form.unit === "g" && !errors.referenceAmount && !errors.protein && !errors.carbs && !errors.fat && protein + carbs + fat > referenceAmount + 1e-9) {
    errors.fat = "Proteínas, carboidratos e gorduras somam mais que o peso da porção.";
  }
  const notes = cleanText(form.notes);
  if (notes.length > FOOD_NOTES_MAX) errors.notes = `Use no máximo ${FOOD_NOTES_MAX} caracteres.`;
  if (Object.keys(errors).length > 0) return invalid(errors);
  return ok({ name, unit: form.unit, referenceAmount, per: { kcal, protein, carbs, fat }, notes });
}

/** Aviso (não bloqueia) quando as kcal destoam de 4·P + 4·C + 9·G. */
export function kcalConsistencyWarning(per: Nutrients): string | null {
  const estimated = 4 * per.protein + 4 * per.carbs + 9 * per.fat;
  if (per.kcal === 0 && estimated === 0) return null;
  if (Math.abs(per.kcal - estimated) > Math.max(20, 0.2 * Math.max(per.kcal, estimated))) {
    return `Pelos macronutrientes seriam cerca de ${Math.round(estimated)} kcal. Confira o rótulo (fibras e álcool explicam diferenças).`;
  }
  return null;
}

export function searchKeyOf(text: string): string {
  return cleanText(text)
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();
}

export function createFood(data: FoodData, id: string, now: Date): Food {
  const at = now.toISOString();
  return { id, ...data, searchKey: searchKeyOf(data.name), archived: false, createdAt: at, updatedAt: at, lastUsedAt: null };
}

export function updateFood(food: Food, data: FoodData, now: Date): Food {
  return { ...food, ...data, searchKey: searchKeyOf(data.name), updatedAt: now.toISOString() };
}

export function setArchived(food: Food, archived: boolean, now: Date): Food {
  return { ...food, archived, updatedAt: now.toISOString() };
}

/** Busca sem acentos e sem diferenciar maiúsculas; sem busca, os usados mais recentemente primeiro. */
export function searchFoods(foods: readonly Food[], query: string, options: { includeArchived?: boolean } = {}): Food[] {
  const q = searchKeyOf(query);
  const pool = foods.filter((f) => options.includeArchived || !f.archived);
  const byName = (a: Food, b: Food) => a.searchKey.localeCompare(b.searchKey, "pt-BR");
  if (!q) {
    return [...pool].sort((a, b) => (b.lastUsedAt ?? "").localeCompare(a.lastUsedAt ?? "") || byName(a, b));
  }
  return pool
    .filter((f) => f.searchKey.includes(q))
    .sort((a, b) => Number(!a.searchKey.startsWith(q)) - Number(!b.searchKey.startsWith(q)) || byName(a, b));
}

export function hasDuplicateName(foods: readonly Food[], name: string, exceptId?: string): boolean {
  const key = searchKeyOf(name);
  return key !== "" && foods.some((f) => f.id !== exceptId && f.searchKey === key);
}

export function snapshotOf(food: Food, amount: number): ItemSnapshot {
  return { foodId: food.id, name: food.name, unit: food.unit, referenceAmount: food.referenceAmount, per: { ...food.per }, amount };
}

// ---------- Validação estrutural (banco e backup) ----------

export function isNutrients(v: unknown): v is Nutrients {
  return (
    isPlainObject(v) &&
    Object.keys(v).sort().join(",") === "carbs,fat,kcal,protein" &&
    [v.kcal, v.protein, v.carbs, v.fat].every((n) => typeof n === "number" && Number.isFinite(n) && n >= 0)
  );
}

export function isFoodUnit(v: unknown): v is FoodUnit {
  return typeof v === "string" && (FOOD_UNITS as readonly string[]).includes(v);
}

export function isFoodRecord(v: unknown): v is Food {
  if (!isPlainObject(v)) return false;
  return (
    Object.keys(v).sort().join(",") === "archived,createdAt,id,lastUsedAt,name,notes,per,referenceAmount,searchKey,unit,updatedAt" &&
    typeof v.id === "string" &&
    v.id.length > 0 &&
    typeof v.name === "string" &&
    v.name === cleanText(v.name) &&
    v.name.length >= 1 &&
    v.name.length <= FOOD_NAME_MAX &&
    v.searchKey === searchKeyOf(v.name) &&
    isFoodUnit(v.unit) &&
    typeof v.referenceAmount === "number" &&
    v.referenceAmount > 0 &&
    v.referenceAmount <= REFERENCE_MAX &&
    isNutrients(v.per) &&
    typeof v.notes === "string" &&
    v.notes.length <= FOOD_NOTES_MAX &&
    typeof v.archived === "boolean" &&
    isIsoDateTime(v.createdAt) &&
    isIsoDateTime(v.updatedAt) &&
    (v.lastUsedAt === null || isIsoDateTime(v.lastUsedAt))
  );
}

export function isItemSnapshot(v: unknown, extraKeys: readonly string[] = []): v is ItemSnapshot {
  if (!isPlainObject(v)) return false;
  const expected = ["amount", "foodId", "name", "per", "referenceAmount", "unit", ...extraKeys].sort().join(",");
  return (
    Object.keys(v).sort().join(",") === expected &&
    typeof v.foodId === "string" &&
    typeof v.name === "string" &&
    v.name.length >= 1 &&
    isFoodUnit(v.unit) &&
    typeof v.referenceAmount === "number" &&
    v.referenceAmount > 0 &&
    isNutrients(v.per) &&
    typeof v.amount === "number" &&
    Number.isFinite(v.amount) &&
    v.amount > 0 &&
    v.amount <= REFERENCE_MAX
  );
}
