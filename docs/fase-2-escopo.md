# ASCEND — Fase 2: Treino (escopo revisado)

Versão 2.2, 03/12/2026. Status: **etapas A e B implementadas e testadas (a curadoria da biblioteca está pendente, à espera do arquivo da fonte).**

> **06/12/2026: etapas C, D e E suspensas.** O proprietário abandonou o RPG e pediu a reformulação do app (identidade, Início, Treino, Alimentação e Rotina). O plano está em [`docs/reformulacao.md`](reformulacao.md), aguardando aprovação. Nele, a execução (C) vira um registro de treino simplificado na etapa R2, o histórico e a evolução (D) ficam para depois, e a integração com XP (E e as regras de XP abaixo) deixa de existir. O restante deste documento fica como histórico.
>
> **07/12/2026:** o Treino ganhou um plano próprio de reformulação completa, em [`treino-reformulacao.md`](treino-reformulacao.md), que retoma a execução e o histórico (etapas T4 e T5).

> **Mudança de escopo decidida pelo proprietário (03/12/2026).** O Treino deixa de ser um registro rápido de atividades feitas em outro app ("não substitui o app de treino", Etapa 1) e passa a ser um **sistema completo de musculação**: montar fichas, executar o treino dentro do ASCEND, consultar a ajuda de cada exercício e acompanhar a evolução. As regras de XP e de saúde da Etapa 1 continuam valendo.

Histórico deste documento:

- Versão 1 (03/12): auditoria e plano.
- Versão 2.2 (03/12, Etapa B): fichas gravam a cada ação (como as dietas), no lugar do rascunho com "Salvar ficha"; biblioteca curada pendente (arquivo da fonte indisponível neste ambiente). Detalhes no PROGRESS.
- Versão 2.1 (03/12, Etapa A): meta em segundos vai até 3.600 (a de repetições continua até 100); detalhes de implementação no PROGRESS.
- Versão 2 (03/12): as 7 decisões foram aprovadas e os ajustes pedidos foram incorporados (biblioteca pronta para demonstrações visuais, métodos de execução, evolução, organização da biblioteca, incrementos de carga, tela acesa). Também foram resolvidas as ambiguidades e corrigidas as divergências encontradas no projeto (seção 1.4).

## 0. Resumo do escopo

**Entra na Fase 2:**

| Pilar | O que entra |
| --- | --- |
| Montagem | Fichas com dias livres e reordenáveis. Exercícios com séries, repetições (fixas ou em faixa) ou segundos, descanso, método de execução, observações e passo de carga |
| Biblioteca | Cerca de 150 exercícios do Free Exercise DB, traduzidos com o original disponível. Busca por nome, nome popular e nome original, sem acentos. Filtros por grupo muscular e equipamento. Favoritos, recentes, exercícios personalizados e página de ajuda |
| Execução | Iniciar pela ficha. Tela do treino com carga anterior, carga e repetições atuais, concluir, adicionar e remover série, ajuda, navegação e descanso por horário de término. Pausar, retomar, recuperar após fechar e finalizar. Tela acesa |
| Evolução | Histórico com detalhe, edição e exclusão segura. Evolução por exercício com comparação entre sessões e gráficos de dados reais. Estimativa de Epley opcional e desligada por padrão |
| Integração | Semana com planejado × realizado, Início com o estado real e o próximo passo "Monte sua ficha". `trainingFacts` para o futuro motor de XP |

**Não entra na Fase 2:**

- cardio, mobilidade e dia de descanso (previstos para antes do motor de progressão);
- XP, atributos e missões;
- imagens ou demonstrações sem licença conhecida;
- execução especializada de drop-set e rest-pause;
- alternância automática de bi-set;
- trocar ou acrescentar exercício no meio da sessão;
- fotos próprias de exercícios;
- notificações com o app fechado;
- libras (lb);
- sincronização.

**Fica preparado para o futuro, sem retrabalho:**

- campo de demonstrações visuais em cada exercício, com crédito e licença obrigatórios;
- séries com "entradas", prontas para lados, reduções de carga e mini-séries;
- método por série;
- marca de exercício revisado;
- `trainingFacts` como ponto de conexão do XP;
- consulta de sessões por intervalo para Rotina e calendário.

## 1. Auditoria

### 1.1 Módulo Treino hoje (conferido em 03/12/2026)

| Arquivo | Estado real | Destino |
| --- | --- | --- |
| `src/features/training/TrainingScreen.tsx` | Cabeçalho com o subtítulo "Registro rápido do que você fez. O detalhe continua no seu app de treino.", a semana atual e um estado vazio "Em construção" | Reescrito: o subtítulo contradiz a decisão nova |
| `src/features/training/WeekStrip.tsx` | 7 dias da semana atual pelo dia lógico (`weekOf`), hoje destacado, marca de atividade sempre vazia | Evoluído |
| `src/features/training/WeekStrip.css` | Grade de 7 colunas | Evoluído |
| `src/features/home/HomeScreen.tsx` | Linha do Treino com o texto fixo "Nenhuma atividade registrada" | Resumo real |

Não existe store, domínio nem rota interna de treino.

### 1.2 Arquitetura reaproveitada

| Peça | Onde | Uso no Treino |
| --- | --- | --- |
| Dia lógico (virada às 04:00), semanas com início configurável | `src/domain/time/dates.ts` | Data da sessão e semana, sem regra própria |
| IndexedDB com migrações imutáveis e transação de upgrade | `src/data/db/` (esquema 4) | Migração v5 |
| Backup: SHA-256, validador estrito por store, verificação cruzada, conversão de versões antigas, restauração atômica | `src/data/backup/` | Novas stores e referências |
| Repositório e estado (store + hooks), como a Alimentação | `nutritionRepository.ts`, `features/nutrition/state.ts` | Mesmo formato |
| Catálogo gerado de fontes conferidas, com teste de correspondência | `tools/catalog/`, `src/data/catalog/` | Mesmo processo para os exercícios |
| Folhas com voltar do Android e folhas aninhadas, confirmação | `BottomSheet`, `ConfirmSheet`, `sheetHistory.ts` | Editores, busca, ajuda, confirmações |
| Campos, escolhas, listas, abas de seção, estados vazios | `src/ui/components/` | Formulários e listas |
| Gráfico com tabela acessível | `WeekBars` | Modelo do `LineChart` |
| Contenção de erro por tela, avisos | `ErrorBoundary`, `showToast` | Iguais |
| Testes unitários, harness no Chrome, E2E com relógio simulado, auditoria de layout | `tests/` | Novas suítes |

### 1.3 Regras de dependência (sem ciclos)

As dependências seguem a direção atual do projeto, conferida no código: o domínio não importa dados nem telas, e os dados não importam telas.

```
src/domain/time ← src/domain/training ← src/data/repositories/trainingRepository ← src/features/training ← src/features/home
                                      ↖ src/data/exercises (biblioteca gerada)
```

