// A conversa com um morador (RPG, Etapa 2): a vila oficial, o personagem da prancha oficial e a caixa de fala. Enquanto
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

/** O texto aparecendo aos poucos; `finish` mostra tudo. */
function useTyped(text: string): { shown: string; done: boolean; finish: () => void } {
  const [state, setState] = useState({ text, n: calm() ? text.length : 0 });
  const n = state.text === text ? state.n : calm() ? text.length : 0;
  useEffect(() => {
    if (n >= text.length) return;
    const id = setTimeout(() => setState({ text, n: Math.min(text.length, n + 2) }), 28);
    return () => clearTimeout(id);
  }, [text, n]);
  return { shown: text.slice(0, n), done: n >= text.length, finish: () => setState({ text, n: text.length }) };
}

/** A cena: cenário, personagem e o que vem embaixo dele. */
function Stage({ npc, label, children, glow = false }: { npc: NpcId; label: string; children: ReactNode; glow?: boolean }) {
  return (
    <div className="talk" role="dialog" aria-label={label}>
      <img className="talk__scene" src={art(VILA)} alt="" />
      <div className="talk__cast" data-glow={glow || undefined}>
        <img className="talk__npc" src={npcArt(npc)} alt="" />
      </div>
      {children}
    </div>
  );
}

/** A caixa de fala. Sem `text`, é só o conteúdo (o pedido). */
function Box({ name, text = "", children }: { name: string; text?: string; children: (done: boolean) => ReactNode }) {
  const typed = useTyped(text);
  const box = useRef<HTMLDivElement | null>(null);
  useEffect(() => box.current?.focus({ preventScroll: true }), []);
  return (
    <div className="talk__box" ref={box} tabIndex={-1} onClick={typed.finish}>
      <p className="talk__name">{name}</p>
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
        {children(typed.done)}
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
    <Stage npc={record.npc} label={`${NPCS[record.npc].name} tem uma missão`}>
      <Box key={answer ?? line} name={NPCS[record.npc].name} text={text}>
        {(done) =>
          answer ? (
            <button type="button" className="talk__button talk__button--main" onClick={onClose}>
              Continuar
            </button>
          ) : !asking ? (
            <button type="button" className="talk__button talk__button--main" onClick={() => done && setLine(line + 1)}>
              Continuar
            </button>
          ) : (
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
              <p className="talk__deadline">{deadline(record)}. Não concluir não tira nada.</p>
              {error ? (
                <p className="talk__error" role="alert">
                  Não deu para salvar agora. Tente de novo.
                </p>
              ) : null}
              <div className="talk__actions">
                <button type="button" className="talk__button" disabled={busy} onClick={() => void reply("recusar")}>
                  Recusar
                </button>
                <button type="button" className="talk__button talk__button--main" disabled={busy} onClick={() => void reply("aceitar")}>
                  Aceitar
                </button>
              </div>
            </div>
          )
        }
      </Box>
    </Stage>
  );
}

/** A recompensa, depois de confirmar. */
export function MissionDone({ record, onClose }: { record: MissionRecord; onClose: () => void }) {
  return (
    <Stage npc={record.npc} label="Missão concluída" glow>
      <Box name={NPCS[record.npc].name} text={missionById(record.mission)?.lines.done ?? "Muito bem!"}>
        {() => (
          <div className="talk__offer talk__offer--done">
            <h2 className="talk__title">Missão concluída</h2>
            <Reward record={record} />
            <button type="button" className="talk__button talk__button--main" onClick={onClose}>
              Voltar ao jogo
            </button>
          </div>
        )}
      </Box>
    </Stage>
  );
}
