# Micro-Auditoria `A07` — Wizard Passo 02C + Passo 04B (Calendário, Rodadas Manuais, Datas de Fim, Prazos & W.O.)

- **Status:** `validado`
- **Trilha:** T2 — Wizard de Criação & Deploy
- **Data da auditoria:** 2026-12-21
- **Regime:** Somente leitura de código (zero alterações em código de produção ou migrações)
- **Resumo de achados:** **14 achados** (`4 CRÍTICA` · `5 ALTA` · `4 MÉDIA` · `1 BAIXA`)

---

## 1. Escopo Auditado (Leitura Integral Linha a Linha)

### Frontend — Passo 02C (Calendário & Abertura de Competições)
- `apps/web/app/app/federations/new/competitions/_components/tabs/competition-schedule-tab.tsx`
- `apps/web/app/app/federations/new/competitions/_components/types.ts`
- `apps/web/app/app/federations/new/competitions/_components/competition-validation.ts`
- `apps/web/app/app/federations/new/competitions/_components/use-competitions-wizard.ts`
- `apps/web/app/app/federations/new/competitions/_components/competitions-wizard.tsx`
- `apps/web/app/app/federations/new/competitions/_components/competitions-summary-sidebar.tsx`
- `apps/web/app/app/federations/new/competitions/_components/league-accordion-item.tsx`
- `apps/web/app/app/federations/new/competitions/_components/cup-accordion-item.tsx`
- `apps/web/app/app/federations/new/competitions/_components/tabs/league-general-tab.tsx` *(fronteira de `calendarMode` / `alternateHomeAway`)*

### Frontend — Passo 04B (Prazos, Expiração & W.O.) e Contexto de Calendário
- `apps/web/app/app/federations/new/market/_components/deadlines-wo-section.tsx`
- `apps/web/app/app/federations/new/market/_components/operations-types.ts`
- `apps/web/app/app/federations/new/market/_components/operations-validation.ts`
- `apps/web/app/app/federations/new/market/_components/operations-validation.test.ts`
- `apps/web/app/app/federations/new/market/_components/use-operations-wizard.ts`
- `apps/web/app/app/federations/new/market/_components/operations-wizard.tsx`
- `apps/web/app/app/federations/new/market/_components/operations-context-bar.tsx`
- `apps/web/app/app/federations/new/market/_components/operations-summary-sidebar.tsx`
- `apps/web/app/app/federations/new/market/_components/match-registration-section.tsx` *(interação `registerMode` × `expireAction` e `autoExpireAdjustedNote`)*
- `apps/web/app/app/federations/new/market/_components/transfer-windows-section.tsx` *(fronteira de datas/rodadas)*

### Backend — Provisionamento de Competições, Deploy, Entidades & Leitura
- `apps/api/src/modules/competition/application/use-cases/provision-season-competitions/provision-season-competitions.use-case.ts` (+ `.spec.ts`)
- `apps/api/src/modules/competition/domain/entities/competition.entity.ts`
- `apps/api/src/modules/competition/domain/enums/competition.enum.ts`
- `apps/api/src/modules/competition/domain/services/competition-stage-compiler.ts`
- `apps/api/src/modules/competition/application/dtos/competition-summary.dto.ts`
- `apps/api/src/modules/competition/application/use-cases/list-season-competitions/list-season-competitions.use-case.ts`
- `apps/api/src/modules/competition/infrastructure/database/prisma/mappers/prisma-competition.mapper.ts`
- `apps/api/src/modules/federation/application/use-cases/deploy-federation/deploy-federation.use-case.ts` (+ `.spec.ts`)
- `apps/api/src/modules/federation/infrastructure/http/dtos/deploy-federation-request.dto.ts` (+ `.spec.ts`)
- `apps/api/src/modules/federation/domain/entities/federation.entity.ts`
- `apps/api/src/modules/federation/application/use-cases/list-public-federations/list-public-federations.use-case.ts`
- `apps/api/src/modules/federation/application/use-cases/get-federation-dashboard/get-federation-dashboard.use-case.ts`
- `apps/api/src/modules/season/domain/entities/season.entity.ts`

### Cruzamentos Downstream, Banco, Regras & Documentação
- Ponte Web → API: `apps/web/lib/federations.api.ts`
- Passo 03 (Finanças — bônus por partida vs W.O.): `apps/web/app/app/federations/new/finances/_components/match-bonuses-section.tsx`
- Passo 06 (Revisão & Manifesto): `apps/web/app/app/federations/new/review/_components/{review-types.ts,review-validation.ts,review-dossier-accordion.tsx,use-review-wizard.ts}`
- Protótipo Central de Jogos (`/matches`): `apps/web/app/app/federations/[federationId]/matches/_components/{matches-engine.ts,use-federation-matches.ts,match-wo-dialog.tsx}`
- Banco e migrações: `packages/database/prisma/schema.prisma`, `packages/database/prisma/migrations/20261213182000_harden_foundation_constraints/migration.sql`
- Documentação, ADRs e Regras: `docs/ai/{plano-micro-auditoria.md,produto-e-dominio.md,catalogo-de-regras.md}`, `docs/adr/{0002,0005,0006}-*.md`, `.agents/rules/tempo-dinheiro-e-unidades.md`

---

## 2. Conformidades & Pontos Fortes Verificados

- **Política unificada de Prazos & W.O. na federação:** a separação conceitual entre calendário por competição (Passo 02C) e política única de tolerância/expiração/W.O. da federação (Passo 04B) é clara e bem resumida visualmente pelos chips de contexto em `DeadlinesWoSection:128-145`.
- **Proteção parcial de `registerMode === "admin"` × `auto_wo`:** o reducer `use-operations-wizard.ts:396-403` reverte automaticamente `auto_wo` → `notify_admin` quando o organizador escolhe `"Só o admin"`, o validador `operations-validation.ts:183-198` bloqueia a combinação como erro crítico (com quick-fix `set_expire_notify_admin`), e a UI desabilita o card `auto_wo` com `lockedHint`.
- **Alerta de antecedência excessiva (`early-warning-exceeds-round`):** `operations-validation.ts:888-905` cruza `earlyWarningHours` contra a menor duração de rodada configurada no Passo 02 (`fixed` / `recurrent`) e destaca o stepper em `quaternary` (`deadlines-wo-section.tsx:314-332`).
- **Regra correta de não-expulsão automática no limite de W.O.:** `woSeasonLimitEnabled` alerta a administração para decisão humana em vez de excluir o clube automaticamente, preservando a integridade da tabela.
- **Unidades explícitas nos nomes dos campos de duração:** `roundDurationDays`, `postRoundGraceHours`, `expireExtendHours`, `earlyWarningHours`, `autoApprovalHours` seguem corretamente `.agents/rules/tempo-dinheiro-e-unidades.md`.
- **Base de testes unitários em `operations-validation.test.ts`:** o Passo 04 já possui suíte de testes puros cobrindo boa parte dos fluxos principais de `validateOperationsConfig`.

---

## 3. Achados Numerados (`A07-01`–`A07-14`)

### CRÍTICA

