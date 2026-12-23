# RPG, Etapa 2: missões secundárias, NPCs e diálogos

Feita em 22/12/2026 no ramo `jogo/progressao`. **Aprovada por Henrique em 22/12/2026; referência: commit `7420bf7`.** Só local.

## Como funciona

- **Quem oferece:** 10 moradores recortados da prancha oficial de 21/12, na vila oficial. A arte só ganhou transparência (`tools/arte/npcs.py` confere o recorte contra a prancha).
- **Quando:** a partir do nível 2, ao abrir o Jogo, no máximo uma oferta por dia e nenhuma enquanto outra estiver em andamento. Enquanto a conversa está aberta, o combate não está na tela; a barra de abas segue livre e voltar ao Jogo retoma a conversa.
- **Conversa:** na praça da vila, só quando o jogador toca no morador (ver "A praça"). Um toque completa a fala, outro segue; depois vem o pedido com objetivo, prazo e recompensa.
- **Concluir:** na tela Missões (atalho no combate e linha em Evolução), com confirmação. Também dá para concluir falando com o morador. Ele entrega a recompensa na praça.
- **Estados:** disponível, apresentada, aceita, concluída, recusada. "Prazo encerrado" é calculado pela data. Recusar ou deixar vencer não custa nada.

## A praça (ajuste de 22/12/2026)

Substitui a cena de conversa em tela cheia. As falas, a memória, as missões, o sorteio, a recompensa e o banco são os mesmos.

- **Vila** (`#/jogo/vila`, pelo botão Vila do combate): quem está na praça fica de pé num dos dez pontos (`vila/lugares.ts`), desenhado pela mesma malha do combate, com respiração e balanço leve. No celular a praça é mais larga que a tela e se arrasta.
- **Nada abre sozinho.** O combate aparece direto, mesmo com pedido novo. O pedido do dia nasce ao abrir o Jogo ou a vila, como antes, e só é "apresentado" quando o jogador toca no morador.
- **Marcas:** `!` pedido novo (também no botão Vila), `?` missão aceita à espera, `…` morador com quem ainda não se falou desde que o app abriu.
- **Conversa:** caixa embaixo. Em pé, de ponta a ponta, e a vila sobe só o bastante para o morador não ficar atrás dela; na tela larga, do lado oposto a ele. Fechar no X, em Esc ou tocando na praça não responde o pedido.
- "Falar com…", a lista de moradores e "Concluir missão", na tela Missões, levam à praça.
- **Quem aparece** (`domain/game/praca.ts`, 22/12/2026):
  - A cada 2 a 4 horas, ao acaso, chegam 1 ou 2 moradores, cada um num ponto livre. Cabem 3; com a praça cheia, sai quem está há mais tempo.
  - O sorteio é entre os ausentes há mais tempo (4, ou todos os que nunca vieram), então quem acabou de sair espera a vez.
  - Guarda-se quem está, o ponto, quando cada um saiu e a hora da próxima chegada: store `meta`, chave `game-square`. Banco v13, sem mudança; não entra no backup, como o estado do encontro.
  - Não há contador próprio. A hora gravada é conferida ao abrir a vila ou as Missões, ao voltar para o app e no relógio que as telas já usavam. As chegadas que venceram com o app fechado acontecem ali, cada uma na sua hora (no máximo as das últimas 72 horas, que já trocam a praça toda).
  - A primeira chegada é na primeira vez que se abre a vila ou as Missões. Relógio do aparelho atrasado: remarca o horário, sem chegada.
  - **Missão:** o sorteio da missão não mudou. Quem tem o pedido do dia ou uma missão aceita vem para a praça com ela, conta no limite de 3, não mexe no horário e não sai enquanto ela valer. Sem isso, o pedido poderia vencer sem o morador aparecer.
  - **Conversa aberta:** ninguém entra nem sai até ela acabar. A virada das 04:00 não mexe na praça.
  - Na tela Missões, a lista de moradores mostra quem está na praça; só com esses dá para falar.
- Dá para falar com quem ainda não trouxe pedido: ele se apresenta. Isso não é gravado, então ele se apresenta de novo na próxima vez que o app abrir, até a primeira missão.

## A voz dos moradores

