// Dietas prontas: a dieta do próprio usuário cadastrada como modelo. Um toque cria a dieta com as refeições,
// os horários, as trocas e as opções da refeição inteira (docs/dieta-trocas.md).
// Alimentos e medidas do catálogo TACO/TBCA. Quantidade que o texto não trouxe usa uma medida caseira da tabela
// e fica marcada "a conferir" (review). Troca sem quantidade no texto usa a mesma energia do original.
import { snapshotOf, type FoodEntry } from "./entries.ts";
import { itemValues } from "./calc.ts";
import { ALL_WEEKDAYS, copyName, createDiet, DIET_NAME_MAX } from "./plan.ts";
import { equivalentQuantity } from "./swaps.ts";
import type { Diet, ItemPortion, PlanAltItem, PlanAlternative, PlanItem, PlanMeal, PlanMealOption } from "./types.ts";

/** Quantidade: medida do catálogo × vezes, gramas, ou a mesma energia do alimento trocado (só em trocas). */
export type TemplateAmount = { measure: string; count: number } | { grams: number } | "equivalente";

export interface TemplateFood {
  /** Id do catálogo ("taco:53"). */
  food: string;
  amount: TemplateAmount;
  /** Quantidade ou preparo não vieram no texto: medida da tabela, a conferir. */
  review?: true;
}

export interface TemplateAlternative {
  /** Nome da troca com mais de um alimento. */
  name?: string;
  items: TemplateFood[];
}

export interface TemplateItem extends TemplateFood {
  alternatives?: TemplateAlternative[];
}

export interface TemplateMeal {
  name: string;
  time: string;
  items: TemplateItem[];
  options?: Array<{ name: string; items: TemplateItem[] }>;
}

export interface DietTemplate {
  id: string;
  name: string;
  /** De onde veio (mostrado no cartão). */
  source: string;
  meals: TemplateMeal[];
}

// Catálogo usado na dieta (nomes da tabela ao lado).
const PAO_FRANCES = "taco:53"; // Pão, trigo, francês — unidade média 50 g
const PAO_INTEGRAL = "taco:52"; // Pão, trigo, forma, integral — fatia média 25 g
const PAO_FORMA = "tbca:BRC0003A"; // Pão de forma, trigo refinado, tradicional — fatia média 25 g
const OVO = "taco:488"; // Ovo, de galinha, inteiro, cozido/10minutos — unidade média 50 g
const LEITE = "tbca:BRC0044G"; // Leite, vaca, integral, fluído, UHT (1 ml ≈ 1 g)
const MAMAO = "taco:225"; // Mamão, Formosa, cru
const BANANA = "taco:179"; // Banana, nanica, crua — unidade média 50 g
const BANANA_PRATA = "taco:182"; // Banana, prata, crua
const MACA = "taco:222"; // Maçã, Fuji, com casca, crua — unidade média 130 g
const PERA = "taco:243"; // Pêra, Williams, crua
const LARANJA = "taco:214"; // Laranja, pêra, crua — unidade média 140 g
const FRANGO_DESFIADO = "taco:408"; // Frango, peito, sem pele, cozido
const FRANGO_GRELHADO = "taco:410"; // Frango, peito, sem pele, grelhado
const QUEIJO = "taco:461"; // Queijo, minas, frescal — fatia média 30 g
const MUSSARELA = "taco:463"; // Queijo, mozarela — fatia média 20 g
const QUEIJO_PRATO = "taco:467"; // Queijo, prato
const OMELETE = "taco:484"; // Omelete, de queijo
const IOGURTE = "taco:448"; // Iogurte, natural
const AVEIA = "taco:7"; // Aveia, flocos, crua — colher de sopa cheia 15 g
const ARROZ = "taco:3"; // Arroz, tipo 1, cozido — escumadeira cheia 85 g
const FEIJAO = "taco:561"; // Feijão, carioca, cozido — concha cheia 140 g
const FEIJAO_PRETO = "taco:567"; // Feijão, preto, cozido
const LENTILHA = "taco:577"; // Lentilha, cozida
const MACARRAO = "tbca:BRC0116A"; // Macarrão, trigo refinado, cozido, sem óleo, sem sal
const BATATA = "taco:91"; // Batata, inglesa, cozida
const BATATA_ASSADA = "taco:94"; // Batata, inglesa, sauté — a tabela não tem assada
const MANDIOCA = "taco:129"; // Mandioca, cozida
const CARNE_BOVINA = "taco:377"; // Carne, bovina, patinho, sem gordura, grelhado
const CARNE_DESFIADA = "taco:371"; // Carne, bovina, músculo, sem gordura, cozido
const CARNE_MOIDA = "taco:326"; // Carne, bovina, acém, moído, cozido
const LOMBO = "taco:432"; // Porco, lombo, assado
const PEIXE = "taco:301"; // Merluza, filé, assado
const AZEITE = "taco:260"; // Azeite, de oliva, extra virgem (5 ml ≈ 5 g)
const CENOURA = "taco:109"; // Cenoura, cozida
const BROCOLIS = "taco:100"; // Brócolis, cozido
const ABOBORA = "taco:64"; // Abóbora, cabotian, cozida
const BETERRABA = "taco:97"; // Beterraba, cozida
const COUVE_FLOR = "taco:118"; // Couve-flor, cozida
const ABOBRINHA = "taco:70"; // Abobrinha, italiana, cozida
const TAPIOCA = "tbca:BRC0906B"; // Tapioca, sem manteiga, sem recheio — unidade média 60 g
const CUSCUZ = "taco:533"; // Cuscuz, de milho, cozido com sal
const BATATA_DOCE = "taco:88"; // Batata, doce, cozida
const MORANGO = "taco:239"; // Morango, cru
const CAFE = "taco:471"; // Café, infusão 10%
const ERVILHA = "taco:560"; // Ervilha, enlatada, drenada

