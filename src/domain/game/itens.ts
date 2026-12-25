// Itens do jogo (RPG, Etapa 6 e docs/rpg-equipamentos.md): o catálogo, o que é de quem, compra e equipamento. Puro.
// Preço e raridade vêm de precos.ts e só existem quando Henrique define: item sem preço aparece na loja, mas não pode ser
// comprado. A força dos recordes vale com qualquer espada na mão, e a proteção das ondas limpas, com qualquer armadura.
import { isDayKey, type DayKey } from "../time/dates.ts";
import { PETS, coinsSpent, isPetId, type PetId } from "./pets.ts";
import type { GameState } from "./engine.ts";
import type { GameRecord } from "./record.ts";
import { ITEM_RARITY, PRICES, type Rarity } from "./precos.ts";
import { lossCap } from "./rules.ts";

/** Os espaços do herói. Elmo (o `chapeu` do registro), botas e escudo têm o seu (pedido de 23/12): usar um não tira a armadura. */
export const SLOTS = ["chapeu", "armadura", "botas", "arma", "escudo", "acessorio"] as const;
export type Slot = (typeof SLOTS)[number];
export const SLOT_NAMES: Record<Slot, string> = { chapeu: "Elmo", armadura: "Armadura", botas: "Botas", arma: "Arma", escudo: "Escudo", acessorio: "Acessório" };

/** As espadas da prancha de 23/12/2026. A de treino é a do herói desde o começo (`espada`). */
const SWORDS = {
  madeira: ["Espada de Treino", "Madeira de treino, com o cabo enfaixado. É do herói desde o começo."],
  ferro: ["Espada Curta de Ferro", "Lâmina curta de ferro escuro e cabo de couro."],
  aco: ["Espada de Aço Medieval", "Lâmina longa de aço polido, com o pomo redondo."],
  elfica: ["Lâmina Élfica", "Curva como uma folha, com a guarda feita de galhos."],
  cavaleiro: ["Espada do Cavaleiro", "Filete dourado na lâmina e uma pedra azul na guarda."],
  runica: ["Lâmina Rúnica Sombria", "Runas roxas acesas ao longo da lâmina escura."],
  gelida: ["Espada Cristalina Gélida", "Inteira de cristal de gelo."],
  vulcanica: ["Espada de Fogo Vulcânico", "Rocha vulcânica com o fio em chamas."],
  relampago: ["Espada do Relâmpago", "Lâmina em zigue-zague, cercada de raios."],
  elemental: ["Espada Elemental Mágica", "Do azul da água ao dourado do fogo na mesma lâmina."],
  celestial: ["Espada Lendária Celestial", "Aço celeste e ouro, com uma fenda de luz."],
} as const;
export type SwordArt = keyof typeof SWORDS;

/** Os conjuntos de armadura da mesma prancha, cada um em três peças que se combinam com as dos outros. O de Aprendiz é inicial. */
const SETS = {
  tecido: ["de Aprendiz", "Aprendiz"],
  couro: ["de Couro", "Couro"],
  cacador: ["do Caçador", "Caçador"],
  ferro: ["do Veterano", "Veterano de Ferro"],
  aco: ["de Aço Medieval", "Aço Medieval"],
  paladino: ["do Paladino", "Paladino Sagrado"],
  sombra: ["das Sombras", "Ladino das Sombras"],
  druida: ["do Druida", "Druida Florestal"],
  gelido: ["de Cristal Gélido", "Cristal Gélido"],
  magico: ["do Cavaleiro Mágico", "Cavaleiro Mágico"],
  celestial: ["Celestial", "Celestial Dracônico"],
} as const;
export type ArmorSet = keyof typeof SETS;
export const ARMOR_SETS = Object.keys(SETS) as ArmorSet[];
export type ArmorPart = "elmo" | "armadura" | "botas";
const PARTS: readonly ArmorPart[] = ["elmo", "armadura", "botas"];
const HOODS: readonly ArmorSet[] = ["tecido", "sombra"];

