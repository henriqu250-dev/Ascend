// Carrega as imagens do Jogo (personagens e arena) uma vez por sessão. Tudo vem do próprio app (public/game),
// fica no cache offline e é desenhado sem suavizar.
import { SPRITES, type SpriteKey } from "./manifest.ts";

export const ARENA_FILE = "game/cenario/arena.png";
/** Arena: 1024 × 560, área segura começando em x = 416, presa pela base. */
export const ARENA = { w: 1024, h: 560, safeX: 416 } as const;

const cache = new Map<string, Promise<HTMLImageElement>>();

function loadFile(file: string): Promise<HTMLImageElement> {
  let p = cache.get(file);
  if (!p) {
    p = new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.decoding = "async";
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error(`não carregou ${file}`));
      img.src = new URL(file, document.baseURI).href;
    });
    p.catch(() => cache.delete(file));
    cache.set(file, p);
  }
  return p;
}

export type Images = { arena: HTMLImageElement } & Partial<Record<SpriteKey, HTMLImageElement>>;

/** Carrega a arena e as imagens pedidas. */
export async function loadImages(keys: readonly SpriteKey[]): Promise<Images> {
  const unique = [...new Set(keys)];
  const [arena, ...imgs] = await Promise.all([loadFile(ARENA_FILE), ...unique.map((k) => loadFile(SPRITES[k].file))]);
  const out: Images = { arena: arena! };
  unique.forEach((k, i) => (out[k] = imgs[i]));
  return out;
}
