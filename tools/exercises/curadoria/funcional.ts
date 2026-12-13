// Lote 12 — Corpo inteiro, carregamentos e funcionais: caminhadas com carga, levantamento turco, thruster,
// arremessos, moinho, remada renegada, corda naval, trenó e arremesso de medicine ball.
// Fontes: Free Exercise DB (Unlicense) e wger (CC BY-SA 4.0, autor por registro).
import { x, type Curated } from "./tipos.ts";

const POS = "Esta é a posição inicial.";
const CLEAN_KB = "Para isso, estenda pernas e quadril enquanto puxa os kettlebells em direção aos ombros.";

export const FUNCIONAL: Curated[] = [
  // ---------- Carregamentos ----------
  x("caminhada-do-fazendeiro", "fedb:Farmers_Walk", "Caminhada do fazendeiro", { en: "Farmer's Walk", aliases: ["Farmer's walk", "Farmer walk", "Caminhada com halteres pesados"], family: "carregamento", equipment: "outro", measure: "tempo", sec: { 0: "d" } }, [
    "Há vários implementos que podem ser usados na caminhada do fazendeiro.",
    "Ela também pode ser feita com halteres pesados ou barras curtas, se esses implementos não estiverem disponíveis.",
    "Comece em pé, entre os implementos.",
    "Depois de segurar as pegadas, levante-os empurrando o chão com os calcanhares, com as costas retas e a cabeça erguida.",
    "Caminhe com passos curtos e rápidos, sem esquecer de respirar.",
    "Percorra uma distância definida, em geral de 15 a 30 m (50 a 100 pés), o mais rápido possível.",
  ]),
  x("caminhada-com-peso-unilateral", "wger:2910", "Caminhada com peso de um lado só", { en: "Suitcase Carry", aliases: ["Suitcase carry", "Carregamento da mala"], family: "carregamento", pattern: "carregamento", equipment: "halteres", execution: "unilateral", measure: "tempo", loadMode: "total", primary: ["obliquos"], secondary: ["flexores-punho", "trapezio-superior", "transverso"], why: "O registro não informa músculos. Pelo texto (caminhar com o peso de um lado só, sem inclinar o tronco), o trabalho principal é dos oblíquos para manter o tronco reto; pegada e trapézio sustentam o peso." }, [
    "Caminhe para a frente e para trás segurando um halter de um lado só, sem inclinar o tronco para compensar o peso.",
  ]),

  // ---------- Kettlebell e halteres ----------
  x("levantamento-turco-agachamento", "fedb:Kettlebell_Turkish_Get-Up_Squat_style", "Levantamento turco com kettlebell (subida em agachamento)", { aliases: ["Turkish get-up", "Levantamento turco", "TGU"], family: "levantamento-turco", execution: "unilateral", loadMode: "total" }, [
    "Deite-se de costas no chão e empurre um kettlebell até o alto, estendendo o cotovelo.",
    "Flexione o joelho do mesmo lado do kettlebell.",
    "Com o kettlebell sempre travado no alto, gire para o lado oposto e use o braço livre para ajudar a impulsionar o corpo para a frente, até a posição de avanço.",
    "Com a mão livre, empurre o chão até ficar sentado e então até ficar de pé.",
    "Olhando para o kettlebell, levante-se devagar.",
    "Inverta o movimento até a posição inicial e repita.",
  ]),
  x("levantamento-turco-avanco", "fedb:Kettlebell_Turkish_Get-Up_Lunge_style", "Levantamento turco com kettlebell (subida em avanço)", { aliases: ["Turkish get-up em avanço"], family: "levantamento-turco", execution: "unilateral", loadMode: "total" }, [
    "Deite-se de costas no chão e empurre um kettlebell até o alto, estendendo o cotovelo.",
    "Flexione o joelho do mesmo lado do kettlebell.",
    "Com o kettlebell sempre travado no alto, gire para o lado oposto e use o braço livre para ajudar a impulsionar o corpo para a frente, até a posição de avanço.",
    "Com a mão livre, empurre o chão até ficar sentado e então até apoiar um joelho no chão.",
    "Olhando para o kettlebell, levante-se devagar.",
    "Inverta o movimento até a posição inicial e repita.",
  ]),
  x("thruster-kettlebells", "fedb:Kettlebell_Thruster", "Thruster com kettlebells", { aliases: ["Thruster", "Agachamento com desenvolvimento"], family: "thruster" }, [
    "Leve dois kettlebells até os ombros.",
    CLEAN_KB,
    "Gire os punhos durante o movimento.",
    POS,
    "Comece a agachar flexionando quadril e joelhos, descendo o quadril entre as pernas.",
    "Mantenha as costas retas e eretas enquanto desce o mais baixo que conseguir.",
    "Embaixo, inverta a direção e suba estendendo joelhos e quadril, empurrando o chão com os calcanhares.",
    "Ao mesmo tempo, empurre os dois kettlebells acima da cabeça, estendendo os braços para cima e aproveitando o impulso do agachamento.",
    "Ao começar a próxima repetição, traga os pesos de volta aos ombros.",
  ]),
  x("clean-kettlebells", "fedb:Two-Arm_Kettlebell_Clean", "Clean com dois kettlebells", { aliases: ["Arremesso com kettlebells até os ombros"], family: "clean" }, [
    "Coloque dois kettlebells entre os pés.",
    "Para chegar à posição inicial, leve o quadril para trás e olhe para a frente.",
    "Leve os kettlebells até os ombros estendendo pernas e quadril enquanto os sobe em direção aos ombros.",
    "Gire os punhos durante o movimento.",
    "Desça os kettlebells de volta à posição inicial e repita.",
  ]),
  x("clean-halteres", "fedb:Dumbbell_Clean", "Clean com halteres", { aliases: ["Arremesso com halteres até os ombros"], family: "clean" }, [
    "Comece em pé, com um halter em cada mão e os pés na largura dos ombros.",
    "Desça os pesos até o chão flexionando quadril e joelhos, levando o quadril para trás até os halteres chegarem ao chão.",
    POS,
    "Para iniciar o movimento, salte para cima com força, estendendo quadril, joelhos e tornozelos para acelerar os pesos para cima.",
    "Com pegada neutra nos halteres, mantenha os braços estendidos até a extensão completa do corpo.",
    "Depois da extensão completa, flexione de novo quadril e joelhos para receber o peso em posição de agachamento.",
    "Deixe os braços flexionarem, guiando os halteres até os ombros.",
    "Ao receber o peso agachado, estenda quadril e joelhos até terminar em pé, com os pesos nos ombros.",
  ]),
  x("clean-e-desenvolvimento", "fedb:Clean_and_Press", "Clean com desenvolvimento (barra)", { aliases: ["Clean and press", "Arremesso e desenvolvimento"], family: "clean", pattern: "corpo-inteiro", why: "O exercício é um clean completo (do chão até os ombros, com recepção em agachamento) seguido de desenvolvimento: movimento de corpo inteiro, e não só um empurrar vertical (a regra pelo nome o trataria como desenvolvimento).", sec: { 13: "d" } }, [
    "Fique com os pés na largura dos ombros, com os joelhos por dentro dos braços.",
    "Agora, com as costas retas, flexione joelhos e quadril para segurar a barra com os braços totalmente estendidos e pegada pronada, um pouco mais aberta que a largura dos ombros.",
    "Aponte os cotovelos para os lados.",
    "A barra fica perto das canelas.",
    "Posicione os ombros sobre a barra ou um pouco à frente dela.",
    "Mantenha as costas retas.",
    POS,
    "Comece a puxar a barra estendendo os joelhos.",
    "Leve o quadril para a frente e suba os ombros no mesmo ritmo, mantendo o ângulo das costas; continue subindo a barra reta, perto do corpo.",
    "Quando a barra passar dos joelhos, estenda com força tornozelos, joelhos e quadril, como num salto.",
    "Ao mesmo tempo, continue guiando a barra com as mãos, encolhendo os ombros e usando o impulso do movimento para puxá-la o mais alto possível.",
    "A barra sobe perto do corpo, com os cotovelos para fora.",
    "Na elevação máxima, os pés saem do chão e você começa a se puxar para baixo da barra.",
    "A mecânica pode mudar um pouco conforme a carga usada.",
    "Desça para a posição de agachamento enquanto se puxa para baixo da barra.",
    "Quando a barra chegar ao ponto mais alto, gire os cotovelos em volta e por baixo dela.",
    "Apoie a barra na frente dos ombros, com o tronco ereto, flexionando quadril e joelhos para absorver o peso.",
    "Fique totalmente em pé, segurando a barra na posição de clean.",
    "Sem mover os pés, empurre a barra acima da cabeça enquanto expira.",
    "Desça a barra com controle.",
  ]),
  x("push-press-kettlebells", "fedb:Double_Kettlebell_Push_Press", "Push press com kettlebells", { aliases: ["Desenvolvimento com impulso de pernas com kettlebells"], family: "desenvolvimento" }, [
    "Leve dois kettlebells até os ombros.",
    "Agache alguns centímetros e inverta o movimento rapidamente.",
    "Use o impulso das pernas para levar os kettlebells acima da cabeça.",
    "Com os kettlebells travados no alto, desça-os até os ombros e repita.",
  ]),
  x("moinho-kettlebell", "fedb:Kettlebell_Windmill", "Moinho com kettlebell", { editoriais: { 5: "Traduzida sem \"travado no alto\" para identificar o braço: a frase 4 já descreve o kettlebell travado acima da cabeça." }, aliases: ["Windmill", "Kettlebell windmill"], family: "moinho", execution: "unilateral", loadMode: "total" }, [
    "Coloque um kettlebell à frente do pé da frente e leve-o até acima da cabeça com o braço oposto, num clean seguido de desenvolvimento.",
    "Para levar o kettlebell até o ombro, estenda pernas e quadril enquanto o puxa em direção ao ombro.",
    "Gire o punho durante o movimento, para a palma ficar voltada para a frente.",
    "Empurre o kettlebell acima da cabeça estendendo o cotovelo.",
    "Com o kettlebell sempre travado no alto, empurre o quadril na direção do braço que segura o peso.",
    "Gire os pés uns 45 graus para longe do braço com o kettlebell.",
    "Flexionando o quadril para um lado, com o quadril para fora, incline-se devagar até tocar o chão com a mão livre.",
    "Mantenha o olhar no kettlebell acima da cabeça o tempo todo.",
    "Faça uma pausa de um segundo ao chegar ao chão e inverta o movimento até a posição inicial.",
  ]),
  x("remada-renegada", "fedb:Alternating_Renegade_Row", "Remada renegada alternada", { aliases: ["Renegade row", "Remada em prancha"], family: "remada-renegada" }, [
    "Coloque dois kettlebells no chão, mais ou menos na largura dos ombros.",
    "Apoie-se nas pontas dos pés e nas mãos, como numa flexão, com o corpo reto e estendido.",
    "Use as alças dos kettlebells para apoiar o tronco.",
    "Pode ser preciso afastar os pés para ter mais apoio.",
    "Empurre um kettlebell contra o chão e faça a remada com o outro, aproximando a escápula do lado que trabalha enquanto flexiona o cotovelo e puxa o peso para o lado do corpo.",
    "Depois desça o kettlebell até o chão e comece com a outra mão.",
    "Repita por várias repetições.",
  ]),

  // ---------- Outros implementos ----------
  x("corda-naval", "fedb:Battling_Ropes", "Corda naval", { en: "Battle Ropes", aliases: ["Battle rope", "Cordas navais"], family: "corda-naval", equipment: "outro", measure: "tempo", execution: "alternado" }, [
    "Para este exercício, você precisa de uma corda pesada presa pelo meio a uns 4,5 a 6 m (15 a 20 pés) de distância.",
    "De frente para a corda, segure uma ponta em cada mão, com os braços estendidos ao lado do corpo.",
    POS,
    "Comece subindo rapidamente um braço até a altura do ombro, o mais rápido que conseguir.",
    "Enquanto esse braço desce até a posição inicial, suba o outro.",
    "Continue alternando braço esquerdo e direito, fazendo as cordas ondularem para cima e para baixo o mais rápido possível.",
  ]),
  x("empurrar-treno", "fedb:Sled_Push", "Empurrar trenó", { aliases: ["Sled push", "Trenó"], family: "treno", pattern: "corpo-inteiro", equipment: "outro", measure: "tempo", primary: ["quadriceps"], why: "O registro marca o quadríceps como principal; o padrão foi definido como corpo inteiro porque o texto descreve empurrar o trenó correndo, com extensão de quadril e joelhos e braços estendidos." }, [
    "Coloque a carga desejada no trenó.",
    "Assuma uma postura atlética, inclinando-se contra o trenó com os braços totalmente estendidos, segurando as pegadas.",
    "Empurre o trenó o mais rápido possível, concentrando-se em estender quadril e joelhos para fortalecer a cadeia posterior.",
  ]),
  x("arremesso-medicine-ball-chao", "fedb:One-Arm_Medicine_Ball_Slam", "Arremesso de medicine ball no chão (unilateral)", { aliases: ["Medicine ball slam", "Slam com uma mão"], family: "slam", pattern: "corpo-inteiro", primary: ["reto-abdominal"], why: "O registro marca o abdômen como principal; o padrão foi definido como corpo inteiro porque o texto descreve estender quadril, joelhos e tornozelos e flexionar ombros, tronco e quadril para arremessar a bola." }, [
    "Comece em pé, com um pé à frente do outro, em postura atlética.",
    "Segure uma medicine ball numa das mãos, do mesmo lado da perna de trás.",
    POS,
    "Comece fazendo o arco com o braço, levando a bola acima da cabeça.",
    "Ao mesmo tempo, estenda quadril, joelhos e tornozelos para preparar o arremesso.",
    "Na extensão máxima, flexione ombros, tronco e quadril para arremessar a bola com força no chão, logo à sua frente.",
    "Pegue a bola no quique e continue pelo número de repetições desejado.",
  ]),
];