#### `A07-01` — ZERO validação de `scheduleConfig` no Frontend (`validateCompetitions`) e no Backend (`DeployLeagueDto` / `DeployCupDto` / `ProvisionSeasonCompetitionsUseCase` / `Competition`) — e o próprio preset inicial nasce inválido
- **Severidade:** `CRÍTICA`
- **Camada:** `UI + API + Domínio`
- **Regra(s):** `fonte-unica-de-regras`, `PLT-TIM-01`, `CMP-QLF-02`, `CMP-CAL-01`, Premissa #4
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/competitions/_components/competition-validation.ts:785-895, 1072-1285`
  - `apps/web/app/app/federations/new/competitions/_components/types.ts:313-321, 369-377, 381-405`
  - `apps/web/app/app/federations/new/competitions/_components/tabs/competition-schedule-tab.tsx:136-214, 249-309`
  - `apps/api/src/modules/federation/infrastructure/http/dtos/deploy-federation-request.dto.ts:323-325, 436-438`
  - `apps/api/src/modules/competition/application/use-cases/provision-season-competitions/provision-season-competitions.use-case.ts:185, 259`
  - `apps/api/src/modules/competition/domain/entities/competition.entity.ts:34, 194`
- **Comportamento atual:**
  1. `validateCompetitions` (`competition-validation.ts`) não inspeciona **nenhum** dos 8 campos de `ScheduleSettings` (`startTrigger`, `startDateTime`, `startReferenceCompetitionId`, `startAfterRound`, `roundDateModel`, `roundDurationDays`, `roundOpeningWeekday`, `autoOpenNextRound`). No backend, `DeployLeagueDto:325` e `DeployCupDto:438` aceitam `@IsOptional() @IsObject() scheduleConfig?: JsonObject`, `ProvisionSeasonCompetitionsUseCase` persiste `scheduleConfig ?? {}` sem qualquer validação e `Competition` não valida nada.
  2. **Cenários inválidos aprovados com `"Estrutura Validada"`:**
     - `startTrigger: "date"` com `startDateTime: ""` (inclusive é o **estado inicial padrão** de `createDefaultLeague:313-314` e `INITIAL_LEAGUES` — Série A e Série B já nascem com `"Data Específica"` vazia!) ou data malformada/no passado;
     - `startTrigger: "after_round"` ou `"after_competition"` com `startReferenceCompetitionId: "none"` (oferecido explicitamente como `"Selecionar depois"` em `competition-schedule-tab.tsx:177`), ID inexistente ou auto-referência;
     - `startTrigger: "after_round"` com `startAfterRound` maior que o total de rodadas da competição de referência (ex.: `62` para uma liga de 2 clubes com 2 rodadas — e até o default `startAfterRound: 5` estoura em ligas de 2 ou 4 clubes turno único);
     - **ciclos temporais** em `startTrigger` (`Liga A` após `Copa X` e `Copa X` após `Liga A`, ou ciclo misto com `qualificationRules`, acoplado a `A06-02`);
     - `roundDateModel: "recurrent"` combinando `roundDurationDays` incompatível com `roundOpeningWeekday` (ex.: `roundDurationDays: 3` + `"Segunda-feira"` ou `10` dias + `"Quarta-feira"` — matematicamente contraditório com abertura fixa no dia da semana!);
     - `roundDurationDays` fora de `1..30` ou negativo via API direta (`use-review-wizard.ts:150` valida apenas `min(1)` sem `max(30)`).
- **Comportamento esperado:**
  - Validar integralmente `scheduleConfig` via schema/função pura compartilhada na UI (`validateCompetitions`) e no backend (DTO tipado + `ProvisionSeasonCompetitionsUseCase` + `Competition`): exigir data válida em `startTrigger: "date"`, referência válida não-cíclica em `after_round`/`after_competition`, `startAfterRound` dentro dos limites reais da competição de referência, coerência entre `roundDateModel`/`roundDurationDays`/`roundOpeningWeekday` e default inicial 100% válido (ver Dúvidas #1a e #2a).

---

#### `A07-02` — Bug crítico no Deploy: `scheduleConfig.startReferenceCompetitionId` persiste ID temporário do client (`"league-serie-a"`) sem tradução para UUID + `operationsConfig` inteiro entra opaco sem validação nem tradução de IDs no backend
- **Severidade:** `CRÍTICA`
- **Camada:** `API + Domínio + Banco`
- **Regra(s):** `CMP-SER-01`, `CMP-QLF-02`, `fonte-unica-de-regras`, Invariante 3 (`AGENTS.md`)
- **Arquivos e linhas:**
  - `apps/api/src/modules/competition/application/use-cases/provision-season-competitions/provision-season-competitions.use-case.ts:144-198, 259, 300-318`
  - `apps/api/src/modules/federation/application/use-cases/deploy-federation/deploy-federation.use-case.ts:801, 813-820`
  - `apps/api/src/modules/federation/infrastructure/http/dtos/deploy-federation-request.dto.ts:323-325, 436-438, 478-482`
  - `apps/web/lib/federations.api.ts:363-373, 419-428`
- **Comportamento atual:**
  1. Em `ProvisionSeasonCompetitionsUseCase`, `promotionDestinationId`, `relegationDestinationId` e `qualificationRules[].sourceCompetitionId` são traduzidos via `competitionIdByTempId`, mas **`league.scheduleConfig` (linha 185) e `cup.scheduleConfig` (linha 259) são copiados verbatim no JSONB**. Como consequência imediata, até no deploy padrão da plataforma, `Copa Nacional` grava no PostgreSQL `"startReferenceCompetitionId": "league-serie-a"` (ID temporário morto do browser) em vez do UUID real da competição (e sem `startReferenceSeriesId` para continuidade entre temporadas `T2+`).
  2. Além disso, o payload continua singular (`startReferenceCompetitionId`), incompatível com a decisão `A06 #1` (`startReferenceCompetitionIds: string[]` para `after_competition` multi-origem).
  3. **Brecha idêntica em `operationsConfig`:** `DeployOperationsDto:478-482` aceita `@IsObject() rawConfig!: JsonObject` sem schema, e `DeployFederationUseCase:801` salva `Season.operationsConfig` **antes** de chamar `provisionSeasonCompetitionsUseCase` (`linha 813`). Resultado duplo:
     - **Nenhuma** invariante do Passo 04B (`postRoundGraceHours: 0..72`, `expireAction`, `expireExtendHours: 1..168`, `earlyWarningHours: 1..168`, `woDefaultWinnerGoals: 1..10`, `woFineEnabled/Amount`, `woSeasonLimitEnabled/Count`, nem o bloqueio `registerMode === "admin" && expireAction === "auto_wo"`) é validada no backend — um cliente malicioso ou integração direta consegue publicar `woDefaultWinnerGoals: -5`, `woFineEnabled: true, woFineAmount: 0`, `registerMode: "admin", expireAction: "auto_wo"`;
     - `transferWindows[].openCompetitionId` e `closeCompetitionId` também ficam gravados com `"league-serie-a"` sem tradução para UUID (acoplado a `A10`/`A11`).
- **Comportamento esperado:**
  - Traduzir `scheduleConfig.startReferenceCompetitionId` / `startReferenceCompetitionIds` para os UUIDs reais gerados (além de persistir os `seriesId` correspondentes quando aplicável), rejeitando referências inexistentes ou auto-referências com `DomainError('INVALID_COMPETITION_REFERENCE')`.
  - Tipar e validar integralmente `scheduleConfig` e `operationsConfig` (incluindo todos os campos de Prazos & W.O.) no DTO/domínio do Deploy, garantindo também a tradução dos IDs de competição em `transferWindows` após o provisionamento ou com mapa de UUIDs pré-gerado.

---

#### `A07-03` — Violação de `PLT-TIM-01` e `tempo-dinheiro-e-unidades`: `startDateTime` sem UTC/offset, ausência de fuso horário configurável na `Federation` e `roundOpeningWeekday` persistido como texto localizado em pt-BR
- **Severidade:** `CRÍTICA`
- **Camada:** `UI + API + Domínio + Banco`
- **Regra(s):** `PLT-TIM-01`, `tempo-dinheiro-e-unidades`, `contratos-de-api`, `AGENTS.md` (Idioma)
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/competitions/_components/tabs/competition-schedule-tab.tsx:140-146, 286-306`
  - `apps/web/app/app/federations/new/competitions/_components/types.ts:43-51, 160-168, 319, 375`
  - `apps/web/lib/federations.api.ts:107-116, 364-370, 420-427`
  - `apps/web/app/app/federations/new/market/_components/transfer-windows-section.tsx:145-156`
  - `apps/web/app/app/federations/new/review/_components/review-deploy-success.tsx:59` *(e mais 4 arquivos com `timeZone: "America/Sao_Paulo"` hardcoded)*
  - `packages/database/prisma/schema.prisma:155-185` (`Federation` sem coluna `timezone`)
  - `.agents/rules/tempo-dinheiro-e-unidades.md:9-10`
- **Comportamento atual:**
  1. **`startDateTime` sem fuso / sem UTC:** `<Input type="datetime-local">` gera strings naive como `"2026-12-21T20:00"` (sem `Z` nem offset), persistidas e enviadas exatamente assim em `scheduleConfig.startDateTime` (e igualmente em `transferWindows[].openDateTime/closeDateTime`). Quando interpretadas no backend/workers BullMQ, dependem do fuso do servidor ou do navegador de quem criou, violando `PLT-TIM-01` e `tempo-dinheiro-e-unidades` (*"Armazene e trafegue sempre em UTC (ISO-8601 com Z)"*).
  2. **Sem fuso horário de referência da federação:** o frontend já hardcoda `timeZone: "America/Sao_Paulo"` em 5 lugares (`review-deploy-success.tsx:59`, `active-federation-dashboard-utils.ts:179`, `finance-engine.ts:336`, `onboarding-status-sidebar.tsx:59`, `federation-invites-manager.tsx:100`), mas `Federation` no Prisma/domínio não possui campo `timezone` — inviabilizando federações internacionais/outros fusos do Brasil (Manaus, Fernando de Noronha, Portugal, Argentina) e deixando ambíguo em qual fuso uma rodada recorrente *"abre na Segunda-feira"*.
  3. **`roundOpeningWeekday` salvo em português localizado:** `WEEKDAYS` (`types.ts:160-168`) usa os próprios rótulos em português com acento (`"Segunda-feira"`, `"Terça-feira"`, `"Sábado"`) como **valor** persistido no JSONB e trafegado na API, violando a convenção de identificadores/enums em inglês no contrato e na persistência (ex.: `'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun'` ou inteiro ISO `1..7`), deixando a tradução exclusivamente na camada de exibição.
- **Comportamento esperado:**
  - Introduzir `timezone` IANA explícito na `Federation` (default `"America/Sao_Paulo"`), converter toda entrada `datetime-local` na borda para **ISO-8601 UTC (`Z`)** usando o fuso de referência configurado, validar ISO UTC estrito no backend (`PLT-TIM-01`) e trocar `roundOpeningWeekday` para código canônico estável (`'mon'..'sun'` ou `1..7`) com mapa de rótulos pt-BR apenas na UI.

---

#### `A07-04` — Limbo operacional em `roundDateModel: "manual"`, contradição de `autoOpenNextRound`, sobreposição mal especificada entre `postRoundGraceHours` e `expireExtendHours` e ausência de data prevista de fim / local operacional manual
- **Severidade:** `CRÍTICA`
- **Camada:** `UI + Domínio + Produto`
- **Regra(s):** Premissa #9 (*Ações Manuais — Admin Decide*), `CMP-CAL-01`, `MAT-RPT-01`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/competitions/_components/tabs/competition-schedule-tab.tsx:66-70, 96, 314-354`
  - `apps/web/app/app/federations/new/market/_components/deadlines-wo-section.tsx:69-82, 118-181, 240-269`
  - `apps/web/app/app/federations/new/market/_components/operations-validation.ts:95-110, 888-905, 998-1007`
  - `apps/web/app/app/federations/new/market/_components/operations-context-bar.tsx:55-68`
