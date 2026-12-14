// Aviso do treino do dia (14/12/2026): por cima de qualquer tela, como uma notificação, a partir do horário do aviso
// nos dias de treino da ficha ativa. Anel rosa com os treinos da semana. Regras em domain/training/reminder.ts.
import { useEffect, useState } from "react";
import { useNow } from "../../app/hooks.ts";
import { trainingHref } from "../../app/router.ts";
import { useServices } from "../../app/services.ts";
import { settingsStore } from "../../app/state.ts";
import { reminderFor } from "../../domain/training/reminder.ts";
import { deviceTimeZone, weekOf } from "../../domain/time/dates.ts";
import { Button, LinkButton, showToast, useStore } from "../../ui/index.ts";
import { IconPlay } from "../../ui/icons.ts";
import { startAndOpen } from "./programs/ProgramsSection.tsx";
import { activeProgram, loadRecentSessions, savePrefs, useTraining } from "./state.ts";
import "./TrainingReminder.css";

/** Anel da semana: feitos ÷ planejados (cheio quando passa da meta). O número no meio é o que foi feito. */
export function WeekRing({ done, planned, size = 64 }: { done: number; planned: number; size?: number }) {
  const stroke = 6;
  const r = (size - stroke) / 2;
  const length = 2 * Math.PI * r;
  const target = planned > 0 ? Math.min(1, done / planned) : 0;
  // Começa vazio e enche (a transição respeita "reduzir movimento" pelos tokens).
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const id = requestAnimationFrame(() => setShown(target));
    return () => cancelAnimationFrame(id);
  }, [target]);
  return (
    <span className="week-ring" role="img" aria-label={`${done} de ${planned} treinos nesta semana`} style={{ width: size, height: size }}>
      <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} aria-hidden="true">
        <circle className="week-ring__track" cx={size / 2} cy={size / 2} r={r} strokeWidth={stroke} />
        <circle
          className="week-ring__fill"
          cx={size / 2}
          cy={size / 2}
          r={r}
          strokeWidth={stroke}
          strokeDasharray={length}
          strokeDashoffset={length * (1 - shown)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <span className="week-ring__text num" aria-hidden="true">
        {done}/{planned}
      </span>
    </span>
  );
}

export function TrainingReminder() {
  const services = useServices();
  const now = useNow(30_000);
  const settings = useStore(settingsStore);
  const state = useTraining();
  const [busy, setBusy] = useState(false);
  const timeZone = deviceTimeZone();

  // As sessões recentes dizem se o treino de hoje já foi feito e quantos foram na semana.
  useEffect(() => {
    if (state.loaded && state.recentSessions === null) loadRecentSessions(services).catch(() => undefined);
  }, [state.loaded, state.recentSessions === null]);

  const view =
    state.loaded && state.recentSessions
      ? reminderFor({
          now,
          timeZone,
          reminder: state.prefs.reminder,
          program: activeProgram(state),
          sessions: state.recentSessions,
          activeSession: state.activeSession,
          weekKeys: weekOf(now, settings?.weekStartsOn ?? 1, timeZone).map((d) => d.key),
        })
      : null;
  if (!view) return null;

  const single = view.days.length === 1 ? view.days[0]! : null;
  async function dismiss() {
    if (!view) return;
    try {
      await savePrefs(services, { ...state.prefs, reminder: { ...state.prefs.reminder, dismissedDay: view.todayKey }, updatedAt: new Date().toISOString() });
    } catch {
      showToast({ tone: "error", message: "Não foi possível guardar. Tente de novo." });
    }
  }
  async function begin() {
    if (!single) return;
    setBusy(true);
    try {
      await startAndOpen(services, view!.program, single);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="training-reminder" data-area="treino" aria-label="Aviso do treino" aria-live="polite">
      <div className="training-reminder__body">
        <WeekRing done={view.done} planned={view.planned} />
        <div className="training-reminder__text">
          <p className="training-reminder__title">Hora do treino</p>
          <p className="training-reminder__day">Hoje: {view.days.map((d) => d.name).join(" e ")}</p>
          <p className="training-reminder__week">
            {view.done} de {view.planned} treinos nesta semana
          </p>
        </div>
      </div>
      <div className="training-reminder__actions">
        {single ? (
          <Button variant="primary" size="sm" icon={<IconPlay />} loading={busy} onClick={() => void begin()}>
            Começar treino
          </Button>
        ) : (
          <LinkButton variant="primary" href={trainingHref("semana")}>
            Ver os treinos de hoje
          </LinkButton>
        )}
        <Button size="sm" variant="quiet" onClick={() => void dismiss()}>
          Agora não
        </Button>
      </div>
    </section>
  );
}
