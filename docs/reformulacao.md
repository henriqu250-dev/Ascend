# ASCEND — Reformulação: experiência, identidade visual e funcionalidades

Versão 1.1, 06/12/2026. Status: **plano aprovado (decisões D1 a D8 na seção 11); R0 implementada, aguardando avaliação.** Os novos componentes `ProgressRing`, `CheckRow` e `DayDots` entram nas etapas que os usam (R1 a R3).

> **07/12/2026: R1 (Rotina) pausada.** O Treino passa por uma reformulação completa, com plano próprio em [`treino-reformulacao.md`](treino-reformulacao.md) (etapas T0 a T6), que substitui a parte de Treino da R2. As demais etapas deste plano continuam valendo e serão retomadas quando você decidir.

> **Mudança de direção decidida pelo proprietário (06/12/2026).** O ASCEND deixa de ter RPG e passa a ser um app pessoal de acompanhamento de treino, alimentação e rotina, com indicadores reais de progresso. Também muda de identidade visual: fundo preto, superfícies grafite, rosa para Treino, verde para Alimentação e roxo para Rotina. Este documento substitui as partes de RPG do plano original e as etapas C a E da Fase 2 (`docs/fase-2-escopo.md`), que ficam suspensas até você aprovar este plano.

## 0. Resumo

| Área | Hoje | Proposta |
| --- | --- | --- |
| Identidade | Dark fantasy "Valcinza": azul elétrico, dourado, serifa Cardo | Preto, grafite e três cores de área (rosa, verde, roxo), sans-serif única, cantos mais arredondados |
| Navegação | 5 abas (Início, Alimentação, Treino, Rotina, Jornada) | 4 abas (Início, Alimentação, Treino, Rotina); Ajustes pelo ícone no Início |
| Início | Saudação, sigilo de nível, "Próximo passo" e lista "Hoje" | Painel com três cartões: treinos da semana (anel rosa), refeições do dia (verde), tarefas do dia (roxo) |
| Alimentação | Completa (Fase 1 + v2) | Mesmos dados e cálculos; escolher alimentos num lugar só, sem folhas empilhadas; dieta e dia com apresentação mais clara |
| Treino | Etapas A e B (dados, fichas, biblioteca) | Mesmo domínio e dados; ficha ativa com os dias na própria tela, editor compacto, biblioteca com adição rápida, registro de treino feito |
| Rotina | Tela vazia "Em construção" | Checklist diário de tarefas próprias, com progresso |
| RPG | Jornada, lore de Valcinza, sigilo e nível no Início | Removido por completo |

**Ordem das etapas:** R0 fundação visual e remoção do RPG → R1 Rotina → R2 Treino → R3 Início → R4 Alimentação → R5 acabamento. Cada etapa só começa com a sua autorização (seção 9).

## 1. Análise do estado atual (conferido em 06/12/2026)

### 1.1 Estrutura

- **Base técnica:** React 19 + TypeScript, build com Bun, PWA com service worker, IndexedDB com migrações (esquema 5), backup com SHA-256 e validação, roteador por hash, componentes próprios em `src/ui`, sem bibliotecas de interface.
- **Pastas:** `src/domain` (regras puras), `src/data` (banco, backup, repositórios), `src/features` (telas), `src/ui` (componentes e tokens).
- **Tamanho:**
  - código principal: 137,1 KB (gzip);
  - CSS: 7,8 KB (gzip);
  - fontes: Cardo (3 arquivos, cerca de 68 KB) e Fira Sans (3 arquivos), locais e com licença OFL.
- **Repositório:** branch `fase-2/treino`. As etapas A e B e os planejamentos estão sem commit.

### 1.2 Alimentação

- **Dados:**
  - catálogo TACO/TBCA com fonte;
  - medidas caseiras e alimentos próprios;
  - dietas salvas com refeições e itens;
  - dia com refeições que têm status (pendente, consumida, não consumida, ignorada) e itens marcados como comidos;
  - metas opcionais, histórico e fechamento de dias às 04:00.
- **Telas:** Dia, Dietas, Alimentos e Histórico.
- **Fluxo de adicionar alimento:** editor da refeição (folha) → busca (segunda folha) → quantidade (terceira folha, `AmountPanel`) → volta. São três camadas de folha para um alimento, e é aqui que mora a sensação de "burocracia".
- **O que já serve ao painel:** o status "consumida" de cada refeição e os itens comidos são registros reais. Dá para mostrar "3 de 5 refeições" sem nenhum dado novo.

### 1.3 Treino (etapas A e B)

