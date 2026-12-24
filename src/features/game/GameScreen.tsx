// Aba Jogo (docs/jogo.md): o combate (combate/CombatView.tsx) ocupa todo o espaço acima da barra; dele se vai à Casa, ao
// Equipamento e à loja do mercador (loja/), e de lá ao Inventário e às Moedas.
import { useEffect, useMemo, useState } from "react";
import { useAppLocation } from "../../app/hooks.ts";
import { gameHref, type GameSection } from "../../app/router.ts";
import { settingsStore } from "../../app/state.ts";
import { ATTRIBUTE_NAMES, type AttributeState } from "../../domain/game/attributes.ts";
import { leftUndone, type GameState } from "../../domain/game/engine.ts";
import { activeMission, isOffer } from "../../domain/game/missoes.ts";
import { gearOf, itemById, SLOTS, wornOn } from "../../domain/game/itens.ts";
import type { GameRecord } from "../../domain/game/record.ts";
import { BOSS_NAMES, GAME } from "../../domain/game/rules.ts";
import { plural } from "../../domain/shared/format.ts";
import { formatDayCompact } from "../../domain/time/dates.ts";
import { LoadingRegion, useStore } from "../../ui/index.ts";
import { GameCanvas, type Painter, type Stage } from "./GameCanvas.tsx";
import type { LoadedGame } from "./load.ts";
import { useGame } from "./useGame.ts";
import { CoinsScreen } from "./loja/CoinsScreen.tsx";
import { EquipmentScreen } from "./loja/EquipmentScreen.tsx";
import { InventoryScreen } from "./loja/InventoryScreen.tsx";
import { ShopScreen } from "./loja/ShopScreen.tsx";
import { MissionsScreen } from "./missoes/MissionsScreen.tsx";
import { VillageScreen } from "./vila/VillageScreen.tsx";
import { CombatView, petArt } from "./combate/CombatView.tsx";
import { petShare } from "./combate/disposicao.ts";
import { outfitOf } from "./heroi/traje.ts";
import { HeroPortrait } from "./loja/HeroPortrait.tsx";
import { gameArt } from "./loja/Shell.tsx";
import { EvolutionScreen } from "./evolucao/EvolutionScreen.tsx";
import type { Pix } from "./pixel/pix.ts";
import { over, spot } from "./pixel/stage.ts";
import { preloadScene, SceneHost } from "./anim/scene-host.ts";
import { sceneMode } from "./anim/scenery.ts";
import { houseLayout, housePet, houseUi, paintRoom } from "./scene/rooms.ts";
import type { SpriteDraw } from "./scene/paint.ts";
import { loadImages, type Images } from "./sprites/assets.ts";
import { petSprite } from "./sprites/cast.ts";
import type { SpriteKey } from "./sprites/manifest.ts";
import "./Game.css";

const TITLES: Record<GameSection, string> = { onda: "Jogo", equipamento: "Equipamento", casa: "Casa", loja: "Loja do mercador", evolucao: "Evolução", missoes: "Missões", vila: "Vila", inventario: "Inventário", moedas: "Moedas" };

export function GameScreen() {
  const section = (useAppLocation().section ?? "onda") as GameSection;
  if (section === "evolucao") return <EvolutionScreen />;
  if (section === "missoes") return <MissionsScreen />;
  if (section === "vila") return <VillageScreen />;
  if (section === "inventario") return <InventoryScreen />;
  if (section === "equipamento") return <EquipmentScreen />;
  if (section === "moedas") return <CoinsScreen />;
  return <GameStage section={section} />;
}

function GameStage({ section }: { section: GameSection }) {
  const settings = useStore(settingsStore);
  // a loja abre por cima da luta, que fica montada e como estava
  const shop = section === "loja";
  const { loaded, today, reload } = useGame({ offer: section === "onda" || shop });
  const mission = loaded.status === "ready" ? activeMission(loaded.game.missions, today) : null;
  useEffect(() => {
    // começa a baixar o cenário certo enquanto os dados carregam
    void preloadScene(sceneMode({ W: window.innerWidth, H: window.innerHeight })).catch(() => undefined);
  }, []);

  return (
    <>
    <div className="game-stage" data-section={shop ? "onda" : section} inert={shop}>
      {shop ? null : (
        <h1 className="visually-hidden" tabIndex={-1} data-screen-title="">
          {TITLES[section]}
        </h1>
      )}
      {loaded.status === "loading" || loaded.status === "not-started" ? (
        <LoadingRegion label="Montando a onda de hoje">
          <div className="game-stage__loading" />
        </LoadingRegion>
      ) : loaded.status === "error" ? (
        <p className="game-stage__error" role="alert">
          Não foi possível montar o jogo agora. Feche e abra o app para tentar de novo.
        </p>
      ) : section === "casa" ? (
        <HouseView state={loaded.game.state} days={loaded.game.days} attributes={loaded.attributes} record={loaded.game.record} today={today} name={settings?.displayName ?? ""} />
      ) : (
        <CombatView game={loaded.game} mission={mission?.status === "aceita" ? mission : null} calling={mission !== null && isOffer(mission)} covered={shop} />
      )}
    </div>
    {shop ? <ShopScreen onChanged={reload} /> : null}
    </>
  );
}

