// Regras de classificação a partir da fonte. Cada regra é explícita e conferível; o que a regra não
// resolve com segurança fica para a curadoria declarar (com motivo, quando contradiz a fonte).
// Referência: docs/biblioteca-exercicios.md, seções 4 e 5.
import type { Equipment, ExerciseCategory, Execution, Level, LoadMode, Measure, Mechanic, MovementPattern, Muscle } from "../../src/domain/training/types.ts";

/** Registro do Free Exercise DB (campos usados). */
export interface FedbRecord {
  id: string;
  name: string;
  force: "push" | "pull" | "static" | null;
  level: "beginner" | "intermediate" | "expert";
  mechanic: "compound" | "isolation" | null;
  equipment: string | null;
  primaryMuscles: string[];
  secondaryMuscles: string[];
  instructions: string[];
  category: string;
}

// ---------- Frases ----------

const ABBREVIATIONS = /\b(e\.g|i\.e|approx|vs|etc|Dr|St|No|ex)\.$/i;

/** Divide um texto em frases, sem quebrar abreviações comuns. Determinístico (os índices da tradução dependem disso). */
export function sentences(text: string): string[] {
  const parts = text
    .replace(/\s+/g, " ")
    .trim()
    .split(/(?<=[.!?])\s+(?=["(]?[A-Z0-9])/);
  const out: string[] = [];
  for (const p of parts) {
    if (out.length > 0 && ABBREVIATIONS.test(out[out.length - 1]!)) out[out.length - 1] += ` ${p}`;
    else if (p.trim()) out.push(p.trim());
  }
  return out;
}

/** Texto do wger (HTML) em frases. */
export function htmlSentences(html: string): string[] {
  const text = html
    .replace(/<\/(p|li|h\d)>/gi, ". ")
    .replace(/<br\s*\/?>/gi, ". ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&rsquo;/g, "'")
    .replace(/\.\s*\./g, ".")
    .replace(/:\s*\./g, ":");
  return sentences(text).filter((s) => s !== ".");
}

export type AutoSection = "i" | "m" | "f" | "d" | "c";

/**
 * Seções automáticas do Free Exercise DB: tudo até a frase da "posição inicial" (ou o primeiro passo)
 * é início; "Tip/Note/Variation" é dica; "Caution/Warning" é cuidado; "Repeat/When done" no último
 * passo é finalização; o resto é movimento.
 */
export function fedbSections(steps: string[]): { text: string; step: number; section: AutoSection }[] {
  const flat = steps.flatMap((s, step) => sentences(s).map((text) => ({ text, step })));
  // A frase que fecha a preparação ("This will be your starting position"); sem ela, o primeiro passo é o início.
  const closing = flat.findIndex((s) => /\b(will be|is|are)\b.*\bstart(ing)? (position|point)|at the start(ing)? position\.?$/i.test(s.text));
  const startEnd = closing;
  const lastStep = steps.length - 1;
  const out: { text: string; step: number; section: AutoSection }[] = [];
  flat.forEach((s, i) => {
    let section: AutoSection;
    if (/^(tip|tips|note|hint|variations?)\b/i.test(s.text)) section = "d";
    else if (/^(caution|warning)\b/i.test(s.text)) section = "c";
    else if (startEnd >= 0 ? i <= startEnd : s.step === 0) section = "i";
    else if (/^(repeat|when (you are |you're )?(done|finished)|once (you are |you're )?(done|finished))/i.test(s.text) || (s.step === lastStep && /^(switch|perform the same)/i.test(s.text))) section = "f";
    else if (i > 0 && out[i - 1]!.section === "f" && out[i - 1]!.step === s.step) section = "f";
    else section = "m";
    out.push({ ...s, section });
  });
  return out;
}

// ---------- Padrão de movimento ----------

const PATTERN_RULES: [RegExp, MovementPattern][] = [
  [/abduct|monster walk|clamshell|fire hydrant/, "abducao-quadril"],
  [/adduct|copenhagen/, "aducao-quadril"],
  [/\bcalf\b|\bcalves\b/, "flexao-plantar"],
  [/\bshrugs?\b/, "elevacao-escapulas"],
  [/\bwrist|finger curl|plate pinch|hand squeeze|pronation|supination/, "punho"],
  [/external rotation|internal rotation|cuban press/, "rotacao-ombro"],
  [/face pull|rear delt|reverse fl(y|ye)|reverse machine fl|back fly|back flyes|pull apart|rear lateral|bent over low-pulley side lateral/, "abducao-horizontal-ombro"],
  [/farmer|\bcarry\b|suitcase/, "carregamento"],
  [/thruster|\bclean\b|snatch|\bjerk\b|turkish|get-up|renegade|windmill|bent press|battling/, "corpo-inteiro"],
  [/side bridge|\bplank\b|dead bug|bird dog|pallof press$|ab roller|rollout|fallout/, "estabilizacao"],
  [/\btwist|russian|wood chop|woodchop|cable lift|judo flip|\b180s\b|pallof press with rotation/, "rotacao-tronco"],
  [/oblique|side bend|side jackknife/, "flexao-lateral"],
  [/lateral raise|side lateral|side laterals|\blaterals\b|deltoid raise|scaption|upright|power partials|lateral -/, "abducao-ombro"],
  [/front .*raise|front raise|plate raise|front delt raise|straight raises|front barbell raise/, "flexao-ombro"],
  [/pullover|straight-arm pulldown|straight-arm dumbbell pullover/, "extensao-ombro"],
  [/pull through|pull-through|good morning|deadlift|romanian|stiff-legged|hyperextension|back extension|rack pull|glute.ham|reverse hyper|\bswings?\b/, "dobradica-quadril"],
  [/hip thrust|glute bridge|hip bridge|butt lift|^(?!.*tricep).*kickback|hip extension|hip lift|glute drive/, "extensao-quadril"],
  [/pulldown|pull-down|pull[- ]?ups?\b|pullups?\b|\bchins?\b|\bchin-ups?\b|muscle up|high pulley row/, "puxar-vertical"],
  [/\brows?\b/, "puxar-horizontal"],
  [/leg curl|hamstring curl|ball leg curl/, "flexao-joelho"],
  [/leg extension/, "extensao-joelho"],
  [/\blunges?\b|split squat|\bsplit\b|step-?ups?\b|step up/, "avanco"],
  [/\bsquats?\b|leg press|\bhack\b/, "agachamento"],
  [/\bdips?\b/, "empurrar-vertical"],
  [/\bfl(y|ye|yes)\b|crossover|cross over|butterfly|iron cross|svend/, "aducao-ombro"],
  [/tricep|triceps|skull|pushdown|tate press|body-up|chain handle extension/, "extensao-cotovelo"],
  [/\bcurls?\b/, "flexao-cotovelo"],
  [/crunch|sit-?ups?\b|leg raise|knee raise|hip raise|jackknife|pull-in|\btuck|\bpike\b|otis|butt-ups|bottoms up|leg pull|air bike|heel touch|elbow to knee|janda|frog sit|leg lift/, "flexao-tronco"],
  [/military|shoulder press|overhead press|arnold|handstand|push press|seated press|kettlebell press|bradford|jammer|press behind neck|palms-in dumbbell press|palm-in one-arm/, "empurrar-vertical"],
  [/\bpress\b|push-?ups?\b|pushups?\b|push up/, "empurrar-horizontal"],
];

export function patternFor(name: string, primary: string): MovementPattern | null {
  const n = name.toLowerCase().replace(/_/g, " ");
  // Desenvolvimentos de ombro com nomes genéricos ("Dumbbell Shoulder Press" já casa acima).
  if (primary === "shoulders" && /press/.test(n) && !/bench|chest|floor/.test(n)) return "empurrar-vertical";
  for (const [rx, p] of PATTERN_RULES) if (rx.test(n)) return p;
  return null;
}

// ---------- Equipamento ----------

const FEDB_EQUIPMENT: Record<string, Equipment> = {
  barbell: "barra",
  dumbbell: "halteres",
  cable: "polia",
  machine: "maquina",
  kettlebells: "kettlebell",
  bands: "elastico",
  "e-z curl bar": "barra-w",
  "exercise ball": "bola-suica",
  "medicine ball": "medicine-ball",
};

export function equipmentFor(name: string, fedb: string | null): Equipment | null {
  const n = name.toLowerCase();
  if (/smith/.test(n)) return "smith";
  if (/leverage|lever\b/.test(n)) return "maquina-articulada";
  if (/t-bar|long bar|landmine|linear jammer/.test(n)) return "barra-t";
  if (fedb && FEDB_EQUIPMENT[fedb]) return FEDB_EQUIPMENT[fedb]!;
  if (/pull[- ]?ups?|pullup|\bchin|muscle up|hanging|scapular pull/.test(n)) return "barra-fixa";
  if (/bench dip/.test(n)) return "banco";
  if (/ring dip|suspended|strap/.test(n)) return "suspensao";
  if (/dip/.test(n)) return "paralelas";
  if (/plate/.test(n)) return "anilha";
  if (fedb === "body only" || fedb === null) return "peso-corporal";
  return null;
}

export function accessoriesFor(name: string, equipment: Equipment): Equipment[] {
  const n = name.toLowerCase();
  const out: Equipment[] = [];
  if (equipment !== "banco" && equipment !== "maquina" && equipment !== "maquina-articulada" && /bench|incline|decline|preacher|box squat|squat to a bench|seated .*(dumbbell|barbell)|(dumbbell|barbell).*seated/.test(n) && !/no hyperextension bench|incline push-up/.test(n)) out.push("banco");
  return out;
}

// ---------- Execução, registro e carga ----------

export function executionFor(name: string): Execution {
  const n = name.toLowerCase();
  if (/one[- ]arm|one[- ]leg|single[- ]arm|single[- ]leg|one-legged|single leg|unilateral|pistol|one_arm/.test(n)) return "unilateral";
  if (/alternat|see-saw|seesaw/.test(n)) return "alternado";
  return "bilateral";
}

const BODY_EQUIPMENT: Equipment[] = ["peso-corporal", "barra-fixa", "paralelas", "suspensao", "banco", "bola-suica"];

export function measureFor(name: string, force: string | null, equipment: Equipment): Measure {
  const n = name.toLowerCase();
  if (force === "static" || /plank|side bridge|isometric|hold\b|wall sit/.test(n)) return "tempo";
  if (/weighted/.test(n)) return "carga-reps";
  if (BODY_EQUIPMENT.includes(equipment)) return "reps";
  return "carga-reps";
}

export function loadModeFor(name: string, equipment: Equipment, execution: Execution, measure: Measure): LoadMode {
  const n = name.toLowerCase();
  if (/assisted/.test(n)) return "assistencia";
  if (measure !== "carga-reps") return BODY_EQUIPMENT.includes(equipment) ? "adicional" : "total";
  if (BODY_EQUIPMENT.includes(equipment)) return "adicional";
  if ((equipment === "halteres" || equipment === "kettlebell") && execution !== "unilateral" && !/goblet|single dumbbell|one dumbbell|pullover|seated triceps press|standing dumbbell triceps extension|^dumbbell raise$|halo|figure 8|pass between/.test(n)) return "por-unidade";
  return "total";
}

const ISOLATION_PATTERNS: MovementPattern[] = [
  "flexao-cotovelo",
  "extensao-cotovelo",
  "punho",
  "flexao-plantar",
  "abducao-ombro",
  "aducao-ombro",
  "abducao-horizontal-ombro",
  "flexao-ombro",
  "flexao-joelho",
  "extensao-joelho",
  "abducao-quadril",
  "aducao-quadril",
  "rotacao-ombro",
  "elevacao-escapulas",
];

export function mechanicFor(fedb: string | null, pattern: MovementPattern): Mechanic {
  if (fedb === "compound") return "composto";
  if (fedb === "isolation") return "isolado";
  return ISOLATION_PATTERNS.includes(pattern) ? "isolado" : "composto";
}

export function categoryFor(name: string, equipment: Equipment, pattern: MovementPattern): ExerciseCategory {
  if (pattern === "corpo-inteiro" || pattern === "carregamento" || /swing/.test(name.toLowerCase())) return "funcional";
  if (BODY_EQUIPMENT.includes(equipment) && equipment !== "banco") return "calistenia";
  return "forca";
}

export const LEVEL_OF: Record<string, Level> = { beginner: "iniciante", intermediate: "intermediario", expert: "avancado" };

// ---------- Músculos detalhados ----------

/**
 * Do grupo da fonte para o músculo detalhado. As subdivisões seguem o movimento (padrão, inclinação,
 * pegada) e estão descritas em docs/biblioteca-exercicios.md, seção 4.2.
 */
export function fineMuscles(coarse: string, name: string, pattern: MovementPattern, role: "primary" | "secondary"): Muscle[] {
  const n = name.toLowerCase();
  switch (coarse) {
    case "chest":
      // Flexões ficam no peitoral médio: "inclinada/declinada" nelas fala das mãos ou dos pés, não do banco.
      if (/push-?up|pushup/.test(n)) return ["peitoral-medio"];
      if (/incline|low cable crossover|low-to-high/.test(n) && !/decline/.test(n)) return ["peitoral-superior"];
      if (/decline|dip/.test(n)) return ["peitoral-inferior"];
      return ["peitoral-medio"];
    case "shoulders":
      if (pattern === "abducao-ombro") return ["deltoide-lateral"];
      if (pattern === "abducao-horizontal-ombro") return ["deltoide-posterior"];
      if (pattern === "rotacao-ombro") return ["manguito-rotador"];
      if (role === "secondary" && (pattern === "puxar-horizontal" || pattern === "puxar-vertical" || pattern === "extensao-ombro")) return ["deltoide-posterior"];
      return ["deltoide-anterior"];
    case "lats":
      return ["dorsal"];
    case "middle back":
      return ["romboides", "trapezio-medio"];
    case "lower back":
      return ["eretores"];
    case "traps":
      if (role === "secondary" && (pattern === "puxar-horizontal" || pattern === "abducao-horizontal-ombro")) return ["trapezio-medio"];
      return ["trapezio-superior"];
    case "biceps":
      if (role === "primary" && /hammer|reverse|zottman/.test(n)) return ["braquial", "braquiorradial"];
      return ["biceps"];
    case "triceps":
      return ["triceps"];
    case "forearms":
      if (role === "secondary" && pattern === "flexao-cotovelo") return ["braquiorradial"];
      if (/palms-down|palm-down|reverse|pronat|extension/.test(n)) return ["extensores-punho"];
      return ["flexores-punho"];
    case "abdominals":
      if (pattern === "flexao-lateral" || pattern === "rotacao-tronco") return ["obliquos"];
      if (pattern === "estabilizacao" && role === "primary") return ["transverso", "reto-abdominal"];
      return ["reto-abdominal"];
    case "quadriceps":
      return ["quadriceps"];
    case "hamstrings":
      return ["isquiotibiais"];
    case "glutes":
      return ["gluteo-maximo"];
    case "abductors":
      return ["gluteo-medio"];
    case "adductors":
      return ["adutores"];
    case "calves":
      if (role === "primary" && /seated/.test(n)) return ["soleo"];
      return ["gastrocnemio"];
    default:
      return [];
  }
}