- **Dados (A):** fichas, dias, configuração por exercício, sessões (com descanso, pausa, revisão contra duas abas), exercícios personalizados, favoritos e recentes, preferências e backup com referências. A execução do treino (sessões) já existe no domínio e no banco, mas não tem tela.
- **Telas (B):**
  - três seções (Semana, Fichas, Exercícios);
  - ficha e dia em páginas separadas (lista → ficha → dia → folha do exercício);
  - folha de configuração com cerca de 12 controles;
  - botões ↑ ↓ em todas as linhas;
  - biblioteca com busca, filtros, favoritos e recentes.
- **Por que a experiência não agradou:**
  - três níveis de navegação até ver os exercícios de um dia;
  - a consulta ("o que eu faço hoje?") fica escondida dentro da edição;
  - a configuração mostra tudo de uma vez;
  - as setas poluem a leitura;
  - a Semana repete o que o Início vai mostrar.
- **Biblioteca curada:** pendente. O `exercises.json` do Free Exercise DB não pôde ser baixado neste ambiente.

### 1.4 Rotina

Só existe a tela com "Nenhuma tarefa para hoje" e "Em construção". Não há dados nem stores.

### 1.5 RPG (o que existe e do que depende)

| Item | Onde | Quem usa | Dados gravados |
| --- | --- | --- | --- |
| Lore de Valcinza, classes e regiões | `src/domain/lore/valcinza.ts` | `JourneyScreen`, `HomeScreen` (`regionForLevel`) | Nenhum |
| Tela Jornada | `src/features/journey/` (tela e CSS) | Roteador, barra de abas | Nenhum |
| Sigilo de nível | `src/ui/components/Sigil.tsx` e `.css` | Só o Início | Nenhum |
| Aba Jornada e rota `#/jornada` | `router.ts`, `AppShell.tsx`, `IconJourney` | Navegação | Nenhum |
| Textos | `index.html` e `manifest.webmanifest` ("…rotina e jornada"); linha "Missões" no Início | — | Nenhum |
| Regras de XP | Só documentação (`PROGRESS.md`, escopo da Fase 2) e comentários em `domain/training/history.ts` | Nada no código | Nenhum |
| Testes | `tests/e2e/app.test.ts` (sigilo, "Missões", aba Jornada), `pwa.test.ts` e `responsive.test.ts` (rota `jornada`) | — | — |

**Conclusão:**

- Nenhum dado do usuário depende do RPG; não há store, campo ou backup com XP, classe ou nível. A remoção é só de código, textos e testes.
- O componente `Sigil` só é usado no Início; os ícones e a lista agrupada continuam servindo a outras telas.

### 1.6 Armazenamento e persistência

- **Stores (esquema 5):**
  - Ajustes e registro de backups;
  - Alimentação: 7 stores;
  - Treino: 5 stores (personalizados, favoritos e recentes, fichas, sessões, preferências).
- Backup completo de todas as stores do usuário, com conferência de referências e conversão de backups antigos.
- Nenhum dado do usuário em localStorage.

### 1.7 Navegação e visual

- **Navegação:** barra inferior com 5 abas no celular, trilho lateral no desktop, folhas (`dialog`) com o voltar do Android, seções com abas internas (Alimentação: 4; Treino: 3).
- **Tokens semânticos** (`--bg`, `--surface`, `--accent`, `--text-muted`…) já separam papel de cor. Isso permite trocar a identidade inteira mudando os valores, sem reescrever cada tela.
- **Movimento:** transições curtas (150–320 ms), folha que sobe, respeito a "reduzir movimento". Não há transição entre abas nem animação de gráficos.

### 1.8 Conflitos entre a proposta e o que existe

| Conflito | Como resolver |
| --- | --- |
| A direção "Dark Fantasy Premium" e o universo Valcinza foram decisões aprovadas | Sua decisão de 06/12 substitui as duas; fica registrada no PROGRESS com a anterior |
| O anel de frequência precisa de **treinos concluídos**, mas ainda não existe tela para registrar um treino | A etapa R2 inclui o registro do treino feito (decisão D1) |
| "Meta semanal de treinos" não existe | Nova preferência do Treino (decisão D2), com migração aditiva |
| Etapas C, D e E da Fase 2 (execução completa, histórico e gráficos, integração com XP) | C vira parte da R2 (simplificada), D fica para depois da reformulação, e a integração com XP deixa de existir |
| Rosa (Treino) e vermelho de erro são próximos | Erro em vermelho-alaranjado, sempre com ícone e texto, nunca só pela cor |
| Identidade própria, sem repetir a do Tenaz nem a da Nutriva | O sistema de três cores por área é próprio do ASCEND. Preciso que você confirme que o rosa, o verde e o roxo não coincidem com as cores do Tenaz (decisão D7) |
| "Não altere a Alimentação sem necessidade" × melhorar a seleção de alimentos | Só a camada de telas muda; domínio, cálculos, dados e catálogo ficam intactos |
| Fonte nova exigiria baixar arquivos (rede bloqueada) | Usar só a Fira Sans, que já está no projeto (seção 3.2) |

