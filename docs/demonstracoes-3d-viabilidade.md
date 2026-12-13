# ASCEND — Demonstrações 3D de exercícios: viabilidade

Versão 1 — 07/12/2026. **Etapa 1: pesquisa, viabilidade e proposta de arquitetura.** Nada foi implementado: nenhum componente, dependência, alteração no Treino, no banco, no backup, nas outras áreas ou na identidade visual. Os testes descritos aqui rodaram numa pasta temporária fora do projeto.

Documentos ligados: [`treino-reformulacao.md`](treino-reformulacao.md), [`biblioteca-exercicios.md`](biblioteca-exercicios.md), [`fontes-exercicios.md`](fontes-exercicios.md).

## Decisões aprovadas (07/12/2026, 15:38)

Avaliação da etapa 1 feita por você. Estas decisões valem a partir de agora e prevalecem sobre as propostas da seção 14 onde forem diferentes.

| Tema | Decisão |
| --- | --- |
| Arquitetura (3D-D1) | **Aprovada a híbrida**: um modelo humano 3D reutilizável como base; animação específica por exercício; equipamentos 3D quando necessários; setas e trajetórias calculadas do movimento real; alternativa 2D para aparelhos limitados; associação explícita entre exercício e demonstração |
| Tecnologia (3D-D2) | **three.js aprovado para o protótipo.** glTF/GLB pode ser usado após validação. Carregamento sob demanda. **Nenhuma dependência nova no app principal nesta etapa** |
| Ferramentas (3D-D3) | Ferramentas e pacotes podem ser instalados num **ambiente temporário e isolado**, sem alterar o projeto principal |
| Segurança (3D-D7) | **CSP e demais proteções mantidas integralmente.** Nada de licença desconhecida; nada de distribuir modelo ou animação sem direito de redistribuição conferido. Se houver incompatibilidade técnica, procurar outra solução em vez de reduzir a segurança |
| Visual (3D-D8) | Manequim humano grafite; anatomia visual natural e proporções coerentes; destaques musculares em rosa ASCEND `#FF4F9A`; setas e trajetórias em rosa com contraste suficiente; aparência profissional, limpa e consistente |
| Validação (3D-D4) | Três estados: **Em desenvolvimento → Tecnicamente revisada → Aprovada para uso.** Só demonstrações aprovadas aparecem como instrução definitiva. Validação biomecânica com profissional habilitado em Educação Física, com registro profissional pertinente. Movimento não validado nunca é apresentado como tecnicamente correto |
| Sequência (3D-D5) | 1) concluir a **T1**; 2) fundação 3D e protótipo, **isolados**; 3) avaliar os cinco exercícios; 4) continuar T2 e T3; 5) integrar o visualizador **depois da T3**; 6) expandir progressivamente. O 3D não pode atrasar o sistema principal de treino |
| Protótipo (3D-D6, 3D-D9) | Supino reto com barra; agachamento livre (**barra alta**); elevação lateral com halteres; puxada frontal na polia (**pegada pronada de largura moderada, à frente do corpo**; atrás da nuca nunca como padrão); rosca direta com barra. Variação que altere significativamente a execução tem identificação própria |
| Qualidade | Coerência biomecânica, não só aparência. No supino: trajetória da barra, posição do tronco, movimento dos cotovelos, estabilidade e amplitude; critérios equivalentes nos demais. Loop, pausar e reiniciar, velocidade, ângulos úteis, equipamentos corretos, setas que acompanham o movimento, destaque muscular. Nenhum movimento inventado para completar a biblioteca |

**Não autorizado por esta decisão:** integrar o three.js ao app principal; alterar banco ou criar migrações sem justificativa e autorização específica; mexer em Alimentação, Rotina ou Início; alterar o sistema de backup; publicar ou implantar; commit, push ou merge; expandir para centenas de animações.

**Situação:** a fundação 3D (3D-1) só começa depois da T1 concluída e avaliada por você.

**Legenda usada em todo o documento**

| Marca | Significado |
| --- | --- |
| **[Testado]** | Executado e medido nesta etapa, com o resultado registrado |
| **[Pesquisado]** | Conferido em documentação, repositório ou página oficial, sem teste |
| **[Licença a confirmar]** | Termos encontrados são ambíguos ou incompletos; não usar até confirmar |
| **[Hipótese]** | Estimativa ou proposta técnica que o protótipo precisa provar |

## 1. Resumo executivo

- **É viável** mostrar demonstrações 3D animadas no ASCEND, offline, num celular Android, com um modelo humano único e uma animação própria por exercício. O pipeline básico (modelo com esqueleto + animação em glTF + three.js) foi renderizado no Chrome com a política de segurança de produção do app **[Testado]**.
- **O que não existe pronto**: não foi encontrada nenhuma biblioteca de animações de musculação com licença que permita redistribuir dentro de um app. As bases com exercícios reais capturados (Fit3D, AMASS, Bandai Namco) são de uso não comercial ou proibem redistribuição; Mixamo e bancos de captura livres têm pouquíssimos exercícios de academia **[Pesquisado]**. **As animações terão de ser produzidas para o ASCEND.**
- **Arquitetura recomendada (híbrida)**: um modelo humano próprio derivado do MakeHuman/MPFB2 (recursos CC0), um esqueleto padrão, equipamentos 3D próprios, e **uma animação por exercício gerada a partir de uma "ficha de movimento" com fontes**, com polimento manual quando preciso. Do mesmo clipe sai a versão simplificada (quadros 2D) para aparelhos fracos. Setas e trajetórias são calculadas do próprio clipe, nunca desenhadas à mão.
- **Custo**: o visualizador custa ~160 KB comprimidos (carregado só quando aberto) **[Testado]**; cada animação fica em torno de 16 KB comprimidos para 2,5 s **[Testado em amostra]**; 500 demonstrações caberiam em algumas dezenas de MB no aparelho **[Hipótese]**.
- **O gargalo real não é técnico, é de produção e validação**: cada exercício precisa de ficha de movimento com fontes, animação e revisão de um profissional habilitado. Cobrir 500 exercícios com qualidade é trabalho de muitos meses. A proposta é começar pelos 5 do protótipo, medir o custo real por exercício e só então decidir a escala.

## 2. Diagnóstico técnico do ASCEND

