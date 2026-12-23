# RPG, Etapa 5: cenários

Feita em 23/12/2026 no ramo local `jogo/cenarios` (sai de `e8ff370`). **Os quatro ambientes prontos.** Masmorra e Arena entraram com a arte oficial enviada no mesmo dia.

## Arte de cada ambiente

| Ambiente | Situação |
|---|---|
| Floresta | O campo cartoon de 21/12 (`combate/campo.png`): clareira, árvore, mata e lago ao fundo |
| Vila | A praça de 21/12, com os moradores e as conversas como estavam |
| Masmorra | Metade de cima da imagem de 23/12, 1672 × 469 (`cenarios/masmorra.png`) |
| Arena | Metade de baixo da mesma imagem, 1672 × 469 (`cenarios/arena.png`) |

O cenário do pôr do sol com ruínas (16/12) é oficial, mas é pixel art. Pela decisão de 21/12 os dois estilos não se misturam, então ele ficou de fora.

## Como funciona

- **Registro** (`cenarios/ambientes.ts`): arte, primeiro plano, enquadramento em pé e deitado, onde fica o chão e se há folhas ao vento. Os lugares do herói, dos monstros e do chefe seguem o chão de cada arte.
- **Onde é a luta** (confirmado por Henrique em 23/12): dia de chefe na Arena, dia de treino na Masmorra, os outros na Floresta. Sem a arte do lugar, a luta acontece na Floresta. O jogador não escolhe nem passeia: o roteiro proíbe mapa e movimento livre.
- **Camadas:** cenário, personagens, primeiro plano e efeitos. O primeiro plano (pedras, plantas, cercas, arbustos) é recorte do próprio arquivo oficial (`tools/arte/cenarios.py`, que confere pixel a pixel), e os personagens passam por trás dele.
- **Câmera** (`Lens` em `anim/camera.ts`): a luta abre de perto e mostra o palco; aproxima na chegada e na derrota do chefe, no golpe especial, na queda e na vitória; volta sozinha. O primeiro plano se aproxima mais que o resto. As faixas de texto ficam fora dela.
- **Passagem:** entre a luta e a vila, a tela fecha com o nome do lugar e abre num círculo. Não segura toques e não aparece ao voltar da Casa, do Equipamento, da Lojinha ou das Missões.
- **"Reduzir movimento":** sem câmera nem passagem.
- XP, moedas, missões, regras do combate e banco não mudaram.

## Masmorra e Arena

- **Separação** (`tools/arte/separar.py`): só corte, conferido pixel a pixel. As três linhas da emenda (469 a 471), com as duas artes misturadas, ficaram de fora.
- **Vista de lado:** a parede ocupa cerca de 3/4 da altura. Os lugares do herói, dos monstros e do chefe foram trazidos para a faixa do chão, e um teste confere que ninguém pisa na parede em seis tamanhos de tela.
- **Enquadramento:** em pé, a Masmorra mostra a tocha e o estandarte, e a Arena, o portão. Deitado e no computador aparecem os arcos e as arquibancadas.
- **Tochas:** um brilho leve treme sobre a parede da Masmorra. A arte não muda.
- **Movimento:** o herói corre até o inimigo e volta, como na Floresta. Não há passeio livre: o roteiro da Etapa 5 proíbe.
- **Nitidez:** cada arte tem metade da altura das outras duas, então no celular em pé o fundo aparece ampliado e mais suave que os personagens. Com versões de 1672 × 941 de cada uma, bastaria trocar os arquivos e as medidas.

As faixas de texto (nome do chefe, vitória, queda) agora passam abaixo do painel também no celular pequeno e no deitado.

## Testes

Unidade: 766 de 766. Navegador, bateria completa: 276 de 277.

A falha foi em `game-integridade.test.ts` ("P9"): a aba Jogo não apareceu logo depois de excluir uma tarefa. É a mesma ocorrência da Etapa 2 (`docs/rpg-etapa2.md`); repetido, o teste passou, e esta etapa não mexe nessa parte. Suspeita, ainda sem prova: ao fechar, a folha pede um `history.back()`, que o navegador executa um instante depois; se a navegação do teste cair nesse intervalo, é desfeita.
