// Folhas de nome e descrição da ficha, e de nome, dias da semana e duração do dia.
import { useEffect, useState, type FormEvent } from "react";
import { settingsStore } from "../../../app/state.ts";
import type { FieldErrors } from "../../../domain/shared/validation.ts";
import { validateDayFields, validateProgramFields, type DayFields, type ProgramFields } from "../../../domain/training/program.ts";
import { LIMITS } from "../../../domain/training/types.ts";
import { weekdayOrder, weekdayShortLabel } from "../../../domain/time/dates.ts";
import { BottomSheet, Button, NumberField, TextField, useStore, WeekdayPicker } from "../../../ui/index.ts";

interface ProgramSheetProps {
  open: boolean;
  title: string;
  submitLabel: string;
  initial: ProgramFields;
  onClose: () => void;
  onSubmit: (fields: ProgramFields) => Promise<void>;
}

export function ProgramFieldsSheet({ open, title, submitLabel, initial, onClose, onSubmit }: ProgramSheetProps) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(initial.name);
    setDescription(initial.description);
    setErrors({});
  }, [open]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const v = validateProgramFields({ name, description });
    if (!v.ok) return setErrors(v.errors);
    setBusy(true);
    try {
      await onSubmit(v.value);
    } finally {
      setBusy(false);
    }
  }

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      dismissible={!busy}
      title={title}
      actions={
        <>
          <Button variant="primary" type="submit" form="program-fields-form" loading={busy}>
            {submitLabel}
          </Button>
          <Button onClick={onClose} disabled={busy}>
            Cancelar
          </Button>
        </>
      }
    >
      <form id="program-fields-form" className="config-form" onSubmit={(e) => void submit(e)} noValidate>
        <TextField label="Nome da ficha" value={name} onChange={setName} maxLength={LIMITS.programNameMax} placeholder="Ex.: ABC, Push Pull Legs" error={errors.name} autoFocus />
        <TextField label="Descrição (opcional)" value={description} onChange={setDescription} maxLength={LIMITS.programDescriptionMax} error={errors.description} />
      </form>
    </BottomSheet>
  );
}

interface DaySheetProps {
  open: boolean;
  title: string;
  submitLabel: string;
  initial: DayFields;
  onClose: () => void;
  onSubmit: (fields: DayFields) => Promise<void>;
}

export function DaySheet({ open, title, submitLabel, initial, onClose, onSubmit }: DaySheetProps) {
  const settings = useStore(settingsStore);
  const [name, setName] = useState("");
  const [weekdays, setWeekdays] = useState<number[]>([]);
  const [minutes, setMinutes] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(initial.name);
    setWeekdays([...initial.weekdays]);
    setMinutes(initial.estimatedMinutes === null ? "" : String(initial.estimatedMinutes));
    setErrors({});
  }, [open]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const t = minutes.trim();
    // Texto que não é número inteiro vira -1: a validação explica o limite.
    const estimatedMinutes = t === "" ? null : /^\d+$/.test(t) ? Number(t) : -1;
    const v = validateDayFields({ name, weekdays, estimatedMinutes });
    if (!v.ok) return setErrors(v.errors);
    setBusy(true);
    try {
      await onSubmit(v.value);
    } finally {
      setBusy(false);
    }
  }

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      dismissible={!busy}
      title={title}
      actions={
        <>
          <Button variant="primary" type="submit" form="day-fields-form" loading={busy}>
            {submitLabel}
          </Button>
          <Button onClick={onClose} disabled={busy}>
            Cancelar
          </Button>
        </>
      }
    >
      <form id="day-fields-form" className="config-form" onSubmit={(e) => void submit(e)} noValidate>
        <TextField label="Nome do dia" value={name} onChange={setName} maxLength={LIMITS.dayNameMax} placeholder="Ex.: A — Peito e tríceps" error={errors.name} autoFocus />
        <WeekdayPicker legend="Dias da semana (opcional)" value={weekdays} order={weekdayOrder(settings?.weekStartsOn ?? 1)} labels={weekdayShortLabel} onChange={setWeekdays} error={errors.weekdays} />
        <p className="field__hint">Sem dias marcados, o dia entra na sequência da ficha: o próximo treino é o dia seguinte ao último feito.</p>
        <NumberField label="Duração estimada (opcional)" value={minutes} onChange={setMinutes} suffix="min" hint="Só informativa." error={errors.estimatedMinutes} />
      </form>
    </BottomSheet>
  );
}