| Item | Situação atual | Efeito para o 3D |
| --- | --- | --- |
| Pilha | React 19.2, TypeScript, build com Bun (`tools/build.ts`), PWA com service worker e precache, IndexedDB (esquema 5) | three.js entra como dependência nova (pedirá aprovação) |
| Build | Um único ponto de entrada (`src/main.tsx`), sem divisão de código | O visualizador **não pode** entrar no pacote principal: precisa de um pacote separado, carregado sob demanda (divisão de código do Bun ou segundo ponto de entrada) |
| Pacote principal | ~136 KB comprimido (relatório da R0) | O visualizador mínimo (~160 KB comprimido) mais que dobraria o pacote se fosse junto **[Testado]** |
| Política de segurança (CSP em `public/_headers`) | `script-src 'self'`, `connect-src 'self'`, sem `'wasm-unsafe-eval'` | Modelos **sem texturas embutidas** e **sem compressão Draco/meshopt** funcionam sem mudar a CSP. Texturas dentro do GLB exigem `connect-src blob:`; decodificadores WASM exigem `'wasm-unsafe-eval'` **[Testado]** |
| Service worker | Precache de todos os arquivos do build, exceto licenças | As demonstrações precisam de um cache próprio, fora do precache, para não pesar na instalação |
| Biblioteca (plano T1) | Ids imutáveis `lib:<slug>`, músculos detalhados, mídia com crédito e licença | Cada exercício ganha uma referência explícita à sua demonstração; o mapa de músculos da T3 vira o destaque muscular no 3D |
| Mídia planejada (T3) | Ilustrações de início e fim + mapa de músculos | Continua sendo a base para todos e o substituto quando não houver 3D aprovado |
| Ambiente de desenvolvimento | `git clone` funciona; instalação de pacotes (npm, pip) e downloads diretos bloqueados | Blender, gltf-transform e gltfpack não estão disponíveis aqui; a produção precisa de rede liberada ou de etapas feitas no seu computador |

Decisões anteriores respeitadas: offline primeiro, sem chamadas externas em uso, sem CDN, sem localStorage como banco, identidade R0, nada técnico inventado, mídia só com licença conferida (decisão de 03/12: "biblioteca pronta para demonstrações visuais futuras, só com licença conhecida").

## 3. Tecnologias investigadas

### 3.1 Renderização

| Tecnologia | Licença | Peso | Avaliação |
| --- | --- | --- | --- |
| **three.js** (r188dev) | MIT [Testado: LICENSE do repositório] | Visualizador mínimo (renderizador, carregador glTF, mixer de animação) = 642 KB minificado, **160 KB comprimido** [Testado] | Maduro, suporte completo a glTF, esqueleto e animação; documentação e comunidade grandes. **Recomendado** |
| React Three Fiber v9 | Não conferida (descartado) | three.js + camada React | Compatível com React 19 na v9 [Pesquisado]. Útil para cenas grandes; para um visualizador isolado acrescenta dependências sem ganho. Não recomendado agora |
| Babylon.js | Não conferida (descartado) | Relatos no fórum oficial de pacotes de ~460 a 560 KB comprimidos mesmo com tree-shaking [Pesquisado] | Motor completo, pesado para o caso |
| `<model-viewer>` (Google) | Apache 2.0 [Pesquisado] | Usa three.js por baixo | Ótimo para girar um modelo; pouco controle sobre setas, trajetórias e fases. Não atende os indicadores |
| PlayCanvas engine | Não conferida (descartado) | Médio | Bom desempenho; ecossistema mais voltado ao editor próprio |
| WebGL2 direto | — | Mínimo | Esqueleto, animação e carregamento glTF teriam de ser escritos à mão; custo alto e risco de erro |
| WebGPU | — | — | Ainda não é base segura em Android intermediário; o three.js permite migrar depois |

Suporte: WebGL2 aparece em cerca de 98,8% dos relatos de Android no Web3D Survey **[Pesquisado]**; no teste, o Chrome criou contexto WebGL2 com 4.096 uniformes de vértice **[Testado]**.

### 3.2 Formatos

| Formato | Uso | Avaliação |
| --- | --- | --- |
| **glTF 2.0 / GLB** (Khronos) | Modelo, esqueleto, animação | Padrão aberto, carregamento direto no three.js. **Recomendado** |
| `KHR_mesh_quantization` | Vértices e animação em inteiros | Não precisa de decodificador; reduz o tamanho guardado. **Recomendado** |
| `EXT_meshopt_compression` / Draco | Compressão extra | Precisam de WebAssembly, bloqueado pela CSP atual [Testado]. Opcional, só se o tamanho exigir |
| KTX2/Basis | Texturas comprimidas | Só se houver texturas; o estilo proposto dispensa |
| FBX, BVH | Entrada de ferramentas e captura | Só no desenvolvimento, convertidos para GLB |
| VRM 1.0 | Avatar humanoide sobre glTF | Esqueleto padronizado útil como referência de nomes; não necessário |

### 3.3 Criação e edição de animações

| Ferramenta | Licença | Papel |
| --- | --- | --- |
| **Blender** | GPL para o programa; o que se cria com ele pertence a quem cria [Pesquisado] | Modelagem dos equipamentos, ajuste do esqueleto, polimento das animações, exportação glTF |
| **MPFB2** (MakeHuman para Blender) | Código GPL 3; **recursos CC0** [Testado: `LICENSE.ASSETS.md`] | Gerar o corpo base e o esqueleto. O rig `game_engine` tem 53 ossos, com clavículas e dedos [Testado]; há rigs compatíveis com CMU e Mixamo |
| Cascadeur | Gratuito só não comercial e exporta só no formato próprio; Indie pago exporta FBX/glTF [Pesquisado] | Animação com física; opcional e pago |
| Gerador próprio (proposta) | Código do ASCEND | Monta o clipe a partir da ficha de movimento (poses-chave, restrições de mãos e pés, fases) e grava GLB [Hipótese] |
| MediaPipe Pose (Google) | [Licença a confirmar] para os modelos | Extrair pontos de um vídeo próprio como referência de pose. Só no desenvolvimento |
| DeepMotion e similares | Planos pagos; termos comerciais sob consulta [Licença a confirmar] | Vídeo para animação; exige limpeza manual |

### 3.4 Otimização para celular

