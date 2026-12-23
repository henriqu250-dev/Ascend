// Preços e raridades definidos por Henrique. Só entra aqui o que ele definiu: item sem preço não está à venda, e item sem
// raridade não mostra nenhuma. As propostas à espera de aprovação estão em docs/rpg-equipamentos.md.

/** Em moedas. Os dos companheiros são de 15 e 16/12/2026. */
export const PRICES: Readonly<Record<string, number>> = {
  patinho: 2,
  capivara: 2,
  gato: 3,
  raposa: 3,
  caramelo: 5,
  biscoito: 7,
  dragao: 10,
  panda: 12,
  lobo: 15,
};

export const RARITIES = ["comum", "incomum", "rara", "epica", "lendaria"] as const;
export type Rarity = (typeof RARITIES)[number];
export const RARITY_NAMES: Record<Rarity, string> = { comum: "Comum", incomum: "Incomum", rara: "Rara", epica: "Épica", lendaria: "Lendária" };

/** As que a prancha de 23/12/2026 traz escritas no nome do conjunto (vale para as três peças) ou da espada. */
export const ITEM_RARITY: Readonly<Record<string, Rarity>> = {
  couro: "comum",
  cacador: "incomum",
  aco: "rara",
  magico: "epica",
  celestial: "lendaria",
  "espada-celestial": "lendaria",
};