- `src/domain/training` importa `src/domain/time`, `src/domain/shared` (validação, `cleanText`, `plural`) e seus próprios módulos. Não importa `features` nem `data`.
- Da Alimentação, só duas funções puras, por importação de leitura: `parseDecimal` (`domain/nutrition/numbers.ts`, aceita vírgula e ponto) e `searchKeyOf` (`domain/nutrition/entries.ts`, remove acentos). É uma dependência de mão única, sem estado e sem ciclo, e **nenhum arquivo da Alimentação muda**. Mover as duas para `domain/shared` mexeria na Alimentação sem necessidade agora; fica como limpeza opcional se um terceiro módulo precisar delas.
- O futuro motor de XP (`src/domain/progression`) importará `src/domain/training/facts.ts`, nunca o contrário.
- Rotina e calendário consultarão o repositório do Treino (sessões por intervalo), nunca as telas.
- O Início importa `features/training/state.ts`, como já faz com a Alimentação.

### 1.4 Divergências encontradas na revisão

| # | Divergência | Tratamento |
| --- | --- | --- |
| 1 | A versão 1 deste documento e o resumo no PROGRESS já estão num commit (`c7ff128`) no branch `fase-2/treino` | Registrado. Esta revisão **não** fez commit; as mudanças ficam no diretório de trabalho para você ver |
| 2 | A suíte de responsividade usa 360, 390, **412**, 768 e 1280 px; o pedido exige **430** | Etapa E: o Treino é auditado em 360, 390, 430, 768 e 1280. Os 412 atuais ficam, para não perder cobertura |
| 3 | `formatNumber` arredonda para **1 casa** por padrão: "1,25 kg" viraria "1,3" | Formatador próprio de carga com até 3 casas, sem zeros à direita (seção 5). Teste específico |
| 4 | O build não separa arquivos (sem `splitting` no `Bun.build`) | A biblioteca entra no pacote principal. Separar exige mudar o build compartilhado: só se ela passar de 40 KB gzip (medido na Etapa B), com aviso antes |
| 5 | `Permissions-Policy` em `public/_headers` não restringe `screen-wake-lock` (padrão: o próprio site) | Mantido. A tela acesa funciona no site publicado; na prévia dentro do Claude (moldura) provavelmente não |
| 6 | A versão 1 previa 4 stores, passo de carga só global e Epley como gráfico | Revisado: 5 stores (favoritos e recentes), passo global e por exercício, Epley opcional e desligado |
| 7 | A leitura de decimais (`parseDecimal`) e a busca sem acentos (`searchKeyOf`) estão dentro do domínio da Alimentação, não em `domain/shared` | O Treino importa as duas sem alterá-las (seção 1.3) |
| 8 | A biblioteca de exercícios não existe; a curadoria de ~150 itens ainda vai ser feita | Etapa B; nenhum exercício é citado como pronto antes disso |

## 2. Decisões aprovadas (fechadas)

Só serão reabertas diante de impedimento técnico concreto.

| # | Decisão |
| --- | --- |
| 1 | Biblioteca: Free Exercise DB, cerca de 150 exercícios curados, tradução fiel, original disponível, sem imagens de licença desconhecida na v1 |
| 2 | Planejamento semanal: dias da semana opcionais em cada dia da ficha; o próximo treino segue a sequência da ficha a partir do último realizado |
| 3 | Métodos: normal, unilateral, drop-set, bi-set, rest-pause e isometria, com as funções da seção 4 |
| 4 | Cardio, mobilidade e descanso fora da Fase 2; previstos antes do motor de progressão |
| 5 | Cargas: kg, decimais, incrementos configuráveis, carga anterior preenchida, nenhuma progressão automática |
| 6 | Tela acesa: ligada por padrão quando suportada, com opção de desligar |
| 7 | Gráficos: carga e repetições reais como prioridade; Epley opcional e rotulado como estimativa |

## 3. Biblioteca de exercícios

### 3.1 Fonte, licença e limites

| Fonte | Licença | Uso |
| --- | --- | --- |
| Free Exercise DB (`yuhonas/free-exercise-db`) | Domínio público (Unlicense, conferida no LICENSE.md) | Texto e classificação de cerca de 150 exercícios |
| Imagens do Free Exercise DB | Licença não declarada pelo mantenedor | **Não usar** |
| wger | CC BY-SA, por exercício | Não usada na v1 (API recusou leitura automatizada; o compartilhamento pela mesma licença complica a mistura) |

Nenhuma base aberta encontrada é revisada por profissionais. O que se garante é: origem documentada, licença compatível, tradução fiel e verificável, nada acrescentado.

### 3.2 Curadoria (Etapa B)

- **Critério de seleção:** exercícios comuns em academias brasileiras. Distribuição de referência, sem rigidez:

  | Grupo | Quantidade |
  | --- | --- |
  | Peito | ~15 |
  | Costas | ~18 |
  | Ombros | ~15 |
  | Bíceps | ~10 |
  | Tríceps | ~12 |
  | Antebraços | ~4 |
  | Abdômen | ~12 |
  | Lombar | ~4 |
  | Quadríceps | ~15 |
  | Posteriores | ~10 |
  | Glúteos | ~10 |
  | Panturrilhas | ~5 |
  | Adutores e abdutores | ~4 |
  | Trapézio | ~4 |

- **Identificação:**
  - id estável `lib:<id da fonte>` (nunca reaproveitado nem apagado; um exercício retirado vira lápide, para o histórico não quebrar);
  - nome em português;
  - nomes populares no Brasil (supino reto com barra; cadeira extensora; mesa flexora; puxada frontal…), que são nomenclatura definida pelo ASCEND, documentada;
  - nome original em inglês, também pesquisável.
- **Glossário fixo** de grupos, músculos e equipamentos:
  - músculos: chest → Peito; lats e middle back → Costas; shoulders → Ombros…;
  - equipamentos: barbell → Barra; dumbbell → Halteres; cable → Polia; machine → Máquina; body only → Peso corporal; e-z curl bar → Barra W…
- **Forma de registro padrão** (ajustável na curadoria): carga + repetições; "peso corporal" vira repetições com carga extra opcional; exercícios estáticos (força "static" na fonte, como a prancha) viram tempo.
- **Divisão do texto em frases,** cada frase traduzida guardando o índice da frase de origem. As seções seguem só marcadores explícitos:

  | Seção | O que entra |
  | --- | --- |
  | Posição inicial | Frases até "This will be your starting position", inclusive |
  | Execução | Frases seguintes do movimento |
  | Finalização | Frases que começam com "Repeat…" e a devolução do peso depois das repetições, marcadas pelo curador no arquivo de curadoria (conferível) |
  | Dicas | Frases "Tip:" e "Note:" |
  | Cuidados | Frases "Caution:" ou "Warning:" |
  | Erros comuns | Só quando a fonte listar erros explicitamente. Na prática, não cadastrado em quase todos na v1 |

  Nenhuma frase muda de seção por interpretação. Frases com "avoid" ou "do not" no meio do movimento ficam onde estão.
- **Variações relacionadas:** exercícios da biblioteca da mesma família de movimento (supino com barra, com halteres, inclinado…). É um agrupamento por nome feito na curadoria, sem afirmação técnica.
- **Gerador `tools/exercises/build.ts`,** como o do catálogo de alimentos. Falha se uma frase traduzida não tiver origem, se uma frase de origem ficar sem tradução, se um termo não estiver no glossário ou se uma mídia não tiver licença e crédito. As fontes, a curadoria e o método ficam em `docs/fontes-exercicios.md` (Etapa B).

