# ASCEND — Fase 2: Treino (auditoria e planejamento)

Versão 1, 03/12/2026. Status: **aguardando aprovação; nada implementado.**

> **Mudança de escopo decidida pelo proprietário (03/12/2026).** O Treino deixa de ser um registro rápido de atividades feitas em outro app ("não substitui o app de treino", Etapa 1) e passa a ser um **sistema completo de musculação**: montar fichas, executar o treino dentro do ASCEND, consultar a ajuda de cada exercício e acompanhar a evolução. As regras de XP e de saúde da Etapa 1 continuam valendo.

## 1. Auditoria: estado real

### 1.1 Módulo Treino hoje

| Arquivo | O que faz | Destino |
| --- | --- | --- |
| `src/features/training/TrainingScreen.tsx` | Cabeçalho com o subtítulo "O detalhe continua no seu app de treino", a semana atual e um estado vazio "Em construção" | Reescrito: o subtítulo contradiz a nova decisão |
| `src/features/training/WeekStrip.tsx` | 7 dias da semana atual (lógica de `weekOf`), hoje destacado, marca de atividade sempre vazia | Evoluído: realizado, planejado, sem treino, toque abre o dia |
| `src/features/training/WeekStrip.css` | Grade de 7 colunas, marca vazia | Evoluído |

Não existe nenhum dado de treino: nem store, nem domínio, nem rota interna. O Início mostra o texto fixo "Nenhuma atividade registrada", e o ícone do Treino (`LuDumbbell`) já existe.

### 1.2 Arquitetura disponível para reaproveitar

| Peça | Onde | Uso no Treino |
| --- | --- | --- |
| Dia lógico com virada às 04:00, semanas com início configurável | `src/domain/time/dates.ts` (`logicalDayKey`, `weekOfKey`, `weekdayOrder`) | Data de cada sessão e visão semanal, sem regra própria |
| IndexedDB com migrações versionadas e transação atômica | `src/data/db/` (esquema atual: 4) | Migração v5 com as stores do Treino |
| Backup com verificação SHA-256, validação por store, verificação cruzada e conversão de backups antigos | `src/data/backup/` | Novas stores, validadores e referências |
| Padrão de repositório e de estado (store + hooks) | `nutritionRepository.ts`, `features/nutrition/state.ts` | `trainingRepository.ts` e `features/training/state.ts` no mesmo formato |
| Catálogo embutido gerado de fontes conferidas | `tools/catalog/`, `src/data/catalog/` | Mesmo processo para a biblioteca de exercícios |
| Folhas com voltar do Android e folhas aninhadas | `BottomSheet`, `ConfirmSheet`, `sheetHistory.ts` | Editores, busca, ajuda e confirmações |
| Campos, escolhas e listas | `TextField`, `NumberField`, `SearchField`, `SegmentedControl`, `Chip`, `ChoiceGrid`, `WeekdayPicker`, `GroupedList`, `ListRow`, `SectionTabs`, `EmptyState` | Formulários e listas do Treino |
| Gráfico com tabela acessível | `WeekBars` | Modelo para o gráfico de evolução |
| Contenção de erro por tela, avisos | `ErrorBoundary`, `showToast` | Iguais |
| Rotas por hash com sub-seções | `src/app/router.ts` | `#/treino/fichas`, `#/treino/sessao` etc. |
| Testes: unitários (Node), integração no Chrome (harness), E2E com relógio simulado, auditoria de layout | `tests/` | Novas suítes, mesmos utilitários |

### 1.3 Integração futura (XP, missões, calendário, painel)

- **XP e atributos (Fase 4)** serão **derivados** dos registros, nunca acumulados à parte (risco R4 do plano). Por isso editar ou excluir uma sessão não deixa nada inconsistente: tudo o que depende dela é recalculado na leitura.
- **Regras preservadas, sem alteração:**
  - o XP não cresce com duração, volume, número de séries, carga ou peso corporal;
  - sessões intensas: a 1ª do dia vale 100%, a 2ª vale 50% e a 3ª em diante não rende;
  - até 6 sessões intensas por semana contam, e o 7º dia seguido sem descanso não rende;
  - o descanso também é valorizado;
  - nada incentiva treinar todo dia ou fazer sessões extras.
