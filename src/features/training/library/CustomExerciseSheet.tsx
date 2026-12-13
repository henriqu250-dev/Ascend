// Cadastro e edição de exercício personalizado.
import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { useServices } from "../../../app/services.ts";
import { searchKeyOf } from "../../../domain/nutrition/entries.ts";
import type { FieldErrors } from "../../../domain/shared/validation.ts";
import { emptyCustomExerciseForm, formFromCustomExercise, newCustomExerciseId, validateCustomExercise, type CustomExerciseForm } from "../../../domain/training/exercises.ts";
import { EQUIPMENT, EQUIPMENT_LABELS, LIMITS, MUSCLE_GROUPS, MUSCLE_GROUP_LABELS, type CustomExercise } from "../../../domain/training/types.ts";
import { MEASURE_HINT, MEASURE_OPTIONS } from "../programs/ExerciseConfigSheet.tsx";
import { BottomSheet, Button, Chip, SegmentedControl, showToast, TextField } from "../../../ui/index.ts";
import { saveCustomExercise, useCatalog } from "../state.ts";

interface Props {
  open: boolean;
  exercise: CustomExercise | null;
  initialName?: string;
  onClose: () => void;
  onSaved?: (exercise: CustomExercise) => void;
}


function ChipGroup({ legend, children, error }: { legend: string; children: ReactNode; error?: string }) {
  return (
    <fieldset className="field">
      <legend className="field__label">{legend}</legend>
      <div className="chips chips--flat">{children}</div>
      {error ? (
        <p className="field__error" role="alert">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}

export function CustomExerciseSheet({ open, exercise, initialName = "", onClose, onSaved }: Props) {
  const services = useServices();
  const catalog = useCatalog();
  const [form, setForm] = useState<CustomExerciseForm>(emptyCustomExerciseForm());
  const [errors, setErrors] = useState<FieldErrors>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm(exercise ? formFromCustomExercise(exercise) : { ...emptyCustomExerciseForm(), name: initialName, measure: "carga-reps" });
    setErrors({});
  }, [open, exercise?.id]);

  // Nomes já usados por outros exercícios visíveis (sem acentos).
  const taken = useMemo(() => new Set([...catalog.values()].filter((e) => !e.hidden && e.id !== exercise?.id).flatMap((e) => [searchKeyOf(e.name), ...e.altNames.map(searchKeyOf)])), [catalog, exercise?.id]);

  const set = <K extends keyof CustomExerciseForm>(key: K, value: CustomExerciseForm[K]) => setForm((f) => ({ ...f, [key]: value }));

  async function onSubmit(event?: FormEvent) {
    event?.preventDefault();
    const result = validateCustomExercise(form, { existing: exercise ?? undefined, takenNames: taken, now: new Date(), newId: () => newCustomExerciseId(crypto.randomUUID()) });
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    setSaving(true);
    try {
      await saveCustomExercise(services, result.value);
      showToast({ tone: "success", message: exercise ? "Exercício atualizado." : "Exercício cadastrado." });
      onSaved?.(result.value);
      onClose();
    } catch {
      showToast({ tone: "error", message: "Não foi possível salvar o exercício. Tente de novo." });
    } finally {
      setSaving(false);
    }
  }

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      dismissible={!saving}
      title={exercise ? "Editar exercício" : "Novo exercício"}
      description="Exercício seu, com as informações que você quiser registrar. O ASCEND não acrescenta instruções."
      actions={
        <>
          <Button variant="primary" type="submit" form="custom-exercise-form" loading={saving}>
            {exercise ? "Salvar alterações" : "Cadastrar exercício"}
          </Button>
          <Button onClick={onClose} disabled={saving}>
            Cancelar
          </Button>
        </>
      }
    >
      <form id="custom-exercise-form" className="config-form" onSubmit={(e) => void onSubmit(e)} noValidate>
        <TextField label="Nome" value={form.name} onChange={(v) => set("name", v)} maxLength={LIMITS.exerciseNameMax} error={errors.name} autoFocus={!exercise} />
        <TextField label="Outros nomes (opcional)" value={form.altNames} onChange={(v) => set("altNames", v)} hint="Separe por vírgula. Ajudam a encontrar o exercício na busca." error={errors.altNames} />
        <ChipGroup legend="Grupo muscular principal" error={errors.group}>
          {MUSCLE_GROUPS.map((g) => (
            <Chip key={g} pressed={form.group === g} onClick={() => setForm((f) => ({ ...f, group: g, secondary: f.secondary.filter((x) => x !== g) }))}>
              {MUSCLE_GROUP_LABELS[g]}
            </Chip>
          ))}
        </ChipGroup>
        <ChipGroup legend="Grupos secundários (opcional)">
          {MUSCLE_GROUPS.filter((g) => g !== form.group).map((g) => (
            <Chip key={g} pressed={form.secondary.includes(g)} onClick={() => set("secondary", form.secondary.includes(g) ? form.secondary.filter((x) => x !== g) : [...form.secondary, g])}>
              {MUSCLE_GROUP_LABELS[g]}
            </Chip>
          ))}
        </ChipGroup>
        <ChipGroup legend="Equipamento" error={errors.equipment}>
          {EQUIPMENT.map((q) => (
            <Chip key={q} pressed={form.equipment === q} onClick={() => set("equipment", q)}>
              {EQUIPMENT_LABELS[q]}
            </Chip>
          ))}
        </ChipGroup>
        <SegmentedControl legend="Como registrar" name="custom-measure" value={form.measure || "carga-reps"} options={MEASURE_OPTIONS} onChange={(v) => set("measure", v)} hint={MEASURE_HINT[form.measure || "carga-reps"]} />
        {errors.measure ? (
          <p className="field__error" role="alert">
            {errors.measure}
          </p>
        ) : null}
        <TextField label="Observações (opcional)" value={form.notes} onChange={(v) => set("notes", v)} maxLength={LIMITS.notesMax} hint="Ajuste do aparelho, pegada, o que quiser lembrar." error={errors.notes} />
      </form>
    </BottomSheet>
  );
}
