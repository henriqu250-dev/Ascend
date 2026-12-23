// Missões (#/jogo/missoes): a que está em andamento, os moradores que você já conheceu (dá para conversar) e o histórico.
import { useEffect, useMemo, useState } from "react";
import { gameHref } from "../../../app/router.ts";
import { useServices } from "../../../app/services.ts";
import { ATTRIBUTE_NAMES } from "../../../domain/game/attributes.ts";
import { residents } from "../../../domain/game/dialogos.ts";
import { activeMission, isOffer, statusOn, NPC_IDS, type MissionRecord, type NpcId, type ShownStatus } from "../../../domain/game/missoes.ts";
import { VOICES } from "../../../domain/game/vozes.ts";
import { missionById, MISSIONS_FROM_LEVEL, NPCS } from "../../../domain/game/missoes-lista.ts";
import { plural } from "../../../domain/shared/format.ts";
import { relativeDayLabel, type DayKey } from "../../../domain/time/dates.ts";
import { Button, ConfirmSheet, EmptyState, GroupedList, ListRow, LoadingRegion, ScreenHeader, Section, showToast, Skeleton, Surface } from "../../../ui/index.ts";
import { IconHistory } from "../../../ui/icons.ts";
import { useGame } from "../useGame.ts";
import { stepMission } from "./actions.ts";
import { npcArt } from "./arte.ts";
import { deadline, Reward } from "./MissionTalk.tsx";
import { openVillage } from "../vila/pedido.ts";
import { usePraca } from "../vila/usePraca.ts";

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

/** O caminho da vila, no combate. `calling`: alguém tem um pedido novo. */
export function VillageBadge({ calling }: { calling: boolean }) {
  return (
    <a className="village-badge" href={gameHref("vila")} aria-label={calling ? "Ir à vila: há um pedido novo" : "Ir à vila"}>
      <img src={npcArt("camponesa")} alt="" />
      <span>Vila</span>
      {calling ? (
        <span className="village-badge__mark" aria-hidden="true">
          !
        </span>
      ) : null}
    </a>
  );
}

export function MissionsScreen() {
  const services = useServices();
  const { loaded, today, reload } = useGame({ offer: true });
  const [busy, setBusy] = useState(false);
  const missions = loaded.status === "ready" ? loaded.game.missions : [];
  const square = usePraca(loaded.status === "ready", activeMission(missions, today)?.npc ?? null, false);
  const [title, back] = ["Missões", { href: gameHref("onda"), label: "Jogo" }];
  useEffect(() => {
    window.scrollTo({ top: 0 });
    document.querySelector<HTMLElement>("[data-screen-title]")?.focus({ preventScroll: true });
  }, []);

  const finish = async (id: string) => {
    if (busy) return;
    setBusy(true);
    try {
      const { record, changed } = await stepMission(services, id, "concluir");
      // o morador entrega a recompensa na praça
      if (changed) openVillage({ kind: "entrega", record });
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
  const visit = (npc: NpcId) => openVillage({ kind: "falar", npc });

  return (
    <div className="screen-stack missions">
      <ScreenHeader title={title} back={back} />
      {loaded.status === "ready" ? (
        <Content missions={missions} level={loaded.game.state.level} today={today} here={square?.here.map((r) => r.npc) ?? []} busy={busy} onVisit={visit} onFinish={finish} />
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
  /** Quem está na praça agora. */
  here: readonly NpcId[];
  busy: boolean;
  onVisit: (npc: NpcId) => void;
  onFinish: (id: string) => Promise<void>;
}

function Content({ missions, level, today, here, busy, onVisit, onFinish }: ContentProps) {
  const [confirm, setConfirm] = useState(false);
  const [shown, setShown] = useState(PAGE);
  const active = activeMission(missions, today);
  const past = useMemo(() => missions.filter((r) => r !== active).sort((a, b) => (a.day < b.day ? 1 : -1)), [missions, active]);

  const known = residents(missions);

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
            <Button variant="primary" fullWidth onClick={() => onVisit(active.npc)}>
              Falar com {NPCS[active.npc].name}
            </Button>
          ) : (
            <div className="mission-card__actions">
              <Button variant="primary" fullWidth onClick={() => setConfirm(true)}>
                Concluir missão
              </Button>
              <Button variant="secondary" fullWidth onClick={() => onVisit(active.npc)}>
                Falar com {NPCS[active.npc].name}
              </Button>
            </div>
          )}
        </Surface>
      ) : (
        <Surface>
          <p>{level < MISSIONS_FROM_LEVEL ? `Os moradores da vila começam a pedir ajuda no nível ${MISSIONS_FROM_LEVEL}.` : "Nenhuma missão agora. Amanhã alguém da vila pode aparecer."}</p>
        </Surface>
      )}
      {known.length > 0 ? (
        <Section title="Moradores" id="moradores">
          <p className="villagers__count">
            Você conheceu {known.length} de {NPC_IDS.length}. Dá para conversar com quem está na praça.
          </p>
          <ul className="villagers">
            {known.map(({ npc, done, friend }) => (
              <li key={npc}>
                <button type="button" className="villager" disabled={!here.includes(npc)} onClick={() => onVisit(npc)}>
                  <img src={npcArt(npc)} alt="" />
                  <span className="villager__text">
                    <span className="villager__name">{NPCS[npc].name}</span>
                    <span className="villager__bio">{VOICES[npc].bio}</span>
                    <span className="villager__where">{here.includes(npc) ? "Na praça agora" : "Fora da praça"}</span>
                    {done > 0 ? <span className="villager__bond">{friend ? `Amizade · ${done} pedidos feitos` : plural(done, "pedido feito", "pedidos feitos")}</span> : null}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </Section>
      ) : null}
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
        onConfirm={() => active && void onFinish(active.id).then(() => setConfirm(false))}
        onCancel={() => setConfirm(false)}
      />
    </>
  );
}
