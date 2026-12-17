# Animação do Jogo — Etapa 1: infraestrutura e cenário

Pedido de 16/12/2026 ("ASCEND — Etapa 1: infraestrutura de animação e cenário"). Esta etapa cria a base das
animações, o cenário vertical feito da arte aprovada, os movimentos do ambiente e os efeitos de combate. Não cria
folhas de personagens: o herói é o piloto da Etapa 2.

## 1. Auditoria do que existia (0.6.0-dev.4)

- **Renderização:**
  - um `<canvas>` em pixels do aparelho (`GameCanvas.tsx`), sem suavização;
  - cada tela tem um `Painter` que pinta tudo a cada quadro: arena, personagens e a interface (`Pix`);
  - o laço usa `requestAnimationFrame`: 60 quadros/s durante um evento, cerca de 8/s parado e um quadro só com "reduzir movimento".
- **Palco** (`pixel/stage.ts`):
  - a largura de referência tem 192 pixels lógicos, ampliados por um fator inteiro (`factor`), e a altura acompanha a tela;
  - os personagens usam outro inteiro (`spr`, pixels do aparelho por pixel da imagem);
  - no celular de 1080×2205: fator 5, palco 216×441, `spr` 2.
- **Sprites:**
  - recortados das pranchas por `tools/sprites/cortar.ts` para `public/game/<categoria>/`;
  - o `sprites/manifest.ts` guarda o tamanho, os pés e as células;
  - `drawSprite` desenha pelos pés, numa escala inteira.
- **Estados e transições:** não havia máquina de estados. `paintBattle` calculava tudo a partir do tempo desde a abertura da tela, com um roteiro fixo:
  - surgir: o monstro sobe do chão;
  - derrota: o herói anda, o monstro treme e afunda, o herói volta;
  - dano: o herói treme;
  - parado: cada personagem sobe e desce 1 pixel.

  Isso dá um ritmo só para tudo, sem eventos, sem prioridade nem interrupção.
- **Câmera:** não havia. Tudo era desenhado em posições fixas.
- **Cenário:** a arena gerada por código (`tools/arte/arena.py`, 1024×560 lógicos), ampliada pelo fator, com 5 pixels do aparelho por pixel no celular.
- **Desempenho:**
  - a tela inteira é repintada a cada quadro (barato: poucos `drawImage`);
  - o canvas fica parado quando a aba some (o `requestAnimationFrame` pausa);
  - não havia medida de tempo por quadro.

Problemas para o pedido:
- o sobe e desce, o tremor e o afundar são deslocamentos de uma imagem parada, a "animação falsa" que o pedido proíbe;
- o tempo é um só para tudo;
- não há como sincronizar efeitos com quadros de animação;
- a arena tem pouca resolução.

## 2. Arquitetura nova

Tudo em `src/features/game/anim/`, sem dependências novas e sem efeitos de CSS:

| Módulo | O que faz |
| --- | --- |
| `clock.ts` | Relógio do jogo: avança com o tempo real, mas congela no impacto (`freeze`). Tudo que anima lê esse relógio. |
| `clip.ts` | Clipe de animação: quadros de uma folha, ritmo próprio (quadros por segundo ou duração por quadro), em loop, uma vez ou vai e volta, com eventos em quadros específicos. O quadro sai do tempo, não da tela: o mesmo em 60 ou 120 Hz. |
| `machine.ts` | Máquina de estados de cada personagem: estados com prioridade, transição para o próximo estado no fim, interrupção só por prioridade igual ou maior (ou depois de um quadro mínimo), fila, e os eventos do quadro devolvidos a quem atualiza (para ligar efeitos). |
| `camera.ts` | Câmera do mundo: tremor discreto que decai, em pixels inteiros do aparelho, só no mundo (a interface não treme). |
| `fx.ts` | Efeitos: corte azul, faíscas, números de dano, fragmentação em pixels, poeira, surgimento. Têm limite de partículas e só cores da paleta do ASCEND. |
| `ambient.ts` | Partículas do ambiente: vaga-lumes, brasas, folhas caindo. |
| `scenery.ts` | Cenário: fundo, camadas que se movem (copa, estandarte, trepadeira, nuvens, chama do lampião, fogueira) e a escolha entre retrato e paisagem. |
| `../scene/director.ts` | Roteiro do combate: liga os eventos do dia (surgir, derrubar, dano) às máquinas de estado e aos efeitos. |

