// Aba Jogo (J2, docs/jogo.md): a onda de hoje em pixel art, o Equipamento (atalho da espada) e a Casa (atalho da casinha).
// Só lê os dados das outras abas; tocar num inimigo leva à aba da tarefa.
import { useCallback, useEffect, useState } from "react";
import { useAppLocation, useNow } from "../../app/hooks.ts";
import { gameHref, type GameSection } from "../../app/router.ts";
import { useServices } from "../../app/services.ts";
import { settingsStore } from "../../app/state.ts";
import type { DayResult, GameArea, GameState, TaskStatus, WaveTask } from "../../domain/game/engine.ts";
import { GAME, MATERIAL_NAMES, MATERIALS, type Equipment, type Material } from "../../domain/game/rules.ts";
import { plural } from "../../domain/shared/format.ts";
import { deviceTimeZone, formatDayCompact, logicalDayKey } from "../../domain/time/dates.ts";
import { LoadingRegion, ScreenHeader, Skeleton, useStore } from "../../ui/index.ts";
import { loadGame, type LoadedGame } from "./load.ts";
import { PixelCanvas, PixelText } from "./pixel/PixelCanvas.tsx";
import { drawBigSword, drawEnemy, drawHero, drawScene, drawSprite, SCENE_H, SCENE_W, swordColor, type Gear } from "./pixel/scene.ts";
import { ARMOR, HERO, HOUSE, INK, materialBand, swordSprite } from "./pixel/sprites.ts";
import "./Game.css";

type Loaded = { status: "loading" } | { status: "ready"; game: LoadedGame } | { status: "error" };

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

  const titles: Record<GameSection, string> = { onda: "Jogo", equipamento: "Equipamento", casa: "Casa" };
  return (
    <div className="screen-stack game">
      <ScreenHeader title={titles[section]} back={section === "onda" ? undefined : { href: gameHref("onda"), label: "Onda de hoje" }} />
      {loaded.status === "loading" ? (
        <LoadingRegion label="Montando a onda de hoje">
          <Skeleton height="220px" shape="block" />
          <Skeleton height="120px" shape="block" />
        </LoadingRegion>
      ) : loaded.status === "error" ? (
        <p className="game__error" role="alert">
          Não foi possível montar o jogo agora. Feche e abra o app para tentar de novo.
        </p>
      ) : section === "equipamento" ? (
        <EquipmentView state={loaded.game.state} />
      ) : section === "casa" ? (
        <HouseView state={loaded.game.state} name={settings?.displayName ?? ""} />
      ) : (
        <WaveView state={loaded.game.state} />
      )}
    </div>
  );
}

function gearOf(s: GameState): Gear {
  return { sword: s.sword.material, swordTier: s.sword.tier, armor: s.armor.material, armorTier: s.armor.tier };
}

// ---------- Onda de hoje ----------

const STATUS_LABEL: Record<TaskStatus, string> = { feito: "derrubado", pendente: "de pé", perdido: "perdido", coberto: "coberto" };
const AREA_HREF: Record<GameArea, string> = { rotina: "#/rotina", treino: "#/treino", alimentacao: "#/alimentacao" };
const AREA_LABEL: Record<GameArea, string> = { rotina: "Rotina", treino: "Treino", alimentacao: "Alimentação" };