- **Personalidade** em `src/domain/game/vozes.ts`: saudação por hora do dia, apresentação, reencontros e causos que citam os outros moradores.
- **Memória** em `src/domain/game/dialogos.ts`: a recepção depende do último encontro (primeira vez, concluiu, recusou, o prazo passou, 21 dias sem se ver) e vira amizade depois de 3 pedidos feitos. Tudo é lido do histórico de missões; nada novo é gravado no banco.
- **Variação:** as falas se alternam a cada encontro, sem sorteio, então recarregar no meio mostra o mesmo texto. Quando uma missão volta, o pedido e as respostas mudam.
- **Escolhas do jogador:** "Por que isso?" antes do pedido; com a missão aceita, falar com o morador e concluir ali mesmo, com confirmação.
- **Vila:** a tela Missões lista quem você já conheceu, e dá para conversar a qualquer hora. Conversar não dá XP nem moeda.
- **Ritmo:** o texto respira na pontuação, e cada um fala na sua velocidade.

## Conteúdo e valores

São 20 missões, duas por morador. Tudo em `src/domain/game/missoes-lista.ts`: textos, personagem, prazo, nível mínimo, intervalo e recompensa. **Valores iniciais, aguardando a aprovação de Henrique:** 10 XP sem moeda ou 15 XP e 1 moeda; início no nível 2 (prancha no 3, agachamentos no 5); a mesma missão só volta 7 dias depois de concluída (água, 3).

O sorteio tira o que já foi concluído dentro do intervalo, as últimas três oferecidas (se sobrar outra) e o que parecer com uma tarefa ativa da Rotina (palavras em `similar`).

## Regras da recompensa

- O XP entra no nível e em um atributo, no dia lógico da confirmação. Não é inimigo da onda: não muda o dia perfeito nem a queda.
- A chave do prêmio é a da oferta (`missao:<dia>`); concluir é uma transação só, então dois toques ou duas abas pagam uma vez.
- O registro guarda uma cópia do pedido e da recompensa: mudar a lista não muda o que já foi oferecido ou pago.
- Banco v13: store `missions`, no backup. Backups antigos continuam válidos.

## Limitações

- Cada morador tem uma pose oficial só, com 150 a 187 px de altura: não pisca, não acena e fica um pouco suave quando ampliado. Movimento de verdade depende de novas poses.
- A vila oficial só existe de dia: à noite a saudação muda, o cenário não.
- Não há ícones oficiais de XP e moeda no estilo cartoon: a recompensa usa texto.
- A conclusão é pela palavra do usuário; o app não confere a atividade.
- O combate continua em pixel art até a etapa dele.

## Ocorrência registrada nos testes (22/12/2026)

Na rodada completa em `7420bf7`, 5 dos 263 testes de navegador falharam, todos em `tests/e2e/game.test.ts`: depois de salvar uma tarefa, a aba Jogo não apareceu em 30 s, e os quatro seguintes dependiam desse. O mesmo arquivo passou nas cinco repetições seguintes.

**Suspeita, não comprovada:** instabilidade do teste. A folha de edição, ao fechar, volta um passo no histórico do navegador, e o teste troca de aba no mesmo instante. Se voltar a acontecer, começar por aí.

**Ajuste da praça, na mesma data.** Unidade: 739 de 739. Navegador, bateria completa: 261 de 263. Uma falha era um defeito deste ajuste (a marca do morador demorava a mudar depois da resposta), corrigido; o arquivo das missões passou 3 vezes seguidas depois. A outra foi "o dia vira às 04:00 com o Jogo aberto": o encontro ainda estava no dia anterior quando o teste olhou. Repetido 3 vezes em `adb655b` e 3 vezes aqui, passou em todas. Suspeita, sem prova: o teste olha antes de a releitura dos dados terminar.

**Praça dinâmica, na mesma noite.** Unidade: 748 de 748. Navegador, bateria completa: 265 de 266. A falha foi a mesma das 04:00, e agora a causa está provada: o relógio do teste é simulado, o banco relê em tempo real, e com o desenho rápido o teste olhava antes. Forçando esse caso, falhou 3 de 3 na leitura imediata e o dia já estava certo 1,5 s depois. O jogo não tinha defeito. O teste passou a esperar a releitura por até 10 s e continua falhando se o dia não virar.
