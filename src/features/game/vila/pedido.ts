// O que outra tela pediu para a vila mostrar ao abrir (ex.: "Falar com Cavaleiro", ou a entrega de uma missão concluída
// na tela Missões). Vale uma vez, só nesta sessão.
import { gameHref } from "../../../app/router.ts";
import type { MissionRecord, NpcId } from "../../../domain/game/missoes.ts";

export type VillageRequest = { kind: "falar"; npc: NpcId } | { kind: "entrega"; record: MissionRecord };

let pending: VillageRequest | null = null;

export function openVillage(request: VillageRequest): void {
  pending = request;
  window.location.hash = gameHref("vila");
}

export function takeRequest(): VillageRequest | null {
  const r = pending;
  pending = null;
  return r;
}