## 2. Princípios da reformulação

1. **Cada área tem uma cor, e só uma.** Rosa sempre significa Treino, verde Alimentação, roxo Rotina, em gráficos, ícones ativos, botões principais e indicadores. Fora disso, a interface é preto, grafite e branco.
2. **Ver primeiro, editar depois.** Cada aba abre mostrando o que importa hoje (o treino, as refeições, as tarefas); a edição fica a um toque, sem atrapalhar a consulta.
3. **Uma camada por tarefa.** Nada de folha sobre folha sobre folha para uma ação comum. O máximo é uma folha, com o resto no lugar.
4. **Números reais.** Todo indicador vem de registros feitos. Sem registro, aparece um estado vazio que explica e convida, nunca um valor de exemplo.
5. **Movimento com propósito.** Animação mostra o que mudou (marcar, concluir, trocar de aba), é curta e usa só transformação e opacidade.

## 3. Sistema de design

### 3.1 Cores

Contraste conferido (WCAG):

| Papel | Valor | Uso | Contraste |
| --- | --- | --- | --- |
| Fundo | `#000000` | Fundo das telas (preto puro: máximo contraste, economiza bateria em telas OLED) | — |
| Superfície | `#121214` | Cartões | Texto 17:1 |
| Superfície elevada | `#1B1B1F` | Folhas, cartões em destaque, menus | Texto 15,6:1 |
| Superfície de controle | `#26262B` | Campos, chips, áreas pressionadas | Texto 13,7:1 |
| Linha | `#2C2C32` | Divisórias decorativas | — |
| Borda de controle | a definir (≥ 3:1 sobre a superfície; verificado por teste) | Campos e controles | ≥ 3:1 |
| Texto | `#F4F4F6` | Texto principal | 19:1 no fundo |
| Texto secundário | `#A1A1AA` | Rótulos, detalhes | ≥ 6,7:1 em todas as superfícies |
| **Treino** | `#FF4F9A` (rosa) | Anel semanal, ações e indicadores do Treino | ≥ 4,9:1 em todas as superfícies; texto preto sobre ele 6,8:1 |
| **Alimentação** | `#3BD98A` (verde) | Barras e ações da Alimentação | ≥ 8,2:1; texto preto 11,5:1 |
| **Rotina** | `#A07CFF` (roxo) | Checklist e ações da Rotina | ≥ 4,9:1; texto preto 6,8:1 |
| Erro | `#FF5A4F` (vermelho-alaranjado) | Erros e exclusões, sempre com ícone e texto | ≥ 4,9:1 |

- **Cada cor de área tem três tons:** base (traço, ícone, texto de destaque), véu (fundo translúcido de 12–16%, para chips e estados ativos) e texto sobre a cor (preto).
- **Cor da área por tela:** a tela define `data-area="treino"` e os componentes usam `var(--area)`. O mesmo botão é rosa no Treino e verde na Alimentação, sem duplicar componentes. Início e Ajustes usam branco como destaque.
- **Profundidade sem sombras pesadas:** sobre o preto, a profundidade vem da superfície mais clara e de uma linha de 1 px no topo do cartão (brilho sutil), não de sombras grandes nem desfoque (pesados no Android).
- `theme-color` e o fundo do manifest passam a `#000000`.

### 3.2 Tipografia

- **Uma família só: Fira Sans** (400, 500 e 600), que já está no projeto, local e com licença OFL.
  - É humanista e muito legível em tamanho pequeno.
  - Tem algarismos tabulares, que alinham cargas, kcal e porcentagens.
  - Combina com a proposta de produto, não de fantasia.
- **A Cardo sai** (serifa de fantasia): são cerca de 68 KB a menos para baixar e guardar offline.
- Uma fonte de título diferente exigiria o arquivo da fonte. A rede está bloqueada aqui, então só se você anexar.

| Nível | Tamanho / peso | Uso |
| --- | --- | --- |
| Número de destaque | 40 / 600, tabular | Centro do anel ("3/4"), totais |
| Título da tela | 28 / 600, espaçamento −0,01em | "Treino", "Rotina" |
| Título de cartão | 18 / 600 | "Treinos da semana" |
| Corpo | 16 / 400 | Listas, textos |
| Rótulo | 14 / 500 | Detalhes, legendas |
| Mínimo | 13 / 500 | Só rótulos da barra de abas |

Sem caixa-alta em rótulos. Os números usam `font-variant-numeric: tabular-nums`.

### 3.3 Forma, espaço e camadas

