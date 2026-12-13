# Saiyan Project — plano de implementação

Situação: **implementado e testado em 08/12/2026, aguardando sua avaliação.** O relatório está no `PROGRESS.md`. As seções 1 a 8 abaixo são o plano como foi apresentado em 07/12.

## Decisão de 08/12/2026, 01:18: "Tudo do jeito que está no Lyfta"

A resposta foi lida como aprovação do plano. Cada pergunta da seção 3 foi resolvida pelo registro do Lyfta, usando o **nome e o campo "Equipamento"**. Quando o texto de instruções do Lyfta contradiz esse campo, o campo vale.

| Pergunta | Lyfta | Ficou |
| --- | --- | --- |
| Elevação lateral (Push e Upper) | Lever Lateral Raise, máquina | **Elevação lateral na máquina**, adicionada à biblioteca a partir do wger 2874 (CC BY-SA 4.0, Tierrasverdes), com orientações traduzidas. A biblioteca passa a ter 361 exercícios, na versão 2 |
| Puxada aberta (Pull e Upper) | Lever Lateral Wide Pulldown, máquina | **Puxada aberta articulada** (exercício próprio) |
| Rosca direta (Pull) e bíceps (Upper) | Biceps Curl, equipamento "Cable" (o texto fala em halteres) | **Rosca direta na polia** |
| Flexora do Legs | Lever Seated Leg Curl | **Cadeira flexora** |
| Panturrilha do Legs | Standing Calf Raise, equipamento "Dumbbell" | **Panturrilha em pé com halteres** |
| Chest press (Upper) | Lever Lying Chest Press, máquina, deitado | **Supino deitado articulado** (exercício próprio) |
| Crucifixo inclinado (Upper) | Lever Incline Fly (a página não mostra detalhes) | **Crucifixo inclinado na máquina** (exercício próprio) |
| Búlgaro (Lower) | Bulgarian Split Squat, "Body weight" | **Agachamento búlgaro sem carga** (exercício próprio, registro "só repetições", com carga extra opcional) |
| Abdômen do Lower | Lever Lying Crunch, máquina (o texto descreve abdominal no chão) | **Abdominal deitado na máquina** (exercício próprio) |
| Supino inclinado (Push) | Incline Bench Press, equipamento "Dumbbell" (o texto fala em barra) | **Supino inclinado com halteres** |

Ficaram como propostos no plano, porque o Lyfta não tem esses dados:

- hip thrust 3 × 8–12;
- panturrilha sentado 2 × 12–15;
- descansos de 120, 90 e 60 s;
- flexora ajoelhada como exercício próprio.

O cardio continua de fora.

Exercícios próprios não têm orientações de execução, porque não existe texto com licença conhecida para eles. A observação de cada um diz isso e traz o nome no Lyfta. Se algum aparelho não for o que você usa, "Trocar exercício" na folha do exercício troca o exercício e mantém séries, repetições e descanso.
Referência das séries: programa público no Lyfta, <https://lyfta.app/cp/2yfd0>, conferido em 07/12/2026. O Lyfta mostra uma faixa de repetições por exercício (igual para todas as séries), sem descanso, carga ou tipo de série.

## 1. O que existe hoje

| Parte | Situação |
| --- | --- |
| Dados (esquema 5) | Fichas com dias, séries planejadas com faixa de repetições, descanso por exercício; sessões com séries, cargas e repetições; histórico (última execução, estatísticas por exercício); backup inclui tudo. **Nada precisa mudar no banco nem no backup.** |
| Domínio | Funções prontas e testadas para iniciar, registrar, pausar e finalizar o treino, e para ler o histórico. Falta "trocar exercício" na ficha. |
| Telas | Semana, Fichas (da Etapa B) e Exercícios. **Não existem a tela de treino em andamento nem o histórico** (T4 e T5, ainda não feitas). As rotas `sessao` e `historico` já estão reservadas. |
| Biblioteca | 360 exercícios. Faltam alguns aparelhos do seu programa (seção 3). |

Por isso "iniciar o treino, registrar séries e cargas e acompanhar o progresso" exige construir agora uma parte da T4 e da T5.

## 2. Modelo

- Uma ficha **Saiyan Project** com cinco dias independentes: **Push, Pull, Legs, Upper, Lower** (no ASCEND, cada treino da ficha é um "dia").
- Ficha ativa: o "Próximo treino" gira Push → Pull → Legs → Upper → Lower. Dias da semana fixos ficam opcionais (o Lyfta não define).
- Instalação com **um toque**: cartão "Rotina pronta — Saiyan Project" na seção Fichas, botão "Adicionar". Cria a ficha, cria só os exercícios próprios que ainda não existirem e define a ficha como ativa. Depois disso o cartão some. O app não grava nada sozinho: restaurar um backup não duplica a ficha.

## 3. Exercícios

✓ = equivalente direto na biblioteca · ? = preciso da sua confirmação · próprio = fora da biblioteca, criado como exercício próprio, sem orientações de execução (não há texto com licença conhecida; nada inventado).

### Push

