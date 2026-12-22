// Aba Jogo (docs/jogo.md, docs/animacao.md): tela cheia, com os personagens da prancha e o cenário vivo. O combate
// (onda de hoje) ocupa todo o espaço acima da barra; espada, casinha e barraquinha abrem Equipamento, Casa e Lojinha,
// que são painéis sobre o mesmo cenário, com botão de voltar. Só lê os dados das outras abas; tocar num monstro mostra a
// tarefa e leva à aba dela. A Lojinha grava no registro do jogo (bichinhos comprados e quem acompanha o herói).
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAppLocation } from "../../app/hooks.ts";
import { gameHref, type GameSection } from "../../app/router.ts";
import { useServices } from "../../app/services.ts";
import { settingsStore } from "../../app/state.ts";
import { ATTRIBUTE_NAMES, type AttributeState } from "../../domain/game/attributes.ts";
import { leftUndone, type GameArea, type GameState, type TaskStatus } from "../../domain/game/engine.ts";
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
import { MissionBadge, MissionsScreen, VillageBadge } from "./missoes/MissionsScreen.tsx";
import { MissionTalk } from "./missoes/MissionTalk.tsx";
import { EvolutionScreen } from "./evolucao/EvolutionScreen.tsx";
import type { Pix } from "./pixel/pix.ts";
import { over } from "./pixel/stage.ts";
import { BattleScene } from "./anim/director.ts";
import { encounterDirector } from "./anim/encontro.ts";
import { framedDataFor } from "./anim/monstros/registro.ts";
import type { VisitInput } from "../../domain/game/encontro.ts";
import { preloadScene, SceneHost } from "./anim/scene-host.ts";
import { sceneMode } from "./anim/scenery.ts";
import { battleLayout, battleSprites, slotCount, type BattleModel } from "./scene/battle.ts";
import { armoryLayout, armoryUi, houseLayout, housePet, houseUi, paintRoom, shopAction, shopLayout, shopUi, type ShopModel } from "./scene/rooms.ts";
import type { SpriteDraw } from "./scene/paint.ts";
import { FOGUEIRA_CHAMA_FILE, loadFile, loadImages, type Images } from "./sprites/assets.ts";
import { bossSprite, HERO_SHEETS, MONSTER_NAMES, monstersForWave, monsterSprite, petSprite } from "./sprites/cast.ts";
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
        <BattleView game={loaded.game} mission={mission?.status === "aceita" ? mission : null} />
      )}
    </div>
  );
}

/** Carrega as imagens pedidas (uma vez por sessão; depois vem do cache). */
/** Uma imagem avulsa (a chama da fogueira); `undefined` enquanto carrega, `null` se não carregou. */
function useFile(file: string): HTMLImageElement | null | undefined {
  const [img, setImg] = useState<HTMLImageElement | null | undefined>(undefined);
  useEffect(() => {
    let alive = true;
    loadFile(file).then(
      (i) => alive && setImg(i),
      () => alive && setImg(null),
    );
    return () => {
      alive = false;
    };
  }, [file]);
  return img;
}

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

/**
 * Folhas dos monstros com quadros próprios (game/animacao/<id>/...). Se uma não carregar, o monstro aparece na pose
 * oficial (o quadro 0 da espera) em vez de travar a tela.
 */
function useSheets(files: readonly string[]): Record<string, HTMLImageElement> | null {
  const sig = [...files].sort().join("|");
  const [sheets, setSheets] = useState<{ sig: string; sheets: Record<string, HTMLImageElement> } | null>(null);
  useEffect(() => {
    let alive = true;
    const list = sig ? sig.split("|") : [];
    void Promise.all(list.map((f) => loadFile(f).catch(() => null))).then((imgs) => {
      if (!alive) return;
      const out: Record<string, HTMLImageElement> = {};
      list.forEach((f, i) => {
        if (imgs[i]) out[f] = imgs[i]!;
      });
      setSheets({ sig, sheets: out });
    });
    return () => {
      alive = false;
    };
  }, [sig]);
  return sheets && sheets.sig === sig ? sheets.sheets : null;
}

function ImagesError() {
  return (
    <p className="game-stage__error" role="alert">
      As imagens do jogo não carregaram. Abra o app com internet uma vez para elas ficarem guardadas.
    </p>
  );
}

// ---------- Combate ----------

const STATUS_LABEL: Record<TaskStatus, string> = { feito: "Derrubado", pendente: "De pé", perdido: "Perdido", coberto: "Coberto" };
const STATUS_COLOR: Record<TaskStatus, "leaf" | "red" | "gold" | "purp"> = { feito: "leaf", pendente: "red", perdido: "red", coberto: "purp" };
const AREA_HREF: Record<GameArea, string> = { rotina: "#/rotina", treino: "#/treino", alimentacao: "#/alimentacao" };
const AREA_LABEL: Record<GameArea, string> = { rotina: "Rotina", treino: "Treino", alimentacao: "Alimentação" };

