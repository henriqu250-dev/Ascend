// A conversa com um morador (RPG, Etapa 2): a vila oficial, o personagem da prancha oficial e o balão que sai dele. Enquanto
// ela está aberta, o combate não está na tela; a barra de abas continua livre, e voltar ao Jogo retoma a conversa.
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { embeddedText } from "../../../app/embedded.ts";
import { useServices } from "../../../app/services.ts";
import { ATTRIBUTE_NAMES } from "../../../domain/game/attributes.ts";
import { isOffer, type MissionRecord, type NpcId } from "../../../domain/game/missoes.ts";
import { missionById, NPCS } from "../../../domain/game/missoes-lista.ts";
import { plural } from "../../../domain/shared/format.ts";
import { formatDayCompact } from "../../../domain/time/dates.ts";
import { stepMission } from "./actions.ts";
import "./Missions.css";

const VILA = "game/missoes/vila.png";
const art = (file: string) => embeddedText(file) ?? new URL(file, document.baseURI).href;
export const npcArt = (id: NpcId) => art(`game/missoes/npcs/${id}.png`);

const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** O texto aparecendo aos poucos, depois de `wait` ms; `finish` mostra tudo. */
function useTyped(text: string, wait: number): { shown: string; done: boolean; finish: () => void } {
  const [n, setN] = useState(() => (calm() ? text.length : 0));
  useEffect(() => {
    if (n >= text.length) return;
    const id = setTimeout(() => setN(Math.min(text.length, n + 2)), n === 0 ? wait : 28);
    return () => clearTimeout(id);
  }, [text, n, wait]);
  return { shown: text.slice(0, n), done: n >= text.length, finish: () => setN(text.length) };
}

interface TalkProps {
  npc: NpcId;
  label: string;
  /** Muda a cada fala: o balão novo surge da boca do personagem, que continua no lugar. */
  step: string | number;
  text?: string;
  /** O que vem no balão junto com a fala: o pedido ou a recompensa. */
  children?: ReactNode;
  /** As respostas do jogador, fora do balão. */
  replies: (typed: boolean) => ReactNode;
  glow?: boolean;
}

/** A cena: a vila, o morador, o balão que sai dele e as respostas do jogador. */
function Talk({ npc, label, step, text = "", children, replies, glow = false }: TalkProps) {
  return (
    <div className="talk" role="dialog" aria-label={label}>
      <img className="talk__scene" src={art(VILA)} alt="" />
      <div className="talk__stage">
        <Balloon key={step} npc={npc} text={text} replies={replies}>
          {children}
        </Balloon>
        <div className="talk__cast" data-glow={glow || undefined}>
          <img className="talk__npc" src={npcArt(npc)} alt="" />
        </div>
      </div>
    </div>
  );
}

function Balloon({ npc, text, children, replies }: { npc: NpcId; text: string; children?: ReactNode; replies: (typed: boolean) => ReactNode }) {
  // na primeira fala, o personagem aparece antes do balão
  const [wait] = useState(() => (document.querySelector(".talk") ? 120 : 700));
  const typed = useTyped(text, wait);
  const box = useRef<HTMLDivElement | null>(null);
  useEffect(() => box.current?.focus({ preventScroll: true }), []);
  return (
    <div className="talk__say">
      <div className="talk__balloon" data-first={wait > 120 || undefined} ref={box} tabIndex={-1} onClick={typed.finish}>
        <p className="talk__name">{NPCS[npc].name}</p>
        <svg className="talk__tail" viewBox="0 0 34 26" width="34" height="26" aria-hidden="true">
          <path d="M3 2C5 11 10 19 20 24C19 16 23 8 30 2" />
        </svg>
        <div className="talk__body">
          {text ? (
            <p className="talk__text">
              <span className="visually-hidden" role="status">
                {text}
              </span>
              <span aria-hidden="true">
                {typed.shown}
                <span className="talk__rest">{text.slice(typed.shown.length)}</span>
              </span>
            </p>
          ) : null}
          {children}
        </div>
      </div>
      {/* o primeiro toque completa a fala; o seguinte responde */}
      <div className="talk__replies" onClick={typed.finish}>
        {replies(typed.done)}
      </div>
    </div>
  );
}

