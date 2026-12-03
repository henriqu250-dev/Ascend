# ASCEND — PROGRESS

Última atualização: 03/12/2026

## Estado atual

**Fase 2 (Treino): auditoria e planejamento concluídos, aguardando sua aprovação. Nada da Fase 2 foi implementado.** Planejamento completo em [`docs/fase-2-escopo.md`](docs/fase-2-escopo.md); resumo abaixo.

Antes disso: Alimentação v2 implementada e testada (catálogo TACO/TBCA, medidas caseiras, alimentos próprios, dietas salvas, painel). A publicação está preparada e **não executada**: o deploy depende da sua autorização explícita.

- Branch `fase-2/treino` (só documentação), criado a partir de `fase-1/alimentacao`. `main` intocada. Sem repositório remoto, push, merge ou deploy.
- Versão `0.3.0`. Esquema do banco: 4. A Fase 2 propõe o esquema 5.
- Última execução de `npm test` (Alimentação v2): 3 configurações de tipos, 121 testes unitários e 73 testes no Chrome, todos aprovados.
- Prévia privada no Claude com a versão 0.3.0.

### Como rodar

```sh
sh tools/link-deps.sh      # ambiente sem rede: liga node_modules aos pacotes locais (com rede: npm install)
npm test                   # tipos + testes unitários + build de produção + testes no Chrome
npm run serve              # serve dist/ em http://127.0.0.1:4173, com os cabeçalhos de produção
node tools/catalog/build.ts             # regera o catálogo a partir das fontes conferidas
node tools/screenshots-alimentacao.ts   # capturas em docs/capturas/alimentacao-v2
```

Publicação: [`docs/PUBLICACAO.md`](docs/PUBLICACAO.md). Fontes nutricionais: [`docs/fontes-nutricionais.md`](docs/fontes-nutricionais.md).

## Decisões do proprietário

| Data | Decisão | Efeito |
| --- | --- | --- |
| 01/12/2026 | Etapa 1 aprovada: arquitetura, identidade visual, Valcinza, três classes, GitHub privado + Netlify, dados só no aparelho, nenhum deploy sem autorização | Base de todas as fases |
| 02/12/2026 | Alimentação começa do zero, sem refeições predefinidas; você cria, edita, exclui e organiza refeições e horários | Plano vazio por padrão |
| 02/12/2026 | Virada do dia às 04:00: o que é registrado entre 00:00 e 03:59 pertence ao dia anterior | Regra do dia lógico no app inteiro |
| 02/12/2026 | Continuar a implementação real, preparar publicação funcional (Netlify ou alternativa gratuita), trabalhar em etapas e aguardar aprovação entre elas | Fase 1 implementada; publicação preparada, não executada |
| 02/12/2026 | Reformular a Alimentação: catálogo TACO/TBCA com fonte, medidas caseiras documentadas, alimentos próprios (só calorias permitido), dietas montadas e reutilizadas, painel com distribuição por refeição; sem IA; seguir direto, sem aprovar cada detalhe | Alimentação v2 (relatório abaixo) |
| 03/12/2026 | **Mudança de escopo do Treino:** o ASCEND deixa de ser só um registro de atividades feitas em outro app ("não substitui o app de treino", Etapa 1) e passa a ser um **sistema completo de musculação**: montar fichas, executar o treino no app, biblioteca de exercícios com ajuda e evolução. Regras de XP e de saúde da Etapa 1 mantidas. Auditoria e plano antes de implementar; depois etapas A–E, cada uma com aprovação | Fase 2 planejada (abaixo); a descrição do Treino na seção 6 do plano original fica substituída |

Decisões técnicas da Fase 1 adotadas como propostas no planejamento (seção 11 do escopo): atalhos de nome ao criar refeição; dias futuros só como prévia; alimento usado no plano só pode ser arquivado; horário obrigatório; virada das 04:00 fixa (informada em Ajustes → Sobre); medidas caseiras depois.

## Fase 2 — Treino: planejamento (aguardando aprovação)

Documento completo: [`docs/fase-2-escopo.md`](docs/fase-2-escopo.md).

**Estado real do módulo:**

- `TrainingScreen.tsx` mostra a semana atual e um estado vazio "Em construção", com o subtítulo antigo "O detalhe continua no seu app de treino", que contradiz a nova decisão.
- `WeekStrip.tsx` desenha os 7 dias pelo dia lógico, com a marca de atividade sempre vazia.
- Não há dados, domínio, store nem rotas de treino. O Início mostra o texto fixo "Nenhuma atividade registrada".

**Reaproveitado:** dia lógico e semanas, migrações e transações do IndexedDB, backup (validação, referências, conversão de versões), padrão de repositório e de estado da Alimentação, folhas com voltar do Android, campos e listas, gráfico com tabela acessível, contenção de erros e a infraestrutura de testes.

**Arquitetura:**

- `src/domain/training/`: ficha, sessão, descanso, semana, histórico e ponto de conexão com o XP.
- `trainingRepository.ts`.
- `src/features/training/`: Semana, Fichas, Histórico e Exercícios, mais a tela do treino.
- Biblioteca gerada por `tools/exercises/`, como o catálogo de alimentos.

**Modelo de dados:**

- ficha = um documento com dias e exercícios;
- sessão = um documento com a cópia da ficha, as séries, as pausas e o descanso;
- exercícios personalizados;
- preferências.

**Migração v5:** quatro stores novas (`customExercises`, `trainingPrograms`, `trainingSessions` com índices por dia, status e exercício, e `trainingPrefs`). Nenhum registro existente muda.

**Backup:** as stores novas entram com validadores e verificação de referências. Backups antigos continuam importáveis.

**Biblioteca de exercícios:**

- base: Free Exercise DB (domínio público), cerca de 150 exercícios curados e traduzidos frase a frase, com o original guardado;
- sem imagens, porque a licença delas não é declarada;
- o que a fonte não diz aparece como "Ainda não cadastrado";
- aviso de segurança em todas as páginas;
- nenhuma base aberta é revisada por profissionais, e isso fica explícito.

**Integração:**

- o Início mostra o estado real do Treino;
- calendário, Rotina e missões consultam o repositório sem ciclo de dependência;
- o XP (Fase 4) lerá `trainingFacts`, com as regras da Etapa 1 preservadas (sem XP por duração, volume, séries, carga ou peso; 1ª sessão intensa do dia 100%, 2ª 50%, 3ª em diante 0; limite semanal; descanso valorizado).

**Etapas:**

| Etapa | Conteúdo |
| --- | --- |
| A | Fundação: domínio, dados, migração, backup |
| B | Fichas e biblioteca |
| C | Execução: séries, descanso, pausa, recuperação, finalização |
| D | Histórico e evolução |
| E | Integração (semana e Início), responsividade, acessibilidade e regressão |

**Critérios e testes:** 25 critérios objetivos de aceitação e testes unitários, de integração e E2E (os 17 passos pedidos, em 360, 390, 430, 768 e 1280 px). Riscos T1–T9. Detalhes no documento.

**Decisões pedidas a você:**

1. biblioteca;
2. planejamento na semana;
3. tipos de execução;
4. cardio, mobilidade e descanso fora desta fase;
5. unidades e passos de carga;
6. tela acesa durante o treino;
7. gráficos.

## Alimentação v2 — Relatório

Pedido de 02/12/2026: transformar a Alimentação num sistema de montagem e acompanhamento de dieta, com catálogo nutricional verificável. Sem IA de nenhum tipo.

### Auditoria do que existia e o que foi reaproveitado

| Parte da Fase 1 | Destino |
| --- | --- |
| Dia lógico, registros por dia com cópia dos valores, encerramento do dia, estados das refeições, refeições extras, metas, histórico | Mantidos; passaram a trabalhar com o catálogo, medidas e macros opcionais |
| Plano único de refeições com dias da semana | Virou **dietas salvas**: o plano existente é migrado para a dieta "Minha dieta", ativa |
| Alimento só cadastrado pelo usuário, com todos os macros obrigatórios | Agora há o catálogo embutido; alimentos próprios aceitam só calorias e ganham medidas |
| Seletor de alimento (busca + quantidade na mesma folha) | Mantido e ampliado: catálogo, recentes, medidas, cálculo ao vivo |
| Folhas, voltar do Android, contenção de erros, backup, PWA, cabeçalhos | Mantidos sem mudança de comportamento |

### Funcionalidades implementadas

| Pedido | Como ficou |
| --- | --- |
| 1. Catálogo pesquisável com fonte | 597 alimentos (590 TACO, 7 TBCA), embutidos no app (funciona offline, sem chamadas externas). Cada alimento mostra a tabela e o número/código de origem. Referência de 100 g. Busca sem acentos, por palavras em qualquer ordem, com apelidos ("arroz branco", "pão de sal"); cru e cozido são alimentos distintos e, sem pedir "cru", o preparado vem primeiro |
| 2. Adicionar alimento à refeição | Refeição → Adicionar alimento → busca → resultado → quantidade → valores calculados na hora (kcal e macros) → Adicionar. Cálculo: valor por 100 g × quantidade ÷ 100 (ex.: arroz cozido 200 g = 256 kcal, conferido em teste) |
| 3. Medidas caseiras | 28 alimentos com medidas da TBCA (pão francês, ovo, banana, colher/escumadeira de arroz, concha de feijão, fatia de queijo, copo de leite, colheres de aveia, azeite, açúcar, manteiga…), cada uma com fonte. Troca entre gramas e medida sem perder precisão: a quantidade exata fica guardada mesmo quando o texto mostra 0,65 escumadeira. Sem medida documentada: gramas, ou medida pessoal |
| 4. Alimentos próprios | Nome, calorias (obrigatório), proteínas, carboidratos e gorduras opcionais, porção de referência (100 g por padrão; ml ou unidade), medidas próprias e observações. Editar, arquivar e excluir (exclusão bloqueada enquanto o alimento estiver em alguma dieta, com a lista de onde). Dado não informado aparece como "–" e os totais como mínimo ("≥ 65,2 g"), com aviso |
| 5. Montar a dieta | Dietas com nome (ex.: dia de treino, descanso), refeições com horário e dias da semana, vários alimentos por refeição, alterar quantidade, remover, duplicar refeição ou dieta, renomear, excluir. Total por refeição e por dia (kcal e macros). Uma dieta ativa vale todo dia; qualquer data pode seguir outra (inclusive dias futuros, planejados antes). "Salvar como dieta" transforma um dia registrado numa dieta reutilizável |
| 6. Painel | Calorias, proteínas, carboidratos e gorduras consumidos e planejados; progresso em relação às metas, quando existem (barra só para o que tem meta); distribuição de calorias por refeição; atualiza ao adicionar, remover ou alterar alimento |
| 7. Interface | Identidade mantida; folha única de busca e quantidade; atalhos de quantidade (½, 1, 2, 3 medidas; 50–200 g); animações curtas ao entrar alimento, marcar refeição e nas barras, desligadas com "reduzir movimento" |
| 8. Persistência | IndexedDB (mecanismo do projeto), migração v3 → v4 numa transação, backup com todas as stores novas e verificação cruzada (dieta e alimento referenciados precisam existir) |
| 9. Sem IA | Nenhuma avaliação, recomendação, geração de plano, chatbot ou foto |