| Lyfta | ASCEND | Séries × reps | Situação |
| --- | --- | --- | --- |
| Bench Press | Supino reto com barra | 4 × 8–20 | ✓ |
| Incline Bench Press | Supino inclinado com barra | 3 × 6 | ✓ |
| Lever Seated Fly | Voador | 2 × 7–8 | ✓ |
| Lever Seated Reverse Fly | Crucifixo inverso na máquina | 3 × 6 | ✓ |
| Lever Lateral Raise | Elevação lateral na máquina | **4** × 6–8 (era 3) | ? fora da biblioteca; proposta: adicionar pelo gerador da T1 a partir do wger 2874 (CC BY-SA 4.0, autor Tierrasverdes), com orientações traduzidas |
| Triceps Pushdown | Tríceps na polia com barra (pulley) | **3** × 3–7 (era 5) | ✓ |

### Pull

| Lyfta | ASCEND | Séries × reps | Situação |
| --- | --- | --- | --- |
| Lever Lying Banded T-bar Row | Remada cavalinho com apoio no peito | 3 × 6–15 | ✓ |
| Lever Lateral Wide Pulldown | Puxada aberta | 2 × 10 | ? máquina articulada (Lyfta; fora da biblioteca → próprio) ou polia (Puxada frontal aberta, biblioteca) |
| Lever Seated Row | Remada articulada (sentado) | 2 × 8 | ✓ (se for a remada baixa na polia, troco) |
| Cable Standing Lat Pushdown | Pulldown com braços estendidos | 2 × 10 | ✓ |
| Biceps Curl | Rosca direta | 3 × **8–12** (era 3–5) | ? barra ou polia (o registro do Lyfta diz polia e o texto fala em halteres) |
| Lever Preacher Curl | Rosca Scott na máquina | 2 × **8–12** (era 6–8) | ✓ |

### Legs

| Lyfta | ASCEND | Séries × reps | Situação |
| --- | --- | --- | --- |
| Sled Closer Hack Squat | Agachamento hack com base fechada | 3 × 10–15 | ✓ |
| Sled 45 degrees Leg Press | Leg press | 3 × 10 | ✓ |
| Lever Leg Extension | Cadeira extensora | 2 × 15 | ✓ |
| Lever Seated Leg Curl | Cadeira flexora | 3 × 12–15 | ? sua lista diz "Mesa flexora"; o Lyfta diz sentado (cadeira) |
| Barbell Stiff Legged Deadlift | Stiff com barra | 2 × 12 | ✓ |
| Lever Seated Hip Abduction | Cadeira abdutora | 2 × 15 | ✓ |
| Standing Calf Raise | Panturrilha em pé | 2 × 15 | ? máquina ou halteres (o Lyfta marca halteres) |
| Lever Total Abdominal Crunch | Abdominal na máquina | 2 × 10–12 | ✓ |
| Stationary Bike Run | — | — | fora: o ASCEND ainda não registra cardio, e sua lista não traz |

### Upper

| Lyfta | ASCEND | Séries × reps | Situação |
| --- | --- | --- | --- |
| Lever Lying Chest Press | Chest press | 4 × 6–20 | ? deitado na máquina (Lyfta; fora da biblioteca → próprio), Supino na máquina (sentado, apelido "Chest press") ou Supino reto articulado |
| Lever Incline Fly | Crucifixo inclinado | 2 × 7–8 | ? na máquina (Lyfta; sem fonte licenciada → próprio) ou com halteres/polia (biblioteca) |
| Lever Lying Banded T-bar Row | Remada cavalinho com apoio no peito | 4 × 8–20 | ✓ (o mesmo da Pull) |
| Lever Lateral Wide Pulldown | Puxada aberta | 2 × 8 | o mesmo da Pull |
| Lever Lateral Raise | Elevação lateral na máquina | 3 × 10 | o mesmo da Push |
| Biceps Curl | Rosca direta | **3** × 3–7 (era 5) | o mesmo da Pull |
| Triceps Pushdown | Tríceps na polia com barra | **3** × 3–7 (era 5) | ✓ |
| Walking on Treadmill | — | — | fora (cardio) |

### Lower

| Lyfta | ASCEND | Séries × reps | Situação |
| --- | --- | --- | --- |
| Sled Hack Squat | Agachamento hack na máquina | 3 × 12–15 | ✓ |
| Bulgarian Split Squat | Agachamento búlgaro | 2 × 10 | ? com halteres ou no Smith (biblioteca); o Lyfta marca peso do corpo |
| — (novo) | Elevação pélvica com barra (hip thrust) | **proposta: 3 × 8–12** | ✓ |
| Lever Lying Leg Curl | Mesa flexora | 2 × 10 | ✓ |
| Lever Kneeling Leg Curl | Flexora ajoelhada na máquina | 2 × 10 | próprio (sem registro licenciado) |
| — (novo) | Panturrilha sentado na máquina | **proposta: 2 × 12–15** | ✓ |
| Lever Lying Crunch | Abdômen | 3 × 10 | ? Abdominal na máquina ou abdominal supra (o texto do Lyfta descreve abdominal no chão com as pernas a 45°) |

