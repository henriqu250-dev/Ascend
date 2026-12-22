// A conversa com um morador (RPG, Etapa 2): a vila oficial, o personagem da prancha oficial e o balão que sai dele. Enquanto
// ela está aberta, o combate não está na tela; a barra de abas continua livre, e voltar ao Jogo retoma a conversa.
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { embeddedText } from "../../../app/embedded.ts";
import { useServices } from "../../../app/services.ts";
import { settingsStore } from "../../../app/state.ts";
import { ATTRIBUTE_NAMES } from "../../../domain/game/attributes.ts";
import { chatTalk, checkTalk, doneLine, nextBeat, offerTalk, type TalkContext } from "../../../domain/game/dialogos.ts";
import { isOffer, type MissionRecord, type NpcId } from "../../../domain/game/missoes.ts";
import { missionById, NPCS } from "../../../domain/game/missoes-lista.ts";
import { plural } from "../../../domain/shared/format.ts";
import { dayPeriod, deviceTimeZone, formatDayCompact, logicalDayKey } from "../../../domain/time/dates.ts";
import { stepMission } from "./actions.ts";
import "./Missions.css";

const VILA = "game/missoes/vila.png";
const art = (file: string) => embeddedText(file) ?? new URL(file, document.baseURI).href;
export const npcArt = (id: NpcId) => art(`game/missoes/npcs/${id}.png`);

