// Moedas (RPG, Etapa 6): o extrato. Nada é guardado à parte: os ganhos saem do histórico do jogo e das missões, os gastos
// saem das compras, e a soma das linhas é sempre o saldo.
import type { DayKey } from "../time/dates.ts";
import type { DayResult } from "./engine.ts";
import { gearOf, itemById } from "./itens.ts";
import type { MissionRecord } from "./missoes.ts";
import type { GameRecord } from "./record.ts";
import { BOSSES, BOSS_NAMES, GAME } from "./rules.ts";

export interface CoinEntry {
  key: string;
  day: DayKey;
  /** Positivo = ganho; negativo = gasto. */
  amount: number;
  title: string;
  from: "nivel" | "chefe" | "missao" | "compra";
}

/** Do mais novo para o mais antigo. */
export function coinEntries(days: readonly DayResult[], missions: readonly MissionRecord[], record: GameRecord): CoinEntry[] {
  const out: CoinEntry[] = [];
  let level = 1;
  let bosses = 0;
  for (const d of days) {
    if (d.levelAfter > level) {
      const up = d.levelAfter - level;
      out.push({ key: `nivel|${d.dayKey}`, day: d.dayKey, amount: up * GAME.coinsPerLevel, from: "nivel", title: up === 1 ? `Nível ${d.levelAfter} alcançado` : `Do nível ${level} ao ${d.levelAfter}` });
      level = d.levelAfter;
    }
    if (d.bossDefeated) out.push({ key: `chefe|${d.dayKey}`, day: d.dayKey, amount: GAME.bossCoins, from: "chefe", title: `${BOSS_NAMES[BOSSES[bosses++ % BOSSES.length]!]} derrotado` });
  }
  for (const m of missions) if (m.status === "concluida" && m.coins > 0) out.push({ key: m.id, day: m.completedOn ?? m.day, amount: m.coins, from: "missao", title: m.title });
  for (const p of [...record.pets, ...gearOf(record).bought]) if (p.price > 0) out.push({ key: `compra|${p.id}`, day: p.day, amount: -p.price, from: "compra", title: itemById(p.id).name });
  return out.map((e, i) => ({ e, i })).sort((a, b) => (a.e.day === b.e.day ? b.i - a.i : a.e.day < b.e.day ? 1 : -1)).map((x) => x.e);
}
