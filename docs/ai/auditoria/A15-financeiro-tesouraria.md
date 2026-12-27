# Micro-Auditoria `A15` — Financeiro & Tesouraria Real (`/finances`, `modules/finance`, Ledger, Folha & Simulador)

- **Status:** `validado`
- **Trilha:** T3 — Telas Pós-Deploy Já Integradas ao Backend (Ponta a Ponta)
- **Data da auditoria:** 2026-12-22
- **Regime:** Somente leitura de código (zero alterações em código de produção ou migrações)
- **Resumo de achados:** **17 achados** (`5 CRÍTICA` · `7 ALTA` · `4 MÉDIA` · `1 BAIXA`)

---

## 1. Escopo Auditado (Leitura Integral Linha a Linha)

### Backend — Domínio, Aplicação & Infraestrutura (`apps/api/src/modules/finance/**`)
- `apps/api/src/modules/finance/finance.module.ts`
- `apps/api/src/modules/finance/domain/enums/finance.enum.ts`
- `apps/api/src/modules/finance/domain/value-objects/money.vo.ts` (+ `.spec.ts`)
- `apps/api/src/modules/finance/domain/entities/club-financial-account.entity.ts`
- `apps/api/src/modules/finance/domain/entities/financial-ledger-entry.entity.ts` (+ `finance-entities.spec.ts`)
- `apps/api/src/modules/finance/domain/repositories/club-financial-account.repository.ts`
- `apps/api/src/modules/finance/domain/repositories/financial-ledger.repository.ts`
- `apps/api/src/modules/finance/domain/services/finance-policy.service.ts` (+ `.spec.ts`, `finance-ledger-properties.spec.ts`)
- `apps/api/src/modules/finance/application/errors/finance.errors.ts`
- `apps/api/src/modules/finance/application/ports/finance-federation-read.port.ts`
- `apps/api/src/modules/finance/application/dtos/finance-serialization.dto.ts`
- `apps/api/src/modules/finance/application/use-cases/initialize-club-financial-accounts/initialize-club-financial-accounts.use-case.ts`
- `apps/api/src/modules/finance/application/use-cases/post-ledger-entries/post-ledger-entries.use-case.ts`
- `apps/api/src/modules/finance/application/use-cases/escrow-and-transfer/escrow-and-transfer.use-case.ts`
- `apps/api/src/modules/finance/application/use-cases/post-admin-adjustment/post-admin-adjustment.use-case.ts`
- `apps/api/src/modules/finance/application/use-cases/reverse-ledger-entry/reverse-ledger-entry.use-case.ts`
- `apps/api/src/modules/finance/application/use-cases/bill-payroll-round/bill-payroll-round.use-case.ts`
- `apps/api/src/modules/finance/application/use-cases/reconcile-club-account/reconcile-club-account.use-case.ts`
- `apps/api/src/modules/finance/application/use-cases/get-club-finance-ledger/get-club-finance-ledger.use-case.ts`
- `apps/api/src/modules/finance/application/use-cases/get-federation-finances-overview/get-federation-finances-overview.use-case.ts`
- `apps/api/src/modules/finance/application/use-cases/list-federation-club-accounts/list-federation-club-accounts.use-case.ts`
- `apps/api/src/modules/finance/application/use-cases/{finance-read.use-cases.spec.ts,finance-write.use-cases.spec.ts}`
- `apps/api/src/modules/finance/infrastructure/http/controllers/federation-finances.controller.ts`
- `apps/api/src/modules/finance/infrastructure/http/dtos/finance.dto.ts`
- `apps/api/src/modules/finance/infrastructure/database/prisma/mappers/prisma-finance.mapper.ts`
- `apps/api/src/modules/finance/infrastructure/database/prisma/repositories/prisma-club-financial-account.repository.ts`
- `apps/api/src/modules/finance/infrastructure/database/prisma/repositories/prisma-financial-ledger.repository.ts`
- `apps/api/src/modules/finance/infrastructure/database/prisma/adapters/prisma-finance-federation-read.adapter.ts`
- `apps/api/src/modules/finance/infrastructure/finance-infrastructure.spec.ts`

### Backend — Cross-checks de Contextos Acoplados
- `apps/api/src/shared/domain/pes6/pes6-salary.policy.ts`
- `apps/api/src/modules/season/application/use-cases/find-active-season-by-federation/find-active-season-by-federation.use-case.ts`
- `apps/api/src/modules/club/application/use-cases/club-queries/club-queries.use-case.ts`
- `apps/api/src/modules/club/infrastructure/database/prisma/repositories/prisma-club-player.repository.ts` (`listSeasonPayrollPlayers`)
- `apps/api/src/modules/federation/application/use-cases/get-federation-dashboard/get-federation-dashboard.use-case.ts`

### Frontend — Gestão Financeira, API Client, Tipos, Engine & Store Legado
- `apps/web/types/finances.ts`
- `apps/web/lib/finances.api.ts` (+ `.test.ts`)
- `apps/web/app/app/federations/[federationId]/finances/{page,loading,error}.tsx`
- `apps/web/app/app/federations/[federationId]/finances/_components/finance-engine.ts` (+ `.test.ts`)
- `apps/web/app/app/federations/[federationId]/finances/_components/finance-store.ts` (+ `.test.ts`)
- `apps/web/app/app/federations/[federationId]/finances/_components/use-federation-finances.ts`
- `apps/web/app/app/federations/[federationId]/finances/_components/finances-page-shell.tsx`
- `apps/web/app/app/federations/[federationId]/finances/_components/finances-header.tsx`
- `apps/web/app/app/federations/[federationId]/finances/_components/finances-overview-view.tsx`
- `apps/web/app/app/federations/[federationId]/finances/_components/finances-ledger-view.tsx`
- `apps/web/app/app/federations/[federationId]/finances/_components/finances-payroll-view.tsx`
- `apps/web/app/app/federations/[federationId]/finances/_components/finances-simulator-view.tsx`
- `apps/web/app/app/federations/[federationId]/finances/_components/finances-league-view.tsx`
- `apps/web/app/app/federations/[federationId]/finances/_components/finance-entry-sheet.tsx`
- `apps/web/app/app/federations/[federationId]/finances/_components/finance-treasury-dialogs.tsx`
- Cross-checks: `apps/web/components/app-header-hud.tsx`, `apps/web/app/app/_components/use-active-federation-dashboard.ts`, `apps/web/app/app/federations/[federationId]/market/_components/use-federation-market.ts`, `apps/web/app/app/federations/new/finances/_components/finances-types.ts`

### Banco de Dados & Documentação
- `packages/database/prisma/schema.prisma` (`ClubFinancialAccount`, `FinancialLedgerEntry`, `FinanceIdempotencyRecord`, `SeasonClub`, `ClubPlayer`)
- `packages/database/prisma/migrations/20261214074500_add_finance_ledger_and_accounts/migration.sql`
- `packages/database/prisma/migrations/20261214153000_add_finance_idempotency_and_hardening/migration.sql`
- `apps/api/test/database-constraints.e2e-spec.ts` (seção de finanças/ledger/deadlock)
- `.claude/rules/ledger-financeiro.md`, `docs/adr/0006-*.md`, `docs/ai/{plano-micro-auditoria.md,produto-e-dominio.md,catalogo-de-regras.md}`

---

## 2. Conformidades & Pontos Fortes Verificados

- **Imutabilidade append-only garantida no PostgreSQL (`FIN-LED-01`..`FIN-LED-07`, `FIN-ESC-01`):** as migrações `20261214074500` e `20261214153000` aplicam triggers `BEFORE UPDATE OR DELETE` (row-level e statement-level) e `BEFORE TRUNCATE` em `financial_ledger_entries`, `CHECK` constraints de identidade contábil (`accountingBalance = availableBalance + escrowReserved`), `escrowReserved >= 0`, `amount > 0`, `signedAmount` coerente, `escrowDelta` por categoria, `ON DELETE RESTRICT` em todas as FKs contábeis, índice único parcial impedindo duplo estorno (`financial_ledger_entries_unique_reversal_idx`) e cobertura E2E real no PostgreSQL em `database-constraints.e2e-spec.ts`.
- **Aritmética monetária estritamente em `BigInt` + `Money` VO (`FIN-LED-03`):** todo cálculo de saldo, folha, basis points (`half_up` / `floor`) e reconciliação no backend usa `bigint` sem `float`, validando `Number.isSafeInteger` na entrada e na borda de serialização.
- **Lock pessimista determinístico anti-deadlock (`FIN-LED-06`, `consistencia-e-concorrencia`):** `PrismaClubFinancialAccountRepository.lockAccountsForUpdate` deduplica e ordena `clubIds` lexicograficamente antes do `SELECT ... ORDER BY "clubId" ASC FOR UPDATE`, com teste E2E real provando serialização de transferências cruzadas paralelas sem deadlock.
- **Autorização de escrita em dupla camada (`FIN-AUT-01`):** todas as 4 rotas de escrita em `FederationFinancesController` exigem `@FederationRoles(OWNER, ADMIN)` e os 4 casos de uso revalidam `isTreasuryWriterRole(request.actorRole)` na camada de aplicação (defesa em profundidade).
- **Resiliência e segurança na borda Web (`finances.api.ts`, `finance-engine.ts`, `finance-entry-sheet.tsx`):** `extractFinanceApiError` ramifica estritamente por `code` estável e nunca expõe `message` cru em erros `5xx`; `escapeCsvTextCell` neutraliza CSV Injection (`=`, `+`, `-`, `@`, `\t`, `\r`); `FinanceEntrySheet` exige confirmação explícita em 2 etapas para estorno irreversível; `FinancesHeader` implementa navegação por teclado (`ArrowLeft`/`ArrowRight`/`Home`/`End`) no `tablist`; e `useFederationFinances` usa contadores monotônicos (`overviewSeqRef`/`ledgerSeqRef`) contra respostas fora de ordem e aguarda `isAuthHydrated` antes do fetch.
- **Testes baseados em propriedade do ledger (`finance-ledger-properties.spec.ts`):** excelente validação de 50 sequências pseudo-aleatórias cobrindo créditos, débitos, escrow, estornos e replays idempotentes.

