// Missões secundárias (RPG, Etapa 2; docs/rpg-etapa2.md): um personagem oferece uma atividade simples, o usuário aceita ou
// recusa, faz na vida real e confirma. Puro: sem React e sem banco. O conteúdo fica em missoes-lista.ts.
import { isIsoDateTime, isPlainObject } from "../shared/validation.ts";
import { addDays, isDayKey, type DayKey } from "../time/dates.ts";
import { isAttributeId, type AttributeId } from "./attributes.ts";
import { normalName } from "./journal.ts";

/** Quem tem arte na prancha oficial de 21/12/2026 e já fala no jogo. */
export const NPC_IDS = ["mago", "cavaleiro", "ferreiro", "guerreira", "estudioso", "camponesa", "arqueiro", "ancia", "viajante", "criada"] as const;
export type NpcId = (typeof NPC_IDS)[number];

export interface Npc {
  id: NpcId;
  name: string;
}

export interface MissionReward {
  xp: number;
  coins: number;
}

/** Uma missão da lista configurada. */
export interface Mission {
  id: string;
  npc: NpcId;
  title: string;
  /** O que fazer, em uma frase. */
  objective: string;
  /** Aviso curto (ex.: segurança num exercício). */
  note?: string;
  /** O atributo que recebe o XP. */
  attribute: AttributeId;
  reward: MissionReward;
  /** O nível a partir do qual ela pode aparecer. */
  minLevel: number;
  /** Quantos dias para concluir, contando o da oferta; null = sem prazo. */
  days: number | null;
  /** Depois de concluída, quantos dias até poder voltar. */
  repeatAfterDays: number;
  /** Se a Rotina já tem uma tarefa com uma destas palavras, a missão seria repetida: não aparece. */
  similar: readonly string[];
  /** As falas desta missão. As listas se alternam a cada vez que ela volta; a recepção do morador fica em vozes.ts. */
  lines: {
    /** O pedido, na voz de quem pede. */
    pitch: readonly string[];
    /** A resposta a "Por que isso?". */
    why: string;
    accepted: readonly string[];
    declined: readonly string[];
    done: readonly string[];
    /** No próximo encontro, se esta foi a última que você fez por ele. */
    recall: string;
  };
}

/** disponivel → apresentada → aceita → concluida, ou recusada. "Expirada" não é gravada: vem do prazo e do dia. */
export type MissionStatus = "disponivel" | "apresentada" | "aceita" | "recusada" | "concluida";
export type ShownStatus = MissionStatus | "expirada";

/** Uma oferta feita (store `missions`). Guarda o que foi combinado: mudar a lista depois não muda o que já foi oferecido. */
export interface MissionRecord {
  /** `missao:<dia da oferta>`: no máximo uma por dia, e a chave única da recompensa. */
  id: string;
  day: DayKey;
  mission: string;
  npc: NpcId;
  title: string;
  objective: string;
  attribute: AttributeId;
  xp: number;
  coins: number;
  /** O último dia em que ainda pode ser concluída; null = sem prazo. */
  expiresOn: DayKey | null;
  status: MissionStatus;
  offeredAt: string;
  /** O dia (lógico) da conclusão: é nele que a recompensa conta. */
  completedOn: DayKey | null;
  updatedAt: string;
}

export const missionRecordId = (day: DayKey): string => `missao:${day}`;

const isOpen = (r: MissionRecord): boolean => r.status === "disponivel" || r.status === "apresentada" || r.status === "aceita";
export const isOffer = (r: MissionRecord): boolean => r.status === "disponivel" || r.status === "apresentada";

export function statusOn(r: MissionRecord, today: DayKey): ShownStatus {
  return isOpen(r) && r.expiresOn !== null && today > r.expiresOn ? "expirada" : r.status;
}

/** A missão em andamento ou à espera de resposta; null se não há. */
export function activeMission(records: readonly MissionRecord[], today: DayKey): MissionRecord | null {
  return records.filter((r) => r.day <= today && isOpen(r) && statusOn(r, today) !== "expirada").sort((a, b) => (a.day < b.day ? -1 : 1))[0] ?? null;
}

export interface OfferContext {
  today: DayKey;
  level: number;
  /** Os nomes das tarefas da Rotina que estão valendo. */
  taskNames: readonly string[];
}