const un = (count: number) => ({ measure: "unidade média", count });
const fatias = (count: number) => ({ measure: "fatia média", count });
const g = (grams: number) => ({ grams });
/** Troca com a mesma energia do original. */
const eq = (food: string): TemplateAlternative => ({ items: [{ food, amount: "equivalente" }] });

// Porções da "2027".
const q = (food: string, amount: TemplateAmount): TemplateFood => ({ food, amount });
const alt = (item: TemplateFood): TemplateAlternative => ({ items: [item] });
const MORANGO_MENOR: TemplateAlternative = { name: "Morango, porção menor", items: [q(MORANGO, g(150))] };
const TROCAS_PAO = [alt(q(PAO_FORMA, fatias(2))), alt(q(AVEIA, g(40))), alt(q(TAPIOCA, un(1)))];
const TROCAS_FRUTA = [alt(q(MORANGO, g(300))), MORANGO_MENOR];
const ASSADA: TemplateAlternative = { name: "Batata assada ou na airfryer", items: [q(BATATA_ASSADA, g(310))] };
const TROCAS_ARROZ = [{ name: "Batata cozida ou purê", items: [q(BATATA, g(390))] }, ASSADA, alt(q(MACARRAO, g(205))), alt(q(MANDIOCA, g(200)))];
const TROCAS_CARNE = [alt(q(CARNE_MOIDA, g(115))), alt(q(PEIXE, g(130))), { name: "Omelete de 3 ovos com queijo", items: [q(OVO, un(3)), q(MUSSARELA, g(30))] }];
const BATATA_OU_ASSADA: TemplateItem = { food: BATATA, amount: g(390), alternatives: [ASSADA] };

