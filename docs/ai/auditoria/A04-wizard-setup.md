# Micro-Auditoria `A04` — Wizard Passo 01 (`setup`: OPT, Elenco, Clubes, Faixas OVR, Pré-Alocações & Pool)

- **Status:** `validado`
- **Trilha:** T2 — Wizard de Criação & Deploy
- **Data da auditoria:** 2026-12-21
- **Regime:** Somente leitura de código (zero alterações em código de produção ou migrações)
- **Resumo de achados:** **16 achados** (`4 CRÍTICA` · `5 ALTA` · `5 MÉDIA` · `2 BAIXA`)
### Especificação de Domínio — Alocação e Sincronização Dinâmica de Clubes × Divisões (Passo 01 ↔ Passo 02)

#### 1. Fonte Única da Verdade e Invariantes Globais
- **Fonte única:** cada divisão possui uma lista ordenada explícita de clubes (`clubIds: string[]`), sendo `clubsCount` sempre derivado de `clubIds.length`. Essa lista é a única fonte consumida pelos Passos 02, 03 (`by_division`), 05 e pelo payload de Deploy.
- **Conservação de clubes (zero órfãos, zero duplicatas):** a união disjunta de todos os `clubIds` das divisões deve ser sempre exatamente igual ao conjunto de `N` clubes selecionados no Passo 01 (`∑ clubsCount_i === N`, com `2 <= N <= 140`).
- **Limites por divisão:** toda divisão deve respeitar `MIN_CLUBS = 2` e `MAX_CLUBS = 32`.
- **Limites de quantidade de divisões (`D`):**
  - Mínimo obrigatório por capacidade: `D_min = ceil(N / 32)` (ex.: com `N = 100`, `D_min = 4`; com `N = 140`, `D_min = 5`).
  - Máximo permitido: `D_max = min(5, floor(N / 2))`.
  - Invariante: `D_min <= D <= D_max`.
- **Limites editáveis para o tamanho de uma divisão `i` (quando `D >= 2`):**
  - Mínimo editável: `minEditable(i) = max(2, N - (D - 1) * 32)`
  - Máximo editável: `maxEditable(i) = min(32, N - (D - 1) * 2)`
  - Em **liga única (`D === 1`)**, `clubsCount` é espelhado diretamente de `N` (somente leitura no Passo 02; alterações ocorrem no Passo 01).

---

#### 2. Inicialização Automática (Passo 01 → Passo 02)
Enquanto o Passo 02 ainda não tiver sido customizado manualmente:
- Quantidade inicial de divisões: `D = min(5, ceil(N / 20))`.
- Distribuição dos `N` clubes (na ordem vinda do Passo 01) de forma equilibrada entre as `D` divisões, alocando eventual resto (`+1`) de cima para baixo (da 1ª divisão para baixo):
  - Até `100` clubes: mantém divisões de até `20` clubes (ex.: `16` → `16`; `24` → `12/12`; `100` → `20/20/20/20/20`).
  - Acima de `100` clubes (até `140`): fixa em `5` divisões absorvendo o excedente equilibradamente (ex.: `101` → `21/20/20/20/20`; `140` → `28/28/28/28/28`, sempre dentro do teto de `32`).

---

#### 3. Rebalanceamento Automático ao Alterar `clubsCount` (Modelo de Fila Contínua)
A pirâmide é tratada como uma **fila ordenada única de clubes** (`flat = [...div_0.clubIds, ..., ...div_{D-1}.clubIds]`) fatiada pelos tamanhos de cada divisão.

Quando o usuário altera o número de vagas da divisão `i` de `oldCount` para `newCount` (respeitando `minEditable(i) .. maxEditable(i)`), com `delta = newCount - oldCount`:

1. **Absorção do `-delta` preservando divisões intermediárias:**
   - A ordem de prioridade das divisões que absorvem o `-delta` é:
     `[D - 1, D - 2, ..., i + 1, i - 1, ..., 0]`
   - Ou seja:
     - **Editando uma divisão acima da última (`i < D - 1`):** as divisões intermediárias mantêm seus tamanhos intactos e a diferença é absorvida primeiro pela **última divisão (`D - 1`)**. Se a última atingir o piso (`2`) ou teto (`32`), o saldo restante sobe de baixo para cima (`D - 2`, ..., `i + 1`); se todas abaixo atingirem o limite, o saldo restante é absorvido de baixo para cima pelas divisões acima de `i` (`i - 1`, ..., `0`).
     - **Editando a última divisão (`i === D - 1`):** como não há divisão abaixo, o ajuste é absorvido de baixo para cima a partir da divisão imediatamente acima (`D - 2`, ..., `0`).
2. **Re-fatiamento determinístico da fila (`flat`):**
   - Com o novo vetor de tamanhos `[c_0, c_1, ..., c_{D-1}]` validado (`∑ c_k === N`, todos em `2..32`), a lista `flat` é re-fatiada sequencialmente conforme esses novos tamanhos.
3. **Efeito prático garantido (exemplos com 3 divisões `20 / 20 / 20`):**
   - **Aumentar Série A (`20 → 24`):** os 4 primeiros da B sobem para o fim da A, e os 4 primeiros da C sobem para o fim da B → resultado: **`24 / 20 / 16`**.
   - **Diminuir Série A (`20 → 16`):** os 4 últimos da A descem para o topo da B, e os 4 últimos da B descem para o topo da C → resultado: **`16 / 20 / 24`**.
   - **Aumentar Série C (`20 → 24`):** os 4 últimos da B descem para o topo da C → resultado: **`20 / 16 / 24`**.
   - **Caso de limite (`20 / 20 / 2`, aumentar Série B `20 → 24`):** C já está no piso (`2`), então absorve de A → os 4 últimos da A descem para o topo da B → resultado: **`16 / 24 / 2`**.

---

#### 4. Demais Operações no Passo 02
- **Mover clube manualmente (`src → dst`):** operação pontual sem cascata. Remove o clube de `src.clubIds` e insere em `dst.clubIds`, atualizando apenas `src.clubsCount (-1)` e `dst.clubsCount (+1)`. Ação bloqueada se `src.clubsCount === 2` ou `dst.clubsCount === 32`.
- **Sortear clubes entre divisões:** embaralha a fila global `flat` e re-fatia preservando exatamente os `clubsCount` atuais de cada divisão.
- **Reordenar nível das divisões (`↑` / `↓`):** move a divisão mantendo seus respectivos `clubIds` vinculados e atualiza automaticamente os destinos hierárquicos de acesso/rebaixamento (zerando acesso na nova 1ª divisão e rebaixamento na nova última divisão).
- **Adicionar divisão:** permitido enquanto `D < D_max`. A nova divisão entra na base da pirâmide recebendo inicialmente `target = min(20, max(2, floor(lastDiv.clubsCount / 2)))`, absorvendo os clubes de baixo para cima (a partir da antiga última divisão, cascateando para cima se atingir piso `2`) e re-fatiando `flat`.
- **Remover divisão `r`:** permitido apenas enquanto `D - 1 >= D_min` (bloqueado se as divisões restantes não comportarem `N` clubes dentro do teto de `32`). Os `clubIds` da divisão removida são absorvidos preservando a ordem da fila `flat` (priorizando a divisão imediatamente acima `r - 1` — ou a abaixo caso `r === 0` — e cascateando se atingir `32`), religando automaticamente acesso/rebaixamento entre as divisões adjacentes.

---

#### 5. Ressincronização com Navegação Livre (Voltar ao Passo 01)
Caso o usuário já tenha customizado o Passo 02 e volte ao Passo 01 para alterar os clubes selecionados:
- **Clube removido no Passo 01:** removido imediatamente da divisão que o continha. Se essa divisão ficar com menos de `2` clubes:
  - Se o novo total `N' >= D * 2`, puxa `1` clube via regra de fila (priorizando absorção pela última divisão / adjacente acima do piso `2`).
  - Se `N' < D * 2` (ex.: não há mais clubes para sustentar `D` divisões com mínimo `2`), remove automaticamente a última divisão e redistribui seus clubes restantes.
- **Clube adicionado no Passo 01:** anexado ao final da última divisão (`D - 1`). Se ela já estiver em `32`, transborda de baixo para cima para a primeira divisão com vaga (`< 32`). Se todas as divisões atuais estiverem em `32` (`N' > D * 32`), cria automaticamente uma nova divisão na base (respeitando `D <= 5`) para acomodar o excedente.

---

#### 6. Revalidação Imediata Pós-Rebalanceamento
Qualquer operação acima que altere o `clubsCount` de uma ou mais divisões deve disparar imediatamente a revalidação das regras dependentes em cada divisão afetada:
- Limites de `promotionSlots` e `relegationSlots` (garantindo `0` nos extremos da pirâmide e coerência com o novo tamanho da divisão);
- Regras de `points_knockout` (`clubsCount >= 4`, `qualifiers <= clubsCount` e potência de 2 válida);
- Consistência com o Passo 03 (`by_division`) e resumo do Passo 05.
---

## 1. Escopo Auditado (Leitura Integral Linha a Linha)

### Entrada & Compartilhados do Wizard (`new/` e `_shared/`)
- `apps/web/app/app/federations/new/page.tsx`
- `apps/web/app/app/federations/new/_shared/wizard-steps.ts`
- `apps/web/app/app/federations/new/_shared/wizard-step-header.tsx`
- `apps/web/app/app/federations/new/_shared/use-active-opt-catalog.ts`
- `apps/web/app/app/federations/new/_shared/default-player-pool.ts` (+ `.test.ts`)
- `apps/web/app/app/federations/new/_shared/currency-amount-input.tsx`
- `apps/web/app/app/federations/new/_shared/number-stepper.tsx`
- `apps/web/app/app/federations/new/_shared/section-card.tsx`
- `apps/web/app/app/federations/new/_shared/selectable-option-card.tsx`
- `apps/web/app/app/federations/new/_shared/toggle-setting-row.tsx`