/** As missões da lista que fazem sentido hoje. */
export function eligibleMissions(list: readonly Mission[], records: readonly MissionRecord[], ctx: OfferContext): Mission[] {
  const names = ctx.taskNames.map(normalName);
  const fits = list.filter((m) => {
    if (ctx.level < m.minLevel) return false;
    if (records.some((r) => r.mission === m.id && r.completedOn !== null && addDays(r.completedOn, m.repeatAfterDays) > ctx.today)) return false;
    return !m.similar.some((word) => names.some((n) => n.includes(normalName(word))));
  });
  // sem repetir as últimas oferecidas, enquanto houver outra
  const recent = [...records].sort((a, b) => (a.day < b.day ? 1 : -1)).map((r) => r.mission);
  for (const n of [3, 1]) {
    const fresh = fits.filter((m) => !recent.slice(0, n).includes(m.id));
    if (fresh.length > 0) return fresh;
  }
  return fits;
}

/** Sorteia a missão de hoje; null se já houve uma hoje, se há outra em andamento ou se nenhuma serve. */
export function drawMission(list: readonly Mission[], records: readonly MissionRecord[], ctx: OfferContext, now: Date, random: () => number): MissionRecord | null {
  if (records.some((r) => r.day === ctx.today) || activeMission(records, ctx.today)) return null;
  const options = eligibleMissions(list, records, ctx);
  const m = options[Math.min(options.length - 1, Math.floor(random() * options.length))];
  if (!m) return null;
  const at = now.toISOString();
  return {
    id: missionRecordId(ctx.today),
    day: ctx.today,
    mission: m.id,
    npc: m.npc,
    title: m.title,
    objective: m.objective,
    attribute: m.attribute,
    xp: m.reward.xp,
    coins: m.reward.coins,
    expiresOn: m.days === null ? null : addDays(ctx.today, m.days - 1),
    status: "disponivel",
    offeredAt: at,
    completedOn: null,
    updatedAt: at,
  };
}

export type MissionStep = "apresentar" | "aceitar" | "recusar" | "concluir";

const FROM: Record<MissionStep, readonly MissionStatus[]> = {
  apresentar: ["disponivel"],
  aceitar: ["disponivel", "apresentada"],
  recusar: ["disponivel", "apresentada"],
  concluir: ["aceita"],
};
const TO: Record<MissionStep, MissionStatus> = { apresentar: "apresentada", aceitar: "aceita", recusar: "recusada", concluir: "concluida" };

/** O registro depois do passo; null se ele não cabe (já concluída, prazo vencido…): é o que impede recompensa repetida. */
export function advance(r: MissionRecord, step: MissionStep, today: DayKey, now: Date): MissionRecord | null {
  const status = statusOn(r, today);
  if (status === "expirada" || !FROM[step].includes(status)) return null;
  return { ...r, status: TO[step], completedOn: step === "concluir" ? today : r.completedOn, updatedAt: now.toISOString() };
}

/** As moedas que as missões já deram. */
export function missionCoins(records: readonly MissionRecord[]): number {
  return records.reduce((total, r) => total + (r.status === "concluida" ? r.coins : 0), 0);
}

const STATUSES: readonly MissionStatus[] = ["disponivel", "apresentada", "aceita", "recusada", "concluida"];
const isText = (v: unknown): v is string => typeof v === "string" && v.length > 0;
const isAmount = (v: unknown): boolean => Number.isInteger(v) && (v as number) >= 0 && (v as number) <= 1000;

export function isMissionRecord(v: unknown): v is MissionRecord {
  if (!isPlainObject(v) || !isDayKey(v.day) || v.id !== missionRecordId(v.day)) return false;
  if (!isText(v.mission) || !isText(v.title) || !isText(v.objective) || !NPC_IDS.includes(v.npc as NpcId) || !isAttributeId(v.attribute)) return false;
  if (!isAmount(v.xp) || !isAmount(v.coins) || !STATUSES.includes(v.status as MissionStatus)) return false;
  if (v.expiresOn !== null && !isDayKey(v.expiresOn)) return false;
  if (!isIsoDateTime(v.offeredAt) || !isIsoDateTime(v.updatedAt)) return false;
  return v.status === "concluida" ? isDayKey(v.completedOn) : v.completedOn === null;
}
