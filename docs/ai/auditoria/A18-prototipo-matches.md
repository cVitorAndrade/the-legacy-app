# Micro-Auditoria `A18` — Protótipo Central de Jogos, Súmula, Conflitos & W.O. (`/matches`)

- **Status:** `validado`
- **Trilha:** T4 — Telas Protótipo (Auditoria de Contrato para Nascerem Corretas)
- **Data da auditoria:** 2026-12-23
- **Regime:** Somente leitura de código (zero alterações em código de produção ou migrações)
- **Resumo de achados:** **17 achados** (`5 CRÍTICA` · `7 ALTA` · `4 MÉDIA` · `1 BAIXA`)

---

## 1. Escopo Auditado (Leitura Integral Linha a Linha)

### Frontend — Rota `/matches` (100% dos 17 arquivos)
- `apps/web/app/app/federations/[federationId]/matches/page.tsx`
- `apps/web/app/app/federations/[federationId]/matches/_components/matches-page-shell.tsx`
- `apps/web/app/app/federations/[federationId]/matches/_components/use-federation-matches.ts`
- `apps/web/app/app/federations/[federationId]/matches/_components/matches-store.ts`
- `apps/web/app/app/federations/[federationId]/matches/_components/matches-engine.ts`
- `apps/web/app/app/federations/[federationId]/matches/_components/matches-engine.test.ts`
- `apps/web/app/app/federations/[federationId]/matches/_components/matches-header.tsx`
- `apps/web/app/app/federations/[federationId]/matches/_components/matches-kpi-strip.tsx`
- `apps/web/app/app/federations/[federationId]/matches/_components/match-fixture-card.tsx`
- `apps/web/app/app/federations/[federationId]/matches/_components/matches-my-agenda-view.tsx`
- `apps/web/app/app/federations/[federationId]/matches/_components/matches-calendar-view.tsx`
- `apps/web/app/app/federations/[federationId]/matches/_components/matches-approvals-view.tsx`
- `apps/web/app/app/federations/[federationId]/matches/_components/matches-conflicts-view.tsx`
- `apps/web/app/app/federations/[federationId]/matches/_components/match-detail-sheet.tsx`
- `apps/web/app/app/federations/[federationId]/matches/_components/match-report-dialog.tsx`
- `apps/web/app/app/federations/[federationId]/matches/_components/match-schedule-dialog.tsx`
- `apps/web/app/app/federations/[federationId]/matches/_components/match-wo-dialog.tsx`

### Cruzamentos Verificados (Contratos, Backend, Schema & Acoplamentos)
- Frontend acoplado: `apps/web/app/app/federations/[federationId]/standings/_components/cup-engine.ts`, `apps/web/app/app/federations/[federationId]/onboarding/_components/onboarding-mock-data.ts`, `apps/web/app/app/federations/new/market/_components/operations-types.ts`, `apps/web/app/app/federations/_shared/{user-memberships,federation-invites-store}.ts`, `apps/web/app/app/_components/{active-federation-dashboard-utils,federation-matchday-card}.ts`, `apps/web/components/app-header-hud.tsx`, `apps/web/lib/menu-list.ts`, `apps/web/package.json`
- Backend & Banco: `apps/api/src/modules/` (verificação de ausência de `modules/match`), `apps/api/src/shared/domain/pes6/pes6-player.constants.ts`, `packages/database/prisma/schema.prisma`
- Documentação & Regras: `docs/ai/{plano-micro-auditoria,produto-e-dominio,catalogo-de-regras,arquitetura}.md`, `docs/adr/0005-series-de-competicoes-partidas-disciplina-e-sala-de-trofeus.md`, `docs/ai/auditoria/{A07-calendario-prazos-wo,A09-placares-conflitos-disciplina,A17-prototipo-standings}.md`, `.agents/rules/{estados-de-interface,domain-pes6-legacy}.md`

---

## 2. Conformidades & Pontos Fortes Verificados

- **Arquitetura de 4 visões operacionais muito bem pensada para a Fase 5:** separar **Minha Agenda** (spotlight do próximo jogo + alertas imediatos + últimos resultados), **Calendário & Rodadas**, **Pendências & Aprovações** e **Conflitos & Arbitragem** (comparativo lado a lado com lista de divergências + painel de veredito), combinados ao drawer deslizante de súmula (`MatchDetailSheet`) e aos 3 modais focados (`Report`, `Schedule`, `W.O.`), forma uma excelente base ergonômica no tema escuro gaming.
- **Uso correto do método de Berger em `generateRoundRobinRounds`:** para turno e returno, alterna mandos de forma equilibrada sem duplicar clubes por rodada (incluindo clubes ímpares com folga), mantendo ordenação limpa.
- **Boas práticas pontuais de UI e acessibilidade:** barra de abas (`MatchesHeader`) com `role="tablist"`, roving `tabIndex` e setas/`Home`/`End`; grupos de rádio em `MatchReportDialog`, `MatchWoDialog` e `MatchesConflictsView` com `role="radiogroup"` e navegação por teclado; banner de feedback com `role="status"` + `aria-live="polite"`; uso de `getSafeImageUrl` nos escudos, `tabular-nums` em placares/KPIs e `motion-safe:animate-pulse`.
- **Preservação da rota `/matches` na troca global de federação:** `resolveTargetHrefForSwitch` (`user-memberships.ts:172-173`) mantém o usuário em `/app/federations/<novaFed>/matches`, limpando query params da federação anterior, e `<MatchesPageShell key={federationId}>` força reset limpo de estado ao trocar federação.
- **Invariante básica de W.O. sem gols individuais já refletida no protótipo:** `applyOrRequestWalkover` grava `events: []` (sem atribuir gols individuais nem clean sheet) e `validateMatchReportSubmission` já valida contagem exata de gols vs placar no envio manual.

---

## 3. Achados Numerados (`A18-01`–`A18-17`)

### CRÍTICA

#### `A18-01` — Tela 100% mock/client-side desconectada da API real: 100% das federações reais caem em *"Federação Não Encontrada"*, `buildFederationMatchPolicy` hardcoda todas as regras ignorando `Season.operationsConfig`, zero módulo `match` no backend/Prisma e ausência de `loading.tsx`/`error.tsx`/`not-found.tsx` e `PLT-TEN-01/02`
- **Severidade:** `CRÍTICA`
- **Camada:** `UI + API + Banco`
- **Regra(s):** `PLT-TEN-01`, `PLT-TEN-02`, `PLT-TEN-03`, `estados-de-interface`, `Premissa #19`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/[federationId]/matches/page.tsx:2, 16`
  - `apps/web/app/app/federations/[federationId]/matches/_components/use-federation-matches.ts:154-179, 250-264, 417-436`
  - `apps/web/app/app/federations/[federationId]/matches/_components/matches-store.ts:1-77`
  - `apps/web/app/app/federations/[federationId]/matches/_components/matches-engine.ts:196-208, 520-540`
  - `apps/web/app/app/federations/new/review/_components/use-review-wizard.ts:1414-1420`
  - `packages/database/prisma/schema.prisma:438-585`
  - `apps/api/src/modules/` *(inexistência de `modules/match/`)*
  - `apps/web/lib/` e `apps/web/types/` *(inexistência de `matches.api.ts` e `types/matches.ts`)*
- **Comportamento atual:**
  1. `matches/page.tsx:16` resolve `initialScenario` exclusivamente via `getCatalogOnboardingScenarioById(federationId)` (somente IDs mock `"1".."6"`). No cliente, `useFederationMatches:154-179` recorre a `resolveFederationScenarioClient`, cujo único fallback é `sessionStorage[WIZARD_STORAGE_KEYS.deployedFederation]` — chave que `use-review-wizard.ts:1420` **apaga** no deploy real (`A11`). Consequência: **100% das federações reais (UUID) renderizam *"Federação Não Encontrada"*** em `/matches`.
  2. Toda mutação (súmula, confirmação, conflito, veredito, agendamento, W.O.) é salva apenas em `window.sessionStorage` (`matches-store.ts:48-77`, com `.passthrough()` e cast `as unknown as Record<string, MatchFixture>`), sem sincronizar entre técnicos nem refletir em `/standings`, `/finances` ou disciplina.
  3. `buildFederationMatchPolicy` (`matches-engine.ts:520-540`) **ignora integralmente `Season.operationsConfig`** e hardcoda todos os parâmetros: `registerMode: "any"`, `autoConfirmMatchingScore: true`, `resultDetailLevel: "full_with_cards"`, `requireScoreScreenshot: federationId === "5" || federationId === "1"`, `approvalMode: "auto_timed"`, `autoApprovalHours: 24`, `conflictResolver: "admin_or_moderator"`, `woDefaultWinnerGoals: 3`, **`woFineEnabled: true`** (enquanto o default do Wizard é `false`!) e `woFineAmount: 1_000_000`. Além disso, `FederationMatchPolicy` (`lines 196-208`) **omite 7 de 10 campos da Seção 2** (`postRoundGraceHours`, `expireAction`, `expireExtendHours`, `earlyWarningEnabled`, `earlyWarningHours`, `woSeasonLimitEnabled`, `woSeasonLimitCount`), **100% da Seção 3 (Disciplina)** e **100% do `scheduleConfig`** por competição.
  4. No backend (`apps/api/src/modules/`), não existe o módulo `match` nem as tabelas `competition_rounds`, `matches`, `match_reports`, `match_events`, `match_conflicts` e `player_suspensions` no `schema.prisma`.
  5. A rota `/app/federations/[federationId]/matches/` não possui `loading.tsx`, `error.tsx` nem `not-found.tsx`, nem validação server-side de pertencimento multi-tenant (`PLT-TEN-01`/`PLT-TEN-02`/`PLT-TEN-03`).
- **Comportamento esperado:**
  - Eliminar `onboarding-mock-data`, `matches-store.ts` (`sessionStorage`) e `buildFederationMatchPolicy` hardcoded.
  - Criar `apps/api/src/modules/match/` (Clean Architecture + endpoints protegidos por `JwtAuthGuard` + `FederationMemberGuard` + `@FederationRoles`, retornando `404 FEDERATION_NOT_FOUND` para não-membros), `apps/web/types/matches.ts`, `apps/web/lib/matches.api.ts`, além de `loading.tsx`, `error.tsx` e `not-found.tsx` tratando os 4 estados assíncronos (`carregando`, `vazio`, `erro por code com retry`, `sucesso`).
  - Consumir 100% da política efetiva da temporada (`Season.operationsConfig`, `Competition.scheduleConfig` e `Federation.timezone`) direto do backend.

---

#### `A18-02` — Violação grave de `MAT-AUT-01` (Permissões & Conflito de Interesse): `actor.role !== "member"` concede a `commissioner` poderes irrestritos de `owner`/`admin` em toda a tela, permite auto-homologação do próprio jogo, julgamento de conflito do próprio clube e preserva `"admin_or_moderator"` legado
- **Severidade:** `CRÍTICA`
- **Camada:** `Domínio + UI + Testes`
- **Regra(s):** `MAT-AUT-01`, `MAT-WO-01`, `MAT-PRZ-01`, `Premissas #15, #17`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/[federationId]/matches/_components/matches-engine.ts:535, 1638-1689, 1799, 1908, 2140, 2335, 2489, 2914`
  - `apps/web/app/app/federations/[federationId]/matches/_components/match-report-dialog.tsx:106-108, 1054-1065`
  - `apps/web/app/app/federations/[federationId]/matches/_components/match-wo-dialog.tsx:51, 68-86, 132, 139, 180, 282`
  - `apps/web/app/app/federations/[federationId]/matches/_components/match-fixture-card.tsx:433, 458`
  - `apps/web/app/app/federations/[federationId]/matches/_components/match-detail-sheet.tsx:553`
  - `apps/web/app/app/federations/[federationId]/matches/_components/match-schedule-dialog.tsx:233`
  - `apps/web/app/app/federations/[federationId]/matches/_components/matches-my-agenda-view.tsx:65-118`
  - `apps/web/app/app/federations/[federationId]/matches/_components/matches-engine.test.ts:448-514`
