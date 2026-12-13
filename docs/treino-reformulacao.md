# ASCEND — Reformulação completa do Treino

Versão 1 — 07/12/2026. **Etapa T0: pesquisa, auditoria e planejamento.** Nada foi implementado; nenhum arquivo de código, banco ou migração foi alterado. Aguarda sua avaliação e autorização.

Documentos ligados: [`biblioteca-exercicios.md`](biblioteca-exercicios.md) (arquitetura da biblioteca), [`fontes-exercicios.md`](fontes-exercicios.md) (fontes e licenças). Este plano substitui, para o Treino, as etapas C a E de [`fase-2-escopo.md`](fase-2-escopo.md) e a parte de Treino da R2 em [`reformulacao.md`](reformulacao.md). **A R1 (Rotina) está pausada** até você decidir quando retomar.

## 1. Visão

Uma experiência completa de musculação, com a Lyfta como referência de **fluxo** (biblioteca ampla, montar ficha sem esforço, registrar séries rápido, ver evolução), mas com a cara do ASCEND: fundo preto, cartões grafite, rosa como cor do Treino, Fira Sans, cantos arredondados, movimento discreto e preciso. Nada de telas, textos, ícones ou mídias da Lyfta.

O que define o Treino reformulado:

- **Biblioteca de verdade**: ~500 exercícios em português, com classificação completa, ajuda e mapa de músculos; ilustração de início e fim quando houver licença.
- **Montar ficha em uma tela**: dias como abas, exercícios como cartões que se abrem no lugar, busca com seleção múltipla, tudo preenchido automaticamente.
- **Treinar no app**: série anterior ao lado, marcar a série, descanso automático, notas, trocar exercício, finalizar com resumo.
- **Evolução**: histórico por sessão e por exercício, recordes e gráfico simples com dados reais.

## 2. Diagnóstico da arquitetura atual

### 2.1 O que está bom e fica

| Parte | Situação | Decisão |
| --- | --- | --- |
| Dados (esquema 5): `trainingPrograms`, `trainingSessions`, `customExercises`, `exercisePrefs`, `trainingPrefs` | Modelo completo: fichas com dias, configuração por série, sessões com séries e lados, descanso por horário de término, revisão contra gravação dupla | **Mantido.** T1 a T5 não precisam de nova versão do banco (seção 9) |
| Domínio (`src/domain/training`, ~2.200 linhas, 43 testes) | Funções puras para fichas (duplicar, mover, configurar), sessão (iniciar, marcar, desfazer, pausar, finalizar, editar horário), histórico (última execução, estatísticas, séries de gráfico, Epley) | **Reaproveitado.** Faltam poucas funções (seção 10) |
| Repositório e backup | Gravação atômica, conferência de ids da biblioteca, restauração atômica | Mantido; só muda o texto do erro de id desconhecido |
| Exercícios próprios, favoritos, recentes, última configuração | Funcionam | Mantidos e integrados à nova busca |
| Identidade R0 | Tokens, área rosa, componentes `Card`, `ProgressBar`, `Stepper`, `BottomSheet` | Base de todos os componentes novos |

### 2.2 O que não funciona

| Problema | Causa | Resposta |
| --- | --- | --- |
| Biblioteca vazia | Arquivo de origem não pôde ser baixado na Etapa B | Fontes agora obtidas por `git clone` (funciona neste ambiente); curadoria na T1 |
| Três níveis para editar um exercício (Fichas → ficha → dia → folha) | Ficha e dia em páginas separadas | Editor único com dias em abas (T2) |
| Folha de configuração com ~12 controles | Tudo visível ao mesmo tempo | Resumo no cartão; edição por série só quando aberto; avançado escondido (T2) |
| Setas ↑↓ em todos os itens | Única forma de reordenar | Arrastar pela alça, com alternativa por menu e teclado (T2) |
| Adicionar um exercício por vez | Seletor de seleção única | Seletor em tela cheia com seleção múltipla (T2) |
| Sem tela de treino nem histórico | Etapas C a E suspensas | T4 e T5 |
| Modelo da biblioteca pobre (um grupo, um equipamento) | Pensado para 150 itens sem detalhe | Modelo ampliado, sem tocar no banco (T1) |

## 3. Biblioteca

Resumo da proposta (detalhes em [`biblioteca-exercicios.md`](biblioteca-exercicios.md)):

- Gerada no desenvolvimento por `tools/exercises/` a partir de Free Exercise DB (domínio público), Everkinetic e wger (CC BY-SA), com curadoria registrada.
- Índice leve no bundle; detalhes num arquivo guardado no aparelho; ilustrações guardadas ao serem vistas, com opção de baixar todas.
- Registro com nome em português, nome internacional, apelidos, grupo, músculos detalhados, equipamento, categoria, padrão de movimento, tipo de execução, forma de registro, ajuda frase a frase, fontes, mídia.
- Ids imutáveis, lápides e `replacedBy` para atualizar sem quebrar fichas, histórico e backups.
- Mínimo de 300 exercícios na T1, meta de ~500, com metas por região muscular.

## 4. Montagem de fichas (T2)

### 4.1 Navegação do Treino

Quatro seções, nesta ordem: **Hoje · Fichas · Histórico · Exercícios**.

