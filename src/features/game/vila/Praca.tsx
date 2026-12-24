// A praça: a arte oficial da vila e quem está nela agora (domain/game/praca.ts), cada um um personagem de verdade (a mesma malha do combate)
// e um botão. No celular a vila é mais larga que a tela e se arrasta para os lados.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { NPC_IDS, type NpcId } from "../../../domain/game/missoes.ts";
import { NPCS } from "../../../domain/game/missoes-lista.ts";
import { artFile, HERO, HERO_ART } from "../combate/elenco.ts";
import { Mesh, type Figure, type Mark } from "../combate/malha.ts";
import { prefersMotion } from "../GameCanvas.tsx";
import { Hero, type HeroAct } from "../heroi/estados.ts";
import { outfitFiles, outfitKey, Wardrobe, type Outfit } from "../heroi/traje.ts";
import { PRANCHA } from "../itens-arte/prancha.manifest.ts";
import type { PetArt } from "../combate/corpos.ts";
import { npcArt, vilaArt, vilaFrontArt } from "../missoes/arte.ts";
import { loadFile } from "../sprites/assets.ts";
import { along, lengthOf, overlap, restNear, route, standBy, type Point } from "./caminho.ts";
import { depth, dialogSide, liftFor, openingScroll, placeOf, placesFor, reachFor, scrollTo, SPOTS, VILA, worldFor, type Place, type Standing, type World } from "./lugares.ts";

/** O que há com cada morador agora: um pedido novo, uma missão à espera, ou só conversa. */
export type Notice = "pedido" | "andamento" | "conversa" | null;
const NOTICE: Record<Exclude<Notice, null>, { mark: string; says: string }> = {
  pedido: { mark: "!", says: ", tem um pedido" },
  andamento: { mark: "?", says: ", espera notícias da missão" },
  conversa: { mark: "…", says: "" },
};

const FADE_MS = 700;
/** O companheiro anda atrás do herói: a que distância, e em quanto tempo o alcança (ms). */
const PET = { beside: 74, ms: 260 } as const;
/** O herói na vila, em pixels da arte por ms: perto ele anda, longe corre; nunca demora mais que `TRIP_MS`. */
const WALK = 0.24;
const RUN = 0.62;
const RUN_FROM = 200;
const TRIP_MS = 1300;

/** O que o herói faz quando a conversa anda: concorda, recusa ou comemora. `id` muda a cada vez. */
export interface Gesture {
  id: number;
  act: Extract<HeroAct, "concordar" | "recusar" | "vitoria">;
}
interface Walker {
  hero: Hero;
  at: Point;
  trip: { path: Point[]; length: number; start: number; ms: number } | null;
  /** Onde está o companheiro, e o passo dele. */
  pet: { x: number; y: number; step: number; flip: boolean } | null;
  /** Com quem já está. */
  beside: NpcId | null;
  gesture: number;
}

interface Props {
  /** O que o herói veste e quem anda com ele. */
  outfit: Outfit;
  pet: PetArt | null;
  here: readonly Standing[];
  notices: Readonly<Record<NpcId, Notice>>;
  /** Com quem o jogador está falando, e a altura da caixa de diálogo. */
  talking: NpcId | null;
  dialogHeight: number;
  /** Quem deve estar à vista ao entrar; null = quem chegou por último. */
  start: NpcId | null;
  gesture: Gesture | null;
  /** O herói chegou perto de quem foi tocado: a conversa pode começar. */
  onArrive: (npc: NpcId) => void;
  onPick: (npc: NpcId) => void;
  onLeave: () => void;
}

