// Jogo: a simulação dia a dia, do início do jogo até hoje (docs/jogo.md). Recebe o livro do dia
// (ledger.ts) e devolve o estado do herói. Pura: os mesmos dias dão sempre o mesmo resultado.
import type { DayKey } from "../time/dates.ts";
import { ARMOR_TIERS, armorPointsFor, equipmentFor, GAME, lossCap, SWORD_TIERS, type Equipment } from "./rules.ts";

export type GameArea = "rotina" | "treino" | "alimentacao";

/**
 * feito: inimigo derrubado · pendente: ainda de pé, o dia não virou · perdido: não feito
 * · coberto: treino perdido que um treino em outro dia da semana cobriu (não tira nada).
 */
export type TaskStatus = "feito" | "pendente" | "perdido" | "coberto";

/** Um inimigo da onda: uma tarefa do dia. */
export interface WaveTask {
  key: string;
  area: GameArea;
  name: string;
  status: TaskStatus;
  /** XP que vale: ganho se feita, perda (e dano) se perdida. */
  xp: number;
}

/** Tudo o que um dia vale para o jogo. */
export interface DayLedger {
  dayKey: DayKey;
  /** O dia já virou (as perdas contam). */
  closed: boolean;
  wave: WaveTask[];
  /** XP de fora da onda: itens semanais, mensais e de uma vez só feitos, treino em outro dia. */
  bonusXp: number;
  /** Perda de fora da onda: itens semanais e mensais que fecharam sem ser feitos. */
  bonusLoss: number;
  forca: number;
  foco: number;
  /** Pontos de espada ganhos no dia (recordes e volume). */
  sword: number;
}

/** limpa: tudo feito · incompleta: o dia virou com inimigo de pé · sem-onda: nada para fazer · em-andamento: hoje. */
export type DayOutcome = "limpa" | "incompleta" | "sem-onda" | "em-andamento";

export interface DayResult {
  dayKey: DayKey;
  outcome: DayOutcome;
  /** Placar: inimigos derrubados × perdidos. */
  done: number;
  missed: number;
  xpGained: number;
  xpLost: number;
  hpLost: number;
  levelAfter: number;
  knockedOut: boolean;
}

export interface GameState {
  /** Número da onda de hoje (1 no dia em que o jogo começou). */
  wave: number;
  level: number;
  /** XP na barra do nível atual. */
  xp: number;
  xpToNext: number;
  hp: number;
  forca: number;
  foco: number;
  sword: Equipment;
  armor: Equipment;
  /** O máximo que um dia pode tirar agora. */
  lossCap: number;
  cleanWaves: number;
  knockouts: number;
  /** A onda de hoje. */
  today: DayLedger | null;
  /** Um resultado por dia, do primeiro a hoje. */
  days: DayResult[];
}

const sum = (values: readonly number[]): number => values.reduce((a, b) => a + b, 0);

export function isClean(day: DayLedger): boolean {
  return day.wave.length > 0 && day.wave.every((t) => t.status === "feito");
}

/** Simula os dias em ordem; o último é hoje (aberto). */
export function simulate(ledger: readonly DayLedger[]): GameState {
  let level = 1;
  let xp = 0;
  let hp: number = GAME.hpMax;
  let forca = 0;
  let foco = 0;
  let sword = 0;
  let cleanWaves = 0;
  let knockouts = 0;
  const days: DayResult[] = [];

  const addXp = (amount: number) => {
    xp += amount;
    while (xp >= GAME.xpPerLevel) {
      level += 1;
      xp -= GAME.xpPerLevel;
    }
  };

  for (const day of ledger) {
    const done = day.wave.filter((t) => t.status === "feito");
    const missed = day.wave.filter((t) => t.status === "perdido");
    const gained = sum(done.map((t) => t.xp)) + day.bonusXp;
    addXp(gained);
    forca += day.forca;
    foco += day.foco;
    sword += day.sword;

    const clean = isClean(day);
    if (clean) {
      level += 1;
      cleanWaves += 1;
      hp = Math.min(GAME.hpMax, hp + GAME.hpCleanHeal);
    }

    let xpLost = 0;
    let hpLost = 0;
    let knockedOut = false;
    if (day.closed) {
      const cap = lossCap(armorPointsFor(cleanWaves));
      const loss = Math.min(cap, sum(missed.map((t) => t.xp)) + day.bonusLoss);
      xpLost = Math.min(loss, xp);
      xp -= xpLost;
      hpLost = loss;
      hp -= loss;
      if (hp <= 0) {
        knockedOut = true;
        knockouts += 1;
        xp = 0;
        hp = GAME.hpAfterKnockout;
      } else {
        hp = Math.min(GAME.hpMax, hp + GAME.hpRegen);
      }
    }

    const outcome: DayOutcome = day.wave.length === 0 ? "sem-onda" : clean ? "limpa" : day.closed ? "incompleta" : "em-andamento";
    days.push({ dayKey: day.dayKey, outcome, done: done.length, missed: missed.length, xpGained: gained, xpLost, hpLost, levelAfter: level, knockedOut });
  }

  const today = ledger.length > 0 && !ledger[ledger.length - 1]!.closed ? ledger[ledger.length - 1]! : null;
  const armorPoints = armorPointsFor(cleanWaves);
  return {
    wave: ledger.length,
    level,
    xp,
    xpToNext: GAME.xpPerLevel - xp,
    hp,
    forca: forca + sword,
    foco,
    sword: equipmentFor(sword, SWORD_TIERS),
    armor: equipmentFor(armorPoints, ARMOR_TIERS),
    lossCap: lossCap(armorPoints),
    cleanWaves,
    knockouts,
    today,
    days,
  };
}
