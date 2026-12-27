# Micro-Auditoria `A06` — Wizard Passo 02B (`competitions` — Copas 2+ Times, Qualificação, Edição Inaugural, DAG, Vaga Duplicada & `manual_invite`)

- **Status:** `validado`
- **Trilha:** T2 — Wizard de Criação & Deploy
- **Data da auditoria:** 2026-12-21
- **Regime:** Somente leitura de código (zero alterações em código de produção ou migrações)
- **Resumo de achados:** **16 achados** (`5 CRÍTICA` · `6 ALTA` · `3 MÉDIA` · `2 BAIXA`)

---

## 1. Escopo Auditado (Leitura Integral Linha a Linha)

### Frontend — Passo 02B (`competitions/**` — Copas, Qualificação & Diagrama de Relações)
- `apps/web/app/app/federations/new/competitions/_components/cup-accordion-item.tsx`
- `apps/web/app/app/federations/new/competitions/_components/cup-relations-modal.tsx`
- `apps/web/app/app/federations/new/competitions/_components/use-cup-flow-measurements.ts`
- `apps/web/app/app/federations/new/competitions/_components/tabs/cup-general-tab.tsx`
- `apps/web/app/app/federations/new/competitions/_components/tabs/cup-qualification-tab.tsx`
- `apps/web/app/app/federations/new/competitions/_components/types.ts`
- `apps/web/app/app/federations/new/competitions/_components/competition-validation.ts`
- `apps/web/app/app/federations/new/competitions/_components/use-competitions-wizard.ts`
- `apps/web/app/app/federations/new/competitions/_components/competitions-wizard.tsx`
- `apps/web/app/app/federations/new/competitions/_components/competitions-summary-sidebar.tsx`
- `apps/web/app/app/federations/new/competitions/_components/tabs/{competition-schedule-tab.tsx,league-zones-tab.tsx,tiebreakers-sortable-section.tsx}` *(fronteiras de `startTrigger`, projeção Copa → Liga e desempates em copas)*
- `apps/web/app/app/federations/new/competitions/_components/shared/{competition-color-picker.tsx,points-scoring-fields.tsx,remove-competition-dialog.tsx}`

### Backend — Módulo `competition` & Deploy de Copas
- `apps/api/src/modules/competition/domain/enums/competition.enum.ts`
- `apps/api/src/modules/competition/domain/entities/{competition.entity.ts,competition-stage.entity.ts,competition-series.entity.ts,competition-qualification-rule.entity.ts}` (+ `competition.entity.spec.ts`)
- `apps/api/src/modules/competition/domain/services/competition-stage-compiler.ts` (+ `.spec.ts`)
- `apps/api/src/modules/competition/domain/repositories/competition.repository.ts`
- `apps/api/src/modules/competition/application/dtos/competition-summary.dto.ts`
- `apps/api/src/modules/competition/application/use-cases/provision-season-competitions/provision-season-competitions.use-case.ts` (+ `.spec.ts`)
- `apps/api/src/modules/competition/application/use-cases/list-season-competitions/list-season-competitions.use-case.ts`
- `apps/api/src/modules/competition/infrastructure/database/prisma/mappers/prisma-competition.mapper.ts` (+ `.spec.ts`)
- `apps/api/src/modules/competition/infrastructure/database/prisma/repositories/prisma-competition.repository.ts` (+ `.spec.ts`)

### Cruzamentos de Contrato, Consumidores Downstream, Banco & Documentação
- Ponte Web → API e Deploy: `apps/web/lib/federations.api.ts`, `apps/api/src/modules/federation/infrastructure/http/dtos/deploy-federation-request.dto.ts` (+ `.spec.ts`), `apps/api/src/modules/federation/application/use-cases/deploy-federation/deploy-federation.use-case.ts` (+ `.spec.ts`), `apps/api/src/modules/federation/application/use-cases/get-federation-dashboard/get-federation-dashboard.use-case.ts`
- Consumidores downstream de copas:
  - Passo 03 (Finanças): `apps/web/app/app/federations/new/finances/_components/{cup-prizes-block.tsx,finances-types.ts,finances-validation.ts,use-finances-wizard.ts}`
  - Passo 04 (Operações): `apps/web/app/app/federations/new/market/_components/use-operations-wizard.ts`
  - Passo 06 (Revisão): `apps/web/app/app/federations/new/review/_components/{review-types.ts,review-validation.ts,review-dossier-accordion.tsx,use-review-wizard.ts}`
  - Onboarding & Protótipo Classificação: `apps/web/app/app/federations/[federationId]/onboarding/_components/onboarding-mock-data.ts`, `apps/web/app/app/federations/[federationId]/standings/_components/cup-engine.ts`
- Banco e migrações: `packages/database/prisma/schema.prisma`, `packages/database/prisma/migrations/{20261207023855_add_federation_core_and_opt_snapshots,20261213171000_consolidate_multi_season_foundation,20261213182000_harden_foundation_constraints}/migration.sql`, `apps/api/test/database-constraints.e2e-spec.ts`
- Documentação e ADRs: `docs/ai/{plano-micro-auditoria.md,produto-e-dominio.md,catalogo-de-regras.md}`, `docs/adr/{0002-modelagem-competicoes-por-stages.md,0005-series-de-competicoes-partidas-disciplina-e-sala-de-trofeus.md}`

---

## 2. Conformidades & Pontos Fortes Verificados

- **Compilação pura dos 3 formatos de Copa em `CompetitionStage` (`CMP-FMT-01`):** `compileCupStages` (`competition-stage-compiler.ts:132-277`) já traduz deterministicamente `knockout` → `[KNOCKOUT]`, `groups_knockout` → `[GROUP_STAGE, KNOCKOUT]` e `league_knockout` → `[LEAGUE, KNOCKOUT]`, com `createdAt` e `generateId` injetados.
- **Identidade contínua multi-temporada (`CMP-SER-01`):** cada copa nasce vinculada a uma `CompetitionSeries` (`kind: 'cup'`, `category`), e `CompetitionQualificationRule` já possui `sourceSeriesId` populado no provisionamento quando há `sourceCompetitionId`, preparando o terreno para resolução entre temporadas (`T-1 → T`).
- **Contrato ponta a ponta de `knockoutTiebreak` (`extra_time_penalties | penalties_direct`):** percorre UI, ponte API, DTO, use case e `compileCupStages` de forma consistente (apesar de omitido do `manifestFingerprint`).
- **Visualização interativa de conexões (`CupRelationsModal`):** o diagrama SVG desktop com pílulas focáveis por teclado (`aria-label` descritivo e tooltips) + fallback vertical mobile entrega boa legibilidade para relações simples de qualificação, respeitando `prefers-reduced-motion` (`motion-reduce:transition-none`).
- **Projeção reativa Copa → Zonas da Liga:** `getDerivedLeagueCupQualifications` reflete automaticamente regras `league_positions`, `league_all` e `all_federation` na aba de zonas da liga com atalho direto para a aba `"Classificação & Vagas"` da copa.
- **Copas opcionais (`0` copas permitidas):** a UI possui empty state claro quando `cups.length === 0`, permitindo federações apenas com ligas.

---

## 3. Achados Numerados (`A06-01`–`A06-16`)

### CRÍTICA

#### `A06-01` — Política Dinâmica de Edição Sem Resultado Prévio (`SKIP` com propagação, `MANUAL`, `RANDOM`) ausente em toda a stack + `startReferenceCompetitionId` único impede Supercopa aguardar 2+ origens
- **Severidade:** `CRÍTICA`
- **Camada:** `UI + API + Domínio + Banco + Docs`
- **Regra(s):** Premissa #4 (`plano-micro-auditoria.md` §3), `CMP-QLF-02`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/competitions/_components/types.ts:44-53, 88-112, 404-428`
  - `apps/web/app/app/federations/new/competitions/_components/tabs/cup-qualification-tab.tsx:1-706`
  - `apps/web/app/app/federations/new/competitions/_components/tabs/competition-schedule-tab.tsx:148-193`
  - `apps/api/src/modules/competition/domain/enums/competition.enum.ts:26`
  - `apps/api/src/modules/competition/domain/entities/{competition.entity.ts:20-43,competition-qualification-rule.entity.ts:14-26}`
  - `apps/api/src/modules/competition/application/use-cases/provision-season-competitions/provision-season-competitions.use-case.ts:55-79, 242-343`
  - `packages/database/prisma/schema.prisma:500-564`
  - `docs/ai/catalogo-de-regras.md:93` e `docs/ai/produto-e-dominio.md:110`
