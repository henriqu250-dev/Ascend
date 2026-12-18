# Monstros vivos: aparição, espera e estados dos monstros e chefes

Documento técnico (16/12/2026). Plano aprovado por Henrique em 16/12 às 18:25. Este documento detalha o plano e
**aguarda a aprovação dele antes de qualquer código**.

## 1. Intenção

Os monstros devem **surgir**, não aparecer. Cada um tem uma entrada característica, uma espera viva em loop e
quadros próprios de ataque, dano e derrota. Os chefes têm uma apresentação de cinema, com aviso de perigo. Tudo isso
respeita a identidade visual oficial e a fluidez do app.

Cada monstro representa uma área da vida dele pela força: **Dieta** são os fracos, **Rotina** os médios e
**Treino** os fortes. Qualidade acima de quantidade: o piloto (esqueleto, lobo e slime) é avaliado antes de o
trabalho se multiplicar.

## 2. Objetivos, fora do escopo e o que seria um fracasso

**Objetivos**
- Uma entrada exclusiva por monstro, coerente com a natureza dele.
- Para cada monstro: espera em loop, ataque, dano e derrota.
- Chefes com:
  - faixas pretas;
  - aviso **PERIGO**;
  - atmosfera avermelhada;
  - entrada própria de cada chefe;
  - nome em destaque;
  - volta à batalha com o chefe animado.
- Regras:
  - uma entrada por encontro, por dia;
  - vale mesmo depois de fechar e reabrir o app;
  - o dia vira às 04:00;
  - uma entrada por vez;
  - tocar na tela pula;
  - respeita "reduzir movimento".

**Fora do escopo**
- O cenário (nenhum arquivo do cenário muda).
- O teste de estilo, que continua no ramo `etapa2-teste-de-estilo`.
- Início, Alimentação, Rotina e Treino.
- O herói (só o diretor do combate passa a conversar com os monstros).
- O zumbi, até chegar a arte oficial dele: **nenhuma versão provisória**.

**Seria um fracasso, mesmo funcionando**
- Imagem parada deslizando, crescendo, girando inteira ou sumindo e aparecendo, chamada de animação.
- Rosto, cor, proporção ou acessório diferente do oficial, por um pixel que seja.
- Borrão, filtro, suavização ou escala quebrada.
- Entrada repetindo ao reabrir o app ou quando a tela atualiza.
- Duas entradas ao mesmo tempo.
- O app engasgando no celular.

## 3. Como o sistema funciona hoje (análise)

| Parte | Hoje | Arquivo |
|---|---|---|
| Quem é cada monstro | Sorteio fixo da tarefa dentro do grupo da área. Grupos de 16/12: treino = esqueleto, goblin, lobo, javali; rotina = fantasma, morcego, morceguinho, aranha, diabrete; alimentação = slime, cogumelo, flor, chama azul | `sprites/cast.ts` (`AREA_MONSTERS`, `monstersForWave`) |
| Onde ficam | Até 6 monstros em duas fileiras (3 quando há chefe); o chefe fica atrás, à direita | `scene/battle.ts` (`battleLayout`) |
| Como surgem | Todos do mesmo jeito: os pixels se juntam (`FragmentFx` montando), um a cada 120 ms; o chefe idem | `anim/director.ts` (`timeline`, `fire`) |
| Quando surgem | Primeira visita do dia **nesta sessão**: memória só em variáveis (`spawned`, `hurtShown`, `lastStatus`, `lastSpots`). Reabrir o app repete tudo | `GameScreen.tsx` |
| Espera | Imagem oficial parada | `director.ts` (`draws`) |
| Derrota | O herói anda até o monstro, corte azul, congelamento de 90 ms, faíscas, "+N XP", o monstro se desfaz em blocos | `director.ts` |
| Ataque | Não existe: o dano de ontem são faíscas vermelhas no herói e "-N XP" | `director.ts` (`dano`) |
| Recriação da cena | O pintor e a `BattleScene` são recriados quando o modelo muda (por exemplo, ao tocar num monstro). Hoje isso não aparece porque quase nada anima; com animações longas, uma entrada no meio seria cortada | `GameScreen.tsx` (`painter`) |
| Imagens | Cada monstro e chefe é **uma pose só**, recortada da prancha oficial. Só são carregadas as imagens da onda do dia | `sprites/manifest.ts`, `sprites/assets.ts` |
| Offline | Tudo o que está em `public/` entra no cache offline automaticamente | `tools/build.ts` |
| Reduzir movimento | O combate vira um quadro parado | `GameCanvas.tsx`, `director.ts` (`motion`) |
| Infraestrutura da Etapa 1 | Relógio com congelamento, clipes com eventos de quadro, máquina de estados com prioridade, câmera com tremor inteiro, efeitos com orçamento | `anim/clock.ts`, `clip.ts`, `machine.ts`, `camera.ts`, `fx.ts` |

