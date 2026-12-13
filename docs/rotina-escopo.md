# Rotina: escopo aprovado (13/12/2026)

Versão 1 do escopo, aprovada por você em 13/12/2026 ("Acertou em cheio o que eu queria Claude, muito bom, pode incluir!"). A página para debate está na prévia privada "Rotina: escopo do check". Este documento substitui, para a Rotina, a seção 4.4 e a decisão D3 de [`reformulacao.md`](reformulacao.md) (checklist só diário, sem horários nem lembretes).

## Intenção

Uma lista de check simples, sem inventar demais: hábitos, deveres e lembretes, divididos em Diário, Semanal e Mensal. O centro é o check. Um toque começa uma animação de carregamento que termina virando o check.

## Decisões (as 8 propostas do escopo, todas aprovadas)

1. **Check A**, o anel que enche, na velocidade padrão (0,9 s). O anel enche como uma barra de carregamento, o círculo se preenche de roxo e o check se desenha. Ao concluir, o celular dá uma vibração curta.
2. **Tocar durante o carregamento cancela; tocar num item feito desfaz**, com a animação ao contrário, rápida.
3. **Cada tipo tem uma regra própria:**
   - o hábito pode ser "X vezes" no período;
   - o dever pode ter prazo: um dia da semana no semanal, ou até um dia do mês no mensal;
   - o lembrete sempre tem horário e sobe para o topo perto da hora.
4. **Lembretes dentro do app.** O botão para mandar à agenda do celular fica para depois de um teste no seu celular. Escolha de 13/12: "Diário, Semanal e Mensal juntos", ou seja, R1a e R1b agora, sem o botão da agenda.
5. **Item de várias vezes com o anel dividido em partes.** Cada toque enche uma parte, e a última vira o check. Segurar o círculo tira uma vez marcada.
6. **Dever de uma vez só**, com data, na aba do período escolhido. Ele fica na lista até ser feito, mesmo depois do período, com "desde ..." em cinza, sem vermelho.
7. **Tudo feito no período:** o anel do topo fecha, brilha uma vez e aparece "Tudo feito hoje" ("nesta semana", "neste mês"). Sem confete.
8. **Hábito a evitar:** não há tipo novo. É um hábito normal escrito assim ("Sem refrigerante"), e o check quer dizer "consegui".

## Regras

### Quando cada item aparece

- **Diário:** todo dia, ou só nos dias da semana escolhidos.
- **Semanal:** a semana toda.
- **Mensal:** o mês todo.
- **Dever de uma vez só:**
  - aparece a partir do período da data (no Diário, no próprio dia);
  - continua visível enquanto não for feito;
  - depois de feito, fica marcado até o fim do período e some.
- **Pausados:** não aparecem nas listas nem contam no progresso.

### Quando cada lista zera

- **Diário:** às 04:00 (o que você marca até 03:59 conta no dia anterior).
- **Semanal:** no início da semana escolhido nos Ajustes, às 04:00.
- **Mensal:** no dia 1, às 04:00.

### Progresso

- É o número de itens feitos sobre os itens da aba.
- Um item de "X vezes" só conta como feito quando chega a X.

### Ordem da lista

- Segue a ordem que você escolhe, e o item não pula ao ser marcado.
- **Exceção:** um lembrete que ainda não foi feito sobe para o topo a partir de 1 h antes do horário, com o horário em roxo. Isso vale no dia do lembrete: todo dia no Diário, no dia da semana dele no Semanal e no dia do mês dele no Mensal.

### Criar, editar, pausar e reordenar

- **Criar:** "+ Novo" no fim da lista abre uma folha no período da aba aberta.
  - Só o nome é obrigatório.
  - O padrão é hábito, 1×, sem horário.
- **Os campos mudam com o tipo:**
  - hábito: quantas vezes;
  - dever: prazo, ou "uma vez" com data;
  - lembrete: horário (obrigatório), e o dia, no semanal e no mensal.
- **Horário:** opcional nos outros tipos.
- **Dias da semana:** opcionais no Diário.
- **Editar:** tocar no nome abre a mesma folha, com "Pausar" (ou "Retomar") e "Excluir", que pede confirmação.
- **Menu "⋯" do topo:** "Reordenar" (na aba aberta) e "Pausados".

## O que fica de fora

- Pontos, níveis e conquistas.
- Sequência de dias que "quebra".
- Vermelho ou punição por não fazer.
- Categorias coloridas, prioridades e projetos.
- Subtarefas e notas longas.
- IA e sugestões automáticas.
- Tela de histórico com gráficos: os registros ficam guardados.
- Notificação com o app fechado: exige servidor; o app é offline e sem conta.
- Por enquanto, o botão da agenda.

## Dados

- **Migração v6, aditiva:**
  - `routineItems`: os itens, com nome, tipo, período, vezes, dias, prazo, horário, data de uma vez só, ordem, pausado e datas.
  - `routineChecks`: um registro por item e período, com a chave do período (o dia, o início da semana, o mês, ou "uma vez"), as vezes feitas e o dia e a hora da última marcação. Desmarcar tudo apaga o registro.
- Nada da Alimentação e do Treino muda.
- Os dois entram no backup, com validação e verificação de que cada check aponta para um item que existe.

## Início

- O cartão "Rotina" mostra o progresso do Diário: "X de Y" e uma barra roxa.
- Mostra também até três pendentes pelo nome, com os lembretes próximos primeiro.
- **Sem itens:** "Crie sua primeira tarefa".

## Acessibilidade e movimento

- O check é um botão com estado ("feito" ou "X de Y") e área de toque de 48 px.
- Pelo teclado, Enter ou espaço marca; Delete tira uma vez.
- Com "reduzir movimento", o estado aparece pronto e o item não vibra.
