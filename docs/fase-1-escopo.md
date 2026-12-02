# ASCEND — Fase 1: Alimentação (escopo para aprovação)

Versão 2, 02/12/2026. Status: **implementado e testado** (relatório em `PROGRESS.md`). As seis decisões da seção 11 foram adotadas como propostas. Este documento fica como referência do escopo combinado.

## 1. Objetivo

Transformar a aba Alimentação em um organizador alimentar completo e usável no dia a dia, no celular: biblioteca de alimentos, plano de refeições montado do zero, registro do dia com os quatro estados, ajustes do que foi de fato comido, painel e histórico. O módulo é neutro: organiza, não julga.

### Decisões do proprietário que orientam a fase

1. **Começar do zero:** nenhuma refeição predefinida. Você cria, edita, exclui e organiza as próprias refeições e horários.
2. **Virada do dia às 04:00:** tudo registrado entre 00:00 e 03:59 pertence ao dia anterior.

### Regras permanentes (Etapa 1 e Fase 0)

- Sem punição, culpa ou compensação; nenhuma recompensa por comer menos ou ficar abaixo de metas.
- Metas opcionais e definidas por você; nunca impostas.
- Valores apresentados como estimativa, nunca como medida laboratorial.
- Cores neutras nos números: sem vermelho ou verde de "certo e errado".
- Arquitetura, design system, identidade visual, banco e backup da Fase 0 preservados.

## 2. Fora do escopo da Fase 1

| Item | Onde fica |
| --- | --- |
| XP, atributos e missões ligados à alimentação | Fase 4 (motor de progressão). Os registros desta fase já guardam o que será necessário: estado e momento de cada registro |
| Banco de alimentos pronto (TACO etc.), leitura de código de barras, foto | Futuro, se você quiser |
| Medidas caseiras ("1 colher de sopa") | Pendência proposta para depois da Fase 1 |
| Copiar um dia inteiro, água, lembretes | Futuro |
| Backup criptografado | Fase própria (a estrutura já está reservada) |

## 3. O dia lógico (virada às 04:00)

Esta regra vale para o app inteiro, não só para a Alimentação.

| Regra | Exemplo |
| --- | --- |
| O "dia" de um momento é a data local menos 4 horas | Quarta 02:30 → dia de terça; quarta 04:00 → dia de quarta |
| "Hoje" em todas as telas é o dia lógico | À 01:00 de quarta, o Início mostra a data de terça, e a semana do Treino também |
| Cada registro guarda o dia lógico ao qual pertence (`dayKey`) | Uma ceia marcada às 01:10 de quarta fica gravada como terça |
| A ordem das refeições no dia começa às 04:00 | 07:00, 12:30, 21:00, 00:30, 03:59. A ceia das 00:30 vem depois do jantar |
| O dia da semana de uma refeição é o do dia lógico | Uma ceia das 01:00 marcada para terça aparece no dia de terça |
| A saudação continua seguindo o relógio real | À 01:00 aparece "Boa noite" junto com a data de terça |

Implementação: uma única função `logicalDayKey(data, fuso)` no domínio, com a constante `DAY_ROLLOVER_HOUR = 4`. Início e Treino passam a usá-la; os testes cobrem 03:59/04:00, virada de mês e de ano, e ordenação de horários.

## 4. Funcionalidades

### 4.1 Biblioteca de alimentos

- **Cadastrar:** nome, unidade (g, ml ou unidade), porção de referência (ex.: 100 g, 200 ml, 1 unidade), kcal, proteínas, carboidratos e gorduras por porção, observações opcionais.
- **Números no padrão brasileiro:** aceita vírgula decimal ("12,5") e teclado numérico decimal do Android.
- **Validação:**
  - Nome de 1 a 60 caracteres.
  - Porção entre 0 e 10.000 (exclusive o zero).
  - kcal entre 0 e 10.000.
  - Macronutrientes entre 0 e 1.000 g.
  - Em alimentos medidos em gramas, a soma de proteínas, carboidratos e gorduras não pode passar do peso da porção.
