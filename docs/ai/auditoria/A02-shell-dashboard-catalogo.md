# Micro-Auditoria `A02` — Shell Global, Dashboard (`/app`), Minhas Federações (`/app/my-federations`) & Catálogo (`/app/federations`)

- **Status:** `validado`
- **Trilha:** T1 — Base, Acesso, Navegação & Option File
- **Data da auditoria:** 2026-12-20
- **Regime:** Somente leitura de código (zero alterações em código de produção ou migrações)
- **Resumo de achados:** **19 achados** (`4 CRÍTICA` · `8 ALTA` · `6 MÉDIA` · `1 BAIXA`)

---

## 1. Escopo Auditado (Leitura Integral Linha a Linha)

### Frontend — Shell Global, Providers & Navegação
- `apps/web/app/app/layout.tsx`
- `apps/web/components/active-federation-provider.tsx`
- `apps/web/components/app-sidebar.tsx`
- `apps/web/components/app-header-hud.tsx`
- `apps/web/components/nav-club.tsx`
- `apps/web/components/nav-main.tsx`
- `apps/web/components/nav-user.tsx`
- `apps/web/components/team-switcher.tsx`
- `apps/web/components/user-notifications.tsx`
- `apps/web/lib/menu-list.ts` (+ `menu-list.test.ts`)
- `apps/web/lib/federations.api.ts` (+ `federations.api.test.ts`)

### Frontend — Dashboard (`/app`)
- `apps/web/app/app/page.tsx`
- `apps/web/app/app/_components/active-federation-dashboard.tsx`
- `apps/web/app/app/_components/use-active-federation-dashboard.ts`
- `apps/web/app/app/_components/active-federation-dashboard-utils.ts` (+ `.test.ts`)
- `apps/web/app/app/_components/federation-hero-banner.tsx`
- `apps/web/app/app/_components/federation-matchday-card.tsx`
- `apps/web/app/app/_components/federation-sidebar-panels.tsx`
- `apps/web/app/app/_components/federation-squad-card.tsx`
- `apps/web/app/app/_components/federation-standings-card.tsx`

### Frontend — Minhas Federações (`/app/my-federations`) & Shared
- `apps/web/app/app/my-federations/page.tsx`
- `apps/web/app/app/my-federations/_components/my-federations-workspace.tsx`
- `apps/web/app/app/my-federations/_components/membership-club-card.tsx`
- `apps/web/app/app/federations/_shared/user-memberships.ts` (+ `.test.ts`)
- `apps/web/app/app/federations/_shared/user-memberships-store.ts`
- `apps/web/app/app/federations/_shared/club-assignment.ts` (tipos `OnboardingClub`/`OnboardingDivision` e constantes)
- `apps/web/app/app/federations/[federationId]/finances/_components/finance-store.ts` (verificação de acoplamento cruzado com `AppHeaderHud` e Dashboard)

### Frontend — Catálogo Público (`/app/federations`)
- `apps/web/app/app/federations/page.tsx`
- `apps/web/app/app/federations/_components/federations-catalog.tsx`
- `apps/web/app/app/federations/_components/use-federations-catalog.ts`
- `apps/web/app/app/federations/_components/federation-catalog-utils.ts` (+ `.test.ts`)
- `apps/web/app/app/federations/_components/federation-types.ts` (+ `.test.ts`)
- `apps/web/app/app/federations/_components/federation-status-config.tsx`
- `apps/web/app/app/federations/_components/federation-card.tsx`
- `apps/web/app/app/federations/_components/federation-details-modal.tsx`
- `apps/web/app/app/federations/_components/federation-filters-bar.tsx`
- `apps/web/app/app/federations/_components/federation-grid.tsx`
- `apps/web/app/app/federations/_components/federation-pagination.tsx`
- `apps/web/app/app/federations/_components/join-by-invite-dialog.tsx`
- `apps/web/app/app/federations/_components/federation-highlights-carousel.tsx`
- `apps/web/app/app/federations/_components/use-autoplay-carousel.ts`
- `apps/web/app/app/federations/_components/federation-banners-data.ts`
- `apps/web/app/app/federations/_components/federation-mock-data.ts`

### Backend — Controllers, DTOs, Use Cases & Repositórios de Suporte
- `apps/api/src/modules/federation/infrastructure/http/controllers/me-federations.controller.ts`
- `apps/api/src/modules/federation/infrastructure/http/controllers/federation.controller.ts` (+ `.spec.ts`)
- `apps/api/src/modules/federation/infrastructure/http/controllers/federation-onboarding.controller.ts` (verificação de rotas de join-requests)
- `apps/api/src/modules/federation/infrastructure/http/controllers/federation-invites.controller.ts` (verificação de papéis permitidos em `/invites`)
- `apps/api/src/modules/federation/infrastructure/http/dtos/list-public-federations-query.dto.ts`
- `apps/api/src/modules/federation/application/use-cases/get-federation-dashboard/get-federation-dashboard.use-case.ts` (+ `.spec.ts`)
- `apps/api/src/modules/federation/application/use-cases/list-user-federations/list-user-federations.use-case.ts` (+ `.spec.ts`)
- `apps/api/src/modules/federation/application/use-cases/list-public-federations/list-public-federations.use-case.ts` (+ `.spec.ts`)
- `apps/api/src/modules/federation/application/use-cases/onboarding/manage-join-requests.use-case.ts`
- `apps/api/src/modules/federation/application/use-cases/onboarding/manage-club-preferences.use-case.ts` (verificação de transição de status `pending_request`)
- `apps/api/src/modules/federation/domain/{enums/federation.enum.ts,entities/federation.entity.ts,entities/federation-member.entity.ts,services/roster-visibility.service.ts}`
- `apps/api/src/modules/federation/infrastructure/database/prisma/{mappers/prisma-federation.mapper.ts,repositories/prisma-federation.repository.ts,repositories/prisma-federation-member.repository.ts,repositories/prisma-federation-join-request.repository.ts}`
- `apps/api/src/modules/finance/domain/services/finance-policy.service.ts` (`canViewerSeeClubFinance`, `canViewerSeeFinanceAuditLog`)
- `apps/api/src/modules/season/{application/use-cases/find-active-season*-*/**,infrastructure/database/prisma/repositories/prisma-season.repository.ts}`
- `apps/api/src/modules/club/{application/use-cases/club-queries/club-queries.use-case.ts,infrastructure/database/prisma/repositories/prisma-club-player.repository.ts}`
- `apps/api/src/modules/competition/{application/dtos/competition-summary.dto.ts,application/use-cases/list-season*-competitions/**,infrastructure/database/prisma/repositories/prisma-competition.repository.ts}`

### Documentos & Regras Cruzados
- `docs/ai/produto-e-dominio.md`, `docs/ai/catalogo-de-regras.md`, `docs/ai/plano-micro-auditoria.md`
- `.agents/rules/{frontend-nextjs-ui,estados-de-interface,contratos-de-api,seguranca-de-aplicacao,fonte-unica-de-regras,testing-mandatory}.md`, `.claude/rules/frontend.md`

---

## 2. Conformidades & Pontos Fortes Verificados

- **Isolamento multi-tenant em `GET /federations/:federationId/dashboard` (`PLT-TEN-01/02/03`):** protegido por `@RequireFederationMember()`; o use case revalida vínculo do `userId` antes de consultar temporada, competições, clubes ou auditoria, retornando `404 FEDERATION_NOT_FOUND` para não-membros.
- **Privacidade financeira de rivais no Dashboard (`balanceVisibility = 'club_and_admins'`):** `GetFederationDashboardUseCase` consulta `ClubFinancialAccount` real, mascara `budget`/`availableBalance`/`escrowReserved` de rivais via `canViewerSeeClubFinance` e filtra logs `FINANCE_*` de outros clubes via `canViewerSeeFinanceAuditLog`.
- **Guarda `Number.isSafeInteger` no fio:** tanto `ListUserFederationsUseCase` (`toSafeMonetaryNumber`) quanto `GetFederationDashboardUseCase` (`bigIntToSafeMonetaryNumber`) protegem a conversão `bigint → number` na borda HTTP.
- **Proteção contra URL injection em capas/logos (`getSafeImageUrl`):** rejeita `javascript:`, `//`, aspas, parênteses, espaços e contrabarras antes de renderizar `<img />` ou `backgroundImage`.
- **Acessibilidade e ergonomia de base no Catálogo e Shell:** uso de `aria-live="polite"`, `aria-pressed`, `aria-current="page"`, `prefers-reduced-motion`, `<dl>/<dt>/<dd>` semântico nos KPIs, `tabular-nums`, atalho `Alt+1..9` ignorando campos editáveis e `requestSeqRef` contra respostas fora de ordem no `ActiveFederationProvider` e no Dashboard.
- **Named exports respeitados:** todos os componentes em `components/` e `_components/` de A02 usam named exports, mantendo `export default` apenas em `layout.tsx` e `page.tsx`.