- **Comportamento atual:**
  1. Em **11 pontos distintos**, o código usa `actor.role !== "member"` como equivalente a `admin`, violando frontalmente `MAT-AUT-01` (fechado na `A07`/`A09` — **`commissioner` fica estritamente restrito a mediar conflitos quando habilitado e jogar pelo próprio clube**):
     - `canActorManageMatch` (`matches-engine.ts:1642`): permite a `commissioner` registrar placar, agendar e aplicar W.O. em **qualquer partida de terceiros**;
     - `canActorConfirmPendingReport` (`line 1665`): permite a `commissioner` homologar diretamente qualquer súmula pendente de terceiros — **e até auto-homologar a súmula que o próprio clube enviou** (`line 1665` retorna `true` antes de checar `reportedByClubId !== actor.clubId`, exibindo `"Homologar (Admin)"` em `MatchFixtureCard:458` e `MatchDetailSheet:553`!);
     - `submitMatchReport` (`line 1908`) e `MatchReportDialog` (`lines 106, 1054`): habilitam o checkbox *"Homologar diretamente pela administração"* para `commissioner` e isentam `commissioner` da obrigatoriedade de print (`line 1799: actorRole === "member"`), mesmo atuando no próprio jogo;
     - `applyOrRequestWalkover` (`line 2335`) e `MatchWoDialog` (`lines 51, 80`): permitem a `commissioner` aplicar **W.O. oficial direto (inclusive W.O. duplo e no próprio jogo!)**;
     - `proposeOrConfirmMatchSchedule` (`line 2489`) e `MatchScheduleDialog:233`: permitem a `commissioner` impor horário unilateral `"agreed"` em qualquer partida.
  2. **Conflito de interesse na mediação de conflitos:** `canActorResolveConflict(policy, role)` (`matches-engine.ts:1649-1657`) não recebe `match` nem `actor.clubId`. Um `commissioner` (ou `admin`) envolvido como mandante ou visitante em um confronto contestado pode **julgar e dar veredito em causa própria**!
  3. **Nomenclatura legada:** `conflictResolver === "admin_or_moderator"` (`lines 535, 1653`) ainda usa o termo revogado `"moderator"` em vez de `"comissário"` (`admin_or_commissioner`).
  4. **Teste cristalizando o bug:** `matches-engine.test.ts:448-514` testa e exige que um `commissioner` sem clube possa submeter súmula em partida de terceiros.
- **Comportamento esperado:**
  - Separar explicitamente `isFederationAdmin(role)` (`role === "owner" || role === "admin"`) de `canResolveConflict(policy, actor, match)`.
  - Restringir registro/homologação direta de terceiros, W.O. oficial, retificação (`MAT-RET-01`) e gestão de calendário estritamente a `owner`/`admin`.
  - Tratar `commissioner` **exatamente como `member`** em todas as partidas do próprio clube (inclusive obrigatoriedade de print e proibição de auto-homologação) e bloquear gestão em partidas de terceiros fora da mediação de conflitos.
  - Fechar a regra de conflito de interesse em jogos do próprio clube para `commissioner` e `owner`/`admin` (ver **`D1`**).

---

#### `A18-03` — Desalinhamento estrutural com `MAT-RPT-01` e `MAT-PRZ-01`: `registerMode` (`winner`/`admin`) ignorado, `auto_immediate` unilateral ativo, `approvalMode: "manual"` furado, comparação de 3 camadas quebrada (cartões só por contagem + conflito falso) e ausência de *"Confirmar e complementar"*
- **Severidade:** `CRÍTICA`
- **Camada:** `Domínio + UI`
- **Regra(s):** `MAT-RPT-01`, `MAT-PRZ-01`, `Premissas #6, #15, #17`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/[federationId]/matches/_components/matches-engine.ts:859-918, 1638-1647, 1812-2028, 2030-2121`
  - `apps/web/app/app/federations/[federationId]/matches/_components/match-report-dialog.tsx:419-445`
  - `apps/web/app/app/federations/[federationId]/matches/_components/matches-header.tsx:330`
  - `apps/web/app/app/federations/[federationId]/matches/_components/matches-approvals-view.tsx:52-55`
- **Comportamento atual:**
  1. **`registerMode` (`"winner"` e `"admin"`) completamente ignorado:** `canActorManageMatch` e `submitMatchReport` nunca verificam `policy.registerMode`. Sob `registerMode === "admin"`, técnicos conseguem registrar súmulas e solicitar W.O. livremente; sob `registerMode === "winner"`, não há validação/orientação de que apenas o vencedor (ou qualquer um em empate, com o primeiro atuando como vencedor sujeito a confirmação/contestação — Premissa #6) deve iniciar o envio.
  2. **`approvalMode: "auto_immediate"` unilateral ainda ativo (`matches-engine.ts:1910`):** homologa unilateralmente no envio de um único técnico, violando `MAT-PRZ-01` (`A07`/`A09`) e bloqueando contestação posterior (`openMatchConflict:2045` exige `status === "pending_approval"`).
  3. **`approvalMode: "manual"` furado em 3 pontos:**
     - `confirmPendingMatchReport` (`line 1968`) **nem recebe `policy`** e deixa o técnico adversário homologar a partida diretamente para `"confirmed"` mesmo quando a federação exige revisão obrigatória do admin (`approvalMode === "manual"`)!;
     - `submitMatchReport` (`line 1889`) executa `autoConfirmMatchingScore` mesmo sob `approvalMode === "manual"` (quando pela `MAT-PRZ-01` deve ser travado `false`);
     - `submitMatchReport:1964` retorna a mensagem `"aguardando confirmação do adversário ou auto-aprovação (24h)"` mesmo em modo `"manual"`.
  4. **Comparação de 3 camadas (`MAT-RPT-01`) completamente quebrada em `computeReportDiscrepancies` (`lines 859-918`) e `submitMatchReport` (`lines 1862-1906`):**
     - **Hack frágil por substring:** `line 1887` detecta concordância checando `discrepancies.length === 1 && discrepancies[0]!.includes("observações")`!
     - **Conflito falso quando `autoConfirmMatchingScore === false`:** se o adversário envia uma súmula **100% idêntica** com `autoConfirmMatchingScore === false`, `submitMatchReport` cai em `openMatchConflict` (`line 1896`) abrindo um conflito falso com a frase *"Divergência registrada nas observações/evidências da súmula"*!
     - **Layer 1 (Oficiais) defeituoso:** cartões são comparados **apenas pela contagem total** (`homeCardsCount !== awayCardsCount`, `lines 900-910`) — se o Mandante informar `Amarelo p/ Puyol` e o Visitante informar `Vermelho p/ Messi` (1 cartão cada), o motor considera **idêntico e homologa automaticamente**! E gols comparam `clubId:playerName` ignorando `playerId` e misturando `goal` com `own_goal`.
     - **Layer 2 (Opcionais ranqueáveis — assistências, `motmPlayerId`, estatísticas técnicas, autor nominal de `own_goal`) completamente ignorada:** não entra na comparação nem distingue *"só 1 lado preencheu → manter pendente em `autoApprovalHours`"* vs *"divergência nos opcionais → abrir conflito"*.
     - **Fluxo sequencial *"Confirmar e complementar"* (`MAT-RPT-01`) inexistente:** o Técnico B só tem `"Confirmar"` ou `"Contestar"`, sem poder travar os dados oficiais de A e complementar (1 única vez) opcionais vazios com devolução em janela única de `autoApprovalHours` (ou fila `manual`) e auditoria separada por campo.
  5. **Brechas em `openMatchConflict` (`lines 2030-2121`):**
     - Checa `canActorManageMatch` em vez de `canActorContestPendingReport` — permitindo que o **próprio autor da `primaryReport` abra conflito contra si mesmo**!
     - **Nunca chama `validateMatchReportSubmission`** sobre o `counterReport`, aceitando placar inválido, soma de gols inconsistente ou ausência de print obrigatório no domínio.
- **Comportamento esperado:**
  - Remover `"auto_immediate"`; aplicar estritamente `registerMode` (`any | winner | admin`) e `approvalMode` (`manual | auto_timed`, com `autoConfirmMatchingScore` obrigatoriamente `false` em `manual` e `confirmPendingMatchReport` aguardando aprovação de `owner`/`admin` em `manual`).
  - Implementar a comparação formal em **3 camadas** (`MAT-RPT-01`): Layer 1 oficial (placar + pênaltis + autores de gols/contagem de gols contra + cartões por `(playerId, type)`), Layer 2 opcional ranqueável (assistências, `motmPlayerId`, `technicalStatsJson`, autor nominal de `own_goal`) e Layer 3 cosmético (minutos, estilo de gol, notas — únicos ignorados).
  - Adicionar a ação **"Confirmar e complementar"** (1× apenas, travando Layer 1 e auditando autoria por campo) em `MatchFixtureCard`, `MatchDetailSheet` e `MatchReportDialog`.
  - Corrigir `openMatchConflict` para exigir `canActorContestPendingReport` e validar `counterReport` com `validateMatchReportSubmission`.

---

#### `A18-04` — Violação de `MAT-EVT-01` e `MAT-RPT-01` (Contrato PES 6): eventos usam `playerName` string sem `playerId`, `own_goal` inverte `clubId` e proíbe `playerId: null`, `second_yellow` ausente, `screenshotName` singular sem `proofAttachments[]` (1–3 prints dinâmicos), falta de inputs de MOTM/telemetria, `ai_image` stub `2×1` e `ai_text` bugado
- **Severidade:** `CRÍTICA`
- **Camada:** `Domínio + UI`
- **Regra(s):** `MAT-EVT-01`, `MAT-RPT-01`, `MAT-DIS-01`, `SQD-PLY-01`, `Premissas #17, #25`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/[federationId]/matches/_components/matches-engine.ts:26-88, 151-156, 300-465, 811-828, 1770-1805, 1945-1955, 2553-2715`
  - `apps/web/app/app/federations/[federationId]/matches/_components/match-report-dialog.tsx:169-244, 264-323, 388-396, 800-865, 995-1015`
  - `apps/web/app/app/federations/[federationId]/matches/_components/match-fixture-card.tsx:104-114`
  - `apps/web/app/app/federations/[federationId]/matches/_components/match-detail-sheet.tsx:58-97, 244-255, 292-322`
  - `apps/web/app/app/federations/[federationId]/matches/_components/matches-conflicts-view.tsx:62-67, 130-155`
- **Comportamento atual:**
  1. **`MatchEvent` sem `playerId` / `relatedPlayerId` (`MAT-EVT-01`):** `matches-engine.ts:71-80` referencia jogadores por string livre (`playerName`, `relatedPlayerName`), e `MatchReportDialog:825` usa `value={player.name}` no `<Select>` (homônimos colidem e renomeações/estatísticas quebram). Além disso, `CLUB_PES6_ROSTERS` (`lines 300-465`) usa siglas não-PES 6 (`RB`, `LB`, `DMF`, `CMF`, `RMF`, `LMF`, `AMF`, `RWF`, `LWF`) em vez das 12 posições canônicas (`GK, SW, CB, SB, DM, WB, CM, SM, AM, WF, SS, CF` — `pes6-player.constants.ts:1-14`).
  2. **Invariante `own_goal` INVERTIDA e impossibilidade de `playerId: null` (`MAT-EVT-01`):**
     - `matches-engine.ts:1779-1783`, `match-report-dialog.tsx:388-396` e `match-fixture-card.tsx:108-113` gravam em `own_goal` o **`clubId` do clube infrator** e somam o gol ao adversário — o **exato oposto** de `MAT-EVT-01` / ADR 0005 (**`clubId` = clube beneficiado pelo gol no placar**; quando `playerId !== null`, o atleta pertence obrigatoriamente ao **clube adversário**).
     - `MatchReportDialog:169` (`if (!newEventPlayer) return;`) impede lançar gol contra sem autor identificado (`playerId: null`), e não implementa a regra determinística `placarResult - qtdMarcadores` gerando automaticamente `N` eventos `own_goal` (`playerId: null`) quando a tela *Scorer(s)* do PES 6 omite gols contra.
  3. **`second_yellow` ausente em toda a tela (`MAT-EVT-01`, `MAT-DIS-01`):** `MatchEventType` (`lines 26-32`) não possui `"second_yellow"`; ausente no seletor de `MatchReportDialog:805-816`, nos badges de `MatchDetailSheet:58-97`, no resumo de `MatchesConflictsView:140-152`, na comparação de relatórios e no parser `ai_text`.
  4. **Anexo único `screenshotName` sem `proofAttachments[]` dinâmicos PES 6 (`MAT-RPT-01`):** `MatchEvidence` (`lines 82-86`) suporta só 1 nome de arquivo, ignorando os `1..3` prints obrigatórios dinâmicos quando `requireScoreScreenshot = true` (**`Result`** sempre; + **`Scorer(s)`** se `>= 1` gol nos níveis com gols; + **`Card record`** se `>= 1` cartão em `full_with_cards`) + telas opcionais (*Individual game records*, *Game history*, *Total shots on goal*). Ainda existe botão de protótipo `"Simular anexo"` (`match-report-dialog.tsx:1004`) fabricando nome de arquivo sem upload real.
  5. **Ausência de inputs opcionais de MOTM (`motmPlayerId`) e Estatísticas Técnicas (`technicalStatsJson`) + nota artificial `7.8`:**
     - `MatchReportDialog` e `MatchReportSubmission` não possuem **nenhum campo** para informar `motmPlayerId` (habilitado quando `resultDetailLevel !== 'score_only'`) nem estatísticas técnicas opcionais (posse, finalizações, no alvo, faltas).
     - Paralelamente, `MatchDetailSheet:251-252` exibe `"Melhor em Campo (PES 6): {playerName} • Nota 7.8"` usando `MatchMotm.rating` fabricado por hash — mesmo sem nenhuma captura real de notas/participação no formulário *(nota: pela **Diretriz Transversal validada na Seção 6**, Notas Individuais `5.0–9.0` e Participação entram no MVP via fluxo **IA-first** sob `full_with_cards`, devendo alimentar o MOTM e as notas reais da partida — nunca valores aleatórios fabricados no cliente)*.
  6. **IA `ai_image` stub `2×1`, atalho perigoso `"Preencher Autores"` e bugs no parser `ai_text`:**
     - `handleSimulateAiScreenshot` (`match-report-dialog.tsx:271-323`) ignora a imagem enviada e injeta um `2×1` hardcoded; o upload real (`handleFileChange:264-269`) nem dispara leitura por IA.
     - `handleAutoFillGoalsFromScore` (`match-report-dialog.tsx:193-244` — botão *"Preencher Autores"*) **inventa autores e assistências fictícias** para fechar a soma do placar — recurso inaceitável em produção pois corrompe artilharia e ranking de assistências oficiais!
     - `parseQuickMatchText` (`matches-engine.ts:2553-2715`) tem bugs claros: (a) `multiplierMatch = /(\d)x\b/i` (`line 2661`) colide com o próprio placar (`"2x1"`); (b) `lastWord.length >= 4` (`line 2650`) falha com nomes curtos (`"Gil"`, `"Jô"`, `"Ed"`) e resolve sobrenomes repetidos sempre a favor do mandante; (c) não interpreta `own_goal`, `second_yellow`, pênaltis nem MOTM; (d) ignora `own_goal` na conferência final de gols (`line 2700`).
