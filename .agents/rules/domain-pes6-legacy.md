---
trigger: model_decision
description: "Use quando implementar regras de negócio, modelos, endpoints ou telas de Federações (Communities), Temporadas, Competições (Ligas/Copas), Elencos, Partidas, Leilões, Transferências, Finanças, Draft, Gamificação ou Option File do PES 6."
---

# Domínio de Negócio & Modelo de Dados — The Legacy

Consulte este guia sempre que projetar ou implementar funcionalidades dos domínios do **The Legacy** (em conjunto com `docs/ai/produto-e-dominio.md` e `docs/ai/opt-formato.md`):

## 1. Mapa de Domínios e Entidades Planejadas

- **Identidade & Multi-Tenancy (`user`, `auth`, `identity`, `federation`):**
  - `users`: Usuários globais da plataforma (`id`, `name`, `email`, `username`, `password`, `avatarUrl`, `role`, `status`).
  - `identities`: Vínculos de autenticação (`LOCAL`, `GOOGLE`, `DISCORD`).
  - `refresh_tokens_sessions`: Sessões rotativas com `tokenHash` e `familyId` (revogação em cascata se houver tentativa de reuso de token revogado).
  - `federations` (Entidade máxima / Tenant raiz): `id`, `ownerId`, `name`, `slug` (único), `logoUrl`, `description`, `planTier` (`free | pro | club`), `isPublic`, política de vínculo (`clubAssignmentMode`: `self_pick | admin_assign | club_draw`).
  - `federation_members`: Vínculo usuário-federação (`federationId`, `userId`, `clubId?`, `role`: `owner | admin | commissioner | member`, `status`: `bound | staff | pending_request | waitlist | unassigned`).
  - `federation_invites`: Convites (`general | club_locked | staff`, `code`, `targetRole`, `targetClubId?`, `maxUses`, `usedCount`, `expiresAt`, `revokedAt`, `version`).
  - `clubs`: Clubes dentro de uma federação (`federationId`, `optClubIndex?` `0..139`, `name`, `abbreviation`, `logoUrl`, `primaryColor`, `isEconomyFrozen`, `version`).
- **Temporada & Competições por Fases (`season` / `competition`):**
  - `seasons`: Temporadas de uma federação (`federationId`, `name`, `number`, `status`: `draft | active | finished`, `patchUsed`, `baseOptPlatform`, `baseOptStorageKey`, `baseOptSha256`, `baseOptContainerMeta`).
  - `competitions`: Competições da temporada (`seasonId`, `federationId`, `kind`: `league | cup`, `category?`: `main | secondary | supercup | special`, `name`, `acronym`, `color`, `divisionLevel?`, `format`: `points | points_knockout | knockout | groups_knockout | league_knockout`, `scheduleConfig` JSON, `promotionSlots`, `relegationSlots`, `promotionPlayoffSlots`, `relegationPlayoffSlots`, `status`).
  - `competition_stages`: Pipeline ordenado de fases puras da competição (`competitionId`, `federationId`, `order`, `name`, `type`: `LEAGUE | GROUP_STAGE | KNOCKOUT`, `status`: `pending | active | finished`, `config` JSON tipado — pontos, turno/ida-volta, desempates, grupos, `legs`, `finalLegs`, `awayGoalsRule`, `thirdPlaceMatch`, `advancementRule`). Compilado automaticamente a partir dos 5 formatos do Wizard no deploy.
  - `competition_qualification_rules`: Regras de classificação entre competições da temporada (`targetCompetitionId`, `sourceCompetitionId?`, `sourceType`: `league_positions | league_all | cup_champion | all_federation | manual_invite`, `positionFrom`, `slotsCount`, `entryStage`: `initial | knockout_bye`, `targetStageOrder`).
  - `stage_groups`: Grupos de uma fase `GROUP_STAGE` (`stageId`, `name`, `shortName`, `order`).
  - `stage_standings`: Tabela de classificação unificada para fases `LEAGUE` (`groupId = null`) e `GROUP_STAGE` (`groupId != null`) (`stageId`, `groupId?`, `clubId`, `position`, `played`, `won`, `drawn`, `lost`, `goalsFor`, `goalsAgainst`, `points`, `form`).
  - `knockout_rounds` (`stageId`, `name`, `shortName`, `roundOrder`, `legsFormat`: `single_leg | two_legs`, `isThirdPlace`) e `knockout_ties` (`roundId`, `tieCode`, `homeClubId?`, `awayClubId?`, `homeSeedLabel`, `awaySeedLabel`, `nextTieId?`, `winnerClubId?`, `decidedBy`).