### Passo 01 (`setup/**`)
- `apps/web/app/app/federations/new/setup/page.tsx`
- `apps/web/app/app/federations/new/setup/_components/draft-setup-types.ts`
- `apps/web/app/app/federations/new/setup/_components/draft-setup-validation.ts` (+ `.test.ts`)
- `apps/web/app/app/federations/new/setup/_components/use-draft-setup-wizard.ts`
- `apps/web/app/app/federations/new/setup/_components/draft-setup-wizard.tsx`
- `apps/web/app/app/federations/new/setup/_components/federation-opt-upload.tsx`
- `apps/web/app/app/federations/new/setup/_components/squad-structure.tsx`
- `apps/web/app/app/federations/new/setup/_components/real-time-validation.tsx`
- `apps/web/app/app/federations/new/setup/_components/federation-club-selector.tsx`
- `apps/web/app/app/federations/new/setup/_components/federation-player-selector.tsx`
- `apps/web/app/app/federations/new/setup/_components/club-selection-table/{club-selection-table.tsx,club-selection-table-pagination.tsx,column.tsx,data-table.tsx}`
- `apps/web/app/app/federations/new/setup/_components/overal-ditribution-manager/{index.tsx,create-overall-distribution-rule-modal.tsx,overall-distribution-rule-card.tsx,overall-distribution-rules-empty-state.tsx}`
- `apps/web/app/app/federations/new/setup/_components/player-selection-table/{columns.tsx,data-table.tsx,filters.tsx,player-selection-table-pagination.tsx,player-selection-table.tsx}`
- `apps/web/app/app/federations/new/setup/_components/pre-allocated-players/{index.tsx,allocated-player-card.tsx,pre-allocated-players-empty-state.tsx}`
- `apps/web/app/app/federations/new/setup/_components/pre-allocated-players/create-player-allocation-modal/{index.tsx,overall-distribution-stats.tsx,player-pool-selector.tsx,position-distribution-stats.tsx,target-club-selector.tsx}`

### Cruzamentos de Contrato, Motor Compartilhado, Backend & Documentação
- `apps/web/app/app/federations/_shared/draft-feasibility-solver.ts` → `packages/draft-core/src/{draft-types.ts,draft-feasibility-solver.ts}`
- `apps/web/lib/{utils.ts,option-file.api.ts,federations.api.ts}`
- `apps/web/components/validation-alert-card.tsx`
- `packages/ui/src/components/ui/dynamic-slider.tsx`
- Leitores downstream de `WIZARD_STORAGE_KEYS.step1Setup`:
  - `apps/web/app/app/federations/new/competitions/_components/{types.ts,use-competitions-wizard.ts}`
  - `apps/web/app/app/federations/new/finances/_components/use-finances-wizard.ts`
  - `apps/web/app/app/federations/new/draft/_components/{draft-validation.ts,use-draft-wizard.ts}`
  - `apps/web/app/app/federations/new/review/_components/{review-types.ts,review-validation.ts,use-review-wizard.ts}`
- Backend Deploy: `apps/api/src/modules/federation/infrastructure/http/dtos/deploy-federation-request.dto.ts` e `apps/api/src/modules/federation/application/use-cases/deploy-federation/deploy-federation.use-case.ts`
- Documentação e regras: `docs/ai/{plano-micro-auditoria.md,produto-e-dominio.md,catalogo-de-regras.md}`, `.claude/rules/{draft-engine.md,frontend.md}`

---

## 2. Conformidades & Pontos Fortes Verificados

- **Carregamento SSR inicial correto (`setup/page.tsx`):** a página é um Server Component (`force-dynamic`) que busca `fetchDefaultOptCatalogServer()` no servidor e repassa via props ao Client Component `DraftSetupWizard`, seguindo a convenção de data fetching do App Router.
- **Reuso real do solver de viabilidade conjunta (`DRF-VIA-02`):** `validateDraftSetup` já invoca `checkInitialDraftSetupFeasibility` de `@repo/draft-core` (mesmo motor usado no Passo 05 e na Sala de Draft ao vivo), barrando combinações matematicamente impossíveis de `Posição × Faixa de OVR` mesmo quando os totais isolados passam, e remove os badges contraditórios `pos-all-ok` / `ovr-all-ok` quando o cruzamento falha.
- **Limites de elenco do PES 6 coerentes nos presets (`SQD-ELE-01`):** `MIN_PLAYERS_PER_CLUB = 11`, `MAX_PLAYERS_PER_CLUB = 32` e os 4 presets (`Enxuto 16`, `Padrão 20`, `Amplo 24`, `Completo 32`) mantêm `>= 1` em cada um dos 4 setores.
- **Boa ergonomia base nas seções:** `RealTimeValidation` com jump direto para seções/filtros de setor e faixa de OVR, `PreAllocatedPlayers` com visão alternável `Cards` / `Por Clube` + busca e filtro por clube, e `FederationOptUpload` com guia expansível de caminho padrão do PES 6 no Windows + drag-and-drop na área inteira.
- **Proteção contra `prefers-reduced-motion`:** `scrollToDraftSection` e as animações/pulsos em `WizardStepHeader`, `RealTimeValidation` e `FederationOptUpload` respeitam `motion-safe:` / `motion-reduce:`.

---

## 3. Achados Numerados (`A04-01`–`A04-16`)

### CRÍTICA

#### `A04-01` — Perda silenciosa de alterações no Passo 01 (sem auto-persistência em `sessionStorage`) agravada pela navegação livre no `WizardStepHeader`
- **Severidade:** `CRÍTICA`
- **Camada:** `UI`
- **Regra(s):** `estados-de-interface`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/setup/_components/use-draft-setup-wizard.ts:377-436, 478-555, 661-693`
  - `apps/web/app/app/federations/new/_shared/wizard-step-header.tsx:99-111`
- **Comportamento atual:**
  - `useDraftSetupWizard` **não possui nenhum `useEffect` de persistência automática**. `window.sessionStorage.setItem(STORAGE_KEY, ...)` só é executado em 3 lugares: `applyParsedCatalog` (`:509`), `resetToDefaultCatalog` (`:548`) e `continueToNextStep` (`:676`).
  - Se o organizador altera estrutura do plantel, clubes selecionados, faixas de Overall, pré-alocações ou pool de jogadores e:
    1. recarrega a página (`F5`), **todas as alterações são silenciosamente perdidas**; ou
    2. clica em qualquer etapa (`SEQ_02` a `SEQ_06`) no `WizardStepHeader` (que renderiza `<Link href={step.href}>` livre para todos os passos sem acionar salvamento nem checar `validation.isValid`), os passos seguintes carregam o **estado antigo/default** do `sessionStorage`, descartando silenciosamente as edições recém-feitas no Passo 01!
- **Comportamento esperado:**
  - Persistir automaticamente o estado do Passo 01 em `sessionStorage` (após `isSnapshotSettled` e hidratação concluída, com debounce leve para seleção em massa, sem persistir status transitório `"uploading"`), garantindo que recarregamentos e trocas de aba pelo `WizardStepHeader` nunca percam edições.
  - Alinhar comportamento de navegação no `WizardStepHeader` quando houver pendências bloqueantes no passo atual *(ver Dúvida #6)*.

---

#### `A04-02` — `useDraftSetupWizard` ignora `isLoadingSnapshot` e `snapshotLoadError` de `useActiveOptCatalog`, corrompendo silenciosamente rascunhos com `.opt` customizado
- **Severidade:** `CRÍTICA`
- **Camada:** `UI`
- **Regra(s):** `estados-de-interface`, `observabilidade-e-erros`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/setup/_components/use-draft-setup-wizard.ts:360-361, 377-436`
  - `apps/web/app/app/federations/new/_shared/use-active-opt-catalog.ts:33-135`
  - `apps/web/app/app/federations/new/setup/_components/draft-setup-wizard.tsx:18-45`
- **Comportamento atual:**
  - `useDraftSetupWizard` desestrutura apenas `{ catalog, setCatalog, isSnapshotSettled }` (`:360-361`), descartando `isLoadingSnapshot` e `snapshotLoadError`.
  - Quando o usuário enviou um `.opt` customizado e recarrega o Passo 01 (ou volta do Passo 02+) e o fetch `GET /option-file/snapshots/:id` falha (sessão expirada, 404, erro de rede):
    1. Nenhum banner/alerta de erro é renderizado.
    2. `isSnapshotSettled` passa a `true` mantendo `catalog === initialCatalog` (o template padrão).
    3. O `useEffect` de hidratação (`:377-436`) filtra `selectedClubIds`, `selectedPlayerIds` e `preAllocatedPlayers` contra os IDs do catálogo padrão, sobrescreve `optSnapshotId` para `initialCatalog.snapshot?.id` (`:414`), **mas preserva `optStatus: "completed"` e `optFileName: payload.optFileName`** (`:415-416`). A UI passa a mentir dizendo *"OPT Sincronizado — MEU_PATCH.opt"* enquanto exibe clubes/jogadores do catálogo padrão!
  - Além disso, durante `isLoadingSnapshot === true`, a UI exibe o catálogo padrão sem skeleton/loading e deixa o usuário editar e clicar em `"Avançar para Competições"` antes do snapshot salvo terminar de carregar.
- **Comportamento esperado:**
  - Expor e renderizar explicitamente os estados `isLoadingSnapshot` (bloqueando ações destrutivas/avanço enquanto restaura o `.opt`) e `snapshotLoadError` (banner acionável com *"Tentar novamente"* ou *"Voltar ao catálogo padrão"*), **nunca** executando a hidratação destrutiva sobre o catálogo padrão quando o carregamento do snapshot customizado falhou.

