// Alimentos próprios: cadastro, validação e medidas pessoais.
// As calorias são obrigatórias; proteínas, carboidratos e gorduras podem ficar em branco (não informados).
import { cleanText, invalid, isIsoDateTime, isPlainObject, ok, type FieldErrors, type ValidationResult } from "../shared/validation.ts";
import { searchKeyOf } from "./entries.ts";
import { parseDecimal, toInputText } from "./numbers.ts";
import { FOOD_UNITS, type Food, type FoodPrefs, type FoodUnit, type FoodValues, type ItemPortion, type ItemSnapshot, type Portion } from "./types.ts";

export { searchKeyOf } from "./entries.ts";

export const FOOD_NAME_MAX = 60;
export const FOOD_NOTES_MAX = 200;
export const REFERENCE_MAX = 10_000;
export const KCAL_MAX = 10_000;
export const MACRO_MAX = 1_000;
export const PORTION_LABEL_MAX = 30;
export const PORTIONS_MAX = 12;
/** Nome de alimento vindo do catálogo pode ser maior que o limite de cadastro. */
const SNAPSHOT_NAME_MAX = 200;

export interface PortionForm {
  id: string;
  label: string;
  amount: string;
}

export interface FoodForm {
  name: string;
  unit: FoodUnit;
  referenceAmount: string;
  kcal: string;
  protein: string;
  carbs: string;
  fat: string;
  portions: PortionForm[];
  notes: string;
}

export interface FoodData {
  name: string;
  unit: FoodUnit;
  referenceAmount: number;
  per: FoodValues;
  portions: Portion[];
  notes: string;
}

export const UNIT_LABELS: Record<FoodUnit, string> = { g: "g", ml: "ml", un: "un" };

export function emptyFoodForm(name = ""): FoodForm {
  return { name, unit: "g", referenceAmount: "100", kcal: "", protein: "", carbs: "", fat: "", portions: [], notes: "" };
}

const text = (n: number | null) => (n === null ? "" : toInputText(n));

export function foodFormFrom(food: Food): FoodForm {
  return {
    name: food.name,
    unit: food.unit,
    referenceAmount: toInputText(food.referenceAmount),
    kcal: toInputText(food.per.kcal),
    protein: text(food.per.protein),
    carbs: text(food.per.carbs),
    fat: text(food.per.fat),
    portions: food.portions.map((p) => ({ id: p.id, label: p.label, amount: toInputText(p.amount) })),
    notes: food.notes,
  };
}

function readNumber(raw: string, field: string, max: number, errors: FieldErrors, opts: { positive?: boolean; optional?: boolean } = {}): number | null {
  if (opts.optional && raw.trim() === "") return null;
  const n = parseDecimal(raw);
  if (n === null) {
    errors[field] = raw.trim() === "" ? "Informe um valor." : "Use apenas números, com vírgula para decimais.";
    return null;
  }
  if (opts.positive && n <= 0) errors[field] = "Precisa ser maior que zero.";
  else if (n > max) errors[field] = `Use no máximo ${max.toLocaleString("pt-BR")}.`;
  return n;
}

/** Valida as medidas pessoais (rótulo + quantidade na unidade base). Erros por medida: `portion-<id>`. */
export function validatePortions(forms: readonly PortionForm[], errors: FieldErrors): Portion[] {
  const out: Portion[] = [];
  const seen = new Set<string>();
  if (forms.length > PORTIONS_MAX) errors.portions = `Use no máximo ${PORTIONS_MAX} medidas.`;
  for (const p of forms) {
    const label = cleanText(p.label);
    const key = `portion-${p.id}`;
    if (!label) errors[key] = "Dê um nome à medida (ex.: fatia, colher).";
    else if (label.length > PORTION_LABEL_MAX) errors[key] = `Use no máximo ${PORTION_LABEL_MAX} caracteres.`;
    else if (seen.has(searchKeyOf(label))) errors[key] = "Já existe uma medida com esse nome.";
    const amount = parseDecimal(p.amount);
    if (!errors[key]) {
      if (amount === null) errors[key] = p.amount.trim() === "" ? "Informe quanto pesa a medida." : "Use apenas números.";
      else if (amount <= 0) errors[key] = "Precisa ser maior que zero.";
      else if (amount > REFERENCE_MAX) errors[key] = `Use no máximo ${REFERENCE_MAX.toLocaleString("pt-BR")}.`;
    }
    seen.add(searchKeyOf(label));
    if (!errors[key] && amount !== null) out.push({ id: p.id, label, amount });
  }
  return out;
}

