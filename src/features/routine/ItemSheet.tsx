// Folha de criar e editar um item da Rotina: só o nome é obrigatório; os campos mudam com o tipo
// (vezes no hábito, prazo ou "uma vez" no dever, horário e dia no lembrete).
import { useEffect, useState } from "react";
import { useServices } from "../../app/services.ts";
import { settingsStore } from "../../app/state.ts";
import { ATTRIBUTE_HINTS, ATTRIBUTE_NAMES, ATTRIBUTES, DEFAULT_ATTRIBUTE, type AttributeId } from "../../domain/game/attributes.ts";
import { validateItemInput, weekdayName } from "../../domain/routine/routine.ts";
import { LAST_DAY, NAME_MAX, TIMES_MAX, type RoutineItem, type RoutineItemInput, type RoutineKind, type RoutinePeriod } from "../../domain/routine/types.ts";
import type { FieldErrors } from "../../domain/shared/validation.ts";
import { formatDayCompact, weekdayOfKey, weekdayOrder, weekdayShortLabel, type DayKey } from "../../domain/time/dates.ts";
import { BottomSheet, Button, Chip, ConfirmSheet, SegmentedControl, Stepper, TextField, TimeField, WeekdayPicker, useStore } from "../../ui/index.ts";
import { showToast } from "../../ui/toast/toastStore.ts";
import { IconArchive, IconDelete, IconUnarchive } from "../../ui/icons.ts";
import { createItem, isGone, pausedXpUntil, removeItem, sameNameCandidates, setPaused, updateItem, type IdentityChoice } from "./state.ts";
import { SameActivitySheet } from "./SameActivitySheet.tsx";
import type { IdentityCandidate } from "../../domain/game/journal.ts";

interface Draft {
  name: string;
  kind: RoutineKind;
  period: RoutinePeriod;
  times: number;
  weekdays: number[];
  dueWeekday: number | null;
  dueMonthDay: number | null;
  time: string;
  once: boolean;
  onceDate: string;
  attribute: AttributeId | null;
}

const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];
const KIND_NAME: Record<RoutineKind, string> = { habito: "hábito", dever: "dever", lembrete: "lembrete" };
const PER: Record<RoutinePeriod, string> = { dia: "por dia", semana: "na semana", mes: "no mês" };
const EVERY: Record<RoutinePeriod, string> = { dia: "Todo dia", semana: "Toda semana", mes: "Todo mês" };
/** O passo do "até o dia" depois do 28 é o último dia do mês. */
const STEP_LAST = 29;

function draftOf(item: RoutineItem | null, period: RoutinePeriod, today: DayKey): Draft {
  if (!item)
    return { name: "", kind: "habito", period, times: 1, weekdays: ALL_DAYS, dueWeekday: null, dueMonthDay: null, time: "", once: false, onceDate: today, attribute: null };
  return {
    name: item.name,
    kind: item.kind,
    period: item.period,
    times: item.times,
    weekdays: item.weekdays ?? ALL_DAYS,
    dueWeekday: item.dueWeekday,
    dueMonthDay: item.dueMonthDay,
    time: item.time ?? "",
    once: item.onceDate !== null,
    onceDate: item.onceDate ?? today,
    attribute: item.attribute,
  };
}

/** O que vai para a validação (os campos que não valem para o tipo e o período são ignorados lá). */
function rawOf(d: Draft): Record<string, unknown> {
  return {
    name: d.name,
    kind: d.kind,
    period: d.period,
    times: d.times,
    weekdays: d.period === "dia" ? d.weekdays : null,
    dueWeekday: d.dueWeekday,
    dueMonthDay: d.dueMonthDay,
    time: d.time || null,
    onceDate: d.kind === "dever" && d.once ? d.onceDate : null,
    attribute: d.attribute,
  };
}

export interface ItemSheetProps {
  open: boolean;
  /** null = novo item. */
  item: RoutineItem | null;
  /** Aba aberta (o período do item novo). */
  period: RoutinePeriod;
  today: DayKey;
  onClose: () => void;
}