```
Treino
[Hoje] Fichas  Histórico  Exercícios
┌───────────────────────────────────┐
│ Hoje · Dia B — Costas e bíceps    │
│ 6 exercícios · cerca de 55 min    │
│ [        Iniciar treino        ]  │
└───────────────────────────────────┘
Esta semana   S  T  Q  Q  S  S  D
              ●  ●  ○  ·  ·  ·  ·
Depois: Dia C — Pernas (quinta)
```

### 4.2 Editor da ficha (uma tela)

```
‹ Fichas                         ⋯
Hipertrofia ABC                      ← toque para renomear
( A Peito ) ( B Costas ) ( C Pernas ) ( + )
Peito, tríceps e ombros · ~50 min · seg e qui   ✎
┌───────────────────────────────────┐
│ ▣ Supino reto com barra        ≡  │  ← alça de arrastar
│   4 × 8–10 · 90 s · 60 kg         │
├───────────────────────────────────┤
│ ▣ Crucifixo inclinado          ≡  │  ← aberto
│   Série   Reps    Carga           │
│   Aquec.  12      20 kg       ×   │
│   1       8–12    24 kg       ×   │
│   2       8–12    24 kg       ×   │
│   + Série        Descanso 60 s ›  │
│   Juntar com o próximo · Trocar · Remover │
└───────────────────────────────────┘
[       + Adicionar exercícios       ]
```

- **Dias como abas** no topo, roláveis; "+" cria o próximo dia (A, B, C…). Nome do dia sugerido pelos grupos dos exercícios ("Peito, tríceps e ombros"), editável.
- **Cartão do exercício**: miniatura (ilustração ou mapa de músculos), nome e resumo. Tocar abre a edição **no próprio cartão** (um aberto por vez).
- **Séries como linhas**: repetições (fixa ou faixa) e carga opcional, com `Stepper`; aquecimento é uma marca na linha. Descanso, forma de registro, passo de carga e técnica ficam em "Mais opções".
- **Reordenar**: arrastar pela alça (o resto do cartão continua rolando a tela). Alternativas: "Mover para cima/baixo" e "Mover para outro dia" no menu do cartão, e teclado.
- **Bi-set**: "Juntar com o próximo" liga dois cartões com um traço rosa à esquerda.
- **Menu da ficha (⋯)**: duplicar ficha, duplicar dia, definir como ficha ativa, arquivar, excluir.
- Cada ação grava na hora (como hoje), com "Desfazer" no aviso das remoções.
- **Resumo da ficha**: séries por grupo muscular na semana (barra fina por grupo), calculado das fichas, sem meta inventada.

### 4.3 Adicionar exercícios

```
×  Adicionar ao Dia A
[ Buscar exercício…              ]
 Recentes · Favoritos · Todos
 Peito  Costas  Ombros  Bíceps  …     ← chips roláveis
 Barra  Halteres  Máquina  Polia  …
┌───────────────────────────────────┐
│ ▣ Supino inclinado c/ halteres  ⓘ ✓│
│   Peito · Halteres                │
│ ▣ Crucifixo na polia baixa      ⓘ ○│
└───────────────────────────────────┘
[     Adicionar 3 exercícios     ]
```

- Tela cheia, busca com foco imediato, sem acento, por nome, apelido ou nome em inglês.
- Grupo aberto mostra os músculos detalhados ("Peitoral superior").
- Seleção múltipla com contador no botão; ⓘ abre os detalhes sem perder a seleção.
- Ao adicionar: configuração preenchida com a última usada naquele exercício ou com os padrões do Treino; forma de registro vem da biblioteca.
- Busca sem resultado: "Criar exercício próprio com este nome", já com a sugestão "Basear em…".

### 4.4 Estados

- Sem ficha: "Monte sua primeira ficha" com um botão; sem sugestões de fichas prontas (nada inventado).
- Dia vazio: "Adicione os exercícios do Dia A".
- Carregamento: esqueletos com a altura final dos cartões (sem salto de layout).

## 5. Detalhes e ajuda do exercício (T3)

```
‹                          ☆  ⋯
[   ilustração início ↔ fim   ]   ou mapa de músculos
Supino reto com barra
Também: Supino reto · Bench press
Peito · Barra + banco · Composto · Empurrar na horizontal
Músculos   [frente | costas]  principal: peitoral médio
                              secundários: tríceps, deltoide anterior
Como fazer      1. … 2. … 3. …
Dicas · Erros comuns · Segurança   (só o que a fonte traz)
Seu histórico   último: 60 kg × 8 · recorde: 65 kg × 6   (T5)
Variações       Supino com halteres · no Smith · na máquina
Fonte: Free Exercise DB (domínio público) · ilustração: Everkinetic (CC BY-SA 4.0)
[        Adicionar à ficha        ]
```

## 6. Treino em andamento (T4)

```
Dia B — Costas e bíceps     23:41   [Finalizar]
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━  9 de 18 séries
┌ Remada curvada com barra          ⓘ ⋯ ┐
│ Série  Anterior   kg    reps     ✓    │
│ 1      60 × 10    60    10      [✓]   │
│ 2      60 × 9     [ ]   [ ]     [ ]   │
│ + Série · Nota                        │
└───────────────────────────────────────┘
┌ Puxada frente aberta   4 × 10–12 ›    ┐   ← fechado
──────── Descanso 1:12   −15  +15  Pular ────────
```

