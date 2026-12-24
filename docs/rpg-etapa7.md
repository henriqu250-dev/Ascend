# RPG, Etapa 7: integração com a rotina (24/12/2026)

Ramo local `jogo/integracao-rotina`, a partir de `jogo/progressao` (`4e33793`). Sem push, deploy nem mudança na `main`. Plano aprovado por Henrique em 24/12/2026, em seis fases, um commit por fase. Nenhuma mecânica nova: os cálculos de XP, moedas, nível, vida, atributos, chefes, missões e dia perfeito são os mesmos.

## O problema

O XP sempre saiu do histórico e nunca se perdeu, mas a luta só acontecia para quem já tinha sido visto de pé. Um hábito marcado antes de abrir o Jogo dava XP e nenhuma luta. Semanais, mensais, deveres pontuais e treinos de outros dias davam XP e nunca viravam luta.

## Regras aprovadas

1. O que foi concluído antes de abrir o Jogo luta na primeira visita do dia.
2. As lutas que faltavam de dias passados são encerradas, sem aparecer. O XP delas fica.
3. Semanais, mensais, deveres pontuais e treinos de outros dias lutam quando são concluídos, sem contar no placar nem no dia perfeito.
4. Treino além da meta, treino sem ficha ativa e refeição extra continuam sem recompensa e sem luta.
5. Cada atividade que rende tem um evento registrado: identificador único, categoria, data, horário, origem e estado. Os eventos vão no backup.

## O evento (`src/domain/game/eventos.ts`, store `gameEvents`, banco v14)

| Campo | O que é |
| --- | --- |
| `id` | A chave da recompensa, a mesma do histórico (`rotina:…`, `treino:…`, `refeicao:…`, `missao:…`). Uma por recompensa, por construção. |
| `category` / `origin` | hábito, refeição, treino, missão / rotina, alimentação, treino, vila |
| `name`, `dayKey`, `at` | nome no momento, dia do jogo (vira às 04:00) e hora do gesto |
| `state` | `pendente` (falta lutar), `apresentado`, `encerrado` (o dia passou), `desfeito` (foi desmarcada) |
| `shownAt`, `updatedAt` | quando a luta foi mostrada; última mudança |

- **O evento não guarda XP nem moedas e não é a origem deles.** O cálculo não lê os eventos. Apagar a store inteira não muda o progresso, e ela se refaz do histórico.
- **Conferir** (`sync`): a cada leitura do jogo (ao abrir o app, na virada, ao importar e exportar, no Jogo) o registro é comparado ao histórico numa transação só. Repetir não grava nada. Duas abas juntas dão um evento de cada.
- **Apresentar** (`present`): só passa de `pendente` para `apresentado`, uma vez.
- **Ordem:** o golpe começa, guarda-se o encontro (`game-encounter`) e depois o evento. Se o app fechar entre os dois, a leitura seguinte vê que a luta já foi mostrada e conclui. Se fechar entre a chegada e o golpe, a volta mostra só o golpe.
- **Sem conseguir gravar** (sem espaço, por exemplo), o jogo abre com o mesmo progresso e sem lutas a mais; a próxima vez tenta de novo.

## A luta

- Ordem da visita: cobrança, chefe, chegada de quem já foi feita, golpes, derrota do chefe, entrada das pendentes.
- Até seis inimigos em campo; três no dia de chefe. Passando disso, vêm em grupos. Por visita, três golpes um a um e o resto cai junto, como já era.
- Enquanto há luta por mostrar, as pendentes que não cabem esperam no "+N à espera" e entram depois.
- Força pela categoria, como já era: hábito pequeno, refeição comum, treino forte com golpe especial.
- Pular encerra todas as lutas devidas. Reduzir movimento registra tudo sem mostrar.
- Sair da luta no meio (Casa, outra aba, celular bloqueado, a loja por cima) a deixa parada; na volta, ela segue de onde estava.
- Desmarcada e marcada de novo: a que não é da onda não luta outra vez. A da onda volta a ficar de pé e pode ser derrubada de novo, regra que já existia. O XP é sempre um só.

## Backup

- Backups das versões 1 a 13 continuam entrando; o registro de eventos se refaz do histórico.
- **Um backup feito a partir desta etapa (versão 14) não abre em versões anteriores do ASCEND.** Elas avisam que o arquivo é de uma versão mais nova e não gravam nada. O mesmo vale para o banco: depois de abrir esta versão, voltar para uma anterior no mesmo navegador não funciona.
- Exportar confere o registro antes, para o arquivo levar tudo.

## Teste antigo e a regra nova

O teste "derrota só de tarefa que já foi vista de pé; nunca vista não derrota" continua valendo como está: sem evento pendente, a regra é essa. A regra nova tem testes próprios. Nenhum teste antigo foi enfraquecido; mudaram só o número da versão do banco e as listas de stores.

## Limites conhecidos

- Uma atividade que não rende (o período já tinha sido recompensado) não tem evento. Se nunca foi vista de pé, não luta.
- Treino iniciado antes das 04:00 e terminado depois conta no dia em que começou: o XP entra lá e a luta é encerrada.
- O lugar da luta não mudou: a Masmorra aparece só em dia de treino pedido pela ficha.
- O horário de uma tarefa excluída ou refeita pode ser o da última conferência, quando a marcação original não existe mais.
- Se o app for aberto pela primeira vez nesta versão no meio do dia, semanais e deveres já feitos hoje lutam uma vez.

