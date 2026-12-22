# Etapa 1.1: plano de correção de P1 a P10

Base: `e49338b`, ramo `jogo/progressao`. Origem: auditoria de 22/12/2026 (veredito REPROVADO). Autorizado em 22/12/2026, sem merge, push ou publicação.

## Causas-raiz

| Falha | Onde | Causa |
| --- | --- | --- |
| P1 | `ledger.ts`, `give` | O dia do XP é recalculado a cada leitura ("primeiro dia aberto do período ainda não coberto"). O calendário anda, o candidato muda e o XP aparece sem gesto. |
| P2 | `ledger.ts`, troca da linha do dia; `state.ts`, renomear | Renomear dava a uma tarefa pendente a identidade de outra, e o inimigo já derrubado entrava no lugar do pendente. |
| P3 | `journal.ts`, `deletedActivityNamed` | O nome sem acentos, inclusive nomes antigos, valia como identidade. |
| P4 | `state.ts`, `createItem` | A ligação era automática e silenciosa. |
| P5 | `load.ts`, `keepBeforeChange` | Para proteger um item da Rotina, lia o jogo inteiro (Treino e Alimentação). |
| P6 | `load.ts`, limpeza do diário | O diário era apagado assim que o dia fechava, mas um dia fechado pode ser reaberto se o relógio voltar. |
| P7 | `state.ts`, `setCount`; `give` | A marcação usava o período da tela, não o do toque, e o trecho coberto saía do dia do toque, não da chave. |
| P8 | `backupActions.ts`, `applyImport` | A Rotina em memória não era relida depois de importar; e o banco aceitava marcação de item inexistente. |
| P9 | `GameScreen.tsx`, `rooms.ts`, `battle.ts` | O motivo (`withdrawn`) só chegava à tela Evolução. |
| P10 | `state.ts`, `journal.ts` | A tarefa recriada nascia sem as marcações do período, e o XP continuava preso à marcação da excluída. |

## Desenho

1. **O XP fica no dia do gesto.** `give` só usa `check.lastDay`. Diminuir as vezes de uma tarefa é um gesto: a edição grava a marcação como concluída hoje, na mesma transação. O trecho coberto sai da chave do período.
2. **Identidade explícita.** O nome só serve para *sugerir*. Há candidata quando uma tarefa excluída tinha esse nome; a resposta ("é a mesma" ou "é uma nova") é obrigatória também na camada de dados: sem ela, a gravação é recusada. Renomear só pergunta se a tarefa nasceu depois da exclusão e nunca foi marcada: duas tarefas que existiram ao mesmo tempo são diferentes.
3. **"É a mesma" devolve a tarefa inteira:** identidade, marcações do período atual e o XP de hoje passam para a tarefa nova. Sem marcações órfãs e sem pendente falso.
4. **O derrubado só ocupa a linha da própria tarefa** (mesma marcação). Outra linha continua valendo por si.
5. **A Rotina se protege sozinha.** Antes de mudar um item, lê só Rotina e diário. Se o dia não puder ser fechado porque Treino ou Alimentação falhou, a parte da Rotina desse dia é guardada no diário e usada quando a leitura voltar.
6. **O diário dura o mesmo que a proteção do relógio** (30 dias), e um dia reaberto devolve ao diário o que as tarefas de agora já não contam.
7. **O toque vale no período em que aconteceu**, com aviso quando a tela estava atrasada.
8. **P8 em commit próprio**, com testes próprios.
9. **Jogo e Casa dizem o motivo** quando o dia não pode ser perfeito.

## Arquivos

`src/domain/game/{ledger,journal,days}.ts`, `src/features/game/{load.ts,GameScreen.tsx,scene/battle.ts,scene/rooms.ts}`, `src/features/routine/{state.ts,ItemSheet.tsx,Routine.css}`, `src/data/repositories/{routineRepository,gameJournalRepository}.ts`, `src/features/backup/backupActions.ts`, testes e documentação. Sem versão nova do banco: a 12 nunca foi publicada, os campos novos são opcionais e os registros já gravados continuam válidos.

## Riscos de regressão

- L1 (diminuir as vezes) passa a depender da marcação gravada na edição.
- Backups e bancos da 1.1 têm registros sem os campos novos.
- Os testes antigos que esperavam a ligação automática pelo nome (dois no diário, um na interface, e o sorteio) contradizem a regra nova. Ganham a resposta explícita; as verificações de XP continuam iguais.
- `jogo/combate` mexe em `GameScreen.tsx` e `battle.ts`: a mudança ali é mínima, para não dificultar a junção futura.

## Achados durante a correção

- **Marcação órfã impedia restaurar o backup** (consequência do P8): a exportação deixa de levar marcações de tarefas que não existem.
- **Trocar o início da semana apagava o XP semanal de hoje:** as marcações da semana contam com os dois inícios.
- **Depois do toque na tela velha (P7), a lista demorava até 30 segundos para mostrar o período novo:** agora mostra na hora.
- **Regravar a mesma contagem valia como gesto novo:** não vale mais.
- **L1 por duas edições** (mensal de 2×, com uma feita, vira diária e volta de 1×) concluía sem render, e **excluir e recriar** uma tarefa já coberta podia render de novo: a marcação guarda quantas vezes eram pedidas quando a tarefa saiu do período. Os dois últimos foram achados pelo modelo de referência.
