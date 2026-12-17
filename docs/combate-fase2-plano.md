# Combate por categoria — Fase 2: posicionamento e cenário (plano para aprovação, 17/12/2026)

Ramo `jogo/combate`. Nenhum código nem arquivo do app foi alterado: só este documento.
Base: `docs/combate-categorias.md` (Fase 1 aprovada; decisões D1 a D8).

Imagens que acompanham este plano (enviadas ao Henrique; geradas fora do app, com as artes oficiais):
- `prancha-ancoras.png`: âncora e caixas dos 25 personagens.
- `proposta-hoje.png`, `proposta-A.png`, `proposta-B.png`, `proposta-C.png` e `propostas-lado.png`: o cenário.
- `responsivo.png`: as 5 telas, hoje e proposta, em dia normal e em dia de chefe.
- `treino-nitidez.png`: o Treino um degrau maior, de perto.

## 1. Diagnóstico do posicionamento

Seis causas, todas medidas com as artes oficiais.

1. **Âncora pelo pixel mais baixo** (`feetOf` em `tools/sprites/cortar.ts`): o ponto de apoio é o meio da linha mais
   baixa do desenho, não o centro do corpo. Desvios em relação ao centro da base:
   - lich, 66 px da arte; dragão, 54; morceguinho, 43 (o ponto está na ponta da asa);
   - diabrete, 21; aranha e chama azul, 18; cogumelo e flor, 17;
   - herói de frente, 13; de costas, 12.
2. **Vagas fixas iguais para todos:** passo de 38 px lógicos entre vizinhos, para monstros de 30 a 55 px de largura.
   Sobreposição de até 20 px.
3. **Corte na borda:** a última vaga põe 7 dos 13 monstros para fora da tela no celular, e 10 no tablet.
4. **Reorganização no meio da derrota** (achado da Fase 2): os vizinhos pulam de vaga no golpe, antes de o monstro
   golpeado terminar de cair. A cobrança usa só a fileira da frente.
5. **Duas escalas de pixel:**
   - O cenário é desenhado a 0,4 × o fator da tela, e os personagens a `round(0,4 × fator)`.
   - Em 320×568 isso dá 1,2 contra 1, e no tablet 3,2 contra 3. O cenário fica com pixels de larguras desiguais e a
     proporção entre personagem e cenário muda de tela para tela (0,83 e 0,94).
   - A fogueira é desenhada em meia escala: pixels menores que os do resto da cena.
6. **Desenho errado em uso** (resolvido na Fase 3): a área de toque, o tamanho e a derrota vêm do sorteio atual, e
   não do desenho que está na tela.

A animação em si não tira o monstro do lugar: a coreografia sempre volta ao ponto dele. O erro está no ponto.

## 2. Solução

### 2.1 Uma escala só, inteira

- `d` = pixels do aparelho por pixel da arte = `max(1, ⌊largura do aparelho / 480⌋)`.
- Cenário, personagens e decoração usam o mesmo `d`, então a proporção é 1,00 em qualquer tela.
- Todo o posicionamento é feito em pixels da arte.
- A interface (HUD, botões) continua na grade dela, como hoje.

| Tela | Aparelho | Hoje: cenário / personagens | Proposta: `d` | Largura visível (px da arte) |
| --- | --- | --- | --- | --- |
| 320×568 | 642×1008 | 1,2 / 1 (0,83) | 1 | 642 |
| 360×800 | 1080×2210 | 2 / 2 | 2 | 540 |
| 393×802 (Henrique) | 1085×2030 | 2 / 2 | 2 | 543 |
| 412×915 | 1085×2235 | 2 / 2 | 2 | 543 |
| 800×1280 | 1600×2432 | 3,2 / 3 (0,94) | 3 | 534 |

O retrato montado tem 640 px de largura. Telas que mostram mais que isso precisam de um retrato mais largo
(seção 5, risco R2):
- 320×568: 642 px;
- celulares de 720 a 828 px do aparelho, como 360×780 a 2× e iPhones de 375 e 414: de 720 a 828 px.

