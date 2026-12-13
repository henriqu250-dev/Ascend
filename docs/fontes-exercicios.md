# ASCEND — Fontes de exercícios e licenças

Versão 1 — 07/12/2026 (etapa T0 da reformulação do Treino). Registro do que foi pesquisado, das condições de uso de cada fonte e da decisão tomada. Nenhum conteúdo externo entrou no app nesta etapa.

Regra geral: **só entra no ASCEND o que tem licença conhecida e compatível, conferida na fonte original.** Fonte sem licença declarada, com termos que proíbem cópia ou armazenamento, ou que exige permissão por escrito fica como **referência de consulta** (para conferir nomes e classificação), nunca como conteúdo copiado. Ver [`biblioteca-exercicios.md`](biblioteca-exercicios.md) para a arquitetura e [`treino-reformulacao.md`](treino-reformulacao.md) para as etapas.

## 1. Bases abertas analisadas com os dados (clonadas e contadas)

Os repositórios foram clonados somente para leitura, fora do projeto, e analisados com scripts próprios em 07/12/2026.

| Fonte | O que tem | Licença (conferida no repositório) | Decisão |
| --- | --- | --- | --- |
| **Free Exercise DB** (github.com/yuhonas/free-exercise-db) | 873 exercícios em JSON (880 linhas; 584 de força, 123 alongamentos, 61 pliométricos, 38 powerlifting, 35 levantamento olímpico, 21 strongman, 18 cardio). Campos: nome, força (empurrar/puxar/estático), nível, mecânica (composto/isolado), equipamento, músculos primários e secundários, instruções, categoria | Dados: **Unlicense** (domínio público). **Imagens: licença não declarada.** O próprio mantenedor respondeu, na issue #12, que a informação de licença das imagens ainda precisa ser incluída | **Usar os dados** (texto e classificação). **Não usar as imagens** |
| **wger** (github.com/wger-project/wger, arquivos `exercises/fixtures`) | 872 exercícios-base, 2.429 traduções (872 em inglês, 68 em português), músculos, equipamentos, categorias, grupos de variação, autor por registro | Código AGPL 3+. Conteúdo dos exercícios: licença **por registro** — CC BY-SA 4.0 (719 nomes em inglês), CC BY-SA 3.0 (133) e CC0 (20); autor informado em `license_author`. Imagens: licença por imagem, fora dos arquivos clonados | **Usar como fonte secundária**, com autor e licença por registro (exige atribuição e compartilhamento pela mesma licença). Imagens: não nesta reformulação (exigiriam conferência individual) |
| **Everkinetic** (github.com/everkinetic/data) | 289 exercícios com passos, dicas, músculos, equipamento; **ilustrações em SVG**, duas poses por exercício (relaxamento e contração) em 268 deles | **CC BY-SA 4.0** (arquivo LICENSE do repositório) | **Usar** texto e ilustrações, com atribuição; adaptações (cor, recorte) ficam sob CC BY-SA 4.0 |
| **Workout Guide** (github.com/bryllim/workout-guide) | 302 exercícios, cada um com **3 quadros de ilustração** em SVG de um só traço (recolorível) e PNG 512 × 512; tipo de registro (carga e reps, só reps, tempo) | Código MIT. **Ilustrações CC BY-SA 4.0** (LICENSE-ASSETS). 76 quadros são adaptações de desenhos da Everkinetic, com origem registrada no `manifest.json` | **Usar** as ilustrações, com atribuição dupla quando derivadas da Everkinetic. Cada quadro precisa de revisão (ver seção 4) |
| **exercemus/exercises** | 872 exercícios montados a partir do wger e do exercises.json, com apelidos e variações | Código MIT; cada exercício segue a licença da origem (871 sem licença informada no arquivo) | **Só referência** (apelidos e relações de variação); o conteúdo vem das origens |
| **react-native-body-highlighter** (github.com/HichamELBSI/react-native-body-highlighter) | Mapa corporal em SVG (frente e costas, masculino e feminino) com regiões: peito, deltoides, bíceps, tríceps, antebraço, trapézio, parte superior e inferior das costas, abdômen, oblíquos, glúteos, quadríceps, posteriores, adutores, panturrilhas, tibial, pescoço | **MIT** | **Usar** os contornos, redesenhados no estilo do ASCEND, para o mapa de músculos de todos os exercícios |
| **wger — mapas musculares** (`core/static/images/muscles`) | Corpo frente/costas e um destaque por músculo | Origem declarada: Wikimedia Commons ("Muscular system.svg") | Alternativa ao item anterior; licença do arquivo do Commons a conferir antes de qualquer uso |

## 2. Fontes consultadas que não podem ser copiadas

