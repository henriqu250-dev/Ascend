# Equipamentos, companheiros e loja na batalha

Etapa pedida em 23/12/2026, com a prancha "Master Asset Concept Board" (`art/referencias/prancha-itens-2026-12-23.jpg`, intacta, conferida por sha256 nos testes). Integrada em `jogo/progressao` em 23/12/2026 (merge `72fa29e`), só local. A economia, o inventário e o registro são os da Etapa 6 (`docs/rpg-etapa6.md`): nada paralelo foi criado e o banco não mudou de versão.

## Artes

`tools/arte/prancha-itens.py` recorta a prancha (só recorte e transparência) e grava os arquivos e as medidas (`src/features/game/itens-arte/prancha.manifest.ts`).

| Grupo | O que há | Arquivos |
| --- | --- | --- |
| Espadas | 11 | `public/game/espadas/` |
| Armaduras | 11 conjuntos, cada um em elmo, armadura e botas (33 peças) | `public/game/armaduras/` |
| Companheiros | 14: gato, raposa, dragão e lobo remodelados (mesmo id, mesmo preço, sem duplicata) e 10 novos | `public/game/companheiros/` |
| Loja | mercador e barraca | `public/game/loja/` |

## Como funciona

- **Catálogo** (`domain/game/itens.ts`) e **preços e raridades** (`domain/game/precos.ts`). Item sem preço aparece na loja, mas não pode ser comprado.
- **Herói vestido** (`heroi/traje.ts`). Com a espada só, valem os três desenhos dele (frente, lado, costas) e ela fica presa à mão em todos os movimentos. Com elmo, armadura ou botas, ele fica de frente em qualquer direção, porque a prancha só tem essa vista; corre, prepara, golpeia, comemora e cai com as peças articuladas. O que não veste continua sendo dele. Vale na luta, na vila, na Casa e no Equipamento.
- **Companheiro**: ao lado do herói na luta e atrás dele na vila, na escala da prancha (o maior tem metade da altura do herói).
- **Mercador**: personagem da cena, no fundo à esquerda, ao lado da barraca, nos três ambientes. Respira e, a cada 6 segundos, acena se não há luta em andamento. Só ele é tocável. A loja (`loja/ShopScreen.tsx`) abre por cima da luta, que fica montada e parada; fechar (X ou voltar) devolve a mesma luta.
- **Atributos**: nenhuma regra nova. Os pontos dos recordes (Força de combate) valem com qualquer espada; os das ondas limpas (perda máxima no dia), com qualquer armadura. Elmos e botas ainda não têm efeito.

## À espera de Henrique

1. **Preço** das 10 espadas, das 33 peças e dos 10 companheiros novos. Proposta, usada só no HTML de teste (referência: 1 moeda por nível, 3 por chefe):

   | Espada | Moedas | Conjunto | Elmo / Armadura / Botas | Companheiro | Moedas |
   | --- | --- | --- | --- | --- | --- |
   | Ferro | 3 | Tecido | 1 / 2 / 1 | Slime, Coelho | 4 |
   | Aço | 5 | Couro | 1 / 3 / 1 | Coruja | 5 |
   | Élfica | 7 | Caçador | 2 / 4 / 2 | Ouriço, Pinguim | 6 |
   | Cavaleiro | 8 | Veterano | 2 / 5 / 2 | Tartaruga, Treant | 8 |
   | Rúnica | 10 | Aço | 3 / 7 / 3 | Golem | 9 |
   | Gélida | 11 | Gélido, Druida | 4 / 8 / 3 | Grifo | 12 |
   | Vulcânica | 13 | Paladino | 5 / 9 / 4 | Fênix | 14 |
   | Relâmpago | 14 | Sombras | 5 / 10 / 4 | | |
   | Elemental | 16 | Mágico | 6 / 12 / 5 | | |
   | Celestial | 20 | Celestial | 8 / 14 / 6 | | |

2. **Raridade**: a prancha só diz a de cinco conjuntos (couro comum, caçador incomum, aço rara, mágico épica, celestial lendária) e a da espada celestial. As outras não mostram nenhuma.
3. **Materiais** (madeira a cromática): os pontos continuam valendo, mas o desenho da espada agora é o do item. A barra de progresso para o próximo material aparece só na Espada de Treino e na Túnica do Herói.
4. **Efeito** de elmos e botas, e diferença de atributo entre espadas e entre armaduras.

## Artes que faltam

- **Armaduras de lado e de costas**: por conjunto, elmo, armadura e botas em cada vista, na escala do manequim atual (cerca de 226 × 376 px), fundo liso.
- **Patinho, Caramelo, Capivara, Biscoito e Panda** no estilo novo (cerca de 250 px de altura). Até lá não estão à venda; quem já comprou o Patinho ou o Caramelo continua com eles no inventário e na Casa, com o desenho antigo, e eles não aparecem na luta nem na vila.
- **Escudo e acessório**: os dois espaços existem, sem nenhuma peça.