### 2.2 Âncora pela base de sustentação

Cada personagem tem um tipo de apoio, e a âncora é calculada por tipo (prancha):

| Apoio | Personagens | Âncora |
| --- | --- | --- |
| pés | herói, goblin, lobo, esqueleto, aranha, javali, diabrete, cogumelo, golem, dragão, lich, bichos | centro do trecho em contato com o chão (faixa de 5% da altura) |
| gota | slime, chama azul | centro da base da gota (faixa de 3%) |
| raiz | flor | centro de massa da parte de baixo (o caule, não as folhas abertas) |
| voa | morcego, morceguinho, fantasma | sob o centro de massa do corpo; voa a 22% da própria altura, com a sombra no chão |

- **Exceção declarada:** no dragão a cauda encosta no chão abaixo das patas e fica fora da base.
- Os valores medidos ficam gravados no manifesto (depois no cadastro da Fase 3). A prancha é gerada de novo a cada
  recorte, para revisão.
- **Quadros já aprovados** (esqueleto, slime, lobo e as folhas do herói): a mudança de âncora é uma translação única
  do personagem inteiro. Nenhum quadro é redesenhado nem realinhado.

### 2.3 Caixas

- **célula:** a imagem inteira;
- **corpo:** os pixels opacos (é ela que não pode cortar nem sobrepor);
- **base:** o trecho de apoio;
- **toque:** o corpo, aumentado até o mínimo de 44 px CSS.

### 2.4 Área de combate e áreas por papel

- **Coluna de combate:** 480 px da arte, centralizada. É a mesma largura dos 192 px lógicos de hoje.
- **Chão:** a 292 px da arte acima da borda de baixo do palco (o mesmo de hoje).
- **Áreas** (disposição B, centro em px da coluna; altura dos pés relativa ao chão; faixa em que o colocador pode
  deslizar):

| Papel | Dia normal | Dia de chefe |
| --- | --- | --- |
| Herói | 85, +35 | 85, +35 |
| Rotina (atrás, à esquerda) | 185, −45 (±50) | 180, −55 (±80) |
| Alimentação (frente) | 215, +100 (±40) | 205, +105 (±30) |
| Treino (frente, à direita) | 378, +75 (±30); um degrau maior (D6) | 320, +110 (±40); escala normal |
| Chefe (atrás, à direita) | — | 405, −20 (±30) |

- A fogueira muda para o pé do pilar, atrás do herói, e entra como obstáculo fixo. No lugar de hoje, ela ficaria
  embaixo da área da Rotina.
- No dia de chefe, o chefe é o grande do dia, então o Treino volta à escala normal. É a minha leitura da D6; confirme.

### 2.5 Colocador

- **Colocação:**
  - Centraliza cada personagem na sua área pela âncora.
  - Se o corpo encostar em outro (margem de 4 px), na borda da tela, na faixa da interface ou num obstáculo, desliza
    dentro da faixa da área, sempre pelo menor deslocamento que resolve.
  - O chefe é colocado primeiro.
- **Ordem de desenho:** pela linha do chão, do fundo para a frente.
- **Verificação já feita (protótipo):**
  - 1.440 combinações: as 5 telas × todos os elencos das categorias da D7, com e sem chefe, e Treino maior;
  - nenhum corte e nenhuma sobreposição;
  - o maior deslize foi de 23 px da arte.

### 2.6 Posições estáveis nas animações

- Cada área tem uma caixa de movimento: até onde o avanço do ataque, o salto e o recuo podem ir.
- Saem dela só a entrada e a saída que vêm de fora da tela, e a corrida até o herói, marcadas como tal.
- Ninguém muda de área durante um golpe ou uma derrota. Com as três áreas fixas da Fase 4 isso deixa de existir.
- Até lá, na onda de hoje, a fila só se reorganiza quando a derrota termina.

### 2.7 Até a Fase 4 (onda de hoje, até 6 monstros)