- Malha do corpo com 10 a 15 mil triângulos, um desenho por corpo e poucos para os equipamentos. No teste, 11 mil triângulos renderizaram em ~24 ms por quadro e 49 mil em ~65 ms, num Chrome **sem GPU** (renderização por software). Os números só comparam modelos entre si; **não representam um celular** **[Testado]**.
- Esqueleto de até ~55 ossos. A animação só grava rotações e a posição do quadril, reamostrada a 30 quadros por segundo.
- Sem sombras reais: uma sombra simples no chão. Luz fixa, materiais simples.
- Densidade de pixels limitada a 2 (1,5 em aparelho fraco). Desenho pausa quando a animação está parada, quando a folha fecha ou a aba fica oculta. Recursos de GPU liberados ao fechar.
- Ajuste automático: mede os primeiros quadros; se ficar lento, baixa a resolução; se continuar lento, usa a versão simplificada.

### 3.5 Armazenamento e cache offline

- **Cache API** num cache próprio de demonstrações, separado do precache do app e do IndexedDB dos dados pessoais.
- Chrome permite que uma origem use até 60% do disco; `navigator.storage.estimate()` informa uso e cota; `navigator.storage.persist()` protege contra limpeza automática; gravar além da cota gera `QuotaExceededError` **[Pesquisado]**.

## 4. Fontes de modelos e animações

| Fonte | Qualidade | Exercícios de academia | Adaptação | Situação |
| --- | --- | --- | --- | --- |
| **MakeHuman / MPFB2** | Corpo realista e proporcional, ajustável (altura, massa, sexo) | — (é o corpo, não a animação) | Total | **Usar** como corpo base (CC0) |
| **Quaternius Universal Animation Library 1 e 2** | Boa, rig humanoide universal | Não: locomoção, combate, emotes | Retarget para outros rigs | CC0. Útil só para pose neutra e transições |
| **CMU Motion Capture Database** | Captura real, com ruído em mãos e pés | Poucos; nenhum levantamento de academia confirmado | Retarget (MPFB2 tem rig compatível) | Pode ir em produto, não pode ser revendido. Útil como referência; conteúdo exato a conferir |
| Mixamo (Adobe) | Boa | Alguns movimentos de ginástica; levantamentos de academia não confirmados | Retarget | Uso livre em projetos, mas sem distribuir os arquivos crus; num PWA o GLB fica baixável. **[Licença a confirmar]** — não usar |
| Fit3D | Captura de laboratório de 47 exercícios com barra, halteres e peso corporal | Sim | — | Somente pesquisa não comercial, sem redistribuição. **Não usar** |
| AMASS, SMPL/SMPL-X | Excelente | Alguns | — | Licença de pesquisa não comercial. **Não usar** |
| Bandai Namco Research | Captura profissional | Não | — | CC BY-NC. **Não usar** |
| Ready Player Me | — | — | — | Serviço encerrado em 31/01/2026 |
| Gym visual, ExerciseDB, MuscleWiki | Animações de academia prontas | Sim | Não | Proibido baixar/armazenar ou redistribuir (ver `fontes-exercicios.md`). **Não usar** |
| Modelos de equipamentos (Sketchfab etc.) | Variável | — | — | Licença por modelo, não conferida. Proposta: **modelar os equipamentos no próprio projeto** (formas simples) |
| Exemplos do three.js (Xbot, Soldier, Michelle) | Boa | Não | — | Usados **só no teste**; origem Mixamo, não vão para o app |

**Conclusão**: não há atalho legal para animações de academia prontas. A combinação viável é **corpo CC0 + animação própria**, com dados livres (CMU, Quaternius) apenas como apoio.

## 5. Verificação de licenças

| Recurso | Licença verificada | Redistribuir no app | Atribuição | Restrição comercial | Offline |
| --- | --- | --- | --- | --- | --- |
| three.js | MIT [Testado] | Sim | Aviso de copyright | Nenhuma | Sim |
| glTF / extensões Khronos | Especificação aberta [Pesquisado] | — | — | — | — |
| MakeHuman/MPFB2 — recursos | CC0 [Testado] | Sim | Não exigida (crédito por cortesia) | Nenhuma | Sim |
| MakeHuman/MPFB2 — código | GPL 3 / AGPL [Pesquisado] | Não é distribuído (só ferramenta) | — | — | — |
| Blender | GPL para o programa; obra criada é de quem cria [Pesquisado] | O que for criado | — | — | Sim |
| Quaternius UAL | CC0 [Pesquisado] | Sim | Não exigida | Nenhuma | Sim |
| CMU mocap | Livre; pode ir em produto comercial, sem revender os dados [Pesquisado] | Sim, embutido | Agradecimento pedido | Não revender os dados | Sim |
| Mixamo | Royalty-free, Adobe mantém os direitos, sem distribuir arquivos crus [Pesquisado] | **[Licença a confirmar]** | — | — | — |
| Fit3D | Pesquisa não comercial, sem redistribuição [Pesquisado] | Não | — | Proibido | — |
| SMPL/SMPL-X/AMASS | Pesquisa não comercial (licença comercial paga) [Pesquisado] | Não | — | Proibido | — |
| Bandai Namco | CC BY-NC [Pesquisado] | Não | — | Proibido | — |
| Cascadeur | Gratuito não comercial; Indie pago para exportar [Pesquisado] | — | — | Plano pago | — |
| MediaPipe Pose | **[Licença a confirmar]** (código e modelo) | Não vai para o app | — | — | — |
| DeepMotion | Termos comerciais sob consulta **[Licença a confirmar]** | — | — | — | — |

Créditos de tudo o que for usado entram em Ajustes → Sobre e em `public/licenses/`, como já é feito.

## 6. Comparação das arquiteturas

| Arquitetura | Descrição |
| --- | --- |
| **A. Animação manual por exercício** | Animador cria cada clipe no Blender sobre o modelo próprio |
| **B. Biblioteca de animações adaptadas** | Retarget de animações prontas (Mixamo, CMU, Quaternius) para o modelo |
| **C. Vídeo próprio → captura → limpeza** | Gravar execuções reais, extrair a pose (MediaPipe, DeepMotion), passar para o esqueleto e limpar |
| **D. Animação paramétrica por ficha de movimento** | Cada exercício descrito em texto versionado (poses-chave, ângulos, contatos, fases, fontes); um gerador monta o clipe com cinemática inversa; padrões de movimento (empurrar, puxar, agachar…) são modelos reutilizáveis |
| **E. Vídeo ou sequência pré-renderizada** | Sem 3D no aparelho; cada exercício vira um vídeo/sequência de imagens |
| **Híbrida recomendada** | D como base, A para polir, sequência 2D gerada do mesmo clipe como alternativa simplificada |

