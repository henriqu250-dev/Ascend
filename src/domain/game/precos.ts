// Preços e raridades definidos por Henrique. Só entra aqui o que ele definiu: item sem preço não está à venda, e item sem
// raridade não mostra nenhuma. A tabela original dele e a conta estão em docs/rpg-economia.md.

/** Elmo, armadura e botas de um conjunto. */
const set = (id: string, elmo: number, armadura: number, botas: number): Record<string, number> => ({ [`elmo-${id}`]: elmo, [`armadura-${id}`]: armadura, [`botas-${id}`]: botas });

/** Em moedas. A compra guarda o que foi pago: mudar um número aqui não muda compra nenhuma. */
export const PRICES: Readonly<Record<string, number>> = {
  // companheiros de 15 e 16/12/2026
  patinho: 2,
  capivara: 2,
  gato: 3,
  raposa: 3,
  caramelo: 5,
  biscoito: 7,
  dragao: 56, // era 10 até 24/12/2026
  panda: 12,
  lobo: 15,
  // a tabela de 24/12/2026, dividida por 5
  "espada-ferro": 8,
  "espada-aco": 15,
  "espada-elfica": 19,
  "espada-cavaleiro": 28,
  "espada-runica": 44,
  "espada-gelida": 50,
  "espada-vulcanica": 50,
  "espada-relampago": 56,
  "espada-elemental": 66,
  "espada-celestial": 100,
  ...set("couro", 8, 10, 7),
  ...set("cacador", 14, 16, 13),
  ...set("ferro", 18, 20, 17),
  ...set("aco", 26, 30, 24),
  ...set("paladino", 34, 36, 32),
  ...set("sombra", 44, 48, 40),
  ...set("druida", 44, 48, 40),
  ...set("gelido", 56, 60, 52),
  ...set("magico", 66, 70, 60),
  ...set("celestial", 90, 110, 84),
  coruja: 24,
  slime: 10,
  coelho: 12,
  golem: 36,
  fenix: 56,
  grifo: 60,
  ourico: 36,
  treant: 40,
  // definidos à parte por ele, em 24/12/2026
  pinguim: 18,
  tartaruga: 30,
};

export const RARITIES = ["comum", "incomum", "rara", "epica", "lendaria"] as const;
export type Rarity = (typeof RARITIES)[number];
export const RARITY_NAMES: Record<Rarity, string> = { comum: "Comum", incomum: "Incomum", rara: "Rara", epica: "Épica", lendaria: "Lendária" };

/** Pelo conjunto (vale para as três peças) ou pelo id do item. */
export const ITEM_RARITY: Readonly<Record<string, Rarity>> = {
  "espada-ferro": "comum",
  "espada-aco": "incomum",
  "espada-elfica": "incomum",
  "espada-cavaleiro": "rara",
  "espada-runica": "epica",
  "espada-gelida": "epica",
  "espada-vulcanica": "epica",
  "espada-relampago": "epica",
  "espada-elemental": "epica",
  "espada-celestial": "lendaria",
  couro: "comum",
  cacador: "incomum",
  ferro: "incomum",
  aco: "rara",
  paladino: "rara",
  sombra: "epica",
  druida: "epica",
  gelido: "epica",
  magico: "epica",
  celestial: "lendaria",
  gato: "comum",
  raposa: "comum",
  slime: "comum",
  coelho: "comum",
  lobo: "incomum",
  pinguim: "incomum",
  coruja: "rara",
  golem: "rara",
  ourico: "rara",
  tartaruga: "rara",
  treant: "rara",
  dragao: "epica",
  fenix: "epica",
  grifo: "epica",
};