function WaveView({ state }: { state: GameState }) {
  const wave = state.today?.wave ?? [];
  const todayResult = state.days.at(-1);
  const done = wave.filter((t) => t.status === "feito").length;
  const missed = wave.filter((t) => t.status === "perdido").length;
  const gear = gearOf(state);
  const draw = useCallback(
    (ctx: CanvasRenderingContext2D) =>
      drawScene(ctx, {
        gear,
        enemies: wave.map((t) => ({ area: t.area, down: t.status === "feito" })),
        wave: state.wave,
        level: state.level,
        xp: state.xp,
        xpMax: GAME.xpPerLevel,
        hp: state.hp,
        hpMax: GAME.hpMax,
        phase: 0,
      }),
    [state],
  );
  const label = `Onda ${state.wave}, nível ${state.level}. ${wave.length === 0 ? "Nenhum inimigo hoje." : `${done} de ${wave.length} ${wave.length === 1 ? "inimigo derrubado" : "inimigos derrubados"}.`}`;

  return (
    <>
      <div className="game__scene">
        <PixelCanvas width={SCENE_W} height={SCENE_H} draw={draw} label={label} className="game__canvas" />
        <nav className="game__shortcuts" aria-label="Atalhos do jogo">
          <a className="game__shortcut" href={gameHref("equipamento")} aria-label="Equipamento: espada e armadura" title="Equipamento">
            <PixelCanvas width={12} height={12} scale={2} label="" draw={drawSwordIcon} />
          </a>
          <a className="game__shortcut" href={gameHref("casa")} aria-label="Casa: personagem, nível, vida e XP" title="Casa">
            <PixelCanvas width={11} height={10} scale={2} label="" draw={drawHouseIcon} />
          </a>
        </nav>
      </div>

      <section className="game__panel" aria-labelledby="game-score">
        <div className="game__score">
          <h2 id="game-score" className="game__label">
            Placar de hoje
          </h2>
          <PixelText text={`${done} × ${missed}`} label={`${plural(done, "derrubado", "derrubados")}, ${plural(missed, "perdido", "perdidos")}`} color="#ffe47a" scale={4} />
        </div>
        <dl className="game__stats">
          <div>
            <dt>XP</dt>
            <dd>{`${state.xp}/${GAME.xpPerLevel}`}</dd>
          </div>
          <div>
            <dt>Vida</dt>
            <dd>{`${state.hp}/${GAME.hpMax}`}</dd>
          </div>
          <div>
            <dt>Força</dt>
            <dd>{state.forca}</dd>
          </div>
          <div>
            <dt>Foco</dt>
            <dd>{state.foco}</dd>
          </div>
        </dl>
        {todayResult?.outcome === "limpa" ? <p className="game__clean">Onda limpa! +1 nível.</p> : null}
      </section>

      <section className="game__panel" aria-labelledby="game-enemies">
        <h2 id="game-enemies" className="game__label">
          {wave.length === 0 ? "Nenhum inimigo hoje" : `Inimigos de hoje: ${done} de ${wave.length}`}
        </h2>
        {wave.length === 0 ? (
          <p className="game__note">Sem tarefas para hoje na Rotina, no Treino ou na dieta. Dia de descanso.</p>
        ) : (
          <ul className="game__enemies">
            {wave.map((t) => (
              <EnemyRow key={t.key} task={t} />
            ))}
          </ul>
        )}
        <p className="game__note">O que ficar de pé quando o dia virar (04:00) ataca: tira XP e vida.</p>
      </section>

      <LastWaves days={state.days} />
    </>
  );
}

function EnemyRow({ task }: { task: WaveTask }) {
  const draw = useCallback((ctx: CanvasRenderingContext2D) => drawEnemy(ctx, { area: task.area, down: task.status === "feito" }, 0, 16), [task.area, task.status]);
  return (
    <li>
      <a className="game__enemy" href={AREA_HREF[task.area]} data-status={task.status} data-area={task.area}>
        <PixelCanvas width={16} height={16} scale={2} label="" draw={draw} className="game__enemy-icon" />
        <span className="game__enemy-text">
          <span className="game__enemy-name">{task.name}</span>
          <span className="game__enemy-area">{`${AREA_LABEL[task.area]}, ${task.xp} XP`}</span>
        </span>
        <span className="game__enemy-status">{STATUS_LABEL[task.status]}</span>
      </a>
    </li>
  );
}

const OUTCOME_LABEL: Record<DayResult["outcome"], string> = { limpa: "onda limpa", incompleta: "inimigos de pé", "sem-onda": "sem onda", "em-andamento": "hoje" };

