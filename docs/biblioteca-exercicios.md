# ASCEND — Arquitetura da biblioteca de exercícios

Versão 2 — 07/12/2026. A versão 1 (etapa T0) era a proposta; esta descreve o que a **T1 implementou**, e marca com **Pendente** o que ficou para as próximas etapas. Fontes e licenças: [`fontes-exercicios.md`](fontes-exercicios.md). Etapas: [`treino-reformulacao.md`](treino-reformulacao.md). Números da geração atual: [`tools/exercises/RELATORIO.md`](../tools/exercises/RELATORIO.md).

**Situação na T1:** 360 exercícios (342 do Free Exercise DB, 18 do wger). **Versão 2 da biblioteca (08/12/2026): 361**, com a elevação lateral na máquina (wger 2874), que o Saiyan Project usa; o resto não mudou, 3.220 frases de origem traduzidas ou conscientemente não exibidas, todas as regiões no mínimo combinado menos **adutores (3 de 4)**, por falta de conteúdo licenciado (seção 13).

## 1. Princípios

1. **A pessoa escolhe, o app classifica.** Ao escolher "Supino reto com barra", tudo o que é técnico (músculos, equipamento, padrão de movimento, forma de registro) já vem preenchido.
2. **Nada inventado.** Todo dado técnico tem origem numa fonte de licença compatível. A curadoria escolhe, traduz, resolve conflitos entre fontes e registra a decisão; não cria biomecânica. Seção vazia na fonte = seção que não aparece.
3. **Offline de verdade.** A biblioteca é gerada no desenvolvimento e vai dentro do app. Nenhuma chamada externa em uso.
4. **Dados da pessoa intocados.** A biblioteca não mora no IndexedDB. Fichas, sessões e backups guardam só o identificador do exercício.
5. **Um exercício, um registro.** Sinônimos viram outros nomes; registros separados só para variações reais de implemento ou execução.

## 2. Onde a biblioteca mora

| Parte | Conteúdo | Entrega (implementada) | Tamanho medido (360 exercícios) |
| --- | --- | --- | --- |
| Índice | id, nomes, outros nomes, nome internacional, nome original, classificação, forma de registro, créditos | `src/data/exercises/libraryIndex.ts`, gerado, dentro do bundle, em formato compacto (seção 3.1) | 104,7 KB no arquivo-fonte (limite: 150 KB); o JS principal passou de 136,2 para 153,8 KB com gzip |
| Detalhes | Instruções por seção, texto original, fontes | `public/library/exercicios-v2.json` (era `-v1` até 08/12/2026), no pré-cache do service worker; lido na primeira vez que uma ajuda é aberta e guardado na memória da sessão | 664 KB, 115 KB com gzip |
| Ilustrações | Quadros de início e fim | **Pendente** (fora da T1) | — |
| Mapa de músculos | Corpo frente e costas | **Pendente** (fora da T1) | — |

O índice no bundle mantém o que já funcionava: a busca é síncrona e o backup confere os ids sem esperar nada. Os detalhes ficam fora para o app abrir rápido.

## 3. Modelo do registro

O tipo `LibraryExercise` (só no código; nada é gravado no aparelho) e o tipo `LibraryDetail` (arquivo de detalhes):

