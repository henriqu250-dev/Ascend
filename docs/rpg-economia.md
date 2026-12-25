# Economia da loja

Pedida e aprovada por Henrique em 24/12/2026, no ramo local `jogo/economia-loja` (sai de `8058994`). Preços e raridades moram em `src/domain/game/precos.ts`; nada paralelo foi criado, o banco não mudou de versão e o que dá moeda continua igual.

## Decisões

- **Preços:** a tabela original dele dividida por 5, em todos os itens. Todos os preços originais são múltiplos de 5, então a divisão é exata e as proporções são as mesmas.
- **Compras antigas:** a compra guarda o que foi pago (`price` no registro). Mudar a tabela não muda compra, extrato nem saldo de ninguém, e nada foi recalculado.
- **Raridades:** cinco. Comum cinza, incomum verde, rara azul, épica roxa, lendária dourada. Só a cor da comum mudou (era amarronzada).
- **Inicial não é raridade.** É uma etiqueta neutra para o que é do herói desde o começo: Espada de Treino, Túnica do Herói e as três peças de Aprendiz.
- **Conjunto de Aprendiz:** do herói desde o começo, também para quem já jogava, sem mexer no registro até a primeira vez que uma peça é vestida (`starting` no catálogo). A Túnica continua sendo a roupa padrão.
- **Seis companheiros definidos à parte** (24/12/2026, 21:59), sem a conta da tabela: Pinguim Incomum 18, Tartaruga Rara 30, Gato e Raposa Comum 3, Lobo Incomum 15 e Dragão Épica 56. Só o Dragão mudou de preço (era 10). Quem o comprou por 10 continua com ele, e o extrato continua dizendo 10.
- **Patinho, Capivara, Caramelo, Biscoito e Panda:** descontinuados (`UNDRAWN` em `itens.ts`: não têm desenho no estilo do jogo). Não aparecem na loja nem na lista de companheiros do Equipamento, e não se compram. **Quem já tem um continua com ele:** aparece no Inventário e no Equipamento, vai com o herói, descansa e se troca como qualquer outro (`inRack`). Nenhum registro nem imagem foi apagado. (Capivara, Biscoito e Panda nunca tiveram imagem nem estiveram à venda.)
- **Nomes:** os do app. "Ouriço Cristalino" e "Espírito da Árvore", na tabela dele, são o Ouriço das Fadas e o Pequeno Treant.

## Preços e raridades

| Item | Categoria | Raridade | Antes no app | Tabela original | Agora |
| --- | --- | --- | --- | --- | --- |
| Espada de Treino | Arma | Inicial (não é raridade) | do herói | 0 | do herói, não se vende |
| Espada Curta de Ferro | Arma | Comum | sem preço | 40 | 8 |
| Espada de Aço Medieval | Arma | Incomum | sem preço | 75 | 15 |
| Lâmina Élfica | Arma | Incomum | sem preço | 95 | 19 |
| Espada do Cavaleiro | Arma | Rara | sem preço | 140 | 28 |
| Lâmina Rúnica Sombria | Arma | Épica | sem preço | 220 | 44 |
| Espada Cristalina Gélida | Arma | Épica | sem preço | 250 | 50 |
| Espada de Fogo Vulcânico | Arma | Épica | sem preço | 250 | 50 |
| Espada do Relâmpago | Arma | Épica | sem preço | 280 | 56 |
| Espada Elemental Mágica | Arma | Épica | sem preço | 330 | 66 |
| Espada Lendária Celestial | Arma | Lendária | sem preço | 500 | 100 |
| Túnica do Herói | Armadura | Inicial (não é raridade) | do herói | não estava | do herói, não se vende |
| Capuz de Aprendiz | Elmo | Inicial (não é raridade) | sem preço | 0 | do herói, não se vende |
| Traje de Aprendiz | Armadura | Inicial (não é raridade) | sem preço | 0 | do herói, não se vende |
| Botas de Aprendiz | Botas | Inicial (não é raridade) | sem preço | 0 | do herói, não se vende |
| Elmo de Couro | Elmo | Comum | sem preço | 40 | 8 |
| Armadura de Couro | Armadura | Comum | sem preço | 50 | 10 |
| Botas de Couro | Botas | Comum | sem preço | 35 | 7 |
| Elmo do Caçador | Elmo | Incomum | sem preço | 70 | 14 |
| Armadura do Caçador | Armadura | Incomum | sem preço | 80 | 16 |
| Botas do Caçador | Botas | Incomum | sem preço | 65 | 13 |
| Elmo do Veterano | Elmo | Incomum | sem preço | 90 | 18 |
| Armadura do Veterano | Armadura | Incomum | sem preço | 100 | 20 |
| Botas do Veterano | Botas | Incomum | sem preço | 85 | 17 |
| Elmo de Aço Medieval | Elmo | Rara | sem preço | 130 | 26 |
| Armadura de Aço Medieval | Armadura | Rara | sem preço | 150 | 30 |
| Botas de Aço Medieval | Botas | Rara | sem preço | 120 | 24 |
| Elmo do Paladino | Elmo | Rara | sem preço | 170 | 34 |
| Armadura do Paladino | Armadura | Rara | sem preço | 180 | 36 |
| Botas do Paladino | Botas | Rara | sem preço | 160 | 32 |
| Capuz das Sombras | Elmo | Épica | sem preço | 220 | 44 |
| Armadura das Sombras | Armadura | Épica | sem preço | 240 | 48 |
| Botas das Sombras | Botas | Épica | sem preço | 200 | 40 |
| Elmo do Druida | Elmo | Épica | sem preço | 220 | 44 |
| Armadura do Druida | Armadura | Épica | sem preço | 240 | 48 |
| Botas do Druida | Botas | Épica | sem preço | 200 | 40 |
| Elmo de Cristal Gélido | Elmo | Épica | sem preço | 280 | 56 |
| Armadura de Cristal Gélido | Armadura | Épica | sem preço | 300 | 60 |
| Botas de Cristal Gélido | Botas | Épica | sem preço | 260 | 52 |
| Elmo do Cavaleiro Mágico | Elmo | Épica | sem preço | 330 | 66 |
| Armadura do Cavaleiro Mágico | Armadura | Épica | sem preço | 350 | 70 |
| Botas do Cavaleiro Mágico | Botas | Épica | sem preço | 300 | 60 |
| Elmo Celestial | Elmo | Lendária | sem preço | 450 | 90 |
| Armadura Celestial | Armadura | Lendária | sem preço | 550 | 110 |
| Botas Celestiais | Botas | Lendária | sem preço | 420 | 84 |
| Gato Místico | Companheiro | Comum | 3 | não estava | 3 |
| Raposa Mágica | Companheiro | Comum | 3 | não estava | 3 |
| Pequeno Dragão | Companheiro | Épica | 10 | não estava | 56 |
| Lobo Companheiro | Companheiro | Incomum | 15 | não estava | 15 |
| Coruja Sábia | Companheiro | Rara | sem preço | 120 | 24 |
| Slime Companheiro | Companheiro | Comum | sem preço | 50 | 10 |
| Coelho Fantástico | Companheiro | Comum | sem preço | 60 | 12 |
| Pequeno Golem | Companheiro | Rara | sem preço | 180 | 36 |
| Fênix Bebê | Companheiro | Épica | sem preço | 280 | 56 |
| Grifo Bebê | Companheiro | Épica | sem preço | 300 | 60 |
| Ouriço das Fadas | Companheiro | Rara | sem preço | 180 | 36 |
| Pequeno Treant | Companheiro | Rara | sem preço | 200 | 40 |
| Pinguim de Gelo | Companheiro | Incomum | sem preço | não estava | 18 |
| Tartaruga de Cristal | Companheiro | Rara | sem preço | não estava | 30 |

