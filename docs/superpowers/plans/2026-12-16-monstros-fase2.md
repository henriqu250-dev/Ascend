# Monstros vivos — Fase 2: piloto (esqueleto, lobo e slime) — plano

> Plano para aprovação do Henrique (16/12/2026). Nenhum código antes da aprovação. Execução por mim nesta sessão, no
> ramo `jogo/monstros-vivos`, sem merge, sem publicação e sem tocar na `main`.

**Objetivo:** três monstros com cinco comportamentos cada — entrada, espera, ataque, dano e derrota — feitos só com
peças dos desenhos oficiais, fluidos (antecipação, aceleração, desaceleração, impacto e recuperação), funcionando no
app real com o diretor da fase 1 e aprovados visualmente pelo Henrique.

**Base:** `docs/monstros-animacao.md` (aprovado) e a fase 1 (diretor do encontro, registro guardado, atores com 7
estados, `tools/animacao/rig.py` e `verificar.py`).

**Regras fixas:**
- Só peças dos sprites oficiais `public/game/monstros/{esqueleto,lobo,slime}.png`, que continuam intactos.
- O rosto nunca gira nem é redesenhado: só se desloca inteiro. As únicas mudanças no rosto, declaradas e
  conferidas, são a mandíbula (esqueleto e lobo) e o piscar (slime).
- Cenário, herói, outras abas, banco e backup não mudam.
- A arquitetura, a persistência e os testes da fase 1 ficam como estão; os testes só ganham casos.

---

## 1. O que existe hoje (ponto de partida)

| Personagem | Sprite oficial | Peças que dá para separar |
|---|---|---|
| Esqueleto | 92 × 128, 5.267 cores | crânio (com a mandíbula à parte), coluna e costelas, bacia, os dois braços (braço, antebraço, mão), espada (lâmina, guarda, cabo), as duas pernas (coxa, canela, pé) |
| Lobo | 123 × 110, 8.455 cores | cabeça (com a mandíbula à parte), orelhas, tronco, cauda, as 4 patas (perto e longe, da frente e de trás) |
| Slime | 96 × 65, 3.999 cores | capa de cima (brilho), faixa do rosto (olhos e boca), corpo do meio, saia de baixo (a borda larga) |

Os três estão desenhados olhando para a direita e são espelhados para olhar o herói. Hoje cada um é uma pose só.
Na fase 1 todos usam o rig "parado": a entrada e a derrota são os blocos se montando e se desfazendo.

## 2. Como cada quadro é feito

Cada quadro é montado com as peças do sprite oficial, pelo `tools/animacao/rig.py`:
- recortar, deslocar e girar com RotSprite (sem filtro e sem cor nova);
- tapar o buraco que a peça deixa com as cores vizinhas do próprio personagem;
- no slime, achatar e esticar tirando ou repetindo **linhas inteiras do corpo**, nunca do rosto (regra 3 do
  documento aprovado).

Cada personagem é descrito num arquivo próprio (`tools/animacao/monstros/<id>.py`):
- as peças (polígono e pivô) e o rosto;
- as poses-chave de cada clipe;
- quantos quadros cada passagem tem.

As poses no meio são calculadas com curvas de suavização: entrada lenta, aceleração, desaceleração e passar do
ponto um pouco antes de voltar. É daí que vem a sensação de peso, e não de imagem trocando de lugar.

Tudo fica pronto antes, em folhas justas. Estimativa de memória de imagem: cerca de 1 MB para o slime, 3,5 MB para o
esqueleto e 2,5 MB para o lobo. Duas folhas por personagem:
- `public/game/animacao/<id>/folha.png`: espera, ataque, dano e derrota;
- `public/game/animacao/<id>/entrada.png`: só a entrada, carregada só quando a entrada vai tocar.

O app só copia o quadro certo, em posição inteira. O deslocamento pela praça (o lobo correndo, o slime saltando no
ataque) é feito no app, sempre com o ciclo de quadros tocando por cima.

O primeiro quadro da espera é exatamente a pose oficial. Com "reduzir movimento", é ele que aparece.

## 3. Os três personagens

Tempos aproximados; o ajuste fino é visual.

### 3.1 Esqueleto — montagem (Rotina)

