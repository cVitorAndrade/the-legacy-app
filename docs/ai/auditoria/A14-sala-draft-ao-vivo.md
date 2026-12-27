# Micro-Auditoria `A14` — Sala de Draft ao Vivo (`/draft`, `modules/draft`, `@repo/draft-core`, WS, BullMQ & Leilão)

- **Status:** `validado`
- **Trilha:** T3 — Telas Pós-Deploy Já Integradas ao Backend (Ponta a Ponta)
- **Data da auditoria:** 2026-12-22
- **Regime:** Somente leitura de código (zero alterações em código de produção ou migrações)
- **Resumo de achados:** **18 achados** (`6 CRÍTICA` · `7 ALTA` · `4 MÉDIA` · `1 BAIXA`)

---

## 1. Escopo Auditado (Leitura Integral Linha a Linha)

### Core Compartilhado (`@repo/draft-core`)
- `packages/draft-core/src/index.ts`
- `packages/draft-core/src/draft-types.ts`
- `packages/draft-core/src/draft-engine.ts`
- `packages/draft-core/src/draft-feasibility-solver.ts`
- `packages/draft-core/src/draft-room-rules.ts`
- `packages/draft-core/src/draft-core.spec.ts`

### Backend — Domínio, Aplicação & Infraestrutura (`apps/api/src/modules/draft/**`)
- `apps/api/src/modules/draft/draft.module.ts` (+ `.spec.ts`)
- `apps/api/src/modules/draft/domain/enums/draft.enum.ts`
- `apps/api/src/modules/draft/domain/entities/draft-session.entity.ts` (+ `.spec.ts`)
- `apps/api/src/modules/draft/domain/repositories/draft-room.repository.ts`
- `apps/api/src/modules/draft/application/errors/draft.errors.ts`
- `apps/api/src/modules/draft/application/dtos/draft-wire.dto.ts`
- `apps/api/src/modules/draft/application/ports/draft-federation-context.port.ts`
- `apps/api/src/modules/draft/application/ports/draft-timer-scheduler.port.ts`
- `apps/api/src/modules/draft/application/services/draft-state-assembler.service.ts` (+ `.spec.ts`)
- `apps/api/src/modules/draft/application/services/draft-room-orchestrator.service.ts` (+ `.spec.ts`)
- `apps/api/src/modules/draft/infrastructure/http/controllers/federation-draft.controller.ts` (+ `.spec.ts`)
- `apps/api/src/modules/draft/infrastructure/http/dtos/draft.dto.ts` (+ `.spec.ts`)
- `apps/api/src/modules/draft/infrastructure/ws/draft.gateway.ts` (+ `.spec.ts`)
- `apps/api/src/modules/draft/infrastructure/queues/bullmq-draft-timer.scheduler.ts` (+ `.spec.ts`)
- `apps/api/src/modules/draft/infrastructure/database/prisma/adapters/prisma-draft-federation-context.adapter.ts` (+ `.spec.ts`)
- `apps/api/src/modules/draft/infrastructure/database/prisma/mappers/prisma-draft-session.mapper.ts` (+ `.spec.ts`)
- `apps/api/src/modules/draft/infrastructure/database/prisma/repositories/prisma-draft-room.repository.ts` (+ `.spec.ts`)

### Backend — Cross-checks de Infraestrutura Compartilhada, Finanças, Elenco & Outbox
- `apps/api/src/shared/infrastructure/realtime/adapters/{redis-io.adapter.ts,ws-rate-limiter.service.ts,in-process-realtime-publisher.adapter.ts}`
- `apps/api/src/shared/infrastructure/http/security.module.ts`
- `apps/api/src/shared/domain/federation/federation-visibility.policy.ts`
- `apps/api/src/shared/domain/pes6/pes6-salary.policy.ts`
- `apps/api/src/modules/finance/application/use-cases/post-ledger-entries/post-ledger-entries.use-case.ts`
- `apps/api/src/modules/finance/domain/services/finance-policy.service.ts`
- `apps/api/src/modules/squad/application/use-cases/initialize-club-squad-game-plans/initialize-club-squad-game-plans.use-case.ts`
- `apps/api/src/modules/outbox/application/services/outbox-relay.service.ts`
- `apps/api/src/modules/federation/infrastructure/authorization/prisma-federation-access-checker.adapter.ts`
- `apps/api/src/modules/federation/domain/enums/federation.enum.ts`
- `apps/api/src/main.ts`, `apps/api/src/app.module.ts`

### Frontend — Sala de Draft, API Client & Socket.IO Resiliente
- `apps/web/types/draft.ts`
- `apps/web/lib/draft.api.ts` (+ `.test.ts`)
- `apps/web/lib/draft-socket.ts` (+ `.test.ts`)
- `apps/web/app/app/federations/[federationId]/draft/{page,loading,error,not-found}.tsx`
- `apps/web/app/app/federations/[federationId]/draft/_components/draft-room-engine.ts` (+ `.test.ts`)
- `apps/web/app/app/federations/[federationId]/draft/_components/use-federation-draft-room.ts`
- `apps/web/app/app/federations/[federationId]/draft/_components/draft-room-shell.tsx`
- `apps/web/app/app/federations/[federationId]/draft/_components/draft-room-header.tsx`
- `apps/web/app/app/federations/[federationId]/draft/_components/draft-turn-banner.tsx`
- `apps/web/app/app/federations/[federationId]/draft/_components/draft-turn-countdown.tsx`
- `apps/web/app/app/federations/[federationId]/draft/_components/draft-pool-panel.tsx`
- `apps/web/app/app/federations/[federationId]/draft/_components/draft-my-club-sidebar.tsx`
- `apps/web/app/app/federations/[federationId]/draft/_components/draft-live-auction-stage.tsx`
- `apps/web/app/app/federations/[federationId]/draft/_components/draft-pick-confirm-dialog.tsx`
- `apps/web/app/app/federations/[federationId]/draft/_components/draft-balanced-live-panel.tsx`
- `apps/web/app/app/federations/[federationId]/draft/_components/draft-board-view.tsx`
- `apps/web/app/app/federations/[federationId]/draft/_components/draft-rosters-audit-views.tsx`

### Banco de Dados & Documentação
- `packages/database/prisma/schema.prisma` (`DraftSession`, `DraftPick`, `DraftAuctionLot`, `DraftAuctionBid`, `DraftShortlist`, `DraftRoomEvent`, `ClubPlayer`, `Federation`, `Season`)
- `packages/database/prisma/migrations/20261215024822_add_live_draft_room_tables/migration.sql`
- `apps/api/test/database-constraints.e2e-spec.ts` (seção de draft)
- `.claude/rules/{draft-engine.md,leilao-tempo-real.md}`, `docs/ai/{plano-micro-auditoria.md,produto-e-dominio.md,catalogo-de-regras.md}`

---

## 2. Conformidades & Pontos Fortes Verificados

- **Ordem canônica de locks pessimistas (anti-deadlock) e atomicidade ACID no Leilão (`AUC-CON-01`, `AUC-LIQ-02`, `FIN-ESC-01`):** todas as mutações transacionais da sala seguem rigorosamente a hierarquia `draft_sessions (FOR UPDATE) → draft_auction_lots (FOR UPDATE) → club_financial_accounts (FOR UPDATE ordenado por clubId)` via `PostLedgerEntriesUseCase`, liberando escrow do líder anterior e retendo do novo líder (ou liquidando `escrow_release + auction_win + ClubPlayer + DraftPick`) em transação única ACID com recarga do contexto *após* adquirir o lock (`requireLockedSessionAndContextInTx`).
- **Base relacional e constraints SQL exemplares (`20261215024822_add_live_draft_room_tables`):** todas as 6 tabelas de draft (`draft_sessions`, `draft_picks`, `draft_auction_lots`, `draft_auction_bids`, `draft_shortlists`, `draft_room_events`) já possuem `CHECK` constraints de domínio, índices únicos parciais (`draft_picks_session_slot_unique_idx`, `draft_picks_session_player_unique_idx`, `draft_auction_lots_one_open_per_session_idx`), `idempotencyKey @unique`, `@@unique([sessionId, sequence])` e cobertura real em `database-constraints.e2e-spec.ts`.
- **Separação de papéis na borda HTTP e domínio (`DRF-AUT-01`, `PLT-TEN-02`):** as 8 rotas administrativas de controle da sala exigem `@FederationRoles(OWNER, ADMIN)` + validação no serviço (`canUserControlDraftRoom`), restringindo `commissioner` a somente leitura nos controles da sala e operação exclusiva do próprio clube vinculado (`canUserActForDraftClub`); a fila privada (`shortlists`) nunca vaza shortlists de rivais no wire (`includeAllShortlists: false`).
- **Cliente Socket.IO maduro e countdown isolado (`draft-socket.ts`, `draft-turn-countdown.tsx`):** `createDraftRoomSocket` renova JWT em single-flight (`ensureAccessToken`), exige `draft:connected` antes de marcar conectado, implementa heartbeat `draft:ping` com cálculo de `serverOffsetMs` e histerese (`250ms`), reconexão com backoff + jitter em `io server disconnect` / `offline→online` / `visibilitychange`, e nunca dispara mutação automática quando o cronômetro local zera (`AUC-AUT-01`), enquanto `DraftTurnCountdown` isola o `setInterval(1000)` para não re-renderizar a pool a cada segundo.
- **Solver de viabilidade conjunta `Posição × Faixas OVR` em `@repo/draft-core`:** usa Min-Cost Max-Flow compacto + condição de Hall + propagação indutiva de testemunha em `WeakMap` (evitando deadlocks posicionais/OVR em modos `snake`, `position_snake` e `opening_auction`), compartilhado entre backend e UI (`DRF-VAL-01`, `DRF-VAL-02`, `DRF-VIA-01`).