- **Raios:**
  - controles: 12 px;
  - cartões: 20 px;
  - folhas: 24 px (no topo);
  - chips e botões de ícone: pílula ou círculo.
- **Espaço:** escala de 4 px (a atual). Cartões com 20 px de margem interna e 12 px entre cartões; telas com 20 px nas laterais.
- **Toque:** alvos de 48 px e espaço de pelo menos 8 px entre ações vizinhas.
- **Largura no desktop:** conteúdo até 560 px nas listas. O painel do Início usa até 880 px, com dois cartões lado a lado (Alimentação e Rotina) abaixo do de Treino.

### 3.4 Movimento

| Momento | Como | Duração |
| --- | --- | --- |
| Troca de aba | Conteúdo entra com opacidade 0 → 1 e sobe 8 px; a barra de abas não se mexe, e a pílula da aba ativa desliza até a nova | 180 ms |
| Entrada dos cartões (primeira abertura do app) | Opacidade e subida de 8 px, um após o outro com 50 ms de intervalo, no máximo 4 elementos | 240 ms |
| Anel e barras | Preenchem do zero até o valor (anel por `stroke-dashoffset`, barra por `scaleX`); ao mudar o valor, animam da posição anterior | 700 ms / 500 ms |
| Marcar (tarefa, refeição, série) | Círculo preenche com a cor da área, o traço do ✓ se desenha e a linha passa ao estado concluído | 200 ms |
| Concluir tudo (todas as tarefas do dia, meta da semana) | Um único pulso suave no anel ou na barra, sem confete | 400 ms |
| Toque | Escala 0,98 e fundo pressionado | 100 ms |
| Cartões que mudam de estado (vazio → com dados) | Transição cruzada de opacidade | 150 ms |
| Folhas | As atuais (sobem do rodapé) | 200–320 ms |

- **"Reduzir movimento":** ficam só as transições de opacidade de até 100 ms, e anéis e barras aparecem já no valor.
- **Implementação:** só CSS e SVG. Nenhuma biblioteca de animação; nada de `box-shadow` animada nem `backdrop-filter`.

### 3.5 Componentes

| Componente | Situação | O que muda |
| --- | --- | --- |
| `Card` | **Novo** | Contêiner de cartão (título, ação opcional, conteúdo), com o brilho de topo e o toque inteiro opcional |
| `ProgressRing` | **Novo** | Anel em SVG (valor, meta, cor da área, texto central, rótulo acessível, tabela alternativa) |
| `ProgressBar` | **Novo** | Barra linear animada com rótulo acessível |
| `CheckRow` | **Novo** | Linha de checklist com círculo de 28 px (área de toque de 48 px), animação de marcação, nome e detalhe |
| `DayDots` | **Novo** | Sete pontos da semana (feito, planejado, hoje), sem depender só de cor |
| `Pill` / `Tag` | **Novo** | Rótulo curto (ex.: "4×8–12", "42,5 kg", "1:30") para resumos legíveis |
| `TabBar` | Modificado | 4 abas, cor da área no ícone ativo, pílula deslizante; trilho lateral no desktop |
| `SectionTabs` | Modificado | Controle segmentado com indicador que desliza |
| `Button`, `IconButton`, `LinkButton` | Modificados | Primário na cor da área, raio 12, retorno de toque |
| `BottomSheet`, `ConfirmSheet` | Modificados | Raio 24, superfície elevada, alça visível; comportamento igual (voltar do Android) |
| `Field`, `Pickers`, `Stepper` | Modificados | Visual novo, mesmo comportamento |
| `GroupedList` / `ListRow` | Modificados | Visual novo; continuam onde fazem sentido (Ajustes, listas longas) |
| `EmptyState` | Modificado | Ícone em círculo com o véu da área, título, texto curto e uma ação |
| `WeekBars` | Modificado | Cores da área e animação de preenchimento |
| `Sigil` | **Removido** | Era o nível do RPG |
| `WeekStrip` (Treino) | Substituído por `DayDots` | — |

## 4. Proposta por tela

Esquemas no tamanho de um celular (390 px). Rótulos em português são os textos reais propostos.

### 4.1 Início (painel)

```
Boa noite, Henrique                         [⚙]
Domingo, 6 de dezembro

┌ Treinos da semana ───────────────────────────┐
│   ╭──────╮   3 de 4 treinos                  │
│  │  3/4  │   75% da meta                     │   anel rosa
│   ╰──────╯   ● ● ○ ● ○ ○ ○  s t q q s s d     │   dias com treino
│              Próximo: B — Costas            ›│
└──────────────────────────────────────────────┘
┌ Alimentação de hoje ─────────────────────────┐
│ 3 de 5 refeições            ▓▓▓▓▓▓▓░░░  60%  │   barra verde
│ ✓ Café  ✓ Lanche  ○ Almoço  ✓ Pré-treino  ○ Jantar │
│ 1.240 de 2.100 kcal                         ›│
└──────────────────────────────────────────────┘
┌ Rotina de hoje ──────────────────────────────┐
│ 4 de 6 tarefas              ▓▓▓▓▓▓▓░░░  67%  │   barra roxa
│ Faltam: Ler, Alongamento                    ›│
└──────────────────────────────────────────────┘
```