- **Aviso de consistência, que não bloqueia:** aparece quando as kcal informadas diferem muito de 4·P + 4·C + 9·G (fibras e álcool podem explicar a diferença).
- **Busca** por nome, sem diferenciar acentos nem maiúsculas. A lista mostra os alimentos mais usados recentemente primeiro.
- **Editar:** muda o plano e os dias futuros. Registros já feitos não mudam, porque cada registro guarda uma cópia dos valores.
- **Excluir:** só alimentos que não estão no plano. Um alimento em uso pode ser **arquivado**: some da busca, mas o plano continua funcionando.
- **Duplicado:** aviso, sem bloqueio, quando já existe um alimento com o mesmo nome.

### 4.2 Plano de refeições (montado do zero)

- **Criar refeição:**
  - Nome (1 a 40 caracteres).
  - Horário obrigatório, escolhido no seletor nativo de horas do Android.
  - Dias da semana em que vale (padrão: todos; pelo menos um).
  - Itens: alimento e quantidade.
- **Atalhos de nome** (proposta, ver seção 11): ao digitar o nome, sugestões como Café da manhã, Almoço, Jantar e Ceia. São só atalhos de digitação; nada é criado sozinho.
- **Editar** qualquer campo, **duplicar** (para criar variações rápidas) e **excluir** com confirmação. Refeições já registradas continuam no histórico.
- **Organizar:** as refeições ficam sempre em ordem de horário, respeitando a virada das 04:00. Mudar o horário reorganiza. Refeições com o mesmo horário mantêm a ordem de criação.
- **Rotinas por dia da semana:** um pré-treino só nos dias de treino, por exemplo.
- **Resumo por refeição:** horário, nome, dias, quantidade de itens e kcal planejadas.

### 4.3 Registro do dia

- O dia mostra as refeições do plano que valem para aquele dia da semana, mais as refeições extras criadas só para ele.
- **Quatro estados:** Pendente, Consumida, Não consumida e Ignorada. Cada estado tem ícone e texto, nunca só cor.
- **Um toque marca como consumida**, direto na lista. Tocar de novo desmarca e volta para Pendente.
- **Na folha da refeição:**
  - Escolher qualquer estado.
  - Marcar quais alimentos foram de fato comidos.
  - Ajustar quantidades.
  - Remover ou acrescentar alimentos só naquele dia, sem mudar o plano.
  - "Voltar ao plano" desfaz os ajustes do dia.
- **Refeição extra:** um lanche fora do plano, criado só para aquele dia. Pode ser editada e excluída.
- **"Ignorada"** significa "não se aplica hoje". A refeição sai do total planejado.
- **Recálculo imediato** ao marcar, desmarcar, mudar estado, ajustar itens ou excluir.
- **Navegar entre dias:** setas anterior e seguinte, botão "Hoje" e seletor de data nativo.
  - Dias passados podem ser editados livremente.
  - Dias futuros são só prévia do plano (proposta, ver seção 11).
- **Plano sem refeições:** estado vazio com o botão "Criar primeira refeição". Se o plano existe mas nada vale naquele dia, uma mensagem diz isso.

### 4.4 Como os cálculos funcionam

| Grandeza | Regra |
| --- | --- |
| Nutrientes de um item | valor por porção × quantidade ÷ porção de referência (precisão total; arredondamento só na exibição) |
| Planejado de uma refeição | Soma dos itens planejados. Extras têm planejado zero |
| Consumido de uma refeição | Soma dos itens marcados como comidos, só quando o estado é Consumida |
| Planejado do dia | Soma das refeições que não estão Ignoradas |
| Consumido do dia | Soma das refeições Consumidas |
| Refeições concluídas | Consumidas ÷ refeições não ignoradas (ex.: "3 de 5") |
| Exibição | kcal inteiras; macros com uma casa decimal ("12,5 g"); separadores do pt-BR; rótulo "estimativa" |

**Quando o registro acompanha o plano e quando congela:**