---

## 3. Achados Numerados (`A14-01`–`A14-18`)

### CRÍTICA

#### `A14-01` — `computeOpeningBidByOvr` com tabela hardcoded (`1M..14M`) ignorando `FIN-VAL-01` (`ovrReferenceValueEnabled`/`ovrReferenceValueTiers`/fator `%`), piso efetivo do `% OVR` sem garantia `>= 1` e defaults de leilão desconectados do Passo 05
- **Severidade:** `CRÍTICA`
- **Camada:** `Domínio + Banco + API + UI`
- **Regra(s):** `FIN-VAL-01`, `DRF-CFG-01`, `DRF-FIN-01`, `AUC-BID-02`, `AUC-SNP-01`, `FIN-LED-03`, `Premissa #16`, `Premissa #19`, `Premissa #22`
- **Arquivos e linhas:**
  - `packages/draft-core/src/draft-room-rules.ts:392-396, 446-459`
  - `packages/draft-core/src/draft-feasibility-solver.ts:2272-2285`
  - `apps/api/src/modules/draft/application/services/draft-state-assembler.service.ts:268-311`
  - `apps/api/src/modules/draft/infrastructure/http/dtos/draft.dto.ts:116-135`
  - `apps/api/src/modules/draft/application/services/draft-room-orchestrator.service.ts:1443-1452, 1608-1638, 1723-1730`
  - `packages/database/prisma/migrations/20261215024822_add_live_draft_room_tables/migration.sql:361-376`
- **Comportamento atual:**
  1. `computeOpeningBidByOvr` (`draft-room-rules.ts:446-459`) aplica 6 valores fixos hardcoded (`>=95 → 14M`, `>=90 → 10M`, `>=85 → 6.5M`, `>=80 → 3.5M`, `>=75 → 2M`, `<75 → 1M`), ignorando completamente `Season.financesConfig.ovrReferenceValueEnabled`, `ovrReferenceValueTiers` e o fator percentual (`10%..100%`, default `50%`) fechados na `A08`/`A11` (`FIN-VAL-01`).
  2. `DraftStateAssemblerService.parseSeasonDraftSetup` (`lines 268-272`) assume `openingBidByOvrReference` default **`true`** mesmo quando `financesConfig.ovrReferenceValueEnabled === false` — injetando preços secretos hardcoded em federações de mercado livre (`FIN-VAL-01`). Além disso, `minBidIncrement` (`500_000`), `minReservePerRemainingSlot` (`1_000_000`), `auctionLotTimerSeconds` (`45`), `auctionAntiSnipingWindowSec` (`10`) e `auctionAntiSnipingExtensionSec` (`15`) usam defaults locais desconectados da sub-seção de Leilão de Abertura do Passo 05 (`A11`).
  3. Enquanto a especificação preliminar da `A08`/`A11` previa piso fixo `>= 0` também no `opening_auction`, toda a pilha (`computeOpeningBidByOvr` `Math.max(1, ...)`, `DraftStateAssemblerService:282`, DTOs `@Min(1)`, SQL `draft_auction_lots_amounts_check` `"openingBid" > 0`, `draft_auction_bids_amount_positive_check` `"amount" > 0` e `PostLedgerEntriesUseCase` `amount <= 0n` / `FIN-LED-03`) exige estritamente valores positivos `>= 1`.
- **Comportamento esperado (validado na `A14`):**
  - `DraftRoomConfigSnapshot` deve receber explicitamente o contrato único de `FIN-VAL-01` (`openingBidMode: 'fixed' | 'ovr_reference_pct'`, `fixedOpeningBid >= 1`, `openingBidOvrPct: 10..100` com valor efetivo calculado `>= 1`, `ovrReferenceValueTiers` da temporada quando `ovrReferenceValueEnabled === true`, `minBidIncrement >= 1`, `auctionLotTimerSeconds`, `auctionAntiSnipingWindowSec`, `auctionAntiSnipingExtensionSec`), **zerando qualquer tabela hardcoded** quando `ovrReferenceValueEnabled === false`.
  - Manter o piso mínimo **`>= 1`** no `opening_auction` em toda a stack (preservando `FIN-LED-03` e os `CHECK`s `> 0` de `draft_auction_lots`/`draft_auction_bids`, retificando `A08`/`A11`), restringindo o valor `0` livre exclusivamente a vendas diretas e agentes livres no Mercado da temporada.

---

#### `A14-02` — Ausência de validação financeira (`DRF-FIN-01`) em `changeLobbyMode`/`startDraftRoom`, ausência de controles de ajuste no Lobby e omissão total de `salaryCapExceedAction = 'block_signings'` e folha projetada
- **Severidade:** `CRÍTICA`
- **Camada:** `Domínio + API + UI`
- **Regra(s):** `DRF-FIN-01`, `FIN-CAP-01`, `AUC-BID-04`, `Premissa #3`, `Premissa #16`
- **Arquivos e linhas:**
  - `apps/api/src/modules/draft/application/services/draft-room-orchestrator.service.ts:575-628, 675-798`
  - `packages/draft-core/src/draft-room-rules.ts:1388-1595, 1608-1845`
  - `apps/web/app/app/federations/[federationId]/draft/_components/draft-turn-banner.tsx:120-250`
  - `apps/web/app/app/federations/[federationId]/draft/_components/draft-my-club-sidebar.tsx:114-142`
