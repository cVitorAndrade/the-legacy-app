# ADR 0004 — Separação de Pedidos de Entrada/Preferência/Troca, Histórico de Técnicos (`ClubManagerTenure`), Sorteio Persistido e Alinhamento de Convites

- **Status:** Aceito *(complementado em `A12`/`A13` — ver nota abaixo)*
- **Data:** 2026-12-13

> **Nota de Atualização (`A12`/`A13`, Premissas #20 e #21):** (1) `federation_members.status` inclui o status dedicado **`spectator`** (para `member` que escolhe *"Continuar sem clube"* quando `allowSpectatorOrAdminWithoutClub = true`, `FED-MEM-09`, removendo `'pending_request'` morto); (2) `club_draw_sessions` evoluiu para sorteio **100% cego pré-lock** com entropia `CSPRNG` server-side, múltiplas rodadas (`roundNumber`), 3 modos (`drawMode`: `random_all | top_down_divisions | division_pots` com potes parciais substituindo o booleano `respectDivisions`), e persistência real de `unassignedMemberIds`/`unassignedClubIds` (`FED-MEM-05`); (3) gestão e listagem de convites são exclusivas de `owner` e `admin` (`FED-INV-03`).

## Contexto

Na revisão do **Contexto 2 (Federação, Membros, Convites & Onboarding)** entre o banco atual (`packages/database/prisma/schema.prisma`), o domínio (`apps/api/src/modules/federation`) e os fluxos desenhados no frontend (`apps/web/app/app/federations/_shared/club-assignment.ts` e `federation-invites.ts`), foram identificadas lacunas e simplificações importantes:

1. **Sobrecarga de `federation_members.status`:** um único status (`pending_request`) tentava cobrir dois conceitos distintos — usuário pedindo para entrar numa federação com `visibility = 'request'` vs. membro já filiado enviando lista de até 3 preferências de clube (`admin_assign`), sem tabelas dedicadas para armazenar os pedidos.
2. **Regra desnecessária de "novato" (`restrictNewcomersToLowestDivision` / `isNewcomer`):** aumentava complexidade no Wizard, no onboarding e no banco sem valor prático desejado para o produto — membros que entram podem escolher/disputar qualquer clube vago sem restrição por divisão.
3. **Ausência de persistência para sorteio de clubes (`club_draw`):** o frontend já projeta lobby com check-in, seed, fingerprint e pares auditáveis, mas não havia tabela planejada no banco.
4. **Perda de histórico de técnicos:** `federation_members.clubId` guarda apenas o clube atual; trocar ou desvincular um técnico apagava quem comandou o clube em temporadas/títulos anteriores.
5. **Conflito entre `role` administrativo e `clubId`:** `status = 'staff'` e `status = 'bound'` eram mutuamente exclusivos, dificultando que `owner`, `admin` ou `commissioner` também comandem um clube normalmente; além disso, faltava o fluxo formal de **solicitação ao admin** para troca ou liberação de clube.
6. **Divergência entre `federation_invites` no banco e no frontend:** faltavam `label`, `revokedByUserId`, tabela de histórico de resgates (`federation_invite_redemptions`) e índice único parcial no PostgreSQL para `club_locked` ativo (`FED-INV-01`).

## Decisão

1. **Separação explícita de pedidos em tabelas dedicadas:**
   - **`federation_join_requests`**: pedidos de usuários solicitando entrada em federações `visibility = 'request'` (`federationId`, `userId`, `message?`, `status`: `pending | approved | rejected | cancelled`, `reviewedByUserId?`, `reviewedAt?`). O registro em `federation_members` só é criado após aprovação.
   - **`club_preference_requests`**: pedidos de preferência de membros no modo `admin_assign` (`federationId`, `seasonId`, `memberId`, `preferredClubIds[]` até 3, `anyAvailableClub`, `note?`, `status`: `pending | approved | rejected | cancelled`, `assignedClubId?`, `resolvedByUserId?`, `resolvedAt?`).
   - **`club_change_requests`**: solicitações de troca ou liberação de clube enviadas por técnicos já vinculados (`federationId`, `seasonId`, `memberId`, `currentClubId`, `requestedClubId?`, `reason?`, `status`: `pending | approved | rejected | cancelled`, `reviewedByUserId?`, `reviewedAt?`). Um técnico **não** pode largar ou trocar de clube por conta própria: precisa solicitar e aguardar aprovação de `owner`/`admin`.

2. **Remoção da regra de "novato" (`restrictNewcomersToLowestDivision` / `isNewcomer`) e persistência do Sorteio de Clubes (`club_draw`):**
   - A política `restrictNewcomersToLowestDivision` e a flag `isNewcomer` são **removidas do domínio** (qualquer membro elegível escolhe ou disputa qualquer clube vago).
   - O sorteio de clubes (`club_draw`) é persistido de forma auditável em **`club_draw_sessions`** (`federationId`, `seasonId`, `seed`, `fingerprint`, `respectDivisions`, `status`: `lobby | locked | cancelled`, `pairsJson`, `executedByUserId?`, `executedAt?`) e **`club_draw_checkins`** (`sessionId`, `memberId`, `checkedInAt`, `@@unique([sessionId, memberId])`).

3. **Histórico de técnicos (`club_manager_tenures`):**
   - Nova tabela **`club_manager_tenures`** (`id`, `federationId`, `clubId`, `memberId`, `startedSeasonId`, `endedSeasonId?`, `bindingOrigin`, `startedAt`, `endedAt?`, `endReason?`) registra toda passagem de técnico por um clube.
   - `federation_members.clubId` continua mantendo o vínculo ativo (para consultas rápidas e `@@unique([federationId, clubId])`), sincronizado na mesma transação com `club_manager_tenures`, que reforça no PostgreSQL **no máximo 1 mandato aberto (`endedAt IS NULL`) por `clubId` e por `memberId`**.

4. **Independência entre `role` administrativo e comando de clube (`clubId`):**
   - `role` (`owner | admin | commissioner | member`) governa **exclusivamente** permissões administrativas.
   - `owner`, `admin` e `commissioner` podem comandar 1 clube normalmente (tendo `clubId != null` sem perder seu `role`) ou atuar sem clube (`clubId = null`).

5. **Alinhamento completo de `federation_invites` com o frontend:**
   - Adicionar `label` (3..60 chars) e `revokedByUserId` (FK → `users(id)`) em `federation_invites`.
   - Criar **`federation_invite_redemptions`** (`id`, `federationId`, `inviteId`, `userId`, `memberId`, `assignedClubId?`, `assignedRole`, `redeemedAt`).
   - Adicionar índice único parcial no PostgreSQL garantindo `FED-INV-01`: no máximo 1 convite `club_locked` ativo por `targetClubId` (`WHERE kind = 'club_locked' AND "revokedAt" IS NULL AND "usedCount" < 1`).

## Consequências

- **Limpeza de código pendente (Fase 2 / refatoração pré-Fase 3):** remover `restrictNewcomersToLowestDivision` e `isNewcomer` de `ClubAssignmentPolicy` no backend (`apps/api`) e no frontend (`club-assignment.ts` + Wizard), ajustar o invariante `status = 'staff'` vs `bound` em `FederationMember`, e incluir as novas colunas/tabelas na migração da Fase 2.
- Hall da Fama, currículo de técnicos e auditoria de convites/sorteios passam a ter base relacional completa sem perda histórica ao trocar técnicos.