| Campo | Exemplo | Origem |
| --- | --- | --- |
| `id` | `lib:supino-reto-barra` | Curadoria; imutável para sempre (o gerador confere contra `tools/exercises/ids-publicados.json`) |
| `name` | Supino reto com barra | Nomenclatura brasileira de academia |
| `nameEn` | Barbell Bench Press | Curadoria ou nome da fonte |
| `altNames` | Supino reto, Supino com barra, Bench press | Curadoria (nomes populares) |
| `sourceName` | Barbell Bench Press - Medium Grip | Fonte, sem alteração |
| `group` / `secondary` | `peito` / `ombros`, `triceps` | Derivados dos músculos (os 14 grupos atuais, mantidos) |
| `muscles.primary` / `.secondary` | peitoral médio / deltoide anterior, tríceps | Fonte pelas regras de `rules.ts`; correção da curadoria sempre com motivo |
| `equipment` / `accessories` | `barra` / `banco` | Fonte + regras; correção com motivo |
| `category` | força, calistenia ou funcional | Regra |
| `mechanic` | composto ou isolado | Fonte (Free Exercise DB) ou regra |
| `pattern` | empurrar na horizontal | Regra (tabela 4.4); correção com motivo |
| `execution` | bilateral, unilateral ou alternado | Nome da fonte; curadoria quando o texto diz outra coisa |
| `measure` | carga e repetições, só repetições ou tempo | Regra |
| `loadMode` | total, por unidade, adicional, assistência | Regra (equipamento e execução); só muda o rótulo do campo de carga |
| `level` | iniciante, intermediário ou avançado | Fonte, quando houver (mostrado como "segundo a fonte") |
| `family` | `supino-reto` | Curadoria (liga as variações) |
| `credits` | Free Exercise DB (Unlicense); wger, autor (CC BY-SA 4.0) | Gerador |
| `media` | — | Vazio na T1 |
| `retired` / `replacedBy` | `false` / `null` | Para retirar ou unir registros sem quebrar o histórico |
| `LibraryDetail.help` | início, movimento, finalização, dicas, cuidados, erros comuns, original | Fonte, traduzido frase a frase; cada frase aponta o índice da frase original |
| `LibraryDetail.sources` | nome, endereço, licença, autor, registro | Gerador |

### 3.1 Formato compacto do índice

Cada exercício vira uma linha de 18 posições (`IndexRow`, em `src/data/exercises/indexCodec.ts`): slug, nome, nome internacional ("" quando igual ao da fonte), outros nomes, nome da fonte, equipamento, registro, músculos principais, secundários, acessórios, categoria, mecânica, padrão, execução, modo de carga, nível, família e código do crédito. O grupo, os grupos secundários, o prefixo `lib:` e o texto do crédito são derivados na leitura. O gerador codifica, decodifica e confere que a volta reproduz o registro exatamente; se não reproduzir, a geração falha.

## 4. Taxonomia (implementada)

### 4.1 Grupos (mantidos)

Os 14 grupos atuais continuam sendo o filtro principal e o que fica gravado nas sessões e nos exercícios próprios: peito, costas, ombros, trapézio, bíceps, tríceps, antebraços, abdômen, lombar, quadríceps, posteriores, glúteos, panturrilhas e adutores/abdutores.

### 4.2 Músculos detalhados (28, só na biblioteca)

| Grupo | Músculos |
| --- | --- |
| Peito | peitoral superior, peitoral médio, peitoral inferior |
| Costas | dorsal, romboides, trapézio médio e inferior |
| Trapézio | trapézio superior |
| Lombar | eretores da espinha |
| Ombros | deltoide anterior, deltoide lateral, deltoide posterior, manguito rotador |
| Bíceps | bíceps, braquial |
| Antebraços | braquiorradial, flexores do punho, extensores do punho |
| Tríceps | tríceps |
| Abdômen | reto abdominal, oblíquos, transverso do abdômen |
| Quadríceps, posteriores, glúteos | quadríceps, isquiotibiais, glúteo máximo |
| Adutores/abdutores | glúteo médio e mínimo, adutores |
| Panturrilhas | gastrocnêmio, sóleo |

**Mudança em relação à proposta:** serrátil anterior, flexores do quadril e tibial anterior ficaram fora. Nenhuma das fontes usadas os classifica (o Free Exercise DB não tem esses músculos) e a curadoria não acrescenta músculos que a fonte não cita. Voltam se uma fonte licenciada os trouxer.

**Como a fonte vira músculo detalhado** (`fineMuscles` em `rules.ts`): peito pela inclinação (inclinado → superior; declinado e mergulho → inferior; flexões → médio); ombros pelo padrão (abdução → lateral; abdução horizontal → posterior; rotação → manguito; puxadas e remadas como secundário → posterior); "middle back" → romboides e trapézio médio; roscas martelo, inversa e Zottman → braquial e braquiorradial como principais e bíceps como secundário; antebraço secundário em roscas → braquiorradial; abdômen pelo padrão (flexão lateral e rotação → oblíquos; estabilização → transverso e reto); panturrilha sentado → sóleo.

