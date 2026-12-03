import { useEffect, useState } from "react";
import { useServices } from "../../../app/services.ts";
import { createExtraMeal } from "../../../domain/nutrition/day.ts";
import { editableTotal, parseEditableItems, type EditableItem } from "../../../domain/nutrition/items.ts";
import { formatKcal, formatMacros } from "../../../domain/nutrition/numbers.ts";
import { MEAL_NAME_MAX, MEAL_NAME_SUGGESTIONS, validateMealBasics } from "../../../domain/nutrition/plan.ts";
import type { FieldErrors } from "../../../domain/shared/validation.ts";
import { deviceTimeZone, formatTime, type DayKey } from "../../../domain/time/dates.ts";
import { BottomSheet, Button, Chip, showToast, TextField, TimeField } from "../../../ui/index.ts";
import { ItemsEditor } from "../shared/ItemsEditor.tsx";
import { applyDayChange, newId } from "../state.ts";

interface ExtraMealSheetProps {
  open: boolean;
  dayKey: DayKey;
  closed: boolean;
  onClose: () => void;
}

/** Refeição fora do plano, só para um dia. */
export function ExtraMealSheet({ open, dayKey, closed, onClose }: ExtraMealSheetProps) {
  const services = useServices();
  const [name, setName] = useState("");
  const [time, setTime] = useState("");
  const [items, setItems] = useState<EditableItem[]>([]);
  const [consumed, setConsumed] = useState(true);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName("");
    setTime(formatTime(new Date(), deviceTimeZone()));
    setItems([]);
    setConsumed(true);
    setErrors({});
  }, [open]);

  async function onSave() {
    const e: FieldErrors = {};
    const basics = validateMealBasics(name, time, e);
    const parsed = parseEditableItems(items);
    if (!parsed.ok) Object.assign(e, parsed.errors);
    else if (parsed.items.length === 0) e.items = "Adicione ao menos um alimento.";
    if (Object.keys(e).length > 0 || !parsed.ok) return setErrors(e);
    setSaving(true);
    try {
      await applyDayChange(services, createExtraMeal({ ...basics, items: parsed.items, consumed }, { dayKey, closed, now: new Date(), newId }));
      showToast({ tone: "success", message: "Refeição extra registrada." });
      onClose();
    } catch {
      showToast({ tone: "error", message: "Não foi possível registrar a refeição." });
    } finally {
      setSaving(false);
    }
  }

  const total = editableTotal(items);
  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      dismissible={!saving}
      title="Refeição extra"
      description="Fora da dieta, só para este dia."
      actions={
        <>
          <Button variant="primary" loading={saving} onClick={onSave}>
            Registrar refeição
          </Button>
          <Button onClick={onClose} disabled={saving}>
            Cancelar
          </Button>
        </>
      }
    >
      <div className="meal-form">
        <TextField label="Nome" value={name} onChange={setName} maxLength={MEAL_NAME_MAX} error={errors.name} />
        {name.trim() === "" ? (
          <div className="chips" aria-label="Sugestões de nome">
            {MEAL_NAME_SUGGESTIONS.map((s) => (
              <Chip key={s} onClick={() => setName(s)}>
                {s}
              </Chip>
            ))}
          </div>
        ) : null}
        <TimeField label="Horário" value={time} onChange={setTime} error={errors.time} />
        <div className="meal-form__items">
          <h3 className="meal-form__subtitle">Alimentos</h3>
          <ItemsEditor items={items} onChange={setItems} errors={errors} />
          {errors.items ? (
            <p className="field__error" role="alert">
              {errors.items}
            </p>
          ) : null}
          <p className="meal-form__total num">
            Total ≈ {formatKcal(total.kcal)} kcal, {formatMacros(total)}
          </p>
        </div>
        <label className="check-line">
          <input type="checkbox" className="check" checked={consumed} onChange={(e) => setConsumed(e.currentTarget.checked)} />
          Já consumi
        </label>
      </div>
    </BottomSheet>
  );
}