O colocador vale também para as seis vagas de hoje (duas fileiras de três). Com "nenhuma sobreposição" garantida:
- 6 em cada 10 ondas cabem inteiras;
- nas outras, em média 1 ou 2 monstros esperam no "+N".

Decisão **F2-a** na seção 6.

## 3. Cenário: três propostas

Valem para as três:
- A arte original não muda: arquivos e o teste dos 819.200 pixels continuam iguais.
- O que é novo vem em camadas por cima, na grade de pixels da arte.
- Luz e sombra em 2 ou 3 degraus, com pontilhado só na fronteira. Nada de desfoque nem de filtro.
- Os personagens nunca recebem tinta de luz. A única coisa que muda em volta deles é a sombra no chão.
- As camadas são calculadas uma vez por tamanho de tela, não a cada quadro.

| | A — Hora dourada | B — Três planos | C — Praça viva |
| --- | --- | --- | --- |
| Luz quente na praça, sob o combate | sim | sim | sim |
| Sombra de contato + sombra curta para a frente | sim | sim | sim |
| Frente e laterais arroxeadas | sim | mais forte | sim |
| Bruma violeta no fundo distante (montanhas e mata) | — | sim | — |
| Primeiro plano em silhueta (a borda de baixo da própria arte, escurecida) | — | sim | — |
| Florzinhas e capim desenhados nas frestas e na beira da praça | — | — | sim (pixels novos) |
| Barril, baú e flores da prancha de extras nos cantos | — | — | sim |

**Recomendo B.** Ela é a que mais entrega profundidade e separação de planos usando só os seus pixels. As florzinhas
da C podem entrar junto, se você gostar. Os objetos da C nos cantos chamam um pouco de atenção.

## 4. Responsividade

Em `responsivo.png`, para cada tela: a captura real de hoje, a proposta num dia normal e num dia de chefe.
- Hierarquia: o herói à esquerda, Rotina atrás, Alimentação e Treino na frente, e o chefe atrás à direita, em todas.
- Proporção: 1,00 em todas.
- A largura visível fica entre 534 e 642 px da arte. O espaço de combate (480 px) cabe em todas.

## 5. Riscos e limitações

- **R1 — Treino um degrau maior (D6).** Pixel inteiro maior significa pixels mais grossos no Treino:
  - 1,5× os do cenário nos celulares;
  - 2× em 320×568;
  - 1,33× no tablet.
  - Contraria "pixels nítidos, sem aparência de imagem ampliada" (`treino-nitidez.png`).
  - Alternativa: mesmo tamanho de pixel, com a imponência vinda do lugar na frente à direita, da luz, da
    apresentação e dos monstros naturalmente maiores (lobo e javali).
  - **Preciso que você confirme a D6 ou troque.**
- **R2 — Retrato estreito para algumas telas.**
  - Com escala inteira, telas de 642 a 959 px do aparelho mostram mais que os 640 px do retrato.
  - Solução: montar um retrato mais largo, até 960 px, pela mesma ferramenta (`tools/arte/cenario.py`) e só com
    pixels do original, que tem 1.400 px. O teste de proveniência continua.
- **R3 — Fogueira em meia escala:** dois tamanhos de pixel na mesma cena.
  - Em escala cheia ela fica com 146 px de altura, mais alta que o herói (104).
  - Opções: manter como está, escala cheia, ou tirar (o lampião já ilumina). Decisão F2-b.
- **R4 — Pontilhado:** em algumas telas, a transição da luz pode parecer uma trama. A alternativa são degraus sólidos,
  sem pontilhado. Ajustável depois de ver no celular.
- **R5 — Desempenho:** as camadas de luz custam uma imagem a mais por quadro. Meço antes e depois, com CPU 1× e 4×.
- **R6 — Âncoras automáticas:** precisam da sua revisão na prancha. Qualquer ajuste manual fica declarado, como o do
  dragão.
- **R7 — Voadores passam a voar:** hoje morcegos e fantasma encostam no chão. As entradas e derrotas da Fase 1 deles
  passam a partir da altura de voo.

