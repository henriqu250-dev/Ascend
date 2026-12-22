# RPG, Etapa 1 — atributos, experiência e progressão: plano técnico (21/12/2026)

Ramo `jogo/progressao`, criado da `main` (3e2479c). **Aguardando autorização. Nenhum código foi escrito.**
O trabalho em pixel art está guardado em `jogo/combate`, pausado, com nada apagado.

## 1. Decisões já tomadas pelo Henrique (21/12/2026)

- Nível geral: XP para o próximo nível = 150 + 10 × (nível atual − 1).
- Atributo: XP para o próximo nível = 50 + 10 × (nível atual − 1).
- São custos de um nível para o outro, não totais acumulados.
- O nível e o progresso atuais não são reiniciados nem reduzidos.
- Treino → Força. Alimentação → Vitalidade. Estudo → Inteligência. Leitura → Sabedoria. Organização e hábitos
  gerais → Disciplina. Atividades sociais → Social.
- No hábito, o usuário escolhe o atributo; sem escolha, vale Disciplina.
- Uma atividade dá XP a um atributo só.

| Nível | Custo do próximo (geral) | Total até aqui (geral) | Custo do próximo (atributo) | Total até aqui (atributo) |
| --- | --- | --- | --- | --- |
| 5 | 190 | 660 | 90 | 260 |
| 10 | 240 | 1.710 | 140 | 810 |
| 20 | 340 | 4.560 | 240 | 2.660 |
| 30 | 440 | 8.410 | 340 | 5.510 |

## 2. Diagnóstico

**Já existe e é aproveitado**
- `domain/game/ledger.ts` lê Rotina, Treino e Alimentação e monta o valor de cada dia.
- `domain/game/engine.ts` simula os dias e devolve nível, XP, vida, moedas e um resultado por dia (o histórico).
- `domain/game/rules.ts` já reúne os números de balanceamento.
- Banco v10 com migrações, backup com verificação e testes.
- A virada às 04:00 e o limite do treino pela meta da semana.

**Falta:** os seis atributos, o atributo no hábito, a curva nova, a tela com barras, radar e histórico.

**Problema encontrado: o passado muda quando a Rotina muda.** O jogo recalcula todos os dias com a Rotina de agora.
Exemplo reproduzido (20 dias, dois hábitos feitos todo dia e um nunca feito):

| Ação hoje | Nível |
| --- | --- |
| nada | 2 |
| pausar um hábito que era feito | 1 |
| excluir um hábito que era feito | 1 |
| excluir o hábito que nunca era feito | 23 |

Isso contraria "não reduzir a progressão" e também dá níveis de graça. Os atributos teriam o mesmo defeito: trocar o
atributo de um hábito moveria todo o XP antigo.

## 3. Solução

### 3.1 Dia fechado fica gravado
- Quando o dia vira, o valor dele (tarefas, XP, perdas e XP de atributo) é gravado uma vez, com o dia como chave.
- A partir daí o jogo lê o que foi gravado. Pausar, excluir ou editar um hábito só vale de hoje em diante.
- O dia de hoje continua calculado ao vivo: desmarcar desfaz, marcar de novo não soma duas vezes.
- A gravação roda ao abrir o app e na virada, antes de qualquer edição. Rodar de novo não muda nada.
- Exceção única: um treino feito em outro dia da mesma semana ainda cobre o treino perdido, como hoje.
- Na primeira abertura, todo o histórico é gravado como está. O nível fica exatamente o que era.
- Limite: excluir hoje um hábito pendente ainda tira ele do dia de hoje, como já acontece.

### 3.2 Curva nova sem perda
- O registro do jogo ganha `curveFrom`: o dia seguinte à primeira abertura da versão nova.
- Dias anteriores usam 150 por nível; de `curveFrom` em diante, a fórmula nova. O nível e o XP da barra passam iguais.
- Exemplo: nível 8 com 140 XP vira nível 8 com 140 XP, agora de 220.
- Níveis já ganhos, moedas, espada, armadura, bichos e chefes não mudam.

### 3.3 Atributos

| Atributo | Fonte |
| --- | --- |
| Força | treino concluído que conta para a meta da semana |
| Vitalidade | refeição do plano consumida |
| Disciplina | item da Rotina sem atributo escolhido |
| Inteligência, Sabedoria, Social | item da Rotina com esse atributo |

