# Micro-Auditoria `A08` — Wizard Passo 03 (`finances` — Orçamento, Salários, Bônus, Prêmios, Referência OVR & Controles)

- **Status:** `validado`
- **Trilha:** T2 — Wizard de Criação & Deploy
- **Data da auditoria:** 2026-12-21
- **Regime:** Somente leitura de código (zero alterações em código de produção ou migrações)
- **Resumo de achados:** **16 achados** (`5 CRÍTICA` · `6 ALTA` · `4 MÉDIA` · `1 BAIXA`)

---

## 1. Escopo Auditado (Leitura Integral Linha a Linha)

### Frontend — Passo 03 (`finances`) e Compartilhados do Wizard
- `apps/web/app/app/federations/new/finances/page.tsx`
- `apps/web/app/app/federations/new/finances/_components/finances-types.ts`
- `apps/web/app/app/federations/new/finances/_components/finances-validation.ts`
- `apps/web/app/app/federations/new/finances/_components/finances-validation.test.ts`
- `apps/web/app/app/federations/new/finances/_components/use-finances-wizard.ts`
- `apps/web/app/app/federations/new/finances/_components/finances-wizard.tsx`
- `apps/web/app/app/federations/new/finances/_components/finances-context-bar.tsx`
- `apps/web/app/app/federations/new/finances/_components/finances-summary-sidebar.tsx`
- `apps/web/app/app/federations/new/finances/_components/budget-section.tsx`
- `apps/web/app/app/federations/new/finances/_components/spending-balance-section.tsx`
- `apps/web/app/app/federations/new/finances/_components/salaries-section.tsx`
- `apps/web/app/app/federations/new/finances/_components/match-bonuses-section.tsx`
- `apps/web/app/app/federations/new/finances/_components/match-bonus-overrides-block.tsx`
- `apps/web/app/app/federations/new/finances/_components/season-prizes-section.tsx`
- `apps/web/app/app/federations/new/finances/_components/cup-prizes-block.tsx`
- `apps/web/app/app/federations/new/finances/_components/control-section.tsx`
- `apps/web/app/app/federations/new/finances/_components/extra-economy-section.tsx`
- `apps/web/app/app/federations/new/_shared/currency-amount-input.tsx`
- `apps/web/app/app/federations/new/_shared/use-active-opt-catalog.ts`
- `apps/web/app/app/federations/new/_shared/wizard-step-header.tsx`
- `apps/web/lib/utils.ts` *(helper `getRating` usado nas tabelas de OVR)*

### Backend — Domínio Financeiro, Políticas Compartilhadas, Deploy & Sala de Draft
- `apps/api/src/modules/finance/domain/services/finance-policy.service.ts`
- `apps/api/src/modules/finance/domain/enums/finance.enum.ts`
- `apps/api/src/modules/finance/application/dtos/finance-serialization.dto.ts`
- `apps/api/src/modules/finance/application/use-cases/initialize-club-financial-accounts/initialize-club-financial-accounts.use-case.ts`
- `apps/api/src/modules/finance/application/use-cases/bill-payroll-round/bill-payroll-round.use-case.ts`
- `apps/api/src/modules/finance/application/use-cases/escrow-and-transfer/escrow-and-transfer.use-case.ts`
- `apps/api/src/modules/finance/application/use-cases/post-admin-adjustment/post-admin-adjustment.use-case.ts`
- `apps/api/src/modules/finance/application/use-cases/get-federation-finances-overview/get-federation-finances-overview.use-case.ts`
- `apps/api/src/modules/finance/application/use-cases/get-club-finance-ledger/get-club-finance-ledger.use-case.ts`
- `apps/api/src/shared/domain/pes6/pes6-salary.policy.ts`
- `apps/api/src/shared/domain/pes6/pes6-squad.constants.ts`
- `apps/api/src/modules/federation/application/use-cases/deploy-federation/deploy-federation.use-case.ts`
- `apps/api/src/modules/federation/infrastructure/http/dtos/deploy-federation-request.dto.ts`
- `apps/api/src/modules/federation/infrastructure/http/controllers/federation.controller.ts`
- `apps/api/src/modules/draft/application/services/draft-room-orchestrator.service.ts`
- `apps/api/src/modules/draft/application/services/draft-state-assembler.service.ts`
- `packages/draft-core/src/draft-room-rules.ts`

### Cruzamentos Downstream, Banco, Regras & Documentação
- Ponte Web → API: `apps/web/lib/federations.api.ts`
- Passo 04 (Operação & Mercado): `apps/web/app/app/federations/new/market/_components/{use-operations-wizard.ts,operations-validation.ts}`
- Passo 05 (Draft): `apps/web/app/app/federations/new/draft/_components/{use-draft-wizard.ts,draft-validation.ts}`
- Passo 06 (Revisão & Manifesto): `apps/web/app/app/federations/new/review/_components/{review-types.ts,review-validation.ts,review-dossier-accordion.tsx,use-review-wizard.ts}`
- Banco e migrações: `packages/database/prisma/schema.prisma`, `packages/database/prisma/migrations/{20261213182000_harden_foundation_constraints,20261214074500_add_finance_ledger_and_accounts,20261214153000_add_finance_idempotency_and_hardening}/migration.sql`
- Documentação, ADRs e Regras: `docs/ai/{plano-micro-auditoria.md,produto-e-dominio.md,catalogo-de-regras.md}`, `docs/adr/0006-financeiro-continuo-mercado-exports-opt-e-timestamptz.md`, `.claude/rules/ledger-financeiro.md`

---

## 2. Conformidades & Pontos Fortes Verificados

- **Fundação sólida do Ledger Append-Only (`FIN-LED-01..08`, `FIN-ESC-01`):** as migrações `20261214074500` e `20261214153000` aplicam triggers SQL `BEFORE UPDATE OR DELETE` (row + statement) e `BEFORE TRUNCATE`, `CHECK` constraints de identidade contábil (`accountingBalance = availableBalance + escrowReserved`), `escrowReserved >= 0`, `amount > 0`, `signedAmount`, `reversedEntryId` único via índice parcial e `finance_idempotency_records`.
- **Valores monetários sempre inteiros na UI:** `CurrencyAmountInput` e `OptionalCurrencyAmountInput` aceitam apenas dígitos inteiros (`\D` removido) e formatam em `pt-BR` sem casas decimais, alinhado a `FIN-LED-03` e `tempo-dinheiro-e-unidades.md`.
- **Cobertura de folha individualizada sem mascaramento por média (`FIN-FOL-COV-01..03`):** `validateFinancesConfig` avalia cada clube (`by_club`) e cada divisão contra sua própria quantidade de rodadas (`by_division`), priorizando divisões descobertas por índice relativo em vez de média global, com testes dedicados em `finances-validation.test.ts`.
- **Saldo contínuo já refletido na UI do Passo 03 (`FIN-ROL-01`):** `BudgetSection` removeu o seletor `"Resetar saldo"` da UI e explica claramente a acumulação contínua no ledger (ADR 0006).
- **Sinalização de motivo obrigatório e imutabilidade em ajustes manuais (`ControlSection:125-141`):** reforça corretamente `PLT-AUD-01` e `FIN-LED-01` ao organizador.
- **Uso de Server Component para catálogo inicial (`finances/page.tsx`):** busca `fetchDefaultOptCatalogServer()` no servidor e passa via props ao Client Component `FinancesWizard`.

---

## 3. Achados Numerados (`A08-01`–`A08-16`)

### CRÍTICA

#### `A08-01` — `finances.rawConfig` sem validação de schema no backend (`DeployFinancesDto` / `DeployFederationUseCase`) + chaves por ID temporário nunca traduzidas para UUIDs reais de competições e clubes
- **Severidade:** `CRÍTICA`
- **Camada:** `API + Domínio + Banco`
- **Regra(s):** `fonte-unica-de-regras`, `FIN-SAL-01`, `FIN-MOE-01`, `FIN-ROL-01`, `CMP-SER-01`, Premissa #10, Premissa #11
- **Arquivos e linhas:**
  - `apps/api/src/modules/federation/infrastructure/http/dtos/deploy-federation-request.dto.ts:448-476`
  - `apps/api/src/modules/federation/application/use-cases/deploy-federation/deploy-federation.use-case.ts:212-265, 513-539, 795-820, 885-905`
  - `apps/api/src/modules/finance/domain/services/finance-policy.service.ts:575-645`
  - `apps/web/lib/federations.api.ts:428-437`
