// Ajustes do Treino: passo dos botões − e + e padrões ao adicionar exercício numa ficha.
import { useEffect, useState, type FormEvent } from "react";
import { useServices } from "../../app/services.ts";
import type { FieldErrors } from "../../domain/shared/validation.ts";
import { loadInputText, parseLoadStep } from "../../domain/training/loads.ts";
import { LIMITS, LOAD_STEP_PRESETS } from "../../domain/training/types.ts";
import { Button, NumberField, SegmentedControl, Section, showToast } from "../../ui/index.ts";
import { savePrefs, useTraining } from "../training/state.ts";

type StepMode = "0.5" | "1" | "2.5" | "outro";

const int = (v: string, min: number, max: number): number | null => {
  const t = v.trim();
  if (!/^\d+$/.test(t)) return null;
  const n = Number(t);
  return n >= min && n <= max ? n : null;
};

export function TrainingPrefsSection() {
  const services = useServices();
  const { prefs, loaded } = useTraining();
  const [mode, setMode] = useState<StepMode>("1");
  const [custom, setCustom] = useState("");
  const [sets, setSets] = useState("");
  const [reps, setReps] = useState("");
  const [rest, setRest] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const preset = (LOAD_STEP_PRESETS as readonly number[]).includes(prefs.loadStep);
    setMode(preset ? (String(prefs.loadStep) as StepMode) : "outro");
    setCustom(preset ? "" : loadInputText(prefs.loadStep));
    setSets(String(prefs.defaults.sets));
    setReps(String(prefs.defaults.reps));
    setRest(String(prefs.defaults.restSec));
    setErrors({});
  }, [prefs.updatedAt, loaded]);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const e: FieldErrors = {};
    let loadStep = Number(mode);
    if (mode === "outro") {
      const r = parseLoadStep(custom);
      if (r.ok) loadStep = r.value;
      else e.loadStep = r.error;
    }
    const s = int(sets, LIMITS.setsMin, LIMITS.setsMax);
    const r = int(reps, 1, LIMITS.targetRepsMax);
    const d = int(rest, LIMITS.restPlanMin, LIMITS.restMax);
    if (s === null) e.sets = `De ${LIMITS.setsMin} a ${LIMITS.setsMax}.`;
    if (r === null) e.reps = `De 1 a ${LIMITS.targetRepsMax}.`;
    if (d === null) e.rest = `De ${LIMITS.restPlanMin} a ${LIMITS.restMax} segundos (mínimo de 2 min).`;
    setErrors(e);
    if (Object.keys(e).length > 0 || s === null || r === null || d === null) return;
    setSaving(true);
    try {
      await savePrefs(services, { ...prefs, loadStep, defaults: { sets: s, reps: r, restSec: d }, updatedAt: new Date().toISOString() });
      showToast({ tone: "success", message: "Preferências do treino salvas." });
    } catch {
      showToast({ tone: "error", message: "Não foi possível salvar as preferências do treino." });
    } finally {
      setSaving(false);
    }
  }

  return (
    <Section title="Treino" description="Valores usados ao montar fichas e registrar séries.">
      <form className="settings__form" onSubmit={(ev) => void onSubmit(ev)} noValidate>
        <SegmentedControl
          legend="Passo dos botões − e +"
          name="training-step"
          value={mode}
          options={[
            { value: "0.5" as StepMode, label: "0,5 kg" },
            { value: "1" as StepMode, label: "1 kg" },
            { value: "2.5" as StepMode, label: "2,5 kg" },
            { value: "outro" as StepMode, label: "Outro" },
          ]}
          onChange={setMode}
          hint="Só muda quanto cada toque soma ou subtrai na carga. O ASCEND não sugere aumento de carga. Cada exercício da ficha pode ter um passo próprio."
        />
        {mode === "outro" ? <NumberField label="Passo personalizado" value={custom} onChange={setCustom} suffix="kg" hint="De 0,1 a 50 kg, até 2 casas." error={errors.loadStep} /> : null}
        <fieldset className="field">
          <legend className="field__label">Ao adicionar um exercício novo numa ficha</legend>
          <div className="settings__trio">
            <NumberField label="Séries" value={sets} onChange={setSets} error={errors.sets} />
            <NumberField label="Repetições" value={reps} onChange={setReps} error={errors.reps} />
            <NumberField label="Descanso" value={rest} onChange={setRest} suffix="s" error={errors.rest} />
          </div>
          <p className="field__hint">Se o exercício já foi usado, ele entra com a última configuração que você deu a ele.</p>
        </fieldset>
        <div>
          <Button type="submit" variant="primary" loading={saving}>
            Salvar preferências do treino
          </Button>
        </div>
      </form>
    </Section>
  );
}
