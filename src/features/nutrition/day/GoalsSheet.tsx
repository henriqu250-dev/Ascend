import { useEffect, useState } from "react";
import { useServices } from "../../../app/services.ts";
import { goalsFormFrom, validateGoalsForm, type GoalsForm } from "../../../domain/nutrition/history.ts";
import type { FieldErrors } from "../../../domain/shared/validation.ts";
import { BottomSheet, Button, NumberField, showToast } from "../../../ui/index.ts";
import { saveGoals, useNutrition } from "../state.ts";

/** Metas opcionais: só referência, sem alertas. Vazias por padrão. */
export function GoalsSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const services = useServices();
  const { goals } = useNutrition();
  const [form, setForm] = useState<GoalsForm>(goalsFormFrom(null));
  const [errors, setErrors] = useState<FieldErrors>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm(goalsFormFrom(goals));
    setErrors({});
  }, [open]);

  async function persist(values: { kcal: number | null; protein: number | null; carbs: number | null; fat: number | null }, message: string) {
    setSaving(true);
    try {
      await saveGoals(services, { id: "goals", ...values, updatedAt: new Date().toISOString() });
      showToast({ tone: "success", message });
      onClose();
    } catch {
      showToast({ tone: "error", message: "Não foi possível salvar as metas." });
    } finally {
      setSaving(false);
    }
  }

  function onSave() {
    const r = validateGoalsForm(form);
    if (!r.ok) return setErrors(r.errors);
    void persist(r.value, "Metas salvas.");
  }

  const field = (key: keyof GoalsForm, label: string, suffix: string) => (
    <NumberField label={label} value={form[key]} suffix={suffix} error={errors[key]} onChange={(v) => setForm((f) => ({ ...f, [key]: v }))} />
  );

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      dismissible={!saving}
      title="Metas"
      description="Opcionais. Aparecem só como referência no painel, sem alertas. Deixe em branco o que não quiser usar."
      actions={
        <>
          <Button variant="primary" loading={saving} onClick={onSave}>
            Salvar metas
          </Button>
          <Button onClick={onClose} disabled={saving}>
            Cancelar
          </Button>
        </>
      }
    >
      <div className="food-form__grid">
        {field("kcal", "Calorias", "kcal")}
        {field("protein", "Proteínas", "g")}
        {field("carbs", "Carboidratos", "g")}
        {field("fat", "Gorduras", "g")}
      </div>
      {goals && [goals.kcal, goals.protein, goals.carbs, goals.fat].some((v) => v !== null) ? (
        <Button variant="quiet" onClick={() => void persist({ kcal: null, protein: null, carbs: null, fat: null }, "Metas removidas.")}>
          Limpar metas
        </Button>
      ) : null}
    </BottomSheet>
  );
}