- **Ponto de conexão:** uma função pura `trainingFacts(sessões)` devolve, para cada sessão **concluída**: o dia lógico, a hora de término, o tipo "musculação" (sessão intensa), os exercícios com carga registrada e se há observação. O motor de XP só lê isso. Nenhuma tela desta fase mostra XP.
- **Progressão de carga** (Fase 4, regra já definida na Etapa 1): a carga sobe com repetições iguais ou maiores, ou as repetições sobem com a mesma carga. As séries guardam carga, repetições e conclusão por exercício, o que basta para essa detecção.
- **Calendário, Rotina e missões** consultam o repositório do Treino (sessões por intervalo de dias), sem importar telas nem estado do Treino. A dependência vai sempre de fora para dentro do domínio, sem ciclo.
- **Início:** lê o estado do Treino (sessão em andamento, concluída hoje, planejada, próxima).

## 2. Biblioteca de exercícios: fontes e licenças

Pesquisa feita em 03/12/2026:

| Fonte | Licença | Conteúdo | Uso proposto |
| --- | --- | --- | --- |
| **Free Exercise DB** (`yuhonas/free-exercise-db`, GitHub) | Domínio público (Unlicense, conferida no arquivo LICENSE.md) | 876 exercícios, 584 de força. Cada um tem nome, músculos principais e secundários, equipamento, força (empurrar/puxar/estático), mecânica (composto/isolado) e instruções em inglês. Cobre os exercícios comuns de academia (supino, agachamento, leg press, cadeira extensora, mesa flexora, puxada, remadas, elevação lateral, stiff, hip thrust, prancha…) | **Base da biblioteca** |
| Imagens do Free Exercise DB | **Licença não declarada.** O mantenedor admite que a informação ainda falta | Fotos | **Não usar** |
| wger | Conteúdo em CC BY-SA, por exercício, com autor | Descrições colaborativas, algumas em português | Não usada na v1: a API recusou leitura automatizada, e o compartilhamento pela mesma licença complica a mistura. Possível fonte futura |
| Bases comerciais (ExerciseDB, RepDB, Gym visual) | Uso restrito, mídia com direitos | — | Não usar |

**O que os dados do Free Exercise DB permitem preencher, sem inventar.** Nos 657 exercícios de força, powerlifting e levantamento olímpico:

| Seção da página de ajuda | O que a fonte tem |
| --- | --- |
| Posição inicial | Frase explícita "This will be your starting position" em 563 deles |
| Movimento e finalização | Os passos seguintes |
| Dicas | Frases "Tip:" em 222 |
| Cuidados | Frases "Caution:" em poucos (4) |
| Erros comuns | Quase nenhum |

**Proposta:**

1. **Curadoria de cerca de 150 exercícios** comuns em academias brasileiras. Cada um recebe:
   - nome em português e nomes alternativos usados no Brasil (supino reto com barra; cadeira extensora; mesa flexora; puxada frontal…);
   - grupo muscular, músculos secundários e equipamento, por um glossário fixo de tradução;
   - tipo de movimento e forma de registro (carga + repetições, repetições, tempo).
2. **Tradução frase a frase, fiel ao original, guardando o original junto.** Na página de ajuda, "Ver texto original" mostra o inglês, e cada frase traduzida aponta para a frase de origem. Um teste confere essa correspondência. A fonte e a licença aparecem em cada exercício.
3. **Seções classificadas só por marcadores explícitos** do texto: posição inicial, passos, finalização, "Tip" para dicas, "Caution" para cuidados. O que a fonte não diz aparece como **"Ainda não cadastrado"**, em vez de texto inventado. Na prática, quase todos os exercícios ficam sem "Erros comuns".
4. **Variações relacionadas:** outros exercícios da biblioteca do mesmo grupo de movimento (supino com barra ↔ supino com halteres ↔ supino inclinado). É um agrupamento por nome feito na curadoria, sem afirmação biomecânica.
5. **Aviso de segurança fixo, escrito pelo ASCEND,** em toda página: o conteúdo é educativo e não substitui orientação profissional; em caso de dor, desconforto ou dúvida sobre a execução, interromper e procurar um profissional. Sem promessas de resultado.
6. **Sem imagens na v1.** Uma ilustração própria pode vir depois, por arquivo e sem mexer no código.
7. Tudo embutido e offline, gerado por `tools/exercises/build.ts`, como no catálogo de alimentos. Fontes, licenças e método em `docs/fontes-exercicios.md`.