| Critério | A | B | C | D | E | Híbrida |
| --- | --- | --- | --- | --- | --- | --- |
| Qualidade visual | Alta (depende do animador) | Média, irregular | Alta naturalidade, ruído | Média; tende a rígido sem polimento | Igual à origem | Média-alta |
| Precisão biomecânica | Alta se a ficha for seguida | **Baixa**: não existem exercícios corretos prontos | Média-alta (execução real), com erros de captura | **Alta e conferível**: ângulos e trajetórias verificados por script | Igual à origem | Alta |
| Escalabilidade | Baixa (horas por clipe) | Alta, mas sem conteúdo de academia | Média | **Alta**: padrões reaproveitados | Média | Alta |
| Desempenho | Bom | Bom | Bom | Bom | Excelente (sem GPU 3D) | Bom + alternativa leve |
| Offline | Sim | Sim | Sim | Sim | Sim | Sim |
| Armazenamento (500) | ~25 a 35 MB [Hipótese] | Idem | Idem | Idem | **~100 a 150 MB** [Hipótese] | ~25 a 35 MB + alternativa sob demanda |
| Licenciamento | Limpo (obra própria) | **Problemático** (Mixamo) ou escasso | Limpo se o vídeo for próprio; ferramentas a confirmar | Limpo | Depende da origem | Limpo |
| Manutenção | Corrigir = reabrir o clipe | Difícil | Difícil (regravar) | **Fácil**: muda um número na ficha e regera | Regerar vídeo | Fácil |
| Complexidade | Alta por exercício | Baixa técnica, mas inútil para o objetivo | Alta (gravação, limpeza) | Alta no início (gerador), baixa por exercício | Média | Alta no início, menor depois |

**Recomendação: arquitetura híbrida.** É a única que junta precisão verificável, escala para centenas de exercícios, licença limpa e manutenção barata. O risco principal é a naturalidade do movimento gerado; o protótipo mede isso comparando o clipe gerado com o polido à mão no mesmo exercício.

## 7. Arquitetura recomendada

### 7.1 Peças

```
Biblioteca (T1)           Fichas de movimento          Ativos 3D
lib:supino-reto-barra ──▶ fichas/supino-reto-barra ──▶ gerador ──▶ clipes/supino-reto-barra.glb
                          (poses, contatos, fases,      │          quadros/supino-reto-barra.webp
                           fontes, validação)           │
                                                        ├─ modelo-base.glb (corpo + esqueleto, 1 arquivo)
                                                        └─ equipamentos/*.glb (barra, banco, halteres, rack, polia)
                                    manifest.json ──▶ visualizador (carregado sob demanda)
```

- **Modelo humano único**: corpo do MPFB2, proporções médias, malha de 10 a 15 mil triângulos, **sem texturas** (material grafite neutro, aparência de manequim anatômico, nem infantil nem caricato). Um esqueleto padrão de ~53 ossos para todos os clipes. Uma segunda versão de corpo pode usar o mesmo esqueleto depois.
- **Regiões musculares no modelo**: grupos de vértices pintados uma vez no corpo base, ligados à taxonomia de músculos da biblioteca. Principal em rosa, secundários em rosa translúcido, como no mapa 2D.
- **Equipamentos**: modelados no projeto com medidas tiradas de especificação publicada (a citar em cada um). Cada um tem pontos de encaixe (pegada da barra, alças, assento). A barra e os halteres se movem junto com as mãos; na polia, o cabo é calculado a cada quadro entre a roldana e a pegada, e as placas sobem conforme a pegada desce.
- **Um clipe por exercício**: só a animação (sem corpo nem equipamento), referenciada pelo id do exercício. Variações (barra, halteres, máquina) têm clipes próprios; um clipe só é compartilhado se o manifest disser explicitamente.

### 7.2 Ficha de movimento (fonte de verdade de cada demonstração)

| Campo | Exemplo |
| --- | --- |
| `exerciseId` | `lib:supino-reto-barra` |
| `equipamentos` | barra olímpica, banco reto |
| `posicaoInicial` | ângulos-chave das articulações e contatos (costas no banco, pés no chão, mãos na barra) |
| `fases` | excêntrica, transição, concêntrica, com duração de demonstração (rotulada como velocidade de demonstração, não prescrição) |
| `restricoes` | mãos presas à barra, pés fixos, quadril no banco |
| `pontosRastreados` | centro da barra, mão direita, cotovelo |
| `indicadores` | trajetória do centro da barra (vista lateral), seta vertical por fase |
| `cameras` | frente, lado, 45° |
| `fontes` | registro da biblioteca + literatura citada |
| `validacao` | em desenvolvimento → tecnicamente revisada → **aprovada para uso** (quem, registro profissional, quando, notas) |

### 7.3 Setas que acompanham o movimento real

Os indicadores são **derivados do clipe** no momento da geração:

1. O gerador amostra os pontos rastreados quadro a quadro e grava a trajetória e os instantes de cada fase.
2. No app, a trajetória aparece como uma linha fina; a seta fica sobre o ponto rastreado, apontada pela velocidade atual dele, e troca de sentido na troca de fase.
3. Rotações (cotovelo na rosca, ombro na elevação lateral) usam um arco em volta da articulação, com amplitude igual à medida no clipe.

Se o clipe mudar, as setas mudam junto; não há seta desenhada à mão.

### 7.4 Associação explícita

`public/demos/manifest.json`, uma entrada por exercício: `exerciseId → { demoId, versão, status, arquivo, tamanho, hash, equipamentos, câmeras, fases, indicadores }`. O registro da biblioteca recebe só a referência `demo: "<demoId>"`. Nada é associado por nome, grupo ou semelhança; exercício sem entrada aprovada não mostra 3D.

### 7.5 No app

- Na tela de detalhes do exercício (T3), a área de mídia mostra o 3D quando houver demonstração aprovada e o aparelho aguentar; senão, ilustração ou mapa de músculos.
- **Controles**: reproduzir/pausar, reiniciar, repetir em loop, velocidade 0,5× e 1×, câmeras prontas (Frente, Lado, 45°) em vez de rotação livre (evita conflito com a rolagem da tela no celular), setas e destaque muscular liga/desliga.
- Texto sempre visível ao lado: músculos, como fazer, erros comuns e cuidados (da biblioteca), mais "Trajetória e amplitude" da ficha.
- **Reduzir movimento**: não começa sozinho; mostra a posição inicial e um botão de reproduzir.
- O visualizador é um componente isolado com tratamento de erro: se falhar, mostra a alternativa e **não afeta o treino** nem os dados.
- Durante o treino (T4), a demonstração abre numa folha a partir do exercício; ao fechar, a GPU é liberada. Nada da demonstração grava no IndexedDB.

