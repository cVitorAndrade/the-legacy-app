# Micro-Auditoria `A13` — Sorteio de Clubes (`club_draw`: 2 Modos, Segurança Pré-Lock & Sorteio Parcial)

- **Status:** `validado`
- **Trilha:** T3 — Telas Pós-Deploy Já Integradas ao Backend (Ponta a Ponta)
- **Data da auditoria:** 2026-12-22
- **Regime:** Somente leitura de código (zero alterações em código de produção ou migrações)
- **Resumo de achados:** **15 achados** (`5 CRÍTICA` · `5 ALTA` · `4 MÉDIA` · `1 BAIXA`)

---

## 1. Escopo Auditado (Leitura Integral Linha a Linha)

### Backend — Domínio, Erros & Serviços de `club_draw`
- `apps/api/src/modules/federation/domain/services/club-draw.service.ts` (+ `.spec.ts`)
- `apps/api/src/modules/federation/domain/entities/club-draw-session.entity.ts`
- `apps/api/src/modules/federation/domain/entities/club-draw-checkin.entity.ts`
- `apps/api/src/modules/federation/domain/entities/federation-onboarding-entities.spec.ts`
- `apps/api/src/modules/federation/domain/entities/{federation.entity.ts,federation-member.entity.ts}`
- `apps/api/src/modules/federation/domain/enums/federation.enum.ts`
- `apps/api/src/modules/federation/domain/repositories/club-draw-session.repository.ts`
- `apps/api/src/modules/federation/application/errors/federation-onboarding.errors.ts`

### Backend — Casos de Uso, Controllers, DTOs, Repositórios & Mappers Prisma
- `apps/api/src/modules/federation/application/use-cases/onboarding/manage-club-draw.use-case.ts`
- `apps/api/src/modules/federation/application/use-cases/onboarding/get-federation-onboarding.use-case.ts`
- `apps/api/src/modules/federation/application/use-cases/onboarding/federation-onboarding.use-cases.spec.ts`
- `apps/api/src/modules/federation/infrastructure/database/prisma/repositories/prisma-club-draw-session.repository.ts` (+ `prisma-federation-onboarding.repositories.spec.ts`)
- `apps/api/src/modules/federation/infrastructure/database/prisma/mappers/{prisma-federation-onboarding.mapper.ts,prisma-federation-onboarding.mapper.spec.ts,prisma-federation.mapper.ts}`
- `apps/api/src/modules/federation/infrastructure/http/controllers/{federation-onboarding.controller.ts,federation-invites-and-onboarding.controller.spec.ts}`
- `apps/api/src/modules/federation/infrastructure/http/dtos/{federation-onboarding.dto.ts,federation-invites-and-onboarding.dto.spec.ts,deploy-federation-request.dto.ts}`
- `apps/api/src/modules/federation/federation.module.ts`
- Cross-check de fronteira: `apps/api/src/modules/federation/application/use-cases/onboarding/{claim-and-waitlist.use-case.ts,manage-club-preferences.use-case.ts,manage-club-changes.use-case.ts}`, `apps/api/src/modules/federation/application/use-cases/invites/{create-federation-invite.use-case.ts,redeem-federation-invite.use-case.ts}`, `apps/api/src/modules/federation/application/use-cases/get-federation-dashboard/get-federation-dashboard.use-case.ts`, `apps/api/src/modules/federation/application/use-cases/deploy-federation/deploy-federation.use-case.ts`, `apps/api/src/modules/federation/infrastructure/database/prisma/repositories/prisma-federation-member.repository.ts`, `apps/api/src/modules/draft/application/services/draft-room-orchestrator.service.ts`

### Frontend — Lobby do Sorteio, Onboarding, Shared & Wizard Passo 06
- `apps/web/app/app/federations/[federationId]/onboarding/_components/club-draw-lobby.tsx`
- `apps/web/app/app/federations/[federationId]/onboarding/_components/use-club-onboarding.ts`
- `apps/web/app/app/federations/[federationId]/onboarding/_components/club-onboarding-shell.tsx`
- `apps/web/app/app/federations/[federationId]/onboarding/_components/club-bound-success-view.tsx`
- `apps/web/app/app/federations/[federationId]/onboarding/_components/admin-assignment-board.tsx`
- `apps/web/app/app/federations/[federationId]/onboarding/_components/onboarding-status-sidebar.tsx`
- `apps/web/app/app/federations/[federationId]/onboarding/_components/self-pick-club-grid.tsx`
- `apps/web/app/app/federations/_shared/{club-assignment.ts,club-assignment.test.ts}`
- `apps/web/app/app/federations/new/review/_components/{review-club-assignment-section.tsx,deploy-confirm-dialog.tsx,review-types.ts,review-validation.ts,use-review-wizard.ts}`
- `apps/web/lib/federations.api.ts`

### Banco de Dados & Documentação
- `packages/database/prisma/schema.prisma` (`ClubDrawSession`, `ClubDrawCheckin`, `Federation`, `FederationMember`, `Season`)
- `packages/database/prisma/migrations/20261214001000_add_onboarding_requests_and_club_draw/migration.sql`
- `apps/api/test/database-constraints.e2e-spec.ts`
- `docs/adr/0004-membros-onboarding-historico-tecnicos-e-convites.md`, `docs/ai/{plano-micro-auditoria.md,produto-e-dominio.md,catalogo-de-regras.md}`

---

## 2. Conformidades & Pontos Fortes Verificados

- **Motor puro determinístico e invariante à ordem de entrada:** `runDeterministicClubDraw` (`club-draw.service.ts:120-243`) não usa `Math.random()` nem `Date.now()`, deduplica `clubs` e `participants` e ordena canonicamente por codepoint de ID antes do embaralhamento (`Mulberry32` + `FNV-1a`), garantindo reprodutibilidade estrita para uma mesma `(seed, entradas)`.
- **Separação de papéis na borda HTTP (`FED-MEM-05`, `FED-MEM-09`):** `PATCH /club-draw/seed` e `POST /club-draw/lock` são protegidos por `@FederationRoles(OWNER, ADMIN)` (impedindo `commissioner` e `member` de alterar seed ou travar o sorteio), enquanto `POST /club-draw/check-in` permite que `owner`, `admin` e `commissioner` sem clube participem normalmente mantendo seu `role` administrativo ao serem sorteados (`member.bindClub`).
- **Lock pessimista na sessão + transação única no `lockDraw`:** `PrismaClubDrawSessionRepository.lockSessionForUpdate` executa `SELECT ... FOR UPDATE` na sessão de sorteio, `updateSession` aplica transição condicional `WHERE status = 'lobby'`, e todas as vinculações (`updateClubEconomyUseCase`, `federationMemberRepository.update`, `openClubManagerTenureUseCase`, `cancelPendingByMember`, `audit_log` e `outbox`) rodam na mesma transação com validação de `expectedVersion` do clube.
- **Clubes já ocupados excluídos automaticamente do sorteio:** `runDeterministicClubDraw` filtra `club.managerId !== null` e `ManageClubDrawUseCase.lockDraw` só aceita participantes com `member.clubId === null`, impedindo sobrescrita de vínculos já ativos.
- **Base relacional e constraints iniciais no PostgreSQL:** `club_draw_sessions` e `club_draw_checkins` já contam com índice único parcial para `1` lobby por `(federationId, seasonId)`, `@@unique([sessionId, memberId])`, `CHECK` de tamanho de seed e cobertura em `database-constraints.e2e-spec.ts`.

---

## 3. Achados Numerados (`A13-01`–`A13-15`)

### CRÍTICA

#### `A13-01` — Vazamento pré-sorteio de `seed`, `fingerprint`, `potLabel` (`Divisão / Pote`) e simulação completa no navegador para membros comuns (+ vazamento indireto via `GET /dashboard` e `auditLog`)
- **Severidade:** `CRÍTICA`
- **Camada:** `API + UI`
- **Regra(s):** `FED-MEM-05`, `PLT-TEN-01`, `seguranca-de-aplicacao`
- **Arquivos e linhas:**
  - `apps/api/src/modules/federation/application/use-cases/onboarding/get-federation-onboarding.use-case.ts:539-555, 572-591`
  - `apps/api/src/modules/federation/application/use-cases/get-federation-dashboard/get-federation-dashboard.use-case.ts:327-331, 361`
  - `apps/web/app/app/federations/[federationId]/onboarding/_components/use-club-onboarding.ts:242-265`
  - `apps/web/app/app/federations/[federationId]/onboarding/_components/club-draw-lobby.tsx:287-309, 369-410`
