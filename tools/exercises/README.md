# Gerador da biblioteca de exercícios

Gera a biblioteca do Treino a partir de cópias locais das fontes e das decisões da curadoria. Arquitetura completa: [`docs/biblioteca-exercicios.md`](../../docs/biblioteca-exercicios.md). Licenças: [`docs/fontes-exercicios.md`](../../docs/fontes-exercicios.md).

## Comandos

```sh
# Só quando as fontes mudarem: copia o Free Exercise DB (sem imagens) e os registros escolhidos do wger.
bun tools/exercises/snapshot.ts <clone do free-exercise-db> <clone do wger>

# Gera o índice, os detalhes, a lista de ids publicados e o relatório. Falha com a lista de problemas.
bun tools/exercises/build.ts

# Durante a curadoria: gera sem exigir os mínimos de cobertura.
bun tools/exercises/build.ts --sem-metas

# Mostra as frases numeradas de registros da fonte, com seção e classificação automáticas.
bun tools/exercises/build.ts --mostrar Barbell_Squat,Leg_Press,wger:2887
```

## Saídas (não edite à mão)

| Arquivo | Conteúdo |
| --- | --- |
| `src/data/exercises/libraryIndex.ts` | Índice compacto que vai no app (limite: 150 KB) |
| `public/library/exercicios-v<versão>.json` | Instruções e fontes, pré-cacheadas e lidas sob demanda |
| `tools/exercises/ids-publicados.json` | Todos os ids já publicados; um id que some faz a geração falhar |
| `tools/exercises/RELATORIO.md` | Cobertura por região, equipamentos, padrões, correções com motivo, classificação dos registros do wger e frases não exibidas |

## Como curar um exercício

Cada lote em `curadoria/` é uma lista de chamadas `x(id, fonte, nome, extras, tradução)`:

- `id`: slug permanente (minúsculas, números e hífens). Nunca muda depois de publicado.
- `fonte`: `fedb:<id>` (Free Exercise DB) ou `wger:<registro>`. Registros novos do wger entram em `WGER_RECORDS` (`snapshot.ts`) e só com licença CC BY-SA 4.0.
- `nome`: nome usado nas academias brasileiras; `aliases`: outros nomes populares; `en`: nome internacional quando o da fonte é estranho.
- Classificação: sai da fonte pelas regras de `rules.ts`. Corrigir músculos, padrão ou equipamento exige `why` com o motivo tirado do texto da fonte. Registros do wger sempre declaram padrão, equipamento e músculos.
- `pt`: uma tradução por frase da fonte, na mesma ordem, sem acrescentar conteúdo. `"-"` não exibe a frase (referência a seção, vídeo ou link que não existe no app). Para não exibir uma orientação por motivo técnico, use `"-"` e registre o motivo em `ocultas`.
- `sec`: corrige a seção automática de uma frase (`i` início, `m` movimento, `f` finalização, `d` dica, `c` cuidado, `e` erro comum).

Mínimos de cobertura: `REGIONS` em `build.ts`. Uma região só pode ficar abaixo do mínimo com motivo em `COVERAGE_EXCEPTIONS` (aparece no relatório); hoje, adutores.