---

## 3. Achados Numerados (`A15-01`–`A15-17`)

### CRÍTICA

#### `A15-01` — Quebra de `FIN-AUT-01` sob `balanceVisibility = 'club_and_admins'`: `COMMISSIONER` tem leitura irrestrita de saldos, extratos, folha e logs `FINANCE_*` de rivais (além de vazamento de `averageOvr`/`squadCount` sob `hidePreDrawnRoster`)
- **Severidade:** `CRÍTICA`
- **Camada:** `Domínio + API + UI`
- **Regra(s):** `FIN-AUT-01`, `PLT-TEN-02`, `FED-MEM-02`, `Premissa #16`, `Premissa #20`, `Premissa #22`
- **Arquivos e linhas:**
  - `apps/api/src/modules/finance/domain/services/finance-policy.service.ts:411-430, 436-488`
  - `apps/api/src/modules/finance/application/use-cases/get-federation-finances-overview/get-federation-finances-overview.use-case.ts:289-339, 403-407`
  - `apps/api/src/modules/finance/application/use-cases/get-club-finance-ledger/get-club-finance-ledger.use-case.ts:203-212`
  - `apps/api/src/modules/federation/application/use-cases/get-federation-dashboard/get-federation-dashboard.use-case.ts:250-255, 382-391`
  - `apps/web/app/app/federations/[federationId]/finances/_components/finances-league-view.tsx:127-129`
- **Comportamento atual:**
  1. `canViewerSeeClubFinance` (`finance-policy.service.ts:420-426`) e `canViewerSeeFinanceAuditLog` (`lines 448-455`) incluem explicitamente `FederationMemberRole.COMMISSIONER` na exceção administrativa de `club_and_admins`, e `GetFederationFinancesOverviewUseCase:403-407` devolve `canInspectAllClubs: true` para comissários. Como `GetFederationDashboardUseCase` (`A02`) reutiliza essas mesmas duas funções, um `commissioner` (que pode ser um técnico concorrente na liga) visualiza saldos, folhas salariais, extratos completos e logs `FINANCE_*` de **todos os clubes rivais**, mesmo quando a federação escolheu privacidade restrita (`club_and_admins`).
  2. A própria copy da UI em `finances-league-view.tsx:129` reforça o comportamento incorreto: `"Privacidade restrita: apenas a administração e comissários visualizam o caixa dos clubes rivais."`
  3. Nas linhas mascaradas de `GetFederationFinancesOverviewUseCase:315-341` (`isMasked: true`), a resposta continua retornando `averageOvr` e `squadCount` reais sem aplicar `shouldMaskClubRoster` (`A12`) — vazando a força dos elencos pré-sorteados de clubes vagos em federações `self_pick + hidePreDrawnRoster`.
