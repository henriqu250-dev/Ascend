// Descanso guardado pelo horário de término: o restante é sempre calculado (endsAt − agora),
// nunca um contador. Funciona depois de recarregar, trocar de app ou bloquear a tela.
import { LIMITS, type RestTimer } from "./types.ts";

const MS = 1000;

export function startRest(totalSec: number, now: Date): RestTimer {
  return { endsAt: new Date(now.getTime() + totalSec * MS).toISOString(), remainingSec: null, totalSec };
}

export const isRestRunning = (rest: RestTimer): boolean => rest.endsAt !== null;

/** Milissegundos restantes (nunca negativo). */
export function restRemainingMs(rest: RestTimer, now: Date): number {
  if (rest.endsAt !== null) return Math.max(0, Date.parse(rest.endsAt) - now.getTime());
  return (rest.remainingSec ?? 0) * MS;
}

export const isRestOver = (rest: RestTimer, now: Date): boolean => restRemainingMs(rest, now) === 0;

/** Há quanto tempo o descanso terminou (0 se ainda não terminou ou está pausado). */
export function restEndedAgoMs(rest: RestTimer, now: Date): number {
  if (rest.endsAt === null) return 0;
  return Math.max(0, now.getTime() - Date.parse(rest.endsAt));
}

export function pauseRest(rest: RestTimer, now: Date): RestTimer {
  if (rest.endsAt === null) return rest;
  return { endsAt: null, remainingSec: Math.ceil(restRemainingMs(rest, now) / MS), totalSec: rest.totalSec };
}

export function resumeRest(rest: RestTimer, now: Date): RestTimer {
  if (rest.endsAt !== null) return rest;
  return { endsAt: new Date(now.getTime() + (rest.remainingSec ?? 0) * MS).toISOString(), remainingSec: null, totalSec: rest.totalSec };
}

/**
 * −15 s / +15 s. O restante fica entre 0 e o limite de descanso; o total acompanha
 * (para a barra de progresso), nunca abaixo de 1 s.
 */
export function adjustRest(rest: RestTimer, deltaSec: number, now: Date): RestTimer {
  const remainingMs = Math.min(Math.max(restRemainingMs(rest, now) + deltaSec * MS, 0), LIMITS.restMax * MS);
  const totalSec = Math.min(Math.max(rest.totalSec + deltaSec, Math.ceil(remainingMs / MS), 1), LIMITS.restMax);
  if (rest.endsAt === null) return { endsAt: null, remainingSec: Math.ceil(remainingMs / MS), totalSec };
  return { endsAt: new Date(now.getTime() + remainingMs).toISOString(), remainingSec: null, totalSec };
}