## Validação

- `npm test` sobre uma cópia limpa do ramo: 838 de unidade e 300 no navegador, nenhum reprovado.
- Vistas no navegador: lutas de atividades feitas antes de abrir (uma, nove e em dia de chefe com três lugares, com e sem equipamento), chefe derrotado antes de abrir e as nove telas nos três cenários.
- Dados de `4e33793`, `57bb7b4`, `00e3c2e`, `adb655b` e `d2cafb8` abrem iguais (nível, XP, vida, moedas, placar, compras). O backup desta versão é recusado com aviso nas cinco.
- Um ano de uso (3.660 eventos), com o processador quatro vezes mais lento: a primeira abertura leva uns 2 s a mais, uma vez só. As seguintes variaram de 4,3 a 5,3 s, contra 3,4 a 4,4 s antes.

- Duas rodadas da suíte reprovaram testes da interface (P9 em uma; um teste do Jogo e quatro que dependem dele em outra). Causa: ao fechar, a folha de editar devolve a entrada dela no histórico, e o teste navegava no mesmo instante. A corrida já existia em `4e33793` (forçada, 8 de 8 nas duas versões; o tempo de volta é o mesmo, 3 e 4 ms). Nada desta etapa toca nesse código. Os testes agora esperam a folha terminar (`sheetSettled`), como outros já faziam; o que eles conferem não mudou.

## Integração e revisão independente (24/12/2026)

Integrada em `jogo/progressao` no merge `5697001`. Um revisor que não participou da implementação leu o resultado. Não achou caminho que perca ou duplique XP ou moedas.

Corrigido depois do merge, com teste que falhava antes:

- **I1, importante:** sair no meio da luta e voltar fazia o grupo inteiro acontecer num quadro só, contado como mostrado. O relógio da luta não parava fora da tela. O defeito já existia antes da Etapa 7, com filas curtas; com as novas, aparecia mais. Agora o tempo da luta anda no máximo 250 ms por quadro.
- **M1:** um hábito da onda desmarcado e marcado de novo, sem fechar o app, sumia sem lutar até o app ser reaberto. Também já existia.
- **M2:** a mesma causa podia prender uma luta depois de restaurar um backup do mesmo dia.
- **M3:** um único evento estragado no banco faria o backup exportado ser recusado na restauração. Agora ele fica de fora do arquivo.
- **N1, importante, da própria Etapa 7:** marcar um hábito durante a apresentação, antes de o inimigo dele entrar, e desmarcar mais tarde deixava a apresentação sem fim até a virada do dia, sem a Vila nem o mercador, mesmo reabrindo o app. O registro que já tiver ficado assim se conserta sozinho.
- **N2:** desmarcar com o golpe no ar deixava o inimigo invisível. Já existia antes.
- **P1:** a correção do N2 deixava o inimigo desmarcado ocupando um lugar, e "Pular" ainda o derrubava. Achado na terceira passada.
- **P2:** pular logo depois do impacto deixava o derrotado de pé até a próxima atualização. Já existia antes.

O revisor fez três passadas: a primeira no merge, as outras nas correções. N1 e N2 vieram da segunda; P1 e P2, da terceira, que ele encerrou com parecer favorável à publicação. Um teste novo sorteia sequências de marcar, desmarcar, sair, voltar e pular, com quadros normais e lentos (600 a cada suíte; 12.000 nesta validação), e confere que a apresentação acaba, que toda pendente aparece, que toda feita luta e que nenhuma luta sobra.

Pendente, sem efeito em XP ou moedas:

- **M4:** um evento estragado sem dia e sem estado impede o registro daquela atividade. O app nunca grava um assim; exige dano real no banco.
- **M5:** uma tarefa com nome vazio num dia gravado desligaria, sem aviso, as lutas que dependem do registro (feitas antes de abrir, semanais, mensais, deveres e treinos de outros dias). Não há como criar uma pela tela.
- **M6:** com o app aberto em duas janelas, uma luta mostrada numa pode se repetir na outra.
- **M7:** a abertura do app espera a conferência dos eventos. Pesa só com muito histórico em aparelho lento (números em "Validação").
- **M8:** com o campo cheio de pendentes, um deles pode sair e voltar sem a entrada animada enquanto uma luta nova acontece.
- **P3:** se o app sair de cena com o chefe caindo e uma tarefa for desmarcada, o chefe pode faltar em campo até a próxima atualização. Já existia antes; apareceu só em sorteios (20 em 48.000 sequências).
- **Testes:** falta um caso direto de chefe com missão aceita e lutas a mais; `sheetSettled` desiste em silêncio depois de 2 s.

## Testes

`tests/unit/eventos.test.ts` (cálculo), `eventos-banco.test.ts` (banco e backup), `eventos-jogo.test.ts` (código real das telas), `eventos-encontro.test.ts` (ordem das lutas), `tests/e2e/game-eventos.test.ts` (app no navegador) e a migração v13 → v14 em `game-data.test.ts`. O modelo de referência da progressão (`game-modelo.test.ts`) passou a conferir também, a cada passo sorteado, que há exatamente um evento por XP ganho e que nenhuma luta apresentada volta a ser devida.