**Consequências para o plano**
1. Todo quadro novo precisa ser **montado com partes do desenho oficial**, porque não existe nenhum outro quadro.
2. A lembrança do que já foi mostrado precisa ser **guardada no aparelho**, não na memória da sessão.
3. A animação dos monstros precisa viver **fora da cena que é recriada**, num diretor de encontro que dura o dia
   todo.
4. O LEIA-ME da pasta de personagens diz para não criar quadros. Vale a decisão mais nova de Henrique: quadros novos
   montados só com partes do desenho oficial, preservando a identidade.

## 4. Classificação aprovada

| Área | Força | Monstros |
|---|---|---|
| Dieta | fracos | slime, cogumelo, flor carnívora, morceguinho, chama azul |
| Rotina | médios | zumbi (quando a arte chegar), esqueleto, fantasma, aranha, morcego |
| Treino | fortes | lobo, javali, goblin, diabrete |

- Enquanto o zumbi não existe, a Rotina sorteia entre os 4 restantes.
- O monstro de algumas tarefas muda de cara. Nada nos dados muda: o monstro é calculado na hora.

## 5. Abordagens consideradas

1. **Quadros montados com partes oficiais (escolhida).** Cada personagem é recortado em peças: cabeça, tronco,
   patas, asas, cauda, mandíbula, arma. As peças são reposicionadas e giradas com RotSprite (amplia 8× sem filtro,
   gira sem filtro, reduz pela cor mais frequente), o mesmo método do herói no teste de estilo.
   - Prós: nenhuma cor nova, nenhum borrão, rosto conferido pixel a pixel, tudo sob controle e repetível.
   - Contra: poses muito diferentes da oficial (deitado, galope de quadrúpede) são o limite do método; o piloto
     testa justamente o galope.
2. **Redesenhar poses à mão.** Proibido: seria redesenhar o personagem.
3. **Pedir poses novas para Henrique (geradas por ele).** Fica como reserva para o que as peças não alcançarem:
   o zumbi inteiro e o galope do lobo, se o piloto não convencer.

**Em tempo de execução:**
- **Folhas de quadros prontas** para poses no lugar: espera, ataque, dano, derrota, ciclo de corrida, de voo e de
  passo. Desenhar um quadro é copiar um retângulo, sem custo.
- **Peças soltas com giros prontos** (de 15° em 15°) só para as sequências em que partes viajam separadas: a
  montagem e a desmontagem do esqueleto, a materialização do lich. O app só coloca peças em posições inteiras.
- O **trajeto** (o lobo atravessando a tela, o dragão descendo) é deslocamento inteiro, sempre com o ciclo de
  quadros tocando por cima. Nunca uma imagem parada deslizando.
- Câmera e interface podem usar movimento suavizado, sempre caindo em pixel inteiro. Os sprites nunca são
  interpolados.

## 6. Arquitetura

### 6.1 Ferramenta de animação (fora do app, Python como as ferramentas de arte da Etapa 1)

`tools/animacao/`
- `rig.py`: o motor.
  - Carrega o sprite oficial.
  - Recorta peças por polígono com pivô.
  - Faz o RotSprite.
  - Tapa os buracos que a peça deixa com as cores vizinhas do próprio personagem.
  - Monta poses (lista de peças com deslocamento, giro e ordem).
  - Empacota as folhas recortadas justas e escreve os dados.
- `monstros/<id>.py`: o rig de cada monstro (peças, pivôs e poses chave de cada clipe) e, para quem precisa, as
  peças soltas. `chefes/<id>.py`: o mesmo para os chefes.
- `gerar.py`: roda todos e grava o resultado.
- `verificar.py`: confere as regras de identidade (seção 9) e sai com erro se alguma falhar.

Resultado (versionado; o build do app não precisa de Python):
- `public/game/animacao/<id>/folha.png`: espera, ataque, dano e derrota.
- `public/game/animacao/<id>/entrada.png`: quadros e peças da entrada. Carregada só quando a entrada vai tocar.
- `src/features/game/anim/monstros/dados/<id>.ts`, gerado, com:
  - quadros (retângulo na folha e deslocamento até os pés);
  - clipes (quadros, duração de cada um, loop ou uma vez, eventos de quadro como "passo", "pouso", "mordida",
    "encaixe");
  - peças (giros prontos e pivô).

### 6.2 No app

