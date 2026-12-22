// A lista configurada das missões secundárias e quem as oferece. Para criar, tirar ou mudar uma missão (texto, prazo,
// nível, recompensa), basta editar aqui: nada mais no jogo depende do conteúdo.
//
// Cada missão dá XP a um atributo só (regra da Etapa 1). Os esforços físicos são leves e sempre no ritmo da pessoa.
import type { Mission, Npc, NpcId } from "./missoes.ts";

/** O nível em que os moradores começam a procurar o herói. */
export const MISSIONS_FROM_LEVEL = 2;

export const NPCS: Record<NpcId, Npc> = {
  mago: { id: "mago", name: "Mago" },
  cavaleiro: { id: "cavaleiro", name: "Cavaleiro" },
  ferreiro: { id: "ferreiro", name: "Ferreiro" },
  guerreira: { id: "guerreira", name: "Guerreira" },
  estudioso: { id: "estudioso", name: "Estudioso" },
  camponesa: { id: "camponesa", name: "Camponesa" },
  arqueiro: { id: "arqueiro", name: "Arqueiro" },
  ancia: { id: "ancia", name: "Anciã" },
  viajante: { id: "viajante", name: "Viajante" },
  criada: { id: "criada", name: "Criada" },
};

const SIMPLES = { xp: 10, coins: 0 } as const;
const COM_MOEDA = { xp: 15, coins: 1 } as const;
const base = { minLevel: MISSIONS_FROM_LEVEL, days: 1, repeatAfterDays: 7 } as const;
const PACE = "No seu ritmo, adaptando se precisar. Pare se sentir dor.";

