# Publicação e manutenção do ASCEND

O ASCEND é um site estático: a pasta `dist/` gerada pelo build é tudo o que vai para o ar. Não há servidor, banco remoto, conta de usuário nem serviço pago. Os dados ficam no IndexedDB do navegador de quem usa, no próprio aparelho.

> Pelo acordo do projeto, nenhuma publicação em produção acontece sem autorização explícita do dono. Este guia descreve como publicar quando ela for dada.

## 1. Antes de qualquer publicação

1. `npm test` passa inteiro (tipos, testes unitários, build e testes no Chrome).
2. A versão em `package.json` foi atualizada se houve mudança visível.
3. `PROGRESS.md` registra o que entra nesta versão.
4. Você tem um backup recente dos seus dados (Ajustes → Exportar backup), guardado fora do navegador.
5. Confira o build que vai subir: `dist/build-info.json` mostra o ID do build e a lista de arquivos. O mesmo ID aparece no app em Ajustes → Sobre.

O que o build coloca em `dist/`:

| Arquivo | Para que serve |
| --- | --- |
| `index.html` | Página única do app (rotas por `#`). |
| `assets/*` | JS e CSS com hash no nome. |
| `sw.js` | Service worker: uso offline e atualização. |
| `manifest.webmanifest`, `icons/`, `favicon.ico` | Instalação como app. |
| `fonts/`, `licenses/` | Fontes locais e suas licenças. |
| `_headers` | Cabeçalhos HTTP de produção (lido pela Netlify ou Cloudflare Pages, não é servido). |
| `build-info.json` | ID do build, data e arquivos, para manutenção. |

## 2. Netlify (recomendado)

O plano gratuito atende: site estático, HTTPS automático e endereço `*.netlify.app`. HTTPS é obrigatório para o service worker e para instalar o app.

### Opção A: publicar a pasta já testada (recomendada)

Publica exatamente o `dist/` que passou nos testes.

```sh
npm test                               # gera e testa dist/
npm install -g netlify-cli             # uma vez, só no seu computador
netlify login                          # abre o navegador para entrar na sua conta
netlify sites:create --name ascend-<algo-seu>   # uma vez; o nome vira o endereço
netlify deploy --dir=dist              # versão de rascunho, com endereço próprio para conferir
netlify deploy --dir=dist --prod       # depois de conferir: vira a versão oficial
```

O rascunho tem outro endereço e, por isso, outro armazenamento: use-o só para conferir, sem registrar dados reais nele.

### Opção B: arrastar e soltar

Em app.netlify.com, na página do site (ou em "Netlify Drop" para um site novo), arraste a pasta `dist/` inteira. O arquivo `_headers` vai junto e os cabeçalhos valem do mesmo jeito.

### Opção C: build pela Netlify a partir do repositório

Conectar o repositório privado do GitHub faz a Netlify gerar o build a cada envio, usando o `netlify.toml`:

- comando `npm run build`, pasta `dist`;
- Node 22 e Bun 1.4.4 (`NODE_VERSION`, `BUN_VERSION`);
- `NPM_FLAGS=--omit=dev`: instala só React e ícones; as ferramentas de teste não são necessárias no build.

Cuidados:

- Os testes **não** rodam na Netlify (precisam do Chrome). Rode `npm test` antes de enviar para o branch de produção.
- Gere e envie um `package-lock.json` (`npm install` no seu computador) para que a instalação lá seja sempre igual à testada.
- Defina `main` como branch de produção. Branches de desenvolvimento podem virar "deploy previews", que têm endereço próprio e, portanto, dados separados.

## 3. Cabeçalhos e segurança

`public/_headers` vira `dist/_headers`:

- **Content-Security-Policy**: só recursos do próprio site; nenhum script, fonte ou conexão externa. Igual à política no `index.html`, mais `frame-ancestors 'none'` (o app não pode ser embutido em outro site).
- **X-Frame-Options**, **X-Content-Type-Options**, **Referrer-Policy**, **Permissions-Policy**, **Cross-Origin-Opener-Policy**.
- **Cache**: `index.html`, `sw.js` e o manifest sempre revalidam (é por eles que uma versão nova chega); `assets/*` ficam em cache por um ano (o nome muda a cada conteúdo); fontes, uma semana.

`tests/unit/deploy.test.ts` confere essas regras e o `netlify.toml`. O servidor local (`npm run serve` e os testes no Chrome) aplica o mesmo `_headers`, então os testes rodam com os cabeçalhos de produção.

## 4. Instalar no Android

