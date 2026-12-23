// Itens do jogo (RPG, Etapa 6; docs/rpg-etapa6.md): o catálogo, o que é de quem, compra e equipamento. Puro.
// Preço e efeito só entram quando Henrique define: item sem preço aparece como "em breve" e não pode ser comprado, e
// item sem efeito definido não muda nada no jogo. A espada e a armadura são do herói desde o começo e crescem sozinhas.
import { isDayKey, type DayKey } from "../time/dates.ts";
import { PETS, coinsSpent, isPetId, type PetId } from "./pets.ts";
import type { GameState } from "./engine.ts";
import type { GameRecord } from "./record.ts";
import { lossCap } from "./rules.ts";

/** Os espaços do herói. Chapéu, botas e escudo têm o seu (pedido de 23/12): usar um não tira a armadura. */
export const SLOTS = ["chapeu", "armadura", "botas", "arma", "escudo", "acessorio"] as const;
export type Slot = (typeof SLOTS)[number];
export const SLOT_NAMES: Record<Slot, string> = { chapeu: "Chapéu", armadura: "Armadura", botas: "Botas", arma: "Arma", escudo: "Escudo", acessorio: "Acessório" };

export const GEAR_IDS = ["espada", "arco", "cajado", "armadura", "escudo", "chapeu", "botas", "amuleto", "anel", "pocao-vermelha", "pocao-azul"] as const;
export type GearId = (typeof GEAR_IDS)[number];
export type ItemId = PetId | GearId;
export type Category = "companheiro" | "arma" | "armadura" | "acessorio" | "pocao";
export const CATEGORY_NAMES: Record<Category, string> = { companheiro: "Companheiro", arma: "Arma", armadura: "Armadura", acessorio: "Acessório", pocao: "Poção" };

export interface Item {
  id: ItemId;
  name: string;
  category: Category;
  about: string;
  /** null = ainda sem preço definido: não está à venda. */
  price: number | null;
  /** Tem desenho oficial. Sem ele, não está à venda. */
  drawn: boolean;
  /** Do herói desde o começo; nunca está à venda. */
  starting?: true;
}

const PET_ABOUT: Record<PetId, string> = {
  patinho: "Um patinho amarelo de bico laranja. Fica ao lado do herói na Casa.",
  capivara: "Fica ao lado do herói na Casa.",
  gato: "Um gato escuro de olhos amarelos. Fica ao lado do herói na Casa.",
  raposa: "Uma raposa laranja de cauda clara. Fica ao lado do herói na Casa.",
  caramelo: "Um cachorro caramelo de coleira vermelha. Fica ao lado do herói na Casa.",
  biscoito: "Fica ao lado do herói na Casa.",
  dragao: "Um dragão vermelho ainda pequeno. Fica ao lado do herói na Casa.",
  panda: "Fica ao lado do herói na Casa.",
  lobo: "Um lobo branco com chamas azuis. Fica ao lado do herói na Casa.",
};
const UNDRAWN: readonly PetId[] = ["capivara", "biscoito", "panda"];

const gear = (id: GearId, name: string, category: Exclude<Category, "companheiro">, about: string): Item => ({ id, name, category, about, price: null, drawn: true });

export const ITEMS: readonly Item[] = [
  ...PETS.map((p): Item => ({ id: p.id, name: p.name, category: "companheiro", about: PET_ABOUT[p.id], price: p.price, drawn: !UNDRAWN.includes(p.id) })),
  { ...gear("espada", "Espada", "arma", "A espada do herói. Cresce com os recordes do treino."), starting: true },
  gear("arco", "Arco", "arma", "Um arco de madeira."),
  gear("cajado", "Cajado", "arma", "Um cajado com uma pedra azul na ponta."),
  { ...gear("armadura", "Armadura", "armadura", "A armadura do herói. Cresce com as ondas limpas."), starting: true },
  gear("escudo", "Escudo", "armadura", "Um escudo de metal com uma cruz dourada."),
  gear("chapeu", "Chapéu", "armadura", "Um chapéu de couro."),
  gear("botas", "Botas", "armadura", "Um par de botas de couro."),
  gear("amuleto", "Amuleto", "acessorio", "Um colar com uma pedra roxa."),
  gear("anel", "Anel", "acessorio", "Um anel dourado com uma pedra clara."),
  gear("pocao-vermelha", "Poção vermelha", "pocao", "Um frasco com líquido vermelho."),
  gear("pocao-azul", "Poção azul", "pocao", "Um frasco com líquido azul."),
];

const isSlot = (v: unknown): v is Slot => SLOTS.includes(v as Slot);
const isGearId = (v: unknown): v is GearId => GEAR_IDS.includes(v as GearId);
export const itemById = (id: ItemId, items: readonly Item[] = ITEMS): Item => items.find((i) => i.id === id)!;
/** O espaço que a peça ocupa; null = não se equipa (companheiro, poção). */
export const slotOf = (item: Item): Slot | null => (isSlot(item.id) ? item.id : isSlot(item.category) ? item.category : null);

/** Uma compra que não é companheiro (esses ficam em `pets`, como sempre). */
export interface GearPurchase {
  id: GearId;
  /** O que foi pago. */
  price: number;
  day: DayKey;
}

/** O que passou a ficar num espaço a partir de um dia (null = vazio). */
export interface EquipChange {
  slot: Slot;
  item: GearId | null;
  day: DayKey;
}

/** Só existe no registro depois da primeira compra ou troca: sem ele, o herói usa a espada e a armadura de sempre. */
export interface GearRecord {
  bought: GearPurchase[];
  /** Em ordem de dia, no máximo uma por espaço e dia: a noite usa o que estava equipado naquele dia. */
  changes: EquipChange[];
}
export const NO_GEAR: GearRecord = { bought: [], changes: [] };