**Limite que precisa ficar claro:** nenhuma base aberta encontrada é revisada por profissionais. O que dá para garantir é origem documentada, licença compatível, tradução fiel e verificável e nenhum acréscimo. Se você quiser conteúdo revisado por um profissional, o caminho é revisar a lista curada antes da Etapa B. O app permite marcar o exercício como revisado depois.

## 3. Arquitetura proposta

Mesma separação da Alimentação: domínio puro (testável em Node), persistência (IndexedDB), estado da tela e componentes pequenos.

```
tools/exercises/            fonte copiada (subconjunto do Free Exercise DB), curadoria, glossário, gerador e conferência
src/data/exercises/         biblioteca gerada (carregada sob demanda, ver R5)
src/domain/training/
  types.ts                  tipos e validação dos registros
  library.ts                exercícios da biblioteca + personalizados, busca sem acentos, filtro por grupo
  exercises.ts              exercício personalizado: formulário, validação, exclusão segura
  program.ts                fichas, dias e exercícios da ficha: criar, editar, duplicar, reordenar, validar séries e repetições
  session.ts                iniciar (cópia do dia da ficha), registrar séries, pausar, retomar, finalizar, editar, duração
  timer.ts                  descanso por horário de término (nunca por contador)
  schedule.ts               planejado × realizado na semana, treino de hoje, próximo treino
  history.ts                histórico, histórico por exercício, séries do gráfico, carga máxima estimada (rotulada)
  facts.ts                  ponto de conexão com o futuro motor de XP
src/data/repositories/trainingRepository.ts
src/features/training/
  state.ts                  store, carregamento, ações e hooks
  TrainingScreen.tsx        seções: Semana, Fichas, Histórico, Exercícios
  week/                     WeekStrip (evoluído), folha do dia
  programs/                 lista de fichas, editor de ficha, editor de dia, configuração do exercício
  library/                  busca com grupos, página de ajuda, exercício personalizado
  session/                  tela do treino, linha de série, descanso, visão geral, finalização, retomada
  history/                  histórico, detalhe da sessão, evolução do exercício
src/ui/components/          Stepper (− valor +), LineChart (SVG + tabela acessível), ReorderButtons
```

**Arquivos alterados:**

| Arquivo | Motivo |
| --- | --- |
| `src/data/db/schema.ts`, `migrations.ts` | Stores e migração v5 |
| `src/data/backup/validators.ts` | Validação e referências do Treino |
| `src/features/backup/backupActions.ts` | Nomes das novas stores na prévia da importação |
| `src/app/router.ts` | Seções `#/treino/...` e a rota da sessão |
| `src/app/services.ts`, `boot.ts` | Repositório do Treino e recuperação da sessão em andamento |
| `src/features/home/HomeScreen.tsx`, `nextStep.ts` | Resumo real do Treino |
| `src/ui/icons.ts`, `src/ui/index.ts` | Ícones e componentes novos |
| `tests/e2e/responsive.test.ts` | Largura de 430 px |
| `PROGRESS.md`, `README.md` | Documentação |

Nenhum arquivo da Alimentação muda, exceto o que é compartilhado (roteador, backup, Início), sempre com teste de regressão.

## 4. Modelo de dados