- **Comportamento esperado:**
  - Remover `FederationMemberRole.COMMISSIONER` da exceção de `club_and_admins` em `canViewerSeeClubFinance`, `canViewerSeeFinanceAuditLog` e `canInspectAllClubs` (restringindo leitura de terceiros sob `club_and_admins` **exclusivamente a `OWNER` e `ADMIN`**, conforme `FIN-AUT-01` / Premissa #16). Sob `balanceVisibility = 'public'`, `COMMISSIONER` e `MEMBER` mantêm acesso somente leitura.
  - Atualizar a copy da UI em `finances-league-view.tsx` e mascarar `averageOvr`/`squadCount` no overview quando `shouldMaskClubRoster` estiver ativo (`A12`).

---

#### `A15-02` — Estorno manual (`ReverseLedgerEntryUseCase`) permite reverter categorias de sistema críticas (`escrow_hold`, `escrow_release`, `auction_win`, `transfer_in`/`transfer_out`, `salary_payroll`), causando deadlock em leilões ao vivo, quebra de partidas dobradas, trava permanente de folha e bypass de clube congelado/temporada encerrada
- **Severidade:** `CRÍTICA`
- **Camada:** `Domínio + API + UI`
- **Regra(s):** `FIN-LED-02`, `FIN-LED-06`, `FIN-ESC-01`, `FIN-SAL-01`, `FED-MEM-07`, `AUC-LIQ-02`
- **Arquivos e linhas:**
  - `apps/api/src/modules/finance/domain/enums/finance.enum.ts:75-76`
  - `apps/api/src/modules/finance/application/use-cases/reverse-ledger-entry/reverse-ledger-entry.use-case.ts:95-210`
  - `apps/api/src/modules/finance/application/use-cases/bill-payroll-round/bill-payroll-round.use-case.ts:415-434`
  - `apps/web/app/app/federations/[federationId]/finances/_components/finance-entry-sheet.tsx:333-339`
- **Comportamento atual:**
  1. `NON_REVERSIBLE_CATEGORIES` (`finance.enum.ts:75-76`) bloqueia apenas `opening_balance` e `reversal`. Um `owner`/`admin` pode abrir o recibo de um **`escrow_hold`** de um leilão ao vivo (`DraftAuctionLot` ou futuro leilão de mercado) e estorná-lo manualmente: `escrowReserved` cai a `0` enquanto o lote permanece aberto. No próximo lance ou na liquidação do lote, `ReleaseEscrowUseCase` / `DraftRoomOrchestratorService` falha com `INSUFFICIENT_ESCROW_RESERVED`, **travando permanentemente o leilão ao vivo**. Analogamente, estornar um **`escrow_release`** re-trava `escrowReserved` para sempre sem nenhum lote aberto para liberá-lo.
  2. Estornar manualmente **`transfer_out`** ou **`transfer_in`** reverte apenas **um dos clubes** (criando ou destruindo moeda na federação sem afetar a contraparte nem devolver o jogador); estornar **`auction_win`** devolve o dinheiro ao clube mantendo o `ClubPlayer` no elenco.
  3. Estornar manualmente **`salary_payroll`** (ou `fixed_revenue`/`fine` gerados na cobrança de rodada) preserva a chave fixa `payroll:{fed}:{season}:{club}:r{N}:salary` na tabela append-only; como `BillPayrollRoundUseCase:415-434` verifica exatamente essas chaves fixas, aquela rodada fica eternamente marcada como `already_billed` e **jamais pode ser cobrada novamente**.
  4. `ReverseLedgerEntryUseCase` não consulta `club.isEconomyFrozen` (diferente de `PostAdminAdjustmentUseCase:159-161`), permitindo movimentar contas de clubes vagos congelados (`FED-MEM-07`), e usa `FindActiveSeasonByFederationUseCase` sem verificar `season.status` (gravando estornos em temporadas `finished` ou `draft`).
- **Comportamento esperado:**
  - Restringir o estorno manual unilateral na Tesouraria apenas às categorias seguras (`MANUALLY_REVERSIBLE_CATEGORIES`, bloqueando `escrow_hold`, `escrow_release`, `auction_win`, `transfer_in`, `transfer_out`, `market_tax`, `release_refund` e definindo o tratamento de `salary_payroll` — ver Dúvida #1), espelhando o mesmo conjunto em `FinanceEntrySheet`.
  - Validar `isEconomyFrozen` e o status da temporada no `ReverseLedgerEntryUseCase`.

---

#### `A15-03` — Namespace global de `idempotencyKey` sem isolamento por `federationId` (colisão / DoS / oráculo cross-tenant), corrida TOCTOU em `BillPayrollRoundUseCase` e dados obsoletos no replay idempotente
- **Severidade:** `CRÍTICA`
- **Camada:** `Banco + API + Domínio`
- **Regra(s):** `FIN-LED-04`, `PLT-TEN-01`, `PLT-TEN-02`, `seguranca-de-aplicacao`, `consistencia-e-concorrencia`
- **Arquivos e linhas:**
  - `packages/database/prisma/schema.prisma:784, 807`
  - `packages/database/prisma/migrations/20261214074500_add_finance_ledger_and_accounts/migration.sql:55`
  - `packages/database/prisma/migrations/20261214153000_add_finance_idempotency_and_hardening/migration.sql:2-10`
  - `apps/api/src/modules/finance/application/use-cases/post-admin-adjustment/post-admin-adjustment.use-case.ts:192, 249-256`
  - `apps/api/src/modules/finance/application/use-cases/reverse-ledger-entry/reverse-ledger-entry.use-case.ts:115-119, 163-170`
  - `apps/api/src/modules/finance/application/use-cases/bill-payroll-round/bill-payroll-round.use-case.ts:340-356, 678-693, 811-819`
  - `apps/api/src/modules/finance/application/use-cases/post-ledger-entries/post-ledger-entries.use-case.ts:154-199`
- **Comportamento atual:**
  1. **Colisão e oráculo cross-tenant:** tanto `financial_ledger_entries.idempotencyKey` (`@unique`) quanto `finance_idempotency_records.idempotencyKey` (`@id`) são **únicos globalmente sem `federationId`**. As rotas `POST /adjustments`, `POST /reverse` e `POST /payroll/bill-round` gravam diretamente a string bruta enviada pelo cliente no header `Idempotency-Key` sem prefixação obrigatória do servidor com `federationId`. Qualquer chave simples reutilizada por duas federações distintas (ex.: `payroll-r1`, `bonus-campeao`) dispara `409 IDEMPOTENCY_KEY_CONFLICT` cruzado, permitindo DoS por pré-ocupação de chaves previsíveis e inferência de atividade de outro tenant.
  2. **Corrida TOCTOU em `BillPayrollRoundUseCase`:** `findCommandIdempotency(trimmedClientKey)` (`line 342`) executa **antes** de `lockAccountsForUpdate` (`line 402`). Duas requisições paralelas com o mesmo `Idempotency-Key` passam simultaneamente pela checagem inicial; a segunda acorda após o commit da primeira e ou cai no fallback `matchingClientRetryClubs` devolvendo contadores zerados (`billedClubsCount: 0, totalEntriesPosted: 0`, divergente do recibo original), ou bate em `P2002` dentro de `recordCommandIdempotency` retornando `409 IDEMPOTENCY_KEY_CONFLICT` indevido para uma retentativa legítima.
  3. **Payload incorreto em replay idempotente (`PostAdminAdjustmentUseCase:249-256`, `ReverseLedgerEntryUseCase:163-170`):** quando `idempotentHit === true`, a resposta devolve `runningBalance: updatedAccount.availableBalance` (saldo **atual** da conta, não o saldo histórico do lançamento), `isReversed: false` (mesmo se o lançamento já foi estornado) e `actorName: request.actorName` (nome do ator atual, não o autor original do lançamento).
- **Comportamento esperado:**
  - Escopar unicidade de idempotência por `(federationId, idempotencyKey)` no banco (ou derivar internamente chave com prefixo `${federationId}:${operation}:` preservando a chave do cliente em `metadata`).
  - Revalidar `findCommandIdempotency` após adquirir os locks (ou tratar `P2002` relendo e verificando `requestPayloadHash` para devolver o mesmo snapshot salvo).
  - Em `idempotentHit === true`, devolver os metadados originais do lançamento (`actorName` original, `isReversed` real e `runningBalance` coerente).

---

#### `A15-04` — Folha salarial quebrada em empréstimos `origin_club` (buraco negro de `$0`), residual `season_upfront`, `currentRoundNumber` global quebra Temporada 2+ e cobrança de rodada sem trava de divisão/rodada máxima/status da temporada
- **Severidade:** `CRÍTICA`
- **Camada:** `Banco + Domínio + API + UI`
- **Regra(s):** `FIN-SAL-01`, `FIN-ROL-01`, `FIN-CAP-01`, `MKT-LOA-01`, `FED-MEM-07`, `Premissa #16`, `Premissa #18`
- **Arquivos e linhas:**
  - `apps/api/src/modules/club/infrastructure/database/prisma/repositories/prisma-club-player.repository.ts:110-156`
  - `apps/api/src/modules/finance/domain/services/finance-policy.service.ts:553-559, 705-710, 810-815, 841-846`
  - `apps/api/src/modules/finance/domain/enums/finance.enum.ts:95-98, 113-114`
  - `apps/api/src/modules/finance/domain/entities/club-financial-account.entity.ts:183-186`
  - `apps/api/src/modules/finance/application/use-cases/bill-payroll-round/bill-payroll-round.use-case.ts:212-238, 283-316, 523-540, 555-573, 623`
  - `apps/api/src/modules/season/application/use-cases/find-active-season-by-federation/find-active-season-by-federation.use-case.ts:11-16`
  - `packages/database/prisma/schema.prisma:753`
  - `apps/web/app/app/federations/[federationId]/finances/_components/finance-treasury-dialogs.tsx:669-679`
- **Comportamento atual:**
  1. **Buraco negro de `$0` em `loanSalaryPayer = 'origin_club'`:** `computeClubPayrollSummary:841-846` exclui o salário do jogador emprestado no clube receptor (correto), mas `PrismaClubPlayerRepository.listSeasonPayrollPlayers:119-124` filtra exclusivamente por `where: { clubId: { in: clubIds } }`, **jamais trazendo jogadores cedidos (`isOnLoan: true, loanFromClubId: clubId`) para a folha do clube de origem**. Assim, sob `origin_club`, **nenhum dos dois clubes paga o salário do jogador emprestado** (nem no cálculo da aba Folha nem na cobrança oficial `BillPayrollRoundUseCase`).
  2. **Residual `season_upfront` e `unassignedClubBehavior: 'normal'` (violando Premissa #16 / `FIN-SAL-01` / `FED-MEM-07`):** `finance.enum.ts`, `finance-policy.service.ts`, `BillPayrollRoundUseCase:523-540`, `finance-engine.ts:749` e `finance-treasury-dialogs.tsx:669-679` ainda suportam `salaryBillingCycle = 'season_upfront'` — e em `BillPayrollRoundUseCase`, cobrar Rodada 1 e depois Rodada 2 sob `season_upfront` **cobra a folha da temporada inteira repetidas vezes**!
  3. **`currentRoundNumber` na conta permanente corrompe a Temporada 2+:** `ClubFinancialAccount.currentRoundNumber` é uma coluna única por clube (não por temporada) atualizada com `Math.max(this.props.currentRoundNumber, input.nextRoundNumber)`. Na Temporada 2, o clube nasce com `currentRoundNumber = 38` herdado da T1, fazendo `remainingRounds = Math.max(0, totalSeasonRounds - 38) = 0` durante toda a T2 — zerando `remainingSeasonSalary`, alertas de cobertura e a Projeção de Fechamento.
  4. **Cobrança de folha sem trava de divisão, teto de rodadas ou status da temporada:** `BillPayrollRoundUseCase` aceita qualquer `roundNumber` em `1..100` sem validar contra `division.totalSeasonRounds` nem filtrar por divisão (no modo lote `all_active`, cobrar Rodada 25 numa federação com Série A de 38 rodadas e Série B de 18 rodadas cobra rodadas inexistentes da Série B). Além disso, como `FindActiveSeasonByFederationUseCase` devolve `findLatestByFederation` sem checar status, `BillPayrollRoundUseCase` e `PostAdminAdjustmentUseCase` permitem cobrar folha/lançar ajustes enquanto `season.status === 'draft'` (creditando `fixedRoundRevenue` antes do draft existir!) ou `season.status === 'finished'`.
  5. **Fórmula de `totalSeasonRounds` quebrada (`finance-policy.service.ts:554-559`):** trunca em `Math.min(38, ...)` (quebrando ligas de `21..32` clubes que possuem `40..62` rodadas) e usa `(clubsInDivision - 1) * multiplier`, que erra em ligas com número ímpar de clubes (ex.: 5 clubes têm `5` rodadas por turno com 1 folga, não `4`) e não distingue turno/returno de `points_knockout`.
- **Comportamento esperado:**
  - Incluir jogadores cedidos (`isOnLoan: true, loanFromClubId: { in: clubIds }`) na consulta de folha do clube de origem quando `loanSalaryPayer === 'origin_club'`, exibindo-os com badge claro (`"Cedido • Salário pago pela origem"`).
  - Remover `season_upfront` e `unassignedClubBehavior: 'normal'` de todo o módulo `finance` (`FIN-SAL-01`, `FED-MEM-07`).
  - Mover/derivar `currentRoundNumber` no escopo de `(seasonId, clubId)` (nunca global na conta permanente).
  - Validar `roundNumber <= division.totalSeasonRounds`, suportar filtro por divisão na cobrança de folha (ver Dúvida #4), corrigir o cálculo de `totalSeasonRounds` (sem teto `38` e correto para ímpares) e bloquear cobranças de folha em temporadas `draft` (pendente) ou `finished`.

---

#### `A15-05` — Violações de `FIN-VAL-01`, `FIN-ROL-01` e `Premissa #10` (`1..99`): `estimatePlayerReferenceValue` hardcoded, piso OVR `40`/`60` em `pes6-salary.policy.ts`/Simulador, falta `balance_cap_adjustment` e política incompleta frente ao Passo 03
- **Severidade:** `CRÍTICA`
- **Camada:** `Banco + Domínio + API + UI`
- **Regra(s):** `FIN-VAL-01`, `FIN-SAL-01`, `FIN-ROL-01`, `FIN-PRZ-01`, `Premissa #10`, `Premissa #11`, `Premissa #16`
- **Arquivos e linhas:**
  - `apps/api/src/modules/finance/domain/services/finance-policy.service.ts:390-396, 569-630, 785-816, 849-852`
  - `apps/api/src/shared/domain/pes6/pes6-salary.policy.ts:10-25, 80-81`
  - `apps/api/src/modules/finance/domain/enums/finance.enum.ts:4-25`
  - `packages/database/prisma/migrations/20261214074500_add_finance_ledger_and_accounts/migration.sql:127-151`
  - `apps/web/app/app/federations/[federationId]/finances/_components/finances-simulator-view.tsx:241-256`
  - `apps/web/app/app/federations/[federationId]/finances/_components/finance-engine.ts:346-367, 848-856`
  - `apps/web/app/app/federations/[federationId]/finances/_components/finances-payroll-view.tsx:221-229`
  - `apps/web/app/app/federations/[federationId]/finances/_components/finance-store.ts:171-174`
- **Comportamento atual:**
  1. **Valores hardcoded violando `FIN-VAL-01`:** `estimatePlayerReferenceValue` (`finance-policy.service.ts:390-396`) hardcoda 5 valores fixos (`25M / 15M / 8M / 4M / 1.5M`) sem ler `ovrReferenceValueEnabled` nem `ovrReferenceValueTiers` de `Season.financesConfig`. Mesmo em federações de mercado livre (`ovrReferenceValueEnabled: false`, padrão), `computeClubPayrollSummary:849-852` injeta valores fictícios em todo atleta com `acquiredPrice === 0`, inflando *"Valor Estimado do Elenco"* e gerando reembolso fictício de dispensa no Simulador (`finance-engine.ts:852-855`) — contradizendo diretamente `FIN-VAL-01` (onde `acquiredPrice === 0` + tabela desligada deve resultar em reembolso `0`).
  2. **Piso OVR `40`/`60` violando `Premissa #10` (`1..99`):** `parseSharedOvrSalaryTiers` (`pes6-salary.policy.ts:80`) corrompe qualquer faixa configurada com `minOverall < 40` para `60`; `DEFAULT_SHARED_OVR_SALARY_TIERS` para em `60`; e o slider `OVR do Alvo PES 6` em `finances-simulator-view.tsx:241` trava em `min={60}`, impedindo simular atletas editados com OVR `1..59`.
  3. **Categoria `balance_cap_adjustment` (`FIN-ROL-01`) ausente em toda a stack:** não existe no `CHECK` SQL `financial_ledger_entries_category_check`, em `LEDGER_ENTRY_CATEGORIES`, em `LedgerEntryCategory` nem em `LEDGER_CATEGORY_META`.
  4. **`parseFederationFinancePolicy` omite configurações reais do Passo 03 e herda prêmios da Série A em divisões B+:** ignora `ovrReferenceValueEnabled`/`Tiers`, `seasonInjection`, `divisionMovementAdjustmentEnabled`/`promotionBonus`/`relegationPenalty`, `matchBonusAppliesTo`/`matchBonusOverridesByCompetition`, sobrescritas de prêmios individuais por competição (`FIN-PRZ-01`) e os novos prêmios opcionais `Líder de Assistências` e `Mais MOTMs` (`A09`). Além disso, `finance-policy.service.ts:575-579` faz fallback `Object.values(rawPositionPrizesByDiv)[0]`, fazendo Divisões B/C herdarem silenciosamente os prêmios da Série A quando o ID da divisão não existe no mapa (ex.: IDs temporários do Passo 02 não traduzidos no Deploy — `A08`).
- **Comportamento esperado:**
  - Suportar `ovrReferenceValueEnabled` e `ovrReferenceValueTiers` em `parseFederationFinancePolicy`, removendo `estimatePlayerReferenceValue` hardcoded (ver Dúvida #5 para apresentação na UI quando desligada).
  - Corrigir a escala para `1..99` em `pes6-salary.policy.ts` e no slider do Simulador.
  - Adicionar `balance_cap_adjustment` na nova migração de `CHECK` SQL, enum de domínio e UI.
  - Expor integralmente as demais regras reais de `Season.financesConfig` (injeção, acesso/descenso, overrides de bônus e prêmios individuais completos) e eliminar fallback silencioso de Série A para outras divisões.

---

### ALTA

#### `A15-06` — Risco de travamento permanente do módulo `/finances` por overflow `BigInt → Number` (`MONETARY_RANGE_OVERFLOW`), direções incoerentes por categoria e bloqueio de débito administrativo corretivo (`FIN-CAP-01`)
- **Severidade:** `ALTA`
- **Camada:** `API + Domínio + UI`
- **Regra(s):** `FIN-LED-03`, `FIN-CAP-01`, `contratos-de-api`, `seguranca-de-aplicacao`
- **Arquivos e linhas:**
  - `apps/api/src/modules/finance/infrastructure/http/dtos/finance.dto.ts:84-87`
  - `apps/api/src/modules/finance/domain/value-objects/money.vo.ts:146-156`
  - `apps/api/src/modules/finance/application/use-cases/post-admin-adjustment/post-admin-adjustment.use-case.ts:79-85, 171-175`
  - `apps/web/app/app/federations/[federationId]/finances/_components/finance-treasury-dialogs.tsx:244-315`
- **Comportamento atual:**
  1. **Trava permanente por overflow `BigInt → Number`:** `PostAdminAdjustmentRequestDto.amount` permite até `Number.MAX_SAFE_INTEGER` (`9.007.199.254.740.991`). Se um admin lançar dois créditos altos cuja soma ultrapasse `Number.MAX_SAFE_INTEGER`, o PostgreSQL (`BIGINT`, até `9,22 × 10^18`) aceita gravar no ledger append-only, mas **toda chamada subsequente a `GET /finances` e `GET /finances/clubs/:id` falha permanentemente em `bigIntToSafeMonetaryNumber()` com `422 MONETARY_RANGE_OVERFLOW`**, inutilizando o módulo financeiro da federação inteira.
  2. **Combinações semânticas inválidas permitidas:** DTO, Use Case e `FinanceAdjustmentDialog` aceitam `direction: 'debit'` com `category: 'match_bonus' | 'season_prize' | 'cup_prize'` e `direction: 'credit'` com `category: 'fine'`.
  3. **Bloqueio de débito administrativo corretivo (`FIN-CAP-01`):** `PostAdminAdjustmentUseCase:171-175` aplica `minimumAvailableBalanceAfter` a `admin_adjustment` de débito, impedindo o admin de lançar correção de débito em clube sem caixa sob `negativeBalanceMode = 'block'` (mesmo que `FIN-CAP-01` restrinja `negativeBalanceMode` apenas a gastos voluntários).
- **Comportamento esperado:**
  - Validar teto seguro de lançamento/saldo cumulativo (ou estratégia de serialização — ver Dúvida #2) impedindo que uma gravação torne a conta ilegível no JSON.
  - Restringir direções coerentes por categoria (`fine` → somente `debit`; `match_bonus`/`season_prize`/`cup_prize` → somente `credit`; `admin_adjustment` → `credit | debit`), refletindo automaticamente na UI do modal.
  - Alinhar a política de piso negativo para `admin_adjustment` de débito (ver Dúvida #2).

---

#### `A15-07` — `GetClubFinanceLedgerUseCase` ignora filtro `seasonId` no cálculo de `summary`, carrega 100% do ledger em memória a cada request, e o frontend filtra/exporta apenas a 1ª página (`200` itens) sem enviar filtros à API
- **Severidade:** `ALTA`
- **Camada:** `API + Banco + UI`
- **Regra(s):** `FIN-LED-08`, `FIN-ROL-01`, `contratos-de-api`
- **Arquivos e linhas:**
  - `apps/api/src/modules/finance/application/use-cases/get-club-finance-ledger/get-club-finance-ledger.use-case.ts:135-158, 213-264, 286-346, 464-480`
  - `apps/api/src/modules/finance/application/use-cases/get-federation-finances-overview/get-federation-finances-overview.use-case.ts:181-186`
  - `apps/web/app/app/federations/[federationId]/finances/_components/use-federation-finances.ts:395-402, 577-631, 1049-1074`
  - `apps/web/app/app/federations/[federationId]/finances/_components/finances-ledger-view.tsx:312-316`
- **Comportamento atual:**
  1. **`summary` ignora `request.seasonId`:** ao filtrar por uma temporada específica (ex.: T2), `entries` é filtrado para T2, mas `summary.openingBalance`, `totalOperationalCredits`, `totalOperationalDebits`, `netSeasonFlow`, `entriesCount`, `reversalsCount` e `ledgerChecksum` continuam agregando **todo o histórico desde a T1** (`orderedAsc`). Em T2, `"Fluxo da Temporada"` continua mostrando o acumulado desde o orçamento inicial da T1! Além disso, estornos operacionais somam tanto o lançamento errado quanto o estorno nos totais brutos de créditos/débitos, inflando o volume operacional.
  2. **Inconsistência em `seasonId` inválido e clubes de expansão:** `GetFederationFinancesOverviewUseCase:183-186` faz fallback silencioso para `activeSeasonRaw` quando `seasonId` não existe, enquanto `GetClubFinanceLedgerUseCase:143-145` retorna `404 FINANCE_SEASON_NOT_FOUND`. Já um clube adicionado por expansão na T2 retorna `404 FINANCE_ACCOUNT_NOT_FOUND` se consultado com `?seasonId=<T1>` (apesar de a conta existir).
  3. **Full-scan em Node.js + filtros desconectados da API:** `GetClubFinanceLedgerUseCase:226` busca **100% de todos os lançamentos do clube em todas as temporadas** para a memória a cada requisição e pagina/filtra em JS. Do lado web, `useFederationFinances:395` envia apenas `seasonId` e `limit: 200` — **nunca envia `search`, `direction`, `group` nem `roundNumber` para a API**! Se o clube tiver `> 200` lançamentos, buscar/filtrar no Extrato só enxerga os últimos 200 itens carregados e exibe `"Exibindo X de Y"` misturando contagem client-side filtrada com `totalFilteredCount` sem filtros do server.
  4. **CSV incompleto:** `handleExportCsv` exporta somente a fatia carregada em memória no cliente.
- **Comportamento esperado:**
  - Separar claramente saldo contínuo global da conta (`account.*`) das métricas agregadas do período selecionado (`summary.*` filtradas por `seasonId`, incluindo saldo transportado de abertura da temporada).
  - Padronizar `404 FINANCE_SEASON_NOT_FOUND` no overview para `seasonId` desconhecido e tolerar consulta histórica de clube criado em temporada posterior (retornando lista vazia de lançamentos naquela temporada).
  - Migrar filtragem, agregação e paginação por cursor do ledger para SQL indexado, conectando os filtros da aba Extrato à API (com debounce na busca) e oferecendo exportação CSV do conjunto filtrado completo.

---

#### `A15-08` — Truncamento pré-filtro de `audit_logs` faz toda a Auditoria Financeira desaparecer em federações ativas, ausência total de `@Throttle` nas 6 rotas `/finances` e armadilha de coerção em DTOs
- **Severidade:** `ALTA`
- **Camada:** `API + Segurança`
- **Regra(s):** `PLT-AUD-01`, `seguranca-de-aplicacao`, `contratos-de-api`
- **Arquivos e linhas:**
  - `apps/api/src/modules/finance/application/use-cases/get-federation-finances-overview/get-federation-finances-overview.use-case.ts:151-155, 415-445`
  - `apps/api/src/modules/finance/application/use-cases/get-club-finance-ledger/get-club-finance-ledger.use-case.ts:217-220, 369-413`
  - `apps/api/src/modules/finance/infrastructure/http/controllers/federation-finances.controller.ts:69-236`
  - `apps/api/src/modules/finance/infrastructure/http/dtos/finance.dto.ts:53-58, 89-125`
- **Comportamento atual:**
  1. **Auditoria Financeira evapora (`[]`):** `GetFederationFinancesOverviewUseCase` consulta os últimos `30` `audit_logs` genéricos da federação e `GetClubFinanceLedgerUseCase` consulta os últimos `40`, filtrando `action.startsWith('FINANCE_')` (e `clubId`) somente **depois** em memória. Bastam 40 eventos de draft, onboarding, táticas ou partidas para que **100% dos logs financeiros sumam** da seção *"Auditoria Financeira Recente"* (mesmo bug encontrado na `A12`).
  2. **Zero `@Throttle` em todas as 6 rotas HTTP:** nenhuma rota de `FederationFinancesController` define rate limit — expondo endpoints pesados como `POST /reconcile` (`FOR UPDATE` + `SUM()` completo), `POST /payroll/bill-round` (`FOR UPDATE` em todas as contas da federação) e `GET /clubs/:clubId` (full-scan do ledger em RAM) a abuso/DoS.
  3. **Coerção perigosa e validação com espaços em branco nos DTOs:** em `GetClubFinanceLedgerQueryDto:54`, `@Type(() => Number)` converte `?roundNumber=` (string vazia) para `0`, filtrando silenciosamente apenas a rodada `0` (`opening_balance`). E nos DTOs de escrita (`description`, `reason`, `causeRef`, `idempotencyKey`), strings compostas só por espaços (`"    "`) passam `@MinLength(4)` na borda HTTP.
- **Comportamento esperado:**
  - Filtrar `audit_logs` por ações `FINANCE_*` (e clube alvo quando aplicável) diretamente no SQL antes do `LIMIT`.
  - Aplicar `@Throttle` calibrado nas rotas financeiras (em especial mutações e reconciliação).
  - Normalizar strings vazias para `undefined` antes de `@Type(() => Number)` em query DTOs e aplicar `@Transform` com `.trim()` antes de `@MinLength` nos DTOs de escrita.

---

#### `A15-09` — `finance-store.ts` (`sessionStorage` legado) ainda consumido por Header HUD, Dashboard (`/app`) e `/market` sem nenhum produtor gravando-o, mantendo saldo congelado em `initialBudget` após operações reais
- **Severidade:** `ALTA`
- **Camada:** `UI`
- **Regra(s):** `estados-de-interface`, `A02`, `A19`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/[federationId]/finances/_components/finance-store.ts:1-383`
  - `apps/web/app/app/federations/[federationId]/finances/_components/use-federation-finances.ts:865-868`
  - `apps/web/components/app-header-hud.tsx:21-39, 77-83`
  - `apps/web/app/app/_components/use-active-federation-dashboard.ts:17-20, 204-224`
  - `apps/web/app/app/federations/[federationId]/market/_components/use-federation-market.ts:14-16, 289, 344`
- **Comportamento atual:**
  - A página `/finances` já opera 100% sobre a API real (`finances.api.ts`) e **nunca chama `savePersistedClubFinanceState`**. Porém `finance-store.ts` (383 linhas + schema Zod legado com `min(60)`, `seasonRolloverMode: "reset"`, `season_upfront`, sem `season_rollover_injection`/`division_movement_adjustment`) continua sendo importado pelo `AppHeaderHud`, pelo Dashboard `/app` e pelo protótipo `/market`, que ficam escutando `CLUB_FINANCES_UPDATED_EVENT` (nunca disparado) e lendo `sessionStorage` vazio/obsoleto.
  - Em paralelo, quando uma mutação real acontece em `/finances`, `syncAfterMutation()` chama `refreshMemberships()`, mas como `GET /me/federations` ainda devolve `initialBudget` congelado (`A02`), **o saldo exibido no Header HUD e no Dashboard `/app` nunca reflete ajustes, folhas nem leilões reais**.
- **Comportamento esperado:**
  - Conectar `GET /me/federations` (`A02`) ao saldo vivo de `club_financial_accounts`, fazer Header HUD, `/app` e `/market` consumirem exclusivamente dados reais da API/contexto e remover `finance-store.ts` + `finance-store.test.ts`.

---

#### `A15-10` — Falhas estruturais na Projeção de Temporada e no Simulador `"E se?"`: posições hardcoded `1..12`/`20`, ignora múltiplas copas e `lossPenalty`, fórmula arbitrária de multas negativas, simula venda/dispensa de atletas emprestados (`isOnLoan`) e ignora `loansEnabled`/limites de elenco
- **Severidade:** `ALTA`
- **Camada:** `UI + Domínio`
- **Regra(s):** `FIN-VAL-01`, `FIN-ROL-01`, `FIN-PRZ-01`, `MKT-LOA-01`, `SQD-ELE-01`, `Premissa #16`, `Premissa #18`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/[federationId]/finances/_components/use-federation-finances.ts:652-662`
  - `apps/web/app/app/federations/[federationId]/finances/_components/finances-simulator-view.tsx:214-235, 315-415, 622-674, 743-855`
  - `apps/web/app/app/federations/[federationId]/finances/_components/finance-engine.ts:758-791, 825-865, 926-933`
- **Comportamento atual:**
  1. **Colocação projetada desconectada da divisão:** o select oferece lista fixa `[1, 2, 3, 4, 5, 6, 8, 10, 12]` (clamp em `20`) e inicia em `3º` — inválido para ligas de 2 clubes e incompleto para ligas de `13..32` clubes.
  2. **Copas na Projeção:** sempre oferece `Semifinalista`, `Vice-Campeão` e `Campeão` mesmo sem copas ou com Supercopa de 2 times (sem semifinalista), e `computeSeasonProjection:762-776` soma apenas a **1ª copa habilitada**, ignorando federações com 2+ copas.
  3. **Fórmula arbitrária de multas negativas (`finance-engine.ts:787-791`):** estima multas como `Math.ceil(remainingRounds / 3) * fineAmount` apenas se `preliminaryEndBalance < 0` (ignorando clubes já negativos hoje que só fecham positivos por prêmios finais).
  4. **Simulador de mercado ignora regras do elenco/operações:**
     - Libera modalidade `"Empréstimo"` (`loan_in`) mesmo com `loansEnabled === false` (`A10`);
     - Permite marcar `"Vender"` ou `"Dispensar"` em atletas **emprestados ao clube (`player.isOnLoan === true`)**, somando receita de venda/reembolso de jogador que não pertence ao clube;
     - Em compra definitiva com valor `0` (agente livre/troca sem dinheiro), `hasIncomingPlayer` (`finance-engine.ts:826`) avalia `false` e **zera o salário do reforço**, impedindo simular agentes livres;
     - Não alerta sobre limite de tamanho de elenco (`11..32`, `SQD-ELE-01`);
     - Exibe aviso de `balanceCap` durante a simulação de mercado (`finance-engine.ts:926-933`) sem esclarecer que `balanceCap` atua **somente na virada de temporada** (`FIN-ROL-01`);
     - Na cartilha *"Bônus & Premiações"* (`finances-simulator-view.tsx:743-855`), omite `lossPenalty` (mesmo quando ativo) e mostra apenas `"Campeão"` das copas (omitindo Vice e Semifinalista).
- **Comportamento esperado:**
  - Gerar posições projetadas em `1..division.clubsCount`; adaptar seletor de copa às copas/fases reais; simular saldo rodada-a-rodada para estimar multas de saldo negativo; desabilitar `Vender`/`Dispensar` para `player.isOnLoan`, respeitar `loansEnabled`, permitir simular contratação com preço `0` (toggle explícito de chegada), validar faixa `11..32` de elenco, esclarecer incidência de `balanceCap` na virada e exibir cartilha completa (`lossPenalty`, vice/semifinalista de copas e prêmios individuais completos).

---

#### `A15-11` — Bugs de estado e UX na Tesouraria: card de reconciliação permanece vermelho após `"Reparar Projeção"`, fuso hardcoded sem ano, filtros/simulador não resetam ao trocar clube e link `"Gerir"` ignora clube inspecionado
- **Severidade:** `ALTA`
- **Camada:** `UI`
- **Regra(s):** `PLT-TIM-01`, `FIN-LED-05`, `estados-de-interface`, `Premissa #15`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/[federationId]/finances/_components/finances-league-view.tsx:513-556`
  - `apps/web/app/app/federations/[federationId]/finances/_components/finance-engine.ts:323-344`
  - `apps/web/app/app/federations/[federationId]/finances/_components/use-federation-finances.ts:354-367`
  - `apps/web/app/app/federations/[federationId]/finances/_components/finances-payroll-view.tsx:606-615`
  - `apps/web/app/app/federations/[federationId]/finances/_components/finances-page-shell.tsx:480-497`
- **Comportamento atual:**
  1. **Card de reconciliação quebrado após reparo (`finances-league-view.tsx:513-556`):** ao acionar `"Reparar Projeção"`, a API retorna `{ repaired: true, diff: { isConsistent: false, ... } }` (mostrando a divergência que foi corrigida). Como a UI avalia exclusivamente `lastReconciliation.diff.isConsistent` ignorando `lastReconciliation.repaired`, **o banner continua vermelho dizendo `"Divergência Detectada na Projeção"` com o botão `"Reparar Projeção"` visível** mesmo após o reparo bem-sucedido!
  2. **Fuso horário hardcoded e omissão do ano (`finance-engine.ts:323-344`):** `formatLedgerTimestampBr` fixa `timeZone: "America/Sao_Paulo"` ignorando `Federation.timezone` (`PLT-TIM-01` / Premissa #15) e formata como `dd/MM HH:mm` sem o ano (`yy`), gerando ambiguidade no extrato contínuo multi-temporada (`FIN-ROL-01`).
  3. **Vazamento de estado local ao trocar de clube (`use-federation-finances.ts:354-367`):** `setSelectedClubId` não limpa `ledgerSearch`, `ledgerDirectionFilter`, `ledgerGroupFilter`, `ledgerRoundFilter`, `inspectedEntryId` nem os seletores do Simulador (`simDepartingIds`, `simDepartureActionById`, `simCustomSalePriceById`), carregando filtros do Clube A sobre o Clube B.
  4. **Link `"Gerir"` na Folha ignora clube inspecionado (`finances-payroll-view.tsx:608`):** aponta para `/squad?tab=roster` sem `?club=${activeClub.id}`, redirecionando o admin para o próprio clube em vez do clube que está inspecionando.
  5. **Ledger oculto durante `isDraftLocked`:** em pré-temporada (`finances-page-shell.tsx:480`), mesmo com `opening_balance` já provisionado e contas criadas no banco, o usuário não consegue inspecionar o lançamento `#1` no extrato (apenas a tabela resumida da Liga).
- **Comportamento esperado:**
  - Exibir estado verde `"Projeção reparada e sincronizada"` quando `lastReconciliation.repaired === true` (ocultando o botão de reparo).
  - Usar `Federation.timezone` (enviado no overview) e incluir o ano (`dd/MM/yy HH:mm`) na formatação de timestamps do ledger/auditoria.
  - Resetar filtros do extrato, `inspectedEntryId` e seleções do Simulador ao trocar `selectedClubId`.
  - Passar `?club=${activeClub.id}` no link `"Gerir"` para `/squad` quando inspecionando outro clube.

---

#### `A15-12` — Lacunas de endurecimento no banco e infraestrutura: `PrismaClubFinancialAccountRepository.save` sem trava otimista de `version`, `reversedEntryId` sem garantia SQL de mesmo clube/federação e 6 eventos `finance.*` órfãos no `outbox_events`
- **Severidade:** `ALTA`
- **Camada:** `Banco + Infraestrutura`
- **Regra(s):** `FIN-LED-02`, `FIN-LED-06`, `PLT-TEN-01`, `consistencia-e-concorrencia`, `A01`
- **Arquivos e linhas:**
  - `apps/api/src/modules/finance/infrastructure/database/prisma/repositories/prisma-club-financial-account.repository.ts:84-101`
  - `packages/database/prisma/migrations/20261214074500_add_finance_ledger_and_accounts/migration.sql:65-75, 290`
  - `apps/api/src/modules/finance/application/use-cases/escrow-and-transfer/escrow-and-transfer.use-case.ts:136, 210, 360`
  - `apps/api/src/modules/finance/application/use-cases/post-admin-adjustment/post-admin-adjustment.use-case.ts:235`
  - `apps/api/src/modules/finance/application/use-cases/reverse-ledger-entry/reverse-ledger-entry.use-case.ts:287`
  - `apps/api/src/modules/finance/application/use-cases/bill-payroll-round/bill-payroll-round.use-case.ts:782`
- **Comportamento atual:**
  1. **`save()` sem guarda otimista de versão:** `PrismaClubFinancialAccountRepository.save` atualiza `version: account.version` usando `where: { id, federationId }` sem exigir `version: account.version - 1`. Hoje está protegido porque os callers adquirem `lockAccountsForUpdate`, mas qualquer novo chamador que esqueça o lock sofrerá Lost Update silencioso.
  2. **Ausência de FK composta de tenant/clube em `financial_ledger_entries`:** no PostgreSQL, `reversedEntryId` referencia apenas `financial_ledger_entries(id)` (sem `federationId`/`clubId`), permitindo no nível SQL um estorno apontar para lançamento de outro clube ou outra federação (hoje protegido apenas pela aplicação).
  3. **6 eventos `finance.*` acumulam eternamente `PENDING` no `outbox_events` (`A01`):** `finance.escrow_held`, `finance.escrow_released`, `finance.transfer_posted`, `finance.admin_adjustment_posted`, `finance.entry_reversed` e `finance.payroll_round_billed` não possuem handlers registrados no `OutboxRelayService`.
  4. **Inconsistência de hash no backfill histórico:** `finance_idempotency_records` valida `CHECK (char_length(btrim("requestPayloadHash")) = 64)`, enquanto `financial_ledger_entries.requestPayloadHash` não tem `CHECK` e a migração `20261214074500:290` gerou `md5` (32 chars) em vez de `sha256` (64 chars).
- **Comportamento esperado:**
  - Reforçar `PrismaClubFinancialAccountRepository.save` com `updateMany({ where: { id, federationId, version: account.version - 1 } })` (falhando explicitamente em conflito de versão).
  - Avaliar FK composta `(federationId, clubId, reversedEntryId) → financial_ledger_entries(federationId, clubId, id)` (via `UNIQUE(federationId, clubId, id)`) em nova migração aditiva.
  - Conectar política de consumo/despacho para eventos `finance.*` no `OutboxRelayService` (`A01`).

---

### MÉDIA

#### `A15-13` — `computeCashflowTimeline` distorce `accountingBalance` histórico quando há escrow ativo em temporada posterior (ou paginação) e achata gráficos de moedas de baixa escala (`Math.max(1_000_000, ...)`)
- **Severidade:** `MÉDIA`
- **Camada:** `UI + API`
- **Regra(s):** `FIN-LED-05`, `FIN-LED-08`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/[federationId]/finances/_components/finance-engine.ts:374-480`
  - `apps/web/app/app/federations/[federationId]/finances/_components/finances-overview-view.tsx:88-93`
- **Comportamento atual:**
  1. `computeCashflowTimeline:387-392` deriva o escrow inicial da janela via `Math.max(0, currentEscrowReserved - windowEscrowNet)`. Se o usuário filtrar pela Temporada 1 (já encerrada, sem escrow aberto) enquanto hoje na Temporada 2 há `10M` em escrow ativo, o gráfico da Temporada 1 soma `+10M` indevidamente ao `accountingBalance` de todas as rodadas da T1!
  2. Lançamentos avulsos com `roundNumber === null` (ex.: ajustes manuais, transferências entre rodadas) são agrupados no bucket `lastSeenRound`, inflando artificialmente o saldo líquido da última rodada cobrada.
  3. Em `CashflowEvolutionChart:90`, `span = Math.max(1_000_000, rawMax - rawMin)` pressupõe escala na casa dos milhões — federações que operam com moeda em escala menor (ex.: `0..10.000`) verão o gráfico completamente achatado.
- **Comportamento esperado:**
  - Retornar `runningEscrow` (ou a série `cashflowTimeline` pronta) diretamente do servidor para o período solicitado e calcular `span` proporcionalmente à magnitude real dos dados (`Math.max(1, rawMax - rawMin, Math.abs(rawMax) * 0.05)`).

---

#### `A15-14` — `computeLedgerChecksum` usa hash não-criptográfico FNV-1a de 32 bits e gráficos da aba Visão Geral ficam truncados quando o clube excede `200` lançamentos
- **Severidade:** `MÉDIA`
- **Camada:** `Domínio + API + UI`
- **Regra(s):** `FIN-LED-05`, `estados-de-interface`
- **Arquivos e linhas:**
  - `apps/api/src/modules/finance/domain/services/finance-policy.service.ts:987-1007`
  - `apps/web/app/app/federations/[federationId]/finances/_components/use-federation-finances.ts:555-568`
  - `apps/web/app/app/federations/[federationId]/finances/_components/finances-overview-view.tsx:585-670`
- **Comportamento atual:**
  1. `computeLedgerChecksum` usa FNV-1a 32 bits (`hashString32`, apenas 8 dígitos hex — colisão trivial pelo paradoxo do aniversário) e omite `seasonId`, `direction`, `description`, `causeRef` e `reversedEntryId` na assinatura.
  2. No frontend, `cashflowTimeline` e `categoryBreakdown` (aba Visão Geral) são calculados apenas sobre `financeState.entries` (limitado à 1ª página de `LEDGER_PAGE_SIZE = 200`), enquanto os KPIs do topo usam `response.summary` (totais completos) — gerando divergência visual entre os KPIs e a quebra por categoria em clubes com `> 200` lançamentos.
- **Comportamento esperado:**
  - Migrar `computeLedgerChecksum` para SHA-256 (ex.: prefixo de 16 hex chars) sobre os campos contábeis imutáveis e calcular `categoryBreakdown` + `cashflowTimeline` no servidor sobre o período completo.

---

#### `A15-15` — Detalhes de exibição e carregamento: KPI 1 oculta `"Lance máx."` justamente quando há escrow ativo, tabela da Liga omite `escrowReserved`, badge do Extrato diverge da temporada selecionada e `page.tsx` sem prefetch SSR
- **Severidade:** `MÉDIA`
- **Camada:** `API + UI`
- **Regra(s):** `frontend-nextjs-ui`, `estados-de-interface`, `contratos-de-api`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/[federationId]/finances/_components/finances-overview-view.tsx:417-437`
  - `apps/web/app/app/federations/[federationId]/finances/_components/finances-league-view.tsx:167-295`
  - `apps/web/app/app/federations/[federationId]/finances/_components/finances-header.tsx:557-564`
  - `apps/web/app/app/federations/[federationId]/finances/page.tsx:8-27`
  - `apps/api/src/modules/finance/application/use-cases/get-federation-finances-overview/get-federation-finances-overview.use-case.ts:336, 381` (`standingPosition: null`)
- **Comportamento atual:**
  1. Em `finances-overview-view.tsx:424-436`, quando `balances.escrowReserved > 0`, o ternário exibe o valor em escrow e **oculta `"Lance máx."`** — justamente quando o técnico mais precisa saber o poder real de lance livre.
  2. A tabela *"Panorama Financeiro dos Clubes"* (`finances-league-view.tsx`) exibe `Saldo Contábil`, `Folha Est.` e `Margem Lances`, mas não exibe indicação de `Escrow` nem `Caixa Livre` quando `escrowReserved > 0`.
  3. O badge numérico da aba `Extrato` (`finances-header.tsx:559`) exibe `balances.entriesCount` (global de todas as temporadas) em vez de `totalFilteredCount` da temporada selecionada.
  4. `FederationFinancesPage` (`page.tsx`) não faz data fetching inicial no Server Component, impondo waterfall client-side (`AuthProvider` → `GET /finances` → `GET /finances/clubs/:id`). `standingPosition` segue `null` até a Fase 5.
- **Comportamento esperado:**
  - Exibir simultaneamente `Escrow` e `Lance máx.` no KPI 1; sinalizar escrow retido na tabela da Liga; alinhar badge da aba `Extrato` ao escopo selecionado; e avaliar paralelização/SSR quando `club` já está definido.

---

#### `A15-16` — Lacunas na suíte de testes de `finance`: testes atuais cristalizam violação de `COMMISSIONER` (`FIN-AUT-01`), zero testes de `origin_club` no clube de origem/concorrência real de folha e zero testes de componentes React/hook
- **Severidade:** `MÉDIA`
- **Camada:** `Testes`
- **Regra(s):** `politica-de-testes`, `testing-mandatory`, `padroes-de-teste`, `FIN-AUT-01`, `FIN-SAL-01`
- **Arquivos e linhas:**
  - `apps/api/src/modules/finance/domain/services/finance-policy.service.spec.ts:48-85, 221-250`
  - `apps/api/src/modules/finance/application/use-cases/finance-read.use-cases.spec.ts:198-315`
  - `apps/api/src/modules/finance/application/use-cases/finance-write.use-cases.spec.ts:746-997`
  - `apps/api/test/database-constraints.e2e-spec.ts:1178-1830`
  - `apps/web/app/app/federations/[federationId]/finances/_components/` (apenas `finance-engine.test.ts` e `finance-store.test.ts`)
- **Comportamento atual:**
  - Embora `modules/finance` possua forte cobertura unitária, property-based e E2E de constraints/deadlock, os testes atuais de `finance-policy.service.spec.ts` e `finance-read.use-cases.spec.ts` **validam o bug de `COMMISSIONER` vendo rivais em `club_and_admins`**; não existem testes cobrindo o clube de origem sob `loanSalaryPayer = 'origin_club'`, nem testes reais contra PostgreSQL para corrida de `BillPayrollRoundUseCase` / `ReverseLedgerEntryUseCase`, nem testes para `MONETARY_RANGE_OVERFLOW`; no frontend não há nenhum teste para `use-federation-finances.ts`, `finance-treasury-dialogs.tsx`, `finance-entry-sheet.tsx` ou `finances-simulator-view.tsx`.
- **Comportamento esperado:**
  - Atualizar asserções de `FIN-AUT-01`, adicionar testes de regressão para todos os achados (`A15-01`–`A15-15`), testes de integração concorrente no PostgreSQL e testes de UI/hook em `apps/web`.

---

### BAIXA

#### `A15-17` — Inversão de dependência `types/ → app/` (importando tipos/formatadores de dentro do Wizard), `economyEnabled` inferido por string pt-BR e exportação CSV sem BOM UTF-8
- **Severidade:** `BAIXA`
- **Camada:** `UI + Domínio`
- **Regra(s):** `fonte-unica-de-regras`, `frontend-nextjs-ui`
- **Arquivos e linhas:**
  - `apps/web/types/finances.ts:2-16, 336-343`
  - `apps/web/app/app/federations/[federationId]/finances/_components/finance-engine.ts:1-7, 346-367`
  - `apps/web/app/app/federations/[federationId]/finances/_components/use-federation-finances.ts:1056`
  - `apps/api/src/modules/finance/domain/services/finance-policy.service.ts:547-551`
- **Comportamento atual:**
  1. `apps/web/types/finances.ts` e `finance-engine.ts` importam tipos e formatadores monetários de dentro da pasta privada de rota do Wizard (`app/app/federations/new/finances/_components/finances-types`), além de duplicarem constantes de validação e `resolvePlayerRoundSalary`.
  2. `handleExportCsv` (`use-federation-finances.ts:1056`) gera `new Blob([csv], ...)` sem BOM UTF-8 (`"\uFEFF"`), fazendo o Microsoft Excel no Windows corromper acentos pt-BR (`"Crédito"`, `"Débito"`, `"Orçamento"`).
  3. `parseFederationFinancePolicy:551` infere `economyEnabled` fazendo `!economyModelLabel.toLowerCase().includes('sem economia')` sobre texto pt-BR de apresentação.
- **Comportamento esperado:**
  - Extrair tipos, constantes e formatadores monetários para pacote/módulo compartilhado (`@repo/finance-contracts` ou `apps/web/lib/currency.ts`), adicionar `"\uFEFF"` no Blob do CSV e persistir `economyEnabled` como booleano explícito estruturado.

---

## 4. Acoplamentos Cruzados com Outras Seções

- **`A15 ↔ A01` (Infra, Outbox & Segurança):** 6 eventos `finance.*` acumulam `PENDING` sem handler no `OutboxRelayService` (`A15-12`); falta `@Throttle` em todas as 6 rotas `/finances` (`A15-08`); e `idempotencyKey` sem escopo `federationId` permite colisão/oráculo cross-tenant (`A15-03`).
- **`A15 ↔ A02` (Header HUD & Dashboard `/app`):** `GetFederationDashboardUseCase` herda `canViewerSeeClubFinance` e `canViewerSeeFinanceAuditLog` quebrados para `COMMISSIONER` sob `club_and_admins` (`A15-01`); `AppHeaderHud` e `useActiveFederationDashboard` ainda dependem do `finance-store.ts` morto em `sessionStorage` enquanto `GET /me/federations` retorna `initialBudget` congelado (`A15-09`).
- **`A15 ↔ A03` / `A04` (Option File & Escala `1..99`):** `pes6-salary.policy.ts` (`minOverall < 40 → 60`) e o slider do Simulador (`min={60}`) violam a Premissa #10 (`1..99`, `A15-05`).
- **`A15 ↔ A08` / `A09` / `A11` (Wizard Passo 03, 04A & Deploy):** `estimatePlayerReferenceValue` hardcoded viola `FIN-VAL-01` (`A15-05`); `parseFederationFinancePolicy` omite `ovrReferenceValueEnabled`/`Tiers`, `seasonInjection`, `divisionMovementAdjustment*`, overrides de bônus/prêmios individuais (`Líder de Assistências`, `Mais MOTMs`, `Maior Nota Média`), herda Série A em divisões B+ por falta de tradução de UUID no Deploy (`A08`/`A11`) e mantém residuais `season_upfront` e `unassignedClubBehavior: 'normal'` (`A15-04`, `A15-05`); `balance_cap_adjustment` falta no `CHECK` SQL e enums (`A15-05`).
- **`A15 ↔ A10` / `A19` (Mercado & Empréstimos):** `loanSalaryPayer = 'origin_club'` cria buraco negro de `$0` em `listSeasonPayrollPlayers` (`A15-04`); Simulador permite simular `loan_in` com `loansEnabled = false` e vender/dispensar `isOnLoan` (`A15-10`); `/market` ainda importa `finance-store.ts` morto (`A15-09`).
- **`A15 ↔ A12` (Onboarding & Escolha às Cegas):** `GetFederationFinancesOverviewUseCase` vaza `averageOvr`/`squadCount` de clubes vagos pré-sorteados sem checar `shouldMaskClubRoster` (`A15-01`); `FindActiveSeasonByFederationUseCase` aceitando temporada `finished` impacta todos os use cases de escrita financeira (`A15-02`, `A15-04`); e truncamento pré-filtro de `audit_logs` espelha o mesmo problema de `/onboarding` (`A15-08`).
- **`A15 ↔ A14` (Sala de Draft & Leilão de Abertura):** estorno manual de `escrow_hold`/`escrow_release`/`auction_win` em `/finances` pode travar em deadlock um lote aberto no `opening_auction` (`A15-02`), e `canViewerSeeClubFinance` unifica a correção de `COMMISSIONER` sob `club_and_admins` (`A15-01`).
- **`A15 ↔ A16` (Elenco `/squad`):** link `"Gerir"` na tabela da Folha omite `?club=...` ao inspecionar outro clube (`A15-11`), e `listSeasonPayrollPlayers` no `ClubModule` precisa suportar empréstimos cedidos (`loanFromClubId`, `A15-04`).

---

## 5. Dúvidas de Produto / Arquitetura Específicas da `A15`

> Nenhuma das perguntas abaixo repete as 22 premissas já fechadas na Seção 3 de `docs/ai/plano-micro-auditoria.md` (incluindo Premissas #10, #11, #15, #16, #18 e #22 sobre escala `1..99`, Tabela OVR opcional, folha `per_round`, `balanceCap` na virada, `club_and_admins` sem `commissioner`, fuso `Federation.timezone` e `FED-MEM-07`).

1. **Escopo do Estorno Manual na Tesouraria (`A15-02`, `FIN-LED-02`):**
   - Hoje o botão *"Emitir Estorno Auditado"* permite estornar manualmente qualquer categoria exceto `opening_balance` e `reversal`, o que pode gerar deadlock em leilões abertos (`escrow_hold`/`escrow_release`), quebrar partidas dobradas (`transfer_in`/`transfer_out`), deixar o atleta no elenco (`auction_win`) ou travar para sempre a re-cobrança de folha (`salary_payroll`). Como prefere restringir o estorno manual em `/finances`?
     - **(A) [Recomendado]** Bloquear estorno manual unilateral para categorias acopladas a estado externo (`escrow_hold`, `escrow_release`, `auction_win`, `transfer_in`, `transfer_out`, `market_tax`, `release_refund`) — liberando o estorno manual apenas para lançamentos unilaterais (`admin_adjustment`, `fine`, `match_bonus`, `match_penalty`, `season_prize`, `cup_prize`, `fixed_revenue`, `division_movement_adjustment`, `season_rollover_injection`, `balance_cap_adjustment`), e para `salary_payroll` ou (i) bloquear estorno manual usando ajuste compensatório, ou (ii) permitir estorno liberando nova cobrança da mesma rodada (com chave versionada). E bloquear estornos em clubes congelados e temporadas encerradas (`finished`).
     - **(B)** Permitir estorno manual também em `salary_payroll` liberando re-cobrança da rodada, mantendo bloqueio apenas em escrow/leilões/transferências e temporadas encerradas.

2. **Débito Manual `admin_adjustment` sob `negativeBalanceMode = 'block'` & Prevenção de Overflow `BigInt → Number` (`A15-06`, `FIN-CAP-01`, `FIN-LED-03`):**
   - **(a) Débito `admin_adjustment` sob `block`:** hoje `fine` pode deixar o clube negativo mesmo sob `negativeBalanceMode = 'block'`, mas `admin_adjustment` (débito) é bloqueado. Prefere **(A) [Recomendado]** tratar também o débito manual `admin_adjustment` como lançamento compulsório do admin (podendo ficar negativo sob `block`, alinhado a `FIN-CAP-01`), ou **(B)** manter o bloqueio para `admin_adjustment` e liberar furo do limite negativo apenas para `fine`?
   - **(b) Proteção contra `MONETARY_RANGE_OVERFLOW`:** prefere **(A) [Recomendado]** manter valores inteiros no JSON impondo um teto seguro de segurança (ex.: máx. `1_000_000_000_000` [1 trilhão] por lançamento e validação de `|saldo| <= Number.MAX_SAFE_INTEGER` antes de gravar), ou **(B)** migrar todos os campos monetários do contrato HTTP para string decimal (`"100000000"`)?

3. **Gatilho da Multa Automática por Saldo Negativo por Rodada (`A15-04`, `BillPayrollRoundUseCase`):**
   - Hoje `BillPayrollRoundUseCase` dispara `negativeBalanceRoundFineAmount` quando `availableBalance < 0` após a folha. Se um clube tem `accountingBalance = +15M`, `escrowReserved = 16M` (em um lance ativo de leilão) e `availableBalance = -1M`, ele tem patrimônio positivo mas caixa livre temporariamente negativo pelo escrow.
   - Prefere **(A) [Recomendado]** avaliar a multa de saldo negativo sobre **`accountingBalance < 0`** (clube efetivamente endividado, sem punir quem está apenas com valor reservado em leilão), ou **(B)** manter sobre **`availableBalance < 0`**?

4. **Escopo por Divisão na Cobrança de Folha Salarial (`A15-04`, `A15-11`, `FIN-SAL-01`):**
   - Em federações com múltiplas divisões de tamanhos diferentes (ex.: Série A com 38 rodadas e Série B com 18 rodadas), o lote `"Todos os clubes"` de `POST /payroll/bill-round` hoje tenta cobrar a mesma `roundNumber` para todas as divisões sem validar o limite de rodadas da divisão.
   - Concorda em evoluir `BillPayrollRoundUseCase` e o modal *"Cobrar Folha"* para suportar escopo por **Divisão** (`divisionCompetitionId`, validando `1 <= roundNumber <= division.totalSeasonRounds`) — fazendo com que `"Todas as divisões"` ignore automaticamente divisões cujo `totalSeasonRounds < roundNumber` — e, quando a Fase 5 (Partidas) entrar, acionar essa cobrança automaticamente no fechamento oficial da rodada da liga (mantendo o botão manual como contingência auditada do admin)?

5. **Exibição de `"Valor Mercado"` / `"Valor do Elenco"` quando a Tabela OVR está Desativada (`A15-05`, `FIN-VAL-01`):**
   - Pela `FIN-VAL-01`, com `ovrReferenceValueEnabled = false` (padrão), não existe tabela hardcoded no backend.
   - Quando `ovrReferenceValueEnabled = false` e um atleta tem `acquiredPrice === 0` (ex.: draft snake/auto ou pré-alocado), concorda em: (i) exibir `"—"` (`"Livre"`) na coluna *"Valor Mercado"* da aba Folha; (ii) no KPI *"Valor do Elenco"*, exibir `"Tabela OVR desativada"` (ou somar apenas `acquiredPrice > 0` com subtítulo claro *"Base: custo de aquisição"*); e (iii) iniciar o campo de preço de venda do Simulador em `0` para preenchimento livre pelo técnico?

6. **Escopo de `salaryCapAmount`: Global da Federação vs. Por Divisão (`A15-04`):**
   - O Passo 03 configura um único `salaryCapAmount` global, enquanto a aba Folha (`finances-payroll-view.tsx:134`) exibe o título *"Teto Salarial da Divisão"* (e `finance-policy.service.ts:561` tinha defaults internos por `divisionLevel`).
   - Prefere **(A) [Recomendado para manter o Wizard simples]** manter `salaryCapAmount` como teto único global da federação (corrigindo o rótulo da UI para *"Teto Salarial da Federação"*), ou **(B)** evoluir o Passo 03 e o backend para permitir teto salarial por divisão (`salaryCapByDivision`, similar ao `budgetMode: by_division`)?

---

## 6. Decisões Validadas

> **Validado pelo dono do produto em 2026-12-23.** Todas as diretrizes abaixo entram como especificação fechada para o `docs/ai/plano-conserto.md` e passam a orientar também as próximas micro-auditorias (`A16`–`A19`) e a Fase 5 (Partidas/Treinos).

1. **Escopo do Estorno Manual na Tesouraria (`A15-02`, `FIN-LED-02`, `FED-MEM-07`):**
   - **Opção (A) confirmada:** manter o fluxo de estorno manual auditado em `/finances`, porém **restrito exclusivamente a lançamentos unilaterais**:
     - **Permitidos para estorno manual:** `admin_adjustment`, `fine`, `match_bonus`, `match_penalty`, `season_prize`, `cup_prize`, `fixed_revenue`, `division_movement_adjustment`, `season_rollover_injection` e `balance_cap_adjustment`.
     - **Bloqueados para estorno manual:** `opening_balance`, `reversal`, `escrow_hold`, `escrow_release`, `auction_win`, `transfer_in`, `transfer_out`, `market_tax`, `release_refund` e `salary_payroll` (qualquer ajuste pontual pós-folha deve ser feito via `admin_adjustment` auditado, evitando reabrir/re-cobrar rodada inteira ou dessincronizar elencos e leilões).
     - **Restrições de estado:** bloquear qualquer estorno manual em **clubes congelados** (`isEconomyFrozen = true`, `FED-MEM-07`) e em **temporadas encerradas (`finished`)**.

2. **Débito Manual `admin_adjustment` Compulsório & Teto Seguro Contra `MONETARY_RANGE_OVERFLOW` (`A15-06`, `FIN-CAP-01`, `FIN-LED-03`):**
   - **(a) Opção (A) confirmada:** débito manual `admin_adjustment` disparado por `owner`/`admin` é tratado como **débito compulsório** no ledger (podendo negativar o clube mesmo sob `negativeBalanceMode = 'block'`, igual a `fine` conforme `FIN-CAP-01`). O modo `block` restringe exclusivamente gastos voluntários do técnico, impedindo evasão de descontos/correções administrativas.
   - **(b) Opção (A) confirmada:** manter valores inteiros no contrato HTTP/JSON aplicando validação de teto seguro (**`<= 1_000_000_000_000`** [1 trilhão] por lançamento e **`|saldo| <= Number.MAX_SAFE_INTEGER`** antes de gravar), prevenindo corrupção irreversível por `MONETARY_RANGE_OVERFLOW` sem migrar todo o contrato HTTP para strings decimais.

3. **Gatilho da Multa Automática por Saldo Negativo por Rodada (`A15-04`, `FIN-CAP-01`):**
   - **Opção (A) confirmada:** `negativeBalanceRoundFineAmount` incide exclusivamente quando **`accountingBalance < 0`** após a cobrança da rodada (endividamento real no ledger), **nunca** sobre `availableBalance < 0` — evitando punir clubes com patrimônio positivo cujo saldo livre esteja apenas reservado temporariamente em escrow de leilões ou propostas.

4. **Cobrança de Folha por Divisão, Automação na Fase 5 & Desacoplamento por Divisão entre Folha e Treinos (`A15-04`, `A15-11`, `A10`, `FIN-SAL-01`, `TRN-EVO-01`):**
   - **Escopo por divisão (`divisionCompetitionId`):** evoluir `POST /payroll/bill-round` e o modal *"Cobrar Folha"* para aceitar escopo por divisão (validando `1 <= roundNumber <= division.totalSeasonRounds`), fazendo com que a opção *"Todas as divisões"* ignore automaticamente divisões cujo total de rodadas seja menor que `roundNumber` (divisões mais curtas possuem proporcionalmente menos cobranças).
   - **Automação como fluxo primário (Fase 5):** a cobrança oficial da folha salarial dispara **automaticamente no fechamento oficial de cada rodada de cada divisão**; o botão manual *"Cobrar Folha"* em `/finances` permanece apenas como ação secundária de contingência auditada (com idempotência garantida no backend e indicação visual clara na UI quando a rodada já foi cobrada automaticamente).
   - **Regra transversal formalizada (`FIN-SAL-01` + `TRN-EVO-01`, `A10 ↔ A15`):** tanto a **cobrança automática de folha salarial** quanto o **avanço das sessões de treino por rodada (`closed_round`)** são disparados de forma **isolada por divisão/liga**, no fechamento oficial da rodada da liga à qual o clube pertence (ex.: encerrar uma rodada da Série B avança treinos e dispara folha apenas dos clubes da Série B, sem depender nem interferir no ritmo ou no número total de rodadas da Série A, e vice-versa).

5. **Exibição de `"Valor Mercado"` / `"Valor do Elenco"` e Simulador com Tabela OVR Desativada (`A15-05`, `FIN-VAL-01`):**
   - **(i) Coluna `"Valor Mercado"` na aba Folha:** quando `ovrReferenceValueEnabled = false` e `acquiredPrice === 0`, exibir **`"—"` (`"Livre"`)** em vez de `€ 0`, diferenciando aquisição gratuita de valor nulo.
   - **(ii) KPI `"Valor do Elenco"` (abordagem híbrida):** se o clube possuir ao menos 1 atleta com `acquiredPrice > 0`, somar exclusivamente os custos reais de aquisição (`acquiredPrice > 0`) com subtítulo **`"Base: custo de aquisição"`**; se todos os atletas tiverem `acquiredPrice === 0`, exibir **`"—"`** com subtítulo **`"Tabela OVR desativada"`** (nunca `€ 0`).
   - **(iii) Simulador de venda:** iniciar o campo de preço de venda em **`0`** para preenchimento livre pelo técnico.

6. **Teto Salarial Global e Estritamente Opcional (`A15-04`, `FIN-CAP-01`):**
   - **Opção (A) confirmada:** manter `salaryCapAmount` como configuração única **global da federação** (corrigindo o rótulo da UI de *"Teto Salarial da Divisão"* → **`"Teto Salarial da Federação"`**).
   - **Caráter estritamente opcional (padrão desativado):** garantir explicitamente no Passo 03, no backend e em `/finances` que o teto salarial nasce **desativado por padrão (`salaryCapEnabled: false`, `salaryCapAmount: null`)**, nunca obrigatório — federações que operam apenas com controle de caixa e saldo negativo não devem sofrer bloqueios nem atritos relacionados a teto.
