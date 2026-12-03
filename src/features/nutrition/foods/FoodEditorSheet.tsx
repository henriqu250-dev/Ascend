import { useEffect, useState } from "react";
import { useServices } from "../../../app/services.ts";
import { FoodInUseError } from "../../../data/repositories/nutritionRepository.ts";
import {
  createFood,
  emptyFoodForm,
  FOOD_NAME_MAX,
  FOOD_NOTES_MAX,
  foodFormFrom,
  hasDuplicateName,
  kcalConsistencyWarning,
  missingMacros,
  PORTION_LABEL_MAX,
  PORTIONS_MAX,
  setArchived,
  updateFood,
  validateFoodForm,
  type FoodForm,
} from "../../../domain/nutrition/food.ts";
import { foodUsage } from "../../../domain/nutrition/plan.ts";
import type { Food, FoodUnit } from "../../../domain/nutrition/types.ts";
import type { FieldErrors } from "../../../domain/shared/validation.ts";
import { BottomSheet, Button, ConfirmSheet, IconButton, NumberField, SegmentedControl, showToast, TextField } from "../../../ui/index.ts";
import { IconAdd, IconArchive, IconDelete, IconUnarchive } from "../../../ui/icons.ts";
import { deleteFood, newId, saveFood, useNutrition } from "../state.ts";

interface FoodEditorSheetProps {
  open: boolean;
  /** null = novo alimento. */
  food: Food | null;
  initialName?: string;
  /** Valores iniciais de um alimento novo (ex.: cópia de um item do catálogo). */
  template?: FoodForm;
  onClose: () => void;
  onSaved?: (food: Food) => void;
}

const UNIT_OPTIONS = [
  { value: "g" as FoodUnit, label: "Gramas" },
  { value: "ml" as FoodUnit, label: "Mililitros" },
  { value: "un" as FoodUnit, label: "Unidade" },
] as const;