- **Iniciar**: pelo cartão "Hoje", por um dia da ficha ou "Treino livre" (sem ficha).
- **Coluna "Anterior"**: o que foi feito no último registro equivalente (ver 6.1); tocar copia para a série.
- **Marcar série**: grava na hora e inicia o descanso do exercício; desmarcar desfaz. Desde a Etapa 1 de 11/12/2026 não preenche mais nada sozinho: se faltar valor, pede confirmação (ver 6.1).
- **Descanso**: barra fixa embaixo, contagem pelo horário de término (correta mesmo com o app em segundo plano), ±15 s, pular; vibração ao terminar quando permitido; tela acesa conforme a preferência.
- **Durante o treino**: adicionar ou remover série, nota por série e por exercício, trocar exercício (variações primeiro), adicionar exercício avulso, reordenar, pausar.
- **Recuperação**: fechar o app não perde nada; ao abrir, "Treino em andamento" leva de volta.
- **Finalizar**: resumo (duração, séries, volume, recordes do dia), nota da sessão, e a pergunta "Atualizar a ficha com as cargas de hoje?", desmarcada por padrão.
- **Movimento**: o ✓ preenche em rosa em 180 ms, a barra de progresso avança em 600 ms, o descanso sobe de baixo; recorde ganha um selo discreto. Com "reduzir movimento", tudo instantâneo.

### 6.1 Integridade dos registros (Saiyan Project, Etapa 1, aprovada em 11/12/2026)

Regras em vigor. Valem para qualquer ficha, não só para o Saiyan Project.

- **Série registrada** (D2): concluída e com os valores que a medida pede.
  - Exercício com carga: carga **e** repetições. Carga zero é um valor válido.
  - Peso do corpo: repetições. A carga extra é opcional.
  - Tempo: segundos.
  - Unilateral: os dois lados.
  
  A regra é calculada na hora; nada novo é gravado no banco.
- **Série concluída sem registro**: concluída sem esses valores.
  - Ao tocar no ✓ com valor faltando, o app pergunta "Concluir sem registro?" e diz o que falta. "Voltar e preencher" não conclui nada.
  - Se você confirmar, a série fica feita e o descanso começa. Nenhum valor é inventado.
  - Na tela, a série aparece com "—" no lugar do ✓ e um aviso. Preencher depois a transforma em registrada.
  - Apagar um valor de uma série registrada a devolve a "sem registro".
- **Só séries registradas contam** em volume, séries, exercícios feitos, melhor série, recordes, estimativa, evolução, "Exercícios treinados" e no "Anterior". As sem registro aparecem à parte ("1 sem registro") no resumo, no histórico, na evolução e no cartão "Feito hoje". O aquecimento continua fora das contas.
- **Registro equivalente**: mesma ficha, mesmo dia e mesma ocorrência do exercício no dia (a 1ª vez que ele aparece, a 2ª…).
  - Rosca no Pull nunca alimenta a rosca do Upper, nem a de outra ficha.
  - Treino de ficha ou dia excluído (sem vínculo) nunca serve de Anterior.
  - Vale o treino concluído mais recente, antes do atual, que tenha ao menos uma série registrada daquele exercício. Treinos só com séries sem registro são pulados.
- **Sugestão de carga** (D1, alternativa A): ao abrir o treino, cada série recebe a carga da **mesma série** registrada no registro equivalente.
  - Ela aparece em cinza e o cartão explica de onde veio. Ao concluir a série, vale como confirmada.
  - Sem essa série registrada, vale a carga planejada na ficha, se você tiver posto uma. Se não houver, o campo fica vazio.
  - Nunca vem carga de outra série, de outro dia ou de série sem registro. Nenhuma progressão automática.
- **Repetições e segundos nunca são preenchidos.** A meta aparece só como dica, apagada, dentro do campo (ex.: "8–12").
- **"+ Série"** não copia a série de cima. Usa a mesma regra: a carga da mesma série no registro equivalente, se houver.
- **Validador** (autorizado em 11/12/2026): o validador das sessões (`records.ts`, usado pelo repositório e pela importação de backup) deixou de exigir repetições ou segundos em série concluída. É só uma regra a menos.
  - Banco, esquema, migrações, campos e formato do backup não mudaram.
  - Todo registro que era válido continua válido.
- **Registros antigos**: nada foi apagado nem reescrito.
  - Uma série antiga concluída sem carga num exercício com carga passa a ser **lida** como "sem registro" (D2). O dado gravado continua igual.
  - Treinos antigos de outras fichas ou dias deixam de servir de Anterior para o dia errado.

### 6.2 Rotina pronta e demonstrações (12/12/2026)

- **Rotina pronta "Push Pull Legs e Upper Lower".** É o seu programa no Lyfta, copiado como está lá em 12/12, e substitui o Saiyan Project em "Rotina pronta".
  - Os dias da ficha já vêm com os dias da semana: seg, ter, qua, sex e sáb.
  - Cardio (bicicleta e esteira) entra como exercício próprio por tempo, sem meta.
  - Os descansos são os que já existiam.
- **Boneco 3D, desenhado pelo app.**
  - **Esqueleto:** medidas fixas. A pose é dada por alvos: bacia, coluna, mãos e pés. Braços e pernas são resolvidos por cinemática inversa de dois ossos, então os ossos nunca mudam de tamanho e mãos e pés não saem dos apoios.
  - **Movimento:** quadros-chave com fase e duração; quando a reta não serve, um caminho próprio, como o arco do punho na rosca.
  - **Desenho:** canvas 2D com perspectiva, sem biblioteca, sem rede e sem mudança na CSP. Desde 12/12 (12:34), com profundidade por pixel (ver "Ângulos e músculos", abaixo).
  - **Destaques:** o músculo principal em rosa, os secundários em rosa claro e a trajetória em rosa com seta.
