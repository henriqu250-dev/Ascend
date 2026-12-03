# Fontes nutricionais do ASCEND

O catálogo de alimentos que vem com o app usa só tabelas brasileiras públicas. Nenhum valor foi estimado, inventado ou copiado de sites de terceiros. Cada alimento mostra a sua fonte, e cada medida caseira mostra de onde vem o peso.

Valores por 100 g de parte comestível. São estimativas de tabela: a variedade, a preparação e a marca mudam os números.

## 1. Tabelas usadas

| Tabela | Edição | Itens no app | Como aparece no app |
| --- | --- | --- | --- |
| **TACO** — Tabela Brasileira de Composição de Alimentos, NEPA/UNICAMP | 4ª ed. revisada e ampliada, 2011 | 590 de 597 | "TACO 4ª ed. (NEPA/UNICAMP), alimento nº N" |
| **TBCA** — Tabela Brasileira de Composição de Alimentos, USP/FoRC | consulta de 02/12/2026 | 7 alimentos e as medidas caseiras | "TBCA (USP/FoRC), código BRC…" |

A TACO permite a reprodução total ou parcial, desde que citada a fonte. Ela é a base do catálogo: cobre grãos, carnes bovinas, de frango e suínas, pescados, ovos, pães, leite e derivados, frutas, verduras, massas, cereais, leguminosas, óleos, doces e preparações. A TBCA entra onde a TACO não tem valores (leite UHT, por exemplo) e para as medidas caseiras.

## 2. Como os números da TACO entraram no app

1. **Duas transcrições independentes da planilha oficial da TACO** (valores sem arredondamento):
   - Fonte A: `brolesi/taco`, arquivo `data/processed/taco/taco_composicao.csv`;
   - Fonte B: `lucasnvieira/SQLtaco`, arquivo `dados/taco.csv`, gerado de `taco_4a_edicao.xlsx`.

   As cópias usadas estão em `tools/catalog/raw/`, com a origem no cabeçalho de cada arquivo.
2. **Conferência número a número.** Energia, proteína, lipídeos e carboidrato de cada um dos 597 itens precisam coincidir nas duas fontes, com tolerância de 0,006 (diferença de arredondamento). Se um número não bater ou um nome divergir, o catálogo não é gerado.
3. **Conferência com a publicação impressa.** Linhas da Tabela 1 do PDF oficial foram comparadas com o catálogo, e o teste `tests/unit/nutrition-catalog.test.ts` fixa esses valores: arroz tipo 1 cozido (3), pão francês (53), banana prata (182), peito de frango grelhado (410), mozarela (463), ovo cozido (488) e feijão carioca cozido (561).
4. **Mesma precisão da publicação:** energia inteira; proteínas, carboidratos e gorduras com uma casa decimal.
5. **Convenções da TACO respeitadas:**
   - "Tr" (traço) e "NA" (não aplicável, por exemplo a proteína de um óleo) entram como 0;
   - o carboidrato é o total, com fibras, como na tabela.

**Itens da TACO fora do catálogo:**

| Nº | Alimento | Motivo |
| --- | --- | --- |
| 450 | Iogurte, sabor abacaxi | Sem valores na planilha (análise sendo reavaliada pela TACO). |
| 457 | Leite de vaca desnatado UHT | Sem valores na planilha. Substituído pelo equivalente da TBCA. |
| 458 | Leite de vaca integral | Sem valores na planilha. Substituído pelo equivalente da TBCA. |
| 516 e 517 | Sal dietético e sal grosso | Sem valores de energia ou macronutrientes. |
| 519 | Tempero a base de sal | Ausente da fonte A, por isso não pôde ser conferido entre as duas transcrições. |
| 591 | Coco verde, cru | Sem valores na planilha. |

## 3. Alimentos da TBCA

Os valores foram consultados na página de cada alimento em tbca.net.br, no endereço `https://tbca.net.br/base-dados-en/int_food_composition.php?cod_produto=<código>`. Cada registro passa por uma checagem: umidade + proteína + lipídeos + carboidrato + cinzas = 100 g ± 0,5 g.

| Código | Alimento | kcal | Proteína | Gorduras | Carboidrato |
| --- | --- | --- | --- | --- | --- |
| BRC0044G | Leite de vaca integral UHT | 65 | 2,35 | 3,04 | 7,16 |
| BRC0046G | Leite de vaca semidesnatado UHT | 55 | 3,23 | 1,81 | 6,51 |
| BRC0070G | Leite de vaca desnatado UHT | 39 | 2,98 | 0,36 | 5,95 |
| BRC0116A | Macarrão de trigo refinado, cozido, sem óleo, sem sal | 101 | 3,73 | 0,48 | 21,0 |
| BRC0229A | Macarrão de trigo integral, cozido, sem sal | 123 | 4,9 | 0,56 | 26,4 |
| BRC0003A | Pão de forma de trigo refinado, tradicional | 256 | 10,1 | 2,49 | 49,6 |
| BRC0906B | Tapioca, sem manteiga, sem recheio | 289 | 0,36 | 0 | 71,9 |

