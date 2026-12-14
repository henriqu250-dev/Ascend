// Configuração de um exercício no dia da ficha: séries, meta, descanso, método, passo de carga e observações.
import { useEffect, useState, type FormEvent } from "react";
import type { FieldErrors } from "../../../domain/shared/validation.ts";
import { formatLoad, loadInputText, parseLoad, parseLoadStep } from "../../../domain/training/loads.ts";
import { uniformSets, validateConfig } from "../../../domain/training/program.ts";
import { LIMITS, LOAD_STEP_PRESETS, TECHNIQUES, TECHNIQUE_LABELS, type ExerciseConfig, type Measure, type PlannedSet, type ProgramExercise, type Target, type Technique } from "../../../domain/training/types.ts";
import { BottomSheet, Button, Chip, ConfirmSheet, NumberField, SegmentedControl, Stepper, TextField } from "../../../ui/index.ts";
import { IconDelete, IconHelp, IconSwap } from "../../../ui/icons.ts";

const TECHNIQUE_HINT: Record<Technique, string> = {
  normal: "Cada série registra o que a forma de registro pede.",
  unilateral: "Cada série registra o lado esquerdo e o direito; a meta vale por lado.",
  isometria: "Cada série registra segundos; carga extra é opcional.",
  "drop-set": "Aparece no treino como lembrete; a série é registrada normalmente, com observação se quiser.",
  "rest-pause": "Aparece no treino como lembrete; a série é registrada normalmente, com observação se quiser.",
  "bi-set": "Feito em par com o exercício seguinte do dia. No treino aparece o par; não há alternância automática.",
};

// Descanso mínimo de 2 min (docs/treino-descanso.md).
const REST_PRESETS = [120, 150, 180, 240];

export const MEASURE_OPTIONS = [
  { value: "carga-reps" as Measure, label: "Carga" },
  { value: "reps" as Measure, label: "Só reps" },
  { value: "tempo" as Measure, label: "Tempo" },
];
export const MEASURE_HINT: Record<Measure, string> = {
  "carga-reps": "Cada série registra carga e repetições.",
  reps: "Cada série registra repetições; carga extra é opcional (ex.: barra fixa com colete).",
  tempo: "Cada série registra segundos (ex.: prancha); carga extra é opcional.",
};

type TargetMode = "fixa" | "faixa" | "sem";
type StepMode = "padrao" | "0.5" | "1" | "2.5" | "outro";
interface SetDraft {
  warmup: boolean;
  min: string;
  max: string;
  load: string;
}

interface Draft {
  measure: Measure;
  technique: Technique;
  count: number;
  targetMode: TargetMode;
  min: string;
  max: string;
  rest: string;
  stepMode: StepMode;
  stepText: string;
  load: string;
  notes: string;
  perSet: boolean;
  sets: SetDraft[];
}

const text = (n: number | null | undefined) => (n === null || n === undefined ? "" : String(n));

function draftOf(config: ExerciseConfig): Draft {
  const work = config.sets.filter((s) => !s.warmup);
  const first = work[0] ?? config.sets[0];
  const uniform = config.sets.every((s) => !s.warmup && JSON.stringify(s.target) === JSON.stringify(first?.target ?? null) && s.load === (first?.load ?? null));
  const t = first?.target ?? null;
  const step = config.loadStep;
  const preset = step === null ? "padrao" : (LOAD_STEP_PRESETS as readonly number[]).includes(step) ? (String(step) as StepMode) : "outro";
  return {
    measure: config.measure,
    technique: config.technique,
    count: config.sets.length,
    targetMode: t === null ? "sem" : t.min === t.max ? "fixa" : "faixa",
    min: text(t?.min),
    max: text(t?.max),
    rest: String(config.restSec),
    stepMode: preset,
    stepText: preset === "outro" && step !== null ? loadInputText(step) : "",
    load: loadInputText(first?.load ?? null),
    notes: config.notes,
    perSet: !uniform,
    sets: config.sets.map((s) => ({ warmup: s.warmup, min: text(s.target?.min), max: text(s.target?.max), load: loadInputText(s.load) })),
  };
}

function parseIntText(v: string): number | null {
  const t = v.trim();
  return /^\d+$/.test(t) ? Number(t) : null;
}

