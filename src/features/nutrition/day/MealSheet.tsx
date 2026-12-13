import { useEffect, useState } from "react";
import { useServices } from "../../../app/services.ts";
import { applyMealEdit, deleteExtraMeal, restorePlanned, type MealView } from "../../../domain/nutrition/day.ts";
import { editableFromDayItem, editableTotal, parseEditableItems, type EditableItem } from "../../../domain/nutrition/items.ts";
import { formatKcal, formatMacros } from "../../../domain/nutrition/numbers.ts";
import { applyMealOption, currentOptionKey, findSlot, mealOptionChoices, swapChoices } from "../../../domain/nutrition/swaps.ts";
import type { MealStatus } from "../../../domain/nutrition/types.ts";
import type { DayKey } from "../../../domain/time/dates.ts";
import { BottomSheet, Button, ChoiceGrid, ConfirmSheet, cx, showToast } from "../../../ui/index.ts";
import { IconCheck, IconDelete, IconUndo } from "../../../ui/icons.ts";
import { ItemsEditor } from "../shared/ItemsEditor.tsx";
import { STATUS_CHOICES } from "../shared/labels.tsx";
import { applyDayChange, newId, useEntries, useNutrition } from "../state.ts";

interface MealSheetProps {
  meal: MealView | null;
  dayKey: DayKey;
  editable: boolean;
  closed: boolean;
  onClose: () => void;
}

/**
 * Detalhes de uma refeição do dia: estado e o que foi de fato comido (só neste dia).
 * Com trocas na dieta, tocar no alimento troca por uma opção; "Opção da refeição" troca tudo; "Feito" marca como consumida.
 */
