// Missões (#/jogo/missoes): a que está em andamento, com o botão de concluir, e o histórico.
import { useEffect, useMemo, useState } from "react";
import { gameHref } from "../../../app/router.ts";
import { useServices } from "../../../app/services.ts";
import { ATTRIBUTE_NAMES } from "../../../domain/game/attributes.ts";
import { activeMission, isOffer, statusOn, type MissionRecord, type ShownStatus } from "../../../domain/game/missoes.ts";
import { missionById, MISSIONS_FROM_LEVEL, NPCS } from "../../../domain/game/missoes-lista.ts";
import { plural } from "../../../domain/shared/format.ts";
import { relativeDayLabel, type DayKey } from "../../../domain/time/dates.ts";
import { Button, ConfirmSheet, EmptyState, GroupedList, ListRow, LoadingRegion, ScreenHeader, Section, showToast, Skeleton, Surface } from "../../../ui/index.ts";
import { IconHistory } from "../../../ui/icons.ts";
import { useGame } from "../useGame.ts";
import { stepMission } from "./actions.ts";
import { deadline, MissionDone, MissionTalk, npcArt, Reward } from "./MissionTalk.tsx";

const PAGE = 20;
const STATUS: Record<ShownStatus, string> = { disponivel: "Disponível", apresentada: "Disponível", aceita: "Em andamento", recusada: "Recusada", concluida: "Concluída", expirada: "Prazo encerrado" };

/** O atalho no combate para a missão aceita. */
export function MissionBadge({ record }: { record: MissionRecord }) {
  return (
    <a className="mission-badge" href={gameHref("missoes")}>
      <img src={npcArt(record.npc)} alt="" />
      <span>
        <span className="mission-badge__label">Missão</span>
        {record.objective}
      </span>
    </a>
  );
}

export function MissionsScreen() {
  const { loaded, today, reload } = useGame({ offer: true });
  const [talk, setTalk] = useState<MissionRecord | null>(null);
  const [done, setDone] = useState<MissionRecord | null>(null);
  const [title, back] = ["Missões", { href: gameHref("onda"), label: "Jogo" }];
  useEffect(() => {
    window.scrollTo({ top: 0 });
    document.querySelector<HTMLElement>("[data-screen-title]")?.focus({ preventScroll: true });
  }, []);

  if (talk || done) {
    return (
      <div className="game-stage" data-section="missoes">
        <h1 className="visually-hidden" tabIndex={-1} data-screen-title="">
          {title}
        </h1>
        {done ? (
          <MissionDone record={done} onClose={() => (window.location.hash = gameHref("onda"))} />
        ) : (
          <MissionTalk
            record={talk!}
            onClose={() => {
              setTalk(null);
              reload();
            }}
          />
        )}
      </div>
    );
  }
  return (
    <div className="screen-stack missions">
      <ScreenHeader title={title} back={back} />
      {loaded.status === "ready" ? (
        <Content missions={loaded.game.missions} level={loaded.game.state.level} today={today} onTalk={setTalk} onDone={setDone} reload={reload} />
      ) : loaded.status === "error" ? (
        <Surface>
          <p role="alert">Não foi possível carregar as missões agora. Seus dados continuam guardados.</p>
          <Button variant="secondary" onClick={reload}>
            Tentar de novo
          </Button>
        </Surface>
      ) : (
        <LoadingRegion label="Carregando as missões">
          <Skeleton shape="block" height="12rem" />
        </LoadingRegion>
      )}
    </div>
  );
}

interface ContentProps {
  missions: readonly MissionRecord[];
  level: number;
  today: DayKey;
  onTalk: (r: MissionRecord) => void;
  onDone: (r: MissionRecord) => void;
  reload: () => void;
}

function Content({ missions, level, today, onTalk, onDone, reload }: ContentProps) {
  const services = useServices();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [shown, setShown] = useState(PAGE);
  const active = activeMission(missions, today);
  const past = useMemo(() => missions.filter((r) => r !== active).sort((a, b) => (a.day < b.day ? 1 : -1)), [missions, active]);

  const finish = async () => {
    if (!active || busy) return;
    setBusy(true);
    try {
      const { record, changed } = await stepMission(services, active.id, "concluir");
      setConfirm(false);
      if (changed) onDone(record);
      else {
        showToast({ tone: "info", message: record.status === "concluida" ? "Esta missão já tinha sido concluída." : "O prazo desta missão terminou." });
        reload();
      }
    } catch {
      showToast({ tone: "error", message: "Não foi possível salvar. Tente de novo." });
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {active ? (
        <Surface className="mission-card">
          <img className="mission-card__npc" src={npcArt(active.npc)} alt="" />
          <div className="mission-card__body">
            <p className="mission-card__who">{NPCS[active.npc].name}</p>
            <h2 className="mission-card__title">{active.title}</h2>
            <p>{active.objective}</p>
          </div>
          <div className="mission-card__details">
            {missionById(active.mission)?.note ? <p className="mission-card__note">{missionById(active.mission)!.note}</p> : null}
            <Reward record={active} />
            <p className="mission-card__note">{deadline(active)}</p>
          </div>
          {isOffer(active) ? (
            <Button variant="primary" fullWidth onClick={() => onTalk(active)}>
              Falar com {NPCS[active.npc].name}
            </Button>
          ) : (
            <Button variant="primary" fullWidth onClick={() => setConfirm(true)}>
              Concluir missão
            </Button>
          )}
        </Surface>
      ) : (
        <Surface>
          <p>{level < MISSIONS_FROM_LEVEL ? `Os moradores da vila começam a pedir ajuda no nível ${MISSIONS_FROM_LEVEL}.` : "Nenhuma missão agora. Amanhã alguém da vila pode aparecer."}</p>
        </Surface>
      )}
      <Section title="Histórico" id="historico-missoes">
        {past.length === 0 ? (
          <EmptyState icon={<IconHistory />} title="Nada por aqui ainda">
            As missões que você concluir, recusar ou deixar passar aparecem aqui.
          </EmptyState>
        ) : (
          <>
            <GroupedList label="Missões anteriores">
              {past.slice(0, shown).map((r) => {
                const status = statusOn(r, today);
                return (
                  <ListRow
                    key={r.id}
                    title={r.title}
                    trailing={STATUS[status]}
                    detail={`${relativeDayLabel(r.completedOn ?? r.day, today)} · ${NPCS[r.npc].name}${status === "concluida" ? ` · +${r.xp} XP em ${ATTRIBUTE_NAMES[r.attribute]}${r.coins > 0 ? ` · +${plural(r.coins, "moeda", "moedas")}` : ""}` : ""}`}
                  />
                );
              })}
            </GroupedList>
            {past.length > shown ? (
              <Button variant="secondary" fullWidth onClick={() => setShown(shown + PAGE)}>
                Mostrar mais
              </Button>
            ) : null}
          </>
        )}
      </Section>
      <ConfirmSheet
        open={confirm}
        title="Concluir a missão?"
        description={active ? `${active.objective} Confirme só depois de fazer: a recompensa entra na hora e não pode ser desfeita.` : ""}
        confirmLabel="Já fiz"
        busy={busy}
        onConfirm={() => void finish()}
        onCancel={() => setConfirm(false)}
      />
    </>
  );
}