`src/features/game/anim/monstros/`
- `actor.ts`: **MonsterActor**, um por monstro na tela.
  - Estados: `hidden → spawn → entrance → idle`, e de `idle` para `attack`, `hit` e `defeat`.
  - Usa o `Animator` da Etapa 1 (prioridades: `defeat` > `hit` > `attack` > `entrance` > `idle`; `spawn` é a
    preparação, como o chão tremendo).
  - Guarda posição (inteira), lado para onde olha e o quadro atual; desenha a si mesmo.
  - Os eventos de quadro disparam os efeitos no instante certo: poeira no "passo", estalo no "encaixe".
- `entradas/<id>.ts`: a coreografia de entrada de cada monstro.
  - Fases com tempo, clipe, trajeto e efeitos.
  - Cada arquivo exporta `{ id, duracao, fases, efeitos }`. Um monstro novo é um arquivo novo mais os dados
    gerados.
- `registro.ts`: liga cada monstro aos seus dados e à sua entrada.
- `desenho.ts`: desenha quadro e peças em pixel inteiro; espelha copiando, sem girar.
- `efeitos.ts`: efeitos novos, no mesmo sistema e orçamento do `FxSystem`:
  - rachadura e terra no chão;
  - pedrinhas;
  - fio de teia;
  - brilho mágico se juntando;
  - estalo de osso;
  - vapor do javali;
  - círculo de fogo do diabrete.

`src/features/game/anim/encontro.ts`: **diretor do encontro**.
- Vive o dia inteiro, fora da `BattleScene` (que continua podendo ser recriada à vontade, só como pintora).
- Tem o relógio do jogo, os atores, a fila de apresentações e os efeitos.
- Uma tela que atualiza (tocar num monstro, um número que muda) não reinicia nada.

`src/features/game/anim/chefe-intro.ts`: a apresentação do chefe (seção 7.3).

`src/domain/game/encontro.ts` (puro, testável sem navegador): dado o que já foi mostrado e o estado de hoje,
decide o **roteiro da visita**:
- a cobrança de ontem;
- a apresentação do chefe;
- as entradas que faltam, em ordem;
- as derrotas a mostrar;
- a derrota do chefe.

Também devolve o novo registro do que foi mostrado.

`src/data/repositories/encounterRepository.ts`: guarda o registro na store `meta`, que já existe, com a chave
`game-encounter`:

```
{ dayKey, entered: string[], bossIntro: boolean, bossDefeatShown: boolean,
  chargeShown: boolean, statuses: Record<string, TaskStatus>, order: string[] }
```

- Não precisa mudar a versão do banco.
- Não entra no backup: é só o que **este aparelho** já mostrou. Se ele restaurar um backup em outro celular, a
  entrada do dia toca uma vez lá.

## 7. Comportamento

### 7.1 Quando cada coisa toca

- **Primeira abertura da aba Jogo no dia** (o dia vira às 04:00, `logicalDayKey`), nesta ordem:
  1. **Cobrança de ontem**, se ontem ficou inimigo de pé e ainda não foi mostrada. Os monstros das tarefas
     perdidas (até 3) aparecem de pé, sem entrada. Cada um faz o **ataque** dele no herói, que recebe o dano e
     o "-N XP" (o mesmo número de hoje). Depois vão embora do jeito deles: o lobo corre para fora, o morcego voa,
     o fantasma se dissolve. Eles usam os lugares da fileira da frente, que ainda estão vazios porque os monstros de
     hoje entram depois.
  2. **Apresentação do chefe**, se o chefe está na onda e ainda não foi apresentado.
  3. **Entradas dos monstros de hoje**, uma de cada vez, na ordem das fileiras. A próxima só começa quando a
     anterior termina.
- **Uma entrada conta como mostrada quando começa.** Se ele sair no meio, na volta o monstro já está na espera.
- **Tarefa criada no meio do dia:** só o monstro novo entra.
- **Monstro escondido no "+N"** que ganha lugar quando outro cai: faz a entrada dele, porque é a primeira vez que
  aparece.
- **Tarefa feita** (aqui ou em outra aba, mesmo com o app fechado): na próxima visita o herói vai até o monstro,
  golpe, o monstro faz o **dano** (recuo e clarão de ~50 ms) e a **derrota** dele. Hoje isso só funciona sem fechar
  o app; com o registro guardado, funciona sempre, uma vez só.
- **Onda limpa num dia de chefe:** depois do último monstro, o herói golpeia o chefe, que faz dano e derrota
  própria, uma vez.
- **Chefe derrotado antes de ele abrir a aba** (o dia ficou limpo em outra aba): toca só o golpe e a derrota do
  chefe, uma vez, sem a apresentação.