const STARTING: Record<Slot, GearId | null> = { chapeu: null, armadura: "armadura", botas: null, arma: "espada", escudo: null, acessorio: null };

/** O que estava em cada espaço no dia. */
export function wornOn(changes: readonly EquipChange[], day: DayKey): Record<Slot, GearId | null> {
  const worn = { ...STARTING };
  for (const c of changes) if (c.day <= day) worn[c.slot] = c.item;
  return worn;
}

const hasKeys = (o: Record<string, unknown>, keys: string): boolean => Object.keys(o).sort().join(",") === keys;
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

export function isGearRecord(v: unknown): v is GearRecord {
  if (!isObject(v) || !hasKeys(v, "bought,changes") || !Array.isArray(v.bought) || !Array.isArray(v.changes)) return false;
  const bought = v.bought as unknown[];
  if (!bought.every((b) => isObject(b) && hasKeys(b, "day,id,price") && isGearId(b.id) && !itemById(b.id).starting && Number.isInteger(b.price) && (b.price as number) >= 0 && isDayKey(b.day))) return false;
  const ids = (bought as GearPurchase[]).map((b) => b.id);
  if (new Set(ids).size !== ids.length) return false;
  const seen = new Set<string>();
  let last = "";
  return (v.changes as unknown[]).every((c) => {
    if (!isObject(c) || !hasKeys(c, "day,item,slot") || !isSlot(c.slot) || !isDayKey(c.day)) return false;
    if (c.item !== null && !(isGearId(c.item) && slotOf(itemById(c.item)) === c.slot && (itemById(c.item).starting || ids.includes(c.item)))) return false;
    const key = `${c.slot}|${c.day}`;
    if (seen.has(key) || c.day < last) return false;
    seen.add(key);
    last = c.day;
    return true;
  });
}

export const gearOf = (r: GameRecord): GearRecord => r.gear ?? NO_GEAR;
export const owns = (r: GameRecord, item: Item): boolean => item.starting === true || r.pets.some((p) => p.id === item.id) || gearOf(r).bought.some((b) => b.id === item.id);
/** Tudo o que já foi gasto. */
export const spentOf = (r: GameRecord): number => coinsSpent(r.pets) + gearOf(r).bought.reduce((n, b) => n + b.price, 0);

export type ItemStatus = { kind: "em-uso" | "guardado" | "a-venda" | "sem-preco" | "sem-desenho" } | { kind: "sem-moedas"; missing: number };

export function statusOf(item: Item, r: GameRecord, balance: number, today: DayKey): ItemStatus {
  if (owns(r, item)) {
    const slot = slotOf(item);
    return { kind: (slot ? wornOn(gearOf(r).changes, today)[slot] : r.companion) === item.id ? "em-uso" : "guardado" };
  }
  if (!item.drawn) return { kind: "sem-desenho" };
  if (item.price === null) return { kind: "sem-preco" };
  return balance < item.price ? { kind: "sem-moedas", missing: item.price - balance } : { kind: "a-venda" };
}

/** Compra o item e já usa (o companheiro vem junto; a peça vai para o espaço dela). null = não pode ser comprado. */
export function buyItem(item: Item, r: GameRecord, balance: number, day: DayKey, now: Date): GameRecord | null {
  if (statusOf(item, r, balance, day).kind !== "a-venda") return null;
  const purchase = { price: item.price!, day };
  const at = now.toISOString();
  if (isPetId(item.id)) return { ...r, pets: [...r.pets, { id: item.id, ...purchase }], companion: item.id, updatedAt: at };
  const gear = gearOf(r);
  const next: GameRecord = { ...r, gear: { ...gear, bought: [...gear.bought, { id: item.id, ...purchase }] }, updatedAt: at };
  return slotOf(item) ? setInUse(item, next, true, day, now) : next;
}

/** Equipa ou guarda (`on`) algo que já é do herói. null = não é dele ou não se usa. */
export function setInUse(item: Item, r: GameRecord, on: boolean, day: DayKey, now: Date): GameRecord | null {
  if (!owns(r, item)) return null;
  const at = now.toISOString();
  if (isPetId(item.id)) return on || r.companion === item.id ? { ...r, companion: on ? item.id : null, updatedAt: at } : r;
  const slot = slotOf(item);
  if (!slot) return null;
  const gear = gearOf(r);
  if ((wornOn(gear.changes, day)[slot] === item.id) === on) return r;
  // relógio adiantado e corrigido: o que foi trocado "no futuro" neste espaço dá lugar à escolha de agora
  const kept = gear.changes.filter((c) => c.slot !== slot || c.day < day);
  const value = on ? item.id : null;
  const changes = wornOn(kept, day)[slot] === value ? kept : [...kept, { slot, item: value, day }].sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0));
  return { ...r, gear: { ...gear, changes }, updatedAt: at };
}

/** O que o equipamento dá no total. Só entram efeitos já definidos: a espada na Força de combate e a armadura na perda do dia. */
export interface GearTotals {
  forca: number;
  lossCap: number;
}
export function gearTotals(state: Pick<GameState, "forca" | "sword" | "armor">, now: Record<Slot, GearId | null>, worn: Record<Slot, GearId | null> = now): GearTotals {
  const training = state.forca - (now.arma === "espada" ? state.sword.points : 0);
  return { forca: training + (worn.arma === "espada" ? state.sword.points : 0), lossCap: lossCap(worn.armadura === "armadura" ? state.armor.points : 0) };
}
