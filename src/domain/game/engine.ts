// Jogo: a simulação dia a dia, do início do jogo até hoje (docs/jogo.md). Recebe o livro do dia
// (ledger.ts) e devolve o estado do herói. Pura: os mesmos dias dão sempre o mesmo resultado.
import type { DayKey } from "../time/dates.ts";
import { wornOn, type EquipChange } from "./itens.ts";
import { ARMOR_TIERS, armorPointsFor, BOSSES, equipmentFor, GAME, levelCost, lossCap, SWORD_TIERS, type BossKind, type Equipment } from "./rules.ts";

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
  /** Tarefas que o dia já pedia e que foram excluídas, pausadas ou facilitadas nele sem estarem feitas. */
  withdrawn?: Array<{ key: string; name: string }>;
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
  /** XP que o dia incompleto tirou da barra. */
  xpLost: number;
  /** XP que a queda (vida zerada) tirou da barra, além da perda do dia. */
  xpFall: number;
  hpLost: number;
  levelAfter: number;
  knockedOut: boolean;
  /** Um chefe estava na onda deste dia. */
  boss: boolean;
  bossDefeated: boolean;
}

/** O chefe hoje: não veio, está na onda, ou já foi derrotado hoje. */
export type BossToday = "nenhum" | "lutando" | "derrotado";

export interface GameState {
  /** Número da onda de hoje (1 no dia em que o jogo começou). */
  wave: number;
  level: number;
  /** XP na barra do nível atual. */
  xp: number;
  /** XP que o próximo nível pede. */
  xpMax: number;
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
  boss: BossToday;
  /** Qual chefe: o de hoje (se veio) ou o próximo da fila. */
  bossKind: BossKind;
  /** Nível em que o próximo chefe chega (se nenhum estiver esperando). */
  nextBossLevel: number;
  /** Chefes que já foram chamados (marco alcançado) e ainda não foram derrotados. */
  bossesWaiting: number;
  bossesDefeated: number;
  /** Moedas ganhas desde o começo (níveis subidos e chefes derrotados); as gastas na lojinha saem do registro. */
  coinsEarned: number;
  /** A onda de hoje. */
  today: DayLedger | null;
  /** Um resultado por dia, do primeiro a hoje. */
  days: DayResult[];
}

const sum = (values: readonly number[]): number => values.reduce((a, b) => a + b, 0);

/** Dia perfeito: tudo o que o dia pedia foi feito. Tirar uma tarefa pendente do caminho não conta como fazer. */
export function isClean(day: DayLedger): boolean {
  return day.wave.length > 0 && day.wave.every((t) => t.status === "feito") && !day.withdrawn?.length;
}

/** Por que o dia não pode ser perfeito, mesmo com o resto feito: as tarefas que saíram dele sem serem feitas (null = pode). */
export function leftUndone(day: DayLedger | undefined): string | null {
  return day?.withdrawn?.length ? day.withdrawn.map((w) => w.name).join(", ") : null;
}

/**
 * Simula os dias em ordem; o último é hoje (aberto). `curveFrom` é o primeiro dia da curva nova (150 + 10 por nível);
 * antes dele, ou sem ele, cada nível custa os 150 de sempre. O custo novo nunca é menor, então nada se perde na troca.
 * `equipped`: as trocas de equipamento. A armadura só protege, e a espada só soma força, nos dias em que está com o herói.
 */
