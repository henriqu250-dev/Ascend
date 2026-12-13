# Rotina (R1a + R1b) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rotina com hábitos, deveres e lembretes em Diário, Semanal e Mensal, com o check que carrega e vira check.

**Architecture:** Domínio puro em `src/domain/routine/` (tipos, períodos, visibilidade, ordem, progresso, rótulos, validação); dados em duas stores novas (migração v6, aditiva) com repositório próprio; estado em memória como no Treino; tela, folha e botão de check em `src/features/routine/`. A animação é a variante A do escopo, com Web Animations API, sem biblioteca.

**Tech Stack:** React 19 + TypeScript, IndexedDB, Bun (build), `node --test` + Playwright (Chrome).

**Spec:** [`docs/rotina-escopo.md`](rotina-escopo.md)

## Global Constraints

- Sem dependências novas, sem CDN, sem chamada externa; CSP intacta; offline.
- Dados só em IndexedDB; migração v6 só cria stores (nada da Alimentação e do Treino é lido ou mudado).
- Virada do dia às 04:00 (`logicalDayKey`); semana pelo `weekStartsOn` dos Ajustes; mês vira no dia 1 às 04:00.
- Roxo `--area` da Rotina só nos detalhes; Fira Sans; textos em pt-BR, frases curtas.
- Check A: 0,9 s; tocar durante cancela; tocar feito desfaz; vibração curta ao concluir; "reduzir movimento" = sem animação nem vibração.
- Não alterar Alimentação e Treino; o Início só muda no cartão da Rotina.

## Review Focus

1. **Virada no meio do uso (03:59 → 04:00, domingo → segunda, dia 31 → dia 1):** a lista do novo período começa vazia e o check antigo continua gravado no período dele. Teste em `routine-domain` com `periodKeyOf` nas três fronteiras e com início da semana no domingo.
2. **Item editado depois de marcado** (de 3× para 1×, de semanal para mensal): nada quebra; com contagem ≥ vezes, conta como feito; ao trocar o período, começa sem marca. Teste em `routine-domain`.
3. **Tocar duas vezes muito rápido / tocar durante o carregamento:** o estado gravado volta ao de antes e a tela não fica presa no meio da animação. Teste e2e com dois cliques em sequência.
4. **Backup antigo (v5) e backup com check de item inexistente:** v5 importa com a Rotina vazia; o check órfão é recusado com mensagem clara. Testes em `backup-routine`.
5. **Dever de uma vez só no passado:** continua na lista até ser feito, com "desde"; depois de feito some no período seguinte. Teste em `routine-domain`.

---

### Task 1: Domínio da Rotina

**Files:**
- Create: `src/domain/routine/types.ts`, `src/domain/routine/routine.ts`
- Test: `tests/unit/routine-domain.test.ts`

**Interfaces (produces):**
- `type RoutineKind = "habito" | "dever" | "lembrete"`, `type RoutinePeriod = "dia" | "semana" | "mes"`.
- `interface RoutineItem { id; name; kind; period; times: number; weekdays: number[] | null; dueWeekday: number | null; dueMonthDay: number | null /* 1–28, ou 0 = último dia */; time: TimeOfDay | null; onceDate: DayKey | null; order: number; paused: boolean; createdAt: string; updatedAt: string }`.
- `interface RoutineCheck { id: string /* itemId|periodKey */; itemId; periodKey: string; count: number; lastDay: DayKey; lastAt: string }`.
- `periodKeyOf(period, today: DayKey, weekStartsOn: WeekStart): string`:
  - `dia` → o DayKey;
  - `semana` → `"S" + weekStartKey`;
  - `mes` → `"M" + YYYY-MM`.
