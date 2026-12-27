# Micro-Auditoria `A16` — Elenco, Camisas, Vitrine, Prancheta Tática 364B & Multi-Temporada (`/squad`, `club`, `season`)

- **Status:** `validado`
- **Trilha:** T3 — Telas Pós-Deploy Já Integradas ao Backend (Ponta a Ponta)
- **Data da auditoria:** 2026-12-23
- **Regime:** Somente leitura de código (zero alterações em código de produção ou migrações)
- **Resumo de achados:** **17 achados** (`5 CRÍTICA` · `6 ALTA` · `5 MÉDIA` · `1 BAIXA`)

---

## 1. Escopo Auditado (Leitura Integral Linha a Linha)

### Backend — Módulo `squad` (`apps/api/src/modules/squad/**`)
- `apps/api/src/modules/squad/squad.module.ts`
- `apps/api/src/modules/squad/domain/enums/squad.enum.ts`
- `apps/api/src/modules/squad/domain/types/squad-game-plan.types.ts`
- `apps/api/src/modules/squad/domain/entities/squad-game-plan.entity.ts` (+ `.spec.ts`)
- `apps/api/src/modules/squad/domain/repositories/squad-game-plan.repository.ts`
- `apps/api/src/modules/squad/domain/services/pes6-tactics.service.ts` (+ `.spec.ts`)
- `apps/api/src/modules/squad/application/errors/squad.errors.ts`
- `apps/api/src/modules/squad/application/ports/squad-federation-read.port.ts`
- `apps/api/src/modules/squad/application/dtos/squad-serialization.dto.ts`
- `apps/api/src/modules/squad/application/use-cases/get-club-squad/get-club-squad.use-case.ts`
- `apps/api/src/modules/squad/application/use-cases/initialize-club-squad-game-plans/initialize-club-squad-game-plans.use-case.ts`
- `apps/api/src/modules/squad/application/use-cases/switch-active-game-plan/switch-active-game-plan.use-case.ts`
- `apps/api/src/modules/squad/application/use-cases/update-club-tactics/update-club-tactics.use-case.ts`
- `apps/api/src/modules/squad/application/use-cases/update-player-shirt-number/update-player-shirt-number.use-case.ts`
- `apps/api/src/modules/squad/application/use-cases/update-player-transfer-listing/update-player-transfer-listing.use-case.ts`
- `apps/api/src/modules/squad/application/use-cases/squad.use-cases.spec.ts`
- `apps/api/src/modules/squad/infrastructure/http/controllers/federation-squad.controller.ts`
- `apps/api/src/modules/squad/infrastructure/http/dtos/squad.dto.ts`
- `apps/api/src/modules/squad/infrastructure/database/prisma/adapters/prisma-squad-federation-read.adapter.ts`
- `apps/api/src/modules/squad/infrastructure/database/prisma/mappers/prisma-squad-game-plan.mapper.ts`
- `apps/api/src/modules/squad/infrastructure/database/prisma/repositories/prisma-squad-game-plan.repository.ts`
- `apps/api/src/modules/squad/infrastructure/squad-infrastructure.spec.ts`

### Backend — Módulo `club` (`apps/api/src/modules/club/**`)
- `apps/api/src/modules/club/club.module.ts` (+ `.spec.ts`)
- `apps/api/src/modules/club/domain/entities/{club,season-club,club-player,club-manager-tenure}.entity.ts` (+ `.spec.ts`)
- `apps/api/src/modules/club/domain/repositories/{club,club-player,club-manager-tenure}.repository.ts`
- `apps/api/src/modules/club/application/dtos/club-summary.dto.ts`
- `apps/api/src/modules/club/application/errors/{club-not-found,club-version-conflict,club-manager-tenure-conflict}.error.ts`
- `apps/api/src/modules/club/application/use-cases/club-queries/club-queries.use-case.ts` (+ `.spec.ts`)
- `apps/api/src/modules/club/application/use-cases/manage-club-tenure/manage-club-tenure.use-case.ts` (+ `.spec.ts`)
- `apps/api/src/modules/club/application/use-cases/provision-season-clubs/provision-season-clubs.use-case.ts` (+ `.spec.ts`)
- `apps/api/src/modules/club/application/use-cases/update-club-economy/update-club-economy.use-case.ts` (+ `.spec.ts`)
- `apps/api/src/modules/club/infrastructure/database/prisma/mappers/{prisma-club,prisma-club-player,prisma-club-manager-tenure}.mapper.ts` (+ `.spec.ts`)
- `apps/api/src/modules/club/infrastructure/database/prisma/repositories/{prisma-club,prisma-club-player,prisma-club-manager-tenure}.repository.ts` (+ `.spec.ts`)

### Backend — Módulo `season` & Domínio Compartilhado PES 6
- `apps/api/src/modules/season/season.module.ts` (+ `.spec.ts`)
- `apps/api/src/modules/season/domain/entities/season.entity.ts` (+ `.spec.ts`)
- `apps/api/src/modules/season/domain/enums/season-status.enum.ts`
- `apps/api/src/modules/season/domain/repositories/season.repository.ts`
- `apps/api/src/modules/season/application/dtos/season-summary.dto.ts`
- `apps/api/src/modules/season/application/errors/season-conflict.error.ts`
- `apps/api/src/modules/season/application/use-cases/{create-season,find-active-season-by-federation,find-active-seasons-by-federations,list-federation-seasons}/*.ts` (+ `.spec.ts`)
- `apps/api/src/modules/season/infrastructure/database/prisma/mappers/prisma-season.mapper.ts` (+ `.spec.ts`)
- `apps/api/src/modules/season/infrastructure/database/prisma/repositories/prisma-season.repository.ts` (+ `.spec.ts`)
- `apps/api/src/shared/domain/pes6/{pes6-tactics.constants,pes6-squad.constants,pes6-salary.policy,pes6-player.constants}.ts` (+ `.spec.ts`)
- `apps/api/src/shared/domain/federation/federation-visibility.policy.ts`
- `apps/api/src/shared/domain/enums/federation-launch-mode.enum.ts`
- Cross-checks: `apps/api/src/modules/option-file/infrastructure/binary/pes6-opt-payload.parser.ts`, `deploy-federation.use-case.ts`, `draft-room-orchestrator.service.ts`

### Frontend — Central de Elenco (`/squad`), API Client, Tipos & UI Tática
- `apps/web/types/squad.ts`
- `apps/web/lib/squad.api.ts` (+ `.test.ts`)
- `apps/web/lib/utils.ts`
- `apps/web/app/app/federations/[federationId]/squad/{page,loading,error,not-found}.tsx`
- `apps/web/app/app/federations/[federationId]/squad/_components/squad-engine.ts` (+ `.test.ts`)
- `apps/web/app/app/federations/[federationId]/squad/_components/use-federation-squad.ts`
- `apps/web/app/app/federations/[federationId]/squad/_components/squad-page-shell.tsx`
- `apps/web/app/app/federations/[federationId]/squad/_components/squad-header.tsx`
- `apps/web/app/app/federations/[federationId]/squad/_components/squad-pitch-canvas.tsx`
- `apps/web/app/app/federations/[federationId]/squad/_components/squad-pitch-svg.tsx`
- `apps/web/app/app/federations/[federationId]/squad/_components/squad-slot-instructions.tsx`
- `apps/web/app/app/federations/[federationId]/squad/_components/squad-roster-sidebar.tsx`
- `apps/web/app/app/federations/[federationId]/squad/_components/squad-contracts-view.tsx`
- `apps/web/app/app/federations/[federationId]/squad/_components/squad-strategy-view.tsx`
- `apps/web/app/app/federations/[federationId]/squad/_components/squad-player-sheet.tsx`

### Banco de Dados & Documentação
- `packages/database/prisma/schema.prisma` (`Club`, `SeasonClub`, `Player`, `ClubPlayer`, `SquadGamePlan`, `ClubManagerTenure`, `Season`)
- `packages/database/prisma/migrations/20261213171000_consolidate_multi_season_foundation/migration.sql`
- `packages/database/prisma/migrations/20261213182000_harden_foundation_constraints/migration.sql`
- `packages/database/prisma/migrations/20261214163000_add_squad_game_plans_and_tactics/migration.sql`
- `apps/api/test/database-constraints.e2e-spec.ts`
- `docs/adr/0003-modelo-multi-temporada-clubes-permanentes-e-evolucao.md`, `docs/ai/{opt-formato.md,opt-chaves-e-tabelas.md,catalogo-de-regras.md,plano-micro-auditoria.md}`

---

## 2. Conformidades & Pontos Fortes Verificados