- Cada concessão tem: chave única, atributo, XP, dia. Chaves: `rotina:<item>|<período>`, `treino:<sessão>`,
  `refeicao:<refeição do plano>|<dia>`. A mesma chave nunca soma duas vezes.
- XP concedido: o mesmo que a atividade já dá ao nível (item diário 10, semanal 25, mensal 50, treino 20, refeição 5).
- Limites: os que já existem. Treino além da meta e refeição extra não dão XP.
- O item com várias vezes só conta quando completa as vezes.
- Atributo não perde XP. A perda por tarefa não feita continua só no nível geral.
- O item da Rotina pode escolher qualquer um dos seis; a folha mostra um exemplo em cada um.

### 3.4 Tela "Evolução"
- Endereço `#/jogo/evolucao`, aberta por um botão na Casa.
- Nível geral com barra; seis linhas com nível, barra e "faltam X XP"; radar com os seis níveis; histórico por dia,
  com XP ganho e perdido e as subidas de nível.
- Radar em SVG, sem biblioteca. A escala vai até o próximo múltiplo de 5 acima do maior nível.
- Estados de carregamento, vazio e erro. Texto equivalente ao radar para leitor de tela.
- Visual: o design atual do app. Sem pixel art e sem moldura, brasão ou ícone inventado. A referência 2 orienta só a
  organização (seis barras e hexágono). O acabamento cartoon entra quando houver arte oficial de interface.
- Na folha do hábito entra um campo, "Evolui", com Disciplina marcada.

## 4. Dados e migração (banco v10 → v11)

| Onde | Mudança |
| --- | --- |
| `gameDays` (nova) | `{ dayKey, ledger, awards: [{ key, attribute, xp }], closedAt }`, chave `dayKey` |
| `routineItems` | ganha `attribute`; os existentes ficam `null` (Disciplina) |
| `game` | ganha `curveFrom`; fica `null` até a primeira abertura |

- Nenhum registro existente é apagado. Se a migração falhar, o banco volta inteiro ao estado anterior.
- `gameDays` entra no backup. Backups das versões 1 a 10 continuam importando: os campos novos são completados e os
  dias são gravados na abertura seguinte.
- Um backup da v11 não abre no app antigo; o app antigo já recusa com aviso.
- Antes de publicar, recomendar a exportação de um backup.

## 5. Arquivos

**Novos**
- `src/domain/game/attributes.ts`: atributos, concessões, soma e níveis.
- `src/domain/game/days.ts`: regra do dia fechado.
- `src/data/repositories/gameDaysRepository.ts`.
- `src/features/game/evolucao/`: tela, radar, histórico e estilos.
- `tests/unit/game-atributos.test.ts`, `tests/unit/game-dias.test.ts`, `tests/unit/backup-jogo-v11.test.ts`,
  `tests/e2e/game-evolucao.test.ts`.

**Modificados**
- `src/domain/game/rules.ts` (fórmulas e valores), `engine.ts` (custo por dia), `ledger.ts` (concessões),
  `record.ts` (`curveFrom`).
- `src/domain/routine/types.ts`, `routine.ts`; `src/features/routine/ItemSheet.tsx` (campo "Evolui").
- `src/data/db/schema.ts`, `migrations.ts`; `src/data/backup/validators.ts`; `src/app/services.ts`, `router.ts` e a
  abertura do app (gravação dos dias).
- `src/features/game/load.ts`, `GameScreen.tsx`, `scene/rooms.ts` (XP do nível atual e botão na Casa).
- Testes que fixam 150 XP por nível ou o banco v10: atualizados só onde a regra aprovada mudou, com o motivo no commit.
- `PROGRESS.md`, `docs/jogo.md`.

**Não mudam:** combate, monstros, animações, cenário, artes, lojinha, espada, armadura, Treino e Alimentação.
Nenhuma dependência nova.

## 6. Testes

- **Fórmulas:** custos dos níveis 1, 2, 10 e 30; subir vários níveis de uma vez; XP exato no limite.
- **Preservação:** com históricos variados, nível, XP, moedas, vida e equipamentos iguais antes e depois da migração.
  Conferência local com o backup pessoal, que não entra no repositório.