## 4. Medidas caseiras

Todas vêm da TBCA, da página do alimento equivalente, e cada uma guarda o código da fonte e o rótulo original.

- O peso de uma colher ou concha de arroz cozido é o mesmo para o arroz da TACO e o da TBCA. Por isso a medida é ligada ao alimento da TACO correspondente, e o app mostra a fonte, por exemplo "Medida da TBCA BRC0018A — Arroz polido, cozido, s/ óleo, s/ sal".
- A TBCA usa um rótulo genérico, "Pedaço/Unidade/Fatia (M)". No app ele vira "unidade média" ou "fatia média", e a nota guarda o rótulo original.
- Volumes em mL foram convertidos como 1 mL ≈ 1 g, e isso aparece na nota da medida.
- Conferidas de novo nas páginas da TBCA em 02/12/2026: pão francês (50 g), banana prata (40 g), feijão carioca cozido (concha cheia 140 g, concha rasa 80 g, colher de servir 35 g, colher de sopa 17 g) e arroz cozido (colher de servir 55 g, colher de sopa 20 g, escumadeira 85 g).

| Alimento no app | Medidas | Fonte TBCA |
| --- | --- | --- |
| Pão, trigo, francês | unidade média 50 g | BRC0002A |
| Pão de forma tradicional (TBCA) | fatia média 25 g | BRC0003A |
| Pão, trigo, forma, integral | fatia média 25 g | BRC0155A |
| Ovo de galinha inteiro: cozido, cru, frito | unidade média 50 g | BRC0010J, BRC0011J, BRC0015J |
| Banana prata, crua | unidade média 40 g | BRC0011C |
| Banana nanica, crua | unidade média 50 g | BRC0007C |
| Laranja pêra, crua | unidade média 140 g | BRC0020C |
| Maçã Fuji com casca, crua | unidade média 130 g | BRC0064C |
| Mamão papaia, cru | unidade média (polpa) 310 g | BRC0044C |
| Arroz tipo 1 e tipo 2, cozidos | colher de servir 55 g, colher de sopa 20 g, escumadeira 85 g | BRC0018A |
| Feijão carioca, cozido | concha cheia 140 g, concha rasa 80 g, colher de servir 35 g, colher de sopa 17 g | BRC0001T |
| Macarrão refinado, cozido (TBCA) | colheres, escumadeiras e pratos (25 a 280 g) | BRC0116A |
| Aveia em flocos | colheres de sopa, sobremesa e chá (1,7 a 15 g) | BRC0026A |
| Azeite de oliva extra virgem | colheres rasas (1 a 8 g) | BRC0002D |
| Açúcar refinado | colheres, xícara de chá 170 g, copos americanos 160 e 219 g | BRC0007K |
| Queijo mozarela | fatia média 20 g | BRC0059G |
| Queijo minas frescal | fatia média 30 g | BRC0052G |
| Requeijão cremoso | colher de sopa cheia 30 g, rasa 15 g | BRC0066G |
| Manteiga com e sem sal | colheres de sopa, sobremesa e chá (4 a 32 g) | BRC0004D |
| Batata-doce cozida | colher de sopa cheia 42 g, rasa 30 g | BRC0042B |
| Tapioca simples (TBCA) | unidade média 60 g | BRC0906B |
| Leite UHT integral, semidesnatado e desnatado (TBCA) | copo americano duplo 240 g, pequeno 165 g | BRC0044G |

Para os outros alimentos, a quantidade é informada em gramas. Também é possível criar medidas pessoais ("minha concha = 120 g"), que ficam marcadas como suas, sem fonte.

## 5. Alimentos que você cadastra

- Os valores são os que você informar, por exemplo os do rótulo, por porção de referência (100 g por padrão, ou ml ou unidade).
- Só as calorias são obrigatórias. Proteína, carboidrato ou gordura não informados ficam marcados como "não informado", e os totais que incluem esse alimento aparecem como mínimo ("≥ 65,2 g"), com aviso de quantos alimentos não informam o dado.

## 6. Como regerar ou ampliar o catálogo

```sh
node tools/catalog/build.ts        # regera src/data/catalog/catalogData.ts e falha se as fontes não baterem
node --test tests/unit/nutrition-catalog.test.ts
```

| Para | Onde |
| --- | --- |
| Acrescentar um alimento da TBCA | `tools/catalog/tbca.json`, com código, valores por 100 g, umidade e cinzas para a conferência e endereço |
| Acrescentar uma medida | `tools/catalog/medidas.json`, com o código TBCA de origem |
| Acrescentar um apelido de busca ("arroz branco") | `tools/catalog/apelidos.json` |

Os ids do catálogo (`taco:<nº>`, `tbca:<código>`) são estáveis: dietas e registros guardam esses ids. Os registros do dia guardam também uma cópia dos valores, e por isso uma revisão do catálogo não muda o histórico.
