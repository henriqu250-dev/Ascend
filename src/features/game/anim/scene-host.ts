// Cenário de cada tela do Jogo: escolhe retrato ou paisagem pelo tamanho do palco, carrega as imagens dessa
// composição uma vez por sessão e entrega o pintor certo para o palco (um por tamanho de tela).
import type { Stage } from "../pixel/stage.ts";
import { loadScene } from "../sprites/assets.ts";
import { sceneMode, SceneryPainter, sceneView, type SceneImages, type SceneMode } from "./scenery.ts";

const ready = new Map<SceneMode, SceneImages>();
const pending = new Map<SceneMode, Promise<SceneImages>>();
let failed: SceneMode | null = null;

/** Começa a carregar uma composição (sem esperar). */
export function preloadScene(mode: SceneMode): Promise<SceneImages> {
  const hit = ready.get(mode);
  if (hit) return Promise.resolve(hit);
  let p = pending.get(mode);
  if (!p) {
    p = loadScene(mode).then(
      (imgs) => {
        ready.set(mode, imgs);
        pending.delete(mode);
        return imgs;
      },
      (err: unknown) => {
        pending.delete(mode);
        failed = mode;
        throw err;
      },
    );
    pending.set(mode, p);
  }
  return p;
}

/** Composição que não carregou (para a tela mostrar o erro). */
export const sceneFailed = () => failed;

export class SceneHost {
  private current: { key: string; painter: SceneryPainter } | null = null;

  /** Pintor do cenário para este palco, ou null enquanto as imagens carregam (o carregamento já começa). */
  painterFor(s: Stage): SceneryPainter | null {
    const view = sceneView(s);
    const key = `${view.mode}:${view.scale}:${view.left}:${view.top}`;
    if (this.current?.key === key) return this.current.painter;
    const imgs = ready.get(view.mode);
    if (!imgs) {
      void preloadScene(view.mode).catch(() => undefined);
      return null;
    }
    this.current = { key, painter: new SceneryPainter(view, imgs) };
    return this.current.painter;
  }
}