- **Comportamento atual:**
  1. **Zero implementação de resolução dinâmica por estado/timeline:** não existe em nenhuma camada (UI, validação, DTO, domínio ou banco) o cálculo dinâmico para detectar se uma copa exige um resultado (`league_positions` ou `cup_champion`) que **ainda não existirá quando o destino começar**, nem as 3 contingências confirmadas na Premissa #4: **`SKIP`** (não ocorre nesta temporada — propagando para competições dependentes), **`MANUAL`** (admin escolhe participantes) e **`RANDOM`** (sorteio).
  2. **O próprio preset inicial do sistema já nasce nesse paradoxo:** `INITIAL_CUPS` (`types.ts:404-428`) cria a *"Copa Nacional"* iniciando `after_round: 4` da Série A, exigindo `league_positions` (`1º ao 8º` da Série A + `1º ao 8º` da Série B) na Temporada 1, quando nenhuma tabela encerrada existe — sem perguntar nem definir o que acontece nessa edição inaugural.
  3. **`startReferenceCompetitionId` singular inviabiliza o caso canônico da Supercopa na T1:** `ScheduleSettings` (`types.ts:47`) e `CompetitionScheduleTab` (`competition-schedule-tab.tsx:157-189`) permitem escolher apenas **1** competição de referência em `startTrigger: "after_competition"`. Logo, uma Supercopa que reúne *Campeão da Série A* + *Campeão da Copa Nacional* não consegue ser configurada para aguardar o encerramento de **ambas** as competições de origem (caso explicitamente citado na Premissa #4: *"Supercopa na T1 começando após o fim da Liga e da Copa já terá os campeões → nenhuma pergunta ao admin"*).
  4. **Status e documentação incompletos:** `COMPETITION_STATUSES` (`competition.enum.ts:26`) contém apenas `'pending' | 'active' | 'finished'` (sem `'skipped'` para edições puladas em `T1` ou temporadas de expansão); e `CMP-QLF-02` em `docs/ai/catalogo-de-regras.md:93` e `produto-e-dominio.md:110` ainda menciona apenas *"nova copa criada na Temporada 2+"* com decisão manual fixa, sem refletir o modelo dinâmico da Premissa #4.
- **Comportamento esperado:**
  - Implementar função pura compartilhada que avalia, a partir do grafo de competições + histórico encerrado + linha do tempo (`startTrigger`), se cada copa terá ou não todos os resultados das suas origens disponíveis ao iniciar.
  - Exibir o bloco condicional **`SKIP` | `MANUAL` | `RANDOM`** apenas quando alguma origem ainda não tiver resultado disponível no início do destino, propagando obrigatoriamente qualquer `SKIP` para todas as copas que dependam da copa pulada (por `cup_champion` ou `after_competition`).
  - Evoluir `after_competition` para suportar múltiplas competições de referência (ou atalho *"após encerramento de todas as origens"*), adicionar status `'skipped'` e persistir a política escolhida no domínio/banco, atualizando `CMP-QLF-02`.

---

#### `A06-02` — Ausência total de detecção de ciclos (DAG) em dependências entre competições (`qualificationRules` + `startTrigger`) e permissão de auto-referência no backend/SQL
- **Severidade:** `CRÍTICA`
- **Camada:** `UI + API + Domínio + Banco`
- **Regra(s):** Premissa #4 (`plano-micro-auditoria.md` §3 — *Bloquear dependências em loop (DAG)*), `CMP-QLF-01`, `fonte-unica-de-regras`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/competitions/_components/competition-validation.ts:793-894, 1143-1201`
  - `apps/web/app/app/federations/new/competitions/_components/tabs/cup-qualification-tab.tsx:76, 530`
  - `apps/web/app/app/federations/new/competitions/_components/competitions-wizard.tsx:121, 211`
  - `apps/api/src/modules/competition/application/use-cases/provision-season-competitions/provision-season-competitions.use-case.ts:299-342`
  - `apps/api/src/modules/competition/domain/entities/competition-qualification-rule.entity.ts:41-95`
  - `packages/database/prisma/schema.prisma:550-565`
  - `packages/database/prisma/migrations/20261213182000_harden_foundation_constraints/migration.sql`
- **Comportamento atual:**
  1. **Ciclos de qualificação (`Copa A ↔ Copa B` ou `A → B → C → A`):** `CupQualificationTab:76` filtra apenas `item.id !== cup.id` (evita apenas auto-referência na UI). Nada impede `Copa A` classificar o campeão de `Copa B` e `Copa B` classificar o campeão de `Copa A` — a validação aprova com `"Estrutura Validada"`.
  2. **Ciclos de calendário (`startTrigger`) e ciclos mistos (`startTrigger` + `qualificationRules`):** `CompetitionsWizard` permite `Copa A` aguardar `after_competition(Copa B)` enquanto `Copa B` aguarda `after_competition(Copa A)`; e permite `Liga A` aguardar `after_competition(Copa B)` enquanto `Copa B` depende de `league_positions(Liga A)` na mesma temporada (deadlock insolúvel de início).
  3. **Auto-referência liberada no backend e no SQL:** `CompetitionQualificationRule` e `ProvisionSeasonCompetitionsUseCase` não rejeitam `sourceCompetitionId === targetCompetitionId` (`Copa A` classificando o campeão de si mesma), e a tabela `competition_qualification_rules` não possui `CHECK ("sourceCompetitionId" IS NULL OR "sourceCompetitionId" <> "targetCompetitionId")`.
- **Comportamento esperado:**
  - Construir um validador puro de grafo direcionado acíclico (**DAG**, via DFS/Kahn) unificando arestas de `qualificationRules` (quando dependentes da mesma temporada) e de `startTrigger` (`after_round` / `after_competition`), bloqueando qualquer ciclo (tamanho `1`, `2` ou `N`) com mensagem apontando o ciclo exato (`A → B → A`) na UI e no `ProvisionSeasonCompetitionsUseCase`.
  - Bloquear auto-referência também na entidade `CompetitionQualificationRule` e via `CHECK` constraint no PostgreSQL.

---

#### `A06-03` — Validação de Qualificação de Copas quase inexistente no Backend/DTO: persiste `sourceCompetitionId: null` silenciosamente, aceita `qualificationRules: []`, `kind` invertido, overflow de posições/vagas e sobreposições
- **Severidade:** `CRÍTICA`
- **Camada:** `API + Domínio`
- **Regra(s):** Invariante 3 & 6 (`AGENTS.md`), `fonte-unica-de-regras`, `seguranca-de-aplicacao`
- **Arquivos e linhas:**
  - `apps/api/src/modules/competition/application/use-cases/provision-season-competitions/provision-season-competitions.use-case.ts:242-343`
  - `apps/api/src/modules/competition/domain/entities/competition-qualification-rule.entity.ts:41-95`
  - `apps/api/src/modules/federation/infrastructure/http/dtos/deploy-federation-request.dto.ts:334-442`
  - `apps/web/lib/federations.api.ts:413-431`
  - `apps/api/src/modules/federation/infrastructure/http/dtos/deploy-federation-request.dto.spec.ts:81-118`
  - `apps/api/src/modules/federation/application/use-cases/deploy-federation/deploy-federation.use-case.spec.ts:327-340`
- **Comportamento atual:**
  1. **Persistência silenciosa de `sourceCompetitionId: null` quando omitido:** em `provision-season-competitions.use-case.ts:302-317`, se `rule.sourceType` for `'league_positions'`, `'league_all'` ou `'cup_champion'` e `rule.sourceCompetitionId` for omitido, vazio ou `'none'` (exatamente o que `federations.api.ts:413-426` faz ao omitir a chave quando o valor é `"none"`), o `if (requiresCompetitionRef && !isEmptyRef(...))` é **ignorado** e a regra é salva no PostgreSQL com `sourceCompetitionId = null` e `sourceSeriesId = null` sem lançar erro!
  2. **Não valida o `kind` da competição de origem:** `league_positions` e `league_all` aceitam o `id` de uma **Copa** como origem; `cup_champion` aceita o `id` de uma **Liga** como origem (pois `competitionIdByTempId` mistura ligas e copas sem checar `leagueTempIds` / `cupTempIds`).
  3. **Aceita `qualificationRules: []`:** `DeployCupDto:432-434` não tem `@ArrayMinSize(1)` e `ProvisionSeasonCompetitionsUseCase:299` aceita `cup.qualificationRules ?? []`, permitindo criar copas sem nenhuma regra de classificação.
  4. **Ignora todas as invariantes quantitativas de qualificação:** o backend não valida:
     - `cup.totalSlots <= totalFederationClubs` (permite copa de 64 vagas em federação de 2 clubes — inclusive aceito hoje pelo teste `deploy-federation-request.dto.spec.ts:87-115`!);
     - soma de vagas das regras vs `cup.totalSlots` (aceita 2 vagas ou 50 vagas numa copa de 16);
     - overflow de posições (`positionFrom + slotsCount - 1 <= sourceLeague.clubsCount`);
     - `slotsCount` em `cup_champion` (aceita `slotsCount: 10`, quando só existem `1` = Campeão ou `2` = Finalistas);
     - `slotsCount` coerente com `league_all` (`=== sourceLeague.clubsCount`) e `all_federation` (`=== totalFederationClubs`);
     - sobreposição estática de regras (mesmas posições da mesma liga, ou `all_federation` somada a outras regras).
  5. **Entidade `CompetitionQualificationRule` permissiva:** aceita `sourceCompetitionId: null` para tipos que exigem origem, `sourceCompetitionId !== null` para `all_federation`/`manual_invite`, `positionFrom > 1` fora de `league_positions`, e `slotsCount > 2` em `cup_champion`.
- **Comportamento esperado:**
  - Reforçar todas as regras acima em `DeployCupDto`, `CompetitionQualificationRule` e `ProvisionSeasonCompetitionsUseCase` (lançando `DomainError` com códigos tipados claros), garantindo que o backend revalide 100% do que o frontend valida.

---

#### `A06-04` — Matemática de `knockout_bye` (Pré-classificados no Mata-Mata) completamente quebrada em UI, Validação e Compilador (`compileCupStages`) — aceita fase inicial vazia e ignora byes no tamanho de grupos/classificados/chave
- **Severidade:** `CRÍTICA`
- **Camada:** `UI + Domínio`
- **Regra(s):** `CMP-QLF-01`, `CMP-FMT-01`, `fonte-unica-de-regras`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/competitions/_components/tabs/cup-qualification-tab.tsx:644-662`
  - `apps/web/app/app/federations/new/competitions/_components/tabs/cup-general-tab.tsx:81-84, 338-361`
  - `apps/web/app/app/federations/new/competitions/_components/competition-validation.ts:865-891, 1165-1189`
  - `apps/api/src/modules/competition/domain/services/competition-stage-compiler.ts:132-287`
- **Comportamento atual:**
  1. **Fase de Grupos / Pontos Corridos pode ficar vazia ou subdimensionada:** toda a aritmética da UI e da validação usa `cup.totalSlots` em vez de `initialStageSlots` (clubes com `entryStage === "initial"`):
     - Em `groups_knockout` (`totalSlots = 16`, `groupsCount = 4`, `advancePerGroup = 2`), se `4` clubes entram em `knockout_bye`, apenas `12` clubes disputam a Fase de Grupos (`3` por grupo), mas `cup-general-tab.tsx:82` exibe `4 clube(s) por grupo` e `competition-validation.ts:866` valida sobre `16`. Se todos os `16` clubes forem marcados como `knockout_bye`, **0 clubes** entram na Fase de Grupos e a validação retorna **verde (`isValid: true`)**!
     - Em `league_knockout` (`totalSlots = 16`, `leagueStageQualifiers = 8`), se `10` clubes forem `knockout_bye`, só `6` clubes jogam a Fase de Pontos Corridos tentando classificar `8` — e `competition-validation.ts:882` (`8 >= 16` = `false`) aprova sem erro!
  2. **Chave do Mata-Mata ignora os `byeSlots`:** `competition-validation.ts:1178-1189` testa `isPowerOfTwo(cup.groupsCount * cup.advancePerGroup)` sem somar `byeSlots` (ex.: `8` que avançam dos grupos + `4` pré-classificados = `12` no mata-mata, que NÃO é potência de 2 — passa sem aviso!). Em `league_knockout`, nem existe checagem de potência de 2 para `leagueStageQualifiers + byeSlots`.
  3. **`knockout_bye` em `cupFormat === "knockout"` é silenciosamente rebaixado no backend:** `CupQualificationTab:658` libera `knockout_bye` até em Mata-mata Direto (e até em Supercopa de 2 times!), e o `CupRelationsModal:497-501` promete *"Mata-mata • Fase Avançada"*, mas `resolveQualificationTargetStageOrder('knockout_bye', 1)` (`competition-stage-compiler.ts:283-286`) devolve `targetStageOrder = 1` porque só existe 1 stage — perdendo completamente a semântica de fase avançada!
  4. **`compileCupStages` desconhece `initialSlots` e `byeSlots`:** o compilador nem recebe as regras de qualificação; grava `Stage 1 (LEAGUE).config.totalSlots = input.totalSlots` e `Stage 2 (KNOCKOUT).config.qualifiersCount = qualifiers` ignorando os clubes que entram direto na Stage 2.
- **Comportamento esperado:**
  - Separar explicitamente `initialStageSlots` e `byeStageSlots` (derivados das regras de qualificação) tanto na UI/validação quanto no `compileCupStages`.
  - Validar `groupsCount`, `advancePerGroup` e `leagueStageQualifiers` sobre `initialStageSlots`, e validar o tamanho do mata-mata sobre `advancingFromInitial + byeStageSlots` (persistindo `byeSlotsCount` e `totalKnockoutClubs` na config da Stage 2 `KNOCKOUT`).
  - Definir regra clara para `knockout_bye` em `cupFormat === 'knockout'` (ver Dúvida #2a).

---

#### `A06-05` — Copas de 2 clubes (Supercopa) quebradas em toda a stack + divergências `<=` vs `<` e limites de formatos entre UI, Compilador (`compileCupStages`) e Protótipo (`cup-engine.ts`)
- **Severidade:** `CRÍTICA`
- **Camada:** `UI + API + Domínio`
- **Regra(s):** Premissa #2 (`plano-micro-auditoria.md` §3 — *Mínimo de 2 times*), `CMP-FMT-01`, `fonte-unica-de-regras`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/competitions/_components/types.ts:183, 348, 357`
  - `apps/web/app/app/federations/new/competitions/_components/tabs/cup-general-tab.tsx:80-96, 218, 274-361, 419-443, 507-605`
  - `apps/web/app/app/federations/new/competitions/_components/cup-accordion-item.tsx:86, 174`
  - `apps/web/app/app/federations/new/competitions/_components/competition-validation.ts:865-891`
  - `apps/api/src/modules/competition/domain/services/competition-stage-compiler.ts:172-246`
  - `apps/api/src/modules/competition/application/use-cases/provision-season-competitions/provision-season-competitions.use-case.ts:291`
  - `apps/web/app/app/federations/[federationId]/standings/_components/cup-engine.ts:276, 294-330, 996`
- **Comportamento atual:**
  1. **Atalho `2` ausente e teto `64` arbitrário:** `CUP_SLOT_PRESETS` (`types.ts:183`) é `[4, 8, 16, 32, 64]` (sem `2` para Supercopas); já `NumberStepper` (`cup-general-tab.tsx:218`) trava em `max={64}`, impedindo copas `all_federation` em federações com `65..140` clubes (enquanto o DTO não tem `@Max` nenhum).
  2. **Deadlocks com 2–3 times em `groups_knockout` e `league_knockout`:**
     - Com `totalSlots = 2` (ou `3`), `groups_knockout` e `league_knockout` continuam clicáveis, mas entram em erro bloqueante insolúvel: em `groups_knockout`, `maxGroups = Math.max(2, Math.floor(2/2)) = 2` gera `1 clube por grupo` (`advancePerGroup >= teamsPerGroup`); em `league_knockout`, `LEAGUE_STAGE_QUALIFIERS` começa em `2` (`2 >= 2` falha em `competition-validation.ts:882`).
     - Além disso, `handleTotalSlotsChange` (`cup-general-tab.tsx:88-96`) só faz clamp de `groupsCount`, esquecendo de ajustar `advancePerGroup` e `leagueStageQualifiers` (e trocar `groupsCount` também não ajusta `advancePerGroup`); o select `LEAGUE_STAGE_QUALIFIERS` não filtra opções impossíveis (deixa escolher `Top 32` numa copa de `4` times).
  3. **Controles sem sentido em copa de 2 clubes (só existe a Final):**
     - `thirdPlaceMatch` (*"perdedores das semifinais"*) permanece habilitável com `2` ou `3` times (e em qualquer formato cujo mata-mata só tenha `2` finalistas);
     - `knockoutLegs` (*"Fases Eliminatórias"*) e `seedingMode` (*"Potes / Chaveamento"*) ficam ativos mesmo quando só existe a Grande Final;
     - `hasTwoLeggedMatch` (`cup-general-tab.tsx:86-87`) checa `cup.knockoutLegs === "two_legs" || cup.finalLegs === "two_legs"` — assim, em uma Supercopa de `2` clubes com `finalLegs = "single_leg"` e `knockoutLegs = "two_legs"` residual, **Gol Fora continua visível**! E quando ambos mudam para `"single_leg"`, `awayGoalsRule` nunca é limpo para `false`;
     - `cup-accordion-item.tsx:86, 174` exibe `cup.knockoutLegs` no resumo do cabeçalho em vez de `cup.finalLegs` quando só há Final.
  4. **Divergências UI × `compileCupStages` (`<=` vs `<`, `groupsCount = 1` e defaults):**
     - Em `groups_knockout`, UI exige `groupsCount >= 2` e `advancePerGroup < teamsPerGroup`, enquanto `compileCupStages:172-182` aceita `groupsCount === 1`, `groupsCount * advancePerGroup === totalSlots` (ninguém eliminado — ex.: `deploy-federation.use-case.spec.ts:330` com 1 grupo de 2 times avançando 2!), `groupsCount * advancePerGroup === 1` (1 único clube na fase eliminatória!) e `groupsCount > Math.floor(totalSlots / 2)` (grupos de 1 clube).
     - Em `league_knockout`, UI exige `leagueStageQualifiers < totalSlots`, enquanto `compileCupStages:226` aceita `qualifiers <= totalSlots` e usa fallback `groupStageMatchFormat ?? 'single'` (UI usa `'round_trip'`).
     - `ProvisionSeasonCompetitionsUseCase:291` usa fallback `seedingMode ?? 'random'` (UI usa `'seeded_ranking'`).
  5. **Protótipo `cup-engine.ts` (`A17`) quebra copas de 2 times e >16 times:** `cup-engine.ts:276` força `Math.max(4, cup.totalSlots)` (impede Supercopa de 2 clubes), `cup-engine.ts:996` trunca o mata-mata em `Math.min(16, ...)` (corta copas de 32/64 clubes) e `getRoundNaming` (`294-330`) não possui nomes para `16-avos` nem `32-avos`.
- **Comportamento esperado:**
  - Incluir `2` em `CUP_SLOT_PRESETS` (adaptado ao total de clubes da federação), restringir `groups_knockout` e `league_knockout` a mínimos válidos (`>= 4` clubes na fase inicial), ocultar/limpar controles inaplicáveis quando só houver Final (`knockoutLegs`, `seedingMode`, `thirdPlaceMatch`, `awayGoalsRule` sem ida/volta), unificar limites/defaults entre UI e `compileCupStages`, e corrigir `cup-engine.ts` no escopo da `A17`.

---

### ALTA

#### `A06-06` — Regra de Vaga Duplicada Multi-Via (`CMP-QLF-03`) ausente em toda a stack e docs + furos de deduplicação com `all_federation`, `cup_champion` e `manual_invite`
- **Severidade:** `ALTA`
- **Camada:** `UI + Domínio + Banco + Docs`
- **Regra(s):** Premissa #4 (`plano-micro-auditoria.md` §3 — `CMP-QLF-03`), `rastreabilidade-de-regras`
- **Arquivos e linhas:**
  - `docs/ai/catalogo-de-regras.md:88-99` e `docs/ai/produto-e-dominio.md:86-112`
  - `apps/web/app/app/federations/new/competitions/_components/competition-validation.ts:273-336, 345-462`
  - `apps/web/app/app/federations/new/competitions/_components/tabs/cup-qualification-tab.tsx:161, 464-488`
  - `packages/database/prisma/schema.prisma:550-565`
  - `apps/api/src/modules/competition/infrastructure/database/prisma/repositories/prisma-competition.repository.ts:103-105`
- **Comportamento atual:**
  1. **Ausência da regra `CMP-QLF-03`:** nem `catalogo-de-regras.md`, nem `produto-e-dominio.md`, nem a UI/domínio definem ou comunicam que, quando um clube se classifica para a mesma copa por duas vias (ex.: vence Copa Nacional + termina no G4 da Série A), a vaga redundante da liga escorrega automaticamente para a próxima posição elegível da liga.
  2. **Furo de deduplicação estática com `all_federation`:** `collectRuleClubKeys` (`competition-validation.ts:273-336`) usa namespaces distintos (`league:...`, `cup:...`, `manual:...`). Se o organizador combinar `all_federation` (100% dos clubes da federação) + `cup_champion` ou `manual_invite`, o algoritmo **não detecta sobreposição** e soma mais clubes "únicos" do que existem na federação! E `CupQualificationTab:471-480` desabilita `all_federation` apenas se *outra regra já for `all_federation`*, permitindo misturá-lo com outras origens.
  3. **Perda de ordem/prioridade no banco:** `competition_qualification_rules` não tem coluna `priority`/`order`, e `PrismaCompetitionRepository.findManyBySeason` (`prisma-competition.repository.ts:103-105`) ordena as regras por `positionFrom: 'asc'` — destruindo a ordem original configurada pelo organizador (necessária para desempates e precedência de `CMP-QLF-03`).
  4. **Regra 100% sobreposta some da barra visual:** em `cup-qualification-tab.tsx:161`, `if (entry.slots <= 0) return null` oculta na barra qualquer regra cuja contagem única tenha zerado por sobreposição.
- **Comportamento esperado:**
  - Formalizar `CMP-QLF-03` em `catalogo-de-regras.md`, `produto-e-dominio.md`, UI (explicação clara quando a copa combina `cup_champion` + `league_positions`) e domínio (incluindo coluna `priority` em `competition_qualification_rules` para leitura determinística).
  - Bloquear combinação de `all_federation` com qualquer outra regra (já que `all_federation` consome 100% dos clubes da federação) e validar o teto global contra o total de clubes da federação.

---

#### `A06-07` — `manual_invite` incompleto: sem seleção de clubes, sem tabela `competition_participants` no banco, sem teto pelo universo de clubes da federação e `positionFrom` residual persistido
- **Severidade:** `ALTA`
- **Camada:** `UI + API + Domínio + Banco`
- **Regra(s):** Premissa #9 (`plano-micro-auditoria.md` §3 — *Ações Manuais*), `CMP-QLF-01`, `CMP-DIV-01`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/competitions/_components/tabs/cup-qualification-tab.tsx:617-639`
  - `apps/web/app/app/federations/new/competitions/_components/competition-validation.ts:1070-1201`
  - `apps/web/app/app/federations/new/competitions/_components/use-competitions-wizard.ts:451-470`
  - `packages/database/prisma/schema.prisma:500-565`
- **Comportamento atual:**
  1. **Sem seleção de clubes nem destino operacional mapeado:** ao escolher `manual_invite` (*"Convite / Vaga Livre"*), o Wizard coleta apenas `slotsCount` e `entryStage`, sem permitir escolher os clubes nem informar onde o organizador executará essa definição após o deploy (Premissa #9).
  2. **Sem tabela de participantes de copa no PostgreSQL:** `schema.prisma` vincula clubes a divisões via `SeasonClub.divisionCompetitionId`, mas **não possui tabela `competition_participants`** (ou `cup_participants`) para persistir quais clubes participam de cada edição de copa (indispensável para `manual_invite`, edição inaugural `MANUAL`/`RANDOM`, herança `CMP-QLF-03` e auditoria da lista oficial de inscritos).
  3. **Sem teto contra o total de clubes da federação:** `CupQualificationTab:635` permite `manual_invite` até `cup.totalSlots` (até `64`), e `validateCompetitions` nunca checa `cup.totalSlots <= totalClubs` (nem `allocatedSlots <= totalClubs`), aprovando uma copa com 20 clubes em uma federação que só tem 8!
  4. **`positionFrom` residual ao trocar `sourceType`:** em `use-competitions-wizard.ts:451-470` (`CHANGE_CUP_RULE_SOURCE_TYPE`), migrar uma regra de `league_positions` (ex.: `positionFrom: 5`) para `manual_invite`, `cup_champion` ou `all_federation` **não reseta `positionFrom` para `1`**, enviando e gravando `positionFrom = 5` no banco para regras sem posição!
- **Comportamento esperado:**
  - Criar a tabela `competition_participants` no schema Prisma (para a Fase 5 / consolidação de copas), impor `cup.totalSlots <= totalFederationClubs` e `manual_invite.slotsCount <= vagasDisponiveisNaFederacao`, resetar `positionFrom = 1` em `CHANGE_CUP_RULE_SOURCE_TYPE` fora de `league_positions` e mapear explicitamente o local operacional do admin (ver Dúvida #5a).

---

#### `A06-08` — `slotsCount` stale em regras `all_federation` e `league_all` enviado no Deploy + vagas em aberto (`remainingSlots > 0`) tratadas apenas como `warning`
- **Severidade:** `ALTA`
- **Camada:** `UI + API`
- **Regra(s):** `fonte-unica-de-regras`, `DRF-VAL-01`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/competitions/_components/use-competitions-wizard.ts:436-463`
  - `apps/web/lib/federations.api.ts:428`
  - `apps/web/app/app/federations/new/competitions/_components/competition-validation.ts:1150-1163`
- **Comportamento atual:**
  1. **`slotsCount` desatualizado persistido no banco:** ao selecionar `league_all` ou `all_federation`, o reducer grava o `clubsCount` daquele instante em `rule.slotsCount`. Se o organizador posteriormente alterar o número de clubes de qualquer divisão (ou adicionar/remover divisões), a UI recalcula dinamicamente via `collectRuleClubKeys`, mas `rule.slotsCount` **nunca é atualizado**. No Deploy, `federations.api.ts:428` envia o valor antigo (`slotsCount: 40` para uma federação que agora tem `16` clubes) e o backend o persiste integralmente em `competition_qualification_rules.slotsCount`!
  2. **Copa incompleta passa para o Deploy:** em `competition-validation.ts:1150-1163`, quando uma copa tem `16` vagas e apenas `8` preenchidas (`summary.remainingSlots === 8`), a validação emite apenas `severity: "warning"` (`cup-missing-slots-${cup.id}`), deixando `isValid: true` e permitindo avançar e publicar uma copa com metade das vagas sem nenhuma origem definida!
- **Comportamento esperado:**
  - Ressincronizar automaticamente `rule.slotsCount` para `league_all` e `all_federation` no reducer e recalcular/validar de forma autoritativa no `ProvisionSeasonCompetitionsUseCase`.
  - Promover `summary.remainingSlots > 0` para **`severity: "error"`** (bloqueante), exigindo que 100% das vagas da copa tenham origem explícita (ver Dúvida #4c).

---

#### `A06-09` — Pontuação (`pointsWin/Draw/Loss`) e Critérios de Desempate (`tiebreakers`) em Copas violam `CMP-PTS-01` + envio de campos irrelevantes em copas `knockout`
- **Severidade:** `ALTA`
- **Camada:** `UI + API + Domínio`
- **Regra(s):** `CMP-PTS-01` (validada na `A05 #4`), `fonte-unica-de-regras`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/competitions/_components/tabs/cup-general-tab.tsx:403-409, 479-485`
  - `apps/web/app/app/federations/new/competitions/_components/shared/points-scoring-fields.tsx:24-85`
  - `apps/web/app/app/federations/new/competitions/_components/tabs/{cup-qualification-tab.tsx:696-703,tiebreakers-sortable-section.tsx:1-238}`
  - `apps/web/app/app/federations/new/competitions/_components/competition-validation.ts:793-894`
  - `apps/web/app/app/federations/new/review/_components/use-review-wizard.ts:212-214`
  - `apps/web/lib/federations.api.ts:397-410`
  - `apps/api/src/modules/federation/infrastructure/http/dtos/deploy-federation-request.dto.ts:409-431`
  - `apps/api/src/modules/competition/domain/services/competition-stage-compiler.ts:195-251`
- **Comportamento atual:**
  - Copas em formato `groups_knockout` e `league_knockout` reutilizam `PointsScoringFields` e `TiebreakersSortableSection`, herdando as mesmas falhas identificadas para ligas em `A05-08` sem nenhuma validação em `getCupCriticalIssues`, no DTO ou em `compileCupStages`:
    - permitem `pointsWin = 0`, `pointsDraw = 5`, `pointsLoss = 10` na UI e até valores **negativos** no Zod/DTO/compilador (violando `0..10` e `pointsWin > pointsDraw >= pointsLoss` com `pointsWin >= 1`);
    - permitem arrastar `"Sorteio"` (`draw`) para 1º lugar na UI e enviar `tiebreakers: []`, duplicados ou strings arbitrárias no DTO/compilador;
    - em copas `knockout` puro, `federations.api.ts:397-410` envia no payload `groupsCount`, `advancePerGroup`, `groupStageMatchFormat`, `leagueStageQualifiers`, `pointsWin/Draw/Loss` e `tiebreakers` residuais mesmo não existindo fase classificatória.
- **Comportamento esperado:**
  - Aplicar integralmente `CMP-PTS-01` também às copas `groups_knockout` e `league_knockout` (UI, Zod, DTO e `compileCupStages`), travar `"Sorteio"` na última posição e omitir/ignorar campos de fase classificatória quando `cupFormat === 'knockout'`.

---

#### `A06-10` — `INITIAL_CUPS`, `ADD_CUP` e `ADD_CUP_RULE` desconectados da pirâmide adaptativa: geram nomes/siglas duplicados, presets maiores que a federação e regras nascendo em erro
- **Severidade:** `ALTA`
- **Camada:** `UI + Reducer + Domínio`
- **Regra(s):** `CMP-DIV-01` (validada na `A05 #5`), Premissa #2
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/competitions/_components/types.ts:404-428`
  - `apps/web/app/app/federations/new/competitions/_components/use-competitions-wizard.ts:302-383, 402-409`
  - `apps/web/app/app/federations/new/competitions/_components/competition-validation.ts:793-894`
  - `apps/api/src/modules/competition/application/use-cases/provision-season-competitions/provision-season-competitions.use-case.ts:106-125`
- **Comportamento atual:**
  1. **`INITIAL_CUPS` incompatível com a inicialização adaptativa (`A04 #3` / `A05 #5`):** `INITIAL_CUPS` hardcoda *"Copa Nacional"* com `16` vagas divididas entre `league-serie-a` (`8`) e `league-serie-b` (`8`). Quando a federação nasce com `<= 20` clubes (1 única divisão pela `A05 #5`) ou com `4` clubes, `qual-2` aponta para uma `league-serie-b` inexistente e `totalSlots` pode exceder `N`.
  2. **`ADD_CUP` ignora `N` clubes e duplica nomes/siglas:** os 5 presets (`32, 16, 4, 8, 16`) não respeitam o total de clubes da federação (criam copa de `32` vagas numa federação de `8` clubes!). Além disso, o preset é indexado por `state.cups.length`: remover a 1ª copa (*Copa Nacional*) quando já existe a 2ª (*Copa da Liga*) e clicar em *"Adicionar Copa"* cria **outra `"Copa da Liga"` (`CPL`) com nome e sigla duplicados**! E o preset *"Supercopa"* nasce com `totalSlots: 4` e `league_positions` (`1º..4º`) em vez de `2` clubes (ex.: Campeão da Liga + Campeão da Copa).
  3. **`ADD_CUP_RULE` nasce em sobreposição/overflow imediato:** sempre cria `league_positions`, `positionFrom: 1`, `slotsCount: 4` na 1ª divisão — duplicando instantaneamente uma regra já existente em `1º` e estourando a tabela quando a liga tem `2` ou `3` clubes.
  4. **Unicidade de nomes/siglas não validada:** nem `validateCompetitions` nem `ProvisionSeasonCompetitionsUseCase` impedem duas competições (ligas/copas) com o mesmo nome ou sigla na temporada.
- **Comportamento esperado:**
  - Adaptar `INITIAL_CUPS` e `ADD_CUP` aos clubes e divisões reais (`totalSlots <= N`, nomes/siglas livres sem colisão, Supercopa com `2` vagas quando houver outra copa), fazer `ADD_CUP_RULE` sugerir a próxima liga/faixa ainda livre sem gerar erro instantâneo, e validar unicidade de nomes/siglas na temporada (UI + backend).

---

#### `A06-11` — Banco de Dados sem `CHECK` constraints em `competition_qualification_rules`, `competitions` (copas) e `competition_stages`, e `onDelete: SetNull` podendo corromper regras obrigatórias
- **Severidade:** `ALTA`
- **Camada:** `Banco`
- **Regra(s):** `migracoes-e-schema`, `fonte-unica-de-regras`, `CMP-QLF-01`, `CMP-FMT-01`
- **Arquivos e linhas:**
  - `packages/database/prisma/schema.prisma:500-565`
  - `packages/database/prisma/migrations/20261207023855_add_federation_core_and_opt_snapshots/migration.sql:118-174, 381-400`
  - `packages/database/prisma/migrations/20261213182000_harden_foundation_constraints/migration.sql:70-75`
  - `apps/api/test/database-constraints.e2e-spec.ts:591`
- **Comportamento atual:**
  - Em todo o subsistema de competições, existe apenas 1 constraint `CHECK` (`competitions_no_self_destination_check`). As tabelas de copas e qualificação não reforçam nenhum invariante no PostgreSQL:
    - `competition_qualification_rules`: aceita `sourceCompetitionId = targetCompetitionId` (auto-referência), `positionFrom <= 0`, `slotsCount <= 0`, `targetStageOrder <= 0`, `sourceType` / `entryStage` arbitrários, `sourceType IN ('league_positions', 'league_all', 'cup_champion')` com `sourceCompetitionId IS NULL`, `sourceType IN ('all_federation', 'manual_invite')` com `sourceCompetitionId IS NOT NULL`, `positionFrom <> 1` fora de `league_positions` e `slotsCount > 2` em `cup_champion`. Além disso, a FK `sourceCompetition` usa `onDelete: SetNull`, que deixaria regras obrigatórias corrompidas com `NULL` caso uma competição-origem fosse removida (conflitando com `CHECK` de obrigatoriedade).
    - `competitions` (`kind = 'cup'`): aceita `category IS NULL` ou fora do enum, `divisionLevel IS NOT NULL`, `promotionSlots > 0` / `relegationSlots > 0`, destinos preenchidos em copa, `format` incompatível com `kind` e `clubsCount < 2`.
    - `competition_stages`: aceita `order <= 0`, `type` ou `status` fora do enum.
- **Comportamento esperado:**
  - Criar nova migração aditiva com `CHECK` constraints espelhando todas as invariantes de domínio em `competitions`, `competition_stages` e `competition_qualification_rules` (ajustando a política de exclusão da FK `sourceCompetition` para `Restrict` ou remoção controlada), com cobertura em `apps/api/test/database-constraints.e2e-spec.ts`.

---

### MÉDIA

#### `A06-12` — Perda de dados de Copas no Manifesto/Fingerprint (Passo 06), Dossiê, Dashboard API, Passo 03 (Semifinalistas inexistentes) e Passo 04 (`roundsCount: null`)
- **Severidade:** `MÉDIA`
- **Camada:** `UI + API`
- **Regra(s):** `CMP-FMT-01`, `contratos-de-api`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/review/_components/review-types.ts:369-388, 547-554`
  - `apps/web/app/app/federations/new/review/_components/review-dossier-accordion.tsx:383-402`
  - `apps/web/app/app/federations/[federationId]/onboarding/_components/onboarding-mock-data.ts:716-738`
  - `apps/api/src/modules/federation/application/use-cases/get-federation-dashboard/get-federation-dashboard.use-case.ts:226-234`
  - `apps/api/src/modules/competition/application/dtos/competition-summary.dto.ts:8-24`
  - `apps/web/app/app/federations/new/finances/_components/cup-prizes-block.tsx:167` e `finances-types.ts:362`
  - `apps/web/app/app/federations/new/market/_components/use-operations-wizard.ts:207`
- **Comportamento atual:**
  1. **Manifesto e `manifestFingerprint` cegos para regras de copas:** `buildDeployManifest` (`review-types.ts:547-554`) inclui apenas `id, name, acronym, category, cupFormat, totalSlots`. Alterar todas as `qualificationRules`, `knockoutLegs`, `finalLegs`, `groupsCount`, `thirdPlaceMatch`, `awayGoalsRule`, `seedingMode`, `knockoutTiebreak`, pontuação ou política inaugural **não altera o `manifestFingerprint`**!
  2. **Dossiê (Passo 06) e `onboarding-mock-data.ts`:** o Dossiê oculta todas as regras de qualificação/formato detalhado das copas; `buildOnboardingScenarioFromDeployManifest` (`onboarding-mock-data.ts:716-738`) inventa valores hardcoded (`knockoutLegs: "two_legs"`, `finalLegs: "single_leg"`, `thirdPlaceMatch: cupFormat === "groups_knockout"`) e descarta `qualificationRules` e `leagueStageQualifiers`.
  3. **Dashboard API / `CompetitionSummaryDto`:** retornam apenas `{ id, name, acronym, category, format, clubsCount }`, omitindo `color`, `status`, `stages` e `qualificationRules`.
  4. **Passo 03 (`cup-prizes-block.tsx:167`):** `hasSemifinals = cup.totalSlots >= 4` exibe premiação de *"Semifinalistas (×2)"* mesmo em copas `league_knockout` com `leagueStageQualifiers === 2` ou `groups_knockout` com apenas `2` classificados ao mata-mata (onde só existe a Final, sem semifinais!).
  5. **Passo 04 (`use-operations-wizard.ts:207` & `review-types.ts:378`):** `roundsCount: null` para todas as copas, impedindo validar janelas de transferência ou prazos ligados a fases/rodadas de copa.
- **Comportamento esperado:**
  - Incluir todos os campos estruturais e `qualificationRules` das copas no manifesto (`manifestFingerprint`) e no Dossiê do Passo 06; enriquecer o contrato de copas no Dashboard/DTO; calcular `hasSemifinals` pelo tamanho real do mata-mata (`>= 4` clubes na fase eliminatória); e calcular o nº estimado de fases/rodadas de copas para o Passo 04.

---

#### `A06-13` — Inconsistências de UI/UX na Sidebar, `CupRelationsModal`, `RemoveCompetitionDialog` e Projeção de Copas nas Zonas da Liga
- **Severidade:** `MÉDIA`
- **Camada:** `UI`
- **Regra(s):** `estados-de-interface`, `frontend`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/competitions/_components/competitions-summary-sidebar.tsx:276-282`
  - `apps/web/app/app/federations/new/competitions/_components/cup-relations-modal.tsx:96-100, 354-362, 473, 585-604`
  - `apps/web/app/app/federations/new/competitions/_components/tabs/cup-general-tab.tsx:618-623`
  - `apps/web/app/app/federations/new/competitions/_components/competition-validation.ts:216, 255`
- **Comportamento atual:**
  1. **Badge enganoso na Sidebar:** `CompetitionsSummarySidebar:276-282` só pinta o badge da copa em vermelho (`destructive`) quando `summary.overflowSlots > 0`, ignorando `hasMissingSource`, `hasPositionOverflow`, `hasDuplicateLeaguePositions` e erros de formato — exibindo badge **ciano/amarelo** numa copa com erros bloqueantes (em contradição direta com o badge vermelho do `CupAccordionItem:89-97`).
  2. **Header, mobile e teclado no `CupRelationsModal`:**
     - `hasIssues` (`cup-relations-modal.tsx:96-100`) não considera erros de formato, `qualificationRules.length === 0`, ciclos DAG nem `totalSlots > N`, podendo exibir ícone verde `CheckCircle2` numa copa inválida;
     - na visualização mobile (`< lg`, linhas `585-604`), o card de `knockout_bye` omite o texto `"+N diretos (total no mata-mata: X)"` presente no desktop;
     - sub-linhas de origens com múltiplas arestas (`354-362`) só destacam por mouse (`onMouseEnter`/`onMouseLeave`), sem suporte a foco por teclado.
  3. **`RemoveCompetitionDialog` omite impacto em cascata:** ao remover uma copa referenciada por outra copa (via `cup_champion` ou `startTrigger`), o diálogo não lista as competições afetadas que ficarão com referência quebrada.
  4. **Projeção silenciosa nas Zonas da Liga:** `getDerivedLeagueCupQualifications:216` faz clamp silencioso de regras em overflow para `league.clubsCount` (mascarando o erro visualmente na liga) e colapsa a 2ª..5ª copa no mesmo tier visual `cup_secondary` (`255`).
- **Comportamento esperado:**
  - Alinhar sidebar e header do modal ao resultado real de `getCupCriticalIssues`, parear a informação de `knockout_bye` no mobile, adicionar foco por teclado nas sub-linhas do modal, listar competições impactadas no `RemoveCompetitionDialog` e sinalizar overflow na projeção de zonas.

---

#### `A06-14` — Cobertura de testes zerada no Frontend do Passo 02B (`0` testes) e lacunas críticas na suíte Backend de Copas
- **Severidade:** `MÉDIA`
- **Camada:** `UI + API + Domínio`
- **Regra(s):** `testing-mandatory`, `padroes-de-teste`, `rastreabilidade-de-regras`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/competitions/**` (`0` arquivos `*.spec.ts`/`*.test.ts`)
  - `apps/api/src/modules/competition/domain/services/competition-stage-compiler.spec.ts:1-105`
  - `apps/api/src/modules/competition/application/use-cases/provision-season-competitions/provision-season-competitions.use-case.spec.ts:1-171`
  - `apps/api/src/modules/competition/domain/entities/competition.entity.spec.ts:1-184`
- **Comportamento atual:**
  - Nenhuma função pura de copas no frontend (`computeCupQualificationSummary`, `buildCupRelationFlow`, `getCupCriticalIssues`, `getDerivedLeagueCupQualifications`, `competitionsWizardReducer`) possui testes automatizados.
  - No backend, `competition-stage-compiler.spec.ts` testa apenas 3 caminhos felizes de `compileCupStages` (zero testes de erro, zero cenários de 2 clubes, zero cenários de `knockout_bye` + `initial`); `provision-season-competitions.use-case.spec.ts` tem apenas 2 testes (não cobre `sourceCompetitionId` omitido, `kind` incompatível, ciclos DAG, overflow de posições, soma de vagas, `qualificationRules: []` nem política inaugural); e nenhum teste cita os IDs `CMP-FMT-01`, `CMP-QLF-01`, `CMP-QLF-02`, `CMP-QLF-03` ou `CMP-PTS-01`.
- **Comportamento esperado:**
  - Cobrir toda a lógica pura de copas no frontend e todos os caminhos felizes, erros tipados e casos de borda no backend + constraints SQL e2e, citando os respectivos IDs `CMP-*` nos títulos dos testes.

---

### BAIXA

#### `A06-15` — Hidratação de `cups` no `sessionStorage` não valida estrutura interna (`isValidDraftPayload`) + schemas duplicados + `setTimeout(650)` fixo em `useCupFlowMeasurements`
- **Severidade:** `BAIXA`
- **Camada:** `UI`
- **Regra(s):** `fonte-unica-de-regras`, `frontend`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/competitions/_components/use-competitions-wizard.ts:116-135, 593-610`
  - `apps/web/app/app/federations/new/finances/_components/use-finances-wizard.ts:81-96`
  - `apps/web/app/app/federations/new/market/_components/use-operations-wizard.ts:52-66`
  - `apps/web/app/app/federations/new/review/_components/use-review-wizard.ts:183-224`
  - `apps/web/app/app/federations/new/competitions/_components/use-cup-flow-measurements.ts:144-149`
- **Comportamento atual:**
  - `isValidDraftPayload` (`use-competitions-wizard.ts:116-135`) valida apenas se `Array.isArray(record.cups)` e **nunca valida os elementos dentro de `cups`** (nem suas `qualificationRules` ou `tiebreakers`) — um rascunho parcial/legado com objeto incompleto em `cups` hidrata o estado e quebra em runtime em `cup.qualificationRules.map(...)`.
  - O contrato de `CupConfig` continua duplicado em 4 schemas distintos (acoplado à consolidação em schema Zod compartilhado + auto-save já decidida em `A04 #6` / `A05-05`).
  - `useCupFlowMeasurements:147` usa um `setTimeout(..., 650)` mágico para remedir após a abertura do modal (sujeito a desalinhamento momentâneo em dispositivos mais lentos ou após troca de abas).
- **Comportamento esperado:**
  - Validar `cups` integralmente via schema Zod compartilhado (com auto-save) e substituir o timer fixo por medição orientada a layout (`ResizeObserver` + `requestAnimationFrame` + `transitionend`/`animationend`).

---

#### `A06-16` — `seedingMode` sem critério explícito para origens heterogêneas em `knockout` direto e `MAX_CUPS = 5` ausente no Backend/DTO
- **Severidade:** `BAIXA`
- **Camada:** `UI + API + Domínio`
- **Regra(s):** `fonte-unica-de-regras`, `CMP-FMT-01`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/competitions/_components/tabs/cup-general-tab.tsx:58-77`
  - `apps/web/app/app/federations/new/competitions/_components/use-competitions-wizard.ts:27`
  - `apps/api/src/modules/federation/infrastructure/http/dtos/deploy-federation-request.dto.ts:452-454`
- **Comportamento atual:**
  - `SEEDING_OPTIONS` (`cup-general-tab.tsx:66-70`) descreve `fixed_bracket` como *"Melhor classificado enfrenta o pior classificado (1º x último)"*, mas em uma copa `knockout` direto que combina múltiplas origens (Série A + Série B + Campeão de Copa + Convites), não há explicação nem especificação de como o ranking de seeds é ordenado antes do cruzamento.
  - `MAX_CUPS = 5` é imposto apenas na UI (`use-competitions-wizard.ts:27`); o backend (`DeployCompetitionsDto.cups`) não possui `@ArrayMaxSize(5)`, permitindo enviar dezenas/centenas de copas em um único deploy.
- **Comportamento esperado:**
  - Documentar/definir o critério determinístico de ordenação de seeds para `seeded_ranking` e `fixed_bracket` (ex.: prioridade por `divisionLevel`, posição na liga, ordem das regras / sorteio no empate) e padronizar `MAX_CUPS = 5` no DTO e no `ProvisionSeasonCompetitionsUseCase`.

---

## 4. Acoplamentos com Outras Seções

- **`A06 ↔ A05` (Passo 02A — Ligas & Divisões):** `INITIAL_CUPS`, `ADD_CUP` e `ADD_CUP_RULE` precisam se acoplar à inicialização adaptativa e conservação `N` clubes (`CMP-DIV-01`, `A06-10`); `CMP-PTS-01` (`V > E >= D` e `"Sorteio"` fixo em último) aplica-se igualmente às copas com fase de pontos/grupos (`A06-09`); `REMOVE_LEAGUE` deve alertar copas afetadas (`A06-13`).
- **`A06 ↔ A07` (Passo 02C — Calendário):** `startReferenceCompetitionId` único impede Supercopas de aguardarem 2+ competições (`A06-01`); a detecção de ciclos DAG precisa unir `qualificationRules` + `startTrigger` (`A06-02`), e o backend precisa traduzir `startReferenceCompetitionId(s)` para UUIDs reais no Deploy.
- **`A06 ↔ A08` (Passo 03 — Finanças):** `cup-prizes-block.tsx:167` calcula `hasSemifinals = cup.totalSlots >= 4`, exibindo premiação de semifinalistas mesmo quando o mata-mata da copa só tem 2 clubes (`A06-12`), e `use-finances-wizard.ts` duplica o schema de `cups` (`A06-15`).
- **`A06 ↔ A10` (Passo 04 — Operações & Mercado):** `buildOperationsContexts` define `roundsCount: null` para todas as copas (`A06-12`), impedindo validações de janelas/prazos sobre fases de copa.
- **`A06 ↔ A11` (Passo 06 — Revisão & Deploy):** `buildDeployManifest` omite quase toda a configuração de copas do `manifestFingerprint` e o Dossiê oculta regras de qualificação (`A06-12`); `DeployCupDto` e `ProvisionSeasonCompetitionsUseCase` aceitam copas sem regras, `sourceCompetitionId: null` silencioso, `kind` errado, ciclos e `totalSlots > N` (`A06-02`, `A06-03`, `A06-05`).
- **`A06 ↔ A02` (Dashboard):** `GetFederationDashboardUseCase` e `CompetitionSummaryDto` retornam copas sem `color`, `status`, `stages` nem `qualificationRules` (`A06-12`).
- **`A06 ↔ A17` (Protótipo Classificação & Copas `/standings`):** `cup-engine.ts` força mínimo `Math.max(4, totalSlots)` (quebra Supercopas de 2 times), trunca mata-matas em 16 clubes (`A06-05`), ignora `qualificationRules` e `onboarding-mock-data.ts` inventa campos de copas descartados do manifesto (`A06-12`); além disso, `/standings` é o candidato natural a abrigar a tela operacional de definição manual de participantes (`manual_invite` / inaugural `MANUAL`, `A06-07`).

---

## 5. Dúvidas de Produto / Arquitetura Específicas da `A06`

> Nenhuma das perguntas abaixo repete as 13 premissas da Seção 3 de `docs/ai/plano-micro-auditoria.md` nem as decisões já validadas em `A01`–`A05`.

1. **Edição Sem Resultado Prévio (`SKIP` / `MANUAL` / `RANDOM`), Gatilho Multi-Origem & `after_round` (`A06-01`, Premissa #4):**
   - **(a) Granularidade da contingência:** quando uma copa possui 1 ou mais origens sem resultado encerrado ao iniciar, a escolha **`SKIP` / `MANUAL` / `RANDOM`** deve ser **no nível da copa inteira** (ex.: se alguma origem obrigatória não tiver resultado ao iniciar, o admin define uma única política para aquela edição da copa — `SKIP`, `MANUAL` ou `RANDOM`), ou **`SKIP` no nível da copa + `MANUAL`/`RANDOM` configuráveis por regra individual** (ex.: regra #1 `league_all` já conhecida + regra #2 `cup_champion` decidida por `MANUAL` ou `RANDOM`)?
   - **(b) Gatilho `after_competition` multi-origem:** para viabilizar o cenário confirmado da Premissa #4 (*"Supercopa na T1 começando após o fim da Liga e da Copa já terá os campeões"*), confirmamos evoluir `startTrigger: "after_competition"` para aceitar **1 ou mais competições de referência** (`startReferenceCompetitionIds: string[]`, iniciando quando **todas** encerrarem — com atalho *"Aguardar todas as origens de classificação"* em copas)?
   - **(c) Regra `league_positions` quando a copa começa no meio da liga (`after_round`, como a Copa Nacional default na Rodada 4):** `league_positions` refere-se **sempre à tabela final encerrada** (de `T-1`, ou da mesma temporada quando a copa iniciar `after_competition` após a liga — logo na T1 com `after_round: 4` aciona a contingência `SKIP | MANUAL | RANDOM`), ou você quer suportar opcionalmente *"classificação parcial da rodada X"*?

2. **`knockout_bye` (Pré-classificados no Mata-Mata) e Potência de 2 (`A06-04`, `A06-05`):**
   - **(a) Onde `knockout_bye` deve ser permitido:**
     - **(1) [Recomendado]** Permitir `knockout_bye` **apenas** em copas de 2 fases (`groups_knockout` e `league_knockout`, onde os pré-classificados pulam a Fase de Grupos/Liga e entram direto na Stage 2 `KNOCKOUT`), exigindo `initialSlots >= mínimo do formato` e removendo `knockout_bye` de `knockout` direto (que só tem 1 stage); ou
     - **(2)** Manter `knockout_bye` também em `knockout` direto, compilando explicitamente Stage 1 (*"Fase Preliminar"*) + Stage 2 (*"Chave Principal"*) para separar quem entra antes de quem entra depois?
   - **(b) Potência de 2 no mata-mata (`knockout` direto ou `advancingFromInitial + byeSlots`):** prefere **permitir** quantidades fora de potência de 2 (com fase preliminar/byes automáticos no motor da Fase 5, exibindo `warning` informativo na UI) ou tornar **potência de 2 obrigatória** (`2, 4, 8, 16, 32, 64` — erro bloqueante)?

3. **Casos de Borda da Vaga Duplicada Multi-Via (`CMP-QLF-03`) (`A06-06`):**
   - **(a) Dobradinha sem regra de faixa de liga (ex.: Supercopa = `1º` da Série A + `Campeão` da Copa Nacional):** se o mesmo clube vence tanto a Série A quanto a Copa Nacional, quem herda a 2ª vaga da Supercopa?
     - **(1) [Recomendado]** O **vice-campeão da Liga** (2º colocado da Série A — padrão Supercopa do Brasil/Espanha/Alemanha), usando vice da Copa apenas se não houver regra de liga;
     - **(2)** O **vice-campeão da Copa** (finalista derrotado da Copa Nacional);
     - **(3)** Escolha configurável na regra (`vice da liga` vs `vice da copa` vs `admin decide`)?
   - **(b) Precedência quando as duas vias têm `entryStage` diferentes** (ex.: Campeão da Copa entra em `knockout_bye` e G4 da Série A entra em `initial`): confirmamos que o clube fica sempre com a entrada **mais avançada (`knockout_bye`)**, liberando a vaga inferior (`initial` da liga) para escorregar ao próximo colocado?

4. **Limites de Formatos de Copa, Teto `totalSlots <= N`, `MAX_CUPS` e Vagas em Aberto (`A06-05`, `A06-08`, `A06-16`):**
   - **(a) Mínimos e `<=` vs `<` por formato:**
     - `knockout`: `totalSlots >= 2` (com `2` clubes ocultando `knockoutLegs`, `seedingMode` e `thirdPlaceMatch`);
     - `groups_knockout`: exigir `groupsCount >= 2`, `clubsPerGroup >= 2` (`initialSlots >= 4`) e **`advancePerGroup < clubsPerGroup`** (estritamente menor, eliminando ao menos 1 clube por grupo), com `groupsCount * advancePerGroup + byeSlots >= 2`?
     - `league_knockout`: exigir `initialSlots >= 4` e **`leagueStageQualifiers < initialSlots`** (eliminando ao menos 1 clube na fase de liga) ou permitir `<= initialSlots` (como em ligas `points_knockout` da `A05 #2`)?
   - **(b) Teto de `totalSlots` e `MAX_CUPS`:** confirmamos padronizar **`2 <= cup.totalSlots <= N`** (sendo `N` o total de clubes da federação do Passo 01, até `140`, liberando `all_federation` para federações com `65..140` clubes) e **`MAX_CUPS = 5`** no Frontend, DTO e Domínio?
   - **(c) Vagas em aberto (`remainingSlots > 0`):** confirmamos promover copa com vagas sem origem (`allocatedSlots < totalSlots`) de `warning` para **erro bloqueante** (exigindo `allocatedSlots === totalSlots`, usando `manual_invite` caso o admin queira reservar vagas livres)?

5. **Operação de `manual_invite` / Inaugural `MANUAL` e Inicialização Adaptativa de `INITIAL_CUPS` (`A06-07`, `A06-10`, Premissa #9):**
   - **(a) Local operacional para `manual_invite` e edição inaugural `MANUAL`:**
     - **(1) [Recomendado]** No Passo 02 do Wizard o organizador define apenas a quantidade de vagas (`slotsCount`, podendo opcionalmente pré-selecionar clubes da T1 se quiser), e o **local operacional oficial** para escolher/confirmar os participantes antes do início da copa (em T1 e T2+) fica no painel administrativo da copa em **`/standings` (Classificação & Copas)** (gravando em `competition_participants` + `audit_log`, com pendência sinalizada no Dashboard); ou
     - **(2)** Exigir seleção obrigatória dos clubes já no Passo 02 do Wizard para a T1 (além da tela operacional em `/standings` para T2+)?
   - **(b) `INITIAL_CUPS` adaptativo ao abrir o Passo 02:** prefere que a Copa Nacional default se adapte automaticamente às divisões/clubes reais do Passo 01 (ex.: com `N` clubes em 1 divisão → `totalSlots = min(N, 16)` com `all_federation` quando `N <= 16` ou `1º..16º` quando `N > 16`; com 2+ divisões → distribuição proporcional até `16` vagas) para nunca nascer quebrada, ou iniciar com **0 copas** deixando o admin clicar em *"Adicionar Copa"*?

---

## 6. Decisões Validadas

> **Validado pelo dono do produto em 2026-12-21.** Todas as diretrizes abaixo entram como especificação fechada para o `docs/ai/plano-conserto.md` e passam a orientar também as próximas micro-auditorias (`A07`–`A19`).

1. **Edição Sem Resultado Prévio (`SKIP` / `MANUAL` / `RANDOM`), Gatilho Multi-Origem & `league_positions` (`A06-01`, `A06-02`, `CMP-QLF-02`):**
   - **Granularidade no nível da copa inteira:** quando uma copa possuir 1 ou mais origens sem resultado encerrado ao iniciar (em T1 ou em qualquer temporada de expansão), o organizador define uma única contingência no nível da copa (`SKIP` | `MANUAL` | `RANDOM`). Regras já resolvíveis (ex.: `league_all` / `all_federation`) entram normalmente, enquanto a política da copa governa as origens pendentes (ou pula a copa inteira se `SKIP`, propagando a exigência de decisão / `SKIP` para toda competição dependente e usando `Competition.status = 'skipped'`).
   - **Gatilho `after_competition` multi-origem (`startReferenceCompetitionIds: string[]`):** evoluir `startTrigger: "after_competition"` para aceitar **1 ou mais competições de referência** (disparando somente quando **todas** encerrarem, com atalho *"Aguardar todas as origens de classificação"* em copas), viabilizando a Supercopa já na T1 sem necessidade de pergunta ao admin — sempre sob validação obrigatória de grafo acíclico (**DAG**) unificando `qualificationRules` e `startTrigger` (UI, Domínio e SQL sem auto-referência).
   - **`league_positions` sempre sobre tabela final encerrada:** `league_positions` nunca utiliza classificação parcial de rodada em andamento; se a copa iniciar antes do encerramento da liga de origem (ex.: `after_round` na T1 sem histórico `T-1`), dispara automaticamente a resolução `SKIP | MANUAL | RANDOM`.

2. **`knockout_bye` Restrito a Copas de 2 Fases & Permissão de Quantidades Fora de Potência de 2 (`A06-04`, `A06-05`, `CMP-QLF-01`, `CMP-FMT-01`):**
   - **`knockout_bye` apenas em 2 fases (Opção 1):** permitir `entryStage: "knockout_bye"` exclusivamente em copas `groups_knockout` e `league_knockout` (entrando direto na Stage 2 `KNOCKOUT`), removendo a opção de `knockout` direto (1 fase). Toda a validação e compilação (`compileCupStages`) separa explicitamente `initialStageSlots` (Stage 1) e `byeStageSlots` (Stage 2).
   - **Permitir quantidades fora de potência de 2 no mata-mata:** tanto em `knockout` direto quanto na soma `advancingFromInitial + byeSlots`, quantidades fora de potência de 2 permanecem **permitidas** (com fase preliminar/byes automáticos no motor da Fase 5 e apenas `warning` informativo no Wizard), garantindo que copas `all_federation` funcionem com qualquer quantidade de clubes da federação (ex.: `12`, `20`, `24`, `100` ou `140` clubes).

3. **Vaga Duplicada Multi-Via (`CMP-QLF-03`) — Dobradinha & Precedência de `knockout_bye` (`A06-06`):**
   - **Cascata padrão e dobradinha (Opção 1):** quando um clube se classifica para a mesma copa por duas vias, a vaga redundante da liga escorrega automaticamente para o próximo clube elegível na liga. Em caso de dobradinha sem regra de faixa de liga (ex.: Supercopa = `1º` da Série A + `Campeão` da Copa Nacional vencidas pelo mesmo clube), a 2ª vaga vai para o **Vice-campeão da Liga (2º da Série A)**, com fallback para o **Vice-campeão da Copa** caso não haja liga entre as origens.
   - **Precedência de `knockout_bye`:** quando o mesmo clube se classifica simultaneamente via `knockout_bye` e via `initial`, ele sempre ocupa a entrada **`knockout_bye`** (mais avançada), fazendo a vaga `initial` escorregar para o próximo colocado elegível da liga.
   - **Ordem determinística das regras:** `competition_qualification_rules` deve persistir coluna explícita de ordem/prioridade (`priority`, seguindo estritamente a ordem de criação das regras na copa, nunca reordenando por `positionFrom`).

4. **Formatos, Regras de "Todos Avançam", Seeding Determinístico, Teto `2..N..140`, `MAX_CUPS = 10` e Vagas Obrigatórias (`A06-03`, `A06-05`, `A06-08`, `A06-09`, `A06-16`, `CMP-FMT-01`):**
   - **`knockout` direto:** exigir `totalSlots >= 2`; quando `totalSlots === 2`, ocultar `knockoutLegs`, `seedingMode` e `thirdPlaceMatch`, ficando o formato da decisão controlado exclusivamente por `finalLegs` (e limpando `awayGoalsRule = false` sempre que não houver confronto em ida e volta).
   - **`groups_knockout`:** exigir `groupsCount >= 2`, `clubsPerGroup >= 2` (`initialSlots >= 4`) e permitir `advancePerGroup <= clubsPerGroup` (mantendo o default tradicional de eliminação na UI). O padrão de chaveamento da Stage 2 é por campanha (`seeded_ranking`). Com eliminação normal (`advancePerGroup < clubsPerGroup`), todas as opções de `seedingMode` (`seeded_ranking`, `fixed_bracket`, `random`) ficam liberadas; **quando todos avançam (`advancePerGroup === clubsPerGroup`)**, exigir **`clubsPerGroup >= 3`** e **bloquear `random`**, mantendo liberados apenas modos baseados em mérito (`seeded_ranking` e `fixed_bracket`) para preservar o peso competitivo da fase de grupos.
   - **`league_knockout`:** exigir `initialSlots >= 4` e permitir `leagueStageQualifiers <= initialSlots` (em paridade com ligas `points_knockout` da `A05 #2`). O padrão de chaveamento da Stage 2 é por campanha (`1º × Nº` / `seeded_ranking` + melhor campanha decidindo em casa na volta). Com eliminação normal (`leagueStageQualifiers < initialSlots`), as demais opções de `seedingMode` (incluindo `random`) ficam liberadas; **quando todos avançam (`leagueStageQualifiers === initialSlots`)**, **bloquear `random`** exigindo **`seeded_ranking`**.
   - **Convenção determinística de seeding (`seeded_ranking` — regra interna do motor da Fase 5, sem UI de prioridade/reordenação no Wizard):**
     - **Clubes em `knockout_bye` (seeds `1..B`, sempre cabeças de chave no topo da chave):** não há ordenação por hierarquia de liga, divisão ou tipo de competição. A ordem segue **estritamente a ordem de criação das regras de classificação na copa** (1ª regra criada acima da 2ª, etc. — mesmo critério de `CMP-QLF-03`). Dentro de uma mesma regra, desempata-se pela posição final na competição de origem (`originPosition`); para origens sem ranking próprio (`manual_invite`, `league_all` / `all_division` ou fallback inaugural `MANUAL`/`RANDOM`), segue a ordem de seleção manual ou sorteio determinístico persistido ao gerar a Stage 2 (nunca a data de criação ou UUID do clube na federação).
     - **Classificados da 1ª fase (seeds `B+1..N`):** em `league_knockout`, segue diretamente a tabela final da fase de liga; em `groups_knockout`, é calculada na transição para a Stage 2 priorizando a **posição conquistada no grupo** (todos os 1ºs, depois todos os 2ºs, etc.) e desempatando pelos **critérios de desempate da própria copa** (com confronto direto tratado como neutro entre grupos distintos).
   - **Limites globais e capacidade (`2 <= totalSlots <= N <= 140`, `MAX_CUPS = 10`):** padronizar `2 <= cup.totalSlots <= N` (onde `N` é o total de clubes da federação do Passo 01, até `140`, removendo o teto artificial de `64` na UI para suportar `all_federation` em qualquer tamanho de federação) e padronizar **`MAX_CUPS = 10`** (até **10 copas** além das competições de liga) no Frontend, DTO e Domínio.
   - **Vagas 100% preenchidas (erro bloqueante):** promover `remainingSlots > 0` de `warning` para **erro bloqueante** (`allocatedSlots === totalSlots` obrigatório na UI e no backend; para vagas livres/abertas, o organizador usa explicitamente `manual_invite`).

5. **Operação de `manual_invite` / Inaugural `MANUAL` & `INITIAL_CUPS` Adaptativo (`A06-07`, `A06-10`, Premissa #9):**
   - **Local operacional oficial (Opção 1):** no Passo 02 do Wizard o organizador informa apenas `slotsCount` (com pré-seleção opcional de clubes para a T1), e o local operacional oficial para definir/confirmar os participantes (T1 e T2+) fica no **painel administrativo da copa em `/standings`**, persistindo na nova tabela **`competition_participants`** (registrando `qualificationRuleId`, `originPosition`, ordem manual/sorteio determinístico e `entryStage`) + `audit_log`, com pendência sinalizada no Dashboard.
   - **`INITIAL_CUPS` pronto em 1 clique:** o Wizard já nasce com uma federação completa e 100% válida (**Liga adaptativa + `Copa Nacional` `all_federation` em formato `knockout` direto**), sincronizando automaticamente `totalSlots` com o `N` de clubes do Passo 01 enquanto a copa não for customizada manualmente, e permitindo remoção em 1 clique caso o organizador queira operar apenas com ligas.
