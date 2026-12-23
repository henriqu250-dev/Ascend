// A vila (#/jogo/vila): quem está na praça agora (usePraca.ts) só fala quando o jogador toca neles. A conversa abre numa caixa
// embaixo, com a vila à vista. As falas, as missões e a memória são as da Etapa 2 (domain/game/dialogos.ts e missoes.ts).
import { useEffect, useMemo, useRef, useState } from "react";
import { gameHref } from "../../../app/router.ts";
import { useServices } from "../../../app/services.ts";
import { activeMission, isOffer, NPC_IDS, type MissionRecord, type NpcId } from "../../../domain/game/missoes.ts";
import { NPCS } from "../../../domain/game/missoes-lista.ts";
import { LoadingRegion, showToast } from "../../../ui/index.ts";
import { stepMission } from "../missoes/actions.ts";
import { MissionCheck, MissionDone, MissionTalk, TalkClose, VillagerChat, visited } from "../missoes/MissionTalk.tsx";
import { useGame } from "../useGame.ts";
import { dialogSide, VILA, worldFor } from "./lugares.ts";
import { takeRequest, type VillageRequest } from "./pedido.ts";
import { Praca, type Gesture, type Notice } from "./Praca.tsx";
import { gearOf, wornOn } from "../../../domain/game/itens.ts";
import { outfitOf, PLAIN } from "../heroi/traje.ts";
import { petArt } from "../combate/CombatView.tsx";
import { Passagem } from "../cenarios/Passagem.tsx";
import { loadFile } from "../sprites/assets.ts";
import { usePraca } from "./usePraca.ts";
import "./Vila.css";

/** A conversa aberta: uma oferta, uma visita (com ou sem missão esperando) ou a entrega da recompensa. */
type Talk = ({ kind: "oferta" | "andamento" | "entrega"; record: MissionRecord } | { kind: "visita"; npc: NpcId }) & { id: number };

