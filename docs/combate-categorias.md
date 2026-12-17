# Combate por categoria: diagnóstico e plano (17/12/2026)

Pedido: "ASCEND — Etapa de evolução do sistema de combate" (17/12/2026, 18:31).
Ramo: `jogo/combate`, criado a partir de `jogo/monstros-vivos`. A `main` e o site não mudam durante o planejamento.
Situação: **decisões D1 a D4 respondidas; aguardando a aprovação do plano.** Nenhum código foi escrito.

## 1. O pedido, em resumo

O combate deixa de ser "um monstro por tarefa" e passa a mostrar três desafios do dia, um por categoria:
- **Alimentação:** um golpe por refeição concluída; o inimigo cai quando a alimentação do dia está completa.
- **Rotina:** um golpe por hábito ou dever concluído; o inimigo só cai com a rotina do dia inteira feita.
- **Treino:** o inimigo mais forte e imponente; cai de uma vez (HITKILL), com um golpe especial, quando o treino é
  concluído.

Junto com isso:
- posicionamento que nunca corta nem sobrepõe;
- um registro de personagens que torna impossível misturar desenhos;
- um cenário mais rico;
- tudo ligado aos dados reais, sem dano duplicado.

## 2. Diagnóstico

### 2.1 Posicionamento: quatro causas medidas

Medido com as imagens oficiais em quatro telas: o celular do Henrique (393×802), um pequeno (320×568), um largo
(412×915) e um tablet (800×1280).

1. **O "pé" de cada desenho está no lugar errado.**
   - O ponto onde o monstro é apoiado é o meio da linha mais baixa com pixel (`feetOf` em
     `tools/sprites/cortar.ts`).
   - Quando a parte mais baixa não é o centro do corpo, o monstro sai deslocado:
     - morceguinho: ponto na borda esquerda (x 0 de 76);
     - flor carnívora: à direita (70 de 93);
     - cogumelo: à esquerda (34 de 98);
     - diabrete: à esquerda (32 de 107).
   - **É a causa de "alguns ficam deslocados".**
2. **Lugares fixos, iguais para todos os tamanhos.**
   - As seis vagas ficam em pontos fixos (S+88, S+106, ... S+180), a 38 px uma da outra na mesma fileira.
   - Os monstros têm de 30 a 55 px de largura na tela, então dois vizinhos se sobrepõem até 20 px.
3. **A última vaga corta na borda direita.**
   - No celular do Henrique, 7 dos 13 monstros saem até 5 px para fora da tela.
   - No tablet, 10 dos 13.
4. **A fila se reorganiza no meio da derrota** (achado da Fase 2).
   - Quando uma tarefa é feita, os outros pulam de vaga no instante do golpe.
   - O monstro que está caindo ainda está ali, então o vizinho é desenhado por cima dele.
   - Na cobrança, os três de ontem ficam na fileira da frente e o lobo encosta no esqueleto.

Hoje, a animação já não tira o monstro da vaga por acidente: a coreografia volta sempre ao ponto dele. O problema
está no ponto, não na animação.

### 2.2 Mistura de personagens: causa encontrada e reproduzida

O monstro de cada tarefa é sorteado pela onda inteira (`monstersForWave` em `sprites/cast.ts`). Quando dois sorteios
caem no mesmo monstro, o segundo passa para "o próximo livre". Então **o monstro de uma tarefa depende das outras
tarefas do dia**.

**Reproduzido:** um dia com café, almoço e dois hábitos.
- O almoço é um slime.
- Marcando o café como "ignorada", o almoço vira chama azul. Os hábitos não mudam.

Por que isso mistura os desenhos na tela:
- O ator do almoço já existia e continua desenhando o **slime** (o desenho é guardado quando ele é criado).
- A disposição da batalha passa a dizer **chama azul**, e dela saem:
  - os blocos da derrota: o slime se desfaz em pixels da chama azul;
  - a área de toque e o tamanho do monstro;
  - o nome no cartão de informações.
- Acontece sempre que a onda muda no meio do dia: hábito criado, excluído ou pausado; refeição ignorada ou
  adicionada; dieta trocada.

Outras ligações frágeis do mesmo tipo:
- O desenho padrão, quando uma tarefa não tem monstro, é sempre o slime (`?? "slime"` em `GameScreen.tsx`).
- O desenho de um monstro é procurado pelo nome do arquivo (`monstros/<nome>`), sem um cadastro que diga o que
  pertence a quem.

### 2.3 Combate e dados reais: o que já está certo e o que falta

