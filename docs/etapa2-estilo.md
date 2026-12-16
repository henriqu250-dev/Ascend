# Etapa 2 — Teste de estilo (16/12/2026)

Primeira fase da Etapa 2 ("reconstrução visual, qualidade 4K e animações cinematográficas"), autorizada sozinha em
16/12 às 14:48: "Você está autorizado a iniciar exclusivamente a primeira fase: TESTE DE ESTILO." Nada aqui entra no
aplicativo: é um protótipo separado para o Henrique avaliar no celular antes de qualquer construção definitiva.

## O que o teste mostra

- **Praça redesenhada em pixel art de verdade**: pôr do sol, nuvens, duas serras, castelo, mata, a casa do herói
  (enxaimel, telhado, chaminé, janela acesa com floreira, lampião na porta), árvore em contraluz, poste com lampião,
  barris e caixote, calçamento em perspectiva com a luz quente da fogueira e dos lampiões, capim na frente.
- **Interior da casa**: lareira acesa com troféus dos chefes no consolo, janela com o pôr do sol e cortinas, quadro de
  madeira com os números do herói, prateleira de livros, cama, mesa com vela, tapete e a caminha do mascote.
- **Herói**: respirando em guarda (o tronco desce 1 pixel), piscando de vez em quando (nunca durante o golpe) e um
  golpe completo: antecipação (ergue a espada por cima do ombro), avanço com rastro azul, corte descendo pela frente,
  impacto (clarão branco de ~50 ms, congelamento de 90 ms, tremor, faíscas), acompanhamento e volta à guarda com um
  pulinho para trás. Na casa, de frente, respirando e piscando.
- **Monstro**: o lobo oficial, espelhado para olhar o herói, parado (a animação dos monstros é a fase 6); no golpe ele
  recebe o clarão, se desfaz nos próprios pixels e volta montando os pixels.

## Grade fixa (nitidez)

- Celular de 1080: 1 pixel de arte = 4 × 4 pixels do aparelho; o personagem usa metade (2 × 2), como na Etapa 1.
- A escala é sempre um número par e inteiro: o maior que ainda mostra 270 de largura e 520 de altura
  (celular de 1080 → 4; monitor 4K → 4; 1080p → 2). Nunca há escala quebrada, então nada borra.
- Tudo é desenhado com `imageSmoothingEnabled = false` em posições inteiras; o tremor da câmera também é inteiro.

## Como a arte é feita

- `tools/estilo/pixel.py`: motor de pixel art indexado na paleta oficial de 64 cores. Materiais são rampas de cores
  da paleta; a luz vira faixas limpas com um pontilhado ordenado curto (Bayer 4 × 4 preso à grade do mundo).
- `tools/estilo/praca.py` e `tools/estilo/casa.py`: o cenário, desenhado em código (formas, luz, texturas), sem
  nenhuma imagem de fora. Saída só com cores da paleta e sem semitransparência.
- `tools/estilo/heroi.py`: quadros novos do herói **montados só com partes das artes oficiais**:
  - base `lado-4` (perfil); pernas da passada de `lado-1` no avanço; espada de `equipamentos/espada.png`;
  - o braço da frente é recortado e girado no ombro com RotSprite (amplia 8× sem filtro, gira sem filtro, reduz pela
    cor mais frequente): nenhuma cor nova e nenhum borrão; o buraco que o braço deixa é tapado com as cores do tronco;
  - a cabeça nunca é girada nem redesenhada: só deslocada inteira;
  - o único retoque no rosto é o quadro de piscar (aprovado): o olho vira a pele vizinha da mesma linha e uma linha de
    cílio com a cor escura do próprio olho.
- `tools/estilo/verificar.py`: confere as regras (abaixo) e sai com erro se alguma falhar.

## Protótipo

- `prototipos/etapa2-estilo/main.ts` usa a infraestrutura da Etapa 1 sem mudança nenhuma: `GameClock` (congelamento),
  clipes e `Animator` (guarda em loop, golpe de uma vez com eventos de quadro "avanço", "corte", "impacto", "volta"),
  `Camera`, `FxSystem` com `SlashFx`, `SparkFx`, `FragmentFx`, `DustFx`, `FloatTextFx`, e `Ambient`.
- `bun prototipos/etapa2-estilo/build.ts` gera a arte, empacota e embute tudo numa página só
  (`prototipos/etapa2-estilo/saida/index.html`, fora do `dist`). A página não faz nenhuma chamada externa.
- Parâmetros: `?cena=casa`, `?lento=1` (câmera lenta 4×), `?parado` (sem golpe automático), `?manual` (relógio
  controlado por `window.__estilo.step(ms)`, para capturas quadro a quadro), `?captura` (esconde os botões).

## Regras conferidas (`python3 -I tools/estilo/verificar.py`)

1. Cenário só com cores da paleta oficial e sem semitransparência.
2. Quadros novos do herói só com cores que já existem nas artes oficiais do herói e da espada.
3. Cabeça idêntica pixel a pixel ao quadro oficial (só deslocada) em todos os quadros, a não ser onde a espada ou o
   braço passam na frente; no piscar, só a área do olho muda.
4. Nenhum arquivo oficial em `public/game` mudou.

A verificação foi testada com mutações (um pixel fora da paleta no cenário, uma cor nova num quadro do herói e um
pixel do cabelo mudado no piscar): falhou nas três, como devia.

## O que fica para as próximas fases (não autorizadas ainda)

- Fase 2: mundo inteiro, mais largo que a tela (computador até 3840 × 2160 vendo tudo), copa no vento, nuvens andando.
- Fase 3: casa definitiva, câmera que acompanha o herói até a porta e entra.
- Fases 4 a 6: andar, correr, vitória, reação a dano; coreografia com vários monstros; animação dos monstros, chefes
  e bichinhos.