- **Fidelidade.** O movimento segue o texto da fonte da biblioteca, conferido por testes. Exercício sem fonte recebe texto escrito pelo Claude, marcado como tal.
- **Estado.** Todos estão "em desenvolvimento", ainda sem revisão profissional, e a tela diz isso.
- **Corpo (aprovado em 12/12, 02:24).** Boneco "esculpido": peças afinadas nas pontas, músculos desenhados por grupo (tronco, cabeça, braço, antebraço, coxa, perna) e na ordem certa para o ângulo da câmera, rosa de cor constante. A coluna pode dobrar (`bend`) para os abdominais.
- **Câmera.** Trocar de ângulo desliza em 0,6 s pelo caminho mais curto; ao soltar o dedo, o boneco continua girando um pouco e para sozinho; as setas giram 15°. Com "reduzir movimento", tudo é instantâneo.
- **Os 28 exercícios da rotina têm boneco** (12/12). Organização em `src/domain/training/demos/`: `push.ts` (Push e o peito do Upper), `pull.ts`, `legs.ts` (Legs e os dois hacks), `lower.ts`, `cardio.ts` (bicicleta e esteira, em velocidade constante). Cada demonstração declara quais articulações ficam paradas (`anchored`), e os testes conferem.
- **Física (12/12, 10:34).** `src/domain/training/demos/collision.ts` dá o volume do boneco (as medidas do desenho) e a distância até cada peça. Os testes conferem, em 49 momentos de cada ciclo:
  - nenhuma peça entra no corpo (estofado cede até 2,5 cm; o resto, até 1,2 cm; a mão envolve o que segura);
  - nenhuma peça que se move passa por outra, fora as juntas;
  - nada passa do chão;
  - todo estofado encosta no corpo em algum momento.

  O pé é desenhado do calcanhar à ponta, na altura da sola.
- **Ângulos e músculos (12/12, 12:34).** O desenho por camadas (as peças pintadas de trás para a frente, em grupos) trocava a ordem ao girar, e músculos sumiam ou apareciam de uma vez. Agora:
  - **profundidade por pixel** (`src/features/training/library/demoRaster.ts`): cada peça é uma forma 3D exata (esfera, cone de pontas redondas, cilindro e caixa) e cada pixel mostra a superfície mais perto da câmera. Um músculo só fica escondido quando alguma coisa está de fato na frente dele;
  - **músculos pintados na pele:** o corpo é todo cinza; cada músculo trabalhado é um volume que pinta de rosa a pele por onde passa. Os músculos que ficam por baixo de outra peça (as três cabeças do deltoide, o glúteo médio, a faixa do reto abdominal) ganham uma área de pintura própria, sem mudar o contorno do boneco;
  - o corpo, as medidas e a física continuam os aprovados;
  - a primeira vista da cadeira abdutora (Lado, 110°) e da mesa flexora (Diagonal, 310°) passou a olhar para o músculo principal.
- **Placa de vídeo, giro, músculos e setas (12/12, 18:56).**
  - **Desenho:** o boneco é desenhado na placa de vídeo (WebGL 2, `demoGL.ts`), em até 2× a resolução da tela (no máximo 3840 px de largura) e reduzido, com bordas lisas. O contorno é a própria peça, um pouco maior e escura, empurrada para trás. Sem WebGL 2, o app volta ao desenho no processador.
  - **Ritmo:** a resolução se ajusta ao ritmo dos quadros (2×, 1,5×, 1×, 0,75× ou 0,5×).
  - **Músculos:** o rosa tem borda nítida, com uma linha mais escura em volta, e os músculos do corpo ganham linhas finas onde saem do corpo. O stencil impede essas linhas na borda do boneco.
  - **Giro:** volta o giro arrastando, com embalo (`turntable.ts`). Os botões passam suavemente até o ângulo e as setas giram 30°.
  - **Setas:** a trajetória ganhou uma seta em cada ponta; a do sentido de agora fica cheia.
- **Boneco mais fino e 1080p (12/12, 18:28).**
  - **Corpo:** tronco, ombros, braços, antebraços, coxas e pernas mais finos (de 4% a 25%, conforme a peça). A física (`collision.ts`) acompanha as novas medidas; duas almofadas chegaram 1 cm mais perto do corpo para continuar encostando.
  - **Imagem:** canvas com até 1080 px de largura (e até 3× a densidade da tela). O boneco começa na resolução cheia e desce até a metade, aos poucos, quando o aparelho passa de 15 ms por quadro; volta a subir quando sobra tempo. Contorno, grade e setas acompanham a resolução.
- **Bonecos em 2D (12/12, 16:37).**
  - **Visual:** desenho chapado (sem luz e sem sombra), contorno de 2 px, o lado de lá do corpo num tom mais escuro (só quando visto de lado) e câmera sem perspectiva.
  - **Ângulos:** fixos, em Lado, Frente e Trás; o primeiro é o que mais mostra o músculo principal. A troca é pelos botões, pelas setas ou deslizando, sem giro.
  - **Cores:** fixas; o esforço saiu.
  - **Velocidade:** de 8 a 12 ms por quadro no computador de testes.