```ts
type ExerciseId = string;            // "lib:<slug>" (biblioteca) ou "own:<uuid>" (personalizado)
type Measure = "carga-reps" | "reps" | "tempo";
//  carga-reps: carga + repetições | reps: peso corporal (carga extra opcional) | tempo: segundos (prancha)
type Technique = "normal" | "unilateral" | "drop-set" | "bi-set" | "rest-pause" | "isometria";

interface CustomExercise {            // store customExercises
  id; name; searchKey; altNames: string[]; group: MuscleGroup; secondary: MuscleGroup[];
  equipment: Equipment; measure: Measure; notes: string;
  createdAt; updatedAt; deletedAt: string | null;   // excluído com histórico: some da busca, o registro fica
}

interface TrainingProgram {           // store trainingPrograms (uma ficha = um documento)
  id; name; description; archived: boolean;
  days: ProgramDay[];                 // ordem = ordem da ficha; quantidade livre
  createdAt; updatedAt;
}
interface ProgramDay {
  id; name; weekdays: number[];       // opcional: dias da semana em que é planejado
  estimatedMinutes: number | null;    // informativo
  exercises: ProgramExercise[];       // ordem = ordem de execução
}
interface ProgramExercise {
  id; exerciseId; measure: Measure; technique: Technique; restSec: number; notes: string;
  sets: PlannedSet[];                 // iguais por padrão; editáveis um a um
}
interface PlannedSet { warmup: boolean; target: { min: number; max: number } | null; load: number | null }
//  target: repetições (ou segundos, se tempo); min = max para meta fixa

interface TrainingSession {           // store trainingSessions
  id; dayKey;                         // dia lógico do início (virada às 04:00)
  status: "em-andamento" | "pausada" | "concluida";
  programId: string | null; programName: string; dayId: string | null; dayName: string;   // cópia: a ficha pode mudar
  startedAt; finishedAt: string | null;
  pauses: { from: string; to: string | null }[];
  durationSec: number | null;         // calculada ao finalizar: término − início − pausas
  current: number;                    // exercício em foco (retomar no mesmo ponto)
  rest: RestTimer | null;             // descanso em curso, sobrevive a recarregar
  exercises: SessionExercise[]; exerciseIds: string[];   // exerciseIds alimenta o índice por exercício
  notes: string; createdAt; updatedAt;
}
interface SessionExercise {
  key; exerciseId; name; group; equipment; measure; technique; restSec; notes;   // cópia da ficha
  planned: PlannedSet[]; sets: SessionSet[];
}
interface SessionSet { warmup: boolean; load: number | null; reps: number | null; seconds: number | null; done: boolean; doneAt: string | null; note: string }
interface RestTimer { endsAt: string | null; remainingSec: number | null; totalSec: number }   // pausado: endsAt nulo e restante guardado

interface TrainingPrefs { id: "prefs"; activeProgramId: string | null; loadStep: number; restAlert: { vibrate: boolean; sound: boolean }; keepScreenOn: boolean; updatedAt }
```

Decisões de modelagem:

- **Ficha como um documento** (dias e exercícios dentro). Ela é editada inteira, a gravação é atômica e reordenar é só trocar posições na lista.
- **Sessão como um documento** (exercícios e séries dentro). Cada série concluída grava a sessão inteira, o que torna a recuperação trivial. Um índice com várias entradas (`exerciseIds`) responde "últimas sessões deste exercício" sem varrer o histórico.
- **A sessão guarda uma cópia da ficha** (nomes, séries planejadas, descanso). Editar ou excluir a ficha depois não muda treinos já feitos.
- **Carga em kg com casas decimais.** Peso corporal não é pedido nem guardado: o exercício "reps" aceita só carga extra opcional.

## 5. Migração, backup e integridade

**Migração v5** (nova, sem tocar nas 1–4), dentro da transação de upgrade:

| Store | Chave | Índices |
| --- | --- | --- |
| `customExercises` | `id` | `by_searchKey` |
| `trainingPrograms` | `id` | — |
| `trainingSessions` | `id` | `by_day` (dayKey), `by_status` (status), `by_exercise` (exerciseIds, multiEntry) |
| `trainingPrefs` | `id` | — |

Nenhum registro existente muda. Backups das versões 1–4 recebem as stores novas vazias ao ser importados.

**Backup:** as quatro stores entram no backup, com validador estrito por registro (chaves conhecidas, tipos, datas, números ≥ 0, limites). A verificação cruzada recusa:

- exercício de ficha ou de sessão que não esteja na biblioteca nem nos personalizados do backup;
- sessão apontando para ficha que não existe (o vínculo vira nulo quando a ficha é excluída, e a cópia do nome fica);
- mais de uma sessão em andamento ou pausada;
- ficha ativa inexistente.

**Exclusões sem perder histórico:**

| O que é excluído | O que acontece |
| --- | --- |
| Ficha | Some da lista, e as sessões ficam com o nome copiado. A confirmação diz isso. **Arquivar** guarda a ficha sem mostrá-la |
| Exercício personalizado sem uso | Excluído de vez |
| Exercício personalizado usado em sessões | Marcado como excluído: sai da busca e das listas, o histórico continua legível |
| Exercício em uso numa ficha | Primeiro é preciso tirá-lo da ficha (o app mostra onde está) |
| Sessão | Confirmação; semana, histórico e evolução se recalculam na leitura |