/** As dietas enviadas pelo usuário: a escolar ("Hipertrofia e alimentação equilibrada") e a de férias (13/12/2026), "Dieta em busca do shape" (15/12/2026) e "2027" (26/12/2026). */
export const DIET_TEMPLATES: readonly DietTemplate[] = [
  {
    id: "hipertrofia-equilibrada",
    name: "Hipertrofia e alimentação equilibrada",
    source: "Cardápio enviado por você em 13/12/2026",
    meals: [
      {
        name: "Café da manhã",
        time: "07:00",
        items: [
          { food: PAO_FRANCES, amount: un(1), alternatives: [{ items: [{ food: PAO_INTEGRAL, amount: fatias(2) }] }] },
          // O texto não diz o preparo (a foto é de ovos mexidos; a tabela não tem mexido).
          { food: OVO, amount: un(2), review: true, alternatives: [eq(OMELETE)] },
          { food: LEITE, amount: g(200), alternatives: [{ name: "Vitamina de fruta com leite", items: [{ food: LEITE, amount: g(200) }, { food: BANANA, amount: un(1) }] }] },
          // "1 fatia" de mamão não tem peso na tabela.
          { food: MAMAO, amount: g(100), review: true, alternatives: [{ items: [{ food: BANANA, amount: un(1) }] }, { items: [{ food: MACA, amount: un(1) }] }] },
        ],
      },
      {
        name: "Lanche da manhã",
        time: "09:30",
        items: [
          { food: PAO_INTEGRAL, amount: fatias(2) },
          { food: FRANGO_DESFIADO, amount: g(50), review: true, alternatives: [eq(OVO), eq(QUEIJO)] },
          { food: MACA, amount: un(1), alternatives: [eq(BANANA), eq(PERA), eq(LARANJA)] },
        ],
        options: [
          {
            name: "Iogurte com aveia e fruta",
            items: [
              { food: IOGURTE, amount: g(170), review: true },
              { food: AVEIA, amount: { measure: "colher de sopa cheia", count: 2 }, review: true },
              { food: BANANA, amount: un(1), review: true },
            ],
          },
        ],
      },
      {
        name: "Almoço",
        time: "12:00",
        items: [
          { food: ARROZ, amount: { measure: "escumadeira cheia", count: 1 }, review: true, alternatives: [eq(MACARRAO), eq(BATATA), eq(MANDIOCA)] },
          { food: FEIJAO, amount: { measure: "concha cheia", count: 1 }, review: true, alternatives: [eq(LENTILHA), eq(FEIJAO_PRETO)] },
          { food: FRANGO_GRELHADO, amount: g(100), review: true, alternatives: [eq(CARNE_BOVINA), eq(LOMBO)] },
          { food: CENOURA, amount: g(50), review: true, alternatives: [eq(ABOBORA), eq(BETERRABA)] },
          { food: BROCOLIS, amount: g(50), review: true, alternatives: [eq(COUVE_FLOR), eq(ABOBRINHA)] },
        ],
      },
      {
        name: "Lanche da tarde / pré-treino",
        time: "15:00",
        items: [
          { food: PAO_FRANCES, amount: un(1), alternatives: [eq(PAO_INTEGRAL), eq(TAPIOCA), eq(CUSCUZ)] },
          { food: FRANGO_DESFIADO, amount: g(50), review: true, alternatives: [eq(OVO), eq(CARNE_DESFIADA)] },
          { food: BANANA, amount: un(1), alternatives: [eq(MACA), eq(MAMAO)] },
        ],
      },
      {
        name: "Jantar / pós-treino",
        time: "18:00",
        items: [
          { food: ARROZ, amount: { measure: "escumadeira cheia", count: 1 }, review: true, alternatives: [eq(BATATA), eq(MACARRAO)] },
          { food: FEIJAO, amount: { measure: "concha cheia", count: 1 }, review: true },
          { food: CARNE_MOIDA, amount: g(100), review: true, alternatives: [eq(FRANGO_GRELHADO), eq(LOMBO)] },
          { food: ABOBORA, amount: g(50), review: true, alternatives: [eq(CENOURA), eq(ABOBRINHA)] },
          { food: BROCOLIS, amount: g(50), review: true },
        ],
      },
      {
        name: "Ceia",
        time: "21:00",
        items: [
          { food: LEITE, amount: g(200) },
          { food: AVEIA, amount: { measure: "colher de sopa cheia", count: 2 }, review: true },
        ],
        // "Escolha uma opção": a principal é leite com aveia; as outras trocam a ceia inteira.
        options: [
          { name: "Iogurte natural com fruta", items: [{ food: IOGURTE, amount: g(170), review: true }, { food: BANANA, amount: un(1), review: true }] },
          { name: "Sanduíche de queijo", items: [{ food: PAO_FRANCES, amount: un(1) }, { food: QUEIJO, amount: fatias(1), review: true }] },
          { name: "Vitamina de banana com leite", items: [{ food: LEITE, amount: g(200) }, { food: BANANA, amount: un(1) }] },
          { name: "Pão com ovos", items: [{ food: PAO_FRANCES, amount: un(1) }, { food: OVO, amount: un(2), review: true }] },
        ],
      },
    ],
  },
  // Versão de férias (13/12/2026): mesmos objetivos, horários livres e treino à tarde. Pratos que a tabela não tem
  // (panqueca de banana e aveia, purê, escondidinho, ovo mexido) entram pelos ingredientes e ficam "a conferir".
  {
    id: "hipertrofia-ferias",
    name: "Dieta de férias — Hipertrofia",
    source: "Versão de férias enviada por você em 13/12/2026",
    meals: [
      {
        name: "Café da manhã",
        time: "08:00",
        items: [
          { food: PAO_FRANCES, amount: un(1), alternatives: [{ items: [{ food: PAO_INTEGRAL, amount: fatias(2) }] }] },
          // "Ovos mexidos": a tabela não tem mexido.
          { food: OVO, amount: un(2), review: true, alternatives: [eq(OMELETE)] },
          { food: LEITE, amount: g(200), alternatives: [{ name: "Vitamina de frutas com leite", items: [{ food: LEITE, amount: g(200) }, { food: BANANA, amount: un(1) }] }] },
          { food: MAMAO, amount: g(100), review: true },
        ],
        options: [
          {
            name: "Panqueca de banana e aveia",
            items: [
              { food: BANANA, amount: un(1), review: true },
              { food: OVO, amount: un(2), review: true },
              { food: AVEIA, amount: { measure: "colher de sopa cheia", count: 2 }, review: true },
            ],
          },
        ],
      },
      {
        name: "Lanche da manhã",
        time: "10:30",
        items: [
          // "1 unidade" de iogurte: o pote não tem peso na tabela.
          { food: IOGURTE, amount: g(170), review: true },
          { food: AVEIA, amount: { measure: "colher de sopa cheia", count: 2 }, review: true },
          { food: BANANA, amount: un(1) },
        ],
        options: [
          { name: "Pão com queijo", items: [{ food: PAO_FRANCES, amount: un(1) }, { food: QUEIJO, amount: fatias(1), review: true }] },
          { name: "Sanduíche de frango desfiado", items: [{ food: PAO_FRANCES, amount: un(1) }, { food: FRANGO_DESFIADO, amount: g(50), review: true }] },
          { name: "Leite com fruta", items: [{ food: LEITE, amount: g(200) }, { food: BANANA, amount: un(1), review: true }] },
          { name: "Pão com ovos", items: [{ food: PAO_FRANCES, amount: un(1) }, { food: OVO, amount: un(2), review: true }] },
        ],
      },
      {
        name: "Almoço",
        time: "12:30",
        items: [
          { food: ARROZ, amount: { measure: "escumadeira cheia", count: 1 }, review: true, alternatives: [eq(MACARRAO), eq(BATATA), eq(BATATA_DOCE), eq(MANDIOCA)] },
          { food: FEIJAO, amount: { measure: "concha cheia", count: 1 }, review: true },
          { food: FRANGO_GRELHADO, amount: g(100), review: true, alternatives: [eq(CARNE_BOVINA), eq(LOMBO), eq(OVO)] },
          { food: CENOURA, amount: g(50), review: true },
          { food: BROCOLIS, amount: g(50), review: true },
        ],
      },
      {
        name: "Pré-treino",
        time: "14:30",
        items: [
          { food: PAO_FRANCES, amount: un(1) },
          { food: FRANGO_DESFIADO, amount: g(50), review: true },
          { food: BANANA, amount: un(1) },
        ],
        options: [
          { name: "Pão integral com ovos", items: [{ food: PAO_INTEGRAL, amount: fatias(2) }, { food: OVO, amount: un(2), review: true }] },
          {
            name: "Panqueca de banana e aveia",
            items: [
              { food: BANANA, amount: un(1), review: true },
              { food: OVO, amount: un(2), review: true },
              { food: AVEIA, amount: { measure: "colher de sopa cheia", count: 2 }, review: true },
            ],
          },
          { name: "Sanduíche de carne desfiada", items: [{ food: PAO_FRANCES, amount: un(1) }, { food: CARNE_DESFIADA, amount: g(50), review: true }] },
          {
            name: "Iogurte com fruta e aveia",
            items: [
              { food: IOGURTE, amount: g(170), review: true },
              { food: BANANA, amount: un(1), review: true },
              { food: AVEIA, amount: { measure: "colher de sopa cheia", count: 2 }, review: true },
            ],
          },
        ],
      },
      {
        name: "Jantar / pós-treino",
        time: "17:30",
        items: [
          { food: ARROZ, amount: { measure: "escumadeira cheia", count: 1 }, review: true },
          { food: FEIJAO, amount: { measure: "concha cheia", count: 1 }, review: true },
          { food: CARNE_MOIDA, amount: g(100), review: true },
          { food: BROCOLIS, amount: g(50), review: true },
          { food: CENOURA, amount: g(50), review: true },
        ],
        options: [
          // Purê pela batata cozida (a tabela não tem purê de batata).
          { name: "Frango com purê de batata", items: [{ food: FRANGO_GRELHADO, amount: g(100), review: true }, { food: BATATA, amount: g(150), review: true }] },
          { name: "Macarrão com carne moída", items: [{ food: MACARRAO, amount: g(110), review: true }, { food: CARNE_MOIDA, amount: g(100), review: true }] },
          { name: "Arroz com lombo suíno", items: [{ food: ARROZ, amount: { measure: "escumadeira cheia", count: 1 }, review: true }, { food: LOMBO, amount: g(100), review: true }] },
          { name: "Escondidinho de frango com mandioca", items: [{ food: FRANGO_DESFIADO, amount: g(100), review: true }, { food: MANDIOCA, amount: g(150), review: true }] },
        ],
      },
      {
        name: "Ceia",
        time: "21:00",
        items: [
          { food: LEITE, amount: g(200) },
          { food: AVEIA, amount: { measure: "colher de sopa cheia", count: 2 }, review: true },
        ],
        options: [
          { name: "Iogurte com frutas", items: [{ food: IOGURTE, amount: g(170), review: true }, { food: BANANA, amount: un(1), review: true }] },
          { name: "Vitamina de banana", items: [{ food: LEITE, amount: g(200) }, { food: BANANA, amount: un(1) }] },
          { name: "Pão com queijo", items: [{ food: PAO_FRANCES, amount: un(1) }, { food: QUEIJO, amount: fatias(1), review: true }] },
          { name: "Ovos mexidos com pão", items: [{ food: OVO, amount: un(2), review: true }, { food: PAO_FRANCES, amount: un(1) }] },
        ],
      },
    ],
  },
  // Rotina de hipertrofia nas férias com academia às 14h (15/12/2026). Sem lanche da manhã; ceia opcional.
  // "Escolher uma opção": a primeira da lista é a refeição e as outras viram opções da refeição inteira.
  {
    id: "em-busca-do-shape",
    name: "Dieta em busca do shape",
    source: "Rotina de férias enviada por você em 15/12/2026",
    meals: [
      {
        name: "Café da manhã",
        time: "07:30",
        items: [
          // 50 g de pão francês = 1 unidade média.
          { food: PAO_FRANCES, amount: un(1), alternatives: [{ items: [{ food: PAO_INTEGRAL, amount: fatias(2) }] }, eq(TAPIOCA), eq(CUSCUZ)] },
          { food: OVO, amount: un(2), alternatives: [eq(FRANGO_DESFIADO), eq(QUEIJO), eq(LEITE)] },
          // 238 ml de café com leite: a tabela não tem a mistura; metade leite, metade café, a conferir.
          {
            food: LEITE,
            amount: g(119),
            review: true,
            alternatives: [
              { name: "Leite puro", items: [{ food: LEITE, amount: g(238) }] },
              { name: "Vitamina de banana", items: [{ food: LEITE, amount: g(238) }, { food: BANANA, amount: un(1) }] },
            ],
          },
          { food: CAFE, amount: g(119), review: true },
          // Banana opcional.
          { food: BANANA, amount: un(1), review: true, alternatives: [eq(MORANGO)] },
        ],
      },
      {
        name: "Almoço",
        time: "12:00",
        items: [
          {
            food: ARROZ,
            amount: { measure: "escumadeira cheia", count: 1 },
            review: true,
            // Purê pela batata cozida (a tabela não tem purê de batata).
            alternatives: [eq(MACARRAO), eq(BATATA), eq(MANDIOCA), { name: "Purê de batata", items: [{ food: BATATA, amount: "equivalente" }] }],
          },
          { food: FEIJAO, amount: { measure: "concha cheia", count: 1 }, review: true, alternatives: [eq(LENTILHA), eq(ERVILHA)] },
          { food: FRANGO_GRELHADO, amount: g(100), review: true, alternatives: [eq(CARNE_BOVINA), eq(LOMBO), eq(OVO)] },
        ],
      },
      {
        name: "Pré-treino",
        time: "13:00",
        items: [
          { food: PAO_FRANCES, amount: un(1), review: true },
          { food: FRANGO_DESFIADO, amount: g(50), review: true },
        ],
        options: [
          { name: "Pão com ovos", items: [{ food: PAO_FRANCES, amount: un(1), review: true }, { food: OVO, amount: un(2), review: true }] },
          { name: "Banana com aveia", items: [{ food: BANANA, amount: un(1), review: true }, { food: AVEIA, amount: { measure: "colher de sopa cheia", count: 2 }, review: true }] },
          { name: "Vitamina de banana com leite", items: [{ food: LEITE, amount: g(200), review: true }, { food: BANANA, amount: un(1), review: true }] },
          { name: "Tapioca com ovos", items: [{ food: TAPIOCA, amount: un(1), review: true }, { food: OVO, amount: un(2), review: true }] },
          { name: "Pão com queijo", items: [{ food: PAO_FRANCES, amount: un(1), review: true }, { food: QUEIJO, amount: fatias(1), review: true }] },
        ],
      },
      {
        name: "Pós-treino",
        time: "16:00",
        items: [
          { food: LEITE, amount: g(200), review: true },
          { food: BANANA, amount: un(1), review: true },
          { food: AVEIA, amount: { measure: "colher de sopa cheia", count: 2 }, review: true },
        ],
        options: [
          {
            name: "Vitamina de morango com leite e aveia",
            items: [
              { food: LEITE, amount: g(200), review: true },
              { food: MORANGO, amount: g(100), review: true },
              { food: AVEIA, amount: { measure: "colher de sopa cheia", count: 2 }, review: true },
            ],
          },
          { name: "Pão com frango desfiado", items: [{ food: PAO_FRANCES, amount: un(1), review: true }, { food: FRANGO_DESFIADO, amount: g(50), review: true }] },
          { name: "Pão com ovos", items: [{ food: PAO_FRANCES, amount: un(1), review: true }, { food: OVO, amount: un(2), review: true }] },
          { name: "Sanduíche de carne", items: [{ food: PAO_FRANCES, amount: un(1), review: true }, { food: CARNE_DESFIADA, amount: g(50), review: true }] },
          // O texto não diz o recheio do sanduíche: queijo, a conferir.
          {
            name: "Leite com banana e um sanduíche",
            items: [
              { food: LEITE, amount: g(200), review: true },
              { food: BANANA, amount: un(1), review: true },
              { food: PAO_FRANCES, amount: un(1), review: true },
              { food: QUEIJO, amount: fatias(1), review: true },
            ],
          },
        ],
      },
      {
        name: "Jantar",
        time: "20:00",
        items: [
          { food: ARROZ, amount: { measure: "escumadeira cheia", count: 1 }, review: true, alternatives: [eq(MACARRAO), eq(BATATA), eq(MANDIOCA)] },
          { food: FEIJAO, amount: { measure: "concha cheia", count: 1 }, review: true, alternatives: [eq(LENTILHA), eq(ERVILHA)] },
          { food: FRANGO_GRELHADO, amount: g(100), review: true, alternatives: [eq(CARNE_BOVINA), eq(CARNE_MOIDA), eq(OVO), eq(LOMBO)] },
        ],
      },
      {
        name: "Ceia (opcional)",
        time: "21:30",
        items: [{ food: LEITE, amount: g(200), review: true }],
        options: [
          { name: "Vitamina de banana", items: [{ food: LEITE, amount: g(200), review: true }, { food: BANANA, amount: un(1), review: true }] },
          { name: "Iogurte com morango", items: [{ food: IOGURTE, amount: g(170), review: true }, { food: MORANGO, amount: g(100), review: true }] },
          { name: "Pão com queijo", items: [{ food: PAO_FRANCES, amount: un(1), review: true }, { food: QUEIJO, amount: fatias(1), review: true }] },
          { name: "Ovos mexidos com pão", items: [{ food: OVO, amount: un(2), review: true }, { food: PAO_FRANCES, amount: un(1), review: true }] },
        ],
      },
    ],
  },
  // "2027" (26/12/2026): quatro refeições, no começo de cada faixa de horário do texto, com as porções que ele mandou no
  // mesmo dia. As alternativas de cada refeição são opções da refeição inteira; o banco de substituições vira troca de
  // alimento, com a quantidade dele. Nas faixas ("110 a 120 g"), o meio. "Queijo" sem dizer qual é mussarela. A tabela
  // não tem purê (batata cozida) nem batata assada (sauté, a mais próxima). Suplementos não entram.
  {
    id: "2027",
    name: "2027",
    source: "Planejamento enviado por você em 26/12/2026",
    meals: [
      {
        name: "Café da manhã",
        time: "06:30",
        items: [
          { food: PAO_FRANCES, amount: un(1), alternatives: TROCAS_PAO },
          { food: OVO, amount: un(2), alternatives: [alt(q(FRANGO_DESFIADO, g(45))), alt(q(MUSSARELA, fatias(2))), alt(q(QUEIJO_PRATO, g(40))), alt(q(QUEIJO, g(50)))] },
          q(LEITE, g(200)),
          { food: BANANA_PRATA, amount: g(100), alternatives: TROCAS_FRUTA },
        ],
        options: [
          { name: "Pão com frango desfiado e leite", items: [q(PAO_FRANCES, un(1)), q(FRANGO_DESFIADO, g(45)), q(LEITE, g(200)), q(BANANA_PRATA, g(100))] },
          { name: "Aveia com banana e leite + ovos", items: [q(AVEIA, g(40)), q(BANANA_PRATA, g(100)), q(LEITE, g(200)), q(OVO, un(2))] },
          { name: "Pão com queijo e ovos", items: [q(PAO_FRANCES, un(1)), { food: MUSSARELA, amount: fatias(2), alternatives: [alt(q(QUEIJO_PRATO, g(40))), alt(q(QUEIJO, g(50)))] }, q(OVO, un(1)), q(LEITE, g(200))] },
          { name: "Tapioca com queijo e ovos", items: [q(TAPIOCA, un(1)), { food: MUSSARELA, amount: fatias(2), alternatives: [alt(q(QUEIJO_PRATO, g(40)))] }, q(OVO, un(1)), q(LEITE, g(200))] },
        ],
      },
      {
        name: "Almoço",
        time: "11:30",
        items: [
          { food: ARROZ, amount: g(220), alternatives: TROCAS_ARROZ },
          q(FEIJAO, g(120)),
          { food: FRANGO_GRELHADO, amount: g(110), alternatives: [alt(q(CARNE_BOVINA, g(110))), ...TROCAS_CARNE] },
          q(AZEITE, g(5)),
        ],
        options: [
          { name: "Arroz, feijão e carne bovina", items: [q(ARROZ, g(220)), q(FEIJAO, g(120)), q(CARNE_BOVINA, g(110)), q(AZEITE, g(5))] },
          { name: "Arroz, feijão e carne moída", items: [q(ARROZ, g(220)), q(FEIJAO, g(120)), q(CARNE_MOIDA, g(115)), q(AZEITE, g(5))] },
          { name: "Aipim com carne bovina", items: [q(MANDIOCA, g(200)), q(CARNE_BOVINA, g(110)), q(FEIJAO, g(120)), q(AZEITE, g(5))] },
          { name: "Purê de batata com frango", items: [BATATA_OU_ASSADA, q(FRANGO_GRELHADO, g(110)), q(AZEITE, g(5))] },
          { name: "Arroz, feijão e omelete", items: [q(ARROZ, g(220)), q(FEIJAO, g(120)), q(OVO, un(3)), q(MUSSARELA, g(30))] },
          { name: "Macarrão com carne moída", items: [q(MACARRAO, g(205)), q(CARNE_MOIDA, g(120)), q(AZEITE, g(5))] },
        ],
      },
      {
        name: "Pós-treino",
        time: "15:30",
        items: [
          { food: PAO_FRANCES, amount: un(1), alternatives: TROCAS_PAO },
          { food: FRANGO_DESFIADO, amount: g(70), alternatives: [alt(q(OVO, un(3))), alt(q(CARNE_MOIDA, g(75))), { name: "2 ovos com queijo", items: [q(OVO, un(2)), q(MUSSARELA, fatias(1))] }] },
          q(LEITE, g(200)),
          { food: BANANA_PRATA, amount: g(100), alternatives: TROCAS_FRUTA },
        ],
        options: [
          { name: "Pão com ovos e leite", items: [q(PAO_FRANCES, un(1)), q(OVO, un(3)), q(LEITE, g(200)), q(BANANA_PRATA, g(100))] },
          { name: "Sanduíche de carne moída", items: [q(PAO_FRANCES, un(1)), q(CARNE_MOIDA, g(75)), q(LEITE, g(200)), q(BANANA_PRATA, g(100))] },
          // "2 a 3 ovos ou 50 a 70 g de frango desfiado": 2 ovos, e o resto nas trocas.
          { name: "Vitamina de banana, aveia e leite + ovos", items: [q(LEITE, g(200)), q(BANANA_PRATA, g(100)), q(AVEIA, g(40)), { food: OVO, amount: un(2), alternatives: [{ name: "3 ovos", items: [q(OVO, un(3))] }, alt(q(FRANGO_DESFIADO, g(60)))] }] },
          { name: "Pão com queijo e ovos + morangos", items: [q(PAO_FRANCES, un(1)), q(OVO, un(2)), q(MUSSARELA, fatias(1)), q(LEITE, g(200)), { food: MORANGO, amount: g(300), alternatives: [MORANGO_MENOR] }] },
        ],
      },
      {
        name: "Jantar",
        time: "19:30",
        items: [
          { food: ARROZ, amount: g(220), alternatives: TROCAS_ARROZ },
          q(FEIJAO, g(120)),
          { food: CARNE_BOVINA, amount: g(110), alternatives: [alt(q(FRANGO_GRELHADO, g(110))), ...TROCAS_CARNE] },
          q(AZEITE, g(5)),
        ],
        options: [
          { name: "Macarrão com carne moída", items: [q(MACARRAO, g(205)), q(CARNE_MOIDA, g(120)), q(AZEITE, g(5))] },
          { name: "Batata com frango", items: [BATATA_OU_ASSADA, q(FRANGO_GRELHADO, g(110)), q(AZEITE, g(5))] },
          { name: "Aipim com carne", items: [q(MANDIOCA, g(200)), q(CARNE_BOVINA, g(110)), q(AZEITE, g(5))] },
          { name: "Arroz, feijão e omelete", items: [q(ARROZ, g(220)), q(FEIJAO, g(120)), q(OVO, un(3)), q(MUSSARELA, g(30))] },
          { name: "Arroz com frango desfiado e queijo", items: [q(ARROZ, g(220)), q(FRANGO_DESFIADO, g(85)), q(MUSSARELA, g(25)), q(AZEITE, g(5))] },
        ],
      },
    ],
  },
];