### 4.3 Equipamentos (ampliados, sem migração — decisão T-D3)

Valores: `barra`, `halteres`, `polia`, `maquina`, `peso-corporal`, `kettlebell`, `elastico`, `barra-w`, `bola-suica`, `medicine-ball` (já existiam) e os novos `barra-t` (barra T ou landmine), `smith`, `maquina-articulada`, `barra-fixa`, `paralelas`, `banco`, `anilha`, `suspensao`, `outro`. Os novos foram **acrescentados** aos aceitos nas validações; exercícios próprios e backups antigos continuam válidos.

### 4.4 Padrões de movimento (29)

empurrar na horizontal, empurrar na vertical, puxar na horizontal, puxar na vertical, agachamento, dobradiça de quadril, avanço, extensão de quadril, flexão de joelho, extensão de joelho, adução de ombro (crucifixo), abdução de ombro (elevação lateral), **abdução horizontal de ombro** (crucifixo inverso, face pull — novo em relação à proposta), flexão de ombro (elevação frontal), extensão de ombro (pullover), elevação das escápulas (encolhimento), rotação de ombro, flexão de cotovelo, extensão de cotovelo, punho, flexão plantar, adução de quadril, abdução de quadril, flexão de tronco, flexão lateral, rotação de tronco, estabilização (antiextensão e antirrotação), carregamento, corpo inteiro.

As regras ficam em `PATTERN_RULES` (`rules.ts`), em ordem, com palavras inteiras. O gerador falha se um exercício ficar sem padrão.

## 5. Classificação automática

- **Exercício da biblioteca:** a ficha grava só `lib:<id>` e a configuração (séries, repetições, descanso). Músculos, equipamento e forma de registro vêm do registro. **Implementado.**
- **Exercício próprio:** nome igual a um nome ou outro nome da biblioteca (sem diferença de acento e maiúsculas) é recusado ("Já existe um exercício com esse nome."). **Implementado** (a regra já existia; agora alcança a biblioteca).
- "Basear em um exercício da biblioteca" e a sugestão "Já existe: …" ao digitar: **Pendente** (T2/T3).
- **Sessão:** continua copiando nome, grupo, equipamento e forma de registro no início do treino.

## 6. Duplicatas e variações

1. **Mesmo movimento, nomes diferentes → um registro**, com os outros nomes em `altNames` ("Puxada frente", "Puxada alta", "Pulldown").
2. **Implemento diferente → registros diferentes** quando muda a execução ou a forma de registrar.
3. **Variação de ângulo, pegada ou posição → registro próprio** só quando a fonte trata como exercício diferente.
4. **Lado (esquerdo/direito) nunca vira registro.**
5. O gerador **falha** se dois registros tiverem o mesmo nome ou outro nome normalizado (sem acento e sem maiúsculas), ou se dois registros usarem o mesmo registro de fonte. Quando duas fontes descrevem o mesmo exercício, entra uma só (por exemplo, o búlgaro do wger ficou fora porque o do Free Exercise DB já estava).

## 7. Identificadores, versões e atualizações

- Versão da biblioteca: `LIBRARY_VERSION = 2` (1 na T1; 2 com a elevação lateral na máquina), que dá nome ao arquivo de detalhes (`exercicios-v2.json`). Sobe sempre que o conteúdo publicado muda, para o app nunca misturar índice e detalhes de versões diferentes. O arquivo é conferido na leitura: versão diferente ou formato inválido é recusado e a ajuda mostra "Não foi possível abrir as instruções", com "Tentar de novo".
- **Ids nunca mudam nem são reaproveitados.** `ids-publicados.json` guarda todos os ids já gerados; o gerador falha se algum sumir.
- **Retirar** e **unir duplicatas**: estrutura pronta (`retired`, `replacedBy`), sem uso na T1.
- **Backup**: continua guardando ids e conferindo cada id contra a biblioteca (código do backup não foi alterado). Backups da 0.4 restauram normalmente (teste). Mostrar a versão da biblioteca em Ajustes e a mensagem "Atualize o app para restaurar este backup": **Pendente**.

