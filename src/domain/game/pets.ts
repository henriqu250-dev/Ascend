// Jogo: a lojinha de bichinhos (pedido de 15/12/2026; lista revista em 16/12/2026 com os pets da prancha:
// entraram gato e patinho, o dragãozinho ficou no lugar do dinossauro). Moedas vêm dos níveis e dos chefes (engine.ts);
// as compras ficam no registro do jogo com o preço pago, então o saldo nunca muda se um preço mudar depois.
import { isDayKey, type DayKey } from "../time/dates.ts";

export type PetId = "patinho" | "capivara" | "gato" | "raposa" | "caramelo" | "biscoito" | "dragao" | "panda" | "lobo";

export interface Pet {
  id: PetId;
  name: string;
  price: number;
}

/** Do mais barato ao mais caro, com os preços que ele definiu. */
export const PETS: readonly Pet[] = [
  { id: "patinho", name: "Patinho", price: 2 },
  { id: "capivara", name: "Capivara", price: 2 },
  { id: "gato", name: "Gato", price: 3 },
  { id: "raposa", name: "Raposa", price: 3 },
  { id: "caramelo", name: "Cachorro caramelo", price: 5 },
  { id: "biscoito", name: "Biscoito", price: 7 },
  { id: "dragao", name: "Dragãozinho", price: 10 },
  { id: "panda", name: "Panda", price: 12 },
  { id: "lobo", name: "Lobo espiritual", price: 15 },
];

export const PET_IDS: readonly PetId[] = PETS.map((p) => p.id);

export function petById(id: PetId): Pet {
  return PETS.find((p) => p.id === id)!;
}

export function isPetId(v: unknown): v is PetId {
  return typeof v === "string" && (PET_IDS as readonly string[]).includes(v);
}

export interface PetPurchase {
  id: PetId;
  /** O que foi pago. */
  price: number;
  /** Dia (lógico) da compra. */
  day: DayKey;
}

export function isPetPurchase(v: unknown): v is PetPurchase {
  if (typeof v !== "object" || v === null || Array.isArray(v)) return false;
  const o = v as Record<string, unknown>;
  return Object.keys(o).sort().join(",") === "day,id,price" && isPetId(o.id) && typeof o.price === "number" && Number.isInteger(o.price) && o.price >= 0 && isDayKey(o.day);
}

export function coinsSpent(pets: readonly PetPurchase[]): number {
  return pets.reduce((total, p) => total + p.price, 0);
}

export type BuyResult = { ok: true; pets: PetPurchase[]; companion: PetId } | { ok: false; reason: "ja-tem" | "sem-moedas"; missing: number };

/** Compra um bichinho (se der) e já leva ele junto. */
export function buyPet(owned: readonly PetPurchase[], id: PetId, balance: number, day: DayKey): BuyResult {
  if (owned.some((p) => p.id === id)) return { ok: false, reason: "ja-tem", missing: 0 };
  const { price } = petById(id);
  if (balance < price) return { ok: false, reason: "sem-moedas", missing: price - balance };
  return { ok: true, pets: [...owned, { id, price, day }], companion: id };
}