## 8. Armazenamento e funcionamento offline

| Item | Tamanho | Como chega |
| --- | --- | --- |
| Visualizador (three.js + carregador + mixer + código do ASCEND) | ~160 KB comprimido; ~650 KB no aparelho [Testado, sem o código do ASCEND] | Na primeira abertura de uma demonstração; depois fica guardado |
| Modelo base | 0,4 a 1 MB [Hipótese: 12 mil triângulos, sem textura, quantizado] | Junto com o visualizador |
| Equipamentos | ≤ 300 KB no total [Hipótese] | Sob demanda |
| Clipe de 2,5 s, 65 ossos | 259 KB original → **41 KB** quantizado → 16 KB comprimido [Testado com o clipe "idle" do Xbot] | Sob demanda, por exercício |
| 500 demonstrações completas | ~25 a 35 MB no aparelho [Hipótese] | "Baixar todas", opcional |
| Quadros 2D da alternativa | ~40 a 80 KB por exercício [Hipótese] | Só em aparelhos que usam a alternativa |

Regras propostas:

- Cache próprio (`ascend-demos-v<n>`), fora do precache do app; atualizar o app não apaga as demonstrações, a não ser que a versão de uma delas mude.
- **Download individual**: ao abrir pela primeira vez, com indicador de progresso.
- **Baixar todas**: em Ajustes → Treino, com o tamanho total antes de começar, progresso, cancelar e retomar. Ao baixar, o app pede armazenamento persistente.
- **Espaço ocupado**: "Demonstrações: 12,4 MB" com o botão "Apagar demonstrações".
- **Falta de espaço**: `QuotaExceededError` interrompe o download, mantém o que já foi salvo e avisa "Sem espaço para mais demonstrações. Libere espaço ou apague algumas." Dados pessoais e app nunca são apagados para abrir espaço.
- **Offline sem a demonstração guardada**: mostra ilustração ou mapa e "A demonstração 3D baixa quando houver internet".
- Integridade: cada arquivo tem hash no manifest; arquivo corrompido é descartado e baixado de novo.

## 9. Requisitos de desempenho

| Requisito | Meta | Situação |
| --- | --- | --- |
| Abrir a demonstração (já guardada) | < 1 s até o primeiro quadro em Android intermediário | [Hipótese] — no teste sem GPU, o modelo carregou em 85 a 170 ms |
| Taxa de quadros | 30 qps estáveis no intermediário; 60 qps quando possível | [Hipótese] — exige teste em aparelho real |
| Triângulos | Corpo ≤ 15 mil; cena ≤ 25 mil | Teste sem GPU: 11 mil ≈ 24 ms por quadro; 49 mil ≈ 65 ms [Testado, só para comparação] |
| Desenhos por quadro | ≤ 10 | Modelos de teste: 2 [Testado] |
| Memória JS | ≤ 30 MB com a demonstração aberta | Teste: 14 a 20 MB [Testado] |
| Bateria e aquecimento | Para de desenhar quando pausado ou oculto; limite de 30 qps em modo econômico | [Hipótese] |
| Contexto WebGL perdido | Recupera sozinho ou cai na alternativa, sem travar a tela | A implementar e testar |
| Treino em andamento | O cronômetro de descanso e a gravação das séries continuam normais com a demonstração aberta | A testar com o relógio controlado do Playwright |

**Alternativa simplificada**: aparelho sem WebGL2, com quadros lentos após o ajuste automático, ou com a opção "Demonstrações 3D: desligadas" usa uma sequência de quadros 2D gerada do **mesmo clipe aprovado**, com as setas já desenhadas, mais o texto. Explica o mesmo movimento, só sem girar a câmera.

## 10. Critérios de precisão biomecânica

Uma animação bonita não é prova de técnica correta. Regras:

1. **Nada sem fonte.** Cada ficha de movimento cita o registro da biblioteca (fontes abertas) e a literatura usada. Onde a literatura admite variações (largura da pegada, inclinação do tronco, profundidade), a ficha escolhe **uma** execução e o texto avisa que é uma das execuções aceitas, citando a fonte.
2. **Verificações automáticas** (o gerador falha se não passar):
   - ângulos de cada articulação dentro das faixas da ficha, em cada fase;
   - mãos presas à barra (distância constante), pés sem deslizar, quadril sem atravessar o banco;
   - simetria entre lados nos exercícios bilaterais;
   - trajetória do ponto rastreado dentro da tolerância descrita na ficha;
   - nenhuma articulação além do limite anatômico definido no esqueleto.
   Isso pega erros de animação, **não** prova que a técnica está certa.
3. **Validação humana obrigatória** por profissional habilitado (no Brasil, profissional de Educação Física com registro no CREF; fisioterapeuta quando envolver cuidados articulares). Ela é indispensável para:
   - alinhamento da coluna e da pelve, posição das escápulas;
   - alinhamento dos joelhos com os pés;
   - amplitude segura e profundidade;
   - trajetória do equipamento e pegada;
   - ritmo das fases e o texto de erros comuns e cuidados.
4. **Fluxo** (decisão de 07/12/2026): **em desenvolvimento** → **tecnicamente revisada** (verificações automáticas e vídeo de comparação lado a lado com a referência) → **aprovada para uso** (profissional de Educação Física com registro profissional), com nome, registro, data e observações gravados na ficha. **Só demonstrações aprovadas aparecem como instrução definitiva no app.** As demais ficam visíveis apenas em modo de desenvolvimento.
5. **Limitação conhecida**: o esqueleto do MPFB2 tem clavículas mas não escápulas independentes; o movimento das escápulas (retração, depressão, rotação para cima) é aproximado pelos ossos da clavícula e do ombro. A validação precisa dizer se isso basta para cada exercício.

## 11. Especificação dos cinco exercícios do protótipo

Os ângulos e limites exatos serão definidos nas fichas de movimento, com fonte; abaixo, o que precisa ser representado e as dificuldades. Onde a variante precisa ser escolhida, isso aparece como decisão.

### 11.1 Supino reto com barra