**Entrada, cerca de 2,4 s, uns 26 quadros:**
1. Ossos espalhados e deitados no chão; o crânio fica de pé no chão, sem girar.
2. Os ossos tremem.
3. Os ossos flutuam com faíscas roxas, girando devagar (só os ossos; o crânio nunca gira).
4. Encaixes, cada um com um "estalo" (faísca curta) no quadro exato:
   - pernas e bacia;
   - coluna e costelas;
   - braços;
   - por último o crânio, que desce e encaixa.
5. **Levanta-se:** o corpo, curvado para a frente, endireita em 3 quadros, com um leve passar do ponto.
6. A espada salta do chão girando e cai na mão.
7. Pose de combate (a oficial) e a mandíbula bate duas vezes.

**Espera, loop de cerca de 2 s, uns 10 quadros:**
- a cabeça sobe e desce 1 pixel;
- a mandíbula abre e fecha;
- o braço livre balança;
- a espada oscila poucos graus;
- os ossos estremecem de vez em quando.

**Ataque, cerca de 0,8 s:**
1. Antecipação: a espada vai para trás e o corpo inclina.
2. Um passo à frente.
3. O golpe descendo em 3 quadros; o impacto marca o "golpe" no herói.
4. Recuperação.

**Dano, cerca de 0,3 s:** clarão branco de uns 50 ms, o crânio salta 2 pixels, as costelas chacoalham e ele recua.

**Derrota, cerca de 1,2 s:** **desmonta**:
1. O crânio cai.
2. Os ossos se soltam e caem quicando até virar uma pilha.
3. A pilha se desfaz em blocos dos próprios pixels.

### 3.2 Lobo — investida (Treino)

**Entrada, cerca de 2 s.** Aparece **no fundo da praça**, pela direita, atrás da fileira de trás, e corre em
diagonal para a frente até o lugar dele:
1. Galope de 6 quadros: as 4 patas alternam, o corpo sobe e desce no ritmo e a cauda vai esticada.
2. Ao chegar perto, passa para um trote de 4 quadros, mais lento.
3. Derrapa em 2 quadros: patas da frente travadas, corpo jogado para trás, poeira e pedrinhas.
4. Assenta: abaixa a cabeça, rosna (mandíbula) e fica na pose oficial.

**Espera, loop de cerca de 1,6 s, uns 8 quadros:** respiração no peito e na barriga, a cauda balança, as orelhas
mexem às vezes, a cabeça sobe e desce 1 pixel, e um rosnado de vez em quando.

**Ataque, cerca de 0,7 s:**
1. Agacha, com as patas dobrando.
2. Salta esticado.
3. Mordida, com a mandíbula aberta no quadro do "golpe".
4. Aterrissa e volta.

**Dano, cerca de 0,3 s:** clarão de 50 ms; ganido, com recuo, cabeça baixa e orelhas para trás.

**Derrota, cerca de 1,1 s:**
1. Cambaleia.
2. As patas da frente dobram.
3. O corpo desce até o chão e a cabeça cai.
4. Desfaz-se em blocos.

**Sem crescer ou diminuir:** aproximar ou afastar o lobo exigiria ampliar e reduzir a imagem, e isso borra a pixel
art. A sensação de "vir de trás" vem do caminho em diagonal do fundo para a frente, de passar atrás dos monstros da
fileira de trás (desenho por profundidade) e da desaceleração.

### 3.3 Slime — poça (Dieta)

**Entrada, cerca de 1,6 s:**
1. Três gotas caem.
2. A **poça** se forma. A poça é a própria saia do slime, a borda larga de baixo, que é uma faixa do desenho
   oficial: nada é desenhado novo.
3. O slime **sobe de dentro da poça**: o corpo aparece de baixo para cima, atrás da poça. O rosto aparece inteiro,
   sem cortes, só passando por trás dela.
4. **Ganha volume:** fica alto demais, achata e volta ao normal.
5. **Começa a quicar:** dois quiques (o segundo menor), cada um com:
   - antecipação (achata);
   - subida (estica);
   - topo;
   - descida;
   - pouso (achata);
   - acomodação.

**Espera, loop de cerca de 1,8 s, uns 8 quadros:** pulsa (o corpo ganha e perde 1 a 2 linhas), a saia ondula e ele
pisca às vezes.