export function ItemSheet({ open, item, period, today, onClose }: ItemSheetProps) {
  const services = useServices();
  const ws = useStore(settingsStore)?.weekStartsOn ?? 1;
  const [d, setD] = useState<Draft>(() => draftOf(item, period, today));
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  /** A pergunta "é a mesma atividade?", com o que ia ser salvo. */
  const [ask, setAsk] = useState<{ input: RoutineItemInput; candidates: IdentityCandidate[] } | null>(null);
  /** Até quando esta tarefa não rende XP, porque já rendeu com outro período. */
  const [xpFrom, setXpFrom] = useState<DayKey | null>(null);

  useEffect(() => {
    if (open) {
      setD(draftOf(item, period, today));
      setErrors({});
      setConfirm(false);
      setAsk(null);
    }
  }, [open, item, period, today]);

  useEffect(() => {
    setXpFrom(null);
    if (!open || !item) return;
    let alive = true;
    // Só um aviso: se não der para ler, a folha segue sem ele.
    pausedXpUntil(services, item, d.period).then(
      (day) => alive && setXpFrom(day),
      () => undefined,
    );
    return () => {
      alive = false;
    };
  }, [services, open, item, d.period]);

  const set = (p: Partial<Draft>) => setD((x) => ({ ...x, ...p }));

  // Lembrete sem dia escolhido no semanal/mensal: começa no dia de hoje (um toque a menos).
  const setKind = (kind: RoutineKind) => {
    const p: Partial<Draft> = { kind };
    if (kind === "lembrete" && d.period === "semana" && d.dueWeekday === null) p.dueWeekday = weekdayOfKey(today);
    if (kind === "lembrete" && d.period === "mes" && d.dueMonthDay === null) p.dueMonthDay = Math.min(28, Number(today.slice(8)));
    set(p);
  };
  const setPeriod = (period: RoutinePeriod) => {
    const p: Partial<Draft> = { period };
    if (d.kind === "lembrete" && period === "semana" && d.dueWeekday === null) p.dueWeekday = weekdayOfKey(today);
    if (d.kind === "lembrete" && period === "mes" && d.dueMonthDay === null) p.dueMonthDay = Math.min(28, Number(today.slice(8)));
    set(p);
  };

  async function save() {
    const r = validateItemInput(rawOf(d));
    if (!r.ok) {
      setErrors(r.errors);
      return;
    }
    setBusy(true);
    try {
      const candidates = !item || r.value.name !== item.name ? await sameNameCandidates(services, r.value.name, item) : [];
      if (candidates.length > 0) setAsk({ input: r.value, candidates });
      else await write(r.value);
    } catch {
      showToast({ tone: "error", message: "Não foi possível salvar. Tente de novo." });
    } finally {
      setBusy(false);
    }
  }

  async function write(value: RoutineItemInput, identity?: IdentityChoice) {
    setBusy(true);
    try {
      if (item) await updateItem(services, item, value, identity);
      else await createItem(services, value, identity);
      onClose();
    } catch (e) {
      // o aviso já apareceu; se a tarefa não existe mais, não há o que editar
      if (isGone(e)) onClose();
    } finally {
      setBusy(false);
    }
  }

  async function togglePause() {
    if (!item) return;
    setBusy(true);
    try {
      await setPaused(services, item, !item.paused);
      onClose();
    } catch (e) {
      // o aviso já apareceu; se a tarefa não existe mais, não há o que editar
      if (isGone(e)) onClose();
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!item) return;
    setBusy(true);
    try {
      await removeItem(services, item.id);
      setConfirm(false);
      onClose();
    } catch (e) {
      // o aviso já apareceu; se a tarefa não existe mais, não há o que editar
      if (isGone(e)) onClose();
    } finally {
      setBusy(false);
    }
  }

  const once = d.kind === "dever" && d.once;
  const title = `${item ? "Editar" : "Novo"} ${KIND_NAME[d.kind]}`;
  const monthStep = d.dueMonthDay === LAST_DAY ? STEP_LAST : (d.dueMonthDay ?? 1);
  const monthLabel = (v: number) => (v === STEP_LAST ? "Último dia" : `Dia ${v}`);

  return (
    <>
      <BottomSheet
        open={open && !confirm && !ask}
        onClose={onClose}
        dismissible={!busy}
        title={title}
        actions={
          <Button variant="primary" fullWidth loading={busy} onClick={() => void save()}>
            Salvar
          </Button>
        }
      >
        <div className="routine-form">
          <TextField label="Nome" value={d.name} maxLength={NAME_MAX} error={errors.name} autoFocus={!item} enterKeyHint="done" onChange={(name) => set({ name })} />
          <SegmentedControl
            legend="Tipo"
            name="routine-kind"
            value={d.kind}
            options={[
              { value: "habito", label: "Hábito" },
              { value: "dever", label: "Dever" },
              { value: "lembrete", label: "Lembrete" },
            ]}
            onChange={setKind}
          />
          <SegmentedControl
            legend="Período"
            name="routine-period"
            value={d.period}
            options={[
              { value: "dia", label: "Diário" },
              { value: "semana", label: "Semanal" },
              { value: "mes", label: "Mensal" },
            ]}
            onChange={setPeriod}
          />
          {item && d.period !== item.period ? <p className="field__hint">O que esta tarefa já rendeu de XP vale para o período inteiro: ela não rende de novo no mesmo trecho.</p> : null}
          {xpFrom ? <p className="field__hint">{`Já rendeu XP com outro período: volta a render em ${formatDayCompact(xpFrom)}.`}</p> : null}

          {d.kind === "habito" ? (
            <Stepper label="Quantas vezes" value={d.times} min={1} max={TIMES_MAX} format={(v) => `${v}× ${PER[d.period]}`} onChange={(times) => set({ times })} hint={errors.times} />
          ) : null}

          {d.kind === "dever" ? (
            <SegmentedControl
              legend="Repetir"
              name="routine-once"
              value={d.once ? "uma" : "sempre"}
              options={[
                { value: "sempre", label: EVERY[d.period] },
                { value: "uma", label: "Uma vez" },
              ]}
              onChange={(v) => set({ once: v === "uma" })}
            />
          ) : null}

          {once ? (
            <TextField
              label="Data"
              type="date"
              value={d.onceDate}
              error={errors.onceDate}
              hint="Aparece a partir do período desta data e fica na lista até ser feito."
              onChange={(onceDate) => set({ onceDate })}
            />
          ) : null}

          {d.period === "dia" && !once ? (
            <WeekdayPicker legend="Dias da semana" value={d.weekdays} order={weekdayOrder(ws)} labels={weekdayShortLabel} error={errors.weekdays} onChange={(weekdays) => set({ weekdays })} />
          ) : null}

          {d.period === "semana" && !once && d.kind !== "habito" ? (
            <fieldset className="field routine-form__days">
              <legend className="field__label">{d.kind === "lembrete" ? "Dia" : "Prazo"}</legend>
              <div className="routine-form__chips">
                {d.kind === "dever" ? (
                  <Chip pressed={d.dueWeekday === null} onClick={() => set({ dueWeekday: null })}>
                    Sem prazo
                  </Chip>
                ) : null}
                {weekdayOrder(ws).map((w) => (
                  <Chip key={w} pressed={d.dueWeekday === w} onClick={() => set({ dueWeekday: w })}>
                    {d.kind === "dever" ? `Até ${weekdayName(w)}` : weekdayName(w).replace(/^./, (c) => c.toUpperCase())}
                  </Chip>
                ))}
              </div>
              {errors.dueWeekday ? (
                <p className="field__error" role="alert">
                  {errors.dueWeekday}
                </p>
              ) : null}
            </fieldset>
          ) : null}

          {d.period === "mes" && !once && d.kind === "dever" ? (
            <SegmentedControl
              legend="Prazo"
              name="routine-due"
              value={d.dueMonthDay === null ? "nao" : "sim"}
              options={[
                { value: "nao", label: "Sem prazo" },
                { value: "sim", label: "Até um dia" },
              ]}
              onChange={(v) => set({ dueMonthDay: v === "nao" ? null : 10 })}
            />
          ) : null}
          {d.period === "mes" && !once && (d.kind === "lembrete" || (d.kind === "dever" && d.dueMonthDay !== null)) ? (
            <Stepper
              label={d.kind === "lembrete" ? "Dia do mês" : "Até o dia"}
              value={monthStep}
              min={1}
              max={STEP_LAST}
              format={monthLabel}
              hint={errors.dueMonthDay}
              onChange={(v) => set({ dueMonthDay: v === STEP_LAST ? LAST_DAY : v })}
            />
          ) : null}

          <TimeField label={d.kind === "lembrete" ? "Horário" : "Horário (opcional)"} value={d.time} error={errors.time} onChange={(time) => set({ time })} />

          <fieldset className="field routine-form__days">
            <legend className="field__label">Evolui</legend>
            <div className="routine-form__chips">
              {ATTRIBUTES.map((a) => (
                <Chip key={a} pressed={(d.attribute ?? DEFAULT_ATTRIBUTE) === a} onClick={() => set({ attribute: a })}>
                  {ATTRIBUTE_NAMES[a]}
                </Chip>
              ))}
            </div>
            <p className="field__hint">{`${ATTRIBUTE_HINTS[d.attribute ?? DEFAULT_ATTRIBUTE]}. O que já foi concluído não muda.`}</p>
          </fieldset>

          {item ? (
            <div className="routine-form__more">
              <Button variant="secondary" icon={item.paused ? <IconUnarchive /> : <IconArchive />} disabled={busy} onClick={() => void togglePause()}>
                {item.paused ? "Retomar" : "Pausar"}
              </Button>
              <Button variant="danger" icon={<IconDelete />} disabled={busy} onClick={() => setConfirm(true)}>
                Excluir
              </Button>
            </div>
          ) : null}
        </div>
      </BottomSheet>
      <SameActivitySheet open={open && ask !== null} ask={ask} today={today} busy={busy} onAnswer={(identity) => ask && void write(ask.input, identity)} onBack={() => setAsk(null)} />
      <ConfirmSheet
        open={open && confirm}
        title={`Excluir "${item?.name ?? ""}"?`}
        description="O item e as marcações dele saem da Rotina. O XP que ele já deu fica; se ainda faltava fazer hoje, hoje não conta como dia perfeito. Isso não pode ser desfeito."
        confirmLabel="Excluir"
        busy={busy}
        onConfirm={() => void remove()}
        onCancel={() => setConfirm(false)}
      />
    </>
  );
}