- **Passado gravado:** pausar, excluir, editar e trocar atributo não mudam dias fechados (os quatro casos da seção 2).
- **Sem duplicar:** recarregar, reabrir, marcar e desmarcar várias vezes, gravar o mesmo dia duas vezes, duas abas.
- **Atributos:** cada fonte vai só para o seu; um item nunca dá XP a dois; sem escolha, Disciplina.
- **Tempo:** virada às 04:00, app fechado por vários dias, troca de semana e de mês.
- **Dados:** migração v10 → v11, falha no meio, backups antigos e novos, ida e volta.
- **App real:** criar hábito com atributo, concluir, ver subir, fechar e reabrir, offline; 320, 360, 393 e 412 px e
  tablet; nenhum erro no console.
- Typecheck, build e `npm test` completo.

## 7. Ordem de trabalho

1. Fórmulas e custo por dia. 2. Dia fechado e migração. 3. Atributos e campo no hábito. 4. Tela Evolução.
5. Validação, documentação e relatório. Depois, parada para avaliação. Sem publicar.

## 8. Para decidir

- **E1. Gravar o dia fechado (3.1).** Recomendo sim; sem isso não dá para garantir "não reduzir".
- **E2. XP do atributo igual ao XP da atividade (3.3).** Recomendo começar assim. Seis refeições por dia dão 210 XP por
  semana a Vitalidade; cinco treinos dão 100 a Força. Vitalidade sobe mais rápido. Os valores ficam num lugar só.
- **E3. Contar o passado.** Recomendo que treinos, refeições e hábitos desde o início do jogo já entrem nos atributos,
  em vez de começar tudo do nível 1.
- **E4. "Força" e "Foco" da Casa.** São contadores antigos e dariam dois números chamados Força. Recomendo mostrar ali
  os atributos novos e manter os contadores no código (a espada não muda).
- **E5. Dia perfeito.** Hoje, tudo concluído dá um nível inteiro, além do XP. Com a curva nova isso vale cada vez mais.
  Recomendo manter, porque foi regra sua.

## 9. Riscos

- Os dias já apagados por exclusões antigas não voltam: o que se preserva é o nível de hoje.
- Subir de nível fica mais lento, então moedas por nível e chefes (a cada 10 níveis) também.
- O repositório está público no GitHub; o ramo não será enviado sem confirmação.

## 10. Resultado (21/12/2026)

As cinco decisões da seção 8 foram aprovadas (E1 a E5) e a etapa foi implementada. Diferenças e achados:
- **Marcação no primeiro minuto depois das 04:00:** o teste no navegador mostrou que desmarcar um semanal antes de o app perceber a virada tirava o XP do dia anterior. A marcação também passou a gravar o dia antes.
- **Proteção de relógio** com janela de 30 dias (não estava no plano).
- **Comparação da versão publicada com a nova, no mesmo banco:** nível, XP, vida, moedas, equipamento e registros iguais, em dois casos.

Limitações:
- Excluir um item pendente de hoje ainda muda o dia de hoje.
- Excluir um item semanal feito e criar outro igual permite ganhar o XP outra vez (são itens diferentes).
- Um backup da v11 não abre na versão antiga do app.
- Níveis mais lentos significam moedas e chefes mais lentos. Vitalidade sobe mais rápido que Força.
- Importar um backup não atualiza a lista da Rotina até reabrir o app (já era assim).
- Com o celular deitado, o herói cobre parte do texto da Casa (já era assim).

## 11. Auditoria (21/12/2026, 22:45)

Henrique não conseguiu ver as mudanças na cópia de avaliação. O código estava no ramo certo e o HTML era do commit `ba378dc`. Causas comprovadas:
- **Tela escondida:** comparadas pixel a pixel com a versão publicada, Início, Alimentação, Treino, Rotina, Jogo e Ajustes estavam idênticas. A única entrada para a Evolução era o botão dentro da Casa.
- **HTML dependente do armazenamento:** numa moldura isolada (prévia de arquivo), o navegador bloqueia o IndexedDB e o app parava em "Armazenamento indisponível".
- **Artes fora do HTML:** `tools/single-html.ts` nunca embutiu as artes do jogo.

Correções:
- cartão Evolução no Início (nível, XP e atributos reais; não começa o jogo sozinho) e o atributo escrito em cada item da Rotina;
- o arquivo único leva as artes e, só onde o armazenamento é bloqueado, usa um banco na memória com aviso na tela (`tools/single-html-memoria.js`); o app publicado não muda;
- testes do arquivo em quatro formas de abrir (`tests/e2e/single-html.test.ts`).
