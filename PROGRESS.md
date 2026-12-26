# ASCEND — PROGRESS

Última atualização: 26/12/2026

## Estado atual

**Porções da dieta "2027" (26/12/2026, versão 0.6.0-dev.8): pedidas por Henrique em 26/12/2026.** Quantidades dele em todas as refeições, opções e trocas; pela tabela do app dá 2.266 kcal por dia (o texto diz cerca de 2.223). Quem já tinha adicionado a 2027 vê o cartão "Porções novas" em Alimentação → Dietas: atualiza no lugar, com os mesmos ids, para as refeições já marcadas no dia não aparecerem em dobro. Sem versão nova do banco.
- `npm test`: 892 de unidade e 322 no navegador, todos passando. A revisão independente achou um defeito importante (a detecção por data deixava de fora quem adicionasse a versão antiga mais tarde) e cinco menores; corrigidos com teste.

**Dieta pronta "2027" (26/12/2026, versão 0.6.0-dev.7): pedida e com publicação autorizada por Henrique em 26/12/2026.** Quarto cartão em Alimentação → Dietas: quatro refeições, 19 opções de refeição inteira e o banco de substituições como troca de alimento. O texto não traz quantidades: todas usam a medida das dietas anteriores, "a conferir". Castanhas e azeite (nenhuma refeição os usa), suplementos, semana de treino e regras gerais do texto não entram (a dieta não tem campo para eles).
- `npm test`: 888 de unidade e 321 no navegador, todos passando. Revisão independente sem defeito crítico ou importante.

**Treino livre (25/12/2026, versão 0.6.0-dev.6): pedido, aprovado e publicação autorizada por Henrique em 25/12/2026.** Treino fora da ficha, em Treino → Semana, que vale como o treino do dia sem mexer na ficha e sem dobrar o XP. O cartão Treino do Início passou a mostrar "Treino concluído hoje.". Sem versão nova do banco. `docs/treino-livre.md`.
- `npm test`: 883 de unidade e 320 no navegador, todos passando. Revisão independente sem defeito crítico ou importante.

**RPG: economia da loja: aprovada por Henrique e integrada em `jogo/progressao` em 24/12/2026** (`9fb3dcb`, `e4a97db`, `0a5fa94`, `2a50f6a`). **Publicada em 25/12/2026**, autorizada por Henrique: `main` do GitHub e site em `5b80aa4`. `npm test`: 867 de unidade e 316 no navegador. Preços da tabela dele divididos por 5, mais os seis companheiros que ele definiu à parte; raridade em todos os 54 itens à venda; os cinco companheiros descontinuados saíram da loja e do Equipamento, menos para quem já tem um; conjunto de Aprendiz desde o começo, etiqueta "Inicial" e cards da mesma altura. Compras antigas não mudam. A renda desigual e o incentivo a ter menos hábitos ficam para uma etapa econômica própria. `docs/rpg-economia.md`.

**RPG, Etapa 7: integração com a rotina: aprovada por Henrique e integrada em `jogo/progressao` em 24/12/2026** (merge `5697001`, mais as correções da revisão independente). Só local, sem push nem deploy; a `main` não mudou. Toda atividade que rende vira um evento registrado e uma luta, uma vez, mesmo feita antes de abrir o Jogo; semanais, mensais, deveres pontuais e treinos de outros dias lutam fora do placar. XP e moedas sem mudança. Banco v14 (store `gameEvents`, no backup; um backup novo não abre em versões anteriores). `docs/rpg-etapa7.md`.
- `npm test`: 848 de unidade e 303 no navegador, todos passando.
- **Publicada em 24/12/2026**, autorizada por Henrique: `main` do GitHub e site em `8058994`. **Etapa 8: não iniciada.**
- **Fica para a etapa de polimento, sem misturar com a 7:** `docs/rpg-polimento.md`.

**RPG: Etapa 6, reformulação visual, equipamentos, companheiros e loja na batalha: integradas em `jogo/progressao` em 23/12/2026** (`8576156`, `b49f7b8`, `c2cec1c`; merge `72fa29e`). Só local. 11 espadas, 33 peças de armadura e 14 companheiros da prancha oficial no inventário, vestidos no herói; mercador e barraca na cena da luta; extrato de moedas. `docs/rpg-etapa6.md` e `docs/rpg-equipamentos.md`.
- Bateria completa sobre o merge: 786 testes de lógica e 287 no navegador, todos passando. Dados da versão anterior abrem iguais na integrada (nível, XP, vida, moedas, compras).
- **Auditoria visual:** os 12 defeitos corrigidos e integrados em `jogo/progressao` em 24/12/2026 (`9fb8210`, `1cf68f1`; merge `716bb04`). Só local. `npm test`: 791 de unidade e 288 no navegador. `docs/rpg-auditoria-visual.md`.
- **À espera de Henrique:** efeito de elmos e botas e as artes que faltam. Preços e raridades: `docs/rpg-economia.md`.

**RPG, Etapa 5: cenários: aprovada em 23/12/2026 e integrada em `jogo/progressao`** (`c41d78a`, `00e3c2e`). `docs/rpg-etapa5.md`.

**RPG, Etapa 4: protagonista e animações (23/12/2026), no ramo `jogo/progressao`, concluída; as etapas seguintes foram autorizadas por Henrique.** Só local. `docs/rpg-etapa4.md`.

**Vila com moradores e praça dinâmica: aprovadas em 23/12/2026 e integradas em `jogo/progressao`** (`cf282b9`, `f9c5931`). Regras: `docs/rpg-etapa2.md`.

**RPG, Etapa 3: combate (22/12/2026), no ramo `jogo/progressao`, concluída; as etapas seguintes foram autorizadas por Henrique.** Só local. Como funciona, valores e limitações: `docs/rpg-etapa3.md`.
- **Combate em cartoon 2D**, com o campo, o herói, 20 inimigos e os 3 chefes da prancha oficial, no mesmo diretor de encontros.
- **Categorias:** hábito (pequeno, um golpe), refeição (comum, dois), treino (forte, golpe especial), missão da vila (conforme a recompensa). Cada atividade luta uma vez só.
- XP, moedas, níveis, vida e banco não mudaram.
- **Próxima etapa** (animações do herói) só com autorização.

**RPG, Etapa 2: missões secundárias, NPCs e diálogos (22/12/2026), no ramo `jogo/progressao`, aprovada por Henrique; referência `7420bf7`.** Só local. Regras, valores e limitações: `docs/rpg-etapa2.md`.
- **Dez moradores da prancha oficial** oferecem uma missão por dia, a partir do nível 2, numa cena da vila em estilo cartoon. Aceitar, recusar, concluir com confirmação, prazo e histórico.
- **Recompensa** (XP no nível e em um atributo, e moeda) paga uma vez, também com duas abas.
- **Personalidade e memória:** cada morador tem voz própria e lembra do que você fez, recusou ou deixou passar; dá para visitar quem já conheceu.
- 20 missões configuráveis em `src/domain/game/missoes-lista.ts`; vozes em `vozes.ts`. Banco v13 (store `missions`, no backup).
- Ocorrência de instabilidade nos testes de navegador registrada em `docs/rpg-etapa2.md`.

**RPG, Etapa 1.1: correções da progressão (22/12/2026), no ramo `jogo/progressao`, concluída; as etapas seguintes foram autorizadas por Henrique.** Só local. Regras, dados e limitações: `docs/rpg-etapa1-1.md`.
- **Auditoria de 22/12 (P1 a P10) corrigida:** causas e desenho em `docs/rpg-etapa1-1-correcoes.md`. O XP só nasce de um gesto; o app pergunta se uma tarefa recriada é a mesma; a Rotina não depende do Treino; importar um backup atualiza a tela.
- **L1:** diminuir as vezes de uma tarefa já feita dá o XP dela no dia da edição.
- **L2:** a tarefa tem identidade própria; trocar o período ou excluir e criar de novo não rende XP no mesmo trecho.
- **L3:** o histórico mostra conquistado, incompletude, queda e saldo.
- **L5:** o que foi concluído hoje não muda com edições, e tirar uma tarefa pendente não faz o dia virar perfeito.
- Banco v12 (store `gameJournal`).
- **Testes** (`npm test` completo): 692 de unidade e 250 no navegador.

**RPG, Etapa 1: atributos, experiência e progressão (21/12/2026), no ramo `jogo/progressao`, concluída; as etapas seguintes foram autorizadas por Henrique.** Nada enviado ao GitHub nem publicado (versão continua 0.6.0-dev.5). Plano, resultado e limitações: `docs/rpg-etapa1-plano.md`; regras: `docs/jogo.md`.
- **Dia fechado:** o que cada dia valeu fica gravado na virada (banco v11, store `gameDays`, no backup). Mexer na Rotina não muda mais o passado.
- **Curvas novas:** nível 150 + 10 por nível; atributo 50 + 10 por nível. Quem já jogava mantém nível e XP.
- **Seis atributos**, um por atividade, com o campo "Evolui" nos itens da Rotina (Disciplina por padrão).
- **Tela Evolução** (barras, radar, histórico) e a Casa com os atributos no lugar de Força e Foco.
- **Auditoria (21/12, 22:45):** as mudanças ficavam escondidas dentro da Casa e o HTML não abria sem armazenamento. Agora há um cartão Evolução no Início, o atributo aparece em cada item da Rotina e o HTML funciona em qualquer forma de abrir (plano, seção 11).
- **Testes** (`npm test` completo): 650 de unidade e 233 no navegador, todos passando.
- **Próxima etapa** (missões secundárias) só com autorização.

**Jogo: monstros vivos — fase 2, piloto (17/12/2026), no ramo `jogo/monstros-vivos`, aguardando a avaliação de Henrique.** Nada publicado (versão continua 0.6.0-dev.5); `main` e site intactos. Plano: `docs/superpowers/plans/2026-12-16-monstros-fase2.md`; medidas, limitações e achados: `docs/monstros-animacao.md`, seção 16.
- **Esqueleto, slime e lobo com quadros próprios**, montados só com pedaços dos desenhos oficiais e conferidos quadro a quadro (`npm run test:arte`); espelhados pelo motor para olhar o herói.
- **Lobo:** galope, trote, derrapagem e guarda na entrada; espera rosnando e arranhando; ataque com preparação, salto, mordida e pouso; ganido; derrota com as patas cedendo; fuga.
- **Cobrança no app:** os monstros de ontem atacam o herói um por vez, o dano sai no quadro do golpe e cada um sai de cena.
- **Eventos no primeiro quadro** passaram a disparar (a corrida do lobo, o ganido e a queda do esqueleto ficavam sem efeito).
- **Testes no app real** (`tests/e2e/game-monstros.test.ts`) com um backup sintético restaurado pela tela de backup.
- **Para decidir:** monstro vizinho desenhado no lugar do que está sendo derrotado; lobo encostando no esqueleto na cobrança; importar backup não atualiza a Rotina até reabrir o app (já existe na `main`).

**Jogo: monstros vivos — fase 1, base técnica (16/12/2026), no ramo `jogo/monstros-vivos`, aguardando a avaliação de Henrique.** Nada publicado (versão continua 0.6.0-dev.5). Documento: `docs/monstros-animacao.md`; plano: `docs/superpowers/plans/2026-12-16-monstros-fase1.md`.
- **Lembrança guardada no aparelho** (store `meta`, fora do backup, banco sem versão nova): uma entrada por encontro e por dia, também depois de fechar o app; o dia vira às 04:00; golpe lembrado mesmo com a tarefa feita em outra aba ou com o app fechado.
- **Diretor do encontro** que vive o dia inteiro, fora da cena recriada: um ato por vez, botão "Pular apresentação", "reduzir movimento" respeitado.
- **Atores com 7 estados** (hidden, spawn, entrance, idle, attack, hit, defeat), ainda com a pose oficial (os quadros novos são da fase 2).
- **Nova classificação:** dieta = slime, cogumelo, flor, morceguinho, chama azul; rotina = esqueleto, fantasma, aranha, morcego (+ zumbi com a arte); treino = lobo, javali, goblin, diabrete.
- **Ferramenta de rig e verificação de identidade** (`tools/animacao/`, `npm run test:arte`), testada com defeitos de propósito.

**Jogo, animação: Etapa 1 — infraestrutura e cenário (16/12/2026), versão 0.6.0-dev.5.** Pedido "ASCEND — Etapa 1". Tudo em `docs/animacao.md`.
- **Infraestrutura** (`src/features/game/anim/`):
  - relógio do jogo com congelamento no impacto;
  - clipes com ritmo próprio (quadros por segundo ou duração por quadro), em loop, uma vez ou vai e volta, com eventos de quadro;
  - máquina de estados com prioridade, quadro mínimo, fila e transição automática;
  - câmera com tremor inteiro;
  - efeitos com limite de partículas;
  - ambiente e cenário vivo;
  - o roteiro do combate;
  - a tela repinta no ritmo que pede: 60 no combate, 24 com o ambiente, 0 parado.
- **Cenário:**
  - a arte aprovada montada em pé (árvore e estandarte à esquerda, lampião e arco à direita, praça embaixo) só com pedaços dela mesma, por `tools/arte/cenario.py`;
  - deitada no computador;
  - 2 pixels do aparelho por pixel do cenário no celular de 1080 (eram 5 na arena antiga).
- **Ambiente:** copa, estandarte e trepadeira no vento; nuvens andando; chama e luz do lampião; fogueira com brasas; vaga-lumes; folhas caindo.
- **Combate:** corte azul, congelamento de 90 ms no impacto, tremor discreto, faíscas, poeira, "+N XP" e o monstro se desfazendo nos próprios pixels; surgir com os pixels se montando; dano com faíscas vermelhas.
- **Saiu:** o sobe e desce e os tremores de imagens paradas (animação falsa); a arena antiga; os extras além da fogueira.
- **Testes** (`npm test` completo):
  - `game-anim.test.ts` e `game-scene.test.ts`, novos (cada pixel do cenário conferido contra o original);
  - desempenho e "reduzir movimento" no navegador.

**Jogo, personagens das pranchas (16/12/2026), versão 0.6.0-dev.4.** Pedido de 15/12 (biblioteca de personagens) com as decisões de 16/12. Detalhes em `docs/jogo.md`, seção "Personagens e arte".
- **Arte:**
  - herói, NPCs, 13 monstros, 3 chefes, 6 bichinhos, itens e extras recortados das pranchas do Henrique, pixel a pixel;
  - originais intocados em `art/referencias/`; recorte em `tools/sprites/cortar.ts`;
  - brilho translúcido no lobo espiritual, na chama azul e no lich;
  - bichinhos na metade do tamanho.
- **Cenário:** arena nova ao entardecer (`tools/arte/arena.py`, só cores da paleta).
- **Combate:**
  - monstros por área, sem repetir na mesma onda quando dá; duas fileiras alternadas;
  - surgem do chão na primeira visita do dia;
  - quando um é derrubado, o herói anda até ele e ele afunda.
- **Regras:**
  - chefe a cada 10 níveis alcançados (golem, dragão, lich, em rodízio), derrotado com um dia limpo;
  - moedas por nível e por chefe.
- **Lojinha** (botão abaixo da casinha):
  - 9 bichinhos com os preços combinados; o comprado pode acompanhar o herói;
  - capivara, panda e biscoito ficam "Em breve" (sem desenho nas pranchas).
- **Interface:** roxa e dourada, fonte própria com acentos; Casa com chefes derrotados e próximo chefe; áreas de toque de pelo menos 44 px CSS em qualquer aparelho.
- **Testes** (`npm test` completo, 727 aprovados):
  - `tests/unit/game-sprites.test.ts` (novo): originais intactos e todo pixel igual à prancha;
  - `tests/unit/game-pixel.test.ts` refeito;
  - `tests/e2e/game.test.ts` com a lojinha e a quarta tela;
  - as descrições das telas ganharam moedas e chefes.

**Jogo, J2 refeita (15/12/2026), versão 0.6.0-dev.3.** Atende ao pedido depois da primeira prévia (detalhes em `docs/jogo.md`).
- O combate ocupa a tela inteira. A espada e a casinha são botões no desenho e abrem o Equipamento e a Casa, que também são telas de jogo, com botão de voltar.
- Arte nova no estilo da imagem de referência:
  - cenário: céu de dia, nuvens, montanhas, pinheiros, campo com flores, estrada e chão de pedras;
  - herói de cabelo espetado e capa;
  - orc com porrete, goblin e gosma;
  - sombreado e contorno automáticos.
- Tocar num monstro mostra a tarefa e leva à aba dela.
- Testes:
  - Chrome: `tests/e2e/game.test.ts` refeito com 7 testes (tela cheia, monstro e painel, os dois botões, offline, toques e nitidez, console);
  - unidade: 6 testes em `tests/unit/game-pixel.test.ts` (palco, posições, sprites, fonte).

**Jogo, etapa J2: a aba Jogo (15/12/2026), versão 0.6.0-dev.2.** Quinta aba da navegação, em pixel art desenhada em código (detalhes em `docs/jogo.md`). Ainda sem animações (é a J3).
- **Onda de hoje:** cena com herói e inimigos, placar, XP, vida, Força, Foco, lista de inimigos e as últimas ondas.
- **Atalhos:** a espada abre o Equipamento; a casinha abre a Casa (nome, nível, vida e XP).
- As outras abas não mudaram; a barra de navegação ganhou o quinto item.
- Testes: 7 novos no Chrome (`tests/e2e/game.test.ts`): primeiro acesso, hábito derrubando inimigo, os dois atalhos, offline, layout no celular e console limpo. A navegação e a responsividade passaram a contar a quinta aba.

**Jogo, etapa J1: regras (15/12/2026), versão 0.6.0-dev.1, banco v10.** Escopo aprovado no artefato "ASCEND — Escopo do Jogo"; as regras que o código segue estão em `docs/jogo.md`. Ainda não tem tela (é a J2).
- `src/domain/game/`:
  - `rules.ts`: valores, escada de materiais e tamanho dos recordes;
  - `engine.ts`: simulação dia a dia (XP, nível, vida, armadura, queda);
  - `ledger.ts`: lê Rotina, Treino e Alimentação sem mudar nada;
  - `record.ts`: o registro do jogo.
- Store `game` (v10): só o dia em que o jogo começou e o que a tela já mostrou. Os pontos são recalculados do histórico. O registro entra no backup; um backup antigo entra sem ele.
- Testes:
  - 21 unitários, que cobrem regras, simulação, cada aba e backup; foram conferidos quebrando cada regra de propósito;
  - 1 no Chrome: banco v9 → v10 e registro no backup.

**Dieta pronta "Dieta em busca do shape" (15/12/2026), versão 0.5.0-dev.3.** Fica em Alimentação → Dietas, como cartão, igual às outras duas.
- **Refeições:** Café da manhã 07:30, Almoço 12:00, Pré-treino 13:00, Pós-treino 16:00, Jantar 20:00 e Ceia (opcional) 21:30. Não tem lanche da manhã.
- **Quantidades do texto:** 50 g de pão (1 unidade) e 2 ovos. Os 238 ml de café com leite viram 119 g de leite e 119 g de café, porque a tabela não tem a mistura. Essa divisão fica "a conferir".
- **Trocas do texto:**
  - café: pão (pão de forma, tapioca, cuscuz), ovos (frango, queijo, leite), café com leite (leite puro, vitamina) e banana (morango);
  - almoço e jantar: carboidrato, feijão (lentilha, ervilha) e proteína.
  - As trocas sem quantidade no texto têm a mesma energia do original.
- **"Escolher uma opção"** (pré-treino, pós-treino e ceia): a primeira opção da lista é a refeição, e as outras viram opções da refeição inteira.
- **"A conferir":** tudo o que o texto não deu em quantidade usa a medida da tabela. O recheio do "sanduíche" do pós-treino é queijo.
- **Orientações gerais:** não entram, porque a dieta no app não tem campo de texto.

**Descanso mínimo de 2 min (14/12/2026), versão 0.5.0-dev.2, banco v9.** Desenho: `docs/treino-descanso.md`.
- **Pedido:** "3 min para exercícios pesados e um limite mínimo de 2 minutos". Os pesados são os que você já deixou com 3 min: supino reto, remada cavalinho, os dois hacks, leg press, supino deitado articulado e búlgaro. Continuam em 3 min.
- **Editor da ficha e Ajustes:** não aceitam menos de 120 s. Exercício novo começa com 2 min. Os atalhos agora são 2 min, 2 min 30 s, 3 min e 4 min.
- **Migração v9:**
  - o que estava abaixo de 2 min sobe para 2 min: fichas, última configuração, padrão e treino em andamento;
  - não mudam o que já tinha 2 min ou mais (o supino inclinado continua com 2 min 30 s), os treinos concluídos nem o primeiro exercício de um bi-set.
- **Rotina pronta do Lyfta:** entra com no mínimo 2 min.
- **Prévia do backup:** as linhas da Rotina aparecem com nome em português.
- **Seu backup de 14/12:** testado no app publicado. Ele entra inteiro, com dieta, refeições do dia, ficha e o Push de hoje.