- **Pendente, sem ajustes, no dia de hoje:** acompanha o plano. Se você corrige um alimento ou o plano, a refeição de hoje se atualiza.
- **Marcada (qualquer estado) ou ajustada no dia:** vira registro próprio, com uma cópia dos valores. Mudanças futuras no plano ou nos alimentos não reescrevem esse registro.
- **Encerramento do dia:** quando o dia lógico termina, as refeições ainda pendentes de um dia que teve algum registro são copiadas como estavam. O planejado daquele dia fica fixo, e o histórico não muda se o plano mudar depois. Dias sem nenhum registro aparecem no histórico como "sem registros". O encerramento roda ao abrir o app, na virada do dia com o app aberto e antes de qualquer mudança no plano.

### 4.5 Painel nutricional

- **No topo do dia:**
  - kcal consumidas e planejadas, com uma linha de progresso neutra.
  - Proteínas, carboidratos e gorduras consumidos, com o planejado ao lado.
  - Refeições concluídas.
- **Metas (opcionais):** se definidas, aparecem como referência ("meta 2.300 kcal"). Passar do planejado ou da meta só mostra o número ("120 kcal acima do planejado"), sem alerta.
- **Início:** o item Alimentação passa a mostrar dados reais ("1.420 de 2.300 kcal", próxima refeição e horário).
- **Próximo passo do Início:** a sequência vira nome → primeira refeição → primeiro backup.

### 4.6 Histórico

- **Semana** (começando no dia definido em Ajustes):
  - Gráfico de barras em SVG com as kcal consumidas por dia.
  - Marca do planejado em cada barra.
  - Linha da meta, se houver.
  - Setas para semanas anteriores.
- **Lista dos dias:** consumido e planejado, refeições concluídas. Tocar abre o dia.
- **Médias da semana:** kcal, proteínas, carboidratos e gorduras, calculadas só sobre os dias com registro, com o número de dias indicado.

### 4.7 Metas

- Folha "Metas" com kcal, proteínas, carboidratos e gorduras, todas vazias por padrão. O texto diz: "Opcional. Usadas só como referência."
- "Limpar metas" apaga tudo.

## 5. Telas e navegação

A aba Alimentação ganha 4 seções, alternadas por abas de seção no topo (links acessíveis; a aba inferior continua marcando Alimentação):

| Seção | Endereço | Conteúdo |
| --- | --- | --- |
| Dia | `#/alimentacao` e `#/alimentacao?dia=2026-12-01` | Navegação de dias, painel, lista de refeições, refeição extra |
| Plano | `#/alimentacao/plano` | Refeições do plano em ordem de horário, criar, editar, duplicar, excluir |
| Alimentos | `#/alimentacao/alimentos` | Busca, lista, criar, editar, arquivar, excluir |
| Histórico | `#/alimentacao/historico` | Semana, gráfico, médias, lista de dias |

**Folhas inferiores:** editor de alimento, seletor de alimento (com "criar novo" pré-preenchido pela busca), editor de refeição do plano, refeição do dia, refeição extra, metas, confirmação de exclusão.

**Particularidades do Android:**

- **Botão voltar do sistema:** com uma folha aberta, fecha a folha em vez de sair da tela. Uma entrada no histórico é criada ao abrir a folha; isso será testado.
- **Teclado:** o viewport passa a usar `interactive-widget=resizes-content`, e o campo focado rola para a área visível. Os botões principais ficam fixos no rodapé da folha, ao alcance do polegar.
- **Teclados nativos:**
  - Numérico decimal para quantidades e nutrientes.
  - Seletor de horas nativo para horários.
  - Seletor de data nativo para pular de dia.
- **Alvos de toque** de 44 a 48 px; a marcação rápida de consumida tem alvo próprio, separado do toque que abre a folha.

## 6. Componentes novos do design system

Mesmos tokens, mesma identidade; nenhum componente existente muda de aparência.

| Componente | Uso |
| --- | --- |
| `NumberField` | Número em pt-BR (vírgula decimal), unidade ao lado, limites, mensagens de erro |
| `TimeField` | Horário com o seletor nativo, estilizado como os demais campos |
| `WeekdayPicker` | 7 botões alternáveis (seg a dom, na ordem do início da semana) |
| `SearchField` | Busca com botão de limpar |
| `SectionTabs` | Abas de seção (links com `aria-current`) |
| `StatusControl` e `StatusPill` | Os 4 estados com ícone e texto |
| `CheckRow` | Linha com caixa de seleção (alimento comido ou não) |
| `DayNavigator` | Dia anterior e seguinte, Hoje, seletor de data |
| `NutrientSummary` | kcal com linha de progresso, P/C/G e refeições concluídas |
| `WeekBars` | Gráfico de barras SVG da semana, acessível (tabela equivalente para leitores de tela) |
| `ConfirmSheet` | Confirmação de ações destrutivas |
| `Chip` | Sugestões de nome |