**Ataque, cerca de 0,7 s:**
1. Antecipação: achata bem.
2. Salto em arco até o herói, esticado.
3. Esborracha no impacto.
4. Volta quicando.

**Dano, cerca de 0,3 s:** clarão de 50 ms; amassa e treme.

**Derrota, cerca de 0,9 s:** derrete de volta para a poça (a entrada ao contrário), espirram gotas e a poça encolhe e
some.

## 4. Onde o ataque aparece

O ataque aparece na **cobrança** (decisão 1, aprovada). Na primeira visita do dia, os monstros das tarefas perdidas
ontem aparecem de pé na fileira da frente e atacam o herói, um por vez. A faísca vermelha e o "-N XP" saem no quadro
exato do golpe. Depois eles vão embora:
- o lobo corre para fora, espelhado;
- o esqueleto se desmonta (a entrada ao contrário);
- o slime volta para a poça.

A saída usa quadros que já existem; não há quadro novo. Monstros que ainda estão no rig parado continuam como na
fase 1: só o dano no herói.

## 5. Mudanças no app (sem quebrar a fase 1)

- **Rig com quadros:** `anim/monstros/registro.ts` passa a devolver os rigs gerados dos três pilotos; os outros
  continuam no rig parado.
  - Dados gerados: `anim/monstros/dados/<id>.ts`, com quadros, clipes, eventos e caminhos.
  - Coreografias: `anim/monstros/entradas/<id>.ts`, com o caminho na praça e os efeitos de cada evento de quadro.
- **Diretor:**
  - a duração da entrada passa a vir do rig de cada monstro (o rig parado continua com 520 ms);
  - os eventos de quadro do ator viram efeitos no instante certo;
  - na derrota com quadros próprios, os blocos se desfazem só no fim do clipe;
  - a cobrança passa a usar atores para os monstros de ontem.
- **Cena:** desenha o quadro atual de cada ator a partir da folha, em pixel inteiro e espelhado. O clarão do dano é
  só uma silhueta branca por cima, que não muda a arte.
- **Imagens:** a tela carrega só as folhas dos monstros de hoje e de ontem.
- **O que não muda:**
  - a fila de atos, a regra de "conta quando começa" e o registro guardado;
  - o botão de pular, "reduzir movimento" e a virada às 04:00.

## 6. Verificação da identidade (fase 1, estendida só com mais testes)

`verificar.py` roda em **todos** os quadros dos três e confere:
- só cores do sprite oficial de cada um;
- nenhum pixel semitransparente;
- rosto idêntico, só deslocado;
- as únicas exceções declaradas, quadro a quadro: a mandíbula (esqueleto e lobo), o piscar (slime) e o que fica na
  frente do rosto (a poça, a espada, uma pata);
- os sprites oficiais intactos.

Testes novos na ferramenta:
- **continuidade:** de um quadro para o seguinte, o rosto e os pés não saltam mais que um limite, a não ser nos
  saltos declarados (o quique, o golpe);
- **espera sem emenda:** o último quadro emenda com o primeiro;
- **primeiro quadro da espera = pose oficial**, pixel a pixel;
- **cada estado tem os quadros e eventos previstos** ("encaixe", "passo", "golpe", "pouso").

Os testes com defeitos de propósito também rodam nos quadros reais: uma cor nova, um pixel do rosto e um pixel
semitransparente num quadro gerado precisam fazer a verificação falhar.

## 7. Testes

**Cada animação isolada:**
- testes dos dados (todos os 7 estados, durações, eventos, espera em loop);
- a vitrine (seção 8), que toca cada estado sozinho.

**Integração com o diretor da fase 1:**
- **Duração:** a entrada dura o que o rig diz.
- **Efeitos no instante certo:** os eventos de quadro chegam como efeitos e a derrota desfaz no fim do clipe.
- **Cobrança:** o golpe no herói sai no quadro do golpe, e cada monstro vai embora do jeito dele.
- **Telas recriadas:** recriar a tela no meio de qualquer entrada, ataque ou derrota não repete nada.
- **Pular:** leva tudo para a espera.

**No navegador:**
- uma página de teste monta o combate real com os três monstros;
- os pixels ficam em blocos 2 × 2 inteiros, sem borrão;
- desempenho com a CPU 4× mais lenta, na pior hora (entrada mais efeitos): média abaixo de 25 ms por quadro;
- "reduzir movimento" mostra a pose oficial parada;
- recriação no meio das animações;
- sem erros no console.