**Publicação na Netlify (14/12/2026), autorizada pelo dono:**
- caminho: repositório no GitHub ligado ao site `ascend-v0` (https://ascend-v0.netlify.app); cada envio para a `main` gera o build lá (opção C de `docs/PUBLICACAO.md`, `netlify.toml` original);
- o primeiro build falhou porque o Bun da Netlify (1.3.12) seguia os `paths` do `tsconfig.json` e empacotava os tipos de `types/react` no lugar do React;
- conserto: o plugin "pacotes-reais" em `tools/build.ts` aponta React e React DOM para os arquivos reais em `node_modules`, qualquer que seja a versão do Bun. O JS gerado é idêntico ao já testado. `npm test` passou inteiro: 470 testes unitários e 188 no Chrome.

**Aviso do treino e recordes (14/12/2026): implementado e testado, aguardando sua avaliação.** Desenho e plano: `docs/treino-aviso-recordes.md`.
- **Aviso (opção B):**
  - nos dias de treino da ficha ativa, a partir das 14:00, um cartão aparece no alto de qualquer tela (menos durante o treino);
  - ele traz o anel rosa da semana (feitos ÷ planejados, ex.: 1/5), "Hoje: Pull", "Começar treino" e "Agora não" (vale até o próximo dia de treino);
  - some com treino feito ou em andamento.
- **Ajustes → Aviso do treino:**
  - Ligado/Desligado e o horário;
  - "Adicionar à agenda do celular" baixa `ascend-treinos.ics`: um lembrete semanal por dia da ficha, com alerta na hora;
  - notificação com o app fechado só pela agenda, porque o app é offline e sem servidor.
- **Recordes (PR):**
  - **carga:** a maior já registrada;
  - **repetições:** mais do que nunca com a mesma carga; sem carga, mais repetições;
  - **tempo:** mais segundos;
  - a primeira vez num exercício, aquecimento e série sem registro não contam.
- **Onde os recordes aparecem:**
  - ao concluir a série, "Bateu PR em <exercício>: …", uma vez por exercício e tipo, sem repetir ao recarregar;
  - no fim do treino e no detalhe do histórico, "N recordes neste treino";
  - em Treino → Semana, no fim, **Recordes**: total e lista com data, mais recentes primeiro.
- **Como são calculados:** do histórico, sem gravar nada novo (os treinos antigos entram).
- **Banco v8** (aditivo, também nos backups): preferências do treino ganham `reminder` (ligado, 14:00).
- **Defeitos achados pelos testes e corrigidos:**
  - ponto e vírgula sem escape no arquivo de agenda;
  - Ligado/Desligado só mudava depois de gravar (agora muda no toque);
  - a caixa de marcar tinha alvo de toque de 22 px (virou o controle Ligado/Desligado, como os outros ajustes).
- **Testes:** completos, rodados: tipos, 470 de unidade, build e 188 no Chrome, sem falha. Novos: 12 de unidade (recordes, aviso, agenda, v8) e 10 no Chrome.
- **Prévia** e `ASCEND.html` atualizados. Sem commit.

**App em arquivo HTML (13/12/2026): gerado e testado.**
- **O pedido:** "Me mande o app em arquivo HTML".
- **Como gerar:** `npm run build:html` gera `dist-html/ASCEND.html` (1,6 MB), um arquivo só, a partir do build normal (`tools/single-html.ts`). Dentro dele vão script, estilo, Fira Sans, ícone, biblioteca de exercícios e licenças.
- **Segurança:** a CSP continua estrita. Script e estilo entram só pela impressão digital (sha256), sem 'unsafe-inline' e sem nenhum endereço de fora. A ferramenta para se achar algo que não dá para embutir com segurança.
- **No app, só uma mudança:** `src/app/embedded.ts`. A biblioteca e os links de licença leem o conteúdo embutido quando ele existe; na versão normal, nada muda.
- **Limites do arquivo:**
  - sem service worker e sem instalação, que exigem endereço http/https;
  - os dados ficam no navegador onde o arquivo foi aberto, separados do app instalado.
- **Testes:** completos, rodados: tipos, 458 de unidade, build e 178 no Chrome, sem falha. Novos: 5 no Chrome, abrindo o arquivo direto do disco (sem erro de segurança, fonte, dados após recarregar, biblioteca, licença).
- Sem commit.

**Dieta de férias (13/12/2026): implementada e testada, aguardando sua avaliação.**
- **O pedido:** criar a versão de férias do mesmo jeito que a primeira.
- **O que entrou:** um segundo cartão "Dieta pronta" cria "Dieta de férias — Hipertrofia". Horários: 08:00, 10:30, 12:30, Pré-treino 14:30, 17:30, 21:00. Fica ≈ 2.104 kcal e 143 g de proteína por dia.
- **Trocas por alimento** onde o texto aponta o alimento:
  - pão integral, omelete e vitamina no café;
  - no almoço: macarrão, batata inglesa, batata-doce e mandioca para o arroz; carne bovina, lombo e ovos para o frango.
- **Opções da refeição inteira** onde o texto lista pratos:
  - panqueca de banana e aveia no café;
  - as quatro do lanche, do pré-treino, do jantar e da ceia.
- **Pratos que a tabela não tem** entram pelos ingredientes, marcados "a conferir": panqueca, purê (batata cozida), escondidinho (frango desfiado + mandioca) e ovo mexido (ovo cozido).
- **O cartão** agora lista de onde são as opções da refeição inteira, em vez de dizer sempre "da Ceia".
- **As duas dietas convivem.** A de férias não vira a ativa se já existe uma: para trocar, é o "Usar como dieta ativa" que já existe, e o histórico dos dias fica.
- **Testes:** completos, rodados: tipos, 458 de unidade, build e 173 no Chrome, sem falha. Novos: 3 de unidade e 1 no Chrome.
- **Prévia** atualizada. Sem commit.

**Dieta pronta e trocas de alimento (13/12/2026): implementado e testado, aguardando sua avaliação.** Desenho e plano: `docs/dieta-trocas.md`.
- **A dieta:** o cartão "Dieta pronta" em Dietas cria "Hipertrofia e alimentação equilibrada", com as 6 refeições e os horários do texto, as trocas e as opções da refeição inteira (Ceia e iogurte do Lanche da manhã). Fica ≈ 2.143 kcal e 153 g de proteína por dia (catálogo TACO/TBCA).
- **"A conferir":** 15 alimentos sem quantidade ou preparo no texto (arroz, feijão, carnes, legumes, aveia, iogurte, mamão, ovo) usam uma medida da tabela e levam a etiqueta. Ela sai quando ele muda a quantidade no editor da dieta.
- **No Dia:** tocar num alimento com ⇄ abre as trocas (a da dieta e as outras, com kcal, macros e a diferença de proteína). A troca entra no mesmo lugar, só naquele dia. Na Ceia, "Opção da refeição" troca tudo. "Feito" marca a refeição; o check aparece na lista.
- **Quantidade da troca:** a do texto quando ele diz (2 fatias, 1 banana). Senão, a mesma energia do original, arredondada em meia unidade/fatia ou a cada 5 g.
- **Editor da dieta:** "Trocas (N)" embaixo de cada alimento tira e adiciona trocas; a busca já vem com a quantidade equivalente. As opções da refeição inteira aparecem e podem ser tiradas.
- **Banco v7** (aditivo, também nos backups antigos): itens da dieta ganham trocas e marca; refeições ganham opções; itens do dia guardam de qual item da dieta vieram.
- **Defeito achado e corrigido:** num salto de várias versões numa vez só (ex.: banco v3 → v7), a regravação da v7 lia os registros antes da v4 terminar e apagava o trabalho dela. Agora as regravações da mesma store se juntam, na ordem das versões. O teste do Chrome que pegou isso falhava antes e passa depois.
- **Testes:** completos, tipos, 455 de unidade, build e 172 no Chrome, sem falha. Novos: 19 de unidade (trocas, migração, dieta pronta contra o catálogo) e 8 no Chrome (dieta pronta, troca do pão, Feito, voltar ao plano, Ceia, editor, backup, tela de 360 px).
- **Fora desta etapa:** fotos do texto (vêm da internet), criar opção de refeição inteira no editor.
- **Prévia** atualizada. Sem commit (o ⋯ de excluir dieta também segue sem commit; há um patch só dele).

**Excluir dieta à vista (13/12/2026): implementado e testado, aguardando sua avaliação.**
- **O pedido:** ter a opção de excluir dieta.
- **O que havia:** "Excluir dieta" já existia, mas só no fim da tela da dieta, abaixo das refeições, fora da vista.
- **O que mudou:** um botão "⋯" (Opções da dieta) ao lado do nome, no alto da tela, abre Renomear, Duplicar dieta e Excluir dieta. Excluir continua pedindo confirmação. Os botões do fim da tela continuam lá.
- **Arquivos:** `src/features/nutrition/diets/DietsSection.tsx` e `Nutrition.css`.
- **Teste novo:** o "⋯" duplica uma dieta e exclui a cópia, com o botão no alto da tela, e a lista volta a ser a mesma.
- **O teste que falhava às vezes (offline da Alimentação) tem causa e correção.** A ajuda `go()` desses testes navegava logo depois de uma folha fechar. A folha ainda tirava a sua entrada do histórico um instante depois, e essa volta levava a tela para trás (6 em 60 tentativas num teste isolado). O teste offline vinha logo depois de "Cancelar" e recarregava em Alimentos. Além disso, trocar só o fim do endereço (depois do `#`) fazia a ajuda seguir com a tela anterior ainda montada. Agora `go()` espera as duas coisas (0 em 60). A correção é só nos testes; para uma pessoa a folha fecha bem antes do próximo toque. Outros arquivos de teste já esperavam do mesmo jeito.
- **Testes:** completos, rodados de novo depois da correção: tipos, 436 de unidade, build e 164 no Chrome, sem falha. O arquivo da Alimentação também passou 4 vezes seguidas com o processador ocupado.
- **Prévia** atualizada. Sem commit.

**Logo novo (13/12/2026): nos ícones de instalação.**
- **O desenho:** uma figura em salto, de braços para cima e joelho à frente, feita de fitas em menta e azul que dobram uma por baixo da outra, com brilho, sobre preto.
- **A escolha:** você pediu um logo no estilo do exemplo que mandou, com desenho próprio, e escolheu "Menta e azul" entre três opções (prévia "Logo do ASCEND").
- **Arquivos:** as fontes do desenho estão em `tools/logo/`, e `tools/icons.ts` gera a partir delas os ícones de `public/icons/` e o `public/favicon.ico`. São os mesmos nomes e tamanhos de antes, então só a imagem mudou, nenhuma tela.
- **Tamanho:** comprimidos com paleta, os ícones somam uns 80 KB.
- **Testes:** tipos, build e os testes de instalação e do app no Chrome (24) aprovados.
- **No celular:** um app já instalado pode demorar a mostrar o ícone novo. Se isso acontecer, desinstalar e instalar de novo pelo Chrome resolve.


**Rotina (13/12/2026): implementada e testada, aguardando sua avaliação.**
- Hábitos, deveres e lembretes em Diário, Semanal e Mensal, com o check que carrega e vira check, como no escopo que você aprovou ([`docs/rotina-escopo.md`](docs/rotina-escopo.md)).
- Plano em [`docs/rotina-plano.md`](docs/rotina-plano.md). Relatório logo abaixo, em "Rotina: relatório".
- O trabalho do Treino foi para o commit `fd318e0` no branch `fase-2/treino`, com a sua autorização de 13/12.
- A Rotina está no branch novo `fase-3/rotina`, criado a partir dele, e ainda sem commit.

Antes disso:

**Bonecos em 2D (12/12/2026, pedido das 16:37): implementado e testado, aguardando sua avaliação.**
- O boneco virou um desenho chapado em 2D: cores sem luz e sem sombra, contorno e câmera sem perspectiva.
- Os ângulos são fixos: Lado, Frente e Trás. O primeiro é o que mais mostra o músculo principal. Não dá mais para girar arrastando; o ângulo troca pelos botões, pelas setas do teclado ou deslizando o dedo no boneco.
- As cores ficaram fixas: o músculo principal deixou de acender no esforço, como você escolheu.
- As duas prévias foram atualizadas.

Relatório na seção "Bonecos em 2D", abaixo.

**Bonecos: músculos certos, esforço, FPS e acabamento (12/12/2026, pedido das 16:03): implementado e testado, aguardando sua avaliação.**
- **Cores:** cada um dos 28 exercícios tem o seu principal (rosa forte) e os seus secundários (rosa claro). A ajuda mostra o nome de cada músculo pintado.
- **Pintura no lugar certo:** a panturrilha só atrás da perna, os adutores na parte de dentro da coxa e o trapézio de cima entre o pescoço e o ombro.
- **Novidade:** o músculo principal acende na fase de esforço e volta a um rosa mais fundo no descanso.
- **Movimento e desenho:** o movimento ficou mais macio, as juntas do boneco ficaram arredondadas, as bordas ficaram suaves e o desenho ficou mais rápido.
- **Prévias:** as duas foram atualizadas.

Relatório na seção "Músculos certos, esforço e FPS", abaixo.

**Estética antiga de volta, com as cores novas (12/12/2026, pedido das 15:53): implementado e testado, aguardando sua avaliação.**
- O boneco voltou a ser o que você aprovou às 13:27 ("Ficou ótimo"): o mesmo corpo, a mesma luz e os mesmos ângulos. O manequim da referência (cabeça sem rosto, short preto, brilho azul) saiu.
- Ficou só a melhora das cores pedida às 13:27: rosa forte mais vivo e com a forma do músculo, rosa claro maior e mais visível, passagem suave para a pele e a legenda com as duas cores.
- As duas prévias foram atualizadas.

Relatório na seção "Estética antiga de volta", abaixo.

**Ângulos e músculos dos bonecos (12/12/2026, pedido das 12:34): implementado e testado, aguardando sua avaliação.**
- Ao girar o boneco, os músculos não somem nem aparecem de repente: cada um aparece conforme o lado dele vira para a câmera e só fica escondido quando o corpo ou um aparelho está mesmo na frente.
- As duas prévias foram atualizadas.

Relatório na seção "Ângulos e músculos", abaixo.

**Bonecos 3D dos 28 exercícios (12/12/2026): implementados, corrigidos às 10:34 e testados, aguardando sua avaliação.**
- Os 28 exercícios da rotina "Push Pull Legs e Upper Lower" têm boneco animado na ajuda do exercício, com o corpo esculpido, as cores por músculo e a câmera suave que você aprovou às 02:24.
- Correções do seu pedido das 10:34: o crucifixo inverso agora é feito de frente para a máquina, com o peito no apoio, e os aparelhos não atravessam mais o corpo nem uns aos outros.
- As duas prévias foram atualizadas: a do app e a só das animações.

Relatórios nas seções "Crucifixo inverso e física dos aparelhos" e "Bonecos 3D dos 28 exercícios", abaixo.

**Rotina do Lyfta e bonecos 3D de amostra (12/12/2026): implementados e testados, aguardando sua avaliação.**
- A rotina pronta agora é **"Push Pull Legs e Upper Lower"**, copiada do seu programa no Lyfta como está hoje. Ela traz os dias da semana: seg Push, ter Pull, qua Legs, sex Upper e sáb Lower.
- A amostra de 3 bonecos foi aprovada e virou a base dos 28 (seção acima).

**Saiyan Project — Etapa 1, integridade dos registros (11/12/2026): implementada e testada, aguardando sua avaliação.**
- Concluir uma série sem valores agora pede confirmação e fica marcado como "sem registro". Isso não entra em volume, recordes, evolução nem no Anterior.
- No primeiro treino nada vem preenchido.
- A carga sugerida vem só da mesma série, do mesmo dia, da mesma ficha. Repetições nunca vêm preenchidas.
- A evolução tem filtro por dia.

Relatório na seção "Saiyan Project — Etapa 1", abaixo. As Etapas 2, 3 e 4 não foram iniciadas. O cartão do Início (D4) não foi alterado.

**Saiyan Project (08/12/2026): implementado e testado, aguardando sua avaliação.** A rotina pronta Saiyan Project (Push, Pull, Legs, Upper, Lower) é adicionada com um toque em Treino → Fichas. O treino começa direto do dia ou do cartão da semana, registra séries e cargas, tem descanso e grava a cada toque. Histórico e evolução por exercício funcionando. Relatório completo na seção "Saiyan Project: relatório", abaixo. Para isso, uma parte da T4 e da T5 veio antes da fundação 3D e da T2/T3. A fundação 3D e as pendências de documentação da T1 continuam pausadas.

**Treino — T1 (biblioteca oficial) implementada e testada, aguardando sua avaliação (07/12/2026).** 360 exercícios com nome brasileiro, outros nomes, classificação completa, ajuda traduzida frase a frase e fonte; busca nova; créditos em Ajustes → Sobre. Um critério ficou abaixo do mínimo: **adutores (3 de 4)**, por falta de conteúdo licenciado, sem inventar exercício (decisão sua). A fundação 3D **não foi iniciada**: espera sua avaliação da T1. Relatório logo abaixo das decisões.

**07/12/2026, 15:38: decisões registradas e T1 autorizada.** Você aprovou a arquitetura 3D híbrida e a sequência T1 → fundação 3D e protótipo isolados → avaliação dos cinco → T2 e T3 → visualizador depois da T3 → expansão. As decisões T-D1 a T-D7 já estavam aprovadas. **A T1 (biblioteca) é o trabalho em curso**; a fundação 3D só começa depois da sua avaliação da T1. A R1 continua pausada (T-D1: retomar depois da T6).

**Demonstrações 3D (07/12/2026, 13:37): etapa 1 (pesquisa e viabilidade) concluída, aguardando sua avaliação.** Só pesquisa e documentação, em [`docs/demonstracoes-3d-viabilidade.md`](docs/demonstracoes-3d-viabilidade.md); nada implementado, nenhuma dependência adicionada. A T0 do Treino continua aguardando avaliação e a R1 continua pausada. Relatório logo abaixo das decisões.

**Nova direção (07/12/2026): reformulação completa do Treino.** A etapa **T0** (pesquisa, auditoria e planejamento) está concluída e aguarda sua avaliação; nada foi implementado. **A R1 (Rotina) está pausada** por sua decisão e não foi iniciada. Plano em [`docs/treino-reformulacao.md`](docs/treino-reformulacao.md), arquitetura da biblioteca em [`docs/biblioteca-exercicios.md`](docs/biblioteca-exercicios.md), fontes e licenças em [`docs/fontes-exercicios.md`](docs/fontes-exercicios.md); relatório logo abaixo das decisões.

Antes disso: **Reformulação: etapa R0 (fundação visual e fim do RPG) implementada e testada, aguardando sua avaliação. A R1 (Rotina) não foi iniciada.** Em 06/12/2026 você decidiu abandonar o RPG e reformular o app: nova identidade (preto, grafite, rosa no Treino, verde na Alimentação, roxo na Rotina), Início como painel de progresso, Treino mais simples de consultar e editar, Alimentação com seleção de alimentos mais direta e Rotina como checklist. Plano completo em [`docs/reformulacao.md`](docs/reformulacao.md); resumo logo abaixo.

Antes disso: Fase 2 (Treino), etapas A (dados) e B (fichas e exercícios) implementadas e testadas; as etapas C a E estão suspensas pela reformulação. A curadoria da biblioteca do Free Exercise DB continua pendente (o arquivo não pôde ser baixado neste ambiente).

Antes disso: Alimentação v2 implementada e testada (catálogo TACO/TBCA, medidas caseiras, alimentos próprios, dietas salvas, painel). A publicação está preparada e **não executada**: o deploy depende da sua autorização explícita.

- Branch `fase-2/treino`, criado a partir de `fase-1/alimentacao`. A versão 1 do planejamento está no commit `c7ff128`. **A revisão do planejamento e as etapas A e B não têm commit:** tudo está no diretório de trabalho, como pedido. `main` intocada. Sem repositório remoto, push, merge ou deploy.
- Versão `0.5.0-dev.1` (em desenvolvimento; era `0.4.0-dev.3` até a R0). Esquema do banco: **6** (Rotina, 13/12/2026; antes era 5, e nem a T1 nem o Saiyan Project mudaram o banco). Biblioteca: versão **2**, 361 exercícios.
- Última execução de `npm test` (13/12/2026, com a Rotina): 3 configurações de tipos, 436 testes unitários, build de produção e 163 testes no Chrome, todos aprovados. Na primeira rodada, 3 testes de backup no Chrome falharam: eles ainda esperavam o esquema 5 e as stores antigas. Foram atualizados para a versão 6, com a Rotina vazia, e a rodada completa seguinte passou inteira.
- Prévias privadas no Claude, atualizadas em 13/12/2026 (com a Rotina): a do app (versão 0.5.0-dev.1, com a rotina do Lyfta e os 28 bonecos) e a só das animações ("Bonecos 2D da sua rotina").

### Como rodar

```sh
sh tools/link-deps.sh      # ambiente sem rede: liga node_modules aos pacotes locais (com rede: npm install)
npm test                   # tipos + testes unitários + build de produção + testes no Chrome
npm run serve              # serve dist/ em http://127.0.0.1:4173, com os cabeçalhos de produção
node tools/catalog/build.ts             # regera o catálogo a partir das fontes conferidas
bun tools/exercises/build.ts            # regera a biblioteca de exercícios (ver tools/exercises/README.md)
node tools/screenshots-alimentacao.ts   # capturas em docs/capturas/alimentacao-v2
```

Publicação: [`docs/PUBLICACAO.md`](docs/PUBLICACAO.md). Fontes nutricionais: [`docs/fontes-nutricionais.md`](docs/fontes-nutricionais.md).

## Rotina: relatório (aguardando sua avaliação)

**Seu pedido (13/12/2026, 01:30):** hábitos, deveres e lembretes, divididos em diário, semanal e mensal, "sem inventar demais", com um espaço de check que tem "uma animação super bonita tipo uma tela de carregamento e no final aquilo se transforma no check".

**Antes de implementar:**
- **Escopo:** primeiro veio o escopo para debate, numa prévia privada ("Rotina: escopo do check"), com a tela de exemplo, as três animações e 8 pontos para debater.
- **Aprovação (01:59):** "Acertou em cheio o que eu queria Claude, muito bom, pode incluir!".
- **Etapas:** você escolheu Diário, Semanal e Mensal juntos (R1a + R1b). O botão para mandar lembretes à agenda do celular fica para depois de um teste no seu celular.
- **Commit:** autorizado antes de começar.

### O que você vê

- **Três abas:** Diário, Semanal e Mensal.
  - Cada aba tem um anel de progresso ("2 de 5 feitos hoje", "na semana", "no mês").
  - Quando tudo fica feito, o anel brilha uma vez e aparece "Tudo feito hoje".
- **O check (variante A):**
  - um toque: o anel enche como um carregamento, o círculo fica roxo e o check se desenha (0,9 s), com uma vibração curta no Android;
  - tocar de novo durante o carregamento cancela;
  - tocar num item feito desfaz, ao contrário e rápido.
- **"X vezes" (só no hábito):**
  - o anel aparece dividido em partes;
  - cada toque enche uma parte, e a última vira o check;
  - segurar o círculo tira uma vez.
- **Tipos:**
  - hábito, com "X vezes" de 1 a 20;
  - dever, com prazo ("até sábado", "até dia 10", "até o último dia") ou de uma vez só, com data. O de uma vez só fica na lista até ser feito, com "desde 10/12" em cinza, sem vermelho;
  - lembrete, com horário obrigatório e, no semanal e no mensal, o dia. A partir de 1 h antes do horário, ele sobe para o topo, com o horário em roxo, e fica lá até ser feito.
- **A lista não pula ao marcar:** o item feito fica com o nome em cinza.
- **Criar e editar:**
  - "+ Novo hábito, dever ou lembrete" abre a folha no período da aba aberta;
  - só o nome é obrigatório;
  - tocar no nome edita, com "Pausar" e "Excluir" (que pede confirmação).
- **"⋯" no topo:** "Reordenar o Diário" (ou o Semanal ou o Mensal) e "Pausados", com "Retomar".
- **Início:** o cartão "Rotina de hoje" mostra o Diário de hoje, com porcentagem, barra e até três pendentes ("Faltam: …").
- **Viradas:** o dia vira às 04:00, a semana no início escolhido nos Ajustes e o mês no dia 1. Com o app aberto, a lista troca sozinha.

### Por dentro

- **Domínio** em `src/domain/routine/`: períodos, o que aparece, ordem, progresso, rótulos e validação.
- **Dados:**
  - migração **v6**, que só cria as stores `routineItems` e `routineChecks`;
  - repositório `routineRepository.ts`. Das marcações, lê só as do dia, da semana, do mês e as de uma vez só;
  - backup: os dois entram, com validação e verificação de marcação sem item.
- **Tela** em `src/features/routine/`. O check (`CheckButton.tsx`) usa a Web Animations API, sem biblioteca. O estado é gravado no toque, e a animação é só o caminho até ele.
- **Fora (como no escopo):** pontos, sequências, punição, categorias, IA, tela de histórico, notificação com o app fechado (exige servidor) e, por ora, o botão da agenda.

### Testes

- **Unitários:**
  - `routine-domain` (33 testes): viradas de dia, semana e mês, visibilidade, ordem, lembrete perto da hora, uma vez só, "X vezes", rótulos exatos, validação e edição depois de marcar;
  - `backup-routine` (4 testes);
  - os testes de backup antigos foram atualizados com as duas stores novas, vazias.
- **No Chrome:**
  - `routine.test.ts` (12 testes):
    - criar e validar;
    - marcar, cancelar no meio e desfazer;
    - "Tudo feito";
    - 3× e segurar;
    - Mensal e uma vez só;
    - editar, pausar e retomar, reordenar e excluir;
    - recarregar e o cartão do Início;
    - layout em 360, 390, 768 e 1280 px;
    - "reduzir movimento";
    - nenhum erro;
  - `routine-data.test.ts` (3 testes): migração v5 → v6 sem tocar no resto e o repositório;
  - os testes que conferem a versão do banco passaram de 5 para 6. O de migração v4 → v5 continua testando exatamente a v5.
- **Suíte completa:** 436 unitários, build e 163 no Chrome, todos aprovados (ver "Estado atual").

### Riscos

- **Vibração:** depende do aparelho. Alguns Android, em modo silencioso, não vibram.
- **Lembretes:** com o app fechado, não avisam. É o limite combinado no escopo.

## Últimas mudanças do boneco: relatório (avaliado: "agora tu amassou")

**Seu pedido (12/12/2026, 18:56):** "Vamos melhorando aos poucos, eu ainda acho que a qualidade pode melhorar, e o aspecto de mexer na tela eu quero que volte, eu quero que os músculos estejam mais visíveis, essas são as últimas mudanças, se conseguir, faça a imagem com alta resolução 4k. Os aspectos do personagem suaves e limpos, músculos visíveis e movimentos fluídos, setas indicando onde o movimento vai e vem, rosa forte e rosa fraco como já havia dito."

### Desenho na placa de vídeo (qualidade, lisura e 4K)

- O boneco agora é desenhado pela **placa de vídeo** (WebGL 2), com código do próprio app (`src/features/training/library/demoGL.ts`), sem biblioteca, sem rede e sem mudar a política de segurança. As peças, a profundidade e a pintura dos músculos são as mesmas do desenho no processador.
- **Bordas lisas:** o boneco é calculado em até **2× a resolução da tela** e reduzido pela média dos pixels, o que tira o serrilhado. No celular, a tela de 1080 px vira um cálculo de 2160 px; em telas maiores, o cálculo vai até **3840 px de largura (4K)**.
- **Sobre o 4K:** a tela do celular tem uns 1080 px de largura, então 4K "de verdade" não aparece nela. A resolução extra é usada para alisar as bordas.
- **Contorno liso por fora das peças**, com espessura constante. Cabos muito finos ficam sem contorno, para não parecerem grossos.
- **Fluidez:** se os quadros começarem a atrasar, o cálculo desce um passo (2× → 1,5× → 1× → 0,75× → 0,5×); quando sobra tempo, sobe de novo.
- **Sem placa de vídeo** (ou se ela falhar), o app volta sozinho para o desenho no processador, como antes (até 1080 px).

### Músculos mais visíveis

- O rosa tem **borda nítida e lisa**, um pouco maior que antes, e uma **linha mais escura em volta**, que deixa a forma de cada músculo clara. Continua o rosa forte no principal e o rosa claro nos secundários.
- **Linhas finas nos músculos do corpo inteiro** (abdômen, peitoral, coxas, braços), onde o músculo sai do corpo, como num desenho. Elas nunca aparecem na borda do boneco contra o fundo.

### Giro arrastando de volta

- **Arrastar** o dedo para os lados gira o boneco junto com o dedo; ao soltar, ele continua girando um pouco e para. Um toque curto não gira. A rolagem da página continua funcionando ao arrastar para cima e para baixo.
- Os botões **Trás, Lado e Frente** levam até o ângulo numa passagem suave de meio segundo, pelo caminho mais curto.
- **Setas do teclado:** giram 30° por vez.
- Com "reduzir movimento", tudo muda na hora, sem passagem e sem embalo.

### Setas de ida e volta

- A trajetória tracejada ganhou **uma seta em cada ponta**: ela mostra para onde o movimento vai e para onde volta.
- A seta do sentido de agora fica cheia e maior; a outra, mais apagada. O ponto mostra onde o movimento está.

### Velocidade

- **Computador de testes:** ele não tem placa de vídeo, e o Chrome dos testes imita uma no processador. Ali o cálculo desce até 0,5× (486 px) e fica em 28–33 fps com um boneco na tela.
- **Celular:** a placa de vídeo de um celular é muitas vezes mais rápida que essa imitação. Mas não consegui medir num celular de verdade; a resolução que ele alcança depende do aparelho.

### Testes

- **Unitários novos** (`training-demo-turntable.test.ts`, 7 testes):
  - o arraste gira no sentido do dedo;
  - um toque curto não gira;
  - o embalo vai parando;
  - os botões levam até o ângulo pelo caminho mais curto;
  - as setas somam 30° por vez;
  - arrastar interrompe a passagem;
  - com "reduzir movimento", tudo muda na hora.
- **No Chrome, novo** (`training-demo-gl.test.ts`, 8 testes):
  - o Chrome dos testes desenha pela placa de vídeo, em 2× a resolução;
  - em 6 exercícios e ângulos, o desenho da placa é comparado com o do processador. A silhueta coincide, a menos de 3 px, e o rosa forte e o rosa claro ficam nos mesmos lugares (mais de 85% a 90% dos pixels a até 3 px).
- **No Chrome, atualizado** (`training-demos.test.ts`):
  - o boneco do app é desenhado pela placa;
  - pausado, não muda;
  - os botões levam aos ângulos;
  - as setas giram e voltam ao mesmo ângulo;
  - um toque curto não gira;
  - arrastar gira e o embalo termina.
  - Como a resolução do cálculo se ajusta durante o teste, a comparação de "mesmo ângulo" aceita até 1% de pixels diferentes. O teste continua exigindo que o desenho mude ao girar.

- **Suíte completa** (`npm test`):
  - 3 configurações de tipos, **399 testes unitários** e build aprovados;
  - no Chrome, **147 de 148**. Falhou de novo "tudo continua depois de recarregar, inclusive offline" (Alimentação), por tempo esgotado. É a instabilidade de antes, sem relação com o boneco: rodando o arquivo inteiro de novo, passaram 19 de 19.

### Riscos

- **Celular:** não foi medido num aparelho de verdade. Num celular com placa de vídeo fraca, a resolução desce para manter a fluidez.
- **Primeira demonstração:** o primeiro boneco aberto pode levar uma fração de segundo a mais, enquanto a placa de vídeo prepara o desenho.
- **Desenho sem placa de vídeo:** quando o app volta para o processador, o boneco fica sem as linhas dos músculos e com a borda do rosa suave, como antes.

## Boneco mais fino e 1080p: relatório (substituído pelo de cima na resolução)

**Seu pedido (12/12/2026, 18:28):** "Deixa o personagem mais fino, ele tá muito largo, e se puder melhora qualidade da imagem para 1080p".

### Corpo mais fino

- **Tronco** (raios em metros): quadril 0,10 → 0,09; cintura e peito 0,092–0,100 → 0,088–0,096; ombros 17 cm → 13 cm entre os centros. Glúteos, oblíquos, dorsais, peitorais e trapézios acompanharam.
- **Braços:** braço 0,050–0,038 → 0,044–0,034; antebraço 0,044–0,028 → 0,039–0,026; bíceps, tríceps e as três cabeças do deltoide menores e mais perto do osso.
- **Pernas:** coxa 0,088–0,056 → 0,080–0,052; perna 0,050–0,032 → 0,046–0,030; quadríceps, adutores, isquiotibiais e panturrilha acompanharam.
- **Física:** `collision.ts` agora usa as medidas novas. Com o corpo mais fino, duas almofadas ficaram a 1,7 cm e 2,1 cm do corpo (o limite do teste é 1,5 cm): a da elevação lateral na máquina e a dos ombros do abdominal deitado. As duas chegaram 1 cm mais perto; o teste não mudou.

### Imagem em até 1080p

- O canvas usa até 3× a densidade da tela, com no máximo 1080 px de largura (antes, no máximo 2×, com uns 480 px no celular).
- **Resolução que se ajusta:** o boneco começa em 1080 px. Se o aparelho passar de 15 ms por quadro, a resolução desce 10% por vez, até a metade (o mesmo de antes); quando sobra tempo, volta a subir. Assim o boneco fica nítido em aparelho rápido e continua fluido em aparelho lento.
- Contorno, grade, tracejado, ponto e setas engrossam junto com a resolução.
- Para caber em 1080p, o desenho ficou mais rápido: a pintura dos músculos testa primeiro uma esfera em volta de cada área, e o modo chapado pula cálculos de luz que não usa.

### Velocidade (computador de testes, celular simulado de 390 px com 3× de densidade)

- Tempo do desenho por quadro, em 972×729: supino 31 ms, leg press 40 ms, stiff 22 ms na resolução cheia; 8 a 10 ms com 60%.
- No Chrome, com um boneco na tela: 55 a 58 fps. Com dois bonecos na tela ao mesmo tempo (só acontece na prévia das animações): 31 a 39 fps.
- Neste computador, a resolução fica entre 60% e 70% (cerca de 600–700 px de largura). Num celular mais rápido, sobe mais.

### Testes

- **Tipos e unitários:** 3 configurações de tipos e 392 testes aprovados (incluindo os 125 de física e os 37 de desenho).
- **Build:** aprovado.
- **Chrome:** 139 de 140 na rodada completa. Falhou "tudo continua depois de recarregar, inclusive offline" (Alimentação), por tempo esgotado. É a mesma instabilidade de antes, sem relação com os bonecos; rodando o arquivo inteiro de novo, 19 de 19 passaram.

### Riscos

- A resolução real depende do aparelho; o "1080p" é o teto, não garantia.
- Num celular lento, a resolução pode ficar na metade, igual a antes.

## Bonecos em 2D: relatório (substituído pelo de cima no corpo e na resolução)

**Seu pedido (12/12/2026, 16:37):** "Deixa o boneco mais 2D, o 3D infelizmente não deu muito certo". Suas respostas: **chapado, com ângulos fixos**; e o rosa forte **com cor fixa** (sem acender no esforço).

### Visual

- **Chapado:** o corpo, o rosa e os aparelhos não têm luz nem sombra; cada um tem uma cor só.
- **Contorno de 2 pixels:** separa o que fica na frente do que fica atrás (por exemplo, o braço na frente do tronco) e marca a silhueta.
- **Lado de lá:** visto de lado, o braço e a perna do lado de lá ficam num cinza (ou rosa) mais escuro, como numa ilustração. De frente ou de costas, os dois lados ficam no mesmo tom.
- **Sem perspectiva:** a câmera fica dez vezes mais longe, com zoom equivalente, então o tamanho das coisas não muda com a distância, como num desenho.
- **Ângulos fixos:** Lado, Frente e Trás, em 0°, 90°, 180° ou 270° (as diagonais saíram). Para cada exercício, o primeiro ângulo é o que mais mostra o músculo principal; abdominal deitado e supinos ficam um pouco mais de cima, para mostrar o músculo.
- **Mantidos:** os músculos de cada exercício (principal e secundários), a pintura no lugar de cada um, o movimento sem tranco, a grade do chão, a sombra e a trajetória em rosa.

### Interação

- **Sem giro:** arrastar não gira mais o boneco, e a troca de ângulo acontece na hora, sem animação de giro.
- **Como trocar o ângulo:**
  - pelos botões Lado, Frente e Trás;
  - pelas setas do teclado: direita para o próximo, esquerda para o anterior, voltando ao começo depois do último;
  - deslizando o dedo no boneco: para a esquerda, o próximo; para a direita, o anterior. Toques curtos não trocam.
- **Texto do boneco** (para leitor de tela): "Use as setas do teclado ou deslize para trocar o ângulo."

### Saiu

- **O rosa forte que acendia no esforço:** saíram os níveis de esforço das demonstrações, a função que calculava o esforço a cada instante, os testes dela e o aviso na legenda.

### Velocidade

- **Computador de testes:** de 8 a 12 ms por quadro (antes, de 13 a 16; no começo do dia, de 17 a 24). Sem luz, o desenho não calcula sombra nem emendas.
- **Chrome sem tela, com dois bonecos animando ao mesmo tempo na prévia:** de 51 a 60 quadros por segundo (antes, de 28 a 59).

### Testes

`npm test` completo: 3 configurações de tipos, 392 testes unitários, build e 140 testes no Chrome, todos aprovados.

**Trocados, porque a regra mudou:**
- **Por exercício** (`training-demo-raster`, 28 testes):
  - os ângulos são exatamente Lado, Frente e Trás;
  - ficam em múltiplos de 90°, com Frente e Trás opostas;
  - o primeiro é o que mais mostra o músculo principal entre os três, e o músculo aparece bem nele.
  - Continua valendo que o rosa não salta entre ângulos vizinhos.
- **No Chrome:**
  - o texto do boneco mudou;
  - os botões agora são Trás/Lado/Frente no supino e Frente/Lado/Trás na rosca;
  - o teste novo de setas e deslize confere que a seta para a direita leva ao próximo ângulo e volta ao primeiro depois do último, que deslizar para a esquerda e para a direita troca de ângulo e que um toque curto não troca.
- **Teste de profundidade:** com o contorno mais largo, o teste confere que a esfera de trás aparece ao lado da da frente, em vez de olhar um pixel fixo.

**O teste instável foi corrigido.**
- **O que era:** o tamanho dos botões "+ Série" e "Tirar série" falhava às vezes.
- **Causa:** a tela era medida no meio da animação de entrada (que desce a tela 8 px). Durante a animação, o botão de 40 px media 39,9999 px, um erro de arredondamento.
- **Correção:** a medição de layout dos testes agora espera as animações de entrada terminarem.

**Outro teste ainda falha às vezes.**
- **Qual:** "tudo continua depois de recarregar, inclusive offline", da Alimentação.
- **Como falha:** numa rodada completa, passou do tempo (30 s) esperando a lista de refeições depois de recarregar sem internet. Na rodada seguinte, passou.
- **Desde quando:** já tinha acontecido antes dos bonecos em 2D. Não achei a causa.

### Riscos

- **Volume:** no desenho chapado, a forma dos músculos (peito, abdômen) não aparece dentro do corpo; o que separa as partes é o contorno e o tom do lado de lá.
- **Aparelhos na frente:** em alguns ângulos de lado, uma anilha ou um aparelho na frente cobre parte do corpo. Um exemplo é o supino visto de lado: por isso ele abre no ângulo de trás.
- **Android:** ainda não foi medido num Android de verdade.

## Músculos certos, esforço e FPS: relatório (o esforço saiu às 16:37; o resto continua)

**Seu pedido (12/12/2026, 16:03):** "Melhora a qualidade de execução e de FPS, faz um negócio legal, concerte o esquema de cores, coloque nos devidos músculos, secundários e primários. Melhore o boneco 3d". A estética continua a antiga (pedido das 15:53).

### Músculos certos (cores)

**O problema:** as cores vinham da lista da fonte de cada exercício. Muitas listas não tinham secundários; por exemplo, no voador e no crucifixo inverso nada aparecia em rosa claro. Na puxada aberta (exercício próprio), o secundário saía como "trapézio superior".

**Agora cada demonstração tem a sua classificação (`worked`), e é ela que pinta o boneco.**
- A classificação é minha, segue o padrão usado em fichas técnicas de musculação e está sem revisão profissional.
- A ajuda continua mostrando a lista da fonte em "Músculos trabalhados".
- Um teste confere que o principal da fonte sempre aparece em rosa.
- A legenda da demonstração agora mostra o nome de cada músculo pintado (Principal: …; Secundários: …).

| Exercício | Principal (rosa forte) | Secundários (rosa claro) |
|---|---|---|
| Supino reto, supino deitado articulado | Peitoral médio | Deltoide anterior, tríceps |
| Supino inclinado com halteres | Peitoral superior | Deltoide anterior, tríceps |
| Voador | Peitoral médio | Deltoide anterior |
| Crucifixo inclinado na máquina | Peitoral superior | Deltoide anterior |
| Crucifixo inverso | Deltoide posterior | Romboides, trapézio médio |
| Elevação lateral | Deltoide lateral | Deltoide anterior, trapézio superior |
| Tríceps na polia | Tríceps | — |
| Rosca direta na polia | Bíceps | Braquiorradial |
| Remada cavalinho | Romboides, trapézio médio, dorsal | Bíceps, deltoide posterior |
| Puxada aberta, remada articulada | Dorsal | Bíceps, romboides, trapézio médio, deltoide posterior |
| Pulldown braços estendidos | Dorsal | Tríceps, deltoide posterior |
| Hack (os dois), leg press, búlgaro | Quadríceps | Glúteo máximo, adutores, sóleo |
| Cadeira extensora | Quadríceps | — |
| Cadeira flexora, mesa flexora, flexora ajoelhada | Isquiotibiais | Gastrocnêmio |
| Stiff | Isquiotibiais | Glúteo máximo, eretores, adutores |
| Cadeira abdutora | Glúteo médio | Glúteo máximo |
| Panturrilha em pé | Gastrocnêmio, sóleo | — |
| Abdominal na máquina, abdominal deitado | Reto abdominal | Oblíquos |
| Bicicleta | Quadríceps | Glúteo máximo, isquiotibiais, gastrocnêmio |
| Esteira | Quadríceps, glúteo máximo | Isquiotibiais, gastrocnêmio |

**Pintura no lugar de cada músculo:** conferi cada músculo pintado sozinho, de frente, de lado e de costas. Corrigi três:
- **Panturrilha:** pintava a perna inteira, canela incluída. Agora pinta só atrás, e um pouco dos lados.
- **Adutores:** quase não apareciam. Agora pintam a parte de dentro da coxa, puxando para a frente, onde eles aparecem.
- **Trapézio superior:** aparecia só uma pontinha. Agora pinta a "rampa" entre o pescoço e o ombro.

### Novidade: o músculo principal acende no esforço

- **Como funciona:** cada fase do movimento tem um nível de esforço (`effort`, um por quadro-chave). No esforço e na contração, o rosa forte acende: mais claro, com menos sombra e mais brilho. Parado, fica num rosa mais fundo e fosco; na volta controlada, fica no meio.
- **Transição:** a passagem leva 0,3 s, sem piscar.
- **Legenda:** o texto da ajuda avisa que o músculo principal acende na fase de esforço.
- **Sem mudar a demonstração:** o rosa claro dos secundários fica fixo, para continuar fácil de distinguir.

### Execução e acabamento do boneco (com a estética antiga)

- **Movimento mais macio:** entre duas poses, o boneco acelera e freia sem tranco. A aceleração também começa e termina em zero (antes só a velocidade).
- **Juntas arredondadas:** onde duas peças do corpo se encontram (ombro e braço, coxa e quadril, cotovelo), a luz segue uma união suave das duas, e a junta vira curva em vez de vinco. É a mesma técnica do manequim, sem o resto dele (sem sombra de contato, brilho azul, short ou cabeça sem rosto).
- **Bordas suaves:** em telas densas, o boneco é desenhado a 3/4 da resolução e ampliado com suavização. A grade, a sombra e a trajetória continuam nítidas.

### FPS

- **Esferas:** cada linha da tela testa só a faixa exata que acerta a esfera (antes, um contorno aproximado).
- **Memória:** as constantes de cada peça usam memória reaproveitada entre quadros (antes, eram criadas de novo a cada quadro).
- **Resolução:** o boneco é desenhado a 3/4 da resolução, como dito acima.
- **Resultado no computador de testes:** de 13 a 16 ms por quadro (antes, de 17 a 24 ms), já contando as juntas arredondadas.
- **Resultado no Chrome sem tela, com dois bonecos animando ao mesmo tempo na prévia:** de 28 a 59 quadros por segundo (antes, de 26 a 54).
- Ainda não foi medido num Android de verdade.

### Testes

- **`npm test`:** 3 configurações de tipos, 395 testes unitários e build, aprovados.
- **Chrome (140 testes):** dois testes falharam uma vez cada, em rodadas completas diferentes:
  - "tudo continua depois de recarregar, inclusive offline", da Alimentação: passou do tempo esperando a lista de refeições;
  - um tamanho de botão na tela do treino em andamento: os botões "+ Série" e "Tirar série" mediram um pouco menos de 40 px. Esse teste derruba também os 2 de backup que vêm depois dele.
  - Nenhum dos dois toca o boneco. Rodados sozinhos e em rodadas completas seguintes, passaram. A última rodada completa no Chrome passou nos 140. Parecem depender do tempo da máquina, mas não achei a causa.
- **Novos e trocados:**
  - cada demonstração tem principal e secundários válidos, sem músculo repetido;
  - as cores seguem a classificação da demonstração;
  - o principal da fonte sempre aparece em rosa;
  - sem classificação, valem a biblioteca e depois os grupos;
  - esforço: um valor por quadro-chave, maior na força e na contração do que parado, máximo subindo no supino e nos agachamentos, e sem saltos (menos de 0,06 em 10 ms, inclusive na volta do ciclo);
  - a faixa exata das esferas não perde nenhum pixel.
- **Os testes pegam erro:** conferi que o teste "sem piscar" falha sem a transição e que o da faixa das esferas falha se a faixa for cortada.
- **Testes trocados:** os 2 testes antigos de "músculos em rosa", que exigiam a lista da biblioteca primeiro, foram trocados pelos novos, porque a regra mudou a seu pedido.

### Riscos

- **Classificação:** os músculos pintados são uma classificação minha, sem revisão profissional. Em alguns exercícios, ela é mais completa que a lista da fonte que aparece na ajuda.
- **Esforço:** o nível de esforço de cada fase também é uma escolha minha (parado, força, contração, volta).

## Estética antiga de volta: relatório (aguardando sua avaliação)

**Seu pedido (12/12/2026, 15:53):** "Pensando bem, volta a estética antiga".

### O que voltou

- **Desenho do boneco** (`demoRender.ts` e `demoRaster.ts`): voltou à versão aprovada às 13:27. Voltaram o corpo, a cabeça com nariz, a luz, o contorno e o desenho em resolução cheia.
- **Física** (`collision.ts`): voltou às medidas desse corpo.
- **Primeira vista:** o búlgaro voltou a 128°; a puxada aberta articulada e a remada articulada, a 50°.
- **Testes:** saíram os 2 testes do elipsoide, que só existia no manequim.
- **Cópia do manequim:** guardada fora do projeto, para reaproveitar se você quiser.

### O que ficou (a parte das cores do pedido das 13:27)

Entendi "estética" como o visual do boneco, e não as cores, que você tinha pedido à parte ("melhores esse sistema também"). Se quiser as cores antigas também, é só dizer.

- **Rosa forte (principal):** a luz marca mais a forma do músculo (contraste 0,5, antes 0,38) e ele ficou um pouco mais brilhante.
- **Rosa claro (secundários):** o rosa do Treino misturado com branco rosado.
- **Passagem suave:** a pele passa para o rosa numa faixa de 1,4 cm, sem borda dura. As áreas de pintura cresceram um pouco para compensar a borda suave.
- **Prioridade:** onde o principal e o secundário se encontram, vale o principal.
- **Legenda:** a ajuda mostra a legenda com as duas bolinhas de cor.

### Testes

`npm test` completo, todos aprovados: 3 configurações de tipos, 390 testes unitários, build e 140 testes no Chrome.
- Continuam passando os 124 testes de física e movimento e os testes de cor ao girar e de primeira vista, nos 28 exercícios.
- Os 2 testes do rosa continuam: a cor do músculo dentro, a pele fora, a passagem suave e o principal por cima.
- O teste da passagem suave agora compara o maior salto entre pixels vizinhos com a diferença total de cor, porque o cinza do corpo voltou a ser o antigo. Conferi que ele falha quando a borda fica quase dura.

## Estética do boneco e cores (manequim): relatório (desfeito às 15:53 a seu pedido; ficou só a parte das cores)

**Seu pedido (12/12/2026, 13:27), com 2 imagens de referência (manequim 3D de frente e de costas):** mexer só na estética do boneco, para chegar perto da referência, e melhorar o sistema de cores, porque o rosa forte e o fraco tinham ficado enfraquecidos.

### Corpo

- **Escultura em elipsoides:** os músculos agora são formas ovais (antes, bolas e tubos):
  - **tronco:** peitoral em placa; abdômen em gomos com o baixo-ventre; oblíquos; dorsais abrindo o "V"; escápulas; trapézio do meio; eretores;
  - **ombros e braços:** deltoide com as três cabeças formando uma capa; bíceps; tríceps em ferradura; antebraço grosso perto do cotovelo; mão de manequim;
  - **pernas:** quadríceps em três partes, com a "gota" perto do joelho; adutores; posteriores; joelho; panturrilha com as duas cabeças sobre o sóleo; pé com calcanhar e peito do pé.
- **Proporções:** cintura mais fina, caixa torácica mais larga, braços e pernas mais grossos. O esqueleto (tamanho dos ossos) e os movimentos não mudaram.
- **Cabeça lisa, sem rosto:** um oval com queixo, que mostra para onde o boneco olha (o nariz saiu).
- **Short preto justo:** cobre o quadril, os glúteos e o começo das coxas. Quando glúteo, quadríceps, posteriores ou adutores trabalham, o rosa aparece por cima do short. Assim nenhum músculo fica escondido.
- **Sem marcas nem textos:** as referências tinham nomes de marca no short. Não copiei nenhum.

### Desenho e luz (`demoRaster.ts`)

- **Elipsoide como forma nova,** com interseção exata.
- **Pele contínua:** perto da emenda entre duas peças do corpo, a luz segue a união suave das duas. A dobra vira curva, em vez de vinco.
- **Sombra de contato:** escurece de leve as dobras entre músculos, a axila e onde o corpo encosta no banco.
- **Luz de estúdio que acompanha a câmera:**
  - a principal, do alto à esquerda, e uma de preenchimento à direita;
  - as sombras levemente azuladas;
  - duas luzes frias de contorno por trás;
  - um brilho azul suave em volta do corpo (só do corpo; os aparelhos não brilham).
- **Desempenho:** em telas densas, o boneco é desenhado a 3/4 da resolução e ampliado. A grade, a sombra e a trajetória continuam na resolução cheia.

### Cores

- **Rosa forte (principal):** o rosa do Treino, vivo, com a luz marcando a forma do músculo.
- **Rosa claro (secundários):** o rosa do Treino misturado com branco. É bem mais claro que o forte e continua claramente rosa perto do cinza.
- **Passagem suave:** a pele passa para o rosa numa faixa de 1,4 cm, sem borda dura.
- **Prioridade:** onde principal e secundário se encontram, vale o principal.
- **Legenda na ajuda:** "Rosa forte: músculo principal; rosa claro: secundários" virou uma legenda com as duas bolinhas de cor ("Músculo principal" e "Secundários").

### Física

`collision.ts` foi atualizado com as medidas do corpo novo: o short e os volumes do bíceps, do tríceps, do antebraço, do quadríceps, dos posteriores, da panturrilha, das dorsais e da lateral do tronco. O short e o quadríceps foram ajustados até caber nos aparelhos como estão. Nenhum aparelho mudou de lugar, e os 124 testes de física e movimento passam.

### Primeira vista

Para mostrar o músculo principal logo ao abrir:
- búlgaro: de 128° para 140°;
- puxada aberta articulada e remada articulada: de 50° para 40°.

### Resultado medido

- **Ao girar de 4 em 4 graus,** a área rosa muda no máximo 26% (abdominal na máquina). Na maioria dos exercícios, até 15%.
- **A primeira vista** mostra de 61% a 100% do músculo principal do melhor ângulo.
- **Velocidade:**
  - no computador de testes, de 13 a 18 ms por quadro (antes, de 17 a 24);
  - no Chrome sem tela, com dois bonecos animando ao mesmo tempo na página da prévia, de 22 a 54 quadros por segundo (antes, de 26 a 54).

### Testes

`npm test` completo, todos aprovados: 3 configurações de tipos, 392 testes unitários, build e 140 testes no Chrome.
- **Novos (`training-demo-raster`):**
  - o elipsoide acerta a superfície na primeira vez que o raio a toca, com a normal certa;
  - o desenho não perde nenhum pixel do elipsoide;
  - dentro da pintura vale a cor do músculo e fora vale a pele, com passagem suave;
  - o principal fica por cima do secundário.
- **Os testes pegam erro:** desfiz de propósito a faixa exata do elipsoide e a passagem suave do rosa. Os testes novos falharam; refiz e voltaram a passar.

### Riscos e limitações

- **Cor nova:** o brilho e o contorno azulados não estão na paleta da R0 (preto, grafite, rosa no Treino). Vieram da sua referência; se preferir, viram branco-frio ou somem.
- **Short:** cobre glúteos e o começo das coxas. Quando esses músculos trabalham, o short fica rosa nessa parte.
- **Formas simples:** ainda é um boneco montado com formas simples. As emendas são suavizadas na luz, mas o contorno (a silhueta) ainda mostra as formas.
- Ainda não foi medido num Android de verdade.
- O JavaScript principal ficou em 195,3 KB com gzip (era 191,3).
- Continua sem revisão de profissional de Educação Física.

## Ângulos e músculos: relatório (aguardando sua avaliação)

**Seu pedido (12/12/2026, 12:34), com 2 prints do stiff:** ao mudar o ângulo, músculos desaparecem e outros aparecem. Os músculos não devem sumir: de frente, o deltoide anterior de um exercício pode não aparecer, mas não some; virando para o lado, já se vê peito, ombro e braço.

### O que causava

O boneco era desenhado por camadas: as peças eram pintadas de trás para a frente, em grupos (tronco, braços, pernas). Ao girar, a ordem dos grupos e das peças grandes se invertia de um grau para o outro, e um músculo inteiro passava de "na frente" para "atrás" de uma vez. Medi no navegador: a área rosa mudava de 33% a 74% a cada 3° de giro.

### O que mudou

- **Desenho com profundidade por pixel** (`src/features/training/library/demoRaster.ts`, novo):
  - cada peça é uma forma 3D exata: esfera, cone de pontas redondas, cilindro (anilhas) e caixa (aparelhos);
  - para cada pixel, vale a superfície mais perto da câmera. Um músculo só fica escondido quando alguma coisa está de fato na frente dele, e aparece aos poucos conforme o lado dele vira para você;
  - a luz e o contorno são calculados por pixel, com o mesmo cinza, o mesmo rosa e o mesmo brilho de antes;
  - é JavaScript puro desenhando no canvas: sem biblioteca, sem rede, sem mudança na CSP.
- **Músculos pintados na pele:** o corpo é todo cinza, e cada músculo trabalhado é um volume que pinta de rosa a pele por onde passa. Assim a cor segue a forma do corpo e não depende do músculo "sair" dele.
  - As três cabeças do deltoide (frente, lado e trás), o glúteo médio (lateral da bacia) e o reto abdominal (a faixa inteira, não só os gomos) ganharam uma área de pintura própria, porque ficam por baixo de outras peças. O contorno do boneco não muda.
- **Corpo e física:** as medidas do corpo continuam as aprovadas. A física (`collision.ts`) não mudou.
- **Primeira vista:** a da cadeira abdutora passou a ser "Lado" (110°), e a da mesa flexora, "Diagonal" (310°), para mostrar o músculo principal logo ao abrir.

### Resultado medido

- **Ao girar de 4 em 4 graus**, a área rosa muda no máximo 29% (abdominal deitado). Na maioria dos 28 exercícios, muda até 16%. Antes eram 33% a 74% a cada 3°.
- **A primeira vista** de cada exercício mostra pelo menos 60% do músculo principal do melhor ângulo.
- **Velocidade:** de 17 a 24 ms por quadro no computador de testes (648 × 486 pixels, o tamanho de um celular com tela densa). No Chrome sem tela, de 26 a 54 quadros por segundo.

### Testes

`npm test` completo, todos aprovados: 3 configurações de tipos, 388 testes unitários, build e 140 testes no Chrome.
- Na primeira rodada, um teste da Alimentação ("tudo continua depois de recarregar, inclusive offline") passou do tempo esperando a lista de refeições. Rodei esse arquivo 3 vezes e a suíte do Chrome inteira mais 2 vezes: passou em todas. É uma área que esta mudança não toca.

**`training-demo-raster` (unitário, novo, 34 testes):**
- as 4 formas acertam a superfície, conferidas contra outro método de cálculo em pontos aleatórios;
- o que está mais perto cobre o que está atrás, em qualquer ordem de desenho, e o fundo fica transparente;
- para cada um dos 28: girando de 4 em 4 graus, a área rosa não salta mais de 30%; há rosa visível; e a primeira vista mostra pelo menos 60% do músculo principal.

Os 124 testes de física e movimento (`training-demos`) continuam passando sem mudança.

### Riscos e limitações

- **O visual mudou um pouco:** com luz por pixel, o boneco fica mais "3D" que o desenho por camadas aprovado. As cores, o corpo e a câmera são os mesmos. As bordas podem ficar levemente serrilhadas.
- **Custo no celular:** o desenho agora é feito pixel a pixel no processador. No computador de testes deu de 26 a 54 quadros por segundo; ainda não foi medido num Android de verdade.
- Músculos pequenos (como o deltoide posterior) ainda ocupam pouca área na tela, porque são pequenos no corpo.
- Continua sem revisão de profissional de Educação Física.
- O JavaScript principal ficou em 191,3 KB com gzip (era 191,0).

## Crucifixo inverso e física dos aparelhos: relatório (aguardando sua avaliação)

**Seu pedido (12/12/2026, 10:34), com print do crucifixo inverso:**
- o movimento parecia de crucifixo para peito, num exercício de ombro: corrigir e procurar o mesmo conflito nos outros;
- melhorar a física dos aparelhos: em alguns exercícios, o aparelho atravessava alguma coisa ou vice-versa.

### Crucifixo inverso

- **O problema:** o boneco abria os braços para trás, mas sentado como no voador: a coluna e os braços da máquina ficavam atrás dele. O apoio do peito estava preso numa barra que atravessava o tronco. Olhando, parecia um voador.
- **Agora:**
  - o boneco senta de frente para a máquina, com o peito no apoio;
  - a coluna e os braços da máquina ficam na frente, e os eixos ficam bem acima dos ombros;
  - o esforço é abrir os braços para os lados e para trás, até a linha do corpo. As fases dizem isso.
- **Músculo:** continua o deltoide posterior, a parte de trás do ombro. É o que a biblioteca diz para esse exercício, e é o que ele trabalha. O deltoide anterior, a parte da frente, é trabalhado pelos supinos.
- **Os outros 27:** conferi cada movimento contra o músculo marcado. Nenhum outro tinha esse conflito. Um teste novo garante que voador e crucifixo inverso não se confundem: costas no encosto e fechar no voador, peito no apoio e abrir no inverso.

### Física dos aparelhos

Criei `src/domain/training/demos/collision.ts`, com o volume do boneco (as mesmas medidas do desenho) e a distância até cada peça. Cada demonstração é conferida em 49 momentos do ciclo:
- **nenhuma peça entra no corpo:** estofado pode ceder até 2,5 cm; estrutura, metal e anilha, até 1,2 cm; a mão pode envolver o que segura;
- **nenhuma peça que se move passa por dentro de outra:** onde duas peças se ligam (eixo, solda, encaixe) não conta;
- **nada passa do chão;**
- **todo estofado encosta no corpo em algum momento do ciclo:** nada fica flutuando perto do corpo.

Na primeira rodada, a conferência achou 103 problemas em 23 dos 28 exercícios. Todos foram corrigidos:
- **atravessando o corpo:**
  - barra do apoio do peito no crucifixo inverso;
  - anilhas na remada cavalinho: os braços da máquina agora ficam dos lados, com as anilhas para fora;
  - selim da bicicleta: agora tem traseira e bico;
  - barra do pulldown nas coxas: agora encosta na frente delas;
  - almofadas da elevação lateral, do hack, das cadeiras abdutora e de abdominal;
  - anilhas do halter no supino inclinado.
- **peças passando por outras:**
  - os dois braços do supino deitado articulado se cruzavam;
  - a alavanca das cadeiras extensora e flexora passava pelo poste;
  - os trilhos do leg press cortavam a plataforma;
  - o cabo das polias atravessava a caixa da roldana.
- **assentos e apoios:**
  - assentos mais baixos, para o quadril assentar sem afundar;
  - o encosto das cadeiras segue o ângulo do tronco;
  - o apoio das coxas da puxada e o do joelho da flexora ajoelhada agora encostam;
  - o pé de trás do búlgaro, o apoio dos pés do abdominal deitado e o encosto do voador também.
- **pés:** o pé desenhado agora vai do calcanhar à ponta, na altura da sola (antes ficava na altura do tornozelo, uns 4 cm acima do chão). Os pés pisam no chão, nas plataformas e nos pedais. Na bicicleta, o pedal fica por fora da pedivela, embaixo do pé. Na esteira, o calcanhar sobe sem salto ao rolar para a ponta.

Também mudaram:
- o halter (anilhas um pouco menores, pegador perpendicular ao antebraço);
- a câmera da panturrilha, que cortava a cabeça.

### Testes

`npm test` completo, todos aprovados: 3 configurações de tipos, 354 testes unitários, build e 140 testes no Chrome.

**`training-demos` (unitário), de 67 para 124 testes:**
- para cada um dos 28, nenhum aparelho atravessa o corpo, nenhuma peça passa por outra e os pés ficam no chão ou nos apoios;
- todo estofado encosta no corpo;
- voador e crucifixo inverso não se confundem.

Para conferir que os testes pegam erro, desfiz de propósito duas correções (os braços cruzados do supino articulado e o apoio dentro do peito no crucifixo inverso). Os testes falharam; refiz as correções e voltaram a passar.

**Ajustados, com o motivo:**
- pulldown: a regra "mãos ao lado das coxas" passou a conferir as mãos na altura das coxas, por fora delas, com a barra encostando na frente delas. Com a barra inteira, as mãos não podem ficar ao lado das coxas sem a barra atravessá-las.
- panturrilha: "calcanhar no chão" agora mede o calcanhar desenhado, porque o pé desceu até a sola.

### Riscos e limitações

- **A física é aproximada:** o corpo vira esferas ao longo dos ossos e as peças são formas simples. Um encosto de até 1,2 cm em peça dura ainda passa.
- **Peças paradas presas umas nas outras** (poste na base, guias passando pela pilha de anilhas, roldana dentro da caixa) são encaixes de propósito e não entram na conferência.
- Continua sem revisão de profissional de Educação Física e testado só no Chrome do computador, em tamanho de celular.
- O JavaScript principal ficou em 191,0 KB com gzip (era 190,2).

## Bonecos 3D dos 28 exercícios: relatório (aguardando sua avaliação)

**Linha do tempo (12/12/2026)**
- 01:49 a 02:16: você pediu a prévia só das animações e, em quatro rodadas, aprovou a anatomia, o boneco "esculpido", as cores por músculo (rosa forte no principal, rosa claro nos secundários) e a correção de cores em certos ângulos com a câmera mais fluida.
- 02:24: "agora você tem minha aprovação para fazer a animação do resto de todos os exercícios".

### O que foi feito

- **O boneco aprovado foi para o app.** O mesmo desenho da prévia agora está na ajuda do exercício:
  - corpo esculpido;
  - músculos na ordem certa para cada ângulo;
  - rosa constante;
  - troca de ângulo deslizando em 0,6 s;
  - giro que continua um pouco ao soltar o dedo;
  - setas de 15°.

  Com "reduzir movimento", tudo é instantâneo e o boneco começa parado. A nota da tela agora explica as cores.
- **Os 25 que faltavam foram animados.** A rotina inteira tem boneco:
  - **Push:** supino reto, supino inclinado com halteres, voador, crucifixo inverso, elevação lateral e tríceps na polia.
  - **Pull:** remada cavalinho com apoio no peito, puxada aberta articulada, remada articulada, pulldown com braços estendidos e rosca direta na polia.
  - **Legs:** hack com base fechada, leg press, cadeira extensora, cadeira flexora, stiff com barra, cadeira abdutora, panturrilha em pé com halteres, abdominal na máquina e bicicleta ergométrica.
  - **Upper:** supino deitado articulado, crucifixo inclinado na máquina e caminhada na esteira. A rosca e os exercícios repetidos do Push e do Pull usam o mesmo boneco.
  - **Lower:** agachamento búlgaro sem carga, agachamento hack, mesa flexora, flexora ajoelhada e abdominal deitado na máquina.
- **Fidelidade às fontes.** Os 20 da biblioteca seguem o texto da fonte (Free Exercise DB ou wger), e os testes conferem cada regra. Por exemplo:
  - **pausas:** "segure 1 segundo" vira pelo menos 1 s parado, e a volta "devagar" nunca é mais rápida que a ida;
  - **stiff:** joelhos parados e barra rente às pernas;
  - **hack:** costas no encosto e coxa um pouco abaixo de 90°; na base fechada, os pés a uns 8 cm um do outro;
  - **leg press:** tronco e pernas a 90° no alto e joelho a 90° embaixo;
  - **pulldown:** braços sempre estendidos com o tronco a 30°.
- **Os 8 exercícios próprios** seguem texto escrito por mim, marcado na tela como sem revisão: búlgaro, puxada aberta articulada, bicicleta, supino deitado articulado, crucifixo inclinado na máquina, esteira, flexora ajoelhada e abdominal deitado.
- **Músculos em rosa.**
  - Biblioteca: os músculos dela.
  - Exercícios próprios: os grupos que você cadastrou.
  - Exceções:
    - no supino deitado articulado, o ombro aparece como deltoide anterior;
    - no crucifixo inclinado, o peito aparece como peitoral superior;
    - na flexora ajoelhada, só a perna que trabalha (a esquerda do boneco) fica rosa.
- **Bicicleta e esteira** giram em velocidade constante, sem pausas: pedal num círculo; passada com calcanhar, rolagem e braços em sentido contrário às pernas.

### Arquivos

- **Novos** em `src/domain/training/demos/`:
  - `types.ts`;
  - `poses.ts` e `props.ts` (ajudas de pose e aparelhos genéricos);
  - `push.ts`, `pull.ts`, `legs.ts`, `lower.ts` e `cardio.ts`.
- **Alterados:**
  - `rig.ts`: coluna que dobra e quadro sem aceleração;
  - `catalog.ts`: agora só junta as listas e escolhe os músculos;
  - `src/features/training/library/demoRender.ts` e `ExerciseDemo.tsx`: o desenho e a câmera aprovados;
  - `ExerciseHelpSheet.tsx`.
- **Inalterados:** banco, esquema, migrações, backup, CSP, Início, Alimentação e Rotina. Nenhuma dependência nova; tudo funciona offline.
- **Tamanho:** o JavaScript principal foi de 175,2 para 190,2 KB com gzip.

### Testes

`npm test` completo, todos aprovados:
- 3 configurações de tipos;
- 297 testes unitários;
- build;
- 140 testes no Chrome.

**`training-demos` (unitário), de 17 para 67 testes:**
- para cada um dos 28: ossos de tamanho fixo, alvos alcançados, o que deve ficar parado fica parado, nada atravessa o chão e três ângulos;
- a rotina inteira tem boneco, e cada boneco serve a um exercício só;
- texto meu só nos 8 próprios;
- músculos da biblioteca e dos próprios;
- as regras de cada fonte.

Três testes novos falharam na primeira rodada e mostraram erros reais nos bonecos, que corrigi; os testes não foram afrouxados:
- remada cavalinho e remada articulada começavam com os braços dobrados;
- no pulldown, os braços estavam mais dobrados que "levemente".

Um teste que eu tinha escrito errado (a regra de "voltar devagar" pegava a fase errada) foi reescrito para seguir a fonte.

**`training-demos` (Chrome):** o voador e a flexora ajoelhada agora têm boneco, e a flexora mostra o texto escrito. O exemplo de exercício sem boneco passou a ser o supino reto com halteres, que não está na rotina.

### Riscos e limitações

- **Sem revisão profissional.** Nenhum boneco nem texto meu foi revisado por profissional de Educação Física; a tela diz isso.
- **Aparelhos genéricos.** Leg press, hack, cadeiras e máquinas articuladas são desenhos simples, não o modelo da sua academia.
- **Peças na frente.** Em alguns ângulos, uma peça cobre parte do corpo, como as anilhas do stiff na vista de lado. Por isso, no stiff e no leg press, a primeira vista é a diagonal.
- **Amplitude.** No stiff, com as costas retas e as proporções do boneco, a barra chega ao meio da canela, não aos pés.
- **Celular.** Testado só no Chrome do computador, em tamanho de celular. Não testei num Android de verdade.
- **Pendências anteriores:**
  - o cartão do Início (D4) segue sem ler as sessões;
  - o trecho repetido na licença CC BY-SA continua lá;
  - as Etapas 3 e 4 não foram iniciadas.

## Rotina do Lyfta e bonecos 3D: relatório (aguardando sua avaliação)

**Linha do tempo (12/12/2026)**
- 00:33: você pediu a prévia, e ela foi atualizada.
- 00:47: você pediu a rotina "Push Pull Legs e Upper Lower" exatamente como está no Lyfta, com os dias da semana, mais um boneco 3D animado com descrição escrita para cada exercício da rotina, "sem adicionar função nem nada".
- Suas respostas às 4 perguntas:
  - **descansos**: manter os de hoje;
  - **boneco**: desenhado pelo próprio app, sem biblioteca;
  - **descrições**: manter as da fonte e escrever só as que faltam, marcadas;
  - **ordem**: a rotina já; depois 3 bonecos de amostra.

### Rotina "Push Pull Legs e Upper Lower"

- **Fonte:** seu programa no Lyfta (https://lyfta.app/cp/2yfd0), relido em 12/12. São 5 dias e 33 exercícios, com mesmos exercícios, ordem, séries e repetições.
- **Dias da semana:** seg Push, ter Pull, qua Legs, sex Upper, sáb Lower. Quinta e domingo ficam livres. Nesses dias, o cartão da semana mostra o próximo treino da sequência.
- **O que mudou em relação ao Saiyan Project de 08/12**, para ficar igual ao Lyfta:
  - Push: elevação lateral 3 séries e tríceps 5;
  - Pull: remada cavalinho 4 × 8–20, puxada, remada e pulldown 2 × 8, rosca 5 × 3–7, e sai a Rosca Scott;
  - Legs: entra a bicicleta ergométrica;
  - Upper: rosca e tríceps 5 × 3–7, e entra a caminhada na esteira;
  - Lower: saem a elevação pélvica e a panturrilha sentado, que não estão no Lyfta.
- **Descansos:** os que já existiam, como você escolheu. Bicicleta e esteira não tinham descanso, então ficaram com o padrão do app (60 s).
- **Cardio:** bicicleta ergométrica e caminhada na esteira entram como exercícios próprios por tempo, com 1 série sem meta, porque o Lyfta não mostra o tempo.
  - O Lyfta marca "Leverage machine" como equipamento dos dois; ficou "Máquina".
  - Para a bicicleta o Lyfta não lista músculos, mas o app exige um grupo: ficou quadríceps.
  - Para a esteira, valeram os músculos do Lyfta.
- **Instalação:** continua com um toque, em "Rotina pronta". O Saiyan Project que já estiver nas suas fichas não muda, e o histórico fica onde está.
- **Arquivo:** `src/domain/training/templates.ts`. O modelo agora guarda os dias da semana, e o item de cardio pode não ter meta.

### Bonecos 3D (amostra para aprovação)

- **Onde aparecem:** na ajuda do exercício, que abre pela lista de Exercícios ou pelo ícone de ajuda durante o treino.
- **Amostra:**
  - Supino reto com barra;
  - Rosca direta na polia;
  - Agachamento búlgaro sem carga.
  
  Os outros 25 exercícios da rotina ainda não têm boneco e continuam como estavam.
- **Como funciona:**
  - boneco articulado, com ossos de tamanho fixo e mãos e pés presos aos apoios, desenhado em perspectiva num canvas, sem biblioteca externa nem rede;
  - controles: Pausar/Continuar, três ângulos de câmera, e arrastar ou usar as setas do teclado para girar;
  - mostra a fase do movimento (ex.: "Descendo devagar até o meio do peito");
  - o músculo principal aparece em rosa e os secundários em rosa claro;
  - a trajetória aparece em rosa, com seta no sentido do movimento;
  - com "reduzir movimento" ligado no aparelho, começa parado.
- **Fidelidade:** o supino e a rosca seguem o texto da fonte da biblioteca (Free Exercise DB). Os testes conferem isso:
  - supino: pegada média, com cerca de 90 graus no meio do movimento; a barra toca o meio do peito; segura 1 s no alto; a descida dura o dobro da subida;
  - rosca: só os antebraços se movem; a barra vai até a altura dos ombros; segura 1 s.
- **Descrições:**
  - supino e rosca continuam com a descrição da fonte;
  - o búlgaro não tinha nenhuma: escrevi uma, que aparece marcada "Descrição escrita pelo Claude, sem revisão de profissional de Educação Física".
- **Estado:** "em desenvolvimento", como ficou decidido em 07/12. Nenhum boneco foi revisado por profissional, e a tela diz isso.
- **Segurança e dependências:** CSP e cabeçalhos sem mudança, nenhuma dependência nova e tudo funciona offline.
  - Os tipos locais do React (`types/react/index.d.ts`) ganharam `canvas` e eventos de ponteiro. É só declaração de tipos; o app não muda.
- **Arquivos novos:**
  - `src/domain/training/demos/rig.ts`: boneco, cinemática e animação;
  - `src/domain/training/demos/catalog.ts`: as 3 demonstrações e o texto do búlgaro;
  - `src/features/training/library/demoRender.ts`: desenho;
  - `src/features/training/library/ExerciseDemo.tsx`: tela e controles.
- **Arquivos alterados:**
  - `ExerciseHelpSheet.tsx`: mostra o boneco e o texto do búlgaro;
  - `Training.css`.
- **Tamanho:** o JavaScript principal foi de 167,7 para 175,2 KB com gzip.

### Testes

`npm test` completo, todos aprovados:
- 247 testes unitários;
- build;
- 140 testes no Chrome.

**Atualizados:**
- `training-templates` (unitário) passou a conferir a rotina linha a linha contra a leitura do Lyfta, com os dias da semana e o cardio sem meta.
- Os testes no Chrome do Saiyan Project (`saiyan.test.ts`) e da Etapa 1 passaram a usar a nova rotina:
  - contagens de séries;
  - 8 exercícios próprios;
  - o Pull aparece planejado na terça;
  - o "Push seguinte" foi para a quinta, que é dia livre.

**Novos:**
- `training-demos` (17 unitários):
  - ossos fixos;
  - apoios sem escorregar;
  - cada regra das fontes;
  - joelho de trás perto do chão sem encostar;
  - qual exercício tem boneco.
  
  Tirei de propósito duas regras e os testes falharam, como deviam.
- `training-demos` (8 no Chrome):
  - desenha e anima;
  - fases;
  - pausar congela;
  - ângulos, setas e arrastar;
  - exercícios sem boneco;
  - texto do búlgaro;
  - ajuda durante o treino;
  - "reduzir movimento";
  - 360 px;
  - nenhum erro de JavaScript.

### Riscos e limitações

- **Amostra de 3.** O visual e o movimento precisam da sua aprovação antes dos outros 25. Aparelhos próprios do Lyfta, como a puxada articulada e a flexora ajoelhada, vão pedir texto escrito por mim, porque não há fonte.
- **Sem revisão profissional.** Os bonecos e o texto do búlgaro não foram revisados por profissional de Educação Física.
- **Boneco simples.** O corpo é feito de cápsulas. Em alguns ângulos, uma peça do aparelho pode ficar na frente do corpo; na vista de lado do supino, por exemplo, a anilha cobre a cabeça.
- **Equipamento genérico.** Banco, suporte e polia são genéricos, não o modelo da sua academia.
- **Testado só no Chrome do computador**, no tamanho de celular. Não testei num Android de verdade.
- **Pendências anteriores:**
  - o cartão do Início (D4) segue sem ler as sessões;
  - o trecho repetido na licença CC BY-SA continua lá, à espera da sua liberação;
  - as Etapas 3 e 4 não foram iniciadas.

## Saiyan Project — Etapa 1 (integridade dos registros): relatório (aguardando sua avaliação)

**Linha do tempo**
- 08/12/2026, 16:23: pedido de auditoria (só leitura). Relatório com 20 problemas entregue fora do repositório.
- 11/12, 15:18: pedido "Validação e correções controladas", com as Etapas 1 a 5. Plano técnico da Etapa 1 entregue sem alterar arquivos.
- 11/12, 16:14: Etapa 1 aprovada com D1 a D4.
- Durante a implementação: sua autorização para afrouxar o validador de sessões (ver "Desvio do plano").

As regras completas estão em [`docs/treino-reformulacao.md`](docs/treino-reformulacao.md), seção 6.1.

### Funcionalidades

- **Série registrada × sem registro (D2).**
  - Registrada:
    - exercício com carga: carga e repetições (carga zero vale);
    - peso do corpo: repetições;
    - tempo: segundos;
    - unilateral: os dois lados.
  - Ao tocar no ✓ com valor faltando, abre "Concluir sem registro?", dizendo o que falta (ex.: "sem carga e sem repetições").
    - "Voltar e preencher" não conclui nada.
    - "Concluir sem registro" marca a série como feita e inicia o descanso, sem gravar nenhum valor.
  - Como aparece:
    - a série fica com "—" no lugar do ✓ e um aviso na linha;
    - preencher depois a torna registrada;
    - apagar um valor de uma série concluída a devolve a "sem registro".
- **Primeiro treino sem nada preenchido.**
  - A meta aparece só como dica apagada dentro do campo de repetições (ex.: "8–12").
  - O "Anterior" mostra "—".
- **Sugestão de carga (D1, alternativa A).** A carga vem da mesma série registrada no registro equivalente: mesma ficha, mesmo dia e mesma ocorrência do exercício no dia.
  - Aparece em cinza, com uma legenda que diz de onde veio. Ao concluir, vale como confirmada.
  - Repetições e segundos nunca são preenchidos. Sem progressão automática.
  - A rosca do Pull não aparece mais no Upper, nem como Anterior nem como carga.
- **Contas só com séries registradas.**
  - Entram só elas em: resumo do treino, volume, séries, exercícios feitos, melhor série, recordes, estimativa, evolução, "Exercícios treinados" e o Anterior.
  - As sem registro aparecem à parte ("1 sem registro") no resumo, na lista de treinos, na evolução e no cartão "Feito hoje" da semana.
- **Evolução por dia (D3).**
  - Cada execução mostra dia e ficha (ex.: "1 série, Pull · Saiyan Project").
  - Com mais de um dia, há filtro "Todos os dias", "Pull", "Upper"… que filtra a lista e os recordes.

### Arquivos modificados

- **Domínio:**
  - `src/domain/training/session.ts`: regra de série registrada, confirmação, sugestão de carga, "+ Série";
  - `src/domain/training/history.ts`: registro equivalente e métricas só com registradas;
  - `src/domain/training/records.ts`: validador; ver "Desvio do plano".
- **Telas:**
  - `src/features/training/state.ts`: Anterior pela chave equivalente;
  - `session/SessionScreen.tsx`;
  - `session/SessionResult.tsx`;
  - `history/HistorySection.tsx`;
  - `TrainingScreen.tsx`: contagem do "Feito hoje";
  - `Training.css`.
- **Testes atualizados:**
  - `tests/unit/training-domain.test.ts`;
  - `tests/unit/training-session-view.test.ts`;
  - `tests/unit/fixtures/training.ts`;
  - `tests/e2e/saiyan.test.ts`;
  - `tests/e2e/training-data.test.ts`.
- **Testes novos:**
  - `tests/unit/training-integrity.test.ts` (22 testes);
  - `tests/e2e/training-integrity.test.ts` (15 testes no Chrome).
- **Docs:**
  - este arquivo;
  - `docs/treino-reformulacao.md`.
- **Sem mudança:**
  - banco (esquema 5), migrações, campos e formato do backup;
  - fichas e exercícios, incluindo a biblioteca;
  - Início, Alimentação e Rotina;
  - CSP e cabeçalhos;
  - dependências.

### Desvio do plano (autorizado por você)

O plano dizia que o validador de sessões não mudaria. Ele recusava série concluída sem repetições ou segundos, e isso impediria gravar uma série "sem registro". Parei e perguntei, e você autorizou a mudança.

A mudança tirou só essa exigência. Todo registro que era válido continua válido, e os outros limites continuam:
- números negativos;
- decimais demais;
- segundos em exercício de repetições;
- concluída sem horário.

### Mudanças de comportamento que valem relatar

- **"+ Série" não copia mais a carga e as repetições da série de cima.** Agora segue a regra D1: a carga da mesma série no registro equivalente, se houver; se não, vem vazia. Copiar a carga de outra série é escolha para a Etapa 3, se você quiser.
- **Carga planejada da ficha:** quando não há registro equivalente para a série, vale a carga que você pôs na ficha. A legenda diz "da carga planejada na ficha". O Saiyan Project não tem cargas planejadas, então ali isso não aparece.
- **Registros antigos:** nada foi apagado nem reescrito.
  - Uma série antiga concluída sem carga num exercício com carga passa a ser lida como "sem registro" (D2) e sai das contas. O dado gravado continua igual.
  - Treinos antigos de outro dia deixam de servir de Anterior.

### Testes executados

`npm test` completo em 11/12/2026, em 3 min 28 s, todos aprovados:
- tipos (3 configurações);
- 229 testes unitários (eram 207);
- build de produção;
- 131 testes no Chrome (eram 116).

Mudanças de contrato nos testes que já existiam, cada uma pela regra aprovada e não para "fazer passar":
- repetições e segundos deixaram de vir preenchidos;
- concluir vazio passou a pedir confirmação;
- "+ Série" vem vazia;
- o resumo ganhou "sem registro";
- o Anterior passou a usar a chave equivalente.

Nos testes no Chrome do Saiyan Project, as repetições agora são digitadas. Com isso, o Upper ficou "50 × 10" em vez de "50 × 20", que antes vinha da meta.

**Unitários novos:**
- série registrada por medida, incluindo carga zero e unilateral;
- confirmação, série parcial, preencher e apagar depois;
- primeiro treino vazio;
- Pull × Upper, outra ficha, ficha excluída e ocorrência repetida;
- pular treino sem registro e só treinos anteriores;
- "+ Série";
- métricas;
- backup ida e volta com séries sem registro;
- backup no formato antigo lido sem alteração;
- validador ainda recusando valores impossíveis.

**No Chrome:**
- primeiro Pull com tudo vazio e a meta como dica;
- ✓ vazio → "Voltar" → nada concluído → confirmar → "sem registro";
- série parcial;
- série completa direto;
- preencher depois;
- layout em 360 px;
- recarregar no meio;
- resumo (860 kg, "1 sem registro");
- "Feito hoje";
- Upper sem herdar a rosca do Pull;
- Pull seguinte com carga em cinza, repetições vazias e 40 kg sem repetições não sugeridos; sugestão sozinha pede as repetições;
- histórico e "Exercícios treinados";
- filtro Todos/Pull/Upper com recordes;
- backup exportado e restaurado num aparelho limpo, com as sugestões vindo do histórico restaurado;
- nenhum erro de JavaScript.

**Prova de que os testes pegam erro:** tirei de propósito a checagem de dia do registro equivalente. Falharam 3 testes unitários e 5 no Chrome. A regra de carga obrigatória, tirada do mesmo jeito, derrubou 3 unitários. O código foi restaurado e conferido.

**Tamanho:** JavaScript principal de 166,0 para 167,6 KB com gzip.

### Riscos restantes e limitações

- **Registros antigos não identificáveis.** Treinos anteriores à Etapa 1 com repetições copiadas da meta e não digitadas não podem ser distinguidos de valores reais: continuam contando. Não há como saber sem inventar.
- **Só no Chrome do computador.** O fluxo não foi testado num aparelho Android de verdade.
- **Sugestão por série.** Se o último treino equivalente teve a série 2 sem registro, a série 2 não recebe sugestão de um treino mais antigo. Escolha conservadora, conforme o D1.
- **Lista de séries no resumo.** A linha "Sem registro" ocupa o lugar da série, sem número, como as demais linhas já eram.

### Fora desta etapa (não iniciado)

- **Etapa 2:** dados das fichas, incluindo o Pull pela leitura atual do Lyfta. Releitura de 11/12: os mesmos 5 exercícios, sem Rosca Scott.
- **Etapas 3 e 4:** não iniciadas.
- **D4:** o cartão do Início segue sem ler as sessões. Ficou para a etapa autorizada.
- **Sem decisão:** descansos, hip thrust e panturrilha sentado continuam sem decisão definitiva.
- **Git:** sem commit, merge ou publicação.

## Saiyan Project: relatório (aguardando sua avaliação)

Pedido de 07/12/2026, às 22:11. Plano em [`docs/saiyan-project-plano.md`](docs/saiyan-project-plano.md). Aprovação em 08/12, às 01:18: "Tudo do jeito que está no Lyfta". Valeram o nome e o campo "Equipamento" de cada registro no Lyfta.

### Fichas implementadas

Uma ficha, **Saiyan Project**, com cinco dias independentes, nesta ordem: Push, Pull, Legs, Upper e Lower. Ela entra como ficha ativa, e o "Próximo treino" gira nessa ordem.

Em Treino → Fichas aparece o cartão "Rotina pronta". O botão **"Adicionar às minhas fichas"** cria, numa transação só, a ficha, os exercícios próprios que faltarem e a ficha ativa. Depois disso o cartão some. Uma ficha com o mesmo nome é reconhecida e recusada no banco, então a rotina não duplica, nem depois de restaurar um backup.

### Exercícios, séries, repetições e descanso

As faixas e séries são as do Lyfta, com os seus ajustes. Os descansos foram aprovados no plano.

| Dia | Exercício (séries × repetições, descanso) |
| --- | --- |
| Push | Supino reto com barra 4 × 8–20, 2 min · Supino inclinado com halteres 3 × 6, 2 min · Voador 2 × 7–8, 1 min · Crucifixo inverso na máquina 3 × 6, 1 min · **Elevação lateral na máquina 4** × 6–8, 1 min · **Tríceps na polia com barra 3** × 3–7, 1 min |
| Pull | Remada cavalinho com apoio no peito 3 × 6–15, 2 min · Puxada aberta articulada* 2 × 10, 1 min 30 s · Remada articulada 2 × 8, 1 min 30 s · Pulldown com braços estendidos 2 × 10, 1 min 30 s · Rosca direta na polia 3 × **8–12**, 1 min · Rosca Scott na máquina 2 × **8–12**, 1 min |
| Legs | Agachamento hack com base fechada 3 × 10–15, 2 min · Leg press 3 × 10, 2 min · Cadeira extensora 2 × 15, 1 min · Cadeira flexora 3 × 12–15, 1 min · Stiff com barra 2 × 12, 2 min · Cadeira abdutora 2 × 15, 1 min · Panturrilha em pé com halteres 2 × 15, 1 min · Abdominal na máquina 2 × 10–12, 1 min |
| Upper | Supino deitado articulado* 4 × 6–20, 2 min · Crucifixo inclinado na máquina* 2 × 7–8, 1 min · Remada cavalinho com apoio no peito 4 × 8–20, 2 min · Puxada aberta articulada* 2 × 8, 1 min 30 s · Elevação lateral na máquina 3 × 10, 1 min · Rosca direta na polia **3** × 3–7, 1 min · Tríceps na polia com barra **3** × 3–7, 1 min |
| Lower | Agachamento hack na máquina 3 × 12–15, 2 min · Agachamento búlgaro sem carga* 2 × 10, 2 min · **Elevação pélvica com barra (hip thrust) 3 × 8–12**, 2 min · Mesa flexora 2 × 10, 1 min · Flexora ajoelhada* 2 × 10, 1 min · **Panturrilha sentado na máquina 2 × 12–15**, 1 min · Abdominal deitado na máquina* 3 × 10, 1 min |

Em negrito, o que mudou em relação ao Lyfta ou foi incluído no Lower. São 34 exercícios nos cinco dias, com 29 exercícios diferentes:

- **23 da biblioteca**, reaproveitados, nenhum duplicado. Um deles é novo: a **Elevação lateral na máquina**, adicionada a partir do wger 2874 (CC BY-SA 4.0, autor Tierrasverdes), com tradução frase a frase e motivos registrados. A biblioteca passou a ter 361 exercícios, na versão 2 (arquivo `exercicios-v2.json`).
- **6 exercícios próprios** (marcados com *), criados ao adicionar a rotina. Eles têm grupo, secundários, equipamento, forma de registro e o nome do Lyfta como outro nome. Ficam **sem orientações de execução**, porque não há texto com licença conhecida, e a observação de cada um diz isso. Se você já tiver um exercício próprio com o mesmo nome, ele é reaproveitado. Se ele foi excluído com histórico, volta a valer.
- Bicicleta e esteira do Lyfta ficaram de fora, porque o app ainda não registra cardio.

### Integração com o Treino

- **Semana**: o cartão mostra o próximo treino, ou o planejado para hoje, com o botão "Iniciar <dia>". Com um treino aberto, aparece "Continuar treino". Depois de treinar, aparece "Feito hoje" com o próximo da ficha. Antes, o cartão não lia as sessões e mostrava sempre o primeiro dia.
- **Fichas**:
  - "Iniciar treino" em cada dia;
  - "Trocar exercício" na folha do exercício, que mantém séries, repetições, descanso e observações;
  - "Adicionar exercícios" passou a botão secundário quando o dia já tem exercícios.
- **Treino em andamento** (`#/treino/sessao`):
  - um cartão por exercício, com séries × repetições em rosa, o descanso e o grupo;
  - linhas Série · Anterior · kg · reps · ✓. Tocar em "Anterior" copia a série da última vez, e carga e repetições já vêm preenchidas da última vez;
  - "+ Série" e "Tirar série";
  - descanso com −15 s, +15 s e "Pular", e vibração ao terminar quando permitido;
  - pausar e retomar;
  - finalizar agora, ou no horário sugerido se o treino ficou esquecido aberto;
  - descartar o treino;
  - resumo final com duração, séries, exercícios, volume e a melhor série de cada exercício.
  
  Cada toque grava na hora, numa fila que nunca grava duas vezes ao mesmo tempo. Fechar ou recarregar o app não perde nada.
- **Histórico** (nova aba):
  - treinos concluídos, do mais recente para o mais antigo;
  - detalhe de cada treino;
  - evolução por exercício: maior carga, mais repetições numa série e a melhor série de cada treino, tudo com dados reais, sem estimativa e sem gráfico.
- O backup não mudou: a ficha, os exercícios próprios e as sessões já estavam nele.

### Arquivos

- **Novos:**
  - `src/domain/training/templates.ts` (modelo e montagem da ficha);
  - `src/features/training/session/SessionScreen.tsx` e `SessionResult.tsx`;
  - `src/features/training/history/HistorySection.tsx`;
  - `tests/unit/training-templates.test.ts` e `tests/unit/training-session-view.test.ts`;
  - `tests/e2e/saiyan.test.ts`;
  - `docs/saiyan-project-plano.md`.
- **Alterados:**
  - `src/domain/training/program.ts` (`replaceExercise`), `history.ts` (`sessionSummary`, `bestSetLabel`) e `format.ts` (cronômetro, duração, séries);
  - `src/data/repositories/trainingRepository.ts` (`installTemplate`, uma transação; `TemplateInstalledError`);
  - `src/features/training/state.ts` (rotina pronta, sessões recentes, treino em andamento com gravação em fila, finalizar, descartar);
  - `TrainingScreen.tsx`, `programs/ProgramsSection.tsx`, `programs/ExerciseConfigSheet.tsx`, `library/ExercisesSection.tsx` (troca) e `Training.css`;
  - `src/ui/icons.ts` (play, pausa, menos, histórico; mesmo pacote Lucide, sem dependência nova).
- **Biblioteca:**
  - `tools/exercises/snapshot.ts` (wger 2874), `build.ts` (versão 2) e `curadoria/ombros.ts`;
  - arquivos gerados: `sources/wger.json`, `libraryIndex.ts`, `exercicios-v2.json` (o `-v1` saiu), `ids-publicados.json` e `RELATORIO.md`.
- **Testes existentes ajustados:**
  - `exercise-library-data.test.ts` usa `LIBRARY_VERSION` em vez de 1;
  - `training.test.ts`: o cartão da semana agora tem "Iniciar", e uma leitura da folha de configuração passou a esperar o texto aparecer. Ela falhou uma vez na suíte completa por corrida de tempo e passou isolada.
- **Docs:** `biblioteca-exercicios.md` e `fontes-exercicios.md`.
- **Fora do alcance desta etapa:** banco, migrações, backup, Alimentação, Rotina, Início e 3D não foram tocados. Nenhuma dependência nova. Sem commit, push, merge ou publicação.

### Testes executados

`npm test` completo em 08/12/2026: 3 configurações de tipos, **207 testes unitários** (eram 194), build de produção e **116 testes no Chrome** (eram 104), todos aprovados.

- **Novos unitários:**
  - o modelo bate com a tabela aprovada, dia a dia (nome, séries × repetições, descanso);
  - todo id da biblioteca existe e não está retirado;
  - nenhum exercício repetido no mesmo dia;
  - nomes próprios sem conflito com a biblioteca;
  - só as duas inclusões sem origem no Lyfta;
  - instalar de novo reaproveita, restaura e não duplica;
  - trocar o exercício preserva a configuração;
  - cronômetro, duração, resumo, volume e melhor série.
- **Novos no Chrome** (`saiyan.test.ts`):
  - o cartão aparece, um toque cria a ficha ativa, o cartão some e a ficha continua depois de recarregar;
  - os 34 exercícios conferidos nos cinco dias;
  - 6 próprios, sem duplicata na biblioteca;
  - Push completo: carga e repetições, ✓, descanso ±15 s e "Pular", texto inválido recusado, + e − série, pausar e retomar, recarregar no meio sem perder nada, "Continuar treino" pela semana, finalizar com volume de 1.240 kg conferido;
  - Pull, Legs, Upper e Lower iniciados pela semana, na ordem, e a ficha recomeça no Push;
  - búlgaro sem carga;
  - no Push seguinte, "Anterior" e cargas da última vez;
  - layout do treino e do histórico em 360 e 1280 px;
  - descartar;
  - histórico, detalhe e evolução;
  - trocar exercício sem mudar o histórico;
  - backup exportado (1 ficha, 6 próprios, 5 treinos) restaurado num aparelho limpo, com tudo de volta;
  - offline: iniciar e registrar sem internet e recarregar;
  - nenhum erro de JavaScript.
- Tamanho: o JavaScript principal passou de 153,8 KB para **166,0 KB** com gzip (+12,2 KB: rotina, treino em andamento e histórico). A biblioteca de detalhes ficou com 116,0 KB com gzip.

### Problemas encontrados

- **O Lyfta é inconsistente** em quatro registros: o campo "Equipamento" diz uma coisa e o texto, outra.
  - Incline Bench Press: halteres no campo, barra no texto;
  - Biceps Curl: polia no campo, halteres no texto;
  - Lever Lying Crunch: máquina no campo, abdominal no chão no texto;
  - Standing Calf Raise: halteres no campo, sem menção no texto.
  
  Valeu o campo. Se algum não for o que você faz, use "Trocar exercício".
- A página do "Lever Incline Fly (male)" não mostra detalhes. Ficou "Crucifixo inclinado na máquina" pelo nome.
- O cartão da semana não lia as sessões, então o "Próximo treino" ficava sempre no primeiro dia. Foi corrigido junto com o resto, porque o programa precisa girar.

### Pendências

- **Exercícios próprios sem orientações (6).** Fica para a T3 procurar fonte licenciada. Nada foi inventado.
- **Fica para a T4 e a T5 completas:**
  - trocar ou adicionar exercício durante o treino;
  - reordenar na sessão;
  - notas por série na tela;
  - "atualizar a ficha com as cargas de hoje";
  - gráficos e selo de recorde;
  - tela acesa durante o treino e som do descanso;
  - editar o horário ou excluir um treino já finalizado. As funções de domínio já existem.
- **Sem validação profissional.** As propostas de hip thrust 3 × 8–12, panturrilha sentado 2 × 12–15 e dos descansos, e a tradução da elevação lateral na máquina, não foram validadas por profissional.
- **Pausados no ponto em que estavam:** a fundação 3D (planejamento ainda não apresentado) e as pendências de documentação da T1. As notas de trechos alterados dentro de frases (9 técnicas, 12 editoriais, mais 5 rótulos editoriais da elevação lateral) estão gravadas e o gerador passa; faltam as contagens no relatório da T1 e o texto da decisão sobre os adutores.

## Decisões do proprietário

| Data | Decisão | Efeito |
| --- | --- | --- |
| 01/12/2026 | Etapa 1 aprovada: arquitetura, identidade visual, Valcinza, três classes, GitHub privado + Netlify, dados só no aparelho, nenhum deploy sem autorização | Base de todas as fases |
| 02/12/2026 | Alimentação começa do zero, sem refeições predefinidas; você cria, edita, exclui e organiza refeições e horários | Plano vazio por padrão |
| 02/12/2026 | Virada do dia às 04:00: o que é registrado entre 00:00 e 03:59 pertence ao dia anterior | Regra do dia lógico no app inteiro |
| 02/12/2026 | Continuar a implementação real, preparar publicação funcional (Netlify ou alternativa gratuita), trabalhar em etapas e aguardar aprovação entre elas | Fase 1 implementada; publicação preparada, não executada |
| 02/12/2026 | Reformular a Alimentação: catálogo TACO/TBCA com fonte, medidas caseiras documentadas, alimentos próprios (só calorias permitido), dietas montadas e reutilizadas, painel com distribuição por refeição; sem IA; seguir direto, sem aprovar cada detalhe | Alimentação v2 (relatório abaixo) |
| 03/12/2026 | **Mudança de escopo do Treino:** o ASCEND deixa de ser só um registro de atividades feitas em outro app ("não substitui o app de treino", Etapa 1) e passa a ser um **sistema completo de musculação**: montar fichas, executar o treino no app, biblioteca de exercícios com ajuda e evolução. Regras de XP e de saúde da Etapa 1 mantidas. Auditoria e plano antes de implementar; depois etapas A–E, cada uma com aprovação | Fase 2 planejada (abaixo); a descrição do Treino na seção 6 do plano original fica substituída |
| 03/12/2026 | **As 7 decisões da Fase 2 foram aprovadas,** com ajustes: biblioteca pronta para demonstrações visuais futuras (só com licença conhecida, sem bloquear a fase); métodos normal, unilateral e isometria funcionais, e drop-set, rest-pause e bi-set informativos, com as séries prontas para evoluir; gráficos de carga e repetições reais primeiro, Epley opcional e rotulado como estimativa; busca por nomes populares, sem acentos, filtro de equipamento, favoritos e recentes; passo de carga configurável (0,5, 1, 2,5 kg ou personalizado), decimais preservados, sem aumento automático; tela acesa ligada por padrão quando suportada, desligável. Cardio, mobilidade e descanso ficam para antes do motor de progressão. Não começar a Etapa A sem autorização | Escopo da Fase 2 na versão 2; planejamento fechado |
| 03/12/2026 | **Etapa A autorizada** (só ela): seguir a versão 2 do escopo, preservar os dados sem migração improvisada, nada fora do escopo, identidade visual mantida, execução simples e rápida, nada inventado na biblioteca, registrar tudo aqui, sem commit, merge, publicação ou deploy; enviar a prévia sempre que o app mudar; não começar a Etapa B sem avaliação | Etapa A implementada (relatório abaixo) |
| 03/12/2026 | **Etapas autorizadas, uma de cada vez:** fazer a Etapa B e parar para avaliação antes da C. **Biblioteca:** seguir sem a curadoria do Free Exercise DB por ora (o download está bloqueado neste ambiente); a curadoria entra quando você anexar o `exercises.json` | Etapa B implementada sem a biblioteca curada (relatório abaixo) |
| 06/12/2026 | **Reformulação do ASCEND.** O RPG é abandonado por completo (sem monstros, personagens, XP, níveis, atributos, batalhas ou recompensas fictícias), o que substitui a direção "Dark Fantasy Premium" e o universo Valcinza aprovados antes. Nova identidade: fundo preto, superfícies grafite, rosa para Treino, verde para Alimentação, roxo para Rotina, animações fluidas e leves. Início como painel (frequência semanal de treino em anel, progresso das refeições, progresso das tarefas). Alimentação: melhorar a seleção de alimentos sem perder funções nem dados. Treino: experiência reformulada sem descartar o que é útil da Etapa B. Rotina: checklist simples de tarefas próprias. Primeiro só análise e planejamento, sem código, commit, merge ou publicação | Plano em `docs/reformulacao.md`; etapas C a E da Fase 2 suspensas |
| 06/12/2026 | **Plano da reformulação aprovado, R0 autorizada.** D1: registro simples do treino, com "Marcar como feito" e registro dos exercícios feitos. D2: meta inicial de 4 treinos por semana, configurável de 1 a 7. D3: tarefas diárias por padrão, com dias da semana opcionais. D4: refeições consumidas, sem contar as ignoradas. D5: só Fira Sans. D6: etapas C a E incorporadas, com execução completa e sem histórico avançado nem gráficos de desempenho por ora. D7: rosa, verde e roxo aprovados, conferindo conflito com Tenaz e Nutriva. D8: ordem R0 a R5. Exigências: Início visualmente excelente, com o anel de frequência como elemento principal; Treino intuitivo, com menos navegação; Alimentação mais simples para adicionar e editar; Rotina simples, sem gamificação; consistência visual; animações fluidas sem prejudicar desempenho nem offline. Uma etapa por vez, com avaliação entre elas | R0 implementada (relatório abaixo) |
| 07/12/2026 | **Reformulação completa do Treino.** Experiência de musculação completa e sofisticada, com a Lyfta como referência de experiência, sem copiá-la; biblioteca como prioridade máxima (mínimo de 300 exercícios únicos bem catalogados, meta de ~500, sem inventar exercícios nem dados técnicos, sem duplicatas por sinônimo); classificação automática; imagens só com licença compatível; tudo offline; montagem de fichas intuitiva; identidade da R0 preservada. Etapas sugeridas T0 a T6. Nesta T0 só pesquisa, auditoria e planejamento: sem código, banco, migração, commit ou publicação, sem tocar nas outras áreas. **A R1 (Rotina) fica pausada** | T0 concluída (relatório abaixo); R1 pausada; aguarda avaliação |
| 07/12/2026 | **Demonstrações 3D de exercícios, etapa 1.** Pesquisar e documentar a melhor solução para demonstrar cada exercício com modelo humano 3D de qualidade profissional, animação específica e tecnicamente coerente por exercício, setas que acompanham o movimento real, controles (reproduzir, pausar, reiniciar, loop, velocidade, ângulos), orientação técnica junto, funcionamento offline em celular e alternativa simplificada. Precisão biomecânica inegociável; nenhuma licença desconhecida; avaliar protótipo de 5 exercícios (supino reto com barra, agachamento livre, elevação lateral com halteres, puxada frontal na polia, rosca direta com barra). Não implementar, não adicionar dependências, não tocar no Treino, banco, backup, outras áreas nem identidade; sem commit, push, merge ou publicação | Pesquisa concluída (relatório abaixo); avaliada em 07/12 |
| 07/12/2026 | **Aprovação da arquitetura 3D e próximos passos.** Aprovada a arquitetura híbrida (modelo humano reutilizável, animação específica por exercício, equipamentos 3D, setas e trajetórias calculadas do movimento real, alternativa 2D, associação explícita). three.js aprovado **para o protótipo**; glTF/GLB após validação; carregamento sob demanda; nenhuma dependência nova no app principal nesta etapa; ferramentas só em ambiente temporário e isolado. **CSP e proteções mantidas integralmente**; nada de licença desconhecida nem redistribuição sem direito conferido; incompatibilidade técnica se resolve com outra solução, não reduzindo a segurança. Visual: manequim grafite, anatomia natural, destaques em rosa `#FF4F9A`, setas e trajetórias em rosa com contraste. Validação em três estados (em desenvolvimento, tecnicamente revisada, aprovada para uso), com profissional de Educação Física com registro; só aprovadas aparecem como instrução definitiva. Protótipo: supino reto com barra, agachamento livre (barra alta), elevação lateral com halteres, puxada frontal na polia (pegada pronada de largura moderada, à frente; nunca atrás da nuca como padrão), rosca direta com barra; variação que muda a execução tem identificação própria. Sequência: T1 → fundação 3D e protótipo isolados → avaliação dos cinco → T2 e T3 → visualizador depois da T3 → expansão progressiva; o 3D não atrasa o Treino. **T-D1 a T-D7 já aprovadas** (não rediscutir). Não autorizado: three.js no app principal, banco e migrações sem justificativa e autorização específica, Alimentação, Rotina, Início, sistema de backup, publicação ou deploy, commit, push, merge, centenas de animações. Ao concluir a T1: relatório, testes, exemplos da biblioteca e parar antes do protótipo 3D | Decisões registradas; T1 em execução |
| 08/12/2026 | **Saiyan Project: "Tudo do jeito que está no Lyfta"** (01:18), depois **auditoria completa só de leitura** (16:23) | Implementado em 08/12; auditoria entregue com 20 problemas, sem alterar arquivos |
| 11/12/2026 | **Validação e correções controladas** (15:18): não reconstruir, não aumentar volume, não inventar exercícios, equipamentos, descansos ou dados; etapas com plano e aprovação; sem commit, merge ou publicação. Aprovados: semana Seg Push, Ter Pull, Qua Legs, Qui descanso, Sex Upper, Sáb Lower, Dom descanso; aquecimento incluído nas faixas; série vazia só com confirmação, marcada "sem registro", fora de volume, recordes e progressão, sem pré-preencher o próximo treino; Pull pela leitura atual do Lyfta (T-bar 4×8–20, Puxada 2×8, Remada 2×8, Pulldown 2×8, Rosca 5×3–7, sem Rosca Scott), conferindo nomes e equipamentos. **Sem aprovação definitiva:** descansos, hip thrust e panturrilha sentado | Plano da Etapa 1 entregue |
| 11/12/2026 | **Etapa 1 aprovada** (16:14). D1: alternativa A (carga da mesma série do registro equivalente, apagada e identificada como sugerida, sem progressão; ao concluir, vale como confirmada). D2: carga e repetições; peso do corpo, repetições; tempo, segundos; carga zero válida. D3: filtros por dia na evolução, com ficha e dia em cada execução. D4: corrigir o cartão do Início numa etapa futura, não na Etapa 1. Sem mudar banco, esquema, migrações, backup, fichas ou exercícios; testes unitários e no Chrome; compatibilidade com backups antigos. Depois, **autorizada a mudança no validador de sessões** (série concluída sem repetições ou segundos), sem mudar banco nem backup | Etapa 1 implementada (relatório acima); Etapas 2 a 4 não iniciadas |
| 12/12/2026 | **Prévia, rotina do Lyfta e bonecos 3D.**<br>**Prévia (00:33):** atualizar.<br>**Rotina (00:47):** "Push Pull Legs e Upper Lower" exatamente como no Lyfta, sem inventar nada nem adicionar função. Dias: seg Push, ter Pull, qua Legs, qui descanso, sex Upper, sáb Lower.<br>**Bonecos:** um boneco 3D animado com descrição escrita para cada exercício da rotina.<br>**Respostas:** descansos de hoje; boneco desenhado pelo app, sem biblioteca; descrições da fonte, mais as que faltam escritas por mim e marcadas; rotina já, depois 3 bonecos de amostra | Rotina e 3 bonecos implementados (relatório acima); os outros 25 aguardam sua aprovação do visual |

Decisões técnicas da Fase 1 adotadas como propostas no planejamento (seção 11 do escopo): atalhos de nome ao criar refeição; dias futuros só como prévia; alimento usado no plano só pode ser arquivado; horário obrigatório; virada das 04:00 fixa (informada em Ajustes → Sobre); medidas caseiras depois.

## Treino — T1: relatório (aguardando sua avaliação)

Pedido em 07/12/2026, 15:38 ("concentre o trabalho na conclusão da T1"). Escopo seguido: o da T1 em [`docs/treino-reformulacao.md`](docs/treino-reformulacao.md). Nada foi publicado nem enviado para o Git; banco, backup, Alimentação, Rotina e Início não foram alterados; a fundação 3D não foi iniciada.

### O que foi feito

- **Biblioteca com 360 exercícios** (342 do Free Exercise DB, em domínio público; 18 do wger, em CC BY-SA 4.0, com o autor de cada registro), em 12 lotes de curadoria: nome usado no Brasil, outros nomes, nome internacional, família de variações, músculos detalhados, equipamento e acessórios, padrão de movimento, categoria, mecânica, execução, forma de registro e modo de carga.
- **Ajuda frase a frase**: 3.220 frases de origem; 3.179 traduzidas, cada uma ligada à frase original; 41 não exibidas, das quais 12 são referências a seções ou links que não existem no app e 29 (em 16 exercícios) foram ocultadas com motivo registrado: a regra antiga "o joelho não pode passar da ponta do pé" (agachamentos, avanços, extensora) e a respiração invertida de duas variações de stiff. O original continua em "Ver texto original".
- **Correções de classificação**: 16 correções da regra automática, todas com motivo tirado do texto da fonte (por exemplo, a fonte marca o quadríceps na adução na polia; o crucifixo inverso sentado na polia é abdução horizontal, não elevação lateral). Os 18 registros do wger têm a classificação definida a partir do texto, com o que o registro diz ao lado, no relatório.
- **Gerador** `tools/exercises/`: cópia reproduzível das fontes (commit e data), regras, curadoria por lote, verificação de tudo o que o escopo pede (falha se faltar algo) e relatório em `tools/exercises/RELATORIO.md`.
- **App**: o índice da biblioteca vai no pacote (104,7 KB; JS principal de 136,2 para 153,8 KB com gzip); as instruções ficam num arquivo próprio (664 KB, 115 KB com gzip), pré-cacheado e lido só quando a ajuda abre. Busca nova (nome igual > começo do nome > todas as palavras > outros nomes > favoritos > recentes > uso), incluindo nome internacional e original. Ajuda com identificação completa, músculos detalhados, fonte, licença, aviso de adaptação e link do registro; carregamento e erro com "Tentar de novo". Créditos e licenças em Ajustes → Sobre. Telas atuais sem redesenho.
- **Exercício próprio com nome igual** a um nome ou outro nome da biblioteca passa a ser recusado (a regra já existia; agora alcança a biblioteca).

### Critérios de aceitação

| Critério | Resultado |
| --- | --- |
| ≥ 300 exercícios | 360 |
| Mínimos por região | 25 de 26 atendidos; **adutores 3 de 4** (exceção registrada no gerador, decisão pendente) |
| Nenhum nome ou apelido duplicado | Conferido no gerador e em teste |
| Fonte, licença, grupo, músculo principal, equipamento, padrão e registro em todos | Conferido no gerador e em teste |
| Nenhuma frase de ajuda sem origem | Conferido no gerador e em teste |
| Busca: "supino reto", "puxada", "voador", "stiff", "pulldown", "rosca martelo" | Teste unitário e teste no Chrome |
| Backup antigo restaura | Teste unitário (backup da 0.4 e ficha com exercício da biblioteca) |
| App funciona offline | Teste no Chrome: sem rede, a ajuda de um exercício abre com as instruções |
| Índice ≤ 150 KB | 104.735 bytes |

### Testes executados (resultado real)

`npm test` em 07/12/2026 (16:52 e de novo às 21:16–21:19, depois de uma pausa), saída 0 nas duas vezes: tipos (3 configurações) sem erro; **194 testes unitários aprovados, 0 falhas**; build de produção; **104 testes no Chrome aprovados, 0 falhas**. Novos ou alterados:

- `tests/unit/exercise-library-data.test.ts` (novo, 11 testes): tamanho e cobertura, os cinco exercícios do protótipo 3D, unicidade de ids, nomes e outros nomes, campos obrigatórios, instruções com fonte e licença, frases com origem, ajuda de um exercício real, buscas exigidas, busca sem acento e por nome internacional, limite do índice, carregamento das instruções (uma vez, nova tentativa depois de falha, versão errada recusada).
- `tests/unit/training-library.test.ts`: fixture no formato novo; ajuda com instruções carregadas, identificação completa e estado pendente.
- `tests/unit/backup-training.test.ts`: backup da 0.4 restaura com a biblioteca preenchida; ficha com `lib:supino-reto-barra` faz ida e volta; id inexistente é recusado.
- `tests/e2e/training.test.ts`: biblioteca aberta desde o começo; exercícios próprios com nomes que não existem na biblioteca (nome repetido é recusado); filtros conferidos só nos seus; busca real; ajuda de exercício da biblioteca; adicionar "Puxada frontal aberta" a um dia e conferir depois de recarregar. Durante os ajustes, um teste antigo falhou de forma intermitente porque `getByText("Ficha ativa")` também casava com o aviso "… agora é a ficha ativa."; passou a usar o texto exato. Depois disso, três execuções seguidas sem falha.
- `tests/e2e/pwa.test.ts`: ajuda de um exercício da biblioteca sem internet.

### Arquivos

| Arquivo | Mudança |
| --- | --- |
| `tools/exercises/` (`snapshot.ts`, `rules.ts`, `build.ts`, `curadoria/*.ts`, `sources/`, `ids-publicados.json`, `RELATORIO.md`, `README.md`) | Gerador, fontes copiadas, curadoria e relatório |
| `src/domain/training/types.ts`, `taxonomy.ts` | Tipos e taxonomia ampliados (28 músculos, 29 padrões, equipamentos novos) |
| `src/data/exercises/indexCodec.ts`, `libraryIndex.ts` (gerado), `library.ts` | Índice compacto, leitura e carregador das instruções |
| `public/library/exercicios-v1.json` (gerado) | Instruções e fontes |
| `src/domain/training/library.ts` | Busca nova e ajuda com os dados novos |
| `src/features/training/library/ExerciseHelpSheet.tsx` | Instruções sob demanda, estados de carregamento e erro, fonte e licença |
| `src/features/settings/AboutSection.tsx` | Créditos da biblioteca |
| `public/licenses/CC-BY-SA-4.0.txt`, `Unlicense-free-exercise-db.txt` | Textos das licenças |
| `tests/…` (cinco arquivos acima) | Testes |
| `docs/biblioteca-exercicios.md` | Versão 2: o que foi implementado e o que ficou pendente |
| `docs/fontes-exercicios.md`, `docs/treino-reformulacao.md` | O que entrou (com autores) e situação da T1 |
| `package.json` | Versão `0.5.0-dev.1` |
| `PROGRESS.md` | Esta entrada, sem apagar nada |

### Pendências

1. **Adutores 3 de 4**: as fontes licenciadas não têm um quarto exercício distinto. Decidir entre nova fonte na T3 ou rever o mínimo.
2. **Revisão técnica** das 29 frases ocultadas com motivo e das 16 correções de classificação, por profissional de Educação Física (o mesmo fluxo de validação aprovado para o 3D).
3. Do plano da biblioteca, ficou para T2/T3: "Basear em um exercício da biblioteca", aviso "Já existe: …" ao digitar, versão da biblioteca em Ajustes, mensagem "Atualize o app para restaurar este backup", busca por grupo, músculo e equipamento como palavras, teste de desempenho com 2.000 itens, mapa de músculos e ilustrações.
4. Carregamentos (caminhada do fazendeiro, com peso de um lado só), corda naval e trenó registram só tempo; carga e distância dependem do modelo de registro (T4).
5. **Puxada frontal do protótipo 3D**: a biblioteca tem "Puxada frontal aberta" e "Puxada frontal fechada"; a fonte da aberta descreve as três larguras de pegada. A variante aprovada para o 3D (pronada, largura moderada) pode pedir identificação própria, como manda a regra de variações.
6. Prévia no Claude não atualizada (publicação não autorizada).

### Próxima etapa

Pela sequência aprovada: fundação 3D e protótipo dos cinco exercícios, isolados do app. **Só depois da sua avaliação da T1.**

## Demonstrações 3D — etapa 1: relatório (aguardando sua avaliação)

Pedido em 07/12/2026, 13:37. **Só pesquisa e documentação.** Nenhum código, dependência, banco, migração, backup, outra área ou identidade foi alterado; nada foi publicado nem enviado para o Git. Os testes rodaram numa pasta temporária fora do projeto.

### O que foi feito

- **Pesquisa**: motores (three.js, React Three Fiber, Babylon.js, model-viewer, PlayCanvas, WebGL2, WebGPU), formatos (glTF/GLB, quantização, meshopt, Draco, KTX2, VRM), fontes de corpo e animação (MakeHuman/MPFB2, Quaternius, CMU, Mixamo, Fit3D, AMASS/SMPL, Bandai Namco, Ready Player Me), ferramentas (Blender, Cascadeur, MediaPipe, DeepMotion), cotas e limpeza de armazenamento, e literatura de biomecânica dos 5 exercícios.
- **Testado**: visualizador mínimo com three.js = 160 KB comprimido; modelo com esqueleto e animação renderizado no Chrome com a CSP de produção; texturas embutidas e WebAssembly bloqueados pela CSP atual; clipe de 2,5 s quantizado de 259 KB para 41 KB (16 KB comprimido); MPFB2 com recursos CC0 e rig de 53 ossos acessível por `git clone`.
- **Conclusão principal**: viável tecnicamente, mas não há animações de academia prontas com licença para o app; as animações terão de ser produzidas e validadas por profissional. Arquitetura recomendada: híbrida (corpo CC0 próprio, clipe por exercício gerado de uma ficha de movimento com fontes, setas calculadas do clipe, alternativa 2D gerada do mesmo clipe).

### Arquivos

| Arquivo | Conteúdo |
| --- | --- |
| `docs/demonstracoes-3d-viabilidade.md` (novo) | Os 15 itens pedidos, com a marcação testado, pesquisado, licença a confirmar ou hipótese, e as decisões 3D-D1 a 3D-D9 |
| `PROGRESS.md` | Esta entrada, sem apagar nada |

### Decisões pedidas

3D-D1 arquitetura híbrida; 3D-D2 three.js puro em pacote separado (dependência nova); 3D-D3 liberar pacotes neste ambiente ou fazer o corpo base no seu computador; 3D-D4 quem valida e "só aparece demonstração aprovada"; 3D-D5 posição no plano do Treino (3D-1 e 3D-2 depois da T1, 3D-3 depois da T3); 3D-D6 começar pelos 5 e depois lista priorizada; 3D-D7 manter a CSP; 3D-D8 visual de manequim grafite com rosa nos músculos; 3D-D9 variantes do protótipo (agachamento com barra alta, puxada aberta pronada à frente).

### Próxima etapa proposta: 3D-1 (fundações)

Só com sua autorização.

## Treino — T0: relatório (aguardando sua avaliação)

Pedido em 07/12/2026, 00:26. **Só pesquisa, auditoria e planejamento.** Nenhum arquivo de código, banco, migração ou backup foi alterado; nada foi publicado nem enviado para o Git.

### O que foi feito

- **Pesquisa com os dados de verdade**: Free Exercise DB, wger, Everkinetic, Workout Guide, exercemus e exercises-dataset foram clonados (somente leitura, fora do projeto) e analisados por script. O `git clone` funciona neste ambiente, então **não é mais preciso anexar o `exercises.json`** (pendência antiga resolvida).
- **Licenças conferidas** na fonte de cada base e nos termos de ExRx, MuscleWiki, StrengthLog, ACE, ExerciseDB, Gym visual, RepDB, WorkoutLabs e Muscle & Motion.
- **Contagem**: 2.802 nomes distintos identificados; 1.361 candidatos de força nas fontes utilizáveis; 233 confirmados por duas fontes utilizáveis independentes; concordância de 84% no grupo muscular principal entre fontes. Curadoria completa: zero, por ser trabalho da T1.
- **Ilustrações**: Everkinetic e Workout Guide (CC BY-SA 4.0) servem; as imagens do Free Exercise DB não (licença não declarada). Amostra renderizada no fundo grafite: o traço branco combina com a identidade, mas os quadros precisam de revisão um a um. Mapa de músculos possível com contornos MIT.
- **Auditoria do Treino**: dados (esquema 5) e domínio sólidos e reaproveitáveis; os problemas estão na interface (três níveis, folha com ~12 controles, setas em tudo, um exercício por vez) e na biblioteca vazia. Nenhuma etapa de T1 a T5 precisa de nova versão do banco.

### Documentos

| Arquivo | Conteúdo |
| --- | --- |
| `docs/treino-reformulacao.md` (novo) | Visão, diagnóstico, fichas, detalhes, treino em andamento, histórico, visual, dados, etapas T1 a T6 com critérios, testes, riscos e arquivos, decisões T-D1 a T-D7 |
| `docs/biblioteca-exercicios.md` (novo) | Modelo do registro, taxonomia, classificação automática, duplicatas, ids e versões, busca, mídia, gerador, metas de cobertura |
| `docs/fontes-exercicios.md` (novo) | Fontes, licenças, decisões de uso e método de contagem |
| `docs/reformulacao.md`, `docs/fase-2-escopo.md` | Uma linha de status apontando para o plano novo |
| `PROGRESS.md` | Esta entrada, sem apagar nada |

### Decisões pedidas (seção 12 do plano)

T-D1 quando retomar a R1; T-D2 aceite da T1 com ≥ 300 exercícios; T-D3 novos equipamentos nas validações (aditivo, sem migração); T-D4 ilustrações guardadas ao ver, com "Baixar todas"; T-D5 histórico e gráfico simples na T5 (revê a D6); T-D6 seções Hoje · Fichas · Histórico · Exercícios; T-D7 CC BY-SA 4.0 para os dados e desenhos adaptados.

### Próxima etapa proposta: T1 (biblioteca oficial e estrutura de dados)

Só com sua autorização.

## Reformulação — R0: relatório (aguardando sua avaliação)

Autorizada em 06/12/2026, 21:33. **O RPG saiu do app e a identidade nova está aplicada em todas as telas.** As telas da Rotina (R1), do Treino reformulado (R2), do painel do Início (R3) e da Alimentação (R4) vêm nas próximas etapas, cada uma com sua autorização.

### O que foi realizado

- **Identidade (tokens):**
  - fundo `#000000`, cartões `#121214`, folhas `#1B1B1F`, controles `#26262B`;
  - texto `#F4F4F6` e `#A1A1AA`;
  - rosa `#FF4F9A` (Treino), verde `#3BD98A` (Alimentação), roxo `#A07CFF` (Rotina), vermelho-alaranjado `#FF5A4F` (erros);
  - borda de controle `#6E6E78` (≥ 3:1);
  - raios de 12 px (controles), 20 px (cartões), 24 px (folhas) e pílula;
  - durações e curvas de movimento.
- **Cor por área:** o app marca a área da tela no `<html>` (`data-area`). Botões principais, abas internas, seleções, caixas de marcar, barras e ícones de estado vazio ficam rosa no Treino, verde na Alimentação, roxo na Rotina e brancos no Início e nos Ajustes, sem duplicar componentes. Folhas e avisos herdam a cor.
- **Tipografia:** só Fira Sans (400, 500 e 600). A Cardo e a licença dela saíram; títulos em 600 com espaçamento levemente fechado.
- **Componentes:**
  - restilizados: superfícies sem borda e com brilho de 1 px no topo; abas internas em pílula na cor da área; estado vazio com o ícone num círculo da área; botão principal com retorno ao toque;
  - novos: `Card` (cartão com ícone da área, título, texto à direita e toque inteiro), `Pill` e `ProgressBar` (preenche do zero e anima ao mudar, só com `transform`).
- **Navegação:**
  - 4 abas (Início, Alimentação, Treino, Rotina);
  - o ícone da aba ativa fica na cor da área, sobre uma pílula única que desliza entre as abas (e desce no trilho lateral do desktop);
  - a troca de tela entra com opacidade e subida de 8 px em 180 ms.
- **Fim do RPG:**
  - removidos: lore de Valcinza, tela e aba Jornada, sigilo de nível, linha "Missões", variantes visuais de "chefe" e "recompensa", textos de RPG da descrição do app, comentários sobre XP e o simulador de XP (`tools/xp-sim.mjs` e o resultado);
  - `#/jornada` leva ao Início.
- **Início provisório:** saudação, próximo passo e um cartão por área com o estado real:
  - Alimentação: refeições consumidas sobre as não ignoradas (D4), kcal, barra verde e próxima refeição;
  - Treino: próximo treino ou "Monte sua ficha";
  - Rotina: vazio até a R1.

  O painel com o anel de frequência é a R3.
- **Ícone do app:** anel em três arcos (rosa, verde e roxo) com a seta branca ao centro, sobre preto. `theme-color` e o fundo do manifest passaram a `#000000`.

### Conferência da identidade (D7)

- Li as cores dos repositórios do Tenaz e da Nutriva (só leitura, nada alterado):
  - o Tenaz usa âmbar/dourado `#E5AB4E` sobre quase-preto `#0C0D0F`;
  - a Nutriva usa verde-menta (`#86D59B`, `#21864A`) sobre fundos esverdeados (`#111E15`).
- Nenhum dos dois usa rosa ou roxo como identidade. O verde do ASCEND (`#3BD98A`) é mais saturado, fica só na Alimentação e as superfícies são neutras. Não há conflito.

### Ajuste em relação ao plano

`ProgressRing`, `CheckRow` e `DayDots` serão criados nas etapas que os usam (R1 a R3), em vez de ficarem prontos sem uso na R0. Assim nenhum componente entra sem tela e sem teste.

### Arquivos

Removidos:

- `src/domain/lore/valcinza.ts`, `src/features/journey/` (tela e CSS);
- `src/ui/components/Sigil.tsx` e `.css`;
- `src/ui/fonts/cardo-*.woff` (3), `public/licenses/Cardo-OFL.txt`;
- `tools/xp-sim.mjs`, `tools/xp-sim-resultado.txt`.

Novos:

- `src/ui/components/Card.tsx` e `.css`, `ProgressBar.tsx` e `.css`;
- `tests/unit/design-tokens.test.ts`.

Alterados:

| Arquivo | Mudança |
| --- | --- |
| `src/ui/styles/tokens.css` | Reescrito |
| `fonts.css`, `base.css` | Uma família só; títulos em 600 |
| `TabBar.tsx` e `.css` | 4 abas, indicador que desliza, cor por aba |
| `Layout.*`, `GroupedList.*`, `EmptyState.css`, `Button.css`, `Field.css`, `BottomSheet.css` | Estilo novo; sem as variantes de RPG |
| `src/ui/icons.ts`, `src/ui/index.ts` | Ícone do mapa renomeado; `Card`, `Pill` e `ProgressBar` exportados |
| `src/app/AppShell.*`, `router.ts` | Abas, área no `<html>`, `#/jornada` → Início, entrada de tela |
| `src/app/NotFoundScreen.tsx` | Ícone renomeado |
| `src/features/home/HomeScreen.tsx`, `Home.css` | Início provisório |
| `src/features/settings/AboutSection.tsx` | Créditos só da Fira Sans |
| `src/domain/training/history.ts` | Comentário sem XP |
| CSS de Treino e Alimentação | Cores pelo papel, não pela paleta antiga |
| `package.json` | Versão `0.4.0-dev.3` |
| `src/index.html`, `public/manifest.webmanifest`, `public/icons/*`, `favicon.ico`, `tools/icons.ts` | Descrição, cores e ícone |

**Testes ajustados** (só o que mudou de propósito): abas e área, ausência de RPG, fonte única, cores do manifest, duração da transição (180 ms) e `#/jornada`. Um teste do Treino ganhou espera pela navegação.

### Testes executados e resultados

`npm test` completo: 3 configurações de tipos e **177 testes unitários** (eram 171), todos aprovados; build de produção. Testes no Chrome: **100 de 100 aprovados** na execução final (eram 99; entrou o teste de `#/jornada`).

- **Nova suíte `design-tokens` (unitário, 6 testes):**
  - fundo preto e superfícies grafite;
  - texto, texto secundário, as três cores de área e o vermelho de erro com contraste ≥ 4,5:1 em todas as superfícies;
  - texto preto sobre as cores das áreas;
  - borda de controle ≥ 3:1;
  - cada área com a sua cor;
  - uma família só;
  - movimento zerado com "reduzir movimento".
- **Testes de rotas (unitário):** 4 abas, área de cada tela, `#/jornada` → Início.
- **No Chrome:**
  - Início sem nenhum texto de RPG e com um cartão por área;
  - as 4 abas trocam a cor da área;
  - só a Fira Sans é carregada;
  - `#/jornada` leva ao Início.
- **Duas execuções completas tiveram uma falha cada, ambas de tempo dentro do próprio teste:**
  - no Treino, a lista foi lida antes de a navegação terminar;
  - na Alimentação, o resumo foi lido antes de a gravação assíncrona atualizar o total.

  Os dois testes passaram a esperar a tela atualizar, sem mudar o que conferem. Depois disso, a suíte da Alimentação passou duas vezes seguidas e a completa passou inteira.

### Riscos e pendências

- O Início, a Rotina, o Treino e a Alimentação ainda usam a organização antiga, já com a identidade nova; mudam nas próximas etapas.
- A fluidez das animações num Android intermediário precisa ser confirmada no aparelho.
- O código principal ficou em 136,2 KB (gzip; eram 137,1 KB), e cerca de 68 KB de fontes saíram do download e do armazenamento offline.

### Preservação dos dados

- A R0 não mudou o banco, as migrações, o backup nem nenhum dado.
- O RPG não tinha dados gravados; nada foi apagado.

### Próxima etapa: R1 (Rotina)

- Migração v6 só aditiva: stores das tarefas e marcações, e a meta semanal de treinos com valor inicial 4, guardada para a R2.
- Repositório e backup.
- Checklist do dia com "Nova tarefa" no fim da lista, marcar e desmarcar com animação, tarefas diárias com dias da semana opcionais, pausar e reordenar.
- Anel roxo pequeno de progresso (`ProgressRing`) e `CheckRow`.

## Reformulação: planejamento (aprovado em 06/12/2026)

Plano completo: [`docs/reformulacao.md`](docs/reformulacao.md). Nada foi implementado; nenhum código, commit, merge ou publicação nesta etapa.

**O que a análise encontrou:**

- O RPG existe só em código e textos: a lore de Valcinza, a tela Jornada, o sigilo de nível no Início, a aba e a rota `jornada`, a linha "Missões" e a descrição do app. **Nenhum dado gravado depende dele**, então a remoção não apaga nada do usuário.
- Os tokens de cor já são semânticos: a identidade nova troca valores, não reescreve as telas.
- A Alimentação já registra o status de cada refeição (consumida, pendente…), que alimenta o progresso do Início sem dado novo. O ponto fraco é adicionar um alimento: são três folhas empilhadas (refeição, busca, quantidade).
- No Treino, os dados e regras das etapas A e B servem, mas a navegação tem três níveis até ver os exercícios de um dia, e a configuração mostra 12 controles de uma vez. Ainda não existe tela para registrar um treino feito, o que o anel do Início exige.
- A Rotina não tem dados nem telas.

**Proposta:**

- **Identidade:**
  - fundo `#000000`, superfícies grafite;
  - rosa `#FF4F9A` (Treino), verde `#3BD98A` (Alimentação), roxo `#A07CFF` (Rotina), com contraste conferido;
  - só Fira Sans (a Cardo sai), cantos mais arredondados;
  - animações só em CSS e SVG (troca de aba, preenchimento de anéis e barras, marcação de itens), respeitando "reduzir movimento".
- **Navegação:** 4 abas (Início, Alimentação, Treino, Rotina), com a cor da área na aba ativa.
- **Início:** três cartões (treinos da semana em anel rosa sobre a meta semanal, refeições do dia em barra verde, tarefas do dia em barra roxa), todos de registros reais e com estados vazios.
- **Treino:** a ficha ativa abre com os dias em pílulas e os exercícios na própria tela; edição no lugar; editor curto ("Mais opções" para o resto); biblioteca com "+" que adiciona na hora; registro do treino feito.
- **Alimentação:** marcar refeição com um toque; quantidades editáveis no próprio item; adicionar alimento numa folha só; dietas em cartões.
- **Rotina:** checklist com campo "Nova tarefa" no fim da lista, marcar e desmarcar com um toque, progresso do dia.
- **Dados:** migração v6 só aditiva (stores da Rotina e a meta semanal nas preferências do Treino).

**Etapas** (cada uma com sua autorização):

1. R0: fundação visual e fim do RPG.
2. R1: Rotina.
3. R2: Treino.
4. R3: Início.
5. R4: Alimentação.
6. R5: acabamento.

**Decisões para você** (seção 11 do plano), em resumo:

- D1: como registrar um treino feito;
- D2: meta semanal;
- D3: repetição das tarefas;
- D4: cálculo do progresso das refeições;
- D5: fonte;
- D6: destino das etapas C a E;
- D7: conferir que as cores não repetem as do Tenaz nem as da Nutriva;
- D8: ordem das etapas.

## Fase 2 — Etapa B: relatório (avaliado: a experiência do Treino será reformulada)

Pedido de 03/12/2026, 22:49 ("Pode começar as etapas"), com as escolhas: uma etapa de cada vez e seguir sem a biblioteca curada por ora. **O "Em construção" saiu do Treino.** A execução do treino (Etapa C), o histórico (D) e a integração com o Início (E) continuam pendentes.

### O que foi realizado

- **Treino com três seções:** Semana, Fichas e Exercícios. O subtítulo antigo ("o detalhe continua no seu app de treino") foi trocado.
- **Semana:** a faixa dos 7 dias (como antes) e um cartão com o que está planejado para hoje ou com o próximo treino da ficha ativa. Sem ficha, o cartão mostra "Monte sua ficha"; com fichas mas nenhuma ativa, "Escolher ficha". Não há botão de iniciar: a execução é da Etapa C.
- **Exercícios (biblioteca):**
  - busca sem acentos por nome e nomes alternativos (e pelo nome original, quando houver biblioteca);
  - filtro de grupo muscular em chips e de equipamento numa folha, combináveis com a busca;
  - Favoritos, Recentes (até 10) e Todos;
  - exercícios personalizados: cadastrar, editar e excluir com segurança (bloqueado se estiver numa ficha, com a lista de onde está).
- **Ajuda de cada exercício:**
  - identificação, execução, músculos, observações e fonte, com o aviso de segurança;
  - o que falta aparece como "Não informado" (seu exercício) ou "Não cadastrado na fonte" (biblioteca);
  - a ajuda da biblioteca já mostra posição inicial, movimento, finalização, dicas, cuidados, erros comuns, variações relacionadas e o texto original frase a frase;
  - o espaço para imagens só aparece quando houver mídia licenciada.
- **Fichas:**
  - criar (a primeira vira a ativa), editar nome e descrição, duplicar, arquivar e restaurar (arquivar a ativa tira a ficha ativa), excluir (os treinos feitos continuam no histórico) e escolher a ativa;
  - **Dias:** nome, dias da semana opcionais, duração estimada opcional, duplicar, excluir com confirmação e reordenar com botões ↑ ↓ de 48 px;
  - **Exercícios do dia:** adicionar vários de uma vez (a ajuda abre antes de adicionar e dá para cadastrar um exercício novo no meio da seleção), reordenar e tirar do dia.
- **Configuração do exercício na ficha:**
  - forma de registro (carga, só repetições, tempo) e método (normal, unilateral, isometria, drop-set, rest-pause, bi-set), com explicação do que cada um registra;
  - séries (− e +), meta fixa, faixa ou sem meta, carga planejada opcional;
  - "Ajustar séries uma a uma" (aquecimento, meta e carga por série);
  - descanso com atalhos, passo dos botões (padrão, 0,5, 1, 2,5 ou outro) e observações;
  - erros explicados no campo.
- **Padrões ao adicionar:** a última configuração usada para o exercício; senão, os padrões das preferências (3 séries, 10 repetições, 60 s). Exercício por tempo entra sem meta.
- **Ajustes, seção Treino:** passo dos botões − e + (0,5, 1, 2,5 kg ou outro) e padrões ao adicionar exercício, com a explicação de que o passo não é recomendação de aumento.
- **Componente `Stepper`** (− e + de 48 px), para as séries agora e para a execução na Etapa C.

### Decisões e desvios do escopo

| Ponto | O que foi feito | Motivo |
| --- | --- | --- |
| Biblioteca curada (~150 exercícios) | **Pendente.** O app explica que a biblioteca está vazia e pede o cadastro dos seus exercícios | O `exercises.json` não pôde ser baixado (rede bloqueada); você escolheu seguir sem ele. A estrutura (busca pelo nome original, ajuda com as seções da fonte, original frase a frase, variações, mídia) está pronta e testada com entradas de teste |
| Gravação da ficha | **Cada ação grava na hora** (como nas dietas da Alimentação), no lugar do rascunho com "Salvar ficha" previsto no escopo (seção 10) | Nada se perde ao sair, não há aviso de "alterações não salvas" e cada mudança continua atômica (a ficha inteira é gravada de uma vez) |
| Rótulos da forma de registro | "Carga", "Só reps" e "Tempo", com a explicação embaixo | "Carga e repetições" quebrava em 360 px |
| Endereços `#/treino/historico` e `#/treino/sessao` | Mostram a Semana até as etapas C e D | Sem tela antes da hora |
| Validação de mídia | Função `mediaProblem` (licenças aceitas, crédito, arquivo local, descrição) | O gerador que a usa entra com a curadoria |
| Versão | `0.4.0-dev.2` | Marca a mudança no app |

### Critérios da Etapa B

| Critério | Situação |
| --- | --- |
| 1 (sem dados, nada inventado) | Atendido no Treino. O próximo passo "Monte sua ficha" no Início é da Etapa E (critério 37) |
| 2, 3, 6, 7 (fichas, dias, personalizados, configuração) | Atendidos |
| 4 (busca e filtros, ajuda antes de adicionar) | Atendido; o nome original só existe quando houver biblioteca |
| 5 (página de ajuda) | Estrutura atendida e testada; o conteúdo da biblioteca depende da curadoria |
| 26, 27, 28 (favoritos, recentes, última configuração) | Atendidos; nos recentes, o uso em treino concluído entra na Etapa C |
| 32 (passo configurável) | Atendido nos Ajustes e por exercício |
| 36 (mídia) | Estrutura e validação prontas; o gerador entra com a curadoria |

### Arquivos

Novos:

- `src/domain/training/library.ts` (catálogo, busca, filtros, favoritos, recentes, ajuda, mídia)
- `src/domain/training/format.ts` (textos curtos)
- `src/features/training/state.ts`, `Training.css`, `shared/Rows.tsx`
- `src/features/training/library/`: `ExerciseBrowser.tsx`, `ExerciseHelpSheet.tsx`, `CustomExerciseSheet.tsx`, `ExercisesSection.tsx`
- `src/features/training/programs/`: `ProgramsSection.tsx`, `Sheets.tsx`, `ExerciseConfigSheet.tsx`
- `src/features/settings/TrainingPrefsSection.tsx`
- `src/ui/components/Stepper.tsx`, `Stepper.css`
- `tests/unit/training-library.test.ts`, `tests/e2e/training.test.ts`

Alterados:

| Arquivo | Mudança |
| --- | --- |
| `src/features/training/TrainingScreen.tsx` | Reescrito com as três seções |
| `src/domain/training/types.ts` | Tipo completo da biblioteca (ajuda, fonte, mídia) |
| `src/app/boot.ts`, `src/features/backup/backupActions.ts` | Carregam o estado do Treino (ao abrir e depois de importar backup) |
| `src/features/settings/SettingsScreen.tsx`, `Settings.css` | Seção Treino |
| `src/ui/icons.ts`, `src/ui/index.ts` | Ícones (↑, ↓, estrela, ajuda, filtro) e `Stepper` |
| `package.json` | Versão |
| `tests/e2e/backup.test.ts` | Espera o histórico antes de recarregar (ver Testes) |

Nenhum arquivo da Alimentação mudou. O banco continua no esquema 5.

### Testes executados e resultados

`npm test` completo: 3 configurações de tipos e **171 testes unitários** (eram 162), todos aprovados; build de produção. **99 testes no Chrome** (eram 83): na primeira execução completa, 98 passaram e 1 falhou. A causa estava no próprio teste e foi corrigida (abaixo); depois disso, os 99 passaram.

| Suíte nova | Testes | Cobre |
| --- | --- | --- |
| `training-library` (unitário) | 9 | Busca sem acentos, por palavras em qualquer ordem, por nome popular e original; filtros combinados; excluídos e retirados fora das listas; favoritos e recentes sobem; Favoritos, Recentes (até 10) e Todos; ajuda da biblioteca (ausências, linha única para orientações vazias, original com tradução, variações); ajuda do personalizado; mídia recusada sem licença, crédito, arquivo local ou descrição; textos da configuração, descanso e dias da semana |
| `training` (Chrome, app real) | 16 | Treino sem dados e sem "Em construção"; cadastro com erros explicados e nome repetido; busca e filtros; ajuda e favorito; edição refletida; ficha (vira a ativa), dias, seleção múltipla com ajuda antes de adicionar e padrões; configuração com faixa, séries, descanso, passo 1,25 e carga 42,5 preservados, erros explicados; isometria, unilateral e séries uma a uma; reordenar, duplicar, editar e excluir; cartão de hoje (terça planejada); duplicar, arquivar (tira a ativa), restaurar e excluir ficha; exercício em uso bloqueado, recentes; preferências do treino e persistência ao recarregar; última configuração como padrão; layout em 360, 390, 430, 768 e 1280 px e a folha de configuração em 360 px; nenhum erro de JavaScript |

**Correção em teste existente:** em `backup.test.ts`, o auxiliar que recarrega a página agora espera a folha recém-fechada terminar de voltar o histórico (o voltar do Android) antes de recarregar. A nova seção dos Ajustes deixou a página um pouco mais lenta e expôs essa disputa. Sozinho, o teste passava (duas vezes); na suíte completa, falhava. Nenhuma expectativa do teste mudou.

### Riscos e pendências

- **Biblioteca vazia:** até a curadoria, a busca só encontra o que você cadastrar. Para fazer a curadoria, anexe o `exercises.json` do Free Exercise DB (github.com/yuhonas/free-exercise-db, pasta `dist`).
- **Tamanho:** o código principal passou de 120,9 para 137,1 KB (gzip), e o CSS de 7,0 para 7,8 KB. A biblioteca curada será medida antes de decidir separar o arquivo.
- **Gravação imediata:** quem quiser "desfazer" uma mudança na ficha precisa refazê-la à mão (não há desfazer). Isso vale também para as dietas.
- Os botões ↑ ↓ funcionam, mas arrastar para reordenar continua para depois (como no escopo).
- Validação no Android real (teclado decimal na carga planejada, alcance com uma mão) continua pendente.

### Preservação dos dados

- A Etapa B não mudou o banco nem as migrações.
- Todas as gravações passam pelo repositório validado na Etapa A.
- A importação de backup recarrega o Treino. As suítes da Alimentação e do backup passaram sem mudança.

### O que será feito na Etapa C (depende da sua autorização)

Execução do treino:

- iniciar pela ficha e ver o plano;
- tela do treino com carga anterior, carga e repetições (ou segundos) com − e +;
- unilateral com os dois lados, isometria com cronômetro, métodos informativos visíveis;
- concluir, adicionar e remover série;
- descanso por horário de término (pausar, ±15 s, pular, aviso ao voltar);
- pausar e retomar, recuperação ao reabrir, uma sessão por vez e aviso de outra aba;
- finalização com término sugerido;
- tela acesa (com aviso quando indisponível);
- recentes atualizados ao concluir.

Critérios 9–16, 29–31, 34 e 35.

## Fase 2 — Etapa A: relatório (avaliada; Etapa B autorizada)

Pedido de 03/12/2026, 14:14: implementar só a Etapa A (fundação) do escopo da versão 2. **Nenhuma tela mudou:** o Treino continua mostrando a semana e "Em construção" até a Etapa B. O que mudou é a base de dados e as regras que as próximas etapas vão usar.

### O que foi realizado

- **Regras puras do Treino** (`src/domain/training/`, sem React e sem banco):
  - `types.ts`: tipos, vocabulário em português (grupos, equipamentos, métodos, formas de registro), limites e preferências padrão (passo 1 kg, 3 × 10, 60 s, tela acesa ligada, Epley desligado).
  - `loads.ts`: leitura de carga com vírgula ou ponto, precisão de grama, botões − e + em gramas inteiras (0,1 + 0,1 + 0,1 = 0,3), exibição com até 3 casas sem zeros (42,5; 1,25; 0,125), passo de 0,1 a 50 kg.
  - `timer.ts`: descanso pelo horário de término (pausar, continuar, −15 s, +15 s, "terminou há…").
  - `program.ts`: fichas e dias (criar, renomear, duplicar, arquivar, reordenar, dias da semana, duração estimada), exercícios do dia, configuração com validação explicada, padrão e "última configuração usada".
  - `exercises.ts`: exercício personalizado (validação, nomes alternativos, nome repetido) e regra de exclusão segura.
  - `session.ts`: iniciar como cópia da ficha, carga e repetições anteriores preenchidas (nada aumenta sozinho), séries normal, unilateral (esquerdo e direito, atalho "mesmo valor") e isometria (segundos), concluir, adicionar e remover série, pausar e retomar, descanso, término sugerido para sessão esquecida, finalizar, editar início e duração depois.
  - `schedule.ts`: planejado × realizado na semana, próximo treino pela sequência da ficha, estado do cartão de hoje.
  - `history.ts`: histórico por exercício, maior carga, repetições, séries, comparação neutra, séries dos gráficos (mínimo 2, máximo 20) e Epley opcional (1 a 10 repetições).
  - `records.ts`: validação estrita de cada registro gravado.
- **Migração v5:** cria `customExercises`, `exercisePrefs`, `trainingPrograms`, `trainingSessions` (índices por dia, status e exercício) e `trainingPrefs`. Não lê nem altera nenhum registro existente; as migrações 1–4 não mudaram.
- **Repositório** (`trainingRepository.ts`): tudo em transação.
  - Uma sessão ativa por vez, conferida no banco.
  - Contador de revisão: uma segunda aba com dados antigos recebe aviso de conflito e não sobrescreve nada.
  - Recuperação da sessão ativa ao abrir.
  - Exclusão de exercício personalizado bloqueada se estiver numa ficha, marcada se aparecer em algum treino, definitiva só sem nenhum uso.
  - Excluir ficha mantém as sessões com os nomes copiados e tira a ficha ativa.
  - Consultas por período, por exercício e mais recentes.
- **Backup:** as 5 stores entram no backup, com validadores e verificação de referências (exercício inexistente, ficha inexistente, favorito órfão, ficha ativa ausente ou arquivada, exercício excluído numa ficha, mais de uma sessão ativa). Backups das versões 1–4 continuam importáveis, com o Treino vazio. A prévia da importação mostra as novas stores.
- **Rotas (esqueleto):** `#/treino`, `#/treino/fichas`, `/historico`, `/exercicios` e `/sessao` são reconhecidas; endereços desconhecidos continuam em "Página não encontrada". A tela ainda não usa as seções.
- **Biblioteca:** `src/data/exercises/library.ts` existe e está **vazia**. A curadoria do Free Exercise DB é da Etapa B; nenhum exercício foi apresentado como pronto.

### Decisões técnicas desta etapa

| Decisão | Motivo |
| --- | --- |
| Validadores de registros em `records.ts` (e não em `types.ts`), e os do backup em `trainingValidators.ts`, chamado por `validators.ts` | Mantém os tipos legíveis e muda o mínimo no arquivo compartilhado do backup |
| O Treino reutiliza `parseDecimal` e `searchKeyOf` da Alimentação só por importação | Nenhum arquivo da Alimentação mudou (seção 1.3 do escopo) |
| Meta em segundos vai até 3.600; a de repetições continua até 100 | O limite de 100 do escopo impediria uma isometria de 2 minutos. Registrado no escopo (versão 2.1) |
| Exercício por tempo começa sem meta | Os padrões das preferências são de repetições; não há valor em segundos para inventar |
| Duração de qualquer sessão limitada a 12 h; finalizar com mais que isso pede para ajustar o término | Evita registrar como treino uma sessão esquecida aberta |
| Qualquer treino que contenha o exercício conta como histórico na exclusão | O treino guarda a referência; apagar de vez quebraria o backup |
| Excluir ficha avança a revisão das sessões ligadas a ela | Uma aba aberta com a sessão não restaura o vínculo apagado |
| Atalhos de endereço antigos agora valem por tela (`plano` → `dietas` só na Alimentação) | Antes valiam em qualquer tela |
| `facts.ts` (conexão com o XP) fica para a Etapa E, e a busca da biblioteca para a Etapa B | Como na lista de arquivos de cada etapa do escopo |
| Versão `0.4.0-dev.1` | Marca a mudança para o esquema 5 |

### Arquivos

Novos:

- `src/domain/training/`: `types.ts`, `loads.ts`, `timer.ts`, `records.ts`, `exercises.ts`, `program.ts`, `session.ts`, `schedule.ts`, `history.ts`
- `src/data/repositories/trainingRepository.ts`, `src/data/backup/trainingValidators.ts`, `src/data/exercises/library.ts`
- `tests/unit/training-domain.test.ts`, `tests/unit/backup-training.test.ts`, `tests/unit/fixtures/training.ts`, `tests/e2e/training-data.test.ts`

Alterados:

| Arquivo | Mudança |
| --- | --- |
| `src/data/db/schema.ts`, `migrations.ts` | Stores e migração v5 |
| `src/data/backup/validators.ts` | Inclui os validadores e as referências do Treino |
| `src/features/backup/backupActions.ts` | Nomes das novas stores na prévia da importação |
| `src/app/router.ts` | Seções do Treino, `trainingHref`, atalhos por tela |
| `src/app/services.ts`, `boot.ts` | Repositório do Treino |
| `package.json` | Versão |
| `tests/e2e/harness/harness.ts` | Expõe o repositório e o domínio do Treino aos testes |
| `tests/unit/app.test.ts` | Teste das rotas do Treino |
| Testes existentes (`backup`, `backup-nutrition`, `data-pure`, `nutrition-catalog`, e2e `data`, `backup`, `app`, `nutrition`) | Só a versão esperada do esquema (4 → 5) e a lista de stores; nenhuma outra expectativa mudou |
| `docs/fase-2-escopo.md` | Versão 2.1 e status |

### Testes executados e resultados

`npm test` completo: 3 configurações de tipos, **162 testes unitários** (eram 121), build de produção e **83 testes no Chrome** (eram 73). Todos aprovados.

| Suíte nova | Testes | Cobre |
| --- | --- | --- |
| `training-domain` (unitário) | 34 | Cargas decimais e passo; descanso por horário; fichas, dias e configuração; personalizados e exclusão; sessão (cópia da ficha, 02:30 no dia anterior, métodos, concluir, pausa, finalização, término sugerido, edição, preenchimento anterior); validador recusa registros malformados; semana, hoje e próximo treino; evolução, gráficos e Epley; preferências padrão |
| `backup-training` (unitário) | 6 | Ida e volta completa; 42,5, 1,25 e 0,125 kg e passo 1,25 preservados; backups v2 e v4 importáveis; seis referências quebradas recusadas; sessões ativas duplicadas e registros malformados recusados; exercício da biblioteca só se existir |
| `app` (unitário) | +1 | Rotas do Treino sem afetar as da Alimentação |
| `training-data` (Chrome, IndexedDB real) | 10 | Migração v4 → v5 com dados reais da Alimentação comparados registro a registro; repositório; sessão única; duas conexões (abas) com conflito; recuperação após fechar e reabrir; exclusões seguras; consultas pelos índices; registro inválido não gravado; backup exportado e restaurado idêntico; nenhum erro de JavaScript |

As suítes antigas (Alimentação, Início, navegação, backup, PWA, responsividade) passaram sem mudança de comportamento.

### Problemas encontrados e corrigidos

- Um teste de exclusão supunha que um exercício sem séries feitas não tinha histórico. Mas o treino guarda a referência, então ele conta como histórico (decisão acima).
- O atalho `plano` → `dietas` valia para qualquer tela; passou a valer só na Alimentação.
- Excluir uma ficha com uma sessão aberta em outra aba poderia restaurar o vínculo apagado; corrigido com o avanço da revisão.
- Um erro de tipo no validador da lista de exercícios da sessão foi corrigido antes dos testes.

### Riscos que continuam

- **Esquema 5:** depois de abrir esta versão, a 0.3.0 não abre mais os dados (proteção já existente). Para voltar, use o backup.
- **Tamanho:** o código principal passou de 115,2 para 120,9 KB (gzip), +5,7 KB, sem nenhuma tela nova ainda. A biblioteca (Etapa B) será medida antes de decidir separar o arquivo.
- **Biblioteca vazia** até a Etapa B: backups com exercícios da biblioteca seriam recusados. Hoje nenhum dado pode conter um, porque não há tela para isso.
- **Telas:** o Treino ainda mostra o subtítulo antigo e "Em construção"; muda na Etapa B.
- Nada desta etapa depende de aparelho; a lista de validação no Android (seção 11.4 do escopo) continua valendo para as etapas C e E.

### Preservação dos dados

- A migração v5 só cria stores. O teste no Chrome grava dados reais da Alimentação e dos ajustes num banco v4, migra para a v5 e compara os 9 conjuntos de registros: idênticos.
- O histórico do banco registra `4 → 5`. Uma migração com erro continua sendo desfeita inteira (teste antigo, aprovado).
- Backups das versões 1 a 4 continuam importáveis.
- Nenhum arquivo da Alimentação mudou. Nenhum dado do usuário em localStorage.

### O que será feito na Etapa B (depende da sua autorização)

Fichas e biblioteca, com as primeiras telas do Treino:

- curadoria de cerca de 150 exercícios do Free Exercise DB, com tradução frase a frase, glossário, original guardado, conferência no build e `docs/fontes-exercicios.md`;
- busca sem acentos por nome, nome popular e nome original, filtros de grupo e equipamento, favoritos e recentes;
- página de ajuda com "Não cadastrado na fonte" e aviso de segurança;
- exercícios personalizados;
- fichas: lista, editor de dias e exercícios, configuração e reordenação.

Critérios 1–7, 26–28, 32 e 36. Antes de começar, apresento objetivo, arquivos, decisões, critérios e riscos para sua aprovação.

## Fase 2 — Treino: planejamento revisado (Etapa A autorizada e implementada; Etapa B aguardando)

Documento completo: [`docs/fase-2-escopo.md`](docs/fase-2-escopo.md), versão 2 (03/12/2026). A versão 1 (auditoria e plano) foi revisada a seu pedido; as 7 decisões foram aprovadas e o planejamento está fechado. Na revisão nada foi implementado; a Etapa A veio depois (relatório acima).

**Estado real do módulo** (conferido de novo na revisão):

- `TrainingScreen.tsx` mostra a semana atual e um estado vazio "Em construção", com o subtítulo antigo "O detalhe continua no seu app de treino", que contradiz a nova decisão.
- `WeekStrip.tsx` desenha os 7 dias pelo dia lógico, com a marca de atividade sempre vazia.
- Não há dados, domínio, store nem rotas de treino. O Início mostra o texto fixo "Nenhuma atividade registrada".

**Divergências encontradas na revisão** (seção 1.4 do escopo):

| Divergência | Tratamento |
| --- | --- |
| A suíte de responsividade usa 412 px, não 430 | O Treino será auditado em 360, 390, 430, 768 e 1280 px; os 412 ficam |
| `formatNumber` arredonda para 1 casa (1,25 kg viraria 1,3) | Formatador de carga próprio, com até 3 casas |
| O build não separa arquivos | A biblioteca vai no pacote principal; separar só acima de 40 KB gzip, com aviso |
| `Permissions-Policy` não bloqueia a tela acesa | Mantido; na prévia do Claude ela provavelmente não funciona |

**O que muda da versão 1 para a 2:**

- **Biblioteca:**
  - ajuda organizada em execução (posição inicial, movimento, finalização), orientações (dicas, cuidados, erros comuns), músculos, variações, fonte e original;
  - cada ausência aparece como "Não cadastrado na fonte";
  - campo de demonstrações visuais pronto, vazio na v1, com licença e crédito obrigatórios no build.
- **Busca:** nomes populares e nome original, sem acentos, filtro de equipamento combinável com o de grupo, favoritos e recentes (nova store `exercisePrefs`). Ao adicionar, cada exercício entra com a última configuração usada para ele.
- **Métodos:** normal, unilateral (lados esquerdo e direito) e isometria (segundos) funcionais; drop-set, rest-pause e bi-set informativos. As séries usam "entradas", que aceitam os registros especializados futuros sem mudar a estrutura.
- **Cargas:**
  - kg com decimais preservados em telas, histórico e backup;
  - passo dos botões global (0,5, 1, 2,5 kg ou personalizado) e por exercício, com aritmética em gramas;
  - carga anterior preenchida, sem aumento automático.
- **Evolução:** maior carga, repetições, séries concluídas e comparação neutra com a sessão anterior. Epley desligado por padrão e rotulado como estimativa.
- **Tela acesa:** ligada por padrão quando suportada, pedida de novo ao voltar ao app, com aviso quando indisponível.
- **Segurança dos dados:** uma sessão ativa garantida no banco e contador de revisão contra duas abas.

**Etapas** (cada uma: objetivo, arquivos, decisões, critérios, riscos, sua aprovação, implementação, testes, relatório, PROGRESS):

| Etapa | Conteúdo |
| --- | --- |
| A | Fundação: domínio, migração v5 (5 stores novas, nada existente alterado), repositório, backup e referências |
| B | Fichas e biblioteca: curadoria, busca, filtros, favoritos, recentes, ajuda, personalizados |
| C | Execução: séries e métodos, descanso por horário, pausa, recuperação, sessão única, tela acesa, finalização |
| D | Histórico e evolução: edição, exclusão segura, comparação, gráficos, Epley opcional |
| E | Integração (semana e Início), `trainingFacts`, responsividade, acessibilidade, regressão |

**Critérios e testes:**

- 38 critérios de aceitação: os 25 da versão 1 (alguns ampliados) e 13 novos.
- Testes unitários, de integração e E2E, incluindo os 17 passos pedidos, recarregar no meio do treino e duas abas.
- Auditoria em 360, 390, 430, 768 e 1280 px.
- Lista do que só se confirma num Android real (tela acesa, vibração e som, teclado decimal, voltar, recuperação, offline instalado).
- Riscos T1–T12.

**Fora da Fase 2:**

- cardio, mobilidade e descanso (antes do motor de progressão);
- XP, missões e atributos;
- demonstrações sem licença;
- drop-set e rest-pause especializados, bi-set automático;
- trocar exercício no meio da sessão;
- aviso com o app fechado.

**Integração com o XP:** a Fase 4 lerá `trainingFacts`, com as regras da Etapa 1 preservadas (sem XP por duração, volume, séries, carga ou peso; 1ª sessão intensa do dia 100%, 2ª 50%, 3ª em diante 0; limite semanal; descanso valorizado).

## Alimentação v2 — Relatório

Pedido de 02/12/2026: transformar a Alimentação num sistema de montagem e acompanhamento de dieta, com catálogo nutricional verificável. Sem IA de nenhum tipo.

### Auditoria do que existia e o que foi reaproveitado

| Parte da Fase 1 | Destino |
| --- | --- |
| Dia lógico, registros por dia com cópia dos valores, encerramento do dia, estados das refeições, refeições extras, metas, histórico | Mantidos; passaram a trabalhar com o catálogo, medidas e macros opcionais |
| Plano único de refeições com dias da semana | Virou **dietas salvas**: o plano existente é migrado para a dieta "Minha dieta", ativa |
| Alimento só cadastrado pelo usuário, com todos os macros obrigatórios | Agora há o catálogo embutido; alimentos próprios aceitam só calorias e ganham medidas |
| Seletor de alimento (busca + quantidade na mesma folha) | Mantido e ampliado: catálogo, recentes, medidas, cálculo ao vivo |
| Folhas, voltar do Android, contenção de erros, backup, PWA, cabeçalhos | Mantidos sem mudança de comportamento |

### Funcionalidades implementadas

| Pedido | Como ficou |
| --- | --- |
| 1. Catálogo pesquisável com fonte | 597 alimentos (590 TACO, 7 TBCA), embutidos no app (funciona offline, sem chamadas externas). Cada alimento mostra a tabela e o número/código de origem. Referência de 100 g. Busca sem acentos, por palavras em qualquer ordem, com apelidos ("arroz branco", "pão de sal"); cru e cozido são alimentos distintos e, sem pedir "cru", o preparado vem primeiro |
| 2. Adicionar alimento à refeição | Refeição → Adicionar alimento → busca → resultado → quantidade → valores calculados na hora (kcal e macros) → Adicionar. Cálculo: valor por 100 g × quantidade ÷ 100 (ex.: arroz cozido 200 g = 256 kcal, conferido em teste) |
| 3. Medidas caseiras | 28 alimentos com medidas da TBCA (pão francês, ovo, banana, colher/escumadeira de arroz, concha de feijão, fatia de queijo, copo de leite, colheres de aveia, azeite, açúcar, manteiga…), cada uma com fonte. Troca entre gramas e medida sem perder precisão: a quantidade exata fica guardada mesmo quando o texto mostra 0,65 escumadeira. Sem medida documentada: gramas, ou medida pessoal |
| 4. Alimentos próprios | Nome, calorias (obrigatório), proteínas, carboidratos e gorduras opcionais, porção de referência (100 g por padrão; ml ou unidade), medidas próprias e observações. Editar, arquivar e excluir (exclusão bloqueada enquanto o alimento estiver em alguma dieta, com a lista de onde). Dado não informado aparece como "–" e os totais como mínimo ("≥ 65,2 g"), com aviso |
| 5. Montar a dieta | Dietas com nome (ex.: dia de treino, descanso), refeições com horário e dias da semana, vários alimentos por refeição, alterar quantidade, remover, duplicar refeição ou dieta, renomear, excluir. Total por refeição e por dia (kcal e macros). Uma dieta ativa vale todo dia; qualquer data pode seguir outra (inclusive dias futuros, planejados antes). "Salvar como dieta" transforma um dia registrado numa dieta reutilizável |
| 6. Painel | Calorias, proteínas, carboidratos e gorduras consumidos e planejados; progresso em relação às metas, quando existem (barra só para o que tem meta); distribuição de calorias por refeição; atualiza ao adicionar, remover ou alterar alimento |
| 7. Interface | Identidade mantida; folha única de busca e quantidade; atalhos de quantidade (½, 1, 2, 3 medidas; 50–200 g); animações curtas ao entrar alimento, marcar refeição e nas barras, desligadas com "reduzir movimento" |
| 8. Persistência | IndexedDB (mecanismo do projeto), migração v3 → v4 numa transação, backup com todas as stores novas e verificação cruzada (dieta e alimento referenciados precisam existir) |
| 9. Sem IA | Nenhuma avaliação, recomendação, geração de plano, chatbot ou foto |

### Fontes nutricionais

- **TACO** 4ª ed. (NEPA/UNICAMP, 2011): base do catálogo. Duas transcrições independentes da planilha oficial conferidas número a número; amostras conferidas com o PDF oficial e fixadas em teste (arroz cozido, pão francês, banana prata, peito de frango grelhado, mozarela, ovo cozido, feijão carioca cozido).
- **TBCA** (USP/FoRC): 7 alimentos ausentes ou sem valores na TACO (leites UHT, macarrões cozidos, pão de forma, tapioca) e todas as medidas caseiras; medidas conferidas de novo nas páginas da TBCA.
- 7 itens da TACO ficaram de fora, todos sem valores ou sem conferência possível, com o motivo documentado.
- Detalhes, método e como ampliar: [`docs/fontes-nutricionais.md`](docs/fontes-nutricionais.md).

### Arquivos modificados

| Área | Arquivos |
| --- | --- |
| Fontes e gerador do catálogo (novo) | `tools/catalog/` (`raw/taco-fonte-a.txt`, `raw/taco-fonte-b.txt`, `tbca.json`, `medidas.json`, `apelidos.json`, `sources.ts`, `build.ts`), `src/data/catalog/` (gerado) |
| Domínio | `src/domain/nutrition/` (`types.ts`, `calc.ts`, `numbers.ts`, `catalog.ts` novo, `entries.ts` novo, `items.ts` novo, `food.ts`, `plan.ts`, `day.ts`, `history.ts`) |
| Dados | `src/data/db/schema.ts`, `migrations.ts` (v4), `src/data/repositories/nutritionRepository.ts`, `src/data/backup/validators.ts` |
| Telas | `src/features/nutrition/` (`NutritionScreen.tsx`, `day/*`, `diets/*` novo, `foods/*`, `plan/MealEditorSheet.tsx`, `shared/AmountPanel.tsx` novo, `shared/ItemsEditor.tsx`, `history/HistorySection.tsx`, `state.ts`, `Nutrition.css`); `plan/PlanSection.tsx` e `shared/items.ts` removidos |
| Outros | `src/app/router.ts` (`#/alimentacao/dietas`; `…/plano` continua funcionando), `src/features/home/*`, `src/features/backup/backupActions.ts`, `src/ui/icons.ts` |
| Testes | `tests/unit/nutrition-catalog.test.ts` (novo), `nutrition-food.test.ts`, `nutrition-day.test.ts`, `backup-nutrition.test.ts`, `fixtures/nutrition.ts`, e atualizações de esquema; `tests/e2e/nutrition.test.ts` (reescrito), `data.test.ts`, `app.test.ts`, `backup.test.ts` |
| Documentos | `docs/fontes-nutricionais.md` (novo), `docs/capturas/alimentacao-v2/`, `docs/evidencias/alimentacao-v2-testes.txt`, `README.md`, `docs/PUBLICACAO.md`, este arquivo |

### Testes executados e resultados

Execução completa em `docs/evidencias/alimentacao-v2-testes.txt`.

| Suíte | Aprovados | Reprovados |
| --- | --- | --- |
| TypeScript (app, service worker, testes e ferramentas) | 3 de 3 | 0 |
| Unitários (Node 22) | 121 de 121 | 0 |
| No Chrome (dados, app, PWA, backup, responsividade, Alimentação) | 73 de 73 | 0 |

O que foi testado de verdade:

- **Cálculos:** proporção por 100 g, ml e unidade; somas longas sem erro acumulado; macros não informados como mínimo; medidas (2 pães = 100 g = 300 kcal); troca gramas ↔ medida sem perder precisão; arredondamento só na exibição.
- **Catálogo:** igual ao gerado das fontes; amostras iguais ao impresso na TACO; todos com 100 g e fonte; cobertura dos grupos pedidos; cru × cozido; medidas com peso e fonte.
- **Alimentos próprios:** só calorias; erros explicados; medidas; edição; bloqueio de exclusão em uso; aparece na busca com prioridade.
- **Montagem e edição:** no Chrome, do app vazio até duas dietas: buscar, escolher, medida, valor antes de confirmar, mudar quantidade, remover alimento, totais na hora e depois de salvar; ajuste só no dia sem mudar a dieta; dieta diferente para um dia futuro; salvar o dia como dieta; histórico.
- **Persistência:** recarga, uso offline, backup exportado e importado desfazendo uma exclusão, migração de um banco v3 com dados reais para a v4 (dieta inicial, medidas, uso dos alimentos, registros e dias intactos), virada das 04:00.
- **Celular:** voltar do Android fecha só a folha de cima; 360 e 1280 px sem transbordo, alvos ≥ 40 px, texto ≥ 13 px; folha de quantidade cabe em 360 px.

### Problemas encontrados e corrigidos

1. **Trocar de medida perdia precisão** (55 g viravam 55,25 g ao passar para "0,65 escumadeira"). Agora a quantidade exata fica guardada enquanto o texto não é editado; teste unitário cobre o caso.
2. **Busca por "arroz branco" trazia o arroz cru primeiro** (nome mais curto). O preparado agora vem antes, a não ser que a busca peça "cru".
3. **Medida longa espremia o campo de quantidade** na lista de alimentos da refeição; a medida passou para a linha do nome ("2 × unidade média (100 g)").
4. **Aviso de macros faltantes repetitivo**; agora numa frase só.
5. **Trabalho interrompido:** a reformulação havia começado numa sessão anterior que parou sem commit. Revisei tudo o que já existia (fontes, domínio, dados, telas) antes de continuar e terminei a partir dali.

### Pendências e riscos

- **Aparelho real:** verificado no Chrome com tela e toque de Android, não num celular. O campo de horário aparece em 12 h no Chrome de teste; no Android em português usa 24 h.
- **Medidas caseiras:** 28 alimentos têm medida documentada. Para os demais, gramas ou medida pessoal. Ampliar exige consultar a TBCA item a item (o procedimento está documentado).
- **"Unidade média" da TBCA** vem do rótulo genérico "Pedaço/Unidade/Fatia (M)". Para a banana prata, por exemplo, são 40 g. O app mostra o peso e a fonte em toda medida, para conferência.
- **TACO de 2011:** é a referência pública mais ampla, mas alguns produtos mudaram de formulação. Para industrializados, o rótulo (alimento próprio) é mais fiel.
- **Tamanho:** o catálogo acrescentou cerca de 24 KB (gzip) ao primeiro carregamento, para 335 KB no total. Depois, tudo vem do cache.
- **Esquema 4:** depois de abrir esta versão, uma versão anterior do app não abre os dados (proteção já existente). Para voltar, use o backup.
- **Ainda dependem de você:** publicar (Netlify), criar o repositório privado e fazer o merge na `main`. Também fica pendente o escopo do Treino (registro simples ou tracker completo).

## Para aprovar

1. **Alimentação v2 (e Fase 1):** aprovar o resultado ou pedir ajustes.
2. **Publicação:** autorizar o deploy na Netlify (proposta: primeiro um rascunho para você conferir no Android; depois a versão oficial). Também autorizar criar o repositório privado no GitHub e enviar os branches, se quiser o deploy pelo Git.
3. **Merge na `main`** das Fases 0 e 1, quando quiser.
4. **Reformulação:** avaliar a **R0** (relatório acima) e, se aprovar, autorizar a **R1** (Rotina). Para a biblioteca de exercícios curada, anexar o `exercises.json` do Free Exercise DB. *(07/12/2026: a R1 está pausada pela reformulação do Treino, e o anexo não é mais necessário; ver item 6.)*
6. **Treino — T0:** avaliar o plano (`docs/treino-reformulacao.md`), responder às decisões T-D1 a T-D7 e, se aprovar, autorizar a **T1**. *(07/12/2026, 15:38: T-D1 a T-D7 aprovadas; T1 autorizada.)*
7. **Demonstrações 3D — etapa 1:** avaliar `docs/demonstracoes-3d-viabilidade.md`, responder às decisões 3D-D1 a 3D-D9 e, se aprovar, autorizar a **3D-1**. *(07/12/2026, 15:38: avaliada; decisões registradas no início do documento; a 3D-1 começa só depois da T1 avaliada.)*
5. Ainda aberto desde a Etapa 1: lembretes só dentro do app na v1 (afeta a Rotina).

## Próximas etapas propostas

Cada uma começa com objetivo, arquivos e critérios de aceitação para sua aprovação, e termina com relatório.

| Fase | Conteúdo |
| --- | --- |
| Publicação | Rascunho na Netlify, conferência no seu Android, versão oficial (só com autorização) |
| 2 Treino | Sistema completo de musculação em 5 etapas (A–E), conforme `docs/fase-2-escopo.md` |
| 3 Rotina | Hábitos e tarefas com dias da semana, no dia lógico, lembretes dentro do app |
| 4 Motor de progressão | XP transparente e rastreável de alimentação, treino e rotina; valoriza constância e recuperação; sem estímulo a excesso |
| 5 Jornada e Personagem | Valcinza: regiões, chefes, missões, atributos e equipamentos ligados à progressão |

## Fase 1 — Relatório

Escopo combinado: [`docs/fase-1-escopo.md`](docs/fase-1-escopo.md).

### O que foi implementado

| Parte | Entrega | Arquivos principais |
| --- | --- | --- |
| 1A Domínio | Dia lógico (virada às 04:00) no app inteiro; tipos, cálculo de nutrientes, leitura de números pt-BR, validação, plano, dia (refeições virtuais, registros, encerramento), histórico e metas | `src/domain/time/dates.ts`, `src/domain/nutrition/` |
| 1B Dados | Migração v3 com 5 stores, repositório da alimentação (transações atômicas, bloqueio de exclusão de alimento em uso), validadores e verificação cruzada no backup | `src/data/db/`, `src/data/repositories/nutritionRepository.ts`, `src/data/backup/validators.ts` |
| 1C Navegação | Sub-rotas (`#/alimentacao/plano`, `?dia=`, `?semana=`), componentes novos (número, hora, busca, dias da semana, escolha em grade, navegador de dia, barras da semana, abas de seção), voltar do Android fechando folhas | `src/app/router.ts`, `src/ui/components/` |
| 1D Alimentos | Cadastro por porção de referência (g, ml ou unidade), busca sem acentos, edição, arquivar e restaurar, excluir só se fora do plano, seletor com cadastro rápido | `src/features/nutrition/foods/` |
| 1E Plano | Refeições do zero: nome (com atalhos), horário, dias da semana, itens, duplicar, excluir; ordem a partir das 04:00 | `src/features/nutrition/plan/` |
| 1F Dia | Quatro estados, marcar com um toque, ajustar o que foi comido só naquele dia, "Voltar ao plano", refeições extras, dias passados editáveis, futuros em prévia | `src/features/nutrition/day/` |
| 1G Painel e histórico | Resumo do dia (kcal, macros, planejado, meta opcional), metas, histórico semanal com gráfico acessível e médias, Início com dados reais | `src/features/nutrition/day/`, `history/`, `src/features/home/` |
| 1H Publicação e robustez | Cabeçalhos de produção, `netlify.toml`, guia de publicação e manutenção, contenção de erros de tela, registro de erros, capturas | `public/_headers`, `netlify.toml`, `docs/PUBLICACAO.md`, `src/app/ErrorBoundary.tsx`, `src/app/errors.ts` |

Regras que o app segue:

- Nada é predefinido: alimentos, refeições e metas são todos seus. As capturas usam exemplos digitados pela própria interface, em um navegador de teste.
- Valores sempre como estimativa, em cores neutras; nenhum vermelho ou verde de julgamento; meta é opcional e só aparece como referência.
- Pendente acompanha o plano; marcar ou ajustar guarda uma cópia dos valores; dias com registro são encerrados na virada, então mudar o plano não reescreve o histórico.

### Publicação preparada (não executada)

- `public/_headers` vira `dist/_headers`: CSP igual à do `index.html` mais `frame-ancestors 'none'`, `X-Frame-Options`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`; `index.html`, `sw.js` e manifest sempre revalidam; `assets/` imutáveis. Funciona na Netlify (CLI, arrastar e soltar ou Git) e na Cloudflare Pages.
- `netlify.toml`: `npm run build`, pasta `dist`, Node 22, Bun 1.4.4, instalação só das dependências de execução.
- O servidor local aplica o mesmo `_headers`: todos os testes no Chrome rodam com os cabeçalhos de produção.
- Tratamento de erros: uma falha ao desenhar uma tela mostra "Esta tela encontrou um erro" com "Tentar de novo", "Recarregar o app" e detalhes técnicos, e o menu continua funcionando; falhas fora do React geram um aviso (no máximo um a cada 10 s) e ficam registradas em memória. Nada sai do aparelho.
- Guia em `docs/PUBLICACAO.md`: checklist, três formas de publicar, instalação no Android, como as atualizações chegam, rollback e seu limite com migrações, dados por endereço, alternativas gratuitas, manutenção e problemas comuns.

### Testes executados

Execução completa em `docs/evidencias/fase-1-testes.txt` (`npm test`, cerca de 2 min).

| Suíte | Onde roda | Aprovados | Reprovados |
| --- | --- | --- | --- |
| TypeScript (app, service worker, testes e ferramentas) | tsc 6.0.3 | 3 de 3 | 0 |
| Unitários: datas e dia lógico, alimentação (alimentos, plano, dia, histórico, metas), backup v3, rotas, folhas e voltar do Android, registro de erros, configuração de publicação, Fase 0 | Node 22 | 98 de 98 | 0 |
| Integração de dados: migração v2→v3, repositório, exclusão bloqueada, registro inválido, contenção de erro de tela, Fase 0 | Chrome 158 | 17 de 17 | 0 |
| Alimentação de ponta a ponta (relógio simulado) | Chrome 158 | 18 de 18 | 0 |
| App, PWA (com cabeçalhos de produção), backup e responsividade, Fase 0 atualizada | Chrome 158 | 35 de 35 | 0 |
| **Total** | | **168 de 168** | **0** |

O teste de ponta a ponta da Alimentação percorre, no viewport de um Android: app vazio → erros de cadastro explicados → três alimentos com vírgula decimal → quatro refeições (ceia das 00:30 depois do pré-treino das 17:00) → dias da semana → marcar e desmarcar → ignorada e não consumida → ajuste só do dia e "Voltar ao plano" → refeição extra criada e excluída → dia futuro em prévia e dia passado editável → **relógio às 02:30 grava no dia anterior (conferido no IndexedDB) e às 04:00 começa o dia novo** → dia encerrado intacto após mudar o plano → arquivar e restaurar alimento em uso → excluir refeição do plano preservando o histórico → metas e histórico → recarregar offline e marcar sem internet → backup exportado, alteração desfeita pela importação → voltar do Android fechando a folha → Início com o resumo real → layout em 360 e 1280 px → nenhum erro de JavaScript.

### Critérios de aceitação da Fase 1

| # | Critério | Situação | Evidência |
| --- | --- | --- | --- |
| 1 | Começa sem refeições; criar, editar, duplicar e excluir persistem | Atendido | E2E (recarga e offline); reabrir o navegador usa o mesmo IndexedDB já testado na Fase 0 |
| 2 | Horário obrigatório; ordem com virada às 04:00 | Atendido | Unitários de ordenação e validação; E2E da ordem |
| 3 | Refeições só nos dias escolhidos | Atendido | E2E segunda, terça e quarta |
| 4 | Alimentos: criar, buscar sem acentos, editar, arquivar; não excluir em uso | Atendido | Unitários de busca; E2E de arquivar, restaurar e exclusão bloqueada; integração no banco |
| 5 | Vírgula decimal aceita; inválidos explicados e não gravados | Atendido | Unitários de leitura e validação; E2E de erros |
| 6 | Nutrientes batem com as fórmulas | Atendido | Unitários de cálculo; totais conferidos no E2E |
| 7 | Marcar soma, desmarcar subtrai, não consumida e ignorada | Atendido | Unitários e E2E |
| 8 | Ajuste muda só o dia; "Voltar ao plano" desfaz | Atendido | Unitários e E2E |
| 9 | Mudar plano ou alimento atualiza pendentes de hoje, não registros nem dias encerrados | Atendido | Unitários; E2E do dia encerrado |
| 10 | Excluir do plano preserva histórico; extra sai só do dia | Atendido | E2E |
| 11 | 02:30 pertence ao dia anterior; 04:00 ao novo; Início no dia lógico | Atendido | E2E com relógio simulado e conferência no IndexedDB |
| 12 | Passados editáveis; futuros em prévia | Atendido | E2E |
| 13 | Histórico com médias só de dias com registro; início da semana dos Ajustes | Atendido | Unitários; E2E do histórico |
| 14 | Metas opcionais, vazias, limpáveis; sem cores de julgamento | Atendido | Unitários e E2E; capturas 07 e 09 |
| 15 | Backup leva e traz tudo; backup da Fase 0 importável; inválido não altera | Atendido | Unitários, integração e E2E |
| 16 | Banco da Fase 0 abre na v3 sem perdas | Atendido | Integração v2→v3 |
| 17 | Offline: criar, marcar e editar | Atendido | E2E offline |
| 18 | Android: voltar fecha folha; teclados nativos; alvos ≥ 40 px; sem transbordo | Atendido no Chrome; falta o aparelho | E2E e auditoria de layout |
| 19 | Nenhum erro de JavaScript; nenhuma requisição externa | Atendido | Todas as suítes E2E |
| 20 | Testes da Fase 0 continuam passando | Atendido | Suíte completa |

### Capturas de tela

Em `docs/capturas/fase-1/` (390×844, salvo indicação): dia vazio, alimentos, edição de alimento, plano, edição de refeição, refeição do dia com ajuste, dia com extra, fim do dia, histórico, Início e o dia em 360 e 1280 px.

### Problemas encontrados e corrigidos nesta etapa

1. **Adicionar um alimento fechava a refeição que estava sendo montada.** O React repassa os eventos `close` e `cancel` de uma folha interna para a de fora. Cada folha agora reage só aos próprios eventos (o E2E encontrou).
2. **Trocar uma folha por outra (editar → confirmar exclusão) fechava a confirmação na hora**, porque o "voltar" da primeira chegava depois de a segunda abrir. O voltar do Android passou a usar um único marcador no histórico para todas as folhas, com 6 testes unitários.
3. **A confirmação de excluir refeição extra fechava antes de gravar** e a folha anterior piscava. As confirmações agora ficam ocupadas até terminar e ignoram toque duplo.
4. **Folhas fechadas mantinham todo o conteúdo na página.** Agora o conteúdo só existe com a folha aberta.
5. **O navegador de semanas do Histórico estava desmontado** (rótulo em quatro linhas, setas fora do lugar). Encontrado nas capturas, corrigido, e o E2E agora confere a posição dos navegadores de dia e de semana.
6. **Seletor de data com alvo de 38 px:** ampliado para 48×44.
7. **Uma falha ao desenhar qualquer tela apagaria o app inteiro:** agora fica contida na tela.
8. **O `_headers` seria incluído no pré-cache** e quebraria a instalação do service worker na Netlify (ele não é servido como arquivo). Excluído, com teste.

### Limitações e riscos

- **Aparelho real:** tudo foi verificado no Chrome com viewport e toque de Android, não num aparelho. Falta confirmar teclado sobre os campos, voltar do sistema e instalação no seu Android, o que depende de um endereço publicado.
- **Campo de horário em 12 h nas capturas:** é o Chrome de teste; no Android em português o seletor usa 24 h. Confirmar no aparelho.
- **Build pela Netlify a partir do Git** não foi executado aqui (sem rede). O caminho recomendado publica o `dist/` já testado. Antes de usar o build pelo Git, gere o `package-lock.json` no seu computador.
- **Dados pertencem ao endereço:** prévia, rascunho e endereço oficial têm armazenamentos separados. Para trocar de endereço, exporte e importe o backup.
- **Rollback depois de migração:** uma versão anterior não abre dados de esquema mais novo e mostra "Versão do app desatualizada" (proteção). Explicado no guia.
- **Aviso na parte de baixo** cobre a área por 4 s (padrão de snackbar), com botão de fechar.
- Seguem da Fase 0: fontes em WOFF, Safari e iOS não testados, armazenamento persistente não concedido em perfil novo.

### Git

- `fase-1/alimentacao`: commits 1A, 1B, 1C, 1D–1G e 1H.
- `fase-0/fundacao` e `main` sem alterações. Sem remoto, push, merge ou deploy.

## Fase 0 — Relatório

### O que foi construído

| Parte | Entrega | Arquivos principais |
| --- | --- | --- |
| B1 Base | Build de produção com Bun (JS e CSS com hash, ID do build, `index.html`, `sw.js` com pré-cache), TypeScript estrito em 3 configurações, servidor estático de teste, fontes e ícones gerados | `tools/build.ts`, `tools/serve.ts`, `tools/icons.ts`, `tools/fonts.sh`, `tsconfig*.json`, `types/` |
| B2 Dados | IndexedDB com schema versionado, migrações v1 e v2, histórico de migrações, identificação da instalação, transações atômicas, repositórios, estado e pedido de armazenamento persistente | `src/data/db/`, `src/data/repositories/`, `src/data/storage/` |
| B3 Design system | Tokens da identidade, fontes locais, base acessível e componentes reutilizáveis: botões, campos, controle segmentado, cabeçalho, seções, superfícies, lista agrupada, linha de progresso, estados vazios, skeletons, toasts, folha inferior, navegação inferior (trilho lateral no desktop) e o Sigilo | `src/ui/` |
| B4 Telas | Inicialização com telas de carregamento e falha, rotas por hash, cinco abas, Ajustes (perfil, backup, armazenamento, sobre), página inexistente | `src/app/`, `src/features/` |
| B5 PWA | Manifest, ícones 192/512 e maskable, apple-touch-icon, favicon, service worker com cache versionado, uso offline, aviso de nova versão com botão Atualizar | `public/`, `src/sw/sw.ts`, `src/app/pwa.ts` |
| B6 Backup | JSON com formato e versão do schema, SHA-256 sobre JSON canônico, validação completa antes de gravar, conversão de backups antigos, prévia, confirmação, cancelamento, substituição em uma única transação, estrutura reservada para AES-GCM + PBKDF2 | `src/data/backup/`, `src/features/backup/` |

Dados reais desta fase: nome usado na saudação, início da semana e histórico de backups do aparelho. O Início mostra o nível 1 sem XP: a progressão só passa a ser calculada na fase do motor de progressão.

### Arquitetura

```text
src/
  main.tsx            entrada: estilos, interface, banco, service worker
  index.html          modelo (o build injeta CSS, JS, ID do build e CSP)
  app/                inicialização, rotas, estado global, PWA, shell e telas de falha
  ui/                 design system (tokens, estilos, componentes, ícones, avisos, store)
  domain/             regras puras, sem React nem IndexedDB: datas, ajustes, validação, Valcinza
  data/
    db/               schema, migrações, abertura do banco, erros, transações
    repositories/     ajustes, histórico de backup
    backup/           formato, JSON canônico, SHA-256, leitura validada, exportação, restauração
    storage/          armazenamento persistente e espaço usado
  features/           telas: home, nutrition, training, routine, journey, settings, backup
  sw/                 service worker
tests/
  unit/               node:test (domínio, dados puros, backup, rotas, avisos)
  e2e/                Playwright + Chrome: integração de dados, app, PWA, backup, responsividade
tools/                build, servidor, ícones, fontes, capturas, simulador de XP
docs/                 capturas, evidências dos testes, prévia da identidade
```

- **Separação de camadas:** `domain` não importa React nem IndexedDB e é testado direto no Node; `data` não importa React; as telas usam serviços (`src/app/services.ts`) e nunca acessam o IndexedDB diretamente.
- **Armazenamento:** banco `ascend`, versão 2, stores `meta` (versão do schema, histórico de migrações, instalação), `settings` e `backupLog`. Toda mudança de estrutura é uma migração nova, imutável e autocontida, com a transformação equivalente para backups antigos. Falha no meio de uma migração desfaz tudo; banco de versão mais nova que o app mostra erro claro.
- **Backup:** entram as stores de dados do usuário (`settings` nesta fase; cada fase acrescenta as suas e um validador). `meta` e `backupLog` são do aparelho e não entram. Importar substitui os dados das stores do backup em uma única transação.
- **PWA:** cache `ascend-app-<ID do build>` com todos os arquivos publicados; navegações recebem o `index.html` do cache; versão nova fica em espera até o toque em Atualizar; caches antigos são apagados na ativação.
- **Segurança e privacidade:** CSP restrita (só recursos do próprio app), nenhuma requisição externa (verificado em teste), sem login, sem analytics. Entradas validadas no domínio e de novo ao gravar.
- **Tamanho:** primeiro carregamento de 291 KB com gzip, sendo 74 KB de JS, 4,7 KB de CSS e 189 KB de fontes WOFF. Depois disso, tudo vem do cache.

### Decisões técnicas desta fase

| Decisão | Motivo |
| --- | --- |
| Declarações de tipo próprias do React em `types/` | `@types/react` não existe no ambiente; as declarações cobrem só a API usada e foram testadas contra erros de propósito (atributo desconhecido, prop inválida, filho inválido). Trocar pelos tipos oficiais quando houver rede |
| TypeScript executado direto pelo Node nos testes | Node 22 remove os tipos nativamente; sem `tsx` ou `ts-node` |
| E2E com `node:test` + biblioteca Playwright | `@playwright/test` não está disponível |
| Cada arquivo de teste gera seu próprio build e servidor | Isolamento total de dados entre suítes e testes sempre sobre o código atual |
| Fontes fora do bundle (`external`) | O Bun embutia as fontes no CSS (238 KB, bloqueando a renderização); agora o CSS tem 20 KB |
| Ajustes fora das abas (ícone no Início) | Mantém as cinco abas aprovadas e libera a navegação inferior para as áreas de uso diário |
| Rótulo "Em construção" nos estados vazios dos módulos | Estrutura real sem simular funcionalidades que ainda não existem |

### Testes executados

Execução completa registrada em `docs/evidencias/fase-0-testes.txt` (`npm test`, 1 min 34 s, refeita em 02/12/2026 após a correção 9 abaixo). Suíte E2E repetida mais 2 vezes, sem falhas (`docs/evidencias/fase-0-estabilidade.txt`).

| Suíte | Onde roda | Executados | Aprovados | Reprovados |
| --- | --- | --- | --- | --- |
| TypeScript (app, service worker, testes e ferramentas) | tsc 6.0.3 | 3 configurações | 3 | 0 |
| Unitários: datas, ajustes, migrações, erros, armazenamento, backup, rotas, avisos, APIs bloqueadas | Node 22 | 46 | 46 | 0 |
| Integração da camada de dados: schema, migração, rollback, transações, repositórios, restauração | Chrome 158 | 12 | 12 | 0 |
| App: inicialização, cinco abas, histórico, foco, rota inexistente, persistência, migração real, erro de banco, APIs bloqueadas | Chrome 158 | 15 | 15 | 0 |
| PWA: manifest, ícones, instalabilidade, offline, atualização | Chrome 158 | 6 | 6 | 0 |
| Backup no app: exportar, importar, cancelar, versão antiga, 5 tipos de arquivo inválido | Chrome 158 | 6 | 6 | 0 |
| Responsividade (360, 390, 412, 768 e 1280 px × 6 telas) e movimento reduzido | Chrome 158 | 7 | 7 | 0 |
| **Total de testes** | | **92** | **92** | **0** |

Evidências que vale destacar:

- **Instalação:** o Chrome, consultado pelo protocolo DevTools, não aponta nenhum impedimento de instalação. O controle negativo funciona: uma página sem manifest recebe 6 impedimentos na mesma consulta.
- **Offline:** com a rede desligada, o app recarrega, navega pelas seis telas, lê os dados salvos e carrega as fontes; uma aba nova também abre.
- **Persistência:** os dados sobrevivem a recarregar a página e a fechar e reabrir o navegador (perfil persistente).
- **Importação malsucedida:** em todos os casos de falha, os dados existentes permanecem intactos. Isso inclui restauração interrompida no meio, migração com erro e os 5 tipos de arquivo inválido.
- **Atualização:** a versão antiga continua até o toque em Atualizar; depois disso a nova assume, os dados permanecem e o cache antigo é apagado.

### Capturas de tela

Em `docs/capturas/fase-0/` (viewport 390×844, salvo indicação): primeira abertura, as cinco abas, Ajustes, backup exportado, prévia da importação, arquivo alterado recusado, Início em 360 px e no desktop (1280 px), e o painel `painel-cinco-abas.png`.

### Problemas encontrados e corrigidos

1. Tipos oficiais do React ausentes: substituídos por declarações próprias, verificadas.
2. O validador do backup tratava "sem problemas" (`null`) como "validador ausente" e recusava backups válidos. Os testes unitários detectaram e a lógica foi corrigida.
3. Fontes embutidas no CSS (238 KB): passaram a ser arquivos separados.
4. Anel de foco aparecendo no título depois de trocar de tela: removido. O foco continua lá para leitores de tela.
5. Valores à direita espremiam as descrições nas listas: o valor passou para a linha do título.
6. `/favicon.ico` respondia 404: agora existe um ícone real.
7. Avisos iguais se empilhavam ao salvar duas vezes seguidas. A falha apareceu uma vez na execução completa; agora uma mensagem repetida substitui a anterior.
8. A barra de navegação translúcida deixava o texto de fundo aparecer: passou a ser opaca.
9. (02/12/2026) Em navegadores que bloqueiam APIs (frame isolado, janela anônima do Firefox), o acesso direto a `navigator.serviceWorker` podia derrubar a tela de Ajustes e o bloqueio do IndexedDB gerava uma mensagem genérica. Agora o acesso é protegido: o app funciona sem service worker, e o armazenamento bloqueado mostra "Armazenamento indisponível" com orientação. Dois testes unitários e dois E2E cobrem esses casos.

### Limitações e riscos remanescentes

- **Android real:** a instalação foi verificada pelos critérios do Chrome, não em um aparelho. Falta você instalar no seu Android.
- **Armazenamento persistente:** em perfil novo o Chrome responde "Não concedido". Ele costuma conceder depois que o app é instalado ou bastante usado. Ajustes mostra o estado e oferece o pedido; o backup continua sendo a proteção principal.
- **Lembretes em segundo plano** continuam inviáveis sem servidor (risco R3 do plano).
- **Fontes em WOFF, não WOFF2:** cerca de 30% maiores, por falta do módulo brotli no ambiente.
- **Medição de desempenho:** sem Lighthouse no ambiente; a medição fica para a Etapa 3.
- **Safari e iOS** não foram testados (só Chrome).

### Git e publicação

- Branch: `fase-0/fundacao` (8 commits da Fase 0).
- `main`: apenas `d328305 Etapa 1: auditoria e planejamento aprovados`.
- Sem repositório remoto: o repositório privado no GitHub ainda não foi criado e nada foi enviado.
- Netlify: nenhum deploy.
- O projeto completo, com o histórico git, foi entregue como arquivo zip.

### Critérios de conclusão da Fase 0

| # | Critério | Situação | Evidência |
| --- | --- | --- | --- |
| 1 | O aplicativo abre corretamente | Atendido | E2E "o app abre no Início…", sem erros de JavaScript |
| 2 | As cinco abas funcionam | Atendido | E2E de navegação, voltar/avançar, endereço direto |
| 3 | Estrutura organizada | Atendido | Camadas separadas; maior arquivo de código com 215 linhas |
| 4 | IndexedDB persiste os dados | Atendido | Recarga e reabertura do navegador; integração no Chrome |
| 5 | Backup exportável | Atendido | Arquivo conferido fora do navegador (SHA-256) |
| 6 | Backup importável corretamente | Atendido | Prévia, confirmação, restauração, versão antiga convertida |
| 7 | PWA instalável | Atendido no Chrome; falta o aparelho | Nenhum impedimento de instalação, com controle negativo |
| 8 | Funciona offline após o primeiro carregamento | Atendido | E2E offline com dados e aba nova |
| 9 | Testes automatizados passando | Atendido | 92 de 92, E2E estável em 3 execuções |
| 10 | Interface responsiva | Atendido | 5 tamanhos × 6 telas sem transbordo, alvos ≥ 40 px, texto ≥ 13 px |
| 11 | PROGRESS.md atualizado | Atendido | Este documento |
| 12 | Nenhum erro crítico sem documentação | Atendido | Limitações listadas acima |

### Pendências (na entrega da Fase 0)

Consolidadas na seção "Pendências" no topo. A decisão sobre o plano de refeições iniciais foi tomada em 02/12/2026: começar do zero.

### Próxima fase recomendada na entrega da Fase 0 (substituída pelo escopo em docs/fase-1-escopo.md)

Nenhuma implementação da Fase 1 foi iniciada.

| Parte | Escopo |
| --- | --- |
| 1A Domínio e dados | Alimento por porção de referência (g, ml ou unidade); cálculo proporcional com regras de arredondamento; plano de refeições com as 8 categorias editáveis (nome, horário, ordem, dias da semana); refeições do dia geradas a partir do plano com cópia dos valores; estados pendente, consumida, não consumida e ignorada; totais (consumido = só consumidas; planejado = todas menos as ignoradas); metas opcionais. Migração v3 (stores `foods`, `mealPlan`, `dayMeals`, `nutritionGoals`), validadores do backup e conversão de backups v2 |
| 1B Biblioteca de alimentos | Cadastro manual, busca, favoritos, edição, arquivamento, reaproveitamento |
| 1C Plano de refeições | Adicionar, remover, renomear, reordenar, horários, dias da semana |
| 1D Registro do dia | Marcar estado com um toque; marcar quais alimentos foram de fato consumidos, ajustar quantidades, trocar ou acrescentar itens só naquele dia; recálculo imediato ao marcar, desmarcar ou editar; navegar entre dias |
| 1E Painel e histórico | Consumido e planejado (kcal), proteínas, carboidratos, gorduras, refeições concluídas, histórico diário e semanal em SVG; resumo real no Início |
| 1F Verificação | Unitários de cálculo, estados, recálculo, independência do histórico em relação a edições de alimentos, migração v3 e backup; E2E dos fluxos, persistência, offline, backup com dados de alimentação e responsividade |

Regras que valem na Fase 1:

- Cores sempre neutras nos números, sem vermelho ou verde de julgamento.
- Valores rotulados como estimativa.
- Nenhuma meta imposta.
- Nada de punição, compensação ou recompensa por comer menos.
- O XP por registro só entra na fase do motor de progressão, e terá o mesmo valor para qualquer estado da refeição.

Perguntas para antes da Fase 1:

1. As 8 refeições padrão já devem vir criadas (removíveis) ou você prefere montar do zero?
2. A virada do dia acontece à meia-noite, ou uma ceia depois da meia-noite deve contar no dia anterior (ex.: virada às 4h)?

## Fase 0 — Etapa A: preparação

**Estado encontrado:** diretório com o plano da Etapa 1, a prévia visual e o simulador de XP. O spike descartável foi removido, como previsto. Repositório git local criado: `main` contém só o commit do planejamento aprovado; todo o trabalho da Fase 0 fica no branch `fase-0/fundacao`.

**Ferramentas reconfirmadas:** Node 22.23 (executa TypeScript nativamente por remoção de tipos), Bun 1.4.4 (empacota JS e CSS com hash), TypeScript 6.0.3, React 19.2.8, react-icons 5.7, biblioteca Playwright 1.63 com Chrome 158, sharp e fonttools.

**Ajustes ao plano (com motivo):**

| Achado | Decisão |
| --- | --- |
| Os tipos oficiais do React (`@types/react`) não existem no ambiente nem em cache | Declarações de tipo próprias e estritas para a parte da API do React usada pelo app (`types/react`). Trocar pelos tipos oficiais quando houver rede: basta remover a pasta e o mapeamento no `tsconfig.json` |
| `@playwright/test` não está disponível, só a biblioteca `playwright` | Testes E2E escritos com `node:test` + biblioteca Playwright + Chrome do ambiente |
| Node não tem IndexedDB | Testes de banco rodam no Chrome real: uma página de testes de integração (fora do build de produção) e os E2E do app |
| Sem rede no terminal para criar o repositório no GitHub | Git local com branch de desenvolvimento; criação do repositório privado e push ficam para quando você autorizar |
| Instalação em Android não pode ser testada em aparelho aqui | Verificar os critérios de instalação do Chrome pelo protocolo DevTools (mesmo motor do Chrome Android); teste no seu aparelho fica como pendência |
| A Fase 0 ainda não tem dados de módulos | Os dados reais da Fase 0 são os ajustes (nome para a saudação, início da semana) e o histórico de backups; o schema nasce na v2, com uma migração v1→v2 que exercita o caminho de atualização antes de existirem usuários |

**Sequência de implementação:**

1. B1 — Base: git, `package.json`, `tsconfig`, tipos, build com Bun, servidor estático, runners de teste.
2. B2 — Dados: IndexedDB, schema, migrações, repositórios, armazenamento persistente.
3. B3 — Design system: tokens e componentes.
4. B4 — Shell, roteador, cinco abas, Ajustes, estados de carregamento e erro.
5. B5 — PWA: manifest, ícones, service worker, aviso de atualização.
6. B6 — Backup: exportar e importar com validação e SHA-256.
7. C — Verificação completa; D — documentação e relatório.

**Riscos desta fase:** declarações de tipo próprias podem divergir do React real (mitigação: cobrir só o que é usado, build e testes no navegador como verificação final); importação de backup corromper dados (mitigação: validação completa antes de gravar e substituição em uma única transação atômica); service worker preso em versão antiga (mitigação: cache versionado por build, `sw.js` sem cache HTTP, fluxo de atualização testado).

## Planejamento da Etapa 1 (aprovado)

Itens da Etapa 1 que existem no repositório:

- `docs/identidade-previa.png` — prévia visual gerada pelo spike (o spike foi descartado na Fase 0).
- `tools/xp-sim.mjs` — simulador da economia de XP e atributos usado para calibrar as fórmulas (resultado em `tools/xp-sim-resultado.txt`).

## Sumário do planejamento

1. Auditoria do ambiente
2. Decisões arquiteturais
3. Estrutura dos módulos e modelo de dados
4. Identidade visual
5. Sistema RPG
6. Funcionalidades planejadas
7. Riscos técnicos
8. Plano de implementação em fases
9. Etapas concluídas
10. Testes realizados
11. Pendências e decisões que dependem de você
12. Próxima etapa recomendada

---

## 1. Auditoria do ambiente

O diretório de trabalho estava vazio: o ASCEND começa do zero.

| Encontrado | Consequência para o projeto |
| --- | --- |
| Node 22.23, npm 10.9 | Scripts e testes de domínio com `node:test` (nativo) |
| Bun 1.4.4 | Bundler e transpilação de TS/TSX sem instalar nada |
| TypeScript 6.0.3 (`tsc`) | Checagem de tipos em todo o código |
| React 19.2.8 + react-dom | Interface por componentes reutilizáveis |
| react-icons 5.7 (Lucide, Game Icons, Tabler…) | Ícones de interface (Lucide, licença ISC) e de RPG (Game Icons, CC BY 3.0, exige crédito) |
| Playwright 1.63 + Chrome for Testing 158 | Testes ponta a ponta reais: navegação, responsividade, offline, capturas de tela |
| Python 3.13, fonttools, Pillow, pytest; sharp (Node) | Subset de fontes; geração dos ícones PNG do PWA a partir de SVG |
| Fontes OFL locais: Cardo, Fira Sans, Inter, Crimson Text, Lora… | Fontes auto-hospedadas, sem CDN e funcionando offline |
| **Sem rede para instalar pacotes** (npm/pip bloqueados) | Nada de Vite, Tailwind, Workbox, idb, Zustand ou bibliotecas de gráfico: as peças pequenas (roteador, store, IndexedDB, service worker, gráficos SVG) serão escritas à mão e testadas |
| Sem módulo brotli | Fontes em WOFF (não WOFF2): 21–41 KB cada, aceitável |
| Conectores Netlify e Vercel disponíveis | Hospedagem estática do PWA |

**Prova de viabilidade (spike):** um app React empacotado pelo Bun foi aberto no Chrome em viewport de celular (390×844) e passou nas 7 verificações da seção 10, incluindo recarregar offline e manter dados no IndexedDB. Bundle React + ícones: 194 KB (61 KB com gzip).

## 2. Decisões arquiteturais

**D1. PWA mobile-first em React 19 + TypeScript, empacotado com Bun.** Instalável na tela inicial do Android, funciona offline. Alternativas descartadas: JavaScript puro (trabalho manual demais para uma interface deste tamanho) e arquivo HTML único (sem offline real e com armazenamento frágil no celular).

**D2. Dados locais em IndexedDB**, com camada própria fina (repositórios por módulo), schema versionado e migrações. O app pede `navigator.storage.persist()` para o navegador não apagar os dados sob pressão de espaço. Não há servidor.

**D3. Progressão derivada dos registros.** XP, nível, atributos e progresso de missões são *calculados* de forma determinística a partir de refeições, atividades e tarefas, nunca somados incrementalmente. Editar ou excluir um registro recalcula tudo, sem divergência possível. Cada ponto de XP tem origem rastreável (histórico "de onde veio este XP").
Conquistas, títulos e itens são **permanentes** depois de obtidos: corrigir um registro não retira recompensas.

**D4. Domínio puro separado da interface.** `src/domain/*` não importa React nem DOM; roda igual no navegador e no Node, o que permite testar cálculos nutricionais, XP e missões sem navegador.

**D5. Estado e navegação sem bibliotecas.** Store próprio com `useSyncExternalStore`; roteador por hash (funciona em hospedagem estática e offline).

**D6. Gráficos em SVG próprios** (evolução de carga, barras semanais, histórico nutricional), leves e no estilo da identidade.

**D7. Service worker escrito à mão:** cache do app com versão por build; quando há versão nova, aviso discreto "Nova versão disponível" com botão "Atualizar".

**D8. Backup.** Exportação em JSON versionado com checksum SHA-256; importação com validação, prévia do conteúdo e confirmação (substituir tudo ou cancelar). Opção de backup criptografado com senha (AES-GCM + PBKDF2, nativos do navegador). Lembrete semanal de backup dentro do app.

**D9. Hospedagem: repositório privado no GitHub + deploy no Netlify** (mesmo fluxo do Nutriva). Só o código estático vai para a nuvem; os dados ficam no aparelho. Nenhum deploy sem sua autorização.

**D10. Datas** no fuso local (America/Sao_Paulo), chaves `AAAA-MM-DD`, semana começando na segunda-feira (configurável).

**D11. Privacidade por padrão:** sem login, sem analytics, sem nenhuma chamada externa em tempo de execução, sem compartilhamento público. Content Security Policy restrita.

**D12. Valores nutricionais** armazenados por porção de referência (ex.: 100 g, 1 unidade) e calculados proporcionalmente à quantidade; exibidos com "≈" e o rótulo "estimativa"; kcal inteiras e macros com uma casa decimal.

## 3. Estrutura dos módulos e modelo de dados

```text
ascend/
  index.html, manifest.webmanifest
  src/
    app/          shell, roteador, navegação, avisos, atualização do PWA
    ui/           tokens.css e componentes (botão, campo, folha inferior,
                  lista agrupada, linha de progresso, estado vazio, skeleton, toast)
    domain/
      nutrition/    cálculo de nutrientes, estados de refeição, totais do dia/semana
      training/     atividades, cargas, detecção de progressão, carga máxima estimada
      routine/      tarefas, recorrência, conclusão, metas semanais
      progression/  regras de XP, limites, níveis, atributos, missões, conquistas
      lore/         universo como dados: regiões, criaturas, itens, títulos, crônicas
    data/         IndexedDB, repositórios, migrações, backup e criptografia
    features/     dashboard, nutrition, training, routine, journey, settings
  tests/          unit/ (node:test)  e2e/ (Playwright + Chrome)
  tools/          build, simulador de XP, fontes, ícones
  docs/           universo, prévias visuais
  PROGRESS.md
```

**Como os módulos se integram:** cada módulo grava seus registros; o motor de progressão (`domain/progression`) lê os registros de todos os módulos e produz XP, atributos, missões e desbloqueios. O Início só lê resumos. Assim, alimentação, treino e rotina funcionam sozinhos, mas alimentam uma única jornada.

### Entidades principais

| Entidade | Campos essenciais |
| --- | --- |
| Alimento | nome, unidade (g, ml, unidade), porção de referência, kcal, proteínas, carboidratos, gorduras, observações, arquivado |
| Refeição do plano | nome, categoria, horário, ordem, dias da semana, itens (alimento + quantidade) |
| Refeição do dia | data, refeição de origem, horário, estado (pendente, consumida, não consumida, ignorada), itens com cópia dos valores nutricionais |
| Metas nutricionais | kcal, proteínas, carboidratos, gorduras; todas opcionais |
| Atividade | data, tipo (musculação, cardio, alongamento, mobilidade, recuperação, descanso), intensidade opcional, duração opcional, rótulo opcional (ex.: Push, Pull, Legs, Upper, Lower), observações, esforço 1–10, disposição 1–5, pump 1–5 |
| Exercício / registro de carga | exercício, data, carga anterior (preenchida sozinha), carga atual, repetições, observações |
| Tarefa ou hábito | título, tipo, dias da semana, horário opcional, lembrete opcional, atributo vinculado (Disciplina, Vitalidade ou nenhum) |
| Conclusão de tarefa | tarefa, data, concluída, hora |
| Meta semanal | métrica (treinos, descansos, tarefas…), alvo, semana |
| Personagem | nome, classe, aparência, equipamentos, título ativo |
| Conquistado | conquistas, títulos, itens, criaturas purificadas, desbloqueios já vistos |
| Ajustes | início da semana, metas, preferências de lembrete, último backup |

As refeições do dia guardam uma cópia dos valores nutricionais: editar um alimento depois não reescreve o histórico.

## 4. Identidade visual

Prévia renderizada no Chrome com as fontes reais: `docs/identidade-previa.png`.

**Conceito: o Lume na Cinza.** A interface é um instrumento de metal escuro e forjado. A luz azul (Lume) marca progresso e foco. O ouro velho aparece **somente** quando algo foi conquistado, nunca como decoração, para que continue significando recompensa.

**Elemento memorável: o Sigilo do Portador.** No topo do Início, um emblema circular gravado: o anel de XP é um filamento de luz, a região atual aparece inscrita ao redor e o nível fica no centro em tipografia clássica. A cada chefe derrotado o sigilo ganha uma nova gravação, então ele registra visualmente a jornada. Todo o resto da interface é silencioso e disciplinado para que o sigilo seja o destaque.

**Paleta** (contraste medido conforme WCAG)

| Nome | Hex | Uso | Contraste |
| --- | --- | --- | --- |
| Breu | `#06070A` | fundo | — |
| Grafite | `#14161B` | superfícies (elevada: `#1C1F26`; bordas: `#2A2E37`) | — |
| Aço | `#8E95A3` | texto secundário, ícones, metal | 6,0:1 sobre Grafite |
| Osso | `#E9E5DB` | texto principal (branco levemente quente, de pergaminho) | 14,4:1 sobre Grafite |
| Lume | `#4A86FF` | progresso, foco, seleção | 5,3:1 sobre Grafite |
| Ouro velho | `#B8975A` (claro `#DCC08A`) | somente recompensas e itens lendários | 6,7:1 no fundo de recompensa |
| Rubro | `#B4475A` (texto de erro `#E07A8A`) | chefes, itens épicos, bordas de erro | 3,4:1 (só bordas e ícones); texto de erro 6,3:1 |

Não há verde nem vermelho de "certo e errado": nos números de alimentação, a cor é sempre neutra (Lume), inclusive acima do planejado.

### Tipografia

- **Cardo** (serifa clássica, de códice antigo): títulos, nomes, numeral do nível, textos do universo.
- **Fira Sans** (sem serifa humanista, muito legível): interface, corpo e números (algarismos tabulares nas tabelas e totais).
- Escala: 14, 16, 18, 21, 24, 30, 34 e 64 px. Corpo mínimo de 16 px; textos secundários com no mínimo 14 px (13 px apenas nos rótulos da barra de navegação).
- Frases em caixa normal; sem rótulos em caixa alta. Versaletes só na inscrição do sigilo.

### Forma e estrutura

- Profundidade por camadas de grafite e bordas de 1 px, sem sombras genéricas e com apenas um brilho radial sutil atrás do sigilo.
- Itens relacionados ficam agrupados em uma superfície com divisórias, em vez de um card por item.
- Raios: 10 px em superfícies, 6 px em controles. A borda esquerda em Rubro identifica chefes e provas.

### Movimento

- Um único momento orquestrado: subir de nível (o anel se completa, o numeral troca, brilho breve em ouro).
- Fora isso, só movimento que responde à ação: marcar refeição ou tarefa (150–200 ms) e transição de tela (200 ms).
- `prefers-reduced-motion` respeitado.

**Ícones e ilustrações:** Lucide para a interface; Game Icons para elementos de RPG (com crédito); sigilos e silhuetas originais em SVG para criaturas, chefes e itens.

**Linguagem:** pt-BR, voz direta. Os termos do universo ficam na Jornada; nas áreas práticas os nomes são simples: Alimentação, Treino, Rotina, Missões.

## 5. Sistema RPG

### 5.1 Universo: Valcinza

> Em Valcinza, toda força nascia do Lume, uma chama que se alimentava da constância das pessoas: não de grandes feitos, mas do que era feito todos os dias. Quando os reinos passaram a buscar poder sem pausa, o Lume se esgotou e o Eclipse Cinzento cobriu a terra; as criaturas tocadas pela Cinza perderam a forma. Você é um Portador do Lume: alguém que reacende a chama pela disciplina cotidiana e que sabe que ela também precisa de descanso para não se consumir. Subir o Pináculo do Alvorecer é reacender o mundo, degrau por degrau.

A própria história justifica as regras do sistema: o mundo caiu por excesso, então descanso é parte da jornada e treinar além do limite não é heroico.

#### Regiões, chefes e marcos

| Níveis | Região | Chefe (marco) |
| --- | --- | --- |
| 1–4 | O Limiar: ruínas na borda do mundo (prólogo) | Nível 5: O Guardião do Limiar, uma armadura oca que só cede a quem volta |
| 5–9 | Charco de Cinzalume: pântano onde caem fragmentos de luz apagada | Nível 10: A Matriarca do Lodo |
| 10–19 | Floresta de Ferrocasca: árvores de casca metálica que rangem ao vento | Nível 20: O Cervo de Ferrugem |
| 20–29 | Ulthen, a Cidadela Submersa: reino afundado em águas paradas | Nível 30: O Rei Sem Coroa |
| 30–39 | Agulhas de Vidro Negro: picos de obsidiana | Nível 40: A Serafim de Vidro Negro |
| 40–49 | Pináculo do Alvorecer | Nível 50: O Eclipse Cinzento |
| 50+ | Ascensões: novos ciclos com custo de nível fixo e cosméticos exclusivos | — |

**Facções** (cada uma oferece missões ligadas a um pilar)

- **Vigília do Lume**, guardiões da constância: rotina e Disciplina.
- **Forja Fria**, ferreiros que medem o metal pelo peso que ele suporta: cargas, Força e Técnica.
- **Errantes da Névoa**, batedores das longas travessias: cardio e Resistência.
- **Círculo das Brasas Brandas**, curandeiros que guardam a chama baixa: descanso, recuperação, alimentação e Vitalidade.

**Artefatos** (relíquias de cada região): Lanterna do Vigia, Anel de Ferrocasca, Coroa Partida de Ulthen, Estilha de Vidro Negro e Brasa do Alvorecer.

**Progressão narrativa:** cada região tem uma crônica em 3 a 4 fragmentos, liberados ao entrar na região, ao purificar criaturas e ao vencer o chefe. As crônicas ficam na Jornada para reler.

### 5.2 Personagem e classes

O personagem tem nome, retrato (SVG original em camadas: silhueta, armadura, manto, emblema e aura, que mudam com o equipamento), classe, nível, XP, título ativo, equipamentos e inventário.

| Classe | Afinidade (identidade, não vantagem) | Evolução nos níveis 20 e 40 |
| --- | --- | --- |
| Sentinela | Força e Disciplina | Bastião → Muralha do Alvorecer |
| Andarilho | Resistência e Vitalidade | Batedor da Névoa → Passo do Alvorecer |
| Tecelão do Lume | Técnica e Vitalidade | Guardião das Brasas → Voz do Lume |

A classe muda aparência, equipamento inicial, títulos e a ordem do painel de atributos. **Não altera ganho de XP**, para não favorecer nenhum estilo de treino. Pode ser trocada a qualquer momento.

### 5.3 Atributos

Os pontos vêm dos registros e o nível do atributo segue `nível = 1 + ⌊√(pontos ÷ 4)⌋`. Ele cresce rápido no começo e devagar depois, **nunca diminui** e obedece aos mesmos limites anti-excesso do XP.

| Atributo | Fontes de pontos |
| --- | --- |
| Força | musculação (+3); progressão de carga detectada (+5, até 3 por dia e 6 por semana) |
| Resistência | cardio (+4, qualquer intensidade); semana com 2 ou mais sessões de cardio (+6) |
| Vitalidade | alongamento, mobilidade e recuperação (+3); dia de descanso registrado (+2); semana com descanso e sem excesso (+6); tarefa "dormir no horário" (+1) |
| Disciplina | tarefa marcada como Disciplina (+1, até 6 por dia); dia de rotina completo (+3); diário alimentar completo (+2); missão diária (+1) |
| Técnica | percepção ou observação registrada no treino (+2); registro de carga (+1 por exercício, até 6 por dia); semana com registros em 3 ou mais dias (+4) |

No app aparece a frase: "Atributos contam sua jornada no ASCEND. Não são medidas do seu corpo."

### 5.4 Experiência e níveis

#### Fontes de XP

| Registro | XP | Limite |
| --- | --- | --- |
| Musculação | 60 | ver regras de saúde abaixo |
| Cardio moderado ou intenso | 50 | ver regras de saúde abaixo |
| Alongamento, mobilidade, recuperação, cardio leve | 20 | até 2 por dia |
| Dia de descanso registrado | 15 | dias sem sessão intensa |
| Percepção ou observação do treino | 10 | 1 por dia |
| Progressão de carga | 15 | 3 por dia, 6 por semana, 1 por exercício a cada 7 dias |
| Tarefa ou hábito concluído | 5 | até 50 por dia |
| Dia de rotina completo | +20 | — |
| Refeição registrada (qualquer estado) | 4 | até 32 por dia |
| Diário alimentar do dia completo | +15 | — |
| Missão diária | 15 | 3 por dia, +10 ao completar as três |
| Missão semanal | 100 | 3 por semana |
| Chefes e marcos | 250–400 + item | — |

#### Regras de saúde do sistema

- XP nunca cresce com duração, volume, calorias ingeridas ou peso corporal.
- Alimentação rende XP por **registrar com honestidade** (consumida, não consumida ou ignorada valem o mesmo). Nada recompensa comer menos, ficar abaixo da meta ou "compensar" com exercício.
- Sessão intensa: a 1ª do dia vale 100%, a 2ª vale 50% e a 3ª em diante não rende. Até 6 sessões intensas por semana contam. O 7º dia seguido sem descanso não rende XP, e o app lembra que o descanso também conta.
- Nada se perde por faltar: sem perda de XP, nível, itens ou sequências. As sequências são **semanais** (meta da semana cumprida), não diárias, e existe a "semana de pausa" (viagem, doença) que congela metas sem quebrar nada.
- Sem sorteios ou loot boxes: toda recompensa é determinística e o requisito fica visível antes.

**Curva de níveis:** XP para passar do nível L ao seguinte = `300 + 30 × (L − 1)^1,25`, arredondado para dezenas. A partir do nível 50 o custo congela (4.190 XP por nível) e começam as Ascensões.

| Do nível | 1→2 | 5→6 | 10→11 | 20→21 | 30→31 | 40→41 | 49→50 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| XP | 300 | 470 | 770 | 1.490 | 2.320 | 3.220 | 4.090 |

**Ritmo simulado** (`tools/xp-sim.mjs`, 3 perfis):

| Perfil | XP/semana | Nível 10 | Nível 20 | Nível 30 | Nível 50 | Duração de um nível |
| --- | --- | --- | --- | --- | --- | --- |
| Regular (5 treinos, 2 descansos, registros quase completos) | ~1.530 | 3 semanas | 10 semanas | 5 meses | 15 meses | 2 dias no início → 18 dias no 49 |
| Leve (3 treinos, registros parciais) | ~550 | 8 semanas | 6,5 meses | 14 meses | — | 4 → 29 dias |
| Excesso (7 dias, sessões duplas e triplas) | ~1.480 | 3,4 semanas | 12 semanas | 6 meses | 18 meses | — |

O perfil de excesso ganha **menos** XP que o regular e termina o ano com menos Força (20 contra 22), Resistência (9 contra 13) e Vitalidade (10 contra 17). Atributos do perfil regular após um ano: Força 22, Resistência 13, Vitalidade 17, Disciplina 29 e Técnica 23.

### 5.5 Bestiário e chefes

As batalhas são **purificações**: as criaturas tocadas pela Cinza são libertadas, não mortas. Sem violência realista.

- Cada região tem 5 criaturas (2 comuns, 2 raras, 1 épica) e 1 chefe lendário.
- Cada criatura tem uma condição de purificação ligada a um pilar, contada a partir do momento em que aparece.
- Ficha da criatura: nome, ilustração (sigilo SVG), história, raridade, nível, atributos fictícios (Ferocidade, Astúcia, Resiliência), região e recompensas.

Exemplo, Charco de Cinzalume:

| Criatura | Raridade | Nível | Purificação | Pilar |
| --- | --- | --- | --- | --- |
| Lodoso Errante | comum | 5 | 3 dias de rotina completos | Disciplina |
| Vagalume Cinzento | comum | 6 | 2 sessões de recuperação ou mobilidade | Vitalidade |
| Garça de Junco Morto | rara | 7 | 4 sessões de cardio, qualquer intensidade | Resistência |
| Cágado de Pedra-Lodo | rara | 8 | 3 progressões de carga | Força |
| O Coro Afogado | épica | 9 | percepção registrada em 5 treinos | Técnica |

**Chefes e provas:** ao chegar ao nível-marco, abre-se a Prova do chefe, um objetivo de **consistência** de uma semana. Exemplo para a Matriarca do Lodo: cumprir sua meta semanal de treinos, ter ao menos 1 dia de descanso, completar o diário alimentar em 4 dias e a rotina em 4 dias. Se a semana não fechar, o progresso parcial fica guardado e a prova continua na semana seguinte, sem falha nem punição. Recompensa: título, relíquia, fragmento de crônica e uma nova gravação no sigilo. O nível nunca fica bloqueado esperando o chefe.

### 5.6 Missões

- **Diárias:** 3 por dia, escolhidas de forma determinística pela data a partir das missões que você deixou ativas. Missões de treino só aparecem em dias de treino planejados; em dias de descanso aparecem missões de recuperação. Dá para trocar uma por dia.
- **Semanais:** 3 por semana. Exemplos: cumprir a meta de treinos que você definiu (máximo 6), registrar 1 dia de descanso, completar a rotina em 4 dias, registrar o diário alimentar em 5 dias.
- **Especiais:** provas de chefe e marcos de região.
- **Conquistas permanentes:** cerca de 40. Exemplos: primeiro registro, 10 progressões de carga, 4 semanas com descanso, 100 refeições registradas.
- **Desafios de consistência:** selos por semanas com a meta cumprida (4, 12, 26 e 52 semanas, não precisam ser seguidas).
- **Personalização:** criar missões próprias (conclusão manual ou ligada a um tipo de registro), ajustar metas, desativar qualquer missão.
- **Histórico:** missões concluídas por semana e recompensas obtidas.
- **Nunca entram no sorteio:** "treine duas vezes hoje", "treine todos os dias", metas de calorias ou de comer menos.

### 5.7 Equipamentos e inventário

- **Espaços:** arma, armadura, acessório, relíquia, manto (cosmético) e aura (cosmética).
- **Raridades:** comum (Aço), rara (Lume), épica (Rubro) e lendária (Ouro velho).
- **Cada item tem:** nome, descrição com história curta, raridade, origem visível antes de obter (marco de nível, criatura, chefe, conquista ou selo de consistência) e valores fictícios de poder apenas como sabor. **Nenhum item aumenta ganho de XP**, para não criar pressão por treinar mais.
- **Inventário:** grade visual; equipar muda o retrato do personagem. Títulos: um ativo por vez, exibido abaixo do nome.

## 6. Funcionalidades planejadas

### Início (dashboard)

- Saudação conforme o horário e data atual.
- Sigilo com nível, barra de XP e próximo objetivo.
- Resumo de hoje em uma única superfície: alimentação (kcal e macros), treino, rotina e missões.
- Acesso direto às três áreas pela navegação inferior: Início, Alimentação, Treino, Rotina, Jornada.

### Alimentação

- Plano de refeições: as 8 categorias padrão, editáveis (adicionar, remover, renomear, horário, reordenar, dias da semana).
- Biblioteca de alimentos: cadastro manual por porção de referência, busca, favoritos, reaproveitamento, arquivamento.
- Registro do dia: os 4 estados por refeição; marcar quais alimentos foram comidos de fato e ajustar quantidades ou trocar itens do dia sem mexer no plano; recálculo automático ao marcar, desmarcar ou editar.
- Painel: kcal consumidas e planejadas, proteínas, carboidratos e gorduras, refeições concluídas, histórico diário e semanal.
- Metas opcionais, sempre definidas por você.

### Treino

> Substituído em 03/12/2026 pela decisão de transformar o Treino num sistema completo de musculação (ver Fase 2). O texto abaixo fica como histórico do plano original.

- Registro rápido: tipo, data, duração e intensidade opcionais, rótulo opcional (Push, Pull, Legs, Upper e Lower já sugeridos e editáveis), observações.
- Percepções opcionais (esforço, disposição, pump), identificadas como subjetivas.
- Editar e excluir registros anteriores, com recálculo do XP.
- Evolução de cargas: catálogo de exercícios; carga anterior preenchida automaticamente; progressão detectada quando a carga sobe com repetições iguais ou maiores, ou quando as repetições sobem com a mesma carga.
- Gráfico por exercício: carga e carga máxima estimada, rotulada como estimativa.
- Visão da semana com treinos e descansos. O ASCEND não substitui seu app de treino; ele só recebe o registro.

### Rotina

- Tarefas e hábitos com recorrência por dia da semana, horário opcional e atributo vinculado.
- Rotinas diferentes por dia da semana e dias de descanso.
- Lista do dia com conclusão, calendário mensal com histórico e metas semanais.
- Lembretes opcionais (ver risco R3).

### Jornada

- Personagem, classe, atributos e títulos.
- Mapa das regiões, bestiário, chefes e provas, crônicas.
- Missões e conquistas.
- Inventário e equipamentos.
- Histórico de XP.

### Ajustes

- Perfil, metas, início da semana, classe.
- Backup: exportar, importar, criptografar.
- Status do armazenamento persistente.
- Créditos e licenças.

## 7. Riscos técnicos

| # | Risco | Mitigação |
| --- | --- | --- |
| R1 | Sem rede para instalar pacotes | Usar só o que já está instalado (validado no spike); escrever à mão as peças pequenas, com testes |
| R2 | Perda de dados do navegador (limpeza do Chrome, desinstalação) | `storage.persist()`, backup exportável com lembrete semanal, status visível em Ajustes, importação validada. Sincronização em nuvem como fase futura opcional |
| R3 | PWA sem servidor não agenda notificações confiáveis em segundo plano | v1 com lembretes dentro do app e notificação local enquanto o app está aberto. Lembrete real em segundo plano exigiria push com servidor (opcional futuro) |
| R4 | Mudar regras de XP altera o progresso já calculado | Regras versionadas por data: cada registro usa a versão vigente no dia em que foi feito; recompensas permanentes |
| R5 | Ilustrações: sem gerador de imagens nem rede | Sigilos e silhuetas vetoriais originais e coerentes com a identidade. Cada criatura aponta para um arquivo, então a arte pode ser trocada depois sem mexer no código |
| R6 | Datas (meia-noite, fuso, virada de semana) | Datas locais e testes de borda específicos |
| R7 | Escopo grande | Fases verticais, cada uma utilizável sozinha; conteúdo do universo em ondas (região 1 completa antes das demais) |
| R8 | Desempenho do recálculo derivado | Memoização por versão dos dados; teste com 3 anos de dados sintéticos e meta de menos de 50 ms |
| R9 | iPhone (uso ocasional por outras pessoas) | Safari limita armazenamento de sites não instalados; orientar a instalar na tela inicial. Foco no Android |
| R10 | Licenças de terceiros | Fontes OFL, Lucide ISC, Game Icons CC BY 3.0: tela de créditos |

## 8. Plano de implementação em fases

Cada fase termina com resultados e evidências apresentados a você antes de começar a próxima.

| Fase | Entrega | Critério de pronto |
| --- | --- | --- |
| 0. Fundação | Estrutura do projeto, build, tokens e componentes base, navegação com 5 abas e estados vazios, IndexedDB com migrações, PWA (manifest, ícones, service worker), backup básico, testes unitários e E2E configurados | App instalável, abre offline, exportação e importação idênticas na volta (teste automatizado) |
| 1. Alimentação | Biblioteca, plano, registro do dia, estados, totais, painel, histórico | Testes de cálculo e de alteração de refeições passando; fluxo completo no Chrome mobile |
| 2. Treino | Registro de atividades, edição, cargas, progressão, gráficos, percepções | Testes de registro, edição e detecção de progressão |
| 3. Rotina | Tarefas e hábitos, recorrência, rotinas por dia, calendário, metas semanais, lembretes no app | Testes de recorrência, conclusão e histórico |
| 4. Progressão e Início | Motor de XP derivado com limites, níveis, atributos, histórico de XP; Início completo com o Sigilo | Testes de distribuição de XP, limites e níveis; regras validadas contra o simulador |
| 5. Jornada (região 1) | Personagem, classes, missões (diárias, semanais, especiais e personalizadas), conquistas, títulos, itens e inventário; Limiar e Charco completos com criaturas, chefes e crônicas | Testes de missões e desbloqueios; animação de subir de nível |
| 6. Conteúdo | Regiões 2 a 5, chefes, artefatos, Ascensões | Conteúdo validado (sem nomes repetidos, todas as recompensas alcançáveis) |
| 7. Revisão e acabamento (Etapa 3) | Interface, acessibilidade, desempenho, responsividade de 360 a 1280 px, segurança, offline, backup criptografado, integração entre módulos | Relatório com evidências dos testes; deploy com sua autorização |

## 9. Etapas concluídas

- [x] Etapa 1: auditoria do ambiente, arquitetura, riscos, identidade visual, sistema RPG e plano em fases (01/12/2026)
- [x] Fase 0: fundação (01/12/2026), aguardando aprovação; ver relatório no topo

## 10. Testes realizados

**Spike da stack** (`node spikes/stack-check/run.mjs`, Chrome 158, viewport 390×844):

| Verificação | Resultado |
| --- | --- |
| App React empacotado pelo Bun renderiza | Passou |
| Service worker registrado e pronto | Passou |
| IndexedDB persiste entre recargas | Passou (visitas 1 → 2) |
| Página controlada pelo service worker | Passou |
| Fontes locais (Cardo, Fira Sans) carregadas | Passou |
| Recarrega offline e lê o IndexedDB | Passou (visitas 2 → 3) |
| Nenhum erro de JavaScript | Passou |

**Simulação da economia** (`node tools/xp-sim.mjs 300 30 1.25`): resultado completo em `tools/xp-sim-resultado.txt`. Confirma o ritmo da seção 5.4 e que o excesso de treino não compensa.

**Contraste da paleta** (fórmula WCAG): todos os pares de texto ficam acima de 4,5:1. O Rubro puro (3,4:1) fica restrito a bordas e ícones.

Os testes de produto começaram na Fase 0 (ver relatório no topo). O spike foi descartado.

## 11. Pendências e decisões da Etapa 1

Itens 1 a 4 (plano, hospedagem, universo, classes) aprovados na autorização da Fase 0. Seguem em aberto: lembretes só dentro do app na v1 e metas ou plano de refeições iniciais (ver pendências da Fase 0).

## 12. Próxima etapa recomendada

Concluída: a Fase 0 foi implementada. A próxima etapa está no relatório da Fase 0, no topo deste documento.