- **Fidelidade matemática dos 21 presets oficiais e rotação das 8 setas PES 6 (`SQD-TAC-01`):** comparação byte a byte confirmou **0 divergências** nos 21 presets (`31` bytes cada) entre `docs/ai/opt-chaves-e-tabelas.md`, `pes6-tactics.constants.ts` e `squad-engine.ts`. A rotação geométrica de 90° anti-horário do campo horizontal PES 6 (`X=2..47 →`, `Y=6` flanco esq./topo → `Y=99` flanco dir./base) para a prancheta vertical (`↑`) mapeia exatamente os 8 bits (`b0..b7`, máscara GK `0x11`, máx. 2 bits) e todas as coordenadas de setor/flanco.
- **Troca atômica de camisas sob lock pessimista `FOR UPDATE` (`SQD-ELE-02`):** `PrismaSquadGamePlanRepository.updatePlayerShirtNumberAtomicSwap` bloqueia todas as linhas de `club_players` do clube em `ORDER BY id ASC FOR UPDATE` dentro da transação ACID e realiza o swap em 3 passos usando número temporário livre em `1..99`, preservando `UNIQUE(seasonId, clubId, shirtNumber)` e `CHECK(1..99)` com prova real de concorrência em `database-constraints.e2e-spec.ts`.
- **Autorização de escrita `SQD-AUT-01` correta:** `canUserEditClubSquad` restringe escrita ao técnico titular do clube ou `OWNER`/`ADMIN`, mantendo `COMMISSIONER` e rivais estritamente somente leitura em todos os 4 casos de uso de mutação.
- **Trava otimista (`version`) na prancheta e fila FIFO no frontend:** `saveWithVersion` filtra `WHERE id AND federationId AND seasonId AND clubId AND version = expectedVersion`; `create` traduz `P2002` para `409 SQUAD_TACTICS_VERSION_CONFLICT`; e `useFederationSquad` serializa mutações via `mutationQueueRef` + contador `fetchSeqRef` + `activeContextKeyRef` para evitar 409 falso em cliques rápidos e race conditions ao trocar clube/temporada.
- **`GET /squad` estritamente somente leitura e sem exposição de erro cru:** quando ainda não existe `SquadGamePlan` persistido, `GetClubSquadUseCase` sintetiza o plano em memória (`version: 0`) sem gravar no banco; `extractSquadApiError` traduz exclusivamente por `code` estável sem vazar `message` interno em erros `5xx`.
- **Acessibilidade sólida na estrutura principal:** `SquadHeader` implementa `tablist` com navegação por teclado (`ArrowLeft`/`ArrowRight`/`Home`/`End`), `SquadPitchCanvas`/`SquadRosterSidebar` evitam botões aninhados (usando botões irmãos de inspeção), e `SquadPageShell`/`SquadPlayerSheet` mantêm apenas uma região `aria-live` ativa por vez.

---

## 3. Achados Numerados (`A16-01`–`A16-17`)

### CRÍTICA

#### `A16-01` — Vitrine de mercado e camisas violam `MKT-LOA-01`, `MKT-TRF-02`, `FED-MEM-07` e `DRF-CFG-01`: permite listar atleta emprestado (`isOnLoan`), `for_loan` com empréstimos desativados, vitrine com mercado fechado, clube vago/congelado e mutações durante draft pendente/ativo
- **Severidade:** `CRÍTICA`
- **Camada:** `API + Domínio + Banco + UI`
- **Regra(s):** `MKT-LOA-01`, `MKT-TRF-02`, `FED-MEM-07`, `DRF-CFG-01`, `Premissa #18`
- **Arquivos e linhas:**
  - `apps/api/src/modules/squad/infrastructure/database/prisma/adapters/prisma-squad-federation-read.adapter.ts:143-173`
  - `apps/api/src/modules/squad/application/use-cases/update-player-transfer-listing/update-player-transfer-listing.use-case.ts:59-160`
  - `apps/api/src/modules/squad/application/use-cases/update-player-shirt-number/update-player-shirt-number.use-case.ts:62-176`
  - `apps/api/src/modules/squad/infrastructure/database/prisma/repositories/prisma-squad-game-plan.repository.ts:405-443`
  - `apps/api/src/modules/squad/application/dtos/squad-serialization.dto.ts:99-107`
  - `apps/web/app/app/federations/[federationId]/squad/_components/squad-contracts-view.tsx:387-405`
  - `apps/web/app/app/federations/[federationId]/squad/_components/squad-player-sheet.tsx:458-484`
- **Comportamento atual:**
  1. `PrismaSquadFederationReadAdapter.listSeasonsByFederation` (`lines 152-160`) **não seleciona `operationsConfig`** de `Season`.
  2. `UpdatePlayerTransferListingUseCase` (`lines 59-160`) aceita qualquer valor em `['none', 'for_sale', 'for_loan']` sem validar:
     - `operationsConfig.loansEnabled === false` (permite `for_loan` quando empréstimos estão desativados na federação);
     - `clubPlayer.isOnLoan === true` (`prisma-squad-game-plan.repository.ts:413-424` nem lê `isOnLoan` — permite ao clube destinatário colocar um jogador emprestado em `for_sale` ou `for_loan`!);
     - `operationsConfig.windowRegime === 'closed'` (permite `for_sale`/`for_loan` mesmo com mercado permanentemente fechado e sem Janela de Emergência ativa);
     - `player.isRetired === true` e `targetClub.isEconomyFrozen === true` (clube vago com economia congelada — `FED-MEM-07`);
     - concorrência: faz `findFirst` + `update` sem lock `FOR UPDATE`.
  3. Nem `UpdatePlayerTransferListingUseCase` (`lines 80-95`) nem `UpdatePlayerShirtNumberUseCase` (`lines 84-99`) verificam `deriveIsLiveDraftPending(activeSeason)` nem `DraftSession.status IN ('live', 'paused')` (ao contrário de `UpdateClubTacticsUseCase:97` e `SwitchActiveGamePlanUseCase:99`). Em federações com draft pós-deploy e jogadores pré-alocados, chamadas diretas `PATCH /shirt-number` ou `PATCH /transfer-listing` mutam `club_players` em paralelo à sala de draft!
  4. Na UI (`squad-contracts-view.tsx:387-405`, `squad-player-sheet.tsx:458-484`), o `<Select>` sempre exibe as 3 opções (`Inegociável`, `Lista de Venda`, `Empréstimo`) inclusive para jogadores com `player.isOnLoan === true`, porque `GetClubSquadResponseDto.season` nem sequer expõe `loansEnabled`, `windowRegime` ou `hasOpenEmergencyWindow`.
- **Comportamento esperado:**
  - Carregar `operationsConfig` em `SquadSeasonRecord` e checar `DraftSession.status IN ('live', 'paused')` + `deriveIsLiveDraftPending(activeSeason)` em **todos os 4** casos de uso de escrita de `squad`.
  - Em `UpdatePlayerTransferListingUseCase` (sob lock da linha em `club_players` lendo `isOnLoan`, `transferListing` e `player.isRetired`): bloquear `for_loan` se `loansEnabled === false`; bloquear `for_sale`/`for_loan` se `isOnLoan === true` ou `isRetired === true` ou se `windowRegime === 'closed'` sem janela de emergência aberta (`MKT-LOA-01`); permitir preparar a vitrine antes de uma `fixed_window` abrir; e bloquear vitrine em clube congelado (ver **D3**).
  - Expor política efetiva (`loansEnabled`, `windowRegime`, `canListForSale`, `canListForLoan`) no payload de `GET /squad` para a UI desabilitar/ocultar opções inválidas com motivo claro e impedir edição em jogadores emprestados.

---

#### `A16-02` — Quebra de `FED-MEM-02` (`hidePreDrawnRoster`): `GetClubSquadUseCase` mascara clubes já ocupados, continua mascarando rivais após draft ao vivo e bloqueia visualização até em temporadas encerradas
- **Severidade:** `CRÍTICA`
- **Camada:** `Domínio + API + UI + Testes`
- **Regra(s):** `FED-MEM-02`, `Premissa #20`
- **Arquivos e linhas:**
  - `apps/api/src/modules/squad/application/use-cases/get-club-squad/get-club-squad.use-case.ts:127-137`
  - `apps/api/src/shared/domain/federation/federation-visibility.policy.ts:14-48`
  - `apps/api/src/modules/squad/application/use-cases/squad.use-cases.spec.ts:288-303`
  - `apps/web/app/app/federations/[federationId]/squad/_components/squad-page-shell.tsx:419-424`
- **Comportamento atual:**
  1. `GetClubSquadUseCase:129` calcula `const isPreDrawnRoster = !isLiveDraftPending;`. Após a conclusão de qualquer **draft ao vivo** (`snake`, `position_snake`, `opening_auction` ou `balanced_auto + post_deploy`), `season.status` vira `'active'`, `isLiveDraftPending` vira `false` e `isPreDrawnRoster` passa a ser **`true`**! O mesmo ocorre em temporadas encerradas (`status === 'finished'`).
  2. `shouldMaskClubRoster` (`federation-visibility.policy.ts:24-48`) não recebe o estado de ocupação do clube (`hasManager` / `managerUserId !== null`), mascarando **qualquer clube diferente de `viewerClubId`**, inclusive clubes que já possuem técnico vinculado e estão disputando normalmente a temporada!
  3. Consequência: em qualquer federação `self_pick` com `hidePreDrawnRoster = true`, nenhum membro ou comissário consegue jamais visualizar o elenco ou formação de um clube rival durante a temporada ativa nem no histórico de temporadas encerradas.
  4. `squad.use-cases.spec.ts:288-303` testa justamente `club-2` (que possui `managerUserId: 'user-2'` em `status: 'active'`) esperando `isRosterMasked: true`, cristalizando o erro.