export function VillageScreen() {
  const services = useServices();
  const { loaded, today, reload } = useGame({ offer: true });
  const [talk, setTalk] = useState<Talk | null>(null);
  const [busy, setBusy] = useState(false);
  const [request, setRequest] = useState<VillageRequest | null>(takeRequest);
  const [height, setHeight] = useState(0);
  const count = useRef(0);
  // a passagem só abre com a vila desenhada
  const [drawn, setDrawn] = useState(false);
  useEffect(() => {
    const done = () => setDrawn(true);
    loadFile(VILA.file).then(done, done);
  }, []);
  const box = useRef<HTMLDivElement | null>(null);
  // o que acabou de ser gravado vale na hora, sem esperar a releitura: a marca do morador e a próxima conversa já sabem
  const [saved, setSaved] = useState<MissionRecord | null>(null);
  const missions = useMemo(() => (loaded.status === "ready" ? loaded.game.missions.map((m) => (m.id === saved?.id ? saved : m)) : []), [loaded, saved]);
  const active = activeMission(missions, today);
  const record = loaded.status === "ready" ? loaded.game.record : null;
  const outfit = useMemo(() => record ? outfitOf(wornOn(gearOf(record).changes, today)) : PLAIN, [record, today]);
  const pet = petArt(record?.companion ?? null);
  // o herói vai até quem foi tocado, e a conversa abre quando ele chega
  const [arrived, setArrived] = useState<NpcId | null>(null);
  const [gesture, setGesture] = useState<Gesture | null>(null);
  const react = (act: Gesture["act"]) => setGesture((g) => ({ id: (g?.id ?? 0) + 1, act }));
  const talking = talk ? (talk.kind === "visita" ? talk.npc : talk.record.npc) : null;

  // quem tem a missão fica na praça; quem veio entregar uma recompensa também
  const host = request?.kind === "entrega" ? request.record.npc : (active?.npc ?? null);
  const square = usePraca(loaded.status === "ready", host, talk !== null);
  const isHere = (npc: NpcId) => square?.here.some((r) => r.npc === npc) ?? false;

  useEffect(() => {
    document.querySelector<HTMLElement>("[data-screen-title]")?.focus({ preventScroll: true });
  }, []);

  const open = (npc: NpcId) => {
    if (npc === talking) return;
    count.current += 1;
    const mine = active?.npc === npc ? active : null;
    setHeight(0);
    setTalk({ id: count.current, ...(mine ? { kind: isOffer(mine) ? "oferta" : "andamento", record: mine } : { kind: "visita", npc }) } as Talk);
  };
  const close = () => {
    if (!talk || busy) return;
    const who = talking;
    setTalk(null);
    reload();
    // quem usa o teclado volta para o morador com quem falava
    requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-npc="${who}"]`)?.focus({ preventScroll: true }));
  };
  const finish = async (id: string) => {
    if (busy) return;
    setBusy(true);
    try {
      const { record, changed } = await stepMission(services, id, "concluir");
      if (changed) {
        count.current += 1;
        setTalk({ id: count.current, kind: "entrega", record });
        setSaved(record);
        react("vitoria");
      } else {
        showToast({ tone: "info", message: record.status === "concluida" ? "Esta missão já tinha sido concluída." : "O prazo desta missão terminou." });
        setTalk(null);
        reload();
      }
    } catch {
      showToast({ tone: "error", message: "Não foi possível salvar. Tente de novo." });
    } finally {
      setBusy(false);
    }
  };

  // outra tela pediu uma conversa: abre assim que os dados e a praça chegam
  useEffect(() => {
    if (!request || loaded.status !== "ready" || !square) return;
    if (request.kind === "falar") {
      setRequest(null);
      if (isHere(request.npc)) open(request.npc);
      else showToast({ tone: "info", message: `${NPCS[request.npc].name} não está na praça agora.` });
    } else if (isHere(request.record.npc)) {
      setRequest(null);
      count.current += 1;
      setTalk({ id: count.current, kind: "entrega", record: request.record });
      react("vitoria");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request, loaded.status, square]);

  // a altura da caixa: a vila sobe o bastante para o morador não ficar atrás dela, e desce quando a caixa encolhe
  useEffect(() => {
    const el = box.current;
    if (!el || !talk || arrived !== talking) return undefined;
    const measure = () => setHeight(el.offsetHeight);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [talk, arrived, talking]);

  useEffect(() => {
    if (!talking) setArrived(null);
  }, [talking]);

  useEffect(() => {
    if (!talk) return undefined;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const notices = useMemo(
    () => Object.fromEntries(NPC_IDS.map((npc): [NpcId, Notice] => [npc, active?.npc === npc ? (isOffer(active) ? "pedido" : "andamento") : visited(npc) ? null : "conversa"])) as Record<NpcId, Notice>,
    // `talk`: depois de uma conversa, o morador deixa de chamar
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [active, talk],
  );
  const start = request?.kind === "falar" ? request.npc : request?.kind === "entrega" ? request.record.npc : (active?.npc ?? null);
  const partner = square?.here.find((r) => r.npc === talking);
  const side = partner ? dialogSide(partner, worldFor(window.innerWidth, box.current?.parentElement?.clientHeight ?? window.innerHeight)) : null;

  return (
    <div className="game-stage village" data-section="vila">
      <h1 className="visually-hidden" tabIndex={-1} data-screen-title="">
        Vila
      </h1>
      {loaded.status === "error" ? (
        <p className="game-stage__error" role="alert">
          Não foi possível abrir a vila agora. Seus dados continuam guardados. Feche e abra o app para tentar de novo.
        </p>
      ) : loaded.status !== "ready" || !square ? (
        <LoadingRegion label="Abrindo a vila">
          <div className="game-stage__loading" />
        </LoadingRegion>
      ) : (
        <>
          <Praca outfit={outfit} pet={pet} here={square.here} notices={notices} talking={talking} dialogHeight={height} start={start} gesture={gesture} onArrive={setArrived} onPick={open} onLeave={() => talk?.kind !== "entrega" && close()} />
          <nav className="village__nav" aria-label="Sair da vila">
            <a href={gameHref("onda")}>‹ Jogo</a>
            <a href={gameHref("missoes")}>Missões</a>
          </nav>
          {talk && arrived === talking ? (
            <div className="village__dialog" data-side={side ?? "baixo"} ref={box}>
              <TalkClose.Provider value={close}>
                {talk.kind === "visita" ? (
                  <VillagerChat key={talk.id} npc={talk.npc} records={missions} onClose={close} />
                ) : talk.kind === "oferta" ? (
                  <MissionTalk key={talk.id} record={talk.record} records={missions} onAnswer={(now) => {
                      setSaved(now);
                      if (now.status === "aceita" || now.status === "recusada") react(now.status === "aceita" ? "concordar" : "recusar");
                    }} onClose={close} />
                ) : talk.kind === "andamento" ? (
                  <MissionCheck key={talk.id} record={talk.record} records={missions} busy={busy} onFinish={() => void finish(talk.record.id)} onClose={close} />
                ) : (
                  <MissionDone key={talk.id} record={talk.record} records={missions} onClose={() => (window.location.hash = gameHref("onda"))} />
                )}
              </TalkClose.Provider>
            </div>
          ) : null}
        </>
      )}
      <Passagem to="vila" ready={loaded.status === "error" || (drawn && square !== null)} />
    </div>
  );
}
