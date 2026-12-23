# RPG, Etapa 4: protagonista e animações

Feita em 23/12/2026 no ramo `jogo/progressao`. Só local.

## Estados

`src/features/game/heroi/estados.ts`, na máquina de estados que o jogo já tinha (`anim/machine.ts`). Um estado por vez; um pedido só interrompe outro de prioridade igual ou menor.

| Estado | Prioridade | Quando |
|---|---|---|
| Parado | 0 | sem nada a fazer; de frente, ou de lado se há inimigo |
| Andar | 1 | na vila, até um morador perto |
| Correr | 1 | na luta, na volta dela e na vila, se é longe |
| Conversar, concordar, recusar | 1 | diálogo da vila; aceitar e recusar a missão |
| Comemorar | 1 | fim da luta e recompensa de missão |
| Preparar | 2 | antes do golpe; mais longo no golpe especial |
| Atacar | 3 | cada golpe; não para antes de acertar; golpes seguidos alternam o braço |
| Dano | 4 | os inimigos de ontem acertam |
| Derrota | 5 | a vida zerou ontem: cai, fica e se levanta |

- **Passagem:** a pose de antes se mistura com a nova em 40 a 150 ms (o golpe entra seco). Trocar de lado ou de desenho dá a volta no corpo.
- **Passada:** a fase das pernas sai do chão andado, então o pé não patina. Cada pisada na corrida levanta poeira.
- **Pular a luta:** ele volta correndo ao lugar, em vez de aparecer lá.
- **"Reduzir movimento" ou sem WebGL:** pose oficial parada; na vila, a conversa abre na hora.

## Arte

Só os três desenhos oficiais da prancha de 21/12: frente, lado e **costas** (novo no jogo, recorte conferido por `tools/arte/combate.py`). `heroi/pecas.ts` separa pernas, braços e ombreiras do próprio desenho, na hora, e cada peça gira na sua articulação. Onde o braço tapava o corpo aparece uma cópia do pedaço vizinho do mesmo desenho; a parte escondida da perna de trás é cópia da da frente. Nada é pintado, recolorido ou esticado, e os arquivos não mudam.

## Ligações

- **Luta:** o roteiro continua com o diretor do encontro; os tempos do golpe são os mesmos.
- **Queda:** a regra (vida zerada: a barra de XP volta a 0 e a vida a 50) já existia e não mudou. Agora ela aparece, depois da cobrança, uma vez por dia.
- **Vila:** o herói está na praça. Tocar num morador o leva até lá (`vila/caminho.ts` dá a volta no chafariz, no máximo 1,3 s), e a caixa abre quando ele chega. Não dá para passear livremente: o roteiro não prevê.
- XP, moedas, missões, combate e banco não mudaram.

## O que falta de arte

Cada item é um desenho no estilo da prancha, em PNG com fundo transparente e na mesma escala (cerca de 220 px de altura):

1. **Ataque com a espada na mão**, de lado: arma erguida e fim do golpe. Hoje ele ataca com o braço, e o corte é efeito.
2. **Caído ou ajoelhado**, de lado. Hoje ele se agacha e baixa a cabeça.
3. **Rostos:** dor e alegria. A expressão é a mesma em tudo.
4. **Costas com os dois braços à vista**, se quiser que ele gesticule de costas.

## Testes

Unidade: 759 de 759. Navegador, bateria completa: 260 de 266; as 6 falhas eram dois defeitos desta etapa, corrigidos: a conversa pedida pela tela Missões não abria (o herói já estava ao lado e não avisava a chegada), e um fundo novo criava área rolável na vila. Depois da correção, os arquivos afetados e os do Jogo passaram inteiros: missões 13 de 13 (um teste novo), Jogo, monstros e HTML avulso 29 de 29. A bateria inteira não foi repetida.
