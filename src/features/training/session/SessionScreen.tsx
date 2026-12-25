// Treino em andamento: um cartão por exercício com as séries (anterior, carga, repetições, ✓),
// descanso com ±15 s e "Pular", pausa e finalização com resumo. Cada toque grava na hora.
import { useEffect, useMemo, useRef, useState } from "react";
import { useNow } from "../../../app/hooks.ts";
import { trainingHref } from "../../../app/router.ts";
import { useServices } from "../../../app/services.ts";
import { plural } from "../../../domain/shared/format.ts";
import { clockLabel, restLabel, setsLabel } from "../../../domain/training/format.ts";
import { lastPerformance, occurrenceOf } from "../../../domain/training/history.ts";
import { recordKey, recordText, sessionRecords } from "../../../domain/training/prs.ts";
import type { CatalogEntry } from "../../../domain/training/library.ts";
import { formatLoad, loadInputText, parseLoad, parseReps, parseSeconds } from "../../../domain/training/loads.ts";
import {
  addFreeExercises,
  addSet,
  adjustSessionRest,
  completeSet,
  elapsedSec,
  equivalentSet,
  isFreeSession,
  missingLabel,
  missingValues,
  pauseSession,
  removeFreeExercise,
  removeSet,
  resumeSession,
  setsDone,
  setsTotal,
  skipRest,
  suggestedEnd,
  suggestedLoad,
  isUnrecordedSet,
  uncompleteSet,
  updateEntry,
} from "../../../domain/training/session.ts";
import { isRestOver, restRemainingMs } from "../../../domain/training/timer.ts";
import { MUSCLE_GROUP_LABELS, type SessionExercise, type SessionSet, type SetEntry, type TrainingSession } from "../../../domain/training/types.ts";
import { deviceTimeZone, formatTime } from "../../../domain/time/dates.ts";
import { BottomSheet, Button, ConfirmSheet, EmptyState, LinkButton, ProgressBar, showToast } from "../../../ui/index.ts";
import { IconAdd, IconCheck, IconHelp, IconMinus, IconPause, IconPlay, IconTraining } from "../../../ui/icons.ts";
import { ExerciseHelpSheet } from "../library/ExerciseHelpSheet.tsx";
import { ExercisePickerSheet } from "../library/ExercisesSection.tsx";
import { changeSession, discardActiveSession, finishActiveSession, newId, useCatalog, useTraining } from "../state.ts";
import { SessionResult } from "./SessionResult.tsx";

const PART_LABELS: Record<SetEntry["part"], string> = { principal: "", esquerdo: "E", direito: "D", reducao: "Red.", "mini-serie": "Mini" };

