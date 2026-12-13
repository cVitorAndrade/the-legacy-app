# ADR 0005 — Séries de Competições (`CompetitionSeries`), Fluxo Completo de Partidas/Disciplina, Retificação Auditada e Sala de Troféus

- **Status:** Aceito
- **Data:** 2026-12-13

## Contexto

Na revisão do **Contexto 3 (Competições, Fases, Partidas, Disciplina & Histórico/Troféus)** entre o banco atual (`packages/database/prisma/schema.prisma`), as regras de domínio e os protótipos do frontend (`matches-engine.ts`, `cup-engine.ts`, `standings-engine.ts`, `operations-types.ts`), foram identificados cinco pontos críticos para a continuidade multi-temporada e a Fase 5:

1. **Competições isoladas por temporada sem identidade contínua:** `competitions` pertence a uma única `seasonId` sem nenhum vínculo entre "Série A da Temporada 1" e "Série A da Temporada 2". Isso impedia aplicar automaticamente `CMP-QLF-02` (nova copa usando a classificação da `T-1`), rastrear acessos/rebaixamentos com FK real (`promotionDestinationId`/`relegationDestinationId` eram strings sem FK) e consolidar maiores campeões de uma competição ao longo das temporadas.
2. **Submodelagem de partidas frente ao fluxo real:** `domain-pes6-legacy.md` listava apenas `matches`, `match_events` e `match_conflicts`, omitindo agendamento de jogo (data/hora/sala PES6J + aceite), relatórios individuais de cada lado (`match_reports` com placar, pênaltis, eventos, pedido de W.O. e print de evidência para confirmação automática e conflitos) e estatísticas técnicas opcionais.
3. **Eventos sem garantia de `playerId` e ausência de auditoria de suspensões:** regras de cartões são altamente configuráveis (`per_competition | federation_wide`, reset em mata-mata ou a cada X rodadas, vermelho), exigindo eventos ligados a `playerId` real e persistência auditável de suspensões/resets.
4. **Falta de regra clara para retificação de placar confirmado:** sem fronteira entre temporada ativa vs. encerrada nem garantia de estorno no ledger financeiro.
5. **Troféus e Hall da Fama sem suporte direto à Sala de Troféus global do usuário:** o produto prevê cada competição com seu troféu próprio e uma página dedicada de **Sala de Troféus do Usuário** reunindo todas as conquistas da carreira em todas as federações.

## Decisão

1. **Identidade contínua da competição (`competition_series`) + edição anual (`competitions`):**
   - Nova tabela **`competition_series`** (`id`, `federationId`, `kind`: `league | cup`, `category?`, `name`, `acronym`, `color`, `divisionLevel?`, `trophyName?`, `trophyAssetUrl?`, `isActive`, `createdAt`, `updatedAt`) representa a competição permanente na federação temporada após temporada.
   - `competitions` passa a ser a **edição** de uma série em uma temporada (`seriesId` FK → `competition_series`, `seasonId` FK → `seasons`, `@@unique([seasonId, seriesId])`), com FKs reais em `promotionDestinationId`/`relegationDestinationId` (além da referência à série destino para a virada de temporada).
   - `competition_qualification_rules` referencia `sourceSeriesId` (e/ou `sourceCompetitionId` da edição aplicável) para resolver `CMP-QLF-02` deterministicamente entre temporadas.

2. **Fluxo completo de Partidas (`matches`, `match_reports`, `match_conflicts`) + estatísticas opcionais:**
   - `matches` persiste agendamento (`scheduleStatus`: `unscheduled | proposed | agreed`, `scheduledAt?`, `proposedByClubId?`, `serverRoom?`, `scheduleNote?`), placares oficiais (`homeScore`, `awayScore`, `penaltiesHome?`, `penaltiesAway?`, `outcomeKind`), `status` (`scheduled | pending_approval | confirmed | conflict`), `version` e estatísticas técnicas **opcionais** (`technicalStatsJson`: posse, chutes, chutes no gol, faltas).
   - **`match_reports`** armazena cada envio individual de relatório (mandante/visitante/admin: `homeScore`, `awayScore`, `penaltiesHome?`, `penaltiesAway?`, `proposedEventsJson`, `screenshotStorageKey?`, `note?`, `isWalkoverRequest`, `walkoverWinnerSide?`, `method`: `manual | ai_text | ai_image`, `submittedByUserId`, `submittedByClubId?`, `submittedAt`) para sustentar `autoConfirmMatchingScore` e auditoria completa de conflitos (`match_conflicts`).

3. **Eventos oficiais por `playerId` (`match_events`) e disciplina auditável (`player_suspensions`):**
   - `match_events` referencia obrigatoriamente **`playerId`** (FK → `players`) e opcionalmente `relatedPlayerId` (FK → `players`, assistência em gols), além de `clubId`, `type` (`goal | assist | yellow | red | own_goal`), `goalStyle?` (`normal | penalty | free_kick`) e `minute`, garantindo artilharia, líderes de assistência e histórico exato de atletas.
   - **`player_suspensions`** (`federationId`, `seasonId`, `competitionId?`, `playerId`, `clubId`, `sourceMatchId`, `sourceEventId?`, `reason`: `yellow_accumulation | direct_red | admin_discipline`, `cardScopeApplied`, `matchesRequired`, `matchesServed`, `status`: `active | served | reset | revoked`, `resetRuleApplied?`, `createdAt`, `resolvedAt?`) garante auditoria completa de suspensões e da aplicação das regras de reset de cartões.

4. **Retificação de partida confirmada apenas com temporada ativa:**
   - Enquanto `season.status === 'active'`, `owner`/`admin` pode retificar uma partida já confirmada: a retificação recalcula classificação (`stage_standings`), artilharia e cartões/suspensões, grava `audit_log` (`before`/`after`) e realiza qualquer ajuste de premiação via **estorno + novo lançamento no ledger** (append-only).
   - Quando `season.status === 'finished'`, partidas, resultados, eventos e classificações daquela temporada tornam-se **100% imutáveis**.

5. **Troféus por competição, Hall da Fama e Sala de Troféus do Usuário (`trophies`):**
   - Cada `competition_series` suporta seu próprio troféu (`trophyName`, `trophyAssetUrl`).
   - **`trophies`** persiste simultaneamente: `federationId`, `seasonId`, `competitionSeriesId?`, `competitionId?`, `clubId?`, `managerMemberId?`, **`userId?`** (indexado em `[userId, awardedAt]` para alimentar a página global de **Sala de Troféus do Usuário** com todas as conquistas em todas as federações), `playerId?` (prêmios individuais: artilheiro, garçom, MVP), `category` (`champion | runner_up | top_scorer | top_assister | mvp | fair_play | mission | custom`), `title`, `trophyAssetUrl?`, `snapshotMeta` (nomes históricos preservados) e `awardedAt`.

## Consequências

- A refatoração de schema pré-Fase 3 inclui `competition_series` + `competitions.seriesId` + FKs de acesso/rebaixamento para que a camada de competições já nasça multi-temporada.
- Na Fase 5 (Partidas/Classificação) e na futura página de **Sala de Troféus** (do Usuário, do Clube e da Federação), todas as consultas de artilharia, suspensões, campeões por série e carreira global do usuário terão FKs e índices dedicados sem migrações destrutivas.