## 6. Telas e fluxos

**Treino (aba)** tem quatro seções, como na Alimentação: **Semana**, **Fichas**, **Histórico** e **Exercícios**.

### 6.1 Semana (entrada da aba)

- Faixa da semana evoluída:
  - **realizado:** marca preenchida e número de sessões;
  - **planejado:** contorno com a letra ou o nome curto do dia da ficha;
  - **sem treino:** vazio;
  - **hoje:** destacado.
- Realizado e planejado têm formas e textos diferentes, e não só cores. Planejado nunca vira realizado sozinho.
- Tocar num dia abre a folha do dia: sessões feitas (com acesso ao registro) e o que estava planejado.
- Cartão principal, conforme o caso:
  - treino em andamento (Retomar);
  - concluído hoje;
  - planejado para hoje (Iniciar);
  - próximo treino da ficha ativa: o dia seguinte da sequência, depois do último realizado;
  - estado vazio "Monte sua ficha".
- Escolher outro dia da ficha ativa para treinar agora.

### 6.2 Fichas

- Lista de fichas (ativa no topo) e arquivadas recolhidas.
- Criar, renomear, descrever, duplicar, arquivar, excluir e definir como ativa.
- **Editor da ficha:**
  - dias em ordem livre, com quantidade livre e reordenação;
  - cada dia com nome, dias da semana opcionais e duração estimada opcional (informativa);
  - contagem de exercícios por dia.
- **Editor do dia:**
  - exercícios em ordem, com reordenar, remover e adicionar;
  - cada linha mostra séries × repetições e o descanso.
- **Configuração do exercício na ficha:**
  - séries;
  - meta de repetições fixa ou em faixa (8–12), ou de segundos;
  - descanso, tipo de execução e observações;
  - forma de registro;
  - "ajustar séries uma a uma" para pirâmide e aquecimento.
- Uma divisão (ABC, Push/Pull/Legs…) é só o nome que você dá. Não há modelos impostos.

### 6.3 Exercícios (biblioteca)

- Busca sem acentos e por nomes alternativos.
- Filtro por grupo muscular em chips, com uma linha de chips rolável.
- Cada linha mostra nome, grupo e equipamento.
- **Página de ajuda**, nas seções pedidas:
  - Identificação;
  - Execução (posição inicial, movimento, pontos importantes, finalização);
  - Orientações (dicas, erros comuns, cuidados);
  - Músculos trabalhados;
  - variações relacionadas, fonte e licença, "Ver texto original" e o aviso de segurança.
- Seções sem dado na fonte mostram "Ainda não cadastrado".
- Da ajuda dá para **adicionar à ficha** (quando aberta a partir do editor) e ver a **evolução** do exercício.
- **Exercício personalizado:** nome, nomes alternativos, grupo, secundários, equipamento, forma de registro e observações; editar e excluir conforme a seção 5.

### 6.4 Execução do treino

**Antes de começar:** nome do treino, exercícios em ordem, séries, repetições, descanso e o botão **Iniciar treino**. Iniciar cria a sessão com a cópia do dia da ficha.

**Tela do treino** (rota própria, pensada para uma mão e para ser usada entre séries):

1. **Topo:** nome do treino, tempo decorrido e progresso geral (séries concluídas de planejadas, em barra).
2. **Exercício atual** em destaque: nome, meta, tipo de execução, observações da ficha e botão de ajuda.
3. **Lista de séries do exercício.** Cada linha tem:
   - número;
   - "Anterior: 40 kg × 10", da última sessão com o exercício;
   - campo de carga (com − e +, passo configurável, padrão 1 kg; a carga anterior vem preenchida, sem aumento automático);
   - campo de repetições (ou segundos);
   - botão **Concluir**.
   Concluir dá um retorno visual curto e, se houver descanso, abre o temporizador. Séries concluídas continuam editáveis até finalizar. Também dá para adicionar ou remover uma série e anotar uma observação na série.
4. **Navegação:** anterior e próximo exercício (botões grandes na base), além da visão geral (folha com todos os exercícios e seu progresso, que permite pular para qualquer um).

