# Micro-Auditoria `A17` — Protótipo Classificação, Copas & Rankings Individuais (`/standings` & `/standings/[ranking]`)

- **Status:** `validado`
- **Trilha:** T4 — Telas Protótipo (Auditoria de Contrato para Nascerem Corretas)
- **Data da auditoria:** 2026-12-23
- **Regime:** Somente leitura de código (zero alterações em código de produção ou migrações)
- **Resumo de achados:** **17 achados** (`5 CRÍTICA` · `7 ALTA` · `4 MÉDIA` · `1 BAIXA`)

---

## 1. Escopo Auditado (Leitura Integral Linha a Linha)

### Frontend — Rota `/standings` & `/standings/[ranking]` (100% dos 23 arquivos)
- `apps/web/app/app/federations/[federationId]/standings/page.tsx`
- `apps/web/app/app/federations/[federationId]/standings/_components/use-federation-standings.ts`
- `apps/web/app/app/federations/[federationId]/standings/_components/standings-page-shell.tsx`
- `apps/web/app/app/federations/[federationId]/standings/_components/standings-header-nav.tsx`
- `apps/web/app/app/federations/[federationId]/standings/_components/standings-competition-switcher.tsx`
- `apps/web/app/app/federations/[federationId]/standings/_components/standings-engine.ts` (+ `.test.ts`)
- `apps/web/app/app/federations/[federationId]/standings/_components/cup-engine.ts` (+ `.test.ts`)
- `apps/web/app/app/federations/[federationId]/standings/_components/standings-league-table.tsx`
- `apps/web/app/app/federations/[federationId]/standings/_components/standings-insights-panels.tsx`
- `apps/web/app/app/federations/[federationId]/standings/_components/standings-club-xray-sheet.tsx`
- `apps/web/app/app/federations/[federationId]/standings/_components/recent-form-badges.tsx`
- `apps/web/app/app/federations/[federationId]/standings/_components/recent-form-tooltip-controller.ts` (+ `.test.ts`)
- `apps/web/app/app/federations/[federationId]/standings/_components/cup-overview-section.tsx`
- `apps/web/app/app/federations/[federationId]/standings/_components/cup-groups-grid.tsx`
- `apps/web/app/app/federations/[federationId]/standings/_components/cup-knockout-bracket.tsx`
- `apps/web/app/app/federations/[federationId]/standings/_components/cup-tie-detail-sheet.tsx`
- `apps/web/app/app/federations/[federationId]/standings/[ranking]/page.tsx`
- `apps/web/app/app/federations/[federationId]/standings/[ranking]/_components/individual-ranking-shell.tsx`
- `apps/web/app/app/federations/[federationId]/standings/[ranking]/_components/ranking-podium.tsx`
- `apps/web/app/app/federations/[federationId]/standings/[ranking]/_components/ranking-leaderboard-table.tsx`

### Cruzamentos Verificados (Contratos, Backend, Schema & Acoplamentos)
- Frontend acoplado: `apps/web/app/app/federations/_shared/{federation-invites-store,club-assignment,user-memberships}.ts`, `apps/web/app/app/federations/[federationId]/onboarding/_components/onboarding-mock-data.ts`, `apps/web/app/app/_components/active-federation-dashboard-utils.ts`, `apps/web/app/app/federations/new/competitions/_components/types.ts`, `apps/web/app/app/federations/new/review/_components/use-review-wizard.ts`, `apps/web/app/app/federations/[federationId]/matches/_components/{matches-engine,use-federation-matches,matches-header}.ts`, `apps/web/components/active-federation-provider.tsx`, `apps/web/lib/{federations.api,menu-list,utils}.ts`, `apps/web/package.json`
- Backend & Banco: `apps/api/src/modules/competition/{competition.module.ts,domain/enums/competition.enum.ts,domain/entities/{competition,competition-stage,competition-qualification-rule}.entity.ts,domain/services/competition-stage-compiler.ts,domain/repositories/competition.repository.ts,application/dtos/competition-summary.dto.ts,application/use-cases/list-season-competitions/list-season-competitions.use-case.ts,infrastructure/database/prisma/repositories/prisma-competition.repository.ts}`, `apps/api/src/modules/federation/application/use-cases/get-federation-dashboard/get-federation-dashboard.use-case.ts`, `packages/database/prisma/schema.prisma`
- Documentação & Regras: `docs/ai/{plano-micro-auditoria,produto-e-dominio,catalogo-de-regras}.md`, `docs/adr/0002-modelagem-competicoes-por-stages.md`, `docs/adr/0005-series-de-competicoes-partidas-disciplina-e-sala-de-trofeus.md`, `.agents/rules/estados-de-interface.md`, `.claude/rules/frontend.md`

---

## 2. Conformidades & Pontos Fortes Verificados

- **Arquitetura visual dark gaming e hierarquia de leitura excelentes:** a separação entre `/standings` (Tabela / Copa & Chaves) e `/standings/[ranking]` (sub-rotas dedicadas com pódio Top 3 + tabela detalhada), as barras laterais coloridas nas duas bordas, o Raio-X deslizante do clube (`StandingsClubXraySheet`), o detalhe deslizante do confronto eliminatório (`CupTieDetailSheet`) e o uso consistente de tokens Tailwind v4 (`tabular-nums`, `motion-reduce:*`, contraste AA) formam uma base de UX muito forte para a Fase 5.
- **Validação estrita do parâmetro dinâmico `[ranking]` no Server Component:** `standings/[ranking]/page.tsx:17-19` valida o slug com `isStandingRankingSlug(ranking)` e dispara `notFound()` do Next.js para rotas inválidas.
- **Controlador determinístico de tooltips de forma recente (`recent-form-tooltip-controller.ts`):** máquina de estados pura com `useSyncExternalStore`, troca instantânea (0ms) entre badges vizinhos, proteção contra `leave` obsoleto, injeção de `now`/`schedule`/`cancel` para testes determinísticos e suporte a `Escape`.
- **Preservação de sub-rota na troca global de federação:** `resolveTargetHrefForSwitch` (`user-memberships.ts:156-165`) preserva `/standings` e `/standings/[ranking]` ao alternar federação na Sidebar, limpando `?competition=` da federação anterior.
- **Boas práticas pontuais de acessibilidade:** regiões roláveis de tabelas/chaves possuem `role="region"`, `tabIndex={0}` e `aria-label`; resultados filtrados anunciam contagem via `aria-live="polite"`; abreviações em cabeçalhos de tabela usam `<abbr title="...">`; e `getSafeImageUrl` protege URLs de escudos.

---

## 3. Achados Numerados (`A17-01`–`A17-17`)

### CRÍTICA

#### `A17-01` — Tela 100% mock/client-side desconectada da API real: 100% das federações criadas pelo Deploy real caem em *"Federação Não Encontrada"*, zero endpoints de standings no backend e ausência de `loading.tsx`/`error.tsx`/`not-found.tsx` e isolamento `PLT-TEN-01/02`
- **Severidade:** `CRÍTICA`
- **Camada:** `UI + API + Banco`
- **Regra(s):** `PLT-TEN-01`, `PLT-TEN-02`, `PLT-TEN-03`, `estados-de-interface`, `Premissa #19`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/[federationId]/standings/page.tsx:1, 14-21`
  - `apps/web/app/app/federations/[federationId]/standings/[ranking]/page.tsx:2, 21-29`
  - `apps/web/app/app/federations/[federationId]/standings/_components/use-federation-standings.ts:88-110, 232-235`
  - `apps/web/app/app/federations/[federationId]/standings/_components/standings-page-shell.tsx:86-114`
  - `apps/web/app/app/federations/[federationId]/standings/[ranking]/_components/individual-ranking-shell.tsx:107-130`
  - `apps/web/app/app/federations/_shared/federation-invites-store.ts:352-415`
  - `apps/web/app/app/federations/new/review/_components/use-review-wizard.ts:1414-1420`
  - `apps/web/app/app/_components/active-federation-dashboard-utils.ts:183-218`
  - `apps/api/src/modules/competition/competition.module.ts:1-27`
- **Comportamento atual:**
  1. `standings/page.tsx:14` e `standings/[ranking]/page.tsx:21` resolvem `initialScenario` exclusivamente por `getCatalogOnboardingScenarioById(federationId)` (IDs mock `"1".."6"` de `FEDERATIONS_MOCK_DATA`).
  2. No cliente, `useFederationStandings:89-92` recorre a `resolveFederationScenarioClient`, cujo único fallback para federações criadas é `window.sessionStorage.getItem(WIZARD_STORAGE_KEYS.deployedFederation)` (`federation-invites-store.ts:358`).
  3. Como `use-review-wizard.ts:1420` **apaga** `WIZARD_STORAGE_KEYS.deployedFederation` imediatamente após o deploy real (`A11`), e qualquer acesso em nova aba/sessão tem `sessionStorage` vazio, **100% das federações reais (UUID) exibem a tela bloqueante `"Federação Não Encontrada"`**.
  4. `getFederationCatalogMetadata(federationId)` (`use-federation-standings.ts:233`) também consulta apenas `FEDERATIONS_MOCK_DATA`, retornando `competitions: []` para qualquer UUID real.
  5. No backend, `CompetitionModule` (`competition.module.ts:1-27`) não possui **nenhum controller HTTP** nem use case de leitura de classificação, chaves ou rankings individuais. Além disso, as rotas `/standings` e `/standings/[ranking]` não possuem `loading.tsx`, `error.tsx` nem `not-found.tsx` (ao contrário de `/squad` e `/finances`), nem validação server-side de pertencimento à federação (`PLT-TEN-01`/`PLT-TEN-02`).
- **Comportamento esperado:**
  - Eliminar integralmente a leitura de `onboarding-mock-data`, `FEDERATIONS_MOCK_DATA` e `sessionStorage` em `/standings` e `/standings/[ranking]`.
  - Criar os endpoints autenticados e escopados por tenant (`JwtAuthGuard` + `FederationMemberGuard`, retornando `404 FEDERATION_NOT_FOUND` para não-membros — `PLT-TEN-01/02/03`) em `apps/api` (ou, antes da Fase 5 completa, alimentar o modo pré-temporada a partir de dados reais de competições/clubes/temporada da API — ver **D4** / Premissa #19).
  - Adicionar `loading.tsx`, `error.tsx` e `not-found.tsx` nas rotas `/standings` e `/standings/[ranking]`, tratando os 4 estados assíncronos (`carregando`, `vazio`, `erro por code com retry`, `sucesso`).

---

#### `A17-02` — Violação direta da Premissa #1 (*Zero Playoffs*) e `CMP-ZON-01`: `standings-engine.ts` e `cup-engine.ts` inventam zonas de *"Playoff de Acesso"*, *"Playoff de Permanência"*, *"Playoffs da Copa"* e rebaixamento fictício em liga única
- **Severidade:** `CRÍTICA`
- **Camada:** `Domínio + UI + Testes`
- **Regra(s):** `CMP-ZON-01`, `CMP-FMT-01`, `CMP-QLF-01`, `Premissa #1`, `Premissa #13`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/[federationId]/standings/_components/standings-engine.ts:43-49, 333-505`
  - `apps/web/app/app/federations/[federationId]/standings/_components/cup-engine.ts:1597-1607`
  - `apps/web/app/app/federations/[federationId]/standings/_components/standings-page-shell.tsx:136-137`
  - `apps/web/app/app/federations/[federationId]/standings/_components/standings-engine.test.ts:66-79`