### Fontes nutricionais

- **TACO** 4ª ed. (NEPA/UNICAMP, 2011): base do catálogo. Duas transcrições independentes da planilha oficial conferidas número a número; amostras conferidas com o PDF oficial e fixadas em teste (arroz cozido, pão francês, banana prata, peito de frango grelhado, mozarela, ovo cozido, feijão carioca cozido).
- **TBCA** (USP/FoRC): 7 alimentos ausentes ou sem valores na TACO (leites UHT, macarrões cozidos, pão de forma, tapioca) e todas as medidas caseiras; medidas conferidas de novo nas páginas da TBCA.
- 7 itens da TACO ficaram de fora, todos sem valores ou sem conferência possível, com o motivo documentado.
- Detalhes, método e como ampliar: [`docs/fontes-nutricionais.md`](docs/fontes-nutricionais.md).

### Arquivos modificados

| Área | Arquivos |
| --- | --- |
| Fontes e gerador do catálogo (novo) | `tools/catalog/` (`raw/taco-fonte-a.txt`, `raw/taco-fonte-b.txt`, `tbca.json`, `medidas.json`, `apelidos.json`, `sources.ts`, `build.ts`), `src/data/catalog/` (gerado) |
| Domínio | `src/domain/nutrition/` (`types.ts`, `calc.ts`, `numbers.ts`, `catalog.ts` novo, `entries.ts` novo, `items.ts` novo, `food.ts`, `plan.ts`, `day.ts`, `history.ts`) |
| Dados | `src/data/db/schema.ts`, `migrations.ts` (v4), `src/data/repositories/nutritionRepository.ts`, `src/data/backup/validators.ts` |
| Telas | `src/features/nutrition/` (`NutritionScreen.tsx`, `day/*`, `diets/*` novo, `foods/*`, `plan/MealEditorSheet.tsx`, `shared/AmountPanel.tsx` novo, `shared/ItemsEditor.tsx`, `history/HistorySection.tsx`, `state.ts`, `Nutrition.css`); `plan/PlanSection.tsx` e `shared/items.ts` removidos |
| Outros | `src/app/router.ts` (`#/alimentacao/dietas`; `…/plano` continua funcionando), `src/features/home/*`, `src/features/backup/backupActions.ts`, `src/ui/icons.ts` |
| Testes | `tests/unit/nutrition-catalog.test.ts` (novo), `nutrition-food.test.ts`, `nutrition-day.test.ts`, `backup-nutrition.test.ts`, `fixtures/nutrition.ts`, e atualizações de esquema; `tests/e2e/nutrition.test.ts` (reescrito), `data.test.ts`, `app.test.ts`, `backup.test.ts` |
| Documentos | `docs/fontes-nutricionais.md` (novo), `docs/capturas/alimentacao-v2/`, `docs/evidencias/alimentacao-v2-testes.txt`, `README.md`, `docs/PUBLICACAO.md`, este arquivo |

### Testes executados e resultados

Execução completa em `docs/evidencias/alimentacao-v2-testes.txt`.

| Suíte | Aprovados | Reprovados |
| --- | --- | --- |
| TypeScript (app, service worker, testes e ferramentas) | 3 de 3 | 0 |
| Unitários (Node 22) | 121 de 121 | 0 |
| No Chrome (dados, app, PWA, backup, responsividade, Alimentação) | 73 de 73 | 0 |

O que foi testado de verdade:

- **Cálculos:** proporção por 100 g, ml e unidade; somas longas sem erro acumulado; macros não informados como mínimo; medidas (2 pães = 100 g = 300 kcal); troca gramas ↔ medida sem perder precisão; arredondamento só na exibição.
- **Catálogo:** igual ao gerado das fontes; amostras iguais ao impresso na TACO; todos com 100 g e fonte; cobertura dos grupos pedidos; cru × cozido; medidas com peso e fonte.
- **Alimentos próprios:** só calorias; erros explicados; medidas; edição; bloqueio de exclusão em uso; aparece na busca com prioridade.
- **Montagem e edição:** no Chrome, do app vazio até duas dietas: buscar, escolher, medida, valor antes de confirmar, mudar quantidade, remover alimento, totais na hora e depois de salvar; ajuste só no dia sem mudar a dieta; dieta diferente para um dia futuro; salvar o dia como dieta; histórico.
- **Persistência:** recarga, uso offline, backup exportado e importado desfazendo uma exclusão, migração de um banco v3 com dados reais para a v4 (dieta inicial, medidas, uso dos alimentos, registros e dias intactos), virada das 04:00.
- **Celular:** voltar do Android fecha só a folha de cima; 360 e 1280 px sem transbordo, alvos ≥ 40 px, texto ≥ 13 px; folha de quantidade cabe em 360 px.

### Problemas encontrados e corrigidos

1. **Trocar de medida perdia precisão** (55 g viravam 55,25 g ao passar para "0,65 escumadeira"). Agora a quantidade exata fica guardada enquanto o texto não é editado; teste unitário cobre o caso.
2. **Busca por "arroz branco" trazia o arroz cru primeiro** (nome mais curto). O preparado agora vem antes, a não ser que a busca peça "cru".
3. **Medida longa espremia o campo de quantidade** na lista de alimentos da refeição; a medida passou para a linha do nome ("2 × unidade média (100 g)").
4. **Aviso de macros faltantes repetitivo**; agora numa frase só.
5. **Trabalho interrompido:** a reformulação havia começado numa sessão anterior que parou sem commit. Revisei tudo o que já existia (fontes, domínio, dados, telas) antes de continuar e terminei a partir dali.

### Pendências e riscos

- **Aparelho real:** verificado no Chrome com tela e toque de Android, não num celular. O campo de horário aparece em 12 h no Chrome de teste; no Android em português usa 24 h.
- **Medidas caseiras:** 28 alimentos têm medida documentada. Para os demais, gramas ou medida pessoal. Ampliar exige consultar a TBCA item a item (o procedimento está documentado).
- **"Unidade média" da TBCA** vem do rótulo genérico "Pedaço/Unidade/Fatia (M)". Para a banana prata, por exemplo, são 40 g. O app mostra o peso e a fonte em toda medida, para conferência.
- **TACO de 2011:** é a referência pública mais ampla, mas alguns produtos mudaram de formulação. Para industrializados, o rótulo (alimento próprio) é mais fiel.
- **Tamanho:** o catálogo acrescentou cerca de 24 KB (gzip) ao primeiro carregamento, para 335 KB no total. Depois, tudo vem do cache.
- **Esquema 4:** depois de abrir esta versão, uma versão anterior do app não abre os dados (proteção já existente). Para voltar, use o backup.
- **Ainda dependem de você:** publicar (Netlify), criar o repositório privado e fazer o merge na `main`. Também fica pendente o escopo do Treino (registro simples ou tracker completo).

## Para aprovar

1. **Alimentação v2 (e Fase 1):** aprovar o resultado ou pedir ajustes.
2. **Publicação:** autorizar o deploy na Netlify (proposta: primeiro um rascunho para você conferir no Android; depois a versão oficial). Também autorizar criar o repositório privado no GitHub e enviar os branches, se quiser o deploy pelo Git.
3. **Merge na `main`** das Fases 0 e 1, quando quiser.
4. **Escopo do Treino:** decidido em 03/12/2026 (sistema completo de musculação). O planejamento da Fase 2 aguarda aprovação, com as 7 decisões da seção 11 de `docs/fase-2-escopo.md`.
5. Ainda aberto desde a Etapa 1: lembretes só dentro do app na v1 (afeta a Rotina).

## Próximas etapas propostas

Cada uma começa com objetivo, arquivos e critérios de aceitação para sua aprovação, e termina com relatório.

| Fase | Conteúdo |
| --- | --- |
| Publicação | Rascunho na Netlify, conferência no seu Android, versão oficial (só com autorização) |
| 2 Treino | Sistema completo de musculação em 5 etapas (A–E), conforme `docs/fase-2-escopo.md` |
| 3 Rotina | Hábitos e tarefas com dias da semana, no dia lógico, lembretes dentro do app |
| 4 Motor de progressão | XP transparente e rastreável de alimentação, treino e rotina; valoriza constância e recuperação; sem estímulo a excesso |
| 5 Jornada e Personagem | Valcinza: regiões, chefes, missões, atributos e equipamentos ligados à progressão |

## Fase 1 — Relatório

Escopo combinado: [`docs/fase-1-escopo.md`](docs/fase-1-escopo.md).

### O que foi implementado