O temporizador, a pausa e a finalização ficam nos sub-tópicos abaixo.

**Descanso:**

- Barra fixa acima da navegação com o tempo restante.
- Ações: pausar, −15 s, +15 s e **pular**.
- Nunca bloqueia: dá para registrar a próxima série com ele correndo.
- É calculado pelo **horário de término** guardado na sessão. Recarregar, trocar de aba ou bloquear a tela não o desregula.
- Ao terminar: vibração e som curto opcionais, só com o app aberto (limitação do PWA sem servidor, risco R3 da Etapa 1) e aviso visual.
- Tela acesa durante o treino (Wake Lock) como opção, onde o navegador permite.

**Pausar, retomar e recuperar:**

- Pausar congela o tempo do treino e o descanso. A sessão pausada aparece em Treino e no Início com "Retomar".
- Se o app fechar, a sessão continua salva: ao abrir, aparece o cartão "Treino em andamento".
- Se o treino ficou aberto por muito tempo sem atividade, a finalização sugere usar como término o horário da última série, para a duração não ficar absurda. Você decide.
- **Descartar** pede confirmação.

**Finalizar:**

- Resumo com séries concluídas, duração calculada (editável), horário e observações da sessão.
- Séries não concluídas ficam marcadas como não feitas, sem contar como feitas.
- Grava tudo e atualiza histórico, semana e Início.
- A duração é só informativa.

### 6.5 Histórico e evolução

- **Histórico:**
  - lista por semana (data, ficha e dia, exercícios, séries concluídas, duração, observações);
  - detalhe completo de cada sessão;
  - **editar** séries, cargas, repetições, observações, horário e duração;
  - **excluir** com confirmação.
- **Evolução do exercício** (pela ajuda, pelo histórico ou pela ficha):
  - últimas sessões com séries, cargas e repetições;
  - gráficos de **maior carga por sessão** e de **repetições**;
  - **carga máxima estimada** (fórmula de Epley), sempre com o rótulo "estimativa, não é medida real";
  - os gráficos só aparecem com ao menos 2 sessões, e cada um tem tabela acessível;
  - apresentação neutra: sem "recorde", cores de julgamento ou sugestão de aumentar carga.

### 6.6 Início

O resumo do Treino substitui o texto fixo e mostra, conforme o caso:

- treino em andamento (Retomar);
- concluído hoje (nome e duração);
- planejado para hoje;
- próximo treino;
- "Monte sua ficha".

O próximo passo sugerido passa a incluir montar a primeira ficha. Nenhum dado é inventado.

## 7. Etapas de implementação

Cada etapa termina com relatório (resultado, testes, pendências e riscos) e espera a sua aprovação.

| Etapa | Objetivo | Arquivos principais | Critério de pronto |
| --- | --- | --- | --- |
| **A. Fundação** | Tipos, validação, regras de ficha, sessão, descanso, semana e histórico; migração v5; repositório; backup e restauração; esqueleto das rotas | `src/domain/training/*`, `trainingRepository.ts`, `schema.ts`, `migrations.ts`, `validators.ts`, `router.ts` | Testes unitários das regras e de integração (migração v4 → v5 com dados da Alimentação intactos, persistência, backup, referências) passando; suíte antiga sem regressão |
| **B. Fichas e biblioteca** | Biblioteca curada gerada e conferida; busca e ajuda; exercícios personalizados; fichas, dias e configuração de cada exercício | `tools/exercises/*`, `src/data/exercises/*`, `features/training/programs/*`, `library/*`, `docs/fontes-exercicios.md` | Montar uma ficha completa no Chrome, do zero; cada frase da ajuda ligada ao original; layout auditado |
| **C. Execução** | Iniciar, tela do treino, séries, descanso, pausa, retomada, recuperação, finalização | `features/training/session/*`, `Stepper`, `boot.ts` | Treino inteiro no Chrome com relógio simulado, incluindo recarregar no meio e o descanso por horário |
| **D. Histórico e evolução** | Histórico, detalhe, edição e exclusão, evolução por exercício, gráficos | `features/training/history/*`, `LineChart` | Editar e excluir refletem em semana, evolução e Início; gráficos só com dados |
| **E. Integração e acabamento** | Semana com planejado × realizado, Início, `trainingFacts`, responsividade (360, 390, 430, 768, 1280), acessibilidade, regressão completa, documentação e capturas | `week/*`, `home/*`, `facts.ts`, testes | Suíte completa verde; E2E dos 17 passos; relatório |

