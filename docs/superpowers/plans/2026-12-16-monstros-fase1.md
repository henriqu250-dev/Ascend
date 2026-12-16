# Monstros vivos — Fase 1 (base técnica) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deixar pronta a base dos monstros vivos:
- regras guardadas de "o que já foi mostrado";
- um diretor do encontro que dura o dia inteiro;
- atores com os 7 estados;
- botão de pular;
- reduzir movimento;
- nova classificação;
- ferramenta de rig com verificação de identidade.

Tudo sem nenhum quadro novo de animação.

**Architecture:**
- Regras puras em `src/domain/game/encontro.ts`, guardadas na store `meta` (fora do backup, sem versão nova do
  banco).
- Um `EncounterDirector` por dia (registro em módulo, fora da `BattleScene`) com relógio, câmera, efeitos, herói,
  atores e fila de atos (um por vez).
- A `BattleScene` vira só pintora.
- Os efeitos de cada ato continuam os de hoje: montagem por blocos, golpe do herói, faíscas do dano. Os quadros novos
  são da fase 2.

**Tech Stack:** React 19 + TypeScript (Bun, `node --test`), IndexedDB, Playwright; ferramenta em Python 3
(Pillow, NumPy, SciPy).

**Spec:** `docs/monstros-animacao.md` (aprovado em 16/12/2026 às 18:48, com as 5 decisões da seção 15).

## Global Constraints

- Só o ramo `jogo/monstros-vivos`. Nada na `main`, nada no Netlify.
- Não mudar: o cenário (`anim/scenery.ts`, `scene/cenario.manifest.ts`, `public/game/cenario/*`, `tools/arte/*`),
  a arte e os clipes do herói, as outras abas, as imagens oficiais (`public/game/monstros|bosses`), a versão do
  banco e o formato do backup.
- Nenhum quadro novo de animação (isso é a fase 2). Nenhuma dependência nova no app.
- Uma entrada por encontro e por dia; vale depois de fechar e reabrir; o dia vira às 04:00 (`logicalDayKey`); uma
  entrada por vez; tocar pula; "reduzir movimento" não anima e marca tudo como mostrado.
- Cada ato conta como mostrado **quando começa**.
- Classificação:
  - `alimentacao` = slime, cogumelo, flor, morcego-pequeno, chama-azul;
  - `rotina` = esqueleto, fantasma, aranha, morcego (zumbi só com a arte);
  - `treino` = lobo, javali, goblin, diabrete.
- Ordem dos atos numa visita: cobrança → apresentação do chefe → golpes (derrotas) → derrota do chefe → entradas.
- Testes existentes só mudam onde a regra aprovada mudou: os grupos de monstros e o `timeline()`, que é substituído
  pelo diretor.

## Review Focus

1. Gravar no IndexedDB falha (cota, modo privado): o jogo segue animando; no pior caso a entrada repete uma vez.
   Teste na Task 6.
2. Registro da `meta` corrompido ou de outro formato: tratado como vazio, sem quebrar. Teste na Task 3.
3. Tarefa apagada ou feita enquanto a entrada dela está na fila: o ato é descartado, sem monstro fantasma. Teste na
   Task 6.
4. Tela que muda de tamanho no meio da entrada (`BattleScene` recriada): a entrada continua, sem efeito duplicado.
   Teste na Task 6 (recriação) e na Task 8 (e2e).
5. Mais de 3 derrotas de uma vez: 3 golpes um a um, o resto se desfaz junto, como hoje. Teste na Task 6.

---

### Task 1: Nova classificação

**Files:** Modify `src/features/game/sprites/cast.ts`; test `tests/unit/game-pixel.test.ts`.

- [ ] Step 1: Mudar o teste "cada tarefa vira sempre o mesmo monstro" para conferir os grupos exatos acima e
  `new Set(all).size === 13`.
- [ ] Step 2: `node --test tests/unit/game-pixel.test.ts`. Esperado: FALHA nos grupos.
- [ ] Step 3: Atualizar `AREA_MONSTERS` (comentário: aprovados em 16/12/2026, 18:25; zumbi entra com a arte).
- [ ] Step 4: Rodar de novo. Esperado: PASSA.
- [ ] Step 5: Commit "Monstros: nova classificação por força (dieta, rotina, treino)".

### Task 2: Regras puras do encontro

**Files:** Create `src/domain/game/encontro.ts`; test `tests/unit/game-encontro.test.ts`.

**Interfaces (Produces):**