export class TemplateFoodError extends Error {}

function resolve(entries: ReadonlyMap<string, FoodEntry>, f: TemplateFood): { entry: FoodEntry; amount: number; portion: ItemPortion | null } {
  const entry = entries.get(f.food);
  if (!entry) throw new TemplateFoodError(`Alimento ${f.food} não encontrado no catálogo.`);
  if (f.amount === "equivalente") throw new TemplateFoodError(`"equivalente" só vale em trocas (${f.food}).`);
  if ("grams" in f.amount) return { entry, amount: f.amount.grams, portion: null };
  const { measure, count } = f.amount;
  const portion = entry.portions.find((p) => p.label === measure);
  if (!portion) throw new TemplateFoodError(`Medida "${measure}" não existe para ${entry.name}.`);
  return { entry, amount: portion.amount * count, portion: { label: portion.label, amount: portion.amount, count } };
}

function buildItem(entries: ReadonlyMap<string, FoodEntry>, t: TemplateItem, newId: () => string): PlanItem {
  const main = resolve(entries, t);
  const kcal = itemValues(snapshotOf(main.entry, main.amount, main.portion)).kcal;
  const alternatives = (t.alternatives ?? []).map<PlanAlternative>((alt) => ({
    id: newId(),
    name: alt.name ?? null,
    items: alt.items.map<PlanAltItem>((a) => {
      if (a.amount === "equivalente") {
        if (alt.items.length !== 1) throw new TemplateFoodError("Troca equivalente tem um alimento só.");
        const entry = entries.get(a.food);
        if (!entry) throw new TemplateFoodError(`Alimento ${a.food} não encontrado no catálogo.`);
        return { foodId: a.food, ...equivalentQuantity(kcal, entry) };
      }
      const r = resolve(entries, a);
      return { foodId: a.food, amount: r.amount, portion: r.portion };
    }),
  }));
  return { id: newId(), foodId: t.food, amount: main.amount, portion: main.portion, review: t.review === true, alternatives };
}