## 8. Critérios de aceitação

1. O app abre sem nenhum dado de treino e sem nada inventado: estados vazios e o próximo passo "Monte sua ficha".
2. Ficha: criar, renomear, descrever, duplicar, arquivar, excluir, definir como ativa; dias em quantidade livre e reordenáveis.
3. Dia: nome, dias da semana opcionais, duração estimada opcional (informativa), contagem de exercícios, adicionar, remover e reordenar exercícios.
4. Busca de exercícios por nome e nome alternativo, sem acentos, com filtro por grupo; cada linha mostra grupo e equipamento; dá para abrir a ajuda antes de adicionar.
5. Ajuda: seções pedidas, fonte e licença, original em inglês, "Ainda não cadastrado" onde a fonte não diz, aviso de segurança.
6. Exercício personalizado: criar, editar, excluir; excluir não apaga histórico e não deixa ficha com referência quebrada.
7. Configuração por exercício: séries, repetições fixas ou faixa (ou segundos), descanso, tipo de execução, observações, séries ajustáveis uma a uma. Valores inválidos são explicados e não são gravados.
8. Mudar a ficha não altera sessões já feitas nem a sessão em andamento.
9. Iniciar treino mostra o plano do dia e cria uma sessão separada com a cópia da ficha.
10. Durante o treino: exercício atual, série, meta, carga anterior, carga e repetições atuais, concluir, ajuda, anterior e próximo, progresso geral.
11. Exercício de peso corporal registra repetições sem exigir carga; exercício por tempo registra segundos.
12. Séries editáveis (inclusive as concluídas) até finalizar.
13. Descanso usa o intervalo do exercício; mostra o restante; pausa, ajusta e pode ser pulado; não bloqueia; continua certo depois de recarregar a página.
14. Pausar e retomar a sessão; fechar o app e reabrir recupera a sessão no mesmo exercício; descartar pede confirmação.
15. Finalizar grava data e horários, exercícios, séries, cargas, repetições, observações e a duração real (sem as pausas).
16. Sessão iniciada às 02:30 pertence ao dia anterior (virada às 04:00).
17. Histórico: lista, detalhe, edição e exclusão com confirmação; semana, evolução e Início acompanham.
18. Evolução por exercício: últimas sessões, gráficos de carga e repetições só com dados suficientes, carga máxima estimada sempre rotulada como estimativa, sem julgamento.
19. Semana: realizado, planejado e sem treino distinguíveis sem depender de cor; hoje destacado; respeita o início da semana; nada vira realizado sozinho.
20. Início mostra o estado real do Treino.
21. Backup leva e traz fichas, personalizados, sessões e preferências; referências inválidas são recusadas sem alterar nada; backups antigos continuam importáveis.
22. Migração v4 → v5 preserva todos os dados da Alimentação e dos ajustes.
23. Tudo funciona offline; nenhuma requisição externa.
24. Em 360, 390, 430, 768 e 1280 px: sem rolagem horizontal, alvos ≥ 40 px (botões do treino ≥ 48 px), texto ≥ 13 px, folhas inteiras, temporizador visível.
25. Nenhum dado do usuário em localStorage; nenhum erro de JavaScript; suíte completa sem regressão.

## 9. Testes previstos

**Unitários (Node):**

- fichas: criar, editar, duplicar, reordenar dias e exercícios, adicionar e remover, validação de séries, repetições, faixas e descanso;
- exercício personalizado e exclusão segura;
- biblioteca: conferência com a fonte, frases ligadas ao original, busca e grupos;
- sessão: iniciar a partir da ficha (cópia), registrar e editar séries, adicionar e remover série, pausa, retomada, duração com pausas, finalização;
- recuperação de sessão interrompida e término sugerido;
- descanso por horário: pausar, ajustar, pular, recarregar;
- dia lógico 02:30 e 04:00;
- semana planejada × realizada e próximo treino por sequência;
- histórico, edição e exclusão;
- evolução: séries do gráfico, estimativa de Epley, mínimo de dados;
- `trainingFacts`;
- validadores de backup e conversão de backups v1–v4.