export function Reward({ record }: { record: Pick<MissionRecord, "xp" | "coins" | "attribute"> }) {
  return (
    <ul className="talk__reward" aria-label="Recompensa">
      <li data-kind="xp">+{record.xp} XP</li>
      <li data-kind="attribute">{ATTRIBUTE_NAMES[record.attribute]}</li>
      {record.coins > 0 ? <li data-kind="coins">+{plural(record.coins, "moeda", "moedas")}</li> : null}
    </ul>
  );
}

export const deadline = (r: MissionRecord): string => (r.expiresOn === null ? "Sem prazo" : r.expiresOn === r.day ? "Até o fim do dia" : `Até ${formatDayCompact(r.expiresOn)}`);

/** A oferta: as falas, depois o pedido com a recompensa, aceitar ou recusar, e a resposta do personagem. */
export function MissionTalk({ record, onClose }: { record: MissionRecord; onClose: () => void }) {
  const services = useServices();
  const mission = missionById(record.mission);
  const lines = mission?.lines.offer ?? [record.objective];
  const [line, setLine] = useState(0);
  const [answer, setAnswer] = useState<"aceitar" | "recusar" | "perdida" | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const asking = line >= lines.length;
  const note = useId();

  useEffect(() => {
    void stepMission(services, record.id, "apresentar").catch(() => undefined);
  }, [services, record.id]);

  const reply = async (step: "aceitar" | "recusar") => {
    if (busy) return;
    setBusy(true);
    setError(false);
    try {
      const { record: now, changed } = await stepMission(services, record.id, step);
      // Outra aba já respondeu, ou o prazo passou com a conversa aberta.
      setAnswer(changed ? step : !isOffer(now) && now.status === (step === "aceitar" ? "aceita" : "recusada") ? step : "perdida");
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  };

  const text: string | undefined =
    answer === "aceitar"
      ? (mission?.lines.accepted ?? "Combinado!")
      : answer === "recusar"
        ? (mission?.lines.declined ?? "Tudo bem, fica para outro dia.")
        : answer === "perdida"
          ? "Esta missão não está mais disponível. Amanhã tem outra."
          : lines[line];

  return (
    <Talk
      npc={record.npc}
      label={`${NPCS[record.npc].name} tem uma missão`}
      step={answer ?? line}
      text={text}
      replies={(typed) =>
        answer || !asking ? (
          <button type="button" className="talk__button talk__button--main" onClick={answer ? onClose : () => typed && setLine(line + 1)}>
            Continuar
          </button>
        ) : (
          <>
            <button type="button" className="talk__button" disabled={busy} onClick={() => void reply("recusar")}>
              Recusar
            </button>
            <button type="button" className="talk__button talk__button--main" disabled={busy} onClick={() => void reply("aceitar")}>
              Aceitar
            </button>
          </>
        )
      }
    >
      {asking && !answer ? (
        <div className="talk__offer">
          <h2 className="talk__title">{record.title}</h2>
          <p className="talk__objective" aria-describedby={mission?.note ? note : undefined}>
            {record.objective}
          </p>
          {mission?.note ? (
            <p className="talk__note" id={note}>
              {mission.note}
            </p>
          ) : null}
          <Reward record={record} />
          <p className="talk__note">{deadline(record)}. Não concluir não tira nada.</p>
          {error ? (
            <p className="talk__error" role="alert">
              Não deu para salvar agora. Tente de novo.
            </p>
          ) : (
            <p className="talk__ask">Posso contar com você?</p>
          )}
        </div>
      ) : null}
    </Talk>
  );
}

/** A recompensa, depois de confirmar: o morador agradece e entrega. */
export function MissionDone({ record, onClose }: { record: MissionRecord; onClose: () => void }) {
  return (
    <Talk
      npc={record.npc}
      label="Missão concluída"
      step="done"
      text={missionById(record.mission)?.lines.done ?? "Muito bem!"}
      glow
      replies={() => (
        <button type="button" className="talk__button talk__button--main" onClick={onClose}>
          Voltar ao jogo
        </button>
      )}
    >
      <div className="talk__offer talk__offer--done">
        <h2 className="talk__title">Missão concluída</h2>
        <Reward record={record} />
      </div>
    </Talk>
  );
}
