# RPG, Etapa 3: combate

Feita em 22/12/2026 no ramo `jogo/progressao`. Só local.

## Como funciona

- **Cada atividade é uma luta.** A tarefa pendente é um inimigo em campo; feita, o herói vai até ele e vence.
- **Categorias** (`src/domain/game/bestiario.ts`, tudo configurável):

| Atividade | Inimigo | Como cai |
|---|---|---|
| Hábito | pequeno: slime, morcego, cogumelo, aranha, chama azul | um golpe |
| Refeição | comum: goblin, esqueleto, diabrete | dois golpes |
| Treino | forte: lobo, javali | golpe especial, com preparação |
| Missão da vila | pequeno, ou comum se ela paga moeda | conforme o inimigo |

- **Sequência:** chegada e nome do inimigo, corrida do herói, golpe, reação, queda, recompensa, faixa de vitória e volta. Tocar na tela pula.
- **Chefes:** chegada especial, nome, título e barra de vida. A vida é a própria onda: esvazia a cada tarefa feita, e o chefe cai com a onda limpa (regra que já existia).
- **Ontem:** as tarefas perdidas voltam como inimigos e atacam, com a perda de XP que as regras já davam.
- **O inimigo é fixo no dia e só da atividade dele:** criar, apagar ou ignorar uma tarefa não troca os outros. E ninguém troca de lugar no meio da luta.

## O que não mudou

XP, moedas, vida, níveis, chefes a cada 10 níveis, dia perfeito, histórico e banco. A luta só mostra o que as regras já calcularam, então não há recompensa em dobro. O que cada aparelho já apresentou continua guardado pelo registro do encontro (`game-encounter`). A missão em campo não entra no placar da onda nem no dia perfeito.

## Como foi feito

- **Mesmo diretor** (`anim/encontro.ts`): fila de atos, relógio, câmera e registro. Ele ganhou golpes em sequência e preparação.
- **Arte:** recortada da prancha de 21/12 só com transparência (`tools/arte/combate.py`, que confere o recorte).
- **Movimento:** cada desenho é uma malha (`combate/corpos.ts`), e asas, caudas, capa, braços e patas se movem em volta da própria articulação. Nenhum traço ou cor é redesenhado.
- **Três camadas:** campo, personagens (WebGL) e efeitos. Sem WebGL ou com "reduzir movimento", aparecem as poses paradas.

## Limitações

- **Herói sem pose de ataque e sem arma na arte cartoon:** o golpe usa a pose de lado, com o corpo se movendo e o corte como efeito. Poses próprias são assunto da Etapa 4.
- **Duas aranhas da prancha ficaram de fora:** elas se encostam e não dá para separar sem redesenhar.
- **O bichinho não aparece no combate:** só existe em pixel art. Continua na Casa e na Lojinha.
- **Casa, Equipamento e Lojinha** ainda são em pixel art (Etapa 6).
- O combate antigo continua no código, sem uso na tela, até a decisão de removê-lo.