- **Comportamento atual:**
  1. `CompetitionZoneKind` (`standings-engine.ts:43-49`) declara `"promotion_playoff"` e `"relegation_playoff"`.
  2. `buildCompetitionZones` (`standings-engine.ts:333-505`) ignora completamente as regras reais configuradas na competição (`promotionSlots`, `relegationSlots`, destinos e `CompetitionQualificationRule`) e inventa zonas por heurística de `totalClubs`:
     - `line 360`: `hasRelegation = lowerDivision !== null || (isTopDivision && totalClubs >= 6)` → **cria zona de rebaixamento (`Z2`/`Z4`) e `"Playoff de Permanência"` até em federação de liga única**, violando `CMP-ZON-01`;
     - `lines 365-370`: inventa `"Playoff de Permanência"` (`REP`) para `10..15` e `18+` clubes (inclusive com buraco inconsistente em `16–17` clubes);
     - `lines 447-470`: inventa `"Playoff de Acesso"` (`PLAYOFF`) em toda divisão `>= 2`;
     - `lines 383-432`: inventa `G4` para a 1ª copa e `"Pré-Eliminatória / Copa Secundária"` mesmo quando a copa usa `all_federation`, outra faixa de `league_positions` ou não há copa alguma.
  3. `cup-engine.ts:1597-1607` inventa a zona `"Playoffs da Copa"` (`kind: "promotion_playoff"`, `shortLabel: "PLAYOFF"`) em copas `league_knockout`, contrariando `CMP-FMT-01` e a Premissa #1.
  4. `standings-page-shell.tsx:137` mantém a copy `"indicando vagas para copas, acessos, playoffs e rebaixamento"`, e `standings-engine.test.ts:78` fixa o bug em asserção.
- **Comportamento esperado:**
  - Remover integralmente `"promotion_playoff"`, `"relegation_playoff"` e *"Playoffs da Copa"* dos tipos, motores, copy e testes.
  - Projetar zonas **estritamente a partir dos dados persistidos no backend**: (a) `promotionSlots` + `promotionDestination` (zero na 1ª divisão/liga única); (b) `relegationSlots` + `relegationDestination` (zero na última divisão/liga única); (c) avanço `Top N → Mata-Mata Final` em ligas `points_knockout`; e (d) regras `CompetitionQualificationRule` com `sourceType = 'league_positions'` apontando para aquela liga (distinguindo `initial` vs `knockout_bye`). (Sobre posições com múltiplos destinos simultâneos, ver **D3**.)

---

#### `A17-03` — Incompatibilidade estrutural de `cup-engine.ts` e UI de Copas com `CMP-FMT-01` e `CMP-QLF-01/02/03`: quebra copas de 2 clubes, amputa chaves acima de 16, ignora `groupsCount`/`advancePerGroup`/`groupStageMatchFormat`/`leagueStageQualifiers`/`thirdPlaceMatch`/`knockout_bye`/`SKIP` e inventa repescagem não configurada
- **Severidade:** `CRÍTICA`
- **Camada:** `Domínio + UI`
- **Regra(s):** `CMP-FMT-01`, `CMP-QLF-01`, `CMP-QLF-02`, `CMP-QLF-03`, `Premissa #2`, `Premissa #14`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/[federationId]/standings/_components/cup-engine.ts:233-297, 504-540, 862-955, 1390-1795`
  - `apps/web/app/app/federations/[federationId]/standings/_components/cup-overview-section.tsx:582-642`
  - `apps/web/app/app/federations/[federationId]/standings/_components/cup-groups-grid.tsx:218-220`
  - `apps/web/app/app/federations/[federationId]/standings/_components/cup-knockout-bracket.tsx:148-158, 370-465`
  - `apps/web/app/app/federations/[federationId]/onboarding/_components/onboarding-mock-data.ts:36-50, 712-732`
- **Comportamento atual:**
  1. **Quebra copas de 2 clubes (Supercopa — Premissa #2/#14):** `getCupParticipatingClubs:251` força `Math.max(4, cup.totalSlots)` (transformando uma Supercopa de 2 times em 4 times com Semifinais!); e `cup-overview-section.tsx:599-637` exibe `Mata-Mata` (`knockoutLegs`) e `Disputa 3º lugar` mesmo em copas de 2 times (que pela Premissa #14 só possuem `finalLegs`).
  2. **Teto hardcoded de 16 clubes e descarte silencioso fora de potência de 2 (`CMP-FMT-01`):** `buildKnockoutBracket:916-920` e mata-mata direto (`line 1713`) impõem `Math.min(16, highestPowerOfTwoAtMost(...))` (e `league_knockout:1703` impõe `Math.min(8, ...)`). Copas de 20, 24, 32, 64 ou 140 clubes têm clubes descartados silenciosamente, não suportam fase preliminar/byes automáticos, e `getRoundNaming:267-297` rotula qualquer fase com `> 8` clubes como `"Oitavas de Final"`.
  3. **Configurações do Wizard ignoradas:**
     - `groupsCount` ignorado (`line 1400` hardcoda `>= 12 ? 4 : 2`);
     - `advancePerGroup` ignorado no cruzamento (`lines 1545-1575` só montam `knockoutSeeds` para `2` ou `4` grupos com `2` classificados — qualquer outra configuração gera `knockoutSeeds = []` ou perde classificados!);
     - `groupStageMatchFormat` ignorado (`lines 1447-1495` sempre simulam ida e volta; `cup-groups-grid.tsx:219` hardcoda `"Turno e Returno"`);
     - `leagueStageQualifiers` ignorado (`lines 1578-1580, 1699-1706` inventam `directSlots` + `playoffEnd`; além disso, o gerador de rodadas das linhas `1615-1627` não é um round-robin Berger válido, repetindo confrontos);
     - `buildOnboardingScenarioFromDeployManifest` (`onboarding-mock-data.ts:712-732`) descarta `groupsCount`, `advancePerGroup`, `knockoutLegs`, `finalLegs`, `awayGoalsRule`, `thirdPlaceMatch` e `qualificationRules` reais do manifesto.
  4. **Zero suporte a `qualificationRules`, `knockout_bye`, `seedingMode`, `CMP-QLF-02` e `CMP-QLF-03`:** `getCupParticipatingClubs:254-262` simplesmente pega os primeiros clubes por divisão e substitui o último pelo clube do usuário; não existe entrada `knockout_bye` na Stage 2 (seeds `1..B` por `priority` + `B+1..N` por campanha da Stage 1), nem estado `skipped` propagado (`CMP-QLF-02`), nem escorregamento de vaga duplicada (`CMP-QLF-03`).
  5. **Invenção de repescagem inexistente:** `buildGroupZones:518-529` inventa automaticamente transferência do 3º colocado do grupo para a segunda copa (`"Repescagem • ${secondaryCup.name}"`), regra que não existe no domínio nem no Wizard.
  6. **Omissão de `thirdPlaceMatch`:** `cup-overview-section.tsx:635` exibe `"Disputa 3º lugar: Sim"`, mas `buildKnockoutBracket` e `CupKnockoutBracket` nunca criam nem exibem o jogo de 3º lugar.
  7. **Bugs de desempate e acumuladores:** (a) sob `awayGoalsRule = true`, empate também em gols fora pula direto para pênaltis (`lines 873-887`), ignorando `extra_time_penalties`; (b) gol na prorrogação (`lines 909-939`) atualiza apenas `goalsFor`/`goalsAgainst` sem atualizar `wins`/`draws`/`losses`, `form`, `recentMatches` nem splits `home`/`away`; (c) `cupEnrichedRows:1765-1792` despeja 100% das estatísticas em `home` e zera `away`; (d) `CupBracketTieCard:148-158` não exibe badge para `decidedBy === "away_goals"`.
- **Comportamento esperado:**
  - Consumir integralmente `CompetitionStage`, `StageGroup`, `StageStanding`, `KnockoutRound` e `KnockoutTie` do backend, suportando `2..140` clubes (incluindo Supercopa de 2 times sem `knockoutLegs`/`thirdPlaceMatch`, fases preliminares/byes, nomes dinâmicos 64-avos/32-avos/16-avos/Oitavas/Quartas/Semifinais/Final e card dedicado para **Disputa de 3º Lugar**), `knockout_bye` com origem visível no seed, badge `Gol Fora` / `W.O.` / `Decisão Admin`, e banner informativo para copas `skipped`.

---

#### `A17-04` — Ausência total de Ligas `points_knockout` (*Fase Classificatória + Mata-Mata Final*), pontuação hardcoded `3-1-0`, `totalRounds` errado em turno único/ligas ímpares e desempates truncados (`CMP-FMT-01`, `CMP-PTS-01`)
- **Severidade:** `CRÍTICA`
- **Camada:** `Domínio + UI`
- **Regra(s):** `CMP-FMT-01`, `CMP-PTS-01`, `Premissa #1`, `Premissa #13`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/[federationId]/standings/_components/standings-page-shell.tsx:141-193`
  - `apps/web/app/app/federations/[federationId]/standings/_components/standings-engine.ts:212, 745-746, 780, 898, 996-1004, 1020-1045`
  - `apps/web/app/app/federations/[federationId]/standings/_components/standings-insights-panels.tsx:617-642`
  - `apps/web/app/app/federations/[federationId]/standings/_components/cup-engine.ts:1508-1519, 1633, 1647, 1662, 1682, 1746-1756`