**Integração (Chrome, harness):**

- migração de um banco v4 com dados da Alimentação para a v5 (tudo intacto);
- repositório: índices por dia, status e exercício;
- uma única sessão ativa;
- exclusões preservando histórico;
- backup completo exportado e restaurado;
- referências inválidas recusadas sem gravar nada.

**E2E (Chrome, relógio simulado):** os 17 passos pedidos, nesta ordem:

1. app sem dados;
2. criar ficha;
3. criar dias;
4. adicionar exercícios;
5. consultar a ajuda;
6. configurar séries, repetições e descanso;
7. salvar;
8. iniciar;
9. registrar séries e cargas;
10. usar o temporizador (avançando o relógio);
11. pausar e retomar;
12. finalizar;
13. consultar o histórico;
14. consultar a evolução;
15. recarregar e conferir;
16. exportar e importar o backup;
17. conferir os dados intactos.

Além deles:

- recarregar no meio do treino e no meio do descanso;
- sessão às 02:30;
- voltar do Android fechando só a folha de cima;
- auditoria de layout em 360, 390, 430, 768 e 1280 px (sem rolagem horizontal, alvos, texto, folhas inteiras, temporizador visível);
- suíte completa do projeto para regressão (Alimentação, Início, navegação, backup, PWA).

## 10. Riscos e possíveis regressões

| # | Risco | Mitigação |
| --- | --- | --- |
| T1 | Conteúdo dos exercícios sem revisão profissional (nenhuma base aberta é revisada) | Fonte, licença e original visíveis; nada acrescentado; "Ainda não cadastrado"; aviso de segurança; lista curada para você revisar; marca de revisado |
| T2 | Erro de tradução | Tradução frase a frase com o original ao lado e teste de correspondência |
| T3 | Descanso impreciso ou sem aviso com a tela bloqueada | Horário de término guardado (preciso em qualquer caso); aviso sonoro ou vibração só com o app aberto, explicado na tela; Wake Lock opcional |
| T4 | Perder um treino em andamento | Gravação a cada série; recuperação ao abrir; confirmação para descartar |
| T5 | Tamanho do app (biblioteca com texto original ≈ 60–80 KB gzip) | Biblioteca em arquivo separado, carregado quando o Treino abre e guardado pelo service worker |
| T6 | Regressão em partes compartilhadas (roteador, backup, Início, folhas) | Mudanças mínimas e documentadas; suíte completa a cada etapa; testes específicos de regressão |
| T7 | Esquema 5 impede voltar a uma versão anterior | Mesma proteção já documentada; backup antes de atualizar |
| T8 | Uso com uma mão em telas pequenas | Ações principais na metade de baixo, alvos de 48 px no treino, auditoria em 360 px |
| T9 | Sessões abertas por dias (esquecidas) | Término sugerido pela última série; aviso no Treino e no Início |

## 11. Decisões para você aprovar

| # | Decisão | Proposta |
| --- | --- | --- |
| 1 | Biblioteca | Free Exercise DB (domínio público), cerca de 150 exercícios curados, tradução fiel com original, sem imagens na v1, "Ainda não cadastrado" onde a fonte não diz |
| 2 | Planejamento na semana | Dias da semana opcionais em cada dia da ficha; o "próximo treino" segue a sequência da ficha depois do último realizado |
| 3 | Tipos de execução | Normal, unilateral (cada lado), drop-set, bi-set, rest-pause e isometria. Na v1 são **informativos** (aparecem no treino), exceto isometria, que registra tempo. Bi-set com alternância automática de exercício fica para depois |
| 4 | Outras atividades | Cardio, mobilidade e dia de descanso ficam **fora** desta fase (o pedido é musculação). Proposta: uma etapa curta antes do motor de XP, porque o XP de descanso e de cardio depende delas |
| 5 | Unidades | kg com decimais; botões − e + de 1 kg (ajustável) e de 1 repetição; carga anterior preenchida, nunca aumentada sozinha |
| 6 | Tela acesa | Opção "Manter a tela acesa durante o treino", ligada por padrão onde o navegador permitir |
| 7 | Gráficos | Maior carga por sessão, repetições e carga máxima estimada (Epley, rotulada); a partir de 2 sessões |