### 3.3 Página de ajuda

Abre por folha, de qualquer lugar: busca, editor da ficha (**antes de adicionar**), tela do treino, histórico. Ordem:

1. **Identificação:** nome, nomes populares, grupo principal, equipamento, botão Favoritar.
2. **Demonstração:** só aparece se existir mídia licenciada. Sem mídia, a seção não aparece, sem espaço vazio.
3. **Execução:** posição inicial, movimento (passos numerados) e finalização.
4. **Orientações:** dicas, cuidados e erros comuns.
5. **Músculos trabalhados:** principal e secundários.
6. **Variações relacionadas.**
7. **Fonte e licença,** com "Ver texto original" (o inglês, frase a frase, ao lado da tradução).
8. **Aviso de segurança,** fixo e escrito pelo ASCEND: "Conteúdo educativo, não substitui a orientação de um profissional. Se sentir dor ou desconforto, ou tiver dúvida sobre a execução, interrompa e procure um profissional." Sem promessa de resultado e sem recomendação de carga.

**Informação ausente:**

- cada item ausente mostra "Não cadastrado na fonte", em texto discreto mas legível, no próprio lugar;
- se toda a seção Orientações estiver vazia, aparece uma linha só ("Dicas, cuidados e erros comuns não estão cadastrados na fonte"), para a página não virar uma lista de ausências;
- exercício personalizado mostra os campos que você preencheu, e o resto como "Não informado".

### 3.4 Preparação para demonstrações visuais (sem retrabalho)

```ts
interface ExerciseMedia {
  kind: "imagem" | "sequencia" | "animacao";
  files: string[];            // arquivos locais em public/exercicios/midia/<id>/ (offline, guardados pelo service worker)
  alt: string;                // descrição para leitor de tela
  credit: { author: string; source: string; url: string; license: string };  // obrigatórios
  reviewed: boolean;
}
```

- Toda entrada da biblioteca tem `media: ExerciseMedia[]`, vazio na v1. A página de ajuda já sabe exibir a seção quando houver.
- O gerador aceita só licenças de uma lista: domínio público com comprovação, CC0, CC BY 4.0, CC BY-SA 4.0 (com a obrigação de compartilhar pela mesma licença registrada) ou obra própria. Mídia sem crédito ou com licença fora da lista faz o build falhar.
- A política de segurança atual (`img-src 'self'`) já aceita imagens locais; vídeo local também cabe em `default-src 'self'`. Nada externo.
- **A falta de imagens não bloqueia nada na Fase 2.**

### 3.5 Busca e organização (uma tela só)

- **Busca:** sem acentos, por palavras em qualquer ordem, nos nomes em português, nos nomes populares e no nome original (leg press, crossover, stiff).
- **Filtros, combináveis com a busca:**
  - linha de chips de grupo muscular ("Todos" e os grupos);
  - botão "Equipamento: Todos", que abre uma folha com as opções.
- **Sem busca e sem filtro,** a lista começa por **Favoritos** (se houver), depois **Recentes** (até 10, se houver) e depois todos, em ordem alfabética. Com busca, favoritos e recentes sobem na ordem dos resultados.
- **Favoritar e desfavoritar:** na página de ajuda. A linha mostra uma estrela quando o exercício é favorito.
- **Recentes:** exercícios usados numa sessão concluída ou adicionados a uma ficha, pela data do último uso.
- **Seleção ao montar o dia:** a mesma tela em modo de seleção. Toca-se em vários e depois em "Adicionar (n)". Cada um entra com a última configuração usada para ele em qualquer ficha ou, se nunca foi usado, com os padrões das preferências do Treino (iniciais: 3 séries, 10 repetições, 60 s de descanso), editáveis.

### 3.6 Exercícios personalizados

**Campos:**

- obrigatórios: nome, grupo principal, equipamento e forma de registro;
- opcionais: nomes alternativos, grupos secundários e observações (que aparecem na ajuda como "Suas observações").

**Editar** muda o nome nas fichas (elas guardam a referência); sessões antigas mantêm o nome copiado. A evolução junta tudo pelo id e mostra o nome atual.

**Excluir** (seção 6.4):

| Situação | O que acontece |
| --- | --- |
| Está em alguma ficha | Bloqueado, com a lista de onde está |
| Não está em ficha e não tem histórico | Excluído de vez |
| Tem histórico | Marcado como excluído: some da busca e das listas, o histórico continua legível |

## 4. Métodos de execução

O método é definido por exercício na ficha. Cada série também tem um campo de método (vazio = herda do exercício), já presente nos dados para o futuro.

| Método | Na v1 | Como registra | O que fica para o futuro |
| --- | --- | --- | --- |
| Normal | **Funcional** | Uma entrada por série: carga e repetições | — |
| Unilateral | **Funcional** | Cada série com **lado esquerdo e lado direito** (carga e repetições de cada um), atalho "mesmo valor nos dois lados"; a meta vale por lado; o descanso começa ao concluir a série (os dois lados) | Escolher a ordem dos lados |
| Isometria | **Funcional** | **Segundos** (com carga extra opcional); a meta é em segundos; cronômetro da série opcional (iniciar e parar preenche os segundos, por horário) | — |
| Drop-set | Informativo | Aparece no exercício durante o treino; registra como série normal (carga principal e repetições), com observação livre na série | Etapas de redução de carga como entradas extras da série |
| Rest-pause | Informativo | Igual ao drop-set | Mini-séries com a pausa em segundos como entradas extras |
| Bi-set | Informativo | O exercício fica marcado como bi-set com o seguinte; a tela do treino mostra "Bi-set com …" e permite ir ao par com um toque. O descanso segue o configurado | Alternância automática e descanso só depois do par |

**Estrutura das séries** (não precisa ser refeita para os métodos futuros):

```ts
interface SessionSet {
  id; warmup: boolean; technique: Technique | null;   // null = método do exercício
  done: boolean; doneAt: string | null; note: string;
  entries: SetEntry[];
}
interface SetEntry {
  part: "principal" | "esquerdo" | "direito" | "reducao" | "mini-serie";
  load: number | null; reps: number | null; seconds: number | null;
  restBeforeSec: number | null;                         // pausa antes desta entrada (rest-pause futuro)
}
```

Combinações aceitas na v1, conferidas pelo validador:

| Método | Entradas da série |
| --- | --- |
| Normal, drop-set, rest-pause, bi-set | Uma entrada "principal" |
| Unilateral | "esquerdo" e "direito" |
| Isometria | Uma "principal" com segundos |

Uma versão futura só amplia a lista de combinações aceitas; o formato do registro continua o mesmo.

## 5. Cargas, repetições e incrementos