## 8. Biblioteca e exercícios próprios juntos

- Ids `lib:` e `own:` continuam separados; a lista e a busca juntam os dois; os seus aparecem com "Seu exercício".
- Favoritos, recentes e última configuração continuam em `exercisePrefs`, para os dois.
- Exclusão de exercício próprio segue a regra atual.

## 9. Ilustrações e mapa de músculos

**Pendente.** A proposta da versão 1 continua valendo. As demonstrações 3D seguem o documento [`demonstracoes-3d-viabilidade.md`](demonstracoes-3d-viabilidade.md), com protótipo autorizado só depois da avaliação da T1.

## 10. Busca (implementada)

- Palavras pesquisáveis, sem acento: nome, outros nomes, nome internacional e nome original. Cada palavra digitada precisa ser o começo de alguma delas, em qualquer ordem.
- Ordem (`SEARCH_RANK` em `src/domain/training/library.ts`), em faixas que não se sobrepõem: nome igual ao digitado (1000) > nome que começa pelo digitado (500) > todas as palavras no nome (300); somam-se, sem mudar de faixa, outro nome igual (150), que começa pelo digitado (120) ou com todas as palavras (100); depois favoritos (40), recentes (20), número de usos e ordem alfabética.
- Filtros: grupo e equipamento, combináveis (os mesmos de antes).
- Busca por grupo, músculo e equipamento como palavras, filtro por músculo detalhado e o teste de desempenho com 2.000 itens: **Pendente**. Medido em Node num computador de desenvolvimento (não num celular): montar o catálogo com os 360 itens leva cerca de 11 ms e cada busca, cerca de 0,14 ms.

## 11. Texto de ajuda (implementado)

- Tradução frase a frase, com a frase original guardada e o índice de origem em cada frase traduzida.
- Seções: posição inicial, movimento, finalização, dicas, cuidados, erros comuns. A seção de cada frase sai de marcadores da fonte ("This will be your starting position", "Tip:", "Caution:", "Repeat…") e a curadoria corrige com `sec` quando a regra erra.
- **Frases não exibidas:** `"-"` para referências a algo que não existe no app (seções de livro, vídeos, links). Uma orientação da fonte que contraria o entendimento técnico atual também não é exibida, mas sempre com motivo (`ocultas`) listado no relatório; o original continua visível em "Ver texto original". Na T1, isso foi usado para a regra "o joelho não pode passar da ponta do pé" (agachamentos, avanços, extensora) e para a respiração invertida de duas variações de stiff. A decisão final fica para a revisão técnica.
- A ajuda mostra a fonte, o nome original, a licença, o aviso de adaptação ("Tradução para o português, divisão em seções e classificação feitas para o ASCEND, sob CC BY-SA 4.0") e um link para o registro na fonte. Ajustes → Sobre lista as fontes, a licença e os autores do wger.
- Aviso de segurança fixo em toda ajuda (já existia).

## 12. Gerador (`tools/exercises/`)

| Arquivo | Papel |
| --- | --- |
| `snapshot.ts` | Copia as fontes para `sources/` a partir de clones locais: Free Exercise DB inteiro (sem as imagens, de licença não declarada) e só os registros escolhidos do wger, com licença conferida (CC BY-SA 4.0) e autor |
| `sources/` | Cópias usadas, com commit e data de origem, e o texto da Unlicense |
| `curadoria/*.ts` | Decisões por lote (peito, costas, ombros, trapézio e lombar, bíceps, tríceps, antebraços, quadríceps, posteriores e glúteos, quadril e panturrilhas, abdômen, funcional): id, fonte, nome, outros nomes, família, correções com motivo, tradução e seções |
| `rules.ts` | Divisão em frases, seções automáticas, padrão, equipamento, acessórios, execução, registro, carga, mecânica, categoria, nível e músculos detalhados |
| `build.ts` | Gera índice, detalhes, `ids-publicados.json` e `RELATORIO.md`. **Falha** se faltar fonte, padrão ou equipamento; se a tradução não tiver o mesmo número de frases da fonte; se houver frase vazia ou sem pontuação; nome ou outro nome repetido; registro de fonte repetido; correção sem motivo; id publicado que sumiu; índice acima de 150 KB; codificação do índice que não volta igual; ou região abaixo do mínimo sem exceção registrada |
| `build.ts --mostrar <ids>` | Mostra as frases numeradas da fonte, com a seção e a classificação automáticas, para a curadoria |