- **Comportamento esperado:**
  - Migrar `MatchEvent` para `{ id, clubId, playerId: string | null, relatedPlayerId?: string | null, type: 'goal' | 'own_goal' | 'yellow' | 'second_yellow' | 'red', goalStyle?, minute }`, adotando a invariante `own_goal` de `MAT-EVT-01` (`clubId` = beneficiado; `playerId: null` ou atleta do clube adversário; geração automática de `placarResult - qtdMarcadores`).
  - Substituir `screenshotName` por `proofAttachments[]` com upload real tipado (indicador visual dinâmico dos `1..3` prints obrigatórios + opcionais), remover `"Simular anexo"` e remover `"Preencher Autores"`.
  - Integrar inputs opcionais para **`motmPlayerId`** (sem nota numérica no MVP) e **estatísticas técnicas opcionais**, além de conectar `ai_image` (prints PES 6 com condensação de 3 linhas em `second_yellow` e reconciliação contra totais de *Result*) e `ai_text` ao motor real de IA do MVP no backend (sempre mantendo edição manual liberada).

---

#### `A18-05` — Ausência total do Painel Administrativo de Calendário & Rodadas (`CMP-CAL-02`, `MAT-PRZ-01`) e do fluxo de Retificação Pós-Confirmação / Imutabilidade de Temporada Encerrada (`MAT-RET-01`, `CMP-TEM-01`)
- **Severidade:** `CRÍTICA`
- **Camada:** `UI + API + Domínio + Banco`
- **Regra(s):** `CMP-CAL-02`, `MAT-PRZ-01`, `MAT-RET-01`, `CMP-TEM-01`, `FIN-SAL-01`, `TRN-EVO-01`, `PLT-AUD-01`, `Premissas #9, #15, #23`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/[federationId]/matches/_components/matches-calendar-view.tsx:91-213`
  - `apps/web/app/app/federations/[federationId]/matches/_components/matches-page-shell.tsx:260-327`
  - `apps/web/app/app/federations/[federationId]/matches/_components/matches-engine.ts:1833, 1968`
  - `apps/web/app/app/federations/[federationId]/matches/_components/match-detail-sheet.tsx:492-580`
  - `apps/web/app/app/federations/[federationId]/matches/_components/match-fixture-card.tsx:405-499`
  - `apps/web/app/app/federations/[federationId]/matches/_components/use-federation-matches.ts:68-126`
- **Comportamento atual:**
  1. **Zero painel administrativo de Calendário & Rodadas (`CMP-CAL-02`, `MAT-PRZ-01`, Premissa #15):** a `A07` definiu a aba **Calendário & Rodadas** de `/matches` como o **local operacional oficial** para `owner`/`admin` gerirem toda ação manual de calendário — porém hoje não existe **nenhum controle** para:
     - iniciar uma competição configurada com `startTrigger: "manual"` (default de todas as ligas!);
     - abrir manualmente a próxima rodada (`roundDateModel: "manual"` ou `autoOpenNextRound: false`);
     - definir/editar `opensAt` e `closesAt` (inclusive atribuir data de fim a uma rodada manual aberta com `closesAt = null`);
     - aplicar prorrogação (`extend_once` / `extendedClosesAt`) ou resolver pendências de `notify_admin` e exceções em `KNOCKOUT` (*admin decide*);
     - acompanhar e acionar o fechamento oficial da rodada da divisão (que na Fase 5 dispara automaticamente folha salarial `FIN-SAL-01` + evolução dos treinos `TRN-EVO-01` isoladamente por divisão — Premissa #23).
  2. **Zero fluxo de Retificação Administrativa (`MAT-RET-01`):** uma vez que uma partida entra em `status: "confirmed"`, `submitMatchReport:1833` rejeita qualquer alteração (`INVALID_STATUS_TRANSITION`) e nem `MatchDetailSheet` nem `MatchFixtureCard` oferecem ação `"Retificar Súmula (Admin)"` para `owner`/`admin` corrigirem placar/eventos/MOTM/W.O. enquanto `season.status === 'active'` (com justificativa obrigatória, recálculo de tabela/rankings/disciplina, `audit_log` `before`/`after` e estorno + novo lançamento no ledger financeiro).
  3. **Zero seletor multi-temporada (`?season=`, `CMP-TEM-01`) e zero trava read-only para temporadas `finished` (`MAT-RET-01`):** ao contrário de `/squad` e `/finances`, `/matches` não suporta consultar temporadas encerradas nem bloqueia mutações quando `season.status === 'finished'`.
- **Comportamento esperado:**
  - Adicionar na aba **Calendário & Rodadas** uma barra/drawer administrativo exclusivo de `owner`/`admin` (com `audit_log`) cobrindo início manual de competições, abertura/fechamento de rodadas, edição de `opensAt`/`closesAt`, prorrogação `extendedClosesAt` e fila de `notify_admin` / exceções `KNOCKOUT` (alinhando o fechamento automático vs manual em **`D5`**).
  - Adicionar em `MatchDetailSheet` a ação **"Retificar Partida (Admin)"** (exclusiva de `owner`/`admin`, ativa apenas com `season.status === 'active'`), exibindo aviso claro do impacto em tabela, disciplina e estorno financeiro + justificativa obrigatória + trilha `match_rectified` no histórico.
  - Suportar seletor de temporada (`?season=`) com banner de leitura e bloqueio total de escrita/retificação em temporadas `finished`.

---

### ALTA

#### `A18-06` — Violação de `MAT-WO-01` e `MAT-PRZ-01` em W.O., Expiração e Prazos: permite `wo_double` em Copas/Mata-Mata, ignora `approvalMode: "manual"` em pedidos de W.O., omite `postRoundGraceHours`/`extendedClosesAt`/`woSeasonLimit`/`not_played`, e exibe botão W.O. de forma inconsistente
- **Severidade:** `ALTA`
- **Camada:** `Domínio + UI`
- **Regra(s):** `MAT-WO-01`, `MAT-PRZ-01`, `MAT-DIS-01`, `Premissa #15`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/[federationId]/matches/_components/matches-engine.ts:43, 173-177, 2236-2241, 2290-2435`
  - `apps/web/app/app/federations/[federationId]/matches/_components/match-wo-dialog.tsx:51-86, 149-174`
  - `apps/web/app/app/federations/[federationId]/matches/_components/matches-conflicts-view.tsx:207-210`
  - `apps/web/app/app/federations/[federationId]/matches/_components/match-fixture-card.tsx:198-206, 431-443`
  - `apps/web/app/app/federations/[federationId]/matches/_components/matches-my-agenda-view.tsx:485-493`
  - `apps/web/app/app/federations/[federationId]/matches/_components/match-detail-sheet.tsx:528-537`
- **Comportamento atual:**
  1. **Permite `wo_double` em Copas e fases eliminatórias (`KNOCKOUT`):** tanto `MatchWoDialog:80-86` quanto `MatchesConflictsView:207-210`, `applyOrRequestWalkover:2336` e `resolveMatchConflict:2236` aceitam `"wo_double"` (`0×0` sem pontos) independentemente de `match.isKnockoutDecider` / `stageType === 'KNOCKOUT'`, violando diretamente `MAT-WO-01` (em mata-mata, expiração/W.O. nunca atribui `0×0` nem sorteia — o admin decide qual clube avança).
  2. **Pedido de W.O. por técnico ignora `approvalMode: "manual"`:** `applyOrRequestWalkover:2425-2426` fixa `deadlineLabel: "W.O. em análise (24h)"` e `autoApprovalLabel: "Homologa W.O. em 24h sem contestação"` mesmo quando a federação exige revisão obrigatória do admin (`MAT-PRZ-01`).
  3. **Omissão completa de `woSeasonLimitEnabled`/`woSeasonLimitCount`:** nenhum contador de W.O.s sofridos pelo clube na temporada nem alerta administrativo quando o clube atinge o limite configurado (`MAT-WO-01`).
  4. **Linha do tempo de prazos sem campos estruturados (`MAT-PRZ-01`):** `MatchFixture` carrega apenas strings livres (`deadlineLabel`, `autoApprovalLabel`) e flags booleanas, omitindo `opensAt`, `closesAt`, `graceEndsAt` (`postRoundGraceHours`), `extendedClosesAt` (`extend_once`), `autoApprovalAt`, a proteção explícita de súmula enviada antes de `graceEndsAt` contra `expireAction`, e qualquer suporte operacional/visual para `outcomeKind: "not_played"` (declarado em `line 43` mas nunca tratado).
  5. **Contradição na visibilidade do botão W.O. para técnicos:** `MatchFixtureCard:431-433` restringe o botão `"W.O."` a `isDeadlineExpired || isDeadlineUrgent`, mas `MatchesMyAgendaView:491` e `MatchDetailSheet:535` exibem `"Solicitar W.O."` em **qualquer** partida agendada (mesmo faltando dias para o prazo).
  6. **Copy incompleta em `MatchWoDialog:152-171`:** não informa que em W.O. unilateral o vencedor recebe `winBonus` (se ativo), que `woFineAmount` é débito compulsório (mesmo sob `negativeBalanceMode: "block"`, sem acumular `lossPenalty`), nem que o jogo conta como cumprimento de suspensão apenas para o clube inocente (`MAT-DIS-01`).
- **Comportamento esperado:**
  - Bloquear `wo_double` (e `not_played` sem decisão de avanço) em qualquer fase `KNOCKOUT` (`copas` eliminatórias e Stage 2 de ligas `points_knockout`).
  - Respeitar `approvalMode: "manual"` em pedidos de W.O.; rastrear `woCountInSeason` por clube com badge de alerta ao atingir `woSeasonLimitCount`; trafegar timestamps UTC da linha do tempo (`opensAt`, `closesAt`, `graceEndsAt`, `extendedClosesAt`, `autoApprovalAt`); unificar a regra de exibição/exigência de prova do botão `"Solicitar W.O."` conforme **`D3`**.

---