- **Comportamento esperado:**
  - Calcular `isPreDrawnRoster` estritamente como `draftConfig.draftMode === 'balanced_auto' && draftConfig.executionTiming === 'pre_deploy'` (e nunca em temporadas `finished`).
  - Evoluir a função pura compartilhada `shouldMaskClubRoster` para aceitar `isClubOccupied: boolean` (ou `managerUserId !== null`), mascarando **apenas clubes vagos** sob `self_pick + hidePreDrawnRoster = true` para não-admins (conforme `FED-MEM-02` / Premissa #20), revelando automaticamente qualquer clube assim que for assumido.
  - Atualizar a copy de `squad-page-shell.tsx:419-424` e os testes em `squad.use-cases.spec.ts`.

---

#### `A16-03` — Quebra de `FIN-VAL-01` e `Premissa #10` (`1..99`): `estimatePlayerReferenceValue` hardcoded em `pes6-squad.constants.ts`, piso OVR `40`/`60` em `pes6-salary.policy.ts` e piso `30`/`35`/`40` em `evaluatePlayerAtRole` que AUMENTA o OVR de atletas `< 40` fora de posição
- **Severidade:** `CRÍTICA`
- **Camada:** `Domínio + API + UI`
- **Regra(s):** `FIN-VAL-01`, `FIN-SAL-01`, `SQD-OVR-01`, `Premissa #10`, `Premissa #11`, `Premissa #16`, `Premissa #23`
- **Arquivos e linhas:**
  - `apps/api/src/shared/domain/pes6/pes6-squad.constants.ts:21-28` (+ `.spec.ts:8-17`)
  - `apps/api/src/modules/squad/application/dtos/squad-serialization.dto.ts:52, 154-160, 192`
  - `apps/api/src/modules/squad/application/use-cases/get-club-squad/get-club-squad.use-case.ts:292-298, 381`
  - `apps/api/src/shared/domain/pes6/pes6-salary.policy.ts:10-27, 74-126` (+ `.spec.ts`)
  - `apps/web/app/app/federations/[federationId]/squad/_components/squad-engine.ts:1166-1215`
  - `apps/web/app/app/federations/[federationId]/squad/_components/squad-contracts-view.tsx:136-152, 383-385`
  - `apps/web/app/app/federations/[federationId]/squad/_components/squad-player-sheet.tsx:561-568`
- **Comportamento atual:**
  1. `pes6-squad.constants.ts:21-28` hardcoda 5 faixas fixas (`1,5M..25M`) em `estimatePlayerReferenceValue`, invocada incondicionalmente por `resolveSquadPlayerMarketValue` sempre que `acquiredPrice === 0n`. O módulo `squad` ignora completamente `season.financesConfig.ovrReferenceValueEnabled` e `ovrReferenceValueTiers`: mesmo com a tabela OVR desligada (padrão = mercado livre), `/squad` inventa valores de mercado para todo o elenco e soma tudo no KPI *"Valor de Referência"*; e quando a federação customiza sua tabela no Passo 03, `/squad` continua mostrando valores hardcoded errados.
  2. `pes6-salary.policy.ts:26` fixa `minOverall: 60` nos defaults e `parseSharedOvrSalaryTiers:80` faz `readSafeInt(item, 'minOverall', 60, 40, 99)` — **corrompendo silenciosamente para `60`** qualquer faixa salarial configurada na faixa `1..39` (ex.: `1..59` vira `60..99`!) e usando fallback silencioso `20_000n` em buracos, violando as Premissas #10 (`1..99`) e #11 (`FIN-SAL-01`).
  3. Em `squad-engine.ts:1166-1215` (`evaluatePlayerAtRole`), as penalidades de posicionamento aplicam pisos fixos `40`, `35` e `30`:
     - Adaptado: `Math.max(40, player.overall - 2)`
     - Improvisado: `Math.max(40, player.overall - 6)`
     - Fora de posição: `Math.max(35, player.overall - 13)`
     - Goleiro ↔ linha: `Math.max(30, player.overall - 25)`
     Em um `.opt` editado com atletas amadores/retrô de OVR `25` (`1..99`), colocar o jogador **fora de posição ou improvisado** eleva seu `effectiveOverall` de `25` para **`40` (`delta = +15`)**, fazendo o algoritmo `applyBestLineupForCurrentFormation` escalar atletas de OVR baixo fora de posição de propósito!
- **Comportamento esperado:**
  - Remover o hardcode de `estimatePlayerReferenceValue`: resolver `marketValue` exclusivamente a partir de `acquiredPrice > 0n` ou, quando `ovrReferenceValueEnabled === true`, da tabela `ovrReferenceValueTiers` da federação; com tabela desligada e `acquiredPrice === 0n`, retornar `marketValue: null` (`"—"` / `"Livre"` na tabela e na ficha) e adotar no KPI a mesma abordagem híbrida validada na `A15` (Premissa #23).
  - Atualizar `pes6-salary.policy.ts` para aceitar `minOverall` em **`1..99`** (`DEFAULT_SHARED_OVR_SALARY_TIERS` cobrindo `1..99` sem buracos) e alinhar validação estrita sem corrupção silenciosa.
  - Corrigir os pisos em `evaluatePlayerAtRole` para `Math.max(1, player.overall - penalty)` (nunca maior que `player.overall`).

---

#### `A16-04` — Falhas graves multi-temporada em `modules/season`, `modules/squad` e `modules/club`: temporada `draft` futura sobrepõe temporada `active`, `FindActiveSeasonByFederationUseCase` retorna `finished`, histórico mistura técnico/auditoria/OVR atuais e ausência de ciclo de vida de virada (`SQD-ELE-03`)
- **Severidade:** `CRÍTICA`
- **Camada:** `Domínio + API + Banco + UI`
- **Regra(s):** `CMP-TEM-01`, `SQD-ELE-03`, `FED-CAD-01`, `FED-MEM-11`, `ADR 0003`
- **Arquivos e linhas:**
  - `apps/api/src/modules/squad/application/use-cases/get-club-squad/get-club-squad.use-case.ts:95-98, 284-308`
  - `apps/api/src/modules/squad/application/use-cases/update-club-tactics/update-club-tactics.use-case.ts:86-99`
  - `apps/api/src/modules/squad/application/use-cases/switch-active-game-plan/switch-active-game-plan.use-case.ts:87-101`
  - `apps/api/src/modules/squad/application/use-cases/update-player-shirt-number/update-player-shirt-number.use-case.ts:85-96`
  - `apps/api/src/modules/squad/application/use-cases/update-player-transfer-listing/update-player-transfer-listing.use-case.ts:81-92`
  - `apps/api/src/modules/squad/infrastructure/database/prisma/adapters/prisma-squad-federation-read.adapter.ts:143-248, 269-282`
  - `apps/api/src/modules/season/application/use-cases/find-active-season-by-federation/find-active-season-by-federation.use-case.ts:9-16`
  - `apps/api/src/modules/season/application/use-cases/find-active-seasons-by-federations/find-active-seasons-by-federations.use-case.ts:10-22`
  - `apps/api/src/modules/season/domain/repositories/season.repository.ts:1-10`
  - `apps/api/src/modules/season/domain/entities/season.entity.ts:1-160`
  - `apps/api/src/shared/domain/enums/federation-launch-mode.enum.ts:1-7`
  - `apps/web/app/app/federations/[federationId]/squad/_components/squad-engine.ts:904-982`
- **Comportamento atual:**
  1. **Seleção invertida de temporada ativa em todos os 5 use cases de `squad`:** `listSeasonsByFederation` ordena por `number DESC`. Se existir **Temporada 1 (`status: 'active'`)** e **Temporada 2 (`status: 'draft'`)** pré-criada (cenário já previsto no schema e no próprio `database-constraints.e2e-spec.ts:103-130`), a lista vem `[T2(draft), T1(active)]`. Os 5 use cases fazem `seasons.find((s) => s.status !== 'finished') ?? seasons[0]`, escolhendo **T2 (`draft`)** em vez de **T1 (`active`)** — trancando toda a operação de `/squad` da temporada em andamento com `SQUAD_DRAFT_PENDING`!
  2. **`FindActiveSeasonByFederationUseCase` e `FindActiveSeasonsByFederationsUseCase` (`modules/season`)**: delegam para `findLatestByFederation` (`ORDER BY number DESC`), retornando temporadas **`finished`** como se fossem ativas (quebrando chamadores em `onboarding`, `invites`, `club_draw` e `finance`).
  3. **Distorção de dados históricos ao consultar temporada encerrada (`?season=<T1>`):**
     - `PrismaSquadFederationReadAdapter.listSeasonClubs` (`lines 191-204`) consulta `federationMember.findMany({ where: { federationId, clubId: { not: null } } })` — exibindo o **técnico atual de T2** como se tivesse comandado o clube em T1, ignorando `club_manager_tenures`!
     - `listRecentSquadAuditLogs` (`lines 269-282`) filtra apenas `{ federationId, entityId: clubId, action: { in: SQUAD_AUDIT_ACTIONS } }`, **sem filtrar por `seasonId`**, misturando auditoria de T2 ao visualizar T1.
     - Em temporada `finished`, `GetClubSquadUseCase` serializa `player.overall` e `player.age` **atuais** (já evoluídos/envelhecidos em T2) nos KPIs e na tabela, enquanto `squad-engine.ts` (`mapApiPlayerToSquadPlayer`) **descarta completamente `closingOverall` e `closingAge`** enviados pelo wire DTO!
  4. **Ausência de ciclo de vida multi-temporada em `modules/season` + resíduo `draft_only`:** `Season` não possui métodos de transição (`activate()`, `finish()`), `SeasonRepository` não tem `findById`, `findActiveByFederation` nem `save`/transição, não existem casos de uso de `CloseSeason` (gravação de `closingOverall`/`closingAge`) nem `StartNextSeason` (carry-over de `ClubPlayer` + retorno automático de emprestados + cópia de `SquadGamePlan` conforme `SQD-ELE-03` / `ADR 0003`), e `FEDERATION_LAUNCH_MODES` ainda inclui `'draft_only'` (removido na `A11` / Premissa #19).
- **Comportamento esperado:**
  - Priorizar `seasons.find((s) => s.status === 'active') ?? seasons.find((s) => s.status === 'draft') ?? seasons[0]` nos casos de uso de `squad` e separar explicitamente `findActiveOrDraftSeason` vs `findLatestSeason` em `modules/season`.
  - Em temporada `finished`: resolver técnico histórico via `club_manager_tenures`, filtrar `recentAuditLogs` por `seasonId` (passando a gravar `seasonId` em todos os audit logs de `squad`), e exibir `closingOverall ?? overall` e `closingAge ?? age` em `GetClubSquadUseCase` e no frontend.
  - Remover `'draft_only'` de `FEDERATION_LAUNCH_MODES` e planejar os casos de uso de ciclo de vida de temporada (`ActivateSeason`, `CloseSeason`, `StartNextSeason`) na entrada da Fase 5/virada.

---

#### `A16-05` — Contradição estrutural de `activePlanId` vs layout 364B do PES 6 (`OPT-EXP-01`), destruição silenciosa de `cbOverlapStarterIndex` ao alternar planos e `422` ao trocar plano em estado virtual (`version === 0`)
- **Severidade:** `CRÍTICA`
- **Camada:** `Domínio + API + UI`
- **Regra(s):** `SQD-TAC-01`, `OPT-EXP-01`
- **Arquivos e linhas:**
  - `apps/api/src/shared/domain/pes6/pes6-tactics.constants.ts:6-14`
  - `apps/api/src/modules/squad/domain/entities/squad-game-plan.entity.ts:212-238`
  - `apps/api/src/modules/squad/domain/services/pes6-tactics.service.ts:294-311`
  - `apps/web/app/app/federations/[federationId]/squad/_components/use-federation-squad.ts:640-671`
  - `apps/web/app/app/federations/[federationId]/squad/_components/squad-engine.ts:302-323`
  - `apps/web/app/app/federations/[federationId]/squad/_components/squad-strategy-view.tsx:530-550`
- **Comportamento atual:**
  1. **Contradição semântica de `activePlanId` com o binário PES 6:** no bloco de 364 bytes do PES 6 (`docs/ai/opt-formato.md §6.2`), **não existe byte de `activePlanId`**: o jogo sempre entra em campo no **Slot 0 (`Normal`)**, e os Slots 1 (`Strategy Plan A`, código `10`) e 2 (`Strategy Plan B`, código `11`) são variações acionadas no controle durante a partida. Contudo, `PES6_GAME_PLAN_BINARY_INDEX` fixa `{ plan_a: 0, plan_b: 1, plan_c: 2 }` enquanto a UI/API apresenta `PATCH /tactics/active-plan` com o botão **"Ativar"** no Plano B/C e exibe `"Plano B • 4-3-3 A"` como plano ativo no cabeçalho — criando ambiguidade crítica na exportação `.opt` (o técnico acha que vai iniciar a partida no Plano B, mas o PES 6 abrirá no Plano A!).
  2. **Destruição silenciosa de `cbOverlapStarterIndex`:** em `SquadGamePlan.switchActivePlan` (`squad-game-plan.entity.ts:220-231`), se `cbOverlapStarterIndex = 2` (zagueiro no `plan_a`) e no `plan_b` o slot `2` for lateral (`RB`), simplesmente alternar para visualizar/editar o `plan_b` **zera permanentemente `cbOverlapStarterIndex` para `0`**, perdendo a configuração do `plan_a` mesmo voltando a ele depois!
  3. **Bug de `422` em plano virtual (`version === 0`):** em `use-federation-squad.ts:654-666` (`handleSwitchPlan`), quando `previous.version === 0`, o frontend envia `updateClubTactics` com `{ ...previous, activePlanId: planId }` **sem sanitizar `cbOverlapStarterIndex`** contra o plano destino. Se `plan_a` tinha `cbOverlapStarterIndex = 2` (CB) e `plan_b` não tem CB no slot 2, clicar em *"Plano B"* dispara **`422 INVALID_SQUAD_TACTICS_364B`** na primeira interação do usuário!
- **Comportamento esperado:**
  - Alinhar o contrato de `plan_a / plan_b / plan_c` com a exportação `.opt` (ver **D1** e **D2**): separar claramente **qual plano está aberto para edição na tela** vs **qual é o Plano Titular (`Normal`, Slot 0 do PES 6)**, e impedir que alternar de aba destrua silenciosamente `cbOverlapStarterIndex`.
  - Corrigir `handleSwitchPlan` para não enviar payload inválido quando `version === 0`.

---

### ALTA

#### `A16-06` — Lacunas de concorrência, N+1 de escrita em `syncClubPlayerOptSlots`, ausência de trava `<= 32` no SQL (`SQD-ELE-01`), falta de reconciliação de `SquadGamePlan` em transferências e colisão multi-temporada em `modules/club`
- **Severidade:** `ALTA`
- **Camada:** `Domínio + API + Banco`
- **Regra(s):** `SQD-ELE-01`, `SQD-ELE-03`, `SQD-TAC-01`, `consistencia-e-concorrencia`
- **Arquivos e linhas:**
  - `apps/api/src/modules/squad/infrastructure/database/prisma/repositories/prisma-squad-game-plan.repository.ts:116-125, 445-462`
  - `apps/api/src/modules/squad/application/use-cases/initialize-club-squad-game-plans/initialize-club-squad-game-plans.use-case.ts:78-99`
  - `apps/api/src/modules/squad/application/use-cases/update-club-tactics/update-club-tactics.use-case.ts:110-191`
  - `apps/api/src/modules/squad/squad.module.ts:34`
  - `apps/api/src/modules/club/infrastructure/database/prisma/repositories/prisma-club-player.repository.ts:68-86, 110-157`
  - `apps/api/src/modules/club/application/use-cases/club-queries/club-queries.use-case.ts:47-55`
- **Comportamento atual:**
  1. **N+1 writes + slots duplicados:** `syncClubPlayerOptSlots` (`lines 445-462`) executa até **32 `UPDATE` sequenciais** por salvamento de tática, sem `FOR UPDATE` em `club_players`, e não limpa `optSlotIndex` de registros fora de `orderedPlayerIds[0..31]`. Em `InitializeClubSquadGamePlansUseCase:78-99`, mesmo quando `createMany({ skipDuplicates: true })` ignora um plano já existente, `syncClubPlayerOptSlots` roda em seguida sobrescrevendo os slots do clube!
  2. **Zero limite `SQD-ELE-01` (`<= 32`) e unicidade de `optSlotIndex` no banco:** não há trigger/constraint em `club_players` bloqueando > 32 atletas por `(seasonId, clubId)` nem índice único parcial `(seasonId, clubId, optSlotIndex) WHERE optSlotIndex IS NOT NULL`.
  3. **Falta de reconciliação pós-saída de atleta:** `UpdateClubTacticsUseCase` não trava `club_players` contra transferências/saídas concorrentes durante a gravação do plano, e `SquadModule` só exporta `InitializeClubSquadGamePlansUseCase` — não há serviço de reconciliação para substituir automaticamente um titular removido de `club_players` (venda/empréstimo/aposentadoria). Se um titular sair do clube, `SquadGamePlan.starterPlayerIdsJson` fica com ID órfão, exibindo slot `"Vaga"` e bloqueando qualquer salvamento posterior com `422`.
  4. **Colisão multi-temporada em consultas de `modules/club`:** `PrismaClubPlayerRepository.getRosterStatsByClubIds` (`lines 68-86`) agrupa por `row.clubId` (ignorando `seasonId`) — se `seasonIds` incluir mais de uma temporada do mesmo clube, dobra `squadCount` e mistura overalls; `FindClubsByIdsUseCase` (`lines 47-55`) mapeia `seasonClubs` por `entry.clubId` sem `orderBy`, sobrescrevendo arbitrariamente quando há múltiplas temporadas; e `listSeasonPayrollPlayers` (`lines 110-157`) continua filtrando apenas `clubId: { in: clubIds }` sem contemplar cedidos `loanFromClubId` (`A15`).
- **Comportamento esperado:**
  - Substituir o loop N+1 de `syncClubPlayerOptSlots` por atualização em lote (`UPDATE ... FROM (VALUES ...)`) sob `FOR UPDATE` de `club_players`, limpar `optSlotIndex = NULL` de sobras e só sincronizar clubes cujo plano foi efetivamente criado em `InitializeClubSquadGamePlansUseCase`.
  - Adicionar índice único parcial para `(seasonId, clubId, optSlotIndex) WHERE optSlotIndex IS NOT NULL` e guarda de teto `<= 32` por `(seasonId, clubId)` no banco (`SQD-ELE-01`).
  - Prever e exportar `ReconcileClubGamePlanOnRosterChangeUseCase` em `SquadModule` antes da Fase 6 (Mercado/Treinos).
  - Corrigir chaves de agrupamento em `getRosterStatsByClubIds` / `FindClubsByIdsUseCase` para considerar `(seasonId, clubId)` (ou exigir 1 `seasonId` por federação).

---

#### `A16-07` — Omissão de `growthType` (Premissa #8) e `basePlayablePositions` (`TRN-POS-01`), ocultação de declínio negativo de OVR (`TRN-AGE-01`) e CTA enganoso do CT quando treinos/posições estiverem desativados
- **Severidade:** `ALTA`
- **Camada:** `Banco + API + UI`
- **Regra(s):** `SQD-PLY-01`, `TRN-POS-01`, `TRN-AGE-01`, `TRN-EVO-03`, `Premissa #8`, `Premissa #18`
- **Arquivos e linhas:**
  - `packages/database/prisma/schema.prisma:658-675`
  - `apps/api/src/modules/squad/domain/repositories/squad-game-plan.repository.ts:13-53`
  - `apps/api/src/modules/squad/infrastructure/database/prisma/repositories/prisma-squad-game-plan.repository.ts:192-260`
  - `apps/api/src/modules/squad/application/dtos/squad-serialization.dto.ts:24-64, 162-214`
  - `apps/web/types/squad.ts:122-160`
  - `apps/web/app/app/federations/[federationId]/squad/_components/squad-roster-sidebar.tsx:433-438`
  - `apps/web/app/app/federations/[federationId]/squad/_components/squad-contracts-view.tsx:355-359`
  - `apps/web/app/app/federations/[federationId]/squad/_components/squad-player-sheet.tsx:331-342, 534-550`
- **Comportamento atual:**
  1. `PrismaSquadGamePlanRepository.findClubRosterWithPlayers` carrega `include: { player: true }` (que já contém `p.growthType`), mas descarta o campo. Nem `SquadPlayerWireDto`, nem `SquadPlayerApi`, nem `SquadPlayerSheet` expõem a curva de evolução `growthType` do jogador (contrariando Premissa #8).
  2. `Player` em `schema.prisma` ainda não possui `basePlayablePositions` (`ADR 0003 §5`), impedindo o Raio-X de distinguir posições nativas do `.opt` de posições aprendidas em treino (`TRN-POS-01`).
  3. `squad-roster-sidebar.tsx:433-438` e `squad-contracts-view.tsx:355-359` condicionam `{ovrDelta > 0 && ...}`, escondendo quedas de OVR (`ovrDelta < 0`) causadas por envelhecimento (`TRN-AGE-01`), enquanto `squad-player-sheet.tsx:331-342` não exibe `ovrDelta` no badge principal de OVR nem exibe `shirtName` ou badge de `isRetired`.
  4. `squad-player-sheet.tsx:537` hardcoda `"Evolua atributos e posições no Centro de Treinamento"` com botão `"Ir ao CT"` mesmo quando `operationsConfig.trainingEnabled === false` ou `trainingAllowPositions === false` (e `squad-header.tsx:148-157` também mostra o atalho `"Treinos"` sem refletir o estado).
- **Comportamento esperado:**
  - Propagar `growthType` (com rótulo/categoria oficial da tabela a ser fechada na `A03`/Fase 5) e `basePlayablePositions` de `Player` até `SquadPlayerSheet`.
  - Renderizar deltas positivos (`+N`, verde) e negativos (`-N`, vermelho/terciário) de OVR na sidebar, tabela de contratos e ficha do jogador.
  - Expor `trainingEnabled` e `trainingAllowPositions` em `GetClubSquadResponseDto.season`, adaptando copy e visibilidade do CTA do CT na ficha e no cabeçalho.

---

#### `A16-08` — Resíduos de `releaseClause` (multa rescisória) ainda presentes em `schema.prisma`, `ClubPlayer`, `SquadPlayerWireDto` e frontend `/squad`
- **Severidade:** `ALTA`
- **Camada:** `Banco + Domínio + API + UI`
- **Regra(s):** `MKT-TRF-02`, `Premissa #7`, `Premissa #18`
- **Arquivos e linhas:**
  - `packages/database/prisma/schema.prisma:692`
  - `apps/api/src/modules/club/domain/entities/club-player.entity.ts:46, 66, 114-121, 196, 245-247`
  - `apps/api/src/modules/club/infrastructure/database/prisma/mappers/prisma-club-player.mapper.ts:24, 51`
  - `apps/api/src/modules/squad/domain/repositories/squad-game-plan.repository.ts:26`
  - `apps/api/src/modules/squad/infrastructure/database/prisma/repositories/prisma-squad-game-plan.repository.ts:212`
  - `apps/api/src/modules/squad/application/dtos/squad-serialization.dto.ts:60, 204-207`
  - `apps/web/types/squad.ts:157`
  - `apps/web/app/app/federations/[federationId]/squad/_components/squad-engine.ts:660, 980`
- **Comportamento atual:**
  - Conforme decidido nas Premissas #7 e #18 (*"Sem multa rescisória por enquanto; remover todos os resíduos de `releaseClause`"*), o campo `releaseClause` não tem UI nem regra de negócio, mas permanece acoplado ao modelo Prisma, à entidade `ClubPlayer`, ao mapper, ao `SquadPlayerWireDto`, aos tipos do frontend e ao `squad-engine.ts`.
- **Comportamento esperado:**
  - Remover `releaseClause` dos DTOs, contratos HTTP/Web, `SquadRosterPlayerRecord`, `ClubPlayer` e `schema.prisma` (via migração dedicada de limpeza antes da Fase 6, ou depreciação controlada).

---

#### `A16-09` — Rotas HTTP de `/squad` sem `@Throttle` nem validação UUID, `audit_log` da vitrine sem nome do atleta e sem `seasonId`, e 4 eventos de outbox órfãos (`A01`)
- **Severidade:** `ALTA`
- **Camada:** `API + Infra + Observabilidade`
- **Regra(s):** `PLT-AUD-01`, `seguranca-de-aplicacao`, `observabilidade-e-erros`
- **Arquivos e linhas:**
  - `apps/api/src/modules/squad/infrastructure/http/controllers/federation-squad.controller.ts:35-155`
  - `apps/api/src/modules/squad/infrastructure/http/dtos/squad.dto.ts:46-55`
  - `apps/api/src/modules/squad/application/use-cases/update-player-transfer-listing/update-player-transfer-listing.use-case.ts:119-148`
  - `apps/api/src/modules/squad/application/use-cases/update-player-shirt-number/update-player-shirt-number.use-case.ts:128-159`
  - `apps/api/src/modules/squad/infrastructure/database/prisma/adapters/prisma-squad-federation-read.adapter.ts:104-113`
- **Comportamento atual:**
  1. **Zero `@Throttle` nas 5 rotas de `FederationSquadController`:** em particular `PUT /tactics` dispara hoje até ~35 queries SQL por requisição (leitura de elenco + plano + update + até 32 `updateMany` + audit + outbox), permitindo amplificação de carga sem rate limit; além disso `@Param('clubId')`, `@Param('playerId')` e `GetClubSquadQueryDto` não aplicam `ParseUUIDPipe` / `@IsUUID()`.
  2. **Auditoria incompleta na vitrine e camisas:** `UpdatePlayerTransferListingUseCase` grava `before/after` apenas com `playerId` (sem `playerName` nem `seasonId`), e `formatSquadAuditSummary` (`lines 104-113`) exibe `"Status de mercado atualizado para 'À Venda'."` **sem identificar qual jogador foi listado!** `UpdatePlayerShirtNumberUseCase` também omite `seasonId` em `after`, e ambos usam `entityType: 'ClubPlayer'` com `entityId: targetClub.clubId` (em vez de manter `clubId` em `after` + `entityId` consistente com o tipo ou indexado por `clubId`).
  3. **4 eventos órfãos em `outbox_events`:** `SquadTacticsUpdated`, `SquadActivePlanSwitched`, `SquadShirtNumberUpdated` e `SquadTransferListingUpdated` são gravados no outbox sem nenhum consumidor registrado em `OutboxRelayService` (`A01`), acumulando linhas `PENDING` eternamente.
- **Comportamento esperado:**
  - Aplicar `@Throttle` apropriado em todas as rotas de `FederationSquadController` e validação estrita de UUID nos params/queries.
  - Incluir `playerName` e `seasonId` nos registros `audit_log` de vitrine, camisa e troca de plano, exibindo `"<Jogador> marcado como '<Status>'."` no resumo da auditoria.
  - Alinhar os 4 eventos de outbox à política de despacho/consumidores a ser consolidada a partir da `A01` (ou só enfileirar eventos com consumidor real).

---

#### `A16-10` — Lacunas de `CHECK` constraints no PostgreSQL e validações frouxas em `squad_game_plans`, `club_players`, `club_manager_tenures`, `clubs` e `seasons`
- **Severidade:** `ALTA`
- **Camada:** `Banco + Domínio`
- **Regra(s):** `SQD-TAC-01`, `SQD-ELE-03`, `FED-MEM-11`, `FED-CLB-01`, `CMP-TEM-01`, `migracoes-e-schema`
- **Arquivos e linhas:**
  - `packages/database/prisma/migrations/20261214163000_add_squad_game_plans_and_tactics/migration.sql:35-49`
  - `packages/database/prisma/migrations/20261213171000_consolidate_multi_season_foundation/migration.sql:405-443`
  - `packages/database/prisma/migrations/20261213182000_harden_foundation_constraints/migration.sql:25-27, 54-60`
  - `apps/api/src/modules/club/domain/entities/club-player.entity.ts:127-143`
  - `apps/api/src/modules/club/domain/entities/club-manager-tenure.entity.ts:88-100`
  - `apps/api/src/modules/club/domain/entities/club.entity.ts:57-62`
- **Comportamento atual:**
  1. `squad_game_plans_starters_array_check` usa `jsonb_array_length("starterPlayerIdsJson") <= 11` em vez de `= 11` (aceita array vazio `[]` ou incompleto no SQL!), e `plansJson` não verifica a existência obrigatória das chaves `'plan_a'`, `'plan_b'` e `'plan_c'` (`"plansJson" ?& array['plan_a','plan_b','plan_c']`).
  2. `club_players`: tanto `ClubPlayer` (`club-player.entity.ts:127-143`) quanto a constraint `club_players_loan_origin_required_check` (`NOT "isOnLoan" OR "loanFromClubId" IS NOT NULL`) **aceitam estado contraditório `isOnLoan = false` com `loanFromClubId != null`**.
  3. `club_manager_tenures`: tanto `club_manager_tenures_lifecycle_check` (`migration 20261213182000:54-60`) quanto `ClubManagerTenure` (`lines 88-100`) permitem mandato encerrado (`endedAt IS NOT NULL`) com `endReason IS NULL`; além disso, o SQL não valida `bindingOrigin IN ('self_pick','admin_assign','club_draw','club_invite')` nem `endReason IN (...)`.
  4. `seasons` não possui nenhum `CHECK` SQL para `status IN ('draft','active','finished')`, `launchMode IN ('open_registrations','active_season')`, `number >= 1` ou `rulesVersion >= 1`.
  5. `clubs` não possui `CHECK` SQL para `version >= 1`, `length(trim(name)) >= 1`, `abbreviation` (`Club.entity` aceita `2..5` chars vs `opt-formato.md §5.1` onde a sigla TLA do PES 6 tem no máximo 3 chars ASCII) nem validação de cor hexadecimal `#RRGGBB`.
- **Comportamento esperado:**
  - Criar migração aditiva de endurecimento: `jsonb_array_length = 11` + chaves `plan_a/b/c` em `squad_game_plans`; equivalência `("isOnLoan" = ("loanFromClubId" IS NOT NULL))` em `club_players` (e na entidade `ClubPlayer`); `endReason IS NOT NULL` + enums `bindingOrigin`/`endReason` em `club_manager_tenures` (e na entidade); `CHECK`s completos em `seasons` e `clubs`.

---

#### `A16-11` — Bugs táticos e de interação na prancheta (`squad-engine.ts`, `squad-pitch-canvas.tsx`, `squad-strategy-view.tsx`): `ASW (5)` duplicando líbero, teleporte silencioso em setor cheio, reset destrutivo para `4-4-2 A`, drag quebrado em telas touch e `CB Overlap` órfão
- **Severidade:** `ALTA`
- **Camada:** `UI + Domínio`
- **Regra(s):** `SQD-TAC-01`, `estados-de-interface`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/[federationId]/squad/_components/squad-engine.ts:1447-1495, 1580-1589`
  - `apps/web/app/app/federations/[federationId]/squad/_components/squad-pitch-canvas.tsx:664-710, 822-903`
  - `apps/web/app/app/federations/[federationId]/squad/_components/squad-strategy-view.tsx:314-354`
- **Comportamento atual:**
  1. **`ASW (5)` legado criando 2 líberos simultâneos:** `resolveValidPes6RoleForDrop` (`squad-engine.ts:1447-1450`) inclui `5` (`ASW`, role legado PES 5 apenas para leitura conforme `opt-chaves-e-tabelas.md §5.1`) logo após `4` (`CWP`), permitindo arrastar 2 defensores para trás e gerar dois `SW` (`4` e `5`) simultâneos — o backend também não bloqueia a criação ativa de `ASW (5)` quando `CWP (4)` já existe.
  2. **Teleporte silencioso ao atingir limite de setor:** em `resolveValidPes6RoleForDrop` (`lines 1479-1492`), se o usuário já possui 5 defensores (máximo PES 6) e arrasta um meio-campista para a defesa, o loop percorre `...Array.from({ length: 40 }, (_, i) => i + 1)`, pega o primeiro código livre permitido (`10 = DM`) e chama `webToPesCoordsForRole(10, webX, webY)`, **teleportando silenciosamente** o token para `X = 16` (`DMF`) com toast de sucesso em vez de informar que o setor `DEF` já está no limite de 5.
  3. **Reset destrutivo para `4-4-2 A`:** após arrastar um jogador mudando seu `roleCode`, `formationId` vira `'custom'`. Ao clicar em **"Resetar Posições"** (`resetActiveFormationPositions:1580-1589`), o motor descarta a formação original que estava sendo editada (ex.: `3-5-2 A` ou `5-3-2 A`) e substitui tudo por **`4-4-2 A`**.
  4. **Drag inutilizável em dispositivos touch/mobile e painel abaixo da dobra:** em `SquadPitchCanvas.tsx:664-678`, o botão arrastável no modo *"Posição & Setas"* não aplica `touch-none` (`touch-action: none`), fazendo o navegador rolar a página e disparar `pointercancel` ao arrastar verticalmente em celulares/tablets. Além disso, clicar em um titular no modo *"Posição & Setas"* abre o editor de setas (`SquadSlotInstructions`) lá no rodapé de um campo de ~866px de altura sem `scrollIntoView` ou popover contextual.
  5. **`CB Overlap` órfão:** em `SquadStrategyView.tsx:314-354`, o seletor de zagueiro surpresa fica sempre editável mesmo sem o código `6` em nenhum dos 4 botões rápidos (`○ × △ □`), e remover o código `6` mantém o badge `"CB"` ativo no gramado.
- **Comportamento esperado:**
  - Não gerar `ASW (5)` em novos reposicionamentos (reservar `5` apenas para compatibilidade de leitura de `.opt` legado).
  - Quando o setor alvo estiver cheio (`DEF=5`, `MID=6`, `ATT=5`) ou violar exclusividade lateral (`LWB`/`RWB`), retornar erro explicativo em vez de teleportar o atleta para outro setor.
  - Guardar a última formação-base escolhida (ou oferecer confirmação *"Resetar para preset..."*) para não destruir formações customizadas revertendo cegamente para `4-4-2 A`.
  - Adicionar `touch-none` no token quando `isPositionMode === true` e rolar/destacar o painel de setas ao selecionar um slot.
  - Sincronizar visual e funcionalmente `cbOverlapStarterIndex` com a presença do código `6` nos 4 botões rápidos (alinhado à **D2**).

---

### MÉDIA

#### `A16-12` — Contradição de classificação de `WB`/`LWB`/`RWB` (`DEF` vs `MID`), bug em `favouredSide === 'B'` ocultando o segundo flanco e `evaluatePlayerAtRole` ignorando lado preferido
- **Severidade:** `MÉDIA`
- **Camada:** `Domínio + UI`
- **Regra(s):** `SQD-PLY-01`, `SQD-TAC-01`, `fonte-unica-de-regras`
- **Arquivos e linhas:**
  - `apps/api/src/shared/domain/pes6/pes6-tactics.constants.ts:183-201`
  - `apps/api/src/shared/domain/pes6/pes6-player.constants.ts:86-102`
  - `apps/api/src/modules/squad/domain/services/pes6-tactics.service.ts:716-733`
  - `apps/web/lib/utils.ts:30, 121-125`
  - `apps/web/app/app/federations/[federationId]/squad/_components/squad-engine.ts:909-931, 1166-1215, 1992-2004`
- **Comportamento atual:**
  1. `PES6_ROLE_CODE_TABLE` e `pes6-tactics.service.ts:721` classificam `WB`/`LWB`/`RWB` como **`MID`** (fiel ao PES 6: `X ∈ 16..34`, conta em `MID 2..6` e em `midfieldRating`), enquanto `pes6-player.constants.ts:91` e `apps/web/lib/utils.ts:30,121` classificam `WB`/`LWB`/`RWB` como **`DEF`**. Consequência: um `SM` escalado em `LWB` recebe penalidade de `out_of_position (-13)` em `evaluatePlayerAtRole`, o atleta `WB` aparece no filtro `DEF` com badge azul de defensor enquanto soma no KPI `MEI` (`midfieldRating`).
  2. Em `mapApiPlayerToSquadPlayer` (`squad-engine.ts:913-931`), a linha `if (pos === apiPlayer.registeredPosition) continue;` executa **antes** do bloco `favouredSide === "B"`. Assim, um lateral/ala/ponta ambidestro cuja posição registrada é `SB` com `favouredSide = 'B'` ganha `position: 'RB'` e **perde `'LB'`** em `secondaryPositions` — na ficha *"Posições Compatíveis"* aparece só `RB`!
  3. `evaluatePlayerAtRole` converte tanto `LB` quanto `RB` para `'SB'` sem checar `preferredFoot`/`favouredSide`, atribuindo `Natural (0)` a um lateral esquerdo puro atuando na direita.
- **Comportamento esperado:**
  - Corrigir `mapApiPlayerToSquadPlayer` para adicionar o flanco oposto da posição registrada em `secondaryPositions` sempre que `favouredSide === 'B'` em `SB`/`SM`/`WB`/`WF`.
  - Alinhar a semântica de `WB`/`LWB`/`RWB` e de lado invertido em `evaluatePlayerAtRole` conforme decisão em **D4**.

---

#### `A16-13` — Elenco com `1..10` atletas bloqueia 100% da página (incluindo aba *"Elenco & Contratos"*), filtros não resetam ao trocar clube, `apiData.summary` fica stale e refetch completo só para atualizar auditoria
- **Severidade:** `MÉDIA`
- **Camada:** `UI`
- **Regra(s):** `estados-de-interface`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/[federationId]/squad/_components/squad-engine.ts:1046-1050`
  - `apps/web/app/app/federations/[federationId]/squad/_components/squad-page-shell.tsx:241, 266-268, 450-476`
  - `apps/web/app/app/federations/[federationId]/squad/_components/use-federation-squad.ts:360-385, 427-452, 813-907`
  - `apps/web/app/app/federations/[federationId]/squad/_components/squad-header.tsx:139-145`
- **Comportamento atual:**
  1. Quando um clube possui entre `1` e `10` atletas (`gamePlan === null`), `hydrateSquadStateFromApi` retorna `null` e `SquadPageShell` esconde todas as abas exibindo apenas o aviso *"Aguardando Provisionamento de 11 Atletas"*, impedindo consultar os jogadores já cadastrados, suas fichas ou salários na aba *"Elenco & Contratos"*.
  2. `selectClub` e `selectSeason` (`use-federation-squad.ts:360-385`) não limpam `searchQuery`, `positionFilter`, `lineupFilter` nem `sortKey` ao trocar de clube/temporada (e `SquadContractsView` mantém `search`/`categoryFilter` locais sem resetar ao mudar `squadState.clubId`).
  3. Após atualizar camisa ou vitrine (`lines 830-845, 886-905`), `apiData.summary` não é atualizado localmente e `refreshAuditLogsSilently` dispara um `GET /squad` completo (payload inteiro de 32 atletas + 52 atributos + 3 planos) apenas para extrair `recentAuditLogs` e descartar o resto.
  4. `SquadHeader.tsx:139-145` navega para `/finances` sem preservar `?club=${club.id}` (acoplamento inverso do `A15-15`), e `SquadPageShell.tsx:241` / `error.tsx` / `not-found.tsx` redirecionam para `/app/federations` (catálogo público) em vez de `/app/my-federations`.
- **Comportamento esperado:**
  - Liberar aba *"Elenco & Contratos"* (e ficha do atleta) mesmo quando `1 <= roster.length < 11`, restringindo o bloqueio `< 11` apenas às abas táticas (ver **D5**).
  - Resetar filtros locais ao trocar de clube/temporada, retornar a entrada de auditoria recém-criada na resposta das mutações (evitando `GET /squad` integral duplicado), propagar `?club=${club.id}` no botão *"Finanças"* e direcionar fallbacks para `/app/my-federations`.

---

#### `A16-14` — Duplicação de constantes/regras PES 6 (`fonte-unica-de-regras`), acoplamento interno `/market → /squad/_components`, drift de tipos (`expectedVersion?`), datas em UTC cru e formatação monetária divergente
- **Severidade:** `MÉDIA`
- **Camada:** `API + UI + Arquitetura`
- **Regra(s):** `fonte-unica-de-regras`, `contratos-de-api`, `PLT-TIM-01`, `tempo-dinheiro-e-unidades`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/[federationId]/squad/_components/squad-engine.ts:62-270, 2077-2090`
  - `apps/web/app/app/federations/[federationId]/squad/_components/squad-player-sheet.tsx:82`
  - `apps/web/app/app/federations/[federationId]/market/_components/{market-engine,position-visuals,auction-filters-sidebar}.ts`
  - `apps/web/types/squad.ts:253, 267`
  - `apps/web/app/app/federations/[federationId]/squad/_components/squad-strategy-view.tsx:82-87`
  - `apps/api/src/modules/club/application/use-cases/update-club-economy/update-club-economy.use-case.ts:54`
- **Comportamento atual:**
  1. ~300 linhas de constantes PES 6 (`PES6_ROLE_CODE_TABLE`, `PES6_FORMATION_PRESETS_RAW`, limites de setor/coordenadas, bitmask de setas) estão duplicadas entre backend e `squad-engine.ts` (com comentários `TODO(fonte-unica)`). Além disso, 3 arquivos de `/market/_components/` importam tipos diretamente de `/squad/_components/squad-engine.ts` (acoplamento transversal entre pastas privadas `_components`).
  2. `UpdateClubTacticsPayload.expectedVersion?` e `SwitchActiveGamePlanPayload.expectedVersion?` estão tipados como opcionais em `apps/web/types/squad.ts`, embora o backend DTO exija ambos como inteiros obrigatórios (`@IsInt()`).
  3. `formatAuditDate` (`squad-strategy-view.tsx:82-87`) fatia `iso.slice(0, 10)` diretamente em **UTC** (errando o dia à noite no Brasil) sem aplicar `Federation.timezone` (`PLT-TIM-01`) nem exibir ano/hora.
  4. `formatSquadCurrency` (`squad-engine.ts:2077-2090`) arredonda `1_500 → "2K"` e `999_900 → "1000K"` (inconsistente com a formatação monetária de `/finances` e do Wizard).
  5. `UpdateClubEconomyUseCase` (`update-club-economy.use-case.ts:54`) retorna `toClubSummaryDto(updated)` sem `SeasonClub`, expondo `seasonId: null` e `initialBudget: 0n` no DTO de retorno.
- **Comportamento esperado:**
  - Extrair constantes puras PES 6 (posições, roles 0..40, presets 31B, limites de camisa/elenco e tipos compartilhados `TacticalRoleCode`/`PlayerPreferredFoot`) para pacote compartilhado (`@repo/pes6-core` ou extensão do shared package) removendo acoplamentos entre `_components/`.
  - Tornar `expectedVersion: number` obrigatório em `apps/web/types/squad.ts`, formatar datas de auditoria no `Federation.timezone` (com ano/horário), unificar formatador monetário no frontend e tipar o retorno de `UpdateClubEconomyUseCase` sem `initialBudget: 0n` enganoso.

---

#### `A16-15` — Divergência semântica entre `summary.startersAverageOverall` da API e `kpiSummary.startingOverall` exibido na UI (e redundância de `summary` no payload `GET /squad`)
- **Severidade:** `MÉDIA`
- **Camada:** `API + UI`
- **Regra(s):** `contratos-de-api`, `fonte-unica-de-regras`
- **Arquivos e linhas:**
  - `apps/api/src/modules/squad/application/use-cases/get-club-squad/get-club-squad.use-case.ts:289-310, 377-390`
  - `apps/web/app/app/federations/[federationId]/squad/_components/squad-engine.ts:1969-2035`
- **Comportamento atual:**
  - `GetClubSquadUseCase` calcula `summary.startersAverageOverall` como média bruta de `player.overall` com 1 casa decimal (ex.: `81.4`), mas o frontend ignora 9 dos 10 campos de `apiData.summary` (usa só `maxRosterSize`) e exibe no cabeçalho (`OVR XI`) o cálculo local `kpiSummary.startingOverall`, que é a média inteira arredondada de `effectiveOverall` (penalizado por posição, ex.: `79`). Isso cria discrepância entre o contrato da API e o que aparece na tela (e entre somas em `BigInt` no servidor vs `number` no cliente).
- **Comportamento esperado:**
  - Padronizar a definição de `OVR XI` (exibir claramente quando for OVR efetivo tático vs OVR médio nominal) e evitar divergência entre `apiData.summary` e `kpiSummary`.

---

#### `A16-16` — Ausência de `acquiredPrice`, `shirtName`, ordenação de colunas e alerta de *PES 6 Safe Mode* (`< 16` atletas) em `SquadContractsView` e `SquadPlayerSheet`
- **Severidade:** `MÉDIA`
- **Camada:** `UI`
- **Regra(s):** `FIN-VAL-01`, `OPT-STR-01`, `docs/ai/opt-formato.md §5.3`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/[federationId]/squad/_components/squad-contracts-view.tsx:91-175, 290-415`
  - `apps/web/app/app/federations/[federationId]/squad/_components/squad-player-sheet.tsx:297-345, 553-577`
- **Comportamento atual:**
  - `SquadContractsView` não exibe o custo real de aquisição (`acquiredPrice` — crítico especialmente quando a tabela OVR está desligada, `FIN-VAL-01`), não permite ordenar colunas (fixo por OVR/camisa) e não exibe `shirtName` (nome na camisa exportado em ASCII uppercase no `.opt`) na ficha do atleta.
  - Não exibe aviso informativo quando o elenco tem entre `11` e `15` jogadores (abaixo da recomendação de `16` atletas do *Safe Mode* do PES 6 em `opt-formato.md §5.3`, que previne crashes no jogo em casos de lesões/expulsões).
- **Comportamento esperado:**
  - Exibir `acquiredPrice` (e diferenciar claramente de *Valor Ref. OVR* quando a tabela estiver ativa), mostrar `shirtName` no cabeçalho da ficha do atleta, adicionar ordenação básica na tabela de contratos e exibir aviso não-bloqueante quando `11 <= rosterCount < 16`.

---

### BAIXA

#### `A16-17` — Lacunas na suíte de testes de `squad`/`club`/`season` e ausência total de testes de hook/componentes em `/squad`
- **Severidade:** `BAIXA`
- **Camada:** `Testes (Backend + Frontend)`
- **Regra(s):** `testing-mandatory`, `padroes-de-teste`
- **Arquivos e linhas:**
  - `apps/api/src/modules/squad/application/use-cases/squad.use-cases.spec.ts`
  - `apps/api/src/modules/squad/infrastructure/squad-infrastructure.spec.ts`
  - `apps/api/src/modules/club/infrastructure/database/prisma/mappers/prisma-club.mapper.spec.ts`
  - `apps/web/app/app/federations/[federationId]/squad/_components/squad-engine.test.ts:193-199`
  - `apps/web/lib/squad.api.test.ts`
- **Comportamento atual:**
  1. `squad.use-cases.spec.ts` cristaliza o bug `A16-02` (mascaramento de clube ocupado em temporada ativa) e não testa `isLiveDraftPending`, `loansEnabled`, `windowRegime`, `isOnLoan`, nem o cenário `T1 active + T2 draft` (`A16-04`).
  2. `PrismaSquadGamePlanRepository.findClubRosterWithPlayers` (inclusive `parseAttributes99`, `parseAttributes8`, `assertEnum` e `loanFromClubName`) e dados corrompidos em `PrismaClubPlayerMapper` não possuem testes unitários.
  3. `squad-engine.test.ts:193-199` usa `status: "in_progress"` (status inexistente no backend; o canônico é `"active"`).
  4. Zero testes para `use-federation-squad.ts` (fila FIFO, rollback em `409`/`422`, `version === 0`, troca de contexto) e zero testes de componentes (`SquadPlayerSheet`, `SquadPitchCanvas`, `SquadContractsView`, `SquadStrategyView`, `SquadPageShell`).
- **Comportamento esperado:**
  - Corrigir fixtures/asserções que cristalizam bugs, cobrir todos os cenários de borda de `A16-01`..`A16-12` no backend e adicionar testes de hook + componentes críticos do frontend no Plano de Conserto.

---

## 4. Acoplamentos com Outras Seções

| Destino(s) | Acoplamento Identificado |
| :---: | :--- |
| `A01` | 4 eventos `Squad*` (`SquadTacticsUpdated`, `SquadActivePlanSwitched`, `SquadShirtNumberUpdated`, `SquadTransferListingUpdated`) enfileirados em `outbox_events` sem consumidor no `OutboxRelayService`. |
| `A02`, `A12`, `A13`, `A14`, `A15` | `shouldMaskClubRoster` (`federation-visibility.policy.ts`) compartilhada com `/dashboard`, `/onboarding`, `/invites` e `/finances` (precisa diferenciar `pre_deploy` e clubes vagos vs ocupados); `FindActiveSeasonByFederationUseCase` (`modules/season`) retorna temporada `finished`; `getRosterStatsByClubIds` / `FindClubsByIdsUseCase` (`modules/club`) colidem em múltiplas temporadas. |
| `A03`, `A19` | `growthType` e `basePlayablePositions` ausentes em `/squad` (dependem da tabela de curvas de `A03` e da migração de `TRN-POS-01`); CTA do CT em `SquadPlayerSheet` e acoplamento de tipos `market/_components → squad/_components/squad-engine.ts`. |
| `A08`, `A14`, `A15` | `estimatePlayerReferenceValue` hardcoded em `pes6-squad.constants.ts` e `pes6-salary.policy.ts` com piso OVR `40`/`60` impactam diretamente `finance`, `draft` e `squad`; link *"Finanças"* em `SquadHeader` omite `?club=`. |
| `A10`, `A19` | Regras de vitrine (`loansEnabled`, `windowRegime`, janela de emergência, bloqueio de `isOnLoan` e remoção de `releaseClause`) conectam Passo 04E (`A10`), `/squad` (`A16`) e `/market` (`A19`). |
| `A11` | `FEDERATION_LAUNCH_MODES` ainda contém `'draft_only'`; `InitializeClubSquadGamePlansUseCase` chamado por `DeployFederationUseCase` e `DraftRoomOrchestratorService`. |
| Fase 7 (`.opt`) | Decisão sobre `activePlanId` vs Slot 0 (`Normal`) / Slots 1–2 (`Strategy Plan A/B`) e `cbOverlapStarterIndex` define o mapeamento exato do exporter binário de 364 bytes (`OPT-EXP-01`). |

---

## 5. Dúvidas de Produto Específicas da `A16` (Para Validação)

> Apenas decisões ainda não cobertas pelas Premissas #1–#23 da Seção 3 do plano mestre.

1. **`D1` — Semântica de `Plano A / B / C` e `activePlanId` na exportação `.opt` (`A16-05`):**
   No binário de 364 bytes do PES 6, **não existe seletor de plano ativo**: o jogo sempre começa a partida no **Slot 0 (`Normal`)**, e os Slots 1 (`Strategy Plan A`, código `10`) e 2 (`Strategy Plan B`, código `11`) são acionados durante a partida. Hoje a tela permite clicar em *"Ativar Plano B"*, dando a impressão de que o time entrará jogando no Plano B.
   - **Opção A (Recomendada — 100% fiel ao PES 6):** fixar `Plano A = Normal (Titular da partida / Slot 0)`, `Plano B = Strategy Plan A (Slot 1)` e `Plano C = Strategy Plan B (Slot 2)`. Alternar entre A/B/C na prancheta apenas seleciona qual plano está sendo **editado/visualizado** (sem status enganoso de "Ativo" no B/C), oferecendo um botão explícito **"Tornar este o Plano Principal (Trocar com Plano A)"** caso o técnico queira que a formação do B/C vire a titular no `.opt`.
   - **Opção B:** manter `activePlanId` como "formação inicial escolhida" e, no momento da exportação `.opt`, o exporter colocar `activePlanId` no Slot 0 (`Normal`) e remanejar os outros dois para Strategy A/B.
2. **`D2` — Comportamento de `cbOverlapStarterIndex` entre os 3 planos e botões rápidos (`A16-05`, `A16-11`):**
   - **Opção A (Recomendada, alinhada à D1-A):** validar `cbOverlapStarterIndex` contra o **Plano Principal (`Normal` / Slot 0)** — sem zerar o zagueiro surpresa só porque o técnico abriu o Plano B/C para editar — e só exibir o badge `"CB"` no gramado / habilitar o seletor quando o código `6` (*CB Overlap*) estiver atribuído a algum dos 4 botões rápidos (`○ × △ □`).
   - **Opção B:** permitir configurar `cbOverlapStarterIndex` independentemente de o código `6` estar mapeado nos 4 botões rápidos, limpando apenas se o slot deixar de ser zagueiro no plano principal.
3. **`D3` — Escopo de edição do `owner`/`admin` em clubes vagos (`isEconomyFrozen = true`) (`A16-01`):**
   - **Opção A (Recomendada):** manter `owner`/`admin` autorizados a editar **táticas e camisas** de um clube vago (útil para ajustes pré-entrada ou exportação `.opt`), mas **bloquear vitrine (`for_sale`/`for_loan`)** enquanto o clube estiver vago/congelado (`FED-MEM-07`).
   - **Opção B:** bloquear 100% das edições em clube vago (inclusive táticas e camisas) até um técnico assumir.
4. **`D4` — Classificação de `WB`/`LWB`/`RWB` e penalidade de lado invertido (`LB` vs `RB`) em `evaluatePlayerAtRole` (`A16-12`):**
   - **4.1 (`WB`):** manter `WB` como `DEF` no Draft/filtros de elenco, mas tratar `WB/LWB/RWB` em `evaluatePlayerAtRole` como **posição ponte (`DEF` + `MID`)** (assim tanto `SB` quanto `SM` ficam *Improvisado `-6`* em vez de *Fora de Posição `-13`*, preservando as regras binárias `MID 2..6` e `X ∈ 16..34` do PES 6)? *(Recomendado: Sim.)*
   - **4.2 (Lado invertido):** manter `evaluatePlayerAtRole` fiel às 12 posições base do PES 6 (`SB` cobre `LB` e `RB` sem penalidade de flanco), **ou** aplicar um leve aviso/ajuste (ex.: `-2` *"Lado Oposto"*) quando `favouredSide !== 'B'` e o atleta joga no flanco contrário ao pé/lado preferido? *(Recomendado: manter fiel às 12 posições base com tag visual informativa de "Pé invertido" sem penalizar OVR artificialmente, ou `-2` se preferir penalizar.)*
5. **`D5` — Visualização de elenco com `1..10` atletas (`A16-13`):**
   - **Recomendada:** quando um clube tiver entre `1` e `10` atletas (e não estiver mascarado por `FED-MEM-02`), manter a aba **"Elenco & Contratos"** (e a ficha do atleta) acessível para consulta, exibindo o aviso de `< 11 atletas` apenas nas abas táticas (`Prancheta Tática` e `Tática & Bolas Paradas`). Confirma?

---

## 6. Decisões Validadas

> **Validado pelo dono do produto em 2026-12-23.** Todas as diretrizes abaixo entram como especificação fechada para o `docs/ai/plano-conserto.md`, passam a compor a Premissa #24 do plano mestre e orientam a exportação `.opt` da Fase 7 e as auditorias restantes (`A17`–`A19`).

1. **`D1` — Semântica Fiel ao PES 6 para Planos `A / B / C` (`A16-05`, `SQD-TAC-01`, `OPT-EXP-01`):**
   - **Opção (A) confirmada:** manter mapeamento fixo 1:1 com o bloco de 364 bytes do PES 6: **`Plano A` = sempre `Normal` (Slot 0, formação inicial da partida)**, **`Plano B` = `Strategy Plan A` (Slot 1, acionável via código `10`)** e **`Plano C` = `Strategy Plan B` (Slot 2, acionável via código `11`)**.
   - Na UI da prancheta, alternar entre as abas `A / B / C` apenas seleciona qual plano está aberto para **edição/visualização** (removendo o botão enganoso *"Ativar Plano B/C"* e a confusão de `activePlanId` como titular no `.opt`).
   - Oferecer ação explícita **"Tornar este o Plano Principal (Trocar com Plano A)"** que realiza o swap completo (formação, slots, setas, mentalidade e `teamSettings`) entre o plano em edição (`B` ou `C`) e o `Plano A (Normal)`, garantindo transparência total no `.opt` exportado.

2. **`D2` — Validação de `cbOverlapStarterIndex` no Plano Principal & Vínculo ao Código `6` (`A16-05`, `A16-11`, `SQD-TAC-01`):**
   - **Opção (A) confirmada:** validar `cbOverlapStarterIndex` estritamente contra o **Plano Principal (`Plano A / Normal`, Slot 0)** — jamais zerando o zagueiro surpresa apenas porque o técnico abriu `Plano B` ou `Plano C` para edição.
   - Vincular o seletor de Zagueiro Surpresa (`cbOverlapStarterIndex`) e o badge `"CB"` no gramado à presença do código **`6` (*CB Overlap*)** em ao menos um dos 4 botões rápidos (`○ × △ □`).

3. **`D3` — Escopo de Edição de `owner`/`admin` em Clubes Vagos (`isEconomyFrozen = true`) (`A16-01`, `SQD-AUT-01`, `FED-MEM-07`, `MKT-LOA-01`):**
   - **Opção (A) confirmada:** `owner` e `admin` continuam autorizados a editar **táticas 364B e numeração de camisas** de clubes vagos (permitindo preparação do elenco e exportação `.opt`), porém a **vitrine de mercado (`for_sale` / `for_loan`) permanece estritamente bloqueada** enquanto o clube estiver vago/congelado (`isEconomyFrozen = true`, `FED-MEM-07`).

4. **`D4` — Classificação de `WB`/`LWB`/`RWB` e Flanco Invertido em `evaluatePlayerAtRole` (`A16-12`, `SQD-PLY-01`, `SQD-TAC-01`):**
   - **4.1 Confirmado:** manter `WB` categorizado como **`DEF`** no Draft e nos filtros de elenco, mas tratá-lo em `evaluatePlayerAtRole` como **posição ponte (`DEF` + `MID`)**, fazendo com que tanto `SB` quanto `SM` sejam avaliados como **Improvisado (`-6`)** em `LWB`/`RWB` (em vez de *Fora de Posição `-13`*), preservando integralmente as regras binárias do PES 6 (`MID 2..6` e `X ∈ 16..34`).
   - **4.2 Confirmado:** em flanco invertido (ex.: `LB` canhoto atuando na `RB`, ou pontas/meias invertidos), manter **sem penalidade de OVR/encaixe** (100% fiel às 12 posições base do PES 6), exibindo apenas um **aviso visual discreto `"Pé invertido"`**.

5. **`D5` — Consulta de Clubes Temporariamente com `1..10` Atletas (`A16-13`, `SQD-ELE-01`, `SQD-TAC-01`):**
   - **Confirmado:** quando o clube estiver temporariamente com `1..10` atletas (e não estiver mascarado por `hidePreDrawnRoster`, `FED-MEM-02`), liberar a aba **"Elenco & Contratos"** e a ficha do atleta para consulta, restringindo o bloqueio de `< 11 atletas` exclusivamente às abas táticas (**"Prancheta Tática"** e **"Tática & Bolas Paradas"**). Todas as exigências mínimas de elenco para escalação, partidas e mercado seguem inalteradas.
