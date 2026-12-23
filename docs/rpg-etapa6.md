# RPG, Etapa 6: loja, equipamentos e inventário

> Em 23/12/2026 a cabana, as peças em pixel art e as "Encomendas" deram lugar às artes da prancha de itens: `docs/rpg-equipamentos.md`. O registro, a economia e as regras descritos aqui continuam os mesmos.

Feita em 23/12/2026 no ramo local `jogo/loja` (sai de `00e3c2e`).

## Telas

| Tela | Endereço | O que tem |
|---|---|---|
| Lojinha | `#/jogo/loja` | Saldo, o que está à venda, o que ainda não está. Tocar abre a folha do item: desenho, descrição, categoria, efeito, saldo depois da compra |
| Moedas | `#/jogo/moedas` | Saldo e extrato, com filtro de ganhos e gastos |
| Inventário | `#/jogo/inventario` | Tudo o que é do herói, por categoria, com quantidade e situação; equipar, guardar, levar o companheiro |
| Equipamento | `#/jogo/equipamento` | Arma, armadura, acessório e companheiro em uso, o crescimento da espada e da armadura e o que isso muda |

A Lojinha e o Equipamento eram painéis desenhados em pixel art, sem lugar para descrição nem extrato. Viraram telas do app; a Casa continua como estava.

## Reformulação visual (23/12/2026, ramo `jogo/loja-visual`)

Pedido de Henrique: a Lojinha como um lugar do mundo e o Equipamento como menu de RPG. Compra, moedas, extrato e gravação não mudaram.

- **Lojinha:** a cabana do mercador em cima (toldo, placa, prateleiras, lampião, vela, balcão), com o saldo numa placa pregada no balcão, que leva ao extrato. A mercadoria fica embaixo, cada item num nicho iluminado. O que não está à venda são as "Encomendas". O mercador cumprimenta, conversa ao toque e comenta compra, falta de moedas e encomenda (`loja/mercador.ts`). Depois da compra, a ficha mostra o item com luz atrás e o saldo descendo.
- **Equipamento:** o herói num arco de pedra, seis espaços em volta, os atributos resultantes e o companheiro à parte. Tocar num espaço abre as peças que cabem nele (Equipado, Disponível, Bloqueado) e a ficha da escolhida, com o antes e o depois.
- **Inventário:** a mochila, com uma aba por categoria, figuras maiores, quantidade e o que está em uso.
- **Espaços:** chapéu, botas e escudo ganharam o seu (eram todos "armadura"). O escudo não estava no pedido; sem espaço próprio, usá-lo tiraria a armadura. Registros antigos valem como estão, porque nenhuma dessas peças podia ser comprada.

**Arte**

| O quê | De onde |
|---|---|
| Mercador | Personagem da prancha oficial de 21/12 que ainda não era usado (casaco verde, cabelo grisalho), recortado por `tools/arte/npcs.py`. Não é morador da vila e não oferece missões |
| Herói | `combate/heroi-frente.png`, sem alteração |
| Companheiros e peças | Os PNG oficiais, em pixel art, sem alteração |
| Cabana, arco, caixa, moeda | Desenhados em código (`Cabana.tsx`, `Alcova.tsx`, `Shell.tsx`): não havia arte oficial. Uma ilustração oficial pode entrar no lugar |

Os itens em pixel art ao lado do herói em cartoon são a única mistura de estilos. Some quando os itens tiverem versão cartoon: basta trocar os arquivos.

## Regras

- **Moedas:** as de antes (1 por nível, 3 por chefe, e as missões que pagam). Nada novo dá moeda.
- **Extrato:** não é guardado à parte. Sai do histórico, das missões e das compras, e a soma das linhas é sempre o saldo (teste).
- **Compra:** relê o jogo e confere o saldo na mesma transação que grava. Dois toques ou duas abas não gastam a mesma moeda duas vezes. Não há devolução nem dinheiro real.
- **Saldo negativo:** desfazer hoje uma atividade que deu nível pode tirar moedas já gastas. O saldo aparece negativo, nada mais é vendido, e as próximas moedas cobrem.
- **À venda:** só o que tem preço de Henrique e desenho oficial (seis companheiros). Capivara, Biscoito e Panda esperam o desenho.
- **Espada e armadura:** são do herói desde o começo, crescem como antes e podem ser desequipadas. A armadura só baixa a perda do dia se estiver equipada naquele dia; trocar hoje não muda os dias passados. A espada guardada deixa de somar na Força de combate. Os pontos não se perdem.
- **Força de combate** é a soma que já existia (treinos e espada). Ela é mostrada, mas ainda não muda a luta: nenhuma regra foi definida.
- **As outras nove peças** (arco, cajado, escudo, chapéu, botas, amuleto, anel e duas poções) estão no catálogo, sem preço e sem efeito. Dar um preço em `src/domain/game/itens.ts` já as põe à venda, com espaço, inventário e extrato. O efeito de cada uma precisa ser definido.

## Dados

O registro do jogo ganhou um campo opcional, `gear` (peças compradas e trocas de equipamento por dia), que só aparece depois da primeira troca. Banco continua na versão 13; registros e backups antigos valem como estão. Um backup com `gear` não abre em versões do app anteriores a esta.

## Arte que falta (estilo cartoon de 21/12)

Os companheiros e as peças só existem em pixel art. As telas usam esses desenhos oficiais sem alteração. O companheiro não entra na luta nem na vila, e o herói não aparece com a espada na mão, porque os estilos não se misturam.

## Testes

**Reformulação visual:** unidade 780 de 780; navegador, bateria completa, 283 de 284. A falha foi em `game-integridade.test.ts` ("L5: excluir…"), e já acontecia às vezes no commit `8576156`: o auxiliar do teste lia o contador da ficha da Rotina antes de ela preencher o valor. O app salva certo. Só o auxiliar mudou, e o arquivo foi repetido duas vezes depois disso: 19 de 20 (falhou "P10: a mesma tarefa volta feita…", da Rotina, que tinha passado na bateria) e 20 de 20. A causa do P10 não foi investigada. As telas foram conferidas em 320 × 568 com letra grande, 390 × 844, 844 × 390 e 1366 × 768.

**Primeira entrega:** Unidade: 777 de 777. Navegador, bateria completa: 282 de 283. A falha era do teste novo do Equipamento, que lia a lista antes de a tela carregar; com a espera, os arquivos `game` e `loja` passaram 23 de 23. A bateria inteira não foi repetida depois disso (só o teste mudou).

`game.test.ts` e `game-pixel.test.ts` foram adaptados às telas novas: os testes do desenho em pixel art da Lojinha e do Equipamento saíram com ele, e o que conferiam (preços, sem saldo, sem desenho, levar e deixar) está em `tests/unit/loja.test.ts` e `tests/e2e/loja.test.ts`.

Nunca testado: celular físico, Safari e Firefox.
