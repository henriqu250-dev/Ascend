# Auditoria visual e funcional: as 12 correções (23/12/2026)

Feitas no ramo local `jogo/auditoria-visual` e integradas em `jogo/progressao` em 24/12/2026 (merge `716bb04`, sem conflitos). Nenhuma arte foi redesenhada; dados, moedas, compras e backup não mudaram de formato.

| # | Defeito | Correção | Onde |
| --- | --- | --- | --- |
| 1 | Inimigos amontoados na Masmorra | Lugares próprios para chão baixo, em três fileiras: o forte atrás, os outros à frente. O toque vai para quem se vê na frente | `combate/disposicao.ts`, `CombatView.tsx` |
| 2 | Herói na frente do mercador (Masmorra e Arena, de pé) | O herói fica mais à direita e a câmera chega perto: 1,16 na Masmorra, 1,08 na Arena | `cenarios/ambientes.ts` (`near`), `cena.ts` |
| 3 | O voltar do aparelho reabria a loja fechada no X | Cada entrada do histórico guarda de onde se veio; fechar volta, em vez de empilhar | `app/trail.ts` |
| 4 | Cartão da Vila sobre as pernas do herói; companheiro sobre ele | Pés sempre 70 px acima do pé da tela; o companheiro encosta na borda e o herói se afasta | `combate/disposicao.ts` |
| 5 | Herói cortado ao entrar na Vila | A câmera abre com o herói e o morador inteiros, e ele espera onde os dois cabem | `vila/lugares.ts`, `vila/caminho.ts` |
| 6 | Peças sem nome no Equipamento | Nome sob cada peça; a escolhida, com raridade e efeito, junto do botão | `loja/SlotSheet.tsx` |
| 7 | Botão Inventário cortado na loja | Sem espaço para a palavra, fica só o ícone (44 px) | `loja/Loja.css` |
| 8 | Do Inventário, voltar levava sempre ao Equipamento | Volta para a tela de onde se veio | `loja/InventoryScreen.tsx` |
| 9 | Espada sobre a palavra "Escudo" (320 px) | O retrato diminui em telas estreitas | `loja/Loja.css` |
| 10 | Pontos claros e vãos no herói e em quatro inimigos | Só a transparência foi refeita; as cores dos pixels opacos não mudaram | `tools/arte/combate.py`, `npcs.py` |
| 11 | "Lojinha" e "Loja do mercador"; abas em ordens diferentes | Um nome só e a mesma ordem | `loja/` |
| 12 | Texto minúsculo na Casa com o celular deitado | O painel fica no tamanho de leitura e rola | `pixel/stage.ts`, `GameCanvas.tsx` |

## A câmera de pé

A arte da Masmorra e da Arena tem 469 px de altura e o chão ocupa só o pé dela. Chegar perto faz o chão subir e abre espaço, mas corta o alto da arte. Com 1,3 e 1,2 a chama da tocha e o símbolo do estandarte sumiam atrás do painel; com 1,16 e 1,08 os dois ficam à vista, e o resto da folga veio de mover o herói. Deitado e no computador a câmera não mudou.

Em 320 px de largura o painel ocupa quase um quarto da tela e ainda cobre a ponta da chama e o símbolo do estandarte. Chegar menos perto ali mostraria os dois, mas a área livre de toque do inimigo mais coberto cairia de 56% para 37%.

## Fica para depois

- Outros inimigos ainda têm pontos claros pequenos no contorno; só os quatro da auditoria foram autorizados.
- Na Arena, em celular, os inimigos comuns da frente cobrem os pés do chefe.
- Com o conjunto Celestial, os chifres do elmo ainda encostam na roupa do mercador; o rosto fica livre.

## Testes

`npm test` de uma cópia limpa: 791 de unidade e 288 no navegador, sem falhas. Dados de três versões anteriores (bancos 10 e 13) abertos sem perda. Inspeção nas nove telas, de 320 × 568 a 1920 × 1080. Na primeira rodada um teste falhou porque o histórico novo escrevia em todas as telas e às vezes cancelava um recarregar; agora só as telas da loja escrevem.

Na integração, dois testes da demonstração dos exercícios falharam uma vez. A corrida era antiga (repetida também na versão anterior ao merge): o teste saía da tela antes de o app abrir a ficha recém-adicionada. Os testes agora esperam a ficha abrir (`8b376f1`), e a suíte foi refeita inteira.