export function FoodEditorSheet({ open, food, initialName = "", template, onClose, onSaved }: FoodEditorSheetProps) {
  const services = useServices();
  const { foods, plan, diets } = useNutrition();
  const [form, setForm] = useState<FoodForm>(emptyFoodForm());
  const [errors, setErrors] = useState<FieldErrors>({});
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm(food ? foodFormFrom(food) : template ? { ...template, portions: template.portions.map((p) => ({ ...p })) } : emptyFoodForm(initialName));
    setErrors({});
  }, [open, food?.id]);

  const set = (patch: Partial<FoodForm>) => {
    setForm((f) => ({ ...f, ...patch }));
    setErrors((e) => {
      const next = { ...e };
      for (const k of Object.keys(patch)) delete next[k];
      return next;
    });
  };

  const check = validateFoodForm(form);
  const warning = check.ok ? kcalConsistencyWarning(check.value.per) : null;
  const duplicate = form.name.trim() !== "" && hasDuplicateName(foods, form.name, food?.id);
  const usage = food ? foodUsage(plan, diets, food.id) : [];
  const inPlan = usage.length > 0;
  const missing = check.ok ? missingMacros(check.value.per) : [];

  async function onSave() {
    const result = validateFoodForm(form);
    if (!result.ok) return setErrors(result.errors);
    setSaving(true);
    try {
      const saved = food ? updateFood(food, result.value, new Date()) : createFood(result.value, newId(), new Date());
      await saveFood(services, saved);
      showToast({ tone: "success", message: food ? "Alimento atualizado." : "Alimento cadastrado." });
      onSaved?.(saved);
      onClose();
    } catch {
      showToast({ tone: "error", message: "Não foi possível salvar o alimento. Tente de novo." });
    } finally {
      setSaving(false);
    }
  }

  async function onToggleArchive() {
    if (!food) return;
    try {
      await saveFood(services, setArchived(food, !food.archived, new Date()));
      showToast({ tone: "success", message: food.archived ? "Alimento restaurado." : "Alimento arquivado." });
      onClose();
    } catch {
      showToast({ tone: "error", message: "Não foi possível alterar o alimento." });
    }
  }

  async function onDelete() {
    if (!food || deleting) return;
    setDeleting(true);
    try {
      await deleteFood(services, food.id);
      showToast({ tone: "success", message: "Alimento excluído." });
      setConfirmDelete(false);
      onClose();
    } catch (e) {
      setConfirmDelete(false);
      showToast({ tone: "error", message: e instanceof FoodInUseError ? "Este alimento está em uma dieta. Tire-o de lá ou arquive." : "Não foi possível excluir o alimento." });
    } finally {
      setDeleting(false);
    }
  }

  const unit = form.unit;
  return (
    <>
      <BottomSheet
        open={open && !confirmDelete}
        onClose={onClose}
        dismissible={!saving}
        title={food ? "Editar alimento" : "Novo alimento"}
        description="Valores da porção de referência, como no rótulo. Calorias são obrigatórias; deixe em branco o que não souber."
        actions={
          <>
            <Button variant="primary" loading={saving} onClick={onSave}>
              {food ? "Salvar alimento" : "Cadastrar alimento"}
            </Button>
            <Button onClick={onClose} disabled={saving}>
              Cancelar
            </Button>
          </>
        }
      >
        <div className="food-form">
          <TextField
            label="Nome"
            value={form.name}
            onChange={(v) => set({ name: v })}
            maxLength={FOOD_NAME_MAX}
            error={errors.name}
            hint={duplicate ? "Já existe um alimento com esse nome." : undefined}
          />
          <SegmentedControl legend="Medido em" name="food-unit" value={unit} options={UNIT_OPTIONS} onChange={(v) => set({ unit: v })} />
          <NumberField label="Porção de referência" value={form.referenceAmount} suffix={unit} onChange={(v) => set({ referenceAmount: v })} error={errors.referenceAmount} hint="Ex.: 100 g, 200 ml ou 1 unidade." />
          <div className="food-form__grid">
            <NumberField label="Calorias" value={form.kcal} suffix="kcal" onChange={(v) => set({ kcal: v })} error={errors.kcal} />
            <NumberField label="Proteínas (opcional)" value={form.protein} suffix="g" onChange={(v) => set({ protein: v })} error={errors.protein} />
            <NumberField label="Carboidratos (opcional)" value={form.carbs} suffix="g" onChange={(v) => set({ carbs: v })} error={errors.carbs} />
            <NumberField label="Gorduras (opcional)" value={form.fat} suffix="g" onChange={(v) => set({ fat: v })} error={errors.fat} />
          </div>
          {missing.length > 0 ? <p className="food-form__note">Não informado: {missing.join(", ")}. Os totais vão indicar que falta esse dado.</p> : null}
          {warning ? <p className="food-form__warning">{warning}</p> : null}
          {unit !== "un" ? (
            <fieldset className="portions-form">
              <legend className="field__label">Medidas (opcional)</legend>
              <p className="field__hint">Ex.: fatia = 25 {unit}, pote = 170 {unit}. Assim você registra "2 fatias" sem calcular.</p>
              {form.portions.map((p) => (
                <div key={p.id} className="portions-form__row">
                  <TextField label="Medida" value={p.label} maxLength={PORTION_LABEL_MAX} onChange={(v) => set({ portions: form.portions.map((x) => (x.id === p.id ? { ...x, label: v } : x)) })} />
                  <NumberField label={`Quanto pesa (${unit})`} value={p.amount} suffix={unit} onChange={(v) => set({ portions: form.portions.map((x) => (x.id === p.id ? { ...x, amount: v } : x)) })} />
                  <IconButton label={`Remover a medida ${p.label || "sem nome"}`} icon={<IconDelete />} onClick={() => set({ portions: form.portions.filter((x) => x.id !== p.id) })} />
                  {errors[`portion-${p.id}`] ? (
                    <p className="field__error portions-form__error" role="alert">
                      {errors[`portion-${p.id}`]}
                    </p>
                  ) : null}
                </div>
              ))}
              {form.portions.length < PORTIONS_MAX ? (
                <Button size="sm" icon={<IconAdd />} onClick={() => set({ portions: [...form.portions, { id: newId(), label: "", amount: "" }] })}>
                  Adicionar medida
                </Button>
              ) : null}
            </fieldset>
          ) : null}
          <TextField label="Observações (opcional)" value={form.notes} onChange={(v) => set({ notes: v })} maxLength={FOOD_NOTES_MAX} error={errors.notes} />
          {food ? (
            <div className="food-form__manage">
              <Button variant="quiet" icon={food.archived ? <IconUnarchive /> : <IconArchive />} onClick={onToggleArchive}>
                {food.archived ? "Restaurar alimento" : "Arquivar alimento"}
              </Button>
              {inPlan ? (
                <p className="food-form__note">Usado em {usage.join(", ")}. Para excluir, tire-o dessas refeições; ou arquive para escondê-lo da busca.</p>
              ) : (
                <Button variant="quiet" icon={<IconDelete />} onClick={() => setConfirmDelete(true)}>
                  Excluir alimento
                </Button>
              )}
            </div>
          ) : null}
        </div>
      </BottomSheet>
      <ConfirmSheet
        open={open && confirmDelete}
        title={`Excluir "${food?.name ?? ""}"?`}
        description="Registros já feitos com este alimento continuam no histórico."
        confirmLabel="Excluir alimento"
        busy={deleting}
        onConfirm={() => void onDelete()}
        onCancel={() => setConfirmDelete(false)}
      />
    </>
  );
}