1. Abra o endereço do site no Chrome.
2. Menu (⋮) → "Instalar app" (ou "Adicionar à tela inicial" → "Instalar").
3. O ASCEND abre em tela cheia, com ícone próprio, e funciona sem internet depois da primeira abertura.

## 5. Como as atualizações chegam

1. Ao abrir o app, ao voltar para ele e a cada hora, o navegador confere se `sw.js` mudou.
2. Se mudou, a versão nova é baixada inteira em segundo plano e fica em espera.
3. O app mostra "Nova versão disponível" com o botão **Atualizar**. Nada troca sem esse toque, então ninguém perde o que estava digitando.
4. Ao atualizar, o app recarrega na versão nova e o cache da anterior é apagado.

Se a versão nova muda a estrutura dos dados, a migração roda sozinha na abertura, numa transação: ou conclui inteira ou nada muda. Com outra aba aberta na versão antiga, o app mostra "Atualização em espera" até ela ser fechada.

## 6. Voltar para uma versão anterior (rollback)

Na Netlify: Deploys → escolha um deploy anterior → "Publish deploy". A troca é imediata e os aparelhos recebem pelo fluxo de atualização normal.

Atenção: se a versão mais nova já migrou os dados (o número do esquema subiu), uma versão anterior não consegue abri-los e mostra "Versão do app desatualizada". Isso protege os dados de serem lidos por um código que não os entende. Nesses casos, em vez de voltar, publique uma correção. O número do esquema de cada versão está no `PROGRESS.md` (0.2.0: esquema 3; 0.3.0: esquema 4).

## 7. Dados, backup e mudança de endereço

- Os dados pertencem ao **endereço** do site. Outro endereço (rascunho, deploy preview, domínio próprio, outra hospedagem) começa vazio.
- Para mudar de endereço: no endereço antigo, Ajustes → Exportar backup; no novo, Ajustes → Importar backup.
- "Limpar dados do site" no navegador, ou desinstalar o app em alguns aparelhos, apaga tudo. O app pede armazenamento persistente e mostra o estado em Ajustes, mas o backup é a única garantia.
- O backup é um arquivo JSON com verificação de integridade. A importação confere tudo antes de gravar e substitui os dados numa única transação.

## 8. Alternativas gratuitas

- **Cloudflare Pages**: entende o mesmo `_headers`. Use upload direto da pasta `dist/` ou conecte o repositório com o comando `npm run build`, pasta de saída `dist` e as variáveis `NODE_VERSION=22` e `BUN_VERSION=1.4.4`.
- **GitHub Pages**: funciona (os caminhos do app são relativos), mas não aceita cabeçalhos próprios: vale só a política de segurança do `index.html`, sem o bloqueio de molduras e sem o controle de cache. Prefira as duas opções acima.

## 9. Manutenção

| Tarefa | Como |
| --- | --- |
| Rodar tudo | `npm test` |
| Ver o app localmente | `npm run build && npm run serve` → http://127.0.0.1:4173 |
| Regerar ícones | `npm run icons` |
| Atualizar fontes | `npm run fonts` |
| Capturas de tela | `node tools/screenshots.ts` |
| Atualizar dependências | Mude a versão exata em `package.json`, `npm install`, `npm test`. Sem faixas (`^`, `~`): cada atualização é deliberada. |
| Mudar a estrutura dos dados | Nova migração em `src/data/db/migrations.ts` (nunca editar uma existente), conversão de backups antigos em `upgradeBackupData` e testes de migração em `tests/e2e/data.test.ts`. |

## 10. Problemas comuns

| Sintoma | Causa provável | O que fazer |
| --- | --- | --- |
| A versão nova não aparece | O aviso de atualização ainda não chegou | Feche e reabra o app; o aviso aparece em seguida. Confira o build em Ajustes → Sobre. |
| "Atualização em espera" | Outra aba ou janela do ASCEND aberta na versão antiga | Feche as outras abas e recarregue. |
| "Versão do app desatualizada" | Um build antigo abriu dados já migrados | Publique a versão mais nova (veja a seção 6). |
| "Esta tela encontrou um erro" | Falha ao desenhar uma tela | "Tentar de novo"; se repetir, recarregue. "Detalhes técnicos" mostra a mensagem e o build para investigar. |
| Dados sumiram | Endereço diferente ou dados do site apagados | Volte ao endereço antigo ou importe o último backup. |
| O Chrome não oferece instalar | Site sem HTTPS ou aberto por endereço de rascunho | Use o endereço oficial com HTTPS. |