- **Comportamento atual:**
  1. **Limbo de `roundDateModel: "manual"` no Passo 04:** `operations-validation.ts:95-105` trata apenas `roundDateModel === "none"` em `competitionsWithoutDates` e apenas `"fixed" | "recurrent"` em `shortestRoundDurationHours`. Uma competição configurada como `"manual"` não entra em nenhum dos dois grupos, desliga silenciosamente o aviso `early-warning-exceeds-round` e deixa totalmente indefinido o que acontece quando uma rodada manual está aberta **sem data de fim (`closesAt = null`)** (expira? dispara aviso prévio? ativa `auto_wo`?).
  2. **Contradição de `autoOpenNextRound` com `"manual"` e `"recurrent"`:**
     - `competition-schedule-tab.tsx:96, 314` exibe o toggle *"Abrir Próxima Rodada Automaticamente"* quando `roundDateModel === "manual"`, mas em modo manual o sistema não possui data para abrir a próxima rodada sem intervenção do admin;
     - em `recurrent` (com dia fixo da semana), a descrição *"Ao encerrar todas as partidas ou o prazo da rodada atual, o sistema libera a próxima"* não define se encerrar todos os jogos antes do prazo **antecipa o fechamento** das próximas rodadas (quebrando o dia fixo semanal) ou apenas **libera antecipadamente o registro** preservando o fechamento da grade original.
  3. **Ambiguidade/duplicidade entre `postRoundGraceHours` (`0..72h`) e `expireExtendHours` (`1..168h`):**
     - Ambos prolongam o prazo após o encerramento da rodada (`closesAt`), podendo somar até `72h + 168h = 240h` (10 dias!) sem especificação da linha do tempo oficial: (a) `earlyWarningHours` conta antes de `closesAt` ou de `closesAt + postRoundGraceHours`?; (b) `expireExtendHours` inicia em `closesAt` ou em `graceEndsAt`?; (c) `autoOpenNextRound` abre em `closesAt`, `graceEndsAt` ou pós-prorrogação?; (d) como o PES 6 roda fora da plataforma, *"apenas para finalizar o registro"* em `postRoundGraceHours` é indistinguível de estender o prazo para jogar.
  4. **Sem data prevista de fim e sem local operacional mapeado:** o Passo 02C nunca exibe a duração estimada da competição (ex.: `38 rodadas × 7 dias = 266 dias`) nem a data prevista de encerramento quando há data de início, e não existe tela/local operacional definido (Premissa #9) para o admin executar as 4 ações manuais de calendário: iniciar competição (`startTrigger: "manual"`), definir/editar datas de rodadas (`roundDateModel: "manual"`), liberar próxima rodada (`autoOpenNextRound: false`) e decidir/prorrogar pendências (`expireAction: "notify_admin"`).
- **Comportamento esperado:**
  - Especificar formalmente a máquina de estados e linha do tempo de cada rodada (`opensAt`, `closesAt`, `graceEndsAt`, `extendedUntil`, `earlyWarningAt`, comportamento de `closesAt = null` em `manual`), alinhar `autoOpenNextRound` por modelo de data, exibir duração/término estimado informativo no Passo 02C e mapear o local operacional oficial do admin para gestão de rodadas (ver Dúvidas #2, #3 e #4f).

---

### ALTA

#### `A07-05` — `scheduleCadence: 'Semanal'` hardcoded no Deploy + `scheduleConfig` e quase todo o Passo 04B omitidos do `manifestFingerprint`, do Dossiê do Passo 06, de `CompetitionSummaryDto` e do Dashboard
- **Severidade:** `ALTA`
- **Camada:** `UI + API + Domínio`
- **Regra(s):** `fonte-unica-de-regras`, `contratos-de-api`
- **Arquivos e linhas:**
  - `apps/api/src/modules/federation/application/use-cases/deploy-federation/deploy-federation.use-case.ts:723`
  - `apps/api/src/modules/federation/application/use-cases/list-public-federations/list-public-federations.use-case.ts:115`
  - `apps/api/src/modules/federation/application/use-cases/get-federation-dashboard/get-federation-dashboard.use-case.ts:212-231, 347`
  - `apps/api/src/modules/competition/application/dtos/competition-summary.dto.ts:9-44`
  - `apps/web/app/app/federations/new/review/_components/review-types.ts:563-615`
  - `apps/web/app/app/federations/new/review/_components/review-dossier-accordion.tsx:332-406, 513-579`
- **Comportamento atual:**
  1. `DeployFederationUseCase:723` grava `scheduleCadence: 'Semanal'` fixo para toda federação criada, mesmo quando a liga principal usa `roundDurationDays: 3` (`A cada 3 dias`), `roundDateModel: "manual"` (`Manual por rodada`) ou `roundDateModel: "none"` (`Sem datas fixas`) — propagando informação falsa para o Catálogo Público (`ListPublicFederationsUseCase:115`) e o Dashboard (`GetFederationDashboardUseCase:347`).
  2. `buildDeployManifest` (`review-types.ts:563-615`) exclui **100%** de `scheduleConfig` das ligas e copas e exclui `postRoundGraceHours`, `expireExtendHours`, `earlyWarningEnabled/Hours`, `woDefaultWinnerGoals`, `woFineEnabled/Amount` e `woSeasonLimitEnabled/Count` de `operations`. Assim, editar calendário ou regras de W.O. **não altera o `manifestFingerprint`**.
  3. `ReviewDossierAccordion` (`review-dossier-accordion.tsx:332-406, 513-579`) não exibe nenhum resumo de calendário no Passo 02 e exibe apenas `expireAction` no Passo 04 (omitindo tolerância, aviso prévio, placar de W.O., multa e limite de W.O.).
  4. `CompetitionSummaryDto` (`competition-summary.dto.ts:9-44`) e `GetFederationDashboardUseCase` não retornam `scheduleConfig`, impossibilitando que as páginas internas (`/standings`, `/matches`, `/app`) exibam o calendário real da competição.
- **Comportamento esperado:**
  - Derivar `scheduleCadence` deterministicamente da liga principal (`divisionLevel === 1`) no Deploy (ex.: `recurrent`/`fixed` `7d` → `"Semanal (7d)"`, `Nd` → `"A cada Nd/rodada"`, `manual` → `"Manual por rodada"`, `none` → `"Ritmo livre (sem datas)"`).
  - Incluir `scheduleConfig` e todos os campos de Prazos & W.O. no `FederationDeployManifest` (`manifestFingerprint`), no `ReviewDossierAccordion` e em `CompetitionSummaryDto`.

---

#### `A07-06` — Campos obsoletos de `ScheduleSettings` e de Prazos/W.O. não são limpos nem discriminados ao trocar de modo (UI, Ponte API e Backend)
- **Severidade:** `ALTA`
- **Camada:** `UI + API + Domínio`
- **Regra(s):** `typescript-e-modelagem` (unions discriminadas), `fonte-unica-de-regras`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/competitions/_components/tabs/competition-schedule-tab.tsx:120, 232`
  - `apps/web/app/app/federations/new/competitions/_components/types.ts:43-51, 313-321, 369-377`
  - `apps/web/lib/federations.api.ts:107-121, 363-373, 419-428`
  - `apps/web/app/app/federations/new/market/_components/deadlines-wo-section.tsx:215, 297, 388, 439`
- **Comportamento atual:**
  1. Ao trocar `startTrigger` (`competition-schedule-tab.tsx:120`) ou `roundDateModel` (`linha 232`), apenas o campo discriminador é atualizado; todos os campos dos modos anteriores permanecem preenchidos no estado e são enviados integralmente no payload de deploy (`federations.api.ts:363-373, 419-428`):
     - `startTrigger: "manual"` persiste `startDateTime`, `startReferenceCompetitionId: "league-serie-a"` e `startAfterRound: 4`;
     - `roundDateModel: "none"` persiste `roundDurationDays: 7`, `roundOpeningWeekday: "Segunda-feira"` e até `autoOpenNextRound: true` (mesmo com o toggle oculto na UI!).
  2. `federations.api.ts:119, 371` ainda envia `calendarMode` dentro de `scheduleConfig` (campo cujo modo `"manual"` foi removido em `A05` / Premissa #13 e que não pertence a `ScheduleSettings`).
  3. No Passo 04B, desativar `woFineEnabled`, `woSeasonLimitEnabled`, `earlyWarningEnabled` ou trocar `expireAction` de `extend_once` para `notify_admin` mantém os valores residuais (`woFineAmount: 1_000_000`, `woSeasonLimitCount: 3`, `earlyWarningHours: 12`, `expireExtendHours: 24`) salvos sem normalização no JSONB de `Season.operationsConfig`.
- **Comportamento esperado:**
  - Modelar o contrato persistido/trafegado de `scheduleConfig` (e normalizar na borda do Deploy + na função de envio) como estrutura discriminada limpa (ou zerando/omitindo explicitamente os campos inativos de cada variante — inclusive forçando `autoOpenNextRound: false` quando `roundDateModel` for `"none"` ou `"manual"` e removendo `calendarMode` legado).

---

#### `A07-07` — `startTrigger: "after_round"` desacoplado do total real de rodadas e da natureza da competição de referência (permite apontar para Copas `knockout` sem rodadas e aceita `startAfterRound` estourado)
- **Severidade:** `ALTA`
- **Camada:** `UI + API + Domínio`
- **Regra(s):** `CMP-FMT-01`, `CMP-QLF-02`, `fonte-unica-de-regras`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/competitions/_components/tabs/competition-schedule-tab.tsx:167-212`
  - `apps/web/app/app/federations/new/competitions/_components/competitions-wizard.tsx:121, 211`
  - `apps/web/app/app/federations/new/competitions/_components/types.ts:316, 372`
  - `apps/web/app/app/federations/new/competitions/_components/competition-validation.ts:138-146`
- **Comportamento atual:**
  1. Em `startTrigger: "after_round"`, `otherCompetitions` lista **todas** as competições, inclusive copas `knockout` direto (ex.: Supercopa de 2 clubes!), sem distinguir competições com rodadas de pontos corridos/grupos daquelas que só têm chaves eliminatórias.
  2. `NumberStepper` usa `max={62}` estático (`competition-schedule-tab.tsx:207`) em vez do total real de rodadas da competição selecionada. Uma liga de 4 clubes em turno único tem apenas `3` rodadas, mas o organizador pode deixar `startAfterRound = 5` (inclusive é o valor default de `createDefaultLeague:316`!) ou `62` sem qualquer bloqueio ou alerta.
  3. Se o organizador alterar `clubsCount` ou `format` (`round_trip` → `single`) da liga de referência depois de configurar `after_round`, nenhuma revalidação acusa que `startAfterRound` ficou maior ou igual ao total de rodadas da liga.
  4. Além disso, falta clareza na UI e no domínio sobre o marco exato de disparo (*após o encerramento da Rodada X* da Stage 1 da referência) e sobre a redundância quando `startAfterRound === totalRounds` (equivalente a `after_competition`).
- **Comportamento esperado:**
  - Filtrar referências válidas para `after_round`, calcular o limite máximo dinamicamente (`totalRounds - 1`, ou `totalRounds` com aviso/sugestão para `after_competition`), e validar no `validateCompetitions` e no backend (`ProvisionSeasonCompetitionsUseCase`) que `1 <= startAfterRound <= maxAllowedRound`.

---

#### `A07-08` — Lacunas e inconsistências de regras de W.O. entre Passo 04B, Passo 03 (Bônus por Partida) e `/matches` (`registerMode: admin` × `mark_not_played`, `points_knockout` omitido, bônus de vitória/derrota em W.O., multa vs saldo negativo e `approvalMode` em W.O. unilateral)
- **Severidade:** `ALTA`
- **Camada:** `UI + Domínio + Docs`
- **Regra(s):** `MAT-RPT-01`, `FIN-LED-01..06`, `CMP-FMT-01`, `FED-MEM-09`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/market/_components/deadlines-wo-section.tsx:120-124, 198-238, 271-291, 353-360, 381-467`
  - `apps/web/app/app/federations/new/market/_components/operations-validation.ts:183-198, 1009-1019`
  - `apps/web/app/app/federations/new/finances/_components/match-bonuses-section.tsx:86-277`
  - `apps/web/app/app/federations/[federationId]/matches/_components/matches-engine.ts:520-541, 2300-2410`
  - `apps/web/app/app/federations/[federationId]/matches/_components/match-wo-dialog.tsx:50-85`
- **Comportamento atual:**
  1. **`registerMode === "admin"` × `expireAction === "mark_not_played"` liberado:** o sistema bloqueia corretamente `registerMode === "admin" && expireAction === "auto_wo"` para não punir clubes por atraso administrativo, mas **permite `mark_not_played`** — que também dá `0` pontos a ambos os clubes quando o admin atrasa o lançamento! Além disso, o texto introdutório de `DeadlinesWoSection:120-124` segue dizendo *"o técnico pode solicitar W.O. unilateral"* mesmo no modo `"Só o admin"`.
  2. **Ligas `points_knockout` esquecidas na exceção de mata-mata:** `operations-validation.ts:1009-1019` verifica `hasAnyCup` em vez de `hasAnyKnockoutCompetition`, omitindo a regra *"admin decide quem avança"* quando a federação não tem copas mas tem liga `points_knockout` (Stage 2 `KNOCKOUT` — Mata-Mata Final).
  3. **Regra incompleta de Bônus/Penalidades do Passo 03 em W.O.:** `deadlines-wo-section.tsx:357-359` informa que W.O. não paga bônus de gol nem clean sheet, mas não define se **`winBonus` (bônus por vitória)** e **`lossPenalty` (penalidade por derrota)** incidem em W.O. unilateral (e se `lossPenalty` somaria em duplicidade com `woFineAmount`), enquanto `match-bonuses-section.tsx` no Passo 03 nem menciona exceções de W.O.
  4. **Multa por W.O. × `negativeBalanceMode: "block"`:** não está especificado nem validado se `woFineAmount` debita compulsoriamente mesmo deixando o saldo negativo sob `negativeBalanceMode: "block"` (como a folha salarial), nem há teto seguro de entrada no DTO.
  5. **W.O. unilateral × `approvalMode`:** no protótipo `matches-engine.ts:2400`, a solicitação de W.O. unilateral por técnico sempre usa `policy.autoApprovalHours`, ignorando `approvalMode: "manual"` e deixando sem especificação o que ocorreria sob `approvalMode: "auto_immediate"` (risco grave de um técnico aplicar W.O. instantâneo no rival sem contestação!).
  6. **Desconexão no protótipo `/matches` (acoplamento `A18`):** `buildFederationMatchPolicy` (`matches-engine.ts:520-541`) ignora `operationsConfig`, hardcoda `woFineEnabled: true` (contradizendo o default `false` do Wizard), omite 7 dos 10 campos da Seção 2, libera W.O. duplo em mata-mata de copa (`match-wo-dialog.tsx:80-84`) e libera `commissioner` para aplicar W.O. oficial direto (`actor.role !== "member"`).
- **Comportamento esperado:**
  - Bloquear também `registerMode === "admin" && expireAction === "mark_not_played"` (e adaptar a copy de `DeadlinesWoSection`), trocar `hasAnyCup` por `hasAnyKnockoutCompetition` na regra de mata-mata, fechar as regras de bônus/multa/saldo negativo/aprovação de W.O. unilateral e papel do `commissioner` (ver Dúvida #4) e conectar `/matches` à política real da temporada na Fase 5.

---

#### `A07-09` — Controles de prazo/expiração permanecem ativos sem efeito quando TODAS as competições usam `roundDateModel: "none"`, além de perda de contexto de calendário em `OperationsContextBar` e `useOperationsWizard`
- **Severidade:** `ALTA`
- **Camada:** `UI`
- **Regra(s):** `estados-de-interface`, `fonte-unica-de-regras`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/market/_components/deadlines-wo-section.tsx:148-334`
  - `apps/web/app/app/federations/new/market/_components/operations-validation.ts:95-110, 998-1007`
  - `apps/web/app/app/federations/new/market/_components/operations-context-bar.tsx:55-68`
  - `apps/web/app/app/federations/new/market/_components/use-operations-wizard.ts:30-70, 204-243, 648-689`
  - `apps/web/app/app/federations/new/review/_components/review-types.ts:388-425`
- **Comportamento atual:**
  1. Se **todas** as competições do Passo 02 estiverem em `roundDateModel: "none"` (sem datas), `DeadlinesWoSection` continua exibindo como ativos e configuráveis `postRoundGraceHours`, `expireAction` (`notify_admin | auto_wo | extend_once | mark_not_played`), `expireExtendHours` e `earlyWarningEnabled/Hours` — gerando falsa expectativa de que haverá expiração automática (o único aviso aparece discretamente como `info` no final da sidebar lateral!). Apenas o bloco de W.O. manual (`woDefaultWinnerGoals`, `woFineEnabled`, `woSeasonLimitEnabled`) continua aplicável.
  2. `OperationsContextBar:66` agrupa `"manual"` e `"none"` sob o mesmo texto `"Calendário manual / sem datas"`, escondendo a diferença crucial entre competições com datas manuais (que podem ter prazo e expirar) vs. sem datas (que nunca expiram).
  3. Tanto `use-operations-wizard.ts` quanto `buildOperationsContexts` (`review-types.ts:388-425`) descartam `startTrigger`, `startDateTime`, `startReferenceCompetitionId`, `startAfterRound`, `roundOpeningWeekday` e `autoOpenNextRound` ao hidratar o Passo 02 (e deixam `roundsCount: null` em copas), impedindo alertas cruzados entre janelas de transferências por data e o início/duração real das competições (acoplado a `A10`).
- **Comportamento esperado:**
  - Exibir aviso contextual inline na `DeadlinesWoSection` (e recolher/desabilitar com explicação clara os controles de expiração automática e aviso prévio) quando 100% das competições forem `"none"`, distinguir claramente `"manual"` de `"none"` na `OperationsContextBar` e no resumo de validação, e carregar o contexto completo de calendário do Passo 02 no Passo 04.

---

### MÉDIA

#### `A07-10` — Feedback visual ausente para Calendário no Passo 02C (accordions, sidebar, `RemoveCompetitionDialog` e rótulo de fuso) e resumo incompleto da Seção 2 na Sidebar do Passo 04
- **Severidade:** `MÉDIA`
- **Camada:** `UI`
- **Regra(s):** `estados-de-interface`, `frontend`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/competitions/_components/league-accordion-item.tsx:48-52, 113-173`
  - `apps/web/app/app/federations/new/competitions/_components/cup-accordion-item.tsx:50-54, 80-108`
  - `apps/web/app/app/federations/new/competitions/_components/competitions-summary-sidebar.tsx:148-307`
  - `apps/web/app/app/federations/new/competitions/_components/tabs/competition-schedule-tab.tsx:136-150`
  - `apps/web/app/app/federations/new/competitions/_components/use-competitions-wizard.ts:218-231, 355-373`
  - `apps/web/app/app/federations/new/market/_components/operations-summary-sidebar.tsx:282-290`
- **Comportamento atual:**
  1. Nem os accordions de Liga/Copa nem a `CompetitionsSummarySidebar` mostram resumo de calendário (gatilho/ciclo) nem badge de erro na aba `"Calendário"` quando há pendência em `scheduleConfig`.
  2. `REMOVE_LEAGUE` (`use-competitions-wizard.ts:218-231`) e `REMOVE_CUP` (`linhas 355-373`) resetam silenciosamente `startReferenceCompetitionId` para `"none"` em competições dependentes, sem listar essas competições afetadas no `RemoveCompetitionDialog` (mesmo padrão identificado para `qualificationRules` em `A06-13`).
  3. O input `datetime-local` (`competition-schedule-tab.tsx:143`) não exibe o fuso horário da federação ao lado do campo nem aplica `min` orientativo.
  4. `OperationsSummarySidebar:282-290` condensa toda a Seção 2 em uma única linha (`Ao expirar / W.O.`), omitindo `postRoundGraceHours`, `earlyWarningEnabled/Hours`, `woFineEnabled/Amount` e `woSeasonLimitEnabled/Count`.
- **Comportamento esperado:**
  - Exibir resumo compacto de calendário + indicador de pendência na aba `"Calendário"`, avisar sobre dependentes de `startTrigger` no `RemoveCompetitionDialog`, exibir explicitamente o fuso horário de referência junto a campos de data/hora e detalhar tolerância/multa/limite de W.O. na `OperationsSummarySidebar`.

---

#### `A07-11` — Ausência de regras formais no Catálogo (`docs/ai/catalogo-de-regras.md`), em `produto-e-dominio.md` e de modelagem/constraints SQL para Calendário, Ciclos de Rodadas, Fuso Horário e Política de W.O.
- **Severidade:** `MÉDIA`
- **Camada:** `Docs + Banco`
- **Regra(s):** `rastreabilidade-de-regras`, `migracoes-e-schema`, `PLT-TIM-01`
- **Arquivos e linhas:**
  - `docs/ai/catalogo-de-regras.md:88-100, 128-133`
  - `docs/ai/produto-e-dominio.md:100-175`
  - `packages/database/prisma/schema.prisma:155-185, 448, 512`
  - `packages/database/prisma/migrations/20261213182000_harden_foundation_constraints/migration.sql`
- **Comportamento atual:**
  1. Não há IDs de regra registrados em `docs/ai/catalogo-de-regras.md` nem especificação em `docs/ai/produto-e-dominio.md` para:
     - calendário/início/ciclos de rodadas (`CMP-CAL-02`: `startTrigger`, `roundDateModel`, fuso da federação, `autoOpenNextRound`, tradução UUID/série e validação DAG);
     - prazos, expiração e política de W.O. (`MAT-PRZ-01` / `MAT-WO-01`: linha do tempo `opensAt`/`closesAt`/`graceEndsAt`/`extend_once`, placar padrão `N×0` sem gols individuais/clean sheet, exceção em mata-mata de copas e `points_knockout`, bloqueio `registerMode: admin` × `auto_wo`/`mark_not_played`, multa no ledger e alerta sem expulsão automática no limite de W.O.).
  2. No PostgreSQL, `federations` não possui coluna `timezone`, `competitions.scheduleConfig` e `seasons.operationsConfig` não têm `CHECK (jsonb_typeof(...) = 'object')`, e não há especificação de tabela de ciclos/rodadas persistidas com datas UTC (`competition_rounds` / `stage_rounds` com `@db.Timestamptz(3)`) para sustentar jobs BullMQ de aviso prévio, expiração, prorrogação única e abertura automática na Fase 5.
- **Comportamento esperado:**
  - Após a validação das dúvidas abaixo, registrar os IDs formais (`CMP-CAL-02`, `MAT-PRZ-01`, `MAT-WO-01`) no catálogo e em `produto-e-dominio.md`, planejar coluna `timezone` + `CHECK`s de JSONB em migração aditiva e documentar a entidade de rodada/ciclo para a Fase 5.

---

#### `A07-12` — `useOperationsWizard` sem auto-save em `sessionStorage` + schemas Zod duplicados e sem validação de limites entre Passos 02, 04 e 06
- **Severidade:** `MÉDIA`
- **Camada:** `UI`
- **Regra(s):** `fonte-unica-de-regras` (acoplado à decisão de auto-save de `A04 #6` / `A05-05`)
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/market/_components/use-operations-wizard.ts:30-125, 775-816, 868-902`
  - `apps/web/app/app/federations/new/review/_components/use-review-wizard.ts:144-153, 381-405`
- **Comportamento atual:**
  1. `useOperationsWizard` só grava no `sessionStorage` ao clicar em *"Avançar para Sorteio"* (`saveDraft:868`), mantendo apenas um hack isolado para persistir `loansEnabled` em `updateConfig:778-815`. Navegar livremente pelo stepper superior após editar Prazos & W.O. **descarta todas as edições silenciosamente**.
  2. `persistedOperationsSchema` (`use-operations-wizard.ts:113-122`) e `step4StorageSchema` (`use-review-wizard.ts:394-404`) são duplicados e não impõem os limites reais (`postRoundGraceHours: 0..72`, `expireExtendHours: 1..168`, `earlyWarningHours: 1..168`, `woDefaultWinnerGoals: 1..10`, `woFineAmount >= 0`, `woSeasonLimitCount: 1..20`).
  3. `scheduleSettingsSchema` em `use-review-wizard.ts:144-153` aceita `startAfterRound` negativo, `roundDurationDays` infinito e `roundOpeningWeekday` livre.
- **Comportamento esperado:**
  - Unificar os schemas Zod de Passo 02 e Passo 04 com limites exatos em módulo compartilhado e habilitar auto-save no `useOperationsWizard` (removendo o hack pontual de `loansEnabled`), em alinhamento com `A04 #6`.

---

#### `A07-13` — Cobertura de testes zerada para Calendário (Frontend e Backend) e lacunas nos testes de Prazos & W.O.
- **Severidade:** `MÉDIA`
- **Camada:** `UI + API + Domínio`
- **Regra(s):** `testing-mandatory`, `padroes-de-teste`, `rastreabilidade-de-regras`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/competitions/**` (`0` testes para `scheduleConfig`)
  - `apps/web/app/app/federations/new/market/_components/operations-validation.test.ts:1-465`
  - `apps/api/src/modules/competition/application/use-cases/provision-season-competitions/provision-season-competitions.use-case.spec.ts:1-171`
  - `apps/api/src/modules/federation/application/use-cases/deploy-federation/deploy-federation.use-case.spec.ts:294-352`
  - `apps/api/src/modules/federation/infrastructure/http/dtos/deploy-federation-request.dto.spec.ts:71-118`
- **Comportamento atual:**
  1. Zero testes em todo o monorepo cobrindo validação de `scheduleConfig`, tradução de `startReferenceCompetitionId(s)` para UUIDs reais, conversão/validação UTC, ciclos em `startTrigger`, `startAfterRound` fora da faixa ou derivação de `scheduleCadence`.
  2. Em `operations-validation.test.ts`, faltam testes de limites exatos (`min-1`/`min`/`max`/`max+1`) para `postRoundGraceHours` (`-1/0/72/73`), `expireExtendHours` (`0/1/168/169`), `earlyWarningHours` (`0/1/168/169`), `woDefaultWinnerGoals` (`0/1/10/11`), `woSeasonLimitCount` (`0/1/20/21`), valores não-inteiros, cenários com `roundDateModel: "manual"`, `registerMode: "admin"` × `mark_not_played` e testes do `operationsWizardReducer`.
  3. `deploy-federation-request.dto.spec.ts:116` inclusive usa um fixture inválido (`scheduleConfig: { startTrigger: 'after_round', startAfterRound: 4 }` sem referência) como caso de sucesso, cristalizando a ausência de validação no DTO.
  4. Nenhum teste da área cita IDs de regra do catálogo (`PLT-TIM-01`, `CMP-CAL-*`, `MAT-*`).
- **Comportamento esperado:**
  - Adicionar testes unitários e de integração cobrindo toda a matriz de validação de `scheduleConfig`, tradução de referências, `scheduleCadence`, casos de borda completos de Prazos & W.O. no Frontend e Backend, referenciando os IDs oficiais de regra nos títulos.

---

### BAIXA

#### `A07-14` — Acessibilidade, micro-bugs de foco, pluralização e estado degenerado com 1 competição única em `CompetitionScheduleTab` e `DeadlinesWoSection`
- **Severidade:** `BAIXA`
- **Camada:** `UI`
- **Regra(s):** `estados-de-interface`, `frontend`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/competitions/_components/tabs/competition-schedule-tab.tsx:107-190, 260-273`
  - `apps/web/app/app/federations/new/market/_components/deadlines-wo-section.tsx:217-237, 345-467`
  - `apps/web/app/app/federations/new/market/_components/operations-validation.ts:218-361`
- **Comportamento atual:**
  1. **1 competição única na federação (`otherCompetitions.length === 0`):** os cards `"Após Rodada X"` e `"Após Encerramento"` permanecem habilitados em `CompetitionScheduleTab:107-125`; ao clicar, o `<Select>` exibe apenas `"Selecionar depois"`.
  2. **Pluralização incorreta:** `competition-schedule-tab.tsx:269` fixa `suffix="dias"`, exibindo `"1 dias"` quando `roundDurationDays === 1`.
  3. **Foco incorreto nos saltos da sidebar (`scrollToOperationSection`):** em `DeadlinesWoSection:345`, `id="step4-wo-fine"` envolve placar padrão + multa + limite de W.O. Logo, clicar em `"Corrigir multa"` (`wo-fine-zero`) ou `"Ir para Prazos e W.O."` (`wo-season-limit-invalid`) move o foco para `step4-wo-default-goals` em vez do campo da multa ou do limite; e os 3 erros de horas (`post-round-grace-invalid`, `extend-hours-invalid`, `early-warning-invalid`) saltam todos para o topo do card.
  4. **Feedback de auto-ajuste distante:** ao selecionar `"Só o admin"`, `autoExpireAdjustedNote` aparece apenas na Seção 1 (`MatchRegistrationSection:194-216`), fora da vista de quem rola para a Seção 2.
- **Comportamento esperado:**
  - Desabilitar `"Após Rodada X"` e `"Após Encerramento"` com `lockedHint` quando `otherCompetitions.length === 0`, corrigir singular/plural (`roundDurationDays === 1 ? "dia" : "dias"`), dar `id`s dedicados aos sub-blocos focáveis de `DeadlinesWoSection` e manter nota contextual coerente quando `registerMode === "admin"`.

---

## 4. Acoplamentos com Outras Seções

- **`A07 ↔ A05` (Passo 02A — Ligas):** `calendarMode` legado ainda é enviado dentro de `scheduleConfig` por `federations.api.ts:371` (`A07-06`, já decidido para remoção na `A05` / Premissa #13); alterar `clubsCount` ou `format` de uma liga impacta o limite máximo de `startAfterRound` nas competições que a referenciam (`A07-07`); `points_knockout` possui Stage 2 `KNOCKOUT` e precisa entrar na exceção de W.O. em mata-mata (`A07-08`).
- **`A07 ↔ A06` (Passo 02B — Copas & DAG):** o validador DAG de `A06-02` e o `startReferenceCompetitionIds: string[]` multi-origem de `A06-01` pertencem diretamente à aba `CompetitionScheduleTab` e à tradução de UUIDs em `ProvisionSeasonCompetitionsUseCase` (`A07-01`, `A07-02`); remover uma liga/copa deve alertar também dependentes de `startTrigger` (`A07-10`).
- **`A07 ↔ A08` (Passo 03 — Finanças):** `MatchBonusesSection` não documenta nem cruza exceções de W.O. (`winBonus`, `lossPenalty` vs `woFineAmount`) e falta definir interação de `woFineAmount` com `negativeBalanceMode: "block"` (`A07-08`).
- **`A07 ↔ A09` (Passo 04A — Registro & Aprovação):** `registerMode: "admin"` também precisa bloquear `expireAction: "mark_not_played"` e desabilitar/esconder menção a W.O. unilateral por técnicos; `approvalMode: "auto_immediate"` precisa de trava de segurança para não homologar W.O. unilateral instantaneamente (`A07-08`).
- **`A07 ↔ A10` (Passo 04E — Janelas de Transferência):** `transferWindows[].openCompetitionId/closeCompetitionId` sofrem do mesmo bug de ID temporário sem tradução no Deploy (`A07-02`), usam `datetime-local` sem UTC (`A07-03`), e dependem de `OperationCompetitionContext` carregar o calendário completo do Passo 02 para cruzar datas/rodadas de janelas com o calendário real (`A07-09`).
- **`A07 ↔ A11` (Passo 06 — Revisão & Deploy):** `buildDeployManifest`, `ReviewDossierAccordion`, `DeployLeagueDto`/`DeployCupDto`/`DeployOperationsDto`, `DeployFederationUseCase` (`scheduleCadence: 'Semanal'` hardcoded, `operationsConfig` opaco salvo antes de provisionar competições) e `use-review-wizard.ts` (`scheduleSettingsSchema`) concentram as principais brechas de ponta a ponta (`A07-01`, `A07-02`, `A07-05`, `A07-06`, `A07-12`).
- **`A07 ↔ A02` (Dashboard & Catálogo Público):** `ListPublicFederationsUseCase` e `GetFederationDashboardUseCase` exibem `scheduleCadence: 'Semanal'` hardcoded e omitem `scheduleConfig` das competições (`A07-05`).
- **`A07 ↔ A18` (Protótipo Central de Jogos `/matches`):** `matches-engine.ts` e `match-wo-dialog.tsx` ignoram `operationsConfig` (hardcodam `woFineEnabled: true`, omitem 7 de 10 campos da Seção 2), permitem W.O. duplo em mata-mata, liberam `commissioner` para aplicar W.O. oficial direto (`A07-08`), e `/matches` é o candidato natural a abrigar o painel operacional de ações manuais de calendário/rodadas (`A07-04`).

---

## 5. Dúvidas de Produto / Arquitetura Específicas da `A07`

> Nenhuma das perguntas abaixo repete as 14 premissas já fechadas na Seção 3 de `docs/ai/plano-micro-auditoria.md` nem as decisões já validadas em `A01`–`A06`.

1. **Gatilho de Início (`startTrigger`), Default Inicial, Fuso Horário & `after_round` (`A07-01`, `A07-03`, `A07-07`):**
   - **(a) Default inicial das Ligas:** hoje `INITIAL_LEAGUES` nasce com `startTrigger: "date"` e `startDateTime: ""` (inválido). Para manter o Wizard 100% válido em 1 clique (`A06 #5`), confirmamos alterar o default das ligas para **`"manual"`** (admin ativa o início quando concluir onboarding/draft) e tornar **`startDateTime` obrigatório (erro bloqueante)** quando o organizador escolher `"date"` (exigindo data futura ou permitindo também data/hora no dia atual)?
   - **(b) Fuso horário da federação (`PLT-TIM-01` / item `[CONFIRMAR]` em `tempo-dinheiro-e-unidades.md`):** confirmamos adicionar o campo **`timezone`** (IANA, default `"America/Sao_Paulo"`) na `Federation` (configurável no Wizard), trafegando e salvando toda data/hora em **UTC ISO-8601 (`Z`)** e usando esse `timezone` como referência oficial de calendário (abertura semanal de rodadas e janelas)?
   - **(c) Escopo e limite de `startTrigger: "after_round"`:** confirmamos restringir `"Após Rodada X"` a competições de referência que possuam fase por rodadas (Ligas, ou `groups_knockout`/`league_knockout` de Copas — bloqueando copas `knockout` direto), com faixa `1 <= startAfterRound < totalRounds` (pois `=== totalRounds` equivale a `"Após Encerramento"`) e disparo imediatamente **após o encerramento da Rodada X**?

2. **Modelos de Datas (`fixed` × `recurrent` × `manual` × `none`), `autoOpenNextRound` e Data Prevista de Fim (`A07-01`, `A07-04`):**
   - **(a) Resolução da contradição `recurrent` (`roundDurationDays` × `roundOpeningWeekday`):** como prefere estruturar `fixed` e `recurrent`?
     - **(1) [Recomendado]** **`fixed`** = ciclos corridos de `roundDurationDays` (`1..30` dias) a partir do início da competição (sem dia fixo da semana); **`recurrent`** = calendário semanal ancorado em dia da semana (`roundOpeningWeekday` em enum canônico `'mon'..'sun'`), com ciclos de `7` dias (ou múltiplos de 7 / escolha de 1 ou mais dias fixos por semana — ex.: Seg e Qui) no `timezone` da federação; ou
     - **(2)** Unificar `fixed` e `recurrent` em um único modo *"Automático por Duração"* (`roundDurationDays: 1..30`), exibindo o seletor `roundOpeningWeekday` apenas quando `roundDurationDays % 7 === 0`?
   - **(b) Semântica de `autoOpenNextRound`:**
     - Em `roundDateModel: "manual"`: confirmamos **ocultar e travar `autoOpenNextRound = false`** (já que cada rodada manual tem datas definidas pelo admin)?
     - Em `fixed` / `recurrent`: quando `autoOpenNextRound = true` e **todos os jogos** da rodada terminam **antes** do prazo, a próxima rodada **antecipa todo o cronograma** (encurtando a temporada) ou **libera os jogos antecipadamente mantendo a data de fechamento original da rodada seguinte** (preservando o ritmo semanal)?
   - **(c) Data prevista de fim:** confirmamos exibir no Passo 02C (e no Dossiê do Passo 06) a **duração total estimada** e, quando `startTrigger === "date"`, a **data prevista de encerramento** em caráter informativo (sem jamais bloquear prorrogações manuais durante a temporada)?

3. **Tolerância (`postRoundGraceHours`), Prorrogação (`expireExtendHours`) e Rodada Manual Sem Data de Fim (`A07-04`):**
   - **(a) Linha do tempo `postRoundGraceHours` × `expireExtendHours`:** prefere:
     - **(1) [Recomendado]** Manter ambos com linha do tempo estritamente definida: `opensAt → closesAt` (prazo oficial; `earlyWarningHours` dispara antes de `closesAt`) → `+ postRoundGraceHours` = `graceEndsAt` (janela extra de envio; expiração só avalia em `graceEndsAt`) → se `expireAction === "extend_once"`, prorroga `+ expireExtendHours` uma única vez a partir de `graceEndsAt` (e `autoOpenNextRound` só libera por prazo após o encerramento efetivo da rodada); ou
     - **(2)** Simplificar removendo `postRoundGraceHours`, deixando o prazo oficial da rodada + `expireAction: "extend_once"` como único mecanismo de tolerância?
   - **(b) Rodada manual (`roundDateModel: "manual"`) sem data de fim (`closesAt = null`):** confirmamos que, se o admin abrir uma rodada manual sem preencher data de encerramento, ela opera temporariamente sem expiração automática nem aviso prévio (como `"Sem Datas"`), passando a herdar automaticamente `postRoundGraceHours`, `earlyWarningHours` e `expireAction` assim que o admin definir uma data de fim?

4. **Política de W.O., Bônus do Passo 03, Saldo Negativo, Papéis & Local Operacional Manual (`A07-08`, Premissa #9):**
   - **(a) `registerMode === "admin"` × `expireAction === "mark_not_played"`:** confirmamos **bloquear também `mark_not_played`** quando só o admin registra placares (deixando apenas `notify_admin` e `extend_once`, para não zerar pontos dos clubes por atraso do admin)?
   - **(b) W.O. unilateral × `approvalMode`:** confirmamos que solicitação de W.O. unilateral feita por técnico **NUNCA** homologa em `auto_immediate` (exigindo sempre aceite do rival, janela de contestação `autoApprovalHours` ou revisão do admin)?
   - **(c) Bônus por Partida (Passo 03) em W.O. unilateral:** além de já excluir bônus por gol marcado e clean sheet, como devem funcionar **`winBonus`** (bônus por vitória) e **`lossPenalty`** (penalidade por derrota) em W.O. unilateral?
     - **(1) [Recomendado]** Vencedor por W.O. recebe **pontos + saldo (`N×0`) + `winBonus` (se ativo)**; clube infrator paga **apenas `woFineAmount`** (sem acumular `lossPenalty` em cima da multa de W.O.); ou
     - **(2)** **Zero bônus de jogo em W.O.** (nem `winBonus` para o vencedor, nem `lossPenalty` para o derrotado — somente pontos/saldo e `woFineAmount` se ativa)?
   - **(d) Multa por W.O. × `negativeBalanceMode: "block"`:** confirmamos que `woFineAmount` é um **débito compulsório** no ledger (debita mesmo quando o saldo fica negativo sob `negativeBalanceMode: "block"`, igual à folha salarial)?
   - **(e) Permissões de `commissioner` em W.O. e calendário manual:** aplicar W.O. oficial e gerenciar datas manuais de rodadas deve ficar restrito a **`owner` e `admin`** (mantendo `commissioner` apenas para mediar conflitos quando `conflictResolver === "admin_or_moderator"`), ou `commissioner` também pode aplicar W.O. e abrir/editar datas manuais?
   - **(f) Local operacional oficial das ações manuais de calendário (Premissa #9):** confirmamos centralizar no **painel administrativo de `/matches` (Central de Jogos — aba Calendário & Rodadas)** as ações manuais de iniciar competição (`startTrigger: "manual"`), definir/editar datas de rodadas (`roundDateModel: "manual"`), liberar próxima rodada (`autoOpenNextRound: false`) e resolver/prorrogar prazos expirados (`notify_admin`), com atalho a partir do Dashboard e de `/standings`, tudo auditado em `audit_log`?

---

## 6. Decisões Validadas

> **Validado pelo dono do produto em 2026-12-21.** Todas as diretrizes abaixo entram como especificação fechada para o `docs/ai/plano-conserto.md` e passam a orientar também as próximas micro-auditorias (`A08`–`A19`).

1. **Gatilho de Início (`startTrigger`), Fuso Horário (`timezone`) & `after_round` (`A07-01`, `A07-02`, `A07-03`, `A07-07`, `CMP-CAL-02`, `PLT-TIM-01`):**
   - **Default inicial das Ligas:** alterar o padrão inicial das ligas no Wizard para **`startTrigger: "manual"`** (preservando a federação 100% válida em 1 clique — `A06 #5` — e permitindo ao admin iniciar quando concluir onboarding/draft).
   - **Validação de `startTrigger: "date"`:** `startDateTime` obrigatório (erro bloqueante se vazio ou inválido). Aceita agendamento no mesmo dia, validando apenas que **`data + hora` não esteja no passado** (para início imediato, utiliza-se `"manual"`).
   - **Fuso horário explícito na `Federation` (`timezone`):** adicionar coluna `timezone` (IANA, default `"America/Sao_Paulo"`) na `Federation` (configurável no Wizard). Todas as datas/horários são armazenados e trafegados em **UTC ISO-8601 (`Z`)** (`PLT-TIM-01`), usando `Federation.timezone` como referência oficial de calendário (abertura semanal de rodadas e janelas).
   - **Restrição e escopo de `startTrigger: "after_round"`:** permitido apenas para competições de referência que possuam **fase por rodadas** (Ligas, ou exclusivamente a **1ª fase** de copas `groups_knockout` e `league_knockout` — bloqueando `knockout` direto e fases eliminatórias como Quartas/Semifinais). Faixa válida estrita **`1 <= startAfterRound <= totalRounds - 1`**, disparando imediatamente **após o encerramento da Rodada X** (coexistindo com `after_competition` multi-origem `startReferenceCompetitionIds: string[]` para início após encerramento completo de competições).
   - **Tradução de referências & `scheduleCadence`:** no Deploy (`ProvisionSeasonCompetitionsUseCase`), traduzir `startReferenceCompetitionId` / `startReferenceCompetitionIds` para UUIDs reais + `seriesId`, validar DAG unificado com `qualificationRules`, limpar campos obsoletos de variantes inativas e derivar `Federation.scheduleCadence` deterministicamente da liga principal (removendo `'Semanal'` hardcoded).

2. **Modelos de Datas (`fixed` × `recurrent` × `manual` × `none`), `autoOpenNextRound` & Data Prevista de Fim (`A07-01`, `A07-04`, `A07-05`, `A07-06`, `CMP-CAL-02`):**
   - **Estrutura de `fixed` e `recurrent` (Opção 1):**
     - **`fixed`:** ciclos corridos de `roundDurationDays` (`1..30` dias) a partir do início da competição (sem dia fixo da semana);
     - **`recurrent`:** calendário semanal ancorado em **1 ou mais dias fixos da semana** (`roundOpeningWeekdays: Weekday[]` usando enum canônico `'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun'`, nunca string pt-BR), avaliado no `timezone` da federação (suportando múltiplas rodadas por semana, ex.: Segunda e Quinta).
   - **Semântica de `autoOpenNextRound`:**
     - Em **`roundDateModel: "manual"`** (e `"none"`): ocultar e travar **`autoOpenNextRound = false`**.
     - Em **`fixed` e `recurrent`**: quando `autoOpenNextRound = true` e todos os jogos da rodada encerram antes do prazo, a próxima rodada é **apenas liberada antecipadamente para jogo**, mantendo **intacto o `closesAt` original** — jamais antecipando, encurtando ou recalculando o cronograma das rodadas seguintes.
   - **Duração estimada & data prevista de fim:** exibir a duração total estimada e (quando `startTrigger === "date"`) a data prevista de término em caráter **puramente informativo** no Passo 02C e no Dossiê do Passo 06.

3. **Linha do Tempo Formal de Prazos, Tolerância, Prorrogação Única & Rodada Manual (`A07-04`, `A07-09`, `MAT-PRZ-01`):**
   - **Linha do tempo formal por rodada (Opção 1):**
     - `opensAt → closesAt` (`earlyWarningHours` dispara antes de `closesAt`);
     - **`+ postRoundGraceHours` (inteiro `0..24h`, default `6h`)** → `graceEndsAt` (marco onde a expiração/`expireAction` é avaliada);
     - Se `expireAction === "extend_once"` e ainda houver jogos pendentes em `graceEndsAt`, prorroga **estritamente uma única vez** em **`+ expireExtendHours` (inteiro `1..72h`, default `24h`)** a partir de `graceEndsAt`.
   - **Invariantes de segurança da prorrogação:**
     - A prorrogação única **não muta o `closesAt` original** — persiste **`extendedClosesAt = graceEndsAt + expireExtendHours`** em campo separado;
     - **Zero segunda tolerância:** não há nova aplicação de `postRoundGraceHours` após `extendedClosesAt`; vencendo com jogos pendentes, cai diretamente em `notify_admin` (sem loop; extensões acima de `72h` só via ação manual do admin em `/matches`);
     - **Isolamento do calendário futuro:** em nenhuma hipótese `postRoundGraceHours` ou `extend_once` altera ou empurra as datas das rodadas futuras — o prazo estendido vale exclusivamente para os jogos pendentes daquela rodada (sobreposição controlada).
   - **Rodada manual (`roundDateModel: "manual"`) sem `closesAt`:** quando aberta com `closesAt = null`, opera temporariamente sem expiração automática nem aviso prévio (como `"none"`) até o admin definir uma data de fim, passando então a herdar normalmente `postRoundGraceHours`, `earlyWarningHours` e `expireAction`.

4. **Política de W.O., Remoção de `auto_immediate` Unilateral, Bônus do Passo 03, Permissões & Local Operacional (`A07-08`, `A07-11`, `MAT-PRZ-01`, `MAT-WO-01`, Premissa #9):**
   - **Bloqueio `registerMode: "admin"` × expiração punitiva:** bloquear tanto `auto_wo` quanto **`mark_not_played`** quando `registerMode === "admin"` (mantendo liberados apenas `notify_admin` e `extend_once`).
   - **Remoção do modo `auto_immediate` unilateral (impacto direto em `A09` e `A18`):** nenhum envio de apenas um técnico (placar normal **ou** solicitação de W.O.) pode homologar instantaneamente. Quando o registro por técnicos está habilitado e a competição permite homologação automática, a confirmação imediata ocorre **somente por confirmação mútua** (adversário concorda ou ambos submetem exatamente o mesmo resultado); sem resposta do rival, segue a janela de contestação (`autoApprovalHours`) ou revisão administrativa, e em divergência abre conflito. Quando a competição exigir revisão obrigatória do admin (`approvalMode: "manual"`), **mesmo placares concordantes ou pedidos de W.O. aguardam aprovação manual**.
   - **Bônus por Partida (Passo 03) em W.O. unilateral (Opção 1):** além de excluir bônus por gol marcado e clean sheet, o vencedor por W.O. recebe **pontos + saldo (`N×0`) + `winBonus` (se ativo)**; o clube infrator paga **apenas `woFineAmount`**, sem acumular `lossPenalty`.
   - **Multa por W.O. compulsória:** `woFineAmount` é **débito compulsório no ledger** (debita mesmo deixando saldo negativo sob `negativeBalanceMode: "block"`, tal como a folha salarial).
   - **Mata-mata unificado:** a exceção *"admin decide quem avança"* em expiração sem registro (`auto_wo` / `mark_not_played`) aplica-se a toda fase `KNOCKOUT` (`hasAnyKnockoutCompetition`, abrangendo copas **e** a 2ª fase *Mata-Mata Final* de ligas `points_knockout`).
   - **Papéis & Local Operacional Oficial:** aplicar W.O. oficial e gerenciar datas/rodadas manuais é exclusivo de **`owner` e `admin`** (`commissioner` — *"comissário"* na UI — fica restrito a mediar conflitos de terceiros nos vereditos estritamente esportivos, sem aplicar W.O. e bloqueado no próprio clube, quando habilitado em `conflictResolver` — *refinado na `A09`/`A18` `MAT-AUT-01`*). Todas as ações manuais de calendário — iniciar competição (`startTrigger: "manual"`), definir/editar datas de rodadas (`roundDateModel: "manual"`), abrir próxima rodada (`autoOpenNextRound: false`) e resolver/prorrogar prazos expirados (`notify_admin`) — ficam centralizadas no **painel administrativo de `/matches` (aba Calendário & Rodadas)**, com atalhos no Dashboard e `/standings` e registro obrigatório em `audit_log`.