```ts
export const ENCOUNTER_KEY = "game-encounter";
export interface EncounterSeen {
  key: typeof ENCOUNTER_KEY; dayKey: DayKey; entered: string[]; bossIntro: boolean; bossDefeatShown: boolean;
  chargeShown: boolean; statuses: Record<string, TaskStatus>; order: string[];
}
export interface VisitInput {
  dayKey: DayKey;
  tasks: readonly { key: string; status: TaskStatus }[];   // onda de hoje, na ordem
  visible: readonly string[];                               // pendentes com lugar na tela, na ordem
  boss: "lutando" | "derrotado" | null;
  yesterday: { missed: readonly string[]; loss: number } | null;
}
export type Act =
  | { id: "cobranca"; kind: "charge"; keys: string[]; amount: number }
  | { id: "chefe:intro"; kind: "bossIntro" }
  | { id: `golpe:${string}`; kind: "strike"; key: string }
  | { id: "chefe:derrota"; kind: "bossDefeat" }
  | { id: `entrada:${string}`; kind: "entrance"; key: string };
export function emptySeen(dayKey: DayKey): EncounterSeen;
export function isEncounterSeen(v: unknown): v is EncounterSeen;
export function seenForDay(stored: EncounterSeen | null, dayKey: DayKey): EncounterSeen;
export function planVisit(seen: EncounterSeen, input: VisitInput): Act[];
export function markStarted(seen: EncounterSeen, act: Act, input: VisitInput): EncounterSeen;
export function finishAll(seen: EncounterSeen, input: VisitInput): EncounterSeen;
export function observe(seen: EncounterSeen, input: VisitInput): EncounterSeen;
export function mergeSeen(stored: EncounterSeen | null, incoming: EncounterSeen): EncounterSeen;
```

**Regras:**
- **charge**: `!chargeShown && yesterday && yesterday.loss > 0`, com até 3 chaves de `missed`.
- **bossIntro**: `boss === "lutando" && !bossIntro`.
- **strike**: para cada tarefa `feito` com `statuses[k] === "pendente"`, na ordem de `order`.
- **bossDefeat**: `boss === "derrotado" && !bossDefeatShown`.
- **entrance**: para cada chave de `visible` que não está em `entered`.
- **markStarted**:
  - entrance põe a chave em `entered` e `statuses[k] = "pendente"`;
  - strike faz `statuses[k] = "feito"`;
  - os outros ligam a bandeira deles.
- **observe**:
  - chaves já em `entered` que estão `pendente` agora voltam a `"pendente"` (desmarcou e vai poder derrotar de
    novo);
  - `order` = `visible`;
  - tira de `statuses` chaves que não existem mais na onda.
- **finishAll**: aplica `markStarted` a todos os atos de `planVisit` e depois `observe`.
- **mergeSeen**:
  - dia guardado mais novo que o que chega: fica o guardado;
  - mesmo dia: união de `entered`, OU das bandeiras, `statuses` do que chega por cima do guardado, `order` do que
    chega;
  - dia mais velho guardado: fica o que chega.

- [ ] Step 1: Testes que falham (`node --test tests/unit/game-encontro.test.ts`):
  - "primeira visita do dia: cobrança, chefe, entradas na ordem";
  - "entrada já começada não volta; tarefa nova mid-day só traz a dela";
  - "o dia vira às 04:00: seenForDay de outro dia zera tudo";
  - "derrota só de tarefa que já foi vista de pé; nunca vista não derrota";
  - "desmarcar e marcar de novo derrota de novo";
  - "chefe derrotado antes de abrir: só a derrota do chefe";
  - "pular/reduzir movimento: finishAll deixa planVisit vazio";
  - "registro inválido: isEncounterSeen recusa chaves a mais, tipos errados, status desconhecido";
  - "mergeSeen: união no mesmo dia, dia novo vence, dia velho não sobrescreve";
  - "cobrança só com perda > 0, no máximo 3 monstros".
- [ ] Step 2: Rodar. Esperado: FALHA (módulo ausente).
- [ ] Step 3: Implementar. Pura, sem DOM; `isEncounterSeen` no estilo de `record.ts` (chaves exatas).
- [ ] Step 4: Rodar. Esperado: PASSA.
- [ ] Step 5: Commit "Encontro: regras puras do que já foi mostrado".

### Task 3: Guardar no aparelho (store `meta`)

**Files:**
- Create `src/data/repositories/encounterRepository.ts`.
- Modify `src/app/services.ts`, `src/app/boot.ts`, `tests/e2e/harness/harness.ts`.
- Test `tests/e2e/game-data.test.ts`.

**Interfaces:**

```ts
export interface EncounterRepository { load(): Promise<EncounterSeen | null>; save(seen: EncounterSeen): Promise<EncounterSeen> }
export function createEncounterRepository(db: Database): EncounterRepository;  // AppServices.encounter
```

