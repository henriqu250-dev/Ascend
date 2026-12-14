// Recordes (PR) — 14/12/2026: no fim da Semana, todos os recordes batidos (quando, exercício, o que bateu), e no fim
// de cada treino os recordes daquele treino. Calculados do histórico (domain/training/prs.ts).
import { useEffect, useState } from "react";
import { useServices } from "../../app/services.ts";
import { plural } from "../../domain/shared/format.ts";
import { personalRecords, recordText, sessionRecords, type PersonalRecord, type RecordKind } from "../../domain/training/prs.ts";
import type { TrainingSession } from "../../domain/training/types.ts";
import { formatDayShort } from "../../domain/time/dates.ts";
import { Button, Section } from "../../ui/index.ts";
import { IconRecord } from "../../ui/icons.ts";
import { useTraining } from "./state.ts";

const KIND_LABELS: Record<RecordKind, string> = { carga: "Carga", repeticoes: "Repetições", tempo: "Tempo" };
const FIRST_SHOWN = 10;

function RecordRow({ r, showDate }: { r: PersonalRecord; showDate: boolean }) {
  return (
    <li className="record-row">
      <IconRecord className="record-row__icon" aria-hidden="true" />
      <span className="record-row__text">
        <span className="record-row__name">{r.exerciseName}</span>
        <span className="record-row__detail num">
          {KIND_LABELS[r.kind]}: {recordText(r)}
        </span>
      </span>
      {showDate ? <span className="record-row__date num">{formatDayShort(r.dayKey)}</span> : null}
    </li>
  );
}

/** Todos os recordes, dos mais recentes primeiro (Treino → Semana, no fim). */
export function RecordsSection() {
  const services = useServices();
  const { recentSessions } = useTraining();
  const [records, setRecords] = useState<PersonalRecord[] | null>(null);
  const [all, setAll] = useState(false);

  // Relê quando um treino termina (a lista de recentes muda).
  useEffect(() => {
    let alive = true;
    services.training
      .sessionsInRange("0000-01-01", "9999-12-31")
      .then((sessions) => alive && setRecords(personalRecords(sessions).reverse()))
      .catch(() => alive && setRecords([]));
    return () => {
      alive = false;
    };
  }, [recentSessions]);

  if (records === null) return null;
  const shown = all ? records : records.slice(0, FIRST_SHOWN);
  return (
    <Section
      title="Recordes"
      id="recordes"
      description={
        records.length > 0
          ? `${plural(records.length, "recorde batido", "recordes batidos")}, dos mais recentes primeiro.`
          : "Quando você passar a carga ou as repetições de um exercício, o recorde aparece aqui. A primeira vez num exercício não conta: ela é a referência."
      }
    >
      {records.length > 0 ? (
        <ul className="record-list">
          {shown.map((r) => (
            <RecordRow key={`${r.sessionId}-${r.exerciseId}-${r.kind}`} r={r} showDate />
          ))}
        </ul>
      ) : null}
      {records.length > FIRST_SHOWN ? (
        <Button size="sm" variant="quiet" onClick={() => setAll((v) => !v)}>
          {all ? "Mostrar menos" : `Ver todos (${records.length})`}
        </Button>
      ) : null}
    </Section>
  );
}

/** Recordes de um treino concluído (fim do treino e detalhe no histórico); some quando não há. */
export function SessionRecords({ session }: { session: TrainingSession }) {
  const services = useServices();
  const [records, setRecords] = useState<PersonalRecord[] | null>(null);

  useEffect(() => {
    let alive = true;
    const ids = [...new Set(session.exercises.map((e) => e.exerciseId))];
    Promise.all(ids.map((id) => services.training.sessionsWithExercise(id)))
      .then((lists) => {
        if (!alive) return;
        const history = [...new Map(lists.flat().map((s) => [s.id, s] as const)).values()];
        setRecords(sessionRecords(history, session));
      })
      .catch(() => alive && setRecords([]));
    return () => {
      alive = false;
    };
  }, [session.id, session.revision]);

  if (!records || records.length === 0) return null;
  return (
    <section className="session-records" aria-label="Recordes deste treino">
      <h3 className="session-records__title">{plural(records.length, "recorde neste treino", "recordes neste treino")}</h3>
      <ul className="record-list">
        {records.map((r) => (
          <RecordRow key={`${r.exerciseId}-${r.kind}`} r={r} showDate={false} />
        ))}
      </ul>
    </section>
  );
}
