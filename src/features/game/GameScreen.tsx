// Aba Jogo (docs/jogo.md): tela cheia em pixel art. O combate (onda de hoje) ocupa todo o espaço acima da barra;
// os botões da espada e da casinha abrem o Equipamento e a Casa, que também são telas de jogo, com botão de voltar.
// Só lê os dados das outras abas; tocar num monstro mostra a tarefa e leva à aba dela.
import { useCallback, useEffect, useMemo, useState } from "react";
import { useAppLocation, useNow } from "../../app/hooks.ts";
import { gameHref, type GameSection } from "../../app/router.ts";
import { useServices } from "../../app/services.ts";
import { settingsStore } from "../../app/state.ts";
import type { GameArea, GameState, TaskStatus, WaveTask } from "../../domain/game/engine.ts";
import { GAME, MATERIAL_NAMES } from "../../domain/game/rules.ts";
import { plural } from "../../domain/shared/format.ts";
import { deviceTimeZone, formatDayCompact, logicalDayKey } from "../../domain/time/dates.ts";
import { LoadingRegion, useStore } from "../../ui/index.ts";
import { loadGame, type LoadedGame } from "./load.ts";
import type { MonsterKind } from "./pixel/art.ts";
import { battleLayout, drawBattle, type BattleModel } from "./pixel/battle.ts";
import type { Pix } from "./pixel/pix.ts";
import { over, PixelStage, type Stage } from "./pixel/PixelStage.tsx";
import { armoryLayout, drawArmory, drawHouse, houseLayout } from "./pixel/rooms.ts";
import "./Game.css";

type Loaded = { status: "loading" } | { status: "ready"; game: LoadedGame } | { status: "error" };

const TITLES: Record<GameSection, string> = { onda: "Jogo", equipamento: "Equipamento", casa: "Casa" };