Comportamento:
- `load` devolve `null` para ausente ou inválido.
- `save` faz ler, `mergeSeen` e gravar numa transação `readwrite` de `meta` e devolve o que gravou.
- Recusa (lança `DbError`) registro inválido.

- [ ] Step 1: Teste no navegador "registro do encontro: grava e lê na meta, mescla, inválido vira null, fica fora do
  backup e a versão do banco não muda". Ele confere:
  - ida e volta;
  - dois `save` do mesmo dia unindo `entered`;
  - lixo gravado direto na `meta` → `load()` null;
  - `exportBackup` sem nenhuma contagem de `meta`, nas mesmas stores de antes;
  - `restoreBackup` de um backup não apaga o registro;
  - `db.version` igual à última migração.
- [ ] Step 2: `node --test tests/e2e/game-data.test.ts`. Esperado: FALHA.
- [ ] Step 3: Implementar e ligar nos serviços.
- [ ] Step 4: Rodar. Esperado: PASSA.
- [ ] Step 5: Commit.

### Task 4: Ontem e o registro chegam à tela

**Files:** Modify `src/features/game/load.ts`.

**Produces:** `LoadedGame` ganha `yesterday: DayLedger | null` (de `buildLedger(sources).at(-2)`; o estado continua
`simulate(ledger)`, montando o livro uma vez só) e `seen: EncounterSeen` (de `seenForDay(await
services.encounter.load(), today)`).

- [ ] Step 1: Implementar. Se `services.encounter.load()` lançar, usa `emptySeen(today)`.
- [ ] Step 2: `npm run typecheck` passa.
- [ ] Step 3: Commit.

### Task 5: Ator do monstro com os 7 estados

**Files:**
- Create `src/features/game/anim/monstros/actor.ts` e `src/features/game/anim/monstros/registro.ts`.
- Test `tests/unit/game-monstros-anim.test.ts`.

**Interfaces:**

```ts
export type MonsterState = "hidden" | "spawn" | "entrance" | "idle" | "attack" | "hit" | "defeat";
export const MONSTER_STATES: readonly MonsterState[];
export interface MonsterRig { states: Record<MonsterState, StateDef>; frames: number }   // registro.ts
export function rigFor(sprite: SpriteKey): MonsterRig;   // sem dados da fase 2: stillRig
export function stillRig(): MonsterRig;                  // 1 quadro; entrance 520 ms, hit 120, attack 400, defeat 600, spawn 0
export class MonsterActor {
  constructor(key: string, sprite: SpriteKey, rig: MonsterRig, t: number);
  readonly key: string; readonly sprite: SpriteKey;
  get state(): MonsterState;
  to(state: MonsterState, t: number): boolean;   // false se a transição não é permitida
  update(t: number): AnimEvent[];
  frame(t: number): number;
  visible(): boolean;                            // hidden, spawn e entrance não desenham a pose (a entrada desenha a si mesma)
}
```

- Transições permitidas:
  - `hidden→spawn→entrance→idle`;
  - `hidden→idle` (já apresentado);
  - `idle→attack→idle`;
  - `idle→hit→idle`;
  - `idle|hit|attack→defeat→hidden` (o "fim" leva a `hidden` e o ator some).
- Prioridades no `Animator`: `defeat` 6, `hit` 5, `attack` 4, `entrance` 3, `spawn` 2, `idle` 1, `hidden` 0.

- [ ] Step 1: Testes que falham:
  - "os 7 estados existem para todo monstro";
  - "transições permitidas e recusadas";
  - "entrada termina sozinha em idle";
  - "defeat termina em hidden e não volta";
  - "idle nunca termina (loop)".
- [ ] Step 2: Rodar. Esperado: FALHA.
- [ ] Step 3: Implementar com o `Animator` da Etapa 1, sem mudar `machine.ts`.
- [ ] Step 4: Rodar. Esperado: PASSA.
- [ ] Step 5: Commit.

### Task 6: Diretor do encontro

**Files:** Create `src/features/game/anim/encontro.ts`; test `tests/unit/game-encontro-diretor.test.ts`.

**Interfaces:**

