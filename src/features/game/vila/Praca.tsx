// A praça: a arte oficial da vila e quem está nela agora (domain/game/praca.ts), cada um um personagem de verdade (a mesma malha do combate)
// e um botão. No celular a vila é mais larga que a tela e se arrasta para os lados.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { NPC_IDS, type NpcId } from "../../../domain/game/missoes.ts";
import { NPCS } from "../../../domain/game/missoes-lista.ts";
import { Mesh, type Figure, type Mark } from "../combate/malha.ts";
import { prefersMotion } from "../GameCanvas.tsx";
import { npcArt, vilaArt } from "../missoes/arte.ts";
import { loadFile } from "../sprites/assets.ts";
import { dialogSide, liftFor, placeOf, placesFor, scrollTo, SPOTS, worldFor, type Place, type Standing, type World } from "./lugares.ts";

/** O que há com cada morador agora: um pedido novo, uma missão à espera, ou só conversa. */
export type Notice = "pedido" | "andamento" | "conversa" | null;
const NOTICE: Record<Exclude<Notice, null>, { mark: string; says: string }> = {
  pedido: { mark: "!", says: ", tem um pedido" },
  andamento: { mark: "?", says: ", espera notícias da missão" },
  conversa: { mark: "…", says: "" },
};

const FADE_MS = 700;

interface Props {
  here: readonly Standing[];
  notices: Readonly<Record<NpcId, Notice>>;
  /** Com quem o jogador está falando, e a altura da caixa de diálogo. */
  talking: NpcId | null;
  dialogHeight: number;
  /** Quem deve estar à vista ao entrar; null = quem chegou por último. */
  start: NpcId | null;
  onPick: (npc: NpcId) => void;
  onLeave: () => void;
}

export function Praca({ here, notices, talking, dialogHeight, start, onPick, onLeave }: Props) {
  const scroller = useRef<HTMLDivElement | null>(null);
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const [world, setWorld] = useState<World | null>(null);
  const [images, setImages] = useState<ReadonlyMap<NpcId, HTMLImageElement> | null>(null);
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
    Promise.all(NPC_IDS.map(async (npc) => [npc, await loadFile(`game/missoes/npcs/${npc}.png`)] as const)).then(
      (list) => alive && setImages(new Map(list)),
      () => alive && setStill(true),
    );
    return () => {
      alive = false;
    };
  }, []);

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
    else if (!placed.current && first) el.scrollLeft = scrollTo(first, world, null);
    placed.current = true;
    edges();
  }, [world, partner, side, first, edges]);

  const mesh = useRef<Mesh | null>(null);
  /** Quem está em cena, com o quanto já apareceu (0 a 1): quem chega com a vila aberta surge aos poucos, e quem sai some aos poucos. */
  const cast = useRef<Map<string, { who: Standing; alpha: number }> | null>(null);
  useEffect(() => () => mesh.current?.release(), []);
  useEffect(() => {
    const c = canvas.current;
    if (!c || !world || !images) return undefined;
    // a faixa vale para qualquer um em qualquer ponto: não muda quando alguém chega
    const places = NPC_IDS.flatMap((npc) => SPOTS.map((_, spot) => placeOf({ npc, spot }, world)));
    // a tela dos personagens rola junto com a vila e cobre só a faixa da praça onde eles pisam; num aparelho muito denso,
    // um pouco menos fina
    const top = Math.floor(Math.min(...places.map((p) => p.y - p.height)) - 16);
    const tall = Math.ceil(Math.max(...places.map((p) => p.y)) + 24) - top;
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
    const keyOf = (r: Standing) => `${r.npc}:${r.spot}`;
    const now = new Set(here.map(keyOf));
    const stage = (cast.current ??= new Map(here.map((r) => [keyOf(r), { who: r, alpha: 1 }])));
    for (const r of here) if (!stage.has(keyOf(r))) stage.set(keyOf(r), { who: r, alpha: 0 });
    let raf = 0;
    let last = -Infinity;
    const tick = (time: number) => {
      if (time - last >= 31) {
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
        for (const p of shown) {
          if (motion && (p.x + p.width < from || p.x - p.width > from + world.W + 160)) continue;
          marks.push({ kind: "sombra", x: p.x * k, y: (p.y - top) * k, rx: p.width * 0.44 * k, ry: p.width * 0.09 * k, alpha: 0.36 * p.alpha });
          if (p.npc === talking) marks.push({ kind: "marca", x: p.x * k, y: (p.y - top) * k, rx: p.width * 0.64 * k, ry: p.width * 0.18 * k, alpha: 1 });
          figures.push({ id: p.npc, img: images.get(p.npc)!, x: p.x * k, y: (p.y - top) * k, height: p.height * k, flip: false, alpha: p.alpha, motion: { t: motion ? time + NPC_IDS.indexOf(p.npc) * 730 : 0 } });
        }
        m.draw(figures, marks, { x: 0, y: 0 });
      }
      if (motion) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [world, images, talking, here]);

  const lift = partner && world ? liftFor(partner, world, side, dialogHeight) : 0;
  const walk = (dir: 1 | -1) => scroller.current?.scrollBy({ left: dir * (world?.W ?? 300) * 0.7, behavior: prefersMotion() ? "smooth" : "auto" });

  return (
    <>
      <div className="square" ref={scroller}>
        <div className="square__world" style={world ? { width: `${world.w}px`, height: `${world.h}px`, marginTop: `${world.H - world.h}px`, transform: lift ? `translateY(-${lift}px)` : undefined } : undefined} onClick={onLeave}>
          <img className="square__art" src={vilaArt()} alt="" />
          <canvas className="square__cast" ref={canvas} aria-hidden="true" />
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