- **Comportamento atual:**
  1. **Exposição da `seed` pré-lock na API:** `GetFederationOnboardingUseCase` (`lines 544-555`) envia `drawSession.seed` em texto claro para **todos os membros** (`member`, `commissioner`, `admin`, `owner`) enquanto `drawSession.status === 'lobby'`.
  2. **Vazamento por dois canais secundários:**
     - `manage-club-draw.use-case.ts:132-135, 200-203` e `get-federation-onboarding.use-case.ts:539-542` inicializam a seed do sorteio de clubes copiando `season.draftConfig['seed']`, que já é exposta a **todos** os membros em `GET /federations/:id/dashboard` (`season.draftSeed`, `get-federation-dashboard.use-case.ts:361`, acoplado à `A02`).
     - `GetFederationOnboardingUseCase:572-591` entrega `CLUB_DRAW_SEED_UPDATED` (com a nova seed no `summary`!) no `auditLog` de membros comuns (`A12-03`).
  3. **Simulação completa rodando no navegador de todo membro + vazamento visual na tabela:** em `use-club-onboarding.ts:258-263`, o frontend executa `simulateClubDraw(...)` no cliente mesmo para membros comuns antes do lock. Em `club-draw-lobby.tsx`:
     - linhas `287-308` exibem o botão **"Copiar Seed"** (`{drawSeed}`) e o **`Hash: {simulation.fingerprint}`** para membros comuns antes do lock;
     - linhas `397-405` escondem apenas o nome do clube (`"Revelado ao travar sorteio"`), **mas renderizam `pair.order` e `pair.potLabel` (`Pote 1 • Série A` vs `Pote 2 • Série B`) em texto claro!** Qualquer membro vê imediatamente em qual divisão vai cair antes do sorteio;
     - ainda mais grave: como o objeto `simulation.pairs` completo (com `clubName` e `clubId`!) já foi computado em memória no navegador do membro a partir dos dados de `GET /onboarding`, basta abrir o DevTools (ou rodar o código público de `simulateClubDraw`) para descobrir **o clube exato de todos os participantes antes do lock** e manipular seu check-in (saindo/entrando conforme outros entram) para forçar um clube melhor!
- **Comportamento esperado:**
  - Enquanto `status === 'lobby'`, o backend **nunca** deve retornar `seed`, `fingerprint`, `pairs` ou eventos `CLUB_DRAW_SEED_UPDATED` com seed para membros comuns (nem reaproveitar `season.draftConfig.seed`).
  - O frontend não deve rodar `simulateClubDraw` nem renderizar tabela de pareamentos, coluna `Divisão / Pote`, `seed` ou `fingerprint` antes do lock — exibindo apenas a lista de participantes confirmados, potes configurados e clubes elegíveis no pote; `seed`, `fingerprint` e tabela oficial de pareamentos passam a ser revelados **somente após `status === 'locked'`**.

---

#### `A13-02` — Vulnerabilidade de fair-play (*Seed Cherry-Picking*): Organizador vê o resultado completo (`Técnico → Clube`) em dry-run antes de travar e pode re-sortear a seed indefinidamente — inclusive participando do sorteio
- **Severidade:** `CRÍTICA`
- **Camada:** `Domínio + API + UI`
- **Regra(s):** `FED-MEM-05`, `FED-MEM-09`
- **Arquivos e linhas:**
  - `apps/api/src/modules/federation/application/use-cases/onboarding/manage-club-draw.use-case.ts:167-249, 251-380`
  - `apps/web/app/app/federations/[federationId]/onboarding/_components/club-draw-lobby.tsx:266-409`
  - `apps/web/app/app/federations/[federationId]/onboarding/_components/use-club-onboarding.ts:242-265`
- **Comportamento atual:**
  - Na visão `"Organizador"` (`isAdminViewer && !isDrawLocked`), `ClubDrawLobby` exibe a tabela completa de dry-run revelando **`pair.clubName` para cada técnico** (`club-draw-lobby.tsx:397-400`), acompanhada de input livre de `seed` e do botão **"Nova Seed"** (`updateClubDrawSeed`), que pode ser clicado quantas vezes o admin quiser antes de apertar **"Executar e Travar Sorteio Oficial"**.
  - Como `owner` e `admin` podem participar normalmente do sorteio para comandar um clube (`FED-MEM-09`, testado inclusive em `federation-onboarding.use-cases.spec.ts:716-778`), **o organizador pode re-sortear a seed dezenas de vezes olhando os resultados em tempo real até cair na Série A ou com o clube que quer (ou favorecer amigos)** e só então travar o sorteio!
  - Pior: mesmo sem clicar em `"Nova Seed"` na API, o admin pode testar milhares de seeds localmente em JavaScript, descobrir qual string coloca o clube desejado no seu `memberId`, digitar essa única seed em `PATCH /club-draw/seed` (deixando apenas 1 entrada limpa no `audit_log`) e travar!
