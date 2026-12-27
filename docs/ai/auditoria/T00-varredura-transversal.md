# Varredura Transversal `T00` — Invariantes Compartilhados Entre Fatias (`T01`–`T06`)

- **Status:** `validado`
- **Trilha:** `T0` — Reconciliação Transversal Pós-`A01..A19` (Pré-`plano-conserto.md`)
- **Data da auditoria:** 2026-12-26
- **Regime:** 100% somente leitura de código (zero alterações em código de produção ou migrações)
- **Filtro anti-ruído aplicado:** 100% confrontado contra os 19 relatórios individuais (`A01`–`A19`) e deduplicado entre os 6 eixos (`T01`–`T06`). Constam aqui **exclusivamente achados NOVOS** ou **EXTENSÕES em arquivos/consumidores/rotas não mapeados** nas auditorias individuais.
- **Resumo de achados deduplicados:** **65 achados transversais** (**`18 CRÍTICA` · `30 ALTA` · `15 MÉDIA` · `2 BAIXA`**):
  - **Código (`T01`–`T05`):** **46 achados** (`11 CRÍTICA` · `23 ALTA` · `11 MÉDIA` · `1 BAIXA`)
  - **Coerência Documental (`T06`):** **19 achados** (`7 CRÍTICA` · `7 ALTA` · `4 MÉDIA` · `1 BAIXA`)

---

## 1. Estrutura da Varredura (Plano dos 6 Eixos)

| Eixo | Escopo Transversal Auditado (Produtor ↔ Consumidor) | Total | Severidade |
| :---: | :--- | :---: | :---: |
| **`T01`** | **Draft, Pré-Alocações, Elenco & OVR** (`A03 ↔ A04 ↔ A11 ↔ A14 ↔ A16`) | 11 | `3C · 5A · 3M · 0B` |
| **`T02`** | **Competições, Divisões, Copas, Qualificação & Calendário** (`A04 ↔ A05 ↔ A06 ↔ A07 ↔ A11 ↔ A17`) | 8 | `3C · 4A · 1M · 0B` |
| **`T03`** | **Finanças, Salários, Tabela OVR, Leilões, Mercado & Treinos** (`A03 ↔ A08 ↔ A10 ↔ A11 ↔ A14 ↔ A15 ↔ A16 ↔ A19`) | 9 | `0C · 4A · 4M · 1B` |
| **`T04`** | **Partidas, Súmula, Prazos, W.O., Disciplina, Prêmios & Rankings** (`A06 ↔ A07 ↔ A08 ↔ A09 ↔ A15 ↔ A17 ↔ A18`) | 9 | `2C · 5A · 2M · 0B` |
| **`T05`** | **Identidade, Multi-Tenant, RBAC, Mascaramento, Estados & Schemas `sessionStorage`/DTOs** (`A01 ↔ A02 ↔ A04 ↔ A11..A16`) | 9 | `3C · 5A · 1M · 0B` |
| **`T06`** | **Coerência Interna dos Documentos Vivos, 28 Premissas, ADRs & 19 Relatórios** (`Docs ↔ Docs`) | 19 | `7C · 7A · 4M · 1B` |
| **Total** | **6 Eixos Transversais (deduplicados)** | **65** | **`18C · 30A · 15M · 2B`** |

---

## 2. Eixo `T01` — Draft, Pré-Alocações, Elenco & OVR (`11` achados: `3C · 5A · 3M`)

### `T01-01` — `simulateBalancedDraft` é heurística gulosa sem solver 2D (`Posição × OVR`) e suas falhas bloqueiam até modos interativos e `post_deploy` no Passo 05/06
- **Severidade:** `CRÍTICA` | **Classificação:** `NOVO` | **Regra(s):** `DRF-VAL-01`, `DRF-VIA-02`, `fonte-unica-de-regras`
- **Lado A (Viabilidade exata 2D no Passo 01/05):** `apps/web/app/app/federations/new/setup/_components/draft-setup-validation.ts:598-690` e `apps/web/app/app/federations/new/draft/_components/draft-validation.ts:465-545` validam viabilidade conjunta exata via `checkInitialDraftSetupFeasibility` (Min-Cost Max-Flow).
- **Lado B (Heurística gulosa + bloqueio indiscriminado):**
  - `packages/draft-core/src/draft-engine.ts:570-696`: `simulateBalancedDraft` aloca `overallRules` gulosamente por score heurístico (`overlapAdjustment + scarcityBonus - ovrDistance * 0.6 + rng() * 2.5`) sem checar viabilidade restante no grafo `Posição × OVR`. Um setup 100% factível no solver pode gerar `hasHardRuleFailures: true` dependendo da seed (ex.: 2 clubes, `1 GK / 4 DEF / 4 MID / 2 FWD`, `90-99: 2` com `2 GK 95 + 2 MID 95` — guloso entrega `2 MID 95` ao Clube 1 e trava o Clube 2).
  - `apps/web/app/app/federations/new/draft/_components/draft-validation.ts:828-849`: `if (simulation?.hasHardRuleFailures)` emite erro bloqueante `DRAFT_AUDIT_FAIL_*` **sem restringir a `balanced_auto` nem a `pre_deploy`**, bloqueando `snake`, `position_snake`, `opening_auction` e `post_deploy` no Passo 05 e no Passo 06 (`draft-engine.test.ts:512-529` cristaliza esse bloqueio).
- **Correção esperada:** (1) Só bloquear por falha de `simulation` quando `draftMode === "balanced_auto" && executionTiming === "pre_deploy"`; (2) evoluir `simulateBalancedDraft` em `@repo/draft-core` para consultar o avaliador 2D (`createDraftFeasibilityEvaluator` / fallback determinístico com witness do solver) garantindo alocação válida sempre que o setup for factível.

### `T01-02` — `DeployFederationUseCase` inicializa `SquadGamePlan` 364B prematuramente em `post_deploy` para clubes com `>= 11` pré-alocações, congelando plano parcial após o draft ao vivo
- **Severidade:** `CRÍTICA` | **Classificação:** `NOVO` | **Regra(s):** `SQD-TAC-01`, `DRF-CFG-01`, `consistencia-e-concorrencia`
- **Lado A (`DeployFederationUseCase`):** `apps/api/src/modules/federation/application/use-cases/deploy-federation/deploy-federation.use-case.ts:936-955` inicializa `SquadGamePlan` 364B para qualquer clube com `assignedSourcePlayers.length >= 11` **sem checar `executionTiming === 'pre_deploy'`**.
- **Lado B (Conclusão do Draft ao Vivo):** `apps/api/src/modules/draft/application/services/draft-room-orchestrator.service.ts:3171-3217` → `apps/api/src/modules/squad/infrastructure/database/prisma/repositories/prisma-squad-game-plan.repository.ts:116-125` usa `createMany({ ..., skipDuplicates: true })`. Assim, ao terminar o draft ao vivo, o plano parcial criado no deploy **não é recalculado** com os atletas contratados no draft.
- **Correção esperada:** Em `DeployFederationUseCase:936`, só inicializar `SquadGamePlan` 364B quando `hasPreDeployAutoRoster === true`; em `post_deploy`, inicializar os planos táticos exclusivamente na finalização do draft (`completeDraftAndActivateSeasonInTx`) sobre o elenco completo.

### `T01-03` — `DraftStateAssemblerService.parseSeasonDraftSetup` omite piso mínimo `>= 11` em `positionCounts` e revalidação de `overallRules` pós-trim `<= 32`
- **Severidade:** `CRÍTICA` | **Classificação:** `EXTENSÃO DE A14-04` | **Regra(s):** `SQD-ELE-01`, `SQD-TAC-01`, `fonte-unica-de-regras`
- **Lado A (Deploy & Passo 01):** `deploy-federation.use-case.ts:378-386` e `draft-setup-validation.ts:306` exigem `11 <= totalPerClub <= 32`.
- **Lado B (Sala de Draft):** `apps/api/src/modules/draft/application/services/draft-state-assembler.service.ts:154-198` aceita `positionCounts` com soma mínima `6` (`1+2+2+1`), nunca valida `total >= 11` e nunca revalida `sum(overallRules.quantity) <= total` após trim `> 32`. Quando um clube termina com `6..10` atletas, `completeDraftAndActivateSeasonInTx` (`draft-room-orchestrator.service.ts:3179`) pula silenciosamente `SquadGamePlan` e ativa a temporada sem táticas (`draft-room-orchestrator.service.spec.ts:942-1052` cristaliza elencos de 6 atletas).
- **Correção esperada:** Impor `11 <= total <= 32`, `>= 1` por setor e `sum(overallRules.quantity) <= total` no parser/validator compartilhado e atualizar o fixture de teste em `draft-room-orchestrator.service.spec.ts`.