function BattleView({ game, mission }: { game: LoadedGame; mission: MissionRecord | null }) {
  const services = useServices();
  const { state, record } = game;
  const tasks = useMemo(() => state.today?.wave ?? [], [state]);
  const [selected, setSelected] = useState<string | null>(null);
  const done = tasks.filter((t) => t.status === "feito").length;
  const missed = tasks.filter((t) => t.status === "perdido").length;
  const clean = state.days.at(-1)?.outcome === "limpa";
  const undone = leftUndone(game.days.at(-1));
  const task = tasks.find((t) => t.key === selected);
  const boss = state.boss === "nenhum" ? null : { kind: state.bossKind, state: state.boss };
  const monsters = useMemo(() => monstersForWave(tasks), [tasks]);

  const model: BattleModel = useMemo(
    () => ({
      tasks,
      level: state.level,
      xp: state.xp,
      xpMax: state.xpMax,
      hp: state.hp,
      hpMax: GAME.hpMax,
      coins: game.coins,
      wave: state.wave,
      done,
      missed,
      clean,
      leftUndone: undone,
      boss,
      pet: record.companion,
      selected: task ? task.key : null,
      info: task
        ? {
            title: task.name,
            line: `${MONSTER_NAMES[monsters.get(task.key)!]} · ${AREA_LABEL[task.area]} · ${task.xp} XP`,
            status: STATUS_LABEL[task.status],
            statusColor: STATUS_COLOR[task.status],
            go: `${AREA_LABEL[task.area]} ›`,
          }
        : null,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state, record, game.coins, tasks, done, missed, clean, undone, task, boss?.kind, boss?.state, monsters],
  );

  // O diretor do encontro do dia (o mesmo enquanto o dia não vira, mesmo com a tela recriada): ele decide o que
  // apresentar e lembra o que já foi mostrado neste aparelho (docs/monstros-animacao.md, seção 7.1). O dia é o dos
  // dados carregados, não o do relógio: às 04:00 o relógio vira um instante antes de os dados serem relidos.
  const today = game.seen.dayKey;
  const director = useMemo(() => encounterDirector(today, game.seen, (seen) => services.encounter.save(seen)), [today, game.seen, services]);
  const [presenting, setPresenting] = useState(director.presenting);
  useEffect(() => {
    setPresenting(director.presenting);
    director.onPresentingChange = setPresenting;
    return () => {
      if (director.onPresentingChange === setPresenting) director.onPresentingChange = null;
    };
  }, [director]);

  const yesterday = game.yesterday;
  const prev = state.days.length >= 2 ? state.days.at(-2)! : null;
  // os monstros que as tarefas de ontem tinham (a cobrança mostra os das perdidas)
  const yesterdayMonsters = useMemo(() => (yesterday ? monstersForWave(yesterday.wave) : new Map<string, never>()), [yesterday]);
  useEffect(() => {
    const pending = tasks.filter((t) => t.status === "pendente");
    const input: VisitInput = {
      dayKey: today,
      tasks: tasks.map((t) => ({ key: t.key, status: t.status })),
      visible: pending.slice(0, slotCount(boss)).map((t) => t.key),
      boss: boss ? boss.state : null,
      yesterday:
        prev && yesterday && prev.xpLost + prev.hpLost > 0 ? { missed: yesterday.wave.filter((t) => t.status === "perdido").map((t) => t.key), loss: prev.xpLost } : null,
    };
    const chargeSprite = (key: string) => {
      const m = yesterdayMonsters.get(key);
      return m ? monsterSprite(m) : null;
    };
    director.sync(input, { spriteOf: (key) => monsterSprite(monsters.get(key) ?? "slime"), boss: boss ? bossSprite(boss.kind) : null, chargeSprite }, director.peekTime(performance.now()));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [director, tasks, boss?.kind, boss?.state, monsters, prev, yesterday, yesterdayMonsters, today]);

  const keys = useMemo(
    () => [
      ...battleSprites(battleLayout({ W: 216, H: 441, S: 12, factor: 5, spr: 2, css: 1, dpr: 1 }, model)),
      ...[...monsters.values()].map(monsterSprite),
      ...[...yesterdayMonsters.values()].map(monsterSprite),
      ...(boss ? [bossSprite(boss.kind)] : []),
    ],
    [model, monsters, yesterdayMonsters, boss?.kind],
  );
  const images = useImages(keys);
  const flame = useFile(FOGUEIRA_CHAMA_FILE);
  // folhas dos monstros com quadros próprios: a da espera/ataque/dano/derrota sempre; a da entrada só se ainda falta
  // a entrada de algum deles hoje
  const sheetFiles = useMemo(() => {
    const files = new Set<string>();
    const entered = new Set(game.seen.entered);
    for (const t of tasks) {
      const data = framedDataFor(monsterSprite(monsters.get(t.key) ?? "slime"));
      if (!data) continue;
      files.add(data.sheets[0]!);
      if (t.status === "pendente" && !entered.has(t.key)) files.add(data.sheets[1]!);
    }
    // a cobrança de ontem, se ainda vai aparecer: o ataque (folha) e a saída (entrada)
    if (!game.seen.chargeShown && yesterday) {
      for (const t of yesterday.wave) {
        const m = t.status === "perdido" ? yesterdayMonsters.get(t.key) : undefined;
        const data = m ? framedDataFor(monsterSprite(m)) : undefined;
        if (data) data.sheets.forEach((f) => files.add(f));
      }
    }
    return [...files];
  }, [tasks, monsters, game.seen, yesterday, yesterdayMonsters]);
  const sheets = useSheets(sheetFiles);

  const sceneRef = useRef<BattleScene | null>(null);
  const painter = useMemo<Painter | null>(() => {
    if (!images || images === "erro" || flame === undefined || !sheets) return null;
    const scene = new BattleScene(model, director, images, flame, sheets);
    sceneRef.current = scene;
    return { paint: (ctx, s, now, motion) => scene.paint(ctx, s, now, motion) };
  }, [images, flame, model, director, sheets]);

  if (images === "erro") return <ImagesError />;

  const label = [
    `Onda ${state.wave}, nível ${state.level}.`,
    tasks.length === 0 ? "Nenhum inimigo hoje." : `${done} de ${tasks.length} ${tasks.length === 1 ? "inimigo derrubado" : "inimigos derrubados"}.`,
    `Placar ${done} a ${missed}.`,
    `Vida ${state.hp} de ${GAME.hpMax}. XP ${state.xp} de ${state.xpMax}. ${plural(model.coins, "moeda", "moedas")}.`,
    boss ? (boss.state === "lutando" ? `Chefe na onda: ${BOSS_NAMES[boss.kind]}.` : `${BOSS_NAMES[boss.kind]} derrotado hoje.`) : "",
    clean ? "Onda limpa!" : "",
    undone ? `Hoje não conta como dia perfeito: ${undone} saiu do dia sem ser feita.` : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <GameCanvas label={label} painter={painter}>
      {(s) => {
        const L = battleLayout(s, model);
        const shown = new Set(L.slots.map((x) => x.key));
        const describe = (t: (typeof tasks)[number]) => `${t.name}: ${AREA_LABEL[t.area]}, ${t.xp} XP, ${STATUS_LABEL[t.status].toLowerCase()}`;
        return (
          <>
            {task ? <button type="button" className="game-hit game-hit--backdrop" aria-label="Fechar detalhes do monstro" onClick={() => setSelected(null)} /> : null}
            <a className="game-hit" href={gameHref("equipamento")} aria-label="Equipamento: espada e armadura" style={over(L.sword, s)} />
            <a className="game-hit" href={gameHref("casa")} aria-label="Casa: personagem, nível, vida e XP" style={over(L.house, s)} />
            <a className="game-hit" href={gameHref("loja")} aria-label="Lojinha de bichinhos" style={over(L.shop, s)} />
            {L.slots.map((slot) => {
              const t = tasks.find((x) => x.key === slot.key)!;
              return (
                <button
                  key={t.key}
                  type="button"
                  className="game-hit"
                  data-status={t.status}
                  aria-pressed={selected === t.key}
                  aria-label={describe(t)}
                  style={over(slot.hit, s)}
                  onClick={() => setSelected((cur) => (cur === t.key ? null : t.key))}
                />
              );
            })}
            {tasks.map((t) =>
              shown.has(t.key) ? null : (
                <button key={t.key} type="button" className="visually-hidden" data-status={t.status} aria-pressed={selected === t.key} aria-label={describe(t)} onClick={() => setSelected((cur) => (cur === t.key ? null : t.key))} />
              ),
            )}
            {task ? (
              <>
                <p className="visually-hidden" role="status">{`${describe(task)}.`}</p>
                {L.go ? <a className="game-hit" href={AREA_HREF[task.area]} aria-label={`Abrir ${task.name} na aba ${AREA_LABEL[task.area]}`} style={over(L.go, s)} /> : null}
              </>
            ) : null}
            {task || presenting ? null : mission ? <MissionBadge record={mission} /> : game.missions.length > 0 ? <VillageBadge /> : null}
            {presenting ? <button type="button" className="game-skip" aria-label="Pular apresentação" onClick={() => sceneRef.current?.skip(performance.now())} /> : null}
          </>
        );
      }}
    </GameCanvas>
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
