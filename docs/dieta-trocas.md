# Dieta pronta e trocas de alimento — desenho e plano

Aprovado pelo usuário em 13/12/2026 ("Fez sentido, é exatamente isso que eu quero"). Sem as quantidades dele, valem as
medidas caseiras da tabela marcadas "a conferir".

## O que ele quer e por quê

Colocar no app a dieta dele (6 refeições, texto de 13/12/2026) e, no dia, tocar num alimento para trocá-lo por uma das
opções da própria dieta (ex.: pão francês → 2 fatias de pão integral), com a quantidade certa. Depois, **Feito** marca a
refeição e o check aparece na lista. O app continua sem IA: ele monta a dieta; o app organiza e calcula.

## Decisões

- **Dieta pronta**, como a rotina pronta do Treino: os dados ficam no celular dele, então a dieta entra por um cartão em
  Dietas ("Adicionar às minhas dietas"), que a cria com as 6 refeições e os horários. Não vira ativa sozinha; abre a dieta,
  onde já existe "Usar como dieta ativa".
- **Alimentos** do catálogo TACO/TBCA. Leite em gramas, com 1 ml ≈ 1 g (a mesma regra das medidas da TBCA no app).
- **"A conferir"**: alimentos cuja quantidade ou preparo não veio no texto são marcados (etiqueta no editor da dieta e
  no Dia). A marca sai quando ele salva uma quantidade nova para o alimento no editor da dieta.
- **Trocas por alimento** (`alternatives` no item da dieta). Cada troca tem um ou mais alimentos (ex.: "Vitamina de fruta
  com leite" = leite + banana) e um nome opcional. Quantidade: a do texto quando ele diz (2 fatias, 1 banana); senão a
  **mesma energia** do original, arredondada na medida (meia unidade/fatia) ou a cada 5 g.
- **Opções da refeição inteira** (`options` na refeição): Ceia ("escolha uma opção") e o "iogurte com aveia e fruta" do
  Lanche da manhã. No Dia, "Opção da refeição" troca todos os alimentos de uma vez.
- **No Dia**: tocar no alimento abre "Trocar <alimento>": o original e as trocas, com kcal e macros, e a diferença de
  proteína. A troca vale só para o dia (a dieta não muda); "Voltar ao plano" desfaz. "Mudar quantidade" continua lá.
  Cada item do dia guarda de qual item da dieta veio (`slot`), para poder trocar de novo.
- **Feito**: com a refeição pendente, o botão principal da folha é "Feito" (salva como Consumida); "Salvar refeição" e o
  estado continuam para os outros casos. O check da lista já existe.
- **Editor da dieta**: cada alimento ganha "Trocas (N)": lista, tira e adiciona trocas (a busca já vem com a quantidade
  equivalente, que ele pode mudar). Opções da refeição inteira só aparecem e podem ser removidas (criar opção fica fora).
- **Banco v7** (migração aditiva, também para backups antigos): itens da dieta ganham `review: false` e
  `alternatives: []`; refeições da dieta ganham `options: []`; itens do dia ganham `slot` (o próprio id nas refeições da
  dieta, `null` nas extras).

## Fora do escopo

Fotos do texto (vêm da internet; o app é offline). Tabela de categorias da seção 7 do texto (a regra de equivalência
cobre o uso). Criar opções de refeição inteira no editor. Trocas automáticas sugeridas pelo app.

## Plano

1. **Dados v7**: tipos, migração, validadores, backup (crossCheck olha também trocas e opções), "alimento usado na
   dieta" conta trocas e opções; testes de versão 6 → 7.
2. **Domínio das trocas** (`domain/nutrition/swaps.ts`): quantidade equivalente, escolhas de um item do dia, aplicar
   troca, opção atual e aplicar opção; "Voltar ao plano" mantém o `slot`. Testes de unidade.
3. **Dieta pronta** (`domain/nutrition/dietTemplates.ts`): os dados da dieta e a instalação. Teste: todo alimento e
   medida existe no catálogo; trocas equivalentes calculadas; marcas "a conferir".
4. **Telas**: cartão da dieta pronta, folha da refeição (trocas, opção da refeição, Feito), editor da dieta (Trocas,
   etiqueta "a conferir").
5. **Testes no Chrome**: adicionar a dieta, trocar pão francês no Café da manhã, Feito → check, opção da Ceia, trocas
   no editor, backup com trocas.
6. Todos os testes, prévia, PROGRESS.md e relatório.

## Revisão de foco (casos que os testes precisam cobrir)

- Dieta antiga (sem trocas) continua abrindo, editando e marcando como antes.
- Refeição já salva no dia antes da v7 (sem `slot`): migração dá o `slot` e a troca funciona.
- Alimento próprio usado só numa troca não pode sumir do backup nem ser excluído sem aviso.
- Trocar duas vezes seguidas e voltar ao original deixa a refeição igual ao plano ("Ajustada no dia" some).
- Dieta pronta adicionada duas vezes: a segunda ganha nome de cópia, sem erro.