#### `A18-07` — Disciplina & Suspensões 100% desconectadas e fictícias (`MAT-DIS-01`): `getClubMatchRoster` sorteia cartões/suspensões falsos, limiar `2 CA` hardcoded, cartões enviados nunca geram suspensões e `MatchReportDialog` permite escalar suspensos sem aviso
- **Severidade:** `ALTA`
- **Camada:** `Domínio + UI`
- **Regra(s):** `MAT-DIS-01`, `Premissa #17`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/[federationId]/matches/_components/matches-engine.ts:542-605, 1770-1955`
  - `apps/web/app/app/federations/[federationId]/matches/_components/matches-my-agenda-view.tsx:221-225, 434-465`
  - `apps/web/app/app/federations/[federationId]/matches/_components/match-detail-sheet.tsx:118-126, 405-445`
  - `apps/web/app/app/federations/[federationId]/matches/_components/match-report-dialog.tsx:825-835, 922-932`
- **Comportamento atual:**
  1. `getClubMatchRoster` (`matches-engine.ts:582-605`) inventa `yellowCardsAccumulated` por hash (`0..2`), força `isSuspended` aleatoriamente apenas no `index === 1` (`20%` de chance) e hardcoda `isAtCardRisk = yellowCardsAccumulated === 2` (assumindo `yellowCardsThreshold === 3` fixo e ignorando se `yellowCardSuspensionEnabled === false`!).
  2. `MatchesMyAgendaView:452` exibe `"2 CA (Pendurado)"` hardcoded sem ler `yellowCardsThreshold` (`2..10`), `cardCountScope` (`per_competition` vs `federation_wide`) nem `yellowCardResetMode` (`never | each_knockout_phase | every_x_rounds`).
  3. Submeter cartões amarelos, 2º amarelos ou vermelhos na súmula **nunca** acumula cartões nem cria/atualiza `player_suspensions` (`matchesServed / matchesRequired`, `reason`, cumprimento apenas para o vencedor em W.O. unilateral, reset preservando suspensões já atingidas).
  4. `MatchReportDialog:825-835` lista atletas no `<Select>` sem indicar **`SUSPENSO`** nem **`PENDURADO`**, permitindo registrar eventos de um atleta suspenso sem nenhum alerta visual ou flag de escalação irregular para a comissão (ver **`D4`**).
- **Comportamento esperado:**
  - Consumir o estado disciplinar real de `player_suspensions` e contadores de amarelos calculados pelo backend por `(competitionId | federationId, seasonId)` respeitando `MAT-DIS-01` (ocultando o boletim disciplinar quando ambas as suspensões estiverem desligadas).
  - Exibir na agenda, no pré-jogo de `MatchDetailSheet` e no seletor de `MatchReportDialog` a situação disciplinar real (`SUSPENSO 1/1 — 2º Amarelo`, `Pendurado 2/3 CA`, próximo reset aplicável), tratando escalação de atleta suspenso conforme **`D4`**.

---

#### `A18-08` — Omissão integral de fases de competições em `/matches` (`CMP-FMT-01`, `CMP-CAL-01`): 0 jogos da Fase 1 de Copas (`groups_knockout`/`league_knockout`), 0 jogos da Stage 2 de Ligas `points_knockout`, `single` ignorado, recorte artificial de 7 rodadas e validação quebrada de pênaltis/prorrogação/agregado
- **Severidade:** `ALTA`
- **Camada:** `Domínio + UI`
- **Regra(s):** `CMP-FMT-01`, `CMP-CAL-01`, `Premissas #1, #13, #14`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/[federationId]/matches/_components/matches-engine.ts:617-668, 976-997, 1445-1635, 1730-1770, 1913`
  - `apps/web/app/app/federations/[federationId]/matches/_components/match-report-dialog.tsx:403-406, 687-739`
  - `apps/web/app/app/federations/[federationId]/matches/_components/match-fixture-card.tsx:115-124`
- **Comportamento atual:**
  1. **Fase 1 das Copas (`groups_knockout` e `league_knockout`) 100% ausente em `/matches`:** o loop de copas em `buildFederationMatchesDataset` (`matches-engine.ts:1458`) itera exclusivamente sobre `cupView.rounds` (mata-mata), ignorando por completo `cupView.groups` (todos os jogos da fase de grupos!) e `cupView.leaguePhaseRows` (todos os jogos da fase de liga!).
  2. **Stage 2 (*Mata-Mata Final*) de Ligas `points_knockout` 100% ausente em `/matches`:** o loop de divisões (`lines 962-1443`) gera apenas rodadas de pontos corridos e nunca suporta a 2ª fase eliminatória.
  3. **Turno único (`matchFormat: 'single'`) ignorado e recorte artificial de 7 rodadas:** `generateRoundRobinRounds` (`lines 617-668`) sempre duplica para turno e returno, e `lines 988-997` descartam qualquer rodada fora de `[maxPlayed - 2 .. currentActiveRound + 3]` — impedindo consultar o histórico completo da temporada ou rodadas futuras.
  4. **Validação de pênaltis, prorrogação e agregado quebrada:**
     - `validateMatchReportSubmission:1733-1769` **aceita pênaltis em partida comum de pontos corridos** (nunca checa `if (!match.isKnockoutDecider)` quando `penaltiesHome !== null`)!;
     - Em **jogo de volta (`legNumber === 2`)** de mata-mata, não verifica o **placar agregado** com o jogo de ida (nem `awayGoalsRule`): permite homologar um agregado empatado sem pênaltis, ou inserir pênaltis mesmo quando o agregado não empatou!;
     - `MatchFixtureCard:115-124` destaca o vencedor da volta sem exibir o **placar agregado** nem link para o jogo de ida;
     - `MatchReportDialog` não possui indicação/checkbox de **Prorrogação (`extra_time`)** — `submitMatchReport:1913` só emite `"penalties"` ou `"normal"`, tornando impossível registrar `outcomeKind: "extra_time"`, e nunca valida `knockoutTiebreak === "penalties_direct"` contra minutos `91..120`.
- **Comportamento esperado:**
  - Listar todas as partidas reais geradas por `CompetitionStage` (`LEAGUE`, `GROUP_STAGE` com filtro/rótulo de grupo, e `KNOCKOUT` — tanto em Copas quanto na Stage 2 *Mata-Mata Final* de Ligas `points_knockout`), cobrindo 100% das rodadas da temporada.
  - Em `MatchFixture` de eliminatórias, trafegar `tieContext` (`leg1Score`, `aggregateHome`, `aggregateAway`, `awayGoalsRule`, `knockoutTiebreak`), validando pênaltis estritamente quando o jogo/agregado empatar (e bloqueando pênaltis fora de `isKnockoutDecider`), exibindo o agregado no card e suportando `extra_time` quando `knockoutTiebreak === "extra_time_penalties"`.

---

#### `A18-09` — Veredito `custom_score` na arbitragem de conflitos zera eventos/pênaltis (corrompendo artilharia, cartões e mata-mata), e `resolveMatchConflict` mantém `stats`/`motm` obsoletos em W.O. e ignora conflitos de Layer 2
- **Severidade:** `ALTA`
- **Camada:** `Domínio + UI`
- **Regra(s):** `MAT-RPT-01`, `MAT-EVT-01`, `MAT-DIS-01`, `MAT-WO-01`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/[federationId]/matches/_components/matches-engine.ts:2199-2276`
  - `apps/web/app/app/federations/[federationId]/matches/_components/matches-conflicts-view.tsx:180-210, 413-475`
- **Comportamento atual:**
  1. Ao escolher `"Definir Placar Arbitrado"` (`verdict === "custom_score"`), `resolveMatchConflict` (`lines 2219-2222`) define `officialEvents = []`, `officialPenaltiesHome = null` e `officialPenaltiesAway = null`. Em federações `score_goals_assists` / `full_with_cards` (ou em eliminatória decidida nos pênaltis), o árbitro **não consegue** manter/editar gols, cartões, pênaltis nem MOTM — apagando toda a artilharia/disciplina daquela partida e podendo gerar empate sem vencedor em mata-mata!
  2. Nos vereditos `wo_home`, `wo_away` e `wo_double` (`lines 2224-2241`), `resolveMatchConflict` zera `events`, mas **não limpa `stats` nem `motm`** da partida (diferente de `applyOrRequestWalkover:2391-2392`), podendo deixar telemetria/MOTM fantasmas em um jogo encerrado por W.O.
  3. Não existe tratamento diferenciado quando o conflito ocorreu exclusivamente sobre **complementos opcionais (Layer 2)** (ex.: divergência apenas em assistência ou MOTM, com o placar oficial já travado e aceito no fluxo *"Confirmar e complementar"*).
- **Comportamento esperado:**
  - Permitir no veredito `custom_score` editar eventos (gols, `own_goal`, cartões), pênaltis (quando `isKnockoutDecider`) e MOTM partindo opcionalmente de `homeReport` ou `awayReport` como base; limpar `stats = null` e `motm = null` em qualquer veredito de W.O.; e alinhar o escopo de vereditos por papel e para conflitos de Layer 2 conforme **`D2`**.

---

#### `A18-10` — Agendamento (`MatchScheduleDialog`) com strings livres (`"Hoje"`/`"Amanhã"`) e fuso `"BRT"` hardcoded (`PLT-TIM-01`), sem `scheduledAt` UTC nem validação contra prazo da rodada, e bug crítico permitindo ao adversário alterar data/hora e confirmar unilateralmente como `"agreed"`
- **Severidade:** `ALTA`
- **Camada:** `Domínio + UI`
- **Regra(s):** `PLT-TIM-01`, `MAT-RPT-01`, `Premissas #15, #19`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/[federationId]/matches/_components/match-schedule-dialog.tsx:46-81, 145-177, 217-237`
  - `apps/web/app/app/federations/[federationId]/matches/_components/matches-engine.ts:121-128, 2438-2525`
  - `apps/web/app/app/_components/active-federation-dashboard-utils.ts:165-181`
- **Comportamento atual:**
  1. **Bug de confirmação unilateral sobre horário editado:** em `MatchScheduleDialog:66-68`, `canConfirmOpponentProposal` é `true` sempre que `schedule.status === "proposed"` e o proponente foi o outro clube. Se o adversário **alterar** `dateLabel` ou `timeLabel` para um horário completamente diferente e clicar em **`"Confirmar Proposta"`** (`handleSubmit(true)`), `proposeOrConfirmMatchSchedule:2488` aceita `confirmDirectly = true` **pulando a verificação de igualdade (`dateLabel === cleanDate && timeLabel === cleanTime`)** e grava o novo horário diretamente como `status: "agreed"` sem consenso do proponente original!
  2. **Datas em texto livre (`"Hoje"`, `"Amanhã"`, `"Sábado"`) e fuso `"BRT"` hardcoded (`PLT-TIM-01`):** `MatchScheduleProposal` não usa timestamp UTC ISO-8601 (`scheduledAt`), tornando `"Hoje"` incorreto no dia seguinte e impedindo ordenar jogos por data real ou validar contra `[opensAt, extendedClosesAt ?? closesAt]`. `match-schedule-dialog.tsx:152` hardcoda `"Horário (BRT)"` e `formatAuditTimestampBr` (`active-federation-dashboard-utils.ts:165-181`) hardcoda `timeZone: "America/Sao_Paulo"` sem ano (`dd/MM HH:mm`).
  3. **`serverRoom` hardcoded:** pré-preenche `"PES6J Brasil • Sala Legacy #04"` ignorando `Federation.connectionType` (`Premissa #19`).
- **Comportamento esperado:**
  - Persistir `scheduledAt` em UTC ISO-8601 (`Z`) usando inputs reais de data/hora exibidos no `Federation.timezone` (e/ou fuso do usuário com indicação explícita) e validando que `scheduledAt` não está no passado nem fora da janela aberta da rodada (ver **`D5`**).
  - Separar claramente na UI **"Aceitar proposta de [Adversário]"** (habilitado apenas quando data/hora não foram alteradas, ou como ação dedicada de 1 clique que aceita exatamente o `proposedScheduledAt`) de **"Enviar contraproposta"** (que sempre grava `status: "proposed"` aguardando aceite do outro técnico).
  - Usar `Federation.connectionType` como sugestão padrão de `serverRoom` e incluir ano + `Federation.timezone` na formatação de timestamps de auditoria.

---