- **Tocar na tela durante qualquer apresentação** pula tudo o que falta.
  - Os monstros vão direto para a espera e tudo conta como mostrado.
  - É um botão transparente do tamanho da tela, com nome acessível "Pular apresentação". Só existe enquanto há
    apresentação. Os botões de espada, casinha e lojinha continuam funcionando depois.
- **Reduzir movimento ligado:** nada de entrada, cobrança ou apresentação. A cena é o quadro parado de hoje, com os
  monstros no primeiro quadro da espera e a faixa "Chefe: Golem!", que já existe. Tudo conta como mostrado.

### 7.2 Entradas, esperas e demais estados por monstro

Durações aproximadas; o piloto ajusta. As esperas tocam a uns 8 a 10 quadros por segundo, com variações para não
ficarem mecânicas. Cada monstro começa a espera num ponto diferente do ciclo, para não respirarem todos juntos.

**Piloto**

- **Esqueleto (Rotina): montagem, ~2,4 s.**
  - Entrada:
    1. Ossos espalhados no chão aparecem com faíscas roxas.
    2. Os ossos flutuam, girando devagar.
    3. Pernas e coluna se encaixam, cada encaixe com um estalo de faísca.
    4. Costelas, braços e crânio se montam.
    5. A espada voa do chão até a mão.
    6. Postura de combate.
  - Espera: a cabeça gira um pouco, a mandíbula abre e fecha, os ossos oscilam 1 pixel.
  - Ataque: avanço com golpe de espada de cima para baixo.
  - Dano: o crânio balança e o corpo recua.
  - Derrota: **desmonta**. Os ossos caem e se espalham, depois os blocos somem.
- **Lobo (Treino): investida, ~1,8 s.**
  - Entrada:
    1. Entra correndo pela lateral, num ciclo de galope de 6 quadros com as patas alternando.
    2. O corpo sobe e desce no ritmo da corrida.
    3. Freia em 2 quadros de derrapagem, levantando poeira e pedrinhas.
    4. Assume a guarda.
  - Espera: respiração (peito e barriga), a cauda balança e as orelhas se mexem de vez em quando.
  - Ataque: salto com mordida.
  - Dano: ganido, com recuo e a cabeça baixando.
  - Derrota: tomba de lado em quadros e se desfaz.
- **Slime (Dieta): queda e quique, ~1,4 s.**
  - Entrada:
    1. Cai do alto.
    2. Achata ao bater no chão. Achatar é tirar linhas do meio do corpo, mantendo o rosto intacto; nunca esticar
       a imagem.
    3. Dois quiques menores.
    4. Assenta.
  - Espera: pulsa (linhas do meio entram e saem) e pisca.
  - Ataque: pulinho e esguicho.
  - Dano: amassa.
  - Derrota: espirra em gotas e se desfaz.

**Fase 3 (depois da aprovação do piloto)**

- **Zumbi (Rotina, quando a arte chegar):** o chão treme e racha, a mão sai da terra, o corpo sobe pesado e torto,
  ele se equilibra. Espera com respiração pesada e a cabeça inclinando. Se a arte vier com uma pose deitada, ele
  começa deitado.
- **Fantasma (Rotina):** névoa de pixels se junta no formato dele; flutua com a cauda ondulando.
- **Aranha (Rotina):** desce do alto por um fio de teia; as patas mexem em grupos.
- **Morcego (Rotina) e morceguinho (Dieta):** chegam voando com as asas batendo; pairam.
- **Cogumelo (Dieta):** brota da terra e o chapéu se abre.
- **Flor carnívora (Dieta):** o caule brota, a boca abre e ela balança.
- **Chama azul (Dieta):** uma faísca cresce até virar a chama, que tremula em quadros.
- **Javali (Treino):** investe correndo, derrapa com poeira e bufa vapor.
- **Goblin (Treino):** chega pulando da lateral e aterrissa agachado.
- **Diabrete (Treino):** sai de um círculo de fogo roxo; bate as asas e balança a cauda.
- Todos com espera, ataque, dano e derrota próprios.

### 7.3 Chefes

Apresentação, uns 6 a 7 segundos, toda pulável:

1. **Interface muda:** o painel e os botões escurecem e **faixas pretas** entram em cima e embaixo, de pixel em
   pixel.
2. **Aviso PERIGO:** placa vermelha com moldura de pixel, piscando em 3 batidas, com a fonte do jogo em tamanho 2×
   (inteiro).
3. **Atmosfera:** o cenário escurece puxando para o vermelho, em 4 degraus. É uma cor chapada multiplicada sobre o
   cenário, mais uma vinheta pontilhada com cores da paleta, sem degradê. Os personagens ficam com as cores
   normais. O cenário em si não muda: é uma camada por cima que some no fim.
