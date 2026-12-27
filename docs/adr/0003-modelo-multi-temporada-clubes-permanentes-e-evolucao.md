# ADR 0003 — Modelo Multi-Temporada, Clubes Permanentes, `.opt` Fixo na Federação e Evolução Híbrida de Atletas

- **Status:** Aceito *(parcialmente retificado em `A08`/`A10`/`A14`/`A19` — ver nota abaixo)*
- **Data:** 2026-12-13

> **Nota de Retificação (`A08`/`A10`/`A14`/`A19` + fechamento pós-`T00`, Premissas #16, #18, #22, #27 e #30):** (1) Treinos no CT, envelhecimento/declínio (`growthType`) e aposentadoria foram unificados em um **toggle único mestre** (`trainingEnabled` — `TRN-AGE-01`), executando envelhecimento/aposentadoria `1×`/temporada na virada (`CloseSeason → StartNextSeason`) com atletas aposentados retornando **sempre para a Pool do Admin** (sem "Draft de Novatos" no MVP); (2) o motor etário `TRN-AGE-01` é **100% automatizado e desacoplado** via catálogo declarativo global no domínio (`AgingPolicyConfig` — 3 curvas `early`/`standard`/`late` + offset `GK +3` anos, grupos Físico vs Técnico, piso `40`/teto `99` preservando `< 40` do `.opt`, PRNG determinístico `seasonSeed + playerId`) e opera com **ciclo de aposentadoria em 2 etapas** usando `players.retiringAtSeasonEnd` (marcação no início da temporada com selo *"Aposenta ao fim da temporada"* na UI + efetivação na virada); (3) nos `CHECK`s monetários, `financial_ledger_entries.amount > 0` (`FIN-LED-03`), lances de Leilão de Abertura exigem `>= 1` (`DRF-FIN-01`), vendas diretas/agentes livres permitem `>= 0` (`FIN-VAL-01`) e `accountingBalance` pode ficar negativo por débitos compulsórios (`FIN-CAP-01`).

## Contexto

Durante a revisão arquitetural do banco de dados (`packages/database/prisma/schema.prisma`) em conjunto com os documentos das próximas fases (`docs/ai/produto-e-dominio.md`, `docs/ai/opt-formato.md`, `.agents/rules/domain-pes6-legacy.md`, `.claude/rules/ledger-financeiro.md` e protótipos do frontend), foram identificadas divergências estruturais no **Contexto 1 (Temporadas, Clubes, Jogadores, Elenco, Táticas & Treinos)** que tornariam futuras migrações custosas a partir da Fase 3 (Financeiro/Ledger):

1. **`Club` acoplado a `seasonId` e `divisionCompetitionId`:** impedia a continuidade natural de uma liga multi-temporada onde clubes sobem/descem de divisão mantendo o mesmo `clubId`, o mesmo técnico, a mesma conta contínua no ledger financeiro append-only e o histórico intacto de temporadas anteriores.
2. **Unicidade de camisa em `ClubPlayer` sem `seasonId`:** `@@unique([clubId, shirtNumber])` bloquearia a reutilização de números de camisa em temporadas seguintes quando `Club` for permanente.
3. **`.opt` base e Moeda em `Season`:** permitia divergência entre temporadas da mesma federação, embora um `.opt` diferente invalide `optPlayerId`/`optClubIndex` e uma moeda diferente invalide a continuidade do ledger.
4. **Ausência de regras de virada de temporada, histórico de evolução e táticas fiéis:** não havia contrato fechado para *carry-over* de elencos, retorno de empréstimos, expansão de clubes/competições/jogadores na Temporada 2+, histórico gráfico de evolução de atributos, cancelamento de treino ao transferir nem fidelidade de `SquadGamePlan` ao layout de 364 bytes do PES 6.
5. **Regras de banco desatualizadas e lacuna de constraints no PostgreSQL:** `.agents/rules/database-prisma.md` ainda referenciava `Community`/`Decimal`, e a migração inicial ainda não continha `CHECK` constraints, FK para `loanFromClubId` nem índice único parcial de temporada ativa.

## Decisão

1. **`Club` permanente na `Federation` + tabela `SeasonClub` por temporada:**
   - `Club` perde `seasonId`, `divisionCompetitionId` e `initialBudget`; sua chave natural passa a ser `@@unique([federationId, optClubIndex])`.
   - `SeasonClub` (`federationId`, `seasonId`, `clubId`, `divisionCompetitionId`, `initialBudget?`, `@@unique([seasonId, clubId])`) registra participação e divisão em cada temporada, suportando acesso/rebaixamento e **expansão da federação** (adição de novos clubes do `.opt`, novas divisões ou novas copas na Temporada 2+).
   - Na criação de uma nova copa na Temporada 2+, se a competição-origem já tiver classificação na temporada anterior (`T-1`), essa classificação é utilizada; se a competição-origem também for nova (sem histórico), o organizador define os participantes na edição inaugural.

2. **`.opt` base e Moeda imutáveis na `Federation`:**
   - `optSnapshotId`, `baseOptPlatform`, `baseOptStorageKey`, `baseOptSha256`, `baseOptContainerMeta`, `patchUsed`, `currencySymbol` e `currencyPreset` passam para `Federation` (uma federação por `.opt`, moeda única durante todo o ciclo de vida).
   - Na Temporada N+1, o `.opt` exportado continua gerado a partir da **cópia limpa do `.opt` base imutável** aplicando **todo o estado acumulado no PostgreSQL** (transferências, camisas, treinos, idade e táticas de T1..TN+1).
   - A federação pode liberar, em temporadas/janelas futuras, jogadores adicionais do `OptionFileSnapshot` original que não entraram na pool da Temporada 1.

3. **Virada de Temporada, `ClubPlayer` e Histórico Congelado:**
   - No máximo **1 temporada `active`** por federação (garantido via índice único parcial no PostgreSQL).
   - Ao encerrar a Temporada N (`CloseSeason`), `ClubPlayer` grava retrato final (`closingOverall`, `closingAge`) e a temporada permanece acessível em histórico completo (resultados, classificações, artilheiros, campeões e elencos).
   - Ao abrir a Temporada N+1 (`StartNextSeason`), os vínculos ativos de `ClubPlayer` são copiados (*carry-over*) para `seasonId` da nova temporada, retornando automaticamente jogadores emprestados (`isOnLoan = true`) ao `loanFromClubId`.
   - A unicidade de camisa em `ClubPlayer` passa a ser **`@@unique([seasonId, clubId, shirtNumber])`**, e `loanFromClubId` recebe Foreign Key explícita para `clubs(id)` + `CHECK (NOT "isOnLoan" OR "loanFromClubId" IS NOT NULL)`.

4. **Táticas (`SquadGamePlan`) fiéis ao PES 6 desde o banco:**
   - `squad_game_plans` nasce na Fase 4 **100% fiel ao layout de 364 bytes do PES 6** (`docs/ai/opt-formato.md` §6), escopado por `(seasonId, clubId)` e copiado na virada de temporada junto com o elenco. A UI (`squad-engine.ts`) se adapta ao contrato do banco/PES 6.

5. **Evolução Híbrida de Atletas (`Player` + Eventos Append-Only + Snapshots) e Política Etária Configurável:**
   - `Player` mantém **estado atual materializado** (`attributes99`, `attributes8`, `specialSkills`, `playablePositions`, `overall`, `age`, `isRetired`) para consultas e exportação rápidas + **linha de base original** (`baseOverall`, `baseAttributes99`, `baseAttributes8`, `baseSpecialSkills`, `basePlayablePositions` — esta última adicionada na migração da Fase 5/Treinos com backfill a partir de `playablePositions`, além de `growthType`).
   - Cada evolução ou declínio (atributos `1–99`/`1–8`, estrelas especiais ou novas posições jogáveis) grava um registro imutável (append-only) em **`player_progression_events`** (`federationId`, `seasonId`, `clubId?`, `playerId`, deltas, `overallBefore`, `overallAfter`, causa) **na mesma transação atômica** que atualiza `Player`.
   - **Treino de posições (`TRN-POS-01`, `TRN-POS-02`):** treinar uma nova posição apenas **adiciona** a posição ao array `playablePositions` (bit `7` dos bytes `54..65` do PES 6), mantendo inalterada a `registeredPosition` principal do atleta e proibindo cruzamento entre goleiros (`GK`) e jogadores de linha (`GK` ↔ linha bloqueado). O tempo/ciclos necessários aplica **peso proporcional à similaridade/distância posicional** (posições similares/adjacentes são rápidas; posições de setores opostos, como atacante → zagueiro, são muito mais demoradas). Permissão configurável por federação (`trainingAllowPositions`).
   - Ao encerrar cada temporada, grava-se **`player_season_snapshots`** (`seasonId`, `playerId`, `clubId?`, `overall`, `age`, `isRetired`) para alimentar o **gráfico linear de evolução** temporada a temporada (mesmo para atletas livres).
   - Se um jogador em treino for vendido ou emprestado, a sessão de treino em andamento é **cancelada automaticamente**, preservando integralmente o histórico de treinos já concluídos ligado a `(playerId, clubId, seasonId)`.
   - Envelhecimento e aposentadoria são **configuráveis por federação** (admin decide se a federação usa evolução etária/aposentadoria ou idade congelada). Quando aposentado no modo com idade, o atleta retorna à pool reaproveitando seu `optPlayerId` (detalhes de entrada na pool — mercado livre vs. draft de novatos — ficam para definição na etapa de Treinos).

6. **Pendências Técnicas Associadas (status atualizado no Bloco `2B`):**
   - **Concluído (`20261213171000`, `20261213182000` e M4 `20261227153123`):** refatoração de `Club` → `Club` + `SeasonClub`, `Federation.baseOpt*` e `currency*`, `ClubPlayer`, `Player` (`basePlayablePositions`, `retiringAtSeasonEnd`, `growthType`) e `CHECK` constraints + índice único parcial de temporada ativa e de template padrão OPT.
   - **Concluído (`2B`):** auto-reparo transacional de binário em `cacheHit`, upgrade automático de projeção legada, método `read(storageKey)`, escrita atômica + subpastas `base/`/`exports/` em `LocalOptionFileBinaryStorage` e execução do parser em `worker_threads`.
   - **Pendente para a Fase 7 (Onda 10):** `option_file_exports`, exporter binário `.opt` e codec PS2 `.max` (`LZARI` + `CRC32`).

## Alternativas Consideradas

- **Clonar registros de `Club` a cada temporada:** descartado por quebrar continuidade de `clubId` no ledger financeiro append-only, histórico de troféus e vínculo `FederationMember.clubId`.
- **Calcular atributos do jogador apenas somando eventos em tempo de leitura (event sourcing puro sem materialização):** descartado pelo custo de leitura em listagens, filtros por `overall`, leilões e exportação `.opt`; o modelo híbrido mantém leitura rápida com auditabilidade e gráfico histórico completo.
- **Empilhar arquivos `.opt` exportados como base da temporada seguinte:** descartado pelo risco de corrupção binária acumulada; recompilar sempre sobre cópia limpa da base imutável + estado acumulado do PostgreSQL é determinístico e reproduzível.

## Consequências

- A migração de ajuste de `Club` → `Club` + `SeasonClub`, `Federation` (+ `baseOpt*` e `currency*`), `ClubPlayer` (`[seasonId, clubId, shirtNumber]` + FK `loanFromClubId` + `closingOverall`/`closingAge`) e `Player` (+ `baseOverall`/`baseAttributes`/`growthType`) deve ocorrer **antes** da criação do Ledger Financeiro (Fase 3) para evitar retrabalho em múltiplas FKs.
- Documentação viva (`docs/ai/produto-e-dominio.md`, `docs/ai/catalogo-de-regras.md`, `docs/ai/opt-formato.md`) e regras de agente (`.agents/rules/database-prisma.md`, `.agents/rules/domain-pes6-legacy.md`) ficam sincronizadas com esta decisão.