export const MISSIONS: readonly Mission[] = [
  {
    ...base,
    id: "agua",
    npc: "camponesa",
    title: "Um copo de água",
    objective: "Beber um copo de água.",
    attribute: "vitalidade",
    reward: SIMPLES,
    repeatAfterDays: 3,
    similar: ["água", "hidrat"],
    lines: {
      offer: ["Oi! Acabei de voltar da fonte da vila.", "Com a correria, até herói esquece de beber água. Que tal um copo agora?"],
      accepted: "Combinado! Depois volta e me conta.",
      declined: "Tudo bem! A fonte continua ali se der sede.",
      done: "Isso! Cuidar de si também é coisa de herói.",
    },
  },
  {
    ...base,
    id: "flexoes",
    npc: "cavaleiro",
    title: "Desafio das flexões",
    objective: "Fazer 10 flexões.",
    note: `${PACE} Com os joelhos apoiados também vale.`,
    attribute: "forca",
    reward: COM_MOEDA,
    similar: ["flexão", "flexões"],
    lines: {
      offer: ["Olá, aventureiro! Preciso de alguém disposto a testar a própria força.", "São só 10 flexões, com calma e bem feitas. Topa?"],
      accepted: "Assim que se fala! Estarei aqui esperando.",
      declined: "Entendo. Saber a hora de descansar também é força.",
      done: "Muito bem! Braços firmes, palavra firme.",
    },
  },
  {
    ...base,
    id: "mesa",
    npc: "ferreiro",
    title: "Bancada em ordem",
    objective: "Organizar a sua mesa.",
    attribute: "disciplina",
    reward: SIMPLES,
    similar: ["mesa", "bancada", "escrivaninha"],
    lines: {
      offer: ["Bancada bagunçada não faz boa espada.", "Dá uma organizada na sua mesa. Dez minutinhos resolvem."],
      accepted: "Bom. Cada coisa no seu lugar.",
      declined: "Certo. O martelo não foge.",
      done: "Agora sim. Dá gosto trabalhar num lugar desses.",
    },
  },
  {
    ...base,
    id: "leitura",
    npc: "estudioso",
    title: "Algumas páginas",
    objective: "Ler 5 páginas de um livro.",
    attribute: "sabedoria",
    reward: COM_MOEDA,
    similar: ["ler", "leitura", "livro"],
    lines: {
      offer: ["Ah, você! Estava justamente procurando um leitor.", "Escolha o livro que quiser e leia 5 páginas. Eu cuido da recompensa."],
      accepted: "Excelente escolha. Boa leitura!",
      declined: "Sem problema. Os livros sabem esperar.",
      done: "Cinco páginas hoje, uma história inteira amanhã.",
    },
  },
  {
    ...base,
    id: "estudo",
    npc: "mago",
    title: "Quinze minutos de estudo",
    objective: "Estudar algo por 15 minutos.",
    attribute: "inteligencia",
    reward: COM_MOEDA,
    similar: ["estud", "aula", "curso"],
    lines: {
      offer: ["Hum… sinto uma mente curiosa por perto.", "Reserve 15 minutos e estude algo que lhe interesse. Até a magia começa assim."],
      accepted: "Ótimo. Que o silêncio lhe faça companhia.",
      declined: "Há dias para aprender e dias para pensar.",
      done: "Vejo que o seu brilho aumentou. Continue assim.",
    },
  },
  {
    ...base,
    id: "mensagem",
    npc: "ancia",
    title: "Uma boa lembrança",
    objective: "Mandar mensagem ou ligar para alguém querido.",
    attribute: "social",
    reward: SIMPLES,
    days: 2,
    similar: ["ligar", "mensagem", "visitar"],
    lines: {
      offer: ["Meu bem, tem um minutinho para uma velha amiga da vila?", "Fale hoje com alguém de quem você gosta. Uma palavra alegra o dia de qualquer um."],
      accepted: "Que bom. Mande um abraço meu também.",
      declined: "Está tudo bem, querido. Fica para outro dia.",
      done: "Ah, que alegria! Quem cuida dos seus nunca anda só.",
    },
  },
  {
    ...base,
    id: "caminhada",
    npc: "viajante",
    title: "Dez minutos de estrada",
    objective: "Caminhar por 10 minutos.",
    note: PACE,
    attribute: "forca",
    reward: COM_MOEDA,
    similar: ["caminha", "corrida", "correr"],
    lines: {
      offer: ["Ufa! Acabei de chegar, e a estrada está linda.", "Caminhe uns 10 minutos também. Nem precisa de mochila!"],
      accepted: "Boa caminhada! Repare no caminho.",
      declined: "Tranquilo. A estrada vai estar no mesmo lugar.",
      done: "Viu só? Toda jornada começa assim.",
    },
  },
  {
    ...base,
    id: "guardar",
    npc: "criada",
    title: "Cinco coisas no lugar",
    objective: "Guardar 5 coisas que estão fora do lugar.",
    attribute: "disciplina",
    reward: SIMPLES,
    similar: ["arrumar", "guardar", "faxina", "limpar"],
    lines: {
      offer: ["Com licença! Uma casa em ordem se faz aos pouquinhos.", "Escolha 5 coisas fora do lugar e guarde cada uma. Só cinco!"],
      accepted: "Perfeito. Vou anotar aqui.",
      declined: "Como preferir. Fica para outro dia.",
      done: "Cinco de cinco! A casa agradece.",
    },
  },
  {
    ...base,
    id: "alongamento",
    npc: "arqueiro",
    title: "Corda e corpo",
    objective: "Alongar o corpo por 5 minutos.",
    note: PACE,
    attribute: "vitalidade",
    reward: SIMPLES,
    similar: ["along", "mobilidade"],
    lines: {
      offer: ["Shh… um arco duro demais quebra.", "O corpo é igual. Alongue com calma por 5 minutos."],
      accepted: "Certo. Respire fundo e sem pressa.",
      declined: "Entendido. Volto quando o vento mudar.",
      done: "Mais leve, não é? Mira boa começa aí.",
    },
  },
  {
    ...base,
    id: "agachamentos",
    npc: "guerreira",
    title: "Base firme",
    objective: "Fazer 15 agachamentos sem peso.",
    note: PACE,
    attribute: "forca",
    reward: COM_MOEDA,
    minLevel: 5,
    similar: ["agachamento"],
    lines: {
      offer: ["Então é você quem anda subindo de nível por aqui.", "Quero ver essa base. Faça 15 agachamentos, sem pressa."],
      accepted: "Gostei da atitude.",
      declined: "Sem drama. Guerreiro também escolhe as suas batalhas.",
      done: "Firme como uma muralha. Respeito.",
    },
  },
];

export const missionById = (id: string): Mission | undefined => MISSIONS.find((m) => m.id === id);
