import { useEffect, useState } from "react";
import { useServices } from "../../../app/services.ts";
import { settingsStore } from "../../../app/state.ts";
import { addValues, EMPTY_TOTALS } from "../../../domain/nutrition/calc.ts";
import { editableFromPlanItem, editableValues, type EditableItem } from "../../../domain/nutrition/items.ts";
import { formatKcal, formatMacros } from "../../../domain/nutrition/numbers.ts";
import {
  ALL_WEEKDAYS,
  createPlanMeal,
  duplicatePlanMeal,
  MEAL_NAME_MAX,
  MEAL_NAME_SUGGESTIONS,
  updatePlanMeal,
  validateMealForm,
} from "../../../domain/nutrition/plan.ts";
import type { PlanMeal, PlanMealOption } from "../../../domain/nutrition/types.ts";
import type { FieldErrors } from "../../../domain/shared/validation.ts";
import { weekdayOrder, weekdayShortLabel } from "../../../domain/time/dates.ts";
import { BottomSheet, Button, Chip, ConfirmSheet, IconButton, showToast, TextField, TimeField, useStore, WeekdayPicker } from "../../../ui/index.ts";
import { IconDelete, IconDuplicate } from "../../../ui/icons.ts";
import { ItemsEditor } from "../shared/ItemsEditor.tsx";
import { deletePlanMeal, newId, savePlanMeal, useEntries, useNutrition } from "../state.ts";

interface MealEditorSheetProps {
  open: boolean;
  /** null = nova refeição. */
  meal: PlanMeal | null;
  /** Dieta da refeição nova. */
  dietId: string;
  onClose: () => void;
}