Já funciona como o pedido exige:
- O jogo lê os dados reais das três abas a cada abertura e recalcula o estado do zero (`domain/game/ledger.ts` e
  `engine.ts`).
- Nada é somado duas vezes, porque o dano não é guardado como evento: é sempre a contagem do que está feito.
- Fechar e reabrir o app não perde nada.
- A virada às 04:00 e o histórico de cada dia já são respeitados.
- O que já foi mostrado na tela (entradas, golpes, cobrança) fica guardado no aparelho, então recarregar não repete
  a animação.

O que falta ou está diferente do pedido:
- Cada tarefa é um monstro (até 6 na tela e "+N"), em vez de um inimigo por categoria.
- Na Rotina, cada item é derrubado sozinho. Não existe "só cai quando a rotina estiver completa".
- No Treino não há golpe especial nem HITKILL. O treino é um monstro como os outros.
- **Refeição repetida:** o banco não impede dois registros da mesma refeição planejada no mesmo dia (os registros
  têm identificador aleatório), e o jogo conta cada registro como um monstro.
- **Lembretes:** a lista do Diário da Rotina inclui lembretes, e o jogo os conta como tarefas. O pedido fala em
  "hábitos e deveres".

### 2.4 Cenário

- O retrato foi montado só com partes da sua arte, e um teste confere os 819.200 pixels contra o original.
- Movimento já existente: folhas, estandarte, nuvens, chama, luz do lampião, fogueira e vaga-lumes.
- O que dá para melhorar **sem mudar nenhum pixel da sua arte**, com camadas por cima e na paleta, sem desfoque:
  - sombra de contato roxa sob cada personagem (é o que mais "cola" os personagens no chão);
  - luz ambiente quente e sombra arroxeada por faixas;
  - profundidade com primeiro plano feito de partes da própria arte;
  - contraste entre fundo e frente.
- O que **precisa de pixels novos**: texturas e detalhes nas construções, elementos decorativos novos. Autorizado
  na decisão D4, com proposta visual antes.

### 2.5 Animações

- Têm quadros próprios: esqueleto, slime e lobo.
- Ainda com o desenho parado (entrada e derrota feitas por efeitos): os outros 10 monstros e os 3 chefes.
- O golpe do herói é o mesmo para tudo, e o congelamento no impacto acontece em todo golpe. O pedido quer câmera
  lenta só nos momentos importantes.
- A arte do zumbi ainda não chegou.

## 3. Formas de construir

**A. Camada de combate derivada (recomendada).**
- O motor atual continua sendo a fonte da verdade: XP, vida, níveis, perdas, chefes e histórico.
- Por cima dele, uma função pura monta os três combates do dia a partir das tarefas que o motor já lê.
- Cada combate tem: inimigo, golpes recebidos, golpes necessários e se caiu.
- A tela só mostra a diferença entre o que já foi mostrado e o estado de agora.
- Ganha: idempotência e persistência de graça, porque já funcionam assim. Não troca nada que funciona.
- Custa: as regras de cada categoria ficam numa camada nova, que precisa de testes próprios.

**B. Registro de eventos de combate gravado no banco.**
- Cada conclusão vira um evento salvo, com chave para não repetir.
- Custa: uma segunda fonte da verdade, que pode divergir dos dados. Ao desmarcar um hábito, o evento continua lá.
- Precisa de migração e de regras de limpeza. É o que mais arrisca inconsistência.

**C. Refazer o motor por categoria.**
- XP e perda passam a ser por categoria.
- Mexe em níveis, vida e chefes, que hoje funcionam, e contraria "não substituir sistemas funcionais".

Recomendo **A**.

## 4. Como ficaria (proposta)

### 4.1 Tela (retrato)

```
 [nível · vida · XP]                 [espada]
                                     [casa]
        céu, copa, lampião, arco     [loja]

                     (ROTINA)
                     ▮▮▮▯▯ roxo
  HERÓI
  bicho     (ALIMENT.)        (TREINO, maior)
            ▮▮▯ verde         ◆ rosa
 ─────────────────── praça ───────────────────
```

- Três áreas fixas à direita do herói: Alimentação na frente à esquerda, Treino na frente à direita (o maior) e
  Rotina atrás, no meio.
- Cada área tem caixa própria. O monstro é centralizado na área pela base do corpo e nunca sai dela.
- Golpes recebidos aparecem como marcas na cor da categoria, que já é a do app: verde, roxo e rosa.
- Uma área vazia (dia sem treino, sem dieta ou sem rotina) simplesmente não aparece.
- No dia de chefe são quatro áreas; a disposição exata vem na proposta visual da Fase 2.