#### `A18-11` — Bug de precedência de URL em `useFederationMatches` trava o filtro de competição (impossível voltar para `"Todas"` após entrar com `?competition=`), filtros essenciais fora da URL e ausência de `expectedVersion`/idempotência/estado pendente nas mutações
- **Severidade:** `ALTA`
- **Camada:** `UI + Contrato API`
- **Regra(s):** `estados-de-interface`, `consistencia-e-concorrencia`, `contratos-de-api`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/[federationId]/matches/_components/use-federation-matches.ts:134-137, 266-352, 444-599`
  - `apps/web/app/app/federations/[federationId]/matches/_components/matches-engine.ts:1812-2525`
  - `apps/web/app/app/federations/[federationId]/matches/_components/match-report-dialog.tsx:1100-1122`
  - `apps/web/app/app/federations/[federationId]/matches/_components/match-wo-dialog.tsx:277-285`
  - `apps/web/app/app/federations/[federationId]/matches/_components/match-schedule-dialog.tsx:217-237`
  - `apps/web/app/app/federations/[federationId]/matches/_components/matches-conflicts-view.tsx:491-505`
- **Comportamento atual:**
  1. **Bug real de navegação em `use-federation-matches.ts:134-137, 271-290`:** `liveQueryCompetitionId` faz `searchParams.get("competition") ?? initialCompetitionId`. Quando o usuário abre `/matches?competition=div-1` (ex.: vindo do atalho em `/standings`) e clica no botão **"Todas"**, `syncUrlParams("all", activeTab)` remove `?competition=` da URL — mas `searchParams.get("competition")` passa a ser `null`, fazendo o `?? initialCompetitionId` **reverter imediatamente para `"div-1"`**! O usuário fica **preso** na competição inicial e nunca consegue voltar para `"Todas"`.
  2. **Filtros fora da URL (`estados-de-interface`):** `selectedRoundId`, `statusFilter`, `searchQuery` e `onlyMyClub` vivem em `useState` local (`lines 321-352`), perdendo-se no reload e impossibilitando deep links como `/matches?competition=<id>&tab=calendar&round=10&status=conflict`.
  3. **Ausência de `expectedVersion`, `Idempotency-Key` e proteção anti-duplo clique nas mutações:** embora `MatchFixture` possua `version` e o incremente, nenhuma função do motor valida `expectedVersion` (vulnerável a *Lost Update* quando dois técnicos ou admin+técnico agem em paralelo sobre a mesma partida), e os botões de envio em `MatchReportDialog`, `MatchWoDialog`, `MatchScheduleDialog`, `MatchesConflictsView` e `MatchFixtureCard` não possuem estado `isSubmitting` nem mapeamento de erros por `code`.
- **Comportamento esperado:**
  - Ler o estado ativo estritamente de `searchParams` (sem fallback para `initialCompetitionId` após remoção do parâmetro) e sincronizar `?season=`, `?competition=`, `?tab=`, `?round=`, `?status=`, `?q=` e `?mine=` na URL.
  - Exigir `expectedVersion` (trava otimista retornando `409 VERSION_CONFLICT` com refresh automático) e `Idempotency-Key` em todos os comandos de escrita da Fase 5 (submissão, confirmação, complemento, contestação, veredito, W.O., retificação, abertura/fechamento de rodada), com botões desabilitados em `isSubmitting` e erros mapeados por `code`.

---

#### `A18-12` — Lacunas de Contrato & Esquema de Banco para a Fase 5 (ADR 0005 + `A07`/`A09`/`A15`/`A17`): necessidade de `competition_rounds` de primeira classe, `proofAttachments[]`, `second_yellow`, `CHECK`s SQL e desacoplamento de `/standings`
- **Severidade:** `ALTA`
- **Camada:** `Banco + API + Arquitetura`
- **Regra(s):** `migracoes-e-schema`, `consistencia-e-concorrencia`, `MAT-PRZ-01`, `MAT-EVT-01`, `MAT-DIS-01`, `FIN-SAL-01`, `TRN-EVO-01`
- **Arquivos e linhas:**
  - `packages/database/prisma/schema.prisma:438-585`
  - `docs/adr/0005-series-de-competicoes-partidas-disciplina-e-sala-de-trofeus.md:20-43`
  - `apps/web/app/app/federations/[federationId]/matches/_components/matches-engine.ts:14-17`
  - `apps/web/app/app/federations/[federationId]/matches/_components/use-federation-matches.ts:13-16`
  - `apps/web/app/app/federations/[federationId]/matches/_components/matches-header.tsx:34`
- **Comportamento atual:**
  1. **Ausência de `competition_rounds` na modelagem atual (Prisma + ADR 0005):** hoje apenas `matches.roundNumber` está previsto no ADR 0005. Sem uma tabela dedicada **`competition_rounds`** (`id`, `federationId`, `seasonId`, `competitionId`, `stageId`, `roundNumber`, `label`, `opensAt`, `closesAt?`, `graceEndsAt?`, `extendedClosesAt?`, `status`: `pending | open | grace | extended | closed`, `closedAt?`, `payrollBilledAt?`, `trainingProcessedAt?`, `version`, `@@unique([stageId, roundNumber])`), a linha do tempo formal da `MAT-PRZ-01` (inclusive prorrogação única `extend_once` sem empurrar rodadas futuras, rodada manual com `closesAt = null`, e disparo idempotente de folha `FIN-SAL-01` + treinos `TRN-EVO-01` por divisão) ficaria fragmentada e propensa a inconsistência entre partidas da mesma rodada.
  2. **Campos e `CHECK`s obrigatórios a incluir na migração da Fase 5:**
     - `matches`: `competitionRoundId?`, `motmPlayerId?`, `technicalStatsJson?`, `outcomeKind` (`CHECK` nos 7 valores), `status` (`CHECK` nos 4 valores), `scheduleStatus`, `scheduledAt` (`Timestamptz(3)`), `autoApprovalAt?`, `complementSubmittedAt?`, `complementSubmittedByUserId?`, `rectifiedAt?`, `rectifiedByUserId?`, `version` (`>= 1`), `CHECK (home_club_id <> away_club_id)`, `CHECK (home_score IS NULL OR home_score BETWEEN 0 AND 30)`.
     - `match_reports`: coleção `proofAttachmentsJson` (ou tabela `match_report_attachments` com `screenType` e `classifiedBy`), `reportRole` (`primary | counter | complement`), `motmPlayerId?`, `technicalStatsJson?`, `idempotencyKey` único por `federationId`.
     - `match_events`: `playerId` nullable com `CHECK ((type = 'own_goal') OR (player_id IS NOT NULL))`, `type` incluindo `second_yellow`, `CHECK (minute BETWEEN 1 AND 120)`.
     - `match_conflicts`: `scope` (`official | optional_complement`), `verdict`, `officialEventsJson?`, `resolvedByUserId?`, `justification`.
     - `player_suspensions`: `reason` incluindo `second_yellow`, `CHECK (matches_required >= 1 AND matches_served >= 0 AND matches_served <= matches_required)`.
  3. **Acoplamento transversal entre rotas no frontend:** `/matches/_components/*` importa diretamente tipos e motores de `/standings/_components/cup-engine.ts` (`matches-engine.ts:14-17`, `use-federation-matches.ts:13-16`, `matches-header.tsx:34`), violando o isolamento por rota.
- **Comportamento esperado:**
  - Formalizar `competition_rounds` + tabelas de partidas/disciplina com `CHECK`s SQL e índices multi-tenant (`[federationId, seasonId, ...]`) na migração da Fase 5 (e atualizar ADR 0005 na execução).
  - Extrair tipos e contratos compartilhados de competições/partidas para `apps/web/types/{competitions,matches}.ts` e `apps/web/lib/matches.api.ts`, eliminando imports entre rotas irmãs.

---

### MÉDIA

#### `A18-13` — KPIs, badges e rótulos enganosos em `computeMatchesKpiSummary`, `MatchesHeader`, `MatchesApprovalsView` e `MatchFixtureCard`
- **Severidade:** `MÉDIA`
- **Camada:** `Domínio + UI`
- **Regra(s):** `estados-de-interface`, `MAT-PRZ-01`, `MAT-WO-01`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/[federationId]/matches/_components/matches-engine.ts:2958-2970`
  - `apps/web/app/app/federations/[federationId]/matches/_components/matches-header.tsx:149-154, 330, 446-455`
  - `apps/web/app/app/federations/[federationId]/matches/_components/match-fixture-card.tsx:198-206`
  - `apps/web/app/app/federations/[federationId]/matches/_components/matches-approvals-view.tsx:52-55`
- **Comportamento atual:**
  1. **Progresso `%` enganoso sob `"Todas"` (`matches-engine.ts:2960-2969`):** quando `selectedCompetitionId === "all"`, o KPI 1 exibe o título `"Rodada em Curso"` + `Rodada 11`, mas calcula o percentual como `confirmedCount / matches.length` sobre **todas** as rodadas passadas + futuras + copas (exibindo p.ex. `48%` quando `Rodada 11` ainda tem `0%` concluído!). Além disso, `Object.keys(currentLeagueRoundByDivisionId)[0]` pega cegamente a 1ª divisão mesmo se o clube do usuário estiver na Série B em outra rodada ou se só houver copas.
  2. **W.O. pendente disfarçado de W.O. oficial (`match-fixture-card.tsx:198-206`):** quando `match.status === "pending_approval"` e `match.outcomeKind === "wo_home"`, o badge do card exibe `"W.O. (Mandante)"` em vez de `"W.O. Pendente"`, confundindo solicitação pendente com punição já homologada.
  3. **Copy estática ignorando `approvalMode: "manual"`:** `MatchesHeader:330` exibe sempre o selo `"Auto-aprova {autoApprovalHours}h"` e `MatchesApprovalsView:52-55` sempre diz *"Quando o prazo de auto-aprovação encerra sem divergência, o placar é homologado automaticamente"*, mesmo quando `policy.approvalMode === "manual"` (onde deveria mostrar `"Aprovação Manual"` e explicar que a fila aguarda revisão do admin).
  4. **Badge inconsistente na aba Calendário (`matches-header.tsx:149-154`):** enquanto `Agenda`, `Aprovações` e `Conflitos` mostram contadores de **pendências/ações**, `Calendário` exibe `totalMatches` (todos os jogos da temporada), criando ruído visual de alerta.
- **Comportamento esperado:**
  - Calcular o KPI `"Rodada em Curso"` exclusivamente sobre os jogos da rodada ativa (ou rotular explicitamente `"Temporada • X% concluída"` no escopo `"Todas"`), priorizando a divisão do clube do usuário quando aplicável.
  - Exibir `"W.O. Pendente"` quando `status === "pending_approval"` com `isWalkoverRequest`, adaptar selos/subtítulos para `approvalMode: "manual"`, e restringir badges de alerta nas abas a contadores acionáveis (ou diferenciar visualmente o total de jogos).

---

#### `A18-14` — Vazamento de `averageOvr` e elenco sob `hidePreDrawnRoster` (`FED-MEM-02`), identidade do ator hardcoded sem `useAuthStore` e lacunas de navegação (`/squad?club=` e `selectFederation` no botão `"Painel"`)
- **Severidade:** `MÉDIA`
- **Camada:** `UI + Segurança`
- **Regra(s):** `FED-MEM-02`, `Premissa #20`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/[federationId]/matches/_components/matches-my-agenda-view.tsx:338, 414`
  - `apps/web/app/app/federations/[federationId]/matches/_components/match-detail-sheet.tsx:412, 430`
  - `apps/web/app/app/federations/[federationId]/matches/_components/use-federation-matches.ts:207, 250-264`
  - `apps/web/app/app/federations/[federationId]/matches/_components/matches-header.tsx:214-224`
- **Comportamento atual:**
  1. `MatchesMyAgendaView:338, 414` e `MatchDetailSheet:412, 430` exibem `averageOvr` dos clubes incondicionalmente, e `getClubMatchRoster` expõe o elenco de qualquer clube — violando `FED-MEM-02` (Premissa #20) caso um clube vago esteja sob `hidePreDrawnRoster = true` em `balanced_auto + pre_deploy`.
  2. `useFederationMatches:207` usa `activeScenario?.currentUser.name ?? "Você (Técnico)"` em vez do usuário autenticado real (`useAuthStore` / payload da API).
  3. Em `MatchesHeader:214-224`, o botão `"Painel"` usa `<Link href="/app">` sem chamar `selectFederation(federationId)` (diferente do breadcrumb), podendo abrir o Dashboard de outra federação ativa (`A17-15`). Além disso, ao inspecionar uma partida em `MatchDetailSheet`, não há atalho para abrir o elenco (`/squad?club=<id>`) ou o Raio-X dos clubes.
- **Comportamento esperado:**
  - Aplicar `shouldMaskClubRoster` no backend (retornando `averageOvr: null` e ocultando elenco de clubes vagos mascarados) e consumir identidade real do ator autenticado.
  - Sincronizar `selectFederation` no botão `"Painel"` e adicionar links diretos para `/squad?club=<id>` no cabeçalho dos clubes dentro do `MatchDetailSheet`.

---

#### `A18-15` — Problemas de acessibilidade (`role="alert"` inalcançável, falta `aria-describedby`, `aria-label` ambíguo na remoção de eventos e falta `DialogTitle` fallback) e recálculo duplicado de `buildCupStandingsView`
- **Severidade:** `MÉDIA`
- **Camada:** `UI + Performance`
- **Regra(s):** `estados-de-interface`, `.claude/rules/frontend.md`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/[federationId]/matches/_components/match-report-dialog.tsx:955, 1072-1110, 1138`
  - `apps/web/app/app/federations/[federationId]/matches/_components/match-schedule-dialog.tsx:180-188, 250`
  - `apps/web/app/app/federations/[federationId]/matches/_components/match-wo-dialog.tsx:250-264, 300`
  - `apps/web/app/app/federations/[federationId]/matches/_components/use-federation-matches.ts:230-264`
  - `apps/web/app/app/federations/[federationId]/matches/_components/match-detail-sheet.tsx:118-126`
- **Comportamento atual:**
  1. Em `MatchReportDialog:1073, 1107`, o botão de envio fica `disabled={validationIssues.length > 0}` — impedindo o clique que dispararia `setHasAttemptedSubmit(true)`, o que torna `role="alert"` inalcançável para todos os erros de `validationIssues`! Além disso, nenhum campo com erro (`contest-reason`, `schedule-date`, `wo-reason`, `verdict-reason-*`) possui `aria-describedby` nem `aria-invalid` ligados à mensagem de erro.
  2. Em `MatchReportDialog:955`, o botão de remover evento tem `aria-label={`Remover evento de ${ev.playerName}`}` — ambíguo quando o mesmo atleta marcou 2 gols ou gol + cartão (deve incluir tipo e minuto).
  3. `MatchScheduleDialog:250`, `MatchWoDialog:300` e `MatchReportDialog:1138` não fornecem `<DialogTitle className="sr-only">` quando o modal está fechando (`match === null`), diferentemente de `MatchDetailSheet:597`.
  4. Em `useFederationMatches:230-264`, `buildFederationCompetitionOptions` chama `buildCupStandingsView` para todas as copas e `buildFederationMatchesDataset` chama `buildCupStandingsView` **novamente** para cada copa (duplicando toda a simulação); e `MatchDetailSheet:118-126` executa `getClubMatchRoster` sem memoização a cada render.
- **Comportamento esperado:**
  - Ligar mensagens de erro por `aria-describedby` + `aria-invalid` + foco no primeiro campo inválido no submit (sem bloquear anúncio acessível dos erros de validação), qualificar `aria-label` da remoção de evento com tipo e minuto, manter `DialogTitle` acessível na transição de fechamento e consumir DTOs leves/paginados da API na Fase 5 sem simulação cliente.

---

#### `A18-16` — Suíte `matches-engine.test.ts` desconectada do `pnpm test` (`apps/web` sem script `test`), cristalizando bug de privilégio de `commissioner` e sem cobertura de hooks, store ou componentes
- **Severidade:** `MÉDIA`
- **Camada:** `Testes (Frontend)`
- **Regra(s):** `testing-mandatory`, `padroes-de-teste`, `rastreabilidade-de-regras`
- **Arquivos e linhas:**
  - `apps/web/package.json:6-13`
  - `apps/web/app/app/federations/[federationId]/matches/_components/matches-engine.test.ts:1-579` *(especialmente `lines 448-514`)*
- **Comportamento atual:**
  1. `apps/web/package.json` não possui script `"test"`, portanto `pnpm test` nunca executa `matches-engine.test.ts` (mesmo achado de `A17-17`).
  2. `matches-engine.test.ts:448-514` **cristaliza a violação de `MAT-AUT-01`**: testa positivamente que um `commissioner` sem clube pode submeter súmula em partida de terceiros.
  3. Os testes não citam IDs de regra (`MAT-RPT-01`, `MAT-EVT-01`, `MAT-PRZ-01`, `MAT-WO-01`, `MAT-DIS-01`, `MAT-AUT-01`, `MAT-RET-01`), não cobrem `registerMode` (`winner`/`admin`), `approvalMode: "manual"`, 3 camadas de comparação, `"Confirmar e complementar"`, `second_yellow`, `own_goal` com `playerId: null`, bloqueio de `wo_double` em mata-mata, retificação nem os 15 componentes/hook/store de `/matches`.
- **Comportamento esperado:**
  - Integrar testes do frontend ao `pnpm test`, corrigir o teste de `commissioner` para rejeitar gestão de terceiros (`MAT-AUT-01`), e cobrir com testes unitários/integração (com IDs de regra nos títulos) todas as regras de domínio, hook, clientes de API e estados assíncronos dos componentes da Fase 5.

---

### BAIXA

#### `A18-17` — Acoplamentos residuais a arquivos do Wizard/Dashboard e tipo morto `"assist"` em `MatchEventType`
- **Severidade:** `BAIXA`
- **Camada:** `UI + Organização`
- **Regra(s):** `frontend-nextjs-ui`, `typescript-e-modelagem`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/[federationId]/matches/_components/match-wo-dialog.tsx:17`
  - `apps/web/app/app/federations/[federationId]/matches/_components/matches-header.tsx:33`
  - `apps/web/app/app/federations/[federationId]/matches/_components/matches-conflicts-view.tsx:22`
  - `apps/web/app/app/federations/[federationId]/matches/_components/match-detail-sheet.tsx:30`
  - `apps/web/app/app/federations/[federationId]/matches/_components/matches-engine.ts:28`
- **Comportamento atual:**
  1. `MatchWoDialog:17` importa `formatCompactCurrencyAmount` de `../../../new/finances/_components/finances-types` (Wizard); `MatchesHeader:33` importa `RESULT_DETAIL_LABELS` de `../../../new/market/_components/operations-types`; `MatchesConflictsView:22` e `MatchDetailSheet:30` importam `formatAuditTimestampBr` de `../../../../_components/active-federation-dashboard-utils` (que hardcoda `America/Sao_Paulo` e omite o ano).
  2. `MatchEventType` (`matches-engine.ts:28`) declara `"assist"`, mas nenhum código emite, valida ou renderiza evento `type: "assist"` (assistências ficam em `relatedPlayerName` no evento `goal`, enquanto `EventBadge` retorna `null` para `"assist"`).
- **Comportamento esperado:**
  - Mover formatadores de moeda/data com `timezone` e labels de domínio para `apps/web/lib/formatters.ts` e `apps/web/types/matches.ts`, e alinhar `MatchEventType` estritamente ao conjunto efetivamente persistido (`goal | own_goal | yellow | second_yellow | red`, com assistência em `relatedPlayerId` no evento `goal` — ou contrato único com `match_events` do ADR 0005).

---

## 4. Acoplamentos com Outras Seções

| Destino(s) | Acoplamento Identificado |
| :---: | :--- |
| `A02`, `A11` | `use-review-wizard.ts:1420` apaga `deployedFederation` deixando `/matches` em *"Federação Não Encontrada"* para 100% das federações reais; Dashboard (`federation-matchday-card.tsx` / `buildUpcomingFixtures`) e Header HUD devem consumir jogos reais do módulo `match` e expor atalhos para pendências de aprovação/conflitos/calendário manual em `/matches`. |
| `A05`, `A06`, `A17` | `/matches` importa `cup-engine.ts` diretamente de `/standings/_components/`, omite 100% da Fase 1 de copas (`groups_knockout`/`league_knockout`) e Stage 2 de ligas `points_knockout`, ignora turno único (`single`), e compartilha a modelagem de `CompetitionStage`, `KnockoutTie` (`leg1Score`/agregado/`awayGoalsRule`/`decidedBy`) e início manual de competições (`CMP-CAL-02`). |
| `A07` | `/matches` (aba **Calendário & Rodadas**) é o local operacional oficial das ações manuais de calendário (`CMP-CAL-02`, `MAT-PRZ-01`) e da política de prazos/W.O. (`MAT-WO-01`): requer tabela `competition_rounds` (`opensAt`, `closesAt`, `graceEndsAt`, `extendedClosesAt`, `status`), bloqueio de `wo_double` em `KNOCKOUT`, contador `woSeasonLimit`, suporte a `not_played` e remoção de `BRT` hardcoded (`Federation.timezone`). |
| `A08`, `A15` | Fechamento oficial da rodada da liga/divisão em `/matches` dispara a cobrança automática da folha salarial (`FIN-SAL-01`, isolada por divisão); W.O. unilateral credita `winBonus` e debita `woFineAmount` compulsoriamente (sem `lossPenalty`, sem bônus de gol/clean sheet); retificação (`MAT-RET-01`) exige estorno + relançamento no ledger append-only (`FIN-LED-02`). |
| `A09` | Concretização integral do contrato PES 6 no formulário e motor de súmulas: 2 modos de aprovação (`manual` \| `auto_timed`, sem `auto_immediate`), `registerMode` (`any`/`winner`/`admin`), 3 camadas de comparação + fluxo 1× *"Confirmar e complementar"*, `proofAttachments[]` cobrindo as 3 famílias de telas PES 6 (Placar/Gols/Cartões, 2 prints de Avaliação Individual Mandante+Visitante para Notas `5.0–9.0` & Participação no MVP em `full_with_cards`, e Layer 2 opcional sob `technicalStatsEnabled` default `false` com escanteios), fluxo adaptativo IA-first (`full_with_cards` e `score_and_scorers`) vs placar direto (`score_only`), `own_goal` (`clubId` beneficiado + `playerId: null` ou adversário), `second_yellow`, `motmPlayerId`, `player_suspensions` (`MAT-DIS-01`) e trava estrita de `commissioner` (`MAT-AUT-01`). |
| `A10` | Fechamento oficial da rodada da liga/divisão em `/matches` dispara o avanço das sessões de treino (`TRN-EVO-01`, `closed_round`, isolado por divisão) e ativa/encerra janelas de transferência por `competition_round` (`MKT-TRF-02`). |
| `A12`, `A16` | Mascaramento `hidePreDrawnRoster` (`FED-MEM-02`) sobre `averageOvr` e elenco de clubes vagos em pré-temporada; siglas canônicas PES 6 (`pes6-player.constants.ts`); links diretos `/matches` → `/squad?club=`; crédito de Luva de Ouro ao goleiro real quando Participação/Notas estiverem ativas (fallback: goleiro do `Plano A` Slot 0, `SQD-TAC-01`), sempre excluindo W.O. e `not_played` (`T00` `D4`). |

---

## 5. Dúvidas de Produto Específicas da `A18` (Para Validação)

> Apenas decisões ainda não cobertas pelas Premissas #1–#25 da Seção 3 do plano mestre.

1. **`D1` — Conflito de interesse quando `commissioner` ou `owner`/`admin` participa da partida (`A18-02`, `MAT-AUT-01`):**
   - **(a) Julgamento de conflito do próprio clube:** quando um **`commissioner`** (ou um **`admin`**) comanda um dos dois clubes envolvidos em um conflito aberto, confirmamos **bloquear automaticamente** que ele julgue o próprio confronto (escalando para `owner` ou outro `admin`/`commissioner` neutro; se o `owner` for o único staff existente na federação, apenas o `owner` pode destravar com selo explícito de *auto-arbitragem* em `audit_log`)?
   - **(b) Homologação direta / W.O. oficial no próprio jogo por `owner`/`admin`:** quando um `owner`/`admin` joga pelo próprio clube, ele deve seguir o **fluxo normal de confirmação do adversário** (sem checkbox *"Homologar diretamente"* nem W.O. unilateral instantâneo no próprio jogo, reservando a intervenção administrativa apenas se o prazo expirar ou abrir conflito, sempre com justificativa em `audit_log`), ou mantém o bypass direto liberado para `owner`/`admin` inclusive no próprio jogo?

2. **`D2` — Escopo de vereditos na Sala de Arbitragem de Conflitos (`A18-02`, `A18-09`, `MAT-RPT-01`, `MAT-WO-01`, `MAT-AUT-01`):**
   - **(a) Edição completa em `Placar Arbitrado` (`custom_score`):** ao arbitrar um placar customizado em federações com gols/cartões ou em eliminatórias, confirmamos permitir editar também **eventos (gols, `own_goal`, cartões), pênaltis e MOTM** (partindo opcionalmente de um dos dois relatos como rascunho) em vez de zerar todos os eventos como hoje?
   - **(b) `commissioner` aplicando W.O. dentro de um conflito:** como `MAT-AUT-01` proíbe `commissioner` de aplicar W.O. oficial fora de conflitos (e W.O. gera débito financeiro compulsório `woFineAmount` no ledger), **dentro de um conflito aberto** o `commissioner` (quando habilitado) deve ficar restrito a `Validar Mandante / Validar Visitante / Placar Arbitrado` (reservando `W.O.` a `owner`/`admin`), ou pode aplicar veredito `W.O.` ao encerrar um conflito?
   - **(c) Conflitos exclusivamente de Layer 2 (complementos opcionais):** quando o conflito for aberto apenas sobre campos opcionais do fluxo *"Confirmar e complementar"* (assistências, MOTM, estatísticas técnicas ou autor nominal de gol contra, com Layer 1 já travada e aceita), confirmamos que a tela de arbitragem mantém o placar/gols/cartões travados e permite arbitrar somente os campos opcionais divergentes (incluindo *"Homologar sem o complemento divergente"*)?

3. **`D3` — Quando o técnico (`member`) pode clicar em *"Solicitar W.O."* e obrigatoriedade de print (`A18-06`, `MAT-PRZ-01`, `MAT-WO-01`):**
   Hoje `MatchFixtureCard` só mostra `"W.O."` para membros em prazo urgente/expirado, enquanto `MatchesMyAgendaView` e `MatchDetailSheet` mostram `"Solicitar W.O."` em qualquer partida agendada.
   - **Opção A (Recomendada):** liberar `"Solicitar W.O."` para técnicos participantes em qualquer partida de **rodada já aberta** (cobrindo *no-show* em horário combinado no início da rodada, exceto em `registerMode: "admin"`), entrando sempre como solicitação pendente (`pending_approval`, sujeita a contestação do adversário e à regra de `approvalMode`: `manual` ou `auto_timed`).
   - **Opção B:** restringir `"Solicitar W.O."` de técnicos somente após o horário combinado (`scheduledAt` + tolerância) ou dentro da janela crítica/expirada (`closesAt`/`graceEndsAt`).
   - **Complemento (Print de W.O.):** quando um técnico solicita W.O., anexar print da sala/tentativa de contato deve ser **obrigatório apenas se `requireScoreScreenshot === true`** (seguindo a política da federação) ou **sempre obrigatório** em pedidos de W.O. de técnicos?

4. **`D4` — Jogador `SUSPENSO` na súmula (`A18-07`, `MAT-DIS-01`):**
   No PES 6, o jogo não impede fisicamente o técnico de escalar um jogador suspenso — a irregularidade aparece na conferência da súmula/prints.
   - **Opção A (Recomendada):** exibir badge destacado **`SUSPENSO`** ao lado do jogador no seletor de `MatchReportDialog`, **sem impedir o lançamento** caso ele tenha de fato jogado/marcado/recebido cartão na partida real — disparando automaticamente um **alerta de escalação irregular** visível no card/súmula e na fila de pendências de `owner`/`admin` para eventual aplicação de punição/W.O. disciplinar.
   - **Opção B:** bloquear a seleção de jogadores suspensos nos seletores da súmula.

5. **`D5` — Fechamento oficial da rodada (folha + treinos por divisão) e regras do Agendamento (`A18-05`, `A18-10`, `CMP-CAL-02`, `FIN-SAL-01`, `TRN-EVO-01`):**
   - **(a) Gatilho de fechamento da rodada da divisão:** quando o **último jogo pendente** de uma rodada de liga/divisão for homologado (sem pendências nem conflitos abertos), confirmamos que o **fechamento oficial da rodada** (disparando automaticamente a cobrança da folha salarial `FIN-SAL-01` e o avanço dos treinos `TRN-EVO-01` isoladamente para aquela divisão, além de liberar a próxima rodada se `autoOpenNextRound = true`) ocorre **automaticamente** — mantendo no painel admin de `/matches` apenas um botão de contingência/fechamento forçado para casos de exceção — ou prefere que o admin clique manualmente em *"Fechar Rodada"* mesmo quando 100% dos jogos já terminaram?
   - **(b) Janela válida e contraproposta no Agendamento (`MatchScheduleDialog`):** confirmamos validar `scheduledAt` (UTC, exibido no `Federation.timezone`) dentro da janela da rodada (`[opensAt, extendedClosesAt ?? closesAt]`, quando houver `closesAt`), permitindo que o adversário **aceite exatamente a proposta original** (`agreed`) ou **envie uma contraproposta** (`proposed`, nunca alterando data/hora e gravando `"agreed"` unilateralmente)?

---

## 6. Decisões Validadas

> **Validado pelo dono do produto em 2026-12-23.** Todas as diretrizes abaixo entram como especificação fechada para o `docs/ai/plano-conserto.md`, compõem a **Premissa #26** do plano mestre, **retificam explicitamente `A09` e `A17`** quanto à entrada de **Notas Individuais (`5.0–9.0`) e Participação em Campo no MVP** via fluxo **IA-first**, e atualizam `docs/ai/catalogo-de-regras.md`, `docs/ai/produto-e-dominio.md`, `docs/adr/0005-*.md` e `.agents/rules/domain-pes6-legacy.md`.

### 0. Diretriz Transversal de Produto — Extração por IA como Feature Base do MVP, Inclusão de Notas Individuais & Participação em Campo e Fluxo IA-First (`A09`, `A17`, `A18`, `MAT-RPT-01`, `FIN-PRZ-01`)

- **IA como pilar nativo do registro de súmulas (`MatchReportDialog` IA-first):** a aplicação nasce com extração por IA totalmente utilizável desde o **MVP** como **primeiro ato do fluxo de registro** — sem a pretensão de exigir preenchimento manual braçal como caminho padrão. O fluxo oficial segue o modelo **`IA pré-preenche → revisão humana → envio`**: o técnico sobe ou cola os prints pós-jogo do PES 6, a IA lê as imagens, cruza os nomes truncados do jogo contra os elencos reais cadastrados dos dois clubes e pré-preenche automaticamente todos os seletores e campos (placar, pênaltis, eventos, seletor de MOTM, participação em campo, notas individuais e estatísticas técnicas). Todos os campos permanecem 100% editáveis para correção rápida e o preenchimento manual continua disponível como *fallback* discreto.
- **Revisão explícita de escopo (retificando `A09` e `A17`):** como a extração por IA já integra o MVP, **Notas Individuais (`5.0–9.0`, desconsiderando `"-"` na média)** e **Participação em Campo (titulares + reservas que atuaram)** entram no **escopo do MVP** em vez de ficarem postergadas para fase futura:
  - **Vinculação ao `resultDetailLevel` (Passo 04A):** habilitadas exclusivamente no modo **Completo (`full_with_cards`, Recomendado)**, onde o organizador define em **3 estados** se a captura de Notas & Participação está **`Desligado`**, **`Opcional`** ou **`Obrigatório`** — tornando-se **automaticamente `Obrigatório`** quando a federação ativa o prêmio opcional **`Maior Nota Média`** em `FIN-PRZ-01` (Passo 03). Permanecem desativadas/ocultas em `score_and_scorers` e `score_only`.
  - **Preenchimento híbrido:** preenchidas primariamente via IA a partir dos 2 prints da tela de **Avaliação Individual** do PES 6 (Mandante + Visitante), mantendo edição e preenchimento manual liberados como fallback.
  - **Reconciliação direta com `A17` (`/standings` no MVP):** quando ativas na federação, passam a alimentar no próprio MVP:
    1. a **5ª aba `/standings/mvp`** já nascendo com alternador **`Mais MOTMs | Nota Média`** e duas premiações opcionais distintas em `FIN-PRZ-01` (**`Mais MOTMs`** por decisividade, absoluto sem corte mínimo; **`Maior Nota Média`** por constância `5.0–9.0`, com corte mínimo de jogos);
    2. **`Jogos (J)` reais** por atleta de linha e médias exatas (`G/J`, `A/J`) — preservando o comportamento de totais absolutos / *"Jogos do Clube"* apenas em ligas sem coleta de notas/participação;
    3. o **goleiro real** que atuou na partida na **Luva de Ouro** — deixando o goleiro titular do `Plano A` (Slot 0; fallback maior OVR) como *fallback* para ligas sem notas/participação;
    4. **detecção automática de escalação irregular de atleta suspenso em campo**, mesmo quando o atleta não gerou nenhum evento (gol, assistência ou cartão).

#### 0.1. Composição do `MatchReportDialog` (UX IA-First), Mapeamento Oficial das 3 Telas do PES 6 e Guia Visual Embutido
- **Dinâmica do modal em duas etapas (base inicial passível de refinamento fino na UI):**
  1. **Entrada orientada a prints (slots claros + colagem livre):** o modal abre exibindo os slots visuais correspondentes ao que a federação configurou (indicando explicitamente o que cada tela preenche e destrava na liga), permitindo que o técnico cole (`Ctrl+V`) ou arraste **todos os prints de uma vez** na área de upload — cabendo à IA identificar automaticamente qual imagem corresponde a qual slot e marcar o status de preenchimento (`✓`). Caso falte alguma tela exigida pela liga (ex.: enviou Notas do Mandante, mas esqueceu Notas do Visitante), o modal sinaliza imediatamente antes da submissão. Um atalho discreto **`"Preencher manualmente"`** permanece disponível como fallback.
  2. **Revisão organizada em abas:** após a extração pela IA, os dados pré-preenchidos são apresentados em abas de conferência (ex.: **`Placar & Eventos | Notas & Participação | Estatísticas`**, exibindo apenas as ativas na liga) para revisão rápida e edição pontual nos seletores antes de confirmar.
- **Mapeamento oficial das telas do PES 6 e dados extraídos pela IA (`proofAttachments[]`):**
  1. **Placar, Gols, Assistências e Cartões**
     - *Caminho pós-jogo:* `Fim de Jogo → Detalhes da Partida (Match Details) → aba Gols/Cartões (L1 / R1)` *(mantendo compatibilidade/classificação automática em `proofAttachments[]` também para variações de telas/patches como `Result`, `Scorer(s)`, `Card record`, `Game history` e `Total shots on goal`, bem como condensação das 3 linhas de `second_yellow` e geração determinística de `own_goal` `playerId: null`)*.
     - *Dados extraídos pela IA:* Placar final (e pênaltis, se houver), Autores dos gols (incluindo `own_goal`), Assistências, Cartões (`yellow`, `second_yellow`, `red`).
     - *Regra operacional:* Alimenta todo o **Layer 1 oficial** em 1 print (ou nos prints equivalentes conforme o patch).
  2. **Avaliação Individual — Mandante e Visitante (Notas & Participação)**
     - *Caminho pós-jogo:* `Fim de Jogo → Avaliação Individual (Individual Rating) → alternar clubes (L1 / R1)`.
     - *Dados extraídos pela IA:* Lista completa de titulares e reservas que jogaram (`Jogos (J)`), Goleiro real (Luva de Ouro), Notas individuais (`5.0–9.0`, desconsiderando `"-"` na média), MOTM (estrela/destaque) e Verificação de atleta suspenso em campo.
     - *Regra operacional:* **Exige 2 prints** (1 do Mandante e 1 do Visitante), pois o PES 6 exibe um clube por vez nessa tela.
  3. **Estatísticas da Partida (Layer 2 / Opcional)**
     - *Caminho pós-jogo:* `Fim de Jogo → Detalhes da Partida (Match Details) → aba Estatísticas (Match Stats)`.
     - *Dados extraídos pela IA:* Posse de bola, Finalizações, Chutes no gol, Faltas e **Escanteios** (`cornersHome`/`cornersAway` adicionados a `technicalStatsJson`).
     - *Regra operacional:* Slot exibido/exigido somente se a federação habilitar complementos de Layer 2.
- **Guia visual embutido no modal (`"Qual tela printar?"` / ícone `?` por slot):** gatilho leve diretamente no `MatchReportDialog` exibindo:
  1. imagem de referência da tela exata do PES 6 destacando os trechos lidos pela IA;
  2. caminho passo a passo dentro do menu pós-jogo em **Português e Inglês** (cobrindo os principais patches), com lembrete explícito de usar **`L1 / R1`** para capturar os dois times na tela de Avaliação Individual;
  3. **valor entregue à liga:** explicação direta de quais rankings e premiações aquela tela alimenta, reforçando o incentivo à riqueza de dados.

#### 0.2. Adaptação do `MatchReportDialog` por `resultDetailLevel`, Independência de `requireScoreScreenshot` & Transparência Automática das Regras (`A02`, `A09`, `A17`, `A18`)

- **Separação clara entre coleta (`resultDetailLevel`) e exigência de prova (`requireScoreScreenshot`) + adaptação automática do modal:**
  1. **`full_with_cards` (*Completo — Recomendado*):**
     - *Dados pedidos na súmula (Layer 1 + eventos):* Placar (e pênaltis), gols (`own_goal`), assistências, cartões (`yellow`, `second_yellow`, `red`) e **MOTM**.
     - *Notas Individuais (`5.0–9.0` + Participação):* configurável em **3 estados** (**`Desligado`**, **`Opcional`** ou **`Obrigatório`** — travando automaticamente em **`Obrigatório`** se o prêmio **`Maior Nota Média`** estiver ativo em `FIN-PRZ-01`).
     - *Comportamento do `MatchReportDialog`:* **IA-first** (mesmo quando `requireScoreScreenshot = false`), com revisão nos seletores e atalho manual como fallback.
  2. **`score_and_scorers` (*Placar + Marcadores* — revisando o escopo intermediário do Passo 04A antes chamado `score_goals_assists`):**
     - *Dados pedidos na súmula (Layer 1):* **Placar + autores dos gols (`own_goal`)** — **não pede cartões, assistências nem MOTM**.
     - *Notas Individuais (`5.0–9.0`):* **Desativado**.
     - *Comportamento do `MatchReportDialog`:* **IA-first** (1 print de *Detalhes da Partida* resolve tudo rapidamente), com atalho manual visível. *(Em `/standings`, exibe apenas `Tabela`, `Artilharia` e `Luva de Ouro`, ocultando `Assistências`, `Disciplina` e `Craque / MOTM`.)*
  3. **`score_only` (*Só Placar*):**
     - *Dados pedidos na súmula (Layer 1):* Apenas **placar** (e pênaltis, se houver) — não pede eventos nem MOTM.
     - *Notas Individuais (`5.0–9.0`):* **Desativado**.
     - *Comportamento do `MatchReportDialog`:* **Placar direto em tela única** (sem fluxo IA-first obrigatório) — abre direto nos inputs de placar + área de print (obrigatória ou opcional conforme `requireScoreScreenshot`). A IA atua no máximo como conveniência **não bloqueante** se o técnico colar o print antes de digitar; se já digitou o placar e anexou a prova, libera o envio imediatamente sem esperar resposta da IA (evitando latência e custo desnecessário).
  - **Chaves independentes:**
    - `requireScoreScreenshot` controla **exclusivamente a validação** (bloquear ou não o envio sem print anexado), sem desligar os dados do `resultDetailLevel` escolhido nem desativar a extração por IA nos modos `full_with_cards` e `score_and_scorers`.
    - **Layer 2 (Estatísticas extras — posse, finalizações, chutes no gol, faltas, escanteios):** permanece sempre habilitável à parte e opcional, sem travar a homologação do placar oficial.
- **Transparência e Visibilidade Automática das Regras de Súmula & Prints (3 pontos de contato obrigatórios, gerados automaticamente pela configuração oficial — sem exigir texto manual na descrição):**
  1. **Card da Federação no Explorar (`/app/federations`, `A02`):** badges compactos auto-gerados:
     - Nível de dados: **`Súmula Completa`**, **`Placar + Gols`** ou **`Só Placar`**;
     - Exigência de prova: **`Prints Obrigatórios`** (quando `requireScoreScreenshot === true`);
     - Extras ativos: **`Notas PES 6`** (quando Notas Individuais/Participação estiverem ativas — `optional` ou `required`).
  2. **Visualização Expandida do Card no Explorar (pré-ingresso, `A02`):** modal/drawer ou página de prévia exibindo seção automática **`"Regras de Súmula & Prints"`** contendo:
     - o que é registrado nas partidas (`resultDetailLevel`, status de Notas Individuais `desligado | opcional | obrigatório` e se há estatísticas de Layer 2);
     - política de prints e telas do PES 6 (prints obrigatórios ou opcionais, inclusive em pedidos de W.O., e quais telas pós-jogo são usadas naquela liga — ex.: *Detalhes da Partida* e *Avaliação Individual — Mandante e Visitante*);
     - fluxo operacional (`registerMode`, aprovação `manual` vs `auto_timed`, prazo de confirmação e regra de expiração).
  3. **Dentro da Federação — Tela/Seção fixa `"Regulamento & Regras da Liga"` (`A02` / `A18`, consulta contínua na navegação interna):** criar e mapear rota/seção própria na sidebar interna da federação (ex.: `/app/federations/[federationId]/rules`) contendo:
     - bloco automático **`"Regras de Súmula, Prints & Arbitragem"`** sempre sincronizado com as configurações vigentes da temporada (nível de dados, obrigatoriedade de prints, prazos, W.O., notas e premiações vinculadas);
     - acesso direto ao **Guia Visual das Telas do PES 6** (mesmo componente do `MatchReportDialog`: miniaturas de referência, caminho nos menus PT-BR e EN e lembrete de `L1/R1` para Mandante + Visitante na Avaliação Individual), permitindo consulta **antes** da 1ª rodada;
     - **Regras Livres do Organizador** (bloco separado exclusivo para combinados externos fora do sistema: servidor `pes.es`/`PES6J`, queda de conexão/lag, conduta em partida e normas da comunidade).

---

### 1. `D1` — Conflito de Interesse em Partidas do Próprio Clube (`A18-02`, `MAT-AUT-01`)
- **(a) Auto-arbitragem em conflitos abertos:** bloqueio automático impedindo que **`commissioner`** ou **`admin`** julgue um conflito envolvendo o próprio clube, escalando a disputa para o `owner` ou outro staff neutro. **Exceção única de destravamento:** apenas quando o `owner` for o único staff existente na federação, ele poderá destravar o julgamento registrando obrigatoriamente marcação explícita de **`auto-arbitragem`** (`isSelfArbitration: true`) no `audit_log`.
- **(b) `owner`/`admin` jogando pelo próprio clube:** adotar o **fluxo normal sem bypass direto** — quando atua pelo próprio clube (exceto sob `registerMode: "admin"`), o `owner`/`admin` envia a súmula como qualquer técnico e aguarda confirmação do adversário (sem checkbox *"Homologar diretamente"* nem W.O. unilateral instantâneo). A intervenção administrativa fica reservada exclusivamente para casos de expiração ou conflito aberto, sempre com justificativa registrada no `audit_log`.

### 2. `D2` — Escopo de Vereditos e Gestão de Provas na Arbitragem de Conflitos (`A18-02`, `A18-09`, `MAT-RPT-01`, `MAT-WO-01`, `MAT-AUT-01`)
- **(a) Placar Arbitrado (`custom_score`):** parte opcionalmente de uma das duas súmulas enviadas como base e permite editar **todos os dados da partida** — eventos (gols, `own_goal`, cartões), pênaltis, MOTM e notas/participação (quando ativos) — em vez de zerar os eventos ao arbitrar um placar customizado.
- **(b) Limite de vereditos do `commissioner`:** restringir o `commissioner` (quando habilitado) aos vereditos **estritamente esportivos** — **`Validar Mandante`**, **`Validar Visitante`** e **`Placar Arbitrado`** — reservando o veredito **`W.O.`** (e a multa financeira correspondente no ledger) exclusivamente a **`owner`/`admin`** (alinhado à separação financeira da `A14`/`A15`).
- **(c) Conflitos exclusivos de Layer 2 (complementos opcionais):** travar os dados oficiais já aceitos (placar, gols e cartões) e arbitrar exclusivamente os complementos opcionais divergentes — incluindo o veredito **`"Homologar sem o complemento divergente"`** para evitar travar a rodada por ausência de prova sobre campo secundário.
- **(d) Solicitação de Provas pelo Árbitro e Armazenamento Completo para Consulta (novo requisito formal — `match_conflict_evidence_requests` / `match_conflict_attachments`):** aplicável a conflitos de Layer 1, Layer 2, contestações de W.O. e denúncias de escalação irregular:
  - painel comparativo exibindo lado a lado **todos os prints originais** enviados nas súmulas divergentes;
  - ação formal do árbitro para **solicitar provas adicionais** aos clubes envolvidos (gerando pendência e notificação vinculadas à disputa);
  - **upload de evidências complementares** por ambos os técnicos enquanto o conflito estiver aberto (prints de detalhes da partida, telas de Avaliação Individual do PES 6, print da sala ou tentativa de contato);
  - **armazenamento persistente, completo e auditável** de todas as provas anexadas (vinculadas ao registro da partida e do conflito, com autor, timestamp e veredito final), mantendo o acervo acessível para consulta posterior pela staff e pelos clubes envolvidos.

### 3. `D3` — Quando o Técnico (`member`) Pode *"Solicitar W.O."* e Exigência de Print (`A18-06`, `MAT-PRZ-01`, `MAT-WO-01`)
- **Momento de liberação (Opção A):** liberar **`"Solicitar W.O."`** para técnicos participantes em qualquer partida de **rodada já aberta** (exceto sob `registerMode: "admin"`), sem exigir agendamento prévio (`scheduledAt`). O pedido entra sempre como solicitação pendente (`pending_approval`), sujeito a contestação do adversário e ao `approvalMode` (`manual` ou `auto_timed`).
- **Exigência de print de prova (sala/tentativa de contato):** obrigatório **apenas quando `requireScoreScreenshot === true`**, permanecendo sempre disponível como anexo opcional quando `false` (e passível de solicitação formal pelo árbitro caso o pedido seja contestado e abra conflito).

### 4. `D4` — Atleta `SUSPENSO` na Súmula & Detecção Ampliada via Participação (`A18-07`, `MAT-DIS-01`)
- **Opção A confirmada:** exibir o badge destacado **`SUSPENSO`** no seletor do `MatchReportDialog` **sem bloquear o lançamento** (refletindo que o PES 6 não impede o técnico de escalar o atleta irregularmente), disparando automaticamente um **alerta de escalação irregular** para o adversário e para a fila administrativa (`owner`/`admin`).
- **Detecção ampliada via Notas/Participação (IA-first):** além do alerta disparado quando um atleta suspenso aparece em eventos (gol, assistência, cartão, MOTM), sempre que **Notas & Participação** estiverem ativas na federação, a listagem de atletas que entraram em campo (extraída pela IA dos prints de Avaliação Individual ou informada manualmente) dispara o **mesmo alerta automático de escalação irregular** caso um suspenso tenha atuado mesmo sem gerar evento. Em modos sem notas ativas, o adversário continua podendo denunciar via conflito anexando o print da tela de Avaliação Individual como prova.

### 5. `D5` — Fechamento Oficial da Rodada & Agendamento Estritamente Opcional (`A18-05`, `A18-10`, `CMP-CAL-02`, `FIN-SAL-01`, `TRN-EVO-01`)
- **(a) Fechamento automático da rodada por divisão:** confirmado que o fechamento oficial da rodada da liga/divisão ocorre **automaticamente** assim que o último jogo pendente daquela rodada for homologado, disparando **`FIN-SAL-01`** (folha salarial) + **`TRN-EVO-01`** (evolução de treinos) isoladamente para aquela divisão (alinhado à `A15`), mantendo o botão manual de `owner`/`admin` apenas como ação secundária de contingência/fechamento forçado auditado.
- **(b) Agendamento 100% opcional com validação obrigatória quando utilizado (`MatchScheduleDialog`):** toda partida nasce aberta na rodada e **pode ser jogada e reportada sem qualquer agendamento prévio**. Entretanto, sempre que o modal de agendamento for utilizado, o sistema aplica integralmente:
  - validação de `scheduledAt` (salvo em UTC ISO-8601 e exibido no `Federation.timezone`) estritamente dentro da janela oficial vigente da rodada, respeitando eventual prorrogação concedida pelo admin (`[opensAt, extendedClosesAt ?? closesAt]`, quando houver `closesAt`);
  - separação explícita entre **`"Aceitar proposta original"`** (`agreed`) e **`"Enviar contraproposta"`** (`proposed`) para impedir alterações unilaterais/acidentais do horário combinado.