- **Treinos da semana:**
  - sessões concluídas na semana (pelo dia lógico das 04:00 e pelo início da semana dos Ajustes) sobre a meta semanal;
  - a porcentagem é limitada a 100%. Acima da meta aparece "5 de 4 treinos", sem comemorar excesso, mantendo o cuidado que o projeto sempre teve;
  - **sem meta definida**: estado vazio com "Defina sua meta semanal" (leva aos ajustes do Treino);
  - **com meta e nenhum treino na semana**: anel vazio com "0 de 4 treinos" e o próximo treino, se houver ficha.
- **Alimentação de hoje:**
  - refeições com status "consumida" sobre as refeições do dia, sem contar as marcadas como "ignorada" (decisão D4);
  - chips com o estado de cada refeição (✓ consumida, ○ pendente; "não consumida" aparece riscada);
  - segunda linha com kcal consumidas e planejadas;
  - **sem dieta**: "Monte sua dieta".
- **Rotina de hoje:**
  - tarefas concluídas sobre as tarefas de hoje e até três pendentes pelo nome;
  - **sem tarefas**: "Crie sua primeira tarefa".
- **Cada cartão inteiro leva à aba correspondente.** Não há outros painéis, listas ou notícias.
- **O "Próximo passo" atual sai.** Os primeiros passos aparecem dentro de cada cartão vazio. O lembrete de backup vai para uma linha discreta no fim do Início, só depois de 30 dias sem exportar.
- **No desktop**, o cartão de Treino ocupa a largura toda e os de Alimentação e Rotina ficam lado a lado.

### 4.2 Treino (rosa)

Duas seções no topo: **Fichas** e **Exercícios**. A Semana sai: o resumo semanal fica no Início e num rótulo curto aqui.

```
Treino                                   3 de 4 nesta semana
[ Fichas | Exercícios ]

ABC   (ficha ativa)                             [Editar]
[ A — Peito ] [ B — Costas ] [ C — Pernas ]   ← dias, rolagem horizontal
Seg e qui, cerca de 60 min

Supino reto                        4×8–12  42,5 kg  1:30
Rosca alternada  Unilateral        3×10            1:00
Prancha  Isometria                 3×45 s          0:45

[        Treinar A — Peito        ]   ← botão rosa (R2)

Outras fichas
  Push Pull Legs                3 dias              ›
[+ Nova ficha]
```

- **Consulta primeiro:**
  - a ficha ativa abre com os dias como pílulas (hoje ou o próximo já selecionado);
  - os exercícios do dia aparecem direto, com séries, meta, carga e descanso em rótulos curtos;
  - não há mais páginas separadas para ficha e dia.
- **Modo de edição** (botão "Editar", na mesma tela):
  - cada linha ganha a alça de reordenar (↑ ↓ aparecem só aqui) e o botão de remover;
  - aparecem "Adicionar exercício", e "Novo dia" e as opções do dia (renomear, dias da semana, duplicar, excluir) num menu "⋯";
  - "Concluir" volta à consulta;
  - cada mudança continua gravando na hora (como hoje).
- **Editor do exercício** (uma folha, curta):
  - séries (− +);
  - meta: um campo que aceita "10" ou "8–12";
  - carga (− + no passo configurado);
  - descanso em chips (30 s, 1 min, 1:30, 2 min, 3 min, outro);
  - "Mais opções" recolhido: método, forma de registro, passo próprio, séries uma a uma, observações.

  Assim, o caso comum fica em 4 controles visíveis em vez de 12.
- **Exercícios (biblioteca):**
  - busca fixa no topo e uma única linha de chips: Todos, Favoritos, Recentes e os grupos musculares;
  - equipamento num chip "Equipamento" que abre a lista;
  - **ao montar um dia**, cada resultado tem um botão "+" que adiciona na hora (com a configuração padrão ou a última usada) e mostra "Adicionado"; tocar no nome abre a ajuda;
  - "Concluir" volta ao dia;
  - fim da seleção com contador e da folha sobre folha.