/** Monta a configuração a partir do formulário; devolve erros de campo quando algo não se lê. */
function buildConfig(d: Draft): { config: ExerciseConfig } | { errors: FieldErrors } {
  const errors: FieldErrors = {};
  const restSec = parseIntText(d.rest);
  if (restSec === null) errors.restSec = "Informe o descanso em segundos (mínimo de 120, ou seja, 2 min).";
  let loadStep: number | null = null;
  if (d.stepMode === "outro") {
    const r = parseLoadStep(d.stepText);
    if (r.ok) loadStep = r.value;
    else errors.loadStep = r.error;
  } else if (d.stepMode !== "padrao") loadStep = Number(d.stepMode);

  const targetOf = (mode: TargetMode, minText: string, maxText: string, key: string): Target | null => {
    if (mode === "sem") return null;
    const min = parseIntText(minText);
    const max = mode === "fixa" ? min : parseIntText(maxText);
    if (min === null || max === null) {
      errors[key] = "Informe a meta em números inteiros.";
      return null;
    }
    return { min, max };
  };
  const loadOf = (value: string, key: string): number | null => {
    const r = parseLoad(value);
    if (r.ok) return r.value;
    errors[key] = r.error;
    return null;
  };

  let sets: PlannedSet[];
  if (d.perSet) {
    sets = d.sets.map((s, i) => ({
      warmup: s.warmup,
      technique: null,
      target: s.min.trim() === "" && s.max.trim() === "" ? null : targetOf("faixa", s.min, s.max.trim() === "" ? s.min : s.max, `sets.${i}.target`),
      load: loadOf(s.load, `sets.${i}.load`),
    }));
  } else {
    const target = targetOf(d.targetMode, d.min, d.max, "target");
    sets = uniformSets(d.count, target, loadOf(d.load, "load"));
  }
  if (Object.keys(errors).length > 0) return { errors };
  const config: ExerciseConfig = { measure: d.measure, technique: d.technique, restSec: restSec as number, notes: d.notes.trim(), loadStep, sets };
  const v = validateConfig(config);
  if (!v.ok) {
    // Erros por série no modo uniforme aparecem no campo da meta ou da carga.
    const mapped: FieldErrors = {};
    for (const [k, msg] of Object.entries(v.errors)) {
      const key = !d.perSet && k.startsWith("sets.") ? (k.endsWith(".load") ? "load" : "target") : k;
      mapped[key] ??= msg;
    }
    return { errors: mapped };
  }
  return { config: v.value };
}

interface Props {
  open: boolean;
  item: ProgramExercise | null;
  name: string;
  /** Passo das preferências (para mostrar no "Padrão"). */
  defaultStep: number;
  onClose: () => void;
  onSave: (config: ExerciseConfig) => Promise<void>;
  onRemove: () => Promise<void>;
  onHelp: () => void;
  /** Trocar o exercício mantendo a configuração. */
  onReplace?: () => void;
}