Nitidez:
- o cenário é desenhado com vizinho mais próximo, preso pela base, com 1 pixel do cenário = 0,4 pixel lógico (2 pixels do aparelho no celular de 1080, contra 5 da arena antiga);
- os personagens continuam na escala inteira de antes;
- nada é desenhado em posição fracionária: tudo é arredondado para o pixel do aparelho.

Ritmo:
- cada clipe tem o seu;
- o laço pinta a até 30 quadros/s com o ambiente se mexendo e a 60 durante o combate;
- a aba escondida pausa;
- "reduzir movimento" pinta um quadro parado.

## 3. Organização dos arquivos

Adaptada ao que já existia, sem duplicar: as pastas dos personagens aprovadas em 15/12 continuam.

```
art/referencias/                 originais intocados (sha256 conferido nos testes)
  ASCEND_personagens/ …          prancha dos personagens
  prancha-anterior.png           itens e extras
  cenario-batalha.png            cenário aprovado (16/12)
public/game/                     o que o app carrega (cache offline)
  protagonista/ npcs/ monstros/ bosses/ pets/ equipamentos/ extras/   personagens e objetos
  cenario/
    retrato/                     cenário montado em pé (celular)
    paisagem/                    cenário deitado (computador, tablet deitado)
    lampiao-chama.png, fogueira-chama.png, nuvens.png   camadas que mudam de quadro
src/features/game/
  anim/                          infraestrutura (relógio, clipes, estados, câmera, efeitos, ambiente, cenário)
  anim/clips/                    configuração de animação por personagem (herói, monstros…)
  sprites/manifest.ts            gerado pelo cortador (personagens)
  scene/cenario.manifest.ts      gerado pelo montador do cenário
tools/sprites/cortar.ts          cortador dos personagens
tools/arte/cenario.py            montador do cenário
```

A pasta `efeitos/` do exemplo não existe: os efeitos são desenhados em código com a paleta, sem arquivos.

## 4. Riscos de compatibilidade

- **Tamanho do app:** o cenário em alta resolução pesa mais que a arena antiga. Ele é gravado em WebP sem perdas (cerca de 20% menor que PNG) e entra no cache offline.
- **Tela do computador:** a tela deitada usa o cenário original, deitado; a tela em pé usa a montagem vertical. A troca depende da proporção da tela.
- **Desempenho em celulares fracos:** o fundo é desenhado uma vez num canvas fora da tela, do tamanho do aparelho; cada quadro só copia esse fundo e desenha as camadas que se mexem. Há um teste com a CPU 4× mais lenta.
- **Testes existentes:** as descrições lidas pelo leitor de tela e as áreas de toque não mudam.
- **Dados:** nada muda nos dados nem nas regras.

## 5. O que foi feito

### Cenário vertical

`tools/arte/cenario.py` (Python com Pillow e NumPy, fora do app) monta o retrato a partir de `art/referencias/cenario-batalha.png`:
- **Miolo:** a faixa central do original (x de 525 a 1165), com o sol no centro: céu, montanhas, mata, praça e frente.
- **Ala esquerda:** a árvore e o pilar com o estandarte, puxados 150 pixels para dentro.
  - A copa é recortada contra o céu por um enchimento suave a partir do céu, que para no contorno escuro das folhas.
  - A borda direita do pilar é recortada do mesmo jeito.
- **Ala direita:** o lampião e o arco, puxados 955 pixels.
  - O poste é recortado do fundo roxo.
  - O arco vem com o que está dentro dele.
- **Costura:** onde o fundo de uma ala encontra o miolo, o corte passa linha a linha pelo caminho em que os dois mais se parecem.
  - Na horizontal, andar custa a diferença do caminho.
  - Perto do chão, o corte prefere o miolo.
  - As bordas terminam num pontilhado curto.
  - O sol e o céu em volta dele vêm sempre do miolo; a copa pode passar na frente dele.
- **Céu acrescentado:** 339 linhas acima do original, um degradê do topo do original para um violeta mais fundo.
- **Copa estendida:** a copa continua para cima com três blocos da faixa de cima da própria copa, cada um um pouco mais para a esquerda, costurados por uma linha de menor diferença.
- **Fora do retrato:** a cerca não cabe. A paisagem (o original recortado, 1400×860) continua com ela.