Extensões compatíveis de peças existentes:

- **Roteador:** sub-rotas e parâmetros. As rotas atuais continuam iguais.
- **`BottomSheet`:** fecha com o voltar do sistema e ganha rodapé fixo opcional.
- **`ListRow`:** ganha uma ação secundária à direita.

## 7. Estrutura de dados

### 7.1 Tipos do domínio (`src/domain/nutrition/`)

```ts
type FoodUnit = "g" | "ml" | "un";
interface Nutrients { kcal: number; protein: number; carbs: number; fat: number }

interface Food {
  id: string;
  name: string;              // 1–60, texto limpo
  searchKey: string;         // nome sem acentos e em minúsculas (busca)
  unit: FoodUnit;
  referenceAmount: number;   // porção de referência, > 0
  per: Nutrients;            // valores por porção de referência
  notes: string;             // até 200
  archived: boolean;
  createdAt: string; updatedAt: string; lastUsedAt: string | null;
}

interface PlanMeal {
  id: string;
  name: string;              // 1–40
  time: string;              // "HH:MM"
  weekdays: number[];        // 0 = domingo … 6 = sábado; ao menos 1
  items: Array<{ id: string; foodId: string; amount: number }>;
  createdAt: string; updatedAt: string;
}

type MealStatus = "pendente" | "consumida" | "nao-consumida" | "ignorada";

interface ItemSnapshot { foodId: string; name: string; unit: FoodUnit; referenceAmount: number; per: Nutrients; amount: number }
interface DayItem extends ItemSnapshot { id: string; eaten: boolean }

interface DayMeal {
  id: string;
  dayKey: string;            // dia lógico (virada às 04:00), "AAAA-MM-DD"
  planMealId: string | null; // null = refeição extra do dia
  name: string; time: string;
  status: MealStatus;
  planned: ItemSnapshot[];   // o que estava planejado (vazio em extras)
  items: DayItem[];          // o que vale para o dia (editável)
  customized: boolean;       // itens ajustados no dia
  statusAt: string | null;   // momento da última mudança de estado
  createdAt: string; updatedAt: string;
}

interface NutritionGoals { id: "goals"; kcal: number | null; protein: number | null; carbs: number | null; fat: number | null; updatedAt: string }
interface NutritionDay { dayKey: string; closedAt: string } // dia encerrado
```

### 7.2 Banco: migração v3

| Store | Chave | Índices | No backup |
| --- | --- | --- | --- |
| `foods` | `id` | `by_searchKey`, `by_lastUsedAt` | Sim |
| `mealPlan` | `id` | — | Sim |
| `dayMeals` | `id` | `by_day` (`dayKey`) | Sim |
| `nutritionGoals` | `id` | — | Sim |
| `nutritionDays` | `dayKey` | — | Sim |

- **A migração v3 só cria stores novas:** ajustes e histórico de backup ficam intactos. Teste com um banco v2 real gerado pela Fase 0.
- **Operações compostas são atômicas:** marcar um estado e atualizar o "usado por último" do alimento, por exemplo, acontecem na mesma transação.
- **Unicidade:** no máximo um registro por refeição do plano em cada dia, garantido pelo domínio e conferido na importação.

### 7.3 Backup

- As cinco stores novas entram no backup, cada uma com seu validador. A validação confere a estrutura completa e as referências: todo item do plano aponta para um alimento existente no próprio backup, os ids não se repetem e há no máximo um registro por refeição do plano em cada dia.
- **Backups da Fase 0 (v2) continuam importáveis:** as stores ausentes são tratadas como vazias. A prévia mostra as contagens atuais e as do arquivo para cada tipo de dado (alimentos, refeições do plano, registros, metas), então fica claro o que será substituído.
- A exportação continua sendo um retrato consistente, lido em uma única transação, e a importação substitui tudo em uma única transação.