**App real:** os 18 testes do Jogo (fase 1) continuam passando e o `npm test` completo passa.

**Desempenho:** memória de imagem e tamanho do download medidos e informados.

## 8. Evidências visuais

- **Vitrine** (artifact privado, fora do app): escolher o monstro e o estado (Entrada, Espera, Ataque, Dano, Derrota,
  Saída), com câmera lenta e ampliação 1:1.
- **No app real:**
  - gravações e capturas num celular de 1080 × 2205: a entrada dos três, a espera, a cobrança com o ataque e o golpe
    do herói com dano e derrota;
  - para os três aparecerem, uso um perfil de teste com tarefas escolhidas para virar esqueleto, lobo e slime.
- **Relatório:** o da verificação de identidade e as medidas de desempenho.

## 9. Ordem de trabalho

1. Suporte a rigs com quadros no app e no diretor, testado com um rig de teste mínimo.
2. Gerador com as curvas de suavização e os testes de continuidade.
3. **Slime**, o mais simples, primeiro para validar o processo.
4. **Esqueleto.**
5. **Lobo.**
6. Cobrança com ataque e saídas.
7. Vitrine e testes no navegador.
8. Evidências no app real, documentação, `npm test` completo e relatório.

**Ponto de controle opcional:** o galope do lobo é o maior risco, porque um quadrúpede feito com peças pode parecer
boneco articulado. Se você quiser, mando primeiro só o ciclo de corrida na vitrine para você avaliar antes do resto.
Se não convencer, peço poses de corrida no mesmo estilo, como o documento previa.

## 10. Riscos

| Risco | Como trato |
|---|---|
| Galope do lobo com cara de boneco | Ponto de controle; patas giram em pivôs escondidos no corpo; corpo sobe e desce no ritmo; poeira nos passos. Reserva: poses suas |
| Bordas macias da arte: emendas ao recortar ossos e patas | Buraco tapado com as cores vizinhas; revisão quadro a quadro ampliada; a verificação pega cor nova |
| Rosto de lado ao "levantar" do esqueleto | O crânio só se desloca, nunca gira; o corpo é que se inclina |
| Memória | Folha de entrada à parte, carregada só quando precisa e solta depois; números informados |
| Telas recriadas | O estado continua no diretor e nos atores; testes no meio de cada animação |

## 11. Arquivos

**Novos:**
- `tools/animacao/gerar.py` e `tools/animacao/monstros/{slime,esqueleto,lobo}.py`;
- os testes deles;
- `public/game/animacao/{slime,esqueleto,lobo}/*.png` (gerados);
- `src/features/game/anim/monstros/dados/*.ts` (gerados);
- `src/features/game/anim/monstros/entradas/*.ts` e `desenho.ts`;
- `art/animacao/<id>/` (dados da verificação);
- `prototipos/monstros/` (vitrine);
- testes unitários e no navegador novos.

**Modificados:**
- `anim/monstros/registro.ts`, `actor.ts`;
- `anim/encontro.ts`, `anim/director.ts`;
- `GameScreen.tsx` (carregar as folhas);
- `tools/animacao/rig.py` e `verificar.py`, só ganhando funções e testes;
- docs, `PROGRESS.md`.

**Não mudam:**
- cenário, herói e outras abas;
- banco, backup e imagens oficiais.

## 12. Critérios de aceitação

1. **Esqueleto:** os ossos se juntam, ele se levanta e assume a guarda.
2. **Lobo:** entra correndo do fundo, desacelera naturalmente e assume a guarda.
3. **Slime:** surge da poça, ganha volume e quica.
4. Os três têm **espera contínua, ataque, dano e derrota**, com antecipação, impacto e recuperação, sem cara de
   imagem trocando de lugar.
5. `verificar.py` aprova todos os quadros e os sprites oficiais estão intactos.
6. **Testes:** os da fase 1 e os novos passam; `npm test` completo passa.
7. **Desempenho** dentro das metas; "reduzir movimento" e telas recriadas sem problemas.
8. **Aprovação visual do Henrique**, com base na vitrine e nas gravações do app real. Sem ela, a fase 2 não está
   concluída.