- **Treinar (R2, decisão D1):**
  - **proposta recomendada:** tela de registro simples, com a lista de exercícios do dia e, em cada um, as séries com carga e repetições já preenchidas (da última vez ou da ficha), editáveis com − e +, marcando cada série com um toque;
  - descanso por horário de término, que já existe no domínio, com o aviso ao voltar;
  - "Concluir treino" grava a sessão, que conta no anel do Início;
  - **atalho para dias sem tempo:** "Marcar como feito", que grava o treino com as séries planejadas, sem detalhar.
- **Mantido da Etapa B:** fichas (criar, duplicar, arquivar, excluir, ficha ativa), dias da semana opcionais, métodos (normal, unilateral, isometria funcionais; drop-set, rest-pause, bi-set informativos), passo de carga com decimais, última configuração como padrão, personalizados com exclusão segura, favoritos, recentes e ajuda com aviso de segurança. Muda a apresentação, não as regras.

### 4.3 Alimentação (verde)

Mantém Dia, Dietas, Alimentos e Histórico, com os mesmos dados e cálculos.

```
Alimentação                                    Hoje ‹ ›
[ Dia | Dietas | Alimentos | Histórico ]

3 de 5 refeições               ▓▓▓▓▓▓░░░░   1.240 / 2.100 kcal
Proteína ▓▓▓▓▓░  Carboidrato ▓▓▓░░  Gordura ▓▓▓▓░

(✓) Café da manhã     07:30            420 kcal   ›
(✓) Lanche            10:00            180 kcal   ›
( ) Almoço            12:30            650 kcal   ›
```

- **Dia:** o círculo à esquerda marca a refeição como consumida com um toque (hoje isso exige abrir a refeição); tocar na linha abre o detalhe para ajustar itens.
- **Refeição (editor):**
  - título com nome e horário;
  - lista dos alimentos, cada um com a quantidade editável no próprio lugar (campo e unidade) e as kcal à direita;
  - total da refeição fixo no rodapé da folha.
- **Adicionar alimento (uma folha só):**
  - busca no topo; abaixo, chips de Recentes e Meus alimentos;
  - cada resultado mostra kcal por porção usual e por 100 g;
  - tocar abre a quantidade **no próprio resultado** (unidade em chips, − e +, kcal e macros ao vivo) com "Adicionar";
  - a folha continua aberta para adicionar outro, com "3 adicionados" e "Concluir";
  - acaba a terceira camada (`AmountPanel` em folha separada).
- **Dietas:** cada dieta como página com as refeições em cartões (horário, nome, total de kcal, alimentos com quantidade) e o total do dia no topo com a divisão de macros.
- **Mantido:** catálogo TACO/TBCA com fonte, medidas caseiras, alimentos próprios, dietas salvas, metas, histórico, virada às 04:00, todos os cálculos e dados.

### 4.4 Rotina (roxo)

> **13/12/2026:** esta seção e a decisão D3 foram substituídas pelo escopo aprovado em [`rotina-escopo.md`](rotina-escopo.md). A Rotina passou a ter Diário, Semanal e Mensal, hábitos, deveres e lembretes, e o check que carrega.

```
Rotina                                           ⋯
Domingo, 6 de dezembro

   ╭────╮
  │ 4/6 │   4 de 6 tarefas feitas hoje          anel roxo pequeno
   ╰────╯

( ✓ ) Beber água
( ✓ ) Estudar
(   ) Ler
(   ) Fazer alongamento
( ✓ ) Organizar o quarto
( ✓ ) Revisar a semana

[ + Nova tarefa…                       ]   ← campo no fim da lista
```

- **Criar:** digitar o nome no campo do fim da lista e confirmar (Enter ou ✓). A tarefa vale para todos os dias por padrão.
- **Marcar e desmarcar:** um toque no círculo. A ordem não muda ao marcar (a lista não pula), e a tarefa feita fica com o nome em cinza.
- **Editar:** tocar no nome abre uma folha curta com nome, dias da semana (opcional; padrão todos) e excluir.
- **"⋯" no topo:** "Reordenar tarefas" e "Tarefas pausadas" (arquivar sem perder o histórico).
- **Progresso** pelo dia lógico (virada às 04:00), igual ao resto do app.
- **Fora:** horários, lembretes, prioridades, projetos e sequências de dias. Fica um checklist bonito e rápido, como pedido.

### 4.5 Ajustes

- **Mudam:** perfil (nome, início da semana); Treino (meta semanal nova, passo dos botões, padrões ao adicionar); backup e armazenamento; sobre.
- **Saem:** as referências a Valcinza.

## 5. Funcionalidades preservadas

- **Alimentação:** tudo (catálogo, medidas, alimentos próprios, dietas, dia, metas, histórico, cálculos).
- **Treino:** todos os dados e regras das etapas A e B, incluindo validações, exclusão segura, sessão única e revisão contra duas abas, passo de carga e decimais.
- **Base:** backup e restauração, offline e PWA, dia lógico das 04:00, início da semana configurável, armazenamento só em IndexedDB, contenção de erros, telas de erro de armazenamento, voltar do Android nas folhas.