function LastWaves({ days }: { days: readonly DayResult[] }) {
  const last = days.slice(-7);
  return (
    <section className="game__panel" aria-labelledby="game-last">
      <h2 id="game-last" className="game__label">
        Últimas ondas
      </h2>
      <ol className="game__waves">
        {last.map((d) => (
          <li key={d.dayKey} className="game__wave" data-outcome={d.outcome} aria-label={`${formatDayCompact(d.dayKey)}: ${OUTCOME_LABEL[d.outcome]}, placar ${d.done} × ${d.missed}`}>
            <span className="game__wave-box" aria-hidden="true" />
            <span className="game__wave-day" aria-hidden="true">
              {formatDayCompact(d.dayKey)}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function drawSwordIcon(ctx: CanvasRenderingContext2D) {
  drawSprite(ctx, swordSprite(14), -1, -1, (ch) => (ch === "k" ? INK : ch === "r" ? "#8a6a4a" : ch === "g" || ch === "d" ? "#9aa3ad" : "#f4f4f6"));
}

function drawHouseIcon(ctx: CanvasRenderingContext2D) {
  drawSprite(ctx, HOUSE, 0, 0, (ch) => (ch === "k" ? INK : ch === "d" ? "#8a6a4a" : "#f4f4f6"));
}

// ---------- Equipamento ----------

function EquipmentView({ state }: { state: GameState }) {
  const sword = state.sword;
  const armor = state.armor;
  const drawSword = useCallback((ctx: CanvasRenderingContext2D) => drawBigSword(ctx, sword.material, 24), [sword.material]);
  const drawArmor = useCallback((ctx: CanvasRenderingContext2D) => drawArmorPiece(ctx, armor.material, 0, 0), [armor.material]);
  const cleanToNext = armor.nextAt === null ? null : armor.nextAt * GAME.cleanWavesPerArmor - state.cleanWaves;
  return (
    <>
      <section className="game__panel game__gear" aria-labelledby="gear-sword">
        <h2 id="gear-sword" className="visually-hidden">{`Espada de ${MATERIAL_NAMES[sword.material].toLowerCase()}`}</h2>
        <PixelText text={`ESPADA DE ${MATERIAL_NAMES[sword.material].toUpperCase()}`} color={materialBand(sword.material, 2, 2)} scale={3} fit label="" className="game__gear-title" />
        <PixelCanvas width={24} height={24} draw={drawSword} label={`Espada de ${MATERIAL_NAMES[sword.material].toLowerCase()}`} maxScale={6} className="game__gear-art" />
        <div className="game__gear-info">
          <p>{`Poder ${sword.points}: +${sword.points} de Força.`}</p>
          <NextMaterial eq={sword} unit="pontos" />
          <p className="game__note">Cresce com os seus recordes no treino: normal +1, forte +2, insano +3, e +1 quando o volume passa o da última vez.</p>
        </div>
        <Ladder current={sword} kind="espada" />
      </section>

      <section className="game__panel game__gear" aria-labelledby="gear-armor">
        <h2 id="gear-armor" className="visually-hidden">{`Armadura de ${MATERIAL_NAMES[armor.material].toLowerCase()}`}</h2>
        <PixelText text={`ARMADURA DE ${MATERIAL_NAMES[armor.material].toUpperCase()}`} color={materialBand(armor.material, 2, 2)} scale={3} fit label="" className="game__gear-title" />
        <PixelCanvas width={16} height={13} draw={drawArmor} label={`Armadura de ${MATERIAL_NAMES[armor.material].toLowerCase()}`} maxScale={8} className="game__gear-art" />
        <div className="game__gear-info">
          <p>{`${plural(armor.points, "ponto", "pontos")} de armadura. Um dia ruim tira no máximo ${state.lossCap} XP e ${state.lossCap} de vida.`}</p>
          {cleanToNext === null ? <p>Material mais alto alcançado.</p> : <p>{`Faltam ${plural(cleanToNext, "onda limpa", "ondas limpas")} para ${MATERIAL_NAMES[armor.nextMaterial!]}.`}</p>}
          <p className="game__note">Cresce com a constância: +1 ponto a cada 5 ondas limpas.</p>
        </div>
        <Ladder current={armor} kind="armadura" />
      </section>
    </>
  );
}

function NextMaterial({ eq, unit }: { eq: Equipment; unit: string }) {
  if (eq.nextAt === null || eq.nextMaterial === null) return <p>Material mais alto alcançado.</p>;
  return <p>{`${eq.points} de ${eq.nextAt} ${unit} para ${MATERIAL_NAMES[eq.nextMaterial]}.`}</p>;
}

function drawArmorPiece(ctx: CanvasRenderingContext2D, material: Material, x: number, y: number) {
  drawSprite(ctx, ARMOR, x, y, (ch, row) => (ch === "k" ? INK : materialBand(material, row, ch === "d" ? 0 : ch === "A" ? 2 : 1)));
}

/** A escada de materiais: os já alcançados acesos, os próximos apagados. */
function Ladder({ current, kind }: { current: Equipment; kind: "espada" | "armadura" }) {
  return (
    <ol className="game__ladder" aria-label={`Materiais da ${kind}`}>
      {MATERIALS.map((m, i) => (
        <LadderStep key={m} material={m} reached={i < current.tier} current={i === current.tier - 1} kind={kind} />
      ))}
    </ol>
  );
}

function LadderStep({ material, reached, current, kind }: { material: Material; reached: boolean; current: boolean; kind: "espada" | "armadura" }) {
  const draw = useCallback(
    (ctx: CanvasRenderingContext2D) => {
      if (kind === "espada") drawSprite(ctx, swordSprite(14), 0, -1, swordColor(material));
      else drawArmorPiece(ctx, material, 0, 0);
    },
    [material, kind],
  );
  return (
    <li className="game__step" data-reached={reached} data-current={current} aria-label={`${MATERIAL_NAMES[material]}${current ? ", atual" : reached ? ", alcançado" : ""}`}>
      <PixelCanvas width={kind === "espada" ? 14 : 16} height={13} scale={2} label="" draw={draw} />
      <span aria-hidden="true">{MATERIAL_NAMES[material]}</span>
    </li>
  );
}

// ---------- Casa ----------

function HouseView({ state, name }: { state: GameState; name: string }) {
  const gear = gearOf(state);
  const draw = useCallback((ctx: CanvasRenderingContext2D) => drawHero(ctx, gear, 2, 10), [gear.sword, gear.armor, gear.swordTier, gear.armorTier]);
  const heroName = (name || "Herói").toUpperCase();
  return (
    <>
      <section className="game__panel game__house" aria-labelledby="house-name">
        <div className="game__house-hero">
          <PixelCanvas width={HERO.w + 12} height={HERO.h + 12} draw={draw} label={`${name || "Herói"} com espada de ${MATERIAL_NAMES[gear.sword].toLowerCase()} e armadura de ${MATERIAL_NAMES[gear.armor].toLowerCase()}`} maxScale={8} />
        </div>
        <h2 id="house-name" className="visually-hidden">
          {name || "Herói"}
        </h2>
        <PixelText text={heroName} scale={3} fit label="" className="game__house-name" />
        <PixelText text={`NÍVEL ${state.level}`} label={`Nível ${state.level}`} color="#ffe47a" scale={3} />
      </section>

      <section className="game__panel" aria-label="Vida e XP">
        <Meter label="Vida" value={state.hp} max={GAME.hpMax} tone="vida" detail={`${state.hp} de ${GAME.hpMax}`} />
        <Meter label="XP" value={state.xp} max={GAME.xpPerLevel} tone="xp" detail={`${state.xp} de ${GAME.xpPerLevel}, faltam ${state.xpToNext} para o nível ${state.level + 1}`} />
        <dl className="game__stats">
          <div>
            <dt>Força</dt>
            <dd>{state.forca}</dd>
          </div>
          <div>
            <dt>Foco</dt>
            <dd>{state.foco}</dd>
          </div>
          <div>
            <dt>Ondas limpas</dt>
            <dd>{state.cleanWaves}</dd>
          </div>
          <div>
            <dt>Quedas</dt>
            <dd>{state.knockouts}</dd>
          </div>
        </dl>
        <p className="game__note">{`Vida zerada: o herói cai, a barra de XP volta a zero e ele levanta com ${GAME.hpAfterKnockout} de vida. O nível nunca cai.`}</p>
      </section>
    </>
  );
}

function Meter({ label, value, max, tone, detail }: { label: string; value: number; max: number; tone: "vida" | "xp"; detail: string }) {
  const pct = max > 0 ? Math.round((Math.max(0, Math.min(value, max)) * 100) / max) : 0;
  return (
    <div className="game__meter" data-tone={tone}>
      <span className="game__meter-label">{label}</span>
      <span className="game__meter-bar" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={value} aria-valuetext={detail}>
        <span className="game__meter-fill" style={{ width: `${pct}%` }} />
      </span>
      <span className="game__meter-detail">{detail}</span>
    </div>
  );
}
