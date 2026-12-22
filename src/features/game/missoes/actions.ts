// Missões secundárias: o que liga a lista, o banco e o jogo.
import type { AppServices } from "../../../app/services.ts";
import { drawMission, type MissionRecord, type MissionStep } from "../../../domain/game/missoes.ts";
import { MISSIONS } from "../../../domain/game/missoes-lista.ts";
import { deviceTimeZone, logicalDayKey } from "../../../domain/time/dates.ts";
import { closePastDays, type LoadedGame } from "../load.ts";

/** Sorteia e grava a missão do dia, se couber uma. Se não der para gravar, o jogo segue sem ela e a próxima visita tenta de novo. */
export async function offerMission(services: AppServices, game: LoadedGame, now: Date, random: () => number = Math.random): Promise<MissionRecord[]> {
  const { today, routineItems } = game.sources;
  const taskNames = routineItems.filter((i) => !i.paused && (i.onceDate === null || i.onceDate >= today)).map((i) => i.name);
  const drawn = drawMission(MISSIONS, game.missions, { today, level: game.state.level, taskNames }, now, random);
  if (!drawn) return game.missions;
  try {
    return [...game.missions, await services.missions.offer(drawn)];
  } catch {
    return game.missions;
  }
}

/** Dá um passo numa missão agora. Ao concluir, os dias que viraram são fechados antes: a recompensa é de hoje. */
export async function stepMission(services: AppServices, id: string, step: MissionStep, now = new Date()): Promise<{ record: MissionRecord; changed: boolean }> {
  if (step === "concluir") await closePastDays(services, now);
  return services.missions.step(id, step, logicalDayKey(now, deviceTimeZone()), now);
}