- **Comportamento atual:**
  1. **Zero validação de `finances.rawConfig` na borda e no domínio do Deploy:** `DeployFinancesDto:475` aceita `@IsObject() rawConfig!: JsonObject` totalmente opaco, e `DeployFederationUseCase:800` persiste `request.finances.rawConfig` verbatim em `Season.financesConfig`. Em consequência:
     - `resolveInitialClubBudget:234-264` aceita orçamento **`0`** (permitido por `@Min(0)` e `value < 0`), e quando `singleBudget` ou uma chave de `divisionBudgets`/`clubBudgets` é omitida, **cai silenciosamente em `100_000_000` (`DEFAULT_PLATFORM_BUDGET`)** em vez de rejeitar o deploy!
     - Não valida `ovrSalaryTiers` (aceita lista vazia, intervalos invertidos `min > max`, faixas sobrepostas ou buracos frente aos jogadores da pool — violando `FIN-SAL-01` e Premissa #11);
     - Aceita `negativeBalanceMode: 'allow_up_to_limit'` com `negativeBalanceLimit: 0`, `balanceCap: 0`, `salaryCapEnabled: true` com `salaryCapAmount: 0` ou `salaryCapFineAmount: 0`, bônus de partida zerados/sem escopo, prêmios por posição fora do limite ou sobrepostos, `cupPrizes` com campeão `0`, `currencySymbol: "   "` (passa `@IsNotEmpty()`), `seasonRolloverMode: "reset"` e percentuais fora de faixa.
  2. **Bug silencioso em produção — chaves com IDs temporários do browser nunca são traduzidas para UUIDs:** `DeployFederationUseCase:800` grava `Season.financesConfig` **antes** de chamar `provisionSeasonCompetitionsUseCase` (`linha 813`) e `provisionSeasonClubsUseCase` (`linha 914`). Assim, `positionPrizesByDivision`, `cupPrizesByCup`, `matchBonusOverridesByCompetition`, `divisionBudgets` e `clubBudgets` são gravados no PostgreSQL com IDs efêmeros do frontend (`"league-serie-a"`, `"cup-nacional"`, `"0"`). Quando `parseFederationFinancePolicy` (`finance-policy.service.ts:581, 610`) consulta `financesConfig` passando os **UUIDs reais do banco** (`input.targetDivision.id` e `cup.id`):
     - **`cupPrizesByCup[cup.id]` SEMPRE falha** e cai silenciosamente em `createDefaultCupPrizeConfig` — **toda personalização de prêmio de copa do Passo 03 é silenciosamente ignorada em produção!**
     - **`positionPrizesByDivision[targetDivision.id]` SEMPRE falha** e cai no fallback `Object.values(rawPositionPrizesByDiv)[0]` (`linha 583`) — logo, **Série B, Série C, etc. exibem em produção os prêmios da Série A!**
     - `divisionBudgets` e `clubBudgets` ficam desvinculados dos UUIDs reais para auditoria e T2+.
  3. **`by_division` no Deploy ainda usa distribuição sequencial de clubes (`DeployFederationUseCase:514-539`)**, desalinhada da lista explícita `league.clubIds` definida na `A05` (Premissa #12).
- **Comportamento esperado:**
  - Validar integralmente `financesConfig` por schema/validador canônico compartilhado no DTO e no `DeployFederationUseCase` (rejeitando orçamentos `<= 0` ou chaves faltantes sem fallback silencioso, validando `FIN-SAL-01`, `FIN-ROL-01`, `FIN-MOE-01`, limites, prêmios e regras da Seção 7).
  - Pre-gerar ou traduzir após o provisionamento todas as chaves de mapas em `Season.financesConfig` (`positionPrizesByDivision`, `cupPrizesByCup`, `matchBonusOverridesByCompetition`, `divisionBudgets`, `clubBudgets`) para os UUIDs reais das competições/clubes (e `seriesId` quando aplicável para T2+).

---

#### `A08-02` — Piso artificial `MIN_PES_OVERALL = 60` (e `40` no backend) cria deadlock na UI para `.opt` customizados e viola Premissa #10 (`1..99`), Premissa #11 e `FIN-SAL-01`
- **Severidade:** `CRÍTICA`
- **Camada:** `UI + Domínio + API`
- **Regra(s):** `SQD-OVR-01`, `FIN-SAL-01`, Premissa #10, Premissa #11
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/finances/_components/finances-types.ts:207-208, 232-289`
  - `apps/web/app/app/federations/new/finances/_components/finances-validation.ts:137-159, 250-313, 1084-1155, 1429-1443`
  - `apps/web/app/app/federations/new/finances/_components/salaries-section.tsx:167-214, 307`
  - `apps/web/app/app/federations/new/finances/_components/extra-economy-section.tsx:125-171, 319`
  - `apps/api/src/shared/domain/pes6/pes6-salary.policy.ts:24, 82, 102-126`
- **Comportamento atual:**
  1. **Deadlock imediato com `.opt` editado (atletas OVR `< 60`):** `finances-types.ts:207` fixa `MIN_PES_OVERALL = 60` e as tabelas padrão (`DEFAULT_OVR_SALARY_TIERS`, `DEFAULT_OVR_REFERENCE_VALUE_TIERS`) cobrem apenas `60–99`. Se o `.opt` customizado do Passo 01 tiver qualquer jogador com OVR `< 60` (ex.: `48` ou `55`), `findPoolOvrGaps` bloqueia o Passo 03 com `ovr-pool-gap-blocking`, mas **`OvrBoundInput:180` clampa qualquer entrada `< 60` de volta para `60`**, impossibilitando o usuário de resolver o erro bloqueante!
  2. **Impossibilidade de digitar 1 dígito (`1..9`):** `OvrBoundInput:198` e `RefOvrBoundInput:156` só propagam `onChange` durante a digitação quando `raw.length === 2` (e no `onBlur` clampam em `MIN_PES_OVERALL = 60`).
  3. **Buracos fora do pool atual são apenas `warning` na UI e mascarados no backend:** `validateFinancesConfig:1138-1153` emite `warning` (`ovr-table-gaps`) para lacunas fora do pool (varrendo só `60..99`), contradizendo a **Premissa #11** (*"faixas salariais devem ser disjuntas entre si e sem buracos; 100% da pool coberta sobre `1..99`"*). No backend, `pes6-salary.policy.ts:82` clampa `minOverall` em `40..99` (default `60`) e `resolveSharedSalaryPerRoundByOverall:114-125` aplica fallback silencioso para a menor faixa ou `20_000n` em vez de rejeitar configuração incompleta.
  4. **Tabela de Valor de Referência (`ovrReferenceValueTiers`) ainda mais frouxa:** `validateFinancesConfig:1429-1443` **não bloqueia** tabela vazia (`length === 0`), **não verifica buracos** em `1..99` nem frente ao pool, e **não bloqueia `referenceValue <= 0`** (`isOvrReferenceTierValid:157` aceita `>= 0`).
- **Comportamento esperado:**
  - Alterar `MIN_PES_OVERALL = 1` em toda a stack (UI, `pes6-salary.policy.ts`, Deploy), atualizar a última faixa padrão de ambas as tabelas para **`1–74`** (cobrindo `1..99` sem buracos por default) e permitir digitação de 1 ou 2 dígitos (`1..99`) em `OvrBoundInput`/`RefOvrBoundInput`.
  - Exigir **cobertura contínua `1..99` (zero sobreposição + zero buracos)** como erro bloqueante tanto para `ovrSalaryTiers` (`FIN-SAL-01`) quanto para `ovrReferenceValueTiers` (quando ativa, exigindo também `referenceValue > 0` e ao menos 1 faixa), validando igualmente no backend.

---

#### `A08-03` — Três tabelas divergentes de Valor de Referência por OVR no monorepo e zero consumo de `ovrReferenceValueTiers` no backend financeiro, `/squad` e `@repo/draft-core`
- **Severidade:** `CRÍTICA`
- **Camada:** `UI + Domínio + API`
- **Regra(s):** `fonte-unica-de-regras`, `DRF-FIN-01`, Premissa #3
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/finances/_components/finances-types.ts:255-289, 492-493`
  - `apps/web/app/app/federations/new/finances/_components/extra-economy-section.tsx:303-312`
  - `apps/api/src/modules/finance/domain/services/finance-policy.service.ts:387-394, 853-856`
  - `apps/api/src/shared/domain/pes6/pes6-squad.constants.ts:24-31`
  - `packages/draft-core/src/draft-room-rules.ts:452-466`
  - `apps/api/src/modules/draft/application/services/draft-room-orchestrator.service.ts:1529-1532`
- **Comportamento atual:**
  1. Existem **3 implementações desconectadas** de valor-base por OVR:
     - **Passo 03 (`finances-types.ts:255-289`):** `90–99 = 25M`, `85–89 = 15M`, `80–84 = 8M`, `75–79 = 4M`, `60–74 = 1.5M` (editável pelo admin, **desligada por default**: `ovrReferenceValueEnabled: false`);
     - **Backend Finance & Squad (`finance-policy.service.ts:387` duplicada em `pes6-squad.constants.ts:24`):** hardcoded `25M / 15M / 8M / 4M / 1.5M`, **ignorando completamente** `Season.financesConfig.ovrReferenceValueEnabled` e `ovrReferenceValueTiers`;
     - **Motor de Draft / Leilão de Abertura (`packages/draft-core/src/draft-room-rules.ts:452`):** hardcoded diferente (`>=95 = 14M`, `90–94 = 10M`, `85–89 = 6.5M`, `80–84 = 3.5M`, `75–79 = 2M`, `<75 = 1M`), também ignorando `ovrReferenceValueTiers` do Passo 03.
  2. A UI do Passo 03 (`extra-economy-section.tsx:306`) promete ao organizador que a tabela *"Estabelece o preço-base dos jogadores por faixa de Overall (usado como referência para lances mínimos, empréstimos e reembolsos)"*, mas qualquer valor editado ali é **100% descartado em produção**.
  3. Paradoxo com o Passo 04: com `ovrReferenceValueEnabled: false` (default), o Passo 04 exibe aviso `min-price-missing-ovr-table` dizendo que a tabela está desligada, mas `/finances`, `/squad` e o Leilão de Abertura continuam aplicando tabelas hardcoded sem conhecimento do usuário.
- **Comportamento esperado:**
  - Unificar uma única fonte de verdade compartilhada para precificação de referência por OVR (`1..99`) lida de `Season.financesConfig` por `finance`, `squad`, `market` e `@repo/draft-core` (ver Dúvida #1 sobre a relação entre Valor de Referência de mercado e Lance Inicial do Leilão de Abertura).

---

#### `A08-04` — Zero validação de viabilidade financeira para o Leilão de Abertura (`opening_auction`) no Passo 03, Passo 05, Passo 06 e Deploy (e Passo 03 ignora `overallRules` do Passo 01)
- **Severidade:** `CRÍTICA`
- **Camada:** `UI + API + Domínio`
- **Regra(s):** `DRF-FIN-01`, `DRF-VIA-02`, Premissa #3
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/finances/_components/use-finances-wizard.ts:47-61, 1015-1102`
  - `apps/web/app/app/federations/new/finances/_components/finances-validation.ts:729-842, 1157-1202`
  - `apps/web/app/app/federations/new/draft/_components/use-draft-wizard.ts:116-122`
  - `apps/web/app/app/federations/new/draft/_components/draft-validation.ts:500-565`
  - `apps/web/app/app/federations/new/review/_components/review-validation.ts:105-160`
  - `apps/api/src/modules/federation/application/use-cases/deploy-federation/deploy-federation.use-case.ts:513-539`
- **Comportamento atual:**
  1. `use-finances-wizard.ts:47-61` não lê `overallRules`, `preAllocatedPlayers` (Passo 01) nem `draftMode`/`openingBidByOvrReference` (Passo 05). Por sua vez, `use-draft-wizard.ts:116-122` lê do Passo 03 **apenas `currencySymbol`**, ignorando totalmente orçamentos (`budgetMode`, `singleBudget`, `divisionBudgets`, `clubBudgets`) e `ovrReferenceValueTiers`.
  2. Nenhuma validação em `finances-validation.ts`, `draft-validation.ts`, `review-validation.ts` ou `DeployFederationUseCase` calcula o **piso financeiro real mínimo** exigido para cada clube completar suas cotas posicionais e faixas de `overallRules` no Leilão de Abertura.
  3. Assim, é possível configurar `singleBudget: 20_000_000` (ou `60_000_000` com 4 jogadores 90+ obrigatórios via `overallRules`), escolher `opening_auction` no Passo 05, passar pelo Passo 06 sem nenhum erro e publicar uma federação cuja sala de leilão trava 100% da pool na abertura (confirmando a pista da Premissa #3).
- **Comportamento esperado:**
  - Implementar função pura compartilhada em `@repo/draft-core` calculando o piso mínimo real por clube (considerando pré-alocações já pagas/alocadas, vagas restantes por posição, cotas restantes de `overallRules` e tabela oficial de lance inicial):
    - Bloqueante no Passo 05, Passo 06, Deploy (quando `draftMode === 'opening_auction'`) e no Lobby ao trocar/iniciar `opening_auction` (`A14`), exibindo o déficit exato por clube;
    - Exibir indicador no Passo 03 (bloqueante se o Passo 05 já estiver em `opening_auction`, informativo/aviso caso contrário — ver Dúvida #1c).

---

#### `A08-05` — Matriz de "promessas soltas" e contradições ativas entre opções do Passo 03 e o comportamento real do backend (`unassignedClubBehavior`, `season_upfront`, `reserveBalanceOnBid`, `negativeBalanceMode`, `salaryCap`, `balanceCap`, `seasonInjection`, `divisionMovement`, `matchBonusOverrides`, `dynamicMarketValue`)
- **Severidade:** `CRÍTICA`
- **Camada:** `UI + Domínio + API`
- **Regra(s):** `FED-MEM-07`, `FIN-SAL-01`, `FIN-ESC-01`, `FIN-ROL-01`, `AUC-BID-04`, Premissa #9
- **Arquivos e linhas:**
  - `apps/api/src/modules/federation/application/use-cases/deploy-federation/deploy-federation.use-case.ts:880`
  - `apps/api/src/modules/federation/application/use-cases/onboarding/manage-club-changes.use-case.ts:337, 472`
  - `apps/api/src/modules/finance/domain/services/finance-policy.service.ts:62-120, 646-824`
  - `apps/api/src/modules/finance/application/use-cases/bill-payroll-round/bill-payroll-round.use-case.ts:286-291, 536-573`
  - `apps/api/src/modules/finance/application/use-cases/post-admin-adjustment/post-admin-adjustment.use-case.ts:162`
  - `apps/api/src/modules/draft/application/services/draft-room-orchestrator.service.ts:1630, 1879, 2150`
- **Comportamento atual:**
  Auditoria exaustiva de cada opção do Passo 03 contra todo o backend (`apps/api/src`) e `@repo/draft-core`:

  | Opção do Passo 03 | Estado Real no Backend / Runtime | Impacto / Divergência |
  | --- | --- | --- |
  | `unassignedClubBehavior: "normal"` | **Contradito e ignorado** (`Deploy:880` e `ManageClubChanges:337,472` hardcodam `isEconomyFrozen: true`; `BillPayroll` e `PostAdminAdjustment` leem só `club.isEconomyFrozen`) | **Bug ativo + conflito com `FED-MEM-07`**: escolher `"Normal"` não tem nenhum efeito. |
  | `salaryBillingCycle: "season_upfront"` | **Bug grave em `BillPayrollRoundUseCase:536-548`** | Cobra `totalSeasonSalary` (temporada inteira!) em **cada `roundNumber`** disparado — cobrar Rodada 1 e Rodada 2 cobra a temporada inteira 2×! |
  | `reserveBalanceOnBid: false` / `negativeBalanceMode: "allow_up_to_limit"` | **Ignorados no Leilão de Abertura** (`DraftRoomOrchestrator:1630, 1879, 2150`) | Orquestrador sempre executa `escrow_hold` e fixa `minimumAvailableBalanceAfter: 0n`. |
  | `ovrReferenceValueEnabled` / `ovrReferenceValueTiers` | **Zero consumo no backend** (`finance-policy.service.ts` nem parseia) | Substituído por 2 tabelas hardcoded divergentes (`A08-03`). |
  | `matchBonusAppliesTo` / `matchBonusOverridesByCompetition` | **Zero consumo no backend** (`finance-policy.service.ts` nem parseia; motor de Partidas é Fase 5) | Totalmente ausentes de `FederationFinancePolicy` e de `/finances`. |
  | `positionPrizesByDivision` / `cupPrizesByCup` | **Parseados mas quebrados por ID temporário** (`A08-01`); motor de pagamento é Fase 5 | Customizações de copa são ignoradas e divisões B+ herdam Série A. |
  | `seasonInjection` / `divisionMovementAdjustmentEnabled` (`promotionBonus`, `relegationPenalty`) | **Nem existem em `FederationFinancePolicy`**; motor de Virada de Temporada pendente | Categorias existem no ledger (`season_rollover_injection`, `division_movement_adjustment`), mas não há leitura nem execução. |
  | `balanceCap` | Parseado em `FederationFinancePolicy` e exibido no simulador de `/finances`, mas **sem enforcement nem categoria de corte append-only** no ledger | Nenhuma transação de virada aplica o teto; `CHECK` de `category` não tem categoria de ajuste de teto. |
  | `salaryCapExceedAction` (`fine` vs `block_signings` vs `points_deduction`) | Apenas **`fine`** é aplicado em `BillPayrollRoundUseCase:550-562`; `block_signings` e `points_deduction` **não existem em nenhum use case** | Promessa solta para bloqueio de contratações e perda de pontos (e sem definição de recorrência). |
  | `marketPurchaseTax` / `playerReleaseRefund` | Parseados em `FederationFinancePolicy` + simulador `/finances`; `TransferFundsUseCase` já aceita `marketTaxAmount`, mas motores de Mercado/Dispensa (Fase 6) não existem | Sem definição formal da precedência de base do reembolso quando `acquiredPrice = 0`. |
  | `dynamicMarketValueEnabled` / `dynamicMarketVolatility` | **Zero referências no backend inteiro e no banco** | Promessa 100% fantasma (sem coluna, sem fórmula, sem regra no catálogo). |
  | `balanceVisibility`, `manualAdminAdjustmentEnabled`, `fixedRoundRevenue`, `negativeBalanceRoundFine`, `loanSalaryPayer`, `ovrSalaryTiers` | **Implementados e ativos** em `modules/finance` | Funcionando no módulo `finance` (com ressalvas de `A08-02`, `A08-07`, `A08-13`). |

- **Comportamento esperado:**
  - Corrigir imediatamente os bugs ativos (`unassignedClubBehavior` alinhado a `FED-MEM-07`, `season_upfront` idempotente 1×/temporada, coerência de `reserveBalanceOnBid`/`negativeBalanceMode` no leilão de abertura e parse completo em `FederationFinancePolicy`);
  - Fechar especificação das regras sem motor ainda (`balanceCap`, `salaryCap`, `playerReleaseRefund`, `dynamicMarketValueEnabled`) com o dono do produto (ver Dúvidas #2, #3 e #4).

---

### ALTA

#### `A08-06` — `useFinancesWizard` sem auto-save em `sessionStorage`, ignora `isLoadingSnapshot`/`snapshotLoadError` e sincroniza `loansEnabled` de forma parcial com o Passo 04
- **Severidade:** `ALTA`
- **Camada:** `UI`
- **Regra(s):** `estados-de-interface`, `fonte-unica-de-regras`, decisão `A04-01`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/finances/_components/use-finances-wizard.ts:998-1009, 1166-1189, 1365-1389`
  - `apps/web/app/app/federations/new/finances/_components/finances-context-bar.tsx:66-85`
  - `apps/web/app/app/federations/new/finances/_components/finances-wizard.tsx:24-66`
  - `apps/web/app/app/federations/new/market/_components/use-operations-wizard.ts:740-757`
- **Comportamento atual:**
  1. **Perda silenciosa de dados ao navegar:** `useFinancesWizard` só persiste em `WIZARD_STORAGE_KEYS.step3Finances` ao clicar em `"Avançar para Operação"` (`saveDraft:1365`, e somente se `validation.isValid`). Navegar pelo `WizardStepHeader` (`SEQ_01..SEQ_06`) ou clicar em `"Voltar ao Passo 02"` perde silenciosamente todas as edições feitas no Passo 03.
  2. **Ignora erro/carregamento de `.opt` customizado:** linha 998 desestrutura apenas `{ catalog, isSnapshotSettled }` de `useActiveOptCatalog`, ignorando `isLoadingSnapshot` e `snapshotLoadError`. Se o snapshot customizado do Passo 01 falhar ao carregar, o Passo 03 exibe silenciosamente clubes e pool do catálogo default e salva `clubBudgets`/faixas OVR corrompidas contra clubes inexistentes no `.opt` real.
  3. **Sincronização parcial de `loansEnabled` (`step4Market`):** `setLoansEnabled:1174-1180` grava `{ ...existingRecord, loansEnabled }` apenas na **raiz** de `step4Market`, deixando `existingRecord.config.loansEnabled` desatualizado caso o usuário já tenha salvo o Passo 04. Além disso, se o mercado estiver fechado no Passo 04 (`windowRegime === "closed"` sem janela emergencial), o Passo 03 não lê `windowRegime` e continua exibindo *"Empréstimos ativos em Operação & Mercado"* e o seletor `loanSalaryPayer`.
  4. **Toggle de protótipo vazado na barra de contexto:** `finances-context-bar.tsx:66` usa `id="step3-loans-preview-toggle"` e altera silenciosamente uma configuração do Passo 04 a partir da barra de resumo de contexto do Passo 03 sem indicar que está editando a regra de Mercado.
- **Comportamento esperado:**
  - Implementar auto-save contínuo pós-hidratação (padrão fechado na `A04`); tratar explicitamente `isLoadingSnapshot` e `snapshotLoadError` bloqueando edição sobre fallback; ler também `windowRegime`/`emergencyWindowEnabled` do `step4Market` e sincronizar `loansEnabled` consistentemente em `step4Market.config.loansEnabled` (e deixar claro no controle que ele altera a permissão de empréstimos do Passo 04).

---

#### `A08-07` — Projeção econômica e `totalSeasonRounds` divergentes entre Passo 03 e Backend + ausência de `division.clubIds` (Premissa #12) e subcontagem de prêmios individuais/copas
- **Severidade:** `ALTA`
- **Camada:** `UI + Domínio`
- **Regra(s):** `CMP-DIV-01`, `fonte-unica-de-regras`, Premissa #12
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/finances/_components/finances-validation.ts:436-468, 718-887`
  - `apps/web/app/app/federations/new/finances/_components/use-finances-wizard.ts:47-100, 1020-1102`
  - `apps/api/src/modules/finance/domain/services/finance-policy.service.ts:563-568`
- **Comportamento atual:**
  1. **Bug de fórmula em `finance-policy.service.ts:564-567` (`totalSeasonRounds`):**
     ```ts
     const totalSeasonRounds = Math.min(38, Math.max(2, (clubsInDivision - 1) * multiplier));
     ```
     - **Teto artificial de `38` rodadas:** ligas com `21..32` clubes (`40..62` rodadas em turno e returno, conforme `A05`) têm sua temporada truncada em `38`, subestimando em até **39%** a folha da temporada, projeções e a parcela única `season_upfront`!
     - **Fórmula incorreta para divisões ímpares:** em liga com `5` clubes (turno e returno), são `10` rodadas (1 clube folga por rodada), não `(5 - 1) * 2 = 8` (divergindo de `calculateTotalRounds` no frontend!).
     - **Piso `Math.max(2, ...)` quebra ligas de `2` clubes turno único:** gera `2` rodadas em vez de `1`.
  2. **Salto de `totalInjected` ao alternar `budgetMode`:** enquanto o Passo 01 (6 clubes default) e o Passo 02 (40 vagas default) não estiverem reconciliados (`A04`/`A05`), `computeBudgetMetrics:415-468` usa `clubs.length` (`6`) em `platform_default`/`single_value`/`by_club`, mas `sum(division.clubsCount)` (`40`) em `by_division` — fazendo `"Total em circulação"` saltar de `€ 600M` para `€ 4,2B`!
  3. **Em `by_club`, todos os clubes são avaliados contra `maxRequiredRounds`:** sem `division.clubIds` (Premissa #12), clubes de uma Série B de 18 rodadas disparam falso aviso de cobertura insuficiente contra as 38 rodadas da Série A.
  4. **Projeção omite jogos de Copa e não distingue `season_upfront`:** `expectedMatchBonusesPerSeason:843-863` soma apenas rodadas das ligas (ignorando jogos de copa mesmo quando `matchBonusAppliesTo.cups = true` ou há override customizado em copa); em `season_upfront`, a barra/aviso continua dizendo `"Cobre ~N rodadas"` sem alertar que o débito integral incide já na abertura.
  5. **Ambiguidade de escopo dos prêmios individuais:** `totalIndividualPrizes:718-724` soma apenas `1×` o valor de Artilheiro/Melhor Goleiro/Fair Play, sem definir se valem 1× por federação ou 1× por divisão/competição (ver Dúvida #5a).
- **Comportamento esperado:**
  - Extrair função pura única `calculateLeagueTotalRounds(clubsCount, format)` usada tanto no frontend quanto em `finance-policy.service.ts` (sem teto 38, tratando ímpares e 2 clubes turno único);
  - Consumir `division.clubIds` (Premissa #12) no Passo 03 para vincular cada clube à sua divisão na validação `by_club` e na tabela `BudgetSection`;
  - Ajustar projeção/copy para `season_upfront` e esclarecer escopo de prêmios individuais e bônus em copas.

---

#### `A08-08` — Premiações de Copas (`hasSemifinals = totalSlots >= 4`) e de Posição (`positionPrizesByDivision`) com bugs em copas de 2 fases, valor `0`, redução de `clubsCount` e lixo de competições removidas
- **Severidade:** `ALTA`
- **Camada:** `UI + Domínio`
- **Regra(s):** `CMP-FMT-01`, `CMP-DIV-01`, Premissa #2, Premissa #14
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/finances/_components/cup-prizes-block.tsx:167, 294-319`
  - `apps/web/app/app/federations/new/finances/_components/finances-validation.ts:375-384, 520-532, 687-714, 1347-1391`
  - `apps/web/app/app/federations/new/finances/_components/finances-types.ts:329-362`
  - `apps/web/app/app/federations/new/finances/_components/use-finances-wizard.ts:63-91, 617-627, 650-663`
  - `apps/web/app/app/federations/new/finances/_components/season-prizes-section.tsx:104-129, 439-448`
  - `apps/web/app/app/federations/new/review/_components/use-review-wizard.ts:696-733`
- **Comportamento atual:**
  1. **`hasSemifinals = cup.totalSlots >= 4` falso positivo em copas de 2 fases (`A06`):** `step2StorageSchema` não lê `groupsCount`, `advancePerGroup`, `leagueStageQualifiers` nem `qualificationRules` (`knockout_bye`). Logo, numa copa `groups_knockout` de 4 clubes (2 grupos × 2 clubes, avança 1 por grupo → final direta sem semifinais) ou `league_knockout` com `leagueStageQualifiers = 2` (final direta sem semifinais), o Passo 03 exibe `"Semifinalistas (×2)"` e soma `2× semifinalistAmount` no pool de prêmios!
  2. **Valores `0` aceitos silenciosamente em prêmios:**
     - `positionPrizesByDivision`: `validateDivisionPositionPrizes:527` exige apenas `row.amount < 0`, aceitando faixas de premiação com `amount = 0` sem nenhum erro ou aviso!
     - `cupPrizesByCup`: `OptionalCurrencyAmountInput` aceita digitar `0` (salvo como `0`, diferente de `null`), mas `validateFinancesConfig` não rejeita `runnerUpAmount === 0` nem `semifinalistAmount === 0`.
  3. **Redução de `clubsCount` no Passo 02 quebra `positionPrizesByDivision` sem quick-fix + teto inconsistente:** ao reduzir uma divisão de 20 para 2 ou 4 clubes no Passo 02, `mergeDivisionPositionPrizes` preserva linhas antigas até o 8º lugar (causando erro manual sem botão de ajuste automático). Além disso, `PositionBoundInput:112` clampa em `99`, `finance-policy.service.ts:593` clampa em `64`, enquanto a Premissa #12 fixa divisões em `2..32`.
  4. **Acúmulo de IDs órfãos em `matchBonusOverridesByCompetition`:** nem `use-finances-wizard.ts:660-663` nem `reconcileFinancesConfig` (`use-review-wizard.ts:696-733`) podam competições removidas no Passo 02 — overrides mortos permanecem no `sessionStorage` e vão para `Season.financesConfig` no PostgreSQL.
  5. **Sem alerta quando `cupPrizesEnabled = true` mas todas as copas têm `prize.enabled = false`:** e quando uma copa deixa de ter semifinais, o campo `semifinalistAmount` obsoleto continua persistido no objeto salvo.
- **Comportamento esperado:**
  - Calcular `hasSemifinals` pelo tamanho real da fase eliminatória (`knockoutSlots >= 4`, derivando de `cupFormat`, `groupsCount * advancePerGroup`, `leagueStageQualifiers` e `byeSlots`) e limpar `semifinalistAmount = null` quando `false`;
  - Bloquear `amount <= 0` em `positionPrizes` e tratar `0` como `null` (ou erro) em `runnerUpAmount`/`semifinalistAmount`;
  - Podar chaves órfãs de `matchBonusOverridesByCompetition` na hidratação/reconciliação, adicionar quick-fix *"Ajustar faixas para N clubes"* em `position-prize-overflow` e alinhar teto de posição ao `clubsCount` real (`<= 32`).

---

#### `A08-09` — Bônus por Partida: termo proibido `"playoffs"` na UI, omissão da regra de W.O. (`MAT-WO-01`) e brechas de escopo com `cups.length === 0` ou sobrescrita vazia
- **Severidade:** `ALTA`
- **Camada:** `UI + Domínio`
- **Regra(s):** Premissa #1 (Zero Playoffs), `MAT-WO-01` (Premissa #15)
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/finances/_components/match-bonuses-section.tsx:339-340, 355-393`
  - `apps/web/app/app/federations/new/finances/_components/match-bonus-overrides-block.tsx:160-185, 290-334`
  - `apps/web/app/app/federations/new/finances/_components/finances-validation.ts:1244-1291`
- **Comportamento atual:**
  1. **Termo proibido `"playoffs"`:** `match-bonuses-section.tsx:340` exibe *"Aplica nas rodadas de pontos corridos e **playoffs** das divisões."*, contrariando diretamente a **Premissa #1 (Zero Playoffs)**.
  2. **Omissão da regra de W.O. validada na `A07` (`MAT-WO-01`):** a Seção 4 promete pagamento automático em todos os placares confirmados sem esclarecer que em W.O. unilateral o vencedor recebe apenas `winBonus` (sem bônus de gol marcado nem clean sheet) e o infrator paga apenas `woFineAmount` (sem acumular `lossPenalty`).
  3. **Escopo `"Copas"` aceito mesmo com `cups.length === 0`:** se o organizador removeu todas as copas no Passo 02 e desmarcou `"Ligas"` deixando apenas `"Copas"` marcado em `matchBonusAppliesTo`, `validateFinancesConfig:1252-1264` considera a regra válida mesmo não existindo nenhuma copa na temporada!
  4. **Sobrescrita `"Personalizar"` com todos os 5 bônus desligados:** aceita sem aviso, embora produza exatamente o mesmo efeito de `"Desativar"` com badge enganoso `"Personalizado"`.
- **Comportamento esperado:**
  - Trocar `"playoffs"` por `"mata-mata final"`; adicionar nota informativa de `MAT-WO-01`; emitir aviso/bloqueio quando `matchBonusAppliesTo` apontar exclusivamente para `"Copas"` com `cups.length === 0` (ou desabilitar o card `"Copas"` com indicação contextual); avisar ou sugerir `"Desativar"` quando uma sobrescrita `"Personalizar"` tiver 0 regras ativas.

---

#### `A08-10` — Resíduos legados de `seasonRolloverMode: "reset"`, `seasonInjection = 0` aceito silenciosamente e especificação incompleta de `balanceCap` / `divisionMovementAdjustment`
- **Severidade:** `ALTA`
- **Camada:** `UI + Domínio + Banco`
- **Regra(s):** `FIN-ROL-01`, `FIN-LED-01`, ADR 0006, `CMP-DIV-01`, `CMP-ZON-01`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/finances/_components/use-finances-wizard.ts:136, 1126`
  - `apps/web/app/app/federations/new/review/_components/use-review-wizard.ts:261, 1084`
  - `apps/web/app/app/federations/new/finances/_components/budget-section.tsx:523-713`
  - `apps/web/app/app/federations/new/finances/_components/finances-validation.ts:957-1028`
  - `packages/database/prisma/migrations/20261214074500_add_finance_ledger_and_accounts/migration.sql:128-151`
- **Comportamento atual:**
  1. **`seasonRolloverMode: "reset"` ainda aceito nos schemas Zod de leitura** (`use-finances-wizard.ts:136`, `use-review-wizard.ts:261`) e nunca rejeitado pelo backend (`DeployFinancesDto` aceita `rawConfig.seasonRolloverMode = "reset"` e grava no banco!).
  2. **`seasonInjection = 0` não validado:** diferentemente de `balanceCap <= 0` (que dispara erro `rollover-cap-zero`), digitar `0` em `OptionalCurrencyAmountInput` para `seasonInjection` salva `0` (em vez de `null` = sem aporte) sem erro nem aviso.
  3. **Falta categoria de ledger append-only para corte de `balanceCap`:** o `CHECK` SQL em `financial_ledger_entries.category` (`migration.sql:128-151`) inclui `season_rollover_injection` e `division_movement_adjustment`, mas **não possui nenhuma categoria para corte de `balanceCap`** na virada de temporada (impedindo cumprir `FIN-LED-01` + `balanceCap` sem usar `admin_adjustment` impróprio).
  4. **`divisionMovementAdjustmentEnabled` com 2+ divisões sem acesso/descenso configurados:** `validateFinancesConfig:1017-1027` checa apenas `divisions.length < 2`, mas não verifica se todas as divisões têm `promotionSlots === 0 && relegationSlots === 0`; além disso, quando ambos `promotionBonus === 0 && relegationPenalty === 0` emite apenas `warning` (inconsistente com outras seções que bloqueiam valor zerado quando o recurso está ativo).
- **Comportamento esperado:**
  - Remover `"reset"` do contrato e rejeitar no Deploy qualquer `seasonRolloverMode !== "accumulate"`; validar/normalizar `seasonInjection = 0`; definir formalmente a ordem de eventos na virada de temporada e a categoria append-only de corte de `balanceCap` (ver Dúvida #3); cruzar `divisionMovementAdjustmentEnabled` com `promotionSlots`/`relegationSlots` reais do Passo 02.

---

#### `A08-11` — Manifesto de Deploy (`manifestFingerprint`) e Dossiê da Revisão omitem ~75% das regras do Passo 03 + bug em `activeBonusCount` (`/4` ignorando penalidade por derrota)
- **Severidade:** `ALTA`
- **Camada:** `UI + API`
- **Regra(s):** `PLT-AUD-01`, `FIN-MOE-01`, `FIN-ROL-01`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/review/_components/review-types.ts:171-181, 616-626`
  - `apps/web/app/app/federations/new/review/_components/review-dossier-accordion.tsx:180-185, 456-532`
- **Comportamento atual:**
  1. **Bug de contagem no Dossiê (`review-dossier-accordion.tsx:180-185, 526`):** `activeBonusCount` conta apenas 4 campos (`win`, `draw`, `goal`, `cleanSheet`), **omitindo `lossPenaltyEnabled`** e exibindo `"Bônus de jogo ativos: X/4"`.
  2. **`manifestFingerprint` insensível a quase todo o Passo 03:** `FederationDeployManifestPayload.finances` (`review-types.ts:171-181`) só inclui 9 campos superficiais (`budgetMode`, `currencyPreset`, `currencySymbol`, `salariesEnabled`, `salaryCapEnabled`, `reserveBalanceOnBid`, `negativeBalanceMode`, `positionPrizesEnabled`, `cupPrizesEnabled`). Alterar qualquer valor monetário (`singleBudget`, `divisionBudgets`, `clubBudgets`, `ovrSalaryTiers`, `salaryBillingCycle`, `loanSalaryPayer`, `salaryCapAmount/Action`, `negativeBalanceLimit`, `seasonInjection`, `balanceCap`, `divisionMovement*`, bônus/sobrescritas, prêmios de posição/copa/individuais, `prizePayoutTiming`, `balanceVisibility`, `manualAdminAdjustmentEnabled`, `unassignedClubBehavior`, e toda a Seção 7) **não altera o `manifestFingerprint` assinado no Passo 06!**
  3. **Dossiê do Passo 06 omite** visibilidade do saldo, ajuste manual, clube sem membro, ciclo salarial, empréstimo, ação do teto salarial, sobrescritas por competição, prêmios individuais, momento de pagamento e todas as 6 regras adicionais da Seção 7.
- **Comportamento esperado:**
  - Incluir o snapshot completo e normalizado de `finances` no cálculo do `manifestFingerprint`, corrigir a contagem de regras de bônus/penalidade por partida e exibir um resumo fiel de todas as regras financeiras ativas no Dossiê do Passo 06.

---

### MÉDIA

#### `A08-12` — Lacunas de validação na Seção 7 (`extra-economy-section.tsx` / `finances-validation.ts`): recursos ativos com valor `0` passam como `warning` ou sem checagem
- **Severidade:** `MÉDIA`
- **Camada:** `UI + Domínio`
- **Regra(s):** `fonte-unica-de-regras`, `FIN-LED-03`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/finances/_components/finances-validation.ts:1428-1467`
  - `apps/web/app/app/federations/new/finances/_components/extra-economy-section.tsx:218-610`
  - `apps/web/app/app/federations/new/finances/_components/use-finances-wizard.ts:212-235`
- **Comportamento atual:**
  1. `fixedRoundRevenueEnabled = true` com `fixedRoundRevenueAmount = 0` e `negativeBalanceRoundFineEnabled = true` com `negativeBalanceRoundFineAmount = 0` geram apenas **`warning`** (permitindo publicar regra ativa com valor `0`), e os respectivos `CurrencyAmountInput` (`extra-economy-section.tsx:485, 526`) **não recebem prop `invalid`**.
  2. `marketPurchaseTaxPct` (`0..50` no Zod vs `1..50` no stepper) e `playerReleaseRefundPct` (`0..100` no Zod vs `5..100` no stepper) não são validados em `validateFinancesConfig` — se vier `0` no storage/API, passa silenciosamente com o recurso ligado.
  3. Em `extra-economy-section.tsx:537-545`, quando `negativeBalanceMode === "block"` e `negativeBalanceRoundFineEnabled === true`, o texto afirma *"caso um clube fique negativo por cobrança de salários ou penalidades"* mesmo se `salariesEnabled = false` e `lossPenaltyEnabled = false` (deveria refletir se há salários/multas de W.O./penalidades ativas).
- **Comportamento esperado:**
  - Padronizar como **erro bloqueante** qualquer regra da Seção 7 explicitamente ativada com valor/percentual `<= 0`, propagar estado `invalid` nos inputs e alinhar limites do schema Zod aos steppers (`marketPurchaseTaxPct: 1..50`, `playerReleaseRefundPct: 5..100`).

---

#### `A08-13` — Copy de `balanceVisibility: "club_and_admins"` divergente da permissão real de `commissioner` + falta de constraints SQL e validação de DTO para moeda e `initialBudget`
- **Severidade:** `MÉDIA`
- **Camada:** `UI + API + Banco`
- **Regra(s):** `PLT-TEN-02`, `FIN-AUT-01`, `FIN-MOE-01`, `migracoes-e-schema`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/finances/_components/control-section.tsx:33-38`
  - `apps/api/src/modules/finance/domain/services/finance-policy.service.ts:409-428, 444-460`
  - `apps/api/src/modules/federation/infrastructure/http/dtos/deploy-federation-request.dto.ts:466-473`
  - `packages/database/prisma/schema.prisma:177-178, 639`
- **Comportamento atual:**
  1. `control-section.tsx:35-38` descreve `club_and_admins` como *"Só o clube e admins — visível apenas para o técnico do clube e administradores"*, mas no backend (`finance-policy.service.ts:421, 450`), **`commissioner` também tem acesso de leitura aos saldos, extratos e logs financeiros privados** de todos os clubes (ver Dúvida #5b).
  2. **DTO frouxo para moeda (`FIN-MOE-01`):** `DeployFinancesDto:466-473` valida `currencyPreset` apenas como `@IsString() @MaxLength(12)` (sem `@IsIn(['EUR','BRL','USD','GBP','LC','CUSTOM'])`) e `currencySymbol` não valida `trim().length >= 1` (aceita `"   "`).
  3. **Constraints SQL ausentes:** `federations.currencyPreset`, `federations.currencySymbol` e `season_clubs.initialBudget` não possuem `CHECK` constraints no PostgreSQL (permitindo moeda vazia, preset inválido ou `initialBudget < 0` em escrita direta).
- **Comportamento esperado:**
  - Alinhar copy/política de `commissioner` em `balanceVisibility`; restringir `currencyPreset` via `@IsIn(...)` e `currencySymbol` não vazio após `trim()` no DTO/entidade; adicionar `CHECK` constraints SQL em nova migração (`currencyPreset IN (...)`, `char_length(btrim("currencySymbol")) BETWEEN 1 AND 10`, `"initialBudget" >= 0`).

---

#### `A08-14` — Bugs de borda em `formatCompactCurrencyAmount` (`1000K`/`1000M`), ação em lote `by_club` aceitando `0` e escalabilidade da tabela `by_club` com até 140 clubes
- **Severidade:** `MÉDIA`
- **Camada:** `UI`
- **Regra(s):** `tempo-dinheiro-e-unidades`, `estados-de-interface`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/finances/_components/finances-types.ts:517-538`
  - `apps/web/app/app/federations/new/finances/_components/budget-section.tsx:120-124, 313-431`
  - `apps/web/app/app/federations/new/_shared/currency-amount-input.tsx:12, 56-62`
- **Comportamento atual:**
  1. **Arredondamento incorreto nas bordas `K→M` e `M→B`:** `formatCompactCurrencyAmount(999_600, "€")` produz **`"€ 1000K"`** em vez de `"€ 1M"`, e `formatCompactCurrencyAmount(999_960_000, "€")` produz **`"€ 1000M"`** em vez de `"€ 1B"`.
  2. **Preenchimento em lote `by_club` aceita `0`:** em `budget-section.tsx:338-347`, o usuário pode apagar o campo `"Valor para preenchimento rápido"` (ficando `0`) e clicar em `"Aplicar a todos"`, zerando todos os clubes de uma vez sem bloqueio nem confirmação.
  3. **Tabela `by_club` sem busca nem filtro por divisão:** renderiza todos os clubes diretamente no DOM sem filtro/agrupamento — com até `140` clubes (Premissa #12), torna a edição individual trabalhosa e pesada.
- **Comportamento esperado:**
  - Corrigir limiar de arredondamento em `formatCompactCurrencyAmount` (promover para `M` quando `>= 999_500` e para `B` quando `>= 999_950_000`); desabilitar `"Aplicar a todos"` quando `bulkClubBudget <= 0`; adicionar busca por nome/sigla e filtro/badge por divisão na tabela `by_club`.

---

#### `A08-15` — Duplicação dos schemas Zod do Passo 03 em 4 arquivos e lacunas de cobertura de testes
- **Severidade:** `MÉDIA`
- **Camada:** `UI + Testes`
- **Regra(s):** `fonte-unica-de-regras`, `testing-mandatory`, `padroes-de-teste`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/finances/_components/use-finances-wizard.ts:121-244`
  - `apps/web/app/app/federations/new/review/_components/use-review-wizard.ts:249-364`
  - `apps/web/app/app/federations/new/market/_components/use-operations-wizard.ts:71-80`
  - `apps/web/app/app/federations/new/draft/_components/use-draft-wizard.ts:116-122`
  - `apps/web/app/app/federations/new/finances/_components/finances-validation.test.ts:1-536`
- **Comportamento atual:**
  1. O schema Zod de `step3Finances` está copiado em `use-finances-wizard.ts` (~125 linhas) e `use-review-wizard.ts` (~115 linhas), além de recortes em Passos 04 e 05 — gerando manutenção duplicada e drift (`reconcileFinancesConfig` esquece `matchBonusOverridesByCompetition`).
  2. Embora `finances-validation.test.ts` tenha uma boa base inicial (9 testes), não há cobertura para: `useFinancesWizard` (reducer, hidratação, auto-save, poda de órfãos), limites de OVR `1..99`, `ovrReferenceValueTiers`, `salaryCap` (`fine`/`points_deduction`/`block_signings`), `negativeBalanceLimit`, `currencySymbol`, `matchBonus` sem escopo, `balanceCap`/`seasonInjection`/`divisionMovement`, prêmios individuais zerados, `formatCompactCurrencyAmount` e validação completa de `financesConfig` no `DeployFederationUseCase`.
- **Comportamento esperado:**
  - Extrair um único schema Zod canônico compartilhado para `step3Finances` (e `FinancesConfig`) e expandir testes unitários cobrindo todos os validadores, bordas numéricas, reducer e deploy no backend.

---

### BAIXA

#### `A08-16` — Acessibilidade de foco em `scrollToFinanceSection`, âncoras imprecisas da sidebar e rótulo enganoso de `getRating` em faixas amplas de OVR
- **Severidade:** `BAIXA`
- **Camada:** `UI`
- **Regra(s):** `estados-de-interface`, `frontend`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/finances/_components/use-finances-wizard.ts:967-979`
  - `apps/web/app/app/federations/new/finances/_components/finances-validation.ts:1393-1467`
  - `apps/web/app/app/federations/new/finances/_components/salaries-section.tsx:359-360`
  - `apps/web/app/app/federations/new/finances/_components/extra-economy-section.tsx:365-366`
  - `apps/web/app/app/federations/new/finances/_components/finances-summary-sidebar.tsx:332-339`
- **Comportamento atual:**
  1. Diferentemente de `scrollToOperationSection` (Passo 04) e `scrollToReviewSection` (Passo 06), `scrollToFinanceSection:967-979` apenas rola a página sem mover o foco de teclado para o primeiro elemento focável da seção destino.
  2. Cliques nos alertas `individual-prizes-zero` saltam para `step3-season-prizes` (topo do card, bem acima dos prêmios individuais) e `fixed-round-revenue-zero` / `negative-round-fine-zero` saltam para `step3-extra-economy` (topo da Seção 7) em vez de sub-âncoras dedicadas.
  3. Nas tabelas de Salários e Referência OVR (`salaries-section.tsx:359`, `extra-economy-section.tsx:365`), `getRating(tier.minOverall)` classifica toda a faixa pelo piso: uma faixa única `1–99` ou `60–99` exibe badge `"Base"` apesar de englobar craques `99`!
  4. `FinancesSummarySidebar:332-339` exibe `"Folha est.: X/rod."` mesmo quando `salaryBillingCycle === "season_upfront"`.
- **Comportamento esperado:**
  - Mover foco acessível em `scrollToFinanceSection`, criar âncoras dedicadas para prêmios individuais e sub-blocos da Seção 7, ajustar o badge de nível de faixas OVR que cruzam múltiplas bandas (ex.: usar `maxOverall` ou rótulo `"Mista"`/`"Completa"` quando abranger mais de uma banda) e adaptar a legenda da sidebar para `season_upfront`.

---

## 4. Acoplamentos com Outras Seções

- **`A08 ↔ A03` & `A04` (Option File & Passo 01 — Setup):** `MIN_PES_OVERALL = 60` (`A08-02`) precisa descer para `1..99` (Premissa #10), e o Passo 03 precisa ler `overallRules` + `preAllocatedPlayers` do Passo 01 (`A08-04`) além de respeitar `isLoadingSnapshot`/`snapshotLoadError` (`A08-06`).
- **`A08 ↔ A05` & `A06` (Passo 02A/02B — Ligas & Copas):** `by_division` e `by_club` devem consumir `division.clubIds` (Premissa #12, `A08-07`); remover termo `"playoffs"` em `MatchBonusesSection` (Premissa #1, `A08-09`); `hasSemifinals` em `CupPrizesBlock` deve usar `knockoutSlots >= 4` em vez de `cup.totalSlots >= 4` (`A08-08`); `divisionMovementAdjustmentEnabled` deve cruzar `promotionSlots`/`relegationSlots` reais (`A08-10`); `totalSeasonRounds` no backend deve suportar `2..32` clubes pares e ímpares sem teto `38` (`A08-07`).
- **`A08 ↔ A07` (Passo 04B — Prazos & W.O.):** `MatchBonusesSection` precisa refletir a regra fechada em `MAT-WO-01` (`winBonus` sim, gol/clean sheet/lossPenalty não em W.O. unilateral, `A08-09`) e alinhar débitos compulsórios sob `negativeBalanceMode: "block"` (`A08-10`).
- **`A08 ↔ A10` (Passo 04E — Mercado):** sincronização bidirecional limpa de `loansEnabled` + `windowRegime === "closed"` (`A08-06`), e dependência do piso mínimo `% OVR` sobre `ovrReferenceValueTiers` (`A08-03`).
- **`A08 ↔ A11` (Passo 05, Passo 06 & `DeployFederationUseCase`):** tradução de chaves temporárias em `Season.financesConfig` para UUIDs reais, validação completa de `finances.rawConfig` no DTO/Deploy (`A08-01`), validação de piso financeiro para `opening_auction` no Passo 05/06/Deploy (`A08-04`), inclusão completa de `finances` no `manifestFingerprint` + correção do Dossiê (`A08-11`) e eliminação de `isEconomyFrozen: true` hardcoded se `unassignedClubBehavior: "normal"` for mantido (`A08-05`).
- **`A08 ↔ A12` (Onboarding & Trocas de Clube):** `ManageClubChangesUseCase` hardcoda `isEconomyFrozen: true` ao desvincular clube ignorando `unassignedClubBehavior` (`A08-05`).
- **`A08 ↔ A14` (Sala de Draft ao Vivo & `@repo/draft-core`):** unificação da tabela de referência OVR (`A08-03`), bloqueio de orçamento mínimo no Lobby/abertura de `opening_auction` (`A08-04`), e alinhamento de `reserveBalanceOnBid` / `negativeBalanceMode` no `DraftRoomOrchestratorService` (`A08-05`).
- **`A08 ↔ A15` & `A16` (Tesouraria Real `/finances` & Elenco `/squad`):** correção de `BillPayrollRoundUseCase` para `season_upfront` (1× por temporada), remoção da duplicação de `estimatePlayerReferenceValue` em `finance-policy.service.ts` e `pes6-squad.constants.ts`, correção de `totalSeasonRounds`, parse completo dos campos omitidos em `FederationFinancePolicy` e ajuste do `pes6-salary.policy.ts` para `1..99` (`A08-01`, `A08-02`, `A08-03`, `A08-05`, `A08-07`).

---

## 5. Dúvidas de Produto / Arquitetura Específicas da `A08`

> Nenhuma das perguntas abaixo repete as 15 premissas já fechadas na Seção 3 de `docs/ai/plano-micro-auditoria.md` nem as decisões já validadas em `A01`–`A07`.

1. **Fonte Única de Valor de Referência por OVR (`ovrReferenceValueTiers`) × Lance Inicial do Leilão de Abertura (`A08-03`, `A08-04`):**
   - **(a) Relação entre Valor de Referência (Mercado/Reembolso) e Lance Inicial (Leilão de Abertura):** hoje `finances-types.ts`/`finance-policy.service.ts`/`pes6-squad.constants.ts` usam `25M / 15M / 8M / 4M / 1.5M`, enquanto `@repo/draft-core` usa `14M / 10M / 6.5M / 3.5M / 2M / 1M`. Como prefere unificar?
     - **(1) [Recomendado]** A tabela `ovrReferenceValueTiers` do Passo 03 (na escala `1..99`) vira a **única fonte oficial de Valor de Referência por OVR** em toda a plataforma (mercado, vitrine, piso `% OVR` do Passo 04 e reembolso de dispensa), e o **Leilão de Abertura** calcula o lance inicial a partir dessa mesma tabela com um **fator explícito** (ex.: `50%` do Valor de Referência — configurável no Passo 05, evitando que um único craque `90+` custe `25M` já no lance inicial sobre um caixa de `100M` para 20 vagas); ou
     - **(2)** `ovrReferenceValueTiers` é usada **1:1 diretamente** como lance inicial do Leilão de Abertura (recalibrando os valores padrão da tabela para caber com folga em um caixa de `100M` para elencos de 18–22 atletas)?
   - **(b) Toggle `ovrReferenceValueEnabled`:** prefere manter a tabela **sempre ativa** (com valores padrão transparentes e botão *"Restaurar padrão"*, eliminando o paradoxo de o backend usar valores hardcoded enquanto a UI diz que está desligada) ou manter o toggle on/off (e quando desligado, mercado/leilão usam apenas lance mínimo fixo e reembolso exige `acquiredPrice > 0`)?
   - **(c) Validação do piso de `opening_auction` no Passo 03:** quando o Passo 05 já estiver em `opening_auction`, o orçamento abaixo do piso mínimo real deve ser **erro bloqueante** também no Passo 03 (além do Passo 05/06/Deploy/Lobby); quando o Passo 05 estiver em outro modo (`balanced_auto`/`snake`), confirmamos exibir apenas um **aviso/indicador informativo** do piso mínimo necessário caso o admin queira migrar no Lobby?

2. **Clube sem Técnico (`unassignedClubBehavior`: `frozen_economy` × `normal`) × `FED-MEM-07` (`A08-05`):**
   - Hoje o Passo 03 oferece `"Economia congelada"` e `"Normal"`, mas `FED-MEM-07` fixa que clube vago fica congelado e o backend hardcoda `isEconomyFrozen: true` (tornando `"Normal"` inoperante). Prefere:
     - **(1) [Recomendado]** Manter **ambas as opções** e atualizar `FED-MEM-07` + backend (`Deploy`, `ManageClubChanges`, `BillPayroll`, `PostAdminAdjustment`) para respeitar `unassignedClubBehavior` (em `"normal"`, clubes vagos nascem e permanecem com `isEconomyFrozen: false`, participando normalmente da economia); ou
     - **(2)** Remover a opção `"Normal"` do Passo 03 e manter `FED-MEM-07` sempre congelada para qualquer clube sem técnico?

3. **Virada de Temporada (`balanceCap`, `seasonInjection`, `divisionMovement`) & Débitos Compulsórios (`A08-05`, `A08-10`):**
   - **(a) Mecânica append-only de `balanceCap` (Teto de Saldo Acumulado):** confirmamos que `balanceCap` atua **exclusivamente na virada de temporada** (nunca bloqueando vendas/prêmios durante a temporada), seguindo a ordem `prêmios finais → acesso/rebaixamento → seasonInjection → corte de balanceCap`, e registrando o eventual corte do excedente como um lançamento append-only dedicado no ledger (ex.: nova categoria `balance_cap_adjustment`)?
   - **(b) Débitos compulsórios sob `negativeBalanceMode: "block"`:** assim como fechamos para `woFineAmount` (`A07`) e folha salarial, confirmamos que **todas as obrigações/penalidades automáticas** (`salary_payroll`, `relegationPenalty`, `lossPenalty`, `woFineAmount`, `salaryCapFineAmount`, `negativeBalanceRoundFineAmount`) debitam mesmo se o saldo ficar negativo (ou abaixo de `-negativeBalanceLimit`), enquanto `negativeBalanceMode` restringe exclusivamente **gastos voluntários** (lances de leilão, compras diretas, aceleração de treino)?

4. **Regras Avançadas de Salários, Leilão de Abertura, Reembolso & Valor Dinâmico (`A08-05`, `A08-12`):**
   - **(a) `salaryBillingCycle: "season_upfront"` (Parcela Única):** confirmamos travar a cobrança da folha integral a **no máximo 1× por temporada** (mantendo `fixedRoundRevenue` e `negativeBalanceRoundFine` cobráveis normalmente por rodada)? E em contratações/dispensas no meio da temporada sob `season_upfront`: o clube comprador paga **salário proporcional às rodadas restantes** do atleta recém-chegado, ou **não há recobrança salarial** até a próxima temporada?
   - **(b) `salaryCapExceedAction` (`block_signings` / `points_deduction`):**
     - `block_signings` vale apenas no **Mercado/Leilões pós-draft** (não bloqueando o fechamento do Draft inicial) ou também no **Leilão de Abertura**?
     - `points_deduction` desconta os pontos **a cada rodada fechada** em que o clube permanecer acima do teto, ou **uma única vez por temporada**?
   - **(c) `reserveBalanceOnBid` e `negativeBalanceMode` no Leilão de Abertura:** no `opening_auction`, confirmamos manter **escrow sempre obrigatório** e **proibir saldo negativo durante o draft** (exigindo `availableBalance >= 0` + reserva real das vagas restantes, deixando `reserveBalanceOnBid: false` e `negativeBalanceLimit` exclusivos para o mercado da temporada) — ou o Leilão de Abertura também deve honrar `negativeBalanceLimit`?
   - **(d) Base do `playerReleaseRefundMode: "percentage"`:** confirmamos a precedência **`acquiredPrice` (se `> 0`), senão Valor de Referência por OVR**?
   - **(e) `dynamicMarketValueEnabled` / `dynamicMarketVolatility` (Seção 7):** como hoje não há nenhuma implementação ou fórmula no backend/banco, prefere **manter a opção no Passo 03 já documentando o contrato para a Fase 6 (Mercado)** (oscilação de `±5% / ±12% / ±25%` sobre o valor de referência por OVR) ou **remover/ocultar do Passo 03 até a Fase 6** para não prometer um recurso sem motor?

5. **Escopo dos Prêmios Individuais & Acesso de `commissioner` sob `balanceVisibility: "club_and_admins"` (`A08-07`, `A08-13`):**
   - **(a) Escopo de Artilheiro, Melhor Goleiro e Fair Play:** em federações com múltiplas divisões e copas, os prêmios individuais configurados na Seção 5 são pagos **por competição** (1 vencedor em cada liga e cada copa), **por divisão** (apenas ligas, 1 por divisão) ou **1 único vencedor geral na temporada/federação**? *(Impacta diretamente `totalSeasonPrizesPool` na projeção do Passo 03 e o fechamento na Fase 5.)*
   - **(b) `commissioner` sob `balanceVisibility: "club_and_admins"`:** confirmamos manter o comportamento atual do backend — onde `owner`, `admin` e **`commissioner`** (somente leitura, conforme `FIN-AUT-01`) visualizam os saldos/extratos para fins de moderação — ajustando apenas o texto da UI para *"Só o clube e comissão administrativa (admins e comissários)"*, ou prefere restringir `commissioner` apenas ao próprio clube quando o saldo for privado?

---

## 6. Decisões Validadas

> **Validado pelo dono do produto em 2026-12-21.** Todas as diretrizes abaixo entram como especificação fechada para o `docs/ai/plano-conserto.md` e passam a orientar também as próximas micro-auditorias (`A09`–`A19`).

1. **Fonte Única de Valor de Referência por OVR (`ovrReferenceValueTiers`), Cenários Com/Sem Tabela OVR & Viabilidade de `opening_auction` (`A08-02`, `A08-03`, `A08-04`, `FIN-VAL-01`, `DRF-FIN-01`):**
   - **Toggle opcional `ovrReferenceValueEnabled` (default `false` — mercado livre):** mantido como controle opcional on/off na Seção 7 (com botão *"Restaurar padrão"* quando ativo). **Zero valores hardcoded ocultos no backend** (`estimatePlayerReferenceValue` hardcoded em `finance-policy.service.ts` e `pes6-squad.constants.ts`, e tabela `1M..14M` hardcoded em `packages/draft-core/src/draft-room-rules.ts` serão removidos).
   - **Cenário A — Tabela OVR ativa (`ovrReferenceValueEnabled: true`):** `ovrReferenceValueTiers` (cobrindo continuamente `1..99`, sem buracos nem sobreposição, com `referenceValue > 0`) é a **única fonte de Valor de Referência** em toda a plataforma (mercado, vitrine, piso `% OVR` do Passo 04 e reembolso de dispensa). No **Leilão de Abertura**, o admin escolhe no Passo 05 entre:
     - derivar o lance inicial da tabela OVR por um **fator percentual configurável (`10%..100%`, default `50%`, com valor efetivo `>= 1`)**, ou
     - operar por **piso fixo configurável (`>= 1`)** *(Retificado na `A14`: `>= 1` no `opening_auction`, preservando `FIN-LED-03` e `CHECK > 0`)*.
   - **Cenário B — Tabela OVR desativada (`ovrReferenceValueEnabled: false`):** nenhuma estimativa hardcoded existe; o **Mercado da temporada** opera exclusivamente por **piso fixo configurável (`>= 0`, inclusive `0` livre para vendas diretas e agentes livres)** e o **Leilão de Abertura** opera por **piso fixo `>= 1`** *(Retificado na `A14`)*; a vitrine exibe `acquiredPrice` ou estado livre sem valor estimado; todas as opções dependentes de `% do Valor OVR` (piso de mercado no Passo 04, fator percentual do Leilão de Abertura no Passo 05 e eventual cálculo atrelado a valor de mercado) ficam **ocultadas/desabilitadas** e passam automaticamente a operar por valor fixo.
   - **Validação individualizada de viabilidade de `opening_auction` (Passo 03, Passo 05, Passo 06, Deploy & Anti-bypass no Lobby):**
     - Regra verificada **clube a clube** (respeitando orçamentos desiguais por divisão ou clube): `orcamentoInicial >= minSquadSize * pisoMinimoLeilao` (e, havendo `overallRules` obrigatórias com tabela OVR ativa, contemplando também o piso real das cotas obrigatórias de OVR + posições restantes), listando exatamente quais clubes não conseguiriam fechar o elenco mínimo e o déficit exato.
     - Com Tabela OVR ativa + fator `%`: `pisoMinimoLeilao` deriva da menor faixa aplicável da tabela OVR × fator `%` (ou o maior entre esse valor e eventual piso fixo mínimo, se combinados).
     - Com Tabela OVR desativada (ou usando piso fixo): `pisoMinimoLeilao = pisoFixoLeilao` (`>= 1`, *retificado na `A14`*, exigindo `orcamentoInicial >= minSquadSize * pisoFixoLeilao`).
     - No **Passo 03**: **erro bloqueante** quando o Passo 05 já estiver em `opening_auction`; **aviso informativo** quando estiver em outro modo.
     - **Anti-bypass no Lobby / tela pré-leilão:** exatamente o mesmo validador roda no backend e na UI ao trocar para `opening_auction` ou tentar iniciar a sala, bloqueando o início em caso de inviabilidade e oferecendo controles diretos no Lobby para o admin resolver (ajustar orçamentos/aportes dos clubes, piso fixo, fator percentual ou tabela OVR) antes de iniciar.

2. **Clube sem Técnico (`unassignedClubBehavior` removido — `FED-MEM-07` sempre congelada) (`A08-05`):**
   - **Opção (2) confirmada:** remover a opção `"Normal"` (`unassignedClubBehavior`) do Passo 03. Clubes vagos permanecem **sempre com economia congelada** (`isEconomyFrozen = true` — sem salários, receitas, bônus, prêmios ou ajustes enquanto não houver técnico).
   - Assim que um técnico assumir o clube, `isEconomyFrozen` passa imediatamente para `false` e todas as cobranças e receitas passam a incidir normalmente.

3. **Virada de Temporada (`balanceCap`, `seasonInjection`, `divisionMovement`) & Débitos Compulsórios (`A08-05`, `A08-10`, `FIN-ROL-01`, `FIN-CAP-01`):**
   - **`balanceCap` opcional na virada de temporada:** o admin decide se ativa ou não; quando ativo, atua **exclusivamente na virada de temporada** (nunca travando vendas ou prêmios durante a temporada), seguindo a ordem determinística:
     `prêmios finais → acesso/rebaixamento (promotionBonus / relegationPenalty) → seasonInjection → corte de balanceCap`.
   - O eventual excedente cortado pelo `balanceCap` é gravado como **lançamento append-only dedicado** no ledger com a nova categoria **`balance_cap_adjustment`** (adicionada ao enum e ao `CHECK` SQL de `financial_ledger_entries.category`).
   - **Separação estrita entre débitos compulsórios e gastos voluntários:** todas as obrigações e penalidades automáticas (`salary_payroll`, `relegationPenalty`, `lossPenalty`, `woFineAmount`, `salaryCapFineAmount`, `negativeBalanceRoundFineAmount`) são **débitos compulsórios no ledger** (incidem mesmo sob `negativeBalanceMode: "block"` ou além de `-negativeBalanceLimit`). O controle `negativeBalanceMode` restringe **exclusivamente gastos voluntários** (lances de leilão e compras diretas; *aceleração de treino cortada do MVP na `A10`*).

4. **Folha por Rodada da Liga (`per_round`), Teto Salarial, Leilão de Abertura, Reembolso de Dispensa & Remoção de Valor Dinâmico (`A08-05`, `A08-12`, `FIN-SAL-01`, `FIN-CAP-01`, `FIN-VAL-01`, `DRF-FIN-01`):**
   - **Remoção de `season_upfront` — cobrança exclusivamente após cada rodada da liga/divisão (`per_round`):** padronizar a folha salarial para incidir **somente após cada rodada fechada da liga/divisão** (sem cobrança antecipada por temporada, sem calendário mensal real e sem incidência em rodadas de copa). Mantém `salary_payroll`, `fixedRoundRevenue` e `negativeBalanceRoundFine` sincronizados na mesma cadência de rodada, eliminando choque de caixa pós-leilão, cálculos proporcionais em transferências e casos de borda ao assumir clubes vagos.
   - **Enforcement completo de `salaryCapExceedAction` (`FIN-CAP-01`):**
     - `block_signings`: aplicado **rigorosamente em todos os locais** — tanto no **Leilão de Abertura** quanto no **Mercado/Leilões pós-draft** (zero brechas);
     - `fine`: multa automática na cobrança da rodada (débito compulsório);
     - `points_deduction`: aplicado **estritamente 1× por temporada** após o prazo de enquadramento / fechamento de janela (evitando punições repetidas por rodada enquanto a janela estiver fechada).
   - **Regras financeiras do Leilão de Abertura (`opening_auction`, 1 jogador por vez):**
     - **Escrow obrigatório** e **saldo mínimo `>= 0`** (sem dívida no draft — `reserveBalanceOnBid: false` e `negativeBalanceLimit` são exclusivos para o mercado durante a temporada);
     - **Reserva dinâmica de elenco mínimo:** `lanceMaximo = saldoDisponivel - Math.max(0, vagasRestantesParaMinimo - 1) * pisoMinimoLeilao` (com **`pisoMinimoLeilao >= 1`**, *retificado na `A14` Decisão #3* para preservar `FIN-LED-03` e `CHECK > 0`, mantendo `0` livre exclusivamente no Mercado da temporada; combinada com a reserva real das faixas `overallRules` aplicáveis, equivalendo a `saldoDisponivel` apenas quando o clube já atingiu `minSquadSize`), prevenindo deadlock e condições de corrida;
     - Quando salários estiverem ativos, exibir em tempo real na tela do leilão a **folha projetada por rodada** do elenco como apoio visual ao técnico (sem bloquear lances por folha futura, exceto se `salaryCapExceedAction === "block_signings"`).
   - **Reembolso ao dispensar jogador (`playerReleaseRefundMode: "percentage"`):** usa **`acquiredPrice`** quando `> 0`; quando `acquiredPrice === 0` (atletas vindos de sorteio/draft sem custo ou pré-alocados), usa o **Valor de Referência por OVR** se `ovrReferenceValueEnabled = true`, ou **`0`** se a tabela OVR estiver desativada (nunca usando valores hardcoded ocultos).
   - **Remoção temporária de Valor de Mercado Dinâmico:** remover/ocultar `dynamicMarketValueEnabled` e `dynamicMarketVolatility` do Passo 03 até a Fase 6 (Mercado), evitando controles sem implementação no backend.

5. **Prêmios Individuais por Competição (`FIN-PRZ-01`) & Visibilidade de `commissioner` sob `club_and_admins` (`A08-07`, `A08-13`, `FIN-AUT-01`):**
   - **Escopo por competição para Artilheiro, Melhor Goleiro e Fair Play:** reutilizar exatamente o mesmo padrão e componente de **Bônus por Partida** (`MatchBonusOverridesBlock`): **Padrão Global + Sobrescrita Opcional por Competição** com estados `HERDAR PADRÃO | PERSONALIZAR (com atalho COPIAR DO PADRÃO GLOBAL) | DESATIVAR`, nascendo com **Ligas em `HERDAR PADRÃO`** e **Copas em `DESATIVAR`** (evitando distorções em torneios curtos como Supercopa, mas liberando ativar/personalizar em qualquer copa). O cálculo de `totalSeasonPrizesPool` na projeção do Passo 03 passa a somar exatamente cada competição ativa.
   - **Privacidade estrita sob `balanceVisibility: "club_and_admins"`:** restringir **`commissioner` apenas ao próprio clube** (quando comandar clube), mantendo a leitura de saldos, extratos e logs financeiros de terceiros **exclusiva de `owner` e `admin`** (alinhado à separação de papéis consolidada na `A07`, corrigindo `canViewerSeeClubFinance` e `canViewerSeeFinanceAuditLog` no backend).