- **Elenco, Táticas & Evolução (`squad` & `training`):**
  - `players`: Base de atletas da federação (`federationId`, `optPlayerId?` `1..4999` ou `32768..32951`, `name`, `shirtName`, `registeredPosition` nas 12 posições PES 6, `playablePositions[]`, `overall` calculado nativamente ponderado por posição, **26 atributos `1–99`**, **4 atributos `1–8`** [`condition`, `consistency`, `weakFootFrequency`, `weakFootAccuracy`], `injuryTolerance` `A|B|C`, `preferredFoot` `R|L`, `favouredSide` `S|O|B`, **23 estrelas especiais**, `age`, `heightCm`, `weightKg`, `nationalityCode`, `isRetired`).
  - `club_players`: Contrato/vínculo do jogador com um clube na temporada (`playerId`, `clubId`, `seasonId`, `optSlotIndex?` `0..31`, `shirtNumber` `1..99`, `acquiredPrice`, `salary`, `isOnLoan`, `loanFromClubId`, `releaseClause`, `transferListing`).
  - `squad_game_plans`: Planos táticos do clube (`plan_a` → Normal, `plan_b` → Strategy Plan A, `plan_c` → Strategy Plan B), compatíveis com o bloco de 364 bytes da `.opt` (11 slots com `role` `0..40`, `x/y`, setas de ataque, mentalidade defensiva individual, 6 batedores/capitão, 4 Team Settings `A/B/C` e 4 estratégias rápidas + `CB Overlap`).
  - `player_training_sessions` e `training_completions`: Treinamento de atributos (`1–99` e `1–8`) e desbloqueio das 23 estrelas durante a temporada (`clubPlayerId`, `seasonId`, `stationId`, `drillId`, `cyclesRequired`, `cyclesCompleted`, `status`, `accelerated`), com recálculo automático de `overall` e deltas prontos para exportação `.opt`.
- **Partidas (`match`):**
  - `matches`: Confrontos vinculados diretamente à fase da competição (`federationId`, `competitionId`, `stageId`, `groupId?`, `knockoutTieId?`, `legNumber?`, `roundNumber?`, `homeClubId`, `awayClubId`, `homeScore`, `awayScore`, `outcomeKind`, `status`: `scheduled | pending_approval | confirmed | conflict`, `registrationMethod`: `manual | ai_text | ai_image`, `version`).
  - `match_events`: Eventos da partida (`goal | assist | yellow | red | own_goal`, `minute`).
  - `match_conflicts`: Disputas/contestação de placar (`reportedBy`, `reportedScore`, `status`: `open | resolved | dismissed`, `resolvedBy`, veredito).
- **Mercado & Finanças (`market`, `auction` & `finance`):**
  - `financial_ledger_entries` (**append-only**, sem `UPDATE`/`DELETE` garantido no PostgreSQL): `id`, `federationId`, `clubId`, `sequence` monotônico, `direction` (`credit | debit`), `amount` (`BigInt` positivo), `escrowDelta`, `category`, `causeRef`, `idempotencyKey` (único), `reversedEntryId?`, `actorId`, `metadata`, `createdAt`.
  - `auctions` e `auction_bids`: Leilões ingleses em tempo real (`startingBid`, `reservePrice`, `minIncrement`, `currentBid`, `currentBidderId`, `antiSnipingWindowSec`, `antiSnipingExtensionSec`, `status`: `scheduled | active | finished | cancelled`, `startsAt`, `endsAt`, `winnerClubId`, `finalPrice`, `sequence`).
  - `transfer_windows` e `transfer_proposals` (`type`: `sale | loan | swap`, `status`: `pending | accepted | rejected | countered`).
- **Draft (`draft`):**
  - `draft_configs` (versionadas e imutáveis ao iniciar: `type`, `status`, `configVersion`, `snapshotFingerprint`), `draft_pool_players`, `draft_picks`, `draft_shortlists`, `squad_composition_rules`.
- **Gamificação & Sistema (`gamification` & `system`):**
  - `missions`, `member_missions`, `trophies` (`champion | runner_up | top_scorer | fair_play | mission | custom`), `notifications` (`in_app | whatsapp | telegram | push`), `audit_log`.

## 2. Invariantes de Regras de Negócio

- **Leilões e Transferências:** Todo lance ou proposta aceita deve validar se a janela/leilão está ativa, se o valor respeita o incremento mínimo (`minIncrement`) e se o clube possui saldo disponível (`availableBalance`, já descontando `escrowReserved` quando configurado), margem de teto salarial e limite máximo de 32 jogadores do PES 6, executando a atualização atomicamente dentro de `TransactionManagerService.execute(...)`.
- **Auditoria:** Ações administrativas sensíveis em uma federação (ajuste de orçamento, estorno, resolução de conflito de partida, edição manual de elenco, emissão/revogação de convites, importação/exportação de Option File) devem registrar entrada em `audit_log` com `before` e `after`.