export function simulate(ledger: readonly DayLedger[], curveFrom: DayKey | null = null, equipped: readonly EquipChange[] = []): GameState {
  let level = 1;
  let xp = 0;
  let hp: number = GAME.hpMax;
  let forca = 0;
  let foco = 0;
  let sword = 0;
  let cleanWaves = 0;
  let knockouts = 0;
  /** Chefes esperando (um por marco de 10 níveis alcançado, ainda não derrotado). */
  let bossesWaiting = 0;
  let milestones = 0;
  let bossesDefeated = 0;
  let bossToday: BossToday = "nenhum";
  const days: DayResult[] = [];
  const capOn = (day: DayKey | undefined, points: number) => lossCap(day === undefined || wornOn(equipped, day).armadura === "armadura" ? points : 0);

  const costOn = (day: DayKey | undefined) => (day !== undefined && curveFrom !== null && day >= curveFrom ? levelCost(level) : GAME.xpPerLevel);
  const addXp = (amount: number, day: DayKey) => {
    xp += amount;
    while (xp >= costOn(day)) {
      xp -= costOn(day);
      level += 1;
    }
  };

  ledger.forEach((day, index) => {
    // O chefe só luta num dia que tem onda; num dia sem tarefas ele espera o próximo.
    const boss = bossesWaiting > 0 && day.wave.length > 0;
    const done = day.wave.filter((t) => t.status === "feito");
    const missed = day.wave.filter((t) => t.status === "perdido");
    const gained = sum(done.map((t) => t.xp)) + day.bonusXp;
    addXp(gained, day.dayKey);
    forca += day.forca;
    foco += day.foco;
    sword += day.sword;

    const clean = isClean(day);
    if (clean) {
      level += 1;
      cleanWaves += 1;
      hp = Math.min(GAME.hpMax, hp + GAME.hpCleanHeal);
    }
    const bossDefeated = boss && clean;
    if (bossDefeated) {
      bossesDefeated += 1;
      bossesWaiting -= 1;
    }
    if (index === ledger.length - 1 && !day.closed) bossToday = bossDefeated ? "derrotado" : boss ? "lutando" : "nenhum";

    let xpLost = 0;
    let xpFall = 0;
    let hpLost = 0;
    let knockedOut = false;
    if (day.closed) {
      const cap = capOn(day.dayKey, armorPointsFor(cleanWaves));
      const loss = Math.min(cap, sum(missed.map((t) => t.xp)) + day.bonusLoss);
      xpLost = Math.min(loss, xp);
      xp -= xpLost;
      hpLost = loss;
      hp -= loss;
      if (hp <= 0) {
        knockedOut = true;
        knockouts += 1;
        xpFall = xp;
        xp = 0;
        hp = GAME.hpAfterKnockout;
      } else {
        hp = Math.min(GAME.hpMax, hp + GAME.hpRegen);
      }
    }

    // Marco de 10 níveis alcançado hoje: o chefe chega amanhã (o nível nunca cai).
    const reached = Math.floor(level / GAME.bossEveryLevels);
    if (reached > milestones) {
      bossesWaiting += reached - milestones;
      milestones = reached;
    }

    const outcome: DayOutcome = day.wave.length === 0 ? "sem-onda" : clean ? "limpa" : day.closed ? "incompleta" : "em-andamento";
    days.push({ dayKey: day.dayKey, outcome, done: done.length, missed: missed.length, xpGained: gained, xpLost, xpFall, hpLost, levelAfter: level, knockedOut, boss, bossDefeated });
  });

  const today = ledger.length > 0 && !ledger[ledger.length - 1]!.closed ? ledger[ledger.length - 1]! : null;
  const armorPoints = armorPointsFor(cleanWaves);
  const last = ledger.at(-1)?.dayKey;
  const armed = last === undefined || wornOn(equipped, last).arma === "espada";
  const xpMax = costOn(last);
  return {
    wave: ledger.length,
    level,
    xp,
    xpMax,
    xpToNext: xpMax - xp,
    hp,
    forca: forca + (armed ? sword : 0),
    foco,
    sword: equipmentFor(sword, SWORD_TIERS),
    armor: equipmentFor(armorPoints, ARMOR_TIERS),
    lossCap: capOn(last, armorPoints),
    cleanWaves,
    knockouts,
    boss: bossToday,
    bossKind: BOSSES[((bossToday as BossToday) === "derrotado" ? bossesDefeated - 1 : bossesDefeated) % BOSSES.length]!,
    nextBossLevel: (milestones + 1) * GAME.bossEveryLevels,
    bossesWaiting,
    bossesDefeated,
    coinsEarned: (level - 1) * GAME.coinsPerLevel + bossesDefeated * GAME.bossCoins,
    today,
    days,
  };
}
