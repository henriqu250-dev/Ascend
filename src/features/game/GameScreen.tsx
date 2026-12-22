// Aba Jogo (docs/jogo.md): tela cheia. O combate (combate/CombatView.tsx) ocupa todo o espaço acima da barra; dele se vai a
// Equipamento, Casa e Lojinha, que são painéis com botão de voltar. A Lojinha grava no registro do jogo (bichinhos comprados e quem acompanha o herói).
import { useCallback, useEffect, useMemo, useState } from "react";
import { useAppLocation } from "../../app/hooks.ts";
import { gameHref, type GameSection } from "../../app/router.ts";
import { useServices } from "../../app/services.ts";
import { settingsStore } from "../../app/state.ts";
import { ATTRIBUTE_NAMES, type AttributeState } from "../../domain/game/attributes.ts";
import { leftUndone, type GameState } from "../../domain/game/engine.ts";
import { activeMission, isOffer, type MissionRecord } from "../../domain/game/missoes.ts";
import { buyPet, PETS, type PetId } from "../../domain/game/pets.ts";
import { withPets, type GameRecord } from "../../domain/game/record.ts";
import { BOSS_NAMES, GAME, MATERIAL_NAMES } from "../../domain/game/rules.ts";
import { plural } from "../../domain/shared/format.ts";
import { formatDayCompact } from "../../domain/time/dates.ts";
import { LoadingRegion, useStore } from "../../ui/index.ts";
import { GameCanvas, type Painter, type Stage } from "./GameCanvas.tsx";
import type { LoadedGame } from "./load.ts";
import { useGame } from "./useGame.ts";
import { MissionsScreen } from "./missoes/MissionsScreen.tsx";
import { MissionTalk } from "./missoes/MissionTalk.tsx";
import { CombatView } from "./combate/CombatView.tsx";
import { EvolutionScreen } from "./evolucao/EvolutionScreen.tsx";
import type { Pix } from "./pixel/pix.ts";
import { over } from "./pixel/stage.ts";
import { preloadScene, SceneHost } from "./anim/scene-host.ts";
import { sceneMode } from "./anim/scenery.ts";
import { armoryLayout, armoryUi, houseLayout, housePet, houseUi, paintRoom, shopAction, shopLayout, shopUi, type ShopModel } from "./scene/rooms.ts";
import type { SpriteDraw } from "./scene/paint.ts";
import { loadImages, type Images } from "./sprites/assets.ts";
import { HERO_SHEETS, petSprite } from "./sprites/cast.ts";
import type { SpriteKey } from "./sprites/manifest.ts";
import "./Game.css";

const TITLES: Record<GameSection, string> = { onda: "Jogo", equipamento: "Equipamento", casa: "Casa", loja: "Lojinha", evolucao: "Evolução", missoes: "Missões" };

export function GameScreen() {
  const section = (useAppLocation().section ?? "onda") as GameSection;
  if (section === "evolucao") return <EvolutionScreen />;
  if (section === "missoes") return <MissionsScreen />;
  return <GameStage section={section} />;
}

function GameStage({ section }: { section: GameSection }) {
  const services = useServices();
  const settings = useStore(settingsStore);
  const { loaded, today, reload } = useGame({ offer: section === "onda" });
  // A conversa em cena: continua até o fim mesmo depois de aceita ou recusada.
  const [talk, setTalk] = useState<MissionRecord | null>(null);
  const [closed, setClosed] = useState<string | null>(null);
  const mission = loaded.status === "ready" ? activeMission(loaded.game.missions, today) : null;
  const offered = section === "onda" ? (talk ?? (mission && isOffer(mission) && mission.id !== closed ? mission : null)) : null;
  useEffect(() => {
    if (offered && !talk) setTalk(offered);
  }, [offered, talk]);
  useEffect(() => {
    // começa a baixar o cenário certo enquanto os dados carregam
    void preloadScene(sceneMode({ W: window.innerWidth, H: window.innerHeight })).catch(() => undefined);
  }, []);

  const saveRecord = useCallback(
    async (record: GameRecord) => {
      await services.game.save(record);
      reload();
    },
    [services, reload],
  );

  return (
    <div className="game-stage" data-section={section}>
      <h1 className="visually-hidden" tabIndex={-1} data-screen-title="">
        {TITLES[section]}
      </h1>
      {loaded.status === "loading" || loaded.status === "not-started" ? (
        <LoadingRegion label="Montando a onda de hoje">
          <div className="game-stage__loading" />
        </LoadingRegion>
      ) : loaded.status === "error" ? (
        <p className="game-stage__error" role="alert">
          Não foi possível montar o jogo agora. Feche e abra o app para tentar de novo.
        </p>
      ) : section === "equipamento" ? (
        <ArmoryView state={loaded.game.state} />
      ) : section === "casa" ? (
        <HouseView state={loaded.game.state} days={loaded.game.days} attributes={loaded.attributes} record={loaded.game.record} name={settings?.displayName ?? ""} />
      ) : section === "loja" ? (
        <ShopView balance={loaded.game.coins} record={loaded.game.record} today={today} save={saveRecord} />
      ) : offered ? (
        <MissionTalk
          key={offered.id}
          record={offered}
          records={loaded.game.missions}
          onClose={() => {
            // os dados na tela ainda são os de antes da resposta: não abrir a mesma conversa de novo
            setClosed(offered.id);
            setTalk(null);
            reload();
          }}
        />
      ) : (
        <CombatView game={loaded.game} mission={mission?.status === "aceita" ? mission : null} />
      )}
    </div>
  );
}