| Fonte | O que diz a condição de uso (conferida em 07/12/2026) | Decisão |
| --- | --- | --- |
| **ExRx.net** | Termos de uso proíbem cópia manual ou automatizada do conteúdo, inclusive para uso pessoal; listas e diretórios são registrados como obra protegida; imagens só com pedido de permissão; links diretos para imagens não são permitidos | **Somente consulta** para conferir nomenclatura e músculos. A organização da biblioteca do ASCEND não reproduz a estrutura dos diretórios do ExRx |
| **MuscleWiki** | Conteúdo protegido; a API (paga, via RapidAPI) proíbe baixar ou guardar vídeos e imagens para uso offline e permite cache curto | **Não usar** (incompatível com o funcionamento offline) |
| **StrengthLog** | App e site comerciais (© Styrkelabet AB), sem licença de reutilização | Somente consulta |
| **ACE Exercise Library** | Termos dão direito de acesso só para uso pessoal; não concedem direitos de cópia | Somente consulta |
| **ExerciseDB / AscendAPI** (1.500 a 11.000 exercícios com GIFs) | Todos os direitos reservados; licença atrelada a assinatura e com proibição de armazenamento | **Não usar** |
| **exercises-dataset (hasaneyldrm)** | 1.324 exercícios; dados declarados MIT; GIFs e imagens de **Gym visual** redistribuídos com permissão própria, que não se estende a terceiros | Mídia: **não usar**. Dados: **só referência cruzada** (a origem dos dados não está documentada e coincide com a ExerciseDB) |
| **RepDB / exercise-dataset** | Dados e ilustrações livres para uso dentro de aplicativos, com atribuição; proíbe redistribuir como conjunto de dados; não trata de uso offline embutido | Não usar sem confirmação por escrito do titular (pendência opcional, seção 6) |
| **WorkoutLabs** | Ilustrações registradas; uso em app exige licença escrita | Não usar |
| **Muscle & Motion** | Uso em plataforma própria exige licença comercial | Não usar |
| **Lyfta** | Referência de experiência pedida por você. Biblioteca e mídia proprietárias | Somente referência de fluxo; nada copiado (nem textos, nem telas, nem ícones) |

Fontes brasileiras de nomenclatura (matérias de portais de academia e saúde) foram consultadas só para confirmar os nomes populares dos aparelhos ("cadeira extensora", "mesa flexora", "cadeira abdutora", "voador" etc.). Nomes de exercícios são termos de uso comum; nenhum texto dessas matérias é reaproveitado.

## 3. O que as licenças exigem do ASCEND

- **Unlicense (Free Exercise DB):** nada exigido. A fonte é creditada mesmo assim.
- **CC BY-SA (wger, Everkinetic, Workout Guide):** crédito ao autor, link para a licença, indicação das alterações e, para o material adaptado (tradução, recoloração), a mesma licença. Isso vale para os **dados e desenhos da biblioteca**, não para o código do app. Na prática: tela de créditos em Ajustes, linha de crédito em cada exercício e arquivo `public/licenses/` com os textos.
- **MIT (mapa corporal):** manter o aviso de copyright e a licença em `public/licenses/`.
- Enquanto o app não for publicado, o uso é pessoal. Se for publicado (deploy autorizado por você), a atribuição já estará pronta.

## 4. Imagens e demonstrações

| Opção | Cobertura | Situação |
| --- | --- | --- |
| Mapa de músculos (desenho próprio a partir do contorno MIT) | Todos os exercícios, gerado da classificação | Viável, sem pendência de licença |
| Ilustrações Workout Guide (3 quadros) | 302 exercícios; quantos casam com a biblioteca só se sabe na curadoria | Viável. Na amostra conferida, a espessura do traço muda entre quadros e a ordem nem sempre é início → fim (ex.: elevação lateral), então cada quadro precisa de revisão |
| Ilustrações Everkinetic (2 poses) | 268 exercícios com as duas poses | Viável; traço preto em fundo branco, precisa ser convertido para o fundo escuro |
| Fotos, GIFs, vídeos | — | Nenhuma fonte com licença compatível e uso offline encontrada |

Peso estimado: os 906 SVGs do Workout Guide somam 9,8 MB compactados. A proposta é otimizar os traços, levar só os quadros aprovados (início e fim) e guardar as ilustrações no aparelho na primeira visualização, com opção de baixar todas para uso offline (detalhes na arquitetura).

## 5. Contagem de exercícios

Método: os nomes de todas as fontes foram normalizados (minúsculas, sem pontuação, sinônimos de implemento como "dumbbell"/"db", plurais) e comparados. A comparação é só pelo nome; por isso o número de nomes distintos é **maior** que o de exercícios realmente distintos (ex.: "Step-ups" e "barbell step-up" não se casam).