Fidelidade:
- o montador grava a proveniência de cada pixel;
- `tests/unit/game-scene.test.ts` confere os 819.200 pixels do retrato e os 1.204.000 da paisagem contra o original;
- só o céu acrescentado é novo.

### Movimentos do ambiente

| Camada | Como mexe | Ritmo |
| --- | --- | --- |
| Folhas da copa | faixas de 3 linhas deslocadas até 2 pixels da arte numa onda que desce, com rajadas lentas | 8 quadros/s |
| Estandarte | preso em cima; a ondulação cresce até a ponta (2 pixels) e desce pelo pano | 10 quadros/s |
| Trepadeira do arco | 1 pixel, devagar | 6 quadros/s |
| Nuvens soltas | 4 recortes de nuvens do original andam para a direita, de pixel em pixel, e dão a volta (atrás da copa) | 1,6 a 3,1 pixels/s |
| Chama do lampião | 6 quadros com o brilho dos próprios pixels da chama subindo e descendo, numa sequência irregular | 9 quadros/s |
| Luz do lampião | três anéis de luz quente sobre o cenário, mais fortes quando a chama sobe | acompanha a chama |
| Fogueira | a mesma técnica na imagem aprovada da fogueira, mais brasas subindo | 9 quadros/s |
| Vaga-lumes | 7, passeando devagar na beira da praça, piscando em três degraus (apagado, fraco, aceso) | contínuo |
| Folhas caindo | uma folha a cada ~5 s cai da copa girando em três quadros e some no chão | contínuo |

As camadas da copa, do estandarte e da trepadeira:
- são os pixels originais separados por cor;
- no fundo, embaixo delas, há um enchimento por linha, que só aparece nas frestas de 1 a 2 pixels do movimento;
- o tempo de cada camada é arredondado para o ritmo dela, então o movimento é por quadros;
- o deslocamento é sempre inteiro.

### Efeitos de combate

Ao derrubar um monstro:
1. o herói anda até ele (ciclo de lado, até a linha do chão do monstro);
2. o **corte azul** varre (6 quadros desenhados na paleta: ponta branca, rastro azul);
3. no 3º quadro, o **impacto**: o jogo congela 90 ms, a câmera treme (no máximo 1 pixel lógico, decaindo em 200 ms), sai uma estrela branca com 11 **faíscas**, sobe o **"+N XP"** dourado e a **poeira** levanta;
4. o monstro **se desfaz** em blocos dos próprios pixels, que voam para longe do golpe, caem, escorregam e somem piscando;
5. o herói volta andando (espelhado).

Até 3 monstros vão um a um; os outros se desfazem juntos no fim. Na primeira visita do dia, os monstros **surgem**: os blocos sobem do chão e se encaixam. Dano de ontem: faíscas vermelhas no herói e "-N XP".

### O que saiu

Estes movimentos deslocavam uma imagem parada, a "animação falsa" que o pedido proíbe, e foram tirados:
- o sobe e desce de 1 pixel dos personagens, no combate e nas salas;
- o tremor do monstro antes de afundar;
- o afundar no chão;
- o tremor do herói no dano.

Sem quadros próprios, os personagens ficam parados até as folhas da Etapa 2. A arena antiga (`tools/arte/arena.py` e `public/game/cenario/arena.png`) também saiu, e dos extras da prancha só ficou a fogueira, porque o cenário novo já tem lampião, estandarte, pedras e flores.

## 6. Testes

- **Unidade:**
  - `game-anim.test.ts`: relógio, clipes, estados, câmera, efeitos, ambiente, vento, chama, nuvens e o roteiro do combate;
  - `game-scene.test.ts`: fidelidade de cada pixel do cenário e das chamas e nuvens, e sha256 das referências;
  - `game-pixel.test.ts`: o cenário cobre 10 tamanhos de tela e os pés ficam na praça.
- **Navegador:**
  - o combate repinta no ritmo do ambiente (não a 60 parado);
  - o cenário muda sozinho;
  - com a CPU 4× mais lenta continua animando, abaixo de 25 ms por quadro em média;
  - com "reduzir movimento", é um quadro parado.
- **Medidas** no Chromium sem GPU, celular de 390×844:
  - 3,9 ms por quadro;
  - 14 ms com a CPU 4× mais lenta;
  - o cenário só redesenha os retângulos das camadas que mudaram.