const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** O texto aparecendo aos poucos, no ritmo de quem fala, depois de `wait` ms; `finish` mostra tudo. */
function useTyped(text: string, npc: NpcId, wait: number): { shown: string; done: boolean; finish: () => void } {
  const [n, setN] = useState(() => (calm() ? text.length : 0));
  useEffect(() => {
    if (n >= text.length) return;
    const beat = nextBeat(text, n, npc);
    const id = setTimeout(() => setN(beat.to), n === 0 ? wait : beat.wait);
    return () => clearTimeout(id);
  }, [text, n, npc, wait]);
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
  const typed = useTyped(text, npc, wait);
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

/** O momento da conversa. Lido uma vez, ao começar: a fala não muda no meio se o jogo recarregar por trás. */
function talkContext(records: readonly MissionRecord[]): TalkContext {
  const [now, tz] = [new Date(), deviceTimeZone()];
  return { today: logicalDayKey(now, tz), period: dayPeriod(now, tz), records, name: settingsStore.get()?.displayName ?? "" };
}

/** Quantas vezes cada morador já foi procurado desde que o app abriu: para não ouvir a mesma fala duas vezes seguidas. */
const visits = new Map<NpcId, number>();
function visit(npc: NpcId): number {
  const n = visits.get(npc) ?? 0;
  visits.set(npc, n + 1);
  return n;
}

const Reply = ({ children, main = false, disabled, onClick }: { children: ReactNode; main?: boolean; disabled?: boolean; onClick: () => void }) => (
  <button type="button" className={main ? "talk__button talk__button--main" : "talk__button"} disabled={disabled} onClick={onClick}>
    {children}
  </button>
);

interface SceneProps {
  record: MissionRecord;
  records: readonly MissionRecord[];
}

/** A oferta: a recepção, o pedido com as palavras dele, a missão com a recompensa, e a resposta à sua escolha. */
export function MissionTalk({ record, records, onClose }: SceneProps & { onClose: () => void }) {
  const services = useServices();
  const mission = missionById(record.mission);
  const [lines] = useState(() => offerTalk(record, talkContext(records)));
  const [step, setStep] = useState<"chegada" | "pedido" | "motivo" | "missao" | "aceitar" | "recusar" | "perdida">("chegada");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const note = useId();

  useEffect(() => {
    void stepMission(services, record.id, "apresentar").catch(() => undefined);
  }, [services, record.id]);

  const reply = async (choice: "aceitar" | "recusar") => {
    if (busy) return;
    setBusy(true);
    setError(false);
    try {
      const { record: now, changed } = await stepMission(services, record.id, choice);
      // Outra aba já respondeu, ou o prazo passou com a conversa aberta.
      setStep(changed ? choice : !isOffer(now) && now.status === (choice === "aceitar" ? "aceita" : "recusada") ? choice : "perdida");
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  };

  const text = {
    chegada: lines.opening,
    pedido: lines.pitch,
    motivo: lines.why ?? "",
    missao: "",
    aceitar: lines.accepted,
    recusar: lines.declined,
    perdida: "Ih, esse pedido já passou. Amanhã alguém da vila aparece com outro.",
  }[step];
  const next = step === "chegada" ? "pedido" : step === "pedido" || step === "motivo" ? "missao" : null;

  return (
    <Talk
      npc={record.npc}
      label={`${NPCS[record.npc].name} tem uma missão`}
      step={step}
      text={text}
      replies={(typed) =>
        step === "missao" ? (
          <>
            <Reply disabled={busy} onClick={() => void reply("recusar")}>
              Recusar
            </Reply>
            <Reply main disabled={busy} onClick={() => void reply("aceitar")}>
              Aceitar
            </Reply>
          </>
        ) : (
          <>
            {step === "pedido" && lines.why ? <Reply onClick={() => typed && setStep("motivo")}>Por que isso?</Reply> : null}
            <Reply main onClick={() => (next ? typed && setStep(next) : onClose())}>
              Continuar
            </Reply>
          </>
        )
      }
    >
      {step === "missao" ? (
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

/** Procurar quem está esperando a missão: ele pergunta como vai, e dá para concluir ali mesmo, confirmando. */
export function MissionCheck({ record, records, busy, onFinish, onClose }: SceneProps & { busy: boolean; onFinish: () => void; onClose: () => void }) {
  const [lines] = useState(() => checkTalk(record, talkContext(records), visit(record.npc)));
  const [step, setStep] = useState<"pergunta" | "confirma" | "ainda-nao">("pergunta");
  return (
    <Talk
      npc={record.npc}
      label={`Conversa com ${NPCS[record.npc].name}`}
      step={step}
      text={step === "pergunta" ? lines.asking : step === "confirma" ? lines.confirm : lines.notYet}
      replies={() =>
        step === "ainda-nao" ? (
          <Reply main onClick={onClose}>
            Até mais
          </Reply>
        ) : (
          <>
            <Reply disabled={busy} onClick={() => setStep("ainda-nao")}>
              Ainda não
            </Reply>
            <Reply main disabled={busy} onClick={() => (step === "pergunta" ? setStep("confirma") : onFinish())}>
              {step === "pergunta" ? "Já fiz!" : "Fiz, sim"}
            </Reply>
          </>
        )
      }
    >
      {step !== "ainda-nao" ? (
        <div className="talk__offer">
          <p className="talk__objective">{record.objective}</p>
          <p className="talk__note">{step === "pergunta" ? `${deadline(record)}.` : "A recompensa entra na hora e não pode ser desfeita."}</p>
        </div>
      ) : null}
    </Talk>
  );
}

/** Uma visita sem missão: ele recebe você e conta um causo ou dois. Não dá XP. */
export function VillagerChat({ npc, records, onClose }: { npc: NpcId; records: readonly MissionRecord[]; onClose: () => void }) {
  const [lines] = useState(() => {
    const { opening, stories } = chatTalk(npc, talkContext(records), visit(npc));
    return [opening, ...stories];
  });
  const [line, setLine] = useState(0);
  const more = line < lines.length - 1;
  return (
    <Talk
      npc={npc}
      label={`Conversa com ${NPCS[npc].name}`}
      step={line}
      text={lines[line]!}
      replies={(typed) => (
        <>
          <Reply main={!more} onClick={onClose}>
            Até mais
          </Reply>
          {more ? (
            <Reply main onClick={() => typed && setLine(line + 1)}>
              {line === 0 ? "Novidades?" : "Conte mais"}
            </Reply>
          ) : null}
        </>
      )}
    />
  );
}

/** A recompensa, depois de confirmar: o morador agradece e entrega. */
export function MissionDone({ record, records, onClose }: SceneProps & { onClose: () => void }) {
  const [text] = useState(() => doneLine(record, records));
  return (
    <Talk
      npc={record.npc}
      label="Missão concluída"
      step="done"
      text={text}
      glow
      replies={() => (
        <Reply main onClick={onClose}>
          Voltar ao jogo
        </Reply>
      )}
    >
      <div className="talk__offer talk__offer--done">
        <h2 className="talk__title">Missão concluída</h2>
        <Reward record={record} />
      </div>
    </Talk>
  );
}