- **Músculos certos, esforço e FPS (12/12, 16:03; o esforço saiu às 16:37).**
  - **Cores:** cada demonstração tem a sua classificação de principal e secundários (`worked`), e é ela que pinta o boneco. A ajuda continua com a lista da fonte, e a legenda mostra o nome de cada músculo pintado.
  - **Pintura no lugar:** panturrilha só atrás da perna, adutores na parte de dentro da coxa, trapézio de cima entre o pescoço e o ombro.
  - **Esforço:** cada fase tem um nível (`effort`, um por quadro-chave); o rosa forte acende no esforço e na contração.
  - **Movimento:** passa de uma pose à outra sem tranco.
  - **Boneco:** juntas arredondadas na luz e desenho a 3/4 da resolução em telas densas, com bordas suaves.
  - **FPS:** faixa exata das esferas e memória reaproveitada; de 13 a 16 ms por quadro no computador de testes (antes, de 17 a 24).
- **Estética antiga de volta (12/12, 15:53).** A seu pedido, o manequim da referência foi desfeito: corpo, luz, física e ângulos voltaram ao que estava aprovado. Ficou só a parte das cores:
  - rosa forte mais vivo;
  - rosa claro misturado com branco rosado;
  - passagem suave para a pele;
  - legenda com as duas cores.
- **Estética e cores (12/12, 13:27; desfeito às 15:53, menos as cores).** Boneco no estilo de manequim 3D, a partir de uma referência sua. As medidas do corpo novo estão em `collision.ts`, e nenhum aparelho mudou de lugar.
  - **Corpo:** músculos esculpidos em elipsoides, cabeça lisa sem rosto e short preto justo.
  - **Luz:** pele contínua nas emendas, sombra de contato, luz de estúdio que acompanha a câmera, contorno frio e brilho azul em volta do corpo.
  - **Rosa:** o forte é o rosa do Treino; o claro é o rosa misturado com branco. Os dois passam suavemente para a pele e aparecem por cima do short.
  - **Legenda:** a ajuda mostra as duas cores.
- **Crucifixo inverso (12/12, 10:34).** De frente para a máquina, com o peito no apoio, e o esforço é abrir os braços. Um teste impede que ele volte a parecer um voador.
- **Músculos em rosa.** Exercício da biblioteca: os músculos dela. Exercício próprio: os definidos na demonstração (supino deitado articulado e crucifixo inclinado) ou, senão, um músculo por grupo cadastrado. A flexora ajoelhada pinta só a perna que trabalha.
- **Textos.** Os 20 da biblioteca usam a descrição da fonte (Free Exercise DB ou wger). Os 8 exercícios próprios usam texto escrito pelo Claude, marcado na tela: búlgaro, puxada aberta articulada, bicicleta, supino deitado articulado, crucifixo inclinado, esteira, flexora ajoelhada e abdominal deitado.

## 7. Histórico e evolução (T5)

- **Histórico**: sessões por semana (data, dia da ficha, duração, séries, volume); abrir mostra a sessão completa, com edição de horário e duração (funções já existem).
- **Por exercício**: lista das execuções, melhor série, recordes (maior carga, mais repetições numa carga, maior volume) e gráfico simples da carga máxima ou do volume por sessão. Estimativa de 1RM (Epley) só se ativada nas preferências e rotulada como estimativa.
- **Por dia** (D3, Etapa 1 de 11/12/2026): cada execução mostra dia e ficha ("1 série, Pull · Saiyan Project", com "+N sem registro" quando houver). Quando o exercício foi feito em mais de um dia, há filtro "Todos os dias", "Pull", "Upper"…, que filtra a lista e os recordes. Dias com o mesmo nome em fichas diferentes levam o nome da ficha no filtro.
- **Semana**: séries por grupo muscular feitas na semana.
- Sem metas ou recomendações automáticas de carga (não previstas).

Isso revê a decisão D6 ("sem histórico avançado nem gráficos por ora"); ver decisão T-D5.

## 8. Linguagem visual e movimento

- **Mantido da R0**: preto `#000000`, grafites 1 a 3, linhas, branco e cinza do texto, rosa `#ff4f9a` como `--area` do Treino, Fira Sans 400/500/600, raios 12/20/24/pílula, `--dur` 180 ms e `--dur-fill` 600 ms.
- **Componentes novos** (todos com tokens existentes): `ExerciseThumb` (miniatura: ilustração ou mapa), `BodyMap` (frente/costas, principal em rosa, secundários em rosa translúcido), `FilterChips`, `ReorderList` (alça + teclado), `SetRow` (planejamento e sessão), `RestBar`, `DayTabs`.
- **Movimento**: só `transform` e `opacity`. Cartão que abre: altura animada por `grid-template-rows` 0fr → 1fr. Mudança de dia: deslize horizontal curto. Seletor: sobe da base. Ilustração: alternância suave entre início e fim. Tudo zerado com `prefers-reduced-motion`.
- **Toque**: alvos de no mínimo 44 px; números grandes nos campos de carga e repetições (teclado numérico).
- **Responsivo**: celular primeiro (360 px); em tela larga, lista e detalhes lado a lado no editor e na biblioteca.
- Referências estudadas (Lyfta, Hevy, Strong, StrengthLog): servem para entender o que torna o registro rápido (anterior ao lado, ✓ grande, descanso automático). Os componentes e a composição do ASCEND são próprios.