4. **Entrada do chefe:**
   - **Golem (terrestre):** surge ao fundo e caminha pesado em ciclo de passos. Cada passo faz a câmera tremer e
     solta poeira e pedrinhas. Para e ergue os punhos.
   - **Dragão (voador):** aparece no alto do céu com as asas em ciclo contínuo, mergulha, freia com as asas e pousa
     levantando poeira. Termina com um rugido e um sopro de fumaça.
   - **Lich (mágico):** partículas roxas se acumulam e a silhueta aparece em degraus pontilhados. O corpo se
     materializa em peças com faíscas de energia. Termina erguendo o cajado com brilho.
5. **Nome:** cartão com o nome em 2× e um subtítulo. Proposta, que Henrique pode trocar:
   - "GOLEM — Guardião de Pedra";
   - "DRAGÃO — Fúria das Cinzas";
   - "LICH — Senhor dos Mortos".
6. **Volta:** faixas e atmosfera saem, a interface volta e o chefe segue na espera dele.

Em seguida, os monstros da onda fazem as entradas deles.

**Câmera:** só tremor (passos do golem, pouso do dragão) e, se o cenário tiver margem, um pequeno deslocamento
vertical inteiro. **Nada de zoom**, porque aproximar borra a pixel art. Por isso o dragão vem do céu e não do fundo
crescendo.

### 7.4 Tempo total

- Até 6 monstros em fila, cerca de 7 a 8 segundos.
- Com chefe, cerca de 6 a 7 segundos mais 3 monstros.
- Tocar pula tudo.

## 8. Desempenho

- **Folhas recortadas justas**, uma por monstro para os estados do dia a dia e outra só para a entrada.
  - Estimativa por monstro comum: 40 a 50 quadros, cerca de 2 MB de memória de imagem; 6 na tela dão uns 12 MB.
  - Um chefe: cerca de 6 a 8 MB.
  - A folha de entrada é solta da memória depois que a entrada acaba.
- **Só se carrega o que a onda do dia usa**, como hoje. As folhas de entrada já começam a baixar enquanto os dados
  carregam.
- **Disco e cache offline:** estimativa de +2,5 a 3,5 MB no total (hoje `public/game` tem 5 MB). Será medido e
  informado.
- **Desenho:** cada quadro é uma cópia de retângulo. As peças soltas giram com imagens prontas, nada é girado em
  tempo real.
- **Ritmo da tela:** 60 quadros por segundo durante apresentações e golpes; 24 quando só a espera e o ambiente se
  mexem (como hoje). Os clipes andam pelo relógio do jogo, então a animação não acelera nem atrasa em celular
  lento.
- **Orçamento de efeitos** do `FxSystem`, com teto de partículas por efeito.

## 9. Identidade visual: regras conferidas por `tools/animacao/verificar.py`

1. Todo quadro e toda peça usam **só cores que já existem no sprite oficial** daquele personagem, sem nenhum pixel
   semitransparente.
2. O **rosto** (região marcada no rig de cada um) é **idêntico pixel a pixel** ao oficial em todo quadro, só
   deslocado. As exceções são quadros faciais declarados e conferidos:
   - piscar, só onde dá para fazer com a pele e a cor escura do próprio rosto;
   - mandíbula ou boca abrindo, na peça recortada do próprio rosto.
   Também pode mudar o que outra peça cobre na frente (a espada, uma pata).
3. **Proporções:** cada peça mantém o tamanho, sem escala. Achatar o slime só remove ou repete linhas inteiras do
   meio do corpo, nunca do rosto.
4. Os **arquivos oficiais** em `public/game/monstros` e `public/game/bosses` ficam intactos.
5. A verificação é testada com defeitos de propósito (cor nova, pixel do rosto mudado, semitransparência) e precisa
   falhar nos três.

## 10. Arquivos

**Novos**
- `docs/monstros-animacao.md` (este documento).
- `tools/animacao/rig.py`, `gerar.py`, `verificar.py`, `monstros/{esqueleto,lobo,slime}.py` (piloto; os demais na
  fase 3), `chefes/{golem,dragao,lich}.py` (fase 4).
- `public/game/animacao/<id>/folha.png` e `entrada.png` (gerados).
- `src/features/game/anim/monstros/actor.ts`, `registro.ts`, `desenho.ts`, `efeitos.ts`, `entradas/<id>.ts`,
  `dados/<id>.ts` (gerado).