Uso: `bun tools/exercises/snapshot.ts <clone do free-exercise-db> <clone do wger>` (só quando as fontes mudarem) e `bun tools/exercises/build.ts`.

## 13. Metas de cobertura

"Mínimo" é o combinado para aceitar a T1; "Meta" é o alvo (~500, na T3). Contagem pelo músculo principal (ou pelo padrão, onde indicado).

| Região | Mínimo | Meta | T1 entregue |
| --- | --- | --- | --- |
| Peitoral superior | 9 | 15 | 9 |
| Peitoral médio (supinos, flexões) | 10 | 18 | 16 |
| Peitoral inferior | 5 | 8 | 6 |
| Adução de peito (crucifixos, crossover, voador) | 8 | 14 | 11 |
| Dorsal (puxadas, barra fixa, pullover) | 15 | 25 | 17 |
| Remadas (romboides, trapézio médio) | 18 | 30 | 19 |
| Trapézio superior | 6 | 10 | 11 |
| Lombar e eretores | 6 | 10 | 8 |
| Deltoide anterior (desenvolvimentos, frontais) | 12 | 20 | 27 |
| Deltoide lateral | 8 | 14 | 9 |
| Deltoide posterior | 7 | 12 | 12 |
| Manguito rotador | 3 | 5 | 5 |
| Bíceps | 18 | 28 | 24 |
| Braquial e braquiorradial | 6 | 10 | 11 |
| Tríceps | 20 | 32 | 29 |
| Antebraços | 8 | 14 | 10 |
| Quadríceps | 30 | 48 | 42 |
| Posteriores de coxa | 14 | 24 | 21 |
| Glúteos | 20 | 32 | 21 |
| Adutores | 4 | 8 | **3 (exceção registrada)** |
| Abdutores | 4 | 8 | 7 |
| Panturrilhas | 8 | 14 | 10 |
| Reto abdominal | 12 | 20 | 18 |
| Oblíquos | 7 | 12 | 13 |
| Transverso e estabilização | 7 | 12 | 9 |
| Corpo inteiro, carregamentos e funcionais | 10 | 20 | 13 |
| **Total** | **300** | **~500** | **360** |

**Exceção — adutores:** as fontes licenciadas só têm três exercícios de força distintos para adutores (cadeira adutora, adução na polia e Copenhagen); os demais registros são alongamentos, liberação miofascial ou repetições desses três (o "Band Hip Adductions" do Free Exercise DB, apesar do nome, descreve uma abdução). Nenhum exercício foi inventado. A exceção está escrita no gerador (`COVERAGE_EXCEPTIONS`) e aparece no relatório; a decisão fica com você: nova fonte na T3 ou mínimo revisto.

Itens brasileiros obrigatórios da proposta, todos presentes: supinos reto, inclinado e declinado (barra, halteres, máquina, Smith, articulado), crucifixo, crossover, voador, puxada frente, remada baixa, remada cavalinho, remada unilateral (serrote), levantamento terra, stiff, agachamento livre, hack, leg press, cadeira extensora, mesa e cadeira flexoras, cadeiras adutora e abdutora, elevação pélvica, glúteo na polia e na máquina, afundo (avanço), búlgaro, panturrilha em pé e sentado, desenvolvimento, elevações lateral e frontal, crucifixo inverso, face pull, encolhimento, roscas (direta, alternada, martelo, Scott, concentrada, na polia), tríceps na polia (barra e corda), testa, francês, coice, mergulho, abdominais (supra, infra, oblíquo, na polia, roda), prancha e prancha lateral.