```ts
export interface ActTiming { entrance: number; charge: number; bossIntro: number; bossDefeat: number; strike: StrikeTiming }  // valores de hoje: SUMMON.ms, 1100, 520, 700, STRIKE
export interface ActRunner {                // quem desenha (BattleScene) implementa; teste usa um falso
  start(act: Act, t: number, now: number): DefeatPlan | null;   // strike devolve o plano do herói
  rest(keys: string[], t: number, now: number): void;           // derrotas além da 3ª
}
export class EncounterDirector {
  constructor(dayKey: DayKey, seen: EncounterSeen, persist: (s: EncounterSeen) => Promise<unknown>);
  readonly dayKey: DayKey;
  readonly camera: Camera; readonly fx: FxSystem; readonly hero: Animator;
  clockAt(now: number): number;              // cria o GameClock no primeiro quadro
  sync(input: VisitInput, t: number): void;  // planVisit + fila (sem repetir id já na fila ou começado)
  update(t: number, now: number, runner: ActRunner, motion: boolean): void;
  skip(t: number, now: number, runner: ActRunner): void;
  get presenting(): boolean;
  readonly started: string[];                // ids começados nesta sessão (para os testes e2e)
  actor(key: string): MonsterActor | undefined;
  strikes: DefeatPlan[];
  onPresentingChange: ((p: boolean) => void) | null;
}
export function encounterDirector(dayKey: DayKey, seen: EncounterSeen, persist: ...): EncounterDirector;  // registro: mesmo dia → o mesmo; outro dia → novo
export const encounterStats: { started: string[]; presenting: boolean };  // em globalThis.__ascendEncounter
```

Regras de execução:
- Um ato por vez.
- O próximo começa no fim do anterior; entre golpes, `STRIKE.gap`.
- Golpes: no máximo 3 um a um; o resto vai para `runner.rest` logo depois do 3º impacto.
- Ao começar um ato:
  - revalida contra o último `VisitInput` (entrada de chave que não está mais em `visible` é descartada; golpe de
    chave que não está `feito` é descartado);
  - aplica `markStarted` e chama `persist`, com a falha capturada e registrada uma vez (`console.warn`);
  - liga o ator: entrada `hidden→spawn→entrance`; golpe `idle→hit→defeat` no impacto.
- `motion=false`: no primeiro `update`, `finishAll`, persiste e põe todos os atores em `idle`, sem efeitos.
- `skip`:
  - entradas → `idle`;
  - golpes pendentes → `runner.rest`;
  - cobrança, chefe → marcados;
  - herói volta para casa (strikes vazios);
  - tudo persistido.

- [ ] Step 1: Testes que falham (relógio e runner falsos):
  - "uma entrada por vez, em ordem, cada uma marcada ao começar";
  - "recriar a pintora (chamar update de outro runner) não duplica nada: ids começados uma vez";
  - "sync repetido com o mesmo input não enfileira de novo";
  - "registro: mesmo dia devolve o mesmo diretor; dia novo cria outro, sem atores nem fila do dia anterior";
  - "tarefa apagada ou feita antes da vez: entrada descartada";
  - "4 derrotas: 3 golpes e 1 no resto";
  - "skip marca tudo e deixa presenting falso";
  - "motion falso: nada começa e tudo fica marcado";
  - "persist que rejeita não quebra e não repete o ato".
- [ ] Step 2: Rodar. Esperado: FALHA.
- [ ] Step 3: Implementar.
- [ ] Step 4: Rodar. Esperado: PASSA.
- [ ] Step 5: Commit.

### Task 7: A tela usa o diretor

**Files:**
- Modify `src/features/game/anim/director.ts`, `src/features/game/GameScreen.tsx`, `src/features/game/Game.css`
  (botão de pular).
- Test `tests/unit/game-anim.test.ts`.

Mudanças:
- **`BattleScene`**:
  - recebe o diretor;
  - implementa `ActRunner` com os efeitos de hoje (montagem `FragmentFx` + faíscas na entrada e no chefe; corte,
    congelamento, tremor, faíscas, "+N XP", fragmentos e poeira no golpe; faíscas vermelhas e "-N XP" no herói na
    cobrança; fragmentos do chefe na derrota dele);
  - desenha herói (`director.hero`, `heroAt(director.strikes, …)`), atores visíveis e `director.fx`.
- **Posição das derrotas**: `battleLayout` de um modelo com as chaves de `seen.order` como pendentes (substitui
  `lastSpots`).
- **`GameScreen`**:
  - apaga `spawned`, `hurtShown`, `lastStatus` e `lastSpots`;
  - pega `encounterDirector(today, loaded.seen, s => services.encounter.save(s))`;
  - chama `sync` a cada mudança dos dados;
  - estado `presenting` vindo de `onPresentingChange`;
  - enquanto `presenting`, mostra `<button type="button" class="game-hit game-skip" aria-label="Pular
    apresentação">` cobrindo o palco.