/** Monta a dieta e as refeições de um modelo, com ids novos. O nome ganha "(cópia)" se já existir. */
export function buildDietFromTemplate(
  template: DietTemplate,
  entries: ReadonlyMap<string, FoodEntry>,
  diets: readonly Diet[],
  newId: () => string,
  now: Date,
): { diet: Diet; meals: PlanMeal[] } {
  const taken = diets.some((d) => d.name.toLocaleLowerCase("pt-BR") === template.name.toLocaleLowerCase("pt-BR"));
  const diet = createDiet(taken ? copyName(template.name, diets) : template.name.slice(0, DIET_NAME_MAX), newId(), now);
  const at = now.toISOString();
  const meals = template.meals.map<PlanMeal>((m, i) => ({
    id: newId(),
    dietId: diet.id,
    name: m.name,
    time: m.time,
    weekdays: [...ALL_WEEKDAYS],
    items: m.items.map((t) => buildItem(entries, t, newId)),
    options: (m.options ?? []).map<PlanMealOption>((o) => ({ id: newId(), name: o.name, items: o.items.map((t) => buildItem(entries, t, newId)) })),
    // Mantém a ordem do texto mesmo com horários iguais.
    createdAt: new Date(now.getTime() + i).toISOString(),
    updatedAt: at,
  }));
  return { diet, meals };
}

