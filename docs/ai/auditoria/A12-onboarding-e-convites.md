# Micro-Auditoria `A12` — Onboarding (`self_pick`, `admin_assign`, trocas), Convites & Resgate (`/join/[code]`)

- **Status:** `validado`
- **Trilha:** T3 — Telas Pós-Deploy Já Integradas ao Backend (Ponta a Ponta)
- **Data da auditoria:** 2026-12-22
- **Regime:** Somente leitura de código (zero alterações em código de produção ou migrações)
- **Resumo de achados:** **17 achados** (`5 CRÍTICA` · `7 ALTA` · `4 MÉDIA` · `1 BAIXA`)

---

## 1. Escopo Auditado (Leitura Integral Linha a Linha)

### Backend — Domínio, Erros, Políticas & Serviços
- `apps/api/src/modules/federation/domain/enums/federation.enum.ts`
- `apps/api/src/modules/federation/domain/entities/federation-member.entity.ts`
- `apps/api/src/modules/federation/domain/entities/federation-invite.entity.ts`
- `apps/api/src/modules/federation/domain/entities/federation-invite-redemption.entity.ts`
- `apps/api/src/modules/federation/domain/entities/federation-join-request.entity.ts`
- `apps/api/src/modules/federation/domain/entities/club-preference-request.entity.ts`
- `apps/api/src/modules/federation/domain/entities/club-change-request.entity.ts`
- `apps/api/src/modules/federation/domain/services/roster-visibility.service.ts` (+ `.spec.ts`)
- `apps/api/src/modules/federation/domain/services/invite-code.service.ts` (+ `.spec.ts`)
- `apps/api/src/shared/domain/federation/federation-visibility.policy.ts` (+ `.spec.ts`)
- `apps/api/src/modules/federation/application/errors/{federation-onboarding.errors.ts,federation-invite.errors.ts,federation-invite-conflict.error.ts,federation-not-found.error.ts}`
- `apps/api/src/modules/club/domain/entities/club-manager-tenure.entity.ts`

### Backend — Controllers, DTOs, Casos de Uso & Repositórios Prisma
- `apps/api/src/modules/federation/infrastructure/http/controllers/{federation-onboarding.controller.ts,federation-invites.controller.ts,federation-invites-and-onboarding.controller.spec.ts}`
- `apps/api/src/modules/federation/infrastructure/http/dtos/{federation-onboarding.dto.ts,federation-invite.dto.ts,federation-invites-and-onboarding.dto.spec.ts}`
- `apps/api/src/modules/federation/application/use-cases/onboarding/{get-federation-onboarding.use-case.ts,claim-and-waitlist.use-case.ts,manage-club-preferences.use-case.ts,manage-join-requests.use-case.ts,manage-club-changes.use-case.ts,federation-onboarding.use-cases.spec.ts}`
- `apps/api/src/modules/federation/application/use-cases/invites/{invite-projection.helper.ts,create-federation-invite.use-case.ts,list-federation-invites.use-case.ts,preview-federation-invite.use-case.ts,redeem-federation-invite.use-case.ts,revoke-federation-invite.use-case.ts,rotate-federation-invite.use-case.ts,federation-invites.use-cases.spec.ts}`
- `apps/api/src/modules/federation/infrastructure/database/prisma/mappers/{prisma-federation.mapper.ts,prisma-federation-onboarding.mapper.ts}`
- `apps/api/src/modules/federation/infrastructure/database/prisma/repositories/{prisma-federation-member.repository.ts,prisma-federation-invite.repository.ts,prisma-federation-join-request.repository.ts,prisma-club-preference-request.repository.ts,prisma-club-change-request.repository.ts,prisma-federation-invite.repository.spec.ts,prisma-federation-onboarding.repositories.spec.ts}`
- Cross-check de fronteira: `apps/api/src/modules/club/application/use-cases/{update-club-economy/update-club-economy.use-case.ts,manage-club-tenure/manage-club-tenure.use-case.ts,club-queries/club-queries.use-case.ts}`, `apps/api/src/modules/club/infrastructure/database/prisma/repositories/{prisma-club.repository.ts,prisma-club-manager-tenure.repository.ts}`, `apps/api/src/modules/season/application/use-cases/find-active-season-by-federation/find-active-season-by-federation.use-case.ts`, `apps/api/src/modules/season/infrastructure/database/prisma/repositories/prisma-season.repository.ts`, `apps/api/src/modules/federation/application/use-cases/get-federation-dashboard/get-federation-dashboard.use-case.ts`, `apps/api/src/modules/federation/application/use-cases/list-user-federations/list-user-federations.use-case.ts`, `apps/api/src/shared/infrastructure/http/security.module.ts`, `apps/api/src/app.module.ts`

### Frontend — Onboarding, Convites, Resgate (`/join/[code]`) & Shared
- `apps/web/lib/federations.api.ts`
- `apps/web/app/app/federations/_shared/{club-assignment.ts,federation-invites.ts,federation-invites-store.ts}`
- `apps/web/app/app/federations/[federationId]/onboarding/{page.tsx,_components/use-club-onboarding.ts,_components/club-onboarding-shell.tsx,_components/self-pick-club-grid.tsx,_components/club-claim-confirm-dialog.tsx,_components/preference-selection-panel.tsx,_components/admin-assignment-board.tsx,_components/club-bound-success-view.tsx,_components/onboarding-status-sidebar.tsx,_components/onboarding-mock-data.ts}` *(excluindo `club-draw-lobby.tsx`, escopo da `A13`)*
- `apps/web/app/app/federations/[federationId]/invites/{page.tsx,_components/federation-invites-shell.tsx,_components/use-federation-invites.ts,_components/federation-invites-manager.tsx,_components/create-invite-modal.tsx}`
- `apps/web/app/app/federations/join/[code]/{page.tsx,_components/invite-redemption-shell.tsx}`
- Cross-check de fluxo de entrada: `apps/web/proxy.ts`, `apps/web/components/active-federation-provider.tsx`, `apps/web/hooks/use-auth-actions.ts`, `apps/web/app/(auth)/login/_components/login-form.tsx`, `apps/web/app/(auth)/signup/_components/create-user-form.tsx`

### Banco de Dados & Documentação
- `packages/database/prisma/schema.prisma` (`Federation`, `FederationMember`, `ClubManagerTenure`, `FederationInvite`, `FederationInviteRedemption`, `FederationJoinRequest`, `ClubPreferenceRequest`, `ClubChangeRequest`, `ClubDrawSession`, `ClubDrawCheckin`, `Season`)
- Migrações SQL: `20261207023855_add_federation_core_and_opt_snapshots`, `20261213171000_consolidate_multi_season_foundation`, `20261213182000_harden_foundation_constraints`, `20261214001000_add_onboarding_requests_and_club_draw`
- `docs/adr/0004-membros-onboarding-historico-tecnicos-e-convites.md`, `docs/ai/{plano-micro-auditoria.md,produto-e-dominio.md,catalogo-de-regras.md}`

---

## 2. Conformidades & Pontos Fortes Verificados

- **Separação limpa de tabelas de pedidos e histórico de mandatos (ADR 0004):** `federation_join_requests`, `club_preference_requests`, `club_change_requests`, `club_manager_tenures` e `federation_invite_redemptions` possuem modelagem relacional bem estruturada com `CHECK` constraints de ciclo de vida e índices únicos parciais no PostgreSQL (`one_pending_per_user`, `one_pending_per_member`, `club_manager_tenures_active_club_key`, `club_manager_tenures_active_member_key`, `federation_invites_active_club_locked_key`, `federation_invite_redemptions_inviteId_userId_key`).
- **Isolamento multi-tenant em federações privadas (`PLT-TEN-02`):** `GetFederationOnboardingUseCase`, `JoinFederationUseCase` e `ManageJoinRequestsUseCase.submit` retornam `404 FEDERATION_NOT_FOUND` para não-membros tentando acessar ou pedir entrada em federação `visibility = 'private'`, e o visitante em federação `public`/`request` recebe apenas metadados mínimos sem lista de membros ou pedidos privados.
- **Transições condicionais atômicas e incremento atômico de convites:** `updateMany` condicional em `status: 'pending'` (join/preference/change requests), `version` + `revokedAt: null` na revogação/rotação, e `incrementUsedCountAtomically` (sem `expectedVersion` no `WHERE` para suportar resgates concorrentes em convites multi-uso) demonstram cuidado real com concorrência.
- **Mapeamento centralizado de erros por `code` no frontend (`contratos-de-api`):** `extractOnboardingApiError` + `KNOWN_ONBOARDING_ERROR_MESSAGES` em `apps/web/lib/federations.api.ts` evita exibir mensagens cruas do servidor na UI, e os hooks (`useClubOnboarding`, `useFederationInvites`, `InviteRedemptionShell`) aplicam `requestSeqRef`, `isMountedRef` e `isMutatingRef` contra race conditions de render e duplo clique.

---

## 3. Achados Numerados (`A12-01`–`A12-17`)

### CRÍTICA

#### `A12-01` — Escalação de privilégio crítica na Central de Convites (`COMMISSIONER` → `ADMIN`), exposição de códigos `club_locked` e `canManageInvites` lido do store global + botão `"Criar Convite"` exibido a comissário
- **Severidade:** `CRÍTICA`
- **Camada:** `API + Domínio + UI`
- **Regra(s):** `FED-INV-03`, `PLT-TEN-01`, `seguranca-de-aplicacao`
- **Arquivos e linhas:**
  - `apps/api/src/modules/federation/infrastructure/http/controllers/federation-invites.controller.ts:39-49`
  - `apps/api/src/modules/federation/application/use-cases/invites/list-federation-invites.use-case.ts:191-214`
  - `apps/api/src/modules/federation/application/use-cases/invites/redeem-federation-invite.use-case.ts:301-314`
  - `apps/api/src/modules/federation/domain/entities/federation-member.entity.ts:212-231`
  - `apps/web/app/app/federations/[federationId]/invites/_components/federation-invites-manager.tsx:120-126, 422-431, 504-559`