| Item | Conteúdo |
| --- | --- |
| Posição inicial | Deitado no banco reto, pés no chão, barra acima dos ombros com braços estendidos (começa após tirar do suporte) |
| Articulações | Ombro (adução horizontal na subida, abdução horizontal na descida), cotovelo (extensão/flexão), escápulas estabilizadas; punhos alinhados |
| Fases | Excêntrica: barra desce até o peito; concêntrica: volta à posição inicial |
| Equipamento | Barra olímpica e banco reto (suportes opcionais) |
| Indicadores | Trajetória do centro da barra na vista lateral; seta vertical por fase; destaque em peitoral médio, deltoide anterior e tríceps |
| Câmeras | Lado (trajetória), 45° (pegada e cotovelos) |
| Dificuldades | Contato das costas com o banco sem atravessá-lo; mãos presas à barra; a trajetória da barra **não é uma linha reta** e varia entre pessoas: a literatura descreve diferenças de trajetória entre levantadores experientes e iniciantes (Madsen & McLaughlin, 1984) e alterações com a carga (Król & Gołaś, 2017). A ficha deve escolher e citar uma trajetória |
| Validar | Largura da pegada, ponto de toque no peito, ângulo do cotovelo em relação ao tronco, posição das escápulas |

### 11.2 Agachamento livre

| Item | Conteúdo |
| --- | --- |
| Posição inicial | Em pé, barra apoiada no alto das costas, pés afastados, tronco ereto |
| Articulações | Quadril, joelho e tornozelo (flexão na descida, extensão na subida); inclinação do tronco; coluna neutra; joelhos na direção dos pés |
| Fases | Excêntrica até a profundidade definida; concêntrica até ficar em pé |
| Equipamento | Barra olímpica; suporte de agachamento (opcional na demonstração) |
| Indicadores | Seta vertical na barra; trajetória da barra na vista lateral; linha de alinhamento joelho–pé na vista frontal; destaque em quadríceps, glúteos e adutores |
| Câmeras | Lado, frente, 45° |
| Dificuldades | Pés fixos no chão (sem deslizar); equilíbrio do corpo sobre os pés; a inclinação do tronco muda as exigências no quadril e no joelho (Straub & Powers, 2024); o avanço do joelho além da ponta do pé é tema revisto na literatura (revisão de 2023 no J. Clin. Med.); proporções do corpo mudam a execução |
| Decisão | Variante do protótipo: **barra alta** (aprovada em 07/12/2026), com barra baixa como exercício separado na biblioteca |
| Validar | Profundidade, inclinação do tronco, posição da barra, distância e ângulo dos pés, neutralidade da coluna |

### 11.3 Elevação lateral com halteres

| Item | Conteúdo |
| --- | --- |
| Posição inicial | Em pé, halteres ao lado do corpo, cotovelos levemente flexionados |
| Articulações | Ombro (abdução na subida, adução controlada na descida), escápulas (rotação para cima acompanhando), cotovelo com flexão fixa; tronco estável |
| Fases | Concêntrica: braços sobem até a altura definida; excêntrica: descida controlada |
| Equipamento | Dois halteres |
| Indicadores | Arco de rotação em volta de cada ombro; trajetória de cada halter na vista frontal; destaque em deltoide lateral (secundários: trapézio superior, deltoide anterior) |
| Câmeras | Frente, 45° |
| Dificuldades | Ritmo entre úmero e escápula, aproximado pelo esqueleto; não exagerar o encolhimento dos ombros; a rotação do úmero muda a ativação muscular segundo estudo com fisiculturistas (Coratella et al., 2020), então a ficha precisa fixar e citar a orientação das mãos; plano frontal ou da escápula |
| Validar | Altura final, plano do movimento, orientação das mãos, flexão do cotovelo |

### 11.4 Puxada frontal na polia

| Item | Conteúdo |
| --- | --- |
| Posição inicial | Sentado, coxas presas sob o apoio, braços estendidos acima da cabeça segurando a barra da polia |
| Articulações | Ombro (adução/extensão), escápulas (depressão e rotação para baixo), cotovelo (flexão); tronco levemente inclinado para trás |
| Fases | Concêntrica: barra desce à frente do rosto até a parte alta do peito; excêntrica: volta controlada |
| Equipamento | Estação de puxada: assento, apoio das coxas, roldana alta, cabo, barra longa, pilha de placas |
| Indicadores | Seta vertical na barra; trajetória da barra à frente do rosto (vista lateral); cabo esticado em tempo real; placas subindo enquanto a barra desce; destaque em dorsal (secundários: bíceps, romboides, deltoide posterior) |
| Câmeras | 45° por trás, lado |
| Dificuldades | Cabo e placas animados de forma coerente (relação da roldana depende da máquina: usar 1:1 e informar); geometria das máquinas varia entre fabricantes; a puxada por trás da nuca é desaconselhada em estudo de EMG (Sperandei et al., 2009), então a demonstração é **à frente**; largura e orientação da pegada mudam pouco a ativação do dorsal em estudos (Lusk et al., 2010) |
| Decisão | Pegada do protótipo: **pronada, de largura moderada, à frente do corpo** (decidido em 07/12/2026; a proposta original era "aberta e pronada"). Atrás da nuca nunca é a demonstração padrão |
| Validar | Inclinação do tronco, ponto final da barra, movimento das escápulas |

### 11.5 Rosca direta com barra

| Item | Conteúdo |
| --- | --- |
| Posição inicial | Em pé, barra reta com pegada supinada na largura dos ombros, braços estendidos, cotovelos junto ao tronco |
| Articulações | Cotovelo (flexão na subida, extensão controlada na descida); ombro estável; punho neutro |
| Fases | Concêntrica e excêntrica, sem balanço do tronco |
| Equipamento | Barra reta (barra W é outro exercício) |
| Indicadores | Arco de rotação no cotovelo; trajetória em arco da barra na vista lateral; destaque em bíceps (secundários: braquial, braquiorradial) |
| Câmeras | Lado, frente |
| Dificuldades | É o caso mais simples (uma articulação principal), bom para calibrar o gerador; manter o cotovelo parado é uma restrição explícita |
| Fonte pendente | Nenhum estudo de cinemática específico da rosca direta foi levantado nesta etapa: a ficha dependerá das fontes da biblioteca e de literatura a levantar no protótipo |
| Validar | Amplitude final, posição do cotovelo, largura da pegada |

## 12. Riscos técnicos