- **Unidade:** kg. Valores decimais aceitos com vírgula ou ponto, pelo mesmo leitor da Alimentação (`parseDecimal`).
- **Armazenamento:** número em kg, normalizado em gramas inteiras na gravação (`Math.round(kg × 1000) / 1000`). Os botões − e + somam e subtraem em gramas inteiras, para não acumular erro (0,1 + 0,2 continua 0,3).
- **Exibição:** formatador próprio de carga, com até 3 casas e sem zeros à direita (42,5; 1,25; 0,125). Nunca usa o `formatNumber` de 1 casa. Vale para a tela do treino, o histórico, a evolução, os gráficos e o backup (o backup guarda o número, não o texto).
- **Passo dos botões:**
  - nas preferências do Treino: 0,5 kg, 1 kg (padrão), 2,5 kg ou personalizado (0,1 a 50 kg, até 2 casas);
  - cada exercício da ficha pode ter passo próprio (vazio = o das preferências);
  - o texto da opção é "Passo dos botões − e +", com a explicação "Só muda quanto cada toque soma ou subtrai. O ASCEND não sugere aumento de carga."
- **Limites:**

  | Valor | Faixa |
  | --- | --- |
  | Carga | 0 a 1.000 kg (vazia é permitida: "—") |
  | Repetições | inteiro de 0 a 999 |
  | Segundos | inteiro de 1 a 3.600 |
  | Meta | faixa com mínimo ≤ máximo: de 1 a 100 repetições, ou de 1 a 3.600 segundos nos exercícios por tempo (ajuste da Etapa A) |
  | Descanso | 0 a 1.800 s |
  | Séries por exercício | 1 a 20 |

  Erros são explicados no campo e não são gravados.
- **Preenchimento ao abrir uma série:**
  - carga = a da mesma série (pelo número) na última sessão concluída com o exercício; senão, a da última série dessa sessão; senão, a carga planejada; senão, vazio;
  - repetições = as da sessão anterior na mesma série; senão, o alvo (o máximo da faixa ou a meta fixa);
  - tudo editável, com − e + de 1 repetição;
  - **nada aumenta sozinho.**

## 6. Execução, persistência e segurança dos dados

### 6.1 Tela do treino

- **Topo:** nome do treino, tempo decorrido (sem as pausas), progresso geral (séries concluídas de planejadas, em barra) e um indicador de tela acesa.
- **Exercício atual:** nome, método, meta, observações da ficha, ajuda e, se houver par, "Bi-set com …".
- **Séries:** cada linha tem número, "Anterior: 40 kg × 10", carga (− +), repetições (− +) ou segundos, e **Concluir**.
  - Concluir mostra um retorno visual curto (marca e leve destaque, desligado com "reduzir movimento") e inicia o descanso, se houver.
  - Séries concluídas continuam editáveis.
  - "Adicionar série" e "Remover série": remover uma série concluída pede confirmação.
  - Observação por série.
- **Base, ao alcance do polegar:** Anterior, Visão geral (folha com todos os exercícios e o progresso; toca para pular) e Próximo, todos com 48 px. Pular um exercício é só avançar: as séries ficam não feitas.

### 6.2 Descanso por horário de término

- **Estado guardado na sessão:**
  - correndo: `{ endsAt, totalSec }`;
  - pausado: `{ remainingSec, totalSec }`.
- O restante é sempre `endsAt − agora`, nunca um contador. A tela redesenha a cada 250 ms só enquanto visível.
- **Ações:** pausar e continuar, −15 s, +15 s e pular. Registrar a próxima série com o descanso correndo é permitido. Pausar a sessão pausa o descanso.
- **Ao terminar:**
  - aviso visual e anúncio para leitor de tela;
  - vibração e som curto (gerado no aparelho, sem arquivo), opcionais e ligados por padrão;
  - só funcionam com o app aberto e visível, e podem exigir que a página já tenha sido tocada (o que ocorre ao concluir a série).
  - Com a tela bloqueada ou o app em segundo plano não há aviso (PWA sem servidor). Ao voltar, aparece "O descanso terminou há 1 min 20 s".

### 6.3 Gravação, recuperação e sessões simultâneas

- **A sessão é gravada no IndexedDB:**
  - ao iniciar;
  - ao concluir, editar, adicionar ou remover série;
  - ao sair de um campo editado;
  - ao trocar de exercício;
  - ao iniciar, pausar ou ajustar o descanso;
  - ao pausar, retomar e finalizar.

  O que estava digitado e não saiu do campo pode se perder num fechamento abrupto. Por isso a carga e as repetições são gravadas ao sair do campo e ao concluir.
- **Ao abrir o app,** o carregamento procura sessões em andamento ou pausadas pelo índice de status. Se houver, Treino e Início mostram o cartão "Treino em andamento", com Retomar, e a sessão volta no mesmo exercício e com o descanso certo.
- **Uma sessão ativa por vez,** garantida no banco: iniciar faz, numa transação, a verificação "não existe sessão ativa" e a criação. Se existir, a tela oferece Retomar, Finalizar ou Descartar.
- **Duas abas:** cada gravação confere um contador de revisão da sessão dentro da transação. Se outra aba gravou antes, nada é sobrescrito: a tela recarrega a sessão e avisa "O treino foi atualizado em outra aba".
- **Sessão esquecida aberta:** se a última série tem mais de 30 min, a finalização sugere como término o horário da última série mais o descanso dela. A sugestão fica visível e é editável. Treino e Início mostram há quanto tempo a sessão está aberta.
- **Descartar** pede confirmação e apaga só aquela sessão.
- **Offline:** tudo é local. A biblioteca está no pacote, guardado pelo service worker. Nenhuma chamada externa.

### 6.4 Exclusões e alterações sem efeito retroativo

| Ação | Efeito |
| --- | --- |
| Editar a ficha | Não muda sessões concluídas nem a sessão em andamento (cópia feita ao iniciar) |
| Arquivar ficha | Some da lista principal, histórico intacto, pode voltar |
| Excluir ficha | Confirmação ("As sessões feitas com esta ficha continuam no histórico"); nas sessões o vínculo vira vazio e o nome copiado fica |
| Excluir exercício personalizado | Ver 3.6; nunca quebra referência |
| Exercício da biblioteca retirado numa versão futura | Lápide com o nome; histórico intacto |
| Editar sessão concluída | Séries, entradas, conclusão, observações, horário de início e duração; o dia lógico é recalculado pelo novo início |
| Excluir sessão | Confirmação; semana, histórico, evolução e Início se recalculam na leitura |

**Por que não fica inconsistente:** semana, histórico, evolução, Início e o futuro XP são **calculados na leitura** a partir das sessões. Nada derivado é guardado à parte.

### 6.5 Tela acesa durante o treino

- **Opção nas preferências do Treino:** "Manter a tela acesa durante o treino", ligada por padrão.
- **Vale** enquanto houver sessão em andamento (não pausada) e o app estiver visível, em qualquer tela do app.
- **Usa a Screen Wake Lock API.** Comportamento documentado pelos navegadores:
  - o bloqueio é **liberado automaticamente** quando o app sai de vista (trocar de app, minimizar, botão de energia);
  - o ASCEND pede de novo ao voltar a ficar visível, se a sessão continua em andamento;
  - o navegador pode **recusar** (bateria baixa, economia de energia, moldura sem permissão, navegador sem suporte);
  - só funciona em HTTPS (o site publicado).