/** O modelo já está nas dietas (pelo nome)? Então o cartão some. */
export function isDietTemplateInstalled(diets: readonly Diet[], template: DietTemplate): boolean {
  return diets.some((d) => d.name.toLocaleLowerCase("pt-BR") === template.name.toLocaleLowerCase("pt-BR"));
}

/** A refeição que veio do modelo: com nomes repetidos, a mais antiga. */
const mealOfTemplate = (meals: readonly PlanMeal[], name: string): PlanMeal | undefined =>
  meals.filter((m) => m.name === name).sort((a, b) => a.createdAt.localeCompare(b.createdAt))[0];

/**
 * A dieta deste modelo gravada quando o texto dele ainda não trazia as quantidades: o modelo não tem mais nada a conferir
 * e as refeições dela ainda têm. Olha o conteúdo, e não a data, porque o app antigo pode seguir aberto depois de publicado.
 */
export function outdatedDiet(diets: readonly Diet[], plan: readonly PlanMeal[], template: DietTemplate): Diet | null {
  if (template.meals.some((m) => [m.items, ...(m.options ?? []).map((o) => o.items)].flat().some((i) => i.review))) return null;
  const pending = (d: Diet) => {
    const meals = plan.filter((m) => m.dietId === d.id);
    return template.meals.some((t) => {
      const m = mealOfTemplate(meals, t.name);
      return m !== undefined && [m.items, ...m.options.map((o) => o.items)].flat().some((i) => i.review);
    });
  };
  return diets.find((d) => isDietTemplateInstalled([d], template) && pending(d)) ?? null;
}

