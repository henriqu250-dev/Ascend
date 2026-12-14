// Ajustes → Aviso do treino (14/12/2026): ligar/desligar, horário e lembretes na agenda do celular (.ics).
import { useEffect, useState } from "react";
import { useServices } from "../../app/services.ts";
import { trainingCalendar } from "../../domain/training/calendar.ts";
import { deviceTimeZone, isTimeOfDay } from "../../domain/time/dates.ts";
import { Button, SegmentedControl, Section, showToast, TimeField } from "../../ui/index.ts";
import { IconCalendar } from "../../ui/icons.ts";
import { activeProgram, savePrefs, useTraining } from "../training/state.ts";

function downloadCalendar(text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: "text/calendar;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "ascend-treinos.ics";
  link.rel = "noopener";
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function TrainingReminderSection() {
  const services = useServices();
  const state = useTraining();
  const { reminder } = state.prefs;
  const [time, setTime] = useState(reminder.time);
  // Marcado na hora do toque (a gravação vem logo depois; se falhar, volta).
  const [enabled, setEnabled] = useState(reminder.enabled);
  const [error, setError] = useState<string | undefined>(undefined);
  const program = activeProgram(state);

  useEffect(() => setTime(reminder.time), [reminder.time, state.loaded]);
  useEffect(() => setEnabled(reminder.enabled), [reminder.enabled, state.loaded]);

  async function save(next: Partial<typeof reminder>, message: string): Promise<boolean> {
    try {
      await savePrefs(services, { ...state.prefs, reminder: { ...reminder, ...next }, updatedAt: new Date().toISOString() });
      showToast({ tone: "success", message });
      return true;
    } catch {
      showToast({ tone: "error", message: "Não foi possível salvar. Tente de novo." });
      return false;
    }
  }

  async function onEnabled(on: boolean) {
    setEnabled(on);
    if (!(await save({ enabled: on }, on ? "Aviso do treino ligado." : "Aviso do treino desligado."))) setEnabled(!on);
  }

  function onTime(value: string) {
    setTime(value);
    if (!isTimeOfDay(value)) return setError("Use o formato 14:00.");
    setError(undefined);
    // Horário novo: o aviso de hoje volta a valer (se você tinha tocado em "Agora não").
    if (value !== reminder.time) void save({ time: value, dismissedDay: null }, `Aviso às ${value}.`);
  }

  function onCalendar() {
    if (!program) return showToast({ tone: "info", message: "Escolha uma ficha ativa em Treino → Fichas." });
    const ics = trainingCalendar(program, reminder.time, new Date(), deviceTimeZone());
    if (!ics) return showToast({ tone: "info", message: `"${program.name}" não tem dias da semana. Marque os dias de cada treino na ficha.` });
    downloadCalendar(ics);
    showToast({ tone: "success", message: "Agenda baixada. Abra o arquivo no app de agenda." });
  }

  return (
    <Section title="Aviso do treino">
      <div className="settings__form">
        <SegmentedControl
          legend="Avisar nos dias de treino da ficha ativa"
          name="training-reminder"
          value={enabled ? "ligado" : "desligado"}
          options={[
            { value: "ligado", label: "Ligado" },
            { value: "desligado", label: "Desligado" },
          ]}
          onChange={(v) => void onEnabled(v === "ligado")}
        />
        <TimeField label="A partir de" value={time} onChange={onTime} error={error} hint="O aviso aparece ao abrir o app, se o treino do dia ainda não foi feito." />
        <p className="field__hint">
          Para o celular avisar mesmo com o app fechado, adicione os dias de treino à agenda. Cada dia da ficha vira um lembrete semanal no horário
          acima. Abra o arquivo no app de agenda (ou importe em calendar.google.com, no computador). Se mudar os dias ou o horário, apague os lembretes
          antigos e baixe de novo.
        </p>
        <Button icon={<IconCalendar />} onClick={onCalendar}>
          Adicionar à agenda do celular
        </Button>
      </div>
    </Section>
  );
}