- **Quando não funciona:**
  - o indicador no topo mostra "Tela acesa indisponível";
  - uma vez por sessão aparece a nota: "Este navegador não permitiu manter a tela acesa. O descanso continua contando pelo horário. Se quiser, aumente o tempo de bloqueio da tela nas configurações do aparelho.";
  - nada mais muda.
- **Na prévia do Claude** (moldura), provavelmente indisponível.
- **Não há garantia** de funcionamento em todos os aparelhos. A confirmação real é no Android (seção 11.4).

## 7. Arquitetura e arquivos

```
tools/exercises/            fonte (subconjunto copiado do Free Exercise DB), curadoria, glossário, gerador e conferência
src/data/exercises/         biblioteca gerada (pacote principal; ver divergência 4)
src/domain/training/
  types.ts                  tipos, validadores e limites
  library.ts                biblioteca + personalizados, busca, filtros, favoritos e recentes
  exercises.ts              exercício personalizado: formulário, validação, exclusão segura
  program.ts                fichas, dias, exercícios, séries planejadas, reordenação, padrões
  session.ts                iniciar (cópia), séries e entradas, pausa, retomada, duração, finalização, edição, término sugerido
  timer.ts                  descanso por horário de término
  loads.ts                  leitura, normalização, passo em gramas e formatação de carga
  schedule.ts               planejado × realizado, treino de hoje, próximo treino
  history.ts                histórico, evolução por exercício, comparação, séries dos gráficos, Epley opcional
  facts.ts                  ponto de conexão com o motor de XP
src/data/repositories/trainingRepository.ts
src/features/training/
  state.ts, TrainingScreen.tsx, Training.css
  week/                     WeekStrip (evoluído), folha do dia, cartão de hoje
  programs/                 lista, editor da ficha, editor do dia, configuração do exercício
  library/                  biblioteca (busca, filtros, seleção), ajuda, exercício personalizado, folha de equipamento
  session/                  tela do treino, linha de série, descanso, visão geral, finalização, cartão de retomada, tela acesa
  history/                  histórico, detalhe e edição da sessão, evolução do exercício
src/ui/components/          Stepper, LineChart (SVG + tabela), ReorderButtons
```

**Arquivos compartilhados alterados** (mudança mínima, com teste de regressão):

| Arquivo | Mudança | Regressão coberta por |
| --- | --- | --- |
| `src/data/db/schema.ts`, `migrations.ts` | Stores e migração v5 (as 1–4 ficam intactas) | Integração v4 → v5 com dados da Alimentação |
| `src/data/backup/validators.ts` | Validadores e referências do Treino | Unitários de backup, round-trip completo |
| `src/features/backup/backupActions.ts` | Nomes das stores na prévia de importação | E2E de backup |
| `src/app/router.ts` | Seções `#/treino/...` e rota da sessão | Unitários de rotas (Alimentação inclusive) |
| `src/app/services.ts`, `boot.ts` | Repositório do Treino e sessão ativa no carregamento | E2E do app e recuperação |
| `src/features/home/HomeScreen.tsx`, `nextStep.ts` | Linha do Treino real; próximo passo "Monte sua ficha" depois de "Monte sua dieta" | Unitários de `nextStep`, E2E do Início |
| `src/ui/icons.ts`, `src/ui/index.ts` | Ícones e componentes novos | Typecheck e suítes |
| `tests/e2e/responsive.test.ts` | Treino em 430 px | — |
| `PROGRESS.md`, `README.md` | Documentação | — |

A Alimentação v2 não muda.

## 8. Modelo de dados (v5)

```ts
type ExerciseId = string;     // "lib:<id da fonte>" ou "own:<uuid>"
type Measure = "carga-reps" | "reps" | "tempo";
type Technique = "normal" | "unilateral" | "drop-set" | "bi-set" | "rest-pause" | "isometria";

interface CustomExercise {    // customExercises
  id; name; searchKey; altNames: string[]; group: MuscleGroup; secondary: MuscleGroup[];
  equipment: Equipment; measure: Measure; notes: string;
  createdAt; updatedAt; deletedAt: string | null;
}

interface ExercisePrefs {     // exercisePrefs (como foodPrefs na Alimentação)
  exerciseId; favorite: boolean; lastUsedAt: string | null; useCount: number;
  lastConfig: ExerciseConfig | null;   // última configuração usada numa ficha (padrão ao adicionar de novo)
}

interface TrainingProgram {   // trainingPrograms: uma ficha = um documento
  id; name; description; archived: boolean; days: ProgramDay[]; createdAt; updatedAt;
}
interface ProgramDay { id; name; weekdays: number[]; estimatedMinutes: number | null; exercises: ProgramExercise[] }
interface ProgramExercise extends ExerciseConfig { id; exerciseId }
interface ExerciseConfig {
  measure: Measure; technique: Technique; restSec: number; notes: string;
  loadStep: number | null;    // null = passo das preferências
  sets: PlannedSet[];         // iguais por padrão; ajustáveis um a um
}
interface PlannedSet { warmup: boolean; technique: Technique | null; target: { min: number; max: number } | null; load: number | null }

interface TrainingSession {   // trainingSessions
  id; dayKey; status: "em-andamento" | "pausada" | "concluida"; revision: number;
  programId: string | null; programName: string; dayId: string | null; dayName: string;
  startedAt; finishedAt: string | null; pauses: { from: string; to: string | null }[];
  durationSec: number | null; durationEdited: boolean;
  current: number; rest: { endsAt: string | null; remainingSec: number | null; totalSec: number } | null;
  exercises: SessionExercise[]; exerciseIds: string[]; notes: string; createdAt; updatedAt;
}
interface SessionExercise {
  key; exerciseId; name; group; equipment; measure; technique; restSec; notes; pairedWithNext: boolean;  // cópia da ficha
  planned: PlannedSet[]; sets: SessionSet[];   // SessionSet e SetEntry: seção 4
}

interface TrainingPrefs {     // trainingPrefs (registro único)
  id: "prefs"; activeProgramId: string | null; loadStep: number;
  defaults: { sets: number; reps: number; restSec: number };
  restAlert: { vibrate: boolean; sound: boolean }; keepScreenOn: boolean; showEstimate: boolean; updatedAt;
}
```

- Ficha e sessão são documentos inteiros: gravação atômica, reordenação simples, recuperação trivial.
- A sessão guarda cópia de nome, grupo, equipamento, forma de registro, método, descanso e séries planejadas: o histórico não depende da ficha nem do exercício atuais.
- A duração é `término − início − soma das pausas`, a menos que tenha sido editada (`durationEdited`).
- Peso corporal não é pedido nem guardado.

## 9. Migração v5, backup e integridade

**Migração v5** (nova; as migrações 1–4 não mudam), dentro da transação de upgrade:

| Store | Chave | Índices |
| --- | --- | --- |
| `customExercises` | `id` | `by_searchKey` |
| `exercisePrefs` | `exerciseId` | — |
| `trainingPrograms` | `id` | — |
| `trainingSessions` | `id` | `by_day`, `by_status`, `by_exercise` (`exerciseIds`, multiEntry) |
| `trainingPrefs` | `id` | — |

