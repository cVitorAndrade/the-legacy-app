---
trigger: model_decision
description: "Use quando implementar regras de negócio, modelos, endpoints ou telas de Federações (Communities), Temporadas, Competições (Ligas/Copas), Elencos, Partidas, Leilões, Transferências, Finanças, Draft, Gamificação ou Option File do PES 6."
---

# Domínio de Negócio & Modelo de Dados — The Legacy

Consulte este guia sempre que projetar ou implementar funcionalidades dos domínios do **The Legacy**:

## 1. Mapa de Domínios e Entidades Planejadas

- **Identidade & Multi-Tenancy (`identity`):**
  - `users`: Usuários globais da plataforma (`id`, `name`, `email`, `username`, `password`, `avatarUrl`, `role`, `status`).
  - `identities`: Vínculos de autenticação (`LOCAL`, `GOOGLE`, `DISCORD`).
  - `refresh_tokens_sessions`: Sessões rotativas com `tokenHash` e `familyId` (revogação em cascata se houver tentativa de reuso de token revogado).
  - `communities` (Federações/Tenants): `id`, `ownerId`, `name`, `slug` (único), `logoUrl`, `description`, `planTier` (`free | pro | club`), `isPublic`.
  - `community_members`: Vínculo usuário-federação (`communityId`, `userId`, `clubId?`, `role`: `owner | admin | commissioner | member`).
  - `clubs`: Clubes dentro de uma federação (`communityId`, `name`, `logoUrl`, `primaryColor`).
- **Temporada & Competições (`season`):**
  - `seasons`: Temporadas de uma federação (`communityId`, `name`, `number`, `status`: `draft | active | finished`, `patchUsed`).
  - `competitions`: Competições da temporada (`seasonId`, `communityId`, `type`: `league | cup | group_stage`, `divisionLevel`, `promotionSlots`, `relegationSlots`, `pointsWin`, `pointsDraw`, `tiebreaker` JSON).
  - `standings`: Tabela de classificação de liga (`competitionId`, `clubId`, `position`, `played`, `won`, `drawn`, `lost`, `goalsFor`, `goalsAgainst`, `points`, `form`).
  - `cup_rounds` (`group | round_of_16 | quarter | semi | final`, `legsCount`) e `cup_group_standings`.
- **Elenco & Evolução (`squad`):**
  - `players`: Base de atletas da federação (`communityId`, `name`, `position`: `GK | DEF | MID | FWD`, `overall` 60–99, atributos de PES 6, `rarity`: `common | rare | epic | legend`, `isRetired`).
  - `club_players`: Contrato/vínculo do jogador com um clube na temporada (`playerId`, `clubId`, `seasonId`, `acquiredPrice`, `salary`, `isOnLoan`, `loanFromClubId`, `releaseClause`).
  - `player_skills`: Estrelas de habilidade do PES 6 (`skillName`, `isUnlocked`, `unlockedAt`).
  - `player_training`: Treinamento de habilidades durante a temporada (`clubPlayerId`, `seasonId`, `skillName`, `weeksRequired`, `weeksCompleted`, `status`: `in_progress | completed | cancelled`, `accelerated`).
- **Partidas (`match`):**
  - `matches`: Confrontos (`competitionId`, `cupRoundId?`, `homeClubId`, `awayClubId`, `homeScore`, `awayScore`, `status`: `scheduled | pending_approval | confirmed | conflict`, `registrationMethod`: `manual | ai_text | ai_image`).
  - `match_events`: Eventos da partida (`goal | assist | yellow | red | own_goal`, `minute`).
  - `match_conflicts`: Disputas/contestação de placar (`reportedBy`, `reportedScore`, `status`: `open | resolved | dismissed`, `resolvedBy`).
- **Mercado & Finanças (`market` & `finance`):**
  - `auctions` e `auction_bids`: Leilões em tempo real (`startingBid`, `reservePrice`, `minIncrement`, `currentBid`, `currentBidderId`, `status`: `scheduled | active | finished | cancelled`, `startsAt`, `endsAt`, `winnerClubId`, `finalPrice`).
  - `transfer_windows` e `transfer_proposals` (`type`: `sale | loan | swap`, `status`: `pending | accepted | rejected | countered`).
  - `club_finances` (`initialBudget`, `currentBudget`, `totalSpent`, `totalSalary`, `totalIncome`, `salaryCapUsed`) e `financial_transactions` (`auction_win | transfer_fee | salary | bonus | penalty | budget_adjustment`).
- **Draft (`draft`):**
  - `draft_configs` (`type`: `auction | snake | position_snake`, `status`: `draft | ready | running | done`), `draft_pool_players`, `squad_composition_rules`.
- **Gamificação & Sistema (`gamification` & `system`):**
  - `missions`, `member_missions`, `trophies` (`champion | runner_up | top_scorer | fair_play | mission | custom`), `notifications` (`in_app | whatsapp | telegram | push`), `audit_log`.

## 2. Invariantes de Regras de Negócio

- **Leilões e Transferências:** Todo lance ou proposta aceita deve validar se a janela/leilão está ativa, se o valor respeita o incremento mínimo (`minIncrement`) e se o clube possui saldo disponível (`currentBudget`) e margem de teto salarial (`salaryCapUsed`), executando a atualização dentro de `TransactionManagerService.execute(...)`.
- **Auditoria:** Ações administrativas sensíveis em uma federação (ajuste de orçamento, resolução de conflito de partida, edição manual de elenco, importação de Option File) devem registrar entrada em `audit_log` com `before` e `after`.