/** Carrega as imagens pedidas (uma vez por sessão; depois vem do cache). */
/** Ritmo das salas: o cenário atrás se mexe devagar (12 quadros/s bastam); parado, só até o cenário carregar. */
function roomFps(host: SceneHost, s: Stage, motion: boolean): number {
  if (!host.painterFor(s)) return 10;
  return motion ? 12 : 0;
}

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

function HouseView({ state, days, attributes, record, name }: { state: GameState; days: LoadedGame["days"]; attributes: readonly AttributeState[]; record: GameRecord; name: string }) {
  const petKey = record.companion ? petSprite(record.companion, true) : null;
  const keys = useMemo<SpriteKey[]>(() => [HERO_SHEETS.frente, ...(petKey ? [petKey] : [])], [petKey]);
  const images = useImages(keys);
  const edited = useMemo(() => new Map(days.flatMap((d) => (leftUndone(d) ? [[d.dayKey, leftUndone(d)!] as const] : []))), [days]);
  const painter = useMemo<Painter | null>(() => {
    if (!images || images === "erro") return null;
    let cache: { s: Stage; ui: Pix } | null = null;
    const host = new SceneHost();
    return {
      paint(ctx, s, now, motion) {
        if (!cache || cache.s !== s) cache = { s, ui: houseUi(s, { name, state, attributes, pet: record.companion, edited }) };
        const L = houseLayout(s);
        const sprites: SpriteDraw[] = [{ key: HERO_SHEETS.frente, x: L.hero.x, y: L.hero.y, scale: L.hero.scale, frame: 0 }];
        if (petKey) sprites.push(housePet(s, petKey));
        paintRoom(ctx, s, images, cache.ui, sprites, host.painterFor(s), now, motion);
        return roomFps(host, s, motion);
      },
    };
  }, [images, name, state, attributes, record.companion, petKey, edited]);
  if (images === "erro") return <ImagesError />;
  const outcomes: Record<string, string> = { limpa: "onda limpa", incompleta: "faltou", "sem-onda": "folga", "em-andamento": "hoje" };
  const label = [
    `${name || "Herói"}, nível ${state.level}, com espada de ${MATERIAL_NAMES[state.sword.material].toLowerCase()} e armadura de ${MATERIAL_NAMES[state.armor.material].toLowerCase()}.`,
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
    <GameCanvas label={label} painter={painter}>
      {(s) => (
        <>
          <a className="game-hit" href={gameHref("onda")} aria-label="Voltar ao combate" style={over(houseLayout(s).back, s)} />
          <a className="game-hit" href={gameHref("evolucao")} aria-label="Evolução: atributos e histórico" style={over(houseLayout(s).evolution, s)} />
        </>
      )}
    </GameCanvas>
  );
}

// ---------- Equipamento ----------

function ArmoryView({ state }: { state: GameState }) {
  const sword = state.sword;
  const armor = state.armor;
  const cleanToNext = armor.nextAt === null ? null : armor.nextAt * GAME.cleanWavesPerArmor - state.cleanWaves;
  const keys = useMemo<SpriteKey[]>(() => ["equipamentos/espada", "equipamentos/armadura", HERO_SHEETS.frente], []);
  const images = useImages(keys);
  const painter = useMemo<Painter | null>(() => {
    if (!images || images === "erro") return null;
    let cache: { s: Stage; ui: Pix } | null = null;
    const host = new SceneHost();
    return {
      paint(ctx, s, now, motion) {
        if (!cache || cache.s !== s) cache = { s, ui: armoryUi(s, { sword, armor, cleanToNext, lossCap: state.lossCap }) };
        const L = armoryLayout(s);
        const sc = s.spr;
        paintRoom(
          ctx,
          s,
          images,
          cache.ui,
          [
            { key: "equipamentos/espada", x: L.swordIcon.x, y: L.swordIcon.y, scale: sc },
            { key: "equipamentos/armadura", x: L.armorIcon.x, y: L.armorIcon.y, scale: sc },
          ],
          host.painterFor(s),
          now,
          motion,
        );
        return roomFps(host, s, motion);
      },
    };
  }, [images, sword, armor, cleanToNext, state.lossCap]);
  if (images === "erro") return <ImagesError />;
  const name = (m: keyof typeof MATERIAL_NAMES) => MATERIAL_NAMES[m].toLowerCase();
  const label = [
    `Espada de ${name(sword.material)}: poder ${sword.points}, +${sword.points} de Força.`,
    sword.nextAt === null || sword.nextMaterial === null ? "Material mais alto alcançado." : `${sword.points} de ${sword.nextAt} pontos para ${MATERIAL_NAMES[sword.nextMaterial]}.`,
    `Armadura de ${name(armor.material)}: ${plural(armor.points, "ponto", "pontos")}; um dia ruim tira no máximo ${state.lossCap} XP e ${state.lossCap} de vida.`,
    cleanToNext === null || armor.nextMaterial === null ? "Material mais alto alcançado." : `Faltam ${plural(cleanToNext, "onda limpa", "ondas limpas")} para ${MATERIAL_NAMES[armor.nextMaterial]}.`,
  ].join(" ");
  return (
    <GameCanvas label={label} painter={painter}>
      {(s) => <a className="game-hit" href={gameHref("onda")} aria-label="Voltar ao combate" style={over(armoryLayout(s).back, s)} />}
    </GameCanvas>
  );
}