## 6. Decisões para você

- **Cenário:** A, B ou C (recomendo B, com ou sem as florzinhas da C).
- **D6 (R1):** Treino um degrau maior, ou mesmo tamanho de pixel com imponência por lugar, luz e apresentação.
- **F2-a:** aplicar o colocador já na onda de hoje (sem sobreposição, mais monstros no "+N" até a Fase 4), ou só a
  partir da Fase 4 (até lá ficam as âncoras novas, sem cortes na borda, mas ainda com alguma sobreposição na onda de
  hoje). Recomendo aplicar já.
- **F2-b (R3):** fogueira em meia escala (como hoje), em escala cheia, ou fora.
- **Prancha:** aprovar as âncoras ou apontar ajustes.

## 7. Implementação (depois da aprovação)

| Passo | Arquivos | O que muda |
| --- | --- | --- |
| 1. Âncoras | `tools/sprites/cortar.ts`, `art/ancoras.json` (tipos e exceções), `sprites/manifest.ts` (gerado), `tools/sprites/prancha.ts` | regra por tipo; manifesto ganha `anchor`, `kind`, `body`, `base`, `hover`; prancha gerada |
| 2. Escala única | `pixel/stage.ts`, `anim/scenery.ts`, `scene/paint.ts` | `d` inteiro igual para cenário e personagens |
| 3. Retrato mais largo | `tools/arte/cenario.py`, `cenario.manifest.ts` (gerado), `public/game/cenario/retrato/` | largura até 960, só com pixels do original |
| 4. Colocador | `scene/colocador.ts` (novo), `scene/battle.ts`, `anim/director.ts` | áreas, deslize, obstáculos, ordem de desenho; onda de hoje (F2-a) |
| 5. Movimento nas áreas | `anim/monstros/coreografia.ts`, `entradas/*.ts` | caixa de movimento por área; a fila só se reorganiza no fim da derrota |
| 6. Luz e sombra | `anim/luz.ts` (novo), `anim/director.ts` | camadas da proposta escolhida, sombras de contato pela base |
| 7. Fogueira | `scene/battle.ts` | posição nova e escala (F2-b) |

O que **não** muda: sprites oficiais, cores do herói, XP, vida, níveis, moedas, equipamentos, a `main` e o site.

### Testes

- **Unidade:**
  - âncora de cada personagem igual à aprovada na prancha (±0 px);
  - `d` inteiro e proporção 1,00 em 8 telas (as 5 daqui, mais 360×780 a 2×, 375×667 a 2× e paisagem);
  - colocador sem corte nem sobreposição em todas as combinações × 8 telas, com e sem chefe;
  - a onda de hoje com até 6 monstros;
  - em cada quadro de cada clipe, o corpo fica na caixa de movimento da área;
  - a fila não se reorganiza antes do fim da derrota.
- **Arte preservada:**
  - soma de verificação de todos os arquivos oficiais (personagens e cenário) igual à de hoje;
  - o teste dos 819.200 pixels continua passando;
  - o retrato mais largo só com pixels do original (proveniência);
  - nenhuma camada nova toca pixels de personagem.
- **Navegador, no app real:**
  - capturas nas 8 telas, conferidas por caixas (sem corte e sem sobreposição medidos na tela);
  - gravação da cobrança, das entradas e das derrotas;
  - nenhum erro no console.
- **Desempenho:** CPU 1× e 4×, antes e depois, com pintura média, quadros longos e memória.
- **`npm test` completo** e `npm run test:arte`.

### Critérios de aprovação

1. Você aprova a prancha de âncoras e a proposta de cenário escolhida, vendo no app real.
2. Nenhum corte nem sobreposição em nenhuma tela testada, com prova nos testes e nas capturas.
3. Arte original intacta, com prova nos testes.
4. Desempenho igual ou melhor que o de hoje com CPU 1×; com CPU 4×, sem queda maior que 10%.
5. Todos os testes passando, sem teste alterado só para passar.