### `T01-04` — Quebra de invariância à ordem de entrada em `resolveClubOrder` (`draft-engine.ts:217`) + reconciliação divergente de `manualClubOrder` entre Passo 05 e Passo 06
- **Severidade:** `ALTA` | **Classificação:** `NOVO` | **Regra(s):** `DRF-CFG-01`, `CMP-DIV-01`, `fonte-unica-de-regras`
- **Lado A (`packages/draft-core/src/draft-engine.ts:127-129, 211-217`):** `computeDraftSnapshotFingerprint` ordena `clubIds` lexicograficamente, mas `resolveClubOrder` calcula `canonicalClubs` (`:211`) e logo abaixo passa **`uniqueClubs`** (`:217`: `getDivisionAssignments(uniqueClubs, divisions)`) contra o próprio comentário *"por ordem canônica"* — quebrando a invariância do fingerprint em `by_division`.
- **Lado B (Passo 05 vs Passo 06):** `use-draft-wizard.ts:327-339, 686-693` monta `selectedClubs` na **ordem do catálogo `.opt`**, enquanto `use-review-wizard.ts:1011-1018, 1152-1155` preserva `selectedClubIds` na **ordem de cliques do usuário** e reconcilia `manualClubOrder` contra ela — disparando falsos `cross-draw-lock-stale` e sorteando divisões diferentes entre Passo 05 e Passo 06.
- **Correção esperada:** Adotar a lista explícita `division.clubIds` (`CMP-DIV-01`, Premissa #12) em toda a cadeia e ordenar `canonicalClubs` deterministicamente onde não houver ordem explícita, unificando a hidratação de `step1Setup` entre Passos 05 e 06.

### `T01-05` — Inversão de divisões repetida em `draft-room-rules.ts` + `session.clubOrder` obsoleto após re-sorteio em `random_seed`
- **Severidade:** `ALTA` | **Classificação:** `EXTENSÃO DE A14-04` *(acoplado a `T02-04`)* | **Regra(s):** `DRF-CFG-01`, `CMP-DIV-01`, `consistencia-e-concorrencia`
- **Lado A (`packages/draft-core/src/draft-room-rules.ts:1890-1923, 2137, 3270` + `draft-state-assembler.service.ts:355-395`):** `buildDraftSetupContextFromState` passa `state.clubs` (já na ordem de turnos — `lower_first`, `random_seed` ou `manual`) para `simulateBalancedDraft`, invertendo/embaralhando `divisionLabel` via `getDivisionAssignments` também no core puro.
- **Lado B (`draft-room-orchestrator.service.ts:2601-2625` + `draft-session.entity.ts:378-392`):** no `rerollBalancedDraft`, `session.applyBalancedReroll` atualiza `seed`, `snapshotFingerprint` e `balancedPreview` **sem atualizar `this.props.clubOrder`**, deixando `roomState.clubs` com ordem obsoleta em `random_seed`.
- **Correção esperada:** Associar cada clube explicitamente ao seu `divisionId` real (sem fatiar por índice) e atualizar `this.props.clubOrder = params.preview.orderedClubIds` em `applyBalancedReroll`.

### `T01-06` — Quatro contagens/fontes divergentes de `preAllocatedPlayers`, duplicata silenciosa no Deploy e síntese falsa `'CF'/75` para atleta aposentado na Sala ao Vivo
- **Severidade:** `ALTA` | **Classificação:** `EXTENSÃO DE A04-04 & A14-16` | **Regra(s):** `DRF-QUO-01`, `fonte-unica-de-regras`, `A04` Decisão #2
- **Lado A (Passo 01 / 05 / 06 / API Bridge):**
  1. `draft-setup-validation.ts:515-545` lê `item.positions[0]` e `item.overall` do snapshot salvo (ignorando silenciosamente `positions: []` em `:520` e incluindo fora da pool), enquanto o solver (`:604-615`) e `draft-validation.ts:410-437` leem do catálogo ativo.
  2. `draft-context-bar.tsx:19-22` conta por `activeClubIds`; `review-types.ts:595` (Manifesto) e `review-dossier-accordion.tsx:266` contam o array bruto; `federations.api.ts:301-314` descarta silenciosamente órfãs, fora da pool e duplicatas (divergindo do Manifesto assinado!).
- **Lado B (Backend Deploy & Sala ao Vivo):**
  3. `deploy-federation.use-case.ts:555-567` retorna silenciosamente (`if (alreadyAssignedClub === sourceClubId) return;`) quando `(clubId, playerId)` vem duplicado, persistindo o array duplicado em `setupConfig.preAllocatedPlayers` (`:789-793`).
  4. `prisma-draft-federation-context.adapter.ts:190-197` filtra `isRetired: false` em `players`, mas não em `existingClubPlayers`; se ausente de `context.players`, `draft-state-assembler.service.ts:403-413, 819-824` sintetiza `positions: ['CF'], overall: 75` em `preAllocations`, quebrando `PRE_ALLOCATIONS: fail`.
- **Correção esperada:** Rejeitar duplicatas/órfãs/fora da pool em toda a cadeia (sem descarte silencioso), usar sempre os atributos do catálogo/banco atual e filtrar `isRetired: false` consistentemente em `existingClubPlayers`.

### `T01-07` — Cinco fórmulas/precisões/rótulos incompatíveis para `averageOvr` e `startingElevenAvgOvr` (`"Top 11"` vs `"XI Inicial"` vs `"OVR XI"`)
- **Severidade:** `ALTA` | **Classificação:** `EXTENSÃO DE A16-15` | **Regra(s):** `fonte-unica-de-regras`, `tempo-dinheiro-e-unidades`
- **Lado A (Passo 05 & Sala de Draft):** `draft-engine.ts:297-301, 366` (2 casas via `Math.round * 100 / 100`, Top 11 bruto sem GK/formação) e `draft-room-rules.ts:3542-3557` (2 casas via `toFixed(2)`). `draft-simulator-section.tsx:541-544` rotula como `"Top 11"`, enquanto `draft-balanced-live-panel.tsx:244-246` rotula o **mesmo valor** como `"XI Inicial:"`.
- **Lado B (Dashboard & `/squad`):** `prisma-club-player.repository.ts:89-90` (`toFixed(1)`), `get-club-squad.use-case.ts:306-328` (`1` casa sobre `overall` bruto dos 11 titulares do `SquadGamePlan`) e `squad-engine.ts:2006-2011, 2046-2051` + `squad-header.tsx:343-348` (**inteiro** `Math.round` sobre `effectiveOverall` penalizado).
- **Correção esperada:** Padronizar precisão e rótulos em toda a stack *(ver Dúvida `D5`)*.

### `T01-08` — IDs duplicados em `overallRules` não são bloqueados + `validateDraftConfig` roda solver 2D com pré-alocações/posições corrompidas
- **Severidade:** `ALTA` | **Classificação:** `NOVO` | **Regra(s):** `DRF-VAL-01`, `DRF-VIA-02`, `fonte-unica-de-regras`
- **Lado A:** `deploy-federation.use-case.ts:388-404` e `draft-setup-validation.ts` não validam unicidade de `rule.id`; em `draft-engine.ts:479`, `ruleMap.set(rule.id, rule.quantity)` sobrescreve silenciosamente a 1ª regra.
- **Lado B:** `draft-validation.ts:465-483` omite `DRAFT_INVALID_PLAYER_POSITION`, `DRAFT_PREALLOC_OUTSIDE_POOL`, `DRAFT_PREALLOC_INACTIVE_CLUB` e `DRAFT_PREALLOC_DUPLICATE_PLAYER` de `blockingMarginalCodes`, rodando o solver sobre dados mutilados e disparando falso erro cascateado `DRAFT_POSITION_OVERALL_JOINT_INFEASIBLE` (diferente de `draft-setup-validation.ts:588-598`).
- **Correção esperada:** Exigir `rule.id` único em toda a stack e alinhar `blockingMarginalCodes` no Passo 05 ao Passo 01.

### `T01-09` — Locais adicionais esquecidos de piso `70`, fallback `'CF'`/`70`, sigla inexistente `SWB` e desalinhamento de aliases PES 6
- **Severidade:** `MÉDIA` | **Classificação:** `EXTENSÃO DE A04-03, A04-15 & A14-04` | **Regra(s):** Premissa #10, `fonte-unica-de-regras`
- **Locais adicionais não mapeados:**
  1. `packages/draft-core/src/draft-room-rules.ts:948-960` (`deriveFeasibleCatalogDraftRules`): piso `70` em `bandTemplates` (gera `overallRules = []` para `.opt` com OVR `< 70`).
  2. `setup/_components/draft-setup-types.ts:210-231` (`INITIAL_OVERALL_RULES`: `70-79 / 80-84 / 85-89 / 90-99`) contradiz presets do modal `create-overall-distribution-rule-modal.tsx:83-119` (`60-74 / 75-79 / 80-89 / 90-99`) e `getRating()` (`apps/web/lib/utils.ts:108-113`).
  3. `create-player-allocation-modal/index.tsx:183`: fallback `editingAllocation.positions[0] ?? "CF"`.
  4. `prisma-draft-federation-context.adapter.ts:62-72`: `parseAttributes99` fabrica `70` silenciosamente para atributos corrompidos (vs `CORRUPTED_PLAYER_DATA` em `prisma-squad-game-plan.repository.ts`).
  5. `packages/draft-core/src/draft-types.ts:21-46` e `apps/web/lib/utils.ts:26-34, 115-144` contêm sigla inexistente **`SWB`** e não reconhecem aliases aceitos em `pes6-player.constants.ts:1-81` (`LM, RM, LW, RW, SMF, WG, ST, CBT, CWP, ASW`), fazendo `getPositionCategory` cair em `"FWD"`.
- **Correção esperada:** Unificar mapa de posições/aliases PES 6 em fonte única compartilhada, remover `SWB`, piso `70` e fallbacks silenciosos `'CF'`/`70`.

### `T01-10` — Contradições de parâmetros Passo 05 ↔ Sala ao Vivo (`DRAFT_OVR_BALANCE_ADVISORY` assimétrico, `allowPostDeployReroll: true` com `0` rerolls, `seedDraft` perdido)
- **Severidade:** `MÉDIA` | **Classificação:** `NOVO` | **Regra(s):** `DRF-CFG-01`, `estados-de-interface`
- **Evidências:**
  1. `draft-room-rules.ts:1549-1584` emite `DRAFT_OVR_BALANCE_ADVISORY` em `validateDraftPick` (nomeação), mas `validateOpeningAuctionBid` (`:1608-1888`) nunca o avalia nos lances.
  2. `draft-types.ts:17` (`MIN_POST_DEPLOY_REROLLS = 0`) + `draft-mode-section.tsx:222-233` permitem `allowPostDeployReroll: true` com `maxPostDeployRerolls: 0` sem erro, mas `DraftRoomOrchestratorService:2585-2593` bloqueia o 1º re-sorteio (`0 >= 0`).
  3. `draft-simulator-section.tsx:246-265`: editar a seed sem clicar `"Aplicar"` descarta a edição ao avançar para o Passo 06.
- **Correção esperada:** Exigir `maxPostDeployRerolls >= 1` quando `allowPostDeployReroll === true`, aplicar `DRAFT_OVR_BALANCE_ADVISORY` também nos lances e auto-aplicar/sinalizar `seedDraft` pendente.

### `T01-11` — Oito suítes de teste unitário (não mapeadas em A04/A11/A14/A16) cristalizando regras revogadas
- **Severidade:** `MÉDIA` | **Classificação:** `EXTENSÃO DE A04-14, A11-17, A14-18 & A16-17` | **Regra(s):** `politica-de-testes.md`, Premissas #10, #11, #13, #16, #19, #22, #27
- **Locais:** `draft-engine.test.ts:242-270, 311-359, 498-529, 567-582` (sobreposição OVR, elenco de 4, `skip_turn`, `auction_pool`, bloqueio `post_deploy`), `federations.api.test.ts:144-199` (descarte silencioso de pré-alocações), `review-validation.test.ts:365-425` (`active_season + club_draw` warning, `unlocked-draw`), `default-player-pool.test.ts:36-72` (6 clubes, piso `70`), `draft-core.spec.ts:306` (`10M` hardcoded), `draft-room-orchestrator.service.spec.ts:637-649, 707-717, 942-1052` (elencos de 6, `10M` hardcoded, `customSeed` livre), `pes6-salary.policy.spec.ts:46-55` + `pes6-squad.constants.spec.ts:7-17` (fallback `20k` OVR 55 e tabela `1.5M..25M`) e `deploy-federation.use-case.spec.ts:310-315` (`points_knockout` com 2 clubes).
- **Correção esperada:** Atualizar todas as 8 suítes junto com as ondas de correção no `plano-conserto.md`.

---

## 3. Eixo `T02` — Competições, Divisões, Copas, Qualificação & Calendário (`8` achados: `3C · 4A · 1M`)

### `T02-01` — `FinancePolicyService` + 3 use cases financeiros passam `Competition.format` (`'points' | 'points_knockout'`) em vez de `matchFormat` (`'single' | 'round_trip'`), truncam rodadas em `38` e erram ligas ímpares/2 clubes
- **Severidade:** `CRÍTICA` | **Classificação:** `NOVO` | **Regra(s):** `FIN-SAL-01`, `FIN-LED-01`, `CMP-FMT-01`, Premissa #2
- **Lado A (Produtor):** `competition.entity.ts:100-115` só permite `'points' | 'points_knockout'` em `Competition.format` de ligas (`matchFormat: 'single' | 'round_trip'` vive apenas em `CompetitionStage.config`, `competition-stage-compiler.ts:64-65`, omitido em `competition-summary.dto.ts:8-24`). `competition-validation.ts:138-146` gera `1..62` rodadas considerando times ímpares (`effectiveTeams = odd ? N + 1 : N`).
- **Lado B (Consumidores em Produção):** `finance-policy.service.ts:461-468` testa `input.targetDivision?.format === 'single'` (código 100% morto!) e calcula `Math.min(38, Math.max(2, (clubsInDivision - 1) * multiplier))`, alimentado por `bill-payroll-round.use-case.ts:261-266, 513-520, 565-579`, `get-federation-finances-overview.use-case.ts:212-221` e `get-club-finance-ledger.use-case.ts:192-197`.
- **Impacto prático:** Em `season_upfront` (antes da remoção pela Premissa #16) e nas projeções de `/finances`: turno único calcula 2× rodadas, ligas de 21..32 clubes truncam em 38 rodadas (até -39%), ligas ímpares perdem 1 rodada/turno e liga de 2 clubes turno único força 2 rodadas.
- **Correção esperada:** Expor `matchFormat` e `totalRounds` calculado por função pura única (`calculateTotalRounds`) em `CompetitionSummaryDto` / `CompetitionStage`, removendo o truncamento `38` e `Math.max(2, ...)`.

### `T02-02` — `FinancePolicyService` + 3 use cases financeiros sofrem 100% de cache miss em `positionPrizesByDivision` e `cupPrizesByCup` (UUID vs `tempId`), clonando prêmios da Série A nas divisões inferiores e resetando todas as copas
- **Severidade:** `CRÍTICA` | **Classificação:** `EXTENSÃO DE A11-05` | **Regra(s):** `FIN-PRZ-01`, `CMP-SER-01`, `fonte-unica-de-regras`
- **Lado A:** `deploy-federation.use-case.ts:800` grava `financesConfig` com chaves temporárias do Wizard (`"league-serie-a"`, `"cup-nacional"`).
- **Lado B:** `finance-policy.service.ts:482-537` (chamado por `get-federation-finances-overview`, `get-club-finance-ledger` e `bill-payroll-round`) consulta `rawPositionPrizesByDiv[uuid]` e `rawCupPrizesByCup[uuid]` sem traduzir nem usar `sourceClientId`: em 100% das federações reais, Série B–E herdam a tabela da Série A (`Object.values(...)[0]`) e todas as copas (inclusive com `enabled: false`) revertem ao fallback hardcoded ativo!
- **Correção esperada:** Traduzir todas as chaves temporárias para UUIDs reais no `DeployFederationUseCase` (`A08`/`A11`) e suportar lookup seguro sem fallback silencioso para a 1ª divisão/prêmio ativo em `FinancePolicyService`.

### `T02-03` — `/matches` (`matches-engine.ts`) omite 100% das partidas da Fase 1 (Grupos e Fase de Liga) de copas e contradiz `/standings` (`standings-engine.ts`) na contagem de rodadas ímpares (`10` vs `8`) e turno único
- **Severidade:** `CRÍTICA` | **Classificação:** `NOVO` | **Regra(s):** `CMP-FMT-01`, `CMP-STG-01`, `fonte-unica-de-regras`
- **Lado A (`/standings`):** `cup-engine.ts:1447-1660` gera e exibe toda a Stage 1 (`cupView.groups` e `cupView.leaguePhaseRows`); `standings-engine.ts:1022` calcula `totalRounds = (totalClubs - 1) * 2` (`8` rodadas para 5 clubes).
- **Lado B (`/matches`):** `matches-engine.ts:1449-1590` itera exclusivamente `cupView.rounds` (mata-mata), ignorando 100% de `groups` e `leaguePhaseRows`; e `matches-engine.ts:624-662` gera `10` rodadas para 5 clubes (com bye), mas sempre retorna ida e volta ignorando `format === "single"`.
- **Correção esperada:** Unificar a geração de tabela/partidas por stage (`LEAGUE`, `GROUP_STAGE`, `KNOCKOUT`) na Fase 5 e usar função pura única de `totalRounds` em toda a stack.

### `T02-04` — 4º algoritmo divergente `clube → divisão` em `DraftStateAssemblerService` + inflação `2,5×` no Passo 03 (`by_division`/`by_club`) + fallback silencioso `100M` no `DeployFederationUseCase`
- **Severidade:** `ALTA` | **Classificação:** `EXTENSÃO DE A05-03 / A11-05` | **Regra(s):** `CMP-DIV-01`, `FED-CLB-01`, `DRF-CFG-01`, Premissa #12
- **Evidências:**
  1. `draft-state-assembler.service.ts:357-428` descarta `club.divisionId`/`divisionLevel` carregados de `SeasonClub` e delega a `getDivisionAssignments` (re-fatiamento por índice).
  2. `finances-validation.ts:435-460, 782-805, 868-873`: em `by_division`, `computeBudgetMetrics` soma `division.clubsCount` (`40`) enquanto outros modos usam `clubs.length` (`16`), inflando `totalInjected` em `2,5×`; em `by_club`, valida todo clube contra `maxRequiredRounds` da divisão mais longa.
  3. `use-draft-wizard.ts:703, 738-756` + `draft-order-balance-section.tsx:353`: com 16 clubes e `20+20`, coloca todos na Série A e `0` na Série B, anulando `lower_first`.
  4. `deploy-federation.use-case.ts:240-278`: se faltar chave em `divisionBudgets`, `clubBudgets` ou `singleBudget`, injeta silenciosamente `100_000_000n` em vez de lançar `InvalidDeployManifestError`.
- **Correção esperada:** Consumir `division.clubIds` (Premissa #12) em todos os passos e no backend, e lançar erro explícito em `resolveInitialClubBudget` se faltar orçamento configurado para o `budgetMode` ativo.

### `T02-05` — Projeção do Passo 03 conta folgas (`bye`) em ligas ímpares como partidas jogadas (+50%), mistura média simples com ponderada em `projectedEndBalance` e conflita nos tetos de rodadas (`38 / 60 / 62 / 100`)
- **Severidade:** `ALTA` | **Classificação:** `NOVO` | **Regra(s):** `fonte-unica-de-regras`, `CMP-FMT-01`, `FIN-SAL-01`
- **Lado A:** Em ligas ímpares (`N`), cada clube disputa `(N - 1)` ou `2(N - 1)` jogos — não `roundsCount` (`N` ou `2N`). Teto real de rodadas de liga (`32` clubes ida e volta) = **`62`**.
- **Lado B:**
  - `finances-validation.ts:849` multiplica bônus por `division.roundsCount` (inflando em +50% com 3 clubes e +25% com 5 clubes); `:689-703, 864` usa média não ponderada para salários/receita fixa enquanto `:841-853` usa média ponderada por `clubsCount` para bônus, misturando populações em `projectedEndBalance` (`:880-883`), além de ignorar jogos de Copas e Stage 2 de `points_knockout`.
  - **4 tetos de rodadas conflitantes:** `62` (Passo 02 / Passo 04 Mercado) vs **`60`** (`yellowCardResetRounds` em `discipline-section.tsx:269` e `operations-validation.ts:386`) vs **`38`** (`finance-policy.service.ts:465`) vs **`100`** (`finance.enum.ts:137`).
- **Correção esperada:** Separar `roundsCount` de `matchesPerClub` na projeção, usar ponderação coerente, elevar `yellowCardResetRounds` para `max={62}` (ou constante única `MAX_LEAGUE_ROUNDS = 62`) e remover o teto `38`.

### `T02-06` — Bug `hasSemifinals = totalSlots >= 4` replicado em 4 locais adicionais não mapeados (`finances-validation`, `use-finances-wizard`, `review-types` e Backend `FinancePolicyService`)
- **Severidade:** `ALTA` | **Classificação:** `EXTENSÃO DE A06-12` | **Regra(s):** `CMP-FMT-01`, `FIN-PRZ-01`, `fonte-unica-de-regras`
- **Locais adicionais:** `finances-validation.ts:346-354, 658-664` (infla `totalSeasonPrizesPool`), `use-finances-wizard.ts:78-95` e `review-types.ts:335-355` (descartam `groupsCount`, `advancePerGroup`, `leagueStageQualifiers`, `qualificationRules`) e `finance-policy.service.ts:329-339` (`semifinalistAmount: totalSlots >= 4 ? ...`).
- **Correção esperada:** Derivar `hasSemifinals` exclusivamente da quantidade efetiva de clubes na Stage `KNOCKOUT` (`>= 4`) por função pura compartilhada.

### `T02-07` — `roundsCount: null` em todas as Copas libera `transferWindows` em Copas `knockout` (com zero erro/aviso), cega `yellowCardResetRounds` e `reconcileTransferWindows` reescreve silenciosamente competições excluídas
- **Severidade:** `ALTA` | **Classificação:** `NOVO + EXTENSÃO DE A06-12 / A07-09 / A09-13` | **Regra(s):** `CMP-CAL-02`, `MKT-TRF-02`, `MAT-DIS-01`, `estados-de-interface`
- **Evidências:**
  1. `use-operations-wizard.ts:231, 681` e `review-types.ts:378, 415` fixam `roundsCount: null` para todas as copas.
  2. `transfer-windows-section.tsx:189-214` lista inclusive copas `knockout` no modo `"Rodada"` (`max={62}`); como `roundsCount === null`, `operations-validation.ts:563-605, 974-1010` aceita `"Supercopa — Rodada 62"` sem erro nem aviso, além de não validar ordenação quando abertura/fechamento apontam para competições distintas e cegar `yellowCardResetRounds` (`:109-117, 931-948`) sob `per_competition` para copas com fase de grupos/liga.
  3. `use-operations-wizard.ts:271-291` (`reconcileTransferWindows`) e `use-review-wizard.ts:643-665` (`reconcileOperationsConfig`) substituem silenciosamente uma competição excluída do Passo 02 por `competitions[0]` mantendo os números de rodada antigos.
- **Correção esperada:** Calcular `roundsCount` real para a Stage 1 de `groups_knockout`/`league_knockout`, filtrar `knockout` direto fora do seletor `"Rodada"`, sinalizar referência órfã como erro explícito em vez de redirecionar silenciosamente.

### `T02-08` — Tetos incompatíveis de posições (`32 / 64 / 99 / sem @Max`), `formatLabel` hardcoded no Deploy e `leagues` iterado sem ordenação por `divisionLevel`
- **Severidade:** `MÉDIA` | **Classificação:** `EXTENSÃO DE A05-13 / A11-08 / A11-09` | **Regra(s):** `CMP-DIV-01`, `FIN-PRZ-01`, `fonte-unica-de-regras`
- **Evidências:**
  1. `season-prizes-section.tsx:118, 144` faz clamp em `99`; `finance-policy.service.ts:496-497` faz clamp em `64` sem validar `positionFrom <= positionTo <= clubsInDivision`; `deploy-federation-request.dto.ts:258, 369` omite `@Max`.
  2. `deploy-federation.use-case.ts:707-710` hardcoda `formatLabel = 'Master Liga'` (ou `Master Liga (N Div.)`), omitindo `points_knockout` e Copas.
  3. `review-dossier-accordion.tsx:354`, `review-types.ts:355`, `competitions-summary-sidebar.tsx:136` e `use-finances-wizard.ts` iteram `leagues` sem `.sort((a, b) => a.divisionLevel - b.divisionLevel)` (ao contrário de `competition-validation.ts:1214` e `deploy-federation.use-case.ts:508`).
- **Correção esperada:** Padronizar tetos (`2..32` ligas, `2..140` copas), derivar `formatLabel` das competições reais e ordenar sempre por `divisionLevel ASC`.

---

## 4. Eixo `T03` — Finanças, Salários, Tabela OVR, Leilões, Mercado & Treinos (`9` achados: `0C · 4A · 4M · 1B`)

### `T03-01` — Contradição ativa de folha salarial entre `/squad` e `/finances` (`loanSalaryPayer`, fallback por `ovrSalaryTiers` e `salariesEnabled`)
- **Severidade:** `ALTA` | **Classificação:** `NOVO` | **Regra(s):** `FIN-SAL-01`, `MKT-LOA-01`, `fonte-unica-de-regras`
- **Lado A (`/squad`):** `get-club-squad.use-case.ts:135-136, 300-305`, `squad-serialization.dto.ts:199` e `squad-engine.ts:2064` somam diretamente `player.salary` sem checar `loanSalaryPayer`, sem fallback `ovrSalaryTiers` quando `salary === 0n` e retornando `totalPayrollPerRound > 0` no JSON mesmo quando `salariesEnabled === false`.
- **Lado B (`/finances` e `BillPayrollRoundUseCase`):** `finance-policy.service.ts:840-849` aplica `loanSalaryPayer === 'origin_club'`, fallback `resolved.salaryPerRound` e zera quando `!policy.salariesEnabled`.
- **Correção esperada:** Reutilizar a mesma função de domínio de cálculo de folha (`FIN-SAL-01`) em `GetClubSquadUseCase` e `FinancePolicyService`.

### `T03-02` — Salário congelado em `club_players.salary` contradiz `tierLabel` dinâmico em `/finances` quando o OVR muda (treino/envelhecimento)
- **Severidade:** `ALTA` | **Classificação:** `NOVO` | **Regra(s):** `FIN-SAL-01`, `TRN-EVO-01`, `TRN-AGE-01`, `fonte-unica-de-regras`
- **Lado A (`finance-policy.service.ts:840-848, 881`):** cobra `player.salary` congelado no vínculo (`player.salary > 0n ? player.salary : resolved.salaryPerRound`), mas retorna `tierLabel: resolved.tierLabel` calculado sobre `player.overall` **atual**.
- **Lado B (`finances-payroll-view.tsx:371-394`):** agrupa a folha pelo OVR atual exibindo na mesma linha o `tierLabel` da nova faixa junto com o salário monetário da faixa antiga.
- **Correção esperada:** Definir comportamento canônico de reajuste durante a temporada vs virada de temporada *(ver Dúvida `D1`)* e exibir faixa/valor coerentes em `/finances`.

### `T03-03` — `MonetaryInput` publicado em `@repo/ui` hardcoda `<Euro />` e divide por `100` (float com 2 decimais), violando `FIN-LED-03` e `FIN-MOE-01`
- **Severidade:** `ALTA` | **Classificação:** `NOVO` | **Regra(s):** `FIN-LED-03`, `FIN-MOE-01`, `tempo-dinheiro-e-unidades.md`
- **Lado A:** `packages/ui/src/components/ui/monetary-input.tsx:4, 16-20, 48, 60` renderiza `<Euro />` fixo e envia `Number(digits) / 100` (ponto flutuante rejeitado por `Money` no backend).
- **Lado B:** `apps/web/app/app/federations/new/_shared/currency-amount-input.tsx:8-12, 83-106` já implementa o padrão correto (estritamente inteiro + `currencySymbol` dinâmico).
- **Correção esperada:** Substituir `MonetaryInput` em `@repo/ui` pela implementação inteira com `currencySymbol` dinâmico (ou remover o componente morto antes da Fase 6).

### `T03-04` — Três conversores `BigInt → Number` divergentes no backend (`422 MONETARY_RANGE_OVERFLOW` vs `422 MONETARY_OVERFLOW` vs `500 RangeError` em 5 use cases)
- **Severidade:** `ALTA` | **Classificação:** `NOVO` | **Regra(s):** `FIN-LED-03`, `contratos-de-api.md`, `observabilidade-e-erros.md`
- **Evidências:** `money.vo.ts:146-167` lança `DomainError('MONETARY_RANGE_OVERFLOW')`; `pes6-squad.constants.ts:38-46` lança `DomainError('MONETARY_OVERFLOW')`; e 5 arquivos de `modules/federation` (`list-user-federations:69-76`, `get-federation-onboarding:189-196`, `list-federation-invites:75-82`, `preview-federation-invite:84-91`, `redeem-federation-invite:65-72`) duplicam `toSafeMonetaryNumber` lançando `RangeError` não mapeado (`500 Internal Server Error`).
- **Correção esperada:** Consolidar um único helper compartilhado lançando `DomainError('MONETARY_RANGE_OVERFLOW')` (`422`) em todo o backend.

### `T03-05` — Arredondamento divergente em Taxa de Mercado e Reembolso de Dispensa (`Math.trunc` em float no Simulador `/finances` vs `Money.applyBasisPoints('half_up')` em `bigint` no backend)
- **Severidade:** `MÉDIA` | **Classificação:** `NOVO` | **Regra(s):** `FIN-LED-03`, `tempo-dinheiro-e-unidades.md`
- **Lado A (`finance-engine.ts:821-827, 858-862`):** usa `Math.trunc((val * pct) / 100)` (`floor` em float).
- **Lado B (`money.vo.ts:83-112`):** usa `Money.applyBasisPoints(bps, 'half_up')` em `bigint`.
- **Correção esperada:** Espelhar exatamente a fórmula inteira `half_up` (`BigInt`) no Simulador de `/finances`.

### `T03-06` — Quatro formatadores monetários divergentes (`formatDraftCurrency` sem `B` + bug `1000k`) + logs de auditoria backend com inteiros crus
- **Severidade:** `MÉDIA` | **Classificação:** `EXTENSÃO DE A08-14 / A16-14` | **Regra(s):** `FIN-MOE-01`, `tempo-dinheiro-e-unidades.md`
- **Locais adicionais:** `packages/draft-core/src/draft-room-rules.ts:476-491` (não trata bilhões `1_500_000_000 → "€ 1500M"`, usa `k` minúsculo, gera `"€ 1000k"` em `999_600`), `draft-room-orchestrator.service.ts:1689, 1955, 2258` (`€ 10500000`) e `escrow-and-transfer.use-case.ts:345` (`(10500000)` sem símbolo).
- **Correção esperada:** Unificar um único formatador compacto/exato compartilhado para toda a UI e resumos legíveis.

### `T03-07` — `DraftFederationContextPort` omite `Season.operationsConfig`; `DraftStateAssemblerService` e `draft-room-rules.ts` hardcodam `marketWindowRegime` opostos
- **Severidade:** `MÉDIA` | **Classificação:** `NOVO` | **Regra(s):** `MKT-TRF-02`, `DRF-CFG-01`, `fonte-unica-de-regras`
- **Lado A:** `draft-federation-context.port.ts:57-68` omite `operationsConfig`; `draft-state-assembler.service.ts:429` hardcoda `marketWindowRegime: 'always_open'`.
- **Lado B:** `draft-room-rules.ts:1921` hardcoda `marketWindowRegime: "fixed_windows"`, enquanto Passos 05/06 propagam o valor real.
- **Correção esperada:** Carregar `operationsConfig` em `DraftFederationContextPort` e propagar o `windowRegime` real.

### `T03-08` — Card *"Regulamento Econômico Ativo"* de `/finances` omite 6 regras ativas do DTO + divergência de `defaultSalaryCap` e `salaryCapPointsDeduction` em `FinancePolicyService`
- **Severidade:** `MÉDIA` | **Classificação:** `EXTENSÃO DE A15-05 / A08-05` | **Regra(s):** `FIN-CAP-01`, `FIN-ROL-01`
- **Evidências:** `finances-league-view.tsx:365-432` omite `balanceCap`, `fixedRoundRevenue*`, `negativeBalanceRoundFine*`, `loanSalaryPayer`, `salaryCapFineAmount` e `salaryCapPointsDeduction`; `finance-policy.service.ts:561-566, 712-718` ainda usa fallback escalonado por divisão (`2.85M/2.15M/1.65M` vs global único validado na `A15`) e permite `salaryCapPointsDeduction = 0` (Wizard exige `>= 1`).
- **Correção esperada:** Exibir todas as regras ativas no card da aba Liga e alinhar `FinancePolicyService` ao teto global opcional (`null` por default) com `salaryCapPointsDeduction >= 1`.

### `T03-09` — Dois chamadores UI diretos de `computeOpeningBidByOvr` em `/draft` fora da lista de `A08-03` / `A14-01`
- **Severidade:** `BAIXA` | **Classificação:** `EXTENSÃO DE A08-03 / A14-01` | **Regra(s):** `FIN-VAL-01`, `DRF-FIN-01`
- **Locais:** `apps/web/app/app/federations/[federationId]/draft/_components/draft-pool-panel.tsx:15, 255-261` e `draft-pick-confirm-dialog.tsx:27, 61-66`.
- **Correção esperada:** Atualizar ambos ao refatorar a assinatura de `computeOpeningBidByOvr` sob `FIN-VAL-01`.

---

## 5. Eixo `T04` — Partidas, Súmula, Prazos, W.O., Disciplina, Prêmios & Rankings (`9` achados: `2C · 5A · 2M`)

### `T04-01` — Prêmios individuais incompatíveis com `resultDetailLevel` passam como `warning` no Passo 04/06 (liberando deploy impossível) e contaminam projeção do Passo 03
- **Severidade:** `CRÍTICA` | **Classificação:** `NOVO` | **Regra(s):** `FIN-PRZ-01`, `MAT-RPT-01`, `fonte-unica-de-regras`
- **Lado A (Passo 04 & 06):** `operations-validation.ts:137-140, 836-867` emite apenas `warning` para `ignored-topscorer-prize` e `ignored-fairplay-prize` (enquanto bloqueia `discipline-requires-full-detail` como `error`); `review-validation.ts:446-460, 495-646, 766` não faz checagem cruzada Passo 03 × Passo 04 e mantém `canDeploy = true`.
- **Lado B (Passo 03):** `use-finances-wizard.ts:1104-1126` não lê `resultDetailLevel`; `finances-validation.ts:868-895, 1412-1425` soma prêmios inapuráveis em `totalSeasonPrizesPool`, `projectedEndBalance` e `prizes-high-vs-budget`.
- **Correção esperada:** Elevar incompatibilidade de prêmios individuais × `resultDetailLevel` para erro bloqueante e propagar `resultDetailLevel` ao Passo 03 *(ver Dúvida `D2`)*.

### `T04-02` — `matchBonusAppliesTo`, `matchBonusOverridesByCompetition` (com chaves órfãs), `lossPenaltyEnabled` (omitido em `activeBonusCount/4`), `divisionMovementAdjustment` e `woFineAmount` desconectados ponta a ponta
- **Severidade:** `CRÍTICA` | **Classificação:** `NOVO` *(absorve também omissões detectadas no cruzamento com `T02`)* | **Regra(s):** `FIN-LED-01`, `MAT-WO-01`, `fonte-unica-de-regras`
- **Evidências:**
  1. **Backend Finance & Simulador `/finances`:** `finance-policy.service.ts:741-785` e `finance-engine.ts:716-733` ignoram 100% `matchBonusAppliesTo`, `matchBonusOverridesByCompetition` e `woFineEnabled`/`woFineAmount`, aplicando bônus globais sobre todas as rodadas da liga mesmo com `matchBonusAppliesTo.leagues === false` ou override `disabled`/`custom`.
  2. **Chaves órfãs não podadas:** `use-finances-wizard.ts:457-482` e `use-review-wizard.ts:603-641` podam os outros 4 dicionários, mas preservam chaves deletadas em `matchBonusOverridesByCompetition` até o banco; além disso `finances-validation.ts:1024-1043` valida `divisionMovementAdjustmentEnabled` sem ler `promotionSlots`/`relegationSlots` reais do Passo 02.
  3. **Dossiê & Manifesto do Passo 06:** `review-dossier-accordion.tsx:184-191, 513-516` calcula `activeBonusCount/4` omitindo `lossPenaltyEnabled` (5ª regra), `matchBonusAppliesTo`, overrides e prêmios individuais; `review-types.ts:606-618` omite-os do `manifestFingerprint`.
  4. **Categoria no ledger para `woFineAmount`:** `finance.enum.ts:4-66` tem `fine` (`taxes_fines`) e `match_penalty` (`matches`) sem vínculo explícito para `woFineAmount` *(ver Dúvida `D6c`)*.
- **Correção esperada:** Propagar/validar/podar todas essas chaves no Passo 03/06, traduzir IDs de `matchBonusOverridesByCompetition` no Deploy, conectar `FinancePolicyService` + `finance-engine` e travar a categoria oficial de `woFineAmount`.

### `T04-03` — `pointsWin/Draw/Loss` e `tiebreakers` sem validação em 3 camadas + `"goals_pro"` fora do inglês + `compileLeagueStages` omite `tiebreak`/`seedingMode` + default invertido em `compileCupStages`
- **Severidade:** `ALTA` | **Classificação:** `NOVO` | **Regra(s):** `CMP-PTS-01`, `CMP-FMT-01`, `AGENTS.md`
- **Evidências:**
  1. `competition-validation.ts`, `use-review-wizard.ts:169-171, 209-211` e `deploy-federation-request.dto.ts:285-296, 396-406, 426-429` não validam `0..10`, `pointsWin > pointsDraw >= pointsLoss` nem enum/não-vazio de `tiebreakers`.
  2. `competitions/_components/types.ts:124-127` usa o identificador portunhol **`"goals_pro"`** em vez de `"goals_for"`.
  3. `competition-stage-compiler.ts:96-123` omite `tiebreak` e `seedingMode` na Stage 2 de ligas `points_knockout`; e `:242` (`league_knockout`) usa fallback `'single'` contradizendo `groupStageMatchFormat: "round_trip"` em `types.ts:352`.
- **Correção esperada:** Renomear `"goals_pro"` → `"goals_for"`, validar `CMP-PTS-01` nas 3 camadas, completar Stage 2 em `compileLeagueStages` e alinhar o default de `groupStageMatchFormat`.

### `T04-04` — W.O. (`MAT-WO-01`) contamina Luva de Ouro / Melhor Goleiro em `standings-engine`
- **Severidade:** `ALTA` | **Classificação:** `NOVO` | **Regra(s):** `MAT-WO-01`, `FIN-PRZ-01`, `fonte-unica-de-regras`
- **Lado A (`/matches` e Passo 04B):** `deadlines-wo-section.tsx:357-363` e `matches-engine.ts:2356-2371` definem que W.O. nunca gera gols individuais nem clean sheet (placar administrativo `N×0` sem eventos).
- **Lado B (`/standings`):** `standings-engine.ts:1441-1474` calcula `matchesPlayed = row.played`, `goalsConceded = row.goalsAgainst`, `cleanSheets` e `goalsConcededPerMatch` diretamente da tabela agregada — creditando Clean Sheet gratuito ao vencedor do W.O. e `+3` gols sofridos ao goleiro do derrotado.
- **Correção esperada:** Excluir partidas com `outcomeKind IN ('wo_home', 'wo_away', 'wo_double', 'not_played')` na apuração da Luva de Ouro / Melhor Goleiro *(ver Dúvida `D4`)*.

### `T04-05` — Quatro contradições diretas `/matches` ↔ `/standings` (marcadores/prorrogação de Copa, perda de `away_goals`, desempate da liga geral por `averageOvr` e atletas/suspensões divergentes)
- **Severidade:** `ALTA` | **Classificação:** `NOVO + EXTENSÃO DE A17-04` | **Regra(s):** `CMP-PTS-01`, `MAT-DIS-01`, `fonte-unica-de-regras`
- **Evidências:**
  1. `matches-engine.ts:727, 1495-1536` descarta `leg.scorersHome`/`leg.scorersAway` (e gols de prorrogação `108'`) de `cup-engine.ts:819-946`, sorteando novos autores com `minute ∈ [5..89]` mesmo em `extra_time`.
  2. `matches-engine.ts:36-43, 1532-1536` omite `"away_goals"` de `MatchOutcomeKind`, convertendo vitórias por gol fora de `cup-engine.ts:878-888` para `"normal"`.
  3. `standings-engine.ts:828-846` ordena a tabela geral de liga por `position → points → wins → averageOvr → name` (**usando `averageOvr` como 3º desempate** e ignorando Saldo/Gols Pró e `tiebreakers` configurados!), enquanto `cup-engine.ts:1767-1775` ordena por `points → goalsFor → name` pulando `wins` e `goalDifference`.
  4. `matches-engine.ts:352, 428, 466, 582-595` duplica `Cannavaro` em `rma` e `juv`, põe `Rosický` em `ars` (vs `bvb` em `standings-engine.ts:1174`) e gera suspensões/pendurados contraditórios.
- **Correção esperada:** Na Fase 5, substituir ambos os mocks por uma fonte única real (`matches` + `stage_standings` + `match_events` + `player_suspensions`) aplicando exatamente `competition.tiebreakers`.

### `T04-06` — Contradição visual de `own_goal` dentro do próprio `/matches` (`MatchFixtureCard` vs `MatchDetailSheet`)
- **Severidade:** `ALTA` | **Classificação:** `EXTENSÃO DE A18-04` | **Regra(s):** `MAT-EVT-01`, `MAT-RPT-01`
- **Lado A (`match-fixture-card.tsx:105-114`):** exibe `own_goal` na coluna do clube beneficiado.
- **Lado B (`match-detail-sheet.tsx:293-325`):** usa `event.clubId === match.homeClub.id` sem inversão, fazendo o mesmo gol contra **mudar de lado** ao abrir o detalhe da súmula.
- **Correção esperada:** Adotar a invariante canônica `MAT-EVT-01` (`own_goal.clubId` = **clube beneficiado** no placar; `playerId` = atleta do adversário ou `null`) consistentemente no card e no sheet.

### `T04-07` — Navegação livre no `WizardStepHeader` + Passo 06 tratando passos não salvos como `info` (`canDeploy: true`) + gravação parcial de `loansEnabled` criando estado fantasma
- **Severidade:** `ALTA` | **Classificação:** `EXTENSÃO DE A07-12 / A08-06 / A09-10` | **Regra(s):** `estados-de-interface`
- **Evidências:** `wizard-step-header.tsx:72, 122-128` permite saltar direto para `SEQ_06` descartando edições inválidas ainda não salvas; `use-finances-wizard.ts:1128-1147` grava `{ ...existingRecord, loansEnabled }` sem `config` em `step4Market`, fazendo `use-review-wizard.ts:1110-1123` marcar `persistedSteps.step4 = false` (apenas `info` em `review-validation.ts:648-671`, com `canDeploy: true`).
- **Correção esperada:** Auto-save completo em todos os 5 passos + store/schema unificado de `step4Market` + indicador explícito no `WizardStepHeader` quando houver erro em qualquer etapa.

### `T04-08` — Impasse estrutural insolúvel entre Passo 02 (`TiebreakersSortableSection` trava `yellow_cards`/`red_cards`) e Passo 04/06 (`ignored-card-tiebreakers` permanente)
- **Severidade:** `MÉDIA` | **Classificação:** `NOVO` | **Regra(s):** `CMP-PTS-01`, `estados-de-interface`
- **Evidências:** `tiebreakers-sortable-section.tsx:130-174` só permite reordenar os 8 itens fixos de `INITIAL_TIEBREAKERS` (sem toggle para desativar cartões). Logo, `operations-validation.ts:120-135, 816-834` emite permanentemente `warning` (`ignored-card-tiebreakers`) para 100% das federações `score_only` ou `score_and_scorers`, oferecendo como única ação rápida subir para `full_with_cards`.
- **Correção esperada:** Resolver o impasse estrutural no Passo 02 / Passo 04 *(ver Dúvida `D3`)*.

### `T04-09` — `MatchReportDialog` e `matches-engine.ts` proíbem assistência em gols de falta (`goalStyle === "free_kick"`)
- **Severidade:** `MÉDIA` | **Classificação:** `NOVO` | **Regra(s):** `FIN-PRZ-01`, fidelidade ao PES 6
- **Evidências:** `match-report-dialog.tsx:188-193, 882-887` e `matches-engine.ts:729-741` condicionam assistência a `goalStyle === "normal"`, bloqueando assistências legítimas de cobranças de falta cruzadas/ensaiadas no PES 6.
- **Correção esperada:** Liberar `assistPlayerId` opcional para `goalStyle === "normal"` e `"free_kick"`, bloqueando apenas em `"penalty"` e `"own_goal"`.

---

## 6. Eixo `T05` — Identidade, Multi-Tenant, RBAC, Mascaramento, Estados & Schemas (`9` achados: `3C · 5A · 1M`)

### `T05-01` — Colisão, Oráculo e DoS Cross-Tenant por `idempotencyKey` Global em `draft_picks` e `draft_auction_bids`
- **Severidade:** `CRÍTICA` | **Classificação:** `NOVO` *(análogo a `A15-03`, não mapeado na `A14`)* | **Regra(s):** `PLT-TEN-01`, `PLT-TEN-02`, `AUC-BID-05`
- **Lado A (Schema & Repositório):** `packages/database/prisma/schema.prisma:863` (`DraftPick`) e `:927` (`DraftAuctionBid`) declaram `idempotencyKey String @unique` global sem `federationId`/`sessionId`; `prisma-draft-room.repository.ts:170-175, 431-436` buscam via `findUnique({ where: { idempotencyKey } })`; `federation-draft.controller.ts:43-50` aceita qualquer chave de `4..160` chars sem prefixo de tenant.
- **Lado B (Orquestrador):** `draft-room-orchestrator.service.ts:1168-1177, 1409-1424, 1736-1748` lançam `409 DraftIdempotencyConflictError` quando a chave pertence a outra sessão/federação — criando oráculo e vetor de DoS cross-tenant sobre chaves curtas/previsíveis.
- **Correção esperada:** Trocar `@unique` global por `@@unique([federationId, idempotencyKey])` (e filtrar sempre por `federationId` no repositório).

### `T05-02` — Bypass Completo do Sigilo `hidePreDrawnRoster` (`FED-MEM-02`) via `GET /federations/:federationId/draft`
- **Severidade:** `CRÍTICA` | **Classificação:** `NOVO` | **Regra(s):** `FED-MEM-02`, Premissa #20
- **Lado A (Backend Draft):** `federation-draft.controller.ts:62-75` exige apenas `@RequireFederationMember()`; em federações `balanced_auto + pre_deploy`, `draft-state-assembler.service.ts:615-706, 908-979` devolve em `roomState.picks` **100% dos atletas pré-sorteados (nome, posição, OVR) de todos os clubes** sem nunca chamar `shouldMaskClubRoster`.
- **Lado B (Sidebar):** `apps/web/lib/menu-list.ts:70-78` exibe `"Sala de Draft"` para qualquer membro `unassigned` durante escolha às cegas.
- **Correção esperada:** Carregar `clubAssignmentMode`/`clubAssignmentPolicy` no contexto do Draft e mascarar `picks`/atletas/OVR dos clubes vagos em `GET /draft` quando `shouldMaskClubRoster` retornar `true`.

### `T05-03` — Bypass Total de `hidePreDrawnRoster` (`FED-MEM-02`) em `GET /finances/clubs/:clubId` e no Ramo Padrão `balanceVisibility = 'public'` de `GET /finances`
- **Severidade:** `CRÍTICA` | **Classificação:** `EXTENSÃO DE A15-01 & A12-02` | **Regra(s):** `FED-MEM-02`, Premissa #20
- **Lado A:** `finances-types.ts:465` nasce com `balanceVisibility: "public"` por padrão. Em `get-club-finance-ledger.use-case.ts:203-224, 381-399, 488`, qualquer membro inspeciona qualquer clube vago e recebe `payroll.players[]` completo (nome, posição, OVR, idade, salário); em `get-federation-finances-overview.use-case.ts:343-384`, o ramo `isMasked: false` expõe `averageOvr`, `squadCount`, `estimatedRoundPayroll` e `canInspect: true` para todos os clubes vagos sem consultar `shouldMaskClubRoster`.
- **Lado B:** `apps/web/lib/menu-list.ts:116-123` + `finances-league-view.tsx:222-246` deixam `"Financeiro"` acessível na Sidebar para membros `unassigned`.
- **Correção esperada:** Aplicar `shouldMaskClubRoster` em `GetFederationFinancesOverviewUseCase` (ambos os ramos `public` e `club_and_admins`, ocultando `averageOvr`, `squadCount`, `estimatedRoundPayroll` e `salaryCapUsagePercent` de clubes vagos mascarados) e em `GetClubFinanceLedgerUseCase` (ocultando `payroll.players[]` de clubes vagos mascarados).

### `T05-04` — Cascata RBAC em 5 Pontos de Entrada da UI Fora de `/invites` Expondo `"Convites"` (2 como CTA Primário) para `COMMISSIONER` → `403` sob Premissa #20
- **Severidade:** `ALTA` | **Classificação:** `EXTENSÃO DE A12-01 & A02-13` | **Regra(s):** `FED-INV-03`, Premissa #20, `seguranca-de-aplicacao`
- **Locais adicionais não mapeados:**
  1. `apps/web/lib/menu-list.ts:134-141` (`activeMembership.role !== "member"` injeta `"Convites"` na Sidebar);
  2. `apps/web/app/app/_components/federation-hero-banner.tsx:73-74, 300-355` (renderiza `"Central de Convites"` como **CTA primário** no Dashboard para comissário sem clube);
  3. `apps/web/app/app/my-federations/_components/membership-club-card.tsx:50, 326-340` (link `"Convites"` no card);
  4. `apps/web/app/app/federations/[federationId]/onboarding/_components/use-club-onboarding.ts:184-185` + `club-onboarding-shell.tsx:480-492` (`canAccessInvites = canManageAdmin || role === "commissioner"`);
  5. `apps/web/app/app/federations/_shared/user-memberships.ts:171-173` + `team-switcher.tsx:249` (preserva `/invites` na troca de federação para `commissioner`).
- **Correção esperada:** Trocar todas essas verificações para `role === "owner" || role === "admin"` (centralizado em helper único `canManageFederationInvites(role)`).

### `T05-05` — Ausência de Defesa em Profundidade de RBAC (`actorRole`) nos Use Cases Privilegiados de `modules/federation` (Convites & Onboarding/Sorteio)
- **Severidade:** `ALTA` | **Classificação:** `NOVO` | **Regra(s):** `seguranca-de-aplicacao`, `AGENTS.md` Invariantes 5 e 6
- **Lado A:** `finance`, `draft` e `squad` revalidam permissões dentro dos use cases (`isTreasuryWriterRole`, `assertCanControlRoom`, `canUserEditClubSquad`).
- **Lado B:** `create-federation-invite`, `revoke-federation-invite`, `rotate-federation-invite`, `list-federation-invites`, `manage-club-draw` (`updateSeed` inclusive com `actorRole?` opcional em `:174` e `lockDraw`), `manage-club-preferences`, `manage-club-changes` e `manage-join-requests` nunca validam `actorRole ∈ {OWNER, ADMIN}` no domínio/aplicação, confiando 100% no decorator HTTP.
- **Correção esperada:** Exigir e validar `actorRole ∈ {OWNER, ADMIN}` (lançando `InsufficientFederationRoleError`) na entrada de cada use case privilegiado.

### `T05-06` — Divergências Literais nos Contratos de `sessionStorage` e Schemas Zod Entre os 6 Passos do Wizard (`step1Setup`, `step2Competitions`, `step4Market`, `step5Draft`)
- **Severidade:** `ALTA` | **Classificação:** `NOVO` | **Regra(s):** `fonte-unica-de-regras`, `typescript-e-modelagem`, `estados-de-interface`
- **4 quebras Produtor ↔ Consumidor:**
  1. **`step2Competitions`:** Passo 02 (`use-competitions-wizard.ts:706-709`) grava `{ leagues, cups }` cru (permitindo `slotsCount = 0` ou campos fora de bound); Passos 03/05 usam schemas permissivos com `.default()`; Passo 04 exige `roundDurationDays >= 1`; **Passo 06 (`use-review-wizard.ts:132-215`) exige 38 campos estritos sem `.default()`**, falhando silenciosamente o `safeParse` inteiro e revertendo para `INITIAL_LEAGUES` (`40 clubes`)!
  2. **`step1Setup`:** Passo 03 (`use-finances-wizard.ts:52-63`) aceita subconjunto sem `overallRules`/`total 11..32`, enquanto Passos 05/06 (`use-draft-wizard.ts:56-101`, `use-review-wizard.ts:74-126`) rejeitam o objeto inteiro se qualquer subcampo falhar, descartando clubes/pool/pré-alocações.
  3. **`step5Draft`:** Passo 05 (`use-draft-wizard.ts:930-954`) grava `rosterSnapshot` e `engineVersion`, ambos descartados silenciosamente pelo `.strip()` do `step5StorageSchema` no Passo 06 (`use-review-wizard.ts:446-484`), além de divergir em `hasExecutedDraw ?? true` (`:1164`) e `optFileName` default (`null` vs `catalog.snapshot?.fileName`).
  4. **`step4Market`:** Passo 03 grava apenas raiz `loansEnabled`; Passo 04 sobrescreve raiz + `config`; Passo 06 (`use-review-wizard.ts:1132-1135`) dá precedência à raiz sobre `config.loansEnabled`.
- **Correção esperada:** Criar um único módulo de schemas Zod versionados em `apps/web/app/app/federations/new/_shared/wizard-storage-schemas.ts` (1 schema canônico por passo, compartilhado entre produtor e todos os consumidores).

### `T05-07` — Fragmentação de Políticas (`shouldMaskClubRoster` Duplicada, `deriveIsLiveDraftPending` Triplicada com `'completed'`) e Seleção Invertida de Temporada Ativa em `modules/finance`
- **Severidade:** `ALTA` | **Classificação:** `EXTENSÃO DE A16-04 & A12-02` | **Regra(s):** `fonte-unica-de-regras`, `CMP-TEM-01`, `FED-MEM-02`
- **Evidências:**
  1. `shouldMaskClubRoster` está duplicada em `modules/federation/domain/services/roster-visibility.service.ts:14-39` e `shared/domain/federation/federation-visibility.policy.ts:26-48`.
  2. `deriveIsLiveDraftPending` está triplicada (`federation-visibility.policy.ts:54-69`, `list-user-federations.use-case.ts:74-85` [trata `draftMode === undefined` como `true`], e `get-federation-finances-overview.use-case.ts:114-126` [testa status inexistente `'completed'`]).
  3. `get-federation-finances-overview.use-case.ts:179-181` e `get-club-finance-ledger.use-case.ts:135-137` fazem `seasons.find(s => s.status !== 'finished')` em lista ordenada `number DESC`: com T1 (`active`) + T2 (`draft`), selecionam **T2 (`draft`)** e travam toda a Tesouraria durante a T1!
- **Correção esperada:** Eliminar todas as cópias mantendo uma única política em `shared/domain/federation/` e priorizar `status === 'active'` antes de `status === 'draft'` na seleção de temporada em todos os módulos.

### `T05-08` — Sobrecarga Semântica de IDs Entre Módulos (`managerId` em `/draft` e `/squad`; IDs OPT sob nomes de UUID em `Season.setupConfig`/`draftConfig`)
- **Severidade:** `ALTA` | **Classificação:** `EXTENSÃO DE A02-09, A12-09 & A08-01` | **Regra(s):** `contratos-de-api`, `typescript-e-modelagem`
- **Evidências:**
  1. `managerId` = `User.id` em `/me/federations`, `/dashboard` **e `GET /draft`** (`draft-state-assembler.service.ts:496`), mas = `FederationMember.id` em `/onboarding`, `/invites` e `club-draw`, enquanto `/squad` usa `managerUserId` (`User.id`).
  2. `option-file.controller.ts:42, 52` expõe `optClubIndex`/`optPlayerId` como `id`; `deploy-federation.use-case.ts:768-785` grava `setupConfig.preAllocatedPlayers` e `draftConfig.manualClubOrder` com índices OPT antes de criar os UUIDs e nunca remapeia.
- **Correção esperada:** Padronizar `managerId` = `memberId` em todos os endpoints (incluindo `/draft`, `A02` Decisão #5) e traduzir `preAllocatedPlayers`/`manualClubOrder` para UUIDs reais no Deploy (gravando `optClubIndex`/`optPlayerId` explicitamente se necessário).

### `T05-09` — Desalinhamento de Máquinas de Estado e Omissão de `status` em `FederationAccessContext`
- **Severidade:** `MÉDIA` | **Classificação:** `NOVO` | **Regra(s):** `typescript-e-modelagem`, Premissas #19, #20 e #22
- **Evidências:** `prisma-federation-access-checker.adapter.ts:18-45` omite `federation_members.status` de `FederationAccessContext`; `federation.enum.ts:41-47` contém `'pending_request'` morto e falta `'spectator'`; `federation-types.ts:6, 115-117` mantém `'pending'` (órfão pós-remoção de `draft_only`) acima de `'full'`.
- **Correção esperada:** Expor `memberStatus` em `FederationAccessContext`, alinhar enums (`bound | staff | waitlist | unassigned | spectator`) e remover `'pending'` / `'pending_request'` mortos.

---

## 7. Eixo `T06` — Coerência Interna dos Documentos Vivos, 28 Premissas, ADRs & 19 Relatórios (`19` achados: `7C · 7A · 4M · 1B`)

> Todos os 19 itens abaixo são **contradições/retificações incompletas entre documentos já validados** — nenhum envolve decisão nova de produto (exceto os 2 itens pequenos listados na Seção 8 como `D6`), podendo ser reconciliados em 1 passada limpa assim que a `T00` for validada.

| ID | Sev. | Documento(s) Obsoleto(s) / Conflitante(s) | Regra Canônica Vigente | Ação de Reconciliação |
| :---: | :---: | :--- | :--- | :--- |
| **`T06-01`** | `CRÍTICA` | `catalogo-de-regras.md:52` (`IDN-SES-02`), `.agents/rules/core-invariants.md:19`, `politica-de-testes.md:47, 68` exigem `sameSite: 'strict'` | `ADR 0007:39-44`, Premissa #28, `A01:625` → **`sameSite: 'lax'`** (via `COOKIE_SAME_SITE`) | Atualizar `IDN-SES-02`, `core-invariants.md` e `politica-de-testes.md` para `sameSite: 'lax'`. |
| **`T06-02`** | `CRÍTICA` | `A12:150, 155, 441, 501, 504` e `A13:382, 433-434, 442` usam status inexistente `DraftSession.status === 'in_progress'` | `A14:293, 495`, Premissa #22 → **`DraftSession.status IN ('live', 'paused')`** | Retificar `A12` e `A13` substituindo `'in_progress'` por `IN ('live', 'paused')`. |
| **`T06-03`** | `CRÍTICA` | `A02:512, 535` (Decisão #4) mantém `INVITE_*`, `JOIN_REQUEST_*`, `PREFERENCE_*`, `CLUB_CHANGE_*` visíveis a `commissioner` em `GET /dashboard` | `A12:485` (`FED-INV-03`) e `A15:499` (`FIN-AUT-01`) → exclusivos de **`owner` e `admin`** | Retificar `A02:512, 535` restringindo logs administrativos privados a `owner`/`admin`. |
| **`T06-04`** | `CRÍTICA` | `A11:520-523` (Decisão #2), `A10:354` e `A19:465` mantêm `surplusPolicy` em 3 modos (`excluded \| auction_pool \| free_agents`) | `A19:582-588`, Premissas #19 e #27 → **2 modos (`free_agents \| admin_pool`)** | Inserir nota de retificação da `A19` em `A11:520-523` e atualizar `A10:354` e `A19:465`. |
| **`T06-05`** | `CRÍTICA` | Retificação incompleta da `A18` (Notas `5.0–9.0` & Participação no MVP, `score_and_scorers`, `Maior Nota Média`, 3 famílias de prints) em `plano-micro-auditoria.md:116, 172, 225, 233`, `A09:375, 394-397, 403-408`, `A17:429, 468-497` e `A18:456, 458` | `A18:494-559`, Premissas #25–#26, `ADR 0005:25-33`, `MAT-RPT-01`, `FIN-PRZ-01` | Atualizar `plano-micro-auditoria.md`, marcar blocos retificados em `A09`/`A17` e corrigir Seção 4 de `A18`. |
| **`T06-06`** | `CRÍTICA` | `plano-micro-auditoria.md:224` (linha `A08`), `A08:510` e `A14:444` ainda citam `piso fixo >= 0` / `piso 0` no `opening_auction` | `A14:487-489` (Decisão #3), Premissas #16/#19/#22 → **`piso >= 1`** no Leilão de Abertura (`0` só no Mercado) | Corrigir `plano-micro-auditoria.md:224`, `A08:510` e `A14:444` para `>= 1`. |
| **`T06-07`** | `CRÍTICA` | `catalogo-de-regras.md:144` (`FIN-LED-04`), `.agents/rules/domain-pes6-legacy.md:48` e `.claude/rules/ledger-financeiro.md:29` pedem `idempotencyKey` `@unique` global | `A15-03` + `T05-01` + `fonte-unica-de-regras.md:31` → **`@@unique([federationId, idempotencyKey])`** | Atualizar `FIN-LED-04`, `domain-pes6-legacy.md` e `ledger-financeiro.md` para unicidade por tenant. |
| **`T06-08`** | `ALTA` | `.agents/rules/domain-pes6-legacy.md:13, 17, 20, 28, 57` e `produto-e-dominio.md:195` mantêm `users.password`, `promotionPlayoffSlots`/`relegationPlayoffSlots`, `respectDivisions` booleano, e omitem `spectator`, `best_goalkeeper` e `highest_avg_rating` | `A01` #3, `A05`, `A12` #5, `A13` #2, `ADR 0005:47` | Atualizar os 5 trechos de `domain-pes6-legacy.md` e completar `produto-e-dominio.md:195`. |
| **`T06-09`** | `ALTA` | `ADR 0002:9,25` (playoffs), `ADR 0003:44,47` (envelhecimento / `CHECK >= 0`), `ADR 0004:26` (`respectDivisions`, sem `spectator`), `ADR 0006:31` (janelas/estorno/teto) sem nota de atualização | Premissas #1, #16, #18, #20–#23, #27 | Adicionar bloco `> Nota de Retificação` no topo de `ADR 0002`, `0003`, `0004` e `0006`. |
| **`T06-10`** | `ALTA` | `A02:525` (Decisão #1) ainda referencia `draft_only` como modo vigente | `A11:509`, Premissa #19, `FED-CAD-01` (`draft_only` removido → `open_registrations`) | Retificar `A02:525` trocando `draft_only` por `open_registrations`. |
| **`T06-11`** | `ALTA` | `A08:501` (Decisão #3), `A10:352, 356` e `plano-micro-auditoria.md:226` ainda citam aceleração de treino com custo | `A10:417`, Premissas #8/#18, `TRN-EVO-01` (cortada do MVP) | Remover aceleração de treino de `A08:501`, `A10:352, 356` e `plano-micro-auditoria.md:226`. |
| **`T06-12`** | `ALTA` | `.claude/rules/opt-parser.md:39` e `docs/ai/arquitetura.md:70` exigem BullMQ para parsing de upload `.opt` | `A03:461-462` → `worker_threads` para upload/parse e BullMQ só para exportação assíncrona (Fase 7) | Atualizar `.claude/rules/opt-parser.md:39` e `docs/ai/arquitetura.md:70`. |
| **`T06-13`** | `ALTA` | `A04:517` (Decisão #3) diz `Math.ceil(N / 20)` sem teto `5` (gera 6–7 divisões em `N = 101..140`) | `A04:25-30`, `A05:496-500`, Premissa #12 → **`D = min(5, ceil(N / 20))`** | Retificar `A04:517` para `D = min(5, ceil(N / 20))`. |
| **`T06-14`** | `ALTA` | `.claude/rules/ledger-financeiro.md` e `.claude/rules/leilao-tempo-real.md` omitem regras de `A08`/`A10`/`A14`/`A15`/`A19` (escrow obrigatório no draft/propostas, estorno unilateral, teto `1T`, `accountingBalance < 0`, reserva virtual `<= 32`, incremento `%` sem piso `100k`/`50k`, reserva oculta e `TRN-TRF-01`) | `catalogo-de-regras.md` (`FIN-*`, `AUC-*`, `TRN-TRF-01`) | Sincronizar `.claude/rules/ledger-financeiro.md` e `.claude/rules/leilao-tempo-real.md`. |
| **`T06-15`** | `MÉDIA` | `.agents/rules/database-prisma.md:20` ainda lista `"multas rescisórias"` e `releaseClause` | `MKT-TRF-02`, `A10:439`, `A16:501` (`releaseClause` removido) | Remover `"multas rescisórias"` e `releaseClause` de `database-prisma.md:20`. |
| **`T06-16`** | `MÉDIA` | `A07:452` cita `"admin_or_moderator"` sem restrição de `commissioner`; `A15:456` omite `Maior Nota Média` | `A09:391`, `A18:567, 574` (`MAT-AUT-01`, `FIN-PRZ-01`) | Atualizar `A07:452` e `A15:456`. |
| **`T06-17`** | `MÉDIA` | `produto-e-dominio.md:206` mantém `TRN-POS-02` em aberto; 3 `[CONFIRMAR]` já resolvidos em `.agents/rules/{seguranca-de-aplicacao,contratos-de-api}.md`; `core-invariants.md:18`/`IDN-AUT-02` omitem `passwordHash` | `A01` #3/#5, `A15` #2b, `A19` #2a, `ADR 0007` | Limpar `TRN-POS-02` resolvido, fechar os 3 `[CONFIRMAR]` e citar `identities.passwordHash`. |
| **`T06-18`** | `MÉDIA` | `catalogo-de-regras.md` marca `Status = implementada` em 12 regras cujas extensões de `A04`–`A19` ainda não estão no código | `catalogo-de-regras.md:31` | Marcar essas 12 linhas como `parcial (pendências no plano-conserto)` até execução das ondas. |
| **`T06-19`** | `BAIXA` | Pipes `\|` não escapados quebrando tabela em `plano-micro-auditoria.md:231, 233`; título `A01:95` (`A01-20` vs `A01-24`); pistas históricas na Seção 5 de `plano-micro-auditoria.md` | `plano-micro-auditoria.md` §3 e `A01:7` | Escapar `\|`, atualizar `A01:95` e adicionar nota de histórico na Seção 5 de `plano-micro-auditoria.md`. |

### Notas de `[CONFIRMAR]` técnicos mapeados para o `plano-conserto.md` — **TODOS RESOLVIDOS em 2026-12-27 (Premissa #30 & `ADR 0008`)**
- **Onda 1 (`A01` — RESOLVIDO):** `ValidationPipe` com `exceptionFactory` estruturado (`statusCode: 400`, `code: "VALIDATION_ERROR"`, `message` pt-BR, `details: Array<{ field, code, message }>` preservando caminhos aninhados) e **`nestjs-pino`** como logger oficial (JSON em prod, pretty-print em dev, `requestId` automático, `redact` nativo + escopo MVP enxuto com `GET /health` sem Prometheus/Grafana/Loki/OTel).
- **Ondas de Domínio/Contratos (`ADR 0008` — RESOLVIDO):** criação formal de **`@repo/contracts`** (`packages/contracts`, TS puro) separando contratos/regras compartilhadas do escopo estrito de `@repo/draft-core`; percentuais **zero-float** com `Int 0..100` (`*Percent`) em DTOs/Wizard (ou `*Bps` `Int 0..10_000` para futuras frações) convertidos para `bps` (`BigInt` `Money.applyBasisPoints(bps, 'half_up')`) na camada de cálculo.
- **Fase 5/6 (`TRN-AGE-01` — RESOLVIDO):** motor etário 100% automatizado e desacoplado sobre catálogo declarativo global `AgingPolicyConfig` (3 curvas `early`/`standard`/`late` + offset `GK +3` anos, grupos Físico vs Técnico, piso `40`/teto `99` preservando `< 40` do `.opt`, PRNG `seasonSeed + playerId`) e ciclo de aposentadoria em 2 etapas com aviso prévio `players.retiringAtSeasonEnd` (*"Aposenta ao fim da temporada"* em `/squad`, `/finances`, `/training` e `/market`).

---

## 8. Dúvidas de Produto / Contrato Específicas da `T00` (Para Validação)

> Apenas 6 decisões objetivas descobertas no cruzamento entre fatias (zero repetição das 28 Premissas já fechadas).

1. **`D1` — Salário do jogador quando o OVR evolui/declina durante a temporada (`T03-02`, `FIN-SAL-01` × `TRN-EVO-01`):**
   - **(a) [Recomendado]** O salário em `club_players.salary` permanece **fixo durante toda a temporada** (recalculado pela `OvrSalaryTier` apenas na **virada de temporada**, como já consta em `produto-e-dominio.md`), e `/finances` exibe a faixa do contrato vigente (com indicador discreto *"Reajuste na próxima temporada"* se o OVR atual já estiver em outra faixa, sem misturar `tierLabel` novo com valor antigo); ou
   - **(b)** O salário atualiza **imediatamente** assim que o treino conclui (regravando `club_players.salary` na mesma transação do treino)?

2. **`D2` — Prêmios individuais incompatíveis com `resultDetailLevel` no Wizard (`T04-01`, `FIN-PRZ-01` × `MAT-RPT-01`):**
   - Confirmamos tornar **erro bloqueante (`error`)** no Passo 04 e Passo 06 ter prêmio individual ativo sem coleta de dados correspondente (`Artilheiro` em `score_only`; `Fair Play`, `Líder de Assistências`, `Mais MOTMs` ou `Maior Nota Média` fora de `full_with_cards`), com quick-fixes (*"Desativar prêmio incompatível"* / *"Subir nível da súmula"*), e fazer o Passo 03 ler `resultDetailLevel` para não somar prêmios bloqueados na projeção?

3. **`D3` — Impasse estrutural `TiebreakersSortableSection` × `score_only`/`score_and_scorers` (`T04-08`, `CMP-PTS-01`):**
   - **(a) [Recomendado]** Permitir **ativar/desativar critérios opcionais** no Passo 02 (mantendo `"Sorteio"` fixo por último e no mínimo 1 critério esportivo ativo) **e** manter `ignored-card-tiebreakers` como nota informativa (`info`, não `warning`) caso permaneçam ativos em ligas sem cartões (pulados automaticamente no desempate); ou
   - **(b)** Manter lista fixa de 8 critérios no Passo 02 e apenas rebaixar `ignored-card-tiebreakers` de `warning` para `info`?

4. **`D4` — Partidas decididas por W.O. (`MAT-WO-01`) na apuração da Luva de Ouro / Melhor Goleiro (`T04-04`):**
   - Confirmamos **excluir** partidas encerradas por `wo_home`, `wo_away`, `wo_double` e `not_played` da contagem de `Jogos (J)`, `Clean Sheets` e `Gols Sofridos (GS)` da Luva de Ouro / Melhor Goleiro (100% alinhado à regra já fechada de que W.O. não gera gols individuais nem bônus de clean sheet)?

5. **`D5` — Padrão único de precisão e rótulo de OVR entre Draft, Dashboard e `/squad` (`T01-07`):**
   - Confirmamos padronizar:
     1. **Precisão única de `1` casa decimal** (`toFixed(1)`) em toda a plataforma (`averageOvr`, `Top 11`, `XI Titular`);
     2. **`"Top 11"`** (média dos 11 maiores OVRs, sem exigir formação) durante o Draft/Sorteio onde ainda não existe `SquadGamePlan`, e **`"XI Titular"`** (média dos 11 titulares reais do `Plano A`) no `/squad` pós-draft — exibindo OVR natural do XI separado do indicador de entrosamento/adaptação tática?

6. **`D6` — Fechamento de 3 pontas de contrato da `A18` / `T04` / `T06` para o `plano-conserto.md`:**
   - **(a) Layer 2 (estatísticas extras: posse, chutes, escanteios) no Passo 04A (`T06`):** confirmamos adicionar toggle opcional **`technicalStatsEnabled`** (default **`false`** ou **`true`**?) no Passo 04A separado de `playerRatingsMode: 'off' | 'optional' | 'required'`?
   - **(b) Corte mínimo de jogos do prêmio `Maior Nota Média` (`FIN-PRZ-01`, `T06`):** fixo em **`>= 50%` das partidas oficiais do clube na competição** (`Math.ceil(clubMatches * 0.5)`, mín. 1 jogo) ou configurável pelo admin?
   - **(c) Categoria oficial do ledger para multa de W.O. (`woFineAmount`, `T04-02`):** registrar em **`fine`** (grupo `taxes_fines`, mesmo de outras multas regulamentares) ou **`match_penalty`** (grupo `matches`)?

---

## 9. Decisões Validadas

> **Validado pelo dono do produto em 2026-12-27.** Todas as diretrizes abaixo entram como especificação fechada para o `docs/ai/plano-conserto.md`, compõem a **Premissa #29** de `docs/ai/plano-micro-auditoria.md` e foram sincronizadas com todos os documentos vivos, regras de agente, ADRs e relatórios `A01`–`A19` (reconciliando integralmente `T06-01`–`T06-19`).

1. **`D1` — Modelo de Contrato Vigente por Temporada, Renovação Simétrica & Transferência no Meio da Temporada (`T03-02`, `FIN-SAL-01`, `TRN-EVO-01`, `TRN-AGE-01`):**
   - **Opção (a) confirmada (feature intencional de gestão):**
     - **Precificação na assinatura:** `club_players.salary` reflete a faixa de OVR (`OvrSalaryTier`) do atleta no momento em que o contrato é firmado (início da temporada, renovação anual ou **nova contratação no mercado durante a temporada**).
     - **Estabilidade durante a temporada:** o valor contratual permanece vigente ao longo de toda a temporada para atletas que seguem no mesmo clube — premiando quem evolui jogadores no CT e preservando previsibilidade financeira.
     - **Renovação simétrica na virada (`CloseSeason → StartNextSeason`):** na virada de temporada, todos os contratos são renovados e recalculados automaticamente segundo o OVR atualizado do atleta — tanto para valorização (subida de faixa via CT/curva jovem) quanto para redução salarial (queda de faixa via declínio natural de `growthType`).
     - **Transferências no meio da temporada:** quando um atleta muda de clube em janela aberta (leilão, proposta direta ou agente livre), o novo contrato assinado com o clube comprador nasce recalculado sobre o **OVR atual** do atleta no momento da assinatura.
     - **Transparência em `/finances`:** exibir o salário e a faixa do **contrato vigente**, acompanhados de uma tag discreta projetando a renovação para a próxima temporada sempre que o OVR atual já estiver em outra faixa (tanto para aumento quanto para redução prevista), eliminando a contradição entre `tierLabel` novo e valor antigo.

2. **`D2` — Prêmios Individuais Incompatíveis com `resultDetailLevel` como Erro Bloqueante (`T04-01`, `FIN-PRZ-01`, `MAT-RPT-01`):**
   - Elevar para **erro bloqueante (`error`)** nos Passos 04 e 06 sempre que houver prêmio individual ativo cujo dado não é coletado pelo `resultDetailLevel` selecionado (`Artilheiro` em `score_only`; `Fair Play`, `Líder de Assistências`, `Mais MOTMs` ou `Maior Nota Média` fora de `full_with_cards`).
   - Disponibilizar quick-fixes em 1 clique na mensagem de validação: **`"Desativar prêmio incompatível"`** ou **`"Subir nível da súmula"`**.
   - Propagar `resultDetailLevel` para o Passo 03 e **desconsiderar prêmios incompatíveis** na projeção financeira (`totalSeasonPrizesPool` / `projectedEndBalance`) para não inflar artificialmente o orçamento projetado.

3. **`D3` — Critérios Opcionais Configuráveis no Passo 02 & `ignored-card-tiebreakers` Informativo (`T04-08`, `CMP-PTS-01`):**
   - **Opção (a) confirmada:** permitir **ativar e desativar critérios opcionais de desempate** no Passo 02 (`TiebreakersSortableSection`), mantendo **`"Sorteio"` (`draw`) fixo obrigatoriamente na última posição** e exigindo **ao menos `1` critério esportivo ativo**.
   - Rebaixar `ignored-card-tiebreakers` para nível **`info`** (não bloqueante) caso critérios ligados a cartões permaneçam ativos em ligas sem coleta de cartões (`score_only` ou `score_and_scorers`), pulando-os automaticamente no desempate.

4. **`D4` — Exclusão Estrita de W.O. e `not_played` na Luva de Ouro / Melhor Goleiro (`T04-04`, `MAT-WO-01`, `FIN-PRZ-01`):**
   - Excluir estritamente todas as partidas encerradas como **`wo_home`**, **`wo_away`**, **`wo_double`** e **`not_played`** das contagens de **`Jogos (J)`**, **`Clean Sheets (SG)`** e **`Gols Sofridos (GS)`** na Luva de Ouro / Melhor Goleiro, mantendo simetria total com a exclusão de W.O. na Artilharia e nas demais estatísticas individuais.

5. **`D5` — Padrão Único de Precisão Decimal (`1` Casa) e Nomenclatura de OVR (`T01-07`, `SQD-OVR-01`):**
   - Padronizar **`1` casa decimal** (`toFixed(1)`) em toda a plataforma (`averageOvr`, `Top 11` e `XI Titular`).
   - Separar explicitamente os rótulos por contexto:
     - **`Top 11`** durante o Draft / Sorteio (média dos 11 maiores OVRs disponíveis no elenco recém-formado, sem escalação tática definida);
     - **`XI Titular`** em `/squad` (média dos 11 titulares reais escalados no `Plano A`, calculada sobre o **OVR natural**, mantida separada da penalidade/indicador de adaptação tática fora de posição).

6. **`D6` — Fechamento dos 3 Contratos Finais (`A18` / `T04` / `T06`):**
   - **(a) `technicalStatsEnabled` (Layer 2) separado de `playerRatingsMode` (`MAT-RPT-01`):** adicionar no Passo 04A o toggle opcional **`technicalStatsEnabled: boolean`** (Layer 2: posse, chutes, chutes no gol, faltas e escanteios) com **default `false`**, totalmente independente de `playerRatingsMode: 'off' | 'optional' | 'required'`. **Escopo no MVP:** apenas opção no Wizard + registro/persistência dos dados na partida quando habilitado (sem jamais travar homologação do placar oficial e sem dashboards, rankings ou agregadores estatísticos complexos para Layer 2 nesta etapa).
   - **(b) Corte mínimo de jogos para `Maior Nota Média` (`FIN-PRZ-01`, anti-distorção em Copas mata-mata):** regra fixa (não configurável pelo admin) usando **`maxClubMatches`** (o maior número de jogos oficiais disputados por um clube naquela competição — ex.: campanha dos finalistas):
     - Fórmula oficial: **`minMatchesRequired = Math.max(1, Math.ceil(maxClubMatches * 0.5))`**, contabilizando apenas partidas efetivamente jogadas pelo atleta (excluindo `wo_home`, `wo_away`, `wo_double` e `not_played`).
     - Validado em todos os formatos: Liga de `30` jogos → mín. `15`; Copa mata-mata de `7` jogos até a final → mín. `4` (impedindo que eliminado na 1ª fase com `1/1` vença); Supercopa de `1` jogo → mín. `1`.
   - **(c) Categoria oficial do ledger para multa de W.O. (`woFineAmount`, `MAT-WO-01`, `FIN-LED-02`):** registrar oficialmente na categoria **`fine`** (grupo `taxes_fines`), mantendo o grupo `matches` exclusivo para receitas e despesas esportivas normais das partidas.