export function SessionScreen() {
  const services = useServices();
  const state = useTraining();
  const session = state.activeSession;
  const [finished, setFinished] = useState<TrainingSession | null>(null);
  // Registro equivalente de cada exercício da sessão (chave: o `key` do exercício na sessão).
  const [previous, setPrevious] = useState<Map<string, SessionExercise | undefined>>(new Map());
  // Treinos anteriores com os exercícios deste (base do Anterior e dos recordes).
  const [history, setHistory] = useState<TrainingSession[] | null>(null);
  // Recordes já avisados neste treino (ao abrir ou recarregar, os que já existiam não se repetem).
  const announced = useRef<{ sessionId: string; keys: Set<string> } | null>(null);
  const [help, setHelp] = useState<CatalogEntry | null>(null);
  const [askEmpty, setAskEmpty] = useState<AskEmpty | null>(null);
  const lastAsk = useRef<AskEmpty | null>(null);
  if (askEmpty) lastAsk.current = askEmpty;
  const catalog = useCatalog();
  // Só no treino livre: acrescentar exercícios e tirar um deles.
  const [picking, setPicking] = useState(false);
  const [removing, setRemoving] = useState<SessionExercise | null>(null);

  // "Anterior": só o registro equivalente (mesma ficha, mesmo dia, mesma ocorrência do exercício)
  // concluído antes deste treino e com ao menos uma série registrada.
  useEffect(() => {
    if (!session) return;
    let alive = true;
    const ids = [...new Set(session.exercises.map((e) => e.exerciseId))];
    const before = new Date(session.startedAt);
    void Promise.all(ids.map(async (id) => [id, await services.training.sessionsWithExercise(id)] as const))
      .then((pairs) => {
        if (!alive) return;
        const lists = new Map(pairs);
        setHistory([...new Map(pairs.flatMap(([, list]) => list).map((s) => [s.id, s] as const)).values()]);
        setPrevious(
          new Map(
            session.exercises.map((e, i) => [
              e.key,
              lastPerformance(lists.get(e.exerciseId) ?? [], { exerciseId: e.exerciseId, programId: session.programId, dayId: session.dayId, occurrence: occurrenceOf(session.exercises, i) }, before),
            ]),
          ),
        );
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [session?.id, session?.exerciseIds.join("|")]);

  // Recorde batido numa série concluída: aviso na hora, uma vez por exercício e tipo de recorde.
  useEffect(() => {
    if (!session || !history) return;
    const records = sessionRecords(history, session);
    if (announced.current?.sessionId !== session.id) {
      announced.current = { sessionId: session.id, keys: new Set(records.map(recordKey)) };
      return;
    }
    for (const r of records) {
      const key = recordKey(r);
      if (announced.current.keys.has(key)) continue;
      announced.current.keys.add(key);
      showToast({ tone: "success", message: `Bateu PR em ${r.exerciseName}: ${recordText(r)}` });
    }
  }, [session, history]);

  if (finished) return <SessionResult session={finished} />;
  if (!state.loaded) return null;
  if (!session) {
    return (
      <EmptyState icon={<IconTraining />} title="Nenhum treino em andamento" action={<LinkButton href={trainingHref("semana")}>Ver a semana</LinkButton>}>
        Inicie um treino pelo próximo treino da semana ou por um dia da ficha.
      </EmptyState>
    );
  }

  const change = (fn: Parameters<typeof changeSession>[1]) => {
    const error = changeSession(services, fn);
    if (error) showToast({ tone: "error", message: error });
    return error === null;
  };
  const free = isFreeSession(session);

  return (
    <div className="session">
      <SessionHeader session={session} onChange={change} onFinished={setFinished} />
      {session.exercises.map((e, index) => (
        <ExerciseCard
          key={e.key}
          exercise={e}
          index={index}
          previous={previous.get(e.key)}
          help={catalog.get(e.exerciseId)}
          onHelp={setHelp}
          onChange={change}
          onAskEmpty={setAskEmpty}
          onRemove={free && session.exercises.length > 1 ? (x) => (x.sets.some((s) => s.done) ? setRemoving(x) : change((s, at) => removeFreeExercise(s, x.key, at))) : undefined}
        />
      ))}
      {free ? (
        <>
          <Button icon={<IconAdd />} onClick={() => setPicking(true)}>
            Adicionar exercícios
          </Button>
          <ExercisePickerSheet
            open={picking}
            dayName={session.dayName}
            free={{ title: "Adicionar ao treino livre", action: "Adicionar" }}
            onClose={() => setPicking(false)}
            onConfirm={(entries) => {
              if (change((s, at) => addFreeExercises(s, entries, state.prefs.defaults, at, newId))) setPicking(false);
            }}
          />
          <ConfirmSheet
            open={removing !== null}
            title={`Tirar ${removing?.name ?? "exercício"}?`}
            description="As séries que você já fez dele neste treino são apagadas."
            confirmLabel="Tirar exercício"
            onConfirm={() => {
              const x = removing;
              setRemoving(null);
              if (x) change((s, at) => removeFreeExercise(s, x.key, at));
            }}
            onCancel={() => setRemoving(null)}
          />
        </>
      ) : null}
      <BottomSheet
        open={askEmpty !== null}
        onClose={() => setAskEmpty(null)}
        title="Concluir sem registro?"
        description={`${lastAsk.current?.text ?? ""} Ela fica marcada como feita, sem registro de desempenho, e não entra no volume, nos recordes, na evolução nem no Anterior. Você pode preencher depois.`}
        actions={
          <>
            <Button
              variant="primary"
              onClick={() => {
                const ask = askEmpty;
                setAskEmpty(null);
                if (ask) change((s, at) => completeSet(s, ask.key, ask.setId, at, { semRegistro: true }));
              }}
            >
              Concluir sem registro
            </Button>
            <Button onClick={() => setAskEmpty(null)}>Voltar e preencher</Button>
          </>
        }
      />
      {session.rest ? <RestBar session={session} onChange={change} vibrate={state.prefs.restAlert.vibrate} /> : null}
      <ExerciseHelpSheet entry={help} onClose={() => setHelp(null)} onOpenRelated={setHelp} />
    </div>
  );
}

type Change = (fn: Parameters<typeof changeSession>[1]) => boolean;

/** Série que você pediu para concluir sem os valores que a forma de registro exige. */
interface AskEmpty {
  key: string;
  setId: string;
  text: string;
}

function SessionHeader({ session, onChange, onFinished }: { session: TrainingSession; onChange: Change; onFinished: (s: TrainingSession) => void }) {
  const services = useServices();
  const now = useNow(1000);
  const [confirmFinish, setConfirmFinish] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [busy, setBusy] = useState(false);
  const done = setsDone(session);
  const total = setsTotal(session);
  const paused = session.status === "pausada";
  // O treino livre só finaliza com ao menos uma série feita.
  const empty = done === 0 && isFreeSession(session);
  const suggested = suggestedEnd(session, now);
  const timeZone = deviceTimeZone();

  async function finish(endAt: Date) {
    setBusy(true);
    try {
      const saved = await finishActiveSession(services, endAt);
      setConfirmFinish(false);
      onFinished(saved);
    } catch (e) {
      showToast({ tone: "error", message: e instanceof Error && e.message ? e.message : "Não foi possível finalizar o treino." });
    } finally {
      setBusy(false);
    }
  }

  async function discard() {
    setBusy(true);
    try {
      await discardActiveSession(services);
      setConfirmDiscard(false);
      showToast({ tone: "success", message: "Treino descartado. Nada foi para o histórico." });
      window.location.hash = trainingHref("semana");
    } catch {
      showToast({ tone: "error", message: "Não foi possível descartar o treino." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <header className="session-head">
      <p className="session-head__program">{session.programName || "Treino"}</p>
      <div className="session-head__row">
        <h2 className="session-head__day">{session.dayName}</h2>
        <p className="session-head__clock" aria-label={`Tempo de treino ${clockLabel(elapsedSec(session, now))}${paused ? ", pausado" : ""}`}>
          <span aria-hidden="true">{clockLabel(elapsedSec(session, now))}</span>
          {paused ? <span className="session-head__paused">Pausado</span> : null}
        </p>
      </div>
      <div className="session-head__progress">
        <ProgressBar value={total > 0 ? done / total : 0} label={`${done} de ${total} séries concluídas`} />
        <p className="session-head__count">
          {done} de {plural(total, "série", "séries")}
        </p>
      </div>
      <div className="session-head__actions">
        {paused ? (
          <Button icon={<IconPlay />} onClick={() => onChange((s, at) => resumeSession(s, at))}>
            Retomar
          </Button>
        ) : (
          <Button icon={<IconPause />} onClick={() => onChange((s, at) => pauseSession(s, at))}>
            Pausar
          </Button>
        )}
        <Button variant="primary" icon={<IconCheck />} onClick={() => setConfirmFinish(true)}>
          Finalizar
        </Button>
      </div>

      <BottomSheet
        open={confirmFinish}
        onClose={() => setConfirmFinish(false)}
        dismissible={!busy}
        title="Finalizar treino?"
        description={
          done === 0
            ? empty
              ? "Conclua ao menos uma série para finalizar o treino livre. Se ele começou por engano, descarte."
              : "Nenhuma série foi concluída. Se o treino começou por engano, descarte."
            : `${done} de ${plural(total, "série concluída", "séries concluídas")}. Séries não concluídas ficam como não feitas.`
        }
        actions={
          <>
            <Button variant="primary" loading={busy} disabled={empty} onClick={() => void finish(new Date())}>
              Finalizar agora
            </Button>
            {suggested ? (
              <Button disabled={busy} onClick={() => void finish(suggested)}>
                Finalizar às {formatTime(suggested, timeZone)}
              </Button>
            ) : null}
            <Button onClick={() => setConfirmFinish(false)} disabled={busy}>
              Continuar treinando
            </Button>
          </>
        }
      >
        {suggested ? <p className="section-note">A última série foi há mais de 30 minutos. Se você esqueceu o treino aberto, finalize no horário dela mais o descanso.</p> : null}
        <Button
          variant="quiet"
          size="sm"
          disabled={busy}
          onClick={() => {
            setConfirmFinish(false);
            setConfirmDiscard(true);
          }}
        >
          Descartar treino
        </Button>
      </BottomSheet>
      <ConfirmSheet
        open={confirmDiscard}
        title="Descartar este treino?"
        description="As séries registradas neste treino são apagadas e nada vai para o histórico."
        confirmLabel="Descartar treino"
        busy={busy}
        onConfirm={() => void discard()}
        onCancel={() => setConfirmDiscard(false)}
      />
    </header>
  );
}

interface CardProps {
  exercise: SessionExercise;
  index: number;
  previous: SessionExercise | undefined;
  help: CatalogEntry | undefined;
  onHelp: (entry: CatalogEntry) => void;
  onChange: Change;
  onAskEmpty: (ask: AskEmpty) => void;
  /** Treino livre com mais de um exercício: dá para tirar este. */
  onRemove?: (exercise: SessionExercise) => void;
}

/** A carga da parte da série é a sugestão (registro equivalente ou carga planejada), ainda não confirmada? */
function isSuggested(e: SessionExercise, set: SessionSet, index: number, entry: SetEntry, previous: SessionExercise | undefined): boolean {
  if (set.done || entry.load === null) return false;
  return entry.load === suggestedLoad(entry.part, e.planned[index], index, previous);
}

/** De onde vêm as cargas sugeridas do cartão: registro equivalente, carga planejada na ficha, ou ambos. */
function suggestionLegend(e: SessionExercise, previous: SessionExercise | undefined): string | null {
  let fromRecord = false;
  let fromPlan = false;
  e.sets.forEach((set, i) => {
    if (!set.entries.some((x) => isSuggested(e, set, i, x, previous))) return;
    if (equivalentSet(previous, i)) fromRecord = true;
    else fromPlan = true;
  });
  if (!fromRecord && !fromPlan) return null;
  const source = fromRecord && fromPlan ? "do último registro deste dia ou da carga planejada na ficha" : fromRecord ? "do último registro deste dia" : "da carga planejada na ficha";
  return `Carga em cinza é sugestão ${source}. Ao concluir a série, ela vale como confirmada.`;
}

function ExerciseCard({ exercise: e, previous, help, onHelp, onChange, onAskEmpty, onRemove }: CardProps) {
  const done = e.sets.filter((s) => s.done).length;
  const legend = suggestionLegend(e, previous);
  const plan = setsLabel({ measure: e.measure, technique: e.technique, restSec: e.restSec, notes: e.notes, loadStep: e.loadStep, sets: e.planned });
  const unit = e.measure === "tempo" ? "s" : "reps";
  const loadHead = e.measure === "carga-reps" ? "kg" : "+kg";
  const lastOpen = [...e.sets].reverse().find((s) => !s.done);
  const complete = done === e.sets.length;

  return (
    <section className={complete ? "sx sx--done" : "sx"} aria-label={e.name}>
      <div className="sx__head">
        <div className="sx__title">
          <h3 className="sx__name">{e.name}</h3>
          <p className="sx__plan">
            <span className="sx__sets">{plan}</span>
            <span>{e.restSec > 0 ? `descanso ${restLabel(e.restSec)}` : "sem descanso"}</span>
            <span>{MUSCLE_GROUP_LABELS[e.group]}</span>
          </p>
        </div>
        {help ? (
          <button type="button" className="icon-btn" aria-label={`Ajuda de ${e.name}`} title="Ajuda" onClick={() => onHelp(help)}>
            <IconHelp aria-hidden="true" />
          </button>
        ) : null}
      </div>
      {e.notes ? <p className="sx__notes">{e.notes}</p> : null}
      <div className="sx__table" role="table" aria-label={`Séries de ${e.name}`}>
        <div className="sx__row sx__row--head" role="row">
          <span role="columnheader">Série</span>
          <span role="columnheader">Anterior</span>
          <span role="columnheader">{loadHead}</span>
          <span role="columnheader">{unit}</span>
          <span role="columnheader" className="sx__check-head">
            <span className="visually-hidden">Concluída</span>
          </span>
        </div>
        {e.sets.map((set, i) => (
          <SetRows
            key={set.id}
            exercise={e}
            set={set}
            index={i}
            label={setLabel(e.sets, i)}
            previous={equivalentSet(previous, i)}
            previousExercise={previous}
            onChange={onChange}
            onAskEmpty={onAskEmpty}
          />
        ))}
      </div>
      {legend ? <p className="sx__legend">{legend}</p> : null}
      <div className="sx__foot">
        <Button size="sm" variant="quiet" onClick={() => onChange((s, at) => addSet(s, e.key, at, () => crypto.randomUUID(), previous))}>
          + Série
        </Button>
        <Button size="sm" variant="quiet" icon={<IconMinus />} disabled={!lastOpen || e.sets.length <= 1} onClick={() => lastOpen && onChange((s, at) => removeSet(s, e.key, lastOpen.id, at))}>
          Tirar série
        </Button>
        {onRemove ? (
          <Button size="sm" variant="quiet" onClick={() => onRemove(e)}>
            Tirar exercício
          </Button>
        ) : null}
      </div>
    </section>
  );
}

/** Rótulo da série: aquecimentos como "A", séries de trabalho numeradas. */
function setLabel(sets: readonly SessionSet[], index: number): string {
  const set = sets[index] as SessionSet;
  if (set.warmup) return "A";
  return String(sets.slice(0, index + 1).filter((s) => !s.warmup).length);
}

/** Meta da série como dica no campo vazio ("8–20", "10", "30 s"); séries extras usam a última meta. */
function targetHint(e: SessionExercise, index: number): string {
  const planned = e.planned[index] ?? e.planned[e.planned.length - 1];
  const t = planned?.target;
  if (!t) return "";
  return t.min === t.max ? `${t.min}` : `${t.min}–${t.max}`;
}

function entryText(entry: SetEntry | undefined, measure: SessionExercise["measure"]): string | null {
  if (!entry) return null;
  const amount = measure === "tempo" ? (entry.seconds === null ? null : `${entry.seconds} s`) : entry.reps === null ? null : String(entry.reps);
  if (amount === null) return null;
  return entry.load !== null && entry.load > 0 ? `${formatLoad(entry.load)} × ${amount}` : amount;
}

interface SetRowsProps {
  exercise: SessionExercise;
  set: SessionSet;
  index: number;
  label: string;
  /** A mesma série no registro equivalente, só se ela tiver registro. */
  previous: SessionSet | undefined;
  previousExercise: SessionExercise | undefined;
  onChange: Change;
  onAskEmpty: (ask: AskEmpty) => void;
}

function SetRows({ exercise: e, set, index, label, previous, previousExercise, onChange, onAskEmpty }: SetRowsProps) {
  const unrecorded = isUnrecordedSet(set, e.measure);
  const toggle = () => {
    if (set.done) {
      onChange((s, at) => uncompleteSet(s, e.key, set.id, at));
      return;
    }
    const missing = missingValues(set, e.measure);
    if (missing.length > 0) {
      onAskEmpty({ key: e.key, setId: set.id, text: `A série ${label} de ${e.name} está ${missingLabel(missing)}.` });
      return;
    }
    onChange((s, at) => completeSet(s, e.key, set.id, at));
  };
  const rowClass = !set.done ? "sx__row" : unrecorded ? "sx__row sx__row--done sx__row--empty" : "sx__row sx__row--done";
  const checkClass = !set.done ? "sx__check" : unrecorded ? "sx__check sx__check--empty" : "sx__check sx__check--done";
  return (
    <>
      {set.entries.map((entry, n) => {
        const prev = previous?.entries.find((x) => x.part === entry.part) ?? (n === 0 ? previous?.entries[0] : undefined);
        const prevText = entryText(prev, e.measure);
        const part = PART_LABELS[entry.part];
        const name = `série ${label}${part ? ` ${part}` : ""}`;
        return (
          <div key={entry.part} className={rowClass} role="row">
            <span role="cell" className="sx__n">
              {n === 0 ? label : ""}
              {part ? <span className="sx__part">{part}</span> : null}
            </span>
            <span role="cell">
              {prevText && prev ? (
                <button
                  type="button"
                  className="sx__prev"
                  aria-label={`Usar o anterior na ${name}: ${prevText}`}
                  disabled={set.done}
                  onClick={() => onChange((s, at) => updateEntry(s, e.key, set.id, entry.part, e.measure === "tempo" ? { load: prev.load, seconds: prev.seconds } : { load: prev.load, reps: prev.reps }, at))}
                >
                  {prevText}
                </button>
              ) : (
                <span className="sx__prev sx__prev--none" aria-label="Sem registro anterior">
                  —
                </span>
              )}
            </span>
            <span role="cell">
              <NumberCell
                label={`${e.measure === "carga-reps" ? "Carga" : "Carga extra"} da ${name}, em kg`}
                value={entry.load}
                kind="load"
                suggested={isSuggested(e, set, index, entry, previousExercise)}
                placeholder=""
                onCommit={(load) => onChange((s, at) => updateEntry(s, e.key, set.id, entry.part, { load }, at))}
              />
            </span>
            <span role="cell">
              <NumberCell
                label={`${e.measure === "tempo" ? "Segundos" : "Repetições"} da ${name}`}
                value={e.measure === "tempo" ? entry.seconds : entry.reps}
                kind={e.measure === "tempo" ? "seconds" : "reps"}
                suggested={false}
                placeholder={targetHint(e, index)}
                onCommit={(v) => onChange((s, at) => updateEntry(s, e.key, set.id, entry.part, e.measure === "tempo" ? { seconds: v } : { reps: v }, at))}
              />
            </span>
            <span role="cell" className="sx__check-cell">
              {n === 0 ? (
                <button
                  type="button"
                  className={checkClass}
                  aria-pressed={set.done}
                  aria-label={set.done ? `Desfazer ${name}${unrecorded ? " (sem registro)" : ""}` : `Concluir ${name}`}
                  onClick={toggle}
                >
                  {unrecorded ? <IconMinus aria-hidden="true" /> : <IconCheck aria-hidden="true" />}
                </button>
              ) : null}
            </span>
          </div>
        );
      })}
      {unrecorded ? (
        <div className="sx__row sx__row--flag" role="row">
          <span role="cell" className="sx__flag">
            Série {label} sem registro: não conta no volume, nos recordes nem na evolução. Preencha para registrar.
          </span>
        </div>
      ) : null}
    </>
  );
}

interface NumberCellProps {
  label: string;
  value: number | null;
  kind: "load" | "reps" | "seconds";
  /** Valor sugerido, ainda não confirmado: aparece apagado. */
  suggested: boolean;
  /** Dica no campo vazio (a meta de repetições); nunca vira valor. */
  placeholder: string;
  onCommit: (value: number | null) => boolean;
}

const textOf = (kind: NumberCellProps["kind"], v: number | null) => (kind === "load" ? loadInputText(v) : v === null ? "" : String(v));
const parserOf = (kind: NumberCellProps["kind"]) => (kind === "load" ? parseLoad : kind === "reps" ? parseReps : parseSeconds);

/** Campo numérico que grava a cada digitação válida; texto inválido fica marcado e não é gravado. */
function NumberCell({ label, value, kind, suggested, placeholder, onCommit }: NumberCellProps) {
  const [text, setText] = useState(() => textOf(kind, value));
  const [error, setError] = useState<string | null>(null);
  const focused = useRef(false);

  // Mudança vinda de fora (anterior, outra aba): o campo acompanha se não estiver sendo editado.
  useEffect(() => {
    if (focused.current) return;
    const parsed = parserOf(kind)(text);
    if (!parsed.ok || parsed.value !== value) {
      setText(textOf(kind, value));
      setError(null);
    }
  }, [value]);

  return (
    <input
      className={error ? "sx__input sx__input--error" : suggested ? "sx__input sx__input--suggested" : "sx__input"}
      type="text"
      inputMode={kind === "load" ? "decimal" : "numeric"}
      enterKeyHint="next"
      autoComplete="off"
      aria-label={label}
      aria-invalid={error !== null}
      title={error ?? (suggested ? "Carga sugerida, ainda não confirmada" : undefined)}
      placeholder={placeholder}
      value={text}
      onFocus={(ev) => {
        focused.current = true;
        ev.currentTarget.select();
      }}
      onBlur={() => {
        focused.current = false;
        if (error) {
          showToast({ tone: "error", message: error });
          setText(textOf(kind, value));
          setError(null);
        }
      }}
      onChange={(ev) => {
        const next = ev.target.value;
        setText(next);
        const parsed = parserOf(kind)(next);
        if (!parsed.ok) {
          setError(parsed.error);
          return;
        }
        setError(null);
        if (parsed.value !== value && !onCommit(parsed.value)) setText(textOf(kind, value));
      }}
    />
  );
}

function RestBar({ session, onChange, vibrate }: { session: TrainingSession; onChange: Change; vibrate: boolean }) {
  const now = useNow(250);
  const rest = session.rest;
  const alerted = useRef<string | null>(null);
  const over = rest ? isRestOver(rest, now) : false;
  const remaining = rest ? Math.ceil(restRemainingMs(rest, now) / 1000) : 0;
  const running = rest?.endsAt !== null;

  // Vibra uma vez quando o descanso termina (se permitido nos Ajustes e no aparelho).
  useEffect(() => {
    if (!rest || !over || rest.endsAt === null || alerted.current === rest.endsAt) return;
    alerted.current = rest.endsAt;
    if (vibrate && typeof navigator.vibrate === "function") navigator.vibrate([200, 100, 200]);
  }, [over, rest?.endsAt]);

  const progress = useMemo(() => (rest && rest.totalSec > 0 ? 1 - remaining / rest.totalSec : 1), [remaining, rest?.totalSec]);
  if (!rest) return null;
  return (
    <div className={over ? "rest-bar rest-bar--over" : "rest-bar"} role="status" aria-label={over ? "Descanso terminado" : `Descanso: ${clockLabel(remaining)}`}>
      <ProgressBar value={progress} label="Descanso" />
      <div className="rest-bar__row">
        <p className="rest-bar__time">
          <span className="rest-bar__label">{over ? "Descanso terminado" : running ? "Descanso" : "Descanso pausado"}</span>
          {over ? null : <strong>{clockLabel(remaining)}</strong>}
        </p>
        <div className="rest-bar__actions">
          {over ? null : (
            <>
              <Button size="sm" onClick={() => onChange((s, at) => adjustSessionRest(s, -15, at))} aria-describedby={undefined}>
                −15 s
              </Button>
              <Button size="sm" onClick={() => onChange((s, at) => adjustSessionRest(s, 15, at))}>
                +15 s
              </Button>
            </>
          )}
          <Button size="sm" variant={over ? "primary" : "secondary"} onClick={() => onChange((s, at) => skipRest(s, at))}>
            {over ? "Fechar" : "Pular"}
          </Button>
        </div>
      </div>
    </div>
  );
}