| Medida | Quantidade |
| --- | --- |
| Registros lidos nas 5 fontes de dados (Free Exercise DB, wger em inglês, Everkinetic, Workout Guide, exercises-dataset) | 3.667 |
| Nomes distintos após normalização (exercícios únicos **identificados**) | 2.802 |
| Candidatos de força nas fontes **utilizáveis** (Free Exercise DB, wger, Everkinetic/Workout Guide), sem alongamento, cardio, pliometria, olímpicos e strongman | 1.361 |
| Candidatos de força **confirmados por duas ou mais fontes utilizáveis independentes** (validação automática desta etapa) | 233 |
| Idem, contando também a exercises-dataset só como conferência | 436 |
| Concordância do grupo muscular principal entre fontes independentes (184 pares conferidos) | 84% |
| Exercícios com curadoria completa (nome em português, classificação revisada, instruções traduzidas com fonte) | 0 — é o trabalho da T1, como pede a regra desta etapa |

Leitura: há matéria-prima aberta suficiente para 500 exercícios bem catalogados, mas não para publicá-la sem revisão. Um em cada seis exercícios tem músculo principal diferente entre as fontes, o que exige decisão de curadoria registrada. A confirmação por duas fontes indica que o exercício existe com esse nome, não que a ficha técnica está certa.

## 6. Pendências e reprodução

- Repetir a coleta na T1 dentro de `tools/exercises/` (cópia das fontes com a data e o commit de origem, para a geração ser reproduzível sem rede).
- Conferir a licença do arquivo do Wikimedia Commons antes de usar os mapas do wger (só se o mapa MIT não bastar).
- Opcional: pedir à RepDB autorização escrita para uso offline embutido (ampliaria a cobertura de ilustrações). Sem resposta, nada muda no plano.

## 7. O que entrou no app na T1 (07/12/2026)

- **Free Exercise DB** — commit `1932bd84` (06/12/2026), Unlicense. 342 exercícios. Copiado sem o campo de imagens (licença das imagens não declarada). Texto da licença em `tools/exercises/sources/LICENSE-free-exercise-db.txt` e `public/licenses/Unlicense-free-exercise-db.txt`.
- **wger** — commit `1aab3577` (04/12/2026), só registros em inglês com licença **CC BY-SA 4.0** conferida no próprio registro. 18 exercícios na T1 e mais 1 em 08/12/2026 (2874, Saiyan Project), cada um com o autor de `license_author`:

| Registro | Nome no wger | Autor |
| --- | --- | --- |
| 1923 | Side plank right | sem nome no registro (crédito: colaboradores do wger) |
| 2161 | Side Lying Hip Abduction | wakanda90 |
| 2199 | Dumbbell Single-leg Hip Thrust | carlos3c |
| 2465 | Dumbbell Frog Press | JohnPreston |
| 2520 | Bird Dog | Settebello |
| 2576 | Sliding Lateral Lunge | RiccaBaro |
| 2578 | Copenhagen Adduction Exercise | RiccaBaro |
| 2588 | rubber band glute kickback | Tierrasverdes |
| 2590 | Dumbbell Hip Thrust | Tierrasverdes |
| 2770 | Dumbbell Romanian Deadlift | AlucardEvil40 |
| 2849 | Glute Kickback (Machine) | barry |
| 2865 | Single-Leg Deadlift with Dumbbell | Tierrasverdes |
| 2874 | Machine Side Lateral Raises | Tierrasverdes (entrou com o Saiyan Project, 08/12/2026) |
| 2887 | Cable pull through | manuher89 |
| 2910 | Suitcase Carry | aboksz |
| 2957 | Clamshell | teus_ergaster |
| 2977 | Banded Clamshell | Croak6728 |
| 3032 | Supine Hip Abduction | teus_ergaster |
| 3062 | Quadruped Hip Abduction | treder |

- **Atribuição e adaptação (CC BY-SA 4.0, decisão T-D7):** cada exercício mostra a fonte, o autor quando há, a licença, o link para o registro e o aviso "Tradução para o português, divisão em seções e classificação feitas para o ASCEND, sob CC BY-SA 4.0". Ajustes → Sobre lista as duas fontes, as licenças e os autores. Texto da licença em `public/licenses/CC-BY-SA-4.0.txt` (cópia do arquivo de licença do repositório da Everkinetic, que traz o texto integral da CC BY-SA 4.0).
- **Não usados na T1:** Everkinetic e Workout Guide (texto e ilustrações ficam para a T3), exercemus (só referência), mapas do wger.
- A coleta foi feita com `tools/exercises/snapshot.ts` a partir de clones locais; a geração não usa rede.