- `checkKeyFor(item, today, weekStartsOn): string`: `"U"` para dever de uma vez só; senão `periodKeyOf`.
- `rowsFor(period, items, checks, ctx: { today: DayKey; weekStartsOn: WeekStart; minutes: number }): RoutineRow[]`, com `RoutineRow { item; count; done: boolean; near: boolean; overdueSince: DayKey | null; meta: string }`. Ordena por `order` e sobe os `near`.
- `progressOf(rows): { done: number; total: number }`.
- `metaLabel(item, today): string`. Rótulos exatos:
  - "Hábito", "Hábito · 3× na semana", "Hábito · 2× no mês", "Hábito · 8× por dia";
  - "Dever · até sábado", "Dever · até dia 10", "Dever · até o último dia";
  - "Dever · 20/12", "Dever · desde 10/12";
  - "Lembrete · 08:00", "Lembrete · domingo, 19:00", "Lembrete · dia 1, 20:00";
  - nos dias escolhidos do diário: "Hábito · seg, qua, sex".
- `validateItemInput(input: unknown): ValidationResult<RoutineItemInput>`. Mensagens:
  - "Dê um nome." / "Use até 60 caracteres.";
  - "Escolha o horário do lembrete.";
  - "Escolha o dia do lembrete.";
  - "Escolha a data.";
  - vezes de 1 a 20 (só no hábito).
- `itemFromInput(input, { id, order, now }): RoutineItem` e `applyItemInput(item, input, now): RoutineItem`.
- `nextCheck(check | null, item, key, count, today, now): RoutineCheck | null`: `count <= 0` → null; o resultado é limitado a `item.times`.
- `isRoutineItemRecord`, `isRoutineCheckRecord`.
- `homeSummary(rows): { done; total; pending: string[] /* até 3, near primeiro */ }`.

- [ ] Testes, cada um com valores exatos:
  - periodKeyOf nas três viradas, com início da semana na segunda e no domingo;
  - visibilidade:
    - dias da semana no diário;
    - pausado fora;
    - uma vez só: futuro escondido, passado pendente com "desde", feito some no período seguinte;
  - "X vezes" feito só ao chegar em X; ordem estável ao marcar;
  - lembrete sobe a partir de 60 min antes, só no dia dele;
  - rótulos exatos acima;
  - validação com as mensagens exatas;
  - editar 3×→1× com contagem 2 = feito; trocar o período = sem marca.
- [ ] Rodar `node --test tests/unit/routine-domain.test.ts` (falha), implementar, rodar (passa).

### Task 2: Banco, repositório e backup

**Files:**
- Modify:
  - `src/data/db/schema.ts`: `routineItems` e `routineChecks` em `STORES` e no fim de `BACKUP_STORES`;
  - `src/data/db/migrations.ts`: v6 cria `routineItems` (`keyPath: "id"`) e `routineChecks` (`keyPath: "id"`, índices `by_period` em `periodKey` e `by_item` em `itemId`); `upgradeBackupData` igual;
  - `src/data/backup/validators.ts`: validadores com ids únicos; `crossCheck` acusa "há marcações de um item da Rotina que não está no backup";
  - `src/app/services.ts`, `src/app/boot.ts`.
- Create: `src/data/repositories/routineRepository.ts`
- Test:
  - `tests/unit/backup-routine.test.ts`;
  - `tests/e2e/routine-data.test.ts`, pelo harness: migração v5 → v6 com dados reais, CRUD e backup;
  - ajustar `LATEST_VERSION` 5 → 6 em `data-pure` e `nutrition-catalog`, e o `schemaVersion` esperado em `backup.test.ts`.

**Interfaces (produces):** `RoutineRepository`:
- `loadAll(keys: string[]): Promise<{ items: RoutineItem[]; checks: RoutineCheck[] }>`: só os checks dessas chaves;
- `saveItem(item)`;
- `saveItems(items)`: para reordenar;
- `deleteItem(id)`: apaga as marcações dele;
- `setCheck(id: string, next: RoutineCheck | null)`: null apaga.

- [ ] Testes:
  - unitários: backup v6 válido; v5 sem a Rotina; check órfão recusado; ids repetidos recusados;
  - e2e: o banco v5 sobe para v6 sem tocar no resto; excluir o item leva as marcações.