## 9. Dados e compatibilidade

- **Nenhuma etapa de T1 a T5 precisa de nova versão do banco.** A biblioteca não mora no banco; fichas, sessões e preferências já têm os campos necessários (incluindo notas da sessão, bi-set por `pairedWithNext`/técnica, favoritos, recentes e última configuração).
- **Única mudança de regra prevista**: aceitar os novos equipamentos (seção 4.3 da arquitetura) nas validações dos exercícios próprios e das sessões. É aditiva: tudo o que existe continua válido. Pede sua aprovação (T-D3).
- Se alguma etapa revelar a necessidade de um campo novo, ela para e pede autorização antes de mexer no banco, com migração testada de ida e volta e backup.
- Backups antigos continuam restauráveis em todas as etapas (teste obrigatório em cada uma).
- **Etapa 1 do Saiyan Project (11/12/2026)**: só o validador de sessões ficou mais tolerante (série concluída sem repetições ou segundos), com sua autorização; ver 6.1. Banco (esquema 5), migrações e formato do backup sem mudança.

## 10. Etapas

Cada etapa: implementação → testes (`npm test` completo) → relatório → PROGRESS → prévia atualizada → **para e espera sua avaliação**. Sem commit, merge, publicação ou deploy sem autorização específica.

### T1 — Biblioteca oficial e estrutura de dados

- **Objetivo**: biblioteca curada no app, com o modelo novo e a busca melhorada.
- **Entregas**: gerador `tools/exercises/`; tipos ampliados; taxonomia (músculos, equipamentos, padrões); ≥ 300 exercícios completos (meta 500) com nomes brasileiros, apelidos, classificação, ajuda frase a frase e fontes; busca com apelidos, nome em inglês e ordem por relevância; créditos em Ajustes → Sobre. As telas atuais passam a mostrar a biblioteca (sem redesenho ainda).
- **Critérios de aceitação**: ≥ 300 exercícios e todas as metas mínimas por região da tabela 13 da arquitetura; nenhum nome ou apelido duplicado; todo exercício com fonte, licença, grupo, músculo principal, equipamento, padrão e forma de registro; nenhuma frase de ajuda sem origem; busca acha "supino reto", "puxada", "voador", "stiff", "pulldown" e "rosca martelo"; backup antigo restaura; app abre e funciona offline; tamanho do índice ≤ 150 KB.
- **Testes**: unitários de integridade da biblioteca (gerados e conferidos), busca e ranking, backup com ids da biblioteca; e2e de busca e de adicionar exercício da biblioteca a uma ficha; teste offline.
- **Riscos**: volume de curadoria; qualidade da tradução; conflitos de classificação (16% nas fontes).
- **Dependências**: aprovação de T-D2, T-D3 e T-D7.
- **Situação (07/12/2026):** implementada e aguardando avaliação. 360 exercícios; todos os critérios atendidos, menos o mínimo de **adutores (3 de 4)**, por falta de conteúdo licenciado (exceção registrada no gerador; decisão pendente). Diferenças em relação ao planejado: a curadoria ficou em `tools/exercises/curadoria/*.ts` (e não num `curadoria.json`); `trainingValidators.ts` e `records.ts` não precisaram mudar (os equipamentos novos já são aceitos pela lista ampliada e o código do backup ficou intocado); a mensagem "Atualize o app para restaurar este backup" ficou pendente. Detalhes: [`biblioteca-exercicios.md`](biblioteca-exercicios.md) e `PROGRESS.md`.

### T2 — Montagem de fichas

- **Objetivo**: montar e editar fichas numa tela só, rápido no celular.
- **Entregas**: seções Hoje · Fichas · Histórico · Exercícios; editor com dias em abas; cartões com edição no lugar; seletor com seleção múltipla e filtros; arrastar para reordenar; mover entre dias; duplicar ficha e dia; bi-set; resumo de séries por grupo.
- **Critérios**: criar ficha com 2 dias e 10 exercícios sem sair do editor; editar séries de um exercício com no máximo 2 toques após abrir a ficha; reordenar por arrasto e por menu; nada perdido ao sair; fichas da Etapa B abrem iguais; leitor de tela anuncia mudanças de ordem.
- **Testes**: unitários das novas funções (mover entre dias, reordenar por índice, nome sugerido do dia); e2e de criação completa, arrasto com toque, reordenar por menu, duplicar, desfazer remoção; 360 px e tela larga.
- **Riscos**: conflito entre rolar e arrastar no Android; regressão nas fichas existentes.
- **Dependências**: T1.

### T3 — Detalhes, ajuda e demonstrações

- **Objetivo**: página do exercício completa e visual.
- **Entregas**: tela de detalhes (seção 5); mapa de músculos (contorno MIT redesenhado); ilustrações revisadas de início e fim, recoloridas; alternância animada; guarda no aparelho ao ver e opção de baixar todas; variações; biblioteca completada até ~500, se a T1 ficar abaixo.
- **Critérios**: todo exercício com mapa de músculos; toda ilustração exibida com crédito e licença e revisada; nenhuma ilustração em quadro errado; offline com e sem download completo; "reduzir movimento" respeitado.
- **Testes**: unitários do mapa (todo músculo tem região), da validação de mídia; e2e dos detalhes, do download e do uso offline.
- **Riscos**: peso das ilustrações; inconsistência dos quadros.
- **Dependências**: T1 (T2 recomendada).

