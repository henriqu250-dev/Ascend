// O herói como ele está vestido agora, de frente e parado: as mesmas peças da luta (heroi/traje.ts), numa tela só dele.
import { useEffect, useRef } from "react";
import { drawStill } from "../combate/malha.ts";
import { artFile } from "../combate/elenco.ts";
import { outfitFiles, outfitKey, Wardrobe, type Outfit } from "../heroi/traje.ts";
import { loadFile } from "../sprites/assets.ts";

/** A folga em volta do desenho, em alturas dele: chifres, asas e a ponta da espada passam do corpo. */
const ROOM = { w: 1.12, h: 1.14, foot: 0.02 } as const;

export function HeroPortrait({ outfit }: { outfit: Outfit }) {
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const key = outfitKey(outfit);
  useEffect(() => {
    let alive = true;
    const files: [string, string][] = [["heroi-frente", artFile("heroi-frente")], ...outfitFiles(outfit)];
    void Promise.all(files.map(async ([id, file]) => [id, await loadFile(file)] as const)).then(
      (list) => {
        const c = canvas.current;
        if (!alive || !c) return;
        const images = new Map(list);
        // o dobro do arquivo: nítido nos aparelhos densos, sem esticar mais que isso
        const H = 448;
        c.width = Math.round(H * ROOM.w);
        c.height = Math.round(H * ROOM.h);
        const g = c.getContext("2d")!;
        g.imageSmoothingQuality = "high";
        g.clearRect(0, 0, c.width, c.height);
        drawStill(g, { id: "heroi-frente", img: images.get("heroi-frente")!, pieces: new Wardrobe(outfit, images).pieces("heroi-frente"), x: c.width / 2, y: c.height - H * ROOM.foot, height: H, flip: false, motion: { t: 0 } });
        c.dataset.outfit = key;
      },
      () => undefined,
    );
    return () => {
      alive = false;
    };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return <canvas ref={canvas} className="hero-portrait" aria-hidden="true" />;
}