- [ ] Implementar e rodar os testes das duas pastas.

### Task 3: Estado da Rotina

**Files:**
- Create: `src/features/routine/state.ts`

**Interfaces (produces):**
- `routineStore`;
- `loadRoutine(repo, today, weekStartsOn)`;
- `useRoutine()`;
- ações:
  - `createItem(services, input)` e `updateItem(services, item, input)`;
  - `setPaused(services, item, paused)` e `deleteItem(services, id)`;
  - `moveItem(services, period, id, dir: -1 | 1)`;
  - `setCount(services, item, count)`: grava na hora e devolve o check;
- recarrega as marcações quando a chave do dia, da semana ou do mês muda (no `useNow`).

- [ ] Coberto pelos e2e da Task 5.

### Task 4: Botão de check

**Files:**
- Create: `src/features/routine/CheckButton.tsx`, `src/features/routine/Routine.css`

**Interfaces (produces):**
`<CheckButton name: string; times: number; count: number; onChange(next: number): void />`.

- Visual e tempos: os do escopo (variante A, 0,9 s; anel dividido em partes quando há mais de uma vez).
- Toque:
  - num item feito, chama `onChange(0)` com a animação ao contrário (0,26 s);
  - num item não feito, chama `onChange(count + 1)`;
  - durante a animação, cancela e chama `onChange(anterior)`.
- Segurar 0,5 s com contagem > 0 chama `onChange(count - 1)`.
- `aria-pressed` quando feito; `aria-label` "Marcar {nome}" ou "Desmarcar {nome}", com " (2 de 3)" quando há vezes.
- `data-state`: "vazio", "parcial", "feito" ou "animando".
- Vibração de 14 ms ao concluir; nada disso com "reduzir movimento".

- [ ] Coberto pelos e2e da Task 5 (estado e cancelamento) e pela conferência visual.

### Task 5: Tela da Rotina, folha, menu e Início

**Files:**
- Modify:
  - `src/features/routine/RoutineScreen.tsx`;
  - `src/features/home/HomeScreen.tsx`: só o cartão da Rotina.
- Create: `src/features/routine/ItemSheet.tsx`, `src/features/routine/RoutineMenu.tsx`
- Test:
  - `tests/e2e/routine.test.ts`;
  - ajustar `tests/e2e/app.test.ts` onde ele espera "Nenhuma tarefa para hoje" ou "Em construção".

**Itens:**
- Abas Diário, Semanal e Mensal (`SegmentedControl`).
- Anel com "X de Y" e "feitos hoje", "na semana" ou "no mês". Quando tudo está feito: "Tudo feito hoje", "nesta semana" ou "neste mês", e o brilho uma vez.
- A lista, e "+ Novo hábito, dever ou lembrete".
- A folha com campos por tipo.
- O "⋯" com "Reordenar" e "Pausados".
- Estado vazio por aba.
- **Cartão do Início:**
  - "X de Y" e barra;
  - "Faltam: …";
  - sem itens: "Crie sua primeira tarefa".

- [ ] Testes e2e:
  - criar hábito, dever (com prazo e de uma vez só) e lembrete;
  - marcar (o progresso muda), cancelar no meio e desfazer;
  - 3× com parcial e segurar para tirar uma;
  - abas semanal e mensal;
  - editar, pausar e retomar, reordenar e excluir;
  - recarregar mantém;
  - o cartão do Início;
  - "reduzir movimento" marca sem animação;
  - nenhum erro de JavaScript;
  - layout sem sobreposição (`auditLayout`).
- [ ] Implementar; rodar `npm test` completo.

### Task 6: Fechamento

- [ ] Atualizar PROGRESS.md (relatório e estado), `docs/reformulacao.md` (nota de que a Rotina segue o escopo novo) e a prévia do app.
- [ ] Sem commit sem autorização.