### 7.4 Organização dos arquivos

```text
src/domain/time/dates.ts          + logicalDayKey, addDays, horários e ordenação com virada às 04:00
src/domain/nutrition/             tipos, cálculo, entrada numérica, validação, dia (refeições virtuais,
                                  registros, encerramento), transições de estado, histórico
src/data/db/migrations.ts         + v3
src/data/repositories/            foods, mealPlan, dayMeals, nutritionGoals, nutritionDays
src/data/backup/validators.ts     + validadores das novas stores
src/ui/components/                componentes da seção 6
src/features/nutrition/           day/, plan/, foods/, history/, goals/ (telas, folhas e ações)
```

Nenhum arquivo do domínio importa React ou IndexedDB, e as telas continuam acessando dados só pelos serviços.

## 8. Critérios de aceitação

A Fase 1 só será considerada concluída com todos estes itens comprovados por teste automatizado (A) ou captura de tela (C).

1. O app começa sem nenhuma refeição; criar, editar, duplicar e excluir refeições do plano funciona e persiste após recarregar e reabrir o navegador. (A)
2. Horário obrigatório; as refeições aparecem em ordem de horário com a virada das 04:00 (00:30 depois de 23:00); mudar o horário reorganiza. (A)
3. Refeições aparecem só nos dias da semana escolhidos. (A)
4. Alimentos: criar, buscar sem acentos, editar, arquivar; não é possível excluir alimento usado no plano. (A)
5. Valores com vírgula decimal são aceitos; valores inválidos mostram o motivo e não são gravados. (A)
6. Os nutrientes de cada item, refeição e dia batem com as fórmulas da seção 4.4, com tolerância de 0,001 antes do arredondamento. (A)
7. Marcar como consumida soma ao total; desmarcar subtrai; Não consumida conta só no planejado; Ignorada sai do planejado. (A)
8. Ajustar itens do dia muda só aquele dia; "Voltar ao plano" desfaz os ajustes. (A)
9. Editar um alimento ou o plano atualiza as refeições pendentes de hoje e não altera registros já feitos nem dias encerrados. (A)
10. Excluir uma refeição do plano preserva o histórico; excluir uma refeição extra a remove só daquele dia. (A)
11. Com o relógio em 02:30, um registro pertence ao dia anterior; às 04:00, ao dia novo; Início e Treino mostram o dia lógico. (A)
12. Dias passados são editáveis; dias futuros mostram a prévia do plano sem permitir registro. (A)
13. Histórico: totais por dia e médias só dos dias com registro; semanas respeitam o início da semana dos Ajustes. (A)
14. Metas são opcionais, ficam vazias por padrão, podem ser limpas, e nenhum número aparece em vermelho ou verde de julgamento. (A, C)
15. Backup: exporta e importa todos os dados de alimentação; backup da Fase 0 continua importável; importação inválida não altera nada. (A)
16. Migração: um banco da Fase 0 abre na v3 sem perder os ajustes. (A)
17. Funciona offline: criar, marcar e editar sem internet, com os dados persistidos. (A)
18. Android: o voltar do sistema fecha a folha aberta; teclados numérico, de horas e de data nativos; alvos de toque ≥ 40 px; nada transborda de 360 a 1280 px. (A, C)
19. Nenhum erro de JavaScript; nenhuma requisição externa. (A)
20. Todos os testes da Fase 0 continuam passando. (A)

## 9. Plano de testes

**Unitários (node:test):**

- Cálculo: proporção por unidade (g, ml e unidade), zero, somas de muitos itens, regras de cada estado, extras, ignoradas.
- Entrada numérica pt-BR: "12,5", "12.5", "1.234,5", vazio, negativos, texto.
- Validação: nome, porção, limites, soma dos macros em gramas, aviso de consistência das kcal.
- Datas e horários:
  - Dia lógico em 03:59 e 04:00, virada de mês e de ano.
  - Ordenação de horários com a virada das 04:00.
  - Dia da semana do dia lógico.
  - Faixas de semana com início no domingo ou na segunda.