| Risco | Efeito | Resposta |
| --- | --- | --- |
| Não existem animações de academia com licença livre | Toda animação é produção própria | Gerador por padrões de movimento; começar por 5 e medir o custo |
| Movimento gerado parecer rígido | Qualidade abaixo de "profissional" | Polimento manual nos clipes; comparação no protótipo antes de escalar |
| Técnica errada apresentada como correta | Risco ao usuário | Fontes obrigatórias, verificações automáticas, validação profissional e só "aprovado" visível |
| Desempenho em Android intermediário desconhecido | Demonstração travando | Orçamentos de malha, ajuste automático, alternativa simplificada; **teste em aparelho real obrigatório** |
| Pacote do visualizador (~160 KB) | Abertura do app mais lenta | Pacote separado, carregado sob demanda; exige divisão de código no build |
| CSP | Texturas e compressão WASM bloqueadas | Modelos sem textura e sem WASM; mudar a CSP só com sua aprovação |
| Limpeza do armazenamento pelo navegador | Demonstrações somem | Armazenamento persistente pedido no download; baixa de novo quando houver internet |
| Mudança no esqueleto | Todos os clipes quebram | Esqueleto congelado e versionado; gerador regera todos a partir das fichas |
| Máquinas variam por fabricante | Demonstração diferente da academia do usuário | Máquina genérica, informada como tal |
| Ferramentas indisponíveis neste ambiente | Blender, gltfpack e gltf-transform não instalam aqui | Liberar rede para pacotes ou fazer a etapa do modelo no seu computador |
| Mixamo usado por engano | Problema de licença | Proibido no gerador: todo arquivo de entrada precisa de licença registrada |
| Movimento contínuo incomodar | Acessibilidade | Respeitar "reduzir movimento"; sem reprodução automática nesse caso |
| Demonstração atrapalhar o treino | Perda de foco ou de dados | Componente isolado, sem gravação no banco, liberado ao fechar; testes com treino em andamento |

## 13. Estimativa de complexidade

Estimativas relativas (**P** pequeno, **M** médio, **G** grande), todas **[Hipótese]**. O protótipo mede o custo real.

| Trabalho | Tamanho | O que pesa |
| --- | --- | --- |
| Corpo base (MPFB2 → GLB, regiões musculares, materiais) | M | Precisa de Blender; pintar regiões musculares à mão |
| Equipamentos (barra, banco, halteres, rack, estação de polia) | M | Medidas com fonte; pontos de encaixe |
| Gerador de clipes por ficha de movimento (cinemática inversa, restrições, exportação glTF, verificações) | **G** | Núcleo da arquitetura; maior risco técnico |
| Indicadores derivados do clipe | M | Amostragem e desenho de setas e arcos |
| Visualizador no app (carregamento sob demanda, controles, câmeras, destaque, erros) | M | Integração com React e com a tela de detalhes |
| Cache, download, espaço ocupado, falta de espaço | M | Service worker e Ajustes |
| Alternativa 2D gerada do clipe | P a M | Render automático no Chrome sem interface (o teste mostrou que funciona) |
| Cada exercício novo depois do gerador pronto | P (padrão existente) a M (padrão novo) | Ficha com fontes + revisão profissional |
| Validação profissional | Externa | Depende de disponibilidade de um profissional |

Escala: com um padrão já pronto (por exemplo "empurrar com barra no banco"), variações como inclinado e declinado reaproveitam quase tudo. Padrões novos (máquinas articuladas, polias, unilaterais) custam mais. Cobrir 500 exercícios é um trabalho contínuo de meses, não uma etapa.

## 14. Plano de implementação em etapas

Cada etapa: plano → sua aprovação → implementação → testes → relatório → PROGRESS → parar. Nenhum commit, merge ou publicação sem autorização.

| Etapa | Objetivo | Entregas | Critério de aceitação | Depende de |
| --- | --- | --- | --- | --- |
| **3D-1 Fundações** | Ativos e gerador fora do app | Corpo base (GLB), esqueleto congelado, 5 equipamentos, gerador de clipes, verificações automáticas, imagens fixas para você avaliar o visual | Corpo e equipamentos aprovados visualmente; gerador produz um clipe da rosca que passa nas verificações | Ferramentas (decisão 3D-D3); T1 (ids) |
| **3D-2 Protótipo dos 5** | Clipes e fichas | 5 fichas com fontes; 5 clipes; vídeos de comparação; um clipe polido à mão para comparar com o gerado | Revisão profissional dos 5 com resultado registrado; nenhuma verificação falhando | 3D-1; profissional (3D-D4) |
| **3D-3 Visualizador no app** | Demonstração na tela de detalhes, ligada por opção | Pacote separado, controles, câmeras, setas, destaque, alternativa 2D, cache e download, espaço ocupado | Funciona offline; reduzir movimento respeitado; treino em andamento intacto; desempenho medido em **aparelho Android real** | 3D-2; T3 (tela de detalhes) |
| **3D-4 Avaliação de escala** | Decidir continuar | Custo real por exercício, qualidade, desempenho, armazenamento | Sua decisão: escalar, ajustar ou parar | 3D-3 |
| **3D-5 Produção em lotes** | Ampliar cobertura | Lotes por padrão de movimento, cada um validado | Só demonstrações aprovadas publicadas | 3D-4 |

Arquivos previstos (nenhum criado agora):

- Ferramentas: `tools/demos/` (`fichas/<id>.json`, `gerador.ts`, `verificacoes.ts`, `alternativa-2d.ts`, `README.md`); fontes dos ativos 3D fora do repositório ou em pasta própria.
- Ativos: `public/demos/manifest.json`, `modelo-base.glb`, `equipamentos/*.glb`, `clipes/<id>.glb`, `quadros/<id>.webp`, `public/licenses/` (créditos novos).
- App: `src/features/training/demo/` (`DemoViewer.tsx`, `viewer3d.ts` em pacote separado, `indicadores.ts`, `cacheDemos.ts`, `capacidade.ts`), ajustes em `src/sw/sw.ts`, `tools/build.ts` (divisão de código), `src/features/settings/TrainingPrefsSection.tsx` (baixar, espaço), registro da biblioteca (`demo`).
- Dependência nova: `three` (MIT), com sua aprovação.
- CSP (`public/_headers`): **sem mudança**, salvo decisão 3D-D7.

### Decisões propostas na etapa 1 (respondidas em 07/12/2026; ver "Decisões aprovadas" no início)