---

## 3. Achados Numerados (`A02-01`–`A02-19`)

### CRÍTICA

#### `A02-01` — Saldo financeiro congelado no `initialBudget` em toda a Shell (`AppHeaderHud`, `/app` e `/app/my-federations`) + leitura morta de `sessionStorage` + "Reserva Salarial" fictícia (18%) + ocultação de saldo negativo
- **Severidade:** `CRÍTICA`
- **Camada:** `API + UI`
- **Regra(s):** `FIN-LED-05`, `FIN-ESC-01`, `contratos-de-api`, `.claude/rules/frontend.md`
- **Arquivos e linhas:**
  - `apps/api/src/modules/federation/application/use-cases/list-user-federations/list-user-federations.use-case.ts:196`
  - `apps/web/components/app-header-hud.tsx:21-24, 34-40, 76-84, 244-256`
  - `apps/web/app/app/_components/use-active-federation-dashboard.ts:17-20, 78, 204-224`
  - `apps/web/app/app/_components/active-federation-dashboard-utils.ts:46, 109-131`
  - `apps/web/app/app/_components/federation-hero-banner.tsx:429-442`
  - `apps/web/app/app/_components/federation-sidebar-panels.tsx:99-156`
  - `apps/web/app/app/my-federations/_components/my-federations-workspace.tsx:211-225, 505-512`
  - `apps/web/app/app/my-federations/_components/membership-club-card.tsx:241-251`
- **Comportamento atual:**
  1. `ListUserFederationsUseCase` (`GET /me/federations`) **não consulta `ClubFinancialAccount`**: na linha `196`, preenche `budget: toSafeMonetaryNumber(boundClub.initialBudget)` e não retorna `availableBalance` nem `escrowReserved`.
  2. Como a tela `/finances` já opera contra o backend real (`use-federation-finances.ts:850` chama apenas `refreshMemberships()` e nenhuma tela de produção chama `savePersistedClubFinanceState`), o `loadLiveClubFinanceSnapshot()` lido de `sessionStorage` em `AppHeaderHud:79` e `useActiveFederationDashboard:217` **retorna sempre `null`**. Consequentemente, após arremates no leilão de abertura, cobrança de folha ou ajustes de tesouraria, **Header HUD**, **`/app/my-federations`** (KPI "Caixa por Moeda", cards e tabela) e **Dashboard `/app`** exibem eternamente o `initialBudget` congelado.
  3. Mesmo no Dashboard `/app`, onde `GET /federations/:federationId/dashboard` **já envia** `budget` (`accountingBalance`), `availableBalance` e `escrowReserved` vivos do ledger em `currentDashboard.clubs`, o hook `useActiveFederationDashboard:78, 217-222` ignora o clube de `currentDashboard.clubs` e calcula `finance` a partir de `activeMembership.club.budget` (vindo de `/me/federations` = `initialBudget`).
  4. `computeClubFinanceBreakdown` (`active-federation-dashboard-utils.ts:46, 109-131`) fabrica uma **"Reserva Salarial"** fictícia de `18%` (`DEFAULT_PAYROLL_RATIO = 0.18`) sobre o caixa e uma **"Margem Lances"** fictícia de `82%`, exibidas no Hero e no painel lateral `"Economia & Mercado"` (que ainda rotula `accountingBalance` como `"Saldo Disponível"` na linha `100`), ignorando `availableBalance`, `escrowReserved` e a folha salarial real.
  5. Quando um clube está com **saldo negativo** (permitido quando `negativeBalanceMode = 'allow_up_to_limit'`), `computeClubFinanceBreakdown:112` faz `safeBudget = budget > 0 ? ... : 0`, exibindo `€ 0` em vez da dívida real.
- **Comportamento esperado:**
  - `ListUserFederationsUseCase` deve consultar as contas reais (`ClubFinancialAccount`) dos clubes vinculados do usuário e retornar `accountingBalance` (`budget`), `availableBalance` e `escrowReserved` vivos do ledger.
  - Remover a leitura morta de `finance-store.ts` (`sessionStorage`) e o import cruzado indevido de `finances/_components/` em `AppHeaderHud` e `useActiveFederationDashboard`.
  - No Dashboard (`/app`), usar os dados vivos do clube em `currentDashboard.clubs`, exibir corretamente **Saldo Contábil**, **Saldo Disponível** e **Em Escrow / Folha Real** (sem a heurística fictícia de 18%), e suportar exibição visual clara de saldos negativos (em `tertiary`/`destructive`).

---

#### `A02-02` — Colisão semântica de `FederationStatus = 'pending'`: toda federação pública em pré-temporada (`draft_only`) aparece no Catálogo como `"Pedido Enviado"` / `"Aguardando Aprovação"` para qualquer visitante
- **Severidade:** `CRÍTICA`
- **Camada:** `Domínio + API + UI`
- **Regra(s):** `FED-MEM-01`, `FED-MEM-12`, `fonte-unica-de-regras`
- **Arquivos e linhas:**
  - `apps/api/src/modules/federation/domain/enums/federation.enum.ts:62-75`
  - `apps/web/app/app/federations/_components/federation-types.ts:126-143`
  - `apps/web/app/app/federations/_components/federation-status-config.tsx:64-85, 162-167`
  - `apps/web/app/app/federations/_components/federation-filters-bar.tsx:31-42`
- **Comportamento atual:**
  1. No backend, `deriveFederationStatus('public', 'draft_only')` grava `federation.status = 'pending'`, significando que a federação é pública e está em **pré-temporada / aguardando draft**.
  2. No frontend, `FEDERATION_STATUS_CONFIG.pending` interpreta `'pending'` como um estado **pessoal do usuário** que solicitou entrada: mostra badge **`"Pedido Enviado"`**, CTA **`"Aguardando Aprovação"`** e no modal o aviso *"Seu pedido já foi registrado junto à moderação desta federação"* — para qualquer usuário logado que nunca enviou pedido algum!
  3. Além disso, `getEffectiveFederationStatus` (`federation-types.ts:132-139`) retorna `'pending'` **antes** de verificar `isFull`: uma federação `draft_only` com 100% dos clubes ocupados continua aparecendo como `"Pedido Enviado"` em vez de `"Lotada"`, quebrando a entrada na fila de espera (`allowWaitlistWhenFull`) e o filtro `status = 'full'`.
  4. O select de Status em `FederationFiltersBar` expõe `"Pedido Enviado"` como opção de filtro global de federações.