export type GearId = "espada" | `espada-${Exclude<SwordArt, "madeira">}` | "armadura" | `${ArmorPart}-${ArmorSet}`;
export type ItemId = PetId | GearId;
export type Category = "companheiro" | "arma" | ArmorPart;
export const CATEGORY_NAMES: Record<Category, string> = { companheiro: "Companheiro", arma: "Arma", elmo: "Elmo", armadura: "Armadura", botas: "Botas" };

export interface Item {
  id: ItemId;
  name: string;
  category: Category;
  about: string;
  /** null = ainda sem preço definido: não está à venda. */
  price: number | null;
  /** null = sem raridade: ainda não definida, ou item inicial (inicial não é raridade). */
  rarity: Rarity | null;
  /** Tem desenho oficial no estilo do jogo. Sem ele, não está à venda. */
  drawn: boolean;
  /** Do herói desde o começo; nunca está à venda. */
  starting?: true;
  /** O conjunto da peça. */
  set?: ArmorSet;
}

const PET_ABOUT: Record<PetId, string> = {
  patinho: "Um patinho amarelo de bico laranja.",
  capivara: "Ainda não chegou à vila.",
  gato: "Pelo de noite, olhos azuis e um pingente de lua.",
  raposa: "Azul como o céu claro, com a ponta da cauda dourada.",
  caramelo: "Um cachorro caramelo de coleira vermelha.",
  biscoito: "Ainda não chegou à vila.",
  dragao: "Ainda pequeno, mas já solta fumaça.",
  panda: "Ainda não chegou à vila.",
  lobo: "Leva a própria mochila e não reclama do peso.",
  coruja: "Óculos no bico e bolsa a tiracolo.",
  slime: "Verde, brilhante e de chapéu.",
  coelho: "Orelhas compridas, chifres e uma mochila pequena.",
  golem: "Pedra, musgo e uma folha na cabeça.",
  fenix: "Penas de fogo que não queimam.",
  grifo: "Metade águia, metade leão, inteiro filhote.",
  ourico: "Cristais no lugar dos espinhos.",
  treant: "Uma árvore que ainda está crescendo.",
  pinguim: "De cachecol, mesmo sendo de gelo.",
  tartaruga: "Carrega um cristal nas costas.",
};
/** Sem desenho no estilo cartoon da prancha: quem já tem continua com ele, mas não estão à venda. */
const UNDRAWN: readonly PetId[] = ["patinho", "capivara", "caramelo", "biscoito", "panda"];

const swordItem = (art: SwordArt): Item => {
  const id: GearId = art === "madeira" ? "espada" : `espada-${art}`;
  const [name, about] = SWORDS[art];
  return { id, name, category: "arma", about, price: PRICES[id] ?? null, rarity: ITEM_RARITY[id] ?? null, drawn: true, ...(art === "madeira" ? { starting: true as const } : {}) };
};
const armorItem = (part: ArmorPart, set: ArmorSet): Item => {
  const id: GearId = `${part}-${set}`;
  const [of, title] = SETS[set];
  const noun = part === "elmo" ? (HOODS.includes(set) ? "Capuz" : "Elmo") : part === "armadura" ? (set === "tecido" ? "Traje" : "Armadura") : "Botas";
  return { id, name: `${noun} ${of === "Celestial" && part === "botas" ? "Celestiais" : of}`, category: part, about: `Do conjunto ${title}. Combina com peças de outros conjuntos.`, price: PRICES[id] ?? null, rarity: ITEM_RARITY[set] ?? null, drawn: true, set, ...(set === "tecido" ? { starting: true as const } : {}) };
};

