# Treino livre

Pedido de Henrique em 25/12/2026 ("Implementar Treino Livre (Avulso)"), com as cinco decisões aprovadas no mesmo dia.

Um treino fora da ficha que vale como o treino do dia. Fica em **Treino → Semana**, abaixo do treino da ficha: escolher os exercícios, registrar na tela de sempre, finalizar, ver o resumo.

## Como funciona

- É uma sessão como as outras (`TrainingSession`), com `programId` e `dayId` nulos, `programName` "Fora da ficha" e `dayName` "Treino livre". O banco e o backup já aceitavam esse formato: não há versão nova do banco nem campo novo.
- `isFreeSession` reconhece o treino livre pelos quatro campos. Treino de ficha excluída também tem os ids nulos, mas guarda o nome da ficha, e não vira livre.
- As séries e o descanso começam no padrão das preferências do treino, sem meta e sem carga sugerida. Dá para acrescentar e tirar séries e exercícios durante o treino.
- Nada é gravado nas fichas nem nas preferências. O próximo treino da ficha é o mesmo de antes, e o "Anterior" dos treinos dela não usa o livre.

## Regras

1. O dia fica concluído (cartão da Semana, cartão do Início, aviso do treino), com ou sem treino programado. O dia é o do começo do treino e vira às 04:00, como sempre.
2. XP pelas regras de sempre (`docs/jogo.md`): no dia programado, derruba o inimigo do treino; no descanso, rende até a meta da semana e, passando dela, só conta como feito; sem ficha ativa, sem XP.
3. **Num dia com treino livre, um treino só rende.** O livre não soma ao que o dia já rendeu, e depois de um livre mais nada soma. Dois treinos da ficha no mesmo dia seguem a regra que já existia.
4. Só finaliza com ao menos uma série feita. O treino da ficha continua como era.
5. Recordes contam. Para a espada, valem os do treino que rende no dia, como na ficha.

## Limites

- Não dá para registrar um treino numa data passada.
- Ativar uma ficha no meio da semana faz os treinos já feitos naquela semana, livres ou não, contarem para a meta dela. É a regra que já existia.
- No jogo, quem cai é o inimigo do treino programado do dia, com o nome dele.

## Também corrigido

O cartão Treino do Início nunca dizia "Treino concluído hoje.", porque não recebia os treinos feitos. Agora recebe.

Testes: `tests/unit/training-livre.test.ts` e `tests/e2e/training-livre.test.ts`.