/** Ritmo das salas: o cenário atrás se mexe devagar (12 quadros/s bastam); parado, só até o cenário carregar. */
function roomFps(host: SceneHost, s: Stage, motion: boolean): number {
  if (!host.painterFor(s)) return 10;
  return motion ? 12 : 0;
}

/** Carrega as imagens pedidas (uma vez por sessão; depois vem do cache). */
function useImages(keys: readonly SpriteKey[]): Images | null | "erro" {
  const sig = [...keys].sort().join("|");
  const [images, setImages] = useState<{ sig: string; images: Images } | "erro" | null>(null);
  useEffect(() => {
    let alive = true;
    loadImages(sig ? (sig.split("|") as SpriteKey[]) : []).then(
      (imgs) => alive && setImages({ sig, images: imgs }),
      () => alive && setImages("erro"),
    );
    return () => {
      alive = false;
    };
  }, [sig]);
  if (images === "erro") return "erro";
  return images && images.sig === sig ? images.images : null;
}

function ImagesError() {
  return (
    <p className="game-stage__error" role="alert">
      As imagens do jogo não carregaram. Abra o app com internet uma vez para elas ficarem guardadas.
    </p>
  );
}

// ---------- Casa ----------

function HouseView({ state, days, attributes, record, today, name }: { state: GameState; days: LoadedGame["days"]; attributes: readonly AttributeState[]; record: GameRecord; today: string; name: string }) {
  // o herói e o companheiro são os da prancha oficial, por cima do painel; só quem ainda não foi remodelado é pintado nele
  const pet = petArt(record.companion);
  const petKey = record.companion && !pet ? petSprite(record.companion, true) : null;
  const keys = useMemo<SpriteKey[]>(() => (petKey ? [petKey] : []), [petKey]);
  const images = useImages(keys);
  const edited = useMemo(() => new Map(days.flatMap((d) => (leftUndone(d) ? [[d.dayKey, leftUndone(d)!] as const] : []))), [days]);
  const painter = useMemo<Painter | null>(() => {
    if (!images || images === "erro") return null;
    let cache: { s: Stage; ui: Pix } | null = null;
    const host = new SceneHost();
    return {
      paint(ctx, s, now, motion) {
        if (!cache || cache.s !== s) cache = { s, ui: houseUi(s, { name, state, attributes, pet: record.companion, edited }) };
        const sprites: SpriteDraw[] = petKey ? [housePet(s, petKey)] : [];
        paintRoom(ctx, s, images, cache.ui, sprites, host.painterFor(s), now, motion);
        return roomFps(host, s, motion);
      },
    };
  }, [images, name, state, attributes, record.companion, petKey, edited]);
  if (images === "erro") return <ImagesError />;
  const outcomes: Record<string, string> = { limpa: "onda limpa", incompleta: "faltou", "sem-onda": "folga", "em-andamento": "hoje" };
  const worn = wornOn(gearOf(record).changes, today);
  const carries = SLOTS.flatMap((slot) => (worn[slot] ? [itemById(worn[slot]).name] : []));
  const label = [
    `${name || "Herói"}, nível ${state.level}${carries.length > 0 ? `, com ${carries.join(" e ")}` : ""}.`,
    `Vida ${state.hp} de ${GAME.hpMax}.`,
    `XP ${state.xp} de ${state.xpMax}, faltam ${state.xpToNext} para o nível ${state.level + 1}.`,
    `${attributes.map((a) => `${ATTRIBUTE_NAMES[a.id]} nível ${a.level}`).join(", ")}.`,
    `${plural(state.cleanWaves, "onda limpa", "ondas limpas")}, ${plural(state.knockouts, "queda", "quedas")}, ${plural(state.bossesDefeated, "chefe derrotado", "chefes derrotados")}.`,
    state.bossesWaiting > 0 ? `${BOSS_NAMES[state.bossKind]} a caminho.` : `Próximo chefe no nível ${state.nextBossLevel}.`,
    `Últimas ondas: ${state.days
      .slice(-7)
      .map((d) => {
        const left = d.outcome === "incompleta" || d.outcome === "em-andamento" ? edited.get(d.dayKey) : undefined;
        const word = d.outcome === "incompleta" && d.missed === 0 && left ? "não perfeita" : outcomes[d.outcome];
        return `${formatDayCompact(d.dayKey)} ${word}${left ? ` (${left} saiu do dia sem ser feita)` : ""}`;
      })
      .join(", ")}.`,
  ].join(" ");
  return (
    <GameCanvas label={label} painter={painter} minCss={1.75}>
      {(s) => (
        <>
          <div className="house-hero" style={spot(houseLayout(s).portrait, s)}>
            <HeroPortrait outfit={outfitOf(worn)} />
            {pet ? <img src={gameArt(`game/companheiros/${pet}.png`)} alt="" style={{ height: `${petShare(pet) * 100}%` }} /> : null}
          </div>
          <a className="game-hit" href={gameHref("onda")} aria-label="Voltar ao combate" style={over(houseLayout(s).back, s)} />
          <a className="game-hit" href={gameHref("evolucao")} aria-label="Evolução: atributos e histórico" style={over(houseLayout(s).evolution, s)} />
        </>
      )}
    </GameCanvas>
  );
}