---

#### `A04-03` — Piso fixo de OVR `60` / `70` hardcoded em toda a cadeia do Passo 01 (violação da Premissa #10 / `SQD-OVR-01`)
- **Severidade:** `CRÍTICA`
- **Camada:** `UI + Contrato compartilhado`
- **Regra(s):** `SQD-OVR-01`, Premissa #10 (`plano-micro-auditoria.md` §3), `fonte-unica-de-regras`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/setup/_components/overal-ditribution-manager/create-overall-distribution-rule-modal.tsx:55-64, 78-80, 154-155, 318, 323`
  - `apps/web/app/app/federations/new/setup/_components/use-draft-setup-wizard.ts:62-63`
  - `apps/web/app/app/federations/new/draft/_components/use-draft-wizard.ts:80-81` (consumidor direto de `step1Setup`)
  - `apps/web/app/app/federations/new/review/_components/use-review-wizard.ts:115-116` (consumidor direto de `step1Setup`)
  - `apps/web/app/app/federations/new/setup/_components/pre-allocated-players/create-player-allocation-modal/index.tsx:102-111`
  - `apps/web/app/app/federations/new/_shared/default-player-pool.ts:26-48, 69-73`
  - Referência backend já correta: `apps/api/src/modules/federation/infrastructure/http/dtos/deploy-federation-request.dto.ts:154-162` (`@Min(1)` / `@Max(99)`)
- **Comportamento atual:**
  1. **Modal de faixas de Overall (`create-overall-distribution-rule-modal.tsx`):** Zod schema exige `min(60)` nos dois extremos (`:55-64`), o slider está travado em `min={60}` (`:323`), o preset *"Comum (60-74)"* começa em `60` (`:78-80`) e abrir edição faz clamp `Math.max(60, ...)` (`:154-155`) — impossibilitando criar/editar qualquer faixa com OVR `1..59`.
  2. **Schemas de hidratação de `step1Setup` (Passos 01, 05 e 06):** `persistedDraftSchema` (`use-draft-setup-wizard.ts:62-63`) e os `step1StorageSchema` duplicados nos Passos 05 (`:80-81`) e 06 (`:115-116`) impõem `.min(60).max(99)` em `overallRules.range`. Se existir qualquer regra `< 60`, **`safeParse` falha e descarta silenciosamente TODO o estado salvo do Passo 01**!
  3. **Stats padrão do modal de pré-alocação (`create-player-allocation-modal/index.tsx:102-111`):** `DEFAULT_OVERALL_TIERS` começa em `min: 60` (`OVR 60–74`), tornando atletas com OVR `1..59` invisíveis na contagem quando `overallRules.length === 0`.
  4. **Pool padrão (`default-player-pool.ts:26-48, 69-73`):** `DEFAULT_TIER_QUOTAS` ignora jogadores `< 70` em catálogos grandes (`> 300`, já coberto na decisão validada de `A03-11`); além disso, para catálogos compactos (`<= 300` atletas), filtra `DEFAULT_EXCLUDED_POOL_IDS` (`"166".."175"` — IDs de fixture antiga!), excluindo arbitrariamente jogadores reais de um `.opt` compacto que possuam esses IDs.
- **Comportamento esperado:**
  - Suportar integralmente a faixa **`1..99`** em `createOverallDistributionRuleSchema`, `<DynamicSlider min={1} max={99}>` + inputs numéricos de precisão, presets cobrindo desde `1`, `DEFAULT_OVERALL_TIERS` (`1–74`), e em um único schema compartilhado `step1SetupStorageSchema` reutilizado pelos Passos 01, 03, 05 e 06.
  - Aplicar o fallback validado na `A03-11` em `selectDefaultCatalogPlayerIds` e remover o filtro arbitrário `DEFAULT_EXCLUDED_POOL_IDS` sobre catálogos reais.

---

#### `A04-04` — Inconsistência crítica de pré-alocações entre Passo 01 (`warning`), Passo 05 (`error`), `federations.api.ts` (descarte silencioso) e Backend (`post_deploy` sem revalidar `overallRules` / viabilidade)
- **Severidade:** `CRÍTICA`
- **Camada:** `UI + API + Domínio`
- **Regra(s):** `DRF-VAL-01`, `DRF-VAL-02`, `DRF-VIA-02`, `fonte-unica-de-regras`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/setup/_components/draft-setup-validation.ts:422-519, 559-585`
  - `apps/web/app/app/federations/new/setup/_components/pre-allocated-players/index.tsx:419-476`
  - `apps/web/app/app/federations/new/draft/_components/draft-validation.ts:380-427`
  - `apps/web/lib/federations.api.ts:288-307`
  - `apps/api/src/modules/federation/application/use-cases/deploy-federation/deploy-federation.use-case.ts:575-626`
- **Comportamento atual:**
  1. **Severidade contraditória no Wizard:** pré-alocações em clube desmarcado (`prealloc-orphaned`) ou de atleta desmarcado da pool (`prealloc-outside-pool`) são **`warning`** no Passo 01 (`draft-setup-validation.ts:422-449`), permitindo avançar; mas no Passo 05 (`draft-validation.ts:380-427`) viram **`error` bloqueante** (`DRAFT_PREALLOC_INACTIVE_CLUB`, `DRAFT_PREALLOC_OUTSIDE_POOL`).
  2. **Descarte silencioso na ponte Web → API:** `buildDeployFederationApiPayload` (`federations.api.ts:290-306`) simplesmente omite do payload pré-alocações órfãs, fora da pool ou duplicadas sem qualquer aviso ao organizador.
  3. **Contradição interna em `validateDraftSetup` (incluindo teto rígido indevido em OVR):** `prealloc-quota-exceeded` (`:466-545`) contabiliza `item.positions[0]` e `item.overall` de **todas** as `activePreAllocations` (inclusive atletas **fora da pool** e usando o snapshot gravado na pré-alocação), **não** detecta `playerId` duplicado em `preAllocatedPlayers` (contando duplicatas em dobro) e — **além disso** — aplica teto rígido `inRangeCount > rule.quantity` (`:533-542`) tratando cada faixa de OVR como limite máximo em vez de cota mínima garantida + vagas livres (contradizendo o solver 115 linhas abaixo em `:649-658`, o Passo 05, o Draft/Leilão ao vivo e o `DeployFederationUseCase`, detalhado em **`A04-08`**)!
  4. **Feedback visual incompleto na UI:** em `PreAllocatedPlayers` (`:419-476`), o card sinaliza `"Clube inativo"` quando o clube sai da seleção, mas **não exibe nenhum indicador visual** quando o jogador pré-alocado é desmarcado da pool!
  5. **Buraco de revalidação no backend (`DRF-VAL-02` / `DRF-VIA-02`):** em `DeployFederationUseCase` (`:595-626`), para drafts `post_deploy`, o servidor revalida apenas `totalPerClub` e `positionCounts` das pré-alocações — **não revalida `vagasLivresRestantes >= 0`, `excedenteGlobalRestante(F) >= 0` nem `checkInitialDraftSetupFeasibility`** sobre a pool + pré-alocações, permitindo criar federações que já nascem inviáveis na Sala de Draft ao vivo! (No modo `pre_deploy`, `:656-666` já usa semântica correta de cota mínima `matchedCount < rule.quantity`, aceitando excedentes dentro das vagas livres.)
- **Comportamento esperado:**
  - Unificar a regra entre Passo 01, Passo 05, Passo 06 e Backend (ver Dúvida #2 e Decisão Validada #7), detectar `playerId` duplicado em `validateDraftSetup`, substituir o teto rígido `inRangeCount > rule.quantity` (`:533-542`) pela função pura compartilhada de `@repo/draft-core` (cota mínima + vagas livres + excedente global + solver conjunto), sinalizar visualmente atleta fora da pool no card (com quick-fix para re-incluir na pool ou remover vínculo) e revalidar a mesma regra unificada + `checkInitialDraftSetupFeasibility` no `DeployFederationUseCase` também em `post_deploy`.

---

### ALTA

#### `A04-05` — Conflito de defaults entre Passo 01 (`6` clubes, mín. `2`) e Passo 02 (`40` vagas = `20 + 20`, mín. `4`), causando deadlock imediato no fluxo padrão
- **Severidade:** `ALTA`
- **Camada:** `UI + Fluxo entre Passos`
- **Regra(s):** Premissa #2 (`plano-micro-auditoria.md` §3), `fonte-unica-de-regras`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/_shared/default-player-pool.ts:15` (`DEFAULT_INITIAL_CLUBS_COUNT = 6`)
  - `apps/web/app/app/federations/new/setup/_components/draft-setup-types.ts:53` (`MIN_CLUBS_REQUIRED = 2`)
  - `apps/web/app/app/federations/new/competitions/_components/types.ts:289, 381-399` (`INITIAL_LEAGUES`: Série A 20 + Série B 20 = 40 vagas)
  - `apps/web/app/app/federations/new/competitions/_components/use-competitions-wizard.ts` (não lê `step1Setup`)
  - `apps/api/src/modules/federation/application/use-cases/deploy-federation/deploy-federation.use-case.ts:435-443`
- **Comportamento atual:**
  - O Passo 01 inicia válido com **6 clubes** (e permite mínimo de **2 clubes**). Ao avançar para o Passo 02, `useCompetitionsWizard` ignora completamente `selectedClubIds.length` do Passo 01 e abre com **40 vagas** (2 ligas × 20 clubes), gerando bloqueio garantido no Passo 06 (`cross-clubs-vs-divisions`) e `400` no deploy. Além disso, para 2 ou 3 clubes selecionados no Passo 01, o Passo 02 trava `clubsCount` em `min={4}` (acoplado à `A05`).
