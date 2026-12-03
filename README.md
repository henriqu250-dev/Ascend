# ASCEND

Sistema pessoal de evolução: alimentação, registro de treino, rotina e uma jornada de RPG original (Valcinza). PWA mobile-first, offline, com dados guardados só no aparelho.

O estado do projeto, as decisões e os resultados dos testes estão em [PROGRESS.md](PROGRESS.md).

## Requisitos

- Node 22.18 ou mais recente (executa TypeScript nativamente nos testes)
- Bun 1.2 ou mais recente (build)
- Google Chrome ou Chromium para os testes E2E (`ASCEND_CHROME` aponta o executável; padrão `/usr/bin/google-chrome`)

## Comandos

```sh
npm install                # ou, no ambiente sem rede: sh tools/link-deps.sh
npm run typecheck          # TypeScript estrito (app, service worker, testes)
npm run test:unit          # testes unitários (node:test)
npm run build              # build de produção em dist/
npm run test:e2e           # testes no Chrome (Playwright)
npm test                   # tudo acima, em sequência
npm run serve              # serve dist/ em http://127.0.0.1:4173 (com os cabeçalhos de produção)
node tools/screenshots-alimentacao.ts   # capturas da Alimentação em docs/capturas/alimentacao-v2
node tools/catalog/build.ts             # regera o catálogo TACO/TBCA a partir das fontes conferidas
```

## Fontes nutricionais

O catálogo de alimentos vem da TACO (NEPA/UNICAMP) e da TBCA (USP/FoRC), com a fonte em cada alimento e em cada medida caseira. Método de conferência e lista completa em [docs/fontes-nutricionais.md](docs/fontes-nutricionais.md).

## Publicação

Site estático, sem servidor nem serviço pago. Configuração pronta para a Netlify (`netlify.toml` e `public/_headers`, que também serve à Cloudflare Pages). Passo a passo, atualizações, rollback, backup e problemas comuns em [docs/PUBLICACAO.md](docs/PUBLICACAO.md).

## Estrutura

- `src/domain`: regras puras (sem React nem IndexedDB)
- `src/data`: IndexedDB, migrações, repositórios, backup
- `src/ui`: design system
- `src/app`: inicialização, rotas, PWA
- `src/features`: telas
- `tests/unit` e `tests/e2e`: testes
- `tools`: build, servidor, ícones, fontes, capturas

## Licenças de terceiros

Fontes Cardo e Fira Sans (SIL Open Font License 1.1, textos em `public/licenses/`), ícones Lucide (ISC) via react-icons.