export function validateFoodForm(form: FoodForm): ValidationResult<FoodData> {
  const errors: FieldErrors = {};
  const name = cleanText(form.name);
  if (name.length === 0) errors.name = "Dê um nome ao alimento.";
  else if (name.length > FOOD_NAME_MAX) errors.name = `Use no máximo ${FOOD_NAME_MAX} caracteres.`;
  if (!FOOD_UNITS.includes(form.unit)) errors.unit = "Escolha g, ml ou unidade.";
  const referenceAmount = readNumber(form.referenceAmount, "referenceAmount", REFERENCE_MAX, errors, { positive: true });
  const kcal = readNumber(form.kcal, "kcal", KCAL_MAX, errors);
  const protein = readNumber(form.protein, "protein", MACRO_MAX, errors, { optional: true });
  const carbs = readNumber(form.carbs, "carbs", MACRO_MAX, errors, { optional: true });
  const fat = readNumber(form.fat, "fat", MACRO_MAX, errors, { optional: true });
  const macroSum = (protein ?? 0) + (carbs ?? 0) + (fat ?? 0);
  if (form.unit === "g" && referenceAmount !== null && !errors.referenceAmount && !errors.protein && !errors.carbs && !errors.fat && macroSum > referenceAmount + 1e-9) {
    errors.fat = "Proteínas, carboidratos e gorduras somam mais que o peso da porção.";
  }
  const portions = form.unit === "un" ? [] : validatePortions(form.portions, errors);
  const notes = cleanText(form.notes);
  if (notes.length > FOOD_NOTES_MAX) errors.notes = `Use no máximo ${FOOD_NOTES_MAX} caracteres.`;
  if (Object.keys(errors).length > 0 || referenceAmount === null || kcal === null) return invalid(errors);
  return ok({ name, unit: form.unit, referenceAmount, per: { kcal, protein, carbs, fat }, portions, notes });
}

/** Aviso (não bloqueia) quando as kcal destoam de 4·P + 4·C + 9·G (só com todos os macros informados). */
export function kcalConsistencyWarning(per: FoodValues): string | null {
  if (per.protein === null || per.carbs === null || per.fat === null) return null;
  const estimated = 4 * per.protein + 4 * per.carbs + 9 * per.fat;
  if (per.kcal === 0 && estimated === 0) return null;
  if (Math.abs(per.kcal - estimated) > Math.max(20, 0.2 * Math.max(per.kcal, estimated))) {
    return `Pelos macronutrientes seriam cerca de ${Math.round(estimated)} kcal. Confira o rótulo (fibras e álcool explicam diferenças).`;
  }
  return null;
}

/** Quais macronutrientes não foram informados, para avisar no cadastro e na lista. */
export function missingMacros(per: FoodValues): string[] {
  const out: string[] = [];
  if (per.protein === null) out.push("proteínas");
  if (per.carbs === null) out.push("carboidratos");
  if (per.fat === null) out.push("gorduras");
  return out;
}

export function createFood(data: FoodData, id: string, now: Date): Food {
  const at = now.toISOString();
  return { id, ...data, searchKey: searchKeyOf(data.name), archived: false, createdAt: at, updatedAt: at };
}

export function updateFood(food: Food, data: FoodData, now: Date): Food {
  return { ...food, ...data, searchKey: searchKeyOf(data.name), updatedAt: now.toISOString() };
}

export function setArchived(food: Food, archived: boolean, now: Date): Food {
  return { ...food, archived, updatedAt: now.toISOString() };
}

export function hasDuplicateName(foods: readonly Food[], name: string, exceptId?: string): boolean {
  const key = searchKeyOf(name);
  return key !== "" && foods.some((f) => f.id !== exceptId && f.searchKey === key);
}

export function emptyPrefs(foodId: string): FoodPrefs {
  return { foodId, lastUsedAt: null, useCount: 0, portions: [] };
}

/** Registra uso de alimentos (para a lista de recentes). */
export function touchPrefs(prefs: FoodPrefs | undefined, foodId: string, now: Date): FoodPrefs {
  const base = prefs ?? emptyPrefs(foodId);
  return { ...base, lastUsedAt: now.toISOString(), useCount: base.useCount + 1 };
}