- **Comportamento esperado:**
  - Eliminar completamente o dry-run de pares reais pré-lock e impedir *seed cherry-picking*: ao executar `lockDraw`, o servidor deve injetar entropia criptográfica (`CSPRNG`) gerada **no momento do lock** (ex.: seed gerada exclusivamente no servidor ou esquema `SHA-256(optionalAdminTag + serverNonce)`), executando o sorteio às cegas e publicando `seed` / `nonce` / `fingerprint` / `pairs` **somente após travar** para verificação independente pós-sorteio (ver **Dúvida #1**).

---

#### `A13-03` — Ausência dos Potes Reais de Técnicos por Divisão (Premissa #5), fusão de ligas com mesmo `divisionLevel` e Wizard persistindo `respectDivisionsOnDraw: true` mesmo com 1 divisão
- **Severidade:** `CRÍTICA`
- **Camada:** `Domínio + Banco + API + UI`
- **Regra(s):** `FED-MEM-05`, `Premissa #5`, `CMP-DIV-01`
- **Arquivos e linhas:**
  - `apps/api/src/modules/federation/domain/services/club-draw.service.ts:154-190`
  - `apps/web/app/app/federations/_shared/club-assignment.ts:55, 690-725`
  - `apps/web/app/app/federations/new/review/_components/review-club-assignment-section.tsx:153-168`
  - `apps/web/app/app/federations/new/review/_components/deploy-confirm-dialog.tsx:145-147`
  - `apps/api/src/modules/federation/application/use-cases/deploy-federation/deploy-federation.use-case.ts:723-724`
  - `apps/api/src/modules/federation/application/use-cases/onboarding/manage-club-draw.use-case.ts:141, 209, 348-360`
  - `packages/database/prisma/schema.prisma:388-406`
- **Comportamento atual:**
  1. **Zero suporte a potes reais de técnicos por divisão (viola Premissa #5):** a Premissa #5 define que `club_draw` deve suportar **ambos os modos**: (a) aleatório geral preenchendo divisões de cima para baixo (Série A → Série B), e (b) **potes reais de técnicos por divisão montados pelo admin no lobby**. No código atual existe apenas um booleano `respectDivisions`: quando `true`, todos os técnicos confirmados são embaralhados em **uma única lista plana** (`shuffledParticipants`) e atribuídos top-down da Série A para a Série B — não existe conceito de pote de técnicos em `club_draw_sessions` nem em `club_draw_checkins`, nem endpoint/UI para o admin alocar cada técnico em um pote de divisão. Ainda assim, a UI do Passo 06 (`review-club-assignment-section.tsx:157`) e do Lobby (`club-draw-lobby.tsx:142`) rotulam isso enganosamente como **"Potes por Divisão"**.
  2. **Agrupamento por `divisionLevel` funde ligas no mesmo nível:** em `club-draw.service.ts:162-181` e `club-assignment.ts:697-715`, os clubes vagos são agrupados por `Map<number, ClubDrawClubInput[]>` indexado apenas por `club.divisionLevel`. Se existirem duas ligas/conferências no mesmo `divisionLevel`, o motor funde ambas no mesmo bucket e rotula todos os clubes com `levelClubs[0]?.divisionName`.
  3. **Wizard envia e persiste `respectDivisionsOnDraw: true` com 1 divisão:** `createDefaultClubAssignmentPolicy()` (`club-assignment.ts:55`) inicializa `respectDivisionsOnDraw: true`. Em `review-club-assignment-section.tsx:163-164`, quando `leagues.length === 1`, o switch aparece visualmente desmarcado e desabilitado (`checked={hasMultipleDivisions && policy.respectDivisionsOnDraw}`), **mas nunca grava `false` no estado**. Assim:
     - `DeployConfirmDialog:145-147` exibe `"Sorteio de Clubes • Potes por divisão"` em federações de liga única;
     - `DeployFederationUseCase:724` persiste `respectDivisionsOnDraw: true` no banco;
     - `ManageClubDrawUseCase` cria `ClubDrawSession` com `respectDivisions: true`, gerando `potLabel: "Pote 1 • Série A"` em liga única enquanto o cabeçalho do Lobby (`club-draw-lobby.tsx:139`) omite o badge.
  4. **Incapacidade de alterar o modo/potes no Lobby:** `ClubDrawSession.respectDivisions` é congelado na criação lazy da sessão e nunca pode ser ajustado no Lobby antes do lock.
- **Comportamento esperado:**
  - Modelar explicitamente os modos de sorteio (`clubDrawMode` / `drawMode` em `ClubAssignmentPolicy` e `ClubDrawSession`), suportando: (1) Pote Único / Aleatório Livre, (2) Aleatório Top-Down por Divisão (Série A → Série B), e (3) **Potes Reais de Técnicos por Divisão** (com `potDivisionId` em `club_draw_checkins`, validação `tecnicosNoPote <= clubesVagosElegiveisDaDivisao` e agrupamento por `divisionId` ordenado por `(divisionLevel, divisionId)`).
  - Normalizar o modo para pote único no Wizard e no `DeployFederationUseCase` sempre que `leagues.length <= 1` (ver **Dúvida #2**).

---

#### `A13-04` — Deadlock definitivo pós-sorteio parcial (`CLUB_DRAW_ALREADY_LOCKED`): impossibilidade de 2ª rodada, ausência de saída operacional para vagas/técnicos sobressalentes e `unassignedClubIds`/`unassignedMemberIds` descartados após lock
- **Severidade:** `CRÍTICA`
- **Camada:** `Domínio + API + UI`
- **Regra(s):** `FED-MEM-05`, `FED-MEM-06`
- **Arquivos e linhas:**
  - `apps/api/src/modules/federation/application/use-cases/onboarding/manage-club-draw.use-case.ts:57-97, 137-143, 205-211, 297-303`
  - `apps/api/src/modules/federation/application/use-cases/onboarding/get-federation-onboarding.use-case.ts:520-536`
  - `apps/api/src/modules/federation/application/use-cases/onboarding/claim-and-waitlist.use-case.ts:74-78, 255-261`
  - `apps/api/src/modules/federation/application/use-cases/onboarding/manage-club-preferences.use-case.ts:71-75`
  - `apps/web/app/app/federations/[federationId]/onboarding/_components/use-club-onboarding.ts:242-255`
  - `apps/web/app/app/federations/[federationId]/onboarding/_components/club-draw-lobby.tsx:157-177, 234-255, 314-354`
- **Comportamento atual:**
  1. **Deadlock permanente após qualquer sorteio parcial:** embora o banco permita múltiplas sessões travadas por temporada (o índice único parcial `club_draw_sessions_one_lobby_per_season_idx` restringe apenas `WHERE "status" = 'lobby'`), `ManageClubDrawUseCase.ensureOpenLobbySession` (`lines 62-80`) chama `findLatestBySeason` e lança imediatamente **`409 CLUB_DRAW_ALREADY_LOCKED`** assim que a 1ª sessão é travada. Se 10 de 16 técnicos participaram da 1ª rodada (ou se técnicos entrarem depois ou liberarem clubes na temporada), **é impossível abrir uma 2ª rodada de sorteio ou fazer novos check-ins**.
  2. **Zero rota operacional para os clubes sobrando na UI:** após travar parcialmente com clubes vagos:
     - `ClaimClubUseCase` bloqueia (`MODE_NOT_SELF_PICK`);
     - `ManageClubPreferencesUseCase.submit` bloqueia (`MODE_NOT_ADMIN_ASSIGN`);
     - `ManageWaitlistAndSpectatorUseCase.joinWaitlist` bloqueia (`WAITLIST_REQUIRES_FULL_FEDERATION`) porque ainda existem clubes vagos;
     - `POST /members/:memberId/assign-club` existe no backend, **mas não possui nenhuma UI no frontend** (`A12-06`), deixando os clubes vagos e os técnicos chegados depois em **beco sem saída total** (única gambiarra restante seria criar convites `club_locked` manuais para cada um!).
  3. **Excesso de técnicos confirmados sem tratamento:** quando há mais técnicos confirmados do que clubes vagos (ex.: 18 confirmados para 16 vagas), os 2 excedentes ficam `unassigned` sem entrar automaticamente na fila FIFO e sem nenhum destaque visual pós-lock.
  4. **Descarte silencioso dos não alocados após o lock:** `ClubDrawSession` persiste somente `pairsJson` (sem `unassignedClubIds`, `unassignedMemberIds` nem `roundNumber`). Em `use-club-onboarding.ts:244-255`, quando `isDrawLocked === true`, o hook hardcoda `unassignedClubIds: []`, `unassignedMemberIds: []`, `isCompleteForParticipants: true` e `isDryRun: true`. Além disso, `GetFederationOnboardingUseCase:520-536` filtra `drawParticipants` para apenas quem estava na sessão travada, **escondendo totalmente membros sem clube que entraram depois do lock**.
- **Comportamento esperado:**
  - Suportar **múltiplas rodadas de sorteio** (`roundNumber` em `club_draw_sessions`, preservando histórico de todas as rodadas travadas e permitindo abrir nova sessão `lobby` enquanto houver clubes vagos e nenhum draft `in_progress`), **e** disponibilizar atribuição direta no painel do Organizador (`A12-06`) + visibilidade explícita de `unassignedClubIds`/`unassignedMemberIds` (com opção de migração automática de excedentes para a fila FIFO quando `allowWaitlistWhenFull = true` — ver **Dúvidas #3 e #4b**).

---

#### `A13-05` — Falhas de concorrência, integridade transacional e fronteiras de estado no `ManageClubDrawUseCase` (`P2002` na criação lazy, Lost Update em `FederationMember`, `compactWaitlistPositions` sem lock, convites `club_locked` ignorados, check-ins órfãos e `DraftSession.in_progress` / temporada `finished`)
- **Severidade:** `CRÍTICA`
- **Camada:** `API + Domínio + Banco`
- **Regra(s):** `FED-MEM-05`, `FED-INV-01`, `FED-MEM-06`, `FED-MEM-10`, `consistencia-e-concorrencia`
- **Arquivos e linhas:**
  - `apps/api/src/modules/federation/application/use-cases/onboarding/manage-club-draw.use-case.ts:57-97, 297-368, 426-477`
  - `apps/api/src/modules/federation/infrastructure/database/prisma/repositories/prisma-club-draw-session.repository.ts:24-40`
  - `apps/api/src/modules/federation/infrastructure/database/prisma/repositories/prisma-federation-member.repository.ts:81-106`
  - `apps/api/src/modules/federation/application/use-cases/invites/redeem-federation-invite.use-case.ts:220-262`
  - `apps/api/src/modules/federation/application/use-cases/onboarding/manage-club-preferences.use-case.ts:390-455`
- **Comportamento atual:**
  1. **Corrida na criação lazy da sessão quebra check-in simultâneo com código falso `CLUB_DRAW_ALREADY_LOCKED`:** quando 2 membros clicam em *"Confirmar Presença"* ao mesmo tempo antes de existir uma `ClubDrawSession`, ambos veem `findLatestBySeason === null` e chamam `createSession`. O 2º dispara `P2002` no índice `club_draw_sessions_one_lobby_per_season_idx`; `PrismaClubDrawSessionRepository.createSession` (`lines 31-38`) traduz esse `P2002` para **`CLUB_DRAW_ALREADY_LOCKED`** — fazendo a UI (`federations.api.ts:624`) exibir *"O sorteio oficial de clubes desta temporada já foi executado e travado"* durante um check-in legítimo em lobby aberto!
  2. **Lost Update em `FederationMember.update` e `compactWaitlistPositions` sem lock:** durante o loop de `lockDraw` (`lines 429-477`), `federationMemberRepository.update(boundMember)` executa `updateMany({ where: { id, federationId } })` sem guarda condicional `clubId: null` nem `version` (`A12-04`), podendo sobrescrever mutações concorrentes (`promoteStaffRole` via convite `staff`, `assignClubToMember` ou resgate de convite `club_locked`). Além disso, linha `473` chama `compactWaitlistPositions` **sem** chamar `lockFederationForWaitlist(federation.id)`, gerando corrida com `joinWaitlist`/`leaveWaitlist`.
  3. **Colisão silenciosa com convites `club_locked` ativos (Premissa #20 / `FED-INV-01`):** `ManageClubDrawUseCase.lockDraw` (e `GetFederationOnboardingUseCase`) não verifica convites `club_locked` ativos. Assim, um clube reservado por convite direto entra no pote do sorteio e é atribuído a outro técnico **sem revogar o convite `club_locked` pendente** — se o vencedor for depois desvinculado, o convite antigo ressuscita (`A12-04`)!
  4. **Check-ins órfãos ressuscitando participantes sem consentimento:** nem `RedeemFederationInviteUseCase` (`club_locked`) nem `ManageClubPreferencesUseCase.assignClubToMember` removem eventual `ClubDrawCheckin` do membro no lobby aberto. Se o membro for posteriormente desvinculado antes do lock, sua linha antiga em `club_draw_checkins` o recoloca silenciosamente como `checkedIn: true` no sorteio!
  5. **Ausência de guarda contra `DraftSession.status === 'in_progress'` e temporada `finished`:** `FindActiveSeasonByFederationUseCase` retorna temporada `finished` (`A12-04`), e `ManageClubDrawUseCase` não bloqueia `toggleCheckin`/`updateSeed`/`lockDraw` quando `season.status === 'finished'` nem bloqueia `lockDraw` quando há uma `DraftSession` `in_progress` (Premissa #20).
  6. **Skip silencioso + ordenação locale-dependente no loop de escrita:** linha `426` usa `a.clubId.localeCompare(b.clubId)` em vez de comparação por codepoint; linhas `432-436` fazem `if (!memberRecord || !clubRecord) continue;`, podendo gravar um par em `lockedSession.pairs` sem gravar o vínculo correspondente no banco!
- **Comportamento esperado:**
  - Serializar a criação/abertura de sessão de lobby (ex.: lock `FOR UPDATE` na linha da `Season` ou `ON CONFLICT DO NOTHING` + re-leitura), usando código de erro próprio se houver conflito de criação (nunca `CLUB_DRAW_ALREADY_LOCKED`).
  - Aplicar trava condicional (`clubId: null` + `version`) em `FederationMember.update`, chamar `lockFederationForWaitlist` antes de `compactWaitlistPositions`, excluir clubes com convite `club_locked` ativo do pote (ou revogar atomicamente se atribuídos por decisão explícita), limpar `ClubDrawCheckin` ao vincular por qualquer outra via, bloquear `season.status === 'finished'` e `DraftSession.in_progress`, ordenar locks por codepoint e lançar erro interno em vez de `continue`.

---

### ALTA

#### `A13-06` — Organizador perde totalmente a gestão de clubes ocupados e o botão `"Desvincular Técnico"` no modo `club_draw`
- **Severidade:** `ALTA`
- **Camada:** `UI`
- **Regra(s):** `FED-MEM-10`, `FED-MEM-05`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/[federationId]/onboarding/_components/club-onboarding-shell.tsx:833-903`
  - `apps/web/app/app/federations/[federationId]/onboarding/_components/club-draw-lobby.tsx:95, 234-255`
- **Comportamento atual:**
  - Em `club-onboarding-shell.tsx`, nos modos `self_pick` (linhas `833-848`) e `admin_assign` (linhas `850-865`), a visão `"Organizador"` renderiza `<SelfPickClubGrid ... onUnassignClub={...} />`, exibindo todos os clubes (ocupados e vagos) com o botão **"Desvincular Técnico"** + modal de confirmação.
  - No modo `club_draw` (linhas `884-903`), a aba `"Clubes & Dinâmica"` renderiza **exclusivamente `<ClubDrawLobby />`**, que lista apenas `vacantClubs` como chips simples (linhas `234-255`).
  - Consequentemente, no modo `club_draw`:
    1. O organizador **não tem botão `"Desvincular Técnico"` em lugar nenhum da tela** (apesar de `POST /members/:memberId/unassign-club` existir e funcionar no backend).
    2. Clubes já ocupados (via convite `club_locked` prévio, sorteio anterior ou troca aprovada) ficam invisíveis no painel principal; a tabela travada do `ClubDrawLobby` mostra apenas o snapshot histórico da rodada, não o estado vivo dos vínculos atuais.
- **Comportamento esperado:**
  - Na visão `"Organizador"` do modo `club_draw`, exibir (abaixo do Lobby ou em sub-bloco dedicado *"Clubes & Vínculos Atuais"*) a grade/tabela viva de todos os clubes da temporada com status (vago, reservado por convite `club_locked`, ocupado + técnico atual), botão **"Desvincular Técnico"** (com proteção `admin` não desvinculando `owner` e bloqueio em draft `in_progress`, Premissa #20) e atribuição direta para vagas remanescentes.

---

#### `A13-07` — Técnicos sorteados perdem acesso ao resultado oficial e ao `fingerprint` (hash) do sorteio pós-lock + CTA indevido de `/market` em draft pendente
- **Severidade:** `ALTA`
- **Camada:** `UI`
- **Regra(s):** `FED-MEM-05`, `estados-de-interface`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/[federationId]/onboarding/_components/club-onboarding-shell.tsx:813-832`
  - `apps/web/app/app/federations/[federationId]/onboarding/_components/club-bound-success-view.tsx:180-191, 547-557`
- **Comportamento atual:**
  1. Assim que o sorteio é travado, todo técnico sorteado passa a ter `currentMemberClub !== null`. Em `club-onboarding-shell.tsx:813`, a condição `currentMemberClub && !isAdminViewer` passa a renderizar **apenas `<ClubBoundSuccessView />`**, substituindo `<ClubDrawLobby />`.
  2. `<ClubBoundSuccessView />` (`lines 180-191`) exibe apenas um pequeno selo com `drawSeed` — **não mostra o `fingerprint` (hash), nem os demais pares sorteados, nem quem ficou em qual divisão/pote**, frustrando o propósito central de transparência e auditabilidade do `club_draw` (`FED-MEM-05`) justamente para quem participou do sorteio!
  3. Além disso, `ClubBoundSuccessView` (`lines 547-557`) exibe o botão **"Mercado & Leilões"** (`/market`) mesmo quando `isLiveDraftPending === true` (pré-temporada antes do draft ao vivo, quando ainda não há elenco nem mercado).
- **Comportamento esperado:**
  - Quando `policy.mode === 'club_draw'` e houver ao menos uma rodada travada, exibir um bloco/seção expansível **"Resultado Oficial do Sorteio (Seed + Hash + Pares)"** acessível a todos os membros (inclusive quem está em `ClubBoundSuccessView`, exibindo todas as rodadas travadas — ver **Dúvida #5b**), e ocultar o CTA de `/market` enquanto `isLiveDraftPending === true`.

---

#### `A13-08` — Falhas de domínio e contrato na gestão de `seed`: estouro de 40 chars em `deriveNextClubDrawSeed`, incremento sequencial previsível, `PATCH /club-draw/seed` aceitando body vazio/espaços e `CLUB_DRAW_SEED_UPDATED` mal mapeado
- **Severidade:** `ALTA`
- **Camada:** `Domínio + API + UI`
- **Regra(s):** `FED-MEM-05`, `PLT-AUD-01`, `contratos-de-api`
- **Arquivos e linhas:**
  - `apps/api/src/modules/federation/domain/services/club-draw.service.ts:76-94`
  - `apps/web/app/app/federations/_shared/club-assignment.ts:624-642`
  - `apps/api/src/modules/federation/infrastructure/http/dtos/federation-onboarding.dto.ts:69-78`
  - `apps/api/src/modules/federation/application/use-cases/onboarding/manage-club-draw.use-case.ts:132-135, 200-249`
  - `apps/api/src/modules/federation/application/use-cases/onboarding/get-federation-onboarding.use-case.ts:170-209`
  - `apps/web/app/app/federations/[federationId]/onboarding/_components/use-club-onboarding.ts:445-456`
- **Comportamento atual:**
  1. **Crash de borda (`422 INVALID_CLUB_DRAW_SEED`) ao re-sortear seed de 40 chars:** em `deriveNextClubDrawSeed` (`club-draw.service.ts:80-89`), se a seed atual tiver exatamente 40 caracteres terminando em `-99` (ex.: `PREFIXO...99`), o incremento gera `-100` (**41 caracteres**), excedendo `MAX_CLUB_DRAW_SEED_LENGTH = 40` e fazendo `ClubDrawSession.updateSeed` lançar `DomainError('INVALID_CLUB_DRAW_SEED')`.
  2. **Reroll 100% previsível:** quando a seed termina com `-\d{2,}` (inclusive o default `CLUBS-2026-01`), `deriveNextClubDrawSeed` ignora `rerollIndex` e apenas soma `+1` (`-02`, `-03`, ...), tornando o próximo sorteio triviale previsível.
  3. **Contaminação pela seed do Draft de Jogadores (`draftConfig.seed`):** `manage-club-draw.use-case.ts:132-135, 200-203` e `get-federation-onboarding.use-case.ts:539-542` herdam `season.draftConfig['seed']` truncado com `.slice(0, 40)` (Step 05 aceita até 64 chars!), acoplando dois sorteios independentes e vazando a seed inicial via `GET /dashboard`.
  4. **`PATCH /club-draw/seed` aceita `{}` ou `"   "` e grava audit log fantasma:** `UpdateClubDrawSeedRequestDto` marca ambos `seed` e `reroll` como `@IsOptional()` e não faz trim antes do `@MinLength(1)`. Enviar `{}` ou `{ seed: "   " }` faz `manage-club-draw.use-case.ts:215` cair em `session.seed`, criar a sessão se não existia, devolver `200 OK` e gravar um `CLUB_DRAW_SEED_UPDATED` falso com `before.seed === after.seed`. Na UI (`use-club-onboarding.ts:448`), submeter espaços é ignorado silenciosamente sem feedback nem reset do input.
  5. **Ação de auditoria mal mapeada e sem `metadata.seed`:** `ONBOARDING_AUDIT_ACTIONS` inclui `'CLUB_DRAW_SEED_UPDATED'`, mas `mapOnboardingAuditAction` (`get-federation-onboarding.use-case.ts:170-198`) não tem `case` para ela — caindo no `default: return 'admin_assigned'`! Além disso, `manage-club-draw.use-case.ts:238-241` grava a seed apenas em `before`/`after` e no texto `summary`, omitindo `metadata.seed`.
- **Comportamento esperado:**
  - Gerar seed criptográfica independente para cada rodada de `club_draw` (sem copiar `draftConfig.seed`); se mantiver texto/tag editável ou reroll (ver **Dúvida #1**), garantir que `deriveNextClubDrawSeed` respeite sempre `<= 40` chars, validar no DTO que `seed` (trimmed não-vazio, sem caracteres de controle) **ou** `reroll: true` seja enviado (mutuamente exclusivos), não gravar no-op no `audit_log` e mapear corretamente todas as ações `CLUB_DRAW_*` (filtradas para não vazar antes do lock).

---

#### `A13-09` — Gestão incompleta de participantes no Lobby (`owner`/`admin`/`commissioner`/`spectator` sem distinção, sem controle admin de check-ins/potes) e ausência de atualização em tempo real/polling
- **Severidade:** `ALTA`
- **Camada:** `API + UI`
- **Regra(s):** `FED-MEM-05`, `FED-MEM-09`, `estados-de-interface`
- **Arquivos e linhas:**
  - `apps/api/src/modules/federation/application/use-cases/onboarding/get-federation-onboarding.use-case.ts:520-536`
  - `apps/api/src/modules/federation/application/use-cases/onboarding/manage-club-draw.use-case.ts:99-165`
  - `apps/web/app/app/federations/[federationId]/onboarding/_components/club-draw-lobby.tsx:108-232`
  - `apps/web/app/app/federations/[federationId]/onboarding/_components/use-club-onboarding.ts:115-150`
- **Comportamento atual:**
  1. **Participantes misturados sem papel/status:** `GetFederationOnboardingUseCase:520-536` retorna em `drawSession.participants` todos os membros com `clubId === null`, sem incluir `role` (`owner`/`admin`/`commissioner`/`member`) nem `status` (`unassigned`/`staff`/`waitlist`/`spectator`). No Lobby (`club-draw-lobby.tsx:212-231`), administradores que não pretendem jogar e futuros espectadores (`status = 'spectator'`, Premissa #20) aparecem como chips cinzas indistinguíveis de técnicos aguardando check-in, confundindo a contagem visual de quem está pendente.
  2. **Admin não pode gerenciar check-ins de terceiros (nem alocar potes):** apenas o próprio usuário pode chamar `POST /club-draw/check-in`. Se um membro marcou presença por engano, ficou AFK ou precisa ser alocado em um pote de divisão pelo organizador (Premissa #5), o admin não tem endpoint nem botão para remover/incluir check-ins ou mover técnicos entre potes.
  3. **Lobby estático sem polling, WebSocket nem botão *"Atualizar Lobby"*:** `useClubOnboarding` carrega `GET /onboarding` apenas no mount e após mutações do próprio usuário. Em um lobby ao vivo com 10–32 técnicos entrando simultaneamente, o organizador vê uma lista congelada — e ao clicar em travar, recebe `409 CLUB_DRAW_FINGERPRINT_MISMATCH` porque novos check-ins ocorreram nos segundos anteriores.
- **Comportamento esperado:**
  - Enriquecer `drawSession.participants` com `role`, `memberStatus` e `potDivisionId` (no modo de potes reais), exibindo badges claros e separando espectadores/staff que não desejam jogar.
  - Adicionar endpoints administrativos (`owner`/`admin`) para gerenciar check-ins de membros elegíveis e atribuir potes de divisão no lobby (ver **Dúvida #4a**), além de botão explícito *"Atualizar Lobby"* e polling leve (ou canal WS futuro) enquanto `status === 'lobby'`.

---

#### `A13-10` — Duplicação integral do motor puro de sorteio entre Backend (`club-draw.service.ts`) e Frontend (`club-assignment.ts`), violando fonte única de regras
- **Severidade:** `ALTA`
- **Camada:** `Domínio + UI`
- **Regra(s):** `fonte-unica-de-regras`, `FED-MEM-05`
- **Arquivos e linhas:**
  - `apps/api/src/modules/federation/domain/services/club-draw.service.ts:44-243`
  - `apps/web/app/app/federations/_shared/club-assignment.ts:591-760`
- **Comportamento atual:**
  - Todo o algoritmo PRNG (`fnv1a32`, `createMulberry32`, `shuffleDeterministic`, `deriveNextClubDrawSeed`, `computeClubDrawFingerprint` e `runDeterministicClubDraw`/`simulateClubDraw`) está copiado linha por linha entre `apps/api` e `apps/web`.
  - Qualquer evolução — especialmente a introdução dos 2 modos da Premissa #5 (potes reais de técnicos) ou ajuste no cálculo do fingerprint — cria alto risco de dessincronização entre cliente e servidor (`CLUB_DRAW_FINGERPRINT_MISMATCH`).
- **Comportamento esperado:**
  - Com a eliminação do dry-run pré-lock no cliente (`A13-01`/`A13-02`), o **backend** deve ser a autoridade única da execução do sorteio; caso se deseje verificação independente do hash no frontend pós-lock, extrair a função pura de verificação/sorteio para pacote compartilhado (ex.: `@repo/domain-rules`), eliminando a cópia em `club-assignment.ts`.

---

### MÉDIA

#### `A13-11` — Lacunas de constraints SQL, invariantes de `ClubDrawSession`, DTOs e Mapper
- **Severidade:** `MÉDIA`
- **Camada:** `Banco + Domínio + API`
- **Regra(s):** `migracoes-e-schema`, `FED-MEM-05`, `PLT-TEN-01`
- **Arquivos e linhas:**
  - `packages/database/prisma/migrations/20261214001000_add_onboarding_requests_and_club_draw/migration.sql:54-79, 217-235`
  - `packages/database/prisma/schema.prisma:388-420`
  - `apps/api/src/modules/federation/domain/entities/club-draw-session.entity.ts:9-13, 81-93`
  - `apps/api/src/modules/federation/infrastructure/http/dtos/federation-onboarding.dto.ts:69-86`
  - `apps/api/src/modules/federation/infrastructure/database/prisma/mappers/prisma-federation-onboarding.mapper.ts:34-79`
- **Comportamento atual:**
  1. **Status `'cancelled'` sem transição no domínio:** `CLUB_DRAW_SESSION_STATUSES` inclui `'cancelled'`, mas `ClubDrawSession` não implementa `.cancel()` e nenhum use case permite cancelar/descartar uma sessão de lobby.
  2. **Invariantes frouxos em `ClubDrawSession` e no SQL (`club_draw_sessions_lifecycle_check`):** tanto o construtor (`lines 81-93`) quanto o `CHECK` SQL (`migration.sql:227-231`) permitem `status = 'locked'` com `executedByUserId IS NULL` e `pairsJson = '[]'` (vazio), não verificam `jsonb_typeof("pairsJson") = 'array'`, e permitem `status = 'lobby'` com `fingerprint IS NOT NULL` ou `pairsJson` preenchido.
  3. **FK multi-tenant não composta em `club_draw_checkins`:** nada no SQL impede que um registro em `club_draw_checkins` aponte para uma `sessionId` ou `memberId` de outra `federationId` (FKs são apenas de coluna simples). Também faltam colunas para `roundNumber`, `drawMode` e `potDivisionId` (para `A13-03`/`A13-04`).
  4. **`LockClubDrawRequestDto` mal validado:** `expectedFingerprint` usa `@MinLength(4) @MaxLength(MAX_CLUB_DRAW_SEED_LENGTH)` (40 chars — constante da seed!) em vez de validar o formato canônico do hash (`XXXX-XXXX-XXXX`, 14 chars hexadecimais) ou removê-lo caso o sorteio passe a ser cego (`A13-02`).
  5. **`parseDrawPairs` aceita números inválidos:** `prisma-federation-onboarding.mapper.ts:51-65` checa apenas `typeof record.order !== 'number'` e `typeof record.divisionLevel !== 'number'`, deixando passar `NaN`, `0`, floats ou negativos, além de strings vazias em `memberId`/`clubId`.
- **Comportamento esperado:**
  - Endurecer `club_draw_sessions_lifecycle_check` e `ClubDrawSession` (exigir `executedByUserId IS NOT NULL`, `jsonb_typeof("pairsJson") = 'array'` e `jsonb_array_length("pairsJson") >= 1` quando `locked`, e `fingerprint IS NULL` + `pairsJson = '[]'` quando `lobby`), adicionar `.cancel()` se o estado `cancelled` for mantido, incluir colunas da evolução (`roundNumber`, `drawMode`, `potDivisionId`, `unassignedClubIdsJson`, `unassignedMemberIdsJson`) e validar inteiros positivos + strings não-vazias no mapper e DTOs.

---

#### `A13-12` — Acoplamento sem trava entre `club_draw`, Deploy (`active_season`) e abertura da Sala de Draft ao Vivo (`startDraftRoom`)
- **Severidade:** `MÉDIA`
- **Camada:** `API + Domínio`
- **Regra(s):** `FED-CAD-01`, `FED-MEM-05`, `FED-MEM-08`, `Premissa #19`
- **Arquivos e linhas:**
  - `apps/api/src/modules/federation/application/use-cases/deploy-federation/deploy-federation.use-case.ts:710-726`
  - `apps/api/src/modules/draft/application/services/draft-room-orchestrator.service.ts:664-710`
- **Comportamento atual:**
  1. Conforme já sinalizado na `A11` (e fechado na Premissa #19), `DeployFederationUseCase` ainda aceita `launchMode: 'active_season'` com `clubAssignment.mode: 'club_draw'`, criando temporada já `active` com todos os clubes sem técnico antes mesmo do sorteio.
  2. No lado da Sala de Draft ao Vivo (`DraftRoomOrchestratorService.startDraftRoom`), ao iniciar um draft com `allowVacantClubs: true`, o serviço não verifica se a federação está em `club_draw` sem nenhuma rodada travada ainda — permitindo abrir a sala de draft acidentalmente antes do sorteio oficial de clubes e possibilitando corrida com `lockDraw` durante o draft (`A13-05`).
- **Comportamento esperado:**
  - Bloquear `active_season` com `club_draw` no Wizard e no Deploy (Premissa #19), bloquear `lockDraw` enquanto houver `DraftSession.status === 'in_progress'` (`A13-05`), e alertar/exigir ciência explícita (ou bloquear) em `startDraftRoom` quando `clubAssignmentMode === 'club_draw'` ainda não possui rodada travada (ver **Dúvida #5a**).

---

#### `A13-13` — UX, métricas enganosas e lacunas de acessibilidade no `ClubDrawLobby`
- **Severidade:** `MÉDIA`
- **Camada:** `UI`
- **Regra(s):** `estados-de-interface`, `frontend.md`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/[federationId]/onboarding/_components/club-draw-lobby.tsx:95-96, 102-113, 179-255, 425-470`
- **Comportamento atual:**
  1. **Indicador `targetSlots = Math.max(vacantClubs.length, checkedInCount)` mascara excesso e sublotação:** com 8 clubes vagos e 12 técnicos confirmados, a barra exibe `12 / 12 prontos` (100% verde!) sem alertar que **4 técnicos ficarão sem clube**. No modal de confirmação do lock (`lines 425-470`), não há nenhum alerta explícito quando `checkedInCount < vacantClubs.length` (sorteio parcial deixando clubes vagos) nem quando `checkedInCount > vacantClubs.length` (técnicos excedentes sem clube).
  2. **Pós-lock exibe `"Clubes no Pote de Sorteio (0)"` vazio:** quando todos os clubes foram sorteados, `club-draw-lobby.tsx:234-255` continua exibindo o título `"Clubes no Pote de Sorteio (0)"` seguido de uma área vazia.
  3. **Clubes vagos sem agrupamento por divisão/pote:** em ligas com múltiplas divisões, todos os clubes são listados em um único bloco flat `Nome (Divisão)` sem agrupar visualmente por divisão/pote nem exibir vagas livres por divisão.
  4. **Acessibilidade & estados vazios:**
     - a barra de progresso (`lines 189-197`) não possui `role="progressbar"`, `aria-valuenow`, `aria-valuemin`, `aria-valuemax` nem `aria-label`;
     - quando `participants.length === 0`, o container de chips (`lines 199-227`) renderiza um `div` vazio sem empty state;
     - `handleCopySeed` (`lines 102-113`) engole erro do clipboard em `catch {}` silencioso sem feedback visual.
- **Comportamento esperado:**
  - Mostrar explicitamente `checkedInCount` vs `vacantClubs.length` (com badge de alerta quando houver excesso ou sobra de vagas, inclusive no modal de confirmação), agrupar clubes por divisão/pote, ocultar a seção *"Clubes no Pote"* quando não houver mais vagas na rodada travada, adicionar ARIA completo na barra de progresso, empty state de participantes e fallback/feedback em erro de clipboard.

---

#### `A13-14` — Lacunas significativas de cobertura de testes automatizados (0 testes de UI/hooks para `ClubDrawLobby` e cenários críticos ausentes no Backend)
- **Severidade:** `MÉDIA`
- **Camada:** `UI + API (Testes)`
- **Regra(s):** `testing-mandatory`, `padroes-de-teste`, `rastreabilidade-de-regras`
- **Arquivos e linhas:**
  - `apps/api/src/modules/federation/domain/services/club-draw.service.spec.ts` (3 testes)
  - `apps/api/src/modules/federation/application/use-cases/onboarding/federation-onboarding.use-cases.spec.ts` (2 testes de `club_draw`)
  - `apps/api/src/modules/federation/domain/entities/federation-onboarding-entities.spec.ts:304-334`
  - `apps/api/src/modules/federation/infrastructure/http/controllers/federation-invites-and-onboarding.controller.spec.ts`
  - `apps/api/src/modules/federation/infrastructure/http/dtos/federation-invites-and-onboarding.dto.spec.ts`
  - `apps/web/app/app/federations/[federationId]/onboarding/_components/club-draw-lobby.tsx` (0 testes)
  - `apps/web/app/app/federations/new/review/_components/review-club-assignment-section.tsx` (0 testes)
- **Comportamento atual:**
  1. **Backend — domínio e casos de uso:** faltam testes para: `unassignedMemberIds > 0` (excesso de técnicos), `deriveNextClubDrawSeed` no limite de 40 chars (`-99` → `-100`), 2 ligas no mesmo `divisionLevel`, potes reais de técnicos (Premissa #5), `toggleCheckin` removendo presença / membro já com clube / modo errado / temporada `finished`, corrida `P2002` na criação de sessão, `updateSeed` com `reroll: true` / body vazio / espaços, `lockDraw` com 0 participantes / 0 clubes vagos / já travado / 2ª rodada / membro na waitlist / convite `club_locked` ativo / `DraftSession.in_progress`, e regressão de segurança garantindo que `GetFederationOnboardingUseCase` **não** vaza `seed`/`fingerprint`/`CLUB_DRAW_SEED_UPDATED` para membros comuns antes do lock.
  2. **Backend — controller/DTO/entity:** `controller.spec.ts` não verifica `@FederationRoles` em `updateClubDrawSeed` nem `@RequireFederationMember()` em `toggleClubDrawCheckin`; `dto.spec.ts` não testa `LockClubDrawRequestDto` nem whitespace em `UpdateClubDrawSeedRequestDto`; `entities.spec.ts:316` testa `lock()` com `pairs: []`.
  3. **Frontend:** **zero** testes unitários ou de componente para `ClubDrawLobby`, `useClubOnboarding` (fluxo `club_draw`), `ClubBoundSuccessView` (seção pós-sorteio) e `ReviewClubAssignmentSection`.
- **Comportamento esperado:**
  - Adicionar testes de regressão com IDs `FED-MEM-05` / `FED-MEM-09` / `FED-INV-01` / `PLT-TEN-01` cobrindo todos os achados `A13-01`–`A13-13` no backend e testes de componentes/hooks no frontend.

---

### BAIXA

#### `A13-15` — Inconsistências menores de nomenclatura, tipagem, código morto e payload de eventos
- **Severidade:** `BAIXA`
- **Camada:** `API + UI`
- **Regra(s):** `typescript-e-modelagem`, `PLT-AUD-01`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/[federationId]/onboarding/_components/club-draw-lobby.tsx:44, 91, 381`
  - `apps/web/app/app/federations/_shared/club-assignment.ts:154`
  - `apps/web/app/app/federations/[federationId]/onboarding/_components/use-club-onboarding.ts:254`
  - `apps/api/src/modules/federation/infrastructure/database/prisma/repositories/prisma-club-draw-session.repository.ts:95-109`
  - `apps/api/src/modules/federation/application/use-cases/onboarding/manage-club-draw.use-case.ts:171, 229, 505-518`
- **Comportamento atual:**
  1. `ClubDrawLobby` declara a prop `currentUserId` (`lines 44, 91, 381`), mas na verdade recebe `memberId` (`scenario.currentUser.id` mapeado de `response.membership.memberId`) — armadilha silenciosa se alguém passar `authUser.id`.
  2. `ClubDrawSimulationResult` tipa `isDryRun: true` como literal fixo (`club-assignment.ts:154`), obrigando `use-club-onboarding.ts:254` a marcar até o resultado oficial travado como `isDryRun: true`.
  3. `ClubDrawSessionRepository.findLobbyBySeason` (`prisma-club-draw-session.repository.ts:95-109`) nunca é chamada em nenhum lugar do código (código morto).
  4. `ManageClubDrawUseCase.updateSeed` tipa `actorUserId?: string` como opcional (`line 171`) e envolve `recordAuditLogUseCase` em `if (params.actorUserId)` (`line 229`), permitindo em tese mutação sem auditoria (`PLT-AUD-01`).
  5. O evento de outbox `federation.club_draw.locked` (`manage-club-draw.use-case.ts:505-518`) envia apenas `pairsCount` sem o resumo dos pares (`memberId → clubId`), dificultando futuras notificações individuais aos técnicos sorteados.
- **Comportamento esperado:**
  - Renomear `currentUserId` → `currentMemberId`, tipar `isDryRun: boolean` (ou distinguir tipo `LockedClubDrawResult`), usar ou remover `findLobbyBySeason`, tornar `actorUserId` obrigatório em `updateSeed` e incluir `pairs` resumidos (e `roundNumber`) no payload do outbox `federation.club_draw.locked`.

---

## 4. Acoplamentos Cruzados com Outras Seções

- **`A13 ↔ A02` (Dashboard `/app`):** `GetFederationDashboardUseCase:327-331, 361` retorna `season.draftSeed` (`draftConfig['seed']`) a todos os membros — hoje reutilizado como seed inicial do `club_draw`, amplificando o vazamento pré-lock (`A13-01`, `A13-08`).
- **`A13 ↔ A05` (Wizard Passo 02A — Divisões):** a evolução de `CMP-DIV-01` (Premissa #12: `divisionLevel` único e `clubIds` por divisão) é a base estrutural dos potes reais de técnicos por divisão em `club_draw` (`A13-03`).
- **`A13 ↔ A11` (Wizard Passo 06 & Deploy):** normalização de `respectDivisionsOnDraw` / `clubDrawMode` para federações de 1 divisão (`A13-03`), bloqueio de `launchMode: 'active_season'` com `club_draw` (Premissa #19, `A13-12`) e atualização do `DeployConfirmDialog` e `ReviewClubAssignmentSection`.
- **`A13 ↔ A12` (Onboarding, Convites & Trocas):** vazamento de `CLUB_DRAW_SEED_UPDATED` no `auditLog` de membros comuns (`A12-03` + `A13-01`), UI de atribuição direta ausente (`A12-06` + `A13-04`), Lost Update em `FederationMember.update` e `compactWaitlistPositions` sem lock (`A12-04` + `A13-05`), reserva de convites `club_locked` ativos no sorteio + limpeza de `ClubDrawCheckin` órfãos ao vincular via convite/admin (`A13-05`), e status `spectator` persistido (`A12-07` + `A13-09`).
- **`A13 ↔ A14` (Sala de Draft ao Vivo):** trava bidirecional entre `club_draw` e `DraftSession` — bloquear `lockDraw` enquanto houver `DraftSession.status IN ('live', 'paused')` (*padronizado na `A14`*, `A13-05`) e alertar/bloquear `startDraftRoom` caso nenhuma rodada de `club_draw` tenha sido travada ainda (`A13-12`).

---

## 5. Dúvidas de Produto / Arquitetura Específicas da `A13`

> Nenhuma das perguntas abaixo repete as 20 premissas já fechadas na Seção 3 de `docs/ai/plano-micro-auditoria.md` (incluindo Premissa #5 sobre suportar ambos os modos — top-down e potes reais de técnicos —, Premissa #19 sobre bloquear `active_season` em `club_draw` e Premissa #20 sobre reserva `club_locked`, `spectator` e bloqueio em `DraftSession.in_progress`).

1. **Fair-Play / Anti-Cherry-Picking da Seed no Sorteio (`A13-01`, `A13-02`, `A13-08`):**
   - Hoje o organizador (`owner`/`admin`, que pode participar do sorteio como técnico pela `FED-MEM-09`) vê a prévia completa `Técnico → Clube` antes do lock e pode re-sortear a seed quantas vezes quiser até cair com o clube/divisão desejado (além do vazamento para membros). Qual modelo prefere?
     - **(A) [Recomendado — Sorteio Cego + Auditoria Pós-Lock]** **Ninguém** (nem membros nem admin) vê pares, potes resultantes ou seed antes do lock. Ao clicar *"Executar e Travar Sorteio Oficial"*, o servidor gera entropia criptográfica (`CSPRNG`, independente de `draftConfig.seed`), executa o sorteio atomicamente e só então revela `seed + fingerprint + tabela oficial de pares` para todos os membros (opcionalmente aceitando uma tag textual opcional do admin combinada com um `serverNonce` gerado no lock: `SHA-256(tagAdmin + serverNonce)`, 100% reproduzível depois e impossível de manipular antes).
     - **(B)** Manter seed editável + dry-run visível apenas para o admin **somente quando o admin NÃO estiver participando do check-in** (ocultando a prévia se o admin participar). *(Obs.: ainda permite favorecer amigos, por isso (A) garante lisura total.)*

2. **Configuração dos Modos de Sorteio & Potes Reais de Técnicos (Premissa #5 — `A13-03`):**
   - **(a) Onde escolher o modo do sorteio** em federações com 2+ divisões (`random_all` pote único vs `top_down_divisions` Série A → Série B vs `division_pots` potes reais de técnicos por divisão)?
     - **(1) [Recomendado]** Definir o modo padrão no **Passo 06 do Wizard** (travado em pote único quando houver só 1 divisão) **e permitir ao `owner`/`admin` alternar no Lobby antes de travar a rodada**, salvando `drawMode` explicitamente em `club_draw_sessions`.
     - **(2)** Definir exclusivamente no Passo 06 do Wizard (somente leitura no Lobby).
   - **(b) Regra para técnicos sem pote ou potes incompletos no Modo `division_pots` (potes reais):**
     - **(1) [Recomendado]** Exigir que **todo técnico confirmado no check-in esteja alocado em um pote de divisão válido** antes de liberar o lock (oferecendo um botão *"Distribuir restantes automaticamente"* no Lobby para agilizar o admin) e exigir `tecnicosNoPote <= clubesVagosElegiveisDaDivisao` (permitindo sobra de vagas na divisão, mas nunca excesso de técnicos no pote).
     - **(2)** Permitir deixar técnicos "Sem pote" e sorteá-los automaticamente de cima para baixo nas vagas remanescentes após sortear os potes preenchidos.

3. **Saída Pós-Sorteio Parcial & Múltiplas Rodadas (`A13-04`, `A13-06`):**
   - Após travar um sorteio em que ainda sobraram clubes vagos (ex.: 10 de 16 técnicos presentes na pré-temporada, ou vagas abertas depois), como deve funcionar a continuidade?
     - **(A) [Recomendado — Múltiplas Rodadas + Gestão Completa no Painel]** Permitir ao `owner`/`admin` **abrir novas rodadas de sorteio** (`Rodada #2`, `#3`..., mantendo histórico auditável de todas as rodadas travadas) enquanto houver clubes vagos e nenhum draft `in_progress`, **combinado** com a tabela viva de clubes no painel do Organizador (com **"Desvincular Técnico"** e **atribuição direta** para quem chegar pontualmente no meio da temporada).
     - **(B)** Manter o sorteio como evento único da pré-temporada (1 única rodada travada) e liberar os clubes remanescentes exclusivamente por **atribuição direta do admin** (ou convite `club_locked`).

4. **Check-in Gerenciado pelo Admin, Excesso de Inscritos & Convites `club_locked` (`A13-04`, `A13-05`, `A13-09`):**
   - **(a) Gestão de participantes pelo admin no Lobby:** concordamos em permitir que `owner`/`admin` também **marquem ou removam o check-in de membros elegíveis sem clube** no Lobby (ex.: remover alguém AFK antes de sortear ou confirmar quem avisou no Discord), exibindo badges claros de papel/status (`Admin`, `Comissário`, `Espectador`, `Fila`)?
   - **(b) Mais técnicos confirmados do que vagas livres no momento do lock (ex.: 18 confirmados para 16 vagas):** concordamos em exibir alerta explícito no modal de confirmação, persistir `unassignedMemberIds`/`unassignedClubIds` na sessão travada **e**, quando `allowWaitlistWhenFull = true`, **mover automaticamente os técnicos excedentes não sorteados para a Fila de Espera FIFO** (na ordem do sorteio)?
   - **(c) Convite `club_locked` ativo durante `club_draw`:** seguindo a Premissa #20, concordamos em **excluir automaticamente do pote do sorteio qualquer clube com convite `club_locked` ativo** (badge *"Reservado por convite"* no Lobby até resgate/expiração/revogação) e limpar automaticamente eventual `ClubDrawCheckin` do membro quando ele assumir clube via convite ou atribuição direta?

5. **Trava Cruzada com a Sala de Draft ao Vivo & Auditoria Pós-Lock (`A13-07`, `A13-12`):**
   - **(a) Abertura da Sala de Draft antes do sorteio de clubes:** quando `clubAssignmentMode === 'club_draw'` e houver draft pós-deploy, concordamos em **bloquear `lockDraw` durante `DraftSession.in_progress`** (Premissa #20) **e**, inversamente, em `startDraftRoom` (`/draft`), **exigir que ao menos 1 rodada de `club_draw` já tenha sido travada** (a menos que o organizador confirme explicitamente `allowVacantClubs = true` ciente de que o sorteio de clubes não ocorreu)?
   - **(b) Visibilidade permanente do Resultado Oficial:** após travar o sorteio, concordamos em exibir uma seção/card expansível **"Resultado Oficial do Sorteio (Seed + Hash + Pares)"** acessível a **todos os membros** (inclusive técnicos já vinculados que veem o `ClubBoundSuccessView`), listando todas as rodadas travadas?

---

## 6. Decisões Validadas

> **Validado pelo dono do produto em 2026-12-22.** Todas as diretrizes abaixo entram como especificação fechada para o `docs/ai/plano-conserto.md` e passam a orientar também as próximas micro-auditorias (`A14`–`A19`).

1. **Sorteio 100% Cego Pré-Lock + Auditoria Pós-Lock (`A13-01`, `A13-02`, `A13-08`, `FED-MEM-05`):**
   - **Zero prévia antes do lock:** **ninguém** (nem membros nem `owner`/`admin`) visualiza pares sorteados, potes resultantes ou seed antes do lock (eliminando dry-run pré-lock no cliente, `CLUB_DRAW_SEED_UPDATED` pré-lock e qualquer reuso de `season.draftConfig.seed`).
   - **Entropia gerada no servidor no momento do lock:** ao clicar em *"Executar e Travar Sorteio Oficial"*, o servidor gera entropia criptográfica independente (`CSPRNG`, opcionalmente combinada com uma tag textual livre informada pelo admin via `SHA-256(tagAdmin + serverNonce)`), executa o sorteio determinístico atomicamente, persiste `seed` / `nonce` / `fingerprint` / `pairs` e só então revela o resultado completo e verificável para todos os membros.

2. **Modos de Sorteio (`random_all` | `top_down_divisions` | `division_pots`) & Potes Parciais (`A13-03`, `FED-MEM-05`, Premissa #5):**
   - **Escolha no Passo 06 + alternância no Lobby:** evoluir o toggle atual *"Sortear clubes por potes de divisão"* do Passo 06 do Wizard para a escolha explícita do modo padrão (travado em pote único quando houver apenas `1` divisão), **permitindo ao `owner`/`admin` alternar o `drawMode` no Lobby antes de travar a rodada** (persistido em `club_draw_sessions.drawMode`).
   - **Potes reais parciais (`division_pots`) com preenchimento top-down dos `"Sem pote"`:** no Lobby, o admin pode alocar apenas um subconjunto dos técnicos confirmados em potes de divisão específicos (ex.: 5 pro players no pote da Série A) e deixar os demais em **"Sem pote"**, que são sorteados aleatoriamente em ordem **top-down** nas vagas remanescentes (ex.: vagas restantes da Série A e depois Série B).
   - **Validação bloqueante & transparência pré-lock:** manter bloqueio estrito `tecnicosNoPote <= clubesVagosElegiveisDaDivisao` (agrupados por `divisionId`, nunca fundindo ligas no mesmo `divisionLevel`) e exibir resumo explícito da composição (quantos técnicos em cada pote + quantos `"Sem pote"` cairão top-down) no modal de confirmação antes do lock.

3. **Múltiplas Rodadas Pós-Sorteio Parcial & Gestão Completa no Painel do Organizador (`A13-04`, `A13-06`, `FED-MEM-05`, `FED-MEM-10`):**
   - Permitir que `owner`/`admin` **abram novas rodadas de sorteio** (`Rodada #2`, `#3`..., numeradas em `club_draw_sessions.roundNumber` e preservando histórico auditável de todas as rodadas travadas) sempre que ainda existirem clubes vagos e não houver `DraftSession` ativa (`status IN ('live', 'paused')` — *padronizado na `A14`*).
   - Exibir na visão `"Organizador"` do modo `club_draw` a tabela viva de clubes da temporada com status (vago, reservado por convite, ocupado + técnico atual), botão **"Desvincular Técnico"** (respeitando bloqueio em `DraftSession.status IN ('live', 'paused')` e proteção ao `owner`) e **atribuição direta** (`POST /members/:memberId/assign-club`) para entradas pontuais.

4. **Check-ins Administrativos, Excesso de Inscritos para Fila FIFO & Reserva de `club_locked` (`A13-04`, `A13-05`, `A13-09`, `FED-MEM-05`, `FED-MEM-06`, `FED-INV-01`):**
   - **Check-in gerenciado pelo admin & badges:** `owner`/`admin` podem marcar ou remover o check-in de membros elegíveis sem clube no Lobby (ex.: remover ausentes/AFK ou confirmar presença combinada fora da plataforma), com badges claros de papel/status (`Admin`, `Comissário`, `Espectador`, `Fila`).
   - **Excesso de técnicos confirmados no lock:** exibir alerta explícito no modal de confirmação quando `checkedInCount > vacantEligibleClubs`, persistir `unassignedMemberIds` e `unassignedClubIds` na sessão travada e, se `allowWaitlistWhenFull = true`, **mover automaticamente os técnicos excedentes não sorteados para a Fila de Espera FIFO** (na ordem do sorteio, sob `lockFederationForWaitlist`).
   - **Exclusão de clubes com `club_locked` ativo & limpeza de check-in órfão:** clubes com convite `club_locked` ativo ficam **automaticamente fora do pote do sorteio** (badge *"Reservado por convite"* no Lobby até resgate/expiração/revogação), e qualquer vinculação via convite ou atribuição direta remove automaticamente eventual `ClubDrawCheckin` pendente daquele membro.

5. **Trava Cruzada com a Sala de Draft ao Vivo & Resultado Oficial Permanente (`A13-07`, `A13-12`, `FED-MEM-05`, `FED-MEM-08`):**
   - **Trava bidirecional `club_draw` ↔ `/draft`:** bloquear `lockDraw` enquanto houver `DraftSession.status IN ('live', 'paused')` (*retificado na `A14` Decisão #4 — enum real não possui `'in_progress'`*, Premissa #20/#22) **e**, inversamente, em `startDraftRoom` (`/draft`), exigir que **ao menos 1 rodada de `club_draw` já tenha sido travada** (salvo confirmação explícita de `allowVacantClubs = true` ciente de que o sorteio de clubes não ocorreu).
   - **Resultado oficial permanente para todos os membros:** após travar o sorteio, manter uma seção/card expansível **"Resultado Oficial do Sorteio (Seed + Hash + Pares)"** acessível a **todos os membros** (inclusive técnicos já vinculados que veem o `ClubBoundSuccessView`), listando todas as rodadas travadas com seed, fingerprint e tabela de pareamentos.
