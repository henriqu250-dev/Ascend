# RPG, Etapa 5: cenários

Feita em 23/12/2026 no ramo local `jogo/cenarios` (sai de `e8ff370`). **Floresta e Vila prontas; Masmorra e Arena esperam a arte oficial.**

## Arte de cada ambiente

| Ambiente | Situação |
|---|---|
| Floresta | O campo cartoon de 21/12 (`combate/campo.png`): clareira, árvore, mata e lago ao fundo |
| Vila | A praça de 21/12, com os moradores e as conversas como estavam |
| Masmorra | **Falta a imagem** |
| Arena | **Falta a imagem** |

O cenário do pôr do sol com ruínas (16/12) é oficial, mas é pixel art. Pela decisão de 21/12 os dois estilos não se misturam, então ele ficou de fora.

## Como funciona

- **Registro** (`cenarios/ambientes.ts`): arte, primeiro plano, enquadramento em pé e deitado, onde fica o chão e se há folhas ao vento. Os lugares do herói, dos monstros e do chefe seguem o chão de cada arte.
- **Onde é a luta** (escolha minha, a confirmar): dia de chefe na Arena, dia de treino na Masmorra, os outros na Floresta. Sem a arte do lugar, a luta acontece na Floresta. O jogador não escolhe nem passeia: o roteiro proíbe mapa e movimento livre.
- **Camadas:** cenário, personagens, primeiro plano e efeitos. O primeiro plano (pedras, plantas, cercas, arbustos) é recorte do próprio arquivo oficial (`tools/arte/cenarios.py`, que confere pixel a pixel), e os personagens passam por trás dele.
- **Câmera** (`Lens` em `anim/camera.ts`): a luta abre de perto e mostra o palco; aproxima na chegada e na derrota do chefe, no golpe especial, na queda e na vitória; volta sozinha. O primeiro plano se aproxima mais que o resto. As faixas de texto ficam fora dela.
- **Passagem:** entre a luta e a vila, a tela fecha com o nome do lugar e abre num círculo. Não segura toques e não aparece ao voltar da Casa, do Equipamento, da Lojinha ou das Missões.
- **"Reduzir movimento":** sem câmera nem passagem.
- XP, moedas, missões, regras do combate e banco não mudaram.

## Imagens que faltam

Uma por ambiente, no mesmo traço da vila e do campo (cartoon 2D ilustrado, contorno definido, cores vivas, **sem pixel art**):

- **Tamanho:** 1672 × 941 px (ou maior, na mesma proporção 16:9), PNG, uma imagem só.
- **Vista:** de frente, um pouco de cima, como o campo.
- **Chão livre e plano entre 61% e 91% da altura** (de 575 a 855 px), de um lado ao outro: é onde ficam o herói, até seis monstros e o chefe.
- **Miolo mais importante entre 20% e 55% da largura:** é o que o celular em pé mostra.
- **Primeiro plano só nos cantos de baixo** (abaixo de 91% no meio).
- **Sem** personagens, monstros, texto, moldura ou interface.

**Masmorra:** lugar fechado, sem céu. **Arena:** lugar de combate, para os chefes. Os elementos de cada uma são escolha de Henrique.

## Para ligar uma arte nova

Pôr o PNG em `public/game/cenarios/`, preencher `art` em `ambientes.ts`, separar o primeiro plano em `tools/arte/cenarios.py` e conferir `floor` e `focus`. Testado numa cópia à parte com uma imagem provisória: o dia do chefe abriu na Arena e o de treino na Masmorra.

## Testes

Unidade: 765 de 765. Navegador, bateria completa: 274 de 274.