| Parte | Entrega | Arquivos principais |
| --- | --- | --- |
| 1A Domínio | Dia lógico (virada às 04:00) no app inteiro; tipos, cálculo de nutrientes, leitura de números pt-BR, validação, plano, dia (refeições virtuais, registros, encerramento), histórico e metas | `src/domain/time/dates.ts`, `src/domain/nutrition/` |
| 1B Dados | Migração v3 com 5 stores, repositório da alimentação (transações atômicas, bloqueio de exclusão de alimento em uso), validadores e verificação cruzada no backup | `src/data/db/`, `src/data/repositories/nutritionRepository.ts`, `src/data/backup/validators.ts` |
| 1C Navegação | Sub-rotas (`#/alimentacao/plano`, `?dia=`, `?semana=`), componentes novos (número, hora, busca, dias da semana, escolha em grade, navegador de dia, barras da semana, abas de seção), voltar do Android fechando folhas | `src/app/router.ts`, `src/ui/components/` |
| 1D Alimentos | Cadastro por porção de referência (g, ml ou unidade), busca sem acentos, edição, arquivar e restaurar, excluir só se fora do plano, seletor com cadastro rápido | `src/features/nutrition/foods/` |
| 1E Plano | Refeições do zero: nome (com atalhos), horário, dias da semana, itens, duplicar, excluir; ordem a partir das 04:00 | `src/features/nutrition/plan/` |
| 1F Dia | Quatro estados, marcar com um toque, ajustar o que foi comido só naquele dia, "Voltar ao plano", refeições extras, dias passados editáveis, futuros em prévia | `src/features/nutrition/day/` |
| 1G Painel e histórico | Resumo do dia (kcal, macros, planejado, meta opcional), metas, histórico semanal com gráfico acessível e médias, Início com dados reais | `src/features/nutrition/day/`, `history/`, `src/features/home/` |
| 1H Publicação e robustez | Cabeçalhos de produção, `netlify.toml`, guia de publicação e manutenção, contenção de erros de tela, registro de erros, capturas | `public/_headers`, `netlify.toml`, `docs/PUBLICACAO.md`, `src/app/ErrorBoundary.tsx`, `src/app/errors.ts` |

Regras que o app segue:

- Nada é predefinido: alimentos, refeições e metas são todos seus. As capturas usam exemplos digitados pela própria interface, em um navegador de teste.
- Valores sempre como estimativa, em cores neutras; nenhum vermelho ou verde de julgamento; meta é opcional e só aparece como referência.
- Pendente acompanha o plano; marcar ou ajustar guarda uma cópia dos valores; dias com registro são encerrados na virada, então mudar o plano não reescreve o histórico.

### Publicação preparada (não executada)

- `public/_headers` vira `dist/_headers`: CSP igual à do `index.html` mais `frame-ancestors 'none'`, `X-Frame-Options`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`; `index.html`, `sw.js` e manifest sempre revalidam; `assets/` imutáveis. Funciona na Netlify (CLI, arrastar e soltar ou Git) e na Cloudflare Pages.
- `netlify.toml`: `npm run build`, pasta `dist`, Node 22, Bun 1.4.4, instalação só das dependências de execução.
- O servidor local aplica o mesmo `_headers`: todos os testes no Chrome rodam com os cabeçalhos de produção.
- Tratamento de erros: uma falha ao desenhar uma tela mostra "Esta tela encontrou um erro" com "Tentar de novo", "Recarregar o app" e detalhes técnicos, e o menu continua funcionando; falhas fora do React geram um aviso (no máximo um a cada 10 s) e ficam registradas em memória. Nada sai do aparelho.
- Guia em `docs/PUBLICACAO.md`: checklist, três formas de publicar, instalação no Android, como as atualizações chegam, rollback e seu limite com migrações, dados por endereço, alternativas gratuitas, manutenção e problemas comuns.

### Testes executados

Execução completa em `docs/evidencias/fase-1-testes.txt` (`npm test`, cerca de 2 min).

| Suíte | Onde roda | Aprovados | Reprovados |
| --- | --- | --- | --- |
| TypeScript (app, service worker, testes e ferramentas) | tsc 6.0.3 | 3 de 3 | 0 |
| Unitários: datas e dia lógico, alimentação (alimentos, plano, dia, histórico, metas), backup v3, rotas, folhas e voltar do Android, registro de erros, configuração de publicação, Fase 0 | Node 22 | 98 de 98 | 0 |
| Integração de dados: migração v2→v3, repositório, exclusão bloqueada, registro inválido, contenção de erro de tela, Fase 0 | Chrome 158 | 17 de 17 | 0 |
| Alimentação de ponta a ponta (relógio simulado) | Chrome 158 | 18 de 18 | 0 |
| App, PWA (com cabeçalhos de produção), backup e responsividade, Fase 0 atualizada | Chrome 158 | 35 de 35 | 0 |
| **Total** | | **168 de 168** | **0** |

O teste de ponta a ponta da Alimentação percorre, no viewport de um Android: app vazio → erros de cadastro explicados → três alimentos com vírgula decimal → quatro refeições (ceia das 00:30 depois do pré-treino das 17:00) → dias da semana → marcar e desmarcar → ignorada e não consumida → ajuste só do dia e "Voltar ao plano" → refeição extra criada e excluída → dia futuro em prévia e dia passado editável → **relógio às 02:30 grava no dia anterior (conferido no IndexedDB) e às 04:00 começa o dia novo** → dia encerrado intacto após mudar o plano → arquivar e restaurar alimento em uso → excluir refeição do plano preservando o histórico → metas e histórico → recarregar offline e marcar sem internet → backup exportado, alteração desfeita pela importação → voltar do Android fechando a folha → Início com o resumo real → layout em 360 e 1280 px → nenhum erro de JavaScript.

### Critérios de aceitação da Fase 1

| # | Critério | Situação | Evidência |
| --- | --- | --- | --- |
| 1 | Começa sem refeições; criar, editar, duplicar e excluir persistem | Atendido | E2E (recarga e offline); reabrir o navegador usa o mesmo IndexedDB já testado na Fase 0 |
| 2 | Horário obrigatório; ordem com virada às 04:00 | Atendido | Unitários de ordenação e validação; E2E da ordem |
| 3 | Refeições só nos dias escolhidos | Atendido | E2E segunda, terça e quarta |
| 4 | Alimentos: criar, buscar sem acentos, editar, arquivar; não excluir em uso | Atendido | Unitários de busca; E2E de arquivar, restaurar e exclusão bloqueada; integração no banco |
| 5 | Vírgula decimal aceita; inválidos explicados e não gravados | Atendido | Unitários de leitura e validação; E2E de erros |
| 6 | Nutrientes batem com as fórmulas | Atendido | Unitários de cálculo; totais conferidos no E2E |
| 7 | Marcar soma, desmarcar subtrai, não consumida e ignorada | Atendido | Unitários e E2E |
| 8 | Ajuste muda só o dia; "Voltar ao plano" desfaz | Atendido | Unitários e E2E |
| 9 | Mudar plano ou alimento atualiza pendentes de hoje, não registros nem dias encerrados | Atendido | Unitários; E2E do dia encerrado |
| 10 | Excluir do plano preserva histórico; extra sai só do dia | Atendido | E2E |
| 11 | 02:30 pertence ao dia anterior; 04:00 ao novo; Início no dia lógico | Atendido | E2E com relógio simulado e conferência no IndexedDB |
| 12 | Passados editáveis; futuros em prévia | Atendido | E2E |
| 13 | Histórico com médias só de dias com registro; início da semana dos Ajustes | Atendido | Unitários; E2E do histórico |
| 14 | Metas opcionais, vazias, limpáveis; sem cores de julgamento | Atendido | Unitários e E2E; capturas 07 e 09 |
| 15 | Backup leva e traz tudo; backup da Fase 0 importável; inválido não altera | Atendido | Unitários, integração e E2E |
| 16 | Banco da Fase 0 abre na v3 sem perdas | Atendido | Integração v2→v3 |
| 17 | Offline: criar, marcar e editar | Atendido | E2E offline |
| 18 | Android: voltar fecha folha; teclados nativos; alvos ≥ 40 px; sem transbordo | Atendido no Chrome; falta o aparelho | E2E e auditoria de layout |
| 19 | Nenhum erro de JavaScript; nenhuma requisição externa | Atendido | Todas as suítes E2E |
| 20 | Testes da Fase 0 continuam passando | Atendido | Suíte completa |

### Capturas de tela

Em `docs/capturas/fase-1/` (390×844, salvo indicação): dia vazio, alimentos, edição de alimento, plano, edição de refeição, refeição do dia com ajuste, dia com extra, fim do dia, histórico, Início e o dia em 360 e 1280 px.

### Problemas encontrados e corrigidos nesta etapa

1. **Adicionar um alimento fechava a refeição que estava sendo montada.** O React repassa os eventos `close` e `cancel` de uma folha interna para a de fora. Cada folha agora reage só aos próprios eventos (o E2E encontrou).
2. **Trocar uma folha por outra (editar → confirmar exclusão) fechava a confirmação na hora**, porque o "voltar" da primeira chegava depois de a segunda abrir. O voltar do Android passou a usar um único marcador no histórico para todas as folhas, com 6 testes unitários.
3. **A confirmação de excluir refeição extra fechava antes de gravar** e a folha anterior piscava. As confirmações agora ficam ocupadas até terminar e ignoram toque duplo.
4. **Folhas fechadas mantinham todo o conteúdo na página.** Agora o conteúdo só existe com a folha aberta.
5. **O navegador de semanas do Histórico estava desmontado** (rótulo em quatro linhas, setas fora do lugar). Encontrado nas capturas, corrigido, e o E2E agora confere a posição dos navegadores de dia e de semana.
6. **Seletor de data com alvo de 38 px:** ampliado para 48×44.
7. **Uma falha ao desenhar qualquer tela apagaria o app inteiro:** agora fica contida na tela.
8. **O `_headers` seria incluído no pré-cache** e quebraria a instalação do service worker na Netlify (ele não é servido como arquivo). Excluído, com teste.

### Limitações e riscos

- **Aparelho real:** tudo foi verificado no Chrome com viewport e toque de Android, não num aparelho. Falta confirmar teclado sobre os campos, voltar do sistema e instalação no seu Android, o que depende de um endereço publicado.
- **Campo de horário em 12 h nas capturas:** é o Chrome de teste; no Android em português o seletor usa 24 h. Confirmar no aparelho.
- **Build pela Netlify a partir do Git** não foi executado aqui (sem rede). O caminho recomendado publica o `dist/` já testado. Antes de usar o build pelo Git, gere o `package-lock.json` no seu computador.
- **Dados pertencem ao endereço:** prévia, rascunho e endereço oficial têm armazenamentos separados. Para trocar de endereço, exporte e importe o backup.
- **Rollback depois de migração:** uma versão anterior não abre dados de esquema mais novo e mostra "Versão do app desatualizada" (proteção). Explicado no guia.
- **Aviso na parte de baixo** cobre a área por 4 s (padrão de snackbar), com botão de fechar.
- Seguem da Fase 0: fontes em WOFF, Safari e iOS não testados, armazenamento persistente não concedido em perfil novo.

### Git

- `fase-1/alimentacao`: commits 1A, 1B, 1C, 1D–1G e 1H.
- `fase-0/fundacao` e `main` sem alterações. Sem remoto, push, merge ou deploy.

## Fase 0 — Relatório

### O que foi construído

| Parte | Entrega | Arquivos principais |
| --- | --- | --- |
| B1 Base | Build de produção com Bun (JS e CSS com hash, ID do build, `index.html`, `sw.js` com pré-cache), TypeScript estrito em 3 configurações, servidor estático de teste, fontes e ícones gerados | `tools/build.ts`, `tools/serve.ts`, `tools/icons.ts`, `tools/fonts.sh`, `tsconfig*.json`, `types/` |
| B2 Dados | IndexedDB com schema versionado, migrações v1 e v2, histórico de migrações, identificação da instalação, transações atômicas, repositórios, estado e pedido de armazenamento persistente | `src/data/db/`, `src/data/repositories/`, `src/data/storage/` |
| B3 Design system | Tokens da identidade, fontes locais, base acessível e componentes reutilizáveis: botões, campos, controle segmentado, cabeçalho, seções, superfícies, lista agrupada, linha de progresso, estados vazios, skeletons, toasts, folha inferior, navegação inferior (trilho lateral no desktop) e o Sigilo | `src/ui/` |
| B4 Telas | Inicialização com telas de carregamento e falha, rotas por hash, cinco abas, Ajustes (perfil, backup, armazenamento, sobre), página inexistente | `src/app/`, `src/features/` |
| B5 PWA | Manifest, ícones 192/512 e maskable, apple-touch-icon, favicon, service worker com cache versionado, uso offline, aviso de nova versão com botão Atualizar | `public/`, `src/sw/sw.ts`, `src/app/pwa.ts` |
| B6 Backup | JSON com formato e versão do schema, SHA-256 sobre JSON canônico, validação completa antes de gravar, conversão de backups antigos, prévia, confirmação, cancelamento, substituição em uma única transação, estrutura reservada para AES-GCM + PBKDF2 | `src/data/backup/`, `src/features/backup/` |

Dados reais desta fase: nome usado na saudação, início da semana e histórico de backups do aparelho. O Início mostra o nível 1 sem XP: a progressão só passa a ser calculada na fase do motor de progressão.

### Arquitetura

```text
src/
  main.tsx            entrada: estilos, interface, banco, service worker
  index.html          modelo (o build injeta CSS, JS, ID do build e CSP)
  app/                inicialização, rotas, estado global, PWA, shell e telas de falha
  ui/                 design system (tokens, estilos, componentes, ícones, avisos, store)
  domain/             regras puras, sem React nem IndexedDB: datas, ajustes, validação, Valcinza
  data/
    db/               schema, migrações, abertura do banco, erros, transações
    repositories/     ajustes, histórico de backup
    backup/           formato, JSON canônico, SHA-256, leitura validada, exportação, restauração
    storage/          armazenamento persistente e espaço usado
  features/           telas: home, nutrition, training, routine, journey, settings, backup
  sw/                 service worker
