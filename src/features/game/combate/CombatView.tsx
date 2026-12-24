// O combate de hoje (RPG, Etapa 3; docs/rpg-etapa3.md): o campo em tela cheia, com o herói e um inimigo por atividade, e a
// interface por cima. Só lê os dados das outras abas; tocar num inimigo mostra a atividade e leva até ela.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { gameHref } from "../../../app/router.ts";
import { useServices } from "../../../app/services.ts";
import { AREA_STRENGTH, enemyFor, missionStrength } from "../../../domain/game/bestiario.ts";
import type { EventOrigin } from "../../../domain/game/eventos.ts";
import type { VisitInput } from "../../../domain/game/encontro.ts";
import { leftUndone, type GameArea, type TaskStatus } from "../../../domain/game/engine.ts";
import type { MissionRecord } from "../../../domain/game/missoes.ts";
import { BOSS_NAMES, GAME } from "../../../domain/game/rules.ts";
import { plural } from "../../../domain/shared/format.ts";
import { encounterDirector } from "../anim/encontro.ts";
import { paintStats, prefersMotion } from "../GameCanvas.tsx";
import type { LoadedGame } from "../load.ts";
import { MissionBadge, VillageBadge } from "../missoes/MissionsScreen.tsx";
import { loadFile } from "../sprites/assets.ts";
import { BLEED, FightScene, type Art, type Fighter, type FightModel, type View } from "./cena.ts";
import { SLOTS, SLOTS_WITH_BOSS } from "./disposicao.ts";
import { Mesh } from "./malha.ts";
import { AMBIENTES, available, battleOf, type BattleId } from "../cenarios/ambientes.ts";
import { Passagem } from "../cenarios/Passagem.tsx";
import { artFile, creatureRig, HERO_ART, type CreatureId } from "./elenco.ts";
import { PRANCHA } from "../itens-arte/prancha.manifest.ts";
import { gearOf, wornOn } from "../../../domain/game/itens.ts";
import { outfitFiles, outfitKey, outfitOf, Wardrobe, type Outfit } from "../heroi/traje.ts";
import type { PetArt } from "./corpos.ts";
import "./Combate.css";

const STATUS_LABEL: Record<TaskStatus, string> = { feito: "Derrubado", pendente: "De pé", perdido: "Perdido", coberto: "Coberto" };
const AREA_HREF: Record<GameArea, string> = { rotina: "#/rotina", treino: "#/treino", alimentacao: "#/alimentacao" };
const AREA_LABEL: Record<GameArea, string> = { rotina: "Rotina", treino: "Treino", alimentacao: "Alimentação" };

/** De que aba é cada evento que não é da onda (as missões têm o caminho delas). */
const AREA_OF: Record<EventOrigin, GameArea> = { rotina: "rotina", treino: "treino", alimentacao: "alimentacao", vila: "rotina" };

/** Uma atividade em campo: tarefa de uma aba ou missão da vila. */
interface Foe {
  key: string;
  name: string;
  from: string;
  xp: number;
  coins: number;
  status: TaskStatus;
  go: { href: string; label: string; text: string };
}

/** O companheiro, se ele tem desenho no estilo da cena. */
export const petArt = (id: string | null): PetArt | null => (id !== null && id in PRANCHA.pets ? (id as PetArt) : null);

