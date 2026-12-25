# Jogo (aba Jogo, pixel art)

> Desde a Etapa 6 (23/12/2026), a loja do mercador (antes "Lojinha") e o Equipamento são as telas de `docs/rpg-etapa6.md`; o que está abaixo sobre os painéis delas em pixel art é histórico.

Escopo aprovado em 15/12/2026. O documento completo, com esboços, está no artefato "ASCEND — Escopo do Jogo". Este arquivo guarda as regras que o código segue e o plano das etapas.

## Etapas

1. **J1, regras.** Cálculo puro (`src/domain/game/`), registro do jogo (store `game`, banco v10) e backup. Sem tela.
2. **J2, tela.** Aba Jogo, cena em pixel art, Equipamento (atalho da espada) e Casa (atalho da casinha).
3. **J3, animações.** Ataque, onda limpa, subir de nível, espada e armadura novas.
4. **Personagens (16/12/2026).** Biblioteca de personagens das pranchas do Henrique, arena nova, chefes por nível e lojinha de bichinhos.

## Tela

Rotas: `#/jogo` (combate), `#/jogo/equipamento` (botão da espada), `#/jogo/casa` (botão da casinha) e `#/jogo/loja` (botão da lojinha). As quatro cobrem tudo acima da barra de navegação (no computador, à direita do trilho), e a barra continua para ir às outras abas. Equipamento, Casa e Lojinha têm botão de voltar.

- **Combate:** o cenário vivo (docs/animacao.md): pôr do sol com a árvore e o estandarte à esquerda, o lampião e o arco à direita, a praça embaixo e a fogueira na beira da praça.
  - O herói fica à esquerda; o bichinho que acompanha fica atrás dele.
  - Os monstros do dia (só os de pé) ficam em duas fileiras alternadas na praça, até 6; o resto vira "+N".
  - Em cima: nível, vida, XP e moedas; a placa da onda (feitos × perdidos); os botões da espada, da casinha e da lojinha.
  - Faixas: "Chefe: X!", "X derrotado!", "Onda limpa!" e "Dia de descanso".
  - Tocar num monstro abre o painel de baixo (tarefa, monstro, área, XP, situação e o botão para a aba da tarefa); tocar fora fecha.
- **Equipamento:** a espada e a armadura com o material, os degraus da escada (pips nas cores dos materiais) e o que falta para o próximo.
- **Casa:** o herói, o nome (dos Ajustes, ou "Herói"), nível, vida, XP com o que falta, os seis atributos, ondas limpas, quedas, chefes derrotados, próximo chefe e as últimas 7 ondas.
- **Lojinha:** grade 3×3 dos bichinhos com preço; tocar mostra o detalhe e o botão (comprar, levar junto, deixar em casa, "Faltam N" ou "Em breve").

Animações (detalhes em docs/animacao.md; com "reduzir movimento" a tela é um quadro parado):
- ambiente sempre vivo: folhas, estandarte e trepadeira no vento, nuvens andando, chama e luz do lampião, fogueira com brasas, vaga-lumes e folhas caindo;
- primeira visita do dia: os monstros se montam dos próprios pixels, subindo do chão, um depois do outro;
- monstro derrubado desde a última visita: o herói anda até ele, o corte azul passa e o jogo congela no impacto, a câmera treme de leve, saem faíscas, poeira e o "+N XP", e o monstro se desfaz em blocos dos próprios pixels; o herói volta. Até 3 um a um, o resto se desfaz junto;
- dano de ontem ainda não mostrado: faíscas vermelhas no herói e o "-N XP";
- os personagens ficam parados (sem sobe e desce): os quadros de respirar, atacar e comemorar chegam na Etapa 2.

Acessibilidade: o canvas tem uma descrição com tudo o que está desenhado. Botões, monstros, bichinhos e ações são áreas de toque transparentes por cima do desenho, com nome para leitor de tela e foco visível. Cada área tem pelo menos 44 px CSS: num aparelho com poucos pixels por pixel da arte, a área cresce em volta do desenho.

O jogo começa no primeiro acesso à aba (o registro é criado aí). A tela recalcula ao abrir, quando o dia vira e quando o app volta a ficar visível.

## Personagens e arte

Pedido de 15/12/2026: os personagens vêm das pranchas do Henrique (geradas por ele), sem redesenho. O trabalho é só técnico: recorte, transparência, folhas de animação e integração.

- **Referências originais**, intocadas, em `art/referencias/`:
  - `ASCEND_personagens/` (prancha geral e as 6 por categoria);
  - `prancha-anterior.png` (itens e extras).
  - O teste confere o sha256 de cada uma.