- Só cria stores; **nenhum registro existente é lido ou alterado.** Qualquer erro desfaz o upgrade inteiro.
- O `upgradeBackupData` da v5 acrescenta as stores vazias a backups das versões 1–4.

**Backup:**

- as cinco stores entram em `BACKUP_STORES`, com validadores estritos (chaves conhecidas, tipos, datas ISO, `dayKey` válido, números nos limites da seção 5, combinações de entradas da seção 4);
- a importação continua verificando tudo antes de gravar e restaurando numa transação só.

**Verificação cruzada (recusa o backup sem alterar nada):**

1. exercício de ficha ou de sessão que não está na biblioteca (nem como lápide) nem nos personalizados do backup;
2. `exercisePrefs` de exercício inexistente;
3. sessão com `programId` de ficha ausente (deve ser vazio quando a ficha foi excluída);
4. mais de uma sessão em andamento ou pausada;
5. ficha ativa inexistente ou arquivada;
6. exercício personalizado excluído que ainda está em alguma ficha.

## 10. Experiência completa (conferência do fluxo pedido)

| Fluxo | Coberto por |
| --- | --- |
| **A. Montagem:** criar, nomear, dias livres, nomear e ordenar dias, adicionar e reordenar exercícios, séries, repetições, descanso, métodos, salvar e editar | Fichas (abaixo), 3.5, 4, 5 |
| **B. Biblioteca:** pesquisar, filtrar por grupo e equipamento, consultar, instruções, fonte, personalizados, favoritos | 3.3, 3.5, 3.6 |
| **C. Execução:** iniciar pela ficha, ver exercícios, ajuda, carga e repetições, concluir, adicionar e remover série, descanso, pausar e retomar, recuperar, finalizar | 6.1–6.3, Finalizar (abaixo) |
| **D. Histórico e evolução:** sessões, detalhe, editar, excluir com segurança, evolução por exercício, gráficos reais | 6.4, Evolução (abaixo) |
| **E. Integração:** Início real, próximo treino, semana, planejado × realizado, dados para o XP | Semana e Início (abaixo), `facts.ts` |

### Fichas

- Lista com a ativa no topo; arquivadas recolhidas.
- **Na ficha:** criar (nome obrigatório, descrição opcional), renomear, duplicar ("(cópia)"), arquivar, excluir, definir como ativa.
- **No editor da ficha:** dias em quantidade livre, com nome, dias da semana opcionais, duração estimada opcional (informativa) e número de exercícios; adicionar, duplicar, remover (com confirmação se tiver exercícios) e reordenar com botões ↑ ↓ de 48 px. Arrastar fica para depois.
- **No editor do dia:** exercícios em ordem, mostrando "4 × 8–12, 90 s" e o método; adicionar (seleção múltipla), remover e reordenar.
- **Configuração do exercício:**
  - séries;
  - meta fixa ou em faixa (ou segundos);
  - descanso, método, passo de carga e observações;
  - "Ajustar séries uma a uma" (aquecimento, meta e carga planejada por série).
- **Gravação:** o editor trabalha num rascunho, e "Salvar ficha" grava tudo de uma vez. Sair com alterações pede confirmação.
- Uma divisão (ABC, Push/Pull/Legs…) é só o nome que você dá; não há modelos impostos.

### Iniciar e finalizar

- **Início do treino:**
  - pelo cartão de hoje ou pelo dia na ficha: "Começar" mostra o plano (exercícios, séries, metas, descansos) e o botão **Iniciar treino**;
  - também é possível iniciar qualquer dia da ficha ativa ou de outra ficha.
- **Finalizar:**
  - o resumo mostra séries concluídas de planejadas, a duração calculada (editável), o horário e as observações;
  - séries não concluídas ficam como não feitas;
  - sessão sem nenhuma série concluída pede confirmação para finalizar.

### Evolução e gráficos (dados reais primeiro)

- **Base dos cálculos:** séries concluídas que não são de aquecimento.
- **Por sessão, para cada exercício:**

  | Medida | Como é calculada |
  | --- | --- |
  | Maior carga | Maior carga entre as entradas |
  | Repetições na maior carga | Maior número de repetições entre as entradas com essa carga |
  | Séries concluídas | Contagem |
  | Repetições totais | Soma |

  Unilateral: os lados aparecem separados nas tabelas (E 20 kg × 10, D 20 kg × 9); os gráficos usam a maior carga entre os lados e as repetições correspondentes. Repetições sem carga: repetições máximas por série. Tempo: segundos máximos.
- **Evolução do exercício** (pela ajuda, pelo histórico, pela ficha e pela tela do treino):
  - últimas sessões com todas as séries;
  - comparação, em texto neutro, de cada sessão com a anterior: "Maior carga: 42,5 kg (anterior: 40 kg). Séries concluídas: 3 (anterior: 3)";
  - gráficos de maior carga e de repetições, só com 2 ou mais sessões com o dado, até as últimas 20, cada um com tabela acessível;
  - sem "recorde", cores de julgamento, setas de desempenho ou sugestão de carga.
- **Estimativa de Epley:**
  - desligada por padrão (`showEstimate`);
  - ao ligar, aparece como linha secundária, com o rótulo "Estimativa calculada pela fórmula de Epley. Não é uma carga testada e não precisa ser testada.";
  - usa só séries de carga e repetições com até 10 repetições;
  - nunca aparece no Início, nos resumos ou no XP.

### Semana e Início

- **Semana:**

  | Situação | Como aparece |
  | --- | --- |
  | Realizado | Marca preenchida e número de sessões |
  | Planejado | Contorno com o nome curto do dia da ficha ativa |
  | Planejado em dia passado sem sessão | Só o contorno, sem cor de falta nem "perdido" |
  | Sem treino | Vazio |
  | Hoje | Destacado |

  A diferença não depende só de cor (forma e texto). Tocar num dia abre a folha com as sessões e o que estava planejado. Respeita o início da semana dos Ajustes e o dia lógico. **Nada vira realizado sozinho.**
- **Próximo treino:** o dia da ficha ativa depois do dia da sessão concluída mais recente dessa ficha; sem sessões, o primeiro dia. Se hoje tem dia planejado, o cartão mostra "Hoje: …".
- **Cartão de hoje e Início,** em ordem de prioridade:
  1. em andamento ou pausado (Retomar, há quanto tempo);
  2. concluído hoje (nome e duração, ou "2 treinos concluídos hoje");
  3. planejado hoje;
  4. próximo treino;
  5. "Monte sua ficha".

  Nada inventado.

### Ponto de conexão com o XP

`trainingFacts(sessões)` devolve, para cada sessão **concluída**: id, dia lógico, término, tipo "musculação" (intensa), séries concluídas, exercícios com carga registrada e se há observação.

**Regras da Etapa 1 preservadas para a Fase 4:**

- sem XP por duração, volume, séries, carga ou peso;
- sessões intensas no mesmo dia: 1ª 100%, 2ª 50%, 3ª em diante 0;
- até 6 sessões intensas por semana; o 7º dia seguido sem descanso não rende;
- descanso valorizado.

Recomendação registrada para a Fase 4: sessão sem nenhuma série concluída não conta. Nenhuma tela desta fase mostra XP.

## 11. Etapas, critérios e validação