- **Comportamento atual:**
  1. **Escalação de privilégio real (`COMMISSIONER` → `ADMIN`) e roubo de vaga `club_locked`:** `GET /federations/:federationId/invites` libera leitura para `COMMISSIONER` (`@FederationRoles(OWNER, ADMIN, COMMISSIONER)`), e `ListFederationInvitesUseCase` devolve o campo **`code` em texto claro** para **todos** os convites ativos — incluindo convites `kind: 'staff', targetRole: 'admin'` e convites `kind: 'club_locked'` destinados a terceiros. Na UI (`federation-invites-manager.tsx:504-559`), o comissário vê os botões *"Copiar Código"*, *"Copiar Link"* e *"Abrir Link de Resgate"*. Ao enviar `POST /invites/:code/redeem` com o código de um convite `staff (admin)`, `FederationMember.promoteStaffRole` promove o `COMMISSIONER` para **`ADMIN`** (ou, com um código `club_locked`, permite que um comissário sem clube assuma a vaga reservada para outro técnico!).
  2. **`canManageInvites` lido do store global (`ActiveFederationProvider`) em vez da resposta da API:** `federation-invites-manager.tsx:120-126` deriva `canManageInvites` de `useActiveFederation().memberships`. Em navegação direta para `/app/federations/[id]/invites` ou antes de `memberships` hidratar/revalidar (ex.: logo após virar `admin` por convite), um `owner`/`admin` enxerga temporariamente `"Somente leitura (Comissário)"` sem os controles de criação/rotação/revogação.
  3. **Botão `"Criar Convite"` exposto a comissário no empty state:** em `federation-invites-manager.tsx:422-431`, quando `filteredInvites.length === 0`, o botão `"Criar Convite"` é renderizado **sem checar `canManageInvites`**; o comissário abre o modal, preenche o formulário e recebe `403 INSUFFICIENT_FEDERATION_ROLE` no submit.