### 4.2 Regras por categoria

| | Alimentação | Rotina | Treino |
| --- | --- | --- | --- |
| Aparece quando | há refeições planejadas no dia | há itens no Diário do dia | o dia tem treino na ficha |
| Golpes necessários | refeições planejadas, menos as ignoradas | itens do Diário do dia | 1 |
| Cada golpe | refeição marcada como consumida | item concluído | treino concluído (HITKILL) |
| Cai quando | todas as refeições consumidas | todos os itens feitos | o treino é concluído |
| Conta uma vez só | por refeição planejada, não por registro | por item e período | pelo dia |
| Se o dia vira de pé | ataca na cobrança do dia seguinte | idem | idem, menos o treino coberto por outro dia da semana (como hoje) |

- Uma refeição marcada como "não consumida" impede a queda do inimigo de Alimentação naquele dia.
- XP, vida, níveis, moedas, espada e armadura continuam exatamente como hoje.
- Desfazer (desmarcar um hábito, refeição de volta a pendente) desfaz o golpe na contagem. Na tela, a marca volta
  sem animação. Se o inimigo já tinha caído, ele volta de pé sem repetir a entrada.
- Treino num dia sem treino na ficha continua dando XP como hoje, sem inimigo na tela.
- Itens semanais e mensais da Rotina continuam como bônus de XP, fora do inimigo do dia.

### 4.3 Registro de personagens

Cada personagem tem um cadastro próprio, com ID exclusivo (`alimentacao.slime`, `treino.lobo`, `chefe.golem`):
- nome e categoria;
- sprite oficial: os arquivos dele, com uma soma de verificação de cada um;
- tamanho, âncora (centro da base do corpo, medido e revisável) e caixas (corpo e toque);
- uma animação de cada tipo: entrada, espera, ataque, dano, derrota e saída. O "parado" é uma opção explícita,
  nunca um empréstimo de outro personagem;
- atributos de combate e regra de derrota (por golpes, ou HITKILL).

Garantias:
- Tudo é carregado pelo ID. O ator, a disposição, a derrota, o toque e o nome leem o mesmo cadastro, então não
  existe mais "o ator diz slime e a tela diz chama azul".
- O monstro do dia de cada categoria é escolhido uma vez para o dia e não muda se a lista de tarefas mudar.
- Um teste falha se:
  - um cadastro aponta para um arquivo de outro personagem;
  - falta alguma animação;
  - uma âncora sai do desenho;
  - dois IDs se repetem.
- Monstro novo = um cadastro novo e os arquivos dele. O combate não muda.

### 4.4 Posicionamento

- **Área de combate** com limites próprios, calculada para cada tela (as mesmas regras em qualquer proporção).
- **Áreas por papel:** herói, bicho, as três categorias e o chefe.
- **Colocação** pela âncora de cada personagem e pela caixa dele dentro da área: centralizado, sem passar das bordas
  da tela nem da área. Os tamanhos vêm do cadastro, nunca de números feitos para um monstro só.
- **Animação** em coordenadas da própria área. O deslocamento de uma animação (avanço do ataque, salto) é limitado
  à caixa permitida e sempre volta ao ponto de combate.
- **Sem reorganização no meio de nada:** cada categoria tem a sua área, então ninguém pula de lugar quando outro cai.

### 4.5 Chefe, cobrança e herói

- **Chefe:** continua vindo a cada 10 níveis, como um quarto inimigo, na área própria dele. Cai quando as três
  categorias do dia forem vencidas, que é a regra de hoje para "dia limpo".
- **Cobrança:** os inimigos de categoria que ficaram de pé ontem atacam o herói, um por vez, com o dano no quadro do
  golpe (o que a Fase 2 já faz).
- **Golpe especial do Treino:** preparação, avanço, golpe, impacto e derrota. É o único momento com câmera lenta,
  além da queda do chefe. Feito com os quadros que o herói já tem, mais tempo, câmera e efeitos. Poses novas do herói
  só pelo processo da Etapa 2, com a sua aprovação.

## 5. Fases

Sigo a sua ordem. Cada fase termina com testes, gravações do app real, relatório, e **parada para a sua avaliação**.

**Fase 1 — Diagnóstico e arquitetura (este documento).** Termina com a sua aprovação e as decisões da seção 6.

**Fase 2 — Posicionamento e cenário.**
- Âncoras e caixas medidas para todos os personagens (13 monstros, 3 chefes, herói, bichos). Uma prancha de
  conferência marca a âncora e a caixa de cada um para você revisar.