### T4 — Treino em andamento

- **Objetivo**: executar o treino inteiro no app.
- **Entregas**: tela da sessão (seção 6), descanso, anterior, notas, trocar e adicionar exercício, pausar, recuperar, finalizar com resumo e atualização opcional da ficha; atalho "Iniciar" na seção Hoje.
- **Critérios**: treino de 6 exercícios registrado só com toques no ✓ e ajustes de carga; descanso certo após 10 min em segundo plano (relógio simulado); fechar e reabrir no meio não perde séries; duas abas não sobrescrevem a sessão; finalizar aparece no histórico e na semana.
- **Testes**: unitários de trocar/adicionar/reordenar na sessão e de recordes; e2e com relógio controlado (descanso, pausa, recuperação, finalização).
- **Riscos**: temporizador em segundo plano; tela acesa não suportada; toques acidentais.
- **Dependências**: T2.
- **Situação (08/12/2026):** uma versão essencial veio antes, com o Saiyan Project, a seu pedido. Ela tem: tela da sessão, anterior, + e − série, descanso com ±15 s e "Pular", pausar, recuperar, finalizar com resumo, descartar e "Iniciar" na semana e no dia. Continua para a T4: trocar, adicionar e reordenar exercício durante o treino; notas na tela; atualização opcional da ficha; tela acesa; som do descanso; teste de duas abas pela interface. Ver `PROGRESS.md`.

### T5 — Histórico e evolução

- **Objetivo**: ver o que foi feito e como evoluiu.
- **Entregas**: seção Histórico; detalhe da sessão; página de evolução por exercício com recordes e gráfico simples; séries por grupo na semana.
- **Critérios**: números conferidos contra sessões de teste conhecidas; gráfico só com dados reais; estimativa rotulada; edição de horário reflete no histórico.
- **Testes**: unitários de recordes e agregações semanais; e2e do histórico com sessões gravadas.
- **Riscos**: desempenho com muitas sessões (resolvido com o índice `by_exercise`, que já existe).
- **Situação (08/12/2026):** uma versão essencial veio antes, com o Saiyan Project. Ela tem: a seção Histórico com os 200 treinos mais recentes, o detalhe da sessão e a evolução por exercício, com maior carga, mais repetições e a melhor série de cada treino. Continua para a T5: gráfico, selo de recorde, séries por grupo na semana e edição de horário e duração na interface.
- **Dependências**: T4; decisão T-D5.

### T6 — Refinamento visual, responsividade e testes finais

- **Objetivo**: acabamento e confiança.
- **Entregas**: revisão de espaçamentos, estados vazios e de carregamento, microinterações, acessibilidade (contraste, foco, leitor de tela), desempenho (busca, listas longas), capturas em `docs/capturas/treino-v2`, prévia final.
- **Critérios**: auditoria de acessibilidade sem falhas graves; nenhuma animação fora de `transform`/`opacity`; 360 px a desktop sem quebra; suíte completa aprovada.
- **Dependências**: T1 a T5.

## 11. Riscos técnicos e soluções

| Risco | Solução |
| --- | --- |
| Curar 500 exercícios com qualidade | Gerador com verificações que impedem gerar algo incompleto; curadoria em lotes por região; aceite da T1 com ≥ 300 e o restante na T3 |
| Tradução e nomenclatura | Original guardado frase a frase; glossário de termos; amostra para você revisar no relatório da T1 |
| Fontes discordam do músculo principal (16%) | Regra de desempate registrada (Free Exercise DB > Everkinetic > wger, conferido pelo padrão de movimento); conflito anotado na curadoria |
| Obrigações da CC BY-SA | Dados e desenhos adaptados em arquivos próprios, sob a mesma licença; créditos em cada exercício e em Ajustes |
| Tamanho do app e offline | Índice leve, detalhes num arquivo guardado, ilustrações sob demanda com download opcional; limite de tamanho conferido no build |
| Ilustrações inconsistentes | Revisão quadro a quadro; reprovado não entra; mapa de músculos como padrão |
| Ids mudando durante a curadoria | Ids congelados no primeiro lote; teste com a lista de ids publicados, que nunca podem sumir |
| Arrastar × rolar no Android | Arrasto só pela alça (`touch-action: none` nela); alternativas por menu e teclado; e2e com toque |
| Descanso em segundo plano | Horário de término (já existe); vibração e conferência ao voltar ao app |
| Perder séries ao fechar o app | Gravação a cada ação com revisão (já existe); e2e de recarga no meio do treino |
| Regressão em fichas, sessões e backups existentes | Modelo de dados mantido; testes com fixtures da Etapa B; restauração de backup antigo em toda etapa |
| Parecer cópia da Lyfta | Só o fluxo como referência; componentes, textos e ícones próprios |
| Animações pesadas em celular simples | Só `transform`/`opacity`, sem bibliotecas de animação; redução de movimento respeitada |

## 12. Decisões para você