## Quanto tempo leva

Simulado com o motor do jogo numa rotina fictícia (5 hábitos e 5 refeições por dia, 5 treinos por semana, 4 dias perfeitos por semana, três quartos das tarefas feitas nos outros dias, cerca de 0,84 moeda por dia no ano). Sem missões e com todas as missões feitas:

| Item | Sem missões | Com missões |
| --- | --- | --- |
| Comum (8) | 9 dias | 6 dias |
| Épico (44) | 44 dias | 30 dias |
| Lendário (100) | 109 dias | 71 dias |

Quem quase nunca fecha um dia perfeito ganha muito menos, porque a maior parte das moedas vem do nível que o dia perfeito dá.

## Dados e versões

- Uma peça de Aprendiz comprada numa cópia de teste (onde já teve preço) continua válida no registro, com o que foi pago.
- A peça de Aprendiz entra em `gear.bought` com preço 0 na primeira vez que é vestida. Não gasta nada nem aparece no extrato. É o que permite à versão publicada em 24/12/2026 (`8058994`) ler o registro e o backup: ela só aceita peça usada que esteja entre as compradas.

## Tela

- Os cards de uma aba têm todos a altura do maior, na loja e no inventário, com a faixa do preço numa linha só e um respiro entre o nome e ela.
- Com a letra muito grande em tela estreita, os cards ficam numa coluna só.
- Com letra grande em tela estreita, a quantidade desce para não ficar por cima da raridade (isso já acontecia antes).

## Pendente, para uma etapa econômica própria

Nada disto foi mexido aqui: recompensas, fórmula de moedas, XP, níveis e atributos continuam iguais.

- **Rotina maior rende menos moedas.** A maior parte vem do nível que o dia perfeito dá, e uma falta o desfaz. Simulado, com cada hábito feito 90% das vezes: 1 hábito dá 425 moedas por ano; 5 dão 295; 10 dão 213; 20 dão 149. O jogo acaba premiando quem cadastra menos hábitos.
- **Renda anual muito desigual:** na rotina média, de 100 moedas (1 dia perfeito por semana) a 503 (todos). Um lendário de 100 leva de 1 ano a cerca de 2 meses.
- **Tarefas mensais e de uma vez só não têm teto de XP por dia:** 50 mensais concluídas num dia dão 2.500 XP, ou 12 moedas para quem está no nível 1.
- **Raridade não dá vantagem:** o equipamento inicial e o Celestial completo têm os mesmos atributos.
- O saldo é calculado pelo histórico: mudar uma recompensa muda também o passado, a não ser que a regra nova valha a partir de um dia, como a curva de XP (`curveFrom`).

Falta também o desenho novo dos cinco descontinuados, se um dia voltarem.