- Área de combate e colocador genérico: recebe N personagens com as suas caixas e devolve as posições sem cortes nem
  sobreposição. Serve tanto para as vagas de hoje quanto para as três áreas da Fase 4.
- Cenário: primeiro uma proposta visual, em 2 ou 3 opções em imagens: camadas de luz e sombra, e detalhes novos
  desenhados nas construções e na decoração (D4). Depois, só o que você escolher.
- Testes visuais: cada personagem em cada posição, em 5 telas, sem corte e sem sobreposição; prancha de capturas.

**Fase 3 — Sistema de personagens.**
- Cadastro por ID com tudo da seção 4.3; ator, disposição, derrota e toque passam a ler só dele.
- Grupos por categoria (decisão D7) e a escolha do monstro do dia, fixa para o dia.
- Teste que reproduz a mistura da seção 2.2 e prova que não acontece mais.

**Fase 4 — Sistema de combate.**
- Os três combates derivados do motor, com as regras da seção 4.2.
- O que já foi mostrado passa a ser guardado por golpe, para cada golpe aparecer uma vez só.
- A refeição passa a contar por refeição planejada, ignorando registros repetidos.
- Chefe e cobrança adaptados.
- Testes de todos os itens da sua lista: dano por refeição, por hábito e dever, Rotina só completa, HITKILL, sem
  duplicar, reabrir o app, virada às 04:00, histórico, categorias separadas.

**Fase 5 — Animações e acabamento.**
- Golpe do herói com antecipação e impacto, e o golpe especial do Treino.
- Reação de dano e derrota própria de cada monstro.
- Quadros dos monstros que ainda estão parados, só com partes das artes oficiais, pela ordem que você escolher. É o
  que seria a Fase 3 dos "monstros vivos".
- Câmera lenta só no HITKILL e na queda do chefe.

**Fase 6 — Auditoria final.**
- `npm test` completo, testes de arte, testes no app real e medidas de desempenho no celular.
- Gravações e relatório de regressões.

## 6. Decisões

Respondidas pelo Henrique em 17/12/2026:

- **D1.** Um inimigo por categoria substitui a onda com um monstro por tarefa (e o "+N").
- **D2.** Os três juntos na tela, cada um na sua área.
- **D3.** O monstro muda a cada dia dentro da categoria e fica fixo durante o dia.
- **D4.** Cenário: o Claude pode desenhar detalhes novos nas construções e na decoração, sempre com proposta visual
  antes. Valem as regras de sempre:
  - pixel art na paleta, sem desfoque nem suavização;
  - nada que concorra com os personagens;
  - a arte original guardada intacta como referência.
  - O teste de fidelidade do cenário passa a conferir que só as regiões aprovadas mudaram.

Ainda abertas (vale a recomendação, se ele não disser nada):

- **D5. Lembretes contam na Rotina?** Recomendo contar como o cartão do Início conta, para "rotina concluída"
  significar o mesmo nas duas telas.
- **D6. Treino maior:** um degrau inteiro de escala acima dos outros, sem mudar proporção nem desenho. Recomendo sim.
- **D7. Grupos por tema.**
  - Alimentação: slime, cogumelo e flor carnívora.
  - Rotina: esqueleto, fantasma, aranha e morcego, mais o zumbi quando a arte chegar.
  - Treino: lobo, javali, goblin e diabrete.
  - Morceguinho e chama azul não lembram comida. Recomendo passá-los para a Rotina.
  - Mais criaturas de comida precisam de arte sua.
- **D8. Chefe como quarto inimigo**, que cai quando as três categorias do dia caem. Recomendo sim.

## 7. Fora do escopo

- A `main` e o site.
- XP, vida, níveis, moedas, espada, armadura, bichos e lojinha: as regras ficam como estão.
- Desenhos oficiais: nenhum é alterado, recolorido ou redesenhado.
- "Importar backup não atualiza a Rotina até reabrir o app": já existe na `main`, fica para outra etapa.

## 8. Riscos

- **Desempenho:** com CPU 4× mais lenta já há pouca folga (seção 16 de `docs/monstros-animacao.md`). Três inimigos em
  vez de seis ajudam. Cada fase mede de novo.
- **Arte que falta:** mais monstros de comida e a arte do zumbi dependem de você. Nada de versão provisória.
- **Golpe especial com os quadros atuais do herói:** pode ficar aquém do que você imagina sem poses novas. Se ficar,
  apresento a limitação antes de mexer no herói.