export function MealSheet({ meal, dayKey, editable, closed, onClose }: MealSheetProps) {
  const services = useServices();
  const { plan } = useNutrition();
  const entries = useEntries();
  const planMeal = meal?.planMealId ? (plan.find((m) => m.id === meal.planMealId) ?? null) : null;
  const [status, setStatus] = useState<MealStatus>("pendente");
  const [items, setItems] = useState<EditableItem[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!meal) return;
    setStatus(meal.status);
    setItems(meal.items.map(editableFromDayItem));
    setErrors({});
  }, [meal?.key, meal?.record?.updatedAt]);

  const ctx = () => ({ dayKey, closed, now: new Date(), newId });

  async function run(change: Parameters<typeof applyDayChange>[1], message: string) {
    setSaving(true);
    try {
      await applyDayChange(services, change);
      showToast({ tone: "success", message });
      onClose();
    } catch {
      showToast({ tone: "error", message: "Não foi possível salvar. Tente de novo." });
    } finally {
      setSaving(false);
    }
  }

  function onSave(done = false) {
    if (!meal) return;
    const parsed = parseEditableItems(items);
    if (!parsed.ok) return setErrors(parsed.errors);
    void run(applyMealEdit(meal, { status: done ? "consumida" : status, items: parsed.items }, ctx()), done ? `Feito: ${meal.name}.` : "Refeição atualizada.");
  }

  // Trocas e opções vêm da dieta; alimentos acrescentados no dia (sem origem) não têm trocas.
  const optionChoices = editable ? mealOptionChoices(planMeal, entries) : [];
  const currentOption = currentOptionKey(items, planMeal);
  const swapsFor = (item: EditableItem) => swapChoices(planMeal, item.slot, entries);
  const tagsFor = (item: EditableItem): string[] => {
    const found = planMeal && item.slot ? findSlot(planMeal, item.slot) : null;
    if (!found) return [];
    if (item.foodId !== found.item.foodId) return [`troca de ${entries.get(found.item.foodId)?.name ?? "alimento da dieta"}`];
    return found.item.review ? ["a conferir"] : [];
  };
  const pending = editable && status === "pendente";

  const eaten = editableTotal(items.filter((i) => i.eaten));
  const planned = meal?.plannedTotals;

  return (
    <>
      <BottomSheet
        open={meal !== null && !confirmDelete}
        onClose={onClose}
        dismissible={!saving}
        title={meal?.name ?? ""}
        description={meal ? `${meal.time}, ${meal.extra ? "refeição extra" : "da dieta"}${editable ? "" : ". Prévia: registros ficam disponíveis no dia."}` : undefined}
        actions={
          editable ? (
            <>
              {pending ? (
                <Button variant="primary" loading={saving} onClick={() => onSave(true)}>
                  Feito
                </Button>
              ) : null}
              <Button variant={pending ? "secondary" : "primary"} loading={saving && !pending} disabled={saving && pending} onClick={() => onSave()}>
                Salvar refeição
              </Button>
              <Button onClick={onClose} disabled={saving}>
                Cancelar
              </Button>
            </>
          ) : (
            <Button onClick={onClose}>Fechar</Button>
          )
        }
      >
        {meal ? (
          <div className="meal-sheet">
            <ChoiceGrid legend="Estado" name="meal-status" value={status} choices={STATUS_CHOICES} onChange={setStatus} disabled={!editable} />
            {optionChoices.length > 0 ? (
              <div>
                <h3 className="meal-form__subtitle">Opção da refeição</h3>
                <ul className="option-list" aria-label="Opção da refeição">
                  {optionChoices.map((o) => (
                    <li key={o.key}>
                      <button
                        type="button"
                        className={cx("option-list__item", o.key === currentOption && "is-selected")}
                        aria-current={o.key === currentOption ? "true" : undefined}
                        onClick={() => setItems(applyMealOption(o, newId))}
                      >
                        <span className="option-list__text">
                          <span className="option-list__title">{o.name}</span>
                          <span className="option-list__detail num">
                            {o.items.map((i) => i.name).join(" + ")}. ≈ {formatKcal(o.totals.kcal)} kcal
                          </span>
                        </span>
                        {o.key === currentOption ? <IconCheck aria-hidden="true" /> : null}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            <div>
              <h3 className="meal-form__subtitle">{status === "consumida" ? "Marque o que você comeu" : "Alimentos"}</h3>
              <ItemsEditor items={items} onChange={setItems} errors={errors} showEaten={status === "consumida"} disabled={!editable} swapsFor={swapsFor} tagsFor={tagsFor} />
            </div>
            <dl className="meal-sheet__totals">
              <div>
                <dt>Planejado</dt>
                <dd className="num">{planned && !meal.extra && status !== "ignorada" ? `≈ ${formatKcal(planned.kcal)} kcal` : "—"}</dd>
                {planned && !meal.extra && status !== "ignorada" ? <dd className="meal-sheet__macros num">{formatMacros(planned)}</dd> : null}
              </div>
              <div>
                <dt>Consumido</dt>
                <dd className="num">{status === "consumida" ? `≈ ${formatKcal(eaten.kcal)} kcal` : "—"}</dd>
                {status === "consumida" ? <dd className="meal-sheet__macros num">{formatMacros(eaten)}</dd> : null}
              </div>
            </dl>
            {editable && meal.customized && !meal.extra ? (
              <Button variant="quiet" icon={<IconUndo />} onClick={() => void run(restorePlanned(meal, ctx(), planMeal), "Refeição voltou ao plano.")}>
                Voltar ao plano
              </Button>
            ) : null}
            {editable && meal.extra ? (
              <Button variant="quiet" icon={<IconDelete />} onClick={() => setConfirmDelete(true)}>
                Excluir refeição extra
              </Button>
            ) : null}
          </div>
        ) : null}
      </BottomSheet>
      <ConfirmSheet
        open={meal !== null && confirmDelete}
        title={`Excluir "${meal?.name ?? ""}"?`}
        description="A refeição extra sai só deste dia."
        confirmLabel="Excluir refeição"
        busy={saving}
        onConfirm={() => {
          if (!meal) return;
          // A confirmação fica aberta (ocupada) até gravar; depois as duas folhas fecham juntas.
          void run(deleteExtraMeal(meal), "Refeição excluída.").then(() => setConfirmDelete(false));
        }}
        onCancel={() => setConfirmDelete(false)}
      />
    </>
  );
}