## 7. Limitações

- **Personagens:** sem quadros de respirar, atacar, levar golpe, comemorar ou dormir, eles ficam parados. O corte azul aparece na frente do herói, que está no quadro de frente. Isso é a Etapa 2.
- **Fogo:** a chama do lampião e a da fogueira mudam de brilho, não de forma. Quadros de fogo de verdade precisariam de desenho novo.
- **Cenário:**
  - a cerca ficou só na paisagem;
  - em telas mais altas que 20:9, sobra uma faixa de céu liso em cima;
  - o retrato e a paisagem somam uns 2,7 MB a mais no cache offline.
- **Computador:** a tela deitada usa o original sem a montagem; o combate fica numa coluna no meio.

## 8. Monstros vivos, fase 1 (16/12/2026)

A cena do combate (`anim/director.ts`) passou a só pintar. Quem decide o que acontece é o **diretor do encontro**
(`anim/encontro.ts`), que vive o dia inteiro — a cena é recriada a cada mudança da tela e nada recomeça — e lembra no
aparelho o que já foi mostrado (`domain/game/encontro.ts`, store `meta`). Detalhes em `docs/monstros-animacao.md`.

- Um ato por vez: cobrança de ontem → chefe → golpes → derrota do chefe → entradas. Cada um conta quando começa.
- Cada monstro é um ator com 7 estados (`anim/monstros/actor.ts`): hidden, spawn, entrance, idle, attack, hit, defeat.
  Sem quadros novos ainda: todos usam o rig "parado" (a pose oficial), com a entrada e a derrota feitas pelos efeitos
  desta etapa (montar e desfazer em blocos).
- Tocar no palco durante a apresentação pula o que falta ("Pular apresentação"). Com "reduzir movimento", nada é
  apresentado e tudo conta como mostrado.
- O golpe do herói (tempos e `heroAt`) mudou para `anim/golpe.ts`, sem mudar nada no movimento.


## 9. Monstros vivos, fase 2 — piloto (17/12/2026)

Esqueleto, slime e lobo ganharam quadros próprios, montados só com pedaços dos desenhos oficiais
(`tools/animacao/`, conferidos por `verificar.py`). Detalhes, medidas e limitações em
`docs/monstros-animacao.md`, seção 16.

- **Rig com quadros** (`anim/monstros/registro.ts`, `framedRig`): duas folhas por monstro (`folha.png` para o dia a
  dia, `entrada.png` só para a entrada) em `public/game/animacao/<monstro>/`, com os quadros e eventos em
  `anim/monstros/dados/<monstro>.ts`. Os monstros sem quadros continuam no rig "parado".
- **Coreografia** (`anim/monstros/entradas/<monstro>.ts`): onde o monstro está em cada instante de cada estado
  (corrida do lobo de fora da tela, salto do ataque, fuga), e quais efeitos cada evento de quadro dispara
  (poeira, faíscas, tremor).
- **Espelhamento pelo motor:** os desenhos oficiais olham para a direita; os monstros com quadros são desenhados
  espelhados para olhar o herói. Nenhum desenho oficial foi alterado.
- **Eventos no primeiro quadro:** a máquina de estados (`machine.ts`) passou a disparar o evento do quadro 0 quando o
  estado começa (antes só disparava a partir do quadro 1; a corrida do lobo, o ganido e a queda do esqueleto ficavam
  sem efeito). Os eventos do herói estão nos quadros 1 e 5 e não mudam.
- **Saída do ator** (`actor.ts`, `leave`): um modo fora dos 7 estados, só para rigs com quadros, usado pela cobrança.
- **Cobrança com os monstros de ontem** (`anim/encontro.ts`): os monstros das tarefas perdidas ontem (até 3) aparecem
  de pé na fileira da frente com chaves próprias (`ontem:<tarefa>`), atacam o herói um de cada vez, o dano e o
  "-N XP" saem no quadro do golpe (o número só no primeiro) e cada um sai do jeito dele. Monstros sem quadros mantêm a
  cobrança da fase 1.
- **Ganchos de teste** (só leitura): `__ascendEncounter.cues` (os efeitos pedidos pelo diretor, em ordem) e
  `__ascendEncounter.peek()` (os atores na tela, com estado e quadro).