/** Carrega os desenhos pedidos; o cenário, o herói com o que ele veste, o companheiro e o mercador vêm sempre. */
function useArt(place: BattleId, ids: readonly CreatureId[], outfit: Outfit, pet: PetArt | null): Art | null | "erro" {
  const sig = [...new Set(ids)].sort().join("|");
  const look = `${outfitKey(outfit)}|${pet}`;
  const [state, setState] = useState<{ sig: string; art: Art } | "erro" | null>(null);
  useEffect(() => {
    let alive = true;
    const { art } = AMBIENTES[place];
    const scenery: [string, string][] = art ? [["cenario", art.file], ...(art.front ? [["frente", art.front] as [string, string]] : [])] : [];
    const files: [string, string][] = [...scenery, ...HERO_ART.map((id): [string, string] => [id, artFile(id)]), ...outfitFiles(outfit), ["mercador", "game/loja/mercador.png"], ["barraca", "game/loja/barraca.png"]];
    if (pet) files.push([`pet-${pet}`, `game/companheiros/${pet}.png`]);
    for (const id of sig ? (sig.split("|") as CreatureId[]) : []) files.push([id, artFile(id)]);
    Promise.all(files.map(async ([id, file]) => [id, await loadFile(file)] as const)).then(
      (list) => alive && setState({ sig, art: new Map(list) }),
      () => alive && setState("erro"),
    );
    return () => {
      alive = false;
    };
  }, [sig, place, look]); // eslint-disable-line react-hooks/exhaustive-deps
  if (state === "erro") return "erro";
  // enquanto um desenho novo chega, a cena segue com os que já tem
  return state ? state.art : null;
}