tests/
  unit/               node:test (domínio, dados puros, backup, rotas, avisos)
  e2e/                Playwright + Chrome: integração de dados, app, PWA, backup, responsividade
tools/                build, servidor, ícones, fontes, capturas, simulador de XP
docs/                 capturas, evidências dos testes, prévia da identidade
```

- **Separação de camadas:** `domain` não importa React nem IndexedDB e é testado direto no Node; `data` não importa React; as telas usam serviços (`src/app/services.ts`) e nunca acessam o IndexedDB diretamente.
- **Armazenamento:** banco `ascend`, versão 2, stores `meta` (versão do schema, histórico de migrações, instalação), `settings` e `backupLog`. Toda mudança de estrutura é uma migração nova, imutável e autocontida, com a transformação equivalente para backups antigos. Falha no meio de uma migração desfaz tudo; banco de versão mais nova que o app mostra erro claro.
- **Backup:** entram as stores de dados do usuário (`settings` nesta fase; cada fase acrescenta as suas e um validador). `meta` e `backupLog` são do aparelho e não entram. Importar substitui os dados das stores do backup em uma única transação.
- **PWA:** cache `ascend-app-<ID do build>` com todos os arquivos publicados; navegações recebem o `index.html` do cache; versão nova fica em espera até o toque em Atualizar; caches antigos são apagados na ativação.
- **Segurança e privacidade:** CSP restrita (só recursos do próprio app), nenhuma requisição externa (verificado em teste), sem login, sem analytics. Entradas validadas no domínio e de novo ao gravar.
- **Tamanho:** primeiro carregamento de 291 KB com gzip, sendo 74 KB de JS, 4,7 KB de CSS e 189 KB de fontes WOFF. Depois disso, tudo vem do cache.

### Decisões técnicas desta fase

| Decisão | Motivo |
| --- | --- |
| Declarações de tipo próprias do React em `types/` | `@types/react` não existe no ambiente; as declarações cobrem só a API usada e foram testadas contra erros de propósito (atributo desconhecido, prop inválida, filho inválido). Trocar pelos tipos oficiais quando houver rede |
| TypeScript executado direto pelo Node nos testes | Node 22 remove os tipos nativamente; sem `tsx` ou `ts-node` |
| E2E com `node:test` + biblioteca Playwright | `@playwright/test` não está disponível |
| Cada arquivo de teste gera seu próprio build e servidor | Isolamento total de dados entre suítes e testes sempre sobre o código atual |
| Fontes fora do bundle (`external`) | O Bun embutia as fontes no CSS (238 KB, bloqueando a renderização); agora o CSS tem 20 KB |
| Ajustes fora das abas (ícone no Início) | Mantém as cinco abas aprovadas e libera a navegação inferior para as áreas de uso diário |
| Rótulo "Em construção" nos estados vazios dos módulos | Estrutura real sem simular funcionalidades que ainda não existem |

### Testes executados

Execução completa registrada em `docs/evidencias/fase-0-testes.txt` (`npm test`, 1 min 34 s, refeita em 02/12/2026 após a correção 9 abaixo). Suíte E2E repetida mais 2 vezes, sem falhas (`docs/evidencias/fase-0-estabilidade.txt`).

| Suíte | Onde roda | Executados | Aprovados | Reprovados |
| --- | --- | --- | --- | --- |
| TypeScript (app, service worker, testes e ferramentas) | tsc 6.0.3 | 3 configurações | 3 | 0 |
| Unitários: datas, ajustes, migrações, erros, armazenamento, backup, rotas, avisos, APIs bloqueadas | Node 22 | 46 | 46 | 0 |
| Integração da camada de dados: schema, migração, rollback, transações, repositórios, restauração | Chrome 158 | 12 | 12 | 0 |
| App: inicialização, cinco abas, histórico, foco, rota inexistente, persistência, migração real, erro de banco, APIs bloqueadas | Chrome 158 | 15 | 15 | 0 |
| PWA: manifest, ícones, instalabilidade, offline, atualização | Chrome 158 | 6 | 6 | 0 |
| Backup no app: exportar, importar, cancelar, versão antiga, 5 tipos de arquivo inválido | Chrome 158 | 6 | 6 | 0 |
| Responsividade (360, 390, 412, 768 e 1280 px × 6 telas) e movimento reduzido | Chrome 158 | 7 | 7 | 0 |
| **Total de testes** | | **92** | **92** | **0** |

Evidências que vale destacar:

- **Instalação:** o Chrome, consultado pelo protocolo DevTools, não aponta nenhum impedimento de instalação. O controle negativo funciona: uma página sem manifest recebe 6 impedimentos na mesma consulta.
- **Offline:** com a rede desligada, o app recarrega, navega pelas seis telas, lê os dados salvos e carrega as fontes; uma aba nova também abre.
- **Persistência:** os dados sobrevivem a recarregar a página e a fechar e reabrir o navegador (perfil persistente).
- **Importação malsucedida:** em todos os casos de falha, os dados existentes permanecem intactos. Isso inclui restauração interrompida no meio, migração com erro e os 5 tipos de arquivo inválido.
- **Atualização:** a versão antiga continua até o toque em Atualizar; depois disso a nova assume, os dados permanecem e o cache antigo é apagado.

### Capturas de tela

Em `docs/capturas/fase-0/` (viewport 390×844, salvo indicação): primeira abertura, as cinco abas, Ajustes, backup exportado, prévia da importação, arquivo alterado recusado, Início em 360 px e no desktop (1280 px), e o painel `painel-cinco-abas.png`.

### Problemas encontrados e corrigidos

1. Tipos oficiais do React ausentes: substituídos por declarações próprias, verificadas.
2. O validador do backup tratava "sem problemas" (`null`) como "validador ausente" e recusava backups válidos. Os testes unitários detectaram e a lógica foi corrigida.
3. Fontes embutidas no CSS (238 KB): passaram a ser arquivos separados.
4. Anel de foco aparecendo no título depois de trocar de tela: removido. O foco continua lá para leitores de tela.
5. Valores à direita espremiam as descrições nas listas: o valor passou para a linha do título.
6. `/favicon.ico` respondia 404: agora existe um ícone real.
7. Avisos iguais se empilhavam ao salvar duas vezes seguidas. A falha apareceu uma vez na execução completa; agora uma mensagem repetida substitui a anterior.
8. A barra de navegação translúcida deixava o texto de fundo aparecer: passou a ser opaca.
9. (02/12/2026) Em navegadores que bloqueiam APIs (frame isolado, janela anônima do Firefox), o acesso direto a `navigator.serviceWorker` podia derrubar a tela de Ajustes e o bloqueio do IndexedDB gerava uma mensagem genérica. Agora o acesso é protegido: o app funciona sem service worker, e o armazenamento bloqueado mostra "Armazenamento indisponível" com orientação. Dois testes unitários e dois E2E cobrem esses casos.

### Limitações e riscos remanescentes

- **Android real:** a instalação foi verificada pelos critérios do Chrome, não em um aparelho. Falta você instalar no seu Android.
- **Armazenamento persistente:** em perfil novo o Chrome responde "Não concedido". Ele costuma conceder depois que o app é instalado ou bastante usado. Ajustes mostra o estado e oferece o pedido; o backup continua sendo a proteção principal.
- **Lembretes em segundo plano** continuam inviáveis sem servidor (risco R3 do plano).
- **Fontes em WOFF, não WOFF2:** cerca de 30% maiores, por falta do módulo brotli no ambiente.
- **Medição de desempenho:** sem Lighthouse no ambiente; a medição fica para a Etapa 3.
- **Safari e iOS** não foram testados (só Chrome).

### Git e publicação

- Branch: `fase-0/fundacao` (8 commits da Fase 0).
- `main`: apenas `d328305 Etapa 1: auditoria e planejamento aprovados`.
- Sem repositório remoto: o repositório privado no GitHub ainda não foi criado e nada foi enviado.
- Netlify: nenhum deploy.
- O projeto completo, com o histórico git, foi entregue como arquivo zip.

### Critérios de conclusão da Fase 0

| # | Critério | Situação | Evidência |
| --- | --- | --- | --- |
| 1 | O aplicativo abre corretamente | Atendido | E2E "o app abre no Início…", sem erros de JavaScript |
| 2 | As cinco abas funcionam | Atendido | E2E de navegação, voltar/avançar, endereço direto |
| 3 | Estrutura organizada | Atendido | Camadas separadas; maior arquivo de código com 215 linhas |
| 4 | IndexedDB persiste os dados | Atendido | Recarga e reabertura do navegador; integração no Chrome |
| 5 | Backup exportável | Atendido | Arquivo conferido fora do navegador (SHA-256) |
| 6 | Backup importável corretamente | Atendido | Prévia, confirmação, restauração, versão antiga convertida |
| 7 | PWA instalável | Atendido no Chrome; falta o aparelho | Nenhum impedimento de instalação, com controle negativo |
| 8 | Funciona offline após o primeiro carregamento | Atendido | E2E offline com dados e aba nova |
| 9 | Testes automatizados passando | Atendido | 92 de 92, E2E estável em 3 execuções |
| 10 | Interface responsiva | Atendido | 5 tamanhos × 6 telas sem transbordo, alvos ≥ 40 px, texto ≥ 13 px |
| 11 | PROGRESS.md atualizado | Atendido | Este documento |
| 12 | Nenhum erro crítico sem documentação | Atendido | Limitações listadas acima |

### Pendências (na entrega da Fase 0)

Consolidadas na seção "Pendências" no topo. A decisão sobre o plano de refeições iniciais foi tomada em 02/12/2026: começar do zero.

### Próxima fase recomendada na entrega da Fase 0 (substituída pelo escopo em docs/fase-1-escopo.md)

Nenhuma implementação da Fase 1 foi iniciada.

| Parte | Escopo |
| --- | --- |
| 1A Domínio e dados | Alimento por porção de referência (g, ml ou unidade); cálculo proporcional com regras de arredondamento; plano de refeições com as 8 categorias editáveis (nome, horário, ordem, dias da semana); refeições do dia geradas a partir do plano com cópia dos valores; estados pendente, consumida, não consumida e ignorada; totais (consumido = só consumidas; planejado = todas menos as ignoradas); metas opcionais. Migração v3 (stores `foods`, `mealPlan`, `dayMeals`, `nutritionGoals`), validadores do backup e conversão de backups v2 |
| 1B Biblioteca de alimentos | Cadastro manual, busca, favoritos, edição, arquivamento, reaproveitamento |
| 1C Plano de refeições | Adicionar, remover, renomear, reordenar, horários, dias da semana |
| 1D Registro do dia | Marcar estado com um toque; marcar quais alimentos foram de fato consumidos, ajustar quantidades, trocar ou acrescentar itens só naquele dia; recálculo imediato ao marcar, desmarcar ou editar; navegar entre dias |
| 1E Painel e histórico | Consumido e planejado (kcal), proteínas, carboidratos, gorduras, refeições concluídas, histórico diário e semanal em SVG; resumo real no Início |
| 1F Verificação | Unitários de cálculo, estados, recálculo, independência do histórico em relação a edições de alimentos, migração v3 e backup; E2E dos fluxos, persistência, offline, backup com dados de alimentação e responsividade |

Regras que valem na Fase 1:

- Cores sempre neutras nos números, sem vermelho ou verde de julgamento.
- Valores rotulados como estimativa.
- Nenhuma meta imposta.
- Nada de punição, compensação ou recompensa por comer menos.
- O XP por registro só entra na fase do motor de progressão, e terá o mesmo valor para qualquer estado da refeição.

Perguntas para antes da Fase 1:

1. As 8 refeições padrão já devem vir criadas (removíveis) ou você prefere montar do zero?
2. A virada do dia acontece à meia-noite, ou uma ceia depois da meia-noite deve contar no dia anterior (ex.: virada às 4h)?

## Fase 0 — Etapa A: preparação

**Estado encontrado:** diretório com o plano da Etapa 1, a prévia visual e o simulador de XP. O spike descartável foi removido, como previsto. Repositório git local criado: `main` contém só o commit do planejamento aprovado; todo o trabalho da Fase 0 fica no branch `fase-0/fundacao`.

**Ferramentas reconfirmadas:** Node 22.23 (executa TypeScript nativamente por remoção de tipos), Bun 1.4.4 (empacota JS e CSS com hash), TypeScript 6.0.3, React 19.2.8, react-icons 5.7, biblioteca Playwright 1.63 com Chrome 158, sharp e fonttools.

**Ajustes ao plano (com motivo):**

| Achado | Decisão |
| --- | --- |
| Os tipos oficiais do React (`@types/react`) não existem no ambiente nem em cache | Declarações de tipo próprias e estritas para a parte da API do React usada pelo app (`types/react`). Trocar pelos tipos oficiais quando houver rede: basta remover a pasta e o mapeamento no `tsconfig.json` |
| `@playwright/test` não está disponível, só a biblioteca `playwright` | Testes E2E escritos com `node:test` + biblioteca Playwright + Chrome do ambiente |
| Node não tem IndexedDB | Testes de banco rodam no Chrome real: uma página de testes de integração (fora do build de produção) e os E2E do app |
| Sem rede no terminal para criar o repositório no GitHub | Git local com branch de desenvolvimento; criação do repositório privado e push ficam para quando você autorizar |
| Instalação em Android não pode ser testada em aparelho aqui | Verificar os critérios de instalação do Chrome pelo protocolo DevTools (mesmo motor do Chrome Android); teste no seu aparelho fica como pendência |
| A Fase 0 ainda não tem dados de módulos | Os dados reais da Fase 0 são os ajustes (nome para a saudação, início da semana) e o histórico de backups; o schema nasce na v2, com uma migração v1→v2 que exercita o caminho de atualização antes de existirem usuários |

**Sequência de implementação:**

1. B1 — Base: git, `package.json`, `tsconfig`, tipos, build com Bun, servidor estático, runners de teste.
2. B2 — Dados: IndexedDB, schema, migrações, repositórios, armazenamento persistente.
3. B3 — Design system: tokens e componentes.
4. B4 — Shell, roteador, cinco abas, Ajustes, estados de carregamento e erro.
5. B5 — PWA: manifest, ícones, service worker, aviso de atualização.
6. B6 — Backup: exportar e importar com validação e SHA-256.
7. C — Verificação completa; D — documentação e relatório.

**Riscos desta fase:** declarações de tipo próprias podem divergir do React real (mitigação: cobrir só o que é usado, build e testes no navegador como verificação final); importação de backup corromper dados (mitigação: validação completa antes de gravar e substituição em uma única transação atômica); service worker preso em versão antiga (mitigação: cache versionado por build, `sw.js` sem cache HTTP, fluxo de atualização testado).

## Planejamento da Etapa 1 (aprovado)

Itens da Etapa 1 que existem no repositório:

- `docs/identidade-previa.png` — prévia visual gerada pelo spike (o spike foi descartado na Fase 0).
- `tools/xp-sim.mjs` — simulador da economia de XP e atributos usado para calibrar as fórmulas (resultado em `tools/xp-sim-resultado.txt`).

## Sumário do planejamento

1. Auditoria do ambiente
2. Decisões arquiteturais
3. Estrutura dos módulos e modelo de dados
4. Identidade visual
5. Sistema RPG
6. Funcionalidades planejadas
7. Riscos técnicos
8. Plano de implementação em fases
9. Etapas concluídas
10. Testes realizados
11. Pendências e decisões que dependem de você
12. Próxima etapa recomendada

---

## 1. Auditoria do ambiente

O diretório de trabalho estava vazio: o ASCEND começa do zero.

| Encontrado | Consequência para o projeto |
| --- | --- |
| Node 22.23, npm 10.9 | Scripts e testes de domínio com `node:test` (nativo) |
| Bun 1.4.4 | Bundler e transpilação de TS/TSX sem instalar nada |
| TypeScript 6.0.3 (`tsc`) | Checagem de tipos em todo o código |
| React 19.2.8 + react-dom | Interface por componentes reutilizáveis |
| react-icons 5.7 (Lucide, Game Icons, Tabler…) | Ícones de interface (Lucide, licença ISC) e de RPG (Game Icons, CC BY 3.0, exige crédito) |
| Playwright 1.63 + Chrome for Testing 158 | Testes ponta a ponta reais: navegação, responsividade, offline, capturas de tela |
| Python 3.13, fonttools, Pillow, pytest; sharp (Node) | Subset de fontes; geração dos ícones PNG do PWA a partir de SVG |
| Fontes OFL locais: Cardo, Fira Sans, Inter, Crimson Text, Lora… | Fontes auto-hospedadas, sem CDN e funcionando offline |
| **Sem rede para instalar pacotes** (npm/pip bloqueados) | Nada de Vite, Tailwind, Workbox, idb, Zustand ou bibliotecas de gráfico: as peças pequenas (roteador, store, IndexedDB, service worker, gráficos SVG) serão escritas à mão e testadas |
| Sem módulo brotli | Fontes em WOFF (não WOFF2): 21–41 KB cada, aceitável |
| Conectores Netlify e Vercel disponíveis | Hospedagem estática do PWA |

**Prova de viabilidade (spike):** um app React empacotado pelo Bun foi aberto no Chrome em viewport de celular (390×844) e passou nas 7 verificações da seção 10, incluindo recarregar offline e manter dados no IndexedDB. Bundle React + ícones: 194 KB (61 KB com gzip).

## 2. Decisões arquiteturais

**D1. PWA mobile-first em React 19 + TypeScript, empacotado com Bun.** Instalável na tela inicial do Android, funciona offline. Alternativas descartadas: JavaScript puro (trabalho manual demais para uma interface deste tamanho) e arquivo HTML único (sem offline real e com armazenamento frágil no celular).

**D2. Dados locais em IndexedDB**, com camada própria fina (repositórios por módulo), schema versionado e migrações. O app pede `navigator.storage.persist()` para o navegador não apagar os dados sob pressão de espaço. Não há servidor.

**D3. Progressão derivada dos registros.** XP, nível, atributos e progresso de missões são *calculados* de forma determinística a partir de refeições, atividades e tarefas, nunca somados incrementalmente. Editar ou excluir um registro recalcula tudo, sem divergência possível. Cada ponto de XP tem origem rastreável (histórico "de onde veio este XP").
Conquistas, títulos e itens são **permanentes** depois de obtidos: corrigir um registro não retira recompensas.

**D4. Domínio puro separado da interface.** `src/domain/*` não importa React nem DOM; roda igual no navegador e no Node, o que permite testar cálculos nutricionais, XP e missões sem navegador.

**D5. Estado e navegação sem bibliotecas.** Store próprio com `useSyncExternalStore`; roteador por hash (funciona em hospedagem estática e offline).

**D6. Gráficos em SVG próprios** (evolução de carga, barras semanais, histórico nutricional), leves e no estilo da identidade.

**D7. Service worker escrito à mão:** cache do app com versão por build; quando há versão nova, aviso discreto "Nova versão disponível" com botão "Atualizar".

**D8. Backup.** Exportação em JSON versionado com checksum SHA-256; importação com validação, prévia do conteúdo e confirmação (substituir tudo ou cancelar). Opção de backup criptografado com senha (AES-GCM + PBKDF2, nativos do navegador). Lembrete semanal de backup dentro do app.

**D9. Hospedagem: repositório privado no GitHub + deploy no Netlify** (mesmo fluxo do Nutriva). Só o código estático vai para a nuvem; os dados ficam no aparelho. Nenhum deploy sem sua autorização.

**D10. Datas** no fuso local (America/Sao_Paulo), chaves `AAAA-MM-DD`, semana começando na segunda-feira (configurável).

**D11. Privacidade por padrão:** sem login, sem analytics, sem nenhuma chamada externa em tempo de execução, sem compartilhamento público. Content Security Policy restrita.

**D12. Valores nutricionais** armazenados por porção de referência (ex.: 100 g, 1 unidade) e calculados proporcionalmente à quantidade; exibidos com "≈" e o rótulo "estimativa"; kcal inteiras e macros com uma casa decimal.

## 3. Estrutura dos módulos e modelo de dados

```text
ascend/
  index.html, manifest.webmanifest
  src/
    app/          shell, roteador, navegação, avisos, atualização do PWA
    ui/           tokens.css e componentes (botão, campo, folha inferior,
                  lista agrupada, linha de progresso, estado vazio, skeleton, toast)
    domain/
      nutrition/    cálculo de nutrientes, estados de refeição, totais do dia/semana
      training/     atividades, cargas, detecção de progressão, carga máxima estimada
      routine/      tarefas, recorrência, conclusão, metas semanais
      progression/  regras de XP, limites, níveis, atributos, missões, conquistas
      lore/         universo como dados: regiões, criaturas, itens, títulos, crônicas
    data/         IndexedDB, repositórios, migrações, backup e criptografia
    features/     dashboard, nutrition, training, routine, journey, settings
  tests/          unit/ (node:test)  e2e/ (Playwright + Chrome)
  tools/          build, simulador de XP, fontes, ícones
  docs/           universo, prévias visuais
  PROGRESS.md
```

**Como os módulos se integram:** cada módulo grava seus registros; o motor de progressão (`domain/progression`) lê os registros de todos os módulos e produz XP, atributos, missões e desbloqueios. O Início só lê resumos. Assim, alimentação, treino e rotina funcionam sozinhos, mas alimentam uma única jornada.

### Entidades principais

| Entidade | Campos essenciais |
| --- | --- |
| Alimento | nome, unidade (g, ml, unidade), porção de referência, kcal, proteínas, carboidratos, gorduras, observações, arquivado |
| Refeição do plano | nome, categoria, horário, ordem, dias da semana, itens (alimento + quantidade) |
| Refeição do dia | data, refeição de origem, horário, estado (pendente, consumida, não consumida, ignorada), itens com cópia dos valores nutricionais |
| Metas nutricionais | kcal, proteínas, carboidratos, gorduras; todas opcionais |
| Atividade | data, tipo (musculação, cardio, alongamento, mobilidade, recuperação, descanso), intensidade opcional, duração opcional, rótulo opcional (ex.: Push, Pull, Legs, Upper, Lower), observações, esforço 1–10, disposição 1–5, pump 1–5 |
| Exercício / registro de carga | exercício, data, carga anterior (preenchida sozinha), carga atual, repetições, observações |
| Tarefa ou hábito | título, tipo, dias da semana, horário opcional, lembrete opcional, atributo vinculado (Disciplina, Vitalidade ou nenhum) |
| Conclusão de tarefa | tarefa, data, concluída, hora |
| Meta semanal | métrica (treinos, descansos, tarefas…), alvo, semana |
| Personagem | nome, classe, aparência, equipamentos, título ativo |
| Conquistado | conquistas, títulos, itens, criaturas purificadas, desbloqueios já vistos |
| Ajustes | início da semana, metas, preferências de lembrete, último backup |

As refeições do dia guardam uma cópia dos valores nutricionais: editar um alimento depois não reescreve o histórico.

## 4. Identidade visual

Prévia renderizada no Chrome com as fontes reais: `docs/identidade-previa.png`.

**Conceito: o Lume na Cinza.** A interface é um instrumento de metal escuro e forjado. A luz azul (Lume) marca progresso e foco. O ouro velho aparece **somente** quando algo foi conquistado, nunca como decoração, para que continue significando recompensa.

**Elemento memorável: o Sigilo do Portador.** No topo do Início, um emblema circular gravado: o anel de XP é um filamento de luz, a região atual aparece inscrita ao redor e o nível fica no centro em tipografia clássica. A cada chefe derrotado o sigilo ganha uma nova gravação, então ele registra visualmente a jornada. Todo o resto da interface é silencioso e disciplinado para que o sigilo seja o destaque.

**Paleta** (contraste medido conforme WCAG)

| Nome | Hex | Uso | Contraste |
| --- | --- | --- | --- |
| Breu | `#06070A` | fundo | — |
| Grafite | `#14161B` | superfícies (elevada: `#1C1F26`; bordas: `#2A2E37`) | — |
| Aço | `#8E95A3` | texto secundário, ícones, metal | 6,0:1 sobre Grafite |
| Osso | `#E9E5DB` | texto principal (branco levemente quente, de pergaminho) | 14,4:1 sobre Grafite |
| Lume | `#4A86FF` | progresso, foco, seleção | 5,3:1 sobre Grafite |
| Ouro velho | `#B8975A` (claro `#DCC08A`) | somente recompensas e itens lendários | 6,7:1 no fundo de recompensa |
| Rubro | `#B4475A` (texto de erro `#E07A8A`) | chefes, itens épicos, bordas de erro | 3,4:1 (só bordas e ícones); texto de erro 6,3:1 |

Não há verde nem vermelho de "certo e errado": nos números de alimentação, a cor é sempre neutra (Lume), inclusive acima do planejado.

### Tipografia

- **Cardo** (serifa clássica, de códice antigo): títulos, nomes, numeral do nível, textos do universo.
- **Fira Sans** (sem serifa humanista, muito legível): interface, corpo e números (algarismos tabulares nas tabelas e totais).
- Escala: 14, 16, 18, 21, 24, 30, 34 e 64 px. Corpo mínimo de 16 px; textos secundários com no mínimo 14 px (13 px apenas nos rótulos da barra de navegação).
- Frases em caixa normal; sem rótulos em caixa alta. Versaletes só na inscrição do sigilo.

### Forma e estrutura

- Profundidade por camadas de grafite e bordas de 1 px, sem sombras genéricas e com apenas um brilho radial sutil atrás do sigilo.
- Itens relacionados ficam agrupados em uma superfície com divisórias, em vez de um card por item.
- Raios: 10 px em superfícies, 6 px em controles. A borda esquerda em Rubro identifica chefes e provas.

### Movimento

- Um único momento orquestrado: subir de nível (o anel se completa, o numeral troca, brilho breve em ouro).
- Fora isso, só movimento que responde à ação: marcar refeição ou tarefa (150–200 ms) e transição de tela (200 ms).
- `prefers-reduced-motion` respeitado.

**Ícones e ilustrações:** Lucide para a interface; Game Icons para elementos de RPG (com crédito); sigilos e silhuetas originais em SVG para criaturas, chefes e itens.

**Linguagem:** pt-BR, voz direta. Os termos do universo ficam na Jornada; nas áreas práticas os nomes são simples: Alimentação, Treino, Rotina, Missões.

## 5. Sistema RPG

### 5.1 Universo: Valcinza

> Em Valcinza, toda força nascia do Lume, uma chama que se alimentava da constância das pessoas: não de grandes feitos, mas do que era feito todos os dias. Quando os reinos passaram a buscar poder sem pausa, o Lume se esgotou e o Eclipse Cinzento cobriu a terra; as criaturas tocadas pela Cinza perderam a forma. Você é um Portador do Lume: alguém que reacende a chama pela disciplina cotidiana e que sabe que ela também precisa de descanso para não se consumir. Subir o Pináculo do Alvorecer é reacender o mundo, degrau por degrau.

A própria história justifica as regras do sistema: o mundo caiu por excesso, então descanso é parte da jornada e treinar além do limite não é heroico.

#### Regiões, chefes e marcos

| Níveis | Região | Chefe (marco) |
| --- | --- | --- |
| 1–4 | O Limiar: ruínas na borda do mundo (prólogo) | Nível 5: O Guardião do Limiar, uma armadura oca que só cede a quem volta |
| 5–9 | Charco de Cinzalume: pântano onde caem fragmentos de luz apagada | Nível 10: A Matriarca do Lodo |
| 10–19 | Floresta de Ferrocasca: árvores de casca metálica que rangem ao vento | Nível 20: O Cervo de Ferrugem |
| 20–29 | Ulthen, a Cidadela Submersa: reino afundado em águas paradas | Nível 30: O Rei Sem Coroa |
| 30–39 | Agulhas de Vidro Negro: picos de obsidiana | Nível 40: A Serafim de Vidro Negro |
| 40–49 | Pináculo do Alvorecer | Nível 50: O Eclipse Cinzento |
| 50+ | Ascensões: novos ciclos com custo de nível fixo e cosméticos exclusivos | — |

**Facções** (cada uma oferece missões ligadas a um pilar)

- **Vigília do Lume**, guardiões da constância: rotina e Disciplina.
- **Forja Fria**, ferreiros que medem o metal pelo peso que ele suporta: cargas, Força e Técnica.
- **Errantes da Névoa**, batedores das longas travessias: cardio e Resistência.
- **Círculo das Brasas Brandas**, curandeiros que guardam a chama baixa: descanso, recuperação, alimentação e Vitalidade.

**Artefatos** (relíquias de cada região): Lanterna do Vigia, Anel de Ferrocasca, Coroa Partida de Ulthen, Estilha de Vidro Negro e Brasa do Alvorecer.

**Progressão narrativa:** cada região tem uma crônica em 3 a 4 fragmentos, liberados ao entrar na região, ao purificar criaturas e ao vencer o chefe. As crônicas ficam na Jornada para reler.

### 5.2 Personagem e classes

O personagem tem nome, retrato (SVG original em camadas: silhueta, armadura, manto, emblema e aura, que mudam com o equipamento), classe, nível, XP, título ativo, equipamentos e inventário.

| Classe | Afinidade (identidade, não vantagem) | Evolução nos níveis 20 e 40 |
| --- | --- | --- |
| Sentinela | Força e Disciplina | Bastião → Muralha do Alvorecer |
| Andarilho | Resistência e Vitalidade | Batedor da Névoa → Passo do Alvorecer |
| Tecelão do Lume | Técnica e Vitalidade | Guardião das Brasas → Voz do Lume |

A classe muda aparência, equipamento inicial, títulos e a ordem do painel de atributos. **Não altera ganho de XP**, para não favorecer nenhum estilo de treino. Pode ser trocada a qualquer momento.

### 5.3 Atributos

Os pontos vêm dos registros e o nível do atributo segue `nível = 1 + ⌊√(pontos ÷ 4)⌋`. Ele cresce rápido no começo e devagar depois, **nunca diminui** e obedece aos mesmos limites anti-excesso do XP.

| Atributo | Fontes de pontos |
| --- | --- |
| Força | musculação (+3); progressão de carga detectada (+5, até 3 por dia e 6 por semana) |
| Resistência | cardio (+4, qualquer intensidade); semana com 2 ou mais sessões de cardio (+6) |
| Vitalidade | alongamento, mobilidade e recuperação (+3); dia de descanso registrado (+2); semana com descanso e sem excesso (+6); tarefa "dormir no horário" (+1) |
| Disciplina | tarefa marcada como Disciplina (+1, até 6 por dia); dia de rotina completo (+3); diário alimentar completo (+2); missão diária (+1) |
| Técnica | percepção ou observação registrada no treino (+2); registro de carga (+1 por exercício, até 6 por dia); semana com registros em 3 ou mais dias (+4) |

No app aparece a frase: "Atributos contam sua jornada no ASCEND. Não são medidas do seu corpo."

### 5.4 Experiência e níveis

#### Fontes de XP

| Registro | XP | Limite |
| --- | --- | --- |
| Musculação | 60 | ver regras de saúde abaixo |
| Cardio moderado ou intenso | 50 | ver regras de saúde abaixo |
| Alongamento, mobilidade, recuperação, cardio leve | 20 | até 2 por dia |
| Dia de descanso registrado | 15 | dias sem sessão intensa |
| Percepção ou observação do treino | 10 | 1 por dia |
| Progressão de carga | 15 | 3 por dia, 6 por semana, 1 por exercício a cada 7 dias |
| Tarefa ou hábito concluído | 5 | até 50 por dia |
| Dia de rotina completo | +20 | — |
| Refeição registrada (qualquer estado) | 4 | até 32 por dia |
| Diário alimentar do dia completo | +15 | — |
| Missão diária | 15 | 3 por dia, +10 ao completar as três |
| Missão semanal | 100 | 3 por semana |
| Chefes e marcos | 250–400 + item | — |

#### Regras de saúde do sistema

- XP nunca cresce com duração, volume, calorias ingeridas ou peso corporal.
- Alimentação rende XP por **registrar com honestidade** (consumida, não consumida ou ignorada valem o mesmo). Nada recompensa comer menos, ficar abaixo da meta ou "compensar" com exercício.
- Sessão intensa: a 1ª do dia vale 100%, a 2ª vale 50% e a 3ª em diante não rende. Até 6 sessões intensas por semana contam. O 7º dia seguido sem descanso não rende XP, e o app lembra que o descanso também conta.
- Nada se perde por faltar: sem perda de XP, nível, itens ou sequências. As sequências são **semanais** (meta da semana cumprida), não diárias, e existe a "semana de pausa" (viagem, doença) que congela metas sem quebrar nada.
- Sem sorteios ou loot boxes: toda recompensa é determinística e o requisito fica visível antes.

**Curva de níveis:** XP para passar do nível L ao seguinte = `300 + 30 × (L − 1)^1,25`, arredondado para dezenas. A partir do nível 50 o custo congela (4.190 XP por nível) e começam as Ascensões.

| Do nível | 1→2 | 5→6 | 10→11 | 20→21 | 30→31 | 40→41 | 49→50 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| XP | 300 | 470 | 770 | 1.490 | 2.320 | 3.220 | 4.090 |

**Ritmo simulado** (`tools/xp-sim.mjs`, 3 perfis):

| Perfil | XP/semana | Nível 10 | Nível 20 | Nível 30 | Nível 50 | Duração de um nível |
| --- | --- | --- | --- | --- | --- | --- |
| Regular (5 treinos, 2 descansos, registros quase completos) | ~1.530 | 3 semanas | 10 semanas | 5 meses | 15 meses | 2 dias no início → 18 dias no 49 |
| Leve (3 treinos, registros parciais) | ~550 | 8 semanas | 6,5 meses | 14 meses | — | 4 → 29 dias |
| Excesso (7 dias, sessões duplas e triplas) | ~1.480 | 3,4 semanas | 12 semanas | 6 meses | 18 meses | — |

O perfil de excesso ganha **menos** XP que o regular e termina o ano com menos Força (20 contra 22), Resistência (9 contra 13) e Vitalidade (10 contra 17). Atributos do perfil regular após um ano: Força 22, Resistência 13, Vitalidade 17, Disciplina 29 e Técnica 23.

### 5.5 Bestiário e chefes

As batalhas são **purificações**: as criaturas tocadas pela Cinza são libertadas, não mortas. Sem violência realista.

- Cada região tem 5 criaturas (2 comuns, 2 raras, 1 épica) e 1 chefe lendário.
- Cada criatura tem uma condição de purificação ligada a um pilar, contada a partir do momento em que aparece.
- Ficha da criatura: nome, ilustração (sigilo SVG), história, raridade, nível, atributos fictícios (Ferocidade, Astúcia, Resiliência), região e recompensas.

Exemplo, Charco de Cinzalume:

| Criatura | Raridade | Nível | Purificação | Pilar |
| --- | --- | --- | --- | --- |
| Lodoso Errante | comum | 5 | 3 dias de rotina completos | Disciplina |
| Vagalume Cinzento | comum | 6 | 2 sessões de recuperação ou mobilidade | Vitalidade |
| Garça de Junco Morto | rara | 7 | 4 sessões de cardio, qualquer intensidade | Resistência |
| Cágado de Pedra-Lodo | rara | 8 | 3 progressões de carga | Força |
| O Coro Afogado | épica | 9 | percepção registrada em 5 treinos | Técnica |

**Chefes e provas:** ao chegar ao nível-marco, abre-se a Prova do chefe, um objetivo de **consistência** de uma semana. Exemplo para a Matriarca do Lodo: cumprir sua meta semanal de treinos, ter ao menos 1 dia de descanso, completar o diário alimentar em 4 dias e a rotina em 4 dias. Se a semana não fechar, o progresso parcial fica guardado e a prova continua na semana seguinte, sem falha nem punição. Recompensa: título, relíquia, fragmento de crônica e uma nova gravação no sigilo. O nível nunca fica bloqueado esperando o chefe.

### 5.6 Missões

- **Diárias:** 3 por dia, escolhidas de forma determinística pela data a partir das missões que você deixou ativas. Missões de treino só aparecem em dias de treino planejados; em dias de descanso aparecem missões de recuperação. Dá para trocar uma por dia.
- **Semanais:** 3 por semana. Exemplos: cumprir a meta de treinos que você definiu (máximo 6), registrar 1 dia de descanso, completar a rotina em 4 dias, registrar o diário alimentar em 5 dias.
- **Especiais:** provas de chefe e marcos de região.
- **Conquistas permanentes:** cerca de 40. Exemplos: primeiro registro, 10 progressões de carga, 4 semanas com descanso, 100 refeições registradas.
- **Desafios de consistência:** selos por semanas com a meta cumprida (4, 12, 26 e 52 semanas, não precisam ser seguidas).
- **Personalização:** criar missões próprias (conclusão manual ou ligada a um tipo de registro), ajustar metas, desativar qualquer missão.
- **Histórico:** missões concluídas por semana e recompensas obtidas.
- **Nunca entram no sorteio:** "treine duas vezes hoje", "treine todos os dias", metas de calorias ou de comer menos.

### 5.7 Equipamentos e inventário

- **Espaços:** arma, armadura, acessório, relíquia, manto (cosmético) e aura (cosmética).
- **Raridades:** comum (Aço), rara (Lume), épica (Rubro) e lendária (Ouro velho).
- **Cada item tem:** nome, descrição com história curta, raridade, origem visível antes de obter (marco de nível, criatura, chefe, conquista ou selo de consistência) e valores fictícios de poder apenas como sabor. **Nenhum item aumenta ganho de XP**, para não criar pressão por treinar mais.
- **Inventário:** grade visual; equipar muda o retrato do personagem. Títulos: um ativo por vez, exibido abaixo do nome.

## 6. Funcionalidades planejadas

### Início (dashboard)

- Saudação conforme o horário e data atual.
- Sigilo com nível, barra de XP e próximo objetivo.
- Resumo de hoje em uma única superfície: alimentação (kcal e macros), treino, rotina e missões.
- Acesso direto às três áreas pela navegação inferior: Início, Alimentação, Treino, Rotina, Jornada.

### Alimentação

- Plano de refeições: as 8 categorias padrão, editáveis (adicionar, remover, renomear, horário, reordenar, dias da semana).
- Biblioteca de alimentos: cadastro manual por porção de referência, busca, favoritos, reaproveitamento, arquivamento.
- Registro do dia: os 4 estados por refeição; marcar quais alimentos foram comidos de fato e ajustar quantidades ou trocar itens do dia sem mexer no plano; recálculo automático ao marcar, desmarcar ou editar.
- Painel: kcal consumidas e planejadas, proteínas, carboidratos e gorduras, refeições concluídas, histórico diário e semanal.
- Metas opcionais, sempre definidas por você.

### Treino

> Substituído em 03/12/2026 pela decisão de transformar o Treino num sistema completo de musculação (ver Fase 2). O texto abaixo fica como histórico do plano original.

- Registro rápido: tipo, data, duração e intensidade opcionais, rótulo opcional (Push, Pull, Legs, Upper e Lower já sugeridos e editáveis), observações.
- Percepções opcionais (esforço, disposição, pump), identificadas como subjetivas.
- Editar e excluir registros anteriores, com recálculo do XP.
- Evolução de cargas: catálogo de exercícios; carga anterior preenchida automaticamente; progressão detectada quando a carga sobe com repetições iguais ou maiores, ou quando as repetições sobem com a mesma carga.
- Gráfico por exercício: carga e carga máxima estimada, rotulada como estimativa.
- Visão da semana com treinos e descansos. O ASCEND não substitui seu app de treino; ele só recebe o registro.

### Rotina

- Tarefas e hábitos com recorrência por dia da semana, horário opcional e atributo vinculado.
- Rotinas diferentes por dia da semana e dias de descanso.
- Lista do dia com conclusão, calendário mensal com histórico e metas semanais.
- Lembretes opcionais (ver risco R3).

### Jornada

- Personagem, classe, atributos e títulos.
- Mapa das regiões, bestiário, chefes e provas, crônicas.
- Missões e conquistas.
- Inventário e equipamentos.
- Histórico de XP.

### Ajustes

- Perfil, metas, início da semana, classe.
- Backup: exportar, importar, criptografar.
- Status do armazenamento persistente.
- Créditos e licenças.

## 7. Riscos técnicos

| # | Risco | Mitigação |
| --- | --- | --- |
| R1 | Sem rede para instalar pacotes | Usar só o que já está instalado (validado no spike); escrever à mão as peças pequenas, com testes |
| R2 | Perda de dados do navegador (limpeza do Chrome, desinstalação) | `storage.persist()`, backup exportável com lembrete semanal, status visível em Ajustes, importação validada. Sincronização em nuvem como fase futura opcional |
| R3 | PWA sem servidor não agenda notificações confiáveis em segundo plano | v1 com lembretes dentro do app e notificação local enquanto o app está aberto. Lembrete real em segundo plano exigiria push com servidor (opcional futuro) |
| R4 | Mudar regras de XP altera o progresso já calculado | Regras versionadas por data: cada registro usa a versão vigente no dia em que foi feito; recompensas permanentes |
| R5 | Ilustrações: sem gerador de imagens nem rede | Sigilos e silhuetas vetoriais originais e coerentes com a identidade. Cada criatura aponta para um arquivo, então a arte pode ser trocada depois sem mexer no código |
| R6 | Datas (meia-noite, fuso, virada de semana) | Datas locais e testes de borda específicos |
| R7 | Escopo grande | Fases verticais, cada uma utilizável sozinha; conteúdo do universo em ondas (região 1 completa antes das demais) |
| R8 | Desempenho do recálculo derivado | Memoização por versão dos dados; teste com 3 anos de dados sintéticos e meta de menos de 50 ms |
| R9 | iPhone (uso ocasional por outras pessoas) | Safari limita armazenamento de sites não instalados; orientar a instalar na tela inicial. Foco no Android |
| R10 | Licenças de terceiros | Fontes OFL, Lucide ISC, Game Icons CC BY 3.0: tela de créditos |

## 8. Plano de implementação em fases

Cada fase termina com resultados e evidências apresentados a você antes de começar a próxima.

| Fase | Entrega | Critério de pronto |
| --- | --- | --- |
| 0. Fundação | Estrutura do projeto, build, tokens e componentes base, navegação com 5 abas e estados vazios, IndexedDB com migrações, PWA (manifest, ícones, service worker), backup básico, testes unitários e E2E configurados | App instalável, abre offline, exportação e importação idênticas na volta (teste automatizado) |
| 1. Alimentação | Biblioteca, plano, registro do dia, estados, totais, painel, histórico | Testes de cálculo e de alteração de refeições passando; fluxo completo no Chrome mobile |
| 2. Treino | Registro de atividades, edição, cargas, progressão, gráficos, percepções | Testes de registro, edição e detecção de progressão |
| 3. Rotina | Tarefas e hábitos, recorrência, rotinas por dia, calendário, metas semanais, lembretes no app | Testes de recorrência, conclusão e histórico |
| 4. Progressão e Início | Motor de XP derivado com limites, níveis, atributos, histórico de XP; Início completo com o Sigilo | Testes de distribuição de XP, limites e níveis; regras validadas contra o simulador |
| 5. Jornada (região 1) | Personagem, classes, missões (diárias, semanais, especiais e personalizadas), conquistas, títulos, itens e inventário; Limiar e Charco completos com criaturas, chefes e crônicas | Testes de missões e desbloqueios; animação de subir de nível |
| 6. Conteúdo | Regiões 2 a 5, chefes, artefatos, Ascensões | Conteúdo validado (sem nomes repetidos, todas as recompensas alcançáveis) |
| 7. Revisão e acabamento (Etapa 3) | Interface, acessibilidade, desempenho, responsividade de 360 a 1280 px, segurança, offline, backup criptografado, integração entre módulos | Relatório com evidências dos testes; deploy com sua autorização |

## 9. Etapas concluídas

- [x] Etapa 1: auditoria do ambiente, arquitetura, riscos, identidade visual, sistema RPG e plano em fases (01/12/2026)
- [x] Fase 0: fundação (01/12/2026), aguardando aprovação; ver relatório no topo

## 10. Testes realizados

**Spike da stack** (`node spikes/stack-check/run.mjs`, Chrome 158, viewport 390×844):

| Verificação | Resultado |
| --- | --- |
| App React empacotado pelo Bun renderiza | Passou |
| Service worker registrado e pronto | Passou |
| IndexedDB persiste entre recargas | Passou (visitas 1 → 2) |
| Página controlada pelo service worker | Passou |
| Fontes locais (Cardo, Fira Sans) carregadas | Passou |
| Recarrega offline e lê o IndexedDB | Passou (visitas 2 → 3) |
| Nenhum erro de JavaScript | Passou |

**Simulação da economia** (`node tools/xp-sim.mjs 300 30 1.25`): resultado completo em `tools/xp-sim-resultado.txt`. Confirma o ritmo da seção 5.4 e que o excesso de treino não compensa.

**Contraste da paleta** (fórmula WCAG): todos os pares de texto ficam acima de 4,5:1. O Rubro puro (3,4:1) fica restrito a bordas e ícones.

Os testes de produto começaram na Fase 0 (ver relatório no topo). O spike foi descartado.

## 11. Pendências e decisões da Etapa 1

Itens 1 a 4 (plano, hospedagem, universo, classes) aprovados na autorização da Fase 0. Seguem em aberto: lembretes só dentro do app na v1 e metas ou plano de refeições iniciais (ver pendências da Fase 0).

## 12. Próxima etapa recomendada

Concluída: a Fase 0 foi implementada. A próxima etapa está no relatório da Fase 0, no topo deste documento.
