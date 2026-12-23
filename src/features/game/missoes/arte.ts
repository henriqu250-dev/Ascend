// Os arquivos de arte da vila e dos moradores (embutidos no HTML avulso, ou do próprio app).
import { embeddedText } from "../../../app/embedded.ts";
import { AMBIENTES } from "../cenarios/ambientes.ts";
import type { NpcId } from "../../../domain/game/missoes.ts";

const art = (file: string): string => embeddedText(file) ?? new URL(file, document.baseURI).href;
export const npcArt = (id: NpcId): string => art(`game/missoes/npcs/${id}.png`);
export const vilaArt = (): string => art(AMBIENTES.vila.art!.file);
export const vilaFrontArt = (): string => art(AMBIENTES.vila.art!.front!);