- **Comportamento atual:**
  1. **Zero suporte à Stage 2 (`KNOCKOUT` — *Mata-Mata Final*) em ligas `points_knockout`:** `StandingsPageShell` trata toda liga como tabela única. Não há alternador `Fase Classificatória ↔ Mata-Mata Final`, nem destaque de zona `Top N → Mata-Mata Final`, nem renderização do chaveamento eliminatório `1º × Nº` (e 3º lugar opcional) configurado no Passo 02 (`Premissa #13`).
  2. **Pontuação `3-1-0` hardcoded em toda a tela:** `standings-engine.ts` e `cup-engine.ts` fixam `wins * 3 + draws` e denominador `played * 3` no cálculo de `%` (aproveitamento), quebrando qualquer competição com `pointsWin / pointsDraw / pointsLoss` customizados (`0..10`, `CMP-PTS-01`).
  3. **`totalRounds` incorreto (`standings-engine.ts:1022`):** calcula sempre `(totalClubs - 1) * 2`, ignorando `matchFormat === 'single'` (dobra o total e corta pela metade a barra de progresso) e errando ligas com número **ímpar** de clubes (`N` clubes ímpares geram `N` rodadas por turno — `2N` em ida e volta — devido à folga por rodada, não `N - 1`).
  4. **Critérios de desempate hardcoded e mutilados:** `DEFAULT_DIVISION_TIEBREAKERS = INITIAL_TIEBREAKERS.slice(0, 6)` (`standings-engine.ts:212`) é exibido fixo em `StandingsBottomInsights:626`, ignorando a ordem configurada na liga e **cortando** `"Menor nº de Cartões Vermelhos"` (`#7`) e `"Sorteio"` (`#8`, obrigatório fixo em último pela `CMP-PTS-01`).
- **Comportamento esperado:**
  - Unificar a renderização por `CompetitionStage` (ADR 0002): ligas `points_knockout` reutilizam o mesmo alternador de etapa (`Fase Classificatória` ↔ `Mata-Mata Final`) e o mesmo componente genérico de chaveamento (`KnockoutBracket`, sem usar o termo "playoff").
  - Receber `pointsWin`, `pointsDraw`, `pointsLoss`, `matchFormat`, `totalRounds` (considerando `single`/`round_trip` e paridade de `clubsCount`) e `tiebreakers[]` completos (incluindo `"Sorteio"` no fim) diretamente do contrato da competição no backend.

---

#### `A17-05` — Ausência dos locais operacionais administrativos obrigatórios mapeados em `/standings` (`CMP-QLF-01`, `CMP-QLF-02`, `CMP-CAL-02`, `MAT-PRZ-01`)
- **Severidade:** `CRÍTICA`
- **Camada:** `UI + API + Domínio`
- **Regra(s):** `CMP-QLF-01`, `CMP-QLF-02`, `CMP-CAL-02`, `MAT-PRZ-01`, `MAT-AUT-01`, `PLT-AUD-01`, `Premissas #9, #14, #15`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/[federationId]/standings/_components/use-federation-standings.ts:132-145`
  - `apps/web/app/app/federations/[federationId]/standings/_components/standings-page-shell.tsx:117-194`
  - `apps/web/app/app/federations/[federationId]/standings/_components/cup-overview-section.tsx:582-642`
  - `apps/web/app/app/federations/[federationId]/standings/_components/standings-header-nav.tsx:180-191`
- **Comportamento atual:**
  1. `useFederationStandings` não expõe sequer o papel do ator (`role`: `owner | admin | commissioner | member`) nem `canManageCompetitions`.
  2. As decisões fechadas em `A06` (Premissa #14) e `A07` (Premissa #15) definiram `/standings` como **local operacional oficial** para gestão de participantes de copas e ponto de atalho administrativo — porém **nenhum controle existe**:
     - **Participantes de Copa (`manual_invite` e contingência inaugural `MANUAL`):** sem painel/modal para `owner`/`admin` escolher e confirmar clubes participantes (`competition_participants` + `audit_log`), nem ação para disparar sorteio `RANDOM` auditável;
     - **Copa pulada (`status = 'skipped'`, `CMP-QLF-02`):** sem banner explicativo informando o motivo do skip (e eventual propagação);
     - **Competições com `startTrigger = 'manual'` (padrão de todas as ligas desde `A07`):** sem botão `"Iniciar Competição"` (para `owner`/`admin`) nem atalho direto para o painel de **Calendário & Rodadas** em `/matches?competition=...&tab=calendar`.
- **Comportamento esperado:**
  - Expor `actorRole` e permissões calculadas no servidor (`canManageCompetitions`: estritamente `owner | admin`, nunca `commissioner` — `MAT-AUT-01`).
  - Renderizar barra/drawer administrativo contextual na competição pendente em `/standings`: (a) *"Definir Participantes"* (`manual_invite` / `MANUAL`), (b) *"Sortear Participantes"* (`RANDOM`), (c) *"Iniciar Competição"* (`startTrigger === 'manual'`, gravando `audit_log`), e (d) atalho *"Gerir Calendário & Rodadas"* levando a `/matches?competition=<id>&tab=calendar`.

---

### ALTA

#### `A17-06` — Desalinhamento severo dos Rankings Individuais com a `A09` (`MAT-RPT-01`, `MAT-EVT-01`, `MAT-DIS-01`, `FIN-PRZ-01`): aba *"Nota PES 6"* adiada do MVP, métricas inexistentes no PES 6, omissão de `second_yellow`, `isAtCardRisk` hardcoded e ausência de adaptação ao `resultDetailLevel`
- **Severidade:** `ALTA`
- **Camada:** `Domínio + API + UI`
- **Regra(s):** `MAT-RPT-01`, `MAT-EVT-01`, `MAT-DIS-01`, `FIN-PRZ-01`, `Premissa #17`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/[federationId]/standings/_components/standings-engine.ts:89-125, 160-200, 1280-1599`
  - `apps/web/app/app/federations/[federationId]/standings/_components/standings-header-nav.tsx:380-415`
  - `apps/web/app/app/federations/[federationId]/standings/_components/standings-insights-panels.tsx:414-475`
  - `apps/web/app/app/federations/[federationId]/standings/_components/cup-overview-section.tsx:107-166`
  - `apps/web/app/app/federations/[federationId]/standings/[ranking]/_components/individual-ranking-shell.tsx:15-48`
  - `apps/web/app/app/federations/[federationId]/standings/[ranking]/_components/ranking-podium.tsx:115-156`
  - `apps/web/app/app/federations/[federationId]/standings/[ranking]/_components/ranking-leaderboard-table.tsx:450-555, 700-845`
