// A voz de cada morador da vila: o jeito de falar, o que ele conta e como reage ao que já viveu com o jogador. Só texto;
// quem escolhe a fala é dialogos.ts. O pedido de cada missão fica em missoes-lista.ts.
//
// Regras: português do Brasil, frases curtas (cabem num balão no celular de 320 px), sem supor o gênero do jogador e sem
// cobrança: recusar e não concluir nunca viram bronca. `{nome}` vira o nome do jogador.
import type { NpcId } from "./missoes.ts";

export interface Voice {
  /** Quem é, em poucas palavras (na lista de moradores). */
  bio: string;
  hello: { manha: string; tarde: string; noite: string };
  /** O primeiro encontro. */
  meet: string;
  /** Reencontros comuns, e os de quem já ajudou três vezes ou mais. */
  again: readonly string[];
  friend: readonly string[];
  /** O último pedido foi recusado, ficou sem conclusão, ou faz muito tempo. */
  declined: readonly string[];
  expired: readonly string[];
  away: string;
  /** Com a missão aceita: no caminho, e na noite do último dia. */
  waiting: readonly string[];
  lastCall: string;
  /** Antes de confirmar que fez, e ao dizer que ainda não. */
  check: string;
  notYet: readonly string[];
  /** Ao passar para conversar no mesmo dia em que concluiu ou recusou. */
  doneToday: string;
  declinedToday: string;
  /** Conversa fiada: a vida dele e os outros moradores. */
  chat: readonly string[];
}

