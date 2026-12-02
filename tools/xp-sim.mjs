// Simulação da economia de XP e atributos do ASCEND (Etapa 1 — planejamento).
// Roda perfis de uso semanais com as regras e limites propostos e imprime:
//  - XP semanal por perfil
//  - semanas até os níveis-marco e duração de cada nível
//  - níveis de atributo após 3, 6 e 12 meses
// Uso: node tools/xp-sim.mjs [A] [B] [P]

const A = Number(process.argv[2] ?? 300);
const B = Number(process.argv[3] ?? 30);
const P = Number(process.argv[4] ?? 1.25);

export const xpToNext = (level) => Math.round((A + B * Math.pow(level - 1, P)) / 10) * 10;
export const attrLevel = (points) => 1 + Math.floor(Math.sqrt(points / 4));

const XP = {
  intense: { musculacao: 60, cardio: 50 },
  light: 20,
  rest: 15,
  perception: 10,
  loadProgress: 15,
  task: 5,
  taskDailyCap: 50,
  routineFullDay: 20,
  meal: 4,
  mealDailyCap: 32,
  diaryComplete: 15,
  dailyMission: 15,
  dailyTrio: 10,
  weeklyMission: 100,
};

// Um dia: { intense: ['musculacao'|'cardio', ...], light: n, perception: bool, prs: n,
//   tasksDone, tasksPlanned, discTasks, sleepTask: bool, mealsResolved, mealsPlanned, missions: 0..3 }
function simulateWeek(days, weeklyMissions, state) {
  let xp = 0;
  const attr = { forca: 0, resistencia: 0, vitalidade: 0, disciplina: 0, tecnica: 0 };
  let intenseCountedThisWeek = 0;
  let daysLogged = 0;
  let restDays = 0;
  let cardioSessions = 0;
  state.prsThisWeek = 0;

  for (const d of days) {
    let logged = false;
    // Treino intenso: 1ª sessão 100%, 2ª 50%, 3ª+ 0; teto semanal de 6;
    // 7º dia seguido com sessão intensa não rende XP (descanso também conta).
    const hadIntense = d.intense.length > 0;
    state.streakIntense = hadIntense ? state.streakIntense + 1 : 0;
    d.intense.forEach((type, i) => {
      const factor = i === 0 ? 1 : i === 1 ? 0.5 : 0;
      const blocked = intenseCountedThisWeek >= 6 || state.streakIntense >= 7;
      // Os mesmos limites valem para XP e para pontos de atributo.
      if (!blocked && factor > 0) {
        xp += XP.intense[type] * factor;
        intenseCountedThisWeek += 1;
        if (type === "musculacao") attr.forca += 3 * factor;
        if (type === "cardio") attr.resistencia += 4 * factor;
      }
      if (type === "cardio") cardioSessions += 1;
      logged = true;
    });
    const light = Math.min(d.light, 2);
    xp += light * XP.light;
    attr.vitalidade += light * 3;
    if (d.lightCardio) { attr.resistencia += 4; cardioSessions += 1; }
    if (!hadIntense && d.rest) { xp += XP.rest; attr.vitalidade += 2; restDays += 1; logged = true; }
    if (d.perception) { xp += XP.perception; attr.tecnica += 2; }
    // Progressão de carga: até 3 por dia e 6 por semana (na app real: 1 por exercício a cada 7 dias).
    const prs = Math.max(0, Math.min(d.prs, 3, 6 - state.prsThisWeek));
    state.prsThisWeek += prs;
    xp += prs * XP.loadProgress;
    attr.forca += prs * 5;
    attr.tecnica += Math.min(d.loadRecords ?? 0, 6);

    xp += Math.min(d.tasksDone * XP.task, XP.taskDailyCap);
    if (d.tasksPlanned > 0 && d.tasksDone >= d.tasksPlanned) { xp += XP.routineFullDay; attr.disciplina += 3; }
    attr.disciplina += Math.min(d.discTasks, 6);
    if (d.sleepTask) attr.vitalidade += 1;

    xp += Math.min(d.mealsResolved * XP.meal, XP.mealDailyCap);
    if (d.mealsPlanned > 0 && d.mealsResolved >= d.mealsPlanned) { xp += XP.diaryComplete; attr.disciplina += 2; }

    xp += d.missions * XP.dailyMission + (d.missions === 3 ? XP.dailyTrio : 0);
    attr.disciplina += d.missions;
    if (logged || d.tasksDone || d.mealsResolved) daysLogged += 1;
  }
  xp += weeklyMissions * XP.weeklyMission;
  if (restDays >= 1 && intenseCountedThisWeek <= 6) attr.vitalidade += 6;
  if (cardioSessions >= 2) attr.resistencia += 6;
  if (daysLogged >= 3) attr.tecnica += 4;
  return { xp, attr };
}

const day = (o) => ({ intense: [], light: 0, rest: false, perception: false, prs: 0, loadRecords: 0, lightCardio: false,
  tasksDone: 0, tasksPlanned: 0, discTasks: 0, sleepTask: false, mealsResolved: 0, mealsPlanned: 0, missions: 0, ...o });