- **`game-anim.test.ts`**: os 2 testes de `timeline()` passam a conferir o mesmo comportamento pelo diretor (ordem,
  3 golpes mais o resto). O teste de `heroAt` fica.

- [ ] Step 1: Ajustar os testes do roteiro para o diretor. Rodar: FALHA enquanto `timeline` ainda existe sem o
  diretor ligado.
- [ ] Step 2: Implementar.
- [ ] Step 3: `npm run typecheck && node --test tests/unit/game-*.test.ts`. Esperado: PASSA.
- [ ] Step 4: `node --test tests/e2e/game.test.ts` (os de hoje continuam passando).
- [ ] Step 5: Commit.

### Task 8: Testes no app real

**Files:** Test `tests/e2e/game.test.ts` (nova seção "Monstros: aparição e lembrança").

Casos (lendo `__ascendEncounter` e o registro em `meta`):
1. A entrada de um monstro novo começa uma vez. Recarregar não traz o botão "Pular apresentação" nem começa
   `entrada:` de novo. A `meta` tem a chave em `entered`.
2. Com 3 monstros novos, o botão "Pular apresentação" aparece. Tocar acaba a apresentação já, e a `meta` tem os 3.
3. Tarefa marcada na aba Rotina e volta ao Jogo: `golpe:<chave>` começa uma vez. Recarregar não repete.
4. App fechado (página fechada), tarefa marcada numa página nova na Rotina, Jogo aberto numa terceira página:
   `golpe:<chave>` começa uma vez. Recarregar não repete.
5. Reduzir movimento com monstro novo: nada começa, e a `meta` fica com a chave em `entered`.
6. Recriar a pintura no meio da entrada (tocar num monstro muda o modelo; mudar o tamanho da janela) não começa a
   entrada de novo.

- [ ] Step 1: Escrever os casos.
- [ ] Step 2: Rodar `node --test tests/e2e/game.test.ts`. Corrigir só o código, nunca o teste para passar.
- [ ] Step 3: Commit.

### Task 9: Ferramenta de rig e verificação de identidade

**Files:**
- Create `tools/animacao/rig.py`, `tools/animacao/verificar.py` e `tools/animacao/testes/test_verificar.py`.
- Modify `package.json` (script `test:arte`).

**Interfaces (Python):**
- `rig.py`:
  - `load_official(key) -> np.ndarray`;
  - `cut(img, poly) -> (part, hole_mask)`;
  - `fill_hole(img, hole) -> img`;
  - `rotsprite(img, angle, pivot, size, at) -> img`;
  - `over(dst, src, ox, oy)`;
  - `pack(frames) -> (atlas, rects)`;
  - `write_character(out_dir, key, frames, face_poly, facial_exceptions, covers)`, que grava as imagens dos
    quadros, `verificacao.json` e as máscaras do que cobre o rosto.
- `verificar.py`:
  - `check_character(dir) -> list[str]` (falhas);
  - `main()` sai com 1 se houver falha.
  - Confere: cores ⊆ sprite oficial; nenhuma semitransparência; rosto idêntico fora das exceções declaradas e das
    máscaras de cobertura; hash do sprite oficial igual ao do `verificacao.json`; `git status` limpo em
    `public/game/monstros` e `public/game/bosses`.

- [ ] Step 1: Testes que falham (`python3 -I -m unittest discover -s tools/animacao/testes -v`). Montam um personagem
  de amostra a partir do slime oficial numa pasta temporária: deslocado, com uma peça girada fora do rosto.
  - "amostra válida passa";
  - "cor nova falha";
  - "pixel do rosto mudado falha";
  - "pixel semitransparente falha";
  - "sprite oficial diferente do registrado falha";
  - "exceção facial declarada passa e fora dela falha";
  - "rotsprite não cria cor".
- [ ] Step 2: Rodar. Esperado: FALHA.
- [ ] Step 3: Implementar.
- [ ] Step 4: Rodar. Esperado: PASSA.
- [ ] Step 5: Commit.

### Task 10: Documentação, testes completos e relatório

- [ ] Step 1: Atualizar `docs/jogo.md`, `docs/animacao.md` e `PROGRESS.md` (fase 1, sem versão nova: a versão sobe
  na fase 5).
- [ ] Step 2: `npm test` completo e `npm run test:arte`; anotar os números.
- [ ] Step 3: Conferir `git diff --stat fase-3/rotina..HEAD`: nada em cenário, herói, outras abas, imagens oficiais,
  `migrations.ts` ou `src/data/backup/`.
- [ ] Step 4: Commit e push só do ramo `jogo/monstros-vivos`.
- [ ] Step 5: Relatório para Henrique e parada (não começar o piloto).