- **Comportamento esperado:**
  - Restringir `GET /federations/:federationId/invites` e a tela `/invites` exclusivamente a `OWNER` e `ADMIN` (ou, caso se opte por manter leitura para `COMMISSIONER`, mascarar totalmente códigos/links e omitir convites `staff (admin)` e `club_locked` — ver **Dúvida #1**).
  - Retornar explicitamente `actorRole` / `canManageInvites` no payload de `GET /federations/:id/invites` e condicionar também o CTA do empty state a `canManageInvites`.

---

#### `A12-02` — `hidePreDrawnRoster` mascara elencos rivais em temporada ativa após draft ao vivo (`isPreDrawnRoster = !deriveIsLiveDraftPending`), função duplicada em 3 lugares e bypass no Preview de Convite
- **Severidade:** `CRÍTICA`
- **Camada:** `Domínio + API + UI`
- **Regra(s):** `FED-MEM-02`, `fonte-unica-de-regras`
- **Arquivos e linhas:**
  - `apps/api/src/modules/federation/application/use-cases/onboarding/get-federation-onboarding.use-case.ts:19, 29, 256-257, 430-437`
  - `apps/api/src/modules/federation/application/use-cases/invites/list-federation-invites.use-case.ts:13, 17, 153, 163-170`
  - `apps/api/src/modules/federation/application/use-cases/invites/preview-federation-invite.use-case.ts:185-235`
  - `apps/api/src/modules/federation/application/use-cases/get-federation-dashboard/get-federation-dashboard.use-case.ts:15, 26, 236, 262-269`
  - `apps/api/src/modules/squad/application/use-cases/get-club-squad/get-club-squad.use-case.ts:18, 123-131`
  - `apps/api/src/modules/federation/domain/services/roster-visibility.service.ts:15-39`
  - `apps/api/src/shared/domain/federation/federation-visibility.policy.ts:25-69`
  - `apps/web/app/app/federations/_shared/club-assignment.ts:234-248`
- **Comportamento atual:**
  1. **Mascaramento falso em federações com Draft ao Vivo concluído:** em 4 use cases (`onboarding`, `invites`, `dashboard`, `squad`), o código calcula `const isPreDrawnRoster = !deriveIsLiveDraftPending(season)`. Como `deriveIsLiveDraftPending` retorna `false` assim que `season.status === 'active'` (pós-draft!), **`isPreDrawnRoster` vira `true` em toda federação cujo draft ao vivo (`snake`, `position_snake`, `opening_auction`, `balanced_auto + post_deploy`) já terminou!** Como o Passo 06 envia `hidePreDrawnRoster: true` por default em `self_pick` (visto na `A11-10`), todos os técnicos e comissários ficam vendo elencos rivais **mascarados para o resto da temporada ativa** em `/onboarding`, `/dashboard` e `/squad`!
  2. **Mascaramento permanente mesmo para clubes já ocupados ou após o técnico já ter clube:** mesmo em `balanced_auto + pre_deploy` legítimo, `shouldMaskClubRoster` não checa se o clube já possui técnico (`isOccupied`) nem se o `viewer` já está vinculado (`viewerClubId !== null`), ocultando elencos de clubes rivais já assumidos durante toda a temporada.
  3. **Duplicação tripla da regra:** `shouldMaskClubRoster` existe copiada em `roster-visibility.service.ts`, `federation-visibility.policy.ts` e `club-assignment.ts`; `deriveIsLiveDraftPending` está duplicada entre `list-user-federations.use-case.ts` e `federation-visibility.policy.ts`.
  4. **Inconsistência em `PreviewFederationInviteUseCase`:** o preview de convite (`GET /invites/:code`, linhas `185-235`) **nunca** chama `shouldMaskClubRoster` — expondo `targetClub.averageOvr` e `squadCount` mesmo sob `hidePreDrawnRoster = true` — e ainda devolve dados completos de `federation` e `targetClub` (`budget`, `averageOvr`, `squadCount`) mesmo quando o convite já está **`revoked`, `expired`, `exhausted` ou `club_occupied`** (inclusive em federações `visibility = 'private'`!).
- **Comportamento esperado:**
  - Unificar `shouldMaskClubRoster` e `deriveIsPreDrawnRoster(season)` em fonte única (`federation-visibility.policy.ts`, removendo `roster-visibility.service.ts` e a cópia de `deriveIsLiveDraftPending`).
  - `deriveIsPreDrawnRoster` deve inspecionar `season.draftConfig` (`draftMode === 'balanced_auto' && executionTiming === 'pre_deploy'`), jamais `!deriveIsLiveDraftPending`.
  - Definir o escopo exato da máscara (clube vago vs ocupado, membro sem clube vs já vinculado, e `preview` de `club_locked` — ver **Dúvida #2** e **Dúvida #4b**) e omitir `targetClub` / métricas sensíveis em `GET /invites/:code` quando `effectiveStatus !== 'active'`.

---

#### `A12-03` — Vazamento de eventos privados/administrativos (preferências, trocas, entradas e `seed` pré-lock) no `auditLog` de `/onboarding` para membros comuns + truncamento silencioso pré-filtro e ações faltando/mal mapeadas
- **Severidade:** `CRÍTICA`
- **Camada:** `API + Domínio`
- **Regra(s):** `PLT-TEN-01`, `PLT-AUD-01`, `FED-MEM-05`, `seguranca-de-aplicacao`
- **Arquivos e linhas:**
  - `apps/api/src/modules/federation/application/use-cases/onboarding/get-federation-onboarding.use-case.ts:170-219, 365-368, 572-591`
  - `apps/api/src/modules/federation/application/use-cases/invites/list-federation-invites.use-case.ts:106-109`
  - `apps/api/src/modules/federation/application/use-cases/invites/invite-projection.helper.ts:116-162`
- **Comportamento atual:**
  1. **Vazamento de dados privados para membros comuns (`member` e `commissioner`):** embora `GetFederationOnboardingUseCase` filtre `visiblePreferences` e `visibleChangeRequests` para mostrar ao membro comum apenas os próprios pedidos e esconda `joinRequests`, nas linhas `572-591` ele entrega **todos os `auditLogs` da federação sem filtro por papel**:
     - expõe `PREFERENCE_SUBMITTED`, `PREFERENCE_CANCELLED` e `PREFERENCE_REJECTED` de outros técnicos;
     - expõe `CLUB_CHANGE_REQUESTED`, `CLUB_CHANGE_CANCELLED` e `CLUB_CHANGE_REJECTED` (pedidos secretos de troca/saída de outros técnicos, inclusive com nome do clube desejado no `summary`!);
     - expõe `JOIN_REQUEST_APPROVED` e `JOIN_REQUEST_REJECTED` (decisões administrativas de entrada);
     - expõe **`CLUB_DRAW_SEED_UPDATED` com `metadata.seed` em texto claro (`line 588`) antes do sorteio travar**, quebrando a integridade do sorteio auditada na `A13`!
  2. **Ações faltando e mapeamento quebrado:** `JOIN_REQUEST_SUBMITTED` e `JOIN_REQUEST_CANCELLED` (gravadas por `ManageJoinRequestsUseCase`) estão **ausentes** de `ONBOARDING_AUDIT_ACTIONS` (`lines 198-219`). Além disso, `mapOnboardingAuditAction` (`lines 170-196`) cai em `default: return 'admin_assigned'` para 9 ações (`PREFERENCE_REJECTED`, `CLUB_DRAW_SEED_UPDATED`, `CLUB_CHANGE_*`, `MEMBER_JOINED`, `JOIN_REQUEST_*`).
  3. **Truncamento silencioso antes do filtro:** `GetFederationOnboardingUseCase:366` busca `limit: 30` e `ListFederationInvitesUseCase:108` busca `limit: 50` **sem filtrar por `actions` no SQL** — logo, após 30–50 lançamentos financeiros, alterações táticas ou picks de draft, o log de auditoria de `/onboarding` e `/invites` passa a retornar **vazio `[]`**!
- **Comportamento esperado:**
  - Suportar filtro `actions: string[]` diretamente em `ListFederationAuditLogsUseCase` / repositório Prisma antes do `LIMIT`.
  - Restringir eventos administrativos/privados (`JOIN_REQUEST_*`, `PREFERENCE_*`, `CLUB_CHANGE_*`, `CLUB_DRAW_SEED_UPDATED` pré-lock) a `OWNER`/`ADMIN` (para membros comuns, retornar apenas eventos públicos de vínculo efetivado ou os próprios eventos do membro, nunca `seed` pré-lock nem pedidos de terceiros).
  - Incluir `JOIN_REQUEST_SUBMITTED` / `JOIN_REQUEST_CANCELLED` e tipar explicitamente todas as ações sem fallback falso para `'admin_assigned'`.

---

#### `A12-04` — Concorrência / Lost Update em `FederationMember.update`, `compactWaitlistPositions` sem lock, ressurreição de convites `club_locked` antigos e ausência de bloqueio em temporada `finished` ou Draft `in_progress`
- **Severidade:** `CRÍTICA`
- **Camada:** `Domínio + API + Banco`
- **Regra(s):** `FED-MEM-03`, `FED-MEM-06`, `FED-MEM-10`, `FED-MEM-11`, `FED-INV-01`, `CMP-TEM-01`, `consistencia-e-concorrencia`
- **Arquivos e linhas:**
  - `apps/api/src/modules/federation/infrastructure/database/prisma/repositories/prisma-federation-member.repository.ts:79-103, 250-284`
  - `apps/api/src/modules/federation/application/use-cases/onboarding/claim-and-waitlist.use-case.ts:117-146, 372-379`
  - `apps/api/src/modules/federation/application/use-cases/onboarding/manage-club-preferences.use-case.ts:394-475`
  - `apps/api/src/modules/federation/application/use-cases/onboarding/manage-club-changes.use-case.ts:42-154, 224-380, 433-517`
  - `apps/api/src/modules/federation/application/use-cases/invites/redeem-federation-invite.use-case.ts:262-265, 308-314`
  - `apps/api/src/modules/season/application/use-cases/find-active-season-by-federation/find-active-season-by-federation.use-case.ts:12-16`
  - `apps/api/src/modules/season/infrastructure/database/prisma/repositories/prisma-season.repository.ts:33-44`
  - `apps/api/src/modules/federation/infrastructure/database/prisma/repositories/prisma-federation-invite.repository.ts:144-164`
- **Comportamento atual:**
  1. **Lost Update em `PrismaFederationMemberRepository.update`:** `federation_members` não possui coluna `version` nem lock `FOR UPDATE` por membro; `update()` sobrescreve todas as colunas (`clubId`, `role`, `status`, `bindingOrigin`, `waitlistPosition`). Se um técnico na fila de espera clicar em `claimClub` (ou receber `assignClub`) ao mesmo tempo em que `leaveWaitlist` ou `enterWithoutClub` ou um resgate `staff` executa, a 2ª transação pode **sobrescrever `clubId` de volta para `null`** (ou rebaixar `role` de volta para `'member'`), deixando um clube descongelado com `ClubManagerTenure` aberto e sem nenhum `FederationMember` apontando para ele!
  2. **`compactWaitlistPositions` sem `lockFederationForWaitlist`:** `joinWaitlist` e `leaveWaitlist` serializam via `SELECT id FROM federations ... FOR UPDATE`, mas `ClaimClubUseCase:143`, `enterWithoutClub:375`, `assignClubToMember:472` e `RedeemFederationInviteUseCase:263, 309` chamam `compactWaitlistPositions` **sem adquirir esse lock**, criando corrida com entradas/saídas simultâneas da fila FIFO.
  3. **Ressurreição silenciosa de convite `club_locked` antigo + travamento do índice parcial (`FED-INV-01`):** quando um clube com convite `club_locked` ativo (sem expiração) é ocupado por `self_pick`, `admin_assign` ou `club_change`, o convite permanece com `revokedAt = null` e `usedCount = 0` (status efetivo `club_occupied`). Se o técnico sair desse clube semanas depois (`unassignMemberClub` ou liberação aprovada), **o convite antigo ressuscita automaticamente como `active`** — permitindo que quem tinha o link antigo tome o clube sem autorização e bloqueando o admin de criar um novo `club_locked` por causa do índice parcial `federation_invites_active_club_locked_key`!
  4. **`FindActiveSeasonByFederationUseCase` aceita temporada `finished` + revisão de pedidos de temporada antiga:** `findActiveSeasonByFederationUseCase.execute` delega para `seasonRepository.findLatestByFederation`, que retorna a última temporada **mesmo com `status = 'finished'`**! Assim, `claim`, `waitlist`, `club-preferences`, `club-changes` e `club_locked` redeem criam vínculos e mandatos em uma temporada já encerrada. Além disso, `ManageClubPreferencesUseCase.review` e `ManageClubChangesUseCase.review` nunca conferem `existing.seasonId === activeSeason.id`, permitindo aprovar pedidos órfãos de uma temporada anterior.
  5. **Sem bloqueio durante Draft ao Vivo (`IN ('live', 'paused')`) e sem hierarquia `admin` vs `owner`:** `ManageClubChangesUseCase` (`submit`, `review`, `unassignMemberClub`) e `ClaimClubUseCase` não verificam se há uma `DraftSession` ativa (`status IN ('live', 'paused')` — *retificado na `A14`*, permitindo trocar/liberar clube no meio de um draft/leilão de abertura em andamento!), e `unassignMemberClub` permite que um `admin` desvincule o clube do `owner`.
- **Comportamento esperado:**
  - Adicionar controle de concorrência em `federation_members` (`version` otimista ou `SELECT ... FOR UPDATE` na linha do membro dentro das mutações transacionais) e exigir `lockFederationForWaitlist` em **todos** os caminhos que alteram/compactam a fila.
  - Definir política de reserva ou auto-revogação de convites `club_locked` quando o clube for ocupado por outra via (**Dúvida #3a**).
  - Fazer `FindActiveSeasonByFederationUseCase` retornar apenas temporada não-encerrada (`status IN ('draft', 'active')`) — ou criar método dedicado para consulta histórica — e validar `existing.seasonId === activeSeason.id` nas revisões de pedidos.
  - Bloquear mutações destrutivas de vínculo durante `DraftSession.status IN ('live', 'paused')` e validar hierarquia `admin` vs `owner` (**Dúvida #5c**).

---

#### `A12-05` — Membro já filiado queima `usedCount` em convites `general`/`staff`, resgate não cancela `FederationJoinRequest` pendente e ausência de rate limit (`@Throttle`) nos endpoints de convite e entrada
- **Severidade:** `CRÍTICA`
- **Camada:** `API + Domínio + UI`
- **Regra(s):** `FED-INV-02`, `FED-INV-05`, `FED-INV-06`, `FED-MEM-12`, `seguranca-de-aplicacao`
- **Arquivos e linhas:**
  - `apps/api/src/modules/federation/application/use-cases/invites/redeem-federation-invite.use-case.ts:122-145, 286-399`
  - `apps/api/src/modules/federation/infrastructure/http/controllers/federation-invites.controller.ts:120-152`
  - `apps/api/src/modules/federation/infrastructure/http/controllers/federation-onboarding.controller.ts:57-149`
  - `apps/web/app/app/federations/join/[code]/_components/invite-redemption-shell.tsx:665-895`
  - `apps/api/src/app.module.ts:24-48`
- **Comportamento atual:**
  1. **Membro já filiado queima `usedCount` sem efeito:** em `RedeemFederationInviteUseCase:286-347`, `incrementUsedCountAtomically` executa **antes** de verificar se `existingMember` já faz parte da federação. Se um membro (ou até o próprio `owner` testando o link!) resgata um convite `general` com `maxUses = 5` (ou `1`), o servidor **consome 1 uso**, grava `federation_invite_redemptions` e `INVITE_REDEEMED`, e não muda nada em `existingMember`! O mesmo ocorre em convite `staff` quando `existingMember` já possui cargo igual ou superior (`owner`, `admin` ou `commissioner` em convite `commissioner`). Na UI (`invite-redemption-shell.tsx:860-895`), o botão `"Aceitar Convite e Continuar"` permanece habilitado mesmo com `viewer.isMember === true`!
  2. **`FederationJoinRequest` pendente fica órfão após resgate de convite:** diferentemente de `JoinFederationUseCase:127-135` (que cancela eventual pedido de entrada pendente ao filiar), `RedeemFederationInviteUseCase` **nunca cancela** um `FederationJoinRequest` pendente do usuário ao resgatar convite `general`, `club_locked` ou `staff`, deixando o pedido fantasma travado na fila do admin.
  3. **Auditoria imprecisa no resgate:** `INVITE_REDEEMED` (`lines 368-375`) grava `before: { usedCount: invite.usedCount }, after: { usedCount: invite.usedCount + 1 }` lidos antes do incremento atômico (stale sob concorrência); `CLUB_INVITE_CLAIMED` (`line 395`) hardcoda `before: { isEconomyFrozen: true }` em vez de `targetClub.isEconomyFrozen`.
  4. **Zero rate limit (`@Throttle`) em rotas enumeráveis/sensíveis:** `GET /invites/:code`, `POST /invites/:code/redeem`, `POST /federations/:id/join`, `POST /federations/:id/join-requests` e `GET /federations/:id/onboarding` não possuem rate limit (e `AppModule` não configura `ThrottlerModule`), expondo os códigos de convite (`LGCY-XXXX-XXXX`) a brute-force/enumeração por qualquer conta autenticada.
- **Comportamento esperado:**
  - Bloquear/curto-circuitar resgate de `general` por usuário já membro e de `staff` por usuário que já detém papel igual ou superior **sem incrementar `usedCount`** (e refletir o estado diretamente na UI de `/join/[code]` — ver **Dúvida #4a**).
  - Cancelar automaticamente eventual `FederationJoinRequest` pendente do usuário na mesma transação do resgate.
  - Aplicar `@Throttle` dedicado em `GET /invites/:code`, `POST /invites/:code/redeem` e endpoints de filiação/entrada, e retornar o `usedCount` atualizado pelo banco no log de auditoria.

---

### ALTA

#### `A12-06` — Fluxo `admin_assign` incompleto: sem lista de membros sem clube na API/UI para atribuição direta (`POST /members/:memberId/assign-club`), waitlist hardcoda `vacantClubs[0]` e aba admin de clubes fica travada
- **Severidade:** `ALTA`
- **Camada:** `API + UI`
- **Regra(s):** `FED-MEM-04`, `FED-MEM-06`, `FED-MEM-09`
- **Arquivos e linhas:**
  - `apps/api/src/modules/federation/application/use-cases/onboarding/get-federation-onboarding.use-case.ts:120-163`
  - `apps/web/app/app/federations/[federationId]/onboarding/_components/admin-assignment-board.tsx:458-522`
  - `apps/web/app/app/federations/[federationId]/onboarding/_components/club-onboarding-shell.tsx:859-875`
  - `apps/api/src/modules/federation/application/use-cases/onboarding/manage-club-preferences.use-case.ts:323-390`
- **Comportamento atual:**
  1. **Zero UI para `POST /members/:memberId/assign-club` para membros sem pedido:** `GetFederationOnboardingResponse` (`get-federation-onboarding.use-case.ts:120-163`) **não expõe a lista de membros sem clube** (`unassignedMembers`). Como consequência, `AdminAssignmentBoard` só permite atribuir clubes a quem enviou `club_preference_request` ou entrou na `waitlist`. No modo `admin_assign`, um membro recém-filiado que não enviou preferência — **inclusive o próprio `owner` ou `admin` que queira assumir um clube!** — não pode receber clube diretamente pelo painel do organizador.
  2. **Promoção da Fila de Espera hardcoda `vacantClubs[0]`:** em `admin-assignment-board.tsx:497-516`, o botão `"Promover p/ {vacantClubs[0].abbreviation}"` força sempre o primeiro clube da lista ordenada alfabeticamente, sem seletor para o admin escolher qual clube vago atribuir ao membro da fila.
  3. **Aba `"Clubes & Dinâmica"` na visão Organizador (`admin_assign`) bloqueia ações:** `club-onboarding-shell.tsx:859-875` renderiza `SelfPickClubGrid` com `allowClaim={false}`, deixando todos os clubes vagos com botão desabilitado `"Atribuição pela Comissão"` e sem opção para o organizador atribuir um técnico diretamente a partir do card do clube.
  4. **`assignClubToMember` ignora modo/check-ins de `club_draw`:** `ManageClubPreferencesUseCase.assignClubToMember` aceita qualquer modo de federação, mas não limpa eventual `club_draw_checkins` se o membro receber clube manualmente enquanto uma sessão de `club_draw` está em `lobby`.
- **Comportamento esperado:**
  - Retornar `unassignedMembers` (apenas para `OWNER`/`ADMIN`) em `GET /federations/:id/onboarding`.
  - Adicionar seção de **Atribuição Direta** em `AdminAssignmentBoard` (ou seletor de membro nos cards vagos na visão Organizador) + seletor de clube vago em cada item da **Fila de Espera FIFO** (substituindo `vacantClubs[0]`).
  - Limpar eventual check-in pendente de `club_draw` quando um membro receber clube por atribuição direta.

---

#### `A12-07` — `enterWithoutClub` não persiste para `member`, oculta card de `staff` quando `allowSpectatorOrAdminWithoutClub = false` (`FED-MEM-09`), exclui `owner` do banner e direciona CTAs para o protótipo `/market`
- **Severidade:** `ALTA`
- **Camada:** `Domínio + API + UI`
- **Regra(s):** `FED-MEM-09`, Premissa #19, `estados-de-interface`
- **Arquivos e linhas:**
  - `apps/api/src/modules/federation/application/use-cases/onboarding/claim-and-waitlist.use-case.ts:342-403`
  - `apps/web/app/app/federations/[federationId]/onboarding/_components/use-club-onboarding.ts:201-212`
  - `apps/web/lib/federations.api.ts:515, 1209-1212`
  - `apps/web/app/app/federations/[federationId]/onboarding/_components/onboarding-status-sidebar.tsx:246-298`
  - `apps/web/app/app/federations/[federationId]/onboarding/_components/club-onboarding-shell.tsx:683`
  - `apps/web/app/app/federations/[federationId]/onboarding/_components/preference-selection-panel.tsx:194`
- **Comportamento atual:**
  1. **Estado efêmero para `member`:** `ManageWaitlistAndSpectatorUseCase.enterWithoutClub:369-384` não altera nenhuma coluna de `federation_members` quando o `member` está `unassigned` (apenas grava `audit_log`). No frontend (`use-club-onboarding.ts:207-211`), `enteredWithoutClub` depende de um `useState(false)` local (`enteredWithoutClubSession`) — ao dar F5 ou trocar de página, o estado de acesso sem clube desaparece. Além disso, `mapDashboardApiToScenarioAndMetadata:515` marca `initialEnteredWithoutClub: status === "unassigned"`, enquanto `mapOnboardingApiToScenario:1212` marca `status === "staff"` (definições opostas!).
  2. **Card oculto para `staff` quando `allowSpectatorOrAdminWithoutClub = false`:** `onboarding-status-sidebar.tsx:247` condiciona o card *"Admin ou Modo Leitura"* a `policy.allowSpectatorOrAdminWithoutClub && currentMemberClubId === null` — escondendo o card inclusive para **`owner`, `admin` e `commissioner`** quando o toggle está desligado, contrariando o backend (`!member.isStaffRole`), a `FED-MEM-09` e a Premissa #19.
  3. **`owner` sem clube excluído do banner de Staff:** `use-club-onboarding.ts:201-206` calcula `grantedStaffRole` apenas para `role === 'admin' || role === 'commissioner'`, omitindo `owner` sem clube no passo 02 (`step2StatusLabel`) e no banner informativo (`club-onboarding-shell.tsx:683`).
  4. **CTAs apontando para protótipo `/market`:** tanto `onboarding-status-sidebar.tsx:277` (*"Explorar Mercado (Leitura)"*) quanto `preference-selection-panel.tsx:194` (*"Navegar em Modo Leitura"*) redirecionam o técnico para `/app/federations/[id]/market` (tela ainda protótipo mock da `A19`!) em vez do Painel da Federação (`/app`).
- **Comportamento esperado:**
  - Persistir escolha de acesso sem clube para `member` (ex.: status dedicado `spectator` — ver **Dúvida #5b**), unificando o contrato entre `/dashboard` e `/onboarding`.
  - Exibir o card de gestão/leitura sem clube sempre para `owner`/`admin`/`commissioner` (mesmo com `allowSpectatorOrAdminWithoutClub = false`), atualizar a copy da sidebar deixando explícito que a restrição vale apenas para `member` (Premissa #19), incluir `owner` no indicador de staff sem clube e redirecionar CTAs de leitura para o Painel da Federação (`/app`).

---

#### `A12-08` — Beco sem saída e copy enganosa em federação pública lotada + furo de fila FIFO em `self_pick` e sobreposição `waitlist` × `preferenceRequest`
- **Severidade:** `ALTA`
- **Camada:** `Domínio + API + UI`
- **Regra(s):** `FED-MEM-01`, `FED-MEM-03`, `FED-MEM-04`, `FED-MEM-06`
- **Arquivos e linhas:**
  - `apps/api/src/modules/federation/application/use-cases/onboarding/manage-join-requests.use-case.ts:75-165`
  - `apps/api/src/modules/federation/application/use-cases/onboarding/claim-and-waitlist.use-case.ts:74-146, 200-290`
  - `apps/api/src/modules/federation/application/use-cases/onboarding/manage-club-preferences.use-case.ts:60-150`
  - `apps/web/app/app/federations/[federationId]/onboarding/_components/club-onboarding-shell.tsx:297-315`
- **Comportamento atual:**
  1. **Copy enganosa e beco sem saída em federação pública lotada:** em `club-onboarding-shell.tsx:297-305`, quando `visibility === 'public'` e `stats.vacantClubs === 0`, a tela de Etapa 01 ainda promete *"você acessará imediatamente o lobby ... para escolher ou disputar seu clube"*. Pior: se `allowWaitlistWhenFull === false` e `allowSpectatorOrAdminWithoutClub === false`, `JoinFederationUseCase` permite a filiação normalmente e o membro cai em `/onboarding` com 0 clubes livres, sem botão de fila de espera e sem botão de continuar sem clube — um **beco sem saída total**.
  2. **Fila de espera FIFO furada em `self_pick`:** quando uma vaga abre (`unassignMemberClub` ou liberação aprovada) enquanto há técnicos aguardando na fila de espera FIFO (`waitlist`), `ClaimClubUseCase` permite que qualquer membro (inclusive o #5 da fila ou um usuário que acabou de entrar) assuma o clube antes do #1 da fila, esvaziando a promessa da UI (*"fila FIFO para ter prioridade na próxima vaga aberta"*).
  3. **Sobreposição entre `waitlist` e `ClubPreferenceRequest` em `admin_assign`:** `ManageClubPreferencesUseCase.submit` permite enviar pedido de preferência mesmo quando há 0 clubes vagos (`allowPreferenceList = false` força `anyAvailableClub = true`) e não retira o membro da `waitlist`; reciprocamente, `joinWaitlist` não cancela uma `ClubPreferenceRequest` pendente — permitindo que o mesmo técnico apareça simultaneamente nas duas filas!
- **Comportamento esperado:**
  - Tratar federação pública lotada explicitamente na UI (informando lotação + se há fila de espera ou modo leitura) e bloquear `POST /join` quando não houver vaga nem fila nem modo espectador (**Dúvida #5a**).
  - Definir se a fila FIFO em `self_pick` tem prioridade real ou é apenas lista para promoção administrativa (**Dúvida #3b**), e impedir coexistência simultânea de `waitlist` + `ClubPreferenceRequest` pendente (e envio de preferência com 0 clubes vagos).

---

#### `A12-09` — Endpoints de Onboarding e Convites retornam `club.initialBudget` (estagnado) sem respeitar `balanceVisibility` (`FIN-AUT-01`), `club.managerId` inconsistente entre APIs e `standing: null` hardcoded
- **Severidade:** `ALTA`
- **Camada:** `API + UI`
- **Regra(s):** `FIN-LED-05`, `FIN-AUT-01`, `contratos-de-api`
- **Arquivos e linhas:**
  - `apps/api/src/modules/federation/application/use-cases/onboarding/get-federation-onboarding.use-case.ts:289, 295, 446, 463-467`
  - `apps/api/src/modules/federation/application/use-cases/invites/list-federation-invites.use-case.ts:173, 186-190`
  - `apps/api/src/modules/federation/application/use-cases/invites/preview-federation-invite.use-case.ts:218`
  - `apps/api/src/modules/federation/application/use-cases/invites/redeem-federation-invite.use-case.ts:274`
  - `apps/web/app/app/federations/[federationId]/onboarding/_components/self-pick-club-grid.tsx:364`
  - `apps/web/app/app/federations/[federationId]/onboarding/_components/club-claim-confirm-dialog.tsx:134`
- **Comportamento atual:**
  1. **Caixa congelado em `initialBudget`:** todos os 4 use cases (`onboarding`, `list-invites`, `preview-invite`, `redeem-invite`) retornam `club.initialBudget` em vez do saldo vivo do ledger (`ClubFinancialAccount.availableBalance`/`accountingBalance`), ao contrário de `GetFederationDashboardUseCase`. Um técnico assumindo um clube no meio da temporada (`isMidSeason = true`) via `self_pick` ou `club_locked` vê o orçamento inicial da T1 em vez do caixa real atual do clube!
  2. **Omissão de `balanceVisibility = 'club_and_admins'` (`FIN-AUT-01`):** nenhum dos 4 use cases aplica `canViewerSeeClubFinance` (diferente do `/dashboard`), expondo valores de orçamento de clubes rivais ocupados para membros comuns, comissários e até visitantes não-membros.
  3. **`club.managerId` inconsistente entre endpoints:** retorna `FederationMember.id` em `/onboarding` (membro) e `/invites`, a string sentinela `'occupied'` em `/onboarding` (visitante não-membro, linha `295`) e **`User.id`** em `/dashboard` (achado da `A02`).
  4. **`standing: null` hardcoded:** `GetFederationOnboardingUseCase:463` e `ListFederationInvitesUseCase:186` hardcodam `standing: null`, fazendo `SelfPickClubGrid:364` e `ClubClaimConfirmDialog:134` mostrarem `"Pré"` / `"Pré-temporada"` mesmo quando `season.isMidSeason === true`.
- **Comportamento esperado:**
  - Consultar `ClubFinancialAccount` para retornar o saldo vivo (com fallback seguro para `initialBudget` apenas se a conta ainda não existir), mascarando saldos de clubes rivais ocupados quando `balanceVisibility === 'club_and_admins'` (`FIN-AUT-01`, preservando visibilidade do caixa de clubes vagos elegíveis para escolha e para `owner`/`admin`).
  - Padronizar `club.managerId` (ou separar explicitamente `managerMemberId` / `isOccupied` sem string sentinela `'occupied'`) em toda a API (`A02` + `A12` + `A16`).
  - Ajustar fallback de `standing: null` na UI para respeitar `isMidSeason` (ex.: `"Em andamento"` até a integração real da Fase 5).

---

#### `A12-10` — Convites: botão `"Rotacionar"` habilitado em convites revogados (`INVITE_REVOKED`), entidade/create sem rejeitar combinações inválidas, TOCTOU pré-transação e zero retry em colisão de código (`P2002`)
- **Severidade:** `ALTA`
- **Camada:** `UI + API + Domínio`
- **Regra(s):** `FED-INV-01`, `FED-INV-04`, `FED-INV-05`, `consistencia-e-concorrencia`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/[federationId]/invites/_components/federation-invites-manager.tsx:235-239, 476-494`
  - `apps/web/app/app/federations/_shared/federation-invites.ts:624-662`
  - `apps/api/src/modules/federation/domain/entities/federation-invite.entity.ts:107-155, 191-199`
  - `apps/api/src/modules/federation/application/use-cases/invites/create-federation-invite.use-case.ts:80-108, 145-235`
  - `apps/api/src/modules/federation/application/use-cases/invites/rotate-federation-invite.use-case.ts:168`
- **Comportamento atual:**
  1. **Botão `"Rotacionar"` ativo em convites já revogados:** em `federation-invites-manager.tsx:476-494`, `canRotate` só verifica `isClubStillVacant(invite)` e **ignora `invite.revokedAtIso !== null`**. Como `RotateFederationInviteUseCase:75-77` rejeita corretamente rotacionar revogados com `422 INVITE_REVOKED` (`FED-INV-04`: revogação é irreversível), clicar no botão sempre gera erro! Já a função local morta `rotateFederationInvite` (`federation-invites.ts:624-662`) contradiz o backend e *permite* rotacionar revogados.
  2. **Invariantes incompletos em `FederationInvite` e silenciamento em `CreateFederationInviteUseCase`:**
     - `FederationInvite` (`lines 107-155`) **não valida** que convites `general` e `club_locked` devem ter obrigatoriamente `targetRole === 'member'` (aceita construir `kind: 'general', targetRole: 'admin'` no domínio!).
     - `CreateFederationInviteUseCase:80-108` ignora silenciosamente `targetRole` em `general`/`club_locked`, `maxUses` em `club_locked` e `targetClubId` em `general`/`staff` em vez de rejeitar entrada inconsistente.
     - Em `CreateFederationInviteUseCase:145-189`, as checagens de `club_locked` (`existingOccupant`, `existingActiveInvite`) rodam **fora da transação** (TOCTOU — pode emitir convite direto para clube ocupado 1ms antes), e ainda permite criar `club_locked` quando `activeSeason === null` (convite impossível de resgatar).
  3. **Zero retry em colisão de `invite.code`:** tanto `CreateFederationInviteUseCase:201` quanto `RotateFederationInviteUseCase:168` chamam `generateInviteCode(this.random)` uma única vez — qualquer colisão de `code` (`P2002`) falha com `409 FEDERATION_INVITE_CONFLICT` em vez de tentar novo código.
- **Comportamento esperado:**
  - Ocultar ou desabilitar `"Rotacionar"` quando `invite.revokedAtIso !== null` (com tooltip claro de revogação irreversível).
  - Endurecer `FederationInvite` exigindo `targetRole === 'member'` quando `kind !== 'staff'`, exigir `activeSeason` para `club_locked`, mover checagens de ocupação para dentro da transação e adicionar loop de retry limitado (ex.: até 5 tentativas) exclusivamente para colisão de `code` (diferenciando de colisão do índice parcial de `targetClubId`).

---

#### `A12-11` — Fluxo de resgate `/app/federations/join/[code]` quebrado para novos usuários (`?redirect` perdido em `/login → /signup`), colisão com `SameSite=Strict` e CTAs pós-resgate desalinhados
- **Severidade:** `ALTA`
- **Camada:** `UI + Auth`
- **Regra(s):** `FED-INV-02`, `FED-INV-03`, `IDN-SES-02`, `estados-de-interface`
- **Arquivos e linhas:**
  - `apps/web/proxy.ts:13-17`
  - `apps/web/app/(auth)/login/_components/login-form.tsx:203`
  - `apps/web/app/(auth)/signup/_components/create-user-form.tsx:375`
  - `apps/web/app/app/federations/join/[code]/_components/invite-redemption-shell.tsx:299-415`
  - `apps/api/src/modules/federation/application/use-cases/invites/redeem-federation-invite.use-case.ts:43-58, 420-436`
- **Comportamento atual:**
  1. **Novos usuários perdem o link de convite ao criar conta:** quando um usuário não autenticado abre um link `/app/federations/join/LGCY-XXXX-XXXX`, `proxy.ts` redireciona corretamente para `/login?redirect=/app/federations/join/LGCY-XXXX-XXXX`. Porém, ao clicar em *"Criar conta"* (`login-form.tsx:203`), o `<Link href="/signup">` **descarta o parâmetro `?redirect`** (e o mesmo ao voltar de `/signup` para `/login` em `create-user-form.tsx:375`). Após cadastrar-se, o usuário é levado para `/app` em vez de voltar para `/app/federations/join/[code]`!
  2. **Quebra em links vindos de Discord/WhatsApp (`SameSite=Strict`, acoplamento `A01`):** usuários **já logados** que clicam no link de convite fora do domínio não enviam o cookie `refresh_token` (`SameSite=Strict`) na navegação inicial, fazendo `proxy.ts` derrubá-los para `/login`.
  3. **CTAs pós-resgate desalinhados (`invite-redemption-shell.tsx:299-415`):**
     - Ao resgatar convite `staff` como `commissioner`, o botão secundário leva para `/invites` (onde comissário não gerencia convites — e se `A12-01` restringir `/invites` a `owner`/`admin`, cairá em `403`!).
     - Ao resgatar convite `club_locked` em federação com draft ao vivo pendente, `RedeemFederationInviteResponse` não informa `isLiveDraftPending`, omitindo o atalho direto para a Sala de Draft (`/draft`).
     - No estado `hasAlreadyRedeemedInvite` (`line 868`), o botão `"Ir para a Federação"` sempre redireciona para `/onboarding`, mesmo que o usuário já esteja vinculado a um clube ou seja `staff`.
- **Comportamento esperado:**
  - Propagar `?redirect` entre `/login` ↔ `/signup` (com validação contra open redirect da `A01`), alinhar cookie `SameSite=Lax` (resolução `A01`), condicionar o botão `"Central de Convites"` pós-resgate apenas a `owner`/`admin`, incluir `isLiveDraftPending` no retorno do resgate para oferecer atalho a `/draft` e ajustar destino de `hasAlreadyRedeemedInvite`.

---

#### `A12-12` — Constraints SQL ausentes em `federation_members`, `federation_invites` e `federation_invite_redemptions` + status morto `'pending_request'` e invariante de `waitlistPosition` frouxo
- **Severidade:** `ALTA`
- **Camada:** `Banco + Domínio`
- **Regra(s):** `FED-MEM-06`, `FED-MEM-09`, `FED-INV-01`, `FED-INV-03`, `FED-INV-05`, `FED-INV-06`, `migracoes-e-schema`
- **Arquivos e linhas:**
  - `packages/database/prisma/schema.prisma:208-315`
  - `packages/database/prisma/migrations/20261207023855_add_federation_core_and_opt_snapshots/migration.sql:55-90`
  - `packages/database/prisma/migrations/20261213182000_harden_foundation_constraints/migration.sql:33-65`
  - `apps/api/src/modules/federation/domain/enums/federation.enum.ts:40-46`
  - `apps/api/src/modules/federation/domain/entities/federation-member.entity.ts:96-112`
- **Comportamento atual:**
  1. **`federation_members` sem nenhum `CHECK` constraint no PostgreSQL:** o banco aceita `role`/`status`/`bindingOrigin` fora do enum (inclusive caixa alta como `'MEMBER'`, visto na `A01`), `status = 'bound'` com `clubId = NULL`, `status = 'staff'` com `role = 'member'`, `waitlistPosition <= 0` ou dois membros com a mesma `waitlistPosition` na mesma federação!
  2. **Status legado `'pending_request'` ainda no domínio e invariante de `waitlistPosition` incompleto:** `FEDERATION_MEMBER_STATUSES` ainda inclui `'pending_request'` (obsoleto desde a ADR 0004, que separou `federation_join_requests` e `club_preference_requests`). E `FederationMember` (`lines 96-112`) não exige `waitlistPosition !== null` quando `status === 'waitlist'` nem proíbe `waitlistPosition !== null` fora de `'waitlist'`.
  3. **`federation_invites` e `federation_invite_redemptions` com `CHECK`s incompletos:** `federation_invites` não valida no SQL `kind IN ('general', 'club_locked', 'staff')`, `targetRole IN ('member', 'commissioner', 'admin')`, `kind = 'staff' ↔ targetRole IN ('commissioner', 'admin')`, `kind <> 'club_locked' → targetClubId IS NULL`, `maxUses <= 500`, `version >= 1` nem `char_length(trim(label)) BETWEEN 3 AND 60`. Em `federation_invite_redemptions`, falta `CHECK` para `assignedRole`.
- **Comportamento esperado:**
  - Criar migração aditiva adicionando `CHECK`s completos em `federation_members`, `federation_invites` e `federation_invite_redemptions` + índice único parcial `(federationId, waitlistPosition) WHERE status = 'waitlist' AND waitlistPosition IS NOT NULL`.
  - Remover `'pending_request'` de `FEDERATION_MEMBER_STATUSES` (e das referências mortas em `apps/web`, acoplado à `A02`) e reforçar o invariante `status === 'waitlist' ↔ waitlistPosition !== null` em `FederationMember`.

---

### MÉDIA

#### `A12-13` — Bugs de estado e UX na UI de Onboarding e Convites (`SelfPickClubGrid` não reseta `onlyAvailable` ao trocar para Organizador, `CreateInviteModal` perde digitação/rótulo stale/usa `<select>` nativo, `timeZone` hardcoded e `isMemberOfFederation` do store global)
- **Severidade:** `MÉDIA`
- **Camada:** `UI`
- **Regra(s):** `PLT-TIM-01`, `frontend.md`, `estados-de-interface`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/[federationId]/onboarding/_components/self-pick-club-grid.tsx:76`
  - `apps/web/app/app/federations/[federationId]/invites/_components/create-invite-modal.tsx:114-127, 366-380`
  - `apps/web/app/app/federations/[federationId]/onboarding/_components/onboarding-status-sidebar.tsx:55`
  - `apps/web/app/app/federations/[federationId]/invites/_components/federation-invites-manager.tsx:96`
  - `apps/web/app/app/federations/[federationId]/onboarding/_components/club-onboarding-shell.tsx:60-63, 604`
  - `apps/web/app/app/federations/[federationId]/invites/_components/federation-invites-shell.tsx:28-31`
- **Comportamento atual:**
  1. **`onlyAvailable` preso ao alternar para visão Organizador:** em `self-pick-club-grid.tsx:76`, `useState(!isAdminViewer)` só roda na montagem. Quando o organizador entra no lobby em visão *"Técnico"* (`onlyAvailable = true`) e clica na pílula *"Organizador"*, o filtro continua escondendo todos os clubes ocupados — ocultando os botões *"Desvincular Técnico"* até que ele desligue manualmente o switch *"Somente vagos"*.
  2. **Bugs no `CreateInviteModal`:**
     - `useEffect` nas linhas `124-127` tem dependência `[open, firstEligibleVacantClub?.id]` e chama `resetFormState(...)`, **apagando tudo que o admin digitou** se `vacantClubs` atualizar enquanto o modal estiver aberto;
     - ao trocar o clube no `<select>` (`lines 369-374`) com `isLabelAutoFilled === true`, o rótulo auto-preenchido (`"Reposição Direta — [Clube Anterior]"`) **não atualiza** para o novo clube selecionado;
     - usa `<select>` HTML nativo (`line 366`) em vez do `<Select>` estilizado do `@repo/ui` usado em `AdminAssignmentBoard` e `ClubBoundSuccessView`.
  3. **`timeZone: "America/Sao_Paulo"` hardcoded:** `onboarding-status-sidebar.tsx:55` e `federation-invites-manager.tsx:96` ignoram o futuro `Federation.timezone` (`PLT-TIM-01`, Premissa #15).
  4. **`isMemberOfFederation` lido do store global:** `club-onboarding-shell.tsx:60-63` e `federation-invites-shell.tsx:28-31` ocultam o botão/link *"Painel da Federação"* se `ActiveFederationProvider.memberships` ainda não tiver sincronizado, mesmo quando `accessState === 'member'`.
- **Comportamento esperado:**
  - Sincronizar `onlyAvailable` ao mudar `isAdminViewer` (ou usar `key` por perspectiva), resetar `CreateInviteModal` apenas na transição `closed → open` com atualização do rótulo auto-preenchido ao trocar clube e `<Select>` de `@repo/ui`, usar `Federation.timezone` na formatação de horários e derivar `isMemberOfFederation` diretamente do `accessState` da tela.

---

#### `A12-14` — Ausência de `ParseUUIDPipe` / `@IsUUID()` nas bordas HTTP de Onboarding e Convites + resumos de auditoria sem identificar o alvo
- **Severidade:** `MÉDIA`
- **Camada:** `API`
- **Regra(s):** `contratos-de-api`, `seguranca-de-aplicacao`, `PLT-AUD-01`
- **Arquivos e linhas:**
  - `apps/api/src/modules/federation/infrastructure/http/controllers/{federation-onboarding.controller.ts:57-456,federation-invites.controller.ts:39-152}`
  - `apps/api/src/modules/federation/infrastructure/http/dtos/{federation-onboarding.dto.ts:39-99,federation-invite.dto.ts:24-64}`
  - `apps/api/src/modules/federation/application/use-cases/onboarding/{manage-join-requests.use-case.ts:415-420,manage-club-preferences.use-case.ts:276,477,manage-club-changes.use-case.ts:269,385,494}`
- **Comportamento atual:**
  1. Nenhum `@Param('federationId' | 'clubId' | 'memberId' | 'requestId' | 'inviteId')` aplica validação de UUID na borda, e os DTOs (`AssignClubToMemberRequestDto`, `ReviewClubPreferenceRequestDto`, `SubmitClubChangeRequestDto`, `CreateFederationInviteRequestDto`, `SubmitClubPreferenceRequestDto`) aceitam qualquer string não vazia (`@MinLength(1)` ou sequer `@IsNotEmpty()` nos itens de `preferredClubIds`).
  2. Os resumos gravados em `audit_logs.metadata.summary` para ações administrativas são genéricos e **omitem o técnico/usuário/clube afetado**:
     - `manage-join-requests.use-case.ts:416`: `"Owner aprovou o pedido de entrada."` (de quem?);
     - `manage-club-preferences.use-case.ts:276, 477`: `"Owner atribuiu o comando de Arsenal ao técnico selecionado."` (qual técnico?);
     - `manage-club-changes.use-case.ts:269, 385, 494`: `"Owner desvinculou o técnico do clube e congelou a vaga."` (qual técnico e qual clube?).
- **Comportamento esperado:**
  - Validar formato dos IDs na borda (preservando `404` em `federationId` para não-membros sem vazar `400` antes do guard) e enriquecer os resumos e `metadata` de `audit_logs` com nome/username do técnico e nome do clube afetado.

---

#### `A12-15` — ~1.500+ linhas de código morto de protótipo (`sessionStorage`) e motores locais divergentes em `_shared/federation-invites-store.ts`, `federation-invites.ts`, `club-assignment.ts` e `onboarding-mock-data.ts`
- **Severidade:** `MÉDIA`
- **Camada:** `UI`
- **Regra(s):** `fonte-unica-de-regras`, `frontend.md`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/_shared/federation-invites-store.ts:1-701`
  - `apps/web/app/app/federations/_shared/federation-invites.ts:144-174, 422-930`
  - `apps/web/app/app/federations/_shared/club-assignment.ts:265-360, 495-570, 795-824`
  - `apps/web/app/app/federations/[federationId]/onboarding/_components/onboarding-mock-data.ts:88-843`
- **Comportamento atual:**
  - `federation-invites-store.ts` (701 linhas de `sessionStorage`, `DEMO_INVITE_SHORTCUTS`, `resolveInviteByCodeClient` e `applyInviteRedemptionToOnboardingStorage`) não é mais utilizado por nenhuma tela real de `/onboarding`, `/invites` ou `/join/[code]` — sobrevivendo apenas porque as telas protótipo (`A17–A19`) e `finance-store.ts` ainda importam `loadDeployedWizardScenario`.
  - `federation-invites.ts` mantém ~450 linhas de mutações client-side de protótipo (`createFederationInvite`, `revokeFederationInvite`, `rotateFederationInvite`, `tryRedeemFederationInvite`, `generateDeterministicInviteCode`) que **já divergiram do backend** (ex.: permitem rotacionar convite revogado, geram código determinístico em vez de criptográfico e usam códigos de erro diferentes como `MEMBER_ALREADY_HAS_CLUB` vs `ALREADY_HAS_CLUB`).
  - `club-assignment.ts` mantém ~260 linhas de mutações client-side mortas (`tryClaimClub`, `assignClubByAdmin`, `joinWaitlistQueue`, `leaveWaitlistQueue`), e `onboarding-mock-data.ts` (843 linhas) só tem o tipo `FederationOnboardingScenario` consumido no fluxo real.
- **Comportamento esperado:**
  - Assim que as telas protótipo (`A17–A19`) migrarem para `GET /federations/:id/dashboard` (Premissa #19), remover `federation-invites-store.ts`, as funções mutadoras mortas de `federation-invites.ts`/`club-assignment.ts` e `onboarding-mock-data.ts`, preservando apenas os tipos, labels, constantes e validadores puros alinhados ao backend.

---

#### `A12-16` — Lacunas críticas de testes automatizados (0 testes de hooks/componentes no Frontend e cenários críticos descobertos sem cobertura + teste consolidando o bug de `shouldMaskClubRoster` no Backend)
- **Severidade:** `MÉDIA`
- **Camada:** `UI + API (Testes)`
- **Regra(s):** `testing-mandatory`, `padroes-de-teste`, `rastreabilidade-de-regras`
- **Arquivos e linhas:**
  - `apps/api/src/shared/domain/federation/federation-visibility.policy.spec.ts:8-17`
  - `apps/api/src/modules/federation/application/use-cases/onboarding/federation-onboarding.use-cases.spec.ts`
  - `apps/api/src/modules/federation/application/use-cases/invites/federation-invites.use-cases.spec.ts`
  - `apps/web/app/app/federations/[federationId]/{onboarding,invites}/**` e `apps/web/app/app/federations/join/**` (0 arquivos de teste)
- **Comportamento atual:**
  1. **Teste fixando bug no backend:** `federation-visibility.policy.spec.ts:8-17` valida que um `MEMBER` já vinculado (`viewerClubId: 'club-1'`) deve receber `shouldMaskClubRoster = true` para o rival `'club-2'`, e nenhum teste cobre `isPreDrawnRoster` após fim de draft ao vivo (`season.status === 'active'` + `draftMode: 'snake'`).
  2. **Cenários críticos sem cobertura no backend:** `COMMISSIONER` listando convites `admin`/`club_locked` (`A12-01`), vazamento de `auditLog` privado/seed para `member` (`A12-03`), temporada `finished` e aprovação de pedido de temporada antiga (`A12-04`), membro já filiado resgatando `general`/`staff` e `JoinRequest` pendente ao resgatar convite (`A12-05`), `club_locked` após desvinculação e retry de colisão de `code` (`A12-10`).
  3. **Zero testes de UI/hooks no frontend:** não existe nenhum `.test.ts`/`.test.tsx` em `/onboarding`, `/invites` ou `/join/[code]` (cobrindo `useClubOnboarding`, `useFederationInvites`, `AdminAssignmentBoard`, `CreateInviteModal`, `FederationInvitesManager` e `InviteRedemptionShell`).
- **Comportamento esperado:**
  - Adicionar testes de regressão com IDs de regra (`FED-MEM-*`, `FED-INV-*`, `PLT-TEN-*`) para todos os achados `A12-01`–`A12-14`, corrigir `federation-visibility.policy.spec.ts` e cobrir os hooks e fluxos principais de UI no frontend.

---

### BAIXA

#### `A12-17` — Inconsistências menores de validação, código morto e tabela de erros do cliente
- **Severidade:** `BAIXA`
- **Camada:** `API + UI`
- **Regra(s):** `contratos-de-api`, `typescript-e-modelagem`
- **Arquivos e linhas:**
  - `apps/api/src/modules/federation/application/use-cases/invites/{preview-federation-invite.use-case.ts:116,redeem-federation-invite.use-case.ts:102,rotate-federation-invite.use-case.ts:245}`
  - `apps/api/src/modules/federation/domain/entities/federation-invite.entity.ts:85`
  - `apps/api/src/modules/federation/infrastructure/database/prisma/repositories/prisma-federation-member.repository.ts:66, 97`
  - `apps/web/lib/federations.api.ts:563-670`
- **Comportamento atual:**
  1. `PreviewFederationInviteUseCase:116`, `RedeemFederationInviteUseCase:102` e `InviteRedemptionShell:141` aceitam `normalizedCode.length >= 4`, enquanto `FederationInvite:85` exige `code.length >= 6` (e códigos reais têm 14 chars `LGCY-XXXX-XXXX`).
  2. `RotateFederationInviteUseCase:245` mantém a variável morta `existingInviteCode` silenciada com `void existingInviteCode;`.
  3. `PrismaFederationMemberRepository:66, 97` detecta colisão de clube por `hint.includes('clubid')`, frágil caso alguma constraint venha em `snake_case` (`club_id`).
  4. `KNOWN_ONBOARDING_ERROR_MESSAGES` (`federations.api.ts:563-670`) não mapeia `CLUB_MANAGER_TENURE_CONFLICT` (lançado pelo `PrismaClubManagerTenureRepository` em corrida de mandato), caindo no fallback genérico.
- **Comportamento esperado:**
  - Alinhar comprimento mínimo do código (`>= 6`), remover `existingInviteCode`, aceitar `clubid` e `club_id` no hint de `P2002`, e mapear `CLUB_MANAGER_TENURE_CONFLICT` (e futuros códigos como `FEDERATION_FULL` / `ALREADY_HAS_STAFF_ROLE`) em `KNOWN_ONBOARDING_ERROR_MESSAGES`.

---

## 4. Acoplamentos Cruzados com Outras Seções

- **`A12 ↔ A01` (Auth, Sessões & Infra):** `SameSite=Strict` no cookie `refresh_token` derruba usuários já logados ao abrir `/app/federations/join/[code]` vindos do Discord/WhatsApp; além disso, `/login` ↔ `/signup` perdem o query param `?redirect` (`A12-11`), e falta `ThrottlerModule`/`@Throttle` para proteger `/invites/:code` e `/join` (`A12-05`).
- **`A12 ↔ A02` (Shell, Dashboard & Catálogo):** `club.managerId` oscila entre `memberId` (`/onboarding`, `/invites`), `'occupied'` (visitante) e `userId` (`/dashboard`); `hidePreDrawnRoster` com `isPreDrawnRoster = !deriveIsLiveDraftPending` mascara rivais no `/dashboard`; status morto `'pending_request'` em `FEDERATION_MEMBER_STATUSES` e `user-memberships.ts`; `Federation.status = 'pending'` colidindo com *"Pedido Enviado"* já resolvido pela remoção de `draft_only` na `A11`.
- **`A12 ↔ A11` (Wizard Passo 06 & Deploy):** `allowSpectatorOrAdminWithoutClub = false` (Premissa #19) precisa manter o card de staff visível no onboarding (`A12-07`), normalização de `hidePreDrawnRoster = false` em `post_deploy` reforça `A12-02`, e rota `/f/[slug]` conversa com o fluxo de entrada.
- **`A12 ↔ A13` (Sorteio de Clubes `club_draw`):** `GetFederationOnboardingUseCase` vaza `CLUB_DRAW_SEED_UPDATED` com `metadata.seed` no `auditLog` de membros comuns antes do lock (`A12-03`), e `assignClubToMember` precisa limpar check-in pendente de `club_draw` (`A12-06`).
- **`A12 ↔ A14` (Sala de Draft ao Vivo):** `ManageClubChangesUseCase` (`review`/`unassignMemberClub`) e `ClaimClubUseCase` precisam bloquear mutações de vínculo enquanto houver `DraftSession.status IN ('live', 'paused')` (*padronizado na `A14`*, `A12-04`), e `RedeemFederationInviteResponse` deve informar `isLiveDraftPending` para oferecer atalho a `/draft` (`A12-11`).
- **`A12 ↔ A15` (Financeiro & Ledger):** `/onboarding`, `/invites`, `preview` e `redeem` precisam consultar `ClubFinancialAccount` (saldo vivo em vez de `initialBudget`) e aplicar `canViewerSeeClubFinance` sob `balanceVisibility = 'club_and_admins'` (`FIN-AUT-01`, `A12-09`).
- **`A12 ↔ A16` (Elenco & Temporadas):** `GetClubSquadUseCase` compartilha exatamente o mesmo bug `isPreDrawnRoster = !deriveIsLiveDraftPending` (`A12-02`), e `FindActiveSeasonByFederationUseCase` precisa diferenciar temporada ativa/draft de temporada `finished` (`A12-04`).
- **`A12 ↔ A17`–`A19` (Telas Protótipo):** CTAs de modo leitura em `/onboarding` redirecionam para o protótipo `/market` (`A12-07`), e a remoção definitiva dos ~1.500+ linhas mortos de `federation-invites-store.ts` e `onboarding-mock-data.ts` depende da migração das telas `A17–A19` para `GET /dashboard` (`A12-15`).

---

## 5. Dúvidas de Produto / Arquitetura Específicas da `A12`

> Nenhuma das perguntas abaixo repete as 19 premissas já fechadas na Seção 3 de `docs/ai/plano-micro-auditoria.md` nem as decisões já validadas em `A01`–`A11`.

1. **Acesso de `commissioner` à Central de Convites (`A12-01`):**
   - Hoje `GET /federations/:id/invites` permite `COMMISSIONER` e devolve os códigos crus de todos os convites (inclusive `staff (admin)` e `club_locked`), permitindo escalação de privilégio para `ADMIN` e captura de vaga reservada. Qual comportamento prefere?
     - **(A) [Recomendado]** Restringir `/invites` e `GET /federations/:id/invites` **exclusivamente a `owner` e `admin`** (mesmo padrão de tesouraria/mercado/calendário, onde `commissioner` não gerencia acessos da federação); ou
     - **(B)** Manter consulta somente leitura para `commissioner` **mascarando códigos/links** e ocultando totalmente convites `staff (admin)` e `club_locked`.

2. **Escopo exato da Escolha às Cegas (`hidePreDrawnRoster`) (`A12-02`):**
   - Com o bug de `isPreDrawnRoster` corrigido (valendo **somente** para `balanced_auto + pre_deploy`, nunca para drafts ao vivo), quando o elenco de um clube deve ficar mascarado em `self_pick`?
     - **(A) [Recomendado]** Mascarar **apenas clubes vagos** (para qualquer não-admin, inclusive outros técnicos já vinculados — evitando que um amigo já vinculado dê spoiler dos elencos vagos), **revelando o elenco de qualquer clube assim que ele for assumido por um técnico** (e em `onboarding`, `dashboard` e `squad`); ou
     - **(B)** Mascarar rivais **somente enquanto o visualizador não tiver clube**, revelando todos os clubes (inclusive vagos) assim que o visualizador assumir o seu.

3. **Reserva de `club_locked` & Prioridade da Fila de Espera FIFO (`A12-04`, `A12-08`):**
   - **(a) Convite `club_locked` ativo × `self_pick`:** quando o admin gera um convite direto para o Clube X:
     - **(1) [Recomendado]** O convite `club_locked` **reserva/bloqueia o Clube X no `self_pick`** (mostrando badge *"Reservado por convite"* no grid até o convite ser resgatado, expirar ou ser revogado), evitando que alguém passe na frente do convidado; ou
     - **(2)** Sem reserva (quem clicar antes leva), mas ocupar o clube por qualquer via **revoga automaticamente** o convite `club_locked` pendente (impedindo ressurreição futura e liberando o índice parcial).
   - **(b) Fila de Espera FIFO (`FED-MEM-06`) ao abrir uma vaga em `self_pick`:**
     - **(1) [Recomendado]** Enquanto houver técnicos na fila FIFO e uma vaga abrir, **bloquear o claim livre por quem está fora da fila** — liberando a vaga exclusivamente para promoção pelo admin (com seletor de clube no painel) ou para o **#1 da fila**; ou
     - **(2)** Manter a fila apenas como lista de interessados para o admin promover manualmente (sem travar `self_pick`), ajustando a copy para não prometer prioridade automática.

4. **Membro já filiado resgatando convite & Preview de `club_locked` sob Escolha às Cegas (`A12-02`, `A12-05`):**
   - **(a) Membro já filiado em convite `general` ou `staff` de cargo igual/inferior:** concordamos em **não consumir `usedCount`**, não gravar nova redenção e exibir na tela `/join/[code]` o aviso *"Você já faz parte desta federação"* com botão direto para o Painel/Lobby (e no backend retornar erro tipado `ALREADY_FEDERATION_MEMBER` / `ALREADY_HAS_STAFF_ROLE`)?
   - **(b) Preview de `club_locked` (`/join/[code]`) quando `hidePreDrawnRoster = true`:** prefere **ocultar `averageOvr`** também no preview do convite direto (coerência estrita com elenco oculto até confirmar) ou **exibir `averageOvr`** normalmente (pois o convidado não escolhe entre vários clubes — o convite já é para aquele clube específico)?

5. **Federação Pública Lotada, Persistência de Espectador (`member`) & Bloqueio durante Draft ao Vivo (`A12-04`, `A12-07`, `A12-08`):**
   - **(a) Pública lotada sem fila nem espectador:** quando `visibility === 'public'`, `vacantClubs === 0`, `allowWaitlistWhenFull === false` e `allowSpectatorOrAdminWithoutClub === false`, concordamos em **bloquear `POST /join`** com código `FEDERATION_FULL` (*"Federação lotada no momento"*) e desabilitar o botão na Etapa 01, evitando o beco sem saída?
   - **(b) Persistência de *"Continuar sem clube"* para `member`:** quando `allowSpectatorOrAdminWithoutClub = true`, concordamos em persistir um status dedicado **`spectator`** em `federation_members.status` (sobrevivendo a F5, diferenciando de `unassigned` que ainda precisa escolher clube, e permitindo voltar a escolher clube quando desejar) e apontar os CTAs de navegação sem clube para o **Painel da Federação (`/app`)** em vez de `/market`?
   - **(c) Bloqueio durante Draft ao Vivo & Hierarquia `admin` vs `owner`:** concordamos em bloquear `claim`, aprovação de `club_change_requests` e `unassignMemberClub` enquanto existir uma `DraftSession` com `status === 'in_progress'`, e impedir que um `admin` desvincule o clube do `owner`?

---

## 6. Decisões Validadas

> **Validado pelo dono do produto em 2026-12-22.** Todas as diretrizes abaixo entram como especificação fechada para o `docs/ai/plano-conserto.md` e passam a orientar também as próximas micro-auditorias (`A13`–`A19`).

1. **Central de Convites Exclusiva de `owner` e `admin` (`A12-01`, `FED-INV-03`, `PLT-TEN-01`):**
   - Restringir `/invites` e `GET /federations/:federationId/invites` **exclusivamente a `owner` e `admin`** (removendo `commissioner` da rota e do acesso à tela), eliminando qualquer exposição de códigos `staff (admin)` ou `club_locked` e consolidando a mesma fronteira de permissões já fechada em tesouraria, mercado e partidas.
   - Retornar `actorRole` / `canManageInvites` diretamente na resposta do endpoint (sem depender do store global) e remover o botão `"Central de Convites"` da tela pós-resgate para `commissioner`.

2. **Escopo Exato da Escolha às Cegas (`hidePreDrawnRoster` — `A12-02`, `FED-MEM-02`):**
   - `isPreDrawnRoster` passa a ser derivado estritamente de `season.draftConfig` (**apenas `balanced_auto + pre_deploy`**, nunca `!deriveIsLiveDraftPending` e nunca após draft ao vivo).
   - Sob `self_pick` + `hidePreDrawnRoster = true` em `pre_deploy`, mascarar **apenas clubes vagos** para qualquer não-admin (inclusive técnicos já vinculados e comissários — evitando spoiler entre amigos antes da escolha) em `/onboarding`, `/dashboard`, `/squad` e no preview de convite; assim que um clube é assumido por um técnico, seu elenco fica automaticamente visível na federação.

3. **Reserva de `club_locked` & Prioridade Real da Fila FIFO (`A12-04`, `A12-08`, `FED-INV-01`, `FED-MEM-06`):**
   - **Convite `club_locked` reserva o clube no `self_pick`:** enquanto existir um convite `club_locked` ativo para o Clube X, o clube fica **reservado/bloqueado** contra `self_pick` (exibindo badge *"Reservado por convite"* no grid até resgate, expiração ou revogação). *(Segurança complementar: se o admin atribuir/trocar manualmente o Clube X por outra via, o convite `club_locked` pendente é revogado automaticamente na mesma transação, impedindo ressurreição futura.)*
   - **Prioridade real da Fila de Espera FIFO (`FED-MEM-06`):** enquanto houver técnicos na fila FIFO ao abrir uma vaga em `self_pick`, **bloquear o claim livre por quem está fora da fila** — liberando a vaga exclusivamente para o **`#1` da fila** ou via **promoção manual do admin** com seletor explícito de clube vago no painel (substituindo `vacantClubs[0]` hardcoded).

4. **Proteção de `usedCount` para Membros Já Filiados & Preview Cego de `club_locked` (`A12-02`, `A12-05`, `FED-INV-02`, `FED-INV-05`, `FED-INV-06`):**
   - **Zero queima de `usedCount` por membros já filiados:** quando um usuário já membro tentar resgatar um convite `general` — ou um convite `staff` de cargo igual ou inferior ao que já possui — o backend **não consome `usedCount`** nem grava nova redenção (`ALREADY_FEDERATION_MEMBER` / `ALREADY_HAS_STAFF_ROLE`), e a tela `/join/[code]` exibe aviso claro + botão direto para o Painel/Lobby.
   - **Preview de `club_locked` sob `hidePreDrawnRoster = true`:** ocultar `averageOvr` (e destaques do elenco) no preview em `/join/[code]` até a confirmação do resgate, preservando integralmente a experiência da escolha às cegas (e omitindo `targetClub` em convites inativos).

5. **Pública Lotada, Status `spectator` Persistido, Bloqueio em Draft Ativo (`IN ('live', 'paused')`) & Hierarquia `admin` vs `owner` (`A12-04`, `A12-07`, `A12-08`, `FED-MEM-01`, `FED-MEM-09`, `FED-MEM-10`):**
   - **Bloqueio de beco sem saída em federação pública lotada:** quando `visibility === 'public'`, `vacantClubs === 0`, `allowWaitlistWhenFull === false` e `allowSpectatorOrAdminWithoutClub === false`, bloquear `POST /federations/:id/join` com erro tipado `FEDERATION_FULL` e desabilitar a ação na Etapa 01 com copy explícita de lotação.
   - **Status dedicado `spectator` para `member`:** quando `allowSpectatorOrAdminWithoutClub = true` e um `member` clicar em *"Continuar sem clube"*, persistir `status = 'spectator'` em `federation_members` (sobrevivendo a F5, diferenciado de `unassigned` e permitindo voltar a escolher clube quando desejar), apontando os CTAs de navegação sem clube para o **Painel da Federação (`/app`)** em vez do protótipo `/market`.
   - **Bloqueio durante Draft ao Vivo (`IN ('live', 'paused')`) & proteção ao `owner`:** bloquear `claim`, aprovação de `club_change_requests` e `unassignMemberClub` enquanto houver uma `DraftSession` ativa com `status IN ('live', 'paused')` *(retificado na `A14` Decisão #4 — enum real não possui `'in_progress'`)*, e impedir que um `admin` desvincule o clube do `owner`.
