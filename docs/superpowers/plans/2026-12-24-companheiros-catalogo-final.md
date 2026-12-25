# Catálogo final dos companheiros e filtro do Equipamento

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** dar preço e raridade aos seis companheiros que faltavam e tirar os cinco descontinuados da lista do Equipamento, menos para quem já tem um deles.

**Architecture:** só dados em `precos.ts` e uma regra pura em `itens.ts`, usada pela tela do Equipamento. Compra, extrato, inventário e registro não mudam.

**Tech Stack:** TypeScript, React 19, node:test, Playwright. Nenhuma dependência nova.

**Spec:** pedido de Henrique de 24/12/2026, 21:59 (resumido em `docs/rpg-economia.md`).

## Global Constraints

- Pinguim Incomum 18; Tartaruga Rara 30; Gato Comum 3; Raposa Comum 3; Lobo Incomum 15; Dragão Épica 56. Nenhum outro preço muda.
- Descontinuados: `patinho`, `capivara`, `caramelo`, `biscoito`, `panda` (`UNDRAWN` em `itens.ts`).
- Não mexer em recompensas, moedas, XP, níveis, atributos, assets, banco ou compras antigas.
- Um commit local, só depois da suíte completa e da revisão. Sem merge, push ou deploy.

## Review Focus

- Dragão comprado por 10 antes da mudança: extrato e saldo continuam com 10.
- Patinho em uso: aparece na lista, sai de uso e volta.
- Dono de um descontinuado que o deixa descansando: continua dono e continua vendo-o.
- Registro novo lido pela versão publicada (`8058994`).
- Tela estreita com letra grande: etiqueta nova não corta nem cobre a arte.

---

### Task 1: preços e raridades

**Files:** `src/domain/game/precos.ts`; testes `tests/unit/loja-economia.test.ts`, `loja.test.ts`, `game-shop.test.ts`, `tests/e2e/loja.test.ts`, `game.test.ts`.

- [ ] Teste: os seis com o par exato (raridade, preço); 54 à venda; compra com o valor exato, com uma moeda a menos e repetida; uma linha no extrato; moedas ganhas iguais antes e depois da compra; Dragão antigo a 10.
- [ ] Rodar e ver falhar por `null` no lugar da raridade e do preço.
- [ ] Acrescentar os valores em `PRICES` e `ITEM_RARITY`.
- [ ] Rodar e ver passar.

### Task 2: lista do Equipamento

**Files:** `src/domain/game/itens.ts`, `src/features/game/loja/SlotSheet.tsx`; mesmos testes.

**Interfaces:** `export const inRack = (item: Item, r: GameRecord): boolean` — tem desenho ou já é do herói.

- [ ] Teste de unidade: jogador novo vê 14 companheiros e nenhum dos cinco; dono do Patinho e do Caramelo vê 16; nenhum dos cinco se compra, nem de novo.
- [ ] Teste no navegador: o mesmo pela tela, com troca do Patinho para o Caramelo, para a Raposa, e de volta, e depois de recarregar sem internet.
- [ ] Ver falhar, filtrar `ITEMS` por `inRack` em `SlotSheet.tsx`, ver passar.

### Task 3: verificação e registro

- [ ] Telas antes e depois em 320 (letra normal e grande), 360, 390, 430, 820 e 1366 px.
- [ ] Suíte completa numa cópia limpa da árvore de trabalho; revisão independente do diff; artes por hash.
- [ ] `docs/rpg-economia.md`, `docs/rpg-equipamentos.md`, `docs/rpg-polimento.md`, `PROGRESS.md`; commit local.