- Dia:
  - Refeições virtuais e registros.
  - Edição do plano refletida só nos pendentes de hoje.
  - Encerramento de dias.
  - Desmarcar volta ao plano.
  - Ajustes e "Voltar ao plano".
  - Unicidade por refeição do plano.
- Edição e exclusão: refeição do plano, refeição extra, item do dia, alimento usado e não usado.
- Histórico: totais, médias e dias sem registro.
- Backup: validadores novos, referências quebradas, duplicatas, importação de backup v2.

**Integração no Chrome:**

- Migração v2→v3 com dados da Fase 0.
- CRUD dos repositórios.
- Atomicidade de estado com "usado por último".
- Bloqueio de exclusão de alimento em uso.
- Ida e volta do backup com dados de alimentação.
- Restauração que falha no meio sem alterar nada.

**E2E no Chrome (viewport Android):**

- Fluxo completo do zero: criar alimentos → criar refeições → marcar → ajustar → ignorar → extra → excluir → editar dias passados → histórico → metas.
- Relógio simulado em 02:30 e 04:00 para o dia lógico.
- Persistência após recarregar e reabrir o navegador; uso offline.
- Backup com dados de alimentação; voltar do Android fechando folhas.
- Responsividade das telas novas nos 5 tamanhos; nenhum erro de JavaScript.
- A suíte da Fase 0 inteira roda junto.

## 10. Sequência de implementação

Cada parte termina com testes passando e um commit no branch `fase-1/alimentacao`; o relatório completo vem no fim da fase, antes de qualquer passo seguinte.

| Parte | Conteúdo |
| --- | --- |
| 1A | Dia lógico no app inteiro; domínio de alimentação (tipos, cálculo, entrada numérica, validação, dia, encerramento, histórico) com testes unitários |
| 1B | Migração v3, repositórios, validadores e conversão do backup, testes de integração |
| 1C | Componentes novos, sub-rotas do roteador, voltar do Android fechando folhas |
| 1D | Biblioteca de alimentos e seletor de alimento |
| 1E | Plano de refeições |
| 1F | Registro do dia: estados, itens, extras, navegação entre dias |
| 1G | Painel, histórico, metas e Início com dados reais |
| 1H | Verificação completa (Fase 0 + Fase 1), capturas, PROGRESS.md e relatório |

## 11. Decisões adotadas (propostas no planejamento, mantidas na implementação)

1. **Atalhos de nome ao criar refeição** (Café da manhã, Almoço, Jantar, Ceia etc.): só sugestões de digitação, nada é criado automaticamente. Proposta: sim.
2. **Dias futuros:** só prévia do plano, sem registrar. Proposta: sim.
3. **Alimento usado no plano:** só pode ser arquivado, não excluído. Proposta: sim.
4. **Horário obrigatório** em toda refeição do plano, para manter a ordem do dia. Proposta: sim.
5. **Virada das 04:00 como regra fixa do app,** sem ajuste nos Ajustes por enquanto (aparece lá apenas como informação). Proposta: sim.
6. **Medidas caseiras** ("1 colher") ficam para depois da Fase 1. Proposta: sim.

## 12. Riscos da fase

| Risco | Mitigação |
| --- | --- |
| Regras de pendente, congelado e encerramento ficarem confusas | Toda a lógica no domínio puro, com testes de cada transição; a interface diz quando uma refeição foi "ajustada para hoje" |
| Arredondamento acumulado | Cálculo em precisão total e arredondamento só na exibição; teste com muitos itens |
| Teclado do Android cobrindo campos nas folhas | `interactive-widget=resizes-content`, rolagem do campo focado, rodapé fixo; confirmação no seu aparelho |
| Voltar do Android saindo da tela com folha aberta | Entrada no histórico ao abrir folha; teste E2E com voltar |
| Vírgula e ponto decimal | Leitor de números próprio com testes |
| Migração v3 em dados reais | Teste com banco v2 gerado pela Fase 0; falha desfaz tudo (já comprovado) |
| Crescimento do histórico | Cerca de 2.000 registros por ano; consultas por dia e por semana via índice |