// Perfil "regular": PPL + Upper/Lower 5x, 1 cardio moderado, 1 cardio leve, 2 dias de descanso.
const train = (extra = {}) => ({ intense: ["musculacao"], perception: true, loadRecords: 5, tasksDone: 6, tasksPlanned: 8, discTasks: 4, sleepTask: true, mealsResolved: 6, mealsPlanned: 6, missions: 3, ...extra });
const regular = [
  day(train({ prs: 1 })), day(train({ prs: 1, missions: 2 })), day(train({ light: 1, tasksDone: 8 })),
  day({ rest: true, light: 1, lightCardio: true, tasksDone: 8, tasksPlanned: 8, discTasks: 4, sleepTask: true, mealsResolved: 6, mealsPlanned: 6, missions: 2 }),
  day(train({ prs: 1, missions: 2 })), day(train({ prs: 1, intense: ["musculacao", "cardio"], tasksDone: 8 })),
  day({ rest: true, tasksDone: 4, tasksPlanned: 6, discTasks: 2, mealsResolved: 4, mealsPlanned: 6, missions: 2 }),
];
// Perfil "leve": 3 treinos, registros parciais.
const leve = [
  day({ intense: ["musculacao"], prs: 1, tasksDone: 3, tasksPlanned: 5, discTasks: 2, mealsResolved: 3, mealsPlanned: 5, missions: 2 }),
  day({ rest: true, tasksDone: 2, tasksPlanned: 5, discTasks: 1, missions: 1 }),
  day({ intense: ["musculacao"], tasksDone: 3, tasksPlanned: 5, discTasks: 2, mealsResolved: 5, mealsPlanned: 5, missions: 2 }),
  day({ tasksDone: 2, tasksPlanned: 5, discTasks: 1, mealsResolved: 2, mealsPlanned: 5, missions: 1 }),
  day({ intense: ["cardio"], tasksDone: 3, tasksPlanned: 5, discTasks: 2, mealsResolved: 3, mealsPlanned: 5, missions: 1 }),
  day({}), day({ rest: true }),
];
// Perfil "excesso": treina 7 dias, várias sessões duplas — os limites devem achatar o ganho.
const excesso = Array.from({ length: 7 }, (_, i) => day(train({ intense: i % 2 ? ["musculacao", "cardio", "cardio"] : ["musculacao", "cardio"], prs: 3 })));

const profiles = { regular: { days: regular, weekly: 2 }, leve: { days: leve, weekly: 1 }, excesso: { days: excesso, weekly: 2 } };

function run(name, { days, weekly }, weeks = 156) {
  const state = { streakIntense: 0 };
  let total = 0, level = 1, intoLevel = 0;
  const reached = {};
  const levelDur = {};
  let levelStartDay = 0;
  const attrs = { forca: 0, resistencia: 0, vitalidade: 0, disciplina: 0, tecnica: 0 };
  const attrSnap = {};
  let firstWeekXp = 0;
  for (let w = 0; w < weeks; w++) {
    const { xp, attr } = simulateWeek(days, weekly, state);
    if (w === 0) firstWeekXp = xp;
    for (const k in attrs) attrs[k] += attr[k];
    // distribui XP por dia para medir duração de cada nível em dias
    for (let d = 0; d < 7; d++) {
      intoLevel += xp / 7;
      total += xp / 7;
      while (intoLevel >= xpToNext(level)) {
        intoLevel -= xpToNext(level);
        levelDur[level] = w * 7 + d + 1 - levelStartDay;
        levelStartDay = w * 7 + d + 1;
        level += 1;
        reached[level] = (w * 7 + d + 1) / 7;
      }
    }
    if ([12, 25, 51].includes(w)) attrSnap[w + 1] = Object.fromEntries(Object.entries(attrs).map(([k, v]) => [k, attrLevel(v)]));
  }
  return { name, weeklyXp: firstWeekXp, reached, levelDur, attrSnap };
}

const fmtW = (w) => (w === undefined ? "—" : w < 2 ? `${(w * 7).toFixed(0)} dias` : `${w.toFixed(1)} sem`);
console.log(`Curva: xpToNext(L) = arred10(${A} + ${B}·(L−1)^${P})`);
console.log("XP para subir de nível:", [1, 2, 5, 10, 20, 30, 40, 49].map((l) => `L${l}→${l + 1}: ${xpToNext(l)}`).join("  "));
let cum = 0; const cumAt = {};
for (let l = 1; l <= 50; l++) { cumAt[l] = cum; cum += xpToNext(l); }
console.log("XP acumulado:", [5, 10, 20, 30, 40, 50].map((l) => `L${l}: ${cumAt[l]}`).join("  "));
for (const [name, p] of Object.entries(profiles)) {
  const r = run(name, p);
  console.log(`\nPerfil ${name}: ~${Math.round(r.weeklyXp)} XP/semana`);
  console.log("  chega ao nível:", [2, 5, 10, 20, 30, 40, 50].map((l) => `${l}: ${fmtW(r.reached[l])}`).join(" | "));
  console.log("  duração do nível:", [1, 5, 10, 20, 30, 40, 49].map((l) => `L${l}: ${r.levelDur[l] ?? "—"}d`).join(" | "));
  for (const [wk, a] of Object.entries(r.attrSnap)) console.log(`  atributos na semana ${wk}:`, JSON.stringify(a));
}