export function ExerciseConfigSheet({ open, item, name, defaultStep, onClose, onSave, onRemove, onHelp, onReplace }: Props) {
  const [d, setD] = useState<Draft | null>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);

  useEffect(() => {
    if (open && item) {
      setD(draftOf(item));
      setErrors({});
    }
  }, [open, item?.id]);

  const up = (p: Partial<Draft>) => setD((x) => (x ? { ...x, ...p } : x));
  const unit = d?.measure === "tempo" ? "segundos" : "repetições";
  const targetMax = d?.measure === "tempo" ? LIMITS.targetSecondsMax : LIMITS.targetRepsMax;

  async function submit(event?: FormEvent) {
    event?.preventDefault();
    if (!d) return;
    const r = buildConfig(d);
    if ("errors" in r) {
      setErrors(r.errors);
      return;
    }
    setBusy(true);
    try {
      await onSave(r.config);
    } finally {
      setBusy(false);
    }
  }

  function setCount(count: number) {
    if (!d) return;
    const sets = [...d.sets];
    while (sets.length < count) sets.push({ ...(sets[sets.length - 1] ?? { warmup: false, min: d.min, max: d.max, load: d.load }), warmup: false });
    up({ count, sets: sets.slice(0, count) });
  }

  function setMeasure(measure: Measure) {
    if (!d) return;
    up({ measure, technique: measure !== "tempo" && d.technique === "isometria" ? "normal" : d.technique });
  }

  function setTechnique(technique: Technique) {
    up({ technique, ...(technique === "isometria" ? { measure: "tempo" as Measure } : {}) });
  }

  return (
    <BottomSheet
      open={open && item !== null}
      onClose={onClose}
      dismissible={!busy}
      title={name}
      actions={
        <>
          <Button variant="primary" type="submit" form="exercise-config-form" loading={busy}>
            Salvar
          </Button>
          <Button onClick={onClose} disabled={busy}>
            Cancelar
          </Button>
        </>
      }
    >
      {d ? (
        <form id="exercise-config-form" className="config-form" onSubmit={(e) => void submit(e)} noValidate>
          <div className="config-form__top">
            <Button size="sm" variant="quiet" icon={<IconHelp />} onClick={onHelp}>
              Ver ajuda
            </Button>
            {onReplace ? (
              <Button size="sm" variant="quiet" icon={<IconSwap />} onClick={onReplace}>
                Trocar exercício
              </Button>
            ) : null}
            <Button size="sm" variant="quiet" icon={<IconDelete />} onClick={() => setConfirmRemove(true)}>
              Tirar do dia
            </Button>
          </div>

          <SegmentedControl
            legend="Registro"
            name="config-measure"
            value={d.measure}
            options={MEASURE_OPTIONS}
            hint={MEASURE_HINT[d.measure]}
            onChange={setMeasure}
          />

          <fieldset className="field">
            <legend className="field__label">Método</legend>
            <div className="chips chips--flat">
              {TECHNIQUES.map((t) => (
                <Chip key={t} pressed={d.technique === t} onClick={() => setTechnique(t)}>
                  {TECHNIQUE_LABELS[t]}
                </Chip>
              ))}
            </div>
            <p className="field__hint">{TECHNIQUE_HINT[d.technique]}</p>
            {errors.technique ? (
              <p className="field__error" role="alert">
                {errors.technique}
              </p>
            ) : null}
          </fieldset>

          <Stepper label="Séries" value={d.count} min={LIMITS.setsMin} max={LIMITS.setsMax} onChange={setCount} format={(n) => `${n} ${n === 1 ? "série" : "séries"}`} />

          {!d.perSet ? (
            <>
              <SegmentedControl
                legend={`Meta de ${unit}`}
                name="config-target"
                value={d.targetMode}
                options={[
                  { value: "fixa" as TargetMode, label: "Fixa" },
                  { value: "faixa" as TargetMode, label: "Faixa" },
                  { value: "sem" as TargetMode, label: "Sem meta" },
                ]}
                onChange={(targetMode) => up({ targetMode, max: targetMode === "faixa" && d.max.trim() === "" ? d.min : d.max })}
              />
              {d.targetMode !== "sem" ? (
                <div className="config-form__pair">
                  <NumberField label={d.targetMode === "fixa" ? (d.measure === "tempo" ? "Segundos" : "Repetições") : "Mínimo"} value={d.min} onChange={(min) => up({ min })} hint={`De 1 a ${targetMax.toLocaleString("pt-BR")}.`} error={errors.target} />
                  {d.targetMode === "faixa" ? <NumberField label="Máximo" value={d.max} onChange={(max) => up({ max })} /> : null}
                </div>
              ) : null}
              <NumberField
                label={d.measure === "carga-reps" ? "Carga planejada (opcional)" : "Carga extra planejada (opcional)"}
                value={d.load}
                onChange={(load) => up({ load })}
                suffix="kg"
                hint="Só uma referência; no treino vale o que você registrar."
                error={errors.load}
              />
            </>
          ) : (
            <fieldset className="field sets-edit">
              <legend className="field__label">Séries uma a uma</legend>
              <div className="sets-edit__head" aria-hidden="true">
                <span />
                <span>{d.measure === "tempo" ? "Mín. (s)" : "Mín."}</span>
                <span>{d.measure === "tempo" ? "Máx. (s)" : "Máx."}</span>
                <span>Carga (kg)</span>
              </div>
              {d.sets.map((s, i) => (
                <div key={i} className="sets-edit__row">
                  <span className="sets-edit__n num">{i + 1}</span>
                  <label className="check-line sets-edit__warm">
                    <input type="checkbox" className="check" checked={s.warmup} onChange={(e) => up({ sets: d.sets.map((x, j) => (j === i ? { ...x, warmup: e.currentTarget.checked } : x)) })} />
                    Aquecimento
                  </label>
                  <NumberField label={`Meta mínima da série ${i + 1}`} hideLabel value={s.min} onChange={(min) => up({ sets: d.sets.map((x, j) => (j === i ? { ...x, min } : x)) })} error={errors[`sets.${i}.target`]} />
                  <NumberField label={`Meta máxima da série ${i + 1}`} hideLabel value={s.max} onChange={(max) => up({ sets: d.sets.map((x, j) => (j === i ? { ...x, max } : x)) })} />
                  <NumberField label={`Carga planejada da série ${i + 1}`} hideLabel value={s.load} onChange={(load) => up({ sets: d.sets.map((x, j) => (j === i ? { ...x, load } : x)) })} error={errors[`sets.${i}.load`]} />
                </div>
              ))}
              <p className="field__hint">{`Meta em ${unit}; deixe em branco para sem meta. Carga em kg, opcional.`}</p>
            </fieldset>
          )}
          <label className="check-line">
            <input
              type="checkbox"
              className="check"
              checked={d.perSet}
              onChange={(e) => {
                const perSet = e.currentTarget.checked;
                up(perSet ? { perSet, sets: d.sets.map((s) => ({ ...s, min: s.min || d.min, max: s.max || (d.targetMode === "fixa" ? d.min : d.max), load: s.load || d.load })) } : { perSet });
              }}
            />
            Ajustar séries uma a uma
          </label>

          <div className="field">
            <NumberField label="Descanso entre séries (segundos)" value={d.rest} onChange={(rest) => up({ rest })} error={errors.restSec} suffix="s" />
            <div className="chips chips--flat" role="group" aria-label="Atalhos de descanso">
              {REST_PRESETS.map((r) => (
                <Chip key={r} pressed={d.rest === String(r)} onClick={() => up({ rest: String(r) })}>
                  {r < 60 ? `${r} s` : r % 60 === 0 ? `${r / 60} min` : `${Math.floor(r / 60)} min ${r % 60} s`}
                </Chip>
              ))}
            </div>
          </div>

          <div className="field">
              <SegmentedControl
                legend="Passo dos botões − e +"
                name="config-step"
                value={d.stepMode}
                options={[
                  { value: "padrao" as StepMode, label: "Padrão" },
                  { value: "0.5" as StepMode, label: "0,5" },
                  { value: "1" as StepMode, label: "1" },
                  { value: "2.5" as StepMode, label: "2,5" },
                  { value: "outro" as StepMode, label: "Outro" },
                ]}
                onChange={(stepMode) => up({ stepMode })}
                hint={`Em kg. Padrão: ${formatLoad(defaultStep)} kg (Ajustes). Só muda quanto cada toque soma ou subtrai; o ASCEND não sugere aumento de carga.`}
              />
              {d.stepMode === "outro" ? <NumberField label="Passo personalizado" value={d.stepText} onChange={(stepText) => up({ stepText })} suffix="kg" error={errors.loadStep} hint="De 0,1 a 50 kg." /> : null}
          </div>

          <TextField label="Observações (opcional)" value={d.notes} onChange={(notes) => up({ notes })} maxLength={LIMITS.notesMax} hint="Aparece durante o treino (ex.: banco no 3, pegada aberta)." error={errors.notes} />
        </form>
      ) : null}
      <ConfirmSheet
        open={confirmRemove}
        title={`Tirar "${name}" deste dia?`}
        description="Os treinos já registrados com ele continuam no histórico."
        confirmLabel="Tirar do dia"
        busy={busy}
        onConfirm={() =>
          void (async () => {
            setBusy(true);
            try {
              await onRemove();
              setConfirmRemove(false);
            } finally {
              setBusy(false);
            }
          })()
        }
        onCancel={() => setConfirmRemove(false)}
      />
    </BottomSheet>
  );
}

