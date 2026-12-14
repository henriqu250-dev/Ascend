# Treino: aviso do dia e recordes (PR) — desenho e plano

Aprovado em 14/12/2026 (opção B: aviso dentro do app + lembrete na agenda do celular; o resto como proposto).

## O que ele quer

1. No dia de treino, a partir das 14:00, um aviso com um **anel rosa** dos treinos da semana e o **treino do dia** para
   começar.
2. Quando bater um recorde de **carga ou repetições**, a mensagem "Bateu PR em <exercício>".
3. Na aba Treino, rolando para baixo, a lista dos PRs: quantos, quando e em qual exercício.

## Limite e decisão

Notificação de verdade com o app fechado exige um servidor de notificações (internet); o ASCEND é offline e sem chamadas
externas. Então: **aviso dentro do app** (com o anel) + **lembrete na agenda do celular** (arquivo .ics com os dias de
treino da ficha ativa no horário do aviso; notificação comum do calendário, sem o gráfico).

## Aviso do treino

- Aparece por cima de qualquer tela (menos o treino em andamento) quando: aviso ligado, ficha ativa com treino
  planejado para hoje (dias da semana da ficha), nenhum treino feito hoje nem em andamento, já passou do horário e não
  foi dispensado hoje.
- Anel rosa: treinos concluídos na semana ÷ treinos da ficha planejados na semana (ex.: 2 de 5). Acima da meta, o anel
  fica cheio e o número mostra o que foi feito.
- "Começar treino" inicia o treino do dia (com mais de um no dia, abre a Semana). "Agora não" esconde até o dia seguinte.
- Ajustes → Treino → "Aviso do treino": ligar/desligar, horário (padrão 14:00) e "Adicionar à agenda do celular"
  (baixa `ascend-treinos.ics`, um evento semanal por dia da ficha, com alerta na hora).
- Banco v8 (aditivo): preferências do treino ganham `reminder: { enabled, time, dismissedDay }`.

## Recordes (PR)

Calculados do histórico (nada novo gravado; PRs de treinos antigos aparecem). Contam só séries concluídas, registradas e
sem aquecimento. A primeira vez num exercício não é PR (não há com o que comparar).

- **Carga**: maior carga já registrada no exercício (com repetições). Ex.: 82,5 kg (antes 80 kg).
- **Repetições**: mais repetições do que nunca com a **mesma carga** (a maior carga em que isso aconteceu no treino);
  sem carga, mais repetições do que nunca. Ex.: 80 kg × 10 (antes 8).
- **Tempo** (exercícios por tempo): mais segundos do que nunca.
- Durante o treino, ao concluir a série que bate o recorde: aviso "Bateu PR em <exercício>: …" (uma vez por exercício e
  tipo no treino). No fim do treino, "Recordes deste treino".
- Treino → Semana, no fim: **Recordes** — total e lista (data, exercício, o que bateu), dos mais recentes primeiro.
- Sem pontos, medalhas nem comemoração exagerada: só a informação, no rosa do Treino.

## Plano

1. Banco v8 e preferências (validador, padrão, migração, testes de versão).
2. Domínio: `prs.ts` (recordes), `reminder.ts` (quando avisar, contagem da semana), `calendar.ts` (.ics). Testes de unidade.
3. Telas: anel, aviso no app, Ajustes do aviso, aviso de PR no treino, recordes no fim do treino e na Semana.
4. Testes no Chrome (aviso às 14:00 com o anel, Agora não, agenda, PR ao concluir a série, lista na Semana), suíte
   completa, prévia, PROGRESS.md.

## Casos a cobrir

- Treino feito hoje, treino em andamento ou dia sem treino na ficha: nenhum aviso.
- Ficha sem dias da semana: sem aviso e sem lembrete (a agenda avisa que não há dias).
- Mesmo exercício duas vezes no treino: conta como um só.
- Unilateral: cada lado conta como entrada.
- Recarregar no meio do treino não repete o aviso de PR já mostrado.