/** Com `covered`, a loja está aberta por cima: a cena espera como estava, sem gastar bateria. */
export function CombatView({ game, mission, calling, covered = false }: { game: LoadedGame; mission: MissionRecord | null; calling: boolean; covered?: boolean }) {
  const services = useServices();
  const { state } = game;
  const today = game.seen.dayKey;
  const tasks = useMemo(() => state.today?.wave ?? [], [state]);
  const boss = state.boss === "nenhum" ? null : { kind: state.bossKind, state: state.boss };
  const done = tasks.filter((t) => t.status === "feito").length;
  const missed = tasks.filter((t) => t.status === "perdido").length;
  const clean = state.days.at(-1)?.outcome === "limpa";
  const undone = leftUndone(game.days.at(-1));

  // as missões da vila também viram luta: a aceita espera em campo, a concluída hoje cai (não contam no placar da onda)
  const pet = petArt(game.record.companion);
  const outfit = useMemo(() => outfitOf(wornOn(gearOf(game.record).changes, today)), [game.record, today]);
  const foes = useMemo<Foe[]>(() => {
    const quests = game.missions.filter((m) => (mission ? m.id === mission.id : false) || (m.status === "concluida" && m.completedOn === today));
    // semanais, mensais, deveres pontuais e treinos de outros dias: também lutam quando são feitos, fora do placar
    const others = game.events.filter((e) => !e.wave && e.category !== "missao");
    return [
      ...tasks.map((t): Foe => ({ key: t.key, name: t.name, from: AREA_LABEL[t.area], xp: t.xp, coins: 0, status: t.status, go: { href: AREA_HREF[t.area], label: `Abrir ${t.name} na aba ${AREA_LABEL[t.area]}`, text: `Ir para ${AREA_LABEL[t.area]}` } })),
      ...quests.map((m): Foe => ({ key: m.id, name: m.title, from: "Missão", xp: m.xp, coins: m.coins, status: m.status === "concluida" ? "feito" : "pendente", go: { href: gameHref("missoes"), label: `Abrir a missão ${m.title}`, text: "Ver missão" } })),
      ...others.map((e): Foe => {
        const area = AREA_OF[e.origin];
        return { key: e.foe, name: e.name, from: AREA_LABEL[area], xp: e.xp, coins: 0, status: "feito", go: { href: AREA_HREF[area], label: `Abrir ${e.name} na aba ${AREA_LABEL[area]}`, text: `Ir para ${AREA_LABEL[area]}` } };
      }),
    ];
  }, [tasks, game.missions, game.events, mission, today]);

  const prev = state.days.length >= 2 ? state.days.at(-2)! : null;
  const fell = prev?.knockedOut ? prev : null;
  const model = useMemo<FightModel>(() => {
    const fighters = new Map<string, Fighter>();
    for (const t of tasks) {
      const e = enemyFor(AREA_STRENGTH[t.area], t.key, today);
      fighters.set(t.key, { key: t.key, id: e.id, name: e.name, strength: e.strength, xp: t.xp, coins: 0 });
    }
    const others = new Map(game.events.map((e) => [e.foe, e]));
    for (const f of foes) {
      if (fighters.has(f.key)) continue;
      const other = f.from === "Missão" ? undefined : others.get(f.key);
      const e = enemyFor(other ? AREA_STRENGTH[AREA_OF[other.origin]] : missionStrength(f), f.key, today);
      fighters.set(f.key, { key: f.key, id: e.id, name: e.name, strength: e.strength, xp: f.xp, coins: f.coins });
    }
    const yesterday = new Map<string, Fighter>();
    for (const t of game.yesterday?.wave ?? []) {
      if (t.status !== "perdido") continue;
      const e = enemyFor(AREA_STRENGTH[t.area], t.key, game.yesterday!.dayKey);
      yesterday.set(t.key, { key: t.key, id: e.id, name: e.name, strength: e.strength, xp: t.xp, coins: 0 });
    }
    return { fighters, boss: boss?.kind ?? null, yesterday, clean, selected: null, fall: fell ? { xp: fell.xpFall } : null, pet };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tasks, foes, game.events, today, game.yesterday, boss?.kind, clean, fell, pet]);

  // O diretor do encontro do dia: decide o que apresentar e lembra o que este aparelho já mostrou.
  // Primeiro o encontro, depois o evento: se o app fechar entre os dois, a próxima leitura do jogo conclui.
  const director = useMemo(() => {
    const due = new Map(game.events.filter((e) => e.state === "pendente").map((e) => [e.foe, e.id]));
    return encounterDirector(today, game.seen, async (seen) => {
      await services.encounter.save(seen);
      const shown = [...due].filter(([foe]) => seen.statuses[foe] === "feito");
      if (shown.length === 0) return;
      await services.gameEvents.present(shown.map(([, id]) => id), new Date());
      for (const [foe] of shown) due.delete(foe);
    });
  }, [today, game.seen, game.events, services]);
  const [presenting, setPresenting] = useState(director.presenting);
  useEffect(() => {
    setPresenting(director.presenting);
    director.onPresentingChange = setPresenting;
    return () => {
      if (director.onPresentingChange === setPresenting) director.onPresentingChange = null;
    };
  }, [director]);

  // As lutas de hoje que faltam mostrar: quem já estava de pé primeiro, depois quem foi feito sem nunca aparecer.
  const owed = useMemo(() => {
    const due = game.events.filter((e) => e.state === "pendente" && director.seen.statuses[e.foe] !== "feito" && foes.some((f) => f.key === e.foe)).map((e) => e.foe);
    const standing = (key: string) => director.seen.statuses[key] === "pendente";
    return [...due.filter(standing), ...due.filter((k) => !standing(k))];
    // a cada apresentação que termina, sai quem já caiu
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game.events, foes, director, presenting]);
  const still = !prefersMotion();
  const { visible, arriving } = useMemo(() => {
    const pending = foes.filter((f) => f.status === "pendente");
    // a missão aceita sempre tem lugar em campo
    const quest = pending.filter((f) => f.from === "Missão");
    const room = (boss?.state === "lutando" ? SLOTS_WITH_BOSS : SLOTS) - quest.length;
    // quem foi feito luta antes de os pendentes tomarem o campo; parado, não há luta para esperar
    const arriving = still ? [] : owed.slice(0, Math.max(0, boss ? SLOTS_WITH_BOSS - quest.length : room));
    const rest = pending.filter((f) => f.from !== "Missão").slice(0, Math.max(0, room - arriving.length));
    return { visible: pending.filter((f) => quest.includes(f) || rest.includes(f)), arriving };
  }, [foes, boss?.state, owed, still]); // eslint-disable-line react-hooks/exhaustive-deps
  const waiting = foes.filter((f) => f.status === "pendente").length - visible.length;

  // antes de pintar: entre um grupo de lutas e o seguinte, a tela não pisca
  useLayoutEffect(() => {
    const input: VisitInput = {
      dayKey: today,
      tasks: foes.map((f) => ({ key: f.key, status: f.status })),
      visible: visible.map((f) => f.key),
      boss: boss ? boss.state : null,
      yesterday: prev && game.yesterday && prev.xpLost + prev.hpLost > 0 ? { missed: [...model.yesterday.keys()], loss: prev.xpLost, fell: prev.knockedOut } : null,
      owed,
      arriving,
    };
    director.sync(
      input,
      { spriteOf: (key) => model.fighters.get(key)!.id, boss: boss?.kind ?? null, chargeSprite: (key) => model.yesterday.get(key)?.id ?? null, rig: (id) => creatureRig(id as CreatureId) },
      director.peekTime(performance.now()),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [director, foes, visible, owed, arriving, model, boss?.kind, boss?.state, prev, game.yesterday, today]);

  // onde é a luta de hoje; sem a arte do lugar, na Floresta
  const place = available(battleOf({ boss: boss !== null, training: tasks.some((t) => t.area === "treino") }));
  const art = useArt(place, useMemo(() => [...[...model.fighters.values(), ...model.yesterday.values()].map((f) => f.id), ...(model.boss ? [model.boss] : [])], [model]), outfit, pet);
  const [selected, setSelected] = useState<string | null>(null);
  const picked = foes.find((f) => f.key === selected) ?? null;

  // a cena vive enquanto o dia e os desenhos forem os mesmos; os dados novos entram nela
  const scene = useMemo(() => (art && art !== "erro" ? new FightScene(model, director, art, AMBIENTES[place], new Wardrobe(artOutfit(art, outfit), art)) : null), [art, director]); // eslint-disable-line react-hooks/exhaustive-deps
  if (scene) scene.model = { ...model, selected: picked?.key ?? null };
  const stage = useStage(scene, scene?.model, covered);

  if (art === "erro") {
    return (
      <p className="game-stage__error" role="alert">
        As imagens do jogo não carregaram. Abra o app com internet uma vez para elas ficarem guardadas.
      </p>
    );
  }

  const label = [
    `Onda ${state.wave}, nível ${state.level}.`,
    tasks.length === 0 ? "Nenhum inimigo hoje." : `${done} de ${tasks.length} ${tasks.length === 1 ? "inimigo derrubado" : "inimigos derrubados"}.`,
    `Placar ${done} a ${missed}.`,
    `Vida ${state.hp} de ${GAME.hpMax}. XP ${state.xp} de ${state.xpMax}. ${plural(game.coins, "moeda", "moedas")}.`,
    boss ? (boss.state === "lutando" ? `Chefe na onda: ${BOSS_NAMES[boss.kind]}.` : `${BOSS_NAMES[boss.kind]} derrotado hoje.`) : "",
    clean ? "Onda limpa!" : "",
    undone ? `Hoje não conta como dia perfeito: ${undone} saiu do dia sem ser feita.` : "",
  ]
    .filter(Boolean)
    .join(" ");
  const notes = [
    // só depois da luta: o aviso não conta o fim antes da hora
    presenting ? "" : boss?.state === "derrotado" ? `${BOSS_NAMES[boss.kind]} derrotado!` : clean ? "Onda limpa!" : "",
    !clean && undone && tasks.length > 0 && done === tasks.length ? `Dia não perfeito: ${undone} saiu sem ser feita` : "",
    tasks.length === 0 ? "Dia de descanso" : "",
    waiting > 0 ? `+${waiting} à espera` : "",
  ].filter(Boolean);
  const describe = (f: Foe) => `${f.name}: ${f.from}, ${f.xp} XP, ${STATUS_LABEL[f.status].toLowerCase()}`;
  const toggle = (key: string) => setSelected((cur) => (cur === key ? null : key));
  const shown = new Set(visible.map((f) => f.key));
  // o toque vai para quem se vê na frente: os botões seguem a mesma ordem do desenho, do fundo para a frente
  const hits = foes
    .map((f) => ({ f, box: shown.has(f.key) && stage.view ? (scene?.hitBox(f.key) ?? null) : null }))
    .sort((a, b) => (scene ? scene.ground(a.f.key) - scene.ground(b.f.key) : 0));

  return (
    <div className="fight" data-ambiente={place} data-traje={scene ? outfitKey(scene.wardrobe.outfit) : undefined} data-companheiro={scene?.model.pet ?? undefined} ref={stage.box}>
      <canvas ref={stage.campo} className="fight__field" style={{ inset: `-${BLEED}px` }} aria-hidden="true" />
      <canvas ref={stage.cast} aria-hidden="true" />
      <canvas ref={stage.frente} className="fight__field" style={{ inset: `-${BLEED}px` }} aria-hidden="true" />
      <canvas ref={stage.fx} role="img" aria-label={label} />
      <div className="fight__hud" aria-hidden="true">
        <div className="fight__panel fight__hero">
          <span className="fight__level">{state.level}</span>
          <Meter kind="hp" name="Vida" value={state.hp} max={GAME.hpMax} />
          <Meter kind="xp" name="XP" value={state.xp} max={state.xpMax} />
        </div>
        <div className="fight__panel fight__score">
          <span>Onda {state.wave}</span>
          <strong>
            {done} a {missed}
          </strong>
          <span className="fight__coins">{plural(game.coins, "moeda", "moedas")}</span>
        </div>
      </div>
      <nav className="fight__nav" aria-label="Lugares do jogo">
        <a href={gameHref("equipamento")} aria-label="Equipamento: espada e armadura">
          Equipamento
        </a>
        <a href={gameHref("casa")} aria-label="Casa: personagem, nível, vida e XP">
          Casa
        </a>
      </nav>
      {boss?.state === "lutando" ? (
        <div className="fight__boss" aria-hidden="true">
          <span>{BOSS_NAMES[boss.kind]}</span>
          <span className="fight__bar">
            <span style={{ width: `${tasks.length > 0 ? 100 * (1 - done / tasks.length) : 100}%` }} />
          </span>
        </div>
      ) : null}
      {notes.length > 0 ? (
        <div className="fight__notes" aria-hidden="true">
          {notes.map((n) => (
            <span key={n}>{n}</span>
          ))}
        </div>
      ) : null}
      {scene && stage.view && !presenting ? <a className="game-hit fight__merchant" href={gameHref("loja")} aria-label="Mercador: ver a loja" style={scene.merchantBox() as CSSProperties} /> : null}
      {picked ? <button type="button" className="game-hit game-hit--backdrop" aria-label="Fechar detalhes do monstro" onClick={() => setSelected(null)} /> : null}
      {hits.map(({ f, box }) => {
        return (
          <button
            key={f.key}
            type="button"
            className={box ? "game-hit" : "visually-hidden"}
            data-status={f.status}
            aria-pressed={selected === f.key}
            aria-label={describe(f)}
            style={box ? (box as CSSProperties) : undefined}
            onClick={() => toggle(f.key)}
          />
        );
      })}
      {picked ? (
        <div className="fight__card">
          <p className="visually-hidden" role="status">{`${describe(picked)}.`}</p>
          <div aria-hidden="true">
            <p className="fight__card-name">{picked.name}</p>
            <p>
              {model.fighters.get(picked.key)?.name}, {picked.from}. {picked.status === "feito" ? "Derrubado" : `Vale ${picked.xp} XP${picked.coins > 0 ? ` e ${plural(picked.coins, "moeda", "moedas")}` : ""}`}.
            </p>
          </div>
          <a href={picked.go.href} aria-label={picked.go.label}>
            {picked.go.text}
          </a>
        </div>
      ) : null}
      {picked || presenting ? null : (
        <div className="fight__places">
          <VillageBadge calling={calling} />
          {mission ? <MissionBadge record={mission} /> : null}
        </div>
      )}
      {presenting ? <button type="button" className="game-skip" aria-label="Pular apresentação" onClick={() => scene?.skip(performance.now())} /> : null}
      <Passagem key={place} to={place} ready={scene?.place === AMBIENTES[place]} />
    </div>
  );
}

/** Enquanto o desenho da roupa nova não chega, ele continua com o que já dá para mostrar. */
const artOutfit = (art: Art, o: Outfit): Outfit => (outfitFiles(o).every(([k]) => art.has(k)) ? o : { arma: null, elmo: null, corpo: null, botas: null });

function Meter({ kind, name, value, max }: { kind: "hp" | "xp"; name: string; value: number; max: number }) {
  return (
    <span className="fight__meter" data-kind={kind}>
      <span>{name}</span>
      <span className="fight__bar">
        <span style={{ width: `${Math.max(0, Math.min(100, (value / max) * 100))}%` }} />
      </span>
      <span>
        {value}/{max}
      </span>
    </span>
  );
}

/** A tela da cena: mede o espaço e pinta no ritmo que ela pede (parada com "reduzir movimento"). */
function useStage(scene: FightScene | null, model: FightModel | undefined, covered: boolean) {
  const node = useRef<HTMLDivElement | null>(null);
  const campo = useRef<HTMLCanvasElement | null>(null);
  const frente = useRef<HTMLCanvasElement | null>(null);
  const cast = useRef<HTMLCanvasElement | null>(null);
  const fx = useRef<HTMLCanvasElement | null>(null);
  const mesh = useRef<Mesh | null>(null);
  const [view, setView] = useState<View | null>(null);
  const box = useCallback((el: HTMLDivElement | null) => {
    node.current = el;
  }, []);
  useLayoutEffect(() => {
    const el = node.current;
    if (!el) return undefined;
    const measure = () => {
      const next = { W: el.clientWidth, H: el.clientHeight, dpr: window.devicePixelRatio || 1 };
      if (next.W === 0 || next.H === 0) return;
      setView((cur) => (cur && cur.W === next.W && cur.H === next.H && cur.dpr === next.dpr ? cur : next));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  if (scene && view) scene.resize(view);

  useEffect(() => {
    if (campo.current && frente.current && view && scene) scene.paintField({ campo: campo.current, frente: frente.current }, view);
  }, [scene, view]);
  // a memória de vídeo volta assim que a tela fecha
  useEffect(() => () => mesh.current?.release(), []);
  // trocou de roupa: a malha solta os desenhos da anterior
  useEffect(() => () => scene && mesh.current?.forget(scene.wardrobe.arts()), [scene]);

  useEffect(() => {
    const ctx = fx.current?.getContext("2d");
    if (covered || !ctx || !campo.current || !frente.current || !cast.current || !view || !scene) return undefined;
    for (const c of [cast.current, ctx.canvas]) {
      const [w, h] = [Math.round(view.W * view.dpr), Math.round(view.H * view.dpr)];
      if (c.width === w && c.height === h) continue;
      c.width = w;
      c.height = h;
    }
    mesh.current ??= new Mesh(cast.current);
    const layers = { campo: campo.current, frente: frente.current, mesh: mesh.current, fx: ctx };
    const motion = prefersMotion();
    let raf = 0;
    let last = -Infinity;
    let fps = 60;
    const tick = (now: number) => {
      if (now - last >= 1000 / fps - 2) {
        const t0 = performance.now();
        fps = scene.paint(layers, view, now, motion);
        const ms = performance.now() - t0;
        paintStats.frames += 1;
        paintStats.totalMs += ms;
        paintStats.maxMs = Math.max(paintStats.maxMs, ms);
        last = now;
      }
      if (fps > 0) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // com "reduzir movimento" a tela só repinta quando os dados mudam
  }, [scene, view, model?.selected, model?.fighters, covered]);
  return { box, campo, frente, cast, fx, view };
}