- `src/features/game/anim/encontro.ts` e `chefe-intro.ts`.
- `src/domain/game/encontro.ts`.
- `src/data/repositories/encounterRepository.ts`.
- `prototipos/monstros/`: vitrine para avaliar no celular, fora do app. Cada monstro em cada estado, com botões:
  Entrada, Espera, Ataque, Dano, Derrota e Câmera lenta.
- Testes: `tests/unit/game-encontro.test.ts`, `tests/unit/game-monstros-anim.test.ts`.

**Modificados**
- `src/features/game/sprites/cast.ts`: nova classificação dos grupos (`zumbi` entra só com a arte).
- `src/features/game/anim/director.ts`:
  - a `BattleScene` passa a desenhar os atores do diretor do encontro, sem decidir o que toca;
  - sai a montagem igual para todos;
  - o golpe do herói passa a chamar dano e derrota do monstro.
- `src/features/game/GameScreen.tsx`:
  - a memória da sessão é trocada pelo registro guardado;
  - entra o botão "Pular apresentação";
  - o diretor do encontro passa a viver o dia inteiro.
- `src/features/game/scene/battle.ts`: tipos dos eventos da visita (cobrança, entradas, chefe) e a interface
  escurecendo durante a apresentação do chefe.
- `src/features/game/load.ts`: devolve também a onda de ontem (para a cobrança), montando o livro do dia uma vez
  só.
- `src/app/services.ts`: registra o novo repositório.
- Testes existentes:
  - `tests/unit/game-pixel.test.ts`, só a parte dos grupos de monstros, pela classificação aprovada;
  - `tests/unit/game-anim.test.ts`, as partes do roteiro de surgir;
  - `tests/e2e/game.test.ts`, com os casos novos.
- `docs/jogo.md`, `docs/animacao.md`, `PROGRESS.md`, `package.json` (versão).

**Não mudam**
- Cenário: `anim/scenery.ts`, `scene/cenario.manifest.ts`, `public/game/cenario/*`, `tools/arte/*`.
- O herói.
- As outras abas.
- O banco (sem versão nova).
- O backup.
- As imagens oficiais.

## 11. Fases e entregas

1. **Base técnica**
   - Diretor do encontro.
   - Registro guardado.
   - Regras da seção 7.1 (testadas).
   - Botão de pular.
   - Reduzir movimento.
   - Nova classificação.
   - Ferramenta de rig e verificação.
   - Enquanto não houver quadros novos, os monstros continuam com o surgir de hoje, mas já um por vez e uma vez
     por dia.
   - Entrega: testes passando e um relatório curto. Nada publicado.
2. **Piloto: esqueleto, lobo e slime**
   - Os três completos: entrada, espera, ataque, dano e derrota.
   - Entrega:
     - vitrine (artifact) para ver no celular;
     - vídeo com tempo real e câmera lenta;
     - capturas dentro do app;
     - relatório da verificação de identidade;
     - medidas de desempenho.
   - **Parada obrigatória: só sigo com a aprovação do Henrique.**
3. **Demais monstros, por área:** Dieta, depois Rotina (com o zumbi, se a arte tiver chegado), depois Treino.
   Mesma entrega do piloto a cada lote.
4. **Chefes:** apresentação completa e as entradas, esperas, ataques, danos e derrotas de golem, dragão e lich.
5. **Finalização:**
   - todos os testes;
   - desempenho em CPU 4× mais lenta;
   - offline;
   - capturas em 3 tamanhos de tela;
   - prévia do app;
   - publicação no Netlify com a autorização dada no plano.

Todo o trabalho fica no ramo `jogo/monstros-vivos`. O ramo principal e o site só mudam na fase 5.

## 12. Riscos e o que faço com cada um

| Risco | Efeito | Como trato |
|---|---|---|
| Galope de quadrúpede com peças pode parecer boneco articulado | Lobo e javali sem peso | O lobo está no piloto de propósito. Se não convencer, peço a Henrique poses de corrida no mesmo estilo |
| Arte oficial com bordas macias: recortar peças deixa emenda ou buraco | Pixel solto, contorno quebrado | Buraco tapado com as cores vizinhas do próprio personagem. Revisão quadro a quadro em 1:1; a verificação pega cor nova |
| Memória e cache maiores | Celular mais lento ou download maior | Folhas justas, só as da onda, entrada carregada à parte e solta depois. Medido e reportado; teto de +3,5 MB |
| Trocar a memória da sessão pelo registro guardado | Regressão no golpe do herói e no dano de ontem | Regras puras com testes unitários; os testes do navegador do jogo continuam passando |
| Diretor fora da cena recriada | Estado velho ao virar o dia | O diretor é recriado ao mudar `dayKey`; teste da virada às 04:00 |
| Apresentação longa com 6 monstros | Espera chata | Pular com um toque; entradas de 1,4 a 2,4 s |
| Atmosfera vermelha | Parecer filtro moderno | Cor chapada em degraus, vinheta pontilhada da paleta, só sobre o cenário |
| Zumbi depende da arte | A Rotina fica com 4 monstros até chegar | Nenhuma versão provisória; entra na fase 3 ou depois |
| LEIA-ME da pasta diz "não invente frames" | Conflito de regra | Vale a decisão mais nova de Henrique; tudo com peças oficiais e conferido |