// ---------- Validação estrutural (banco e backup) ----------

function isMacro(n: unknown): boolean {
  return n === null || (typeof n === "number" && Number.isFinite(n) && n >= 0 && n <= MACRO_MAX * 10);
}

export function isFoodValues(v: unknown): v is FoodValues {
  return (
    isPlainObject(v) &&
    Object.keys(v).sort().join(",") === "carbs,fat,kcal,protein" &&
    typeof v.kcal === "number" &&
    Number.isFinite(v.kcal) &&
    v.kcal >= 0 &&
    isMacro(v.protein) &&
    isMacro(v.carbs) &&
    isMacro(v.fat)
  );
}

export function isFoodUnit(v: unknown): v is FoodUnit {
  return typeof v === "string" && (FOOD_UNITS as readonly string[]).includes(v);
}

export function isPortion(v: unknown): v is Portion {
  return (
    isPlainObject(v) &&
    Object.keys(v).sort().join(",") === "amount,id,label" &&
    typeof v.id === "string" &&
    v.id.length > 0 &&
    typeof v.label === "string" &&
    v.label === cleanText(v.label) &&
    v.label.length >= 1 &&
    v.label.length <= PORTION_LABEL_MAX &&
    typeof v.amount === "number" &&
    Number.isFinite(v.amount) &&
    v.amount > 0 &&
    v.amount <= REFERENCE_MAX
  );
}

function isPortionList(v: unknown): v is Portion[] {
  return Array.isArray(v) && v.length <= PORTIONS_MAX && v.every(isPortion) && new Set(v.map((p) => (p as Portion).id)).size === v.length;
}

export function isFoodRecord(v: unknown): v is Food {
  if (!isPlainObject(v)) return false;
  return (
    Object.keys(v).sort().join(",") === "archived,createdAt,id,name,notes,per,portions,referenceAmount,searchKey,unit,updatedAt" &&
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
    isFoodValues(v.per) &&
    isPortionList(v.portions) &&
    (v.unit !== "un" || (v.portions as Portion[]).length === 0) &&
    typeof v.notes === "string" &&
    v.notes.length <= FOOD_NOTES_MAX &&
    typeof v.archived === "boolean" &&
    isIsoDateTime(v.createdAt) &&
    isIsoDateTime(v.updatedAt)
  );
}

export function isFoodPrefsRecord(v: unknown): v is FoodPrefs {
  return (
    isPlainObject(v) &&
    Object.keys(v).sort().join(",") === "foodId,lastUsedAt,portions,useCount" &&
    typeof v.foodId === "string" &&
    v.foodId.length > 0 &&
    (v.lastUsedAt === null || isIsoDateTime(v.lastUsedAt)) &&
    typeof v.useCount === "number" &&
    Number.isInteger(v.useCount) &&
    v.useCount >= 0 &&
    isPortionList(v.portions)
  );
}

export function isItemPortion(v: unknown): v is ItemPortion {
  return (
    isPlainObject(v) &&
    Object.keys(v).sort().join(",") === "amount,count,label" &&
    typeof v.label === "string" &&
    v.label.length >= 1 &&
    v.label.length <= 120 &&
    typeof v.amount === "number" &&
    Number.isFinite(v.amount) &&
    v.amount > 0 &&
    typeof v.count === "number" &&
    Number.isFinite(v.count) &&
    v.count > 0
  );
}

export function isItemSnapshot(v: unknown, extraKeys: readonly string[] = []): v is ItemSnapshot {
  if (!isPlainObject(v)) return false;
  const expected = ["amount", "foodId", "name", "per", "portion", "referenceAmount", "unit", ...extraKeys].sort().join(",");
  return (
    Object.keys(v).sort().join(",") === expected &&
    typeof v.foodId === "string" &&
    typeof v.name === "string" &&
    v.name.length >= 1 &&
    v.name.length <= SNAPSHOT_NAME_MAX &&
    isFoodUnit(v.unit) &&
    typeof v.referenceAmount === "number" &&
    v.referenceAmount > 0 &&
    isFoodValues(v.per) &&
    typeof v.amount === "number" &&
    Number.isFinite(v.amount) &&
    v.amount > 0 &&
    v.amount <= REFERENCE_MAX &&
    (v.portion === null || isItemPortion(v.portion))
  );
}