### 11.1 Processo de cada etapa

1. Objetivo.
2. Arquivos envolvidos.
3. Decisões técnicas.
4. Critérios de aceitação.
5. Riscos e dependências.
6. **Sua aprovação.**
7. Implementação.
8. Testes.
9. Relatório objetivo.
10. PROGRESS.md atualizado.

A etapa seguinte só começa depois da sua aprovação.

### 11.2 Etapas

**A — Fundação**

- **Objetivo:** tipos, validação e regras puras; migração v5; repositório; backup e restauração; esqueleto das rotas.
- **Arquivos:** `src/domain/training/*`, `trainingRepository.ts`, `schema.ts`, `migrations.ts`, `validators.ts`, `router.ts`, `services.ts`, `boot.ts`.
- **Critérios:** 8, 15, 16, 21, 22, 25, 35 e 38, nas partes de domínio e dados.
- **Testes:** unitários (ficha, sessão, entradas, cargas, descanso, datas, semana, histórico, validadores, conversão de backups); integração (v4 → v5 com Alimentação intacta, índices, sessão única, revisão, exclusões, backup completo); suíte antiga sem regressão.
- **Riscos e dependências:** T6, T7, T11.

**B — Fichas e biblioteca**

- **Objetivo:** curadoria e gerador; biblioteca com busca, filtros, favoritos e recentes; ajuda; personalizados; fichas, dias e configuração.
- **Arquivos:** `tools/exercises/*`, `src/data/exercises/*`, `features/training/programs/*`, `library/*`, `docs/fontes-exercicios.md`.
- **Critérios:** 1–7, 26–28, 32 e 36.
- **Testes:** correspondência frase a frase, glossário, mídia recusada sem licença, busca e filtros, E2E de montagem, layout.
- **Riscos e dependências:** T1, T2, T5, T10.

**C — Execução**

- **Objetivo:** iniciar, tela do treino, séries e entradas (normal, unilateral, isometria), métodos informativos, descanso, pausa, retomada, recuperação, sessões simultâneas, finalização, tela acesa.
- **Arquivos:** `features/training/session/*`, `Stepper`, `timer.ts`, `loads.ts`, `boot.ts`.
- **Critérios:** 9–16, 29–31, 34 e 35.
- **Testes:** E2E com relógio simulado (descanso, recarregar no meio), wake lock simulado (com e sem suporte), duas abas.
- **Riscos e dependências:** T3, T4, T8, T9, T12.

**D — Histórico e evolução**

- **Objetivo:** histórico, detalhe, edição e exclusão; evolução, comparação e gráficos; Epley opcional.
- **Arquivos:** `features/training/history/*`, `LineChart`, `history.ts`.
- **Critérios:** 17, 18 e 33.
- **Testes:** cálculos da evolução (unilateral, tempo, aquecimento fora), mínimo de dados, edição refletida, exclusão segura, Epley desligado.
- **Riscos e dependências:** T6.

**E — Integração e acabamento**

- **Objetivo:** semana planejado × realizado; Início e próximo passo; `trainingFacts`; responsividade; acessibilidade; regressão completa; capturas; documentação.
- **Arquivos:** `week/*`, `home/*`, `facts.ts`, `responsive.test.ts`.
- **Critérios:** 19, 20, 23–25 e 37.
- **Testes:** os 17 passos E2E, auditoria em 5 larguras, suíte completa.
- **Riscos e dependências:** T6, T8.

### 11.3 Critérios de aceitação

Mantidos da versão 1 (com ajustes marcados como *ampliado*):

1. O app abre sem nenhum dado de treino e sem nada inventado: estados vazios e o próximo passo "Monte sua ficha".
2. Ficha: criar, renomear, descrever, duplicar, arquivar, excluir, definir como ativa; dias em quantidade livre e reordenáveis.
3. Dia: nome, dias da semana opcionais, duração estimada opcional (informativa), contagem de exercícios, adicionar, remover e reordenar exercícios.
4. *(ampliado)* Busca por nome, nome popular e nome original, sem acentos, com filtros de grupo e equipamento combináveis; cada linha mostra grupo e equipamento; a ajuda abre antes de adicionar.
5. *(ampliado)* Ajuda com as seções da 3.3, fonte, licença, original frase a frase, "Não cadastrado na fonte" no lugar de cada ausência (ou linha única para Orientações vazias), aviso de segurança; demonstração só se houver mídia licenciada.
6. Exercício personalizado: criar, editar, excluir; excluir não apaga histórico nem deixa ficha com referência quebrada.
7. *(ampliado)* Configuração por exercício: séries, repetições fixas ou faixa (ou segundos), descanso, método, observações, passo de carga, séries ajustáveis uma a uma; valores inválidos explicados e não gravados.
8. Mudar a ficha não altera sessões já feitas nem a sessão em andamento.
9. Iniciar treino mostra o plano do dia e cria uma sessão separada com a cópia da ficha.
10. Durante o treino: exercício atual, série, meta, carga anterior, carga e repetições atuais, concluir, ajuda, anterior e próximo, progresso geral.
11. Exercício de peso corporal registra repetições sem exigir carga; exercício por tempo registra segundos.
12. Séries editáveis (inclusive concluídas) até finalizar; adicionar e remover série.
13. Descanso usa o intervalo do exercício; mostra o restante; pausa, ajusta e pode ser pulado; não bloqueia; continua certo após recarregar.
14. Pausar e retomar; fechar e reabrir recupera a sessão no mesmo exercício; descartar pede confirmação.
15. Finalizar grava data e horários, exercícios, séries, cargas, repetições, observações e a duração real (sem as pausas).
16. Sessão iniciada às 02:30 pertence ao dia anterior (virada às 04:00).
17. Histórico: lista, detalhe, edição e exclusão com confirmação; semana, evolução e Início acompanham.
18. *(ampliado)* Evolução por exercício: últimas sessões, comparação neutra com a anterior, gráficos de carga e repetições só com 2+ sessões, sem julgamento; Epley opcional (critério 33).
19. Semana: realizado, planejado e sem treino distinguíveis sem depender de cor; hoje destacado; início da semana respeitado; nada vira realizado sozinho.
20. Início mostra o estado real do Treino.
21. Backup leva e traz fichas, personalizados, preferências de exercícios, sessões e preferências; referências inválidas recusadas sem alterar nada; backups antigos importáveis.
22. Migração v4 → v5 preserva todos os dados da Alimentação e dos ajustes.
23. Tudo offline; nenhuma requisição externa.
24. Em 360, 390, 430, 768 e 1280 px: sem rolagem horizontal, alvos ≥ 40 px (≥ 48 px nos controles do treino), texto ≥ 13 px, folhas inteiras, temporizador visível.
25. Nenhum dado do usuário em localStorage; nenhum erro de JavaScript; suíte completa sem regressão.

Novos, da revisão:

26. Favoritos: marcar e desmarcar na ajuda; aparecem primeiro na biblioteca e sobem na busca.
27. Recentes: até 10, pela última vez usado numa sessão concluída ou numa ficha.
28. Ao adicionar, o exercício recebe a última configuração usada para ele ou os padrões das preferências.
29. Unilateral registra esquerdo e direito em cada série, com atalho "mesmo valor nos dois lados".
30. Isometria registra segundos, com cronômetro opcional por horário.
31. Drop-set, rest-pause e bi-set aparecem durante o treino sem automação; as séries usam o formato de entradas, que aceita os registros especializados futuros sem mudar a estrutura.
32. Passo dos botões configurável (0,5, 1, 2,5 kg ou personalizado) nas preferências e por exercício; o texto deixa claro que não é recomendação.
33. Epley desligado por padrão; quando ligado, rotulado como estimativa, só com séries de até 10 repetições, nunca em resumos nem no XP.
34. Tela acesa: ligada por padrão quando suportada, desligável, pedida de novo ao voltar ao app, aviso quando indisponível; sem suporte, nada quebra.
35. Uma sessão ativa por vez (garantido no banco); duas abas não sobrescrevem a mesma sessão.
36. Estrutura de mídia pronta: sem mídia, nada aparece; o gerador recusa mídia sem licença aceita e crédito.
37. O próximo passo do Início inclui "Monte sua ficha" (depois de "Monte sua dieta"), sem alterar a Alimentação.
38. Cargas decimais preservadas em todas as telas, no histórico e no backup (1,25 e 42,5 kg exibidos como digitados), e os botões não acumulam erro.

### 11.4 Validação

**Testes automatizados** (só serão declarados quando executados):

| Tema | Unitário | Integração (Chrome) | E2E (Chrome) |
| --- | --- | --- | --- |
| Fichas: cadastro, edição, dias, exercícios, reordenação | ✓ | ✓ persistência | ✓ |
| Biblioteca: busca, filtros, favoritos, recentes | ✓ | — | ✓ |
| Tradução e correspondência com a fonte | ✓ gerador e teste | — | ✓ ver original |
| Exercícios personalizados e exclusão segura | ✓ | ✓ | ✓ |
| Registro de séries e entradas, métodos | ✓ | — | ✓ |
| Cargas decimais e incrementos | ✓ | ✓ round-trip | ✓ |
| Descanso por horário de término | ✓ | — | ✓ relógio simulado, recarregar |
| Pausa, retomada, recuperação, sessão única, duas abas | ✓ | ✓ | ✓ |
| Histórico, edição, exclusões | ✓ | ✓ | ✓ |
| Evolução e gráficos | ✓ | — | ✓ |
| Dia lógico 02:30 e 04:00 | ✓ | — | ✓ |
| Migração v4 → v5 com Alimentação intacta | — | ✓ | — |
| Backup e restauração, referências | ✓ | ✓ | ✓ |
| Regressão da Alimentação, Início, navegação, PWA | ✓ suítes atuais | ✓ | ✓ suítes atuais |
| Responsividade (360, 390, 430, 768, 1280) | — | — | ✓ auditoria |
| Tela acesa (API simulada, com e sem suporte) | ✓ | — | ✓ |

**E2E dos 17 passos,** num fluxo só, com relógio simulado:

1. app sem dados;
2. criar ficha;
3. criar dias;
4. adicionar exercícios;
5. consultar a ajuda;
6. configurar séries, repetições e descanso;
7. salvar;
8. iniciar;
9. registrar séries e cargas (inclusive 42,5 kg);
10. usar o temporizador;
11. pausar e retomar;
12. finalizar;
13. histórico;
14. evolução;
15. recarregar;
16. exportar e importar;
17. conferir que os dados ficaram intactos.

Além deles: recarregar no meio do treino e do descanso, sessão às 02:30, voltar do Android e duas abas.

**Depende de aparelho Android real** (os testes no Chrome de computador não substituem):

1. A tela acesa durante o treino e o pedido de novo ao voltar ao app.
2. Vibração e som no fim do descanso e o comportamento com o modo silencioso.
3. Teclado decimal com vírgula nos campos de carga.
4. Alcance com uma mão e alvos de 48 px na tela do treino.
5. Voltar do sistema durante o treino.
6. Recuperação depois de o sistema encerrar o app em segundo plano.
7. Uso offline na academia, instalado como app.
8. Desempenho num aparelho intermediário.
9. Leitura básica com TalkBack.

Tudo isso depende do site publicado: a moldura da prévia bloqueia service worker e downloads, e provavelmente a tela acesa.

## 12. Fora da Fase 2 e preparado para depois

| Item | Situação |
| --- | --- |
| Cardio, mobilidade, dia de descanso | Fora; etapa própria antes do motor de progressão (o XP de descanso e de cardio depende deles) |
| XP, atributos, missões, Jornada | Fases 4 e 5; leem `trainingFacts` |
| Demonstrações visuais | Estrutura pronta (3.4); entram quando houver fonte com licença aceita |
| Revisão profissional do conteúdo | Campo `reviewed` pronto; o processo de revisão fica para quando houver revisor |
| Drop-set e rest-pause especializados | Formato de entradas pronto (seção 4) |
| Bi-set automático | Marcação de par pronta (`pairedWithNext`) |
| Trocar ou acrescentar exercício durante a sessão | Futuro; na v1 dá para pular e anotar |
| Arrastar para reordenar | Futuro; na v1, botões ↑ ↓ |
| Fotos próprias de exercícios | Futuro (aumentaria o backup) |
| Aviso de descanso com o app fechado | Exigiria push com servidor (risco R3 da Etapa 1) |
| Libras, medidas corporais, sincronização | Fora |

## 13. Riscos

| # | Risco | Mitigação |
| --- | --- | --- |
| T1 | Conteúdo dos exercícios sem revisão profissional | Fonte, licença e original visíveis; nada acrescentado; "Não cadastrado na fonte"; aviso de segurança; lista curada disponível para sua revisão |
| T2 | Erro de tradução | Frase a frase, original ao lado, teste de correspondência |
| T3 | Sem aviso do descanso com tela bloqueada ou app em segundo plano | Horário de término (preciso em qualquer caso); aviso ao voltar ("terminou há…"); tela acesa quando possível; explicado na tela |
| T4 | Perder parte de um treino | Gravação a cada ação e ao sair do campo; recuperação ao abrir; confirmação para descartar |
| T5 | Tamanho do pacote | Biblioteca medida na Etapa B; separar o arquivo só acima de 40 KB gzip, com aviso (muda o build compartilhado) |
| T6 | Regressão em partes compartilhadas | Mudanças mínimas listadas na seção 7; suíte completa a cada etapa |
| T7 | Esquema 5 impede voltar a uma versão anterior | Proteção já existente; backup antes de atualizar |
| T8 | Uso com uma mão em telas pequenas | Ações na metade de baixo, 48 px, auditoria em 360 px, validação no Android |
| T9 | Sessões esquecidas abertas | Término sugerido pela última série; aviso de há quanto tempo está aberta |
| T10 | Cobertura irregular da fonte (quase sem erros comuns e cuidados) | Exposto como ausência, sem preencher |
| T11 | Arredondamento de cargas na exibição (`formatNumber` com 1 casa) | Formatador de carga próprio e teste com 1,25 e 42,5 kg |
| T12 | Tela acesa recusada ou indisponível | Indicador e nota; nada depende dela |