## 13. Dependências

- **Arte oficial do zumbi**, de Henrique. Uma pose em pé no estilo da prancha basta; a pose deitada é opcional.
- **Ferramentas já usadas na Etapa 1:** Python 3 com Pillow, NumPy e SciPy, só no computador de trabalho.
  **Nenhuma dependência nova no app.**
- **Infraestrutura da Etapa 1** (relógio, clipes, máquina de estados, câmera, efeitos), usada como está.

## 14. Critérios de aceitação

Os de Henrique, com como serão conferidos:

1. **Cada monstro tem uma entrada característica**, diferente das outras; nenhuma é imagem parada movida.
   Conferido na vitrine e no vídeo.
2. **O zumbi desperta do chão** (quando a arte chegar), **o esqueleto se monta** peça por peça e **o lobo corre
   até o jogador** com as patas em ciclo, freando com poeira.
3. **Todos têm espera contínua** (pelo menos 6 quadros no ciclo), **ataque, dano e derrota**. Conferido pelo teste
   dos dados gerados (todo monstro tem os 5 estados) e visualmente.
4. **Chefes** com faixas pretas, PERIGO, atmosfera vermelha, entrada exclusiva, nome e volta com o chefe animado.
5. **Fluidez:** sem saltos entre estados; clipes no relógio do jogo; nenhum quadro repetido por engano.
   - Medida: média de desenho abaixo de 16 ms por quadro no pior momento (chefe mais 3 monstros) e abaixo de 25 ms
     com a CPU 4× mais lenta.
   - Espera ambiente a 24 quadros por segundo.
6. **Aparência preservada:** `verificar.py` passa (cores, rosto, semitransparência) e as imagens oficiais estão
   intactas.
7. **Sem repetições indevidas**, conferido por testes:
   - uma entrada por encontro e por dia;
   - nada repete depois de recarregar a página;
   - a virada às 04:00 traz entradas novas;
   - uma tarefa nova só traz o monstro dela;
   - pular marca tudo;
   - nunca duas entradas ao mesmo tempo;
   - atualizar a tela no meio da entrada não a reinicia.
8. **Reduzir movimento:** combate parado, sem apresentação.
9. **Offline:** as folhas novas funcionam sem internet.
10. **Nada fora do escopo mudou:** cenário, herói, outras abas, banco e backup. `npm test` completo passa.

## 15. Decisões que tomei e que Henrique pode trocar

1. **Onde aparece o ataque:** na cobrança da primeira visita do dia, com os monstros das tarefas perdidas ontem
   atacando o herói antes de ir embora. Segue o que ele pediu em 15/12: "tarefa não feita faz o monstro atacar".
2. **Uma entrada conta como mostrada quando começa**, não quando termina.
3. **Derrotas também passam a ser lembradas:** tarefa feita com o app fechado mostra o golpe na próxima visita,
   uma vez.
4. **Monstro escondido no "+N"** faz a entrada quando ganha um lugar.
5. **Subtítulos dos chefes:** Guardião de Pedra, Fúria das Cinzas e Senhor dos Mortos.
6. **Registro do que foi mostrado fica fora do backup.**

## 16. Fase 2, piloto (esqueleto, slime e lobo): o que ficou pronto, medidas e limitações (17/12/2026)

Ramo `jogo/monstros-vivos`. Nada publicado; a `main` e o site não mudaram.

### 16.1 Pronto

- Os três com quadros próprios montados dos desenhos oficiais: entrada, espera, ataque, dano, derrota e saída.
  - Esqueleto: monta osso a osso, pega a espada, golpe com o braço dobrado no cotovelo; derrota desmontando.
  - Slime: cai em gotas e se junta; espera respirando; derrota em espirro.
  - Lobo: galope, trote, derrapagem e guarda na entrada; espera rosnando e arranhando o chão; ataque com
    preparação, salto, mordida e pouso; ganido no dano; derrota com as patas cedendo; fuga na saída.