export function Praca({ outfit, pet, here, notices, talking, dialogHeight, start, gesture, onArrive, onPick, onLeave }: Props) {
  const scroller = useRef<HTMLDivElement | null>(null);
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const [world, setWorld] = useState<World | null>(null);
  const [images, setImages] = useState<ReadonlyMap<string, HTMLImageElement> | null>(null);
  /** Sem WebGL, os moradores aparecem como imagens paradas nos mesmos lugares. */
  const [still, setStill] = useState(false);
  const [edge, setEdge] = useState({ left: false, right: false });

  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el) return undefined;
    const measure = () => {
      const [W, H] = [el.clientWidth, el.clientHeight];
      if (W > 0 && H > 0) setWorld((cur) => (cur && cur.W === W && cur.H === H ? cur : worldFor(W, H)));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let alive = true;
    const files: [string, string][] = [...NPC_IDS.map((npc): [string, string] => [npc, `game/missoes/npcs/${npc}.png`]), ...HERO_ART.map((id): [string, string] => [id, artFile(id)]), ...outfitFiles(outfit)];
    if (pet) files.push([`pet-${pet}`, `game/companheiros/${pet}.png`]);
    Promise.all(files.map(async ([id, file]) => [id, await loadFile(file)] as const)).then(
      (list) => alive && setImages(new Map(list)),
      () => alive && setStill(true),
    );
    return () => {
      alive = false;
    };
  }, [outfitKey(outfit), pet]); // eslint-disable-line react-hooks/exhaustive-deps

  const edges = useCallback(() => {
    const el = scroller.current;
    if (!el) return;
    const next = { left: el.scrollLeft > 8, right: el.scrollLeft < el.scrollWidth - el.clientWidth - 8 };
    setEdge((cur) => (cur.left === next.left && cur.right === next.right ? cur : next));
  }, []);

  useEffect(() => {
    const el = scroller.current;
    el?.addEventListener("scroll", edges, { passive: true });
    return () => el?.removeEventListener("scroll", edges);
  }, [edges]);

  // ao entrar (ou girar a tela), quem interessa já está à vista; ao conversar, a câmera vai até o morador
  const placed = useRef(false);
  const partner = here.find((r) => r.npc === talking) ?? null;
  const first = here.find((r) => r.npc === start) ?? here.at(-1) ?? null;
  const side = partner && world ? dialogSide(partner, world) : null;
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el || !world) return;
    if (partner) el.scrollTo({ left: scrollTo(partner, world, side), behavior: placed.current && prefersMotion() ? "smooth" : "auto" });
    else if (!placed.current && first) el.scrollLeft = openingScroll(first, restNear(first, here, reachFor(world)), world);
    placed.current = true;
    edges();
  }, [world, partner, side, first, edges]);

  const mesh = useRef<Mesh | null>(null);
  /** Quem está em cena, com o quanto já apareceu (0 a 1): quem chega com a vila aberta surge aos poucos, e quem sai some aos poucos. */
  const cast = useRef<Map<string, { who: Standing; alpha: number }> | null>(null);
  const walker = useRef<Walker | null>(null);
  const live = useRef({ onArrive, gesture });
  live.current = { onArrive, gesture };
  useEffect(() => () => mesh.current?.release(), []);
  // sem a camada dos personagens, a conversa não espera por ninguém
  useEffect(() => {
    if (still && talking) live.current.onArrive(talking);
  }, [still, talking]);
  useEffect(() => {
    const c = canvas.current;
    if (!c || !world || !images) return undefined;
    // a faixa vale para qualquer um em qualquer ponto: não muda quando alguém chega
    const places = NPC_IDS.flatMap((npc) => SPOTS.map((_, spot) => placeOf({ npc, spot }, world)));
    // a tela dos personagens rola junto com a vila e cobre só a faixa da praça onde eles pisam; num aparelho muito denso,
    // um pouco menos fina
    const top = Math.floor(Math.min(...places.map((p) => p.y - p.height), (590 - HERO.frente.h * depth(590)) * world.scale) - 16);
    const tall = Math.ceil((VILA.h - 12) * world.scale) - top;
    c.style.top = `${top}px`;
    c.style.height = `${tall}px`;
    const k = Math.min(window.devicePixelRatio || 1, 2400 / world.w);
    // mudar a medida apaga a tela: só quando ela muda mesmo
    const [cw, ch] = [Math.round(world.w * k), Math.round(tall * k)];
    if (c.width !== cw) c.width = cw;
    if (c.height !== ch) c.height = ch;
    const m = (mesh.current ??= new Mesh(c));
    if (!m.ready) {
      setStill(true);
      return undefined;
    }
    const motion = prefersMotion();
    const wardrobe = new Wardrobe(outfit, images);
    const keyOf = (r: Standing) => `${r.npc}:${r.spot}`;
    const now = new Set(here.map(keyOf));
    const stage = (cast.current ??= new Map(here.map((r) => [keyOf(r), { who: r, alpha: 1 }])));
    for (const r of here) if (!stage.has(keyOf(r))) stage.set(keyOf(r), { who: r, alpha: 0 });
    // o herói: ao entrar espera perto de quem interessa (ou já ao lado, se veio falar com alguém)
    const w = (walker.current ??= { hero: new Hero("frente", performance.now()), at: partner ? standBy(partner, here, restNear(partner, here)) : restNear(first, here, reachFor(world)), trip: null, pet: null, beside: null, gesture: live.current.gesture?.id ?? 0 });
    const goTo = (to: Point, time: number) => {
      const path = route(w.at, to);
      const length = lengthOf(path);
      w.trip = motion && length > 6 ? { path, length, start: time, ms: Math.min(TRIP_MS, length / (length > RUN_FROM ? RUN : WALK)) } : null;
      if (!w.trip) w.at = to;
    };
    if (w.beside !== talking) {
      w.beside = null;
      if (partner) goTo(standBy(partner, here, w.at), performance.now());
      else w.trip = null;
    } else if (!talking && here.some((r) => overlap(w.at, r) > 20)) goTo(restNear(first, here, reachFor(world)), performance.now());
    /** Avança o herói até agora e diz como ele está. */
    const heroNow = (time: number) => {
      const { hero } = w;
      if (w.trip) {
        const u = Math.max(0, Math.min(1, (time - w.trip.start) / w.trip.ms));
        const p = along(w.trip.path, w.trip.length * u);
        w.at = { x: p.x, y: p.y };
        hero.play(w.trip.length > RUN_FROM ? "correr" : "andar", time);
        hero.look(Math.abs(p.dy) > Math.abs(p.dx) * 1.3 ? (p.dy < 0 ? "costas" : "frente") : p.dx < 0 ? "esquerda" : "direita", time);
        if (u === 1) w.trip = null;
      }
      if (!w.trip) {
        if (partner && w.beside !== partner.npc) {
          w.beside = partner.npc;
          live.current.onArrive(partner.npc);
        }
        if (partner) {
          const g = live.current.gesture;
          if (g && g.id !== w.gesture) {
            w.gesture = g.id;
            hero.play(g.act, time, { restart: true });
          } else if (hero.act === "parado" || hero.act === "andar" || hero.act === "correr") hero.play("conversar", time);
          hero.look(hero.act === "vitoria" ? "frente" : SPOTS[partner.spot]!.x < w.at.x ? "esquerda" : "direita", time);
        } else if (hero.act !== "vitoria") {
          hero.play("parado", time, { force: true });
          hero.look("frente", time);
        }
      }
      const size = HERO.lado.h * depth(w.at.y);
      hero.update(time, w.at.x, w.at.y, size);
      const pose = hero.pose(motion ? time : 0);
      // a armadura só tem vista de frente
      if (wardrobe.dressed) pose.art = "heroi-frente";
      const native = Object.values(HERO).find((x) => x.file === pose.art)!;
      return { pose, x: w.at.x * world.scale, y: w.at.y * world.scale, height: native.h * depth(w.at.y) * world.scale, width: native.w * depth(w.at.y) * world.scale, unit: size * world.scale };
    };
    /** O companheiro: do lado livre do herói, um passo atrás; quando ele anda, corre para alcançar. */
    const petNow = (time: number, dt: number) => {
      const side = (dir: number): Point => ({ x: w.at.x + dir * PET.beside * depth(w.at.y), y: w.at.y + 5 });
      const crowd = (p: Point) => here.reduce((n, r) => n + overlap(p, r), 0) + (p.x < 40 || p.x > VILA.w - 40 ? 999 : 0);
      const [l, r] = [side(-1), side(1)];
      const cur = (w.pet ??= { ...(crowd(r) < crowd(l) ? r : l), step: 0, flip: false });
      const near = Math.abs(cur.x - l.x) <= Math.abs(cur.x - r.x) ? l : r;
      const far = near === l ? r : l;
      const to = crowd(far) < crowd(near) ? far : near;
      const k = motion ? 1 - Math.exp(-dt / PET.ms) : 1;
      const [dx, dy] = [(to.x - cur.x) * k, (to.y - cur.y) * k];
      const speed = Math.hypot(to.x - cur.x, to.y - cur.y);
      cur.x += dx;
      cur.y += dy;
      const run = motion ? Math.min(1, speed / 26) : 0;
      cur.step += dt * 0.017;
      return { ...cur, run: run < 0.12 ? 0 : run, t: motion ? time : 0 };
    };
    let raf = 0;
    let last = -Infinity;
    const tick = (time: number) => {
      if (time - last >= 31) {
        const dt = last === -Infinity ? 0 : Math.min(120, time - last);
        const step = motion ? Math.min(1, (time - (last === -Infinity ? time : last)) / FADE_MS) : 1;
        last = time;
        const shown: (Place & { alpha: number })[] = [];
        for (const [key, a] of stage) {
          a.alpha = Math.max(0, Math.min(1, a.alpha + (now.has(key) ? step : -step)));
          if (a.alpha === 0 && !now.has(key)) stage.delete(key);
          else shown.push({ ...placeOf(a.who, world), alpha: a.alpha });
        }
        shown.sort((a, b) => a.y - b.y);
        const from = (scroller.current?.scrollLeft ?? 0) - 80;
        const figures: Figure[] = [];
        const marks: Mark[] = [];
        const hero = heroNow(time);
        let drawn = false;
        const drawPet = () => {
          if (!pet) return;
          const p = petNow(time, dt);
          const art = PRANCHA.pets[pet];
          const h = art.h * 0.43 * depth(p.y) * world.scale;
          const [x, y] = [p.x * world.scale, p.y * world.scale];
          marks.push({ kind: "sombra", x: x * k, y: (y - top) * k, rx: ((h * art.w) / art.h) * 0.42 * k, ry: h * 0.09 * k, alpha: 0.34 });
          figures.push({ id: `pet-${pet}`, img: images.get(`pet-${pet}`)!, x: x * k, y: (y - top) * k, height: h * k, flip: false, motion: { t: p.t, run: p.run, step: p.step } });
        };
        const drawHero = () => {
          drawn = true;
          const { pose, unit } = hero;
          marks.push({ kind: "sombra", x: hero.x * k, y: (hero.y - top) * k, rx: hero.width * 0.44 * (1 - pose.up) * k, ry: hero.width * 0.1 * k, alpha: 0.36 });
          figures.push({ id: pose.art, img: images.get(pose.art)!, pieces: wardrobe.pieces(pose.art), x: (hero.x + pose.dx * unit) * k, y: (hero.y - pose.up * unit - top) * k, height: hero.height * k, flip: pose.flip, motion: pose.motion });
          drawPet();
        };
        for (const p of shown) {
          if (!drawn && p.y > hero.y) drawHero();
          if (motion && (p.x + p.width < from || p.x - p.width > from + world.W + 160)) continue;
          marks.push({ kind: "sombra", x: p.x * k, y: (p.y - top) * k, rx: p.width * 0.44 * k, ry: p.width * 0.09 * k, alpha: 0.36 * p.alpha });
          if (p.npc === talking) marks.push({ kind: "marca", x: p.x * k, y: (p.y - top) * k, rx: p.width * 0.64 * k, ry: p.width * 0.18 * k, alpha: 1 });
          figures.push({ id: p.npc, img: images.get(p.npc)!, x: p.x * k, y: (p.y - top) * k, height: p.height * k, flip: false, alpha: p.alpha, motion: { t: motion ? time + NPC_IDS.indexOf(p.npc) * 730 : 0 } });
        }
        if (!drawn) drawHero();
        m.draw(figures, marks, { x: 0, y: 0 });
      }
      if (motion) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      m.forget(wardrobe.arts());
    };
  }, [world, images, talking, here]); // eslint-disable-line react-hooks/exhaustive-deps

  const lift = partner && world ? liftFor(partner, world, side, dialogHeight) : 0;
  const walk = (dir: 1 | -1) => scroller.current?.scrollBy({ left: dir * (world?.W ?? 300) * 0.7, behavior: prefersMotion() ? "smooth" : "auto" });

  return (
    <>
      <div className="square" ref={scroller}>
        <div className="square__world" style={world ? { width: `${world.w}px`, height: `${world.h}px`, marginTop: `${world.H - world.h}px`, transform: lift ? `translateY(-${lift}px)` : undefined } : undefined} onClick={onLeave}>
          <img className="square__art" src={vilaArt()} alt="" />
          <canvas className="square__cast" ref={canvas} aria-hidden="true" />
          <img className="square__art square__art--front" src={vilaFrontArt()} alt="" />
          {world
            ? placesFor(here, world).map((p) => {
                const notice = p.npc === talking ? null : notices[p.npc];
                const width = Math.max(48, p.width);
                const height = Math.max(48, p.height);
                return (
                  <button
                    key={p.npc}
                    type="button"
                    className="square__npc"
                    data-npc={p.npc}
                    data-notice={notice ?? undefined}
                    aria-pressed={p.npc === talking}
                    aria-label={`${NPCS[p.npc].name}${notice ? NOTICE[notice].says : ""}`}
                    style={{ left: `${p.x - width / 2}px`, top: `${p.y - height}px`, width: `${width}px`, height: `${height}px` }}
                    onClick={(e) => {
                      e.stopPropagation();
                      onPick(p.npc);
                    }}
                  >
                    {still ? <img src={npcArt(p.npc)} alt="" style={{ height: `${p.height}px` }} /> : null}
                    {notice ? (
                      <span className="square__mark" aria-hidden="true">
                        {NOTICE[notice].mark}
                      </span>
                    ) : null}
                  </button>
                );
              })
            : null}
        </div>
      </div>
      {edge.left && !talking ? (
        <button type="button" className="square__walk square__walk--left" aria-label="Andar para a esquerda" onClick={() => walk(-1)}>
          ‹
        </button>
      ) : null}
      {edge.right && !talking ? (
        <button type="button" className="square__walk square__walk--right" aria-label="Andar para a direita" onClick={() => walk(1)}>
          ›
        </button>
      ) : null}
    </>
  );
}
