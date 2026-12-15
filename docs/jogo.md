# Jogo (aba Jogo, pixel art)

Escopo aprovado em 15/12/2026. O documento completo, com esboços, está no artefato "ASCEND — Escopo do Jogo". Este arquivo guarda as regras que o código segue e o plano das etapas.

## Etapas

1. **J1, regras.** Cálculo puro (`src/domain/game/`), registro do jogo (store `game`, banco v10) e backup. Sem tela.
2. **J2, tela.** Aba Jogo, cena em pixel art, Equipamento (atalho da espada) e Casa (atalho da casinha).
3. **J3, animações.** Ataque, onda limpa, subir de nível, espada e armadura novas.

## Tela (J2)

Pedido de 15/12/2026, depois da primeira prévia: o combate ocupa a tela inteira, a espada e a casinha são botões no desenho que abrem outras telas de jogo, e a arte segue a imagem de referência (dia claro, montanhas, pinheiros, estrada de terra, chão de pedras).

Rotas: `#/jogo` (combate), `#/jogo/equipamento` (botão da espada) e `#/jogo/casa` (botão da casinha). As três cobrem tudo acima da barra de navegação (no computador, à direita do trilho). A barra continua, para ir às outras abas. A aba fica na cor neutra.
- **Combate:** cenário, herói à esquerda, monstros do dia na estrada (orc = treino, goblin = Rotina, gosma = refeição; derrubado fica deitado e apagado; até 3 fileiras, o resto vira "+N"). Em cima: nível, vida e XP; a placa da onda com o placar (feitos × perdidos); "ONDA LIMPA!" quando não sobra ninguém; "DIA DE DESCANSO" sem tarefas. Botões no canto: espada em cima, casinha embaixo. Tocar num monstro mostra o nome, a área, o XP e a situação, com o botão IR para a aba da tarefa; tocar fora fecha.
- **Equipamento:** arsenal de pedra com estandarte e tochas; a espada no quadro e a armadura no suporte; painéis da espada e da armadura com o material, o que falta para o próximo e a escada dos 7 materiais (os não alcançados ficam escuros).
- **Casa:** cabana de troncos com janela, prateleira e lareira; o herói no tapete; placa com o nome (dos Ajustes, ou "Herói") e o nível; painel com vida, XP, quanto falta para o próximo nível, Força, Foco, ondas limpas, quedas e as últimas 7 ondas (bandeirinhas: verde limpa, vermelha com inimigos de pé, cinza sem onda, dourada hoje).

Como é desenhado (`src/features/game/pixel/`), tudo em código, sem imagens nem bibliotecas:
- `pix.ts`: quadro de pixels RGBA (o desenho é feito aqui e só no fim vira imagem no canvas);
- `palette.ts`: rampas de 5 tons e as cores de cada material (prisma em faixas de arco-íris, cromática com o arco-íris correndo);
- `sprite.ts` e `art.ts`: sprites em grade de letras (herói, orc, goblin, gosma, armadura, ícones); o sombreado (luz de cima à esquerda) e o contorno são automáticos, então armadura e espada trocam de material sem redesenho;
- `landscape.ts`: o cenário, gerado a partir de uma semente (sempre igual);
- `battle.ts` e `rooms.ts`: posições e desenho do combate, da Casa e do Equipamento, para qualquer tamanho de tela (retrato ou paisagem);
- `font.ts`: fonte 5×7 com acentos e Ç;
- `PixelStage.tsx` e `stage.ts`: o palco. A arte tem cerca de 170 pixels de largura no combate e 144 nas salas. Cada pixel da arte vira um quadrado inteiro de pixels do aparelho (nítido, sem borrar).

Acessibilidade: o canvas tem uma descrição com tudo o que está desenhado; botões, monstros e o IR são áreas de toque transparentes por cima do desenho (com nome para leitor de tela e foco de teclado visível).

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