/** Os alimentos novos nos lugares dos antigos: o mesmo alimento fica com o id dele; os demais, com o da posição, se livre. */
function keepPlaces(next: readonly PlanItem[], old: readonly PlanItem[]): PlanItem[] {
  const free = new Set(old.map((i) => i.id));
  const take = (id: string | undefined) => (id !== undefined && free.delete(id) ? id : null);
  const same = next.map((i) => take(old.find((o) => o.foodId === i.foodId && free.has(o.id))?.id));
  return next.map((i, n) => ({ ...i, id: same[n] ?? take(old[n]?.id) ?? i.id }));
}

/**
 * Atualiza a dieta no lugar: cada refeição do modelo recebe os alimentos, as trocas e as opções novas e fica com o mesmo
 * id, horário e dias, para o que já foi marcado hoje continuar valendo. Refeição criada, renomeada ou excluída por ele
 * fica como está; com nomes repetidos, só a mais antiga (a do modelo) muda. Devolve só as refeições que mudam.
 */
export function updateDietFromTemplate(
  template: DietTemplate,
  entries: ReadonlyMap<string, FoodEntry>,
  diet: Diet,
  meals: readonly PlanMeal[],
  newId: () => string,
  now: Date,
): { diet: Diet; meals: PlanMeal[] } {
  const updatedAt = now.toISOString();
  const updated = buildDietFromTemplate(template, entries, [], newId, now).meals.flatMap<PlanMeal>((t) => {
    const mine = mealOfTemplate(meals, t.name);
    if (!mine) return [];
    const options = t.options.map((o) => {
      const old = mine.options.find((x) => x.name === o.name);
      return old ? { ...o, id: old.id, items: keepPlaces(o.items, old.items) } : o;
    });
    return [{ ...mine, items: keepPlaces(t.items, mine.items), options, updatedAt }];
  });
  return { diet: { ...diet, updatedAt }, meals: updated };
}
