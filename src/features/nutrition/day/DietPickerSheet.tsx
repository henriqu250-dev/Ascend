import { useState } from "react";
import { useServices } from "../../../app/services.ts";
import { formatDayLong, type DayKey } from "../../../domain/time/dates.ts";
import { BottomSheet, Button, cx, showToast } from "../../../ui/index.ts";
import { IconCheck } from "../../../ui/icons.ts";
import { activeDietId, setDayDiet, useNutrition } from "../state.ts";

interface DietPickerSheetProps {
  open: boolean;
  dayKey: DayKey;
  onClose: () => void;
}

/** Qual dieta seguir num dia: a ativa (padrão) ou outra só para essa data. */
export function DietPickerSheet({ open, dayKey, onClose }: DietPickerSheetProps) {
  const services = useServices();
  const state = useNutrition();
  const [saving, setSaving] = useState(false);
  const active = activeDietId(state);
  const chosen = state.days.get(dayKey)?.dietId ?? null;
  const activeName = state.diets.find((d) => d.id === active)?.name ?? null;
  const others = [...state.diets].sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));

  async function choose(dietId: string | null) {
    if (dietId === chosen) return onClose();
    setSaving(true);
    try {
      await setDayDiet(services, dayKey, dietId);
      showToast({ tone: "success", message: dietId ? "Dieta escolhida para este dia." : "Este dia volta a seguir a dieta ativa." });
      onClose();
    } catch {
      showToast({ tone: "error", message: "Não foi possível trocar a dieta." });
    } finally {
      setSaving(false);
    }
  }

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      dismissible={!saving}
      title="Dieta deste dia"
      description={`${formatDayLong(dayKey)}. Refeições já marcadas continuam registradas.`}
      actions={
        <Button onClick={onClose} disabled={saving}>
          Cancelar
        </Button>
      }
    >
      <ul className="option-list" aria-label="Dietas">
        <li>
          <button type="button" className={cx("option-list__item", chosen === null && "is-selected")} aria-current={chosen === null ? "true" : undefined} disabled={saving} onClick={() => void choose(null)}>
            <span className="option-list__text">
              <span className="option-list__title">Seguir a dieta ativa</span>
              <span className="option-list__detail">{activeName ?? "Nenhuma dieta ativa"}</span>
            </span>
            {chosen === null ? <IconCheck aria-hidden="true" /> : null}
          </button>
        </li>
        {others.map((d) => (
          <li key={d.id}>
            <button type="button" className={cx("option-list__item", chosen === d.id && "is-selected")} aria-current={chosen === d.id ? "true" : undefined} disabled={saving} onClick={() => void choose(d.id)}>
              <span className="option-list__text">
                <span className="option-list__title">{d.name}</span>
                <span className="option-list__detail">{d.id === active ? "Dieta ativa" : "Só neste dia"}</span>
              </span>
              {chosen === d.id ? <IconCheck aria-hidden="true" /> : null}
            </button>
          </li>
        ))}
      </ul>
    </BottomSheet>
  );
}