export function MealEditorSheet({ open, meal, dietId, onClose }: MealEditorSheetProps) {
  const services = useServices();
  const { plan } = useNutrition();
  const entries = useEntries();
  const settings = useStore(settingsStore);
  const [name, setName] = useState("");
  const [time, setTime] = useState("");
  const [weekdays, setWeekdays] = useState<number[]>([...ALL_WEEKDAYS]);
  const [items, setItems] = useState<EditableItem[]>([]);
  const [options, setOptions] = useState<PlanMealOption[]>([]);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(meal?.name ?? "");
    setTime(meal?.time ?? "");
    setWeekdays(meal ? [...meal.weekdays] : [...ALL_WEEKDAYS]);
    setItems(meal ? meal.items.map((i) => editableFromPlanItem(i, entries)).filter((i): i is EditableItem => i !== null) : []);
    setOptions(meal ? meal.options : []);
    setErrors({});
  }, [open, meal?.id]);

  const itemErrors = Object.fromEntries(Object.entries(errors).filter(([k]) => k.startsWith("item-")).map(([k, v]) => [k.slice(5), v]));
  const total = items.map(editableValues).reduce(addValues, EMPTY_TOTALS);
  const usedNames = new Set(plan.filter((m) => m.dietId === (meal?.dietId ?? dietId)).map((m) => m.name));
  const suggestions = MEAL_NAME_SUGGESTIONS.filter((s) => !usedNames.has(s) || s === meal?.name);

  async function onSave() {
    const result = validateMealForm({ name, time, weekdays, items }, entries);
    if (!result.ok) return setErrors(result.errors);
    setSaving(true);
    try {
      const saved = meal ? updatePlanMeal(meal, result.value, new Date()) : createPlanMeal(result.value, dietId, newId(), new Date());
      await savePlanMeal(services, { ...saved, options });
      showToast({ tone: "success", message: meal ? "Refeição atualizada." : "Refeição criada." });
      onClose();
    } catch {
      showToast({ tone: "error", message: "Não foi possível salvar a refeição. Tente de novo." });
    } finally {
      setSaving(false);
    }
  }

  async function onDuplicate() {
    if (!meal) return;
    try {
      await savePlanMeal(services, duplicatePlanMeal(meal, newId(), newId, new Date()));
      showToast({ tone: "success", message: "Refeição duplicada." });
      onClose();
    } catch {
      showToast({ tone: "error", message: "Não foi possível duplicar a refeição." });
    }
  }

  async function onDelete() {
    if (!meal || deleting) return;
    setDeleting(true);
    try {
      await deletePlanMeal(services, meal.id);
      showToast({ tone: "success", message: "Refeição excluída da dieta." });
      setConfirmDelete(false);
      onClose();
    } catch {
      setConfirmDelete(false);
      showToast({ tone: "error", message: "Não foi possível excluir a refeição." });
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      <BottomSheet
        open={open && !confirmDelete}
        onClose={onClose}
        dismissible={!saving}
        title={meal ? "Editar refeição" : "Nova refeição"}
        actions={
          <>
            <Button variant="primary" loading={saving} onClick={onSave}>
              {meal ? "Salvar refeição" : "Criar refeição"}
            </Button>
            <Button onClick={onClose} disabled={saving}>
              Cancelar
            </Button>
          </>
        }
      >
        <div className="meal-form">
          <TextField label="Nome" value={name} onChange={(v) => { setName(v); setErrors((e) => ({ ...e, name: "" })); }} maxLength={MEAL_NAME_MAX} error={errors.name || undefined} />
          {suggestions.length > 0 && name.trim() === "" ? (
            <div className="chips" aria-label="Sugestões de nome">
              {suggestions.map((s) => (
                <Chip key={s} onClick={() => setName(s)}>
                  {s}
                </Chip>
              ))}
            </div>
          ) : null}
          <TimeField label="Horário" value={time} onChange={(v) => { setTime(v); setErrors((e) => ({ ...e, time: "" })); }} error={errors.time || undefined} hint="Depois da meia-noite (até 03:59) conta no mesmo dia." />
          <WeekdayPicker
            legend="Dias da semana"
            value={weekdays}
            order={weekdayOrder(settings?.weekStartsOn ?? 1)}
            labels={weekdayShortLabel}
            onChange={(v) => { setWeekdays(v); setErrors((e) => ({ ...e, weekdays: "" })); }}
            error={errors.weekdays || undefined}
          />
          <div className="meal-form__items">
            <h3 className="meal-form__subtitle">Alimentos</h3>
            <ItemsEditor items={items} onChange={setItems} errors={itemErrors} editAlternatives />
            <p className="meal-form__total num">
              Total da refeição ≈ {formatKcal(total.kcal)} kcal, {formatMacros(total)}
            </p>
          </div>
          {options.length > 0 ? (
            <div className="meal-form__items">
              <h3 className="meal-form__subtitle">Opções da refeição inteira</h3>
              <p className="section-note">No Dia, "Opção da refeição" troca todos os alimentos de uma vez.</p>
              <ul className="alternatives__list">
                {options.map((o) => (
                  <li key={o.id} className="alternatives__row">
                    <span className="alternatives__info">
                      <span className="alternatives__title">{o.name}</span>
                      <span className="alternatives__detail">{o.items.map((i) => entries.get(i.foodId)?.name ?? "Alimento não encontrado").join(" + ")}</span>
                    </span>
                    <IconButton label={`Tirar a opção ${o.name}`} icon={<IconDelete />} onClick={() => setOptions((list) => list.filter((x) => x.id !== o.id))} />
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {meal ? (
            <div className="meal-form__manage">
              <Button variant="quiet" icon={<IconDuplicate />} onClick={onDuplicate}>
                Duplicar refeição
              </Button>
              <Button variant="quiet" icon={<IconDelete />} onClick={() => setConfirmDelete(true)}>
                Excluir da dieta
              </Button>
            </div>
          ) : null}
        </div>
      </BottomSheet>
      <ConfirmSheet
        open={open && confirmDelete}
        title={`Excluir "${meal?.name ?? ""}" da dieta?`}
        description="Ela deixa de aparecer nos próximos dias com esta dieta. O que já foi registrado continua no histórico."
        confirmLabel="Excluir refeição"
        busy={deleting}
        onConfirm={() => void onDelete()}
        onCancel={() => setConfirmDelete(false)}
      />
    </>
  );
}