export const ITEMS: readonly Item[] = [
  ...(Object.keys(SWORDS) as SwordArt[]).map(swordItem),
  { id: "armadura", name: "Túnica do Herói", category: "armadura", about: "A roupa de sempre: túnica azul, cachecol e capa vermelha.", price: null, rarity: null, drawn: true, starting: true },
  ...ARMOR_SETS.flatMap((set) => PARTS.map((part) => armorItem(part, set))),
  ...PETS.map((p): Item => ({ id: p.id, name: p.name, category: "companheiro", about: PET_ABOUT[p.id], price: p.price, rarity: ITEM_RARITY[p.id] ?? null, drawn: !UNDRAWN.includes(p.id) })),
];
const BY_ID = new Map(ITEMS.map((i) => [i.id, i]));

const isSlot = (v: unknown): v is Slot => SLOTS.includes(v as Slot);
const isGearId = (v: unknown): v is GearId => typeof v === "string" && !isPetId(v) && BY_ID.has(v as GearId);
export const itemById = (id: ItemId): Item => BY_ID.get(id)!;
const SLOT_OF: Record<Category, Slot | null> = { companheiro: null, arma: "arma", elmo: "chapeu", armadura: "armadura", botas: "botas" };
/** O espaço que a peça ocupa; null = não se equipa (companheiro). */
export const slotOf = (item: Item): Slot | null => SLOT_OF[item.category];
/** O desenho da espada, a partir do item. */
export const swordArt = (id: GearId): SwordArt => (id === "espada" ? "madeira" : (id.slice("espada-".length) as SwordArt));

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

/** O que nunca entra em `bought`. As peças de Aprendiz já tiveram preço nas cópias de teste: quem as comprou continua com o registro válido. */
const NEVER_SOLD: readonly GearId[] = ["espada", "armadura"];

export function isGearRecord(v: unknown): v is GearRecord {
  if (!isObject(v) || !hasKeys(v, "bought,changes") || !Array.isArray(v.bought) || !Array.isArray(v.changes)) return false;
  const bought = v.bought as unknown[];
  if (!bought.every((b) => isObject(b) && hasKeys(b, "day,id,price") && isGearId(b.id) && !NEVER_SOLD.includes(b.id) && Number.isInteger(b.price) && (b.price as number) >= 0 && isDayKey(b.day))) return false;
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
/** Aparece entre o que se pode usar, no Equipamento. Um item sem desenho só aparece para quem já é dono dele. */
export const inRack = (item: Item, r: GameRecord): boolean => item.drawn || owns(r, item);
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
  // a peça de Aprendiz entra no registro na primeira vez que é vestida, de graça: a versão publicada em 24/12/2026 só lê
  // um registro em que toda peça usada (fora a espada e a túnica) está entre as compradas
  const id = item.id;
  const listed = NEVER_SOLD.includes(id) || gear.bought.some((b) => b.id === id);
  const bought = listed ? gear.bought : [...gear.bought, { id, price: 0, day }];
  // relógio adiantado e corrigido: o que foi trocado "no futuro" neste espaço dá lugar à escolha de agora
  const kept = gear.changes.filter((c) => c.slot !== slot || c.day < day);
  const value = on ? item.id : null;
  const changes = wornOn(kept, day)[slot] === value ? kept : [...kept, { slot, item: value, day }].sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0));
  return { ...r, gear: { bought, changes }, updatedAt: at };
}

/** O que o equipamento dá no total. Só entram efeitos já definidos: a força dos recordes com uma espada na mão, e a proteção das ondas limpas com uma armadura. */
export interface GearTotals {
  forca: number;
  lossCap: number;
}
export function gearTotals(state: Pick<GameState, "forca" | "sword" | "armor">, now: Record<Slot, GearId | null>, worn: Record<Slot, GearId | null> = now): GearTotals {
  const training = state.forca - (now.arma !== null ? state.sword.points : 0);
  return { forca: training + (worn.arma !== null ? state.sword.points : 0), lossCap: lossCap(worn.armadura !== null ? state.armor.points : 0) };
}