- **Comportamento esperado:**
  - Separar estritamente o **status público da federação** (ex.: `open` / `pre_season` ou `open` com flag/badge *"Pré-Temporada / Draft"*, `request`, `closed` + derivado `full`) do **status pessoal do usuário perante a federação** (`viewerJoinRequestStatus: 'pending' | null`), garantindo que `"Pedido Enviado"` só apareça quando o usuário autenticado realmente tiver um `federation_join_request` pendente. *(Ver Dúvida #1.)*

---

#### `A02-03` — `hidePreDrawnRoster` mascara elencos e OVRs de todos os rivais em `GET /dashboard` durante a temporada ativa após conclusão de draft ao vivo
- **Severidade:** `CRÍTICA`
- **Camada:** `Domínio + API`
- **Regra(s):** `FED-MEM-02`, `FED-MEM-08`
- **Arquivos e linhas:**
  - `apps/api/src/modules/federation/application/use-cases/get-federation-dashboard/get-federation-dashboard.use-case.ts:236, 261-268, 286-299`
  - `apps/api/src/modules/federation/domain/services/roster-visibility.service.ts:13-39`
  - `apps/web/lib/federations.api.ts:478`
- **Comportamento atual:**
  1. Em `GetFederationDashboardUseCase:236`, `isPreDrawnRoster` é calculado como `!deriveIsLiveDraftPending(season)` (e espelhado da mesma forma em `federations.api.ts:478`).
  2. Quando uma federação criada com `clubAssignment.mode = 'self_pick'` e `hidePreDrawnRoster = true` conclui um **draft ao vivo** (`season.status` muda de `'draft'` para `'active'`), `deriveIsLiveDraftPending(season)` passa a retornar `false` → `isPreDrawnRoster` vira **`true`**.
  3. Como `shouldMaskClubRoster` não recebe `season.status`, `draftConfig.executionTiming` nem verifica se o clube é vago/já ocupado ou se o técnico já possui clube vinculado, todos os clubes rivais retornam `averageOvr: null` e `highlightPlayers: []` no Dashboard durante **toda a temporada ativa** (exibindo `OVR —` na tabela de classificação e no card de confronto).
- **Comportamento esperado:**
  - `isPreDrawnRoster` deve derivar da configuração real do draft (`executionTiming === 'pre_deploy'` e `draftMode === 'balanced_auto'`), **nunca** de `!isLiveDraftPending`.
  - O mascaramento `hidePreDrawnRoster` deve atuar apenas para clubes **vagos** em escolha às cegas (antes de serem assumidos na tela de vínculo) e nunca ocultar elencos/OVRs públicos de clubes já ocupados ou após draft ao vivo concluído. *(Acoplado a `A12` e `A16`.)*

---

#### `A02-04` — Vazamento de `audit_logs` privados/administrativos para membros comuns em `GET /dashboard` + truncamento pós-fetch (`limit: 15`) + exposição prematura de `season.draftSeed`
- **Severidade:** `CRÍTICA`
- **Camada:** `API + Domínio`
- **Regra(s):** `PLT-TEN-01`, `PLT-TEN-02`, `PLT-AUD-01`, `seguranca-de-aplicacao`
- **Arquivos e linhas:**
  - `apps/api/src/modules/federation/application/use-cases/get-federation-dashboard/get-federation-dashboard.use-case.ts:134-145, 183-188, 327-331, 358, 381-412`
  - `apps/api/src/modules/finance/domain/services/finance-policy.service.ts:414-465`
- **Comportamento atual:**
  1. `GetFederationDashboardUseCase:381-394` aplica apenas `canViewerSeeFinanceAuditLog`, que devolve **`true`** para qualquer ação cujo nome não comece com `FINANCE_` (`finance-policy.service.ts:423`). Com isso, qualquer `member` comum recebe em texto aberto no Dashboard eventos administrativos e privados de terceiros: `INVITE_CREATED`, `INVITE_REVOKED`, `INVITE_ROTATED`, `JOIN_REQUEST_SUBMITTED`, `JOIN_REQUEST_APPROVED`/`REJECTED`, `PREFERENCE_SUBMITTED` (preferências privadas de clube de outros técnicos) e `CLUB_CHANGE_REQUEST_*`.
  2. A consulta `listFederationAuditLogsUseCase.execute({ federationId, limit: 15 })` corta em 15 registros **antes** da filtragem de privacidade. Em federações com `balanceVisibility = 'club_and_admins'`, 15 lançamentos financeiros recentes de outros clubes fazem o bloco `"Atividade Recente"` do técnico virar uma lista vazia (`[]`).
  3. `GetFederationDashboardUseCase:327-331, 358` envia `season.draftSeed` (extraída de `season.draftConfig['seed']`, com fallback hardcoded `'LEGACY-2026'`) para todos os membros, mesmo quando o draft/sorteio ainda não ocorreu ou está pendente.
  4. `formatAuditSummary` (`lines 134-145`) só possui tradução para 3 ações (`FEDERATION_DEPLOYED`, `CLUB_BOUND`, `INVITE_CREATED`); qualquer outra ação sem `metadata.summary` cai em `${action} em ${entityType}.` expondo identificadores técnicos internos em inglês na UI.
- **Comportamento esperado:**
  - Aplicar allowlist explícita de eventos públicos da federação + eventos do próprio clube para `member` no Dashboard (filtrando na camada de consulta ou com busca paginada suficiente antes do corte). *(Ver Dúvida #4.)*
  - Só expor `draftSeed` a não-admins depois que o draft/sorteio estiver travado/concluído (ou remover `draftSeed` do payload do Dashboard, já que a UI do Dashboard nem a renderiza).
  - Cobrir todas as ações exibíveis com descrições padronizadas em pt-BR, nunca expondo `${action} em ${entityType}` bruto.

---

### ALTA

#### `A02-05` — `UserNotifications` na barra superior global é 100% boilerplate mockado em inglês do `shadcnuikit.com`
- **Severidade:** `ALTA`
- **Camada:** `UI`
- **Regra(s):** `AGENTS.md` (pt-BR, sem dados fictícios em produção), `estados-de-interface`
- **Arquivos e linhas:**
  - `apps/web/components/user-notifications.tsx:15-176`
  - `apps/web/components/app-header-hud.tsx:44, 62, 259`
- **Comportamento atual:**
  - Renderizado em **todas as rotas autenticadas** (`/app/**`) dentro do `AppHeaderHud`.
  - Exibe permanentemente badge `"2"` e 6 notificações falsas em inglês (*"Chris Tompson requested review on PR #42: Feature implementation"*, *"Miky Derya mentioned you in shadcnuikit.com open graph image"*), cabeçalho `"Notifications"`, `aria-label="Open notifications"`, `sr-only "Unread"` misturado com botão `"Marcar como lido"` em pt-BR, e estado apenas em `useState` sem qualquer integração de backend.
- **Comportamento esperado:**
  - Substituir por central de notificações real em pt-BR (com estado vazio honesto ou alimentada por pendências reais) ou remover o sino até que o serviço de notificações seja implementado. *(Ver Dúvida #2.)*

---

#### `A02-06` — `FederationMatchdayCard` fabrica 4 partidas e horários fictícios (`buildUpcomingFixtures`), contradizendo `AppHeaderHud` e `nextMatch: null`
- **Severidade:** `ALTA`
- **Camada:** `UI`
- **Regra(s):** `AGENTS.md` (não inventar dados/regras), `estados-de-interface`
- **Arquivos e linhas:**
  - `apps/web/app/app/_components/use-active-federation-dashboard.ts:194-200`
  - `apps/web/app/app/_components/active-federation-dashboard-utils.ts:77-107`
  - `apps/web/app/app/federations/_shared/user-memberships.ts:346-365`
  - `apps/web/app/app/_components/federation-matchday-card.tsx:215-351`
- **Comportamento atual:**
  - O backend ainda não possui o módulo de partidas (`ListUserFederationsUseCase:242` retorna `nextMatch: null` e `GetFederationDashboardUseCase` não retorna confrontos).
  - Ainda assim, `useActiveFederationDashboard:194-200` invoca `buildUpcomingFixtures(activeClub, liveClubs, 4)` sempre que `!isLiveDraftPending`, pegando os 4 primeiros clubes da divisão, inventando `"Rodada 01..04"`, mando de campo pela paridade de `club.name.length + opponent.name.length`, e horários falsos (`"Hoje • 21:00"`, `"Amanhã • 20:30"`, `"Sáb • 19:00"`, `"Dom • 21:30"`).
  - Isso confunde o usuário com partidas que não existem e cria contradição direta com o `AppHeaderHud`, que lê `activeMembership.nextMatch` (`null`) e não mostra confronto algum.
- **Comportamento esperado:**
  - Remover a fabricação client-side de partidas (`buildUpcomingFixtures` e `NEXT_MATCH_KICKOFF_SLOTS`) e exibir o estado vazio real até que o módulo `match` forneça `upcomingFixtures` reais na API do Dashboard e `nextMatch` em `/me/federations`. *(Ver Dúvida #4.)*

---

#### `A02-07` — Pedidos de entrada (`federation_join_requests`), preferências pendentes (`club_preference_requests`) e pendências administrativas invisíveis no Catálogo, `/my-federations`, Sidebar e Dashboard + `status === 'pending_request'` morto
- **Severidade:** `ALTA`
- **Camada:** `API + Domínio + UI`
- **Regra(s):** `FED-MEM-04`, `FED-MEM-12`
- **Arquivos e linhas:**
  - `apps/api/src/modules/federation/application/use-cases/list-user-federations/list-user-federations.use-case.ts:127-245` (`pendingPreferencesCount: 0` hardcoded, ignora `federation_join_requests`)
  - `apps/api/src/modules/federation/domain/enums/federation.enum.ts:45-51` (`'pending_request'` nunca gravado em `FederationMember`)
  - `apps/api/src/modules/federation/domain/entities/federation-member.entity.ts:1-265` (nenhum método transiciona para `'pending_request'`)
  - `apps/api/src/modules/federation/application/use-cases/onboarding/manage-club-preferences.use-case.ts:122-146` (cria `ClubPreferenceRequest` sem atualizar status do membro)
  - `apps/web/app/app/federations/_components/federations-catalog.tsx:212-247, 267-298`
  - `apps/web/app/app/my-federations/_components/my-federations-workspace.tsx:45, 228-237`
  - `apps/web/app/app/my-federations/_components/membership-club-card.tsx:196, 215`
  - `apps/web/app/app/_components/federation-hero-banner.tsx:86, 268, 288`
  - `apps/web/components/team-switcher.tsx:98`
  - `apps/web/lib/menu-list.ts:62-145`
- **Comportamento atual:**
  1. Solicitações de entrada em federações `visibility = 'request'` ficam em `federation_join_requests` (sem criar `federation_members`), mas `GET /me/federations` consulta apenas `federation_members`. Como resultado, os pedidos enviados pelo usuário **não aparecem** em `/app/my-federations` nem alteram o card da federação no Catálogo `/app/federations` (que segue exibindo `"Solicitar Entrada"`).
  2. Quando um membro em `admin_assign` envia preferências de clube (`club_preference_requests`), `member.status` continua `'unassigned'` (nunca vira `'pending_request'`) e `ListUserFederationsUseCase:240` devolve `pendingPreferencesCount: 0` hardcoded (campo aliás não consumido em nenhum componente da UI). Com isso, todo o código condicional `status === "pending_request"` em `FederationHeroBanner`, `MembershipClubCard` e `TeamSwitcher` é **código morto**.
  3. No Catálogo (`/app/federations`), `federations-catalog.tsx:212-222` só reconhece como membro quem tem `status === 'bound' || status === 'staff'`. Membros já filiados com `status === 'unassigned'` ou `'waitlist'` não recebem badge de vínculo/fila e veem novamente o CTA `"Entrar na Federação"`.
  4. Organizadores (`owner`/`admin`) não recebem nenhum indicador/badge de pendências administrativas abertas (`join_requests` + `preference_requests` + `club_change_requests`) na Sidebar (`getMenuList`), em `/app` nem em `/app/my-federations`.
- **Comportamento esperado:**
  - Expor em `GET /me/federations` (ou endpoint dedicado de `/me`) tanto os `pendingJoinRequests` do usuário quanto a sinalização de `hasPendingClubPreference` / `pendingPreferencesCount` real e `adminPendingActionsCount` para `owner`/`admin`.
  - Refletir no Catálogo todos os estados do usuário (membro com clube, staff, sem clube, fila `#N`, pedido de entrada pendente) e exibir badge de pendências administrativas na Sidebar e em `/app/my-federations`. *(Ver Dúvidas #1, #2 e #5.)*

---

#### `A02-08` — Falhas de API silenciadas em `/app/federations` e `/app/my-federations` (falsos estados vazios) + erro sem tratamento por `code` no Dashboard/Provider + ausência de `loading.tsx`/`error.tsx`
- **Severidade:** `ALTA`
- **Camada:** `UI`
- **Regra(s):** `estados-de-interface`, `contratos-de-api`
- **Arquivos e linhas:**
  - `apps/web/lib/federations.api.ts:227-240` (`fetchPublicFederationsServer`)
  - `apps/web/app/app/federations/page.tsx:7, 36`
  - `apps/web/app/app/my-federations/_components/my-federations-workspace.tsx:48-59, 83-99, 241-276`
  - `apps/web/components/app-header-hud.tsx:49-65`
  - `apps/web/components/active-federation-provider.tsx:108-115`
  - `apps/web/app/app/_components/use-active-federation-dashboard.ts:112-117`
  - Rotas `apps/web/app/app/{page.tsx,my-federations/page.tsx,federations/page.tsx}` (sem `loading.tsx`/`error.tsx`)
- **Comportamento atual:**
  1. **`/app/federations`:** `fetchPublicFederationsServer()` faz `if (!response.ok) return [];` e `catch { return []; }`. Em qualquer queda ou 500 da API, a tela renderiza falsamente *"Nenhuma federação encontrada — Ainda não há federações disponíveis no catálogo"* sem alerta de erro nem ação de recarregar.
  2. **`/app/my-federations`:** `MyFederationsWorkspace` não consome `membershipsError` nem `refreshMemberships` de `useActiveFederation()`. Se `GET /me/federations` falhar, exibe o estado vazio *"Você Ainda Não Participa de Nenhuma Federação"* sem aviso de erro nem botão *"Tentar novamente"*. Além disso, o estado de carregamento (`lines 83-99`) é um texto simples sem skeleton proporcional às dimensões finais (causa layout shift).
  3. **`AppHeaderHud`:** ignora `membershipsError` e exibe *"Nenhuma federação ativa — Explorar catálogo"* quando o carregamento falha.
  4. **`ActiveFederationProvider` e `useActiveFederationDashboard`:** descartam o objeto de erro no `catch` sem usar `extractOnboardingApiError` / `code` do envelope da API; até um `404 FEDERATION_NOT_FOUND` (ex.: usuário removido da federação) ou `401` exibe a mensagem genérica *"Verifique sua conexão e tente novamente"*.
  5. Nenhuma das 3 rotas (`/app`, `/app/my-federations`, `/app/federations`) implementa `loading.tsx` ou `error.tsx` do Next.js App Router.
- **Comportamento esperado:**
  - Distinguir explicitamente estado **erro** vs **vazio** em `/app/federations`, `/app/my-federations` e `AppHeaderHud`, com `role="alert"` e botão *"Tentar novamente"*.
  - Mapear erros pelo `code` retornado pela API (`extractOnboardingApiError`) no Provider e no Dashboard.
  - Adicionar skeleton estrutural em `/app/my-federations` e boundaries `loading.tsx`/`error.tsx` nas rotas.

---

#### `A02-09` — Contrato de `club.managerId` inconsistente entre endpoints (`userId` em `/me/federations` e `/dashboard` vs `memberId` em `/onboarding`, `/invites` e `/club-draw`)
- **Severidade:** `ALTA`
- **Camada:** `API + Contratos`
- **Regra(s):** `contratos-de-api`, `fonte-unica-de-regras`
- **Arquivos e linhas:**
  - `apps/api/src/modules/federation/application/use-cases/list-user-federations/list-user-federations.use-case.ts:211` (`managerId: request.userId`)
  - `apps/api/src/modules/federation/application/use-cases/get-federation-dashboard/get-federation-dashboard.use-case.ts:304` (`managerId: manager?.member.userId ?? null`)
  - `apps/api/src/modules/federation/application/use-cases/onboarding/get-federation-onboarding.use-case.ts:541` (`managerId: manager?.member.id ?? null`)
  - `apps/api/src/modules/federation/application/use-cases/invites/list-federation-invites.use-case.ts:203` (`managerId: manager?.member.id ?? null`)
  - `apps/web/lib/federations.api.ts:487-492, 1199-1203` (`mapDashboardApiToScenarioAndMetadata` usa `userId` em `scenario.currentUser.id` enquanto `mapOnboardingApiToScenario` usa `memberId`)
- **Comportamento atual:**
  - O tipo compartilhado `OnboardingClub` declara `managerId: string | null`, mas seu valor semântico muda conforme o endpoint de origem: é **`userId`** em `/me/federations` e `/federations/:id/dashboard`, e **`memberId`** em `/onboarding`, `/invites` e `club-draw`.
- **Comportamento esperado:**
  - Padronizar `club.managerId` como **`memberId`** em todos os endpoints da API (incluindo `/me/federations` e `/dashboard`), evitando bugs silenciosos em comparações com `membership.memberId`. *(Ver Dúvida #5.)*

---

#### `A02-10` — `GET /federations` sem paginação/limite no servidor + carga integral em memória de todas as temporadas/elencos + divergência de semântica de filtros entre API e UI
- **Severidade:** `ALTA`
- **Camada:** `API + Banco`
- **Regra(s):** `contratos-de-api` ("Listas"), `fonte-unica-de-regras`, `seguranca-de-aplicacao`
- **Arquivos e linhas:**
  - `apps/api/src/modules/federation/infrastructure/http/controllers/federation.controller.ts:34-40`
  - `apps/api/src/modules/federation/infrastructure/http/dtos/list-public-federations-query.dto.ts:1-23`
  - `apps/api/src/modules/federation/infrastructure/database/prisma/repositories/prisma-federation.repository.ts:103-118`
  - `apps/api/src/modules/federation/application/use-cases/list-public-federations/list-public-federations.use-case.ts:63-155`
  - `apps/api/src/modules/season/infrastructure/database/prisma/repositories/prisma-season.repository.ts:52-74`
  - `apps/api/src/modules/club/infrastructure/database/prisma/repositories/prisma-club-player.repository.ts:36-98`
  - `apps/api/src/modules/federation/infrastructure/database/prisma/repositories/prisma-federation-member.repository.ts:154-174`
- **Comportamento atual:**
  1. `GET /federations` (`@Public()`) não tem `page`/`limit`/`cursor` nem teto de registros: `findPublicFederations()` carrega **todas** as federações públicas da plataforma sem tie-breaker `{ id: 'asc' }`, depois carrega **todas** as temporadas históricas delas (com 4 colunas JSONB pesadas cada, via `PrismaSeasonRepository.findLatestByFederationIds:58-64`), todas as competições e contagens de clubes, e só no final aplica `items.filter(...)` em JS.
  2. O frontend (`fetchPublicFederationsServer`) nem passa os filtros para a API — baixa o catálogo inteiro em toda visita a `/app/federations` e pagina localmente.
  3. **Divergência de semântica de filtros (API × UI):** `ListPublicFederationsQueryDto:11` aceita `status` em `['open', 'request', 'pending', 'closed', 'all']`, **sem `'full'`** (que a UI oferece em `STATUS_FILTER_OPTIONS`); a busca no backend usa `.toLowerCase().includes(...)` **sensível a acentos**, enquanto a UI normaliza NFD (`"federacao"` encontra `"Federação"` na UI, mas falha na API).
  4. `PrismaClubPlayerRepository.getRosterStatsByClubIds:46-95` puxa todos os `ClubPlayer` + `Player` da temporada inteira (até 64 × 32 = 2.048 linhas por chamada a `GET /dashboard`) em memória só para computar `COUNT`, `AVG(overall)` e top 3 destaques.
  5. `PrismaFederationMemberRepository.findManyByUser:168` ordena apenas por `{ joinedAt: 'desc' }` sem desempate `{ id: 'asc' }`.
- **Comportamento esperado:**
  - Implementar paginação, ordenação allowlist e filtros consistentes server-side em `GET /federations` com limite máximo imposto pelo servidor e tie-breaker `{ id: 'asc' }`.
  - Otimizar `findLatestByFederationIds` (usando `DISTINCT ON (federation_id)` ou `take` escopado sem carregar JSONBs de temporadas encerradas quando não usados) e `getRosterStatsByClubIds` (agregação SQL ou `ROW_NUMBER()` para top 3). *(Ver Dúvida #5.)*

---

#### `A02-11` — `deriveMarketWindowStatus` ignora tabela real `transfer_windows` (`fixed_windows` sempre exibe `"Mercado: Aberto"` e `'closing_soon'` é inalcançável)
- **Severidade:** `ALTA`
- **Camada:** `Domínio + API`
- **Regra(s):** `MKT-TRF-02`
- **Arquivos e linhas:**
  - `apps/api/src/modules/federation/application/use-cases/list-user-federations/list-user-federations.use-case.ts:101-114`
  - `apps/api/src/modules/federation/application/use-cases/get-federation-dashboard/get-federation-dashboard.use-case.ts:317-321`
- **Comportamento atual:**
  - `deriveMarketWindowStatus` verifica apenas `windowRegime === 'closed'` e retorna `'open'` para qualquer outro regime — incluindo `windowRegime === 'fixed_windows'` mesmo quando nenhuma janela de transferências está aberta em `transfer_windows`.
  - O valor `'closing_soon'` existe no tipo e em todos os componentes da UI, mas nunca pode ser produzido pelo backend.
  - Para `staff` sem clube (`boundClub === null`), `isEconomyFrozen` assume `false`, exibindo `"Mercado: Aberto"` mesmo quando o regime de janelas fixas estiver fechado.
- **Comportamento esperado:**
  - Consultar janelas ativas de `transfer_windows` (usando `Clock.now()`) quando `windowRegime === 'fixed_windows'`, retornando `'open'`, `'closing_soon'` (ex.: últimas 24h de janela aberta) ou `'closed'` com fidelidade à regra `MKT-TRF-02`.

---

#### `A02-12` — `GetFederationDashboardUseCase` omite `format`, `stages` e zonas das divisões (tabela com cores hardcoded) e painel `"Estrutura da Federação"` no Dashboard omite completamente as Copas
- **Severidade:** `ALTA`
- **Camada:** `API + UI`
- **Regra(s):** `CMP-FMT-01`, `CMP-QLF-01`
- **Arquivos e linhas:**
  - `apps/api/src/modules/federation/application/use-cases/get-federation-dashboard/get-federation-dashboard.use-case.ts:211-235`
  - `apps/web/lib/federations.api.ts:461-525`
  - `apps/web/app/app/_components/federation-sidebar-panels.tsx:210-296`
  - `apps/web/app/app/_components/federation-standings-card.tsx:180-189`
- **Comportamento atual:**
  1. `GetFederationDashboardUseCase` envia `divisions` apenas com `{ id, name, acronym, divisionLevel, color, clubsCount }`, omitindo `format`, `stages`, `promotionSlots`, `relegationSlots` e classificados para mata-mata/copas.
  2. Por falta desses dados, `FederationStandingsCard:180-189` pinta de forma hardcoded o `1º` lugar de amarelo (`quaternary`) e `2º–3º` de verde (`primary`), sem refletir zonas reais da liga (acesso, descenso, classificação).
  3. O módulo `"Estrutura da Federação"` em `FederationSidebarPanels:210-296` exibe apenas `scenario.divisions` (`"${divisions.length} div."`), omitindo por completo as **Copas** da temporada (embora `GET /dashboard` já retorne `cups` e `mapDashboardApiToScenarioAndMetadata` as coloque em `metadata.competitions`).
  4. Ainda em `FederationSidebarPanels:273, 286`, campos nulos da ficha técnica caem em fallbacks hardcoded (`"PES6J Server"` e `"Semanal"`) mesmo quando não foram configurados.
- **Comportamento esperado:**
  - Enriquecer `divisions` em `GET /dashboard` com `format`, `stages` e zonas reais (`promotionSlots`, `relegationSlots`, `knockoutQualifiers`), refletindo-os em `FederationStandingsCard`.
  - Renderizar as **Copas** da temporada no card `"Estrutura da Federação"` (além das divisões) e exibir `"Não informado"` / omitir o bloco quando `connectionType` ou `scheduleCadence` forem `null`.

---

### MÉDIA

#### `A02-13` — Troca de federação (`TeamSwitcher`/`Alt+1..9`) pode enviar `member` para `/invites` (`403`) + race condition em `lastSyncedPathnameRef` + logout não limpa `activeFederationId` + listener `"storage"` excessivo
- **Severidade:** `MÉDIA`
- **Camada:** `UI`
- **Regra(s):** `seguranca-de-aplicacao`, `estados-de-interface`
- **Arquivos e linhas:**
  - `apps/web/components/active-federation-provider.tsx:74-80, 131, 141-160, 171-187`
  - `apps/web/components/team-switcher.tsx:120-154, 240-247`
  - `apps/web/app/app/federations/_shared/user-memberships.ts:127-180`
- **Comportamento atual:**
  1. **Rota restrita ao alternar federação:** se o usuário estiver em `/app/federations/<FED-A>/invites` (como `owner`/`admin`/`commissioner`) e usar o `TeamSwitcher` ou `Alt+2` para trocar para `<FED-B>` onde tem `role === 'member'`, `resolveTargetHrefForSwitch(..., 'preserve_subroute')` navega para `/app/federations/<FED-B>/invites`, gerando tela de erro `403`.
  2. **Race condition de sincronização de rota:** em `ActiveFederationProvider:141-160`, se o usuário navegar para `/app/federations/<NEW-ID>/onboarding` imediatamente após deploy/resgate antes de `memberships` terminar de recarregar, `lastSyncedPathnameRef.current` já memoriza o `pathname`, `matchesMembership` dá `false` e o efeito retorna; quando `memberships` finalmente inclui `<NEW-ID>`, o efeito é pulado por causa de `lastSyncedPathnameRef.current === pathname` e `selectedFederationId` não é salvo no `sessionStorage`.
  3. **Logout sem limpeza de `sessionStorage`:** quando `!accessToken` (`lines 74-80`), `selectedFederationId` é zerado em memória mas `saveActiveFederationId(null)` não é chamado; um segundo usuário que faça login na mesma aba e compartilhe federação herda a seleção anterior.
  4. **Listener `"storage"` genérico (`line 131`):** qualquer escrita em `localStorage` por qualquer outra tela dispara um novo `GET /me/federations`.
- **Comportamento esperado:**
  - Em `selectFederation` / `resolveTargetHrefForSwitch`, verificar o papel na federação destino (redirecionando `/invites` para `/app` se o papel for `member`).
  - Só marcar `lastSyncedPathnameRef.current = pathname` depois de confirmar `matchesMembership` (ou sincronizar por `(pathname, routeFederationId)`).
  - Chamar `saveActiveFederationId(null)` quando `!accessToken` e filtrar o evento `"storage"` pela chave relevante (ou usar apenas o evento customizado `USER_MEMBERSHIPS_UPDATED_EVENT`).

---

#### `A02-14` — CTAs desalinhados durante `isLiveDraftPending` (destacam `"Mercado"` fechado em vez de `"Sala de Draft"`), Dashboard usa `activeMembership.club` stale e badge de `"Atividade Recente"` diverge da lista truncada
- **Severidade:** `MÉDIA`
- **Camada:** `UI`
- **Regra(s):** `estados-de-interface`, `DRF-AUT-01`
- **Arquivos e linhas:**
  - `apps/web/app/app/_components/federation-hero-banner.tsx:307-335`
  - `apps/web/app/app/_components/active-federation-dashboard.tsx:266-312`
  - `apps/web/app/app/_components/use-active-federation-dashboard.ts:78`
  - `apps/web/app/app/_components/federation-sidebar-panels.tsx:157-177, 326-339`
  - `apps/web/app/app/my-federations/_components/membership-club-card.tsx:301-339`
  - `apps/web/app/app/my-federations/_components/my-federations-workspace.tsx:526-550`
- **Comportamento atual:**
  1. Quando `isLiveDraftPending === true` e o usuário tem clube, o botão primário do Hero (`federation-hero-banner.tsx:310`) e os botões de atalho em `/app/my-federations` e `FederationSidebarPanels` destacam **"Mercado & Leilões"** (mesmo com mercado `FECHADO` aguardando draft!), sem CTA primário de **"Sala de Draft"** no Hero nem em `/my-federations`.
  2. Em `ActiveFederationDashboard`, `FederationHeroBanner`, `FederationMatchdayCard`, `FederationSquadCard` e `FederationSidebarPanels` leem `activeMembership.club` (vindo do cache do `ActiveFederationProvider` / `/me/federations`) em vez do clube atualizado de `currentDashboard.clubs`. Se o elenco, saldo ou OVR mudar entre o carregamento do provider e o fetch do dashboard, a tabela de classificação mostra os dados novos enquanto Hero, Squad e Economia mostram dados antigos.
  3. Em `FederationSidebarPanels:326-337`, o badge no cabeçalho de `"Atividade Recente"` exibe `auditLog.length` (ex.: `15`), enquanto a lista mostra apenas `auditLog.slice(0, 5)` sem link *"Ver tudo"* nem indicação de truncamento; o texto vazio diz *"durante esta sessão"* (resquício de protótipo em `sessionStorage`).
- **Comportamento esperado:**
  - Priorizar o CTA **"Sala de Draft"** no Hero e em `/app/my-federations` quando `isLiveDraftPending === true`.
  - Derivar o clube exibido no Dashboard a partir de `currentDashboard.clubs` (fonte única da tela) com fallback seguro.
  - Alinhar contador/paginação de `"Atividade Recente"` e atualizar a copy vazia para *"Nenhum evento recente registrado nesta federação."*

---

#### `A02-15` — Filtros, busca, ordenação, paginação e modo Grade/Tabela de `/app/federations`, `/app/my-federations` e `/app` vivem em `useState` local em vez da URL (`searchParams`)
- **Severidade:** `MÉDIA`
- **Camada:** `UI`
- **Regra(s):** `estados-de-interface` ("Filtro, ordenação, página e aba selecionada vivem na URL")
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/_components/use-federations-catalog.ts:16-24`
  - `apps/web/app/app/my-federations/_components/my-federations-workspace.tsx:61-63`
  - `apps/web/app/app/_components/use-active-federation-dashboard.ts:163-166`
- **Comportamento atual:**
  - Todos os filtros, busca, página, tamanho de página (`/app/federations`), modo Grade/Comparativo (`/app/my-federations`) e divisão selecionada (`/app`) são perdidos em qualquer recarregamento (`F5`) e não podem ser compartilhados por link.
- **Comportamento esperado:**
  - Sincronizar filtros, ordenação, paginação e abas/visualização com `searchParams` da URL (combinado com filtragem/paginação server-side em `/app/federations` conforme `A02-10`). *(Ver Dúvida #5.)*

---

#### `A02-16` — Alocação silenciosa de clube sem divisão em `divisions[0]`, nome/comportamento enganoso de `FindActiveSeason*` para temporadas encerradas e campo legado `isDeployedFromWizard`
- **Severidade:** `MÉDIA`
- **Camada:** `API + Domínio`
- **Regra(s):** `contratos-de-api`, `CMP-TEM-01`
- **Arquivos e linhas:**
  - `apps/api/src/modules/federation/application/use-cases/get-federation-dashboard/get-federation-dashboard.use-case.ts:276-278`
  - `apps/api/src/modules/federation/application/use-cases/list-user-federations/list-user-federations.use-case.ts:194-195, 231, 244`
  - `apps/api/src/modules/season/application/use-cases/find-active-seasons-by-federations/find-active-seasons-by-federations.use-case.ts:1-23`
  - `apps/api/src/modules/season/application/use-cases/find-active-season-by-federation/find-active-season-by-federation.use-case.ts:1-17`
- **Comportamento atual:**
  1. Em `GetFederationDashboardUseCase:276-278`, um clube com `divisionCompetitionId === null` (ex.: clube exclusivo de copa ou ainda sem divisão) recebe silenciosamente `divisionId: divisions[0]?.id` e `divisionName: divisions[0]?.name`, inflando artificialmente a tabela e a ocupação da 1ª divisão.
  2. `FindActiveSeasonByFederationUseCase` e `FindActiveSeasonsByFederationsUseCase` chamam `findLatestByFederation(Ids)` sem filtrar por `status` — quando a federação estiver entre temporadas (última temporada `finished`), `ListPublicFederationsUseCase` continua exibindo os dados/ocupação da temporada encerrada como se estivesse ativa, e `ListUserFederationsUseCase:231` cai no fallback `'Temporada 01'` mesmo quando `season === null`.
  3. `ListUserFederationsUseCase:244` retorna `isDeployedFromWizard: member.role === FederationMemberRole.OWNER`, flag herdada do protótipo em `sessionStorage` que não é usada na UI real e confunde propriedade (`owner`) com origem do deploy.
- **Comportamento esperado:**
  - Manter `divisionId: 'unassigned'` / `null` (sem inventar que o clube está na 1ª divisão).
  - Tornar explícito no nome/contrato se a consulta busca `latestSeason` (expondo `season.status` ao catálogo para indicar período entre temporadas) ou apenas temporada ativa.
  - Deprecar/remover `isDeployedFromWizard` no contrato HTTP.

---

#### `A02-17` — Código morto de protótipo acoplado à casca viva (`FEDERATIONS_MOCK_DATA` no bundle, URLs efêmeras do Google, `banners={[]}` e imports cruzados em `_components/` de outras rotas)
- **Severidade:** `MÉDIA`
- **Camada:** `UI`
- **Regra(s):** `frontend-nextjs-ui`, `.claude/rules/frontend.md`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/page.tsx:36` (`banners={[]}`)
  - `apps/web/app/app/federations/_components/federation-banners-data.ts:50-159` (URLs efêmeras `lh3.googleusercontent.com/aida-public/...`, não utilizado em runtime)
  - `apps/web/app/app/federations/_components/federation-mock-data.ts:4-619` (619 linhas + URLs efêmeras `lh3.googleusercontent.com/aida-public/...`, puxado no bundle por `active-federation-dashboard-utils.ts:7`)
  - `apps/web/app/app/_components/active-federation-dashboard-utils.ts:7, 189-217` (`getFederationCatalogMetadata` morto em produção)
  - `apps/web/app/app/federations/_shared/user-memberships-store.ts:1-66` (`loadAllUserMembershipsClient()` completamente morto em produção)
  - `apps/web/app/app/federations/_shared/user-memberships.ts:346-481` (`deriveMarketStatus` com `if (scenario.federationId === "5")`, `buildMembershipFromScenarioAndPatch`)
  - `apps/web/app/app/federations/_components/federation-grid.tsx:1-15` (wrapper pass-through redundante)
  - `apps/web/components/app-header-hud.tsx:20-24`, `apps/web/app/app/_components/use-active-federation-dashboard.ts:16-20`, `apps/web/app/app/_components/federation-hero-banner.tsx:31-32`, `apps/web/app/app/my-federations/_components/my-federations-workspace.tsx:38` (imports de `_components/` de rotas alheias: `finances/_components/finance-store.ts`, `new/finances/_components/finances-types.ts`, `onboarding/_components/onboarding-mock-data.ts`)
- **Comportamento atual:**
  - O utilitário `active-federation-dashboard-utils.ts` (carregado na página inicial `/app`) importa `FEDERATIONS_MOCK_DATA` inteiro (619 linhas com URLs efêmeras do Google) por causa da função morta `getFederationCatalogMetadata`.
  - Componentes globais (`AppHeaderHud`, Dashboard, `/my-federations`) violam a fronteira de encapsulamento de `_components/` por rota importando utilitários (`formatCompactCurrencyAmount`, `FederationOnboardingScenario`, `finance-store`) de dentro de subpastas `_components/` de outras rotas.
  - `FederationHighlightsCarousel`, `useAutoplayCarousel` e `FEDERATION_BANNERS_MOCK_DATA` existem mas recebem `banners={[]}` fixo em `federations/page.tsx:36`.
- **Comportamento esperado:**
  - Promover `formatCompactCurrencyAmount` e tipos compartilhados (`FederationScenario`/`ClubSummary`) para `apps/web/lib/` ou `apps/web/types/`; remover `loadAllUserMembershipsClient`, `getFederationCatalogMetadata`, `federation-grid.tsx` redundante e desacoplar `active-federation-dashboard-utils.ts` de `FEDERATIONS_MOCK_DATA`.
  - Definir o destino dos banners de destaque em `/app/federations` (remover mocks/URLs efêmeras ou alimentar com dados reais). *(Ver Dúvida #3.)*

---

#### `A02-18` — Lacunas relevantes na suíte de testes automatizados de A02 (DTO, Provider, Shell, Dashboard, `/my-federations` e Catálogo)
- **Severidade:** `MÉDIA`
- **Camada:** `Testes (API + UI)`
- **Regra(s):** `testing-mandatory`, `padroes-de-teste`, `politica-de-testes`
- **Arquivos e linhas:**
  - `apps/api/src/modules/federation/infrastructure/http/dtos/list-public-federations-query.dto.ts` (sem `.spec.ts`)
  - `apps/api/src/modules/federation/application/use-cases/get-federation-dashboard/get-federation-dashboard.use-case.spec.ts` (não testa `hidePreDrawnRoster` pós-draft, filtragem de logs não-financeiros para `member`, `cups`, `divisionId` órfão nem `draftSeed`)
  - `apps/api/src/modules/federation/application/use-cases/list-user-federations/list-user-federations.use-case.spec.ts` (não testa saldo vivo de `ClubFinancialAccount`, `fixed_windows` nem `pendingJoinRequests`)
  - `apps/web/components/{active-federation-provider,app-header-hud,team-switcher}.tsx` e `apps/web/app/app/{_components/use-active-federation-dashboard,my-federations/_components/my-federations-workspace,federations/_components/federations-catalog,federations/_components/join-by-invite-dialog}.ts(x)` (sem testes automatizados cobrindo os 4 estados: carregando/vazio/erro/sucesso)
- **Comportamento atual:**
  - Apenas utilitários puros (`menu-list`, `user-memberships`, `active-federation-dashboard-utils`, `federation-catalog-utils`, `federation-types`, `federations.api`) possuem testes unitários no frontend; toda a camada de estado/fetch/erro da Shell e das 3 telas principais está sem cobertura automatizada, e os specs da API não exercitam os casos de borda que originaram `A02-01..A02-04` e `A02-10..A02-12`.
- **Comportamento esperado:**
  - Cobrir cada correção no plano de conserto com testes de regressão na API (DTO + use cases + repo) e testes de comportamento na UI (os 4 estados assíncronos + tratamento por `code` + troca de contexto/permissões).

---

### BAIXA

#### `A02-19` — Higiene de UI, acessibilidade, copy e semântica em Shell, Dashboard, `/my-federations` e Catálogo
- **Severidade:** `BAIXA`
- **Camada:** `UI`
- **Regra(s):** `frontend-nextjs-ui`, `estados-de-interface`, `tempo-dinheiro-e-unidades`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/page.tsx:18, 30` e `apps/web/app/app/federations/_components/federations-catalog.tsx:168`: termo legado *"Comunidades Ativas de PES 6"*, *"comunidades clássicas"* e *"primeira comunidade"* em vez de *"Federações"*.
  - `apps/web/components/app-header-hud.tsx:166` e `apps/web/app/app/my-federations/_components/membership-club-card.tsx:239`: exibem `"PRÉ-TEMP."` / `"Pré-temporada"` quando `club.standing === null`, mesmo com a temporada já em andamento (`season.status === 'active'`).
  - `apps/web/app/app/federations/_components/federation-details-modal.tsx:104-108, 380-395`: quando `isAlreadyMember === true`, o bloco `"Condições de filiação"` ainda mostra o texto de não-membro (*"Ao confirmar sua entrada, você já poderá escolher um clube..."*).
  - `apps/web/app/app/federations/_components/federation-card.tsx:130-131, 238`: quando `participants.max === 0`, `getEffectiveFederationStatus` retorna `'open'` (pois `isFull` exige `max > 0`), exibindo badge `"Aberta"` + `"Capacidade indisponível 0/0"` + botão `"Entrar na Federação"` habilitado.
  - `apps/web/app/app/federations/_components/federation-details-modal.tsx:307`: `key={`${competition.type}-${competition.name}`}` sem ID estável (porque `ListPublicFederationsUseCase:114` não retorna `id` das competições).
  - `apps/web/app/app/my-federations/_components/membership-club-card.tsx:204-210`: usa `<h2>` no badge de status 9px quando `club === null` em vez do nome da federação.
  - `apps/web/components/nav-main.tsx:59, 85`: ícones `<item.icon />` sem `aria-hidden="true"`.
  - `apps/web/components/nav-user.tsx:72, 145`: classe legada `h-8 w-8` (preferir `size-8`) e item `"Sair"` sem estado de pending/disabled contra duplo clique em `onLogout`.
  - `apps/web/components/nav-club.tsx:49`: `key={item.title}` em vez de `item.url`.
  - `apps/web/app/app/_components/active-federation-dashboard-utils.ts:170-187`: `formatAuditTimestampBr` fixa `timeZone: "America/Sao_Paulo"` em vez de formatar no fuso local do navegador (ou fuso do usuário).
  - `apps/web/app/app/federations/_components/federation-types.ts:182-203`: `getSafeImageUrl` rejeita `http://localhost:...`, podendo bloquear preview local de assets servidos pela API em desenvolvimento sem HTTPS.
  - `apps/web/app/app/federations/_components/join-by-invite-dialog.tsx:29-48`: usa `useState` + validação manual em vez de `react-hook-form` + `zod` (conforme `frontend-nextjs-ui.md` §4).
- **Comportamento esperado:**
  - Corrigir copy (*"Federações"*), ajustar rótulo `"—"` quando `standing === null` em temporada ativa, adaptar aviso do modal para membros ativos, bloquear entrada quando `max === 0`, corrigir hierarquia de headings, `aria-hidden`, `size-8`, pending no logout, `id` das competições no catálogo e timezone local na formatação de datas.

---

## 4. Acoplamentos com Outras Seções

- **`A02 ← A01` (Auth & Infra):** `/app` e `/app/my-federations` dependem da hidratação client-side do `AuthProvider` (`A01-01`), formando hoje uma cascata serial de 3 requisições (`POST /auth/refresh` → `GET /me/federations` → `GET /federations/:id/dashboard`). Além disso, `AppHeaderHud` e `ActiveFederationProvider` precisam refletir corretamente o logout limpo e os erros por `code`.
- **`A02 ↔ A12` (Onboarding & Convites):** `FederationStatus = 'pending'` (`A02-02`), `hidePreDrawnRoster` pós-draft (`A02-03`), `club.managerId` (`userId` vs `memberId`, `A02-09`), visibilidade de `federation_join_requests` e `club_preference_requests` (`A02-07`), vazamento de `audit_logs` (`A02-04`) e acesso de `member` a `/invites` via `TeamSwitcher` (`A02-13`) se cruzam diretamente com `/onboarding` e `/invites`.
- **`A02 ↔ A14` (Sala de Draft ao Vivo):** `deriveIsLiveDraftPending`, exposição de `season.draftSeed` (`A02-04`) e CTAs primários de `"Sala de Draft"` durante `isLiveDraftPending` (`A02-14`) precisam estar sincronizados com o ciclo real da sala de draft.
- **`A02 ↔ A15` (Financeiro & Tesouraria):** `ListUserFederationsUseCase` precisa consumir `ClubFinancialAccount` vivo (`A02-01`), e o Dashboard precisa remover a heurística fictícia de `18%` e a dependência residual em `finance-store.ts` (`sessionStorage`) exibindo `accountingBalance`, `availableBalance`, `escrowReserved` e folha salarial real (além de saldos negativos).
- **`A02 ↔ A16` (Squad / Multi-Temporada):** `hidePreDrawnRoster` (`A02-03`), `FindActiveSeason*` retornando temporada encerrada (`A02-16`) e `getRosterStatsByClubIds` (`A02-10`) conversam com `modules/squad` e `modules/season`.
- **`A02 ↔ A17 / A18 / A19` (Protótipos Standings, Matches, Market):** zonas e copas no Dashboard (`A02-12`), remoção de `buildUpcomingFixtures` fake aguardando `match` (`A02-06`), `deriveMarketWindowStatus` lendo `transfer_windows` reais (`A02-11`), e remoção de `FEDERATIONS_MOCK_DATA`/`getFederationCatalogMetadata` (ainda importado pelo protótipo `standings`, `A02-17`).

---

## 5. Dúvidas de Produto / Arquitetura Específicas da `A02`

1. **Status de federação pública em pré-temporada (`draft_only`) no Catálogo (`A02-02`):**
   - Para uma federação pública lançada em modo `draft_only` (aguardando draft, hoje gravada como `status = 'pending'`), confirmamos separar completamente o **status global da federação** (ex.: `open` + badge secundário *"Pré-Temporada / Draft"*, ou status próprio `pre_season` com rótulo *"Pré-Temporada"* permitindo inscrição normalmente enquanto houver vagas) do **estado pessoal do usuário** (*"Pedido Enviado"* exibido apenas quando o usuário logado tiver `federation_join_request` pendente)?
2. **Sino de Notificações (`UserNotifications`) e Badges de Pendências Administrativas (`A02-05`, `A02-07`):**
   - No `AppHeaderHud`, o `UserNotifications` hoje é 100% mock em inglês do `shadcnuikit.com`. No plano de conserto desta fase, prefere: **(a)** transformá-lo em uma central enxuta em pt-BR alimentada por pendências reais já existentes (pedidos de entrada/preferência/troca para admins, status de solicitações do usuário, draft ao vivo) com estado vazio honesto quando não houver alertas, ou **(b)** remover/ocultar o sino da barra superior até a fase dedicada de notificações?
   - Confirmamos adicionar badge numérico de **pendências administrativas abertas** (`join_requests + preference_requests + club_change_requests`) para `owner`/`admin` no item *"Vínculo & Clube"* da Sidebar e em `/app/my-federations`?
3. **Carrossel de Banners no Catálogo (`/app/federations`) (`A02-17`):**
   - Hoje `federations/page.tsx` passa `banners={[]}` deixando `FederationHighlightsCarousel` e `federation-banners-data.ts` (com dados fictícios e URLs efêmeras do Google) inativos. Prefere: **(a)** manter o carrossel desativado e remover o arquivo de mock/URLs efêmeras até haver gestão real de destaques, ou **(b)** manter o carrossel ativo gerando banners dinâmicos reais a partir das federações públicas verificadas/com vagas + banner institucional *"Crie sua Federação"* (usando asset local)?
4. **Placeholder de Próximo Confronto (`FederationMatchdayCard`) & Escopo de `"Atividade Recente"` (`A02-04`, `A02-06`):**
   - Enquanto o módulo `match` não tiver backend real, confirmamos remover `buildUpcomingFixtures` (que inventa 4 jogos com horários `"Hoje • 21:00"`) e exibir um estado vazio honesto no `FederationMatchdayCard` (ex.: *"Calendário ainda não gerado nesta temporada"* + atalho para Central de Jogos / Sala de Draft)?
   - Em `"Atividade Recente"` do Dashboard (`GET /dashboard`), confirmamos restringir para `member` comum uma **allowlist de eventos públicos da federação + eventos do próprio clube** (`FEDERATION_DEPLOYED`, `CLUB_BOUND`, `CLUB_DRAW_LOCKED`, `DRAFT_COMPLETED`, `FINANCE_PAYROLL_ROUND_BILLED` e eventos do próprio clube), ocultando `INVITE_*`, `JOIN_REQUEST_*`, `PREFERENCE_*` e `CLUB_CHANGE_*` de terceiros (que ficam visíveis apenas para `owner`/`admin`/`commissioner`)?
5. **Canônico de `club.managerId` (`A02-09`) & Paginação Server-Side + `searchParams` no Catálogo (`A02-10`, `A02-15`):**
   - Confirmamos padronizar `club.managerId` como **`memberId`** em **todos** os endpoints (`/me/federations`, `/dashboard`, `/onboarding`, `/invites`, `/club-draw`)?
   - Para `/app/federations`, confirmamos migrar filtros, busca sem acentos, ordenação e paginação para **server-side com `searchParams` na URL** (`GET /federations?search=&status=&patch=&format=&onlyWithSlots=&onlyVerified=&sortBy=&page=&limit=`), além de exibir os `federation_join_requests` pendentes do usuário autenticado no Catálogo e em `/app/my-federations`?

---

## 6. Decisões Validadas

> **Validado pelo dono do produto em 2026-12-21.** Todas as diretrizes abaixo entram diretamente como especificação fechada para o `docs/ai/plano-conserto.md`.

1. **Status Global da Federação vs. Indicador Pessoal no Catálogo (`A02-02`):**
   - O **status da federação é estritamente global** (idêntico para todos os usuários): `open`, `request`, `closed` (+ derivado `full` quando lotada).
   - Federação pública em pré-temporada (`open_registrations` com draft pendente — *retificado na `A11` após remoção de `draft_only`*) utiliza status global **`open`** acompanhado de um **badge secundário `"Pré-Temporada / Draft"`** (permitindo entrada normalmente enquanto houver vagas e respeitando `full`/fila de espera ao lotar, eliminando o uso ambíguo de `FederationStatus = 'pending'`).
   - **`"Pedido Enviado"`** é exclusivamente um **indicador pessoal**, exibido apenas quando o usuário autenticado possuir um `federation_join_request` pendente naquela federação (removido do filtro de status global do catálogo).

2. **Remoção Temporária do Sino de Notificações & Badge de Pendências Administrativas (`A02-05`, `A02-07`):**
   - **Remover o sino `UserNotifications`** da barra superior global (`AppHeaderHud`) por enquanto (eliminando o mock em inglês do `shadcnuikit.com`), mantendo **mapeado no roadmap/backlog** que a plataforma implementará uma central dedicada de notificações reais em fase futura.
   - **Confirmado exibir badge numérico de pendências administrativas abertas** (`join_requests + preference_requests + club_change_requests`) para `owner`/`admin` no item *"Vínculo & Clube"* da Sidebar e em `/app/my-federations`.

3. **Banners de Destaque no Catálogo (`/app/federations`) (`A02-17`):**
   - **Remover `federation-banners-data.ts`** (dados mockados e URLs efêmeras do Google).
   - **Preservar o componente `FederationHighlightsCarousel` (e `useAutoplayCarousel`)**, mantendo-o oculto/desativado sempre que `banners` estiver vazio, e deixando **mapeado no roadmap** que a exibição dos banners será alimentada por **gestão manual** (curadoria administrativa) para divulgação de novas federações e eventos.

4. **Estado Vazio Honesto no `FederationMatchdayCard` & Allowlist de `"Atividade Recente"` (`A02-04`, `A02-06`):**
   - **Confirmado remover `buildUpcomingFixtures`** (e horários fictícios) exibindo um **estado vazio honesto** no `FederationMatchdayCard` enquanto não existir backend real do módulo `match`.
   - **Confirmado restringir `"Atividade Recente"` (`GET /dashboard`) para `member` comum** por meio de uma **allowlist explícita de eventos públicos da federação + eventos do próprio clube**, mantendo `INVITE_*`, `JOIN_REQUEST_*`, `PREFERENCE_*` e `CLUB_CHANGE_*` de terceiros (e logs `FINANCE_*` sob `club_and_admins`) restritos exclusivamente a **`owner` e `admin`** *(retificado conforme `A12` `FED-INV-03` e `A15` `FIN-AUT-01`, vedando exposição a `commissioner`)*.

5. **Canônico de `club.managerId` & Catálogo Server-Side com `searchParams` (`A02-09`, `A02-10`, `A02-15`):**
   - **Confirmado padronizar `club.managerId` como `memberId`** em todos os endpoints (`/me/federations`, `/dashboard`, `/onboarding`, `/invites`, `/club-draw`).
   - **Confirmado migrar filtros, busca sem acentos, ordenação e paginação de `/app/federations` para server-side com `searchParams` na URL** (`GET /federations?...&page=&limit=`, com limite máximo imposto pelo servidor), além de exibir os `federation_join_requests` pendentes do usuário autenticado tanto no Catálogo quanto em `/app/my-federations`.

> **Nota de Adendo Transversal (validada na `A18` — 2026-12-23):**
> - **Transparência automática das Regras de Súmula & Prints no Explorar (`/app/federations`) e na Navegação Interna:**
>   1. **Card da Federação no Explorar:** exibir badges compactos derivados automaticamente de `Season.operationsConfig` (nunca digitados na descrição livre): nível de dados (**`Súmula Completa`**, **`Placar + Gols`** ou **`Só Placar`**), **`Prints Obrigatórios`** (quando `requireScoreScreenshot === true`) e **`Notas PES 6`** (quando Notas Individuais/Participação estiverem em `optional` ou `required`).
>   2. **Visualização Expandida do Card no Explorar (pré-ingresso):** adicionar seção automática **`"Regras de Súmula & Prints"`** detalhando o que é registrado (`resultDetailLevel`, status de Notas `desligado | opcional | obrigatório`, Layer 2), política de prints (inclusive em W.O.) + telas do PES 6 usadas na liga, e fluxo operacional (`registerMode`, `approvalMode`, prazo de confirmação e expiração).
>   3. **Nova tela/seção fixa interna `"Regulamento & Regras da Liga"` (`menu-list.ts` → ex.: `/app/federations/[federationId]/rules`):** exibir (a) bloco automático **`"Regras de Súmula, Prints & Arbitragem"`** sincronizado com as configs da temporada, (b) acesso direto ao **Guia Visual das Telas do PES 6** (mesmo componente do `MatchReportDialog`, em PT-BR/EN com lembrete `L1/R1`) para consulta antes da 1ª rodada e (c) **Regras Livres do Organizador** em bloco separado exclusivo para normas externas (servidor, lag/queda, conduta).