- **Comportamento atual:**
  1. **Bypass total de viabilidade financeira no Lobby (`Premissa #3`):** `startDraftRoom` (`lines 691-790`) executa apenas `checkInitialDraftSetupFeasibility` (matriz `Posição × Faixas de OVR`), sem nunca validar se o `availableBalance` real de cada clube (e o conjunto da sala) cobre `minSquadSize * pisoMinimoLeilao` + cotas de `overallRules` em `opening_auction`. `changeLobbyMode` (`lines 575-628`) também permite migrar para `opening_auction` sem qualquer checagem financeira. Se um clube tiver `60M` sob exigência de 3–4 craques `90+` (ou piso incompatível), a sala abre, trava o snapshot e bloqueia **100% da pool** por `DRAFT_AUCTION_INSUFFICIENT_BUDGET` em deadlock imediato.
  2. **Sem diagnóstico de déficit nem controles de ajuste no Lobby:** `DraftTurnBanner` (`lines 120-250`) exibe apenas o switch de clubes vagos e os botões de formato; não mostra o déficit exato por clube nem permite ao `owner`/`admin` ajustar aportes/orçamentos, piso fixo, fator `%` ou tabela OVR antes de abrir a sala (`DRF-FIN-01`, Premissa #3 e #16).
  3. **Teto salarial (`FIN-CAP-01` / `AUC-BID-04`) completamente ignorado:** nem `@repo/draft-core`, nem `DraftStateAssemblerService`, nem `DraftRoomOrchestratorService` carregam `salaryCapEnabled`, `salaryCapAmount`, `salaryCapExceedAction` ou `ovrSalaryTiers` para validação em tempo real. Quando `salaryCapExceedAction === 'block_signings'` está ativo, clubes conseguem nomear e arrematar atletas que estouram o teto salarial durante o Leilão de Abertura! Além disso, `DraftMyClubSidebar` não exibe a **folha projetada por rodada** como apoio visual ao técnico (`DRF-FIN-01`).
- **Comportamento esperado:**
  - Validar `DRF-FIN-01` com o mesmo validador puro em `changeLobbyMode` (diagnóstico no retorno), `startDraftRoom` (erro bloqueante `DRAFT_AUCTION_BUDGET_INFEASIBLE` listando clube a clube o déficit exato) e no Lobby (bloqueando *"Iniciar Draft Agora"* em `opening_auction` até o admin ajustar aportes/piso/fator `%`/tabela OVR via endpoint dedicado em `status === 'lobby'` com `audit_log`).
  - Incorporar `ovrSalaryTiers` + `salaryCap` no `DraftRoomConfigSnapshot` e enforçar `salaryCapExceedAction === 'block_signings'` em `validateDraftPick` e `validateOpeningAuctionBid` no modo `opening_auction` (garantindo inclusive que o teto comporte o salário mínimo das vagas restantes), além de exibir a folha projetada/rodada na `DraftMyClubSidebar` e o salário por rodada de cada atleta na `DraftPoolPanel`.

---

#### `A14-03` — Mutações de Lobby (`PUT /shortlist`, `PATCH /lobby/mode`, `POST /start`) corrompem temporadas `pre_deploy`, ativas ou encerradas, criando `DraftSession(status='lobby')` sobre elencos prontos e liberando 2º draft
- **Severidade:** `CRÍTICA`
- **Camada:** `API + Domínio`
- **Regra(s):** `DRF-CFG-01`, `CMP-TEM-01`, `SQD-ELE-01`, `seguranca-de-aplicacao`
- **Arquivos e linhas:**
  - `apps/api/src/modules/draft/application/services/draft-room-orchestrator.service.ts:2764-2820, 2995-3115`
  - `apps/api/src/modules/draft/application/services/draft-state-assembler.service.ts:615-700`
  - `apps/api/src/modules/draft/infrastructure/database/prisma/adapters/prisma-draft-federation-context.adapter.ts:135-163`
- **Comportamento atual:**
  - Federações criadas com **`balanced_auto + pre_deploy`** nunca criam registro em `draft_sessions`; no `GET /draft`, `DraftStateAssemblerService.assembleCoreState` (`lines 615-700`) sintetiza virtualmente `status: 'completed'` apenas enquanto `session === null`.
  - Porém `ensureLockedSessionAndContextInTx` (`lines 2995-3115`) — invocada por `updateShortlist` (**acessível a qualquer `member` vinculado!**), `changeLobbyMode` e `startDraftRoom` — **não verifica `season.status === 'draft'`, nem `deriveIsLiveDraftPending(context.season)`, nem a existência prévia de `ClubPlayer`s não pré-alocados**.
  - Consequência real imediata:
    1. Se qualquer técnico enviar `PUT /federations/:id/draft/shortlist` em uma federação `pre_deploy` (mesmo já **`active`** ou **`finished`**!), `ensureLockedSessionAndContextInTx` **persiste uma linha `DraftSession(status = 'lobby')`** no PostgreSQL — fazendo `GET /draft` deixar de sintetizar `completed` e **reverter a sala inteira de `completed` para `lobby`**!
    2. Se um `owner`/`admin` chamar `POST /draft/start` em uma temporada `pre_deploy` (`active` ou `finished`), o servidor inicia um **segundo draft completo** sobre elencos já distribuídos (estourando `SQD-ELE-01` ou alocando atletas em temporada encerrada).
    3. `updateShortlist` também não bloqueia quando `session.status === 'completed'`.
- **Comportamento esperado:**
  - `ensureLockedSessionAndContextInTx` (e todos os comandos de mutação do draft) devem bloquear com erro tipado (`DRAFT_ALREADY_COMPLETED` / `DRAFT_SEASON_NOT_IN_DRAFT`) sempre que `context.season.status !== 'draft'`, `!deriveIsLiveDraftPending(context.season)` ou quando já existirem `ClubPlayer`s não pré-alocados sem sessão aberta.
  - `updateShortlist` deve rejeitar alterações quando `session.status === 'completed'` (e não criar sessão lazy em temporadas que não aguardam draft ao vivo).

---

#### `A14-04` — Corrupção silenciosa de `positionCounts`, `overallRules` (`min < 40`) e `ovrSalaryTiers` (`min < 40`), somada à inversão de divisões em `balanced_auto` (`by_division` + `lower_first`)
- **Severidade:** `CRÍTICA`
- **Camada:** `API + Domínio (@repo/draft-core)`
- **Regra(s):** `DRF-QUO-01`, `DRF-OVR-01`, `SQD-OVR-01`, `FIN-SAL-01`, `CMP-DIV-01`, `Premissa #10`, `Premissa #12`
- **Arquivos e linhas:**
  - `apps/api/src/modules/draft/application/services/draft-state-assembler.service.ts:154-194, 346-402`
  - `apps/api/src/shared/domain/pes6/pes6-salary.policy.ts:75-85`
  - `packages/draft-core/src/draft-engine.ts:152-240, 448`
  - `apps/api/src/modules/draft/application/services/draft-room-orchestrator.service.ts:806-816, 2562-2578`
- **Comportamento atual:**
  1. **Corrupção de `positionCounts`:** `DraftStateAssemblerService.parseSeasonDraftSetup` (`lines 157-161`) aplica tetos/pisos arbitrários (`goalkeepers: 1..5`, `defenders: 2..12`, `midfielders: 2..12`, `forwards: 1..10`) e substitui silenciosamente qualquer valor válido fora desses intervalos (ex.: `defenders: 1`, `defenders: 13`, `goalkeepers: 6`, `forwards: 11` — todos válidos pela `DRF-QUO-01` `>= 1` por setor e soma `11..32`) pelo fallback (`2/6/6/4`)!
  2. **Corrupção de `overallRules` e `ovrSalaryTiers` abaixo de OVR `40` (`Premissa #10`):**
     - `draft-state-assembler.service.ts:188-189`: `min = readInt(item['range'], 'min', 70, 40, 99)` transforma qualquer regra com `min < 40` (ex.: `1..65` em `.opt` editado) em `min = 70`; em seguida `max = readInt(..., 'max', 99, min, 99)` falha pois `65 < 70` e reescreve `max = 99` — transformando silenciosamente a faixa **`1..65`** em **`70..99`**!
     - `pes6-salary.policy.ts:78-79`: `minOverall = readSafeInt(item, 'minOverall', 60, 40, 99)` provoca a mesma corrupção ao gravar `ClubPlayer.salary` em cada pick/liquidação/finalização do draft.
  3. **Inversão de divisões em `balanced_auto` pós-deploy (`by_division` + `lower_first`):** `startDraftRoom` (`line 809`) e `rerollBalancedDraft` (`line 2565`) passam `orderedClubIds: blueprint.clubOrder` / `session.clubOrder` (onde `lower_first` coloca clubes da **Série B antes da Série A**) para `buildSetupContextForCore`, mantendo `draftConfig.clubOrderMode = 'by_division'` e ordenando `divisions` por `level ASC`. Em `simulateBalancedDraft` (`draft-engine.ts:448`), `resolveClubOrder → getDivisionAssignments` (`lines 152-186`) fatia `selectedClubs` sequencialmente por `clubsCount` ignorando o `divisionId` real — **rotulando clubes da Série B como Série A (e vice-versa) e invertendo a ordem do sorteio!** Além disso, `resolveClubOrder` (`line 222`) agrupa por `divisionLevel`, fundindo duas ligas do mesmo nível.
- **Comportamento esperado:**
  - Aceitar `1..29` por setor (validando apenas `>= 1` nos 4 setores e soma `11..32` pela `DRF-QUO-01`) e aceitar `1..99` em `overallRules` e `ovrSalaryTiers` (`SQD-OVR-01`, Premissa #10).
  - Carregar o vínculo explícito `divisionId` em cada `DraftClub` (ou `clubIds` em cada `DraftDivisionContext`, alinhado à Premissa #12/`CMP-DIV-01`), eliminando o fatiamento posicional de `getDivisionAssignments` e preservando `session.clubOrder` no `balanced_auto`.

---

#### `A14-05` — Vulnerabilidade de fair-play (*Seed Cherry-Picking*) no `balanced_auto` pós-deploy (`customSeed` livre + algoritmo determinístico público no cliente)
- **Severidade:** `CRÍTICA`
- **Camada:** `Domínio + API + UI`
- **Regra(s):** `DRF-CFG-01`, `FED-MEM-09`, `seguranca-de-aplicacao`
- **Arquivos e linhas:**
  - `apps/api/src/modules/draft/application/services/draft-room-orchestrator.service.ts:2530-2603`
  - `apps/api/src/modules/draft/infrastructure/http/dtos/draft.dto.ts:169-174`
  - `apps/web/app/app/federations/[federationId]/draft/_components/draft-balanced-live-panel.tsx:107-137`
  - `packages/draft-core/src/draft-engine.ts:439-1134`
- **Comportamento atual:**
  - No modo `balanced_auto` pós-deploy, `DraftBalancedLivePanel` exibe a prévia completa dos elencos sorteados de todos os clubes (incluindo o clube do próprio `owner`/`admin`, que pode participar como técnico pela `FED-MEM-09`) e oferece um campo de texto livre **`customSeed`** enviado a `POST /draft/balanced/reroll`.
  - Como `simulateBalancedDraft` é público no bundle frontend (`@repo/draft-core`) e `GET /draft` entrega todos os inputs (`clubs`, `pool`, `preAllocations`, `config`), o organizador participante pode testar milhares de seeds localmente no DevTools até achar uma string que entregue os melhores jogadores ao seu clube (ou a um amigo), digitar essa única `customSeed` na caixa *"Seed opcional..."* (consumindo apenas `1` re-sorteio limpo na auditoria) e clicar em *"Travar e Liberar Temporada"*.
  - Trata-se exatamente da mesma classe de vulnerabilidade identificada e fechada no sorteio de clubes (`A13-02` / Premissa #21).
- **Comportamento esperado:**
  - Eliminar a possibilidade de escolha maliciosa de seed pré-sorteio: gerar entropia criptográfica no servidor (`CSPRNG`) a cada abertura/re-sorteio (opcionalmente combinada com tag textual livre via `SHA-256(tagAdmin + serverNonce)`), mantendo a reprodutibilidade verificável pós-execução sem permitir simulação antecipada de uma seed vencedora (ver **Dúvida #1**).

---

#### `A14-06` — `resolveTurnTimeout` sem candidato elegível em `opening_auction` usa `advanceTurnSchedule` em vez de `advanceOpeningAuctionSchedule`, ativando clubes já cheios e arriscando encerramento prematuro sem `SquadGamePlan` 364B
- **Severidade:** `CRÍTICA`
- **Camada:** `API + Domínio`
- **Regra(s):** `DRF-TMO-01`, `DRF-QUO-01`, `SQD-TAC-01`
- **Arquivos e linhas:**
  - `apps/api/src/modules/draft/application/services/draft-room-orchestrator.service.ts:2434-2510, 3172-3202`
- **Comportamento atual:**
  - Quando `resolveTurnTimeout` roda em `opening_auction` sem lote aberto (timeout de nomeação) e `selectAutoPickCandidate` retorna `null` (ex.: clube sem caixa suficiente ou pool esgotada para suas restrições), o ramo `if (!candidate)` (`lines 2436-2508`) avança o cronograma chamando **`advanceTurnSchedule`** (`line 2457`) em vez de **`advanceOpeningAuctionSchedule`**!
  - Diferentemente de `snake`, no `opening_auction` o cronograma contém slots futuros de clubes que **já fecharam seu elenco** (porque arremataram jogadores nomeados por rivais). `advanceTurnSchedule` não pula clubes cheios nem cria rodadas extras para clubes incompletos:
    1. Ativa imediatamente um slot de clube já cheio (`DRAFT_SQUAD_FULL`), gerando uma cascata de timeouts e skips indevidos;
    2. Ao chegar ao fim dos slots iniciais sem criar rodada extra, encerra o draft prematuramente (`advanced.isCompleted = true`) com clubes incompletos (`< 11` atletas);
    3. Em `completeDraftAndActivateSeasonInTx` (`line 3179`), clubes com `< 11` jogadores são pulados silenciosamente (`if (clubPlayers.length < 11) continue;`), ativando a temporada **sem criar `SquadGamePlan` 364B** para esses clubes!
- **Comportamento esperado:**
  - Em `opening_auction`, usar `advanceOpeningAuctionSchedule` também no ramo de slot pulado (`!candidate`), impedindo ativar slots de clubes já completos e garantindo que clubes incompletos com opções elegíveis continuem recebendo turnos; além disso, detectar deadlock real de sala (quando nenhum clube incompleto possui candidato elegível) em vez de ativar temporada com elencos inválidos (`< 11`).

---

### ALTA

#### `A14-07` — Bug de paginação em `loadSessionChildren` (`orderBy: sequence ASC`, `take: 120`): Trilha de Auditoria congela definitivamente nos primeiros 120 eventos do draft
- **Severidade:** `ALTA`
- **Camada:** `API + Banco`
- **Regra(s):** `DRF-AUD-01`, `AUC-RT-01`
- **Arquivos e linhas:**
  - `apps/api/src/modules/draft/infrastructure/database/prisma/repositories/prisma-draft-room.repository.ts:648-675`
  - `apps/api/src/modules/draft/application/services/draft-room-orchestrator.service.ts:3327-3331`
  - `apps/api/src/modules/draft/application/services/draft-state-assembler.service.ts:883-885`
- **Comportamento atual:**
  - `PrismaDraftRoomRepository.listRoomEvents` executa sempre `orderBy: { sequence: 'asc' }` com `take: params.limit ?? 120`.
  - Para catch-up incremental (`afterSequence !== undefined`), a ordem crescente (`ASC`) é correta; contudo, `loadSessionChildren` (`orchestrator:3327`) chama `listRoomEvents({ federationId, sessionId, limit: 120 })` **sem `afterSequence`**.
  - Em qualquer draft real (ex.: 16 clubes × 18 jogadores = 288 picks, ou 1.000+ eventos com lances de leilão), o banco retorna **sempre os 120 eventos mais antigos (`#1..#120`)** e descarta todos os novos (`#121..#1000+`)! `DraftStateAssemblerService:883` apenas inverte esses mesmos `#120..#1`, deixando a aba **Auditoria** permanentemente congelada no evento `#120` enquanto o cabeçalho mostra `120 evento(s) • seq #342`.
- **Comportamento esperado:**
  - Quando `afterSequence === undefined` (carregamento do snapshot mais recente), consultar os últimos `N` eventos em `orderBy: { sequence: 'desc' }` (ou criar método explícito `listRecentRoomEvents`), mantendo `orderBy: { sequence: 'asc' }` exclusivamente para catch-up incremental `sequence > afterSequence`.

---

#### `A14-08` — Violação de `FIN-AUT-01` (`balanceVisibility = 'club_and_admins'`): `commissioner` vê saldos de rivais e `opening_auction` expõe saldos exatos de todos os clubes no payload e na UI
- **Severidade:** `ALTA`
- **Camada:** `API + UI`
- **Regra(s):** `FIN-AUT-01`, `PLT-TEN-01`, `Premissa #16`
- **Arquivos e linhas:**
  - `apps/api/src/modules/draft/application/services/draft-state-assembler.service.ts:936-965`
  - `apps/web/app/app/federations/[federationId]/draft/_components/draft-rosters-audit-views.tsx:111-121`
- **Comportamento atual:**
  1. Em `DraftStateAssemblerService.buildWireResponse` (`lines 940-942`), `isAdminOrStaff` inclui `FederationMemberRole.COMMISSIONER`, liberando `initialBudget` e `remainingBudget` de todos os clubes para comissários mesmo sob `balanceVisibility = 'club_and_admins'` — contradizendo diretamente `FIN-AUT-01` (validado na `A08`: leitura de saldos de terceiros é exclusiva de `owner` e `admin`).
  2. Na linha `945`, o mascaramento é desativado completamente quando `draftMode === 'opening_auction'` (`&& params.roomState.config.draftMode !== 'opening_auction'`), enviando o caixa exato de todos os rivais na rede e exibindo `"Saldo restante"` de cada rival em `DraftRostersView:111-121`.
- **Comportamento esperado:**
  - Remover `FederationMemberRole.COMMISSIONER` da exceção administrativa (`isAdminOrStaff → canUserControlDraftRoom(params.viewerRole)`).
  - Definir com o dono do produto se no `opening_auction` a visibilidade dos saldos rivais é intencional (transparência da mesa de leilão) ou se também deve respeitar `balanceVisibility = 'club_and_admins'` (ver **Dúvida #2**).

---

#### `A14-09` — Ordem invertida do histórico de lances (`listBidsByLot` `ASC` vs `@repo/draft-core`/UI `DESC`): UI destaca o lance inicial mais antigo como líder e enterra novos lances no fim do scroll
- **Severidade:** `ALTA`
- **Camada:** `API + UI`
- **Regra(s):** `AUC-RT-01`, `estados-de-interface`
- **Arquivos e linhas:**
  - `apps/api/src/modules/draft/infrastructure/database/prisma/repositories/prisma-draft-room.repository.ts:476`
  - `apps/api/src/modules/draft/application/services/draft-state-assembler.service.ts:856-867`
  - `packages/draft-core/src/draft-room-rules.ts:2764-2774`
  - `apps/web/app/app/federations/[federationId]/draft/_components/draft-live-auction-stage.tsx:369-378`
- **Comportamento atual:**
  - No `@repo/draft-core` (`placeOpeningAuctionBid:2764`), novos lances são inseridos no índice `0` (`[newBid, ...lot.bids]`, ordem **decrescente**), e `DraftLiveAuctionStage:369-378` destaca **`idx === 0`** com borda/fundo neon `border-primary/45 bg-primary/10` como lance vencedor atual.
  - Entretanto, `PrismaDraftRoomRepository.listBidsByLot` (`line 476`) busca `orderBy: { createdAt: 'asc' }` (sem desempate por `amount`/`id`), e `DraftStateAssemblerService:856` preserva essa ordem **crescente**. Resultado em produção: o **lance de nomeação mais antigo** fica eternamente no topo destacado em verde enquanto os lances mais altos somem abaixo da dobra do `ScrollArea` (`max-h-64`)!
- **Comportamento esperado:**
  - Ordenar `listBidsByLot` em `orderBy: [{ amount: 'desc' }, { createdAt: 'desc' }]` (ou inverter canonicamente em `DraftStateAssemblerService` para casar 1:1 com `@repo/draft-core`), garantindo que o lance líder mais recente fique sempre em `idx === 0`.

---

#### `A14-10` — Resiliência de timers BullMQ e Outbox: sem sweeper de recuperação de prazos vencidos, `cancelSessionTimers` limitado a `500` jobs globais e `InProcessRealtimePublisherAdapter` engole eventos sem broadcaster
- **Severidade:** `ALTA`
- **Camada:** `API (Queues / Realtime / Outbox)`
- **Regra(s):** `DRF-TMO-01`, `AUC-LIQ-01`, `AUC-RT-01`, `consistencia-e-concorrencia`, `observabilidade-e-erros`
- **Arquivos e linhas:**
  - `apps/api/src/modules/draft/infrastructure/queues/bullmq-draft-timer.scheduler.ts:165-180`
  - `apps/api/src/modules/draft/application/services/draft-room-orchestrator.service.ts:3391-3420`
  - `apps/api/src/shared/infrastructure/realtime/adapters/in-process-realtime-publisher.adapter.ts:21-26`
- **Comportamento atual:**
  1. **Zero auto-recuperação de timers perdidos:** em `applyPostCommitEffects` (`orchestrator:3415-3420`), qualquer falha transitória ao agendar o job no Redis é engolida com `logger.warn`. Também não existe nenhum sweeper periódico consultando `draft_sessions WHERE status = 'live' AND turnEndsAt <= NOW()` ou `draft_auction_lots WHERE status = 'open' AND endsAt <= NOW()`. Se o Redis reiniciar, perder chaves voláteis ou oscilar no momento do agendamento, a sala trava indefinidamente em `00:00` até intervenção manual.
  2. **`cancelSessionTimers` frágil em escala:** `bullmq-draft-timer.scheduler.ts:168` chama `this.queue.getDelayed(0, 500)` sobre a fila global compartilhada de todas as federações — além de O(N) global, qualquer job além da posição `500` nunca é cancelado.
  3. **Descarte silencioso no Outbox:** `InProcessRealtimePublisherAdapter.publish` (`lines 21-26`) apenas loga warning e retorna `void` quando não há broadcaster registrado (ex.: processo worker sem WS ou janela de inicialização), fazendo `OutboxRelayService` marcar o evento `DraftRoomUpdated` como `PROCESSED` sem jamais publicá-lo no Redis/Socket.IO.
- **Comportamento esperado:**
  - Adicionar reconciliador/sweeper periódico leve no backend para sessões `live` com `turnEndsAt <= now` e lotes `open` com `endsAt <= now` (disparando os mesmos handlers idempotentes já existentes).
  - Rastrear `activeJobId` da sessão/lote (ou usar `queue.remove(jobId)` determinístico / paginação completa) em vez de `getDelayed(0, 500)`.
  - Em `InProcessRealtimePublisherAdapter` (ou publicando diretamente via `@socket.io/redis-emitter` quando `REDIS_URL` ativo), falhar o handler quando o broadcaster ainda não está pronto para que o `OutboxRelayService` execute retry.

---

#### `A14-11` — Ausência de trava cruzada com `club_draw` em `startDraftRoom`, mismatch de nomenclatura de status (`'live' | 'paused'` vs `'in_progress'`) e `Federation.status` não atualizado na conclusão do draft
- **Severidade:** `ALTA`
- **Camada:** `API + Domínio + Docs`
- **Regra(s):** `FED-MEM-05`, `FED-MEM-08`, `FED-MEM-10`, `FED-CAD-01`, `Premissa #20`, `Premissa #21`
- **Arquivos e linhas:**
  - `apps/api/src/modules/draft/application/services/draft-room-orchestrator.service.ts:675-710, 3162-3245`
  - `apps/api/src/modules/draft/infrastructure/database/prisma/adapters/prisma-draft-federation-context.adapter.ts:446-475`
  - `apps/api/src/modules/draft/domain/enums/draft.enum.ts:9-15`
  - `apps/web/app/app/federations/[federationId]/draft/_components/draft-turn-banner.tsx:180-217`
- **Comportamento atual:**
  1. `startDraftRoom` (`lines 675-710`) não verifica `federation.clubAssignmentMode === 'club_draw'` nem se ao menos 1 rodada de `club_draw_sessions` já foi travada (`status = 'locked'`), contrariando a trava bidirecional fechada na `A13` (Premissa #21).
  2. Os relatórios `A12`/`A13` e `docs/ai/{produto-e-dominio.md,catalogo-de-regras.md}` citam `DraftSession.status === 'in_progress'`, mas o enum real em `draft.enum.ts:9-14` e na constraint SQL `draft_sessions_status_check` é **`'lobby' | 'live' | 'paused' | 'completed'`** — portanto o bloqueio em onboarding/trocas/sorteio durante draft ativo deve checar `status IN ('live', 'paused')` (nunca `'in_progress'`, o que geraria filtro morto!).
  3. Ao concluir o draft, `completeDraftAndActivateSeasonInTx` (`line 3218`) chama apenas `activateSeasonIfDraft` (`seasons.status: 'draft' → 'active'`), sem transicionar `federations.status` quando a federação nasceu em status de pré-temporada (`'pending'` legado em `federation.enum.ts:71`).
- **Comportamento esperado:**
  - Exigir em `startDraftRoom` (quando `clubAssignmentMode === 'club_draw'`) pelo menos 1 `ClubDrawSession` `locked`, salvo confirmação explícita `allowVacantClubs = true` (exibindo aviso claro no `DraftTurnBanner`).
  - Padronizar a documentação e os bloqueios cruzados da `A12`/`A13` para `DraftSession.status IN ('live', 'paused')`.
  - Alinhar a transição de status da federação/temporada ao concluir o draft com o ciclo `open_registrations` / `active_season` (Premissa #19 / `A11`).

---

#### `A14-12` — Segurança HTTP/WS: spoofing trivial de `X-Forwarded-For` burla rate limit por IP no `DraftGateway`, e rotas HTTP pesadas de `/draft` não possuem `@Throttle`
- **Severidade:** `ALTA`
- **Camada:** `API (HTTP + WS)`
- **Regra(s):** `seguranca-de-aplicacao`, `AUC-RT-01`
- **Arquivos e linhas:**
  - `apps/api/src/modules/draft/infrastructure/ws/draft.gateway.ts:92-104, 193-201`
  - `apps/api/src/modules/draft/infrastructure/http/controllers/federation-draft.controller.ts:61-378`
  - `apps/api/src/shared/infrastructure/http/security.module.ts:1-46`
- **Comportamento atual:**
  1. `extractClientIp` (`draft.gateway.ts:92-104`) lê `forwarded.split(',')[0]?.trim()`. Como qualquer cliente pode enviar um cabeçalho arbitrário `X-Forwarded-For: 1.2.3.<rand>` (que proxies acrescentam à direita), o atacante rotaciona a chave `draft:connect:ip:<ip>` a cada tentativa e **burla integralmente `WS_CONNECT_IP_RATE_LIMIT` (`120/min`)**.
  2. Nenhuma rota de `FederationDraftController` possui `@Throttle` (e `SecurityModule` não registra `ThrottlerGuard` global): qualquer membro autenticado pode inundar `POST /draft/dry-run`, `GET /draft`, `POST /draft/picks` ou `POST /draft/auction/bids` (que disparam cargas pesadas no PostgreSQL e solver de fluxo).
- **Comportamento esperado:**
  - Em `extractClientIp`, respeitar a cadeia confiável do proxy (ex.: `client.conn.remoteAddress` quando sem proxy configurado ou último hop confiável à direita conforme `TRUST_PROXY_HOPS`), nunca o primeiro elemento controlável pelo cliente.
  - Aplicar rate limiting HTTP por usuário/IP nas rotas de `/draft` (especialmente `/dry-run`, `/picks`, `/auction/nominate`, `/auction/bids` e `/shortlist`).

---

#### `A14-13` — Gargalo severo de escala em tempo real: cada lance/pick dispara tempestade de `GET /draft` completos (5k jogadores + `attributes99` + `formationsJson`), `loadFederationDraftContext` roda até 3× por mutação e cliente revalida 5k jogadores a cada lance
- **Severidade:** `ALTA`
- **Camada:** `API + UI`
- **Regra(s):** `AUC-RT-01`, `draft-engine` (desempenho)
- **Arquivos e linhas:**
  - `apps/api/src/modules/draft/infrastructure/database/prisma/adapters/prisma-draft-federation-context.adapter.ts:165-230`
  - `apps/api/src/modules/draft/application/services/draft-room-orchestrator.service.ts:340-360, 1110-1370, 1735-1960, 3115-3159`
  - `apps/web/app/app/federations/[federationId]/draft/_components/use-federation-draft-room.ts:575-625, 851-896`
  - `packages/draft-core/src/draft-room-rules.ts:3003-3030`
- **Comportamento atual:**
  1. **Tempestade de full-snapshot no `opening_auction`:** `DraftRoomUpdated` envia apenas `{ sequence, action, status }` sem delta. Ao receber um lance (que pode ocorrer a cada 1–2s), todos os 16–140 clientes conectados executam **`GET /federations/:id/draft` completo**, transferindo toda a pool de até 5.000+ jogadores a cada lance! Mesmo o canal `draft:sync` (`use-federation-draft-room.ts:598-625`) descarta `syncRes.events` e cai no mesmo `GET /draft` completo.
  2. **Over-fetching 3× por mutação no backend:** `PrismaDraftFederationContextAdapter.loadFederationDraftContext` (`lines 165-230`) busca `players` completo (incluindo o JSONB gigante `attributes99` de 26 campos por atleta!) e `optionFileSnapshot.formationsJson` (364B × até 140 clubes) — **campos usados exclusivamente na finalização do draft** — em TODA requisição. E em `submitDraftPick` / `nominateAuctionPlayer` / `placeAuctionBid`, `requireContext` é chamado **3 vezes** na mesma requisição (`requireLockedSessionAndContextInTx` antes do lock + depois do lock + `refreshedContext` no final)!
  3. **Recomputação desnecessária de 5k jogadores no navegador:** em `use-federation-draft-room.ts:851-896`, `shouldEvaluatePoolDryRun` permanece `true` **mesmo com lote aberto em `opening_auction`** (`activeAuction !== null`), fazendo cada lance recebido disparar `validateDraftPick` (incluindo solver de viabilidade + budget!) sobre todos os 5.000 jogadores da pool!
  4. Em `selectAutoPickCandidate` (`draft-room-rules.ts:3003-3030`), no modo `best_fit`, todos os 5.000 atletas são filtrados/validados antes de ordenar por OVR, em vez de ordenar primeiro por `overall DESC` e fazer *short-circuit* no primeiro candidato elegível.
- **Comportamento esperado:**
  - Separar carga leve da sala (`players` sem `attributes99` e sem `formationsJson`, carregados apenas em `completeDraftAndActivateSeasonInTx`) e eliminar a 1ª/3ª leitura redundante nas mutações (usando `resolveActiveSeasonId` antes do lock e atualizando o contexto em memória pós-mutação).
  - Evoluir `draft:state_changed` / `draft:sync` para entregar **deltas leves** (novo lance, novo pick, lote liquidado, mudança de status/relógio), deixando `GET /draft` completo apenas para carga inicial e gaps maiores (`AUC-RT-01`), mantendo a pool estática em memória/cache imutável no cliente.
  - Pausar `shouldEvaluatePoolDryRun` quando `activeAuction !== null` (lote aberto) ou calcular elegibilidade lazy/memoizada por `(category, overallBucket, openingBid)` (~20 chaves em vez de 5.000 chamadas), e aplicar short-circuit por `overall DESC` em `selectAutoPickCandidate('best_fit')`.

---

### MÉDIA

#### `A14-14` — Lacuna de `sequence` em `finalizeDraftRoom` (`balanced_auto`), pausa indevida permitida em `balanced_auto` e ausência de `audit_log` (`PLT-AUD-01`) em intervenções manuais do admin
- **Severidade:** `MÉDIA`
- **Camada:** `API + Domínio`
- **Regra(s):** `AUC-RT-01`, `DRF-AUD-01`, `PLT-AUD-01`, `observabilidade-e-erros`
- **Arquivos e linhas:**
  - `apps/api/src/modules/draft/application/services/draft-room-orchestrator.service.ts:942-1085, 1986-2295, 2320-2603, 2707-2736`
  - `apps/api/src/modules/draft/domain/entities/draft-session.entity.ts:272-327`
- **Comportamento atual:**
  1. Em `finalizeDraftRoom` (`balanced_auto`, `line 2707`), `session.advanceSchedule(...)` incrementa `sequence` sem gravar `draft_room_events`, seguido por `session.complete(...)` (`line 3164`) que incrementa `sequence` novamente — criando uma lacuna permanente (`#N → #N+2`) na sequência monotônica de `draft_room_events`.
  2. `pauseDraftRoom` e `DraftSession.pause` não bloqueiam `mode === 'balanced_auto'` (que não possui relógio); se pausado via API, chamar `POST /finalize` falha com `DomainError('DRAFT_NOT_LIVE')` em `session.advanceSchedule` (`line 2707`).
  3. Intervenções administrativas manuais sensíveis (`pauseDraftRoom`, `resumeDraftRoom`, `rerollBalancedDraft`, `resolveTurnTimeout` manual e `settleAuctionLot` manual) registram apenas `draft_room_events`, sem gravar entrada em `audit_logs` (`PLT-AUD-01`). Além disso, `resumeDraftRoom` (`line 1050`) omite `correlationId` ao reagendar `turn_timeout`.
- **Comportamento esperado:**
  - Passar `schedule: []` e `currentSlotIndex: 0` diretamente para `session.complete(...)` em `finalizeDraftRoom`, eliminando o incremento duplicado de `sequence`.
  - Proibir `pauseDraftRoom` em `balanced_auto` (`DRAFT_PAUSE_UNSUPPORTED_MODE`).
  - Gravar `audit_logs` em todas as intervenções manuais administrativas da sala e incluir `correlationId` em `resumeDraftRoom`.

---

#### `A14-15` — Bugs de UX e fidelidade no Leilão de Abertura & Quadro de Picks: escrow oculto no saldo do líder, sem input de `openingBidOverride`, botão *"Dar Lance"* ativo em `00:00`, vencedor omitido no `DraftBoardView` e modal sem nome do clube vago
- **Severidade:** `MÉDIA`
- **Camada:** `UI + API`
- **Regra(s):** `DRF-FIN-01`, `FIN-ESC-01`, `FED-MEM-08`, `estados-de-interface`
- **Arquivos e linhas:**
  - `apps/api/src/modules/draft/application/services/draft-state-assembler.service.ts:753-774`
  - `apps/web/app/app/federations/[federationId]/draft/_components/draft-my-club-sidebar.tsx:114-135`
  - `apps/web/app/app/federations/[federationId]/draft/_components/draft-pick-confirm-dialog.tsx:66-140`
  - `apps/web/app/app/federations/[federationId]/draft/_components/draft-live-auction-stage.tsx:76-82, 240-296`
  - `apps/web/app/app/federations/[federationId]/draft/_components/draft-board-view.tsx:41-55, 232-285`
- **Comportamento atual:**
  1. **Escrow invisível para o líder:** `DraftStateAssemblerService:765` soma `+ openLot.currentBid` de volta em `club.remainingBudget` para a matemática do solver, sem expor `escrowReserved` nem `availableBalance` líquido — fazendo a `DraftMyClubSidebar` mostrar o caixa cheio mesmo com valor retido em escrow no lote atual.
  2. **Sem `openingBidOverride` na UI e sem identificação do clube vago no modal:** `POST /auction/nominate` já aceita `openingBidOverride`, mas `DraftPickConfirmDialog` não oferece input para ofertar acima do lance base na nomeação (ver **Dúvida #4a**); além disso, quando `isOperatingVacantClub === true`, o modal não informa qual clube vago receberá o jogador (risco de erro quando o admin também possui clube próprio).
  3. **Botão *"Dar Lance"* ativo após `00:00` e atalhos `+1x/+2x/+4x` fora do teto:** como `DraftTurnCountdown` é isolado, `DraftLiveAuctionStage` não re-executa `validateUserBidDryRun` quando o cronômetro chega a `00:00`, deixando *"Dar Lance"* clicável até o servidor liquidar; e os botões de incremento rápido não se desabilitam quando ultrapassam `maxAllowedBid`.
  4. **`DraftBoardView` enganoso no `opening_auction`:** o card do atleta arrematado é renderizado sob a coluna do clube **nomeador** (`slot.clubId`) sem mostrar qual clube efetivamente **arrematou** (`pick.clubId`), confundindo quem consulta o Quadro de Picks.
- **Comportamento esperado:**
  - Expor `escrowReserved` em `DraftRoomClub` (ou distinguir na UI *"Saldo Livre"* + *"Em Escrow"*), identificar explicitamente o clube alvo no `DraftPickConfirmDialog` quando `isOperatingVacantClub === true`, desabilitar lances ao expirar o contador local (`isLotExpired`) e desabilitar atalhos acima de `maxAllowedBid`, e exibir badge *"Arrematado por [SIGLA]"* no `DraftBoardView` quando `pick.clubId !== slot.clubId`.

---

#### `A14-16` — Divergências entre `@repo/draft-core` e backend (slots extras no leilão, `skip_turn` residual, validação duplicada de `openingBidOverride`, `parsePosition` com fallback `'CF'` e `optSlotIndex`)
- **Severidade:** `MÉDIA`
- **Camada:** `Domínio (@repo/draft-core) + API`
- **Regra(s):** `fonte-unica-de-regras`, `DRF-TMO-01`, `SQD-PLY-01`, `Premissa #19`
- **Arquivos e linhas:**
  - `packages/draft-core/src/draft-room-rules.ts:2898-2925, 3115-3155`
  - `packages/draft-core/src/draft-types.ts:116-119, 281-285`
  - `apps/api/src/modules/draft/application/services/draft-room-orchestrator.service.ts:250-275, 1545-1595`
  - `apps/api/src/modules/draft/infrastructure/database/prisma/adapters/prisma-draft-federation-context.adapter.ts:52-57, 346`
- **Comportamento atual:**
  1. Na geração de turnos extras de `opening_auction`, o backend (`advanceOpeningAuctionSchedule:257-269`) cria uma rodada nova inteira (`lastRound + 1`) para todos os clubes incompletos, enquanto `@repo/draft-core` (`settleOpeningAuctionLot:2898-2920`) adiciona 1 slot por vez com `Math.ceil(nextPickNumber / nextClubs.length)` (podendo gerar dois slots do mesmo clube na mesma `roundNumber`, sobrescrevendo células em `slotsByClubId` no `DraftBoardView`).
  2. `skip_turn` permanece em `DraftTimeoutPolicy`, `DRAFT_TIMEOUT_LABELS`, `VALID_TIMEOUT_POLICIES` e UI, embora removido na `A11` (`DRF-TMO-01`, Premissa #19) e ignorado por `resolveTurnTimeout`.
  3. `nominateAuctionPlayer` no backend (`lines 1551-1592`) recria a validação de `openingBidOverride` montando um `activeAuction` sintético em vez de chamar uma função pura dedicada do `@repo/draft-core` (e ainda perde o cache `WeakMap` do `coreState`).
  4. `PrismaDraftFederationContextAdapter.parsePosition` (`lines 52-57`) cai silenciosamente para `'CF'` em vez de lançar `DomainError('CORRUPTED_PLAYER_POSITION')`; e `assignDraftedPlayerToClub` (`line 346`) usa `existingRows.length` como `optSlotIndex` (assumindo ausência de buracos, em vez de `max(optSlotIndex) + 1`).
- **Comportamento esperado:**
  - Extrair `advanceOpeningAuctionSchedule` e `validateAuctionNomination` como funções puras únicas em `@repo/draft-core` consumidas tanto pelo backend quanto pelos testes/simulador, remover `skip_turn`, rejeitar posições corrompidas explicitamente e calcular `optSlotIndex` a partir do maior índice existente `+ 1`.

---

#### `A14-17` — Lacunas de contexto na UI da Sala: `DraftAuditView` omite parâmetros de leilão e data/`Federation.timezone` (`PLT-TIM-01`), `DraftPoolPanel` omite `growthType` e salário, e `DraftRoomHeader` hardcoda `"p/ mercado"` e exibe `Timeout` em `balanced_auto`
- **Severidade:** `MÉDIA`
- **Camada:** `UI + API`
- **Regra(s):** `PLT-TIM-01`, `DRF-CFG-01`, `FIN-SAL-01`, `TRN-AGE-01`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/[federationId]/draft/_components/draft-rosters-audit-views.tsx:194-285`
  - `apps/web/app/app/federations/[federationId]/draft/_components/draft-room-header.tsx:397, 444-447`
  - `apps/web/app/app/federations/[federationId]/draft/_components/draft-pool-panel.tsx:245-330`
  - `apps/web/app/app/federations/[federationId]/draft/_components/draft-turn-banner.tsx:180-217`
- **Comportamento atual:**
  - `DraftAuditView` não mostra os parâmetros do Leilão de Abertura (`auctionLotTimerSeconds`, `minBidIncrement`, piso/fator `%`, anti-sniping), mostra `Relógio / Timeout` mesmo em `balanced_auto` e formata horários com `toLocaleTimeString("pt-BR")` sem data nem `Federation.timezone` (`PLT-TIM-01`).
  - `DraftRoomHeader` exibe `+N excedente previsto p/ mercado` mesmo quando `surplusPolicy === 'excluded'` (*Fora da Temporada*) e exibe o badge `Timeout: ...` mesmo em `balanced_auto`.
  - `DraftPoolPanel` não exibe `growthType` (curva de evolução PES 6, `A03`) nem o salário por rodada (`FIN-SAL-01`) nos cards dos atletas; e o banner de clubes vagos em `DraftTurnBanner` não tem atalho direto para `/onboarding`.
- **Comportamento esperado:**
  - Exibir o bloco de parâmetros do Leilão de Abertura no `DraftAuditView`, ocultar `Timeout` em `balanced_auto`, formatar timestamps com data + hora em `Federation.timezone`, ajustar a legenda de excedentes conforme `surplusPolicy`, exibir `growthType` e salário/rodada na `DraftPoolPanel`, e adicionar link rápido para `/onboarding` no alerta de clubes vagos.

---

### BAIXA

#### `A14-18` — Higiene de código e lacunas de testes: `updateShortlist` aceita atletas já draftados, `visibleLimit` não reseta ao filtrar, campos legados em `DraftConfig`, `BullMqDraftTimerScheduler` só testado em no-op e ausência de testes de concorrência real e de UI
- **Severidade:** `BAIXA`
- **Camada:** `API + UI + Testes`
- **Regra(s):** `politica-de-testes`, `padroes-de-teste`, `leilao-tempo-real`, `typescript-e-modelagem`
- **Arquivos e linhas:**
  - `apps/api/src/modules/draft/application/services/draft-room-orchestrator.service.ts:2790-2806`
  - `apps/api/src/modules/draft/infrastructure/queues/bullmq-draft-timer.scheduler.spec.ts:1-55`
  - `apps/web/app/app/federations/[federationId]/draft/_components/draft-pool-panel.tsx:100`
  - `packages/draft-core/src/draft-types.ts:116-119, 173-174`
- **Comportamento atual:**
  1. `updateShortlist` (`orchestrator:2790-2806`) filtra apenas `validPoolIds` sem descartar jogadores já draftados (`draftedIds`).
  2. `DraftPoolPanel` (`line 100`) mantém `visibleLimit` após trocar filtros/busca.
  3. `DraftConfig` em `@repo/draft-core` ainda declara `pauseTimerOutsideHours` e `allowPickTrading` legados (removidos na `A11`/Premissa #19).
  4. `bullmq-draft-timer.scheduler.spec.ts` testa apenas o modo no-op (`REDIS_URL = null`), sem cobrir `jobId`, `delay`, `cancelSessionTimers` nem re-enfileiramento de erro transitório; não existe teste de integração de **lances simultâneos reais (`Promise.all`)** contra PostgreSQL no `DraftRoomOrchestratorService` (exigido por `.claude/rules/leilao-tempo-real.md`), e não há testes de componentes/hook para `/draft/_components/`.
- **Comportamento esperado:**
  - Filtrar `draftedIds` em `updateShortlist`, resetar `visibleLimit` ao mudar filtros, limpar campos legados de `DraftConfig` e complementar a cobertura com testes de BullMQ (mock de `Queue`/`Worker`), teste de concorrência real de lances simultâneos no PostgreSQL e testes de UI/hook da Sala de Draft.

---

## 4. Acoplamentos Cruzados com Outras Seções

- **`A14 ↔ A01` (Outbox & Segurança HTTP):** `InProcessRealtimePublisherAdapter` engolindo eventos sem broadcaster (`A14-10`) agrava o comportamento do `OutboxRelayService` (`A01`); falta de `@Throttle` em `/draft` e spoofing de `X-Forwarded-For` no WS (`A14-12`).
- **`A14 ↔ A02` (Dashboard & Status):** `Federation.status` não atualizado após conclusão do draft (`A14-11`) acopla com o status exibido em `/federations` e `/app` (`A02`).
- **`A14 ↔ A03` (Option File & `growthType`):** `DraftPoolPanel` ainda não exibe `growthType` (`A14-17`) e `DraftStateAssemblerService`/`pes6-salary.policy.ts` impõem piso `40` quebrando Premissa #10 (`1..99`, `A14-04`).
- **`A14 ↔ A04` / `A05` (Wizard Setup & Divisões):** `DraftStateAssemblerService` corrompe `positionCounts` válidos (`DRF-QUO-01`) e `overallRules < 40`, e `getDivisionAssignments` em `@repo/draft-core` inverte divisões em `balanced_auto` (`A14-04`), exigindo `clubIds`/`divisionId` explícito (`CMP-DIV-01`, Premissa #12).
- **`A14 ↔ A08` / `A15` (Finanças & Tesouraria):** tabela hardcoded de `computeOpeningBidByOvr` vs `FIN-VAL-01` (`ovrReferenceValueEnabled`/`ovrReferenceValueTiers`/fator `%`/piso `>= 1` no Leilão de Abertura — `0` livre só no Mercado, `A14-01`), validação financeira `DRF-FIN-01` + ajustes no Lobby + `salaryCapExceedAction = 'block_signings'` + folha projetada (`A14-02`), vazamento de saldo para `commissioner` sob `club_and_admins` (`A14-08`) e exibição de `escrowReserved` (`A14-15`).
- **`A14 ↔ A11` (Wizard Passo 05 & Deploy):** conexão dos campos da sub-seção de `opening_auction` (`auctionLotTimerSeconds`, `minBidIncrement`, anti-sniping, piso fixo/`% OVR`), remoção de `skip_turn`/`pauseTimerOutsideHours`/`allowPickTrading` (`A14-01`, `A14-16`, `A14-18`) e proteção contra `DraftSession` criada sobre temporadas `pre_deploy` (`A14-03`).
- **`A14 ↔ A12` / `A13` (Onboarding & Sorteio de Clubes):** trava bidirecional entre `club_draw` e `startDraftRoom` (`A14-11`), padronização de `DraftSession.status IN ('live', 'paused')` em vez de `'in_progress'` nos bloqueios de `A12`/`A13` (`A14-11`), e alinhamento de anti-cherry-picking da seed de `balanced_auto` ao padrão da `A13` (`A14-05`).
- **`A14 ↔ A16` (Elenco & Táticas 364B):** `completeDraftAndActivateSeasonInTx` silencia clubes com `< 11` jogadores sem `SquadGamePlan` (`A14-06`) e `assignDraftedPlayerToClub` assume `optSlotIndex` contíguo (`A14-16`).

---

## 5. Dúvidas de Produto / Arquitetura Específicas da `A14`

> Nenhuma das perguntas abaixo repete as 21 premissas já fechadas na Seção 3 de `docs/ai/plano-micro-auditoria.md` (incluindo Premissas #3, #10, #11, #12, #16, #19, #20 e #21 sobre viabilidade financeira no Lobby, escala `1..99`, tabela OVR opcional, teto salarial `block_signings`, controles do Passo 05 e trava cruzada com `club_draw`).

1. **Fair-Play / Anti-Cherry-Picking no `balanced_auto` Pós-Deploy (`A14-05`):**
   - Assim como no sorteio de clubes (`A13`), hoje no modo `balanced_auto` pós-deploy o organizador (`owner`/`admin`, que pode comandar clube pela `FED-MEM-09`) vê os elencos completos na tela e pode digitar qualquer `customSeed` em `POST /balanced/reroll` — conseguindo simular milhares de seeds localmente com `@repo/draft-core` até encontrar uma que favoreça seu clube e aplicá-la em 1 único re-sorteio. Qual comportamento prefere?
     - **(A) [Recomendado — Alinhado à `A13`]** Remover `customSeed` livre no pós-deploy (ou combiná-la obrigatoriamente com entropia `CSPRNG` gerada no servidor no momento do clique: `SHA-256(tagOpcional + serverNonce)`), mantendo `maxPostDeployRerolls` para re-sorteios 100% imprevisíveis e auditáveis pós-clique (`seed + nonce + hash`).
     - **(B)** Liberar `customSeed` livre apenas quando `owner`/`admin` não comandar clube na federação (bloqueando se o organizador participar como técnico).
     - **(C)** Manter como está (confiança no organizador + limite `maxPostDeployRerolls` visível na trilha de auditoria).

2. **Visibilidade de Saldos Rivais durante o `opening_auction` sob `balanceVisibility = 'club_and_admins'` (`A14-08`):**
   - Sob `balanceVisibility = 'club_and_admins'`, `commissioner` será corrigido para ver apenas o próprio clube (`FIN-AUT-01`). Porém, durante o **Leilão de Abertura (`opening_auction`)**, hoje a API e a aba *Elencos* exibem o caixa restante de todos os clubes (tanto para transparência tática na disputa de lances quanto para o solver global no navegador). Qual opção prefere?
     - **(A) [Recomendado — Transparência da mesa de leilão]** Durante o `opening_auction`, exibir o caixa restante dos clubes na mesa de leilão (distinguindo *"Livre"* vs *"Em Escrow"*), mantendo o mascaramento estrito de `club_and_admins` em `snake`, `position_snake`, `balanced_auto` e na Tesouraria pós-draft.
     - **(B) [Privacidade estrita também no leilão]** Mascarar saldos de rivais na rede e na UI mesmo durante o `opening_auction`, executando a validação financeira global (`roomAffordable`) exclusivamente no servidor.

3. **Piso Fixo `0` (Livre) no Leilão de Abertura × `FIN-LED-03` (`A14-01`, `FIN-VAL-01`):**
   - Na `A08` (Premissa #16), validamos que com a Tabela OVR desligada o piso fixo do Leilão de Abertura aceita `>= 0` (inclusive `0` livre). Porém hoje banco (`"openingBid" > 0`, `"amount" > 0`), DTOs (`@Min(1)`), `@repo/draft-core` (`Math.max(1, ...)`) e o ledger (`FIN-LED-03`: `amount > 0`) exigem valores positivos `>= 1`. Como prefere tratar o piso `0` no `opening_auction`?
     - **(A) [Recomendado — Suportar nomeação `0` livre sem lançamento zero no ledger]** Permitir `openingBid >= 0` e lance inicial `0` (coberturas continuam exigindo `>= currentBid + minIncrement` com `minIncrement >= 1`, logo qualquer disputa é `> 0`); se ninguém cobrir um lote aberto a `0`, o vencedor arremata gratuitamente (`winningBid = 0n`, `acquiredPrice = 0n`) **sem gerar lançamento `0n` no ledger** (preservando `FIN-LED-03`), ajustando os `CHECK`s de `draft_auction_lots`/`draft_auction_bids` para `>= 0`.
     - **(B)** Exigir piso mínimo `>= 1` (ex.: `1` unidade da moeda ou `minBidIncrement`) no Leilão de Abertura, mantendo `0` livre apenas para vendas diretas/agentes livres no Mercado da temporada.

4. **Nomeação com `openingBidOverride` & Clubes Vagos no `opening_auction` (`A14-15`, `FED-MEM-08`):**
   - **(a) Campo `openingBidOverride` na nomeação:** o backend (`POST /auction/nominate`) já suporta nomear um atleta já ofertando **acima do lance base** (estratégia para acelerar lotes ou inibir rivais), mas `DraftPickConfirmDialog` não expõe esse campo. Concorda em adicionar um input opcional *"Lance de Abertura"* (pré-preenchido com o piso mínimo e editável até `maxAllowedBid`) no modal de nomeação?
   - **(b) Economia congelada (`FED-MEM-07`) × Clubes vagos (`allowVacantClubs = true`) no `opening_auction`:** hoje, clubes vagos participam de nomeações (via admin ou auto-pick) e têm seu `initialBudget` debitado normalmente se vencerem o lote sem cobertura, mas o admin **não** pode dar lances competitivos com clubes vagos contra técnicos humanos. Concorda em **formalizar essa regra** (clube vago usa seu `initialBudget` exclusivamente para nomeações e arremates não cobertos no Leilão de Abertura, sem dar lances competitivos contra técnicos humanos, permanecendo congelado para folhas/multas da temporada até assumir um técnico)?

---

## 6. Decisões Validadas

> **Validado pelo dono do produto em 2026-12-22.** Todas as diretrizes abaixo entram como especificação fechada para o `docs/ai/plano-conserto.md` e passam a orientar também as próximas micro-auditorias (`A15`–`A19`).

1. **Fair-Play / Anti-Cherry-Picking no `balanced_auto` Pós-Deploy (`A14-05`, `DRF-CFG-01`):**
   - **Opção (A) confirmada (alinhada à `A13`):** remover `customSeed` livre na sala pós-deploy (ou combiná-la obrigatoriamente com entropia criptográfica `serverNonce` gerada via `CSPRNG` no servidor no momento do clique: `SHA-256(tagOpcional + serverNonce)`), mantendo `maxPostDeployRerolls` com sorteios imprevisíveis e 100% auditáveis após o clique (`seed + nonce + fingerprint`).

2. **Visibilidade de Saldos na Sala de Draft & `FIN-AUT-01` (`A14-08`, `A14-15`):**
   - **Opção (A) confirmada:** durante o **`opening_auction`**, exibir o caixa restante de todos os clubes na mesa de leilão (distinguindo claramente **"Livre"** vs. **"Em Escrow"**), preservando o sigilo estrito de `balanceVisibility = 'club_and_admins'` em `snake`, `position_snake`, `balanced_auto` e na Tesouraria pós-draft (`/finances`).
   - Em todos os modos com sigilo `club_and_admins`, **`commissioner` permanece restrito apenas ao próprio clube** (`FIN-AUT-01`; leitura de saldos de terceiros é exclusiva de `owner` e `admin`).

3. **Piso Mínimo `>= 1` no Leilão de Abertura & Retificação Explícita da `A08`/`A11` (`A14-01`, `FIN-VAL-01`, `FIN-LED-03`, `DRF-CFG-01`, `DRF-FIN-01`):**
   - **Opção (B) confirmada:** exigir piso mínimo **`>= 1`** no Leilão de Abertura (`opening_auction`), garantindo reserva real no cálculo de `maxAllowedBid` para todas as vagas restantes do elenco e mantendo **`FIN-LED-03` íntegro sem exceções** (todo arremate gera lançamento positivo no ledger, preservando intactos os `CHECK`s `> 0` de `draft_auction_lots` e `draft_auction_bids`).
   - **Retificação explícita de decisão anterior (`A11` item 2c & cruzamento `A08`/`A10`):** na sub-seção de `opening_auction` do Passo 05, o **Piso do Lance Inicial** passa de `piso fixo >= 0` para **`piso fixo >= 1`** (e, quando configurado por fator `%` de `10%..100%` da Tabela OVR, o valor efetivo calculado também deve respeitar mínimo **`>= 1`**). O valor **`0` livre** permanece válido exclusivamente para **vendas diretas e agentes livres no Mercado da temporada**, não no Leilão de Abertura.

4. **Nomeação com `openingBidOverride`, Clubes Vagos no `opening_auction` & Status Ativo do Draft (`A14-11`, `A14-15`, `FED-MEM-07`, `FED-MEM-08`):**
   - **`openingBidOverride` na UI:** expor o input opcional **"Lance de Abertura"** no `DraftPickConfirmDialog` (pré-preenchido com o piso mínimo `>= 1` e editável até `maxAllowedBid`), conectado ao suporte já existente em `POST /auction/nominate`.
   - **Clubes vagos (`allowVacantClubs = true`) no `opening_auction`:** formalizar que clubes vagos utilizam seu `initialBudget` **exclusivamente para nomeações (automáticas ou do admin no turno vago) e arremates não cobertos** — **vedando lances competitivos manuais do admin contra técnicos humanos** — e mantendo a economia congelada (`FED-MEM-07`) para folhas/multas até que um técnico assuma o clube.
   - **Padronização de status em travas cruzadas (`A12`/`A13`/`A14`):** toda trava que bloqueia onboarding, trocas de clube ou `club_draw` durante draft ativo checa `DraftSession.status IN ('live', 'paused')` (nunca `'in_progress'`).