- **Recorte:** `bun tools/sprites/cortar.ts`, sem dependências. Grava `public/game/<categoria>/*.png` e `src/features/game/sprites/manifest.ts`.
  - Recorta da prancha geral, porque as pranchas por categoria estão incompletas.
  - O fundo sai por preenchimento a partir da borda de cada painel (tolerância 16).
  - As peças são componentes ligados; partículas só entram se estiverem dentro da caixa do personagem.
  - Onde duas peças se encostam, uma linha reparte os pixels sem apagar nenhum.
  - Sobra de fundo (até 34 de distância da cor do painel, ligada à transparência) vira transparente.
  - O brilho do lobo espiritual, da chama azul e das chamas do lich vira translúcido, só no halo de fora; o miolo fica protegido.
  - Bichinhos têm versão "-metade" (1 pixel a cada 2×2, vizinho mais próximo).
  - O herói tem 3 folhas de 8 quadros (frente, lado, costas), alinhadas pelos pés.
  - `DEBUG_CORTE=1` lista o que foi descartado (bordas, títulos e marcas do fundo).
- **Pastas:** `protagonista/`, `npcs/`, `monstros/`, `bosses/`, `pets/`, `equipamentos/`, `extras/`; o cenário em `cenario/`.
- **Fidelidade** (`tests/unit/game-sprites.test.ts`):
  - todo pixel opaco é igual ao da prancha (na metade, ao pixel (2x, 2y));
  - pixels translúcidos só existem no brilho e, sobre a cor do painel, refazem a prancha (±1,5);
  - mais de 500 mil pixels conferidos.
- **Na tela:** escala inteira, vizinho mais próximo, sem filtro de cor. Extras, equipamentos e bichinhos (metade) usam metade da escala dos personagens.
- **Cenário** (16/12): a arte aprovada `art/referencias/cenario-batalha.png`, montada em pé para o celular com as próprias partes por `tools/arte/cenario.py` (docs/animacao.md). A arena desenhada antes (`arena.py`) saiu.
- **Interface:** desenhada em código, roxa e dourada, com a fonte própria (`pixel/font.ts`, com acentos).

Monstros por área, pela força (aprovado em 16/12/2026, 18:25; sorteio fixo pela tarefa; na mesma onda um monstro só repete se a área tiver mais tarefas que monstros):
- Alimentação (dieta, os mais fracos): slime, cogumelo, flor carnívora, morceguinho, chama azul;
- Rotina (os médios): esqueleto, fantasma, aranha, morcego (o zumbi entra quando a arte oficial dele chegar);
- Treino (os mais fortes): lobo, javali, goblin, diabrete.

Aparição, espera e estados dos monstros e chefes: `docs/monstros-animacao.md` (fase 1, a base técnica, pronta em 16/12/2026).

Limitações das pranchas (não há desenho para isto, então nada foi inventado):
- **Ataque:** não há quadros de ataque, dano nem vitória; o ataque é andar até o monstro e voltar.
- **Caminhada:** os quadros de andar tremem um pouco entre si.
- **Equipamento:** o herói não segura espada; o equipamento aparece como item.
- **Bichinhos:** capivara, panda e biscoito não têm desenho e ficam "Em breve" na lojinha (com o preço, sem compra).
- **Personagens sem uso ainda:** os NPCs já estão recortados para as missões secundárias.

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
- **Treino livre** (`docs/treino-livre.md`): segue as mesmas regras, mas não soma ao que o dia já rendeu, e depois dele mais nada soma no dia.
- **Treino além da meta:** não dá nada, nem XP, nem Força, nem espada.

### Nível, vida e proteções

- **Barra de XP:** do nível N para o N+1 custa 150 + 10 × (N − 1) XP (curva de 21/12/2026). Os dias de antes de `curveFrom` continuam custando 150. Onda limpa (todos os inimigos derrubados) sobe +1 nível na hora. O nível nunca desce.
- **Ordem num dia que virou:** ganhos, depois onda limpa (+1 nível, +30 de vida), depois perdas, depois a vida volta +10.
- **Teto do dia:** um dia tira no máximo 50 XP e 50 de vida. Cada ponto de armadura baixa o teto em 5, até 20. A barra de XP não fica abaixo de zero.
- **Vida:** máximo 100. Vida zerada: o herói cai, a barra de XP volta a zero e a vida volta a 50.
- **Hoje:** entram os ganhos e a onda limpa; as perdas só quando o dia virar.

### Atributos (RPG, Etapa 1, 21/12/2026)

Seis atributos, cada um com nível e XP próprios. Do nível N para o N+1 custa 50 + 10 × (N − 1) XP. Atributo nunca perde XP em dia fechado.

| Atributo | De onde vem |
| --- | --- |
| Força | treino que conta para a meta (+20) |
| Vitalidade | refeição da dieta consumida (+5) |
| Inteligência, Sabedoria, Disciplina, Social | item da Rotina, no atributo escolhido em "Evolui" (diário +10, semanal +25, mensal +50; os de uma vez só pelo período) |