// ---------- Lojinha ----------

function ShopView({ balance, record, today, save }: { balance: number; record: GameRecord; today: string; save: (r: GameRecord) => Promise<void> }) {
  const [selected, setSelected] = useState<PetId | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const model: ShopModel = useMemo(() => ({ balance, owned: record.pets.map((p) => p.id), companion: record.companion, selected }), [balance, record, selected]);
  const keys = useMemo(() => PETS.map((p) => petSprite(p.id, true)).filter((k): k is SpriteKey => k !== null), []);
  const images = useImages(keys);
  const painter = useMemo<Painter | null>(() => {
    if (!images || images === "erro") return null;
    let cache: { s: Stage; ui: Pix } | null = null;
    const host = new SceneHost();
    return {
      paint(ctx, s, now, motion) {
        if (!cache || cache.s !== s) cache = { s, ui: shopUi(s, model) };
        const L = shopLayout(s);
        const sprites = L.cells.filter((c) => c.sprite).map((c) => ({ key: c.sprite!, x: c.feet.x, y: c.feet.y, scale: c.scale }));
        paintRoom(ctx, s, images, cache.ui, sprites, host.painterFor(s), now, motion);
        return roomFps(host, s, motion);
      },
    };
  }, [images, model]);

  const act = async () => {
    if (!selected || busy) return;
    const action = shopAction(model, selected);
    const now = new Date();
    let next: GameRecord | null = null;
    if (action.kind === "comprar") {
      const r = buyPet(record.pets, selected, balance, today);
      if (r.ok) next = withPets(record, r.pets, r.companion, now);
    } else if (action.kind === "levar") next = withPets(record, record.pets, selected, now);
    else if (action.kind === "deixar") next = withPets(record, record.pets, null, now);
    if (!next) return;
    setBusy(true);
    setError(null);
    try {
      await save(next);
    } catch {
      setError("Não deu para salvar agora. Tente de novo.");
    } finally {
      setBusy(false);
    }
  };

  if (images === "erro") return <ImagesError />;
  const label = `Lojinha. ${plural(balance, "moeda", "moedas")}. ${PETS.map((p) => `${p.name}: ${record.pets.some((x) => x.id === p.id) ? (record.companion === p.id ? "com você" : "comprado") : petSprite(p.id, true) ? `${p.price} moedas` : "em breve"}`).join(", ")}.`;
  return (
    <GameCanvas label={label} painter={painter}>
      {(s) => {
        const L = shopLayout(s);
        const action = selected ? shopAction(model, selected) : null;
        return (
          <>
            <a className="game-hit" href={gameHref("onda")} aria-label="Voltar ao combate" style={over(L.back, s)} />
            {L.cells.map((c) => {
              const pet = PETS.find((p) => p.id === c.id)!;
              return (
                <button
                  key={c.id}
                  type="button"
                  className="game-hit"
                  aria-pressed={selected === c.id}
                  aria-label={`${pet.name}, ${pet.price} ${pet.price === 1 ? "moeda" : "moedas"}`}
                  style={over(c.rect, s)}
                  onClick={() => setSelected((cur) => (cur === c.id ? null : c.id))}
                />
              );
            })}
            {action ? (
              <button
                type="button"
                className="game-hit"
                aria-disabled={action.kind === "sem-moedas" || action.kind === "em-breve" || busy}
                aria-label={action.kind === "comprar" ? `Comprar ${PETS.find((p) => p.id === selected)!.name}` : action.label}
                style={over(L.action, s)}
                onClick={() => void act()}
              />
            ) : null}
            {error ? (
              <p className="game-stage__error" role="alert">
                {error}
              </p>
            ) : null}
          </>
        );
      }}
    </GameCanvas>
  );
}
