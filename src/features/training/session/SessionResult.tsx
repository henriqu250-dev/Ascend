// Resumo de um treino concluído: duração, séries, exercícios, volume e a melhor série de cada
// exercício. Mostrado ao finalizar e no detalhe do histórico. Só dados registrados, sem estimativas.
import { trainingHref } from "../../../app/router.ts";
import { plural } from "../../../domain/shared/format.ts";
import { durationLabel } from "../../../domain/training/format.ts";
import { bestSetLabel, exerciseStats, sessionSummary } from "../../../domain/training/history.ts";
import { isFreeSession, isUnrecordedSet } from "../../../domain/training/session.ts";
import { formatLoad, formatLoadKg } from "../../../domain/training/loads.ts";
import type { SessionExercise, SetEntry, TrainingSession } from "../../../domain/training/types.ts";
import { deviceTimeZone, formatDayLong, formatTime } from "../../../domain/time/dates.ts";
import { LinkButton } from "../../../ui/index.ts";
import { SessionRecords } from "../RecordsSection.tsx";
import { IconChart, IconCheck } from "../../../ui/icons.ts";

/** Tela mostrada logo depois de finalizar. */
export function SessionResult({ session }: { session: TrainingSession }) {
  return (
    <div className="screen-stack">
      <div className="result-head">
        <p className="result-head__label">
          <IconCheck aria-hidden="true" /> Treino concluído
        </p>
        <h2 className="result-head__day">{session.dayName}</h2>
      </div>
      <SessionRecords session={session} />
      <SessionDetail session={session} />
      <div className="toolbar">
        <LinkButton variant="primary" href={trainingHref("historico")}>
          Ver histórico
        </LinkButton>
        <LinkButton href={trainingHref("semana")}>Voltar à semana</LinkButton>
      </div>
    </div>
  );
}

const amountOf = (x: SetEntry, measure: SessionExercise["measure"]) => (measure === "tempo" ? (x.seconds === null ? "—" : `${x.seconds} s`) : x.reps === null ? "—" : `${x.reps}`);

function setText(entries: readonly SetEntry[], measure: SessionExercise["measure"]): string {
  return entries
    .map((x) => {
      const side = x.part === "esquerdo" ? "E " : x.part === "direito" ? "D " : "";
      return x.load !== null && x.load > 0 ? `${side}${formatLoad(x.load)} kg × ${amountOf(x, measure)}` : `${side}${amountOf(x, measure)}${measure === "tempo" ? "" : " reps"}`;
    })
    .join(" · ");
}

/** Série concluída sem registro: o que existe aparece entre parênteses, sem completar nada. */
function unrecordedText(entries: readonly SetEntry[], measure: SessionExercise["measure"]): string {
  const any = entries.some((x) => x.load !== null || x.reps !== null || x.seconds !== null);
  return any ? `Sem registro (${setText(entries, measure)})` : "Sem registro";
}

/** Resumo do exercício no treino: séries registradas, melhor série e as sem registro. */
function exerciseMeta(done: number, recorded: number, unrecorded: number, best: string | null): string {
  if (done === 0) return "Não feito";
  if (recorded === 0) return unrecorded > 0 ? plural(unrecorded, "série sem registro", "séries sem registro") : "Só aquecimento";
  return `${plural(recorded, "série", "séries")}${best ? `, melhor ${best}` : ""}${unrecorded > 0 ? `, ${unrecorded} sem registro` : ""}`;
}

/** Números do treino e as séries de cada exercício (também usado no histórico). */
export function SessionDetail({ session, linkExercises = true }: { session: TrainingSession; linkExercises?: boolean }) {
  const summary = sessionSummary(session);
  const timeZone = deviceTimeZone();
  return (
    <>
      <dl className="result-stats">
        <div>
          <dt>Duração</dt>
          <dd>{session.durationSec !== null ? durationLabel(session.durationSec) : "—"}</dd>
        </div>
        <div>
          <dt>Séries</dt>
          <dd>{summary.setsDone}</dd>
          {summary.setsUnrecorded > 0 ? <dd className="result-stats__when">{summary.setsUnrecorded} sem registro</dd> : null}
        </div>
        <div>
          <dt>Exercícios</dt>
          <dd>{summary.exercisesDone}</dd>
        </div>
        <div>
          <dt>Volume</dt>
          <dd>{summary.volumeKg > 0 ? formatLoadKg(Math.round(summary.volumeKg)) : "—"}</dd>
        </div>
      </dl>
      <p className="section-note">
        {formatDayLong(session.dayKey)}, das {formatTime(new Date(session.startedAt), timeZone)}
        {session.finishedAt ? ` às ${formatTime(new Date(session.finishedAt), timeZone)}` : ""}
        {isFreeSession(session) ? ". Fora da ficha" : session.programName ? `. Ficha: ${session.programName}` : ""}. Séries e volume contam só as séries registradas, sem aquecimento; volume é a soma de carga × repetições.
      </p>
      <ul className="result-list" aria-label="Exercícios do treino">
        {session.exercises.map((e) => {
          const stats = exerciseStats(e);
          const best = bestSetLabel(stats, (kg) => `${formatLoad(kg)} kg`);
          const doneSets = e.sets.filter((s) => s.done);
          return (
            <li key={e.key} className="result-item">
              <div className="result-item__head">
                {linkExercises ? (
                  <a className="result-item__name" href={trainingHref("historico", { exercicio: e.exerciseId })}>
                    {e.name}
                    <IconChart aria-hidden="true" />
                  </a>
                ) : (
                  <span className="result-item__name">{e.name}</span>
                )}
                <span className="result-item__meta">{exerciseMeta(doneSets.length, stats.setsDone, stats.setsUnrecorded, best)}</span>
              </div>
              {doneSets.length > 0 ? (
                <ol className="result-item__sets">
                  {doneSets.map((s) => (
                    <li key={s.id} className={isUnrecordedSet(s, e.measure) ? "result-item__unrecorded" : undefined}>
                      {s.warmup ? <span className="result-item__warm">Aquecimento: </span> : null}
                      {isUnrecordedSet(s, e.measure) ? unrecordedText(s.entries, e.measure) : setText(s.entries, e.measure)}
                      {s.note ? <span className="result-item__note"> ({s.note})</span> : null}
                    </li>
                  ))}
                </ol>
              ) : null}
            </li>
          );
        })}
      </ul>
      {session.notes ? <p className="result-notes">{session.notes}</p> : null}
    </>
  );
}