- **Um atributo por atividade.** Um item da Rotina pode escolher qualquer um dos seis; sem escolha, vale Disciplina.
- **Sem repetição:** cada atividade tem uma chave única (item e período, treino, refeição e dia).
- **Força e Foco antigos** continuam no código (a espada depende da Força), mas saíram da Casa.
- **Tela Evolução** (`#/jogo/evolucao`, cartão no Início e botão na Casa): nível, barras, radar e histórico por dia, no visual do app.

### Dia fechado (store `gameDays`, v11)

Às 04:00 o que o dia valeu é gravado e passa a valer no lugar do que as outras abas dizem. Pausar, editar ou excluir um item, trocar o atributo, a dieta ou a ficha só vale de hoje em diante.
- **Quando grava:** ao abrir, na virada com o app aberto, depois de importar um backup e antes de mexer num item ou marcação da Rotina.
- **Única mudança aceita depois:** um treino que começou antes das 04:00 e terminou depois, ou que cobre um dia perdido da mesma semana. Nunca piora o dia.
- **Semanal ou mensal que já deu XP num dia fechado** não dá de novo se for desmarcado e refeito, nem tira no fim do período.
- **Edições no mesmo dia, identidade da tarefa e XP repetido:** regras da Etapa 1.1 em `docs/rpg-etapa1-1.md` (store `gameJournal`, v12).
- **Relógio errado:** dias vazios só são gravados com atividade nos últimos 30 dias; um dia gravado que ainda não virou (até 30 dias à frente) é reaberto.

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

Só na primeira gravação dos dias que já tinham passado (atualização para o banco v11). O app guardava apenas o estado de agora, então ela usa esse estado:
- a ficha ativa de hoje vale para os dias passados;
- a dieta ativa de hoje vale para os dias passados sem dieta escolhida;
- o "pausado" de hoje de um item da Rotina vale para os dias passados.

### Chefes e moedas

- **Chefe a cada 10 níveis alcançados:** ao chegar no nível 10, 20, 30…, o chefe aparece a partir do dia seguinte, junto com a onda. Um dia limpo o derrota.
  - Rodízio: golem, dragão, lich, golem…
  - Se dois marcos chegarem antes de uma vitória, os chefes esperam em fila.
- **Moedas** = (nível − 1) + 3 por chefe derrotado + as moedas das missões concluídas − o que já foi gasto na lojinha.
- **Missões da vila** (Etapa 2): `docs/rpg-etapa2.md`.
- **Bichinhos** (companheiros): preços e raridades em `docs/rpg-economia.md`. Um comprado pode acompanhar o herói (um por vez).

### Registro do jogo (store `game`, v10; `curveFrom` na v11)

Um registro (`id: "game"`):
- `startDay`: o dia em que o jogo começou;
- `seen`: o nível e os materiais que a tela já mostrou, para as animações da J3 não repetirem;
- `pets`: bichinhos comprados (id, preço pago e o dia), na ordem da compra;
- `companion`: o bichinho que acompanha o herói, ou nenhum;
- `curveFrom`: o primeiro dia da curva nova (quem já jogava: o dia seguinte à atualização; jogo novo: o primeiro dia). Não muda depois.

Entra no backup. Um backup sem ele continua válido, e nesse caso o jogo começa do zero. Um registro de antes da lojinha (do aparelho ou de backup) é aceito e ganha `pets: []` e `companion: null`.

### Eventos das atividades (store `gameEvents`, v14; Etapa 7, 24/12/2026)

Um registro por recompensa ganha: identificador, categoria, origem, nome, dia, horário e estado da luta (`pendente`, `apresentado`, `encerrado`, `desfeito`). Serve para toda atividade feita hoje lutar uma vez, mesmo concluída antes de abrir o Jogo, e para as de dias passados serem encerradas sem aparecer. Não guarda nem decide XP e moedas. Entra no backup; um backup da v14 não abre em versões anteriores. Regras e limites: `docs/rpg-etapa7.md`.

### O que este aparelho já mostrou hoje (store `meta`, chave `game-encounter`)

Monstros vivos, fase 1 (`docs/monstros-animacao.md`, seção 7.1). Um registro por aparelho, só do dia lógico de hoje
(vira às 04:00):
- `entered`: monstros cuja entrada já começou;
- `bossIntro`, `bossDefeatShown`, `chargeShown`: apresentação e derrota do chefe e a cobrança de ontem;
- `statuses` e `order`: o último estado e a ordem na tela de cada monstro já apresentado, para o golpe acontecer
  uma vez quando a tarefa for feita (aqui, em outra aba ou com o app fechado).

Não entra no backup (a store `meta` nunca entrou) e não mudou a versão do banco. Gravar mescla com o que já está lá
(duas abas do navegador). Registro ilegível vale como "nada mostrado": no pior caso uma apresentação repete uma vez.