| Id | Pergunta | Proposta |
| --- | --- | --- |
| 3D-D1 | Arquitetura | Híbrida: corpo MPFB2 (CC0) + clipe por exercício gerado da ficha de movimento, polido quando preciso, com alternativa 2D gerada do mesmo clipe |
| 3D-D2 | Motor | three.js puro (MIT), em pacote separado carregado sob demanda; dependência nova `three` |
| 3D-D3 | Ferramentas de produção | Liberar instalação de pacotes neste ambiente (Blender, gltf-transform) **ou** fazer o corpo base no seu computador |
| 3D-D4 | Validação | Quem valida (profissional de Educação Física com CREF) e a regra "só aparece demonstração aprovada" |
| 3D-D5 | Posição no plano do Treino | 3D-1 e 3D-2 depois da T1 (precisam dos ids); 3D-3 depois da T3 (tela de detalhes) |
| 3D-D6 | Cobertura | Começar pelos 5, depois uma lista priorizada; o resto fica com ilustração e mapa até ter demonstração aprovada |
| 3D-D7 | CSP | Manter como está (modelos sem textura e sem compressão WASM) |
| 3D-D8 | Visual do modelo | Manequim anatômico grafite, sem pele nem rosto detalhado, com rosa nos músculos; um corpo no início |
| 3D-D9 | Variantes do protótipo | Agachamento com barra alta; puxada com pegada aberta e pronada, à frente |

## 15. Referências e fontes consultadas

Renderização e formatos

- three.js: https://github.com/mrdoob/three.js (licença MIT no repositório)
- React Three Fiber, guia da v9: https://r3f.docs.pmnd.rs/tutorials/v9-migration-guide
- Babylon.js, discussão de tamanho de pacote: https://forum.babylonjs.com/t/treeshaking-but-bundle-still-over-5mb/44370
- model-viewer: https://www.npmjs.com/package/@google/model-viewer
- glTF 2.0 e extensões: https://github.com/KhronosGroup/glTF
- meshoptimizer / gltfpack: https://github.com/zeux/meshoptimizer/blob/master/gltf/README.md
- glTF-Transform, compressão meshopt: https://gltf-transform.dev/modules/extensions/classes/EXTMeshoptCompression
- VRM, ossos humanoides: https://vrm.dev/en/vrma/
- Web3D Survey, WebGL2: https://web3dsurvey.com/webgl2
- three.js fórum, otimização de personagens: https://discourse.threejs.org/t/tips-for-optimizing-skinned-boned-characters/47326
- PlayCanvas, metas de desenho em celular: https://developer.playcanvas.com/user-manual/optimization/guidelines/

Armazenamento

- web.dev, armazenamento na web: https://web.dev/articles/storage-for-the-web
- web.dev, armazenamento persistente: https://web.dev/articles/persistent-storage
- MDN, cotas e limpeza: https://developer.mozilla.org/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria

Modelos, animações e ferramentas

- MakeHuman/MPFB, licença: https://static.makehumancommunity.org/about/license.html
- MPFB2: https://github.com/makehumancommunity/mpfb2 (arquivo `LICENSE.ASSETS.md`, CC0)
- Quaternius Universal Animation Library: https://quaternius.com/packs/universalanimationlibrary.html
- CMU Motion Capture Database: http://mocap.cs.cmu.edu/
- Mixamo, perguntas frequentes: https://helpx.adobe.com/creative-cloud/faq/mixamo-faq.html
- Mixamo, licenciamento (fórum Adobe): https://community.adobe.com/t5/mixamo-discussions/mixamo-faq-licensing-royalties-ownership-eula-and-tos/td-p/13234775
- Fit3D: https://fit3d.imar.ro/ e licença https://fit3d.imar.ro/legal
- SMPL-X, licença: https://smpl-x.is.tue.mpg.de/modellicense.html
- Bandai Namco Research Motion Dataset: https://github.com/BandaiNamcoResearchInc/Bandai-Namco-Research-Motiondataset
- Ready Player Me, encerramento: https://techcrunch.com/2025/12/19/netflix-acquires-gaming-avatar-maker-ready-player-me/
- Blender, licença: https://docs.blender.org/manual/en/4.3/getting_started/about/license.html
- Cascadeur, planos: https://cascadeur.com/plans
- MediaPipe Pose Landmarker: https://ai.google.dev/mediapipe/solutions/vision/pose_landmarker
- DeepMotion Animate 3D: https://deepmotion.com/animate-3d

Biomecânica

- Madsen & McLaughlin (1984), supino: https://pubmed.ncbi.nlm.nih.gov/6493018/
- Król & Gołaś (2017), carga e estrutura do supino: https://pmc.ncbi.nlm.nih.gov/articles/PMC5400411
- Schoenfeld (2010), cinemática do agachamento: https://pubmed.ncbi.nlm.nih.gov/20182386/
- Straub & Powers (2024), revisão biomecânica do agachamento: https://pubmed.ncbi.nlm.nih.gov/38576836/
- Revisão sobre avanço do joelho no agachamento (J. Clin. Med., 2023): https://www.mdpi.com/2077-0383/12/8/2955
- Sperandei et al. (2009), tipos de puxada: https://pubmed.ncbi.nlm.nih.gov/19855327/
- Lusk et al. (2010), pegada na puxada: https://pubmed.ncbi.nlm.nih.gov/20543740/
- Signorile et al. (2002), posições das mãos na puxada: https://pubmed.ncbi.nlm.nih.gov/12423182/
- Coratella et al. (2020), elevação lateral: https://pmc.ncbi.nlm.nih.gov/articles/PMC7503819

### Registro dos testes desta etapa

Feitos em `/tmp`, fora do projeto, com o Chrome do ambiente e a CSP de produção copiada de `public/_headers`:

1. Clone do three.js (r188dev) e medição: `three.module.js` + `three.core.js` = 2,15 MB sem compressão; visualizador mínimo empacotado com Bun = 642.686 bytes, 160.189 comprimido.
2. Análise dos modelos de exemplo: Xbot 49.112 triângulos e 67 ossos; Soldier 11.376 triângulos e 51 ossos; animações sem compressão ≈ 100 KB por segundo de clipe.
3. Renderização com animação no Chrome sem interface: WebGL2 ativo; carregamento em 85 a 170 ms; quadro mediano 24 a 45 ms (Soldier) e 65 ms (Xbot) com renderização por software.
4. CSP de produção: texturas embutidas no GLB bloqueadas (`connect-src` sem `blob:`) e carregadas ao liberar `blob:`; `WebAssembly.compile` bloqueado.
5. Quantização do clipe "idle" (2,5 s, 65 ossos): 259 KB → 41 KB → 16 KB comprimido.
6. MakeHuman e MPFB2 acessíveis por `git clone`; `LICENSE.ASSETS.md` do MPFB2 = CC0 1.0; rig `game_engine` com 53 ossos.