- **Comportamento esperado:**
  - Alinhar o default inicial do Passo 01 com a inicialização adaptativa do Passo 02 (lendo `selectedClubIds.length` do Passo 01 quando o Passo 02 ainda não foi customizado) e suportar `min = 2` de ponta a ponta *(ver Dúvida #3)*.

---

#### `A04-06` — Lacunas em `validateDraftSetup`: permite setor zerado (`0`), silencia regra de OVR inválida (`min > max` / `quantity <= 0`), não valida `optSnapshotId` e foge do contrato `RuleViolation`
- **Severidade:** `ALTA`
- **Camada:** `Domínio (Validação Pura UI) + Contrato`
- **Regra(s):** `DRF-VAL-01`, `DRF-QUO-01`, `DRF-OVR-01`, `fonte-unica-de-regras`, `.claude/rules/draft-engine.md`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/setup/_components/draft-setup-validation.ts:138-146, 259-286, 306-318, 541-555`
  - `apps/web/app/app/federations/new/setup/_components/draft-setup-validation.test.ts:27, 75, 115`
  - `apps/web/app/app/federations/new/setup/_components/use-draft-setup-wizard.ts:48-70, 191, 211-225`
  - `apps/web/app/app/federations/new/draft/_components/draft-validation.ts:195-213, 285-305`
  - `apps/api/src/modules/federation/infrastructure/http/dtos/deploy-federation-request.dto.ts:130-169`
- **Comportamento atual:**
  1. **Setor zerado aceito:** `validateDraftSetup` (`:306-318`) só verifica `11 <= totalPlayersPerClub <= 32`, **sem exigir `>= 1` por setor** (`GK`, `DEF`, `MID`, `FWD`). Os próprios testes (`draft-setup-validation.test.ts:27, 75, 115`) aprovam `midfielders: 0, forwards: 0` como `isValid: true`, contrariando o stepper (`use-draft-setup-wizard.ts:191`), o texto de `SquadStructure` (`:277`), `persistedDraftSchema` (`:48-51`), o Passo 05 (`draft-validation.ts:195-213`) e o DTO do backend (`@Min(1)`).
  2. **Regra OVR corrompida silenciada:** em `:541-543`, `hasInvalidOverallRule` (`min > max || quantity <= 0`) seta `hasMarginalShortages = true` (pulando o solver de viabilidade), **mas não adiciona nenhum item `severity: "error"` ao `checklist`!** Resultado: `isValid` pode retornar `true` com regra invertida ou `quantity <= 0` (e `persistedDraftSchema` tampouco valida `min <= max`).
  3. **`optSnapshotId === null` nunca validado:** `DraftSetupValidationInput` nem recebe `optSnapshotId`; quando o catálogo vem vazio (`allPlayers.length === 0`), `"opt-missing"` entra como `severity: "info"` (`:270-278`) em vez de `error`.
  4. **Duplicatas em `selectedClubIds` / `selectedPlayerIds`:** `SET_SELECTED_CLUBS` e `SET_SELECTED_PLAYERS` não deduplicam os arrays e `validateDraftSetup` não emite erro de duplicidade (diferente do Passo 05).
  5. **Contrato `RuleViolation` incompleto:** apenas 2 dos ~18 itens do `checklist` em `draft-setup-validation.ts` (`pool-invalid-positions` e `ovr-pos-joint-infeasible`) preenchem `code`, `messageKey`, `params` e `path`; todos os demais omitem esses campos, violando `DRF-VAL-01` e `.claude/rules/draft-engine.md`.
- **Comportamento esperado:**
  - Exigir `>= 1` em cada setor (ver Dúvida #4), emitir erro bloqueante `DRAFT_OVERALL_RULE_INVALID` quando `min > max || min < 1 || max > 99 || quantity <= 0`, validar `optSnapshotId` obrigatório (erro explícito quando `null` / catálogo ausente), deduplicar seleções e padronizar todos os itens do checklist com `code`, `messageKey`, `params` e `path`.

---

#### `A04-07` — Faixas de Overall sobrepostas aceitas como `warning` distorcem contagem de pool e desativam a validação financeira global no Leilão de Abertura (`DRF-FIN-01`)
- **Severidade:** `ALTA`
- **Camada:** `UI + Domínio (`@repo/draft-core`) + Backend`
- **Regra(s):** `DRF-VAL-01`, `DRF-OVR-01`, `DRF-FIN-01`, ADR 0006
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/setup/_components/draft-setup-validation.ts:227-241, 385-394, 599-610`
  - `apps/web/app/app/federations/new/setup/_components/overal-ditribution-manager/create-overall-distribution-rule-modal.tsx:214-224, 391-421`
  - `packages/draft-core/src/draft-feasibility-solver.ts:1849, 2428-2465`
  - `apps/api/src/modules/federation/application/use-cases/deploy-federation/deploy-federation.use-case.ts:388-402, 650-656`
- **Comportamento atual:**
  - O modal permite criar/salvar regras com faixas que se cruzam (ex.: `85–99: 4` e `90–99: 2`) mostrando apenas aviso amarelo; `validateDraftSetup` emite `ovr-overlap` com `severity: "warning"`.
  - Efeitos colaterais graves:
    1. Em `overallRows` (`:230-237`), cada regra conta sua disponibilidade **separadamente**, contabilizando um mesmo jogador OVR 92 nas duas faixas e podendo mostrar ambas como *"Pronto"* mesmo sem jogadores distintos suficientes.
    2. `totalOverallSlotsPerClub` soma as quantidades de forma aditiva (`4 + 2 = 6`) contra `totalPlayersPerClub` (e `DeployFederationUseCase:398` rejeita se `> totalPerClub`), enquanto na validação final (`:650-656`) um único jogador OVR 92 satisfaz ambas as regras.
    3. No motor `@repo/draft-core` (`draft-feasibility-solver.ts:1849`), quando `!isDisjoint`, a verificação multi-clube de orçamento do Leilão de Abertura faz **`if (!isDisjoint) return true;`** — desativando a proteção global `DRF-FIN-01`! E o diagnóstico de `checkInitialDraftSetupFeasibility` (`:2432`) perde a identificação da categoria/regra bloqueante.
- **Comportamento esperado:**
  - Bloquear faixas de Overall sobrepostas como `error` já no modal e em `validateDraftSetup` (além de revalidar no `DeployFederationUseCase`), garantindo semântica 100% disjunta e solver exato *(ver Dúvida #1)*.

---

#### `A04-08` — Desalinhamento de regra de OVR no Passo 01 (Modal de Pré-Alocação, `validateDraftSetup` e copy tratam faixas como teto rígido em vez de cota mínima + vagas livres + excedente global) e uso de `getPositionCategory` (`?? "FWD"`)
- **Severidade:** `ALTA`
- **Camada:** `UI + Domínio (@repo/draft-core) + Backend`
- **Regra(s):** `DRF-OVR-01`, `DRF-VIA-01`, `DRF-VIA-02`, `fonte-unica-de-regras`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/setup/_components/pre-allocated-players/create-player-allocation-modal/index.tsx:251, 265, 321-425, 917`
  - `apps/web/app/app/federations/new/setup/_components/pre-allocated-players/create-player-allocation-modal/overall-distribution-stats.tsx:69-167`
  - `apps/web/app/app/federations/new/setup/_components/pre-allocated-players/create-player-allocation-modal/player-pool-selector.tsx:100, 299-302, 398-402`
  - `apps/web/app/app/federations/new/setup/_components/draft-setup-validation.ts:533-542` (e contraste com o solver em `:649-658`)
  - `apps/web/app/app/federations/new/setup/_components/overal-ditribution-manager/index.tsx:86-88, 144-148`
  - `apps/web/app/app/federations/new/setup/_components/overal-ditribution-manager/create-overall-distribution-rule-modal.tsx:256-258, 356-360, 435-445`
  - `apps/web/app/app/federations/new/setup/_components/player-selection-table/data-table.tsx:96`
  - `apps/web/lib/utils.ts:141-144`
  - Referências já alinhadas à cota mínima: `packages/draft-core/src/draft-engine.ts:348-359, 530-544`, `packages/draft-core/src/draft-room-rules.ts:727-741, 1402-1487, 1735-1823`, `apps/web/app/app/federations/new/draft/_components/draft-validation.ts:438-560`, `apps/api/src/modules/federation/application/use-cases/deploy-federation/deploy-federation.use-case.ts:656-666` (e lacuna `post_deploy` em `:595-621`)
- **Comportamento atual:**
  1. **Teto rígido no Modal de Alocação Direta (desalinhado com Passo 05 e Draft/Leilão):** em `create-player-allocation-modal/index.tsx`, `validateCandidateForClub` (`:350-368`) e `getPlayerBlockReason` (`:410-422`) bloqueiam qualquer atleta assim que `existingInRange + pickedInRange >= rule.quantity` (`"Limite da faixa OVR 90–99 (2/clube) atingido."`), **mesmo quando o clube ainda possui `vagasLivresOvr > 0` e há sobra global na pool** (ex.: 16/20 vagas comprometidas em faixas + 4 vagas livres + 24 atletas `90–99` para 6 clubes = 12 excedentes). Em `overall-distribution-stats.tsx` (`:69-167`), o painel pinta `total === max` como **`"Lotada"`** (`:135`) e `total > max` como **`"Excede"`** em vermelho (`text-destructive`/`bg-destructive`, `:111, :127, :134, :141, :164`), sem exibir o saldo de `Vagas livres de OVR: X/Y`.
  2. **Bug oculto correspondente em `draft-setup-validation.ts:533-542`:** `validateDraftSetup` também impõe teto rígido (`if (inRangeCount > rule.quantity)`) gerando erro bloqueante **`prealloc-quota-exceeded`** (`"Pré-alocações Excedem Cotas"`) e pulando o solver conjunto (`hasMarginalShortages = true`), contradizendo diretamente o próprio solver na mesma função (`:649-658`, que usa `Math.max(0, rule.quantity - already)`), o Passo 05 (`draft-engine.ts` e `draft-validation.ts`), o Draft/Leilão ao vivo (`draft-room-rules.ts`) e o `DeployFederationUseCase` (`pre_deploy`).
  3. **Falta de checagem de esgotamento de vagas livres e de proteção de excedente global no Modal:** ao mesmo tempo em que bloqueava excedentes legítimos, o modal **não** bloqueava selecionar atletas fora das faixas pendentes quando `vagasLivresRestantes === 0` (permitindo quebrar a viabilidade logo ao fechar o modal) e **não** validava `excedenteGlobalRestante(F) > 0` antes de consumir excedentes na faixa `F` (nem a viabilidade conjunta 2D `Posição × OVR`), permitindo criar deadlock para os demais clubes.
  4. **Copy enganosa nos cards e modal de Faixas de OVR (Passo 01):** `overal-ditribution-manager/index.tsx` exibe `${rule.quantity} atletas por time` (`:144-148`) em vez de `Mín. ${rule.quantity} atletas/time`, e o badge superior (`:86-88`) mostra `${remainingSlots} livres` sem explicitar `(qualquer OVR)`; `create-overall-distribution-rule-modal.tsx` (`:256-258, :356-360, :435-445`) reforça leitura de quantidade exata em vez de cota mínima garantida.
  5. **Modo de edição com clube já em overflow:** se o organizador reduziu `positionCounts` ou `overallRules` depois de pré-alocar e abre o vínculo em edição, `"Salvar Alterações"` (`:917`) só checa `selectedPlayerIds.length === 0 || !selectedClubId`, permitindo salvar mantendo o estado inválido.
  6. **Fallback silencioso para `"FWD"`:** `CreatePlayerAllocationModal`, `PlayerPoolSelector` (`:100`) e `DataTable` (`:96`) chamam `getPositionCategory(player.position)` (`apps/web/lib/utils.ts:141-144`, fallback `"FWD"`) em vez de `resolveDraftPositionCategory()` de `@repo/draft-core`.
- **Comportamento esperado:**
  - Aplicar integralmente a **Regra Unificada de Cota Mínima + Vagas Livres + Proteção de Excedente Global** detalhada na **Decisão Validada #7** (Seção 6 abaixo), centralizada em função pura compartilhada de `@repo/draft-core` e aplicada em `CreatePlayerAllocationModal`, `OverallDistributionStats`, `validateDraftSetup` (removendo o teto rígido de `:533-542`), Passo 05 e `DeployFederationUseCase` (`pre_deploy` e `post_deploy`).
  - Atualizar a UI do modal (`COTA OK 2/2`, `3/2 (+1 livre)`, indicador `Vagas livres de OVR: X/Y`, mensagens precisas por jogador), bloquear `"Salvar Alterações"` quando o estado resultante violar alguma regra, ajustar a copy dos cards/modal de OVR no Passo 01 (`Mín. X atletas/time` e `Y livres (qualquer OVR)`) e substituir `getPositionCategory` por `resolveDraftPositionCategory` em toda a cadeia do Passo 01.

---

#### `A04-09` — Falsos positivos verdes com `clubsCount === 0` (`4/4 OK`, `100%`, `Pronto`, `isReady = true`)
- **Severidade:** `ALTA`
- **Camada:** `UI + Validação`
- **Regra(s):** `estados-de-interface`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/setup/_components/draft-setup-validation.ts:195-210, 233-239`
  - `apps/web/app/app/federations/new/setup/_components/real-time-validation.tsx:383-420, 490-540`
  - `apps/web/app/app/federations/new/setup/_components/federation-player-selector.tsx:41`
- **Comportamento atual:**
  - Quando `clubsCount === 0` (ex.: usuário clicou em *"Limpar"* nos clubes ou o catálogo padrão veio vazio por falha no backend), `required = perClub * 0 = 0` e `requiredTotalForDraft = 0`:
    - `positionRows` gera `coveragePct: 100`, `status: "healthy"`, `surplus: available` — a sidebar exibe badge verde **`4/4 OK`** e `100%` em todos os 4 setores!
    - `overallRows` gera `isValid: true`, `coveragePct: 100` — todos os cards de OVR exibem badge verde **`Pronto`** (`0/0`)!
    - `FederationPlayerSelector` calcula `isReady = selectedPlayerIds.length >= 0` (`true`), pintando o contador `0 / mín. 0` de **verde**!
- **Comportamento esperado:**
  - Quando `clubsCount < MIN_CLUBS_REQUIRED`, usar estado neutro/pendente (`"awaiting_clubs"` ou desabilitar selos `"OK"`/`"Pronto"`/`100%`), exibindo explicitamente *"Selecione ao menos 2 clubes para calcular as cotas"*.

---

### MÉDIA

#### `A04-10` — `FederationOptUpload` ignora `snapshot.warnings`, dessincroniza `persistedStatus`, descarta OPT anterior no `X` e substitui seleções sem confirmação
- **Severidade:** `MÉDIA`
- **Camada:** `UI`
- **Regra(s):** `estados-de-interface`, `contratos-de-api` (acoplado a `A03-08`, `A03-09`, `A03-18`)
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/setup/_components/federation-opt-upload.tsx:72-89, 108-112, 285-316`
  - `apps/web/app/app/federations/new/setup/_components/use-draft-setup-wizard.ts:478-555`
  - `apps/web/lib/option-file.api.ts:16`
- **Comportamento atual:**
  1. **`snapshot.warnings` descartados:** o backend devolve alertas de integridade/parse no `OptionFileCatalogResponse.snapshot.warnings`, mas o Passo 01 nunca os exibe ao usuário.
  2. **Dessincronização de `persistedStatus`:** se `optStatus === "error"` ou `"uploading"` vier persistido sem `activeFile` local, `FederationOptUpload` (`:294-301`) renderiza a dropzone normal `"idle"`, enquanto `RealTimeValidation` (`draft-setup-validation.ts:259-269`) mostra erro bloqueante vermelho *"Falha no Option File"*.
  3. **Cancelar erro local apaga OPT sincronizado anterior (`A03-18`):** se já havia OPT customizado ativo (`isRestoredCompleted`) e o usuário tenta selecionar um arquivo inválido, clicar no `X` chama `onResetToDefault?.()`, resetando para o catálogo padrão e apagando clubes/pool/pré-alocações.
  4. **Substituição silenciosa ao trocar OPT:** `applyParsedCatalog` (`:478-516`) limpa `preAllocatedPlayers` e substitui clubes/jogadores sem confirmar com o usuário caso já existam customizações, e preserva `overallRules` anteriores mesmo se forem incompatíveis com a faixa de OVR do novo `.opt`.
  5. **Tratamento de erro por `data.message` (`A03-08`) e filtro de nome restrito (`A03-09`):** `extractBackendErrorMessage` (`:72-89`) não mapeia por `code` (cai em fallback genérico em `413` do Multer) e `validateOptFile` (`:108-112`) rejeita variantes PC legítimas como `KONAMI-WIN32WEXUOPT`.
- **Comportamento esperado:**
  - Exibir `snapshot.warnings` em alerta discreto no card de upload; nunca persistir status transitórios (`"uploading"`, `"ready"`, `"error"` de arquivo local); restaurar o estado anterior ao cancelar arquivo inválido no `X`; mapear erros do `/option-file/parse` por `code`; e confirmar antes de descartar pré-alocações/seleções customizadas ao trocar `.opt` *(ver Dúvida #5)*.

---

#### `A04-11` — Desempenho com catálogo real (~5.183 atletas): `PlayerPoolSelector` sem virtualização/paginação, filtros em modais fechados e ausência de ficha/`growthType`
- **Severidade:** `MÉDIA`
- **Camada:** `UI`
- **Regra(s):** `.claude/rules/frontend.md` (*"Virtualize listas grandes"*), decisão validada `A03-05`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/setup/_components/pre-allocated-players/create-player-allocation-modal/player-pool-selector.tsx:86-153, 290-427`
  - `apps/web/app/app/federations/new/setup/_components/overal-ditribution-manager/index.tsx:99-215`
  - `apps/web/app/app/federations/new/setup/_components/overal-ditribution-manager/create-overall-distribution-rule-modal.tsx:180-189`
  - `apps/web/app/app/federations/new/setup/_components/player-selection-table/columns.tsx:13-90`
- **Comportamento atual:**
  1. **`PlayerPoolSelector` renderiza 100% da lista no DOM:** se o organizador incluir 1.000–5.183 atletas na pool e abrir o modal de pré-alocação, o componente monta todos os `<button>` simultaneamente e executa `filter + sort + getPlayerBlockReason` a cada tecla digitada sem debounce, travando a interface.
  2. **Re-cálculo em modais fechados:** `OverallDistributionManager` monta 2 (ou 3 quando vazio) instâncias de `CreateOverallDistributionRuleModal`, e todas executam `selectedPlayers.filter(...)` em `availableInRange` (`:180-189`) mesmo com `open === false` a cada marcação na tabela de jogadores.
  3. **Informações insuficientes do atleta na tabela do Passo 01:** `columns.tsx` só mostra `name`, `position`, `overall`, `originalClub` e `nationality`, omitindo `playablePositions`, `age` e `growthType` (decisão validada da `A03-05`) que ajudam o organizador a curar a pool e pré-alocações.
- **Comportamento esperado:**
  - Virtualizar ou paginar a lista de `PlayerPoolSelector` (ex.: `@tanstack/react-virtual` ou janela incremental) com debounce na busca; evitar computar `availableInRange` quando `!open` (e renderizar uma única instância de modal de criação/edição); e expor `age`, `playablePositions` e `growthType` (ou popover/sheet rápida do atleta) na base de jogadores.

---

#### `A04-12` — Bugs em filtros, ordenação morta e atalhos de navegação nas tabelas de Clubes e Jogadores
- **Severidade:** `MÉDIA`
- **Camada:** `UI`
- **Regra(s):** `estados-de-interface`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/setup/_components/real-time-validation.tsx:615-619`
  - `apps/web/app/app/federations/new/setup/_components/draft-setup-validation.ts:645-651`
  - `apps/web/app/app/federations/new/setup/_components/player-selection-table/filters.tsx:66-103`
  - `apps/web/app/app/federations/new/setup/_components/player-selection-table/data-table.tsx:198-202, 369-375`
  - `apps/web/app/app/federations/new/setup/_components/player-selection-table/columns.tsx:76-82`
  - `apps/web/app/app/federations/new/setup/_components/club-selection-table/{column.tsx:24,data-table.tsx:68}`
- **Comportamento atual:**
  1. **Atalho secundário de inviabilidade conjunta perde o filtro:** em `draft-setup-validation.ts:645-651`, `ovr-pos-joint-infeasible` define `secondarySection: "step1-player-selector"` e `targetOverallRange`, mas `real-time-validation.tsx:615-619` chama `handleSectionJump(secondarySection)` sem repassar `targetOverallRange` nem `targetPositionFilter`, então `"Ajustar Base"` rola sem filtrar.
  2. **Range de Overall sem limites nem validação de inversão:** `filters.tsx:66-103` renderiza `<Input type="number">` sem `min={1}`/`max={99}` e sem feedback/normalização quando `min > max` (retorna tabela vazia silenciosamente).
  3. **Reset de filtros e empty state impreciso:** `handleResetFilters` (`data-table.tsx:198-202`) não chama `table.setPageIndex(0)`; e quando `players.length === 0` (sem catálogo), a tabela exibe *"Nenhum jogador encontrado para os filtros aplicados"* mesmo sem filtros ativos.
  4. **Busca de clubes ignora sigla e ordenação está morta nas duas tabelas:** `club-selection-table/column.tsx:24` usa `accessorFn: (row) => row.name`, impedindo buscar por sigla (`RMA`, `PAL`, `MIL`); ambas as tabelas instanciam `getSortedRowModel()`, mas nenhum cabeçalho de coluna aciona `toggleSorting()`, e nenhuma tabela oferece filtro rápido *"Só selecionados"*.
  5. **Acoplamento futuro com `A03-18`:** quando a API passar a retornar `originalClubName: string | null`, `columns.tsx:76-82` e `filters.tsx:41-55` precisarão formatar `null` como `"Sem Clube"` para não gerar células vazias nem omitir jogadores sem clube do filtro de clube.
- **Comportamento esperado:**
  - Repassar `targetPositionFilter`/`targetOverallRange` também para ações secundárias apontando para `step1-player-selector`; validar `1..99` e normalizar/alertar `min > max` no filtro de OVR; resetar página em `handleResetFilters`; diferenciar empty state de catálogo vazio vs filtro sem resultado; incluir `abbreviation` na busca de clubes; habilitar ordenação clicável nas colunas principais (nome, OVR, posição, clube) e filtro *"Só selecionados"*.

---

#### `A04-13` — ~1.750 linhas de mocks legados acoplados ao Passo 01 e mistura de siglas não-PES 6 na UI
- **Severidade:** `MÉDIA`
- **Camada:** `UI + Higiene de Bundle`
- **Regra(s):** `fonte-unica-de-regras`, `domain-pes6-legacy`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/setup/_components/draft-setup-types.ts:97-552` (`AVAILABLE_CLUBS` com URLs `img.sofascore.com`, `INITIAL_SELECTED_CLUB_IDS`, `INITIAL_PRE_ALLOCATED_PLAYERS`, `EXTRA_OPT_PLAYERS`)
  - `apps/web/app/app/federations/new/setup/_components/player-selection-table/player-selection-table.tsx:10-1311` (`BASE_OPT_PLAYERS`, `ALL_OPT_PLAYERS`)
  - `apps/web/app/app/federations/new/setup/_components/squad-structure.tsx:55, 68, 81`
  - `apps/web/app/app/federations/new/setup/_components/draft-setup-validation.ts:108, 117, 126`
- **Comportamento atual:**
  - `draft-setup-types.ts` (455 linhas) e `player-selection-table.tsx` (1.300 linhas — em arquivo `"use client"`!) mantêm arrays gigantes de clubes e 195 jogadores mockados legados com URLs externas de terceiros (`img.sofascore.com`) e siglas que não existem no PES 6 (`AMF`, `CMF`, `DMF`, `LMF`, `RMF`, `LB`, `RB`, `LWF`, `RWF`). Parte desses exports ainda é importada como fallback em `review-types.ts` e `review-dossier-accordion.tsx`.
  - Os subtítulos de `SquadStructure` (`:55, 68, 81`) e `POSITION_META` (`draft-setup-validation.ts:108, 117, 126`) misturam as 12 posições canônicas binárias do PES 6 (`GK, SW, CB, SB, WB, DM, CM, SM, AM, WF, SS, CF`) com siglas legadas (`LB, RB, DMF, CMF, AMF, LWF, RWF`) que nunca aparecem em um `.opt` real, confundindo o usuário ao usar os filtros da tabela.
- **Comportamento esperado:**
  - Remover os mocks mortos do bundle do Wizard (movendo qualquer fixture necessária exclusivamente para arquivos `*.test.ts`) e exibir nos rótulos de UI apenas as **12 posições canônicas do PES 6** (`GK`; `SW, CB, SB, WB`; `DM, CM, SM, AM`; `WF, SS, CF`).

---

#### `A04-14` — Cobertura de testes automatizados muito abaixo da política obrigatória (`testing-mandatory`)
- **Severidade:** `MÉDIA`
- **Camada:** `Testes`
- **Regra(s):** `testing-mandatory`, `docs/ai/politica-de-testes.md`, `padroes-de-teste`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/setup/_components/draft-setup-validation.test.ts` (apenas 3 testes — todos com `midfielders: 0, forwards: 0`)
  - `apps/web/app/app/federations/new/_shared/default-player-pool.test.ts` (3 testes básicos)
- **Comportamento atual:**
  - Zero testes para: limites exatos de `validateDraftSetup` (`positionCounts < 1`, `total = 10/11/32/33`, `clubsCount = 0/1/2`, `overallRules` com `1..59`, `min > max`, `quantity <= 0`, sobreposição, overflow, pré-alocações órfãs/fora da pool/duplicadas/excedendo cotas, `optStatus = "error"`, `optSnapshotId = null`), `use-draft-setup-wizard` (reducer, auto-persistência, hidratação e erro de snapshot), `CreateOverallDistributionRuleModal`, `CreatePlayerAllocationModal` (`validateCandidateForClub`), `FederationOptUpload`, `RealTimeValidation` e primitivos `_shared` (`NumberStepper`, `CurrencyAmountInput`, `SelectableOptionGroup`).
- **Comportamento esperado:**
  - Cobrir toda correção da `A04` com testes determinísticos (tabulares e de borda) citando os IDs `DRF-VAL-01`, `DRF-QUO-01`, `DRF-OVR-01`, `DRF-VIA-02` e `SQD-OVR-01`.

---

### BAIXA

#### `A04-15` — Acessibilidade, layout sticky e ergonomia de controles no Passo 01
- **Severidade:** `BAIXA`
- **Camada:** `UI`
- **Regra(s):** `estados-de-interface`, `.claude/rules/frontend.md`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/setup/_components/overal-ditribution-manager/create-overall-distribution-rule-modal.tsx:295-330` + `packages/ui/src/components/ui/dynamic-slider.tsx:22-27`
  - `apps/web/app/app/federations/new/setup/_components/real-time-validation.tsx:333`
  - `apps/web/app/app/federations/new/setup/_components/squad-structure.tsx:169-243`
  - `apps/web/app/app/federations/new/setup/_components/club-selection-table/column.tsx:40-46`
  - `apps/web/app/app/federations/new/setup/_components/pre-allocated-players/index.tsx:621`
- **Comportamento atual:**
  - Ao ampliar o `DynamicSlider` para `1..99`, falta input numérico direto de `min`/`max` para ajuste fino no modal de OVR; além disso, `SliderPrimitive.Thumb` em `dynamic-slider.tsx:22-27` não possui `aria-label` acessível para cada alça (*"Overall mínimo"* / *"Overall máximo"*).
  - `RealTimeValidation` usa `xl:h-screen xl:sticky xl:top-0` (`:333`) sem descontar a altura do `AppHeaderHud`, podendo sobrepor ou exigir rolagem extra para alcançar o botão `"Avançar para Competições"`.
  - `SquadStructure` usa apenas botões `-`/`+` em vez de permitir edição direta pelo teclado (como `_shared/number-stepper.tsx`).
  - `club-selection-table/column.tsx:40-46` escolhe o escudo fallback por `row.index % 2 === 0` (muda de escudo ao filtrar/ordenar!) e ignora `primaryColorHex`/`secondaryColorHex` já entregues pelo `.opt`.
  - `pre-allocated-players/index.tsx:621` aplica fallback silencioso `allocation.positions[0] ?? "CF"`.
- **Comportamento esperado:**
  - Adicionar inputs numéricos `1..99` sincronizados com o slider + `aria-label` nos thumbs; ajustar altura/offset sticky da sidebar ao header; estabilizar o fallback visual dos clubes usando `optClubIndex` e/ou suas cores reais do `.opt`; remover fallback `"CF"`.

---

#### `A04-16` — Higiene estrutural: typo no diretório `overal-ditribution-manager/` e import cruzado do Passo 05
- **Severidade:** `BAIXA`
- **Camada:** `UI / Estrutura`
- **Regra(s):** `.claude/rules/frontend.md`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/setup/_components/overal-ditribution-manager/`
  - `apps/web/app/app/federations/new/_shared/default-player-pool.ts:2`
  - `apps/web/app/app/federations/new/setup/_components/draft-setup-validation.ts:7`
- **Comportamento atual:**
  - Nome da pasta contém dois typos (`overal` e `ditribution`).
  - `_shared/default-player-pool.ts` e `setup/_components/draft-setup-validation.ts` importam `resolveDraftPositionCategory` de `../draft/_components/draft-types` em vez de importar diretamente do pacote compartilhado `@repo/draft-core` (como já faz `_shared/draft-feasibility-solver.ts`).
- **Comportamento esperado:**
  - Renomear o diretório para `overall-distribution-manager/` quando mexer nessa pasta no plano de conserto e importar `resolveDraftPositionCategory` diretamente de `@repo/draft-core`.

---

## 4. Acoplamentos com Outras Seções

- **`A04 ↔ A03` (Option File & Jogadores):** tratamento de erro por `code` e `413` (`A03-08`), variantes de nome de arquivo PC (`A03-09`), `originalClubName: null` (`A03-18`), botão `X` no erro local (`A03-18`), `growthType` + `playablePositions` no catálogo (`A03-05`), fallback de `selectDefaultCatalogPlayerIds` sem piso `70` (`A03-11`).
- **`A04 ↔ A05` (Wizard Passo 02A — Ligas):** conflito de default `6` clubes (mín. `2`) vs `40` vagas (`20 + 20`, mín. `4`) (`A04-05`), já que `useCompetitionsWizard` não lê `step1Setup`.
- **`A04 ↔ A08` (Wizard Passo 03 — Finanças):** `use-finances-wizard.ts` lê `step1Setup` via schema próprio duplicado (`step1StorageSchema`) — unificar em schema compartilhado `1..99`.
- **`A04 ↔ A11` (Wizard Passo 05/06 & Deploy):** `use-draft-wizard.ts` e `use-review-wizard.ts` duplicam `step1StorageSchema` com piso `60` (`A04-03`); `review-types.ts` e `review-dossier-accordion.tsx` ainda importam mocks legados de `draft-setup-types.ts` (`A04-13`); pré-alocações órfãs/fora da pool viram `error` no Passo 05, são descartadas silenciosamente em `federations.api.ts` e não têm `overallRules`/viabilidade conjunta revalidados em `DeployFederationUseCase` no modo `post_deploy` (`A04-04`); e falta bloquear faixas OVR sobrepostas no backend (`A04-07`).
- **`A04 ↔ A14` (Sala de Draft ao Vivo / `@repo/draft-core`):** faixas de Overall sobrepostas desativam a verificação multi-clube de orçamento do Leilão de Abertura (`if (!isDisjoint) return true;` em `draft-feasibility-solver.ts:1849`) (`A04-07`).

---

## 5. Dúvidas de Produto / Arquitetura Específicas da `A04`

> Nenhuma das perguntas abaixo repete as 10 premissas já fechadas na Seção 3 de `docs/ai/plano-micro-auditoria.md`.

1. **Faixas de Overall sobrepostas (`A04-07`):**
   - Hoje o Passo 01 aceita faixas sobrepostas (ex.: `85–99` e `90–99`) como `warning`, mas isso distorce as barras de cobertura, cria ambiguidade na soma de vagas por clube e **desativa a validação financeira global no Leilão de Abertura** (`draft-feasibility-solver.ts:1849`).
   - Confirmamos tornar **faixas de Overall sobrepostas um erro bloqueante (`error`)** no Passo 01 e no Deploy (exigindo intervalos sempre disjuntos), alinhando com o ADR 0006?

2. **Política para pré-alocações órfãs (clube desmarcado) ou fora da pool (jogador desmarcado) (`A04-04`):**
   - Hoje são `warning` no Passo 01, viram `error` no Passo 05 e são descartadas silenciosamente no deploy.
   - Prefere:
     - **(a) [Recomendado]** Torná-las **erro bloqueante (`error`) já no Passo 01** (exibindo badge visual *"Fora da base"* / *"Clube inativo"* nos cards + ações rápidas *"Re-incluir na base"* e *"Remover vínculo"*), mantendo 100% de consistência com Passo 05, Passo 06 e backend sem descartar nada silenciosamente; ou
     - **(b)** Ao desmarcar um clube ou jogador que tem pré-alocação no Passo 01, remover o vínculo automaticamente após confirmação?

3. **Default inicial de clubes no Passo 01 × inicialização do Passo 02 (`A04-05`):**
   - Confirmamos fazer o Passo 02 **inicializar automaticamente** a(s) divisão(ões) respeitando o total de clubes selecionados no Passo 01 (quando o Passo 02 ainda não tiver sido customizado), eliminando o deadlock `6 vs 40`?
   - Qual **quantidade padrão inicial de clubes** você prefere ao abrir o Passo 01 de uma federação nova? (Ex.: **8**, **12**, **16** ou **20** clubes — mantendo o mínimo editável em **2 clubes** pela Premissa #2.)

4. **Cota mínima de `>= 1` jogador por setor (`GK / DEF / MID / FWD`) (`A04-06`):**
   - A UI do stepper, o Passo 05 e o DTO do backend já exigem `>= 1` por setor, mas `validateDraftSetup` hoje só checa soma `11..32`. Confirmamos tornar **`>= 1` em cada um dos 4 setores** regra obrigatória única também em `validateDraftSetup`?

5. **Troca de `.opt` no Passo 01 com customizações já feitas (`A04-10`):**
   - Ao importar um novo `.opt` customizado (ou clicar em *"Usar Padrão"*), confirmamos:
     - **(a)** Pedir confirmação antes de limpar pré-alocações/seleções quando o usuário já alterou o setup inicial?
     - **(b)** Se o novo `.opt` tiver OVR máximo menor que alguma das `INITIAL_OVERALL_RULES` padrão (ex.: patch retrô/amador com máximo OVR 78), manter as regras sinalizando erro para o admin ajustar **ou** sugerir/aplicar um botão rápido *"Adaptar faixas ao OVR deste .opt"*?

6. **Navegação pelo `WizardStepHeader` com pendências (`A04-01`):**
   - Além de adicionar **auto-persistência em `sessionStorage`** no Passo 01 (para nunca perder alterações ao recarregar ou trocar de passo), prefere:
     - **(a)** Manter a navegação livre pelos links do `WizardStepHeader` (com auto-save garantido e indicador visual de pendência nos passos com erro, já que o Passo 06 bloqueia o deploy); ou
     - **(b)** Bloquear o avanço para passos futuros pelo `WizardStepHeader` enquanto o passo atual tiver erros bloqueantes?

---

## 6. Decisões Validadas

> **Validado pelo dono do produto em 2026-12-21.** Todas as diretrizes abaixo entram diretamente como especificação fechada para o `docs/ai/plano-conserto.md` e orientam também as próximas micro-auditorias (`A05`–`A19`).

1. **Faixas de Overall Disjuntas & Réguas Independentes com Cobertura Salarial Total da Pool (`A04-07`, transversal `A08`/`A11`/`A14`/`A15`):**
   - **Regras de Overall do Draft (`overallRules`):** faixas sobrepostas entre si passam a ser **erro bloqueante (`error`)** no Passo 01, Passo 05, Passo 06 e Deploy (exigindo intervalos sempre disjuntos entre si), preservando integralmente a validação financeira global do Leilão de Abertura (`DRF-FIN-01`) e o diagnóstico exato do solver.
   - **Independência entre régua de OVR do Draft e régua salarial (`OvrSalaryTier`):** cada régua exige disjunção interna (regras de OVR não podem se sobrepor entre si; faixas salariais não podem se sobrepor entre si), porém as duas tabelas são **independentes entre si** — uma faixa de salário pode abranger múltiplas regras de OVR e vice-versa (ex.: regras de OVR `80–84` e `85–89` convivendo com faixa salarial `80–89` é totalmente válido).
   - **Tabela salarial sem buracos e 100% de cobertura da pool (`FIN-SAL-01`):** faixas salariais não podem ter buracos e **todo jogador presente na pool DEVE ter cobertura salarial explícita** (validado de forma bloqueante na UI e no backend/deploy, sem piso mínimo fixo de OVR — faixa `1..99`, conforme Premissa #10). Diretriz global registrada como Premissa #11 em `docs/ai/plano-micro-auditoria.md` e em `docs/ai/catalogo-de-regras.md` (`DRF-OVR-01`, `FIN-SAL-01`).

2. **Pré-Alocações Órfãs ou Fora da Pool como Erro Bloqueante no Passo 01 — Opção (a) (`A04-04`):**
   - Pré-alocações vinculadas a clube desmarcado (`clube inativo`) ou a jogador desmarcado da pool (`fora da base`) passam a ser **erro bloqueante (`error`) já no Passo 01**, alinhando Passo 01, Passo 05, Passo 06 e Backend e eliminando o descarte silencioso em `buildDeployFederationApiPayload`.
   - Os cards de pré-alocação exibirão badge visual explícito (*"Fora da base"* / *"Clube inativo"*) com ações rápidas (*"Re-incluir na base"* e *"Remover vínculo"*), evitando perda acidental em desmarcações.
   - No backend (`DeployFederationUseCase`), revalidar também `overallRules` e `checkInitialDraftSetupFeasibility` no modo `post_deploy`.

3. **Default Inicial de Clubes (`16`) & Inicialização Automática Adaptativa do Passo 02 (`A04-05`, acoplamento `A05`/`A11`):**
   - **Padrão inicial ao abrir o Passo 01:** **`16` clubes** (mantendo o mínimo editável em **`2` clubes**, conforme Premissa #2).
   - **Inicialização automática no Passo 02** (enquanto o Passo 02 ainda não tiver sido customizado manualmente pelo admin): calcula a(s) divisão(ões) iniciais a partir do total `N` de clubes selecionados no Passo 01:
     - **`N <= 20`:** inicializa em **1 divisão única** com `N` clubes.
     - **`N > 20`:** divide automaticamente de forma equilibrada em `Math.min(5, Math.ceil(N / 20))` divisões (mantendo `<= 20` clubes/divisão até `N = 100` e `5` divisões equilibradas de `21..28` clubes para `N = 101..140`, sempre respeitando `MAX_DIVISIONS = 5` e `MAX_CLUBS = 32` — *refinado na `A05` Decisão #5 / Premissa #12*, distribuindo eventual resto nas divisões superiores: ex. `21 → 11 e 10`, `24 → 12 e 12`, `32 → 16 e 16`, `40 → 20 e 20`), permanecendo totalmente editável manualmente pelo admin.

4. **Cota Mínima `>= 1` por Setor Tático (`GK / DEF / MID / FWD`) (`A04-06`):**
   - Padronizar **`>= 1` atleta em cada um dos 4 setores (`GK`, `DEF`, `MID`, `FWD`)** como regra obrigatória também em `validateDraftSetup` (fonte única de verdade alinhada ao stepper do Passo 01, ao Passo 05 e ao DTO `@Min(1)` do backend), refletindo a realidade do PES 6.

5. **Troca de `.opt` no Passo 01 com Customizações & Regras de OVR Incompatíveis (`A04-10`):**
   - **(a) Confirmação explícita:** ao importar outro `.opt` customizado ou clicar em *"Usar Padrão"*, exibir diálogo de confirmação sempre que já houver pré-alocações ou seleções customizadas feitas pelo organizador.
   - **(b) Sem heurística de recálculo automático de faixas:** se o novo `.opt` possuir range de OVR incompatível com as regras configuradas, **manter as regras acusando erro** e **não** oferecer recálculo automático heurístico (evitando intervalos distorcidos ou desalinhamento com cotas e `DRF-FIN-01`). Exibir claramente na mensagem de erro o **range real (`min..max`) de OVR do `.opt` importado** para o admin ajustar manualmente, podendo oferecer no máximo uma ação determinística para **remover/limpar as faixas incompatíveis de OVR**.

6. **Auto-Save no Passo 01 & Navegação Livre no `WizardStepHeader` — Opção (a) (`A04-01`, acoplamento `A05`–`A11`):**
   - Adicionar **auto-persistência em `sessionStorage`** no Passo 01 para nunca perder edições em recarregamentos ou trocas de etapa.
   - Manter **navegação livre** pelos links do `WizardStepHeader`, exibindo **indicador visual de pendência** nos passos inválidos, **bloqueando o deploy no Passo 06** sempre que houver qualquer erro em qualquer etapa, e garantindo que todos os passos posteriores tratem com segurança estados incompletos vindos de passos anteriores.

7. **Alinhamento Unificado de Faixas de OVR — Cota Mínima Garantida + Vagas Livres + Proteção de Excedente Global (`A04-08`, acoplamento `A04-04`/`A11`/`A14`, confirmado em 2026-12-24):**
   - **Semântica única em toda a stack (`DRF-OVR-01`, `DRF-VIA-01`, `DRF-VIA-02`):** faixas de Overall (obrigatoriamente disjuntas pela Premissa #11) funcionam sempre como **cota mínima garantida + vagas livres** no Modal de Alocação Direta (Passo 01), em `validateDraftSetup` (Passo 01 — removendo o teto rígido `inRangeCount > rule.quantity` de `draft-setup-validation.ts:533-542`), no sorteio/preview (Passo 05), na Sala de Draft/Leilão ao vivo (`@repo/draft-core`) e no `DeployFederationUseCase` (`pre_deploy` e `post_deploy`), centralizando o cálculo em **função pura compartilhada em `@repo/draft-core`**.
   - **Cálculo de vagas livres de OVR do clube alvo** *(algebricamente equivalente a `remainingSlots >= sum(pendingMinQuotas)` para faixas disjuntas)*:
     - `vagasLivresOvr = tamanhoElenco - soma(cotaMinimaDeTodasAsFaixas)` (ex.: `20 - 16 = 4`).
     - `excedentesUsadosPeloClube = soma(Math.max(0, vinculadosDoClubeNaFaixa - cotaFaixa))` para todas as faixas configuradas `+` eventuais vinculados fora de todas as faixas.
     - `vagasLivresRestantes = vagasLivresOvr - excedentesUsadosPeloClube`.
     - Enquanto `vagasLivresRestantes > 0`, o clube pode exceder qualquer faixa já cumprida (ou escolher fora das faixas) consumindo suas vagas livres; assim que `vagasLivresRestantes === 0`, todos os vínculos manuais restantes do clube passam a ser obrigados a preencher exclusivamente as faixas de OVR ainda pendentes.
   - **Proteção de excedente global da pool (anti-deadlock entre clubes) + guarda 2D `Posição × OVR`:**
     - Ao tentar vincular um atleta extra em uma faixa `F` na qual o clube já bateu a cota mínima (`vinculadosDoClubeNaFaixa >= cotaFaixa`), exigir **`excedenteGlobalRestante(F) > 0` antes do vínculo** (permanecendo `>= 0` após o vínculo), onde:
       `excedenteGlobalRestante(F) = poolTotalNaFaixa(F) - soma_todos_os_clubes(Math.max(cotaFaixa(F), vinculadosDoClubeNaFaixa(F)))`.
     - Complementar com **`checkInitialDraftSetupFeasibility`** (`@repo/draft-core`) em `validateDraftSetup`, Passo 05, `DeployFederationUseCase` (`post_deploy`) e validação final do modal para cobrir também o caso combinatório 2D `Posição × OVR` (quando existe sobra marginal na faixa `F`, mas os atletas restantes daquela faixa não atendem às vagas posicionais abertas dos demais clubes).
   - **Coerência com Cotas por Posição/Setor:** no Passo 01 atual, `tamanhoElenco === GK + DEF + MID + FWD` (soma exata, sem vagas livres de posição), portanto as cotas por setor continuam atuando em paralelo como limite exato por setor; caso futuras evoluções permitam `soma(cotasPosicao) < tamanhoElenco`, aplicar exatamente a mesma lógica de cota mínima + vagas livres + proteção de excedente global por setor. Em modo de edição (`isEditing`), calcular tudo sobre `otherAllocations + selectedPlayers` e bloquear `"Salvar Alterações"` se o estado resultante violar alguma regra.
   - **Consistência com Passo 05 e Backend:** tanto o preview/sorteio `balanced_auto` do Passo 05 (`draft-engine.ts`) quanto a revalidação autoritativa no servidor (`DeployFederationUseCase` em `pre_deploy` e `post_deploy`) devem aceitar clubes com pré-alocações excedentes dentro dessas regras — descontando primeiro as pré-alocações das cotas mínimas (`Math.max(0, cota - jaVinculados)`) e contabilizando o excedente pré-alocado como consumo de `vagasLivresOvr` daquele clube antes de sortear/liberar o restante do elenco.
   - **Ajustes obrigatórios de UI, feedback e copy no Modal e no Passo 01:**
     - **Painel `FAIXAS DE OVERALL` (`OverallDistributionStats`):** remover o rótulo enganoso **`LOTADA 2/2`** em vermelho quando a faixa apenas atingiu a cota mínima e ainda aceita excedentes via vaga livre; exibir progresso claro (**`COTA OK 2/2`** em verde/neutro ao bater o mínimo e **`3/2 (+1 livre)`** quando estiver consumindo vaga livre); exibir explicitamente no resumo do clube alvo o indicador **`Vagas livres de OVR: X/Y`** decrementando em tempo real (sinalizando quando acabarem os coringas e o clube passar a exigir apenas faixas pendentes).
     - **Mensagens de bloqueio precisas por jogador (`PlayerPoolSelector` / `getPlayerBlockReason`):**
       - Elenco cheio: `"Elenco completo (20/20 atletas)."` (usando o `tamanhoElenco` real).
       - `vagasLivresRestantes === 0` e faixa já cumprida (ou fora das faixas pendentes): `"Vagas livres esgotadas — selecione atletas das faixas de OVR ainda pendentes."`
       - `excedenteGlobalRestante(F) === 0` e faixa já cumprida: `"Sem excedente na pool para OVR 90–99 — os demais clubes precisam dos atletas restantes."` (usando o intervalo real `min–max`).
       - Bloqueio posicional / setor: manter mensagem específica indicando a cota do setor (e, se falhar só a guarda conjunta 2D `Posição × OVR`, informar explicitamente o impasse combinado).
     - **Copy dos cards e modal no Passo 01 (`OverallDistributionManager` / `CreateOverallDistributionRuleModal`):** ajustar `"2 atletas por time"` / `"2/clube"` para **`"Mín. 2 atletas/time"`** (e explicitar no badge superior **`"4 livres (qualquer OVR)"`**), alinhando a comunicação visual com o comportamento real do motor de sorteio, draft/leilão e alocação direta.
