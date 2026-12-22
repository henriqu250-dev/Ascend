# RPG, Etapa 1.1: correções da progressão (22/12/2026)

Corrige L1, L2, L3 e L5 da auditoria do commit `b5c71ab`. Curvas de XP, bônus do dia perfeito e regra da queda não mudaram.

## Regras

**Conclusão (L1).** Uma tarefa rende no dia em que fica feita. Se ela fica feita porque as vezes diminuíram, rende no dia da edição, desde que o período ainda esteja aberto. Aumentar as vezes depois não tira o XP.

**Identidade (L2).** Cada item tem uma `activity`, que não muda com nome, período ou vezes. Um XP cobre o período inteiro em que foi dado (dia, semana ou mês), e a mesma atividade não rende de novo nesse trecho, em nenhum outro período. No trecho coberto ela também não perde XP.
- **Excluída e criada de novo:** o app pergunta "É a mesma atividade?" quando o nome é o de uma tarefa excluída (sem contar maiúsculas, acentos e espaços; vale também um nome antigo dela). Sem resposta, nada é gravado. A mesma volta como estava, com as marcações do período; a nova começa do zero, com XP próprio.
- **Renomear não troca a identidade.** Só pergunta se a tarefa nasceu depois da exclusão e nunca foi marcada: duas tarefas que existiram ao mesmo tempo são diferentes.
- **O nome não é o identificador:** ele só religa com uma tarefa que não existe mais. Duas tarefas vivas com o mesmo nome são duas atividades.

**Histórico (L3).** Cada dia mostra Conquistado, Incompletude, Queda e Saldo.

**Dia aberto (L5).**
- O que foi concluído hoje guarda o XP e o atributo do momento da conclusão, mesmo que a tarefa seja editada, pausada ou excluída. Desmarcar devolve o XP; concluir de novo vale com a configuração nova.
- Uma tarefa diária que já existia antes de hoje faz parte do dia. Excluir, pausar, tirar do dia ou pedir menos vezes sem ela estar feita não tira XP nem vida, mas o dia deixa de poder ser perfeito.
- Desfazer a edição devolve a chance. Uma tarefa criada hoje pode sair hoje sem deixar rastro.
- A partir do dia seguinte, a Rotina nova vale por inteiro.

## Dados

- Banco v12: store `gameJournal` (no backup) e o campo `activity` em cada item (o próprio id para os que já existiam).
- `gameJournal` guarda um registro por dia aberto, que dura 30 dias (enquanto o relógio ainda pode voltar e reabrir o dia), e um por atividade excluída ou renomeada.
- A marcação de um período de onde a tarefa saiu guarda quantas vezes eram pedidas (`asked`).
- O dia fechado pode ter `withdrawn`: as tarefas tiradas ou facilitadas nele.
- Código: `src/domain/game/journal.ts`, `ledger.ts`, `src/features/game/load.ts` (`keepBeforeChange`) e `src/features/routine/state.ts`.

## Limitações

- Recriar com um nome diferente, ou responder "é uma nova", é outra tarefa e rende: quem decide é o usuário.
- Com o relógio adiantado, o que for marcado num dia que ainda não chegou só conta quando esse dia chegar.
- Tarefas excluídas antes desta versão não são reconhecidas ao serem criadas de novo.
- Trocar de mensal para diária depois de já ter rendido deixa a tarefa sem XP até o mês virar.
- A proteção do dia perfeito vale para a Rotina. Trocar a dieta ou a ficha no meio do dia ainda muda as refeições e o treino pendentes de hoje.
- Excluir uma tarefa semanal ou mensal pendente evita a perda do fim do período, como antes.
- XP repetido ganho antes desta versão fica como está.
- Um backup da v12 não abre em versões anteriores.

## Correções da auditoria (P1 a P10)

Causas, desenho e riscos: `docs/rpg-etapa1-1-correcoes.md`. Em resumo:

- O XP fica no dia do gesto que concluiu a tarefa; abrir o app ou virar o calendário não dá nada.
- Um toque na tela de antes das 04:00 vale no período em que aconteceu, com aviso.
- Mexer na Rotina não depende do Treino nem da Alimentação.
- Jogo e Casa dizem quando uma tarefa saiu do dia sem ser feita.
- Importar um backup atualiza a Rotina aberta.
- Os testes que encontraram as falhas ficam no projeto: `game-correcoes`, `game-modelo` (modelo de referência com sorteio) e `rotina-importar` nos de unidade, `game-integridade` nos do navegador.

## Correções da validação (V1 a V3)

- **V1, duas abas:** toda mudança na Rotina parte do que está no banco agora, e a gravação é recusada se outra aba mudou a tarefa no meio do caminho (aí é refeita sobre o que ela gravou). Uma tarefa excluída não volta; edições de campos diferentes ficam as duas; marcações se somam. As abas se avisam e se atualizam.
- **V2, Casa em janela baixa:** o herói usa a maior escala inteira que cabe à esquerda dos números.
- **V3, virada:** o relógio das telas acorda às 04:00 em ponto, e a data da Rotina é a mesma da lista.
