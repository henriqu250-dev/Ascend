// Carrega as imagens do Jogo (personagens e cenário) uma vez por sessão. Tudo vem do próprio app (public/game),
// fica no cache offline e é desenhado sem suavizar.
import { embeddedText } from "../../../app/embedded.ts";
import { sceneFiles, type SceneImages, type SceneMode } from "../anim/scenery.ts";
import { SPRITES, type SpriteKey } from "./manifest.ts";

const cache = new Map<string, Promise<HTMLImageElement>>();

export function loadFile(file: string): Promise<HTMLImageElement> {
  let p = cache.get(file);
  if (!p) {
    p = new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.decoding = "async";
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error(`não carregou ${file}`));
      img.src = embeddedText(file) ?? new URL(file, document.baseURI).href;
    });
    p.catch(() => cache.delete(file));
    cache.set(file, p);
  }
  return p;
}

export type Images = Partial<Record<SpriteKey, HTMLImageElement>>;

/** Carrega as imagens pedidas dos personagens e objetos. */
export async function loadImages(keys: readonly SpriteKey[]): Promise<Images> {
  const unique = [...new Set(keys)];
  const imgs = await Promise.all(unique.map((k) => loadFile(SPRITES[k].file)));
  const out: Images = {};
  unique.forEach((k, i) => (out[k] = imgs[i]));
  return out;
}

/** Carrega o cenário de uma composição (retrato ou paisagem). */
export async function loadScene(mode: SceneMode): Promise<SceneImages> {
  const files = sceneFiles(mode);
  const names = Object.keys(files) as (keyof SceneImages)[];
  const imgs = await Promise.all(names.map((n) => loadFile(files[n])));
  return Object.fromEntries(names.map((n, i) => [n, imgs[i]])) as unknown as SceneImages;
}

export const FOGUEIRA_CHAMA_FILE = "game/cenario/fogueira-chama.png";