export function GameScreen() {
  const services = useServices();
  const settings = useStore(settingsStore);
  const now = useNow();
  const tz = deviceTimeZone();
  const today = logicalDayKey(now, tz);
  const weekStartsOn = settings?.weekStartsOn ?? 1;
  const section = (useAppLocation().section ?? "onda") as GameSection;
  const [loaded, setLoaded] = useState<Loaded>({ status: "loading" });

  // Recalcula ao abrir, ao virar o dia e ao voltar para o app (o que foi marcado nas outras abas entra na hora).
  useEffect(() => {
    let alive = true;
    const run = () =>
      loadGame(services, new Date(), tz, weekStartsOn).then(
        (game) => alive && setLoaded({ status: "ready", game }),
        () => alive && setLoaded({ status: "error" }),
      );
    void run();
    const onVisible = () => {
      if (document.visibilityState === "visible") void run();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      alive = false;
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [services, tz, weekStartsOn, today]);

  return (
    <div className="game-stage" data-section={section}>
      <h1 className="visually-hidden" tabIndex={-1} data-screen-title="">
        {TITLES[section]}
      </h1>
      {loaded.status === "loading" ? (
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
        <HouseView state={loaded.game.state} name={settings?.displayName ?? ""} />
      ) : (
        <BattleView state={loaded.game.state} />
      )}
    </div>
  );
}

// ---------- Combate ----------

const KIND: Record<GameArea, MonsterKind> = { rotina: "goblin", treino: "orc", alimentacao: "slime" };
const STATUS_LABEL: Record<TaskStatus, string> = { feito: "derrubado", pendente: "de pé", perdido: "perdido", coberto: "coberto" };
const AREA_HREF: Record<GameArea, string> = { rotina: "#/rotina", treino: "#/treino", alimentacao: "#/alimentacao" };
const AREA_LABEL: Record<GameArea, string> = { rotina: "Rotina", treino: "Treino", alimentacao: "Alimentação" };
const BATTLE_W = 170;
const ROOM_W = 144;
const MIN_H = 220;

function BattleView({ state }: { state: GameState }) {
  const wave = useMemo<WaveTask[]>(() => state.today?.wave ?? [], [state]);
  const [selected, setSelected] = useState<number | null>(null);
  const kinds = useMemo(() => wave.map((t) => KIND[t.area]), [wave]);
  const done = wave.filter((t) => t.status === "feito").length;
  const missed = wave.filter((t) => t.status === "perdido").length;
  const clean = state.days.at(-1)?.outcome === "limpa";
  const task = selected !== null ? wave[selected] : undefined;

  const model: BattleModel = useMemo(
    () => ({
      sword: state.sword.material,
      armor: state.armor.material,
      enemies: wave.map((t) => ({ kind: KIND[t.area], down: t.status === "feito" })),
      wave: state.wave,
      level: state.level,
      xp: state.xp,
      xpMax: GAME.xpPerLevel,
      hp: state.hp,
      hpMax: GAME.hpMax,
      done,
      missed,
      clean,
      selected: task ? selected : null,
      info: task ? { title: task.name, line: `${AREA_LABEL[task.area]} · ${task.xp} XP`, status: STATUS_LABEL[task.status], go: "IR ›" } : null,
    }),
    [state, wave, done, missed, clean, selected, task],
  );
  const draw = useCallback((p: Pix, s: Stage) => drawBattle(p, battleLayout(s.W, s.H, kinds), model), [kinds, model]);

  const label = [
    `Onda ${state.wave}, nível ${state.level}.`,
    wave.length === 0 ? "Nenhum inimigo hoje." : `${done} de ${wave.length} ${wave.length === 1 ? "inimigo derrubado" : "inimigos derrubados"}.`,
    `Placar ${done} a ${missed}.`,
    `Vida ${state.hp} de ${GAME.hpMax}. XP ${state.xp} de ${GAME.xpPerLevel}.`,
    clean ? "Onda limpa!" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <PixelStage targetW={BATTLE_W} minH={MIN_H} label={label} draw={draw}>
      {(s) => {
        const L = battleLayout(s.W, s.H, kinds);
        const shown = new Set(L.slots.map((x) => x.index));
        return (
          <>
            {task ? <button type="button" className="game-hit game-hit--backdrop" aria-label="Fechar detalhes do monstro" onClick={() => setSelected(null)} /> : null}
            <a className="game-hit" href={gameHref("equipamento")} aria-label="Equipamento: espada e armadura" style={over(L.sword, s)} />
            <a className="game-hit" href={gameHref("casa")} aria-label="Casa: personagem, nível, vida e XP" style={over(L.house, s)} />
            {L.slots.map((slot) => {
              const t = wave[slot.index]!;
              return (
                <button
                  key={t.key}
                  type="button"
                  className="game-hit"
                  data-status={t.status}
                  aria-pressed={selected === slot.index}
                  aria-label={`${t.name}: ${AREA_LABEL[t.area]}, ${t.xp} XP, ${STATUS_LABEL[t.status]}`}
                  style={over(slot.hit, s)}
                  onClick={() => setSelected((cur) => (cur === slot.index ? null : slot.index))}
                />
              );
            })}
            {wave.map((t, i) =>
              shown.has(i) ? null : (
                <button key={t.key} type="button" className="visually-hidden" data-status={t.status} aria-pressed={selected === i} aria-label={`${t.name}: ${AREA_LABEL[t.area]}, ${t.xp} XP, ${STATUS_LABEL[t.status]}`} onClick={() => setSelected((cur) => (cur === i ? null : i))} />
              ),
            )}
            {task ? (
              <>
                <p className="visually-hidden" role="status">{`${task.name}: ${AREA_LABEL[task.area]}, ${task.xp} XP, ${STATUS_LABEL[task.status]}.`}</p>
                <a className="game-hit" href={AREA_HREF[task.area]} aria-label={`Abrir ${task.name} na aba ${AREA_LABEL[task.area]}`} style={over(L.go, s)} />
              </>
            ) : null}
          </>
        );
      }}
    </PixelStage>
  );
}

// ---------- Casa ----------

function HouseView({ state, name }: { state: GameState; name: string }) {
  const model = useMemo(
    () => ({
      name,
      sword: state.sword.material,
      armor: state.armor.material,
      level: state.level,
      hp: state.hp,
      hpMax: GAME.hpMax,
      xp: state.xp,
      xpMax: GAME.xpPerLevel,
      xpToNext: state.xpToNext,
      forca: state.forca,
      foco: state.foco,
      cleanWaves: state.cleanWaves,
      knockouts: state.knockouts,
      days: state.days,
    }),
    [state, name],
  );
  const draw = useCallback((p: Pix, s: Stage) => drawHouse(p, houseLayout(s.W, s.H), model), [model]);
  const outcomes: Record<string, string> = { limpa: "onda limpa", incompleta: "inimigos de pé", "sem-onda": "sem onda", "em-andamento": "hoje" };
  const label = [
    `${name || "Herói"}, nível ${state.level}, com espada de ${MATERIAL_NAMES[state.sword.material].toLowerCase()} e armadura de ${MATERIAL_NAMES[state.armor.material].toLowerCase()}.`,
    `Vida ${state.hp} de ${GAME.hpMax}.`,
    `XP ${state.xp} de ${GAME.xpPerLevel}, faltam ${state.xpToNext} para o nível ${state.level + 1}.`,
    `Força ${state.forca}, Foco ${state.foco}, ${plural(state.cleanWaves, "onda limpa", "ondas limpas")}, ${plural(state.knockouts, "queda", "quedas")}.`,
    `Últimas ondas: ${state.days
      .slice(-7)
      .map((d) => `${formatDayCompact(d.dayKey)} ${outcomes[d.outcome]}`)
      .join(", ")}.`,
  ].join(" ");
  return (
    <PixelStage targetW={ROOM_W} minH={MIN_H} label={label} draw={draw}>
      {(s) => <a className="game-hit" href={gameHref("onda")} aria-label="Voltar ao combate" style={over(houseLayout(s.W, s.H).back, s)} />}
    </PixelStage>
  );
}

// ---------- Equipamento ----------

function ArmoryView({ state }: { state: GameState }) {
  const sword = state.sword;
  const armor = state.armor;
  const cleanToNext = armor.nextAt === null ? null : armor.nextAt * GAME.cleanWavesPerArmor - state.cleanWaves;
  const model = useMemo(() => ({ sword, armor, cleanToNext, lossCap: state.lossCap }), [sword, armor, cleanToNext, state.lossCap]);
  const draw = useCallback((p: Pix, s: Stage) => drawArmory(p, armoryLayout(s.W, s.H), model), [model]);
  const name = (m: keyof typeof MATERIAL_NAMES) => MATERIAL_NAMES[m].toLowerCase();
  const label = [
    `Espada de ${name(sword.material)}: poder ${sword.points}, +${sword.points} de Força.`,
    sword.nextAt === null || sword.nextMaterial === null ? "Material mais alto alcançado." : `${sword.points} de ${sword.nextAt} pontos para ${MATERIAL_NAMES[sword.nextMaterial]}.`,
    `Armadura de ${name(armor.material)}: ${plural(armor.points, "ponto", "pontos")}; um dia ruim tira no máximo ${state.lossCap} XP e ${state.lossCap} de vida.`,
    cleanToNext === null || armor.nextMaterial === null ? "Material mais alto alcançado." : `Faltam ${plural(cleanToNext, "onda limpa", "ondas limpas")} para ${MATERIAL_NAMES[armor.nextMaterial]}.`,
  ].join(" ");
  return (
    <PixelStage targetW={ROOM_W} minH={MIN_H} label={label} draw={draw}>
      {(s) => <a className="game-hit" href={gameHref("onda")} aria-label="Voltar ao combate" style={over(armoryLayout(s.W, s.H).back, s)} />}
    </PixelStage>
  );
}