- Espelhamento pelo motor (aprovado em 17/12), sem mexer nos desenhos.
- Cobrança no app (seção 7.1): ataque de cada monstro de ontem, dano no quadro do golpe, saída de cada um.
- Vitrine para ver cada animação isolada (artifact da fase 2).

### 16.2 Testes

- `tests/unit/game-monstros-quadros.test.ts`, `game-monstros-lobo.test.ts` e os testes da fase 1.
- `tests/e2e/game-monstros.test.ts`, no app real: restaura pela tela de backup um backup sintético
  (`tests/e2e/support/cobranca.ts`, nenhum dado pessoal) e confere a cobrança, as entradas na ordem dos quadros
  (galope, trote, derrapagem, espera do lobo), a espera em ciclos, dano e derrota dos três, "reduzir movimento" e a
  ausência de erros no console.
- `npm run test:arte`: identidade de todos os quadros dos três.

### 16.3 Desempenho medido (Chromium sem tela, sem placa de vídeo, 2 núcleos; não é um celular de verdade)

Medido no app real com os mesmos dados, antes (fim da fase 1, monstros parados) e depois (fase 2).

- **CPU normal**, quatro telas (1080×2205 do Henrique, 390×844, 320×568 e paisagem 844×390): 60 quadros/s na
  cobrança com entradas, na espera e na derrota; no máximo um quadro acima de 25 ms por medida (o maior, 50 ms,
  na derrota em paisagem). Pintura média de 0,6 a 1,6 ms por quadro. Igual a antes.
- **CPU 4× mais lenta** (tela 1080×2205, mediana de 3 execuções; antes → depois):
  - espera: 49 → 40 quadros/s;
  - derrota do lobo: 40 → 25 quadros/s, quadro mais longo 117 → 217 ms;
  - cobrança com as três entradas (13 s, não existe antes): 30 quadros/s.
  - Os quadros acima de 100 ms caem nos primeiros 0,7 s depois de abrir a aba Jogo, antes e depois. Durante as
    animações, há quadros isolados de 50 a 83 ms.
  - O perfil de CPU mostra que o código das animações gasta cerca de 1% do tempo; o resto é o navegador desenhando e
    compondo a tela grande sem placa de vídeo, igual antes e depois. A diferença é que a fase 2 deixa menos folga.
- **Memória:** JavaScript estável em 9 a 11 MB, sem crescer. O processo da página fica cerca de 30 MB maior ao abrir o
  Jogo (377 contra 346 MB), o que bate com as 6 folhas abertas (16,8 MB de imagem).
- **Carregamento:** 6 folhas, 1,95 MB em PNG (+1,9 MB no total do app comprimido: 5,35 → 7,24 MB). Decodificação de
  1 a 11 ms por folha (5 a 43 ms com CPU 4×). O primeiro monstro aparece 0,36 a 0,75 s depois de abrir a aba.

### 16.4 Limitações conhecidas

- **Lobo:** emendas visíveis no pelo quando as patas giram, notadas com zoom de 3×.
- **Derrota do lobo por desabamento** (as patas cedem e ele tomba sem girar): o rosto não pode girar sem ser
  redesenhado.
- **Saída do esqueleto** é a entrada ao contrário e dura cerca de 3,1 s; na cobrança ele ainda está se desmontando
  quando o lobo ataca.
- **Monstros sem quadros** continuam com a cobrança da fase 1 (dano sem ataque).
- **Direções misturadas** na onda até a fase 3: os três do piloto olham para o herói, os outros olham para a direita.
- **As folhas não saem da memória** depois de usadas (a seção 8 previa soltar a folha de entrada).
- **Medidas sem celular de verdade:** os números acima são de um navegador sem placa de vídeo; falta conferir no
  celular do Henrique.

### 16.5 Achados para decidir (não mudei por conta própria)

1. **Monstro que muda de lugar durante a derrota de outro.** Quando uma tarefa é feita, a fila se reorganiza no
   instante do golpe (lógica da fase 1). Na fase 1 o monstro golpeado sumia em blocos nesse instante; agora ele
   fica cerca de 1 s fazendo o dano e a derrota, e o vizinho já é desenhado no lugar dele, por cima. Correção
   proposta: a fila só se reorganiza quando a derrota termina (o golpe do herói passa a mirar a fila guardada).
2. **Cobrança na fileira da frente** (como está na seção 7.1): o lobo, largo, encosta no esqueleto e cobre parte
   da espada. Alternativa: usar os lugares da onda (frente, trás, frente), como os monstros de hoje.
3. **Importar um backup não atualiza a lista da Rotina** até reabrir o app (`applyImport` recarrega Ajustes,
   Alimentação e Treino, mas não a Rotina). Já existe na `main`; fora do escopo desta fase.