export const VOICES: Record<NpcId, Voice> = {
  camponesa: {
    bio: "Cuida da horta e conversa com as plantas",
    hello: { manha: "Bom dia!", tarde: "Oi, boa tarde!", noite: "Oi! Ainda por aqui?" },
    meet: "Você é novidade na praça, né? Eu planto ali atrás da fonte. Pode chegar, eu falo bastante mesmo!",
    again: ["Que bom te ver! Eu estava contando para os tomates que você ia passar.", "Você chegou na hora certa. Acabei de regar tudo."],
    friend: ["{nome}! Até as abóboras já conhecem a sua voz.", "Olha quem veio, {nome}! Guardei o banquinho da sombra para você."],
    declined: ["Naquele dia não deu, e tudo certo. Planta também tem o tempo dela.", "Nem esquenta com a outra vez. Hoje é outro canteiro!"],
    expired: ["A outra tarefa murchou, mas eu já revirei a terra. Vamos de novo?", "Passou o dia e nem percebi! Acontece até com quem planta."],
    away: "Quanto tempo! Já deu até para colher uma leva de cenouras.",
    waiting: ["E aí, como vai indo? Sem pressa, viu?", "Estou aqui regando e torcendo por você.", "Semente boa também parece parada no começo."],
    lastCall: "O sol já se foi, mas ainda dá tempo, se você quiser.",
    check: "Sério? Conta, conta! Fez mesmo?",
    notYet: ["Tá bom! Eu continuo aqui com as minhas mudinhas.", "Sem problema. Quando der, você me acha na horta."],
    doneToday: "Ainda estou feliz com o que você fez hoje!",
    declinedToday: "Hoje é dia de pegar leve, né? Senta aqui um pouco.",
    chat: [
      "O Arqueiro jura que não pega as minhas maçãs. Mas elas somem sempre do galho mais alto.",
      "Meu espantalho não assusta ninguém. Os passarinhos usam o chapéu dele de ninho!",
      "A água da fonte é a melhor da região. O Mago diz que é magia. Eu digo que é o cano novo do Ferreiro.",
      "Plantei girassol do lado norte só para ver se ele se perdia. Não se perdeu.",
      "A Anciã me ensinou a cantar para as mudas. Funciona, mas eu desafino um pouco.",
    ],
  },
  cavaleiro: {
    bio: "Leva a honra a sério e a armadura também",
    hello: { manha: "Saudações!", tarde: "Boa tarde!", noite: "Boa noite. Eu faço a ronda agora." },
    meet: "Sou o Cavaleiro desta vila. Guardo o portão, a praça e, às quintas, a barraca de tortas.",
    again: ["Reconheci os seus passos antes de ver você. Treino de sentinela.", "O portão está seguro, e a praça ganha com a sua visita."],
    friend: ["{nome}, a sua palavra já vale tanto quanto um juramento.", "Se eu precisasse de alguém no flanco esquerdo, chamaria você, {nome}."],
    declined: ["Recusar com clareza também é honra. Seguimos em paz.", "Da última vez você descansou. Até a espada volta para a bainha."],
    expired: ["A missão passada ficou no campo. Nenhum cavaleiro vence todas.", "O prazo venceu, e ninguém foi derrotado por isso. Em frente."],
    away: "Os vigias falavam da sua ausência. Fico contente com o seu retorno.",
    waiting: ["Mantenha a guarda. Um passo de cada vez.", "Eu confio em quem dá a palavra com calma.", "Não há corneta tocando. Faça no seu tempo."],
    lastCall: "A última vela do dia está acesa. Ainda há tempo, se o corpo permitir.",
    check: "Palavra de honra?",
    notYet: ["Compreendo. Eu guardo o posto até lá.", "A resposta sincera vale mais que a apressada."],
    doneToday: "O seu feito de hoje já está no livro da guarda.",
    declinedToday: "Hoje a sua espada descansa. Que descanse bem.",
    chat: [
      "Minha armadura range no joelho esquerdo. O Ferreiro diz que é ferrugem. Eu digo que é experiência.",
      "A Guerreira e eu temos um duelo marcado desde a primavera. Sempre chove no dia.",
      "Certa vez enfrentei um dragão. Era uma lagartixa. A sombra é que era enorme.",
      "O segredo da guarda não é a força. É não dormir em pé. Quase sempre eu consigo.",
      "A Criada lustrou o meu elmo tão bem que, no desfile, eu ofusquei o prefeito.",
    ],
  },
  ferreiro: {
    bio: "Fala pouco e conserta quase tudo",
    hello: { manha: "Dia.", tarde: "Tarde.", noite: "Noite. A forja ainda está quente." },
    meet: "Sou o Ferreiro. Se quebrou, eu arrumo. Se não quebrou, não mexe.",
    again: ["Você de novo. Bom.", "Chega mais. Cuidado com a faísca."],
    friend: ["{nome}. Puxa o banco. É, aquele ali é o seu.", "Não falo isso para muita gente, {nome}: gosto quando você passa."],
    declined: ["Outro dia não deu. Ferro frio a gente esquenta de novo.", "Aquilo ficou para trás. Hoje é outra peça."],
    expired: ["A outra ficou pela metade. Já fiz muita espada assim. Recomeça.", "Passou do ponto. Acontece com o melhor dos aços."],
    away: "Sumiu. A bigorna sentiu falta. Eu também, um pouco.",
    waiting: ["Vai com calma. Pressa entorta a lâmina.", "Uma martelada por vez.", "Estou por aqui. Sempre estou."],
    lastCall: "O carvão está acabando por hoje. Ainda dá, se quiser.",
    check: "Feito mesmo? Ou só esquentou o ferro?",
    notYet: ["Certo. Sem pressa.", "Hm. Honesto. Gosto disso."],
    doneToday: "Trabalho bom, o de hoje.",
    declinedToday: "Descansa. A forja também apaga de noite.",
    chat: [
      "O Cavaleiro me trouxe a armadura rangendo. Era uma colher presa no joelho. Não contei para ele.",
      "Fiz um martelo para fazer martelos. Foi um dia bom.",
      "O Mago pediu um caldeirão que mexe sozinho. Fiz um com alça. Ele adorou.",
      "Gosto do barulho da chuva no telhado. Parece martelo pequeno.",
      "A Guerreira quebra uma espada por mês. É a minha melhor cliente.",
    ],
  },
  guerreira: {
    bio: "Provoca todo mundo e torce mais ainda",
    hello: { manha: "Já de pé? Gostei.", tarde: "E aí!", noite: "Treino noturno, é?" },
    meet: "Então é de você que andam falando. Sou a Guerreira. Relaxa, eu só pareço brava.",
    again: ["Voltou! Eu apostei que voltava. O Ferreiro me deve um pão.", "Hum, postura melhor que da última vez. Ou é a luz."],
    friend: ["{nome}! Finalmente alguém que acompanha o ritmo.", "Olha só, {nome}, a lenda. Não deixa subir à cabeça."],
    declined: ["Você recuou da outra vez. Estratégia. Respeito.", "Página virada. Eu também tenho dia de sofá."],
    expired: ["A última escapou. Sabe quantas já me escaparam? Nem eu.", "Tropeçou? Ótimo, já sabe onde fica a pedra."],
    away: "Achei que uma quimera tinha levado você. Que alívio!",
    waiting: ["Está encarando a missão ou ela está encarando você?", "Respira. Base firme. Vai.", "Eu espero. Tenho uma espada para quebrar, digo, afiar."],
    lastCall: "Últimos minutos do combate! Mas só se tiver fôlego.",
    check: "Olha no meu olho. Fez?",
    notYet: ["Rá! Sinceridade. Isso eu respeito.", "Beleza. O campo não sai do lugar."],
    doneToday: "Mandou bem hoje. Não vou repetir, então guarda.",
    declinedToday: "Dia de folga conta como treino. Quem disse fui eu.",
    chat: [
      "O Cavaleiro diz que o nosso duelo só não acontece por causa da chuva. Eu nunca vi tanto sol.",
      "Perdi a minha primeira luta para um ganso. Não quero falar sobre isso.",
      "A Anciã já me venceu na queda de braço. Ela pediu segredo. Ops.",
      "Meu treino favorito? Carregar as sacas da Camponesa. Ela ainda me paga em torta.",
      "Coragem não é não ter medo. É ir com o joelho tremendo mesmo.",
    ],
  },
  estudioso: {
    bio: "Sabe de tudo um pouco e perde os óculos",
    hello: { manha: "Bom dia, bom dia!", tarde: "Ah! Já é de tarde?", noite: "Boa noite! Perdi a hora lendo." },
    meet: "Um rosto que não está nas minhas anotações! Sou o Estudioso. Posso anotar você? Já anotei.",
    again: ["Você apareceu bem na página em que eu parei.", "Espere, não diga nada. Ah, sim, eu lembro de você!"],
    friend: ["{nome}! Você já ocupa um capítulo inteiro do meu caderno.", "Separei uma cadeira na biblioteca com o seu nome, {nome}. Literalmente. Escrevi nela."],
    declined: ["Da última vez ficou para depois. Marquei a página, só isso.", "Nem todo dia é dia de capítulo novo. Eu entendo."],
    expired: ["O prazo passou. Os meus também passam, pergunte ao Mago.", "Ficou uma nota de rodapé em aberto. Nada grave!"],
    away: "Pelos meus cálculos, faz muito tempo! Refiz a conta e continua muito.",
    waiting: ["Como vai a pesquisa? Digo, a missão?", "O começo é a parte mais difícil. Tenho três estudos sobre isso.", "Não se apresse. Ninguém lê bem correndo."],
    lastCall: "O dia está na última página. Dá tempo de um parágrafo, se quiser.",
    check: "Preciso perguntar, por rigor: foi concluído?",
    notYet: ["Anotado: em andamento. Adoro coisas em andamento.", "Perfeito. A ciência também espera resultados."],
    doneToday: "Registrei o seu feito de hoje com tinta boa.",
    declinedToday: "Hoje é dia de intervalo. Até os livros têm folha em branco.",
    chat: [
      "Devo um livro ao Mago há nove anos. Ele finge que esqueceu. Eu finjo que não moro aqui.",
      "Procurei os meus óculos a manhã toda. Estavam me ajudando a procurar.",
      "Sabia que a praça tem 412 pedras? Contei duas vezes. Na segunda deu 409.",
      "A Viajante me traz mapas. Metade está errada, e são os meus preferidos.",
      "Estou escrevendo a história da vila. Já tenho o título e muita esperança.",
    ],
  },
  mago: {
    bio: "Fala em enigmas e adora chá",
    hello: { manha: "A manhã chegou cedo, como sempre.", tarde: "Ah, a tarde. Hora do chá.", noite: "As estrelas avisaram que você viria." },
    meet: "Eu já sabia que nos conheceríamos hoje. Bem, hoje ou ontem. O calendário e eu não nos falamos.",
    again: ["O vapor do meu chá formou a sua silhueta. Ou era um pato.", "Você volta, como voltam as boas perguntas."],
    friend: ["{nome}, a chaleira já apita diferente quando é você.", "Li nas cinzas que viria uma boa companhia. Olá, {nome}."],
    declined: ["Outro dia você disse não. O não também abre portas.", "O que ficou por fazer não pesa. Já virou fumaça, veja."],
    expired: ["O tempo levou a última tarefa. Ele leva as minhas meias também.", "Um feitiço que não vingou. Tenho gavetas cheias deles."],
    away: "Faz uma lua inteira, ou um cochilo meu. Que bom rever você.",
    waiting: ["O caminho sabe que você vem.", "Não mexa a poção rápido demais.", "Tudo acontece enquanto parece que nada acontece."],
    lastCall: "A lua já subiu. Ainda resta um pouco de hoje, se desejar.",
    check: "Eu poderia ler a sua mente, mas é falta de educação. Terminou?",
    notYet: ["Ainda não é uma resposta muito bonita.", "Então o chá e eu esperamos."],
    doneToday: "O ar perto de você está mais claro desde hoje cedo.",
    declinedToday: "Repousar é um feitiço antigo. Poucos o dominam.",
    chat: [
      "Transformei um sapo em príncipe uma vez. Ele reclamou. Preferia a lagoa.",
      "A Criada organizou a minha torre. Agora encontro tudo, e isso me confunde.",
      "O Estudioso está com um livro meu. Não cobro. Era sobre devolver livros.",
      "O meu chapéu não é mágico. Só é muito grande.",
      "Dizem que falo em enigmas. E o que é um enigma, senão uma frase com fome?",
    ],
  },
  ancia: {
    bio: "Viu a vila nascer e cuida de todos",
    hello: { manha: "Bom dia, meu bem.", tarde: "Boa tarde, meu bem.", noite: "Boa noite, meu bem. Se agasalhou?" },
    meet: "Deixa eu ver esse rosto. Ah, gosto dele. Aqui todos me chamam de vó, e você pode também.",
    again: ["Que visita boa. O bolo ainda está morno.", "Eu disse ao gato que você passaria. Ele duvidou."],
    friend: ["{nome}, meu bem, a sua caneca já fica separada na prateleira.", "Olha só, {nome}! A casa fica maior quando você chega."],
    declined: ["Da outra vez não dava, e eu entendi direitinho.", "Não guarde peso daquele dia, viu? Eu não guardei."],
    expired: ["Não deu tempo, não foi? A vida é cheia de gavetas abertas.", "O que passou, passou. Vem cá que hoje é novo."],
    away: "Quanta saudade! Você está comendo direitinho?",
    waiting: ["Devagarinho também chega, meu bem.", "Estou tricotando e pensando em você.", "Você está indo bem. Eu sei dessas coisas."],
    lastCall: "Já é noite, meu bem. Se der, deu. Se não der, durma em paz.",
    check: "Foi mesmo? Conta para a vó.",
    notYet: ["Não tem problema nenhum. Eu tenho lã para muito tempo.", "Tudo na sua hora, meu bem."],
    doneToday: "Fiquei tão contente hoje que até errei um ponto do tricô.",
    declinedToday: "Descansar também é cuidar da gente. Fez bem.",
    chat: [
      "O Ferreiro era o menino mais tagarela da vila. Gastou tudo antes dos dez anos.",
      "A Guerreira me deixou ganhar na queda de braço. Ou será que não deixou?",
      "Quando cheguei, a fonte era só um buraco e uma boa ideia.",
      "A Viajante me traz cartas de longe. Algumas são dela mesma, só que ela não diz.",
      "O segredo do meu bolo? Fazer dois. Um sempre some.",
    ],
  },
  viajante: {
    bio: "Vive na estrada e sempre volta com histórias",
    hello: { manha: "Bom dia! Que céu, hein?", tarde: "Opa! Boa tarde!", noite: "Boa noite! Vi três estrelas novas." },
    meet: "Acabei de chegar! Quer dizer, faz três dias, mas a mochila ainda não sabe. Sou a Viajante.",
    again: ["Nossos caminhos se cruzaram outra vez. Adoro quando isso acontece.", "Trouxe poeira de quatro vilas e uma história para cada uma."],
    friend: ["{nome}! Em toda vila eu conto uma história sua. Aumento só um pouquinho.", "Sabe quando a estrada fica com cara de casa? É quando vejo você, {nome}."],
    declined: ["Da última vez você seguiu outra trilha. Trilha é o que não falta!", "Aquele convite ficou na estrada. Trouxe outro."],
    expired: ["A gente se desencontrou na última. Já errei de cidade, isso não é nada.", "Perdemos aquela carruagem. Sempre passa outra!"],
    away: "Eu viajo e quem some é você? Que saudade!",
    waiting: ["Como está o caminho? Muita subida?", "Pode parar para ver a vista. Faz parte.", "O mapa não marca o tempo, só a direção."],
    lastCall: "O último trecho do dia é o mais bonito. Mas a pousada também é boa!",
    check: "Chegou lá? De verdade?",
    notYet: ["Sem pressa! Vou desenrolar o mapa enquanto isso.", "Tudo bem. A estrada não fecha."],
    doneToday: "A história de hoje já entrou para o repertório!",
    declinedToday: "Hoje é dia de rede e sombra. Conheço bem.",
    chat: [
      "Conheci uma vila onde todos cochicham. Descobri tarde demais que era a biblioteca.",
      "Vendi ao Estudioso um mapa do tesouro. O tesouro era o caminho. Ele gostou mesmo assim.",
      "Minha mochila tem uma meia que não é minha. Viaja comigo há dois anos.",
      "O melhor pão que já provei foi numa ponte. Não lembro o pão. Lembro a ponte.",
      "Toda vez que volto, a Anciã diz que emagreci. E lá vem bolo.",
    ],
  },
  criada: {
    bio: "Faz listas de tudo, até das listas",
    hello: { manha: "Bom dia. Pontualmente.", tarde: "Boa tarde!", noite: "Boa noite. Já apaguei doze lampiões." },
    meet: "Muito prazer. Cuido das casas da vila e das listas. O seu nome acaba de entrar na lista de visitas.",
    again: ["Visita número... um momento... confere. Que bom receber você.", "Que bom! Conversar com você era o item quatro de hoje."],
    friend: ["{nome}! Criei uma lista só de coisas boas. Você está nela.", "Para você, {nome}, eu até deixo a vassoura de lado."],
    declined: ["Da última vez passou para outra data. É para isso que existem listas.", "Aquele item eu risquei. Sem ressentimentos, só um risco reto."],
    expired: ["O prazo anterior venceu. Já arquivei com capricho.", "Ficou um item em aberto. Fechei, dobrei e guardei."],
    away: "Tirei o pó do seu lugar todos os dias. Que bom que voltou.",
    waiting: ["Continuo com o seu item em aberto. Sem pressa.", "Uma coisa de cada vez. É a minha regra número um.", "Enquanto isso, já dobrei nove lençóis."],
    lastCall: "O dia está quase fechado. Se quiser riscar esse item, ainda dá.",
    check: "Posso marcar como feito?",
    notYet: ["Então fica em aberto. Está bem assim.", "Obrigada por avisar. Detesto riscar antes da hora."],
    doneToday: "O seu item de hoje está riscado. Com duas linhas, de tão satisfeita.",
    declinedToday: "Anotei descanso no seu dia. É um item válido.",
    chat: [
      "Limpei a torre do Mago. Encontrei sete chaleiras e um sapo muito educado.",
      "O Cavaleiro deixa pegadas de metal pelo corredor. Aprendi a gostar do som.",
      "Tenho uma lista de listas. Ela está na lista.",
      "O Arqueiro entra em casa sem fazer barulho. Só descubro pelo barro.",
      "Uma vez deixei uma xícara fora do lugar de propósito. Aguentei onze minutos.",
    ],
  },
  arqueiro: {
    bio: "Quase não faz barulho e enxerga longe",
    hello: { manha: "Shh. Bom dia.", tarde: "Boa tarde. Fale baixo.", noite: "Boa noite. As corujas acordaram." },
    meet: "Vi você chegar há uma hora. Sou o Arqueiro. Ando pelo telhado. Longa história.",
    again: ["Ouvi você na ponte. Pisa mais leve agora.", "O vento virou, e você apareceu. Bom sinal."],
    friend: ["{nome}. Você é das poucas pessoas para quem eu desço do telhado.", "Reconheço você a duzentos passos, {nome}. Pelo jeito de andar."],
    declined: ["Outro dia você guardou a flecha. Bom arqueiro faz isso.", "Nem todo alvo é para hoje. Eu entendi."],
    expired: ["Aquela flecha passou ao lado. Pego outra na aljava.", "O vento levou a última. Vento é assim."],
    away: "O mato cresceu onde você costumava pisar. Que bom ver você.",
    waiting: ["Respire. Mire. Solte quando quiser.", "Estou de olho. No bom sentido.", "A corda tensa demais arrebenta. Vá com calma."],
    lastCall: "Pouca luz, mas ainda vejo o alvo. Você decide.",
    check: "Acertou o alvo?",
    notYet: ["Certo. O alvo não anda.", "Fico no telhado. Assobie."],
    doneToday: "Bem no centro, hoje. Eu vi daqui.",
    declinedToday: "Arco sem corda por hoje. Também é cuidado.",
    chat: [
      "A Camponesa desconfia de mim por causa das maçãs. São os esquilos. Quase todas.",
      "Do telhado dá para ver o Cavaleiro cochilar em pé. Não conte.",
      "Uma vez acertei uma mosca a cem passos. Eu mirava na placa.",
      "O silêncio tem sete tipos. O melhor é o de antes da chuva.",
      "A Criada deixa um pano na porta para as minhas botas. Eu entro pela janela. Ela pôs um lá também.",
    ],
  },
};
