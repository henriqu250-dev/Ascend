import { useEffect, useState, type FormEvent } from "react";
import { useServices } from "../../app/services.ts";
import { settingsStore } from "../../app/state.ts";
import { applySettingsInput, DISPLAY_NAME_MAX, validateSettingsInput } from "../../domain/settings/settings.ts";
import { cleanText, type FieldErrors } from "../../domain/shared/validation.ts";
import type { WeekStart } from "../../domain/time/dates.ts";
import { Button, SegmentedControl, Section, showToast, TextField, useStore } from "../../ui/index.ts";

const WEEK_OPTIONS = [
  { value: 1 as WeekStart, label: "Segunda-feira" },
  { value: 0 as WeekStart, label: "Domingo" },
] as const;

export function ProfileSection() {
  const services = useServices();
  const settings = useStore(settingsStore);
  const [name, setName] = useState(settings?.displayName ?? "");
  const [week, setWeek] = useState<WeekStart>(settings?.weekStartsOn ?? 1);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [saving, setSaving] = useState(false);

  // Se os ajustes mudarem por fora (ex.: importação de backup), o formulário acompanha.
  useEffect(() => {
    if (!settings) return;
    setName(settings.displayName);
    setWeek(settings.weekStartsOn);
    setErrors({});
  }, [settings?.updatedAt]);

  const dirty = settings ? cleanText(name) !== settings.displayName || week !== settings.weekStartsOn : false;

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!settings) return;
    const result = validateSettingsInput({ displayName: name, weekStartsOn: week });
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    setSaving(true);
    try {
      const next = applySettingsInput(settings, result.value, new Date());
      await services.settings.save(next);
      settingsStore.set(next);
      showToast({ tone: "success", message: "Ajustes salvos." });
    } catch {
      showToast({ tone: "error", message: "Não foi possível salvar os ajustes. Tente de novo." });
    } finally {
      setSaving(false);
    }
  }

  return (
    <Section title="Perfil" id="perfil">
      <form className="settings__form" onSubmit={onSubmit} noValidate>
        <TextField
          label="Como quer ser chamado"
          name="displayName"
          value={name}
          onChange={(v) => {
            setName(v);
            if (errors.displayName) setErrors({ ...errors, displayName: "" });
          }}
          hint="Aparece na saudação do Início. Pode ficar em branco."
          error={errors.displayName || undefined}
          maxLength={DISPLAY_NAME_MAX}
          showCount
          autoComplete="nickname"
        />
        <SegmentedControl
          legend="A semana começa no"
          name="weekStartsOn"
          value={week}
          options={WEEK_OPTIONS}
          onChange={setWeek}
          hint="Usado na visão da semana e nos resumos semanais."
        />
        <Button type="submit" variant="primary" disabled={!dirty} loading={saving}>
          Salvar ajustes
        </Button>
      </form>
    </Section>
  );
}