## 6. Remoção do RPG

1. **Antes de remover**, confirmar por busca que nenhum outro código importa `valcinza.ts`, `Sigil` ou `JourneyScreen` (hoje só o Início e o roteador).
2. **Remover:**
   - `src/domain/lore/`, `src/features/journey/`, `Sigil.tsx` e `.css`, `IconJourney`;
   - a rota e a aba `jornada`, a linha "Missões" e o herói do Início.
3. **Endereço antigo:** `#/jornada` passa a levar ao Início (não a "Página não encontrada"), para atalhos e marcadores antigos.
4. **Textos:**
   - descrição do app no `index.html` e no manifest: "Acompanhamento pessoal de treino, alimentação e rotina.";
   - comentários sobre XP no código de Treino.
5. **Testes:** os que verificam sigilo, "Missões" e a aba Jornada são substituídos por testes do painel novo e pela verificação de que `#/jornada` leva ao Início e de que nenhum texto de RPG aparece no app.
6. **Documentação:** o PROGRESS registra a decisão. O escopo da Fase 2 recebe uma nota de que as regras de XP e a etapa E deixaram de valer, sem apagar o histórico.

Nenhum dado é apagado: não existe dado de RPG gravado.

## 7. Dados

| Mudança | Como | Efeito nos dados existentes |
| --- | --- | --- |
| Rotina: `routineTasks` (nome, dias da semana, ordem, pausada, datas) e `routineChecks` (dia lógico + tarefa, horário de conclusão; desmarcar apaga o registro) | Migração **v6**, que só cria stores | Nenhum |
| Meta semanal de treinos | Campo `weeklyGoal` (1 a 7 ou vazio) nas preferências do Treino | A v6 acrescenta `weeklyGoal: null` ao registro de preferências, se existir; nada mais é tocado |
| Backup | Novas stores com validadores e referências (marcação de tarefa inexistente é recusada); backups das versões 1–5 continuam importáveis | — |
| Registro de treino | Usa a store `trainingSessions` que já existe (Etapa A) | — |

Tudo calculado na leitura:

- treinos da semana: sessões concluídas na semana lógica;
- refeições: status das refeições do dia;
- tarefas: marcações do dia.

Nenhum total fica guardado à parte, então editar ou excluir um registro atualiza o painel sozinho.

**Garantias:**

- migração dentro da transação (erro desfaz tudo);
- teste que grava dados reais de todas as áreas num banco v5, migra para v6 e compara registro a registro;
- backup de ida e volta com todas as stores.

## 8. Testes

| Tipo | O que cobre |
| --- | --- |
| Unitários | Contraste dos tokens (lidos de `tokens.css`: texto ≥ 4,5:1, controles ≥ 3:1); treinos da semana pela semana lógica e pela meta (inclusive acima dela); progresso das refeições (status, "ignorada" fora); tarefas do dia por dia da semana, marcar e desmarcar; validadores e conversão de backup v5 → v6 |
| Integração no Chrome | Migração v5 → v6 com dados reais de Alimentação, Treino e Ajustes; repositório da Rotina; backup completo |
| Fluxos (E2E) por etapa | Rotina (criar, marcar, desmarcar, editar, pausar, progresso); Treino (consultar a ficha, editar no lugar, adicionar pela biblioteca, editor curto, treinar e concluir); Início (números vindos de registros reais em cada cartão, estados vazios); Alimentação (marcar refeição com um toque, adicionar alimento sem trocar de folha, quantidades e totais); RPG ausente e `#/jornada` levando ao Início |
| Regressão | Todas as suítes atuais (Alimentação, backup, PWA, navegação, erros) |
| Layout | Auditoria em 360, 390, 430, 768 e 1280 px em todas as telas e folhas principais: sem rolagem horizontal, alvos ≥ 48 px nos controles principais, texto ≥ 13 px |
| Movimento | Com "reduzir movimento", nenhuma animação de deslocamento; anel e barras já no valor |
| Desempenho | Orçamento conferido no build: código principal até 150 KB (gzip), CSS até 12 KB; animações só com `transform` e `opacity` |
| Visual | Capturas de cada tela por etapa, enviadas para sua avaliação, e a prévia atualizada |

Continua dependendo de um Android real: fluidez das animações num aparelho intermediário, teclado decimal, toque com uma mão, tela acesa no treino e o app instalado offline.

## 9. Etapas de implementação

Cada etapa segue o mesmo rito: objetivo, arquivos, critérios e riscos; sua autorização; implementação; testes; relatório; PROGRESS; prévia atualizada.

