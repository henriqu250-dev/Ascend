import { useEffect, useState } from "react";
import { useServices } from "../../../app/services.ts";
import type { FoodEntry } from "../../../domain/nutrition/entries.ts";
import { emptyFoodForm, emptyPrefs, PORTION_LABEL_MAX, PORTIONS_MAX, validatePortions, type PortionForm } from "../../../domain/nutrition/food.ts";
import { formatAmount, formatKcal, formatMacroValue, toInputText } from "../../../domain/nutrition/numbers.ts";
import type { FieldErrors } from "../../../domain/shared/validation.ts";
import { BottomSheet, Button, IconButton, NumberField, showToast, TextField } from "../../../ui/index.ts";
import { IconAdd, IconDelete, IconDuplicate } from "../../../ui/icons.ts";
import { newId, saveFoodPrefs, useNutrition } from "../state.ts";
import { FoodEditorSheet } from "./FoodEditorSheet.tsx";

interface CatalogFoodSheetProps {
  entry: FoodEntry | null;
  onClose: () => void;
}

/** Detalhes de um alimento do catálogo: valores, fonte, medidas documentadas e medidas pessoais. */
export function CatalogFoodSheet({ entry, onClose }: CatalogFoodSheetProps) {
  const services = useServices();
  const { foodPrefs } = useNutrition();
  const [mine, setMine] = useState<PortionForm[]>([]);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [saving, setSaving] = useState(false);
  const [copying, setCopying] = useState(false);

  const prefs = entry ? foodPrefs.find((p) => p.foodId === entry.id) : undefined;
  useEffect(() => {
    if (!entry) return;
    setMine((prefs?.portions ?? []).map((p) => ({ id: p.id, label: p.label, amount: toInputText(p.amount) })));
    setErrors({});
  }, [entry?.id]);

  const documented = entry?.portions.filter((p) => p.origin === "catalog") ?? [];
  const changed = JSON.stringify(mine.map((p) => [p.label, p.amount])) !== JSON.stringify((prefs?.portions ?? []).map((p) => [p.label, toInputText(p.amount)]));

  async function onSave() {
    if (!entry) return;
    const errs: FieldErrors = {};
    const portions = validatePortions(mine, errs);
    if (Object.keys(errs).length) return setErrors(errs);
    setSaving(true);
    try {
      await saveFoodPrefs(services, { ...(prefs ?? emptyPrefs(entry.id)), portions });
      showToast({ tone: "success", message: "Medidas salvas." });
      onClose();
    } catch {
      showToast({ tone: "error", message: "Não foi possível salvar as medidas." });
    } finally {
      setSaving(false);
    }
  }

  const template = entry
    ? {
        ...emptyFoodForm(entry.name.slice(0, 60)),
        kcal: toInputText(entry.per.kcal),
        protein: entry.per.protein === null ? "" : toInputText(entry.per.protein),
        carbs: entry.per.carbs === null ? "" : toInputText(entry.per.carbs),
        fat: entry.per.fat === null ? "" : toInputText(entry.per.fat),
        portions: entry.portions.map((p) => ({ id: newId(), label: p.label.slice(0, PORTION_LABEL_MAX), amount: toInputText(p.amount) })).slice(0, PORTIONS_MAX),
        notes: entry.sourceLabel ? `Baseado em ${entry.sourceLabel}.`.slice(0, 200) : "",
      }
    : undefined;

  return (
    <>
      <BottomSheet
        open={entry !== null && !copying}
        onClose={onClose}
        dismissible={!saving}
        title={entry?.name ?? ""}
        description={entry ? `${entry.group ?? ""}. ${entry.sourceLabel ?? ""}.` : undefined}
        actions={
          <>
            {changed ? (
              <Button variant="primary" loading={saving} onClick={() => void onSave()}>
                Salvar medidas
              </Button>
            ) : null}
            <Button onClick={onClose} disabled={saving}>
              {changed ? "Cancelar" : "Fechar"}
            </Button>
          </>
        }
      >
        {entry ? (
          <div className="catalog-food">
            <dl className="values-grid">
              <div>
                <dt>Energia</dt>
                <dd className="num">{formatKcal(entry.per.kcal)} kcal</dd>
              </div>
              <div>
                <dt>Proteínas</dt>
                <dd className="num">{formatMacroValue(entry.per.protein)}</dd>
              </div>
              <div>
                <dt>Carboidratos</dt>
                <dd className="num">{formatMacroValue(entry.per.carbs)}</dd>
              </div>
              <div>
                <dt>Gorduras</dt>
                <dd className="num">{formatMacroValue(entry.per.fat)}</dd>
              </div>
            </dl>
            <p className="section-note">Valores por {formatAmount(entry.referenceAmount, entry.unit)} de parte comestível. São estimativas de tabela; a preparação e a marca mudam os números.</p>
            {documented.length > 0 ? (
              <div>
                <h3 className="meal-form__subtitle">Medidas caseiras</h3>
                <ul className="portion-list">
                  {documented.map((p) => (
                    <li key={p.id}>
                      <span>
                        {p.label}: {formatAmount(p.amount, entry.unit)}
                      </span>
                      <span className="portion-list__source">
                        {p.source}
                        {p.note ? `. ${p.note}` : ""}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <p className="section-note">Sem medida caseira documentada para este alimento: use gramas ou crie uma medida sua abaixo.</p>
            )}
            <fieldset className="portions-form">
              <legend className="field__label">Suas medidas</legend>
              <p className="field__hint">Ex.: "minha concha" = 120 g. Só valem para você e aparecem na hora de adicionar.</p>
              {mine.map((p) => (
                <div key={p.id} className="portions-form__row">
                  <TextField label="Medida" value={p.label} maxLength={PORTION_LABEL_MAX} onChange={(v) => setMine(mine.map((x) => (x.id === p.id ? { ...x, label: v } : x)))} />
                  <NumberField label="Quanto pesa (g)" value={p.amount} suffix="g" onChange={(v) => setMine(mine.map((x) => (x.id === p.id ? { ...x, amount: v } : x)))} />
                  <IconButton label={`Remover a medida ${p.label || "sem nome"}`} icon={<IconDelete />} onClick={() => setMine(mine.filter((x) => x.id !== p.id))} />
                  {errors[`portion-${p.id}`] ? (
                    <p className="field__error portions-form__error" role="alert">
                      {errors[`portion-${p.id}`]}
                    </p>
                  ) : null}
                </div>
              ))}
              {mine.length < PORTIONS_MAX ? (
                <Button size="sm" icon={<IconAdd />} onClick={() => setMine([...mine, { id: newId(), label: "", amount: "" }])}>
                  Adicionar medida
                </Button>
              ) : null}
            </fieldset>
            <Button variant="quiet" icon={<IconDuplicate />} onClick={() => setCopying(true)}>
              Criar uma versão minha deste alimento
            </Button>
          </div>
        ) : null}
      </BottomSheet>
      <FoodEditorSheet
        open={entry !== null && copying}
        food={null}
        template={template}
        onClose={() => setCopying(false)}
        onSaved={() => {
          setCopying(false);
          onClose();
        }}
      />
    </>
  );
}