| Id | Pergunta | Proposta |
| --- | --- | --- |
| T-D1 | Quando retomar a Rotina (R1)? | Depois da T6 (o Treino inteiro primeiro) |
| T-D2 | Aceite da T1 | ≥ 300 exercícios completos; o que faltar para ~500 entra na T3 |
| T-D3 | Novos equipamentos aceitos nas validações (aditivo, sem migração) | Aprovar |
| T-D4 | Ilustrações | Guardar ao ver + "Baixar todas" em Ajustes (em vez de baixar tudo na instalação) |
| T-D5 | Histórico e gráficos | A T5 revê a D6: histórico completo e gráfico simples com dados reais |
| T-D6 | Seções do Treino | Hoje · Fichas · Histórico · Exercícios |
| T-D7 | Licença dos dados e desenhos adaptados | Aceitar CC BY-SA 4.0 para a biblioteca, com créditos visíveis |

**07/12/2026, 15:38: T-D1 a T-D7 aprovadas como propostas acima** (registro da sua mensagem: "elas já foram aprovadas anteriormente"; não devem ser rediscutidas).

**Sequência aprovada na mesma data** (junto com as demonstrações 3D, ver [`demonstracoes-3d-viabilidade.md`](demonstracoes-3d-viabilidade.md)): 1) concluir a **T1**; 2) fundação 3D e protótipo de cinco exercícios, isolados do app; 3) avaliar os cinco; 4) continuar **T2** e **T3**; 5) integrar o visualizador 3D depois da T3; 6) expandir as demonstrações aos poucos. O 3D não pode atrasar o Treino. Fora dessa autorização: three.js no app principal, banco e migrações sem autorização específica, Alimentação, Rotina, Início, sistema de backup, publicação, commit, push e merge.

## 13. Arquivos por etapa

| Etapa | Novos | Alterados | Removidos ou substituídos |
| --- | --- | --- | --- |
| T1 | `tools/exercises/` (`sources/`, `curadoria.json`, `rules.ts`, `build.ts`, `README.md`); `src/domain/training/taxonomy.ts`; `src/data/exercises/libraryIndex.ts` (gerado); `public/library/exercicios-<versão>.json` (gerado); `public/licenses/CC-BY-SA-4.0.txt`; `tests/unit/exercise-library-data.test.ts` | `src/domain/training/types.ts`, `library.ts`, `records.ts`; `src/data/exercises/library.ts`; `src/data/backup/trainingValidators.ts` (equipamentos, mensagem); `src/features/training/library/ExerciseBrowser.tsx`, `ExerciseHelpSheet.tsx`; `src/features/settings/AboutSection.tsx`; `tools/build.ts`; `tests/unit/training-library.test.ts`, `backup-training.test.ts`; `tests/e2e/training.test.ts`; `package.json` (versão) | — |
| T2 | `src/features/training/programs/ProgramEditor.tsx`, `DayTabs.tsx`, `ProgramExerciseCard.tsx`, `SetPlanEditor.tsx`; `src/features/training/library/ExercisePicker.tsx`; `src/features/training/shared/ReorderList.tsx`; `src/features/training/today/TodaySection.tsx`; `src/ui/components/FilterChips.tsx`; `tests/e2e/training-programs.test.ts` | `src/features/training/TrainingScreen.tsx`, `state.ts`, `Training.css`; `src/domain/training/program.ts`; `src/app/router.ts` (seção `hoje`); `tests/unit/training-domain.test.ts`; `tests/e2e/training.test.ts` | `programs/ExerciseConfigSheet.tsx`, partes de `programs/Sheets.tsx` e `ProgramsSection.tsx`, `MoveButtons` de `shared/Rows.tsx` (funções preservadas no editor novo) |
| T3 | `src/features/training/library/ExerciseDetail.tsx`, `ExerciseMedia.tsx`, `ExerciseThumb.tsx`; `src/ui/components/BodyMap.tsx`, `bodyMapPaths.ts`; `public/library/img/*`; `public/licenses/body-highlighter-MIT.txt`; `tests/e2e/training-library.test.ts` | `tools/exercises/*`; `tools/build.ts` (ilustrações fora do precache, lista para download); `src/app/pwa.ts` e service worker (guardar ilustrações); `src/features/settings/TrainingPrefsSection.tsx`; `src/domain/training/library.ts` (`mediaProblem`) | `library/ExerciseHelpSheet.tsx` (vira a tela de detalhes) |
| T4 | `src/features/training/session/SessionScreen.tsx`, `SessionExerciseCard.tsx`, `SetRow.tsx`, `RestBar.tsx`, `FinishSheet.tsx`; `tests/e2e/training-session.test.ts` | `src/domain/training/session.ts` (trocar, adicionar, reordenar), `history.ts` (recordes); `src/data/repositories/trainingRepository.ts` (sem mudança de esquema); `src/app/browserApis.ts`; `src/features/training/TrainingScreen.tsx`, `state.ts`; `tests/unit/training-domain.test.ts` | — |
| T5 | `src/features/training/history/HistorySection.tsx`, `SessionDetail.tsx`, `ExerciseProgress.tsx`, `ProgressChart.tsx`; `tests/e2e/training-history.test.ts` | `src/domain/training/history.ts` (agregações semanais); `src/features/training/TrainingScreen.tsx`; `tests/unit/training-domain.test.ts` | — |
| T6 | `tools/screenshots-treino.ts`; `docs/capturas/treino-v2/*` | CSS do Treino e componentes novos; testes de responsividade e acessibilidade; `PROGRESS.md` | — |

Arquivos fora do Treino (Início, Alimentação, Rotina, Ajustes gerais) não são tocados, exceto `AboutSection.tsx` (créditos) e `TrainingPrefsSection.tsx` (preferências do próprio Treino).
