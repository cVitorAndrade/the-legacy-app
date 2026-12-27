# Micro-Auditoria `A11` — Wizard Passo 05 (`draft`) + Passo 06 (`review`) + `DeployFederationUseCase` Completo

- **Status:** `validado`
- **Trilha:** T2 — Wizard de Criação & Deploy
- **Data da auditoria:** 2026-12-22
- **Regime:** Somente leitura de código (zero alterações em código de produção ou migrações)
- **Resumo de achados:** **18 achados** (`5 CRÍTICA` · `8 ALTA` · `4 MÉDIA` · `1 BAIXA`)

---

## 1. Escopo Auditado (Leitura Integral Linha a Linha)

### Frontend — Passo 05 (`draft`: Regras do Draft, Simulador & Validação)
- `apps/web/app/app/federations/new/draft/page.tsx`
- `apps/web/app/app/federations/new/draft/_components/draft-types.ts`
- `apps/web/app/app/federations/new/draft/_components/draft-engine.ts`
- `apps/web/app/app/federations/new/draft/_components/draft-engine.test.ts`
- `apps/web/app/app/federations/new/draft/_components/draft-validation.ts`
- `apps/web/app/app/federations/new/draft/_components/use-draft-wizard.ts`
- `apps/web/app/app/federations/new/draft/_components/draft-wizard.tsx`
- `apps/web/app/app/federations/new/draft/_components/draft-context-bar.tsx`
- `apps/web/app/app/federations/new/draft/_components/draft-mode-section.tsx`
- `apps/web/app/app/federations/new/draft/_components/draft-order-balance-section.tsx`
- `apps/web/app/app/federations/new/draft/_components/draft-turn-rules-section.tsx`
- `apps/web/app/app/federations/new/draft/_components/draft-simulator-section.tsx`
- `apps/web/app/app/federations/new/draft/_components/draft-summary-sidebar.tsx`

### Frontend — Passo 06 (`review`: Identidade, Vínculo, Dossiê, Manifesto, Sign-off & Deploy)
- `apps/web/app/app/federations/new/review/page.tsx`
- `apps/web/app/app/federations/new/review/_components/review-types.ts`
- `apps/web/app/app/federations/new/review/_components/review-validation.ts`
- `apps/web/app/app/federations/new/review/_components/review-validation.test.ts`
- `apps/web/app/app/federations/new/review/_components/use-review-wizard.ts`
- `apps/web/app/app/federations/new/review/_components/review-wizard.tsx`
- `apps/web/app/app/federations/new/review/_components/review-readiness-bar.tsx`
- `apps/web/app/app/federations/new/review/_components/review-identity-section.tsx`
- `apps/web/app/app/federations/new/review/_components/review-club-assignment-section.tsx`
- `apps/web/app/app/federations/new/review/_components/review-dossier-accordion.tsx`
- `apps/web/app/app/federations/new/review/_components/review-manifest-section.tsx`
- `apps/web/app/app/federations/new/review/_components/review-signoff-section.tsx`
- `apps/web/app/app/federations/new/review/_components/review-summary-sidebar.tsx`
- `apps/web/app/app/federations/new/review/_components/deploy-confirm-dialog.tsx`
- `apps/web/app/app/federations/new/review/_components/review-deploy-success.tsx`

### Ponte Web → API, Shared Wizard & Core Compartilhado
- `apps/web/lib/federations.api.ts` e `apps/web/lib/federations.api.test.ts`
- `apps/web/app/app/federations/new/_shared/{wizard-steps.ts,wizard-step-header.tsx,use-active-opt-catalog.ts}`
- `apps/web/app/app/federations/_shared/{club-assignment.ts,federation-invites-store.ts}`
- `packages/draft-core/src/{draft-types.ts,draft-engine.ts,draft-feasibility-solver.ts,draft-room-rules.ts}`

### Backend Deploy, Persistência & Consumo Downstream
- `apps/api/src/modules/federation/infrastructure/http/controllers/{federation.controller.ts,federation.controller.spec.ts}`
- `apps/api/src/modules/federation/infrastructure/http/dtos/{deploy-federation-request.dto.ts,deploy-federation-request.dto.spec.ts}`
- `apps/api/src/modules/federation/application/use-cases/deploy-federation/{deploy-federation.use-case.ts,deploy-federation.use-case.spec.ts}`
- `apps/api/src/modules/federation/domain/entities/federation.entity.ts`
- `apps/api/src/modules/federation/domain/enums/federation.enum.ts`
- `apps/api/src/modules/federation/application/errors/{invalid-deploy-manifest.error.ts,federation-slug-already-exists.error.ts,federation-invite-conflict.error.ts}`
- `apps/api/src/modules/federation/infrastructure/database/prisma/mappers/prisma-federation.mapper.ts`
- `apps/api/src/modules/federation/infrastructure/database/prisma/repositories/{prisma-federation.repository.ts,prisma-federation-invite.repository.ts}`
- `apps/api/src/modules/season/application/use-cases/create-season/create-season.use-case.ts`, `apps/api/src/modules/season/domain/entities/season.entity.ts`, `apps/api/src/modules/season/domain/enums/season-status.enum.ts`
- `apps/api/src/modules/club/application/use-cases/provision-season-clubs/provision-season-clubs.use-case.ts`
- `apps/api/src/modules/finance/application/use-cases/initialize-club-financial-accounts/initialize-club-financial-accounts.use-case.ts`
- `apps/api/src/modules/draft/application/services/draft-state-assembler.service.ts`
- `apps/api/src/shared/domain/federation/federation-visibility.policy.ts`
- `apps/api/src/shared/infrastructure/http/security.module.ts`, `apps/api/src/app.module.ts`
- `packages/database/prisma/schema.prisma`, migrações SQL de `federations`/`seasons` e `docs/ai/{plano-micro-auditoria.md,produto-e-dominio.md,catalogo-de-regras.md}`

---

## 2. Conformidades & Pontos Fortes Verificados

- **Compartilhamento real via `@repo/draft-core`:** o Passo 05 importa `draft-types.ts` e `draft-engine.ts` diretamente de `@repo/draft-core`, com PRNG Mulberry32 determinístico, ordenação canônica invariante à ordem de entrada e validação de viabilidade conjunta `Posição × Faixa de OVR` (`checkInitialDraftSetupFeasibility` com Min-Cost Max-Flow) tanto no cliente quanto no core.
- **Proteção contra duplo clique no frontend (`deployInFlightRef`) e estado `isLoadingSnapshot` no Passo 06:** `useReviewWizard` guarda `deployInFlightRef` para evitar double-submit no botão de confirmação e já bloqueia o deploy enquanto o snapshot `.opt` customizado estiver carregando ou com erro (`ReviewSummarySidebar` exibe `"Sincronizando OPT..."` / `"OPT Indisponível"`).
- **Atomicidade transacional e recálculo canônico de OVR/salários no `DeployFederationUseCase`:** toda a escrita (`Federation`, `FederationMember`, `Season`, `CompetitionSeries/Competitions/Stages/Rules`, `Players`, `Clubs/SeasonClubs/ClubPlayers`, `ClubFinancialAccounts` + lançamento `#1 opening_balance`, `SquadGamePlans`, `FederationInvite`, `AuditLog` e `OutboxEvent`) ocorre em uma única transação via `TransactionManagerService`, com tratamento explícito de corrida `P2002` de `slug` em `PrismaFederationRepository`.
- **Auto-save de identidade já presente no Passo 06 e acessibilidade cuidada:** `useReviewWizard` já persiste `step6Review` reativamente após hidratação concluída; `DraftOrderBalanceSection` inclui anúncios de screen reader completos para o `Sortable`, e ambos os passos expõem `aria-live`, `scrollIntoView` com `prefers-reduced-motion` e foco acessível.

---

## 3. Achados Numerados (`A11-01`–`A11-18`)

### CRÍTICA

#### `A11-01` — Estado impossível `active_season` + Draft Pós-Deploy/Interativo e bypass de `pre_deploy` sem `rosterSnapshot` (ou com modo interativo) criam federações "zumbis" com elencos vazios
- **Severidade:** `CRÍTICA`
- **Camada:** `Domínio + API + UI`
- **Regra(s):** `DRF-VAL-02`, `DRF-CFG-01`, `SQD-TAC-01`, `FED-MEM-08`
- **Arquivos e linhas:**
  - `apps/api/src/modules/federation/application/use-cases/deploy-federation/deploy-federation.use-case.ts:625-685, 790-812, 916-955`
  - `apps/api/src/modules/season/domain/enums/season-status.enum.ts:11-18`
  - `apps/api/src/shared/domain/federation/federation-visibility.policy.ts:55-69`
  - `apps/api/src/modules/draft/application/services/draft-state-assembler.service.ts:618-624`
  - `apps/web/app/app/federations/new/review/_components/review-validation.ts:563-625`
- **Comportamento atual:**
  1. **`launchMode: "active_season"` + draft pós-deploy ou interativo (`snake` / `position_snake` / `opening_auction` / `balanced_auto + post_deploy`):** nem `validateReviewAudit` (Passo 06, que só alerta para `pre_deploy` com seed aberta nas linhas `563-586`) nem `DeployFederationUseCase` bloqueiam essa combinação. O backend cria `Season` com `status = 'active'` (`deriveSeasonStatusFromLaunchMode`) sem provisionar elencos (`ClubPlayer` vazio além das pré-alocações, zero `SquadGamePlan`). Em seguida, `deriveIsLiveDraftPending` retorna **`false`** porque checa `if (!season || season.status !== 'draft') return false` — deixando a federação em temporada ativa sem elencos e com o draft considerado encerrado!
  2. **`balanced_auto + pre_deploy` sem `rosterSnapshot` (`null` ou omitido):** `deploy-federation.use-case.ts:625-629` calcula `hasPreDeployAutoRoster = ... && Boolean(request.draft.rosterSnapshot)`. Quando `rosterSnapshot` é `null`, o deploy **não falha**: cria 0 `ClubPlayer` sorteados, pula `InitializeClubSquadGamePlansUseCase` e ainda assim `deriveIsLiveDraftPending` retorna `false`!
  3. **Modos interativos com `executionTiming: "pre_deploy"` e `rosterSnapshot` em `post_deploy`:** `DeployDraftDto` e `DeployFederationUseCase` aceitam `snake`/`position_snake`/`opening_auction` com `executionTiming: "pre_deploy"` (sem erro), e ignoram silenciosamente se um cliente enviar `rosterSnapshot` em `post_deploy`.