- **Comportamento atual:**
  1. **Aba `/standings/ratings` centrada em *"Nota Média PES 6 (`5.0–9.0`)"*:** na `A09` (Premissa #17), ficou decidido que **notas individuais ficam fora do MVP** (adiadas para fase futura), enquanto **`motmPlayerId` (Melhor em Campo / MOTM)** entra nativamente no MVP (com prêmio opcional `Mais MOTMs` em `FIN-PRZ-01`). Hoje toda a aba `ratings`, cards e pódio ranqueiam por `averageRating` como métrica principal e `motmAwards` como detalhe secundário (ver **D1**).
  2. **Métricas fictícias inexistentes no PES 6 e no ADR 0005:**
     - `keyPassesPerMatch` (*"Passes-Chave/J"*, `ranking-leaderboard-table.tsx:491`) — não existe em nenhuma tela do PES 6;
     - `saves` (*"Defesas"*) e `penaltiesSaved` (*"Pên. Def."*, `lines 517-522`) — não existem nas telas do PES 6 nem em `match_events` (ver **D4**);
     - `foulsCommitted` por jogador (`line 547`) — *Result* / `technicalStatsJson` registra faltas do **clube**, não por atleta individual.
  3. **Omissão de `second_yellow` e regras reais de suspensão (`MAT-DIS-01`):**
     - As colunas de disciplina mostram apenas `Amarelos` e `Vermelhos`, omitindo **`2º Amarelo` (`second_yellow`)** (que pela `A09` gera 1 jogo de suspensão e não soma em `yellowCardsThreshold`);
     - `standings-engine.ts:1447` hardcoda `isAtCardRisk: yellowCards === 2 || yellowCards === 5`, ignorando `operationsConfig.yellowCardsThreshold`, `cardCountScope` (`per_competition` vs `federation_wide`) e `cardResetPolicy` (`every_x_rounds` / `each_knockout_phase`), bem como a tabela real `player_suspensions`;
     - `disciplinePoints = yellowCards + redCards * 3` e `fairPlayScore` (`lines 1579-1589`) são fórmulas arbitrárias do mock sem especificação oficial (ver **D2**).
  4. **Nenhuma adaptação ao `resultDetailLevel` da federação:** em federações `score_only` (onde só há placar e `Melhor Goleiro` pela `FIN-PRZ-01`) ou `score_and_scorers` (sem cartões), todas as 5 abas de rankings individuais continuam abertas sem distinguir ausência de jogos de recurso desativado (ver **D5**).
  5. **Exclusão de goleiros da Artilharia/Assistências e falta de regra para `own_goal`:** `standings-engine.ts:1544-1565` exclui `p.position === "GK"` de `topScorers` e `topAssists` (impedindo goleiros artilheiros de falta/pênalti no PES 6 de aparecerem!), e não explicita que eventos `own_goal` (`MAT-EVT-01`) nunca contam como gol do atleta na Artilharia.
- **Comportamento esperado:**
  - Alinhar a 5ª aba ao MVP (**D1**), remover métricas inexistentes no PES 6 (**D4**), incluir coluna/tratamento de `second_yellow` e derivar `Suspenso`/`Pendurado` diretamente de `player_suspensions` + `operationsConfig`, fechar fórmula oficial de Fair Play (**D2**), permitir `GK` na Artilharia/Assistências (filtrando `goals > 0` / `assists > 0` e excluindo `own_goal`), e adaptar a navegação ao `resultDetailLevel` (**D5**).

---

#### `A17-07` — Ausência de Histórico Multi-Temporada (`?season=`) e integração com `CompetitionSeries` / Sala de Troféus (`CMP-TEM-01`, `CMP-SER-01`, `GAM-TRF-01`)
- **Severidade:** `ALTA`
- **Camada:** `UI + API + Domínio`
- **Regra(s):** `CMP-TEM-01`, `CMP-SER-01`, `GAM-TRF-01`, `MAT-RET-01`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/[federationId]/standings/page.tsx:5-7`
  - `apps/web/app/app/federations/[federationId]/standings/[ranking]/page.tsx:6-8`
  - `apps/web/app/app/federations/[federationId]/standings/_components/use-federation-standings.ts:43-65, 307-318`
  - `apps/web/app/app/federations/[federationId]/standings/_components/standings-header-nav.tsx:249-251`
- **Comportamento atual:**
  1. `seasonLabel` é apenas uma badge estática em `StandingsHeaderNav:249-251`. Não existe seletor de temporada (`T1`, `T2`, `T3`...) nem suporte a `?season=<seasonId>` em `/standings` ou `/standings/[ranking]`, divergindo de `/squad` e `/finances` (que já suportam histórico multi-temporada).
  2. Não há estado visual dedicado para temporadas encerradas (`Season.status === 'finished'` — histórico congelado/imutável com campeão coroado, artilheiro/prêmios finais e movimentação efetiva de acesso/descenso), nem exposição de `CompetitionSeries.trophyName` / `trophyAssetUrl` nem vínculo com os `trophies` da competição (ADR 0005).
- **Comportamento esperado:**
  - Suportar `?season=<seasonId>` em `/standings` e `/standings/[ranking]`, adicionando seletor de temporadas no `StandingsHeaderNav`, preservando `?season=` em `buildRankingHref` e exibindo banner de temporada encerrada + troféu oficial da `CompetitionSeries` e campeões/premiados finais (`trophies`).

---

#### `A17-08` — Vazamento potencial de `averageOvr` sob `hidePreDrawnRoster` (`FED-MEM-02`), elenco hardcoded `SUPPLEMENTAL_CLUB_PLAYERS` com siglas não-PES 6 e premissas de OVR `>= 80` (`Premissa #10`)
- **Severidade:** `ALTA`
- **Camada:** `API + Domínio + UI`
- **Regra(s):** `FED-MEM-02`, `SQD-OVR-01`, `Premissa #10`, `Premissa #20`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/[federationId]/standings/_components/standings-league-table.tsx:464-468`
  - `apps/web/app/app/federations/[federationId]/standings/_components/standings-engine.ts:873, 1076-1232, 1344, 1402`
  - `apps/web/app/app/federations/[federationId]/standings/_components/cup-engine.ts:192-209`
  - `apps/web/lib/utils.ts:108-144`
- **Comportamento atual:**
  1. `StandingsLeagueTable:464-468` renderiza `OVR {club.averageOvr.toFixed(1)}` verificando apenas `!isLiveDraftPending && club.averageOvr !== null`, sem respeitar `hidePreDrawnRoster` (`FED-MEM-02`). Em federações `self_pick + balanced_auto + pre_deploy` com escolha às cegas ativa, clubes vagos teriam o OVR médio real exposto na tabela para não-admins.
  2. `SUPPLEMENTAL_CLUB_PLAYERS` (`standings-engine.ts:1076-1196`) hardcoda 16 elencos estáticos com siglas **fora do padrão de 12 posições do PES 6** (`AMF`, `CMF`, `RMF`, `LMF`, `RWF`, `LWF`, `RB` em vez de `AM`, `CM`, `SM`, `WF`, `SB`), gera nomes falsos (`"Goleiro FLA"`, `"Camisa 9 (FLA)"`) para outros clubes e aplica fórmulas de ganho ancoradas em `OVR >= 80` (`lines 873, 1402`).
  3. `RankingLeaderboardTable:108` usa `getPositionCategory` (`apps/web/lib/utils.ts:141-144`), que retorna `"FWD"` silenciosamente para qualquer sigla desconhecida.
- **Comportamento esperado:**
  - No backend de `/standings`, aplicar `shouldMaskClubRoster` (`FED-MEM-02` / Premissa #20) retornando `averageOvr: null` para clubes vagos mascarados em `pre_deploy`; remover 100% de `SUPPLEMENTAL_CLUB_PLAYERS` e geradores sintéticos; utilizar exclusivamente as 12 posições oficiais PES 6 vindas de `players.registeredPosition` e suportar toda a faixa OVR `1..99` (`Premissa #10`).

---

#### `A17-09` — Bug de precedência na seleção de competição em `useFederationStandings` e perda de filtros/visões ao recarregar a página (`estados-de-interface`)
- **Severidade:** `ALTA`
- **Camada:** `UI`
- **Regra(s):** `estados-de-interface`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/[federationId]/standings/_components/use-federation-standings.ts:138-153, 185-221, 307-318`
  - `apps/web/app/app/federations/[federationId]/standings/_components/standings-league-table.tsx:71-73`
  - `apps/web/app/app/federations/[federationId]/standings/_components/cup-overview-section.tsx:66-85`
  - `apps/web/app/app/federations/[federationId]/standings/_components/cup-knockout-bracket.tsx:287-293`
  - `apps/web/app/app/federations/[federationId]/standings/[ranking]/_components/individual-ranking-shell.tsx:82-84`
  - `apps/web/app/app/federations/[federationId]/standings/[ranking]/_components/ranking-leaderboard-table.tsx:79-82`
- **Comportamento atual:**
  1. **Precedência invertida (`use-federation-standings.ts:188-204`):** `selectedCompetitionId` checa `initialCompetitionId` (prop vinda do Server Component) **antes** do estado local `competitionSelection`, e o hook não usa `useSearchParams()`. Quando a URL já possui `?competition=A` (ou `?division=A`), clicar na competição `B` chama `setCompetitionSelection(B)` + `router.replace`, mas `selectedCompetitionId` continua devolvendo `A` até o re-render completo do RSC (ou trava definitivamente se houver atraso/erro na navegação).
  2. **Destruição de query params (`line 146`):** `setSelectedCompetitionId` faz `pathname.split(/[?#]/)[0]` + `?competition=...`, apagando qualquer outro parâmetro (`?season=`, `?scope=`, `?stage=`, `?club=`).
  3. **Filtros e sub-visões não refletidos na URL:** `scope` (`overall | home | away`), `activeZoneId`, `viewMode` (`knockout | groups | league_phase`), `focusedRoundId`, `disciplineMode` (`players | clubs`), `positionFilter` e `onlyUserClub` vivem apenas em `useState`, perdendo o estado ao recarregar ou compartilhar link (ferindo `estados-de-interface.md`). Além disso, alternar entre `league_phase` e `knockout` na mesma copa desmonta `StandingsLeagueTable` e zera `scope`/busca.
- **Comportamento esperado:**
  - Ler a query reativamente via `useSearchParams()` (ou priorizar a seleção local sincronizada com `URLSearchParams` preservando todos os demais parâmetros).
  - Persistir na URL os estados estruturais compartilháveis (`?season=`, `?competition=`, `?stage=`, `?scope=`, `?mode=`, `?club=`).

---

#### `A17-10` — Recorte analítico Mandante/Visitante (`buildScopedStandingView`) pinta zonas oficiais de classificação/rebaixamento e coroa de líder sobre tabelas parciais de Casa/Fora
- **Severidade:** `ALTA`
- **Camada:** `Domínio + UI`
- **Regra(s):** `CMP-ZON-01`, `estados-de-interface`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/[federationId]/standings/_components/standings-engine.ts:959-1012`
  - `apps/web/app/app/federations/[federationId]/standings/_components/standings-league-table.tsx:76-95, 360-390, 520-555`
- **Comportamento atual:**
  - Ao selecionar `"Mandante"` ou `"Visitante"` em `StandingsLeagueTable`, `buildScopedStandingView:1006-1010` reordena os clubes pelos pontos apenas em casa/fora e aplica **`zone: getZoneForPosition(zones, idx + 1)`**, além de exibir a coroa de 1º lugar (`line 384`) e permitir filtrar pela legenda de zonas oficiais!
  - Isso pinta o líder geral (se for 19º como visitante) com barra vermelha de **Rebaixamento (`Z2`)** e pinta um clube do meio da tabela com badge verde de **Copa/Acesso** no recorte de Casa/Fora, induzindo erro grave de leitura esportiva.
- **Comportamento esperado:**
  - Nos recortes analíticos `home` e `away`, **não aplicar `zone`** (`zone: null`), não exibir coroa de líder oficial e desabilitar/ocultar o filtro por zona oficial (com nota informativa de que zonas valem apenas na tabela Geral), exibindo opcionalmente a posição geral do clube como referência.

---

#### `A17-11` — Acoplamento transversal entre pastas privadas `_components/` e ausência de contratos/clientes dedicados (`types/standings.ts` e `lib/standings.api.ts`)
- **Severidade:** `ALTA`
- **Camada:** `UI (Arquitetura Frontend)`
- **Regra(s):** `.claude/rules/frontend.md`, `contratos-de-api`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/[federationId]/matches/_components/{matches-engine.ts:14-17, use-federation-matches.ts:13-16, matches-header.tsx:35, matches-engine.test.ts:21}`
  - `apps/web/app/app/federations/[federationId]/standings/_components/{standings-engine.ts:6, cup-engine.ts:5-10, use-federation-standings.ts:14-21, standings-header-nav.tsx:24-28}`
- **Comportamento atual:**
  - Quatro arquivos de `/matches/_components/` importam funções e tipos diretamente de `/standings/_components/cup-engine.ts`, enquanto `/standings/_components/` importa tipos e utilitários internos de `/onboarding/_components/`, `/new/competitions/_components/`, `/federations/_components/` e `/app/_components/` — violando `.claude/rules/frontend.md`.
  - Os shells e componentes de `/standings` são fortemente acoplados a `FederationOnboardingScenario` / `OnboardingClub` / `OnboardingCup`, estruturas de mock de onboarding sem os campos reais de competição (fases, pontuação, tiebreakers, status, `seasonId`).
  - Não existem `apps/web/types/standings.ts` nem `apps/web/lib/standings.api.ts` (padrão já adotado em `squad`, `finances` e `draft`).
- **Comportamento esperado:**
  - Criar `apps/web/types/standings.ts` (e `apps/web/types/competitions.ts` para opções/metadados compartilhados com `/matches` e `/app`) + `apps/web/lib/standings.api.ts` com mapeamento de erros por `code`, eliminando todos os imports cruzados entre pastas privadas `_components/`.

---

#### `A17-12` — Lacunas no schema Prisma e no módulo `competition` para suportar integralmente o contrato da Fase 5 (`StageStanding` + `pointsDeduction`, `KnockoutTie` + `walkover`/`admin_decision`, `CompetitionParticipant`, `Trophy` e `CompetitionSummaryDto`)
- **Severidade:** `ALTA`
- **Camada:** `Banco + Domínio + API`
- **Regra(s):** `CMP-FMT-01`, `CMP-STG-01`, `CMP-STG-02`, `CMP-QLF-01`, `CMP-QLF-02`, `FIN-CAP-01`, `MAT-WO-01`, `GAM-TRF-01`, ADR 0002, ADR 0005
- **Arquivos e linhas:**
  - `packages/database/prisma/schema.prisma:486-573`
  - `apps/api/src/modules/competition/domain/entities/{competition.entity.ts:35-38, competition-qualification-rule.entity.ts:15-26}`
  - `apps/api/src/modules/competition/domain/enums/competition.enum.ts:21-22`
  - `apps/api/src/modules/competition/application/dtos/competition-summary.dto.ts:9-24`
  - `apps/api/src/modules/federation/application/use-cases/get-federation-dashboard/get-federation-dashboard.use-case.ts:53, 198-219`
  - `apps/web/app/app/federations/[federationId]/standings/_components/cup-engine.ts:44-49`
  - `apps/web/app/app/federations/[federationId]/standings/_components/cup-tie-detail-sheet.tsx:29-37`
- **Comportamento atual:**
  1. O `schema.prisma` ainda não possui as tabelas da Fase 5 descritas nos ADRs 0002 e 0005 (`stage_groups`, `stage_standings`, `knockout_rounds`, `knockout_ties`, `competition_participants`, `matches`, `match_reports`, `match_events`, `player_suspensions`, `trophies`).
  2. Além das tabelas base dos ADRs, a auditoria de `/standings` identifica campos contratuais indispensáveis para não gerar retrabalho na Fase 5:
     - `stage_standings`: coluna `pointsDeduction Int @default(0)` (para refletir `FIN-CAP-01` — dedução de pontos por teto salarial — e punições disciplinares com badge explicativo na tabela), `previousRank`, contadores `yellowCards`/`secondYellowCards`/`redCards` e separação limpa `overall`/`home`/`away`;
     - `knockout_rounds` / `knockout_ties`: `roundType` (`preliminary | regular | third_place | final`), `isBye Boolean` (chaves fora de potência de 2), `loserNextTieId` (para `thirdPlaceMatch`), e `decidedBy` incluindo **`walkover`** e **`admin_decision`** (hoje `CupDecidedBy` só tem `regular | extra_time | penalties | away_goals`, esquecendo `MAT-WO-01` onde o admin decide expiração de mata-mata!);
     - `competitions`: remover `promotionPlayoffSlots`/`relegationPlayoffSlots`, adicionar status `'skipped'` em `COMPETITION_STATUSES` (`CMP-QLF-02`), e adicionar `priority` em `competition_qualification_rules` (`CMP-QLF-01`, `A06`);
     - `CompetitionSummaryDto` e `GET /federations/:id/dashboard` omitem `stages`, zonas, `qualificationRules` e devolvem `standing: null`.
- **Comportamento esperado:**
  - Consolidar o contrato completo da Fase 5 (schema + migração com `CHECK`s/índices multi-tenant + endpoints REST dedicados `GET /federations/:id/standings`, `GET /federations/:id/competitions/:competitionId/standings`, `GET /federations/:id/competitions/:competitionId/rankings/:slug`, `PUT /federations/:id/competitions/:competitionId/participants`, `POST /federations/:id/competitions/:competitionId/start`) no `plano-conserto.md`.

---

### MÉDIA

#### `A17-13` — Lacunas de navegação cruzada e bugs no Raio-X: sem atalhos para `/matches` ou `/squad`, *"Painel da Federação"* sem `selectFederation`, bug `club.divisionName` em `league_knockout`, links sem `?club=` e `CupGroupsGrid` / KPIs não clicáveis
- **Severidade:** `MÉDIA`
- **Camada:** `UI`
- **Regra(s):** `estados-de-interface`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/[federationId]/standings/_components/standings-header-nav.tsx:140-191`
  - `apps/web/app/app/federations/[federationId]/standings/_components/standings-club-xray-sheet.tsx:132, 385-475`
  - `apps/web/app/app/federations/[federationId]/standings/_components/cup-engine.ts:1665`
  - `apps/web/app/app/federations/[federationId]/standings/_components/cup-tie-detail-sheet.tsx:220-327`
  - `apps/web/app/app/federations/[federationId]/standings/_components/cup-groups-grid.tsx:280-360`
  - `apps/web/app/app/federations/[federationId]/standings/_components/cup-overview-section.tsx:225-248`
  - `apps/web/app/app/federations/[federationId]/standings/_components/standings-insights-panels.tsx:536-579`
- **Comportamento atual:**
  1. **Bug no Raio-X em `league_knockout`:** `StandingsClubXraySheet:132` exibe `{row.position}º lugar • {club.divisionName}`. Como `cup-engine.ts:1665` preserva `acc.club` em `leaguePhaseRows`, ao inspecionar um clube na Fase de Liga de uma Copa aparece `"3º lugar • Série A Elite"` em vez do nome da copa!
  2. **Botão *"Painel da Federação"* sem sincronizar contexto (`standings-header-nav.tsx:180-191`):** usa `<Link href="/app">` sem chamar `selectFederation(scenario.federationId)` (ao contrário do breadcrumb na linha 140), podendo abrir outra federação se o usuário chegou por link direto.
  3. **Navegação cruzada incompleta:** `StandingsHeaderNav` não possui link para `/matches?competition=<id>` (enquanto `/matches` possui link direto para `/standings?competition=<id>`); `StandingsClubXraySheet` não tem atalhos para **Ver Elenco** (`/squad?club=<id>`) nem **Ver Jogos** (`/matches?competition=<id>&club=<id>`), não mostra os últimos 5 jogos (`row.recentMatches`), e seus links para Artilheiro/Garçom/Goleiro abrem o ranking geral sem `?club=<id>`; `CupTieDetailSheet` não tem atalho para abrir as partidas em `/matches`.
  4. **Inconsistência de interatividade:** `CupGroupsGrid`, o KPI *"Ataque da Copa"* (`cup-overview-section.tsx:225-248`) e os cards *"Melhor Mandante"*/*"Melhor Visitante"* (`standings-insights-panels.tsx:536-579`) não são clicáveis para abrir o Raio-X do clube, ao contrário de `StandingsLeagueTable` e `StandingsTopKpis`.
- **Comportamento esperado:**
  - Passar `competitionName` explicitamente para `StandingsClubXraySheet`, sincronizar `selectFederation` no CTA do Painel, adicionar atalhos bidirecionais (`/matches`, `/squad?club=`, rankings com `?club=`) e unificar a abertura do Raio-X em grupos e KPIs.

---

#### `A17-14` — Falhas de lógica/cálculo na UI: margem para sair do Z omitida, Fair Play `isHighRisk` marcando clubes sem cartões, atletas com `0` gols/`0` assistências listados nos rankings e eliminação precoce em grupos em andamento
- **Severidade:** `MÉDIA`
- **Camada:** `Domínio + UI`
- **Regra(s):** `estados-de-interface`, `MAT-DIS-01`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/[federationId]/standings/_components/standings-insights-panels.tsx:212-228, 303-331`
  - `apps/web/app/app/federations/[federationId]/standings/_components/standings-club-xray-sheet.tsx:62-84, 240-310`
  - `apps/web/app/app/federations/[federationId]/standings/_components/standings-engine.ts:1544-1565`
  - `apps/web/app/app/federations/[federationId]/standings/[ranking]/_components/ranking-leaderboard-table.tsx:100, 128, 319`
  - `apps/web/app/app/federations/[federationId]/standings/_components/cup-engine.ts:1168-1235, 1834-1856`
- **Comportamento atual:**
  1. **Margem no Z incompleta:** quando o clube está dentro da zona de rebaixamento, `UserClubSituationBanner:317` e `StandingsClubXraySheet:302` exibem apenas `"No Z"` / `"Na zona de descenso"`, omitindo quantos pontos faltam para alcançar o 1º clube fora do Z (`allRows[relegationZone.fromPosition - 2].points - row.points`); igualmente, para o 1º colocado isolado, `StandingsClubXraySheet:246` diz `"Líder isolado"` sem informar a vantagem em pontos (`+X pts`).
  2. **Atletas com `0` gols e `0` assistências nos rankings:** `standings-engine.ts:1544-1565` inclui todos os jogadores de linha em `topScorers` e `topAssists` sem filtrar `goals > 0` / `assists > 0` (ao contrário de `disciplinePlayers` que filtra `disciplinePoints > 0`), poluindo as tabelas com atletas zerados.
  3. **Empates de posição não sinalizados:** `RankingLeaderboardTable:100, 128` usa `rank = index + 1` sequencial sem indicar empates na métrica principal nem exibir os critérios de desempate do ranking individual.
  4. **Fair Play `isHighRisk` incorreto (`ranking-leaderboard-table.tsx:319`):** `rank >= Math.max(4, fairPlayClubs.length - 1)` pinta de vermelho os últimos 2 clubes mesmo que tenham `0` cartões, e em ligas de 4–5 clubes marca 25%–40% da liga como alto risco.
  5. **Eliminação precoce na fase de grupos / liga da copa (`cup-engine.ts:1168-1235, 1834-1856`):** `clubsRemaining` e `buildUserCupStatus` marcam imediatamente clubes fora da zona de avanço como `"Eliminado"` sem checar se a `Stage 1` já foi encerrada (`status === 'finished'`) ou se a eliminação é matemática.
- **Comportamento esperado:**
  - Exibir distância para sair do Z e vantagem do líder; filtrar `goals > 0` em Artilharia e `assists > 0` em Assistências (e `motmAwards > 0` em MOTM); destacar empates/critérios nos rankings; condicionar alerta vermelho no Fair Play a `disciplinePoints > 0` real; e marcar clubes como eliminados em fases de grupos/liga apenas quando a fase encerrar ou houver eliminação matemática.

---

#### `A17-15` — Acessibilidade, UX mobile e design system: tooltip de forma recente sem fechamento por toque externo + alvo `16×16px`, seletor duplo redundante de competições, `Competition.color` ignorado e ausência de estado de erro com retry
- **Severidade:** `MÉDIA`
- **Camada:** `UI`
- **Regra(s):** `estados-de-interface`, `.claude/rules/frontend.md`, `CMP-DIV-01`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/[federationId]/standings/_components/recent-form-badges.tsx:36-47, 140-174`
  - `apps/web/app/app/federations/[federationId]/standings/_components/standings-header-nav.tsx:287-340`
  - `apps/web/app/app/federations/[federationId]/standings/_components/standings-competition-switcher.tsx:40-235`
  - `apps/web/app/app/federations/[federationId]/standings/_components/cup-overview-section.tsx:327-395`
  - `apps/web/app/app/federations/[federationId]/standings/_components/standings-page-shell.tsx:64-114`
- **Comportamento atual:**
  1. **Tooltip preso no mobile (`recent-form-badges.tsx:36-47, 148-167`):** em dispositivos touch, tocar em um badge abre o tooltip via `controller.toggle`, mas o provider só fecha em `keydown('Escape')` — tocar fora do badge não fecha o tooltip, e o tamanho `sm` (`size-4` = `16×16px`) fica bem abaixo do alvo mínimo acessível de toque (24–44px). Além disso, `onClick={(e) => e.preventDefault()}` impede ativação por `Enter`/`Space` para usuários de teclado que testam ativar o botão.
  2. **Redundância e explosão vertical do seletor de competições (`standings-header-nav.tsx:287-340`):** o header renderiza simultaneamente `StandingsCompetitionSwitcher` **e** uma barra horizontal com pílulas de todas as competições. Com até 5 divisões + `MAX_CUPS = 10` (`15` competições), a barra de pílulas quebra em múltiplas linhas e incha o cabeçalho.
  3. **`Competition.color` ignorado:** a cor configurada por liga/copa no Wizard (`CMP-DIV-01`, persistida no banco) é totalmente ignorada em `/standings`, que hardcoda `primary` (verde) para toda liga e `secondary` (ciano) para toda copa.
  4. **Alternador de etapa em `CupOverviewSection` sem padrão `tablist`:** usa `role="group"` com `aria-pressed` em vez de `role="tablist"`/`role="tab"` com navegação por setas (padrão já aplicado em `SquadHeader` e `MatchesHeader`).
  5. **Ausência de estado de erro recuperável:** `StandingsPageShell` e `IndividualRankingShell` não distinguem erro transitório/HTTP (`5xx`, timeout, `403`) de `404` real, sem botão *"Tentar novamente"*.
- **Comportamento esperado:**
  - Adicionar listener global de `pointerdown` externo em `RecentFormTooltipProvider`, ampliar área clicável/touch dos badges de forma (ex.: padding invisível ou mínimo `24px`), manter pílulas rápidas apenas quando `competitions.length <= 6` (ou scroll horizontal compacto), aplicar `Competition.color` nos identificadores das competições, migrar alternador de etapa para `tablist` e implementar estado de erro por `code` com retry.

---

#### `A17-16` — Gargalo de cálculo em `buildFederationCompetitionOptions` e necessidade de payloads separados/paginados na Fase 5
- **Severidade:** `MÉDIA`
- **Camada:** `UI + API`
- **Regra(s):** `contratos-de-api`, `.claude/rules/frontend.md`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/[federationId]/standings/_components/cup-engine.ts:1992-2016`
  - `apps/web/app/app/federations/[federationId]/standings/_components/use-federation-standings.ts:166-183, 240-296`
- **Comportamento atual:**
  1. `buildFederationCompetitionOptions` (`cup-engine.ts:1994`) executa `buildCupStandingsView` inteiro para **todas** as copas da federação só para obter `participatingClubs.length`, `hasUserClub` e `currentStageLabel`, e depois `useFederationStandings:267` recalcula `buildCupStandingsView` **uma segunda vez** para a copa ativa. Com `10` copas × `140` clubes, isso multiplica o trabalho por 11× no cliente.
  2. Na página principal `/standings`, o hook calcula todos os 5 rankings individuais completos apenas para exibir o top `1` de cada categoria em `StandingsBottomInsights` / `CupOverviewSection`. Em uma liga real de 32 clubes × 32 atletas (`1.024` jogadores), trafegar e ordenar os 5 rankings completos no payload inicial da tabela degradaria rede e renderização.
- **Comportamento esperado:**
  - Na arquitetura real da Fase 5, o endpoint da visão geral (`/standings` ou `/competitions/:id/standings`) deve retornar apenas metadados leves das competições + tabela/chaves da competição ativa + `topLeaders` (top 1 por categoria); a sub-rota `/standings/[ranking]` busca sob demanda apenas o ranking selecionado com paginação/filtros server-side (ou virtualização no cliente quando a lista exceder ~100 linhas).

---

### BAIXA

#### `A17-17` — Suíte de testes de `/standings` desconectada do `pnpm test`, cristalizando regras proibidas e sem cobertura de hook ou componentes
- **Severidade:** `BAIXA`
- **Camada:** `Testes (Frontend)`
- **Regra(s):** `testing-mandatory`, `padroes-de-teste`, `rastreabilidade-de-regras`
- **Arquivos e linhas:**
  - `apps/web/package.json:6-12`
  - `apps/web/app/app/federations/[federationId]/standings/_components/standings-engine.test.ts:66-79, 146`
  - `apps/web/app/app/federations/[federationId]/standings/_components/cup-engine.test.ts:69-74, 152-214`
  - `apps/web/app/app/federations/[federationId]/standings/_components/recent-form-tooltip-controller.test.ts`
- **Comportamento atual:**
  1. `apps/web/package.json` não define o script `"test"`, portanto `pnpm test` via Turborepo **nunca executa** os 3 arquivos `*.test.ts` de `/standings/_components/`.
  2. `standings-engine.test.ts:78` cristaliza `relegation_playoff` (proibido pela Premissa #1) e `line 146` cristaliza `(rows.length - 1) * 2` (quebrado para turno único e ligas ímpares); `cup-engine.test.ts:72` cristaliza a repescagem fictícia do 3º de grupo.
  3. Zero cobertura de testes para `use-federation-standings.ts`, `StandingsPageShell`, `IndividualRankingShell`, `StandingsLeagueTable`, `CupOverviewSection`, `CupGroupsGrid`, `CupKnockoutBracket`, `StandingsClubXraySheet` e `CupTieDetailSheet`, nem IDs de regra (`CMP-*`, `FIN-PRZ-01`, `MAT-DIS-01`) nos títulos dos testes.
- **Comportamento esperado:**
  - Integrar a execução dos testes de `apps/web` ao `pnpm test`, substituir asserções de regras revogadas por testes com IDs de regra cobrindo todos os cenários de `CMP-FMT-01`, `CMP-ZON-01`, `CMP-PTS-01`, `CMP-QLF-01..03`, `FED-MEM-02`, `FIN-PRZ-01` e `MAT-DIS-01`, e adicionar testes de hook + componentes para os 4 estados assíncronos.

---

## 4. Acoplamentos com Outras Seções

| Destino(s) | Acoplamento Identificado |
| :---: | :--- |
| `A02`, `A11` | `use-review-wizard.ts:1420` apaga `deployedFederation` deixando `/standings` em *"Federação Não Encontrada"* para 100% das federações reais; `GET /federations/:id/dashboard` omite `format`/`stages`/zonas das divisões e copas e retorna `standing: null`. |
| `A05` | Remoção de `promotion_playoff`/`relegation_playoff`, rebaixamento em liga única (`CMP-ZON-01`), suporte a `points_knockout` Stage 2 (*Mata-Mata Final*), pontuação customizável (`CMP-PTS-01`), turno único/ligas ímpares e tiebreakers completos (incluindo `"Sorteio"` fixo em último). |
| `A06` | Copas de 2 clubes (`Math.max(4)`), chaves `2..140` com preliminares/byes (`CMP-FMT-01`), `groupsCount`/`advancePerGroup`/`groupStageMatchFormat`/`leagueStageQualifiers`/`thirdPlaceMatch`, `knockout_bye` + seeding determinístico (`priority`), `CMP-QLF-02` (`SKIP`/`MANUAL`/`RANDOM`), `CMP-QLF-03` e painel admin de `competition_participants` em `/standings`. |
| `A07`, `A18` | Acoplamento direto de `/matches/_components/*` importando `cup-engine.ts` de `/standings/_components/`; necessidade de atalhos bidirecionais `/standings` ↔ `/matches` (incluindo painel de Calendário & Rodadas, início manual `CMP-CAL-02` e `decidedBy: 'walkover' | 'admin_decision'` `MAT-WO-01`). |
| `A08`, `A15` | Dedução de pontos por teto salarial (`FIN-CAP-01`) precisa de coluna `pointsDeduction` em `stage_standings` + badge na tabela; premiações individuais (`FIN-PRZ-01`: Artilheiro, Melhor Goleiro, Fair Play, Líder de Assistências, Mais MOTMs e Maior Nota Média) espelham diretamente os rankings de `/standings/[ranking]`. |
| `A09` | Alinhamento dos rankings individuais ao contrato PES 6 do MVP (*retificado na `A18` e `T00`*): Notas Individuais (`5.0–9.0`) & Participação em Campo agora no MVP sob `full_with_cards`, `motmPlayerId`, remoção de métricas inexistentes no PES 6, inclusão de `second_yellow` e `player_suspensions` (`MAT-DIS-01`), exclusão de W.O./`not_played` na Luva de Ouro (`T00` `D4`), corte `maxClubMatches * 0.5` em `Maior Nota Média` (`T00` `D6b`), tratamento de `own_goal` (`MAT-EVT-01`) e adaptação ao `resultDetailLevel`. |
| `A12`, `A16` | Mascaramento `hidePreDrawnRoster` (`FED-MEM-02`, Premissa #20) para `averageOvr` de clubes vagos em `pre_deploy`; navegação `/standings` → `/squad?club=`; resolução de goleiro titular no `Plano A` (`SQD-TAC-01`) para Luva de Ouro; alinhamento do seletor multi-temporada (`CMP-TEM-01`). |

---

## 5. Dúvidas de Produto Específicas da `A17` (Para Validação)

> Apenas decisões ainda não cobertas pelas Premissas #1–#24 da Seção 3 do plano mestre.

1. **`D1` — Destino da 5ª aba de ranking (`/standings/ratings`, hoje *"Craque (MVP) & Nota PES 6"*) no MVP (`A17-06`):**
   Na `A09` (Premissa #17), ficou fechado que **notas individuais (`5.0–9.0`) ficam fora do MVP** (adiadas para fase futura), enquanto **`motmPlayerId` (Melhor em Campo / MOTM)** já entra no MVP (`resultDetailLevel !== 'score_only'`) com prêmio opcional **`Mais MOTMs`** no Passo 03 (`FIN-PRZ-01`).
   - **Opção A (Recomendada):** converter a 5ª aba no MVP para **Craque / MOTM** (rota `/standings/mvp`, mantendo redirect/alias se necessário), ranqueando por **prêmios MOTM** (desempate por `G+A` e jogos); quando notas individuais entrarem na fase futura, adiciona-se a coluna de Nota Média na mesma aba sem quebrar a navegação.
   - **Opção B:** ocultar a 5ª aba até a fase futura de notas individuais (exibindo MOTM apenas como coluna auxiliar em Artilharia/Assistências).

2. **`D2` — Fórmula oficial de Fair Play e peso de `second_yellow` (`A17-06`, `A17-14`):**
   Na `A09` (`MAT-DIS-01`), `second_yellow` entrou como evento próprio (1 jogo de suspensão, sem somar em `yellowCardsThreshold`). Ainda não há fórmula fechada no catálogo para o ranking/prêmio **Fair Play** (`FIN-PRZ-01`).
   - **Opção A (Recomendada — padrão FIFA/CBF objetivo):** somar **Pontos de Infração** (**menor = melhor** no Fair Play; maior no ranking de cartões): **Amarelo = `1` pt**, **2º Amarelo (`second_yellow`) = `3` pts**, **Vermelho Direto (`red`) = `4` pts** (desempate: menor nº de vermelhos diretos → menor nº de expulsões totais → menor nº de amarelos → melhor colocação na tabela), exibindo **Pontos de Infração** + **Cartões/Jogo** (removendo a "nota `5.0–10.0`" arbitrária do mock).
   - **Opção B:** usar pesos `Amarelo = 1`, `2º Amarelo = 2`, `Vermelho Direto = 3` (e/ou manter um índice `0–10` calculado).

3. **`D3` — Posições da tabela de Liga com múltiplos destinos simultâneos (`A17-02`, `A17-04`):**
   Em vários formatos reais do Wizard, a mesma posição da tabela acumula mais de uma zona (ex.: liga `points_knockout` onde `1º–4º` vão ao *Mata-Mata Final* e `1º–2º` também se classificam para a *Copa*; ou Série B onde `1º–2º` têm *Acesso Direto* e o `1º` também vai à *Copa*).
   - **Opção A (Recomendada):** o backend retorna `zones: CompetitionZone[]` por linha; a barra lateral da tabela exibe a cor da **zona primária** (precedência: `Acesso Direto` / `Mata-Mata Final` → `Copa (Bye)` → `Copa (Inicial)` → `Rebaixamento`), a coluna direita exibe **todos os badges** aplicáveis (ex.: `ACESSO` + `COPA`), e clicar em qualquer zona na legenda filtra todos os clubes que participam daquela zona.
   - **Opção B:** restringir cada linha da tabela a 1 única zona exclusiva (a de maior precedência), listando destinos adicionais apenas dentro do Raio-X do clube.

4. **`D4` — Ranking Luva de Ouro (Goleiros): métricas reais do PES 6 e atribuição automática ao goleiro (`A17-06`):**
   Como o PES 6 não exibe *Defesas* nem *Pênaltis Defendidos* individuais (nem *Passes-Chave/J* ou *Faltas* por atleta) e na `A09` (`FIN-PRZ-01`) ficou definido que **Melhor Goleiro** deriva dos gols sofridos / clean sheets do placar oficial (valendo até em `score_only`):
   - **Opção A (Recomendada):** exibir exclusivamente métricas reais e auditáveis — **Clean Sheets (Jogos sem Sofrer)**, **Gols Sofridos (`GS`)**, **Média `GS/J`**, **Jogos (`J`)** e **% de Clean Sheets** (ordenado por `Clean Sheets DESC → GS/J ASC → GS ASC → Jogos DESC`), atribuindo o crédito automaticamente ao **goleiro titular do `Plano A` (Slot 0)** do clube na confirmação da partida (fallback: goleiro de maior OVR do elenco caso não haja `GK` no Slot 0), sem exigir escolha manual na súmula; e remover `Passes-Chave/J` (Assistências), `Defesas`/`Pên. Def.` (Goleiros) e `Faltas` por jogador (Disciplina).
   - **Opção B:** manter `Defesas` / `Pênaltis Defendidos` (ou seleção manual do goleiro que atuou na partida) como campos opcionais extras na súmula de `/matches`.

5. **`D5` — Exibição das abas de rankings individuais quando `resultDetailLevel` desativa eventos (`A17-06`):**
   Em federações configuradas como **`score_only`** (só há Tabela + Luva de Ouro) ou **`score_and_scorers`** (não há cartões/Disciplina):
   - **Opção A (Recomendada):** **ocultar** no menu de `/standings` as abas cujos dados não são coletados pela configuração da federação (e exibir aviso claro caso alguém abra a URL direta `/standings/discipline` em uma federação sem cartões), mantendo o cabeçalho limpo e honesto.
   - **Opção B:** manter todas as abas visíveis na barra de navegação, porém desabilitadas com ícone de cadeado e tooltip explicando o `resultDetailLevel` da federação.

---

## 6. Decisões Validadas

> **Validado pelo dono do produto em 2026-12-23.** Todas as diretrizes abaixo entram como especificação fechada para o `docs/ai/plano-conserto.md`, passam a compor a **Premissa #25** do plano mestre e atualizam `docs/ai/catalogo-de-regras.md`, `docs/ai/produto-e-dominio.md` e `docs/adr/0005-*.md`.

1. **`D1` — 5ª Aba de Ranking (`/standings/mvp` no MVP — *retificado na `A18` e `T00` `D6b`: Notas `5.0–9.0` antecipadas para o MVP sob `full_with_cards`; ver Nota de Retificação abaixo*):**
   - **Opção (A) confirmada:** converter a 5ª aba para `/standings/mvp`, exibindo `Mais MOTMs` quando Notas estiverem em `Desligado` e já nascendo no MVP com o alternador **`Mais MOTMs | Nota Média`** quando Notas & Participação estiverem ativas (`optional | required` sob `full_with_cards`), sustentando os dois prêmios opcionais combináveis em `FIN-PRZ-01` (`Mais MOTMs` sem corte mínimo; `Maior Nota Média` com corte fixo `Math.max(1, Math.ceil(maxClubMatches * 0.5))`, excluindo W.O./`not_played`).

2. **`D2` — Fórmula Oficial de Fair Play (Proporção FIFA) & Peso de `second_yellow` (`A17-06`, `A17-14`, `MAT-DIS-01`, `FIN-PRZ-01`):**
   - **Opção (A) confirmada:** pontuação crescente de infrações (**menor pontuação = melhor** no Fair Play; maior no ranking de cartões por atleta):
     - **Amarelo (`yellow`) = `1` pt**;
     - **2º Amarelo (`second_yellow`) = `3` pts**;
     - **Vermelho Direto (`red`) = `4` pts**.
   - **Critério oficial de desempate (Fair Play):** menor nº de vermelhos diretos → menor nº de expulsões totais (`red + second_yellow`) → menor nº de amarelos → melhor posição na tabela da competição.
   - Exibir **Pontos de Infração** + **Cartões/Jogo**, removendo completamente a "nota `5.0–10.0`" artificial do protótipo.

3. **`D3` — Múltiplas Zonas Simultâneas na Mesma Posição da Tabela de Liga (`A17-02`, `A17-04`, `CMP-ZON-01`):**
   - **Opção (A) confirmada:** o backend retorna `zones: CompetitionZone[]` por linha para refletir todas as classificações/vagas conquistadas simultaneamente pelo clube (ex.: `1º–4º` no *Mata-Mata Final* + `1º–2º` na *Copa*, ou Série B `1º–2º` *Acesso Direto* + `1º` na *Copa*).
   - A **borda lateral** da linha utiliza a cor da **zona primária** segundo a precedência: `Acesso Direto / Mata-Mata Final` → `Copa (Bye)` → `Copa (Inicial)` → `Rebaixamento`.
   - A coluna direita exibe **todos os badges aplicáveis** (ex.: `ACESSO` + `COPA`), e o filtro por legenda funciona para qualquer zona à qual o clube pertença.

4. **`D4` — Ranking Luva de Ouro (Goleiros), Métricas Reais PES 6 & `Jogos (J)` (*retificado na `A18` e `T00` `D4` — ver Nota de Retificação abaixo*):**
   - **Opção (A) confirmada:** manter exclusivamente métricas reais e auditáveis — **Clean Sheets**, **Gols Sofridos (`GS`)**, **Média `GS/J`**, **Jogos (`J`)** e **% de Clean Sheets** (ordenação: `Clean Sheets DESC → GS/J ASC → GS ASC → Jogos DESC`), **excluindo estritamente partidas decididas por W.O. (`wo_home`, `wo_away`, `wo_double`) e `not_played`**, removendo definitivamente colunas sem lastro no PES 6 (**`Passes-Chave/J`**, **`Defesas`**, **`Pên. Def.`** e **`Faltas` por atleta**). Quando Notas & Participação estiverem ativas no MVP (`full_with_cards` em `optional | required`), contabilizar o **goleiro real** e **`Jogos (J)` reais** por atleta de linha; sem Notas/Participação, usar o **goleiro titular do `Plano A` (Slot 0; fallback maior OVR)** e totais absolutos / *"Jogos do Clube"* sem distorcer `J` por eventos.

5. **`D5` — Visibilidade das Abas de Rankings sob `resultDetailLevel` & Recomendação do Modo Completo (*retificado na `A18` — ver Nota de Retificação abaixo*):**
   - **Opção (A) confirmada:** **ocultar** do menu de `/standings` as abas cujos dados não existem no `resultDetailLevel` configurado (`score_only`: `Tabela` + `Luva de Ouro`; `score_and_scorers`: `Tabela` + `Artilharia` + `Luva de Ouro`; `full_with_cards`: todas as abas), exibindo aviso explicativo claro caso sejam acessadas diretamente via URL.
   - **Diretriz de UX/Produto:** tanto no **Passo 04A do Wizard** (`A09`) quanto no **aviso em URL direta** em `/standings/[ranking]`, deixar explícito que o modo **Completo (`full_with_cards`)** é o recomendado pela plataforma por oferecer a experiência mais interativa e rica, desbloqueando todos os rankings e premiações individuais da temporada.

> **Nota de Retificação Transversal (validada na `A18` — 2026-12-23):**
> - Como a extração por IA nasce como fluxo primário **IA-first** no MVP (nos modos `full_with_cards` e `score_and_scorers`), **Notas Individuais (`5.0–9.0`) e Participação em Campo (titulares + reservas)** foram antecipadas para o **MVP** sob `full_with_cards` em **3 estados** configuráveis no Passo 04A (**`Desligado`**, **`Opcional`** ou **`Obrigatório`** — automaticamente **`Obrigatório`** se `Maior Nota Média` estiver ativo em `FIN-PRZ-01`).
> - **Impacto em `D1` e `D5` (visibilidade por `resultDetailLevel`):**
>   - Em **`full_with_cards`** com Notas ativas (`optional | required`): todas as abas ativas e a 5ª aba `/standings/mvp` **já nasce no MVP** com o alternador **`Mais MOTMs | Nota Média`** e os dois prêmios opcionais combináveis (`Mais MOTMs` + `Maior Nota Média`).
>   - Em **`full_with_cards`** com Notas **`Desligado`**: todas as abas ativas e `/standings/mvp` exibe apenas **`Mais MOTMs`**.
>   - Em **`score_and_scorers`** (*Placar + Marcadores*, que pela `A18` **não** coleta assistências, cartões nem MOTM): `/standings` exibe apenas **`Tabela`**, **`Artilharia`** e **`Luva de Ouro`** (ocultando `Assistências`, `Disciplina` e `Craque / MOTM`).
>   - Em **`score_only`**: `/standings` exibe apenas **`Tabela`** e **`Luva de Ouro`**.
> - **Impacto em `D4`:** quando Participação/Notas estiverem ativas (`optional | required` sob `full_with_cards`), o MVP já contabiliza **(1) o goleiro real** de cada jogo na Luva de Ouro (mantendo o goleiro titular do `Plano A` / Slot 0 — fallback maior OVR — como *fallback* para ligas sem notas/participação) e **(2) `Jogos (J)` reais** por atleta de linha com médias exatas (`G/J`, `A/J`), preservando totais absolutos / *"Jogos do Clube"* apenas em ligas sem coleta de participação. Além disso, a participação real alimenta a detecção automática de escalação irregular de atleta suspenso em campo (`A18` `D4`).