Ordem proposta do Lower: os compostos antes dos isolados (hack, búlgaro, hip thrust, mesa flexora, flexora ajoelhada, panturrilha, abdômen).

As faixas largas (8–20, 6–20) e baixas (3–5, 3–7) foram mantidas como estão no Lyfta. Se algumas dessas séries forem de aquecimento, dá para marcar depois.

## 4. Volume e recuperação

Séries diretas por semana, com cada dia feito uma vez:

| Grupo | Séries | Grupo | Séries |
| --- | --- | --- | --- |
| Peito | 15 | Quadríceps | 13 |
| Costas | 15 | Posteriores | 9 |
| Deltoide lateral | 7 | Glúteos | 3 (hip thrust) + 2 de abdutora, além do trabalho indireto |
| Deltoide posterior | 3 | Panturrilhas | 4 |
| Bíceps | 8 | Abdômen | 5 |
| Tríceps | 6 | | |

- **Hip thrust 3 × 8–12**: hoje não há trabalho direto de glúteo; 3 séries seguem o padrão dos outros compostos do programa (2 a 4 séries).
- **Panturrilha sentado 2 × 12–15**: repete a dose da Legs (2 × 15) e trabalha o sóleo, que a panturrilha em pé usa menos.
- Recuperação: com os cinco treinos em dias seguidos, o Lower vem 48 h depois do Legs. Com as duas inclusões, o Lower passa de 12 para 17 séries, abaixo das 22 do Legs.

São propostas para sua aprovação, não validação profissional.

## 5. Descanso (o Lyfta não informa)

| Descanso | Exercícios |
| --- | --- |
| 120 s | supinos e chest press, remada cavalinho, hacks, leg press, stiff, búlgaro, hip thrust |
| 90 s | puxada, remada articulada, pulldown com braços estendidos |
| 60 s | voador, crucifixos, elevação lateral, tríceps, roscas, extensora, flexoras, abdutora, panturrilhas, abdômen |

Tudo editável por exercício.

## 6. Implementação

**Base (sem mudar banco, backup nem esquema):**

- `src/domain/training/templates.ts` (novo): o modelo aprovado e a montagem da ficha com ids novos, reaproveitando exercício próprio com o mesmo nome.
- `src/domain/training/program.ts`: `replaceExercise` (troca o exercício e mantém séries, repetições e descanso).
- `src/data/repositories/trainingRepository.ts`: `installTemplate`, que grava exercícios próprios, ficha e ficha ativa numa única transação, nos mesmos armazenamentos de hoje.
- Biblioteca, se aprovado: "Elevação lateral na máquina" pelo gerador da T1 (361 exercícios).

**Telas (identidade R0, rosa do Treino):**

- Fichas: cartão "Rotina pronta — Saiyan Project"; "Iniciar treino" em cada dia; "Trocar exercício" na folha do exercício. A tela de fichas continua a da Etapa B; o editor novo é a T2.
- Treino em andamento (rota `sessao`), versão essencial do desenho aprovado na T4:
  - um cartão por exercício, com as linhas Série · Anterior · kg · reps · ✓;
  - adicionar série;
  - descanso com ±15 s e "Pular";
  - pausar e finalizar com resumo;
  - volta automática ao treino aberto.
- Histórico (rota `historico`, nova aba):
  - sessões concluídas e o detalhe de cada uma;
  - evolução por exercício: execuções, melhor série e maior carga.
- Início, Alimentação, Rotina, backup e 3D: sem mudança.

**Fica para a T4 e a T5 completas:** trocar ou adicionar exercício durante o treino, reordenar na sessão, "atualizar a ficha com as cargas de hoje", gráficos, selo de recorde, tela acesa durante o treino, bi-set.

## 7. Testes

- **Unitários:**
  - o modelo bate com as tabelas aprovadas: 5 dias, exercícios, séries, repetições e descanso;
  - todo id da biblioteca existe e não está retirado;
  - nenhum exercício duplicado;
  - instalar duas vezes não duplica nada;
  - trocar o exercício preserva a configuração;
  - backup com a ficha e uma sessão: ida e volta.
- **No Chrome:**
  - adicionar o Saiyan Project e conferir os 5 dias;
  - iniciar cada um dos 5 treinos;
  - registrar séries e cargas;
  - recarregar no meio do treino sem perder nada;
  - finalizar e ver o treino no histórico e na evolução;
  - exportar e restaurar o backup;
  - funcionar offline.
- `npm test` completo, executado de fato antes do relatório.

## 8. Efeito na sequência aprovada

A sequência de 07/12 era: T1 → fundação 3D → T2/T3. Este pedido traz uma parte essencial da T4 e da T5 para antes delas. Ficam pausados no ponto em que estavam:

- a fundação 3D (o planejamento ainda não foi apresentado);
- as pendências de documentação da T1. As notas de trechos alterados dentro de frases, que estavam sendo gravadas quando o pedido chegou, ficaram gravadas: 9 técnicas e 12 editoriais. Os dados do app não mudaram (conferido por md5). Falta rodar o gerador e os testes, o que será o primeiro passo da implementação, sem alterar os dados do app.
