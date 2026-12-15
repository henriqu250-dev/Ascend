# Jogo (aba Jogo, pixel art)

Escopo aprovado em 15/12/2026. O documento completo, com esboços, está no artefato "ASCEND — Escopo do Jogo". Este arquivo guarda as regras que o código segue e o plano das etapas.

## Etapas

1. **J1, regras.** Cálculo puro (`src/domain/game/`), registro do jogo (store `game`, banco v10) e backup. Sem tela.
2. **J2, tela.** Aba Jogo, cena em pixel art, Equipamento (atalho da espada) e Casa (atalho da casinha).
3. **J3, animações.** Ataque, onda limpa, subir de nível, espada e armadura novas.

## Tela (J2)

Pasta `src/features/game/`. A arte é desenhada em código (sem imagens nem bibliotecas):
- `pixel/sprites.ts`: herói, goblin (Rotina), orc (Treino), slime (refeição), pinheiro, nuvem, armadura, casinha, coração e a espada gerada no tamanho pedido; as cores de cada material;
- `pixel/font.ts`: fonte de pixels 5×7 com acentos e Ç;
- `pixel/scene.ts`: o cenário (céu, montanhas, pinheiros, estrada), o HUD (onda, nível, XP, vida) e os inimigos (até 10 na cena; o resto vira "+N");
- `pixel/PixelCanvas.tsx`: desenha na resolução da arte (a cena tem 192×128) e amplia sem borrar.

Rotas: `#/jogo` (onda de hoje), `#/jogo/equipamento` (atalho da espada) e `#/jogo/casa` (atalho da casinha). A aba fica na cor neutra.
- **Onda de hoje:** a cena; o placar (derrubados × perdidos); XP, vida, Força e Foco; a lista de inimigos (tocar leva à aba da tarefa); as últimas 7 ondas.
- **Equipamento:** espada e armadura em tamanho grande, o material, quanto falta para o próximo e a escada dos 7 materiais.
- **Casa:** o herói, o nome dos Ajustes (ou "Herói"), o nível, as barras de vida e XP (com quanto falta) e Força, Foco, ondas limpas e quedas.

O jogo começa no primeiro acesso à aba (o registro é criado aí). A tela recalcula ao abrir, quando o dia vira e quando o app volta a ficar visível.

## Regras (J1)

O jogo não guarda pontos: tudo é recalculado do histórico, do dia em que o jogo começou (`startDay`) até hoje. O dia vira às 04:00, como no resto do app.

### Onda do dia

Cada dia é uma onda. Os inimigos são:
- os itens **diários** da Rotina que aparecem no dia;
  - os pausados ficam de fora;
  - os criados depois daquele dia também ficam de fora;
  - deveres de uma vez só ficam de fora;
- o **treino**, se a ficha ativa tem treino naquele dia da semana;
- as **refeições da dieta** do dia (a escolhida para o dia ou a ativa);
  - ficam de fora as ignoradas e as refeições extras.

| Tarefa | Feita | Não feita (quando o dia vira) |
| --- | --- | --- |
| Item diário da Rotina | +10 XP | −10 XP e −10 de vida |
| Treino do dia | +20 XP e +3 Força | −20 XP e −20 de vida |
| Refeição da dieta | +5 XP e +1 Foco | −5 XP e −5 de vida |
| Item semanal da Rotina | +25 XP no dia em que fica feito | −25 no último dia da semana, se não feito |
| Item mensal da Rotina | +50 XP no dia em que fica feito | −50 no último dia do mês, se não feito |
| Dever de uma vez só | +10, +25 ou +50 XP (pelo período dele) | nada |

Itens semanais, mensais e de uma vez só não são inimigos da onda.

### Treino na semana

- **Meta:** número de dias de treino da ficha ativa na semana, contando a partir do início do jogo.
- **Dia de treino com treino feito:** inimigo derrubado (+20 XP, +3 Força).
- **Treino em outro dia** (ou um segundo treino no mesmo dia):
  - vale +20 XP e +3 Força no dia em que foi feito, enquanto a semana não passar da meta;
  - cobre um dia de treino perdido da mesma semana: o inimigo fica "coberto", sem perda;
  - a onda daquele dia não fica limpa.
- **Treino além da meta:** não dá nada, nem XP, nem Força, nem espada.

### Nível, vida e proteções

- **Barra de XP:** a cada 150 XP sobe 1 nível. Onda limpa (todos os inimigos derrubados) sobe +1 nível na hora. O nível nunca desce.
- **Ordem num dia que virou:** ganhos, depois onda limpa (+1 nível, +30 de vida), depois perdas, depois a vida volta +10.
- **Teto do dia:** um dia tira no máximo 50 XP e 50 de vida. Cada ponto de armadura baixa o teto em 5, até 20. A barra de XP não fica abaixo de zero.
- **Vida:** máximo 100. Vida zerada: o herói cai, a barra de XP volta a zero e a vida volta a 50.
- **Hoje:** entram os ganhos e a onda limpa; as perdas só quando o dia virar.

### Espada e armadura

- **Espada:** pontos por recorde (PR) em treinos que contam para a meta. Por exercício e treino, vale o maior recorde.

  | Recorde | Normal (+1) | Forte (+2) | Insano (+3) |
  | --- | --- | --- | --- |
  | Carga | até +5% | até +10% | acima de +10% |
  | Repetições | +1 ou +2 | +3 ou +4 | +5 ou mais |
  | Tempo | até +10% | até +25% | acima de +25% |

  Volume do treino (kg × repetições) maior que o da última vez do mesmo treino da ficha dá +1.
- **Força** = 3 por treino que conta + pontos da espada.
- **Armadura:** +1 ponto a cada 5 ondas limpas.
- **Materiais:** madeira, pedra, ferro, ouro, diamante, prisma e cromática.
  - Espada: 0, 10, 25, 50, 90, 150 e 250 pontos.
  - Armadura: 0, 1, 2, 4, 6, 9 e 13 pontos.

### Aproximações conhecidas

O app só guarda o estado de agora de algumas coisas, então o histórico usa esse estado:
- a ficha ativa de hoje vale para os dias passados;
- a dieta ativa de hoje vale para os dias passados sem dieta escolhida;
- o "pausado" de hoje de um item da Rotina vale para os dias passados.

### Registro do jogo (store `game`, v10)

Um registro (`id: "game"`):
- `startDay`: o dia em que o jogo começou;
- `seen`: o nível e os materiais que a tela já mostrou, para as animações da J3 não repetirem.

Entra no backup. Um backup sem ele continua válido, e nesse caso o jogo começa do zero.
