// "É a mesma atividade?": ao salvar uma tarefa com o nome de uma excluída, quem responde é o usuário (nunca o nome). A mesma
// volta como estava, com o que já rendeu; a nova começa do zero.
import { earnsAgainOn } from "./state.ts";
import { normalName, type IdentityCandidate } from "../../domain/game/journal.ts";
import type { RoutineItemInput, RoutinePeriod } from "../../domain/routine/types.ts";
import { formatDayCompact, type DayKey } from "../../domain/time/dates.ts";
import { BottomSheet, Button } from "../../ui/index.ts";
import type { IdentityChoice } from "./state.ts";

const PERIOD: Record<RoutinePeriod, string> = { dia: "do Diário", semana: "do Semanal", mes: "do Mensal" };

/** O que esta tarefa era e o que acontece com o XP se for a mesma. */
function about(c: IdentityCandidate, input: RoutineItemInput, today: DayKey): string {
  const parts = [`Era ${c.period ? `${PERIOD[c.period]}, excluída` : "uma tarefa excluída"} ${c.deletedOn === today ? "hoje" : `em ${formatDayCompact(c.deletedOn)}`}${normalName(c.name) === normalName(input.name) ? "" : ", e já teve este nome"}.`];
  const from = earnsAgainOn(c, input.period);
  parts.push(from > today ? `Já rendeu XP neste período: volta a render em ${formatDayCompact(from)}.` : "Continua o histórico dela.");
  return parts.join(" ");
}

export interface SameActivitySheetProps {
  open: boolean;
  ask: { input: RoutineItemInput; candidates: IdentityCandidate[] } | null;
  today: DayKey;
  busy: boolean;
  onAnswer: (identity: IdentityChoice) => void;
  onBack: () => void;
}

export function SameActivitySheet({ open, ask, today, busy, onAnswer, onBack }: SameActivitySheetProps) {
  return (
    <BottomSheet
      open={open}
      onClose={onBack}
      dismissible={!busy}
      title="É a mesma atividade?"
      description={ask ? `O nome "${ask.input.name}" lembra o de uma tarefa que você excluiu.` : undefined}
      actions={
        <Button fullWidth disabled={busy} onClick={onBack}>
          Voltar
        </Button>
      }
    >
      <ul className="routine-same">
        {ask?.candidates.map((c) => (
          <li key={c.activity}>
            <Button variant="secondary" fullWidth disabled={busy} onClick={() => onAnswer({ continues: c.activity })}>
              {`É a mesma: ${c.name}`}
            </Button>
            <p className="field__hint">{about(c, ask.input, today)}</p>
          </li>
        ))}
        <li>
          <Button variant="secondary" fullWidth disabled={busy} onClick={() => onAnswer({ continues: null })}>
            É uma nova atividade
          </Button>
          <p className="field__hint">Começa do zero, com XP próprio. Escolha só se for outra coisa com o mesmo nome.</p>
        </li>
      </ul>
    </BottomSheet>
  );
}