- **Comportamento esperado:**
  - Bloquear com `INVALID_DEPLOY_MANIFEST` no `DeployFederationUseCase` (e erro bloqueante no Passo 06):
    - qualquer modo interativo (`!== 'balanced_auto'`) com `executionTiming === 'pre_deploy'`;
    - `balanced_auto + pre_deploy` sem `rosterSnapshot` completo e válido (e rejeitar `rosterSnapshot !== null` fora de `balanced_auto + pre_deploy`);
    - `launchMode === 'active_season'` quando o draft for pós-deploy/interativo (e confirmar na Dúvida #1 se também bloqueia `club_draw` e `pre_deploy` com seed aberta).

---

#### `A11-02` — Ausência total de validação financeira de `opening_auction` (`DRF-FIN-01`), conflito com `FIN-VAL-01` (`openingBidByOvrReference: true` com Tabela OVR desligada) e bypass de `DRF-OVR-01` / `DRF-VIA-02` + OVR obsoleto no Backend Deploy
- **Severidade:** `CRÍTICA`
- **Camada:** `UI + API + Domínio`
- **Regra(s):** `DRF-FIN-01`, `FIN-VAL-01`, `DRF-OVR-01`, `DRF-VIA-02`, `fonte-unica-de-regras`, Premissas #3, #11 e #16
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/draft/_components/use-draft-wizard.ts:127-134`
  - `apps/web/app/app/federations/new/draft/_components/draft-turn-rules-section.tsx:161-171`
  - `apps/web/app/app/federations/new/draft/_components/draft-validation.ts:352-375, 680-760`
  - `packages/draft-core/src/draft-types.ts:337`
  - `packages/draft-core/src/draft-room-rules.ts:413-427`
  - `apps/web/app/app/federations/new/review/_components/review-validation.ts:110-165, 520-650`
  - `apps/api/src/modules/federation/application/use-cases/deploy-federation/deploy-federation.use-case.ts:435-455, 550-685, 892`
- **Comportamento atual:**
  1. **Zero validação financeira de `opening_auction` nos Passos 05, 06 e Deploy (`DRF-FIN-01`):** `step3StorageSchema` em `use-draft-wizard.ts:127-134` lê apenas `currencySymbol` do Passo 03 (ignora orçamentos por clube/divisão, `ovrReferenceValueEnabled`/`Tiers`, `salaryCap` e piso mínimo). Nem `validateDraftConfig`, nem `validateReviewAudit`, nem `DeployFederationUseCase` validam clube a clube `orcamentoInicial >= minSquadSize * pisoMinimoLeilao` + cotas `overallRules`, permitindo publicar federações financeiramente inviáveis (ex.: 60M exigindo 4 atletas 90+ ou orçamento `0`).
  2. **Conflito direto com `FIN-VAL-01` (`openingBidByOvrReference`):** `createInitialDraftConfig` nasce com `openingBidByOvrReference: true`, enquanto o Passo 03 nasce com `ovrReferenceValueEnabled: false` (Premissa #16). `DraftTurnRulesSection:161-171` mantém o toggle habilitado mesmo com a tabela OVR desligada, empurrando o leilão ao vivo para a tabela hardcoded proibida em `computeOpeningBidByOvr` (`1M..14M`), e não expõe o piso fixo (`>= 0`) nem o fator `%` (`10%..100%`, default `50%`).
  3. **Sobreposição de `overallRules` apenas `warning` no Passo 05 e não bloqueada no Deploy (`DRF-OVR-01`):** `draft-validation.ts:352-375` emite `DRAFT_OVERALL_OVERLAP` como `severity: "warning"` (contrariando Premissa #11), e `DeployFederationUseCase:435-455` nunca verifica se as faixas são disjuntas.
  4. **Deploy omite `DRF-VIA-02`, oferta posicional/OVR da pool e usa OVR obsoleto do snapshot:**
     - `DeployFederationUseCase` nunca valida se a pool possui atletas suficientes por posição (`GK/DEF/MID/FWD`) nem por `overallRules`, nunca chama `checkInitialDraftSetupFeasibility` (`@repo/draft-core`) e não valida se pré-alocações em `post_deploy` inviabilizam fechar `overallRules` ou posições.
     - Na linha `660`, ao revalidar `overallRules` do `rosterSnapshot`, o Deploy lê `optPlayer.overall` (cache bruto do snapshot) em vez do OVR canônico recalculado (`calculatePes6Overall`, usado na linha `892` para salários) — bug comprovado no próprio `deploy-federation.use-case.spec.ts:87, 643`, onde jogadores de atributos 80 (OVR real `>= 79`) passam na regra `45–60` por causa do `overall: 50` obsoleto!
- **Comportamento esperado:**
  - Integrar o validador único de viabilidade financeira `DRF-FIN-01` (clube a clube) nos Passos 03, 05, 06 e `DeployFederationUseCase`.
  - Alinhar `openingBidByOvrReference` ao `ovrReferenceValueEnabled` do Passo 03 (`FIN-VAL-01`), desabilitando-o quando a tabela OVR estiver desligada (erro bloqueante se stale) e adotando piso fixo `>= 0` ou fator `%` (`10%..100%`, default `50%`).
  - Promover `DRAFT_OVERALL_OVERLAP` a `error` bloqueante na UI e no Deploy (`DRF-OVR-01`).
  - Executar `checkInitialDraftSetupFeasibility` + checagens posicionais/OVR usando **sempre o OVR canônico recalculado** no `DeployFederationUseCase` antes da transação.

---

#### `A11-03` — Contratos quebrados entre Passo 05 (`DraftConfig`) e Sala de Draft Real: controles fantasmas/divergentes no Wizard, corrupção silenciosa em `DraftStateAssemblerService`, `seed` sem `@IsNotEmpty()` e `rawConfig` opaco
- **Severidade:** `CRÍTICA`
- **Camada:** `UI + API + Domínio (@repo/draft-core)`
- **Regra(s):** `DRF-CFG-01`, `DRF-QUO-01`, `DRF-OVR-01`, `DRF-TMO-01`, `PLT-TIM-01`, `fonte-unica-de-regras`, Premissa #10
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/draft/_components/draft-turn-rules-section.tsx:35-52, 83-190`
  - `apps/api/src/modules/draft/application/services/draft-state-assembler.service.ts:154-187, 267-325, 448-450`
  - `apps/api/src/modules/draft/application/services/draft-room-orchestrator.service.ts:1604`
  - `apps/api/src/modules/federation/infrastructure/http/dtos/deploy-federation-request.dto.ts:531-557`
  - `packages/draft-core/src/draft-types.ts:11, 333-337`
  - `packages/draft-core/src/draft-room-rules.ts:3170`
- **Comportamento atual:**
  1. **`pickTimerSeconds` vs `auctionLotTimerSeconds`:** em `opening_auction`, `DraftTurnRulesSection:88-90` rotula `pickTimerSeconds` como *"Tempo base por lote de abertura"* (`30s..600s`, default `120s`). Porém, no backend (`draft-state-assembler.service.ts:308-314` e `draft-room-orchestrator.service.ts:1604`), o relógio do lote lê **`auctionLotTimerSeconds`** (nunca enviado pelo Wizard → cai sempre no fallback hardcoded **`45s`**), enquanto `pickTimerSeconds` governa apenas o tempo de nomeação! Os demais parâmetros do leilão de abertura (`minBidIncrement = 500_000`, `minReservePerRemainingSlot = 1_000_000`, `auctionAntiSnipingWindowSec = 10`, `auctionAntiSnipingExtensionSec = 15`) também são 100% invisíveis no Passo 05.
  2. **`pauseTimerOutsideHours` (hardcoded `00h–08h BRT`) e `allowPickTrading` são 100% fantasmas:** exibidos e persistidos no Passo 05, mas `draft-state-assembler.service.ts:448-449` hardcoda literalmente `pauseTimerOutsideHours: false, allowPickTrading: false` e o backend nunca os implementa. Ainda por cima, `(BRT)` viola `PLT-TIM-01` / `Federation.timezone`.
  3. **`timeoutPolicy: "skip_turn"` é uma opção fantasma contraditória:** na sala real (`DRF-TMO-01`, `draft-room-rules.ts:3170`), `"skip_turn"` executa exatamente o mesmo comportamento de `"auto_pick_best_fit"` (auto-pick do melhor OVR elegível), gerando apenas um warning na UI pedindo para trocar. E em `opening_auction`, o bloco de `timeoutPolicy` usa copy de pick normal sem esclarecer que se aplica à nomeação.
  4. **`DraftStateAssemblerService` corrompe silenciosamente regras válidas salvas no Deploy:**
     - `positionCounts` (`draft-state-assembler.service.ts:154-159`): restringe `goalkeepers` a `1..5`, `defenders` a `2..12`, `midfielders` a `2..12` e `forwards` a `1..10`, enquanto Passo 01, Passo 05 e `DeployPositionCountsDto` aceitam **`1..32`** por setor (soma `11..32`, `DRF-QUO-01`). Se o organizador salvar `1 DEF`, `6 GK` ou `13 MID`, a sala de draft silenciosamente **descarta o valor** e aplica fallback (`6`, `2`, `6`)!
     - `overallRules[i].range.min` (`draft-state-assembler.service.ts:183`): faz `readInt(item['range'], 'min', 70, 40, 99)`, violando **Premissa #10 (`1..99`)** e reescrevendo silenciosamente qualquer regra com `min < 40` para `70`!
  5. **`surplusPolicy` (`auction_pool | free_agents | excluded`) sem efeito operacional:** é gravado no JSON, mas ao concluir o draft o backend não diferencia o destino dos excedentes (todos permanecem igualmente sem `ClubPlayer`).
  6. **Divergência de `seed` e ausência de validação de `draft.rawConfig`:** o front limita `MAX_DRAFT_SEED_LENGTH = 40`, mas `DeployDraftDto:544` usa `@MaxLength(64)` **sem `@IsNotEmpty()`** (aceitando `seed: ""` ou `"   "`), e `DeployDraftDto.rawConfig` (`@IsObject()`) aceita qualquer JSON arbitrário sem schema estrito.
- **Comportamento esperado:**
  - Alinhar os controles do Passo 05 ao motor real (ver Dúvida #2: cortar `pauseTimerOutsideHours`/`allowPickTrading`/`skip_turn` ou implementá-los; separar claramente `pickTimerSeconds` vs `auctionLotTimerSeconds` + parâmetros do leilão de abertura; definir semântica de `surplusPolicy`).
  - Corrigir `DraftStateAssemblerService` para aceitar `1..32` por setor (soma `11..32`) e `1..99` em `overallRules`.
  - Padronizar `seed` (`1..40` chars, `@IsNotEmpty()`, trim) e validar schema estrito de `draft.rawConfig` no DTO/Deploy.

---

#### `A11-04` — Piso `min(60)` no `step1StorageSchema` dos Passos 05 e 06 descarta silenciosamente TODO o Passo 01 sob Premissa #10 (`1..99`), e Passo 05 sofre perda de edições + corrupção de `.opt` customizado
- **Severidade:** `CRÍTICA`
- **Camada:** `UI`
- **Regra(s):** `Premissa #10`, `DRF-OVR-01`, `estados-de-interface`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/draft/_components/use-draft-wizard.ts:81-82, 650-730, 910-965`
  - `apps/web/app/app/federations/new/review/_components/use-review-wizard.ts:116-117, 136-520, 990-1042`
  - `apps/web/app/app/federations/new/draft/_components/draft-context-bar.tsx:83-89`
  - `apps/web/app/app/federations/new/draft/_components/draft-summary-sidebar.tsx:480-492`
- **Comportamento atual:**
  1. **Armadilha de `min(60)` em ambos os passos (`use-draft-wizard.ts:81-82` e `use-review-wizard.ts:116-117`):** ambos definem `overallRules[].range.min/max: z.number().int().min(60).max(99)`. Se o organizador salvar no Passo 01 qualquer faixa OVR com `min < 60` (ex.: `45–65`, garantido pela Premissa #10), `step1StorageSchema.safeParse(...)` **falha por inteiro** e o bloco `if (parsed.success)` é ignorado — descartando silenciosamente **todo o Passo 01** (`.opt`, clubes, pool, cotas, pré-alocações) nos Passos 05 e 06 sem exibir nenhum erro!
  2. **Schemas duplicados e obsoletos no Passo 06 (`use-review-wizard.ts:136-520`):** o Passo 06 mantém cópias locais dos schemas de todos os 5 passos anteriores (ainda exigindo campos já removidos nas `A05`–`A10`, como `promotionPlayoffSlots`, `calendarMode`, `seasonRolloverMode: "reset"`, `approvalMode: "auto_immediate"`, `releaseClauseEnabled`). Qualquer divergência de shape faz `safeParse` falhar silenciosamente e reverter o passo inteiro aos presets padrão!
  3. **Passo 05 sem auto-save e ignorando `isLoadingSnapshot`/`snapshotLoadError`:** `use-draft-wizard.ts:650` ignora `isLoadingSnapshot` e `snapshotLoadError` de `useActiveOptCatalog` — se falhar ao carregar um `.opt` customizado, o Passo 05 roda silenciosamente sobre o catálogo vanilla. Além disso, `useDraftWizard` grava no `sessionStorage` apenas ao clicar `"Avançar para Revisão & Deploy"`: navegar via `"Editar Base"`, `"Voltar ao Passo 04"` ou `WizardStepHeader` descarta todas as edições (modo, seed, trava, ordem manual).
  4. **Fallback silencioso de clubes/pool e descarte silencioso de pré-alocações órfãs:** `use-draft-wizard.ts:700-728`, `use-review-wizard.ts:1012-1040` e `federations.api.ts:266-283` filtram silenciosamente pré-alocações fora do catálogo/pool/clubes (contradizendo `A04`, onde pré-alocações órfãs devem ser erro explícito) e restauram clubes/jogadores padrão se o filtro resultar vazio.
- **Comportamento esperado:**
  - Alterar todos os validadores de `overallRules` para `1..99` e centralizar os schemas de leitura/escrita do Wizard em fonte única compartilhada por passo.
  - Implementar auto-save reativo em `useDraftWizard` e bloquear ações / exibir banner de erro quando `isLoadingSnapshot` ou `snapshotLoadError` ocorrerem no Passo 05 (alinhado ao Passo 06).
  - Não mascarar `selectedClubIds`/`selectedPlayerIds` vazios com defaults nem descartar silenciosamente pré-alocações inválidas em `federations.api.ts`.

---

#### `A11-05` — Distribuição sequencial cega de clubes nas divisões (diverge de `CMP-DIV-01` / Premissa #12 e entre Passo 05 e Deploy), ordem transacional errada no Deploy gravando IDs temporários e falta de limites no `DeployFederationRequestDto`
- **Severidade:** `CRÍTICA`
- **Camada:** `API + Domínio + UI`
- **Regra(s):** `CMP-DIV-01`, `CMP-CAL-02`, `FIN-VAL-01`, `MKT-TRF-02`, `fonte-unica-de-regras`, Premissas #12, #15, #16, #18
- **Arquivos e linhas:**
  - `apps/api/src/modules/federation/application/use-cases/deploy-federation/deploy-federation.use-case.ts:524-547, 778-821`
  - `packages/draft-core/src/draft-engine.ts:154-205`
  - `apps/web/app/app/federations/new/draft/_components/use-draft-wizard.ts:106-119, 738-756`
  - `apps/web/app/app/federations/new/review/_components/review-types.ts:363-373, 449-456`
  - `apps/api/src/modules/federation/infrastructure/http/dtos/deploy-federation-request.dto.ts:210-370, 440-481`
- **Comportamento atual:**
  1. **Divergência no mapeamento `clube → divisão` entre Passo 05 e Deploy (`CMP-DIV-01`):** `DeployFederationUseCase:524-547` fatia `selectedOptClubs` sequencialmente na ordem de `selectedClubIds` para preencher as divisões; já `use-draft-wizard.ts:703` constrói `setup.selectedClubs` filtrando `catalog.clubs` (na ordem do `.opt`, que pode diferir da ordem de `selectedClubIds`!) e `draft-engine.ts:154-205` fatia essa ordem! Com 2+ divisões e `clubOrderMode: "by_division"`, **os clubes atribuídos à Série A e Série B no sorteio do Passo 05 podem divergir dos clubes gravados na Série A e Série B no banco!**
  2. **Ordem transacional incorreta no Deploy (`CreateSeason` antes de provisionar competições e clubes):** `deploy-federation.use-case.ts:778-821` chama `createSeasonUseCase.execute(...)` gravando `setupConfig`, `financesConfig`, `operationsConfig` e `draftConfig` **antes** de `provisionSeasonCompetitionsUseCase` e `provisionSeasonClubsUseCase` gerarem os UUIDs reais. Consolidando os impactos de `A06`–`A10` e `A11`:
     - `financesConfig` persiste IDs temporários em `divisionBudgets`, `clubBudgets`, `positionPrizesByDivision`, `cupPrizesByCup` e `matchBonusOverridesByCompetition`;
     - `operationsConfig.transferWindows` persiste IDs temporários em `openCompetitionId`/`closeCompetitionId`;
     - `competitions[].scheduleConfig` persiste `startReferenceCompetitionId` temporário (e ainda singular, sem `startReferenceCompetitionIds[]`);
     - `setupConfig.preAllocatedPlayers` e `draftConfig.manualClubOrder` persistem `optClubIndex`/`optPlayerId` em string (obrigando `DraftStateAssemblerService:235-256` a traduzir em runtime).
  3. **Falta de tetos de segurança e limpeza de campos removidos no `DeployFederationRequestDto`:** `selectedClubIds` não tem `@ArrayMaxSize(140)`, `leagues` não tem `@ArrayMaxSize(5)`, `cups` não tem `@ArrayMaxSize(10)`, `clubsCount` não tem `@Max(32)`, `pointsWin/Draw/Loss` não têm `@Min(0) @Max(10)`, `promotionPlayoffSlots`/`relegationPlayoffSlots` ainda existem no DTO, e `finances.rawConfig`, `operations.rawConfig`, `draft.rawConfig` e `manifestSnapshot` são `@IsObject()` sem schema nem limite de tamanho.
- **Comportamento esperado:**
  - Adotar `clubIds: string[]` explícito por divisão (`CMP-DIV-01`, Premissa #12) no Passo 02, Passo 05 (`DraftDivisionContext` + `resolveClubOrder` + `computeDraftSnapshotFingerprint`), Passo 06 e `DeployLeagueDto`, validando partição exata e disjunta de `selectedClubIds`.
  - Pré-alocar ou atualizar os UUIDs reais das competições/séries/clubes antes de persistir `Season`, traduzindo todas as referências em `setupConfig`, `financesConfig`, `operationsConfig`, `draftConfig` e `scheduleConfig`, e validar cada sub-configuração com schemas estritos no backend.

---

### ALTA

#### `A11-06` — Ausência de `Idempotency-Key` em `POST /federations/deploy`, colisão fatal de `inviteCode` sem retry, falta de rate limit (`@Throttle`) e `manifestFingerprint`/`manifestSnapshot` confiados cegamente do cliente
- **Severidade:** `ALTA`
- **Camada:** `API + Segurança + Consistência`
- **Regra(s):** `consistencia-e-concorrencia`, `contratos-de-api`, `seguranca-de-aplicacao`
- **Arquivos e linhas:**
  - `apps/api/src/modules/federation/infrastructure/http/controllers/federation.controller.ts:40-62`
  - `apps/api/src/modules/federation/application/use-cases/deploy-federation/deploy-federation.use-case.ts:369-380, 759-770, 810-811, 957`
  - `apps/api/src/modules/federation/infrastructure/database/prisma/repositories/prisma-federation-invite.repository.ts:48-58`
  - `apps/api/src/shared/infrastructure/http/security.module.ts:24-45`
  - `apps/web/lib/federations.api.ts:248-255`
- **Comportamento atual:**
  1. **Sem idempotência (`Idempotency-Key`):** o deploy grava milhares de registros sob timeout de `30s` no cliente (`federations.api.ts:251`). Se ocorrer timeout de rede após commit no servidor e o usuário clicar novamente, o servidor rejeita com `409 FEDERATION_SLUG_ALREADY_EXISTS` em vez de devolver o recibo da criação já concluída.
  2. **Colisão de `inviteCode` reverte toda a transação:** `generateInviteCode()` gera um único código `LGCY-XXXX-XXXX` sem retry. Em caso de colisão na constraint `@unique` de `federation_invites.code`, `PrismaFederationInviteRepository.create` dispara `FederationInviteConflictError` (409) abortando todo o deploy.
  3. **Zero rate limit em `POST /federations/deploy`:** `SecurityModule` não possui `ThrottlerGuard` e o endpoint não tem `@Throttle`. Qualquer usuário autenticado pode disparar dezenas de deploys simultâneos de 5.000+ jogadores cada, causando exaustão de CPU/memória/conexões no PostgreSQL.
  4. **`manifestFingerprint` e `manifestSnapshot` sem verificação server-side:** o backend grava literalmente os valores enviados pelo cliente (`deploy-federation.use-case.ts:735, 810-811`) sem recomputar o hash nem verificar coerência com o payload real — um cliente pode gravar um `manifestSnapshot` forjado diferente das regras efetivamente provisionadas!
- **Comportamento esperado:**
  - Suportar `Idempotency-Key` no `POST /federations/deploy` (persistido em tabela/registro idempotente por usuário) devolvendo o mesmo `DeployedFederationReceipt` em retries seguros.
  - Gerar o código do convite inicial via loop com retry (ou serviço único `InviteCodeService` com checagem de unicidade).
  - Aplicar rate limit dedicado ao endpoint `POST /federations/deploy`.
  - Calcular `manifestFingerprint` (SHA-256) e construir o `manifestSnapshot` canônico **no servidor** a partir dos dados validados e normalizados.

---

#### `A11-07` — Remoção de `deployedFederation` quebra telas protótipo (`A17`–`A19`), apaga recibo no F5, deixa `"Voltar à Revisão"` em estado inconsistente e mantém CTA `"Testar Lobby de Vínculo"`
- **Severidade:** `ALTA`
- **Camada:** `UI`
- **Regra(s):** `estados-de-interface`, acoplamento `A11 → A17/A18/A19`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/review/_components/use-review-wizard.ts:1214-1240, 1413-1424, 1545-1554`
  - `apps/web/app/app/federations/new/review/_components/review-deploy-success.tsx:310-316, 359-413`
  - `apps/web/app/app/federations/_shared/federation-invites-store.ts:351-395`
- **Comportamento atual:**
  1. **Quebra das telas protótipo pós-deploy (`/standings`, `/matches`, `/training`, `/market`):** `use-review-wizard.ts:1420` apaga `WIZARD_STORAGE_KEYS.deployedFederation` imediatamente após o deploy real. Como essas 4 telas ainda carregam a federação via `resolveFederationScenarioClient` → `loadDeployedWizardScenario()` (que lê `WIZARD_STORAGE_KEYS.deployedFederation`), todas exibem **"Federação Não Encontrada"** para qualquer federação recém-publicada!
  2. **Botão `"Voltar à Revisão"` após deploy real cria estado inconsistente:** ao clicar em `"Voltar à Revisão"` (`review-deploy-success.tsx:361`), `state.snapshot` e `state.identity` (com o slug recém-publicado e os dois checkboxes de sign-off ainda marcados) reaparecem em memória mesmo com todos os 6 passos já apagados do `sessionStorage`. Clicar em `"Publicar Federação"` dá `409` (ou clona uma 2ª federação se o slug for editado), e clicar em `"Editar Passo 01..05"` abre o passo zerado nos presets padrão!
  3. **Copy de protótipo e lacuna de orientação pós-deploy:** `review-deploy-success.tsx:396` rotula o botão como **`"Testar Lobby de Vínculo"`** (linguagem de protótipo/sandbox em fluxo de produção), e o item *"Distribua o Option File ... antes do apito inicial da Rodada 01"* (`310-316`) não orienta sobre a **Sala de Draft** quando `draftMode !== "balanced_auto"` ou `executionTiming === "post_deploy"`.
- **Comportamento esperado:**
  - Remover o botão `"Voltar à Revisão"` após deploy real concluído (ver Dúvida #4a).
  - Renomear `"Testar Lobby de Vínculo"` para `"Abrir Lobby de Vínculo"` e exibir orientação/atalho adequado para a Sala de Draft quando houver draft pós-deploy.
  - Alinhar a estratégia de transição das telas protótipo (`A17`–`A19`) para lerem o contexto real da API `/dashboard` (ou manter ponte limpa até as Fases 5–6 — ver Dúvida #4b).

---

#### `A11-08` — Metadados hardcoded no Deploy (`connectionType`, `scheduleCadence`), contradição interna de `salariesEnabled`, falta de `Federation.timezone` (Premissa #15) e formatação de data travada em `America/Sao_Paulo`
- **Severidade:** `ALTA`
- **Camada:** `UI + API + Domínio + Banco`
- **Regra(s):** `PLT-TIM-01`, `CMP-CAL-02`, `FIN-SAL-01`, Premissa #15 (`A07`)
- **Arquivos e linhas:**
  - `apps/api/src/modules/federation/application/use-cases/deploy-federation/deploy-federation.use-case.ts:703-725, 875-876`
  - `apps/web/app/app/federations/new/review/_components/review-identity-section.tsx:96-306`
  - `apps/web/app/app/federations/new/review/_components/review-deploy-success.tsx:36-53`
  - `packages/database/prisma/schema.prisma:146-175`
- **Comportamento atual:**
  1. `deploy-federation.use-case.ts:721-723` grava hardcoded `connectionType: 'PES6J / Online'` (mesmo para `.opt` de PS2 ou ligas via Radmin/ZeroTier/offline) e `scheduleCadence: 'Semanal'` (ignorando `roundDateModel`/`roundDurationDays`/`roundOpeningWeekdays` da liga principal — já sinalizado em `A07`).
  2. **Contradição interna de `salariesEnabled` no mesmo método:** na linha `704`, `economyModel` testa `request.finances.rawConfig['salariesEnabled'] === true`, mas na linha `876` o cálculo salarial testa `request.finances.rawConfig['salariesEnabled'] !== false`! Se o campo vier omitido numa chamada direta à API, os jogadores nascem com salários cobrados (`!== false`) enquanto a federação é rotulada como `'Ledger Isolado'`!
  3. **`Federation.timezone` ausente (Premissa #15):** `schema.prisma` ainda não possui coluna `timezone`, o Wizard não possui seletor de fuso horário IANA (default `"America/Sao_Paulo"`), e `ReviewDeploySuccess:47` hardcoda `timeZone: "America/Sao_Paulo"` na exibição de `deployedAtIso`.
- **Comportamento esperado:**
  - Adicionar `Federation.timezone` (IANA, default `"America/Sao_Paulo"`) no banco, entidade, DTO e Wizard (confirmar passo na Dúvida #3a), usando-o na formatação de datas/horários.
  - Derivar `scheduleCadence` deterministicamente da liga principal (`A07`), definir origem de `connectionType` (Dúvida #3b) e unificar a leitura de `salariesEnabled` via schema tipado único.

---

#### `A11-09` — Dossiê do Passo 06 e Manifesto JSON omitem a maior parte das regras dos Passos 01–05, mantêm resíduo `releaseClauseEnabled` e calculam `manifestFingerprint` FNV-1a parcial
- **Severidade:** `ALTA`
- **Camada:** `UI + Domínio`
- **Regra(s):** `DRF-CFG-01`, `CMP-FMT-01`, `FIN-VAL-01`, `MAT-DIS-01`, `TRN-EVO-01`, `MKT-TRF-02`, Premissas #13–#18
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/review/_components/review-types.ts:138-206, 487-662`
  - `apps/web/app/app/federations/new/review/_components/review-dossier-accordion.tsx:207-690`
- **Comportamento atual:**
  1. **Manifesto e `fingerprint` cobrem apenas uma fração das regras:** `FederationDeployManifestPayload` (`review-types.ts:138-206`) omite:
     - **Passo 01:** `optSnapshotId`, lista de `selectedPlayerIds` e lista de `preAllocatedPlayers` (só inclui contagens — trocar todos os jogadores pré-alocados ou da pool gera o **exato mesmo `manifestFingerprint`**!);
     - **Passo 02:** `clubIds` por divisão, `pointsWin/Draw/Loss`, `tiebreakers`, regras da 2ª fase de `points_knockout`, `qualificationRules` e detalhes das copas (`groupsCount`, `advancePerGroup`, `knockoutLegs`, `finalLegs`, `seedingMode`, `awayGoalsRule`, `thirdPlaceMatch`) e todo `scheduleConfig`;
     - **Passo 03:** ~75% de `FinancesConfig` (valores de orçamento, `ovrSalaryTiers`, `ovrReferenceValueEnabled`/`Tiers`, bônus, prêmios por posição/copa/individuais, `balanceCap`, `seasonInjection`, `balanceVisibility`, taxas/reembolsos);
     - **Passo 04:** 100% da Disciplina (`yellowCardsThreshold`, `redCardSuspensionMatches`, `cardCountScope`), prazos/W.O. (`postRoundGraceHours`, `woDefaultWinnerGoals`, `woFineAmount`), detalhes de Treinos (`trainingAllowStats`, `trainingAllowSpecialSkills`, `trainingAllowPositions`, `trainingClubSlotLimit`, `maxAttributeCap`), detalhes de Mercado (janelas, piso mínimo, leilões, empréstimos) — **mantendo o resíduo morto `releaseClauseEnabled`** (`review-types.ts:192, 636`);
     - **Passo 05:** `pickTimerSeconds`, `timeoutPolicy`, `allowPostDeployReroll`, `maxPostDeployRerolls`, `divisionPriority`, `manualClubOrder`, `openingBidByOvrReference`.
  2. **Dossiê (`ReviewDossierAccordion`) omite regras críticas antes da assinatura final:** não mostra `overallRules` nem quem são os pré-alocados (Passo 01); não mostra `leagueFormat`, distribuição de clubes, qualificação de copas nem calendário (Passo 02); não mostra tabela OVR, prêmios individuais nem visibilidade de saldo (Passo 03); omite 100% da Disciplina, W.O./multa, propostas/trocas e detalhes de treinos (Passo 04); omite timer, timeout e regras de leilão de abertura (Passo 05).
- **Comportamento esperado:**
  - Remover `releaseClauseEnabled` do Manifesto.
  - Incluir todos os blocos normativos dos Passos 01–06 no Manifesto canônico e computar o `manifestFingerprint` via **SHA-256** (com autoridade no servidor).
  - Enriquecer os 5 itens do `ReviewDossierAccordion` para cobrir de forma concisa todas as regras decisivas antes do sign-off.

---

#### `A11-10` — `respectDivisionsOnDraw: true` enviado com 1 divisão, `hidePreDrawnRoster: true` mantido em draft pós-deploy, `allowPreferenceList` não normalizado e `club_draw` desalinhado da Premissa #5
- **Severidade:** `ALTA`
- **Camada:** `UI + API`
- **Regra(s):** `FED-MEM-02`, `FED-MEM-05`, Premissa #5, acoplamento `A11 ↔ A12/A13`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/review/_components/review-club-assignment-section.tsx:150-166`
  - `apps/web/app/app/federations/new/review/_components/deploy-confirm-dialog.tsx:155-157`
  - `apps/web/app/app/federations/_shared/club-assignment.ts:51-62`
  - `apps/web/lib/federations.api.ts:294`
  - `apps/api/src/modules/federation/application/use-cases/deploy-federation/deploy-federation.use-case.ts:724-725`
- **Comportamento atual:**
  1. `createDefaultClubAssignmentPolicy` inicializa `respectDivisionsOnDraw: true`, `hidePreDrawnRoster: true` e `allowPreferenceList: true`.
  2. Em `ReviewClubAssignmentSection:160`, quando há apenas 1 divisão (`hasMultipleDivisions === false`), o switch exibe visualmente `checked={false}` e `disabled={true}`, **mas o estado `policy.respectDivisionsOnDraw` permanece `true`**! Por isso, `DeployConfirmDialog:155-157` exibe `"• Potes por divisão"` mesmo com 1 divisão, e `buildDeployFederationApiPayload` envia `respectDivisionsOnDraw: true` ao backend, que persiste `true` sem normalizar!
  3. Analogamente, `hidePreDrawnRoster: true` continua sendo enviado e gravado mesmo em drafts `post_deploy`/interativos (onde não há elenco pré-sorteado — alimentando o bug da `A02`/`A12` que mascara elencos rivais após o draft ao vivo!), e `allowPreferenceList: true` é gravado mesmo fora de `admin_assign`.
  4. O toggle único *"Sortear clubes por potes de divisão"* ainda não reflete os **2 modos de `club_draw` confirmados na Premissa #5**: (a) aleatório geral preenchendo divisões de cima para baixo (Série A → Série B) e (b) potes reais de técnicos por divisão montados no lobby (`A13`).
- **Comportamento esperado:**
  - Normalizar `clubAssignment` tanto no Passo 06 quanto no `DeployFederationUseCase`: `respectDivisionsOnDraw = false` se `leagues.length <= 1` ou `mode !== 'club_draw'`; `hidePreDrawnRoster = false` se não houver elenco pré-sorteado ou `mode !== 'self_pick'`; `allowPreferenceList = false` se `mode !== 'admin_assign'`.
  - Evoluir o bloco de `club_draw` para refletir claramente os 2 modos da Premissa #5 (em coordenação com `A13`).

---

#### `A11-11` — `extractDeployErrorMessage` viola `estados-de-interface.md` exibindo `message` cru do backend em vez de mapear por `code`, sem foco no slug em `409` nem tratamento adequado de timeout `30s`
- **Severidade:** `ALTA`
- **Camada:** `UI + API`
- **Regra(s):** `estados-de-interface`, `contratos-de-api`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/review/_components/use-review-wizard.ts:926-945`
  - `apps/web/lib/federations.api.ts:248-255, 650-677`
- **Comportamento atual:**
  1. Ao contrário de `extractOnboardingApiError` (que mapeia estritamente por `data.code`), `extractDeployErrorMessage` lê e renderiza **`data.message` cru** retornado pelo backend — podendo expor paths técnicos/inglês de `VALIDATION_ERROR` (ex.: `"setup.overallRules[0].range.max must not be greater than 99"`) diretamente ao usuário.
  2. Se `data.code === 'FEDERATION_SLUG_ALREADY_EXISTS'`, o diálogo de confirmação fecha exibindo apenas um texto no rodapé da sidebar, sem rolar nem focar no campo `#step6-identity` (`slug`).
  3. Se ocorrer timeout de 30s (`error.code === 'ECONNABORTED'`), exibe mensagem genérica pedindo *"tente novamente"*, o que sem `Idempotency-Key` induz falso erro `409` caso o deploy já tenha concluído no servidor.
- **Comportamento esperado:**
  - Mapear todos os erros de `POST /federations/deploy` por `code` estável (`FEDERATION_SLUG_ALREADY_EXISTS`, `INVALID_DEPLOY_MANIFEST`, `FEDERATION_INVITE_CONFLICT`, `VALIDATION_ERROR`, `UNAUTHENTICATED`, `TOO_MANY_REQUESTS`), oferecendo ação rápida para o campo `slug` em caso de colisão e tratando timeout de rede de forma segura com `Idempotency-Key`.

---

#### `A11-12` — IDOR em `optSnapshotId` no `DeployFederationUseCase` permite clonar `.opt` privado de outro usuário e falta `@IsUUID()` no DTO
- **Severidade:** `ALTA`
- **Camada:** `API + Segurança`
- **Regra(s):** `seguranca-de-aplicacao`, `OPT-ISO-01`, acoplamento `A03 ↔ A11`
- **Arquivos e linhas:**
  - `apps/api/src/modules/federation/application/use-cases/deploy-federation/deploy-federation.use-case.ts:457-478`
  - `apps/api/src/modules/federation/infrastructure/http/dtos/deploy-federation-request.dto.ts:206-208`
- **Comportamento atual:**
  1. `DeployFederationUseCase:463` chama `getOptionFileSnapshotUseCase.execute(request.setup.optSnapshotId)` sem passar `request.ownerUserId` nem validar se o snapshot é template oficial (`isOfficialTemplate === true`) ou se pertence ao usuário autenticado (`uploadedByUserId === request.ownerUserId`).
  2. Qualquer usuário autenticado que conheça ou descubra o UUID de um `.opt` customizado enviado por outro organizador pode usá-lo no `POST /federations/deploy` e clonar clubes/jogadores privados dele (mesmo vetor IDOR encontrado na `A03`).
  3. `DeploySetupDto.optSnapshotId` valida apenas `@IsOptional() @IsString()`, aceitando strings arbitrárias fora do formato UUID.
- **Comportamento esperado:**
  - Propagar `actorUserId: request.ownerUserId` para `GetOptionFileSnapshotUseCase` e autorizar somente `isOfficialTemplate === true || uploadedByUserId === actorUserId`, retornando `404`/`403` caso contrário.
  - Adicionar `@IsUUID()` em `DeploySetupDto.optSnapshotId`.

---

#### `A11-13` — Ausência de `CHECK` constraints em `federations` e `seasons` e ausência de índice único parcial garantindo no máximo 1 temporada `active` por federação
- **Severidade:** `ALTA`
- **Camada:** `Banco`
- **Regra(s):** `migracoes-e-schema`, `fonte-unica-de-regras`, `produto-e-dominio` (Ciclo Multi-Temporada)
- **Arquivos e linhas:**
  - `packages/database/prisma/schema.prisma:146-175, 434-465`
  - `packages/database/prisma/migrations/20261207023855_add_federation_core_and_opt_snapshots/migration.sql`
- **Comportamento atual:**
  1. As tabelas `federations` e `seasons` (Fases 0–1) foram criadas sem **nenhuma `CHECK` constraint SQL**: aceitam qualquer string em `visibility`, `status`, `planTier`, `clubAssignmentMode`, `seasons.status` e `launchMode`, além de `name`/`slug` vazios ou `seasons.number <= 0` / `rulesVersion <= 0`.
  2. A invariante de domínio documentada em `docs/ai/produto-e-dominio.md` (*"há no máximo uma temporada `active` por federação"*) **não é garantida no PostgreSQL** (falta `CREATE UNIQUE INDEX ... ON seasons ("federationId") WHERE status = 'active'`), permitindo duas temporadas ativas simultâneas em corrida concorrente na virada `T1 → T2`.
- **Comportamento esperado:**
  - Criar migração aditiva adicionando `CHECK` constraints de enum/comprimento/faixa em `federations` e `seasons` (incluindo `timezone`) + índice único parcial `WHERE status = 'active'` em `seasons("federationId")`.

---

### MÉDIA

#### `A11-14` — `DraftOrderBalanceSection` exibe copy enganosa de "trocas automáticas" em modos interativos + warning indevido de spread dry-run; `DraftSimulatorSection` renderiza 5.000+ excedentes sem virtualização
- **Severidade:** `MÉDIA`
- **Camada:** `UI`
- **Regra(s):** `frontend.md`, `estados-de-interface`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/draft/_components/draft-order-balance-section.tsx:215-268, 365-430`
  - `apps/web/app/app/federations/new/draft/_components/draft-simulator-section.tsx:660-725`
  - `apps/web/app/app/federations/new/draft/_components/draft-validation.ts:865-916`
- **Comportamento atual:**
  1. Mesmo quando `draftMode` é `snake`, `position_snake` ou `opening_auction`, `DraftOrderBalanceSection:220` exibe *"Balanceamento automático de Overall médio — Prioriza clubes com menor média corrente e executa trocas válidas..."*, o que só vale para `balanced_auto` (em modos interativos serve apenas como alerta informativo `DRAFT_OVR_BALANCE_ADVISORY` na sala e na simulação dry-run). Ainda, `draft-validation.ts:867` emite `warning` (`DRAFT_OVR_SPREAD_EXCEEDED`) baseado na simulação dry-run mesmo em modos interativos!
  2. Na aba `Pool Excedente` (`draft-simulator-section.tsx:660-725`), todos os atletas sobressalentes são renderizados diretamente no DOM sem virtualização nem busca (até 4.000–5.000 itens em `.opt` completo), causando travamento perceptível ao alternar abas/filtros.
  3. Na fila de Ordem Manual (`draft-order-balance-section.tsx:365-430`), não há botões rápidos (`↑`/`↓` ou mover para topo) nem filtro, tornando difícil reordenar quando a federação tem 32–140 clubes.
- **Comportamento esperado:**
  - Adaptar título/descrição do controle de spread em modos interativos (ex.: *"Alerta de equilíbrio de OVR na sala"*) e suprimir o warning `DRAFT_OVR_SPREAD_EXCEEDED` da simulação dry-run fora de `balanced_auto`.
  - Virtualizar (ou paginar + busca) a lista `Pool Excedente` em `DraftSimulatorSection`.
  - Adicionar botões rápidos de movimentação na fila manual de clubes.

---

#### `A11-15` — Prefixo `/f/{slug}` exibido em 4 lugares do Passo 06 aponta para rota inexistente no App Router e contador de Descrição diverge de `maxLength`
- **Severidade:** `MÉDIA`
- **Camada:** `UI`
- **Regra(s):** `estados-de-interface`, `contratos-de-api`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/review/_components/review-identity-section.tsx:177-182, 265-285`
  - `apps/web/app/app/federations/new/review/_components/review-summary-sidebar.tsx:214`
  - `apps/web/app/app/federations/new/review/_components/deploy-confirm-dialog.tsx:96`
  - `apps/web/app/app/federations/new/review/_components/review-deploy-success.tsx:120`
- **Comportamento atual:**
  1. Quatro componentes do Passo 06 exibem o identificador da federação como **`/f/{slug}`** (*"Endereço único da federação na plataforma"*), mas **não existe nenhuma rota `/f/[slug]`** no `apps/web/app` — todas as rotas reais usam `/app/federations/[federationId]/...` e `/app/federations/join/[code]`.
  2. O contador da Descrição (`review-identity-section.tsx:270`) mostra `identity.description.trim().length` enquanto `<textarea maxLength={280}>` conta caracteres sem `trim()` (gerando pequena discrepância se houver espaços nas pontas).
- **Comportamento esperado:**
  - Decidir na Dúvida #3c entre implementar a rota real `/f/[slug]` (redirecionamento/landing da federação) ou remover o prefixo `/f/` da UI do Passo 06.
  - Alinhar o contador de caracteres ao comportamento real do input (`identity.description.length` ou normalização no blur).

---

#### `A11-16` — Semântica opaca de `launchMode` (`open_registrations` vs `draft_only` idênticos em `request`/`private`), copy ambígua de `allowSpectatorOrAdminWithoutClub` e link `"Resgatar"` para o próprio `owner`
- **Severidade:** `MÉDIA`
- **Camada:** `Domínio + UI + API`
- **Regra(s):** `FED-MEM-01`, `FED-MEM-09`, acoplamento `A02`/`A12`
- **Arquivos e linhas:**
  - `apps/api/src/modules/federation/domain/enums/federation.enum.ts:62-75`
  - `apps/api/src/modules/federation/application/use-cases/deploy-federation/deploy-federation.use-case.ts:749-757`
  - `apps/web/app/app/federations/new/review/_components/review-identity-section.tsx:379-424`
  - `apps/web/app/app/federations/new/review/_components/review-club-assignment-section.tsx:181-189`
  - `apps/web/app/app/federations/new/review/_components/review-deploy-success.tsx:177-187`
- **Comportamento atual:**
  1. Em `deriveFederationStatus` (`federation.enum.ts:62-75`) + `deriveSeasonStatusFromLaunchMode`, quando `visibility` é `'request'` ou `'private'`, escolher `open_registrations` ou `draft_only` produz **exatamente o mesmo `Federation.status` e o mesmo `Season.status = 'draft'`**, sem nenhuma restrição prática de inscrições em `draft_only`! E quando `visibility === 'public'`, `draft_only` grava `Federation.status = 'pending'`, que colide com o rótulo `"Pedido Enviado"` no Catálogo (`A02`).
  2. `ReviewClubAssignmentSection:184` descreve `allowSpectatorOrAdminWithoutClub` como *"Organizadores ou espectadores podem acompanhar tabelas..."*, sugerindo que desligá-lo afetaria `owner`/`admin`/`commissioner`, quando na verdade `DeployFederationUseCase:749-757` sempre cria o `owner` com `status: 'staff'` e `clubId: null` (`FED-MEM-09`).
  3. Na tela de sucesso (`review-deploy-success.tsx:177-187`), o card de convite exibe um link `"Resgatar"` apontando para `/app/federations/join/${receipt.inviteCode}` para o próprio criador (que já é `owner` da federação!).
- **Comportamento esperado:**
  - Definir a diferença operacional concreta de `draft_only` vs `open_registrations` (Dúvida #1b).
  - Ajustar copy/semântica de `allowSpectatorOrAdminWithoutClub` para deixar claro que staff (`owner`/`admin`/`commissioner`) sempre pode atuar sem clube (`FED-MEM-09`), aplicando a restrição apenas a membros comuns (Dúvida #5b).
  - Na tela de sucesso, trocar o link `"Resgatar"` por `"Copiar link de convite"` (ou `"Abrir prévia do convite"`), evitando levar o `owner` a tentar resgatar o próprio convite.

---

#### `A11-17` — Lacunas de cobertura de testes automatizados (`draftWizardReducer`, `reviewWizardReducer`, regras bloqueantes de `DeployFederationUseCase`) e teste de deploy validando o bug do OVR obsoleto
- **Severidade:** `MÉDIA`
- **Camada:** `UI + API (Testes)`
- **Regra(s):** `testing-mandatory`, `padroes-de-teste`, `rastreabilidade-de-regras`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/draft/_components/use-draft-wizard.ts` (0 testes para `draftWizardReducer`)
  - `apps/web/app/app/federations/new/review/_components/use-review-wizard.ts` (0 testes para `reviewWizardReducer`, `reconcileFinancesConfig`, `reconcileOperationsConfig`)
  - `apps/api/src/modules/federation/application/use-cases/deploy-federation/deploy-federation.use-case.spec.ts:87, 391-677`
- **Comportamento atual:**
  1. Os reducers de estado de Passo 05 e Passo 06 possuem lógica crítica (auto-unlock ao alterar config/ordem, quick-fixes, `HYDRATE` com fingerprint stale, sincronização de slug, `reconcileFinancesConfig`/`reconcileOperationsConfig`) sem nenhum teste unitário.
  2. Em `deploy-federation.use-case.spec.ts`:
     - nenhum teste referencia os IDs de regra (`FED-CAD-01`, `DRF-FIN-01`, `DRF-OVR-01`, `DRF-VIA-02`) no título (exceto 1 teste com `SQD-TAC-01`);
     - faltam testes para `pre_deploy` sem `rosterSnapshot`, modo interativo com `pre_deploy`, `active_season` + `post_deploy`, colisão de `inviteCode`, `overallRules` sobrepostas, `opening_auction` inviável, `by_club` budget e múltiplas divisões com `clubIds`;
     - o teste na linha `643` aprova `overallRules: [{ min: 45, max: 60 }]` com jogadores de atributos `80` (OVR real `>= 79`) apenas porque o fixture injeta `overall: 50` obsoleto — **consolidando o bug do `A11-02` como comportamento esperado no teste!**
- **Comportamento esperado:**
  - Adicionar suítes unitárias para `draftWizardReducer` e `reviewWizardReducer` + casos de borda completos e IDs de regra em `deploy-federation.use-case.spec.ts`, corrigindo o teste do OVR canônico para validar contra o OVR recalculado (`>= 79`).

---

### BAIXA

#### `A11-18` — Código morto (`createDeployedReceipt`, leitura morta de `deployedFederation` sem `seasonId`) e inconsistências menores de copy (`"Moderação"` / `"Padrão"`)
- **Severidade:** `BAIXA`
- **Camada:** `UI`
- **Regra(s):** `frontend.md`, `estados-de-interface`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/review/_components/review-types.ts:226, 664-693`
  - `apps/web/app/app/federations/new/review/_components/use-review-wizard.ts:547-580, 1215-1237`
  - `apps/web/app/app/federations/new/review/_components/review-readiness-bar.tsx:86`
  - `apps/web/app/app/federations/new/draft/_components/use-draft-wizard.ts:914`
- **Comportamento atual:**
  1. `createDeployedReceipt` (`review-types.ts:664-693`) é código morto de protótipo (nunca usado em produção; chamado apenas em `review-validation.test.ts`), gerando IDs falsos `fed-{slug}-{hash}` distintos dos UUIDs do backend.
  2. `deployedReceiptSchema` (`use-review-wizard.ts:547-580`) omite `seasonId` (que existe em `DeployedFederationReceipt`), e o bloco de hidratação de `deployedFederation` (`1215-1237`) é morto porque a chave nunca é escrita no deploy real.
  3. `FEDERATION_VISIBILITY_LABELS.request` (`review-types.ts:226`) usa `"Sob Aprovação (Moderação)"` em vez de padronizar com `"Aprovação Administrativa"` / `"Comissão"` (alinhado à limpeza de `"moderador"` feita nas `A09`/`A10`).
  4. `ReviewReadinessBar:86` exibe `"Padrão"` quando `!savedInSession` (mesmo que o usuário tenha revisado o passo sem clicar no botão final — será naturalmente resolvido com o auto-save das `A04`–`A10` e `A11-04`).
- **Comportamento esperado:**
  - Remover `createDeployedReceipt` e blocos mortos de storage, incluir `seasonId` no schema do recibo caso persista e padronizar a copy de visibilidade sem `"Moderação"`.

---

## 4. Acoplamentos Cruzados com Outras Seções

- **`A11 ↔ A02` (Shell, Dashboard & Catálogo):** `launchMode = 'draft_only'` em `visibility = 'public'` grava `Federation.status = 'pending'`, colidindo com `"Pedido Enviado"` no Catálogo (`A11-16`); `connectionType` e `scheduleCadence` hardcoded no Deploy aparecem nos cards do Catálogo/Dashboard (`A11-08`).
- **`A11 ↔ A03` (Option File & `Player`):** `DeployFederationUseCase` precisa checar posse/acesso de `optSnapshotId` contra IDOR (`A11-12`) e usar o OVR canônico recalculado (`calculatePes6Overall`) na revalidação de `overallRules` em vez do `optPlayer.overall` bruto do snapshot (`A11-02`).
- **`A11 ↔ A04` (Passo 01 — Setup):** remover `min(60)` nos `step1StorageSchema` dos Passos 05 e 06 (`A11-04`), promover `DRAFT_OVERALL_OVERLAP` para `error` bloqueante (`A11-02`) e eliminar descarte silencioso de pré-alocações órfãs em `use-draft-wizard.ts`, `use-review-wizard.ts` e `federations.api.ts` (`A11-04`).
- **`A11 ↔ A05`, `A06`, `A07` (Passo 02 — Ligas, Copas & Calendário):** `DeployLeagueDto` precisa adotar `clubIds: string[]` por divisão (`CMP-DIV-01`), remover campos de playoffs (`promotionPlayoffSlots`/`relegationPlayoffSlots`), traduzir referências de calendário (`startReferenceCompetitionIds[]`) para UUID/série, derivar `scheduleCadence` da liga principal, introduzir `Federation.timezone` e corrigir a ordem transacional do Deploy (`A11-05`, `A11-08`).
- **`A11 ↔ A08` (Passo 03 — Finanças):** integrar validador único `DRF-FIN-01` de `opening_auction` nos Passos 03/05/06/Deploy, alinhar `openingBidByOvrReference` a `ovrReferenceValueEnabled` (`FIN-VAL-01`, `A11-02`), validar `finances.rawConfig`, traduzir IDs temporários das chaves em `Season.financesConfig` (`A11-05`) e eliminar a contradição `salariesEnabled === true` vs `!== false` (`A11-08`).
- **`A11 ↔ A09` & `A10` (Passo 04 — Operação, Treinos & Mercado):** validar `operations.rawConfig` no Deploy, traduzir `transferWindows` para UUIDs reais + UTC (`A11-05`), remover `releaseClauseEnabled` do Manifesto e incluir Disciplina, Prazos/W.O., Treinos e Mercado no Dossiê e `manifestFingerprint` (`A11-09`).
- **`A11 ↔ A12` & `A13` (Onboarding & Sorteio de Clubes):** normalizar `respectDivisionsOnDraw` (falso com 1 divisão), `hidePreDrawnRoster` (falso em `post_deploy`) e `allowPreferenceList` no Passo 06 e Deploy (`A11-10`), alinhar os 2 modos de `club_draw` da Premissa #5 e esclarecer `allowSpectatorOrAdminWithoutClub` para `owner`/staff vs `member` (`A11-16`).
- **`A11 ↔ A14` (Sala de Draft ao Vivo):** corrigir `DraftStateAssemblerService` (`positionCounts` `1..32` e `overallRules` `1..99`), alinhar `pickTimerSeconds` vs `auctionLotTimerSeconds` + incremento/anti-sniping + `pauseTimerOutsideHours`/`allowPickTrading`/`skip_turn`/`surplusPolicy` (`A11-03`), e impedir `active_season` + draft pendente (`A11-01`).
- **`A11 ↔ A17`, `A18`, `A19` (Telas Protótipo):** `use-review-wizard.ts:1420` apaga `deployedFederation` do `sessionStorage`, fazendo `/standings`, `/matches`, `/training` e `/market` exibirem *"Federação Não Encontrada"* para qualquer federação recém-criada (`A11-07`).

---

## 5. Dúvidas de Produto / Arquitetura Específicas da `A11`

> Nenhuma das perguntas abaixo repete as 18 premissas já fechadas na Seção 3 de `docs/ai/plano-micro-auditoria.md` nem as decisões já validadas em `A01`–`A10`.

1. **Estado Inicial de Lançamento (`launchMode`: `open_registrations` vs `draft_only` vs `active_season`) (`A11-01`, `A11-16`):**
   - **(a) Restrição de `active_season`:** concordamos em **bloquear `launchMode = "active_season"`** sempre que o draft ainda ocorrer pós-deploy (`executionTiming = "post_deploy"` ou qualquer modo interativo) **e** quando `clubAssignment.mode = "club_draw"` (exigindo Lobby antes de ativar a temporada) — deixando `active_season` habilitado apenas quando os elencos já estão pré-sorteados (`balanced_auto + pre_deploy`) e o vínculo é `self_pick` ou `admin_assign`?
   - **(b) Diferença real entre `open_registrations` e `draft_only` (Pré-Temporada / Rascunho):** hoje em federações `request`/`private` ambos são 100% idênticos no backend, e em `public` o `draft_only` gera `status = 'pending'` (colidindo com *"Pedido Enviado"*). Qual comportamento prefere?
     - **(1) [Recomendado]** `draft_only` nasce como **rascunho/fechado a inscrições** (sem aceitar novas entradas/pedidos até o admin clicar em *"Abrir Inscrições"* ou *"Iniciar Temporada"* no painel, e marcado no catálogo como *"Pré-Temporada"* — sem colidir com *"Pedido Enviado"*); ou
     - **(2)** Simplificar para **2 modos** (`open_registrations` e `active_season`), removendo `draft_only` do Passo 06 (quem quiser configurar em privado usa `visibility = "private"` e troca depois)?

2. **Controles do Passo 05 (`DraftConfig`) × Sala de Draft Real (`A11-03`):**
   - **(a) `pauseTimerOutsideHours` (00h–08h) e `allowPickTrading` (Troca de Picks):** hoje são ignorados (`false` hardcoded no backend). Prefere **remover ambos do Passo 05 neste MVP** (evitando promessas fantasmas no Wizard, deixando para fase futura), ou algum dos dois deve ser implementado agora na Sala de Draft (`A14`)?
   - **(b) `timeoutPolicy: "skip_turn"`:** como `DRF-TMO-01` sempre aplica auto-pick de segurança para nenhum clube terminar incompleto, `"skip_turn"` hoje faz o mesmo que `"auto_pick_best_fit"`. Concorda em **remover `"skip_turn"`**, deixando apenas as 2 opções reais (`"auto_pick_best_fit"` e `"auto_pick_random_fit"`)?
   - **(c) Bloco dedicado ao `opening_auction` no Passo 05:** hoje o Passo 05 não separa **Tempo de Nomeação** (`pickTimerSeconds`) de **Tempo Base por Lote** (`auctionLotTimerSeconds`, hardcoded `45s`) e oculta incremento mínimo (`500k`), anti-sniping (`10s/+15s`), piso fixo (`>= 0`) e fator `%` da tabela OVR (`10%..100%`, default `50%` da `A08`). Concorda em exibir esses parâmetros em uma sub-seção dedicada quando `draftMode === "opening_auction"` (e conectar 100% ao `DraftStateAssemblerService`)?
   - **(d) Destino dos excedentes (`surplusPolicy`: `auction_pool` | `free_agents` | `excluded`):** confirmamos a semântica operacional para a Fase 6 (Mercado): `excluded` mantém os não sorteados fora do mercado na temporada (na pool do admin), `auction_pool` exige que entrem apenas via leilão e `free_agents` libera contratação direta/leilão em janela aberta?

3. **Identidade & Metadados do Passo 06 (`timezone`, `connectionType` e rota `/f/{slug}`) (`A11-08`, `A11-15`):**
   - **(a) Onde posicionar o seletor de Fuso Horário (`Federation.timezone`, default `"America/Sao_Paulo"`, Premissa #15):** prefere no **Passo 06 (Identidade da Federação)**, no **Passo 02 (Calendário)** ou no **Passo 01 (Setup)** com resumo no Passo 06?
   - **(b) `connectionType` (hoje hardcoded `'PES6J / Online'`):** prefere adicionar um campo editável/opcional **"Plataforma / Servidor"** no Passo 06 (com presets `PES6J`, `Radmin VPN`, `ZeroTier`, `PS2 / Parsec`, `Offline / Presencial` + texto livre, sugerido automaticamente pela plataforma do `.opt`), ou remover `connectionType` da exibição no Catálogo/Dashboard?
   - **(c) Prefixo `/f/{slug}`:** prefere **implementar uma rota real `/f/[slug]`** (atalho compartilhável que redireciona ou abre a página da federação) ou remover o prefixo `/f/` do Passo 06 tratando `slug` apenas como identificador interno?

4. **Tela de Sucesso Pós-Deploy & Ponte com Telas Protótipo (`A11-07`):**
   - **(a) Remoção de `"Voltar à Revisão"`:** concordamos em remover o botão `"Voltar à Revisão"` após deploy real (evitando reenvio/clonagem sobre `sessionStorage` já limpo), corrigir `"Testar Lobby de Vínculo"` → `"Abrir Lobby de Vínculo"`, trocar `"Resgatar"` por `"Copiar link de convite"` e exibir orientação/atalho para a **Sala de Draft** quando o draft for pós-deploy?
   - **(b) Telas protótipo `/standings`, `/matches`, `/training` e `/market` (`A17`–`A19`):** enquanto aguardam seus backends nas Fases 5–6, prefere corrigir o erro *"Federação Não Encontrada"* fazendo-as ler o contexto real via `GET /federations/:id/dashboard` (recomendado, sem manter chave fantasma no Wizard) ou gravar temporariamente um cache local no deploy?

5. **Trava do Sorteio Pré-Deploy (`isDrawLocked`) & `allowSpectatorOrAdminWithoutClub` (`A11-01`, `A11-16`):**
   - **(a) Seed destravada em `balanced_auto + pre_deploy`:** como os elencos sorteados são gravados definitivamente no banco no momento do deploy, faz sentido **travar automaticamente** o snapshot no momento da publicação (gravando `isDrawLocked = true` no recibo/banco) **ou exigir** que o organizador clique em *"Travar Sorteio"* no Passo 05 (erro bloqueante antes do deploy), eliminando a contradição de um recibo pós-deploy dizendo *"Seed: Aberto"*?
   - **(b) Escopo de `allowSpectatorOrAdminWithoutClub`:** pela `FED-MEM-09`, `owner`/`admin`/`commissioner` sempre podem operar sem clube. Confirma que desligar esse toggle restringe **apenas membros comuns (`member`)** (exigindo que `member` escolha clube ou entre na fila de espera), atualizando o rótulo/descrição na UI do Passo 06 para deixar isso explícito?

---

## 6. Decisões Validadas

> **Validado pelo dono do produto em 2026-12-22.** Todas as diretrizes abaixo entram como especificação fechada para o `docs/ai/plano-conserto.md` (encerrando **100% da Trilha T2**) e passam a orientar também as próximas micro-auditorias (`A12`–`A19`).

1. **Estado Inicial de Lançamento (`launchMode`: `open_registrations` | `active_season` — `A11-01`, `A11-16`):**
   - **Bloqueio de `active_season` quando falta sorteio de clubes ou draft:** `launchMode = "active_season"` é **bloqueado** (na UI do Passo 06 e com `INVALID_DEPLOY_MANIFEST` no `DeployFederationUseCase`) sempre que o draft ainda ocorrer pós-deploy (`executionTiming = "post_deploy"` ou qualquer modo interativo `snake` / `position_snake` / `opening_auction`) **ou** quando `clubAssignment.mode = "club_draw"`. Assim, `active_season` fica habilitado **exclusivamente** para `balanced_auto + pre_deploy` combinado a `self_pick` ou `admin_assign`.
   - **Remoção definitiva de `draft_only`:** simplificar `launchMode` para **2 modos** (`open_registrations` e `active_season`), eliminando o estado intermediário redundante `draft_only` (e o conflito de `Federation.status = 'pending'` no Catálogo herdado da `A02`). `open_registrations` já atua como pré-temporada (sem rodadas iniciadas nem draft executado), mantendo o controle de acesso pela visibilidade e pela divulgação/revogação/rotação do convite no painel da federação.

2. **Controles do Passo 05 (`DraftConfig`) × Sala de Draft Real (`A11-03`, `DRF-CFG-01`, `DRF-TMO-01`, `DRF-FIN-01`):**
   - **Remoção de `pauseTimerOutsideHours` e `allowPickTrading` neste MVP:** remover ambos os toggles do Passo 05, do contrato de deploy e do estado do Wizard (evitando controles fantasmas desacoplados do backend e complexidade desproporcional na `A14`).
   - **Remoção de `timeoutPolicy: "skip_turn"`:** manter apenas as **2 opções reais** — `"auto_pick_best_fit"` (*Auto-pick Inteligente*) e `"auto_pick_random_fit"` (*Auto-pick Aleatório*) — 100% alinhadas à `DRF-TMO-01`.
   - **Sub-seção dedicada ao `opening_auction` no Passo 05:** quando `draftMode === "opening_auction"`, exibir controles dedicados e conectados 100% ao `DraftStateAssemblerService`:
     - **Tempo de Nomeação** (`pickTimerSeconds`);
     - **Tempo Base por Lote** (`auctionLotTimerSeconds`, padrão `45s`);
     - **Incremento Mínimo** (`minBidIncrement`);
     - **Anti-sniping** (`auctionAntiSnipingWindowSec` e `auctionAntiSnipingExtensionSec`, em segundos);
     - **Piso do Lance Inicial** (**piso fixo `>= 1`** ou fator `%` de `10%..100%` [padrão `50%`] sobre a Tabela OVR com valor efetivo `>= 1` quando `ovrReferenceValueEnabled === true`, respeitando `FIN-VAL-01` / `DRF-FIN-01` / `FIN-LED-03` — *[Retificado na `A14`: alterado de `>= 0` para `>= 1` no `opening_auction`, mantendo `0` livre apenas para vendas diretas e agentes livres no Mercado da temporada]*).
   - **Semântica operacional de `surplusPolicy` (Fase 6 — Mercado — *[Retificado na `A19` Decisão #4b / Premissa #27: simplificado para 2 modos]*):**
     - `free_agents` = sobras de draft e dispensas caem automaticamente em *Agentes Livres* (contratação direta imediata em janela aberta);
     - `admin_pool` = sobras de draft e dispensas ficam retidas na *Pool do Admin* (substituindo os antigos `excluded` e `auction_pool` separados; atletas aposentados retornam sempre à *Pool do Admin*, e `owner`/`admin` têm autonomia híbrida na aba *Gestão do Mercado* para leiloar ou liberar qualquer atleta sem clube).

3. **Identidade, Fuso Horário, Plataforma/Servidor & Rota `/f/[slug]` (`A11-08`, `A11-15`, `PLT-TIM-01`, `FED-CAD-01`):**
   - **Seletor de Fuso Horário (`Federation.timezone`, default `"America/Sao_Paulo"`):** posicionar o seletor IANA no **Passo 02 (Calendário)**, no contexto exato onde datas e horários de competições e rodadas são configurados (com exibição resumida no Dossiê do Passo 06).
   - **`connectionType` (*"Plataforma / Servidor"*):** manter como campo **opcional e editável** no Passo 06 (Seção Identidade), oferecendo presets (**`PES6J`**, **`PES.es`**, **`Radmin VPN`**, **`ZeroTier`**, **`PS2 / Parsec`**, **`Offline`**) + texto livre, pré-sugerido a partir da plataforma detectada no `.opt` (PC vs PS2).
   - **Rota fina de entrada `/f/[slug]`:** implementar uma rota real fina `/f/[slug]` que resolve o `slug` e redireciona para o destino canônico da federação/lobby, mantendo intactas todas as rotas internas autenticadas em `/app/federations/[federationId]/...` (UUID).

4. **Tela Pós-Deploy & Integração Real das Telas Protótipo (`A11-07`):**
   - **Limpeza de `ReviewDeploySuccess`:** remover o botão `"Voltar à Revisão"` após o deploy concluído; renomear `"Testar Lobby de Vínculo"` → **`"Abrir Lobby de Vínculo"`**; trocar o link `"Resgatar"` por **`"Copiar link de convite"`**; e exibir orientação/atalho explícito para a **Sala de Draft** quando o draft for pós-deploy/ao vivo.
   - **Fim do erro *"Federação Não Encontrada"* em `/standings`, `/matches`, `/training` e `/market` (`A17`–`A19`):** fazer essas telas lerem o contexto real via `GET /federations/:id/dashboard`, eliminando a dependência do cache local `deployedFederation` no `sessionStorage`.

5. **Trava Automática no Deploy (`pre_deploy`) & Escopo de `allowSpectatorOrAdminWithoutClub` (`A11-01`, `A11-16`, `FED-MEM-09`):**
   - **Cadeado do Passo 05 opcional + trava automática ao publicar (`balanced_auto + pre_deploy`):** travar manualmente a seed no Passo 05 **não é obrigatório** nem para avançar do Passo 05 nem para publicar no Passo 06 (basta existir uma distribuição válida gerada sem erros bloqueantes). O cadeado atua apenas como proteção opcional e destravável contra clique acidental durante os re-sorteios no Passo 05; ao publicar no Passo 06, o próprio `DeployFederationUseCase` aplica automaticamente a trava definitiva (`isDrawLocked = true`) ao persistir os elencos, eliminando o recibo contraditório com *"Seed: Aberto"* e removendo o warning de seed destravada no Passo 05/06.
   - **Escopo explícito de `allowSpectatorOrAdminWithoutClub`:** desligar esse toggle restringe **exclusivamente membros comuns (`member`)** (exigindo escolher clube ou entrar na fila de espera), preservando **`owner`, `admin` e `commissioner`** livres para operar sem clube (`FED-MEM-09`), com rótulo e descrição no Passo 06 ajustados para deixar essa distinção clara.