| Etapa | Conteúdo | Depende de |
| --- | --- | --- |
| **R0. Fundação visual e fim do RPG** | Tokens novos (cores, raios, movimento), Fira Sans como fonte única, componentes base restilizados e os novos (`Card`, `ProgressRing`, `ProgressBar`, `CheckRow`, `DayDots`, `Pill`), barra de 4 abas com a cor da área, transição entre abas, remoção do RPG, Início provisório sem RPG (resumo atual restilizado) | — |
| **R1. Rotina** | Migração v6 (stores da Rotina e meta semanal), repositório, backup, tela de checklist | R0 |
| **R2. Treino** | Nova apresentação das fichas (consulta com dias em pílulas, edição no lugar, editor curto), biblioteca com adição rápida, registro do treino (D1), meta semanal nos Ajustes | R0, R1 (migração) |
| **R3. Início** | Painel com os três cartões a partir dos registros reais, estados vazios, desktop em duas colunas | R1, R2 |
| **R4. Alimentação** | Marcar refeição com um toque, editor da refeição com quantidades no lugar, adicionar alimento numa folha só, apresentação das dietas | R0 |
| **R5. Acabamento** | Revisão de animações e estados vazios, acessibilidade, orçamento de tamanho, capturas finais, documentação | Todas |

R4 depende só da R0. Se preferir, ela pode vir antes da R2 ou da R3.

**Arquivos mais prováveis de mudar:**

- `src/ui/styles/tokens.css` e os CSS dos componentes, `src/ui/components/*` (novos e restilizados), `src/app/AppShell.tsx`, `router.ts`;
- `src/features/home/*` (reescrito), `src/features/routine/*` (novo módulo), `src/features/training/*` (telas), `src/features/nutrition/*` (só telas: `day/`, `diets/`, `foods/FoodPickerSheet`, `shared/ItemsEditor`, `shared/AmountPanel`);
- `src/data/db/*` (v6), `src/data/backup/*`, `src/data/repositories/routineRepository.ts` (novo), `src/domain/routine/*` (novo);
- `index.html`, `manifest.webmanifest`, os testes.

## 10. Riscos

| # | Risco | Mitigação |
| --- | --- | --- |
| V1 | A reformulação visual quebrar telas que funcionam | Tokens semânticos (troca de valores, não de telas), etapas pequenas, suíte completa e auditoria de layout a cada etapa |
| V2 | Animações travando no Android | Só `transform` e `opacity`, nada animado por JavaScript, poucos elementos em movimento; validação num aparelho real |
| V3 | Excesso de cor | Cor só em indicadores, ícones ativos e ações principais; texto e superfícies neutros |
| V4 | Painel ficar sem graça para quem não registrou nada | Estados vazios com texto claro e uma ação; nada de valores de exemplo |
| V5 | Perder funções da Etapa B na simplificação | Tabela de mantidos (4.2) e testes que cobrem cada função |
| V6 | Rosa × vermelho de erro | Erro com ícone e texto, tom alaranjado |
| V7 | Tamanho do app | Orçamento no build; a Cardo sai (cerca de 68 KB a menos em fontes) |
| V8 | Migração v6 | Só cria stores e acrescenta um campo; teste com dados reais de todas as áreas |
| V9 | Biblioteca de exercícios ainda vazia | A experiência funciona com exercícios seus; a curadoria entra quando o `exercises.json` chegar |

## 11. Decisões para você

| # | Pergunta | Recomendação |
| --- | --- | --- |
| D1 | Como registrar um treino feito (necessário para o anel) | Tela "Treinar" simples, com as séries marcadas uma a uma e carga e repetições preenchidas, mais o atalho "Marcar como feito" |
| D2 | Meta semanal | Você define (1 a 7) nos Ajustes do Treino; sugerimos o número de dias da ficha ativa que têm dia da semana marcado |
| D3 | Tarefas da Rotina | Repetem todos os dias por padrão, com dias da semana opcionais; sem tarefas avulsas de um dia só nesta versão |
| D4 | Progresso das refeições | Refeições "consumidas" sobre as refeições do dia, sem contar as "ignoradas" |
| D5 | Fonte | Só a Fira Sans (a Cardo sai); outra fonte de título só com o arquivo anexado |
| D6 | Fase 2 | Etapas C e E substituídas por este plano (C simplificada dentro da R2; E sem XP). A D (histórico e gráficos de evolução) fica para depois da reformulação |
| D7 | Identidade | Confirmar que rosa, verde e roxo sobre preto não repetem as cores do Tenaz nem da Nutriva |
| D8 | Ordem | R0 → R1 → R2 → R3 → R4 → R5, ou a Alimentação (R4) mais cedo |
