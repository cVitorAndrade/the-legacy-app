# Micro-Auditoria `A05` — Wizard Passo 02A (`competitions` — Ligas, Zonas, Zero Playoffs & Clubes/Divisão)

- **Status:** `validado`
- **Trilha:** T2 — Wizard de Criação & Deploy
- **Data da auditoria:** 2026-12-21
- **Regime:** Somente leitura de código (zero alterações em código de produção ou migrações)
- **Resumo de achados:** **16 achados** (`4 CRÍTICA` · `6 ALTA` · `4 MÉDIA` · `2 BAIXA`)

---

## 1. Escopo Auditado (Leitura Integral Linha a Linha)

### Frontend — Passo 02A (`competitions/**` — Ligas, Zonas & Compartilhados)
- `apps/web/app/app/federations/new/competitions/page.tsx`
- `apps/web/app/app/federations/new/competitions/_components/types.ts`
- `apps/web/app/app/federations/new/competitions/_components/competitions-wizard.tsx`
- `apps/web/app/app/federations/new/competitions/_components/use-competitions-wizard.ts`
- `apps/web/app/app/federations/new/competitions/_components/competition-validation.ts`
- `apps/web/app/app/federations/new/competitions/_components/competitions-summary-sidebar.tsx`
- `apps/web/app/app/federations/new/competitions/_components/league-accordion-item.tsx`
- `apps/web/app/app/federations/new/competitions/_components/tabs/league-general-tab.tsx`
- `apps/web/app/app/federations/new/competitions/_components/tabs/league-zones-tab.tsx`
- `apps/web/app/app/federations/new/competitions/_components/tabs/standings-zones-preview.tsx`
- `apps/web/app/app/federations/new/competitions/_components/tabs/tiebreakers-sortable-section.tsx`
- `apps/web/app/app/federations/new/competitions/_components/tabs/competition-schedule-tab.tsx` *(leitura de fronteira para `calendarMode` / `scheduleConfig`)*
- `apps/web/app/app/federations/new/competitions/_components/shared/{competition-color-picker.tsx,points-scoring-fields.tsx,remove-competition-dialog.tsx}`
- `apps/web/app/app/federations/new/_shared/{wizard-steps.ts,number-stepper.tsx}`
- `packages/ui/src/components/ui/sortable.tsx` *(verificação de acessibilidade de teclado/foco em `TiebreakersSortableSection`)*

### Backend — Módulo `competition` & Deploy de Ligas
- `apps/api/src/modules/competition/domain/enums/competition.enum.ts`
- `apps/api/src/modules/competition/domain/entities/{competition.entity.ts,competition-stage.entity.ts,competition-series.entity.ts,competition-qualification-rule.entity.ts}` (+ `competition.entity.spec.ts`)
- `apps/api/src/modules/competition/domain/services/competition-stage-compiler.ts` (+ `.spec.ts`)
- `apps/api/src/modules/competition/domain/repositories/competition.repository.ts`
- `apps/api/src/modules/competition/application/dtos/competition-summary.dto.ts`
- `apps/api/src/modules/competition/application/use-cases/provision-season-competitions/provision-season-competitions.use-case.ts` (+ `.spec.ts`)
- `apps/api/src/modules/competition/application/use-cases/list-season-competitions/list-season-competitions.use-case.ts`
- `apps/api/src/modules/competition/application/use-cases/list-seasons-competitions/list-seasons-competitions.use-case.ts`
- `apps/api/src/modules/competition/infrastructure/database/prisma/mappers/prisma-competition.mapper.ts` (+ `.spec.ts`)
- `apps/api/src/modules/competition/infrastructure/database/prisma/repositories/prisma-competition.repository.ts` (+ `.spec.ts`)
- `apps/api/src/modules/competition/competition.module.ts` (+ `.spec.ts`)

### Cruzamentos de Contrato, Consumidores Downstream, Banco & Documentação
- Ponte Web → API e Deploy: `apps/web/lib/federations.api.ts`, `apps/api/src/modules/federation/infrastructure/http/dtos/deploy-federation-request.dto.ts`, `apps/api/src/modules/federation/application/use-cases/deploy-federation/deploy-federation.use-case.ts`, `apps/api/src/modules/federation/application/use-cases/get-federation-dashboard/get-federation-dashboard.use-case.ts`
- Leitores downstream de `step2Competitions` e divisão de clubes:
  - `apps/web/app/app/federations/new/finances/{page.tsx,_components/use-finances-wizard.ts,_components/match-bonuses-section.tsx}`
  - `apps/web/app/app/federations/new/market/_components/use-operations-wizard.ts`
  - `apps/web/app/app/federations/new/draft/{page.tsx,_components/use-draft-wizard.ts}`
  - `apps/web/app/app/federations/new/review/_components/{review-types.ts,review-validation.ts,review-dossier-accordion.tsx,use-review-wizard.ts}`
  - `packages/draft-core/src/draft-engine.ts` (`getDivisionAssignments`)
  - `apps/web/app/app/federations/[federationId]/onboarding/_components/onboarding-mock-data.ts` (`buildOnboardingScenarioFromManifest`)
- Banco e migrações: `packages/database/prisma/schema.prisma`, `packages/database/prisma/migrations/20261207023855_add_federation_core_and_opt_snapshots/migration.sql`, `packages/database/prisma/migrations/20261213171000_consolidate_multi_season_foundation/migration.sql`, `apps/api/test/database-constraints.e2e-spec.ts`
- Documentação e ADRs: `docs/ai/{plano-micro-auditoria.md,produto-e-dominio.md,catalogo-de-regras.md}`, `docs/adr/{0002-modelagem-competicoes-por-stages.md,0005-series-de-competicoes-partidas-disciplina-e-sala-de-trofeus.md}`

---

## 2. Conformidades & Pontos Fortes Verificados

- **Modelagem multi-temporada (`CMP-SER-01`):** `CompetitionSeries` + `Competition` (`@@unique([seasonId, seriesId])`) + `CompetitionStage` (`@@unique([competitionId, order])`) já estão implementados com persistência em duas fases no `PrismaCompetitionRepository.createManyCompetitions` (`prisma-competition.repository.ts:39-67`), resolvendo com segurança FKs mútuas/cíclicas (`Série A ↔ Série B`) e escopando o `updateMany` por `federationId` (`PLT-TEN-01`).
- **Compilação determinística de stages (`CMP-FMT-01`):** `compileLeagueStages` é uma função pura com injeção de `createdAt` e `generateId`, compilando `points` → `[LEAGUE]` e `points_knockout` → `[LEAGUE, KNOCKOUT]`.
- **Sincronização reativa Copa → Tabela de Zonas da Liga:** `getDerivedLeagueCupQualifications` (`competition-validation.ts:181-265`) projeta automaticamente as vagas de copas sobre a barra de zonas da liga (com deep-link de clique direto para a aba `"Classificação & Vagas"` da copa em `league-zones-tab.tsx:365-397`).
- **Acessibilidade de arraste por teclado em Critérios de Desempate:** `TiebreakersSortableSection` fornece anúncios completos em pt-BR para leitores de tela (`onDragStart/Over/End/Cancel`), e `SortableItem` (`@repo/ui`) entrega `focus-visible:ring-1` e `KeyboardSensor` nativamente.
- **Proteção contra exclusão acidental da última liga:** `canRemoveLeague = state.leagues.length > 1` impede deixar a federação sem nenhuma divisão, e `RemoveCompetitionDialog` solicita confirmação explícita antes de remover.
- **Respeito a `prefers-reduced-motion`:** `LeagueAccordionItem` (`useReducedMotion`) e `focusCompetition` (`matchMedia`) desativam transições suaves quando o usuário prefere movimento reduzido.

---

## 3. Achados Numerados (`A05-01`–`A05-16`)

### CRÍTICA

#### `A05-01` — Playoffs de Acesso e Permanência ainda presentes de ponta a ponta (UI, validação, API, DTO, domínio, banco e docs) — violação da Premissa #1 ("Zero Playoffs")
- **Severidade:** `CRÍTICA`
- **Camada:** `UI + API + Domínio + Banco + Docs`
- **Regra(s):** Premissa #1 (`plano-micro-auditoria.md` §3 — *Zero Playoffs*), `fonte-unica-de-regras`
- **Arquivos e linhas:**
  - UI & Validação Passo 02:
    - `apps/web/app/app/federations/new/competitions/_components/types.ts:83-85, 310-312` (`promotionPlayoffSlots`, `promotionPlayoffTarget`, `relegationPlayoffSlots`)
    - `apps/web/app/app/federations/new/competitions/_components/tabs/league-zones-tab.tsx:78, 250-346` (toda a seção visual *"Playoff de Acesso"* + *"Adversário do Playoff"* + *"Playoff de Permanência"*)
    - `apps/web/app/app/federations/new/competitions/_components/competition-validation.ts:13, 15, 916-925, 929, 932, 956-965, 991-1002, 1065, 1067`
    - `apps/web/app/app/federations/new/competitions/_components/tabs/standings-zones-preview.tsx:31-32, 34-35, 48-49, 51-52, 66-67`
    - `apps/web/app/app/federations/new/competitions/_components/use-competitions-wizard.ts:219`
  - Revisão & Ponte API:
    - `apps/web/app/app/federations/new/review/_components/use-review-wizard.ts:177-179`
    - `apps/web/lib/federations.api.ts:167-168, 360-361`
  - Backend & Banco:
    - `apps/api/src/modules/federation/infrastructure/http/dtos/deploy-federation-request.dto.ts:315-322`
    - `apps/api/src/modules/federation/application/use-cases/deploy-federation/deploy-federation.use-case.ts:81-82`
    - `apps/api/src/modules/competition/application/use-cases/provision-season-competitions/provision-season-competitions.use-case.ts:40-41, 197-198`
    - `apps/api/src/modules/competition/domain/entities/competition.entity.ts:35-36, 56-57, 130-131, 139-142, 153-154, 187-188, 251-256`
    - `apps/api/src/modules/competition/infrastructure/database/prisma/mappers/prisma-competition.mapper.ts:121-122, 174-175`
    - `packages/database/prisma/schema.prisma:515-516`
  - Documentação & Acoplamentos:
    - `docs/adr/0002-modelagem-competicoes-por-stages.md:10`
    - `apps/web/app/app/federations/new/finances/_components/match-bonuses-section.tsx:349` (*"e playoffs das divisões"*)
    - `apps/web/app/app/federations/[federationId]/standings/_components/{standings-engine.ts,cup-engine.ts,standings-page-shell.tsx}` (`A17`)
- **Comportamento atual:**
  - Toda a stack mantém campos, controles de UI, lógica de cálculo de zonas, payload HTTP, DTO, entidade, mapper e colunas SQL para `promotionPlayoffSlots`, `promotionPlayoffTarget` e `relegationPlayoffSlots`. Note-se inclusive que `promotionPlayoffTarget` já era um campo fantasma no frontend (nem sequer enviado em `federations.api.ts`).
- **Comportamento esperado:**
  - Remover integralmente `promotionPlayoffSlots`, `promotionPlayoffTarget` e `relegationPlayoffSlots` da UI, tipos, validação, preview, ponte API, DTO, entidade, mapper, schema Prisma (com nova migração de drop das colunas — estratégia expand/contract segura) e documentação. Acesso e descenso são exclusivamente diretos.

---

#### `A05-02` — Deadlock com 2–3 clubes (`min={4}`) e desconexão total entre Passo 02 e os clubes selecionados no Passo 01
- **Severidade:** `CRÍTICA`
- **Camada:** `UI + Fluxo entre Passos`
- **Regra(s):** Premissa #2 (`plano-micro-auditoria.md` §3 — *Mínimo de 2 times*), Decisão Validada `A04 #3`, `fonte-unica-de-regras`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/competitions/_components/tabs/league-general-tab.tsx:149-158` (`min={4}`)
  - `apps/web/app/app/federations/new/competitions/_components/use-competitions-wizard.ts:26-27, 87-99, 593-610`
  - `apps/web/app/app/federations/new/competitions/_components/types.ts:379-429` (`INITIAL_LEAGUES`, `INITIAL_CUPS`)
  - `apps/web/app/app/federations/new/competitions/_components/competition-validation.ts:1070-1285`
  - `apps/web/app/app/federations/new/competitions/_components/competitions-summary-sidebar.tsx:104-121`
  - Contraste no Passo 06 e Backend: `apps/web/app/app/federations/new/review/_components/review-validation.ts:499-515` e `apps/api/src/modules/federation/application/use-cases/deploy-federation/deploy-federation.use-case.ts:452-458`
- **Comportamento atual:**
  1. **Deadlock para federações de 2 ou 3 clubes:** o `NumberStepper` em `league-general-tab.tsx:154` trava `min={4}`, embora o Passo 01, o DTO (`@Min(2)`), a entidade `Competition` (`>= 2`) e a Premissa #2 aceitem **2 ou 3 clubes**. Como o Passo 06 e o `DeployFederationUseCase` exigem `sum(league.clubsCount) === selectedClubIds.length`, qualquer federação com 2 ou 3 clubes fica permanentemente impedida de publicar!
  2. **Passo 02 ignora o Passo 01:** `useCompetitionsWizard` nunca lê `WIZARD_STORAGE_KEYS.step1Setup`. Sempre nasce com `INITIAL_LEAGUES` (`20 + 20 = 40` vagas em 2 divisões) e `INITIAL_CUPS` (Copa Nacional com `8 + 8 = 16`), mesmo quando o organizador escolheu `16` clubes (novo default da `A04 #3`) ou `8` clubes no Passo 01.
  3. **Divergência só descoberta no Passo 06:** `validateCompetitions` não recebe o total de clubes do Passo 01 e mostra **"Estrutura Validada"** em verde mesmo quando o Passo 01 tem `16` clubes e o Passo 02 soma `40` — o erro só aparece 4 telas depois, no Passo 06!
- **Comportamento esperado:**
  - Alterar `min={2}` em `league-general-tab.tsx:154`.
  - Ler `WIZARD_STORAGE_KEYS.step1Setup` no Passo 02 e inicializar automaticamente as divisões (quando não houver rascunho customizado do Passo 02) seguindo a **Decisão Validada `A04 #3`**: `N <= 20` → **1 divisão única** com `N` clubes (sem `relegationSlots` nem `qual-2` órfã na Copa inicial); `N > 20` → `Math.ceil(N / 20)` divisões equilibradas de no máximo `20` clubes (resto nas superiores).
  - Exibir uma barra de contexto no topo do Passo 02 (como já existe nos Passos 03, 04 e 05) mostrando `Clubes no Passo 01: N` vs `Vagas nas Ligas: M`, e acusar **erro bloqueante imediato** no Passo 02 sempre que `M !== N` (com ação rápida para ajustar automaticamente).

---

#### `A05-03` — Ausência de alocação explícita de Clubes × Divisões no Wizard e 3 algoritmos divergentes no monorepo (Deploy vs `@repo/draft-core` vs Preview)
- **Severidade:** `CRÍTICA`
- **Camada:** `UI + API + Domínio`
- **Regra(s):** `FED-CLB-01`, `fonte-unica-de-regras`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/competitions/page.tsx:1-17` (não busca `fetchDefaultOptCatalogServer()` via SSR, diferentemente de `setup/page.tsx`, `finances/page.tsx`, `draft/page.tsx` e `review/page.tsx`)
  - `apps/web/app/app/federations/new/competitions/_components/types.ts:61-86` (`LeagueConfig` não armazena `clubIds` nem existe mapa `clubId → leagueId`)
  - `apps/api/src/modules/federation/infrastructure/http/dtos/deploy-federation-request.dto.ts:242-326` (sem campo de alocação de clubes por divisão)
  - `apps/api/src/modules/federation/application/use-cases/deploy-federation/deploy-federation.use-case.ts:441-482, 508-544` (distribuição **#1 — sequencial por ordem de seleção `selectedClubIds`**)
  - `packages/draft-core/src/draft-engine.ts:171-196` + `apps/web/app/app/federations/new/review/_components/review-types.ts:450` (distribuição **#2 — sequencial por ordem do catálogo `.opt`**)
  - `apps/web/app/app/federations/[federationId]/onboarding/_components/onboarding-mock-data.ts:749-755` (distribuição **#3 — proporcional em fatias iguais**, ignorando `league.clubsCount`)
- **Comportamento atual:**
  - Quando a federação tem **2 ou mais divisões**, não existe nenhum lugar no Wizard para o organizador definir **quais clubes vão para a Série A e quais vão para a Série B**.
  - Em vez disso, três camadas diferentes inventam alocações conflitantes:
    1. **Deploy real (`deploy-federation.use-case.ts:508-544`):** preenche a Série A, depois a Série B, seguindo a **ordem exata em que o usuário clicou os checkboxes no Passo 01** (`uniqueSelectedClubIds`). Isso define no PostgreSQL tanto `SeasonClub.divisionCompetitionId` quanto o **orçamento inicial do clube** quando `budgetMode === 'by_division'` (`:535-542`)!
    2. **Simulador do Draft (`@repo/draft-core:171-196`):** recebe `catalogClubs.filter(c => clubSet.has(c.id))` (ordenado pelo índice do `.opt`, **não** pela ordem de seleção do usuário!) e particiona sequencialmente — logo, quando `clubOrderMode === "by_division"`, o simulador do Passo 05 pode colocar clubes em divisões **diferentes** das que o backend gravará no deploy!
    3. **Preview de Onboarding (`onboarding-mock-data.ts:749-755`):** calcula `Math.floor((index * divisions.length) / selectedIds.length)`, dividindo os clubes em partes iguais e **ignorando completamente `league.clubsCount`** (ex.: Série A = 4 e Série B = 12 vira 8 na Série A e 8 na Série B).
- **Comportamento esperado:**
  - Definir uma **fonte única** para a distribuição `clube → divisão` em todo o Wizard e no contrato de Deploy (com UI explícita no Passo 02 quando houver 2+ ligas — ver *Dúvida #1*), validando no backend que cada clube selecionado pertence a exatamente uma liga e que cada liga recebe exatamente `clubsCount` clubes.

---

#### `A05-04` — Corrupção de estado nas mutações de liga (`REMOVE_LEAGUE`, `ADD_LEAGUE`, `UPDATE_LEAGUE`): zonas órfãs, `zone-overflow` instantâneo e quebra em cadeia na pirâmide e copas
- **Severidade:** `CRÍTICA`
- **Camada:** `UI`
- **Regra(s):** `estados-de-interface`, `fonte-unica-de-regras`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/competitions/_components/use-competitions-wizard.ts:154-255`
  - `apps/web/app/app/federations/new/competitions/_components/tabs/league-zones-tab.tsx:148, 206`
  - `apps/web/app/app/federations/new/competitions/_components/competition-validation.ts:949-977`
- **Comportamento atual:**
  1. **`REMOVE_LEAGUE` (`:206-255`) não limpa `relegationSlots` / `promotionSlots` nem religa divisões adjacentes:**
     - Ao remover `league-serie-b` da configuração inicial, `league-serie-a` tem `relegationDestinationId` trocado para `"none"`, **mas `relegationSlots` permanece `4`**! Ao reduzir `league-serie-a` para 4 clubes (ou 2–3), ocorre erro imediato `zone-overflow` e na barra de preview o próprio **1º lugar** aparece pintado de vermelho como *"Rebaixamento Direto"* (`competition-validation.ts:949` checa rebaixamento antes de `pos === 1`), fazendo *"Campeão"* sumir da legenda!
     - Ao remover uma divisão intermediária (ex.: Série B entre Série A e Série C), a Série A fica com `relegationDestinationId: "none"` e `relegationSlots: 4`, enquanto a Série C sobe para `divisionLevel = 2` com `promotionDestinationId: "none"` e `promotionSlots: 4` — desconectando a pirâmide.
     - Nas copas (`:236-245`), `qual-2` da Copa Nacional tem `sourceCompetitionId` trocado para `"none"`, ficando como regra órfã quebrada (`cup-missing-source`) exigindo remoção manual pelo usuário.
  2. **`ADD_LEAGUE` (`:166-204`) provoca `zone-overflow` e colisões de identidade:**
     - Sempre força `relegationSlots: league.relegationSlots || 4` na divisão imediatamente acima e cria a nova divisão com `clubsCount: 20` e `promotionSlots: 4`. Se a divisão acima tiver `2`, `3` ou `4` clubes (ou já tiver `promotionSlots + 4 > clubsCount`, ex.: 6 clubes com 4 subindo), clicar em *"Adicionar Divisão"* quebra a validação instantaneamente!
     - Após remover uma divisão do meio e adicionar nova divisão, `createDefaultLeague(nextDivisionLevel, ...)` pode gerar nome/sigla já usados por outra divisão restante (ex.: duas `"Série C"` / `"SRC"`).
  3. **`UPDATE_LEAGUE` (`:154-164`) não faz clamp ao reduzir `clubsCount` nem sincroniza slots com destinos:**
     - Diminuir `clubsCount` mantém `promotionSlots`, `relegationSlots` e `playoffQualifiers` acima do novo limite (`NumberStepper` exibe `value > max` até o usuário interagir; `Select` de `playoffQualifiers` mantém `8` ou `16` em liga de `4` clubes).
     - Trocar `promotionDestinationId` / `relegationDestinationId` para `"none"` mantém os slots `> 0`; zerar slots mantém o destino apontando para a outra liga.
- **Comportamento esperado:**
  - `REMOVE_LEAGUE`: se era a última divisão, zerar `relegationSlots` da nova última divisão; se era divisão intermediária, religar automaticamente `acima.relegationDestinationId = abaixo.id` e `abaixo.promotionDestinationId = acima.id` (ajustando slots ao limite válido); remover ou avisar explicitamente regras de copa que apontavam exclusivamente para a liga excluída.
  - `ADD_LEAGUE`: calcular `relegationSlots` / `promotionSlots` seguros respeitando `clubsCount` disponível (`Math.min(4, maxSafeSlots)`), gerar nome/sigla únicos e adaptar `clubsCount` às vagas restantes do Passo 01.
  - `UPDATE_LEAGUE`: aplicar clamp determinístico em `promotionSlots`, `relegationSlots` e `knockoutQualifiers` ao reduzir `clubsCount`, e manter consistência entre `slots === 0 ↔ destinationId === "none"`.

---

### ALTA

#### `A05-05` — Perda silenciosa de alterações no Passo 02 (sem auto-save em `sessionStorage`), hidratação sem Zod, 4 schemas duplicados e rótulo enganoso `"Competições Salvas"`
- **Severidade:** `ALTA`
- **Camada:** `UI + Contrato compartilhado`
- **Regra(s):** `estados-de-interface`, Decisão Validada `A04 #6`, `typescript-e-modelagem`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/competitions/_components/use-competitions-wizard.ts:108-127, 133-151, 593-610, 709-731`
  - `apps/web/app/app/federations/new/competitions/_components/competitions-summary-sidebar.tsx:379-406`
  - Schemas duplicados de `step2Competitions`:
    - `apps/web/app/app/federations/new/finances/_components/use-finances-wizard.ts:62-92`
    - `apps/web/app/app/federations/new/market/_components/use-operations-wizard.ts:31-67`
    - `apps/web/app/app/federations/new/draft/_components/use-draft-wizard.ts:104-118`
    - `apps/web/app/app/federations/new/review/_components/use-review-wizard.ts:154-224`
- **Comportamento atual:**
  1. **Sem auto-save (mesmo padrão da `A04-01`):** `useCompetitionsWizard` só grava em `sessionStorage` dentro de `continueToNextStep` (`:717-720`). Recarregar (`F5`), clicar em qualquer etapa no `WizardStepHeader` ou clicar no próprio botão `"Voltar ao Passo 01"` na sidebar (`competitions-summary-sidebar.tsx:396-406`) **descarta silenciosamente todas as edições** feitas no Passo 02!
  2. **Validação manual rasa na hidratação (`isValidDraftPayload`, `:108-127`):** verifica apenas se `leagues` é array não-vazio com `id`, `clubsCount` e `tiebreakers`, e se `cups` é array — aceita objetos malformados em `cups`, strings vazias em enums, `clubsCount < 2` ou campos ausentes (causando crash em runtime). Enquanto isso, Passos 03, 04, 05 e 06 mantêm **4 cópias divergentes** de `step2StorageSchema` em Zod.
  3. **CTA principal enganoso ao reabrir o Passo 02:** `HYDRATE_DRAFT` seta `draftSaved: true` (`:148`), fazendo o botão principal da sidebar exibir `"Competições Salvas"` (`competitions-summary-sidebar.tsx:379-381`) em vez de `"Avançar para Finanças"` toda vez que o usuário volta à etapa!
- **Comportamento esperado:**
  - Implementar auto-save em `sessionStorage` após a hidratação inicial (conforme Decisão `A04 #6`), extrair um **único schema Zod compartilhado** `step2CompetitionsStorageSchema` (e função compartilhada de fallback/inicialização a partir do Passo 01) reutilizado nos Passos 02–06, e manter o rótulo do botão de avanço sempre claro (*"Avançar para Finanças"*).

---

#### `A05-06` — Formato `points_knockout` (Pontos Corridos + Mata-Mata): terminologia "Playoffs" residual, sem destaque nas zonas, falta de validação `qualifiers <= clubsCount` no backend e regras da 2ª fase hardcoded/omitidas
- **Severidade:** `ALTA`
- **Camada:** `UI + API + Domínio + Docs`
- **Regra(s):** Premissa #1 (`plano-micro-auditoria.md` §3), `CMP-FMT-01`, `fonte-unica-de-regras`
- **Arquivos e linhas:**
  - `apps/api/src/modules/competition/domain/services/competition-stage-compiler.ts:50-115`
  - `apps/web/app/app/federations/new/competitions/_components/tabs/league-general-tab.tsx:45, 211-283`
  - `apps/web/app/app/federations/new/competitions/_components/competition-validation.ts:914-1068, 1126-1143`
  - `apps/web/app/app/federations/new/competitions/_components/types.ts:70-72, 297-299`
  - `apps/web/lib/federations.api.ts:156-158, 349-351`
  - `apps/api/src/modules/federation/infrastructure/http/dtos/deploy-federation-request.dto.ts:272-283`
  - `docs/ai/produto-e-dominio.md:107`, `docs/adr/0002-modelagem-competicoes-por-stages.md:10, 26`
- **Comportamento atual:**
  1. **Terminologia "Playoffs" na Stage 2 e nos docs:** `compileLeagueStages` nomeia a Stage 2 literalmente `'Playoffs'` (`:102`) e lança erro citando `'Ligas com playoffs'` (`:58`); `produto-e-dominio.md:107` e `ADR 0002` também usam *"Playoffs"*. Pela Premissa #1, deve usar **"Mata-Mata Final"** / **"Fase Eliminatória"** (nunca *"Playoff"*).
  2. **Backend aceita `qualifiers > clubsCount`:** `compileLeagueStages` **nem recebe `clubsCount`** na assinatura `LeagueStageCompileInput` (`:6-20`), validando apenas `>= 2`. Via API direta, é possível criar uma liga de `4` clubes com `playoffQualifiers: 16`! Além disso, o DTO (`deploy-federation-request.dto.ts:273`) aceita `@Min(0)` sem exigir `>= 2` quando `leagueFormat === 'points_knockout'`, nem valida potência de 2 / paridade.
  3. **Opções inválidas selecionáveis na UI:** `PLAYOFF_QUALIFIER_OPTIONS = [2, 4, 8, 16]` (`league-general-tab.tsx:45`) oferece `8` e `16` mesmo quando a liga tem `4` clubes; e em uma liga de `2` ou `3` clubes, ligar `points_knockout` já abre com o default `4` em erro imediato.
  4. **Regras essenciais da 2ª fase hardcoded ou omitidas:** `compileLeagueStages` (`:104-110`) fixa `awayGoalsRule: false` e `thirdPlaceMatch: false` sem oferecer controle na UI e **omite completamente `tiebreak`** (`extra_time_penalties | penalties_direct`) e **`seedingMode`** (ex.: cruzamento olímpico `1º × Nº` com mando da volta do melhor colocado), deixando o motor de mata-mata sem especificação de desempate!
  5. **Barra de zonas ignora `points_knockout`:** em `computeStandingsSlots` (`competition-validation.ts:967-977`), o `1º` lugar aparece como *"Campeão — Premiação máxima e título"* mesmo em `points_knockout` (quando o título só sai após a 2ª fase!) e os classificados `1º..Nº` ao Mata-Mata Final não têm destaque visual na barra de zonas.
- **Comportamento esperado:**
  - Renomear Stage 2 para `'Mata-Mata Final'` (ou `'Fase Eliminatória'`), limpar termos `"playoff"` em código/erros/docs, passar `clubsCount` para `compileLeagueStages` validando `2 <= qualifiers <= clubsCount` (ou `< clubsCount` conforme *Dúvida #2*), filtrar opções incompatíveis na UI, destacar Top N na barra de zonas de `points_knockout` e definir explicitamente as regras da 2ª fase (*ver Dúvida #2*).

---

#### `A05-07` — Invariantes de Zonas, Destinos e Pirâmide quebrados na UI e no Backend (auto-referência, inversão hierárquica, 100% rebaixados, `divisionLevel = 1` com acesso e falso positivo `"Pirâmide Equilibrada"`)
- **Severidade:** `ALTA`
- **Camada:** `UI + API + Domínio`
- **Regra(s):** `CMP-SER-01`, `fonte-unica-de-regras`, `seguranca-de-aplicacao`
- **Arquivos e linhas:**
  - `apps/api/src/modules/competition/domain/entities/competition.entity.ts:149-160, 179-191`
  - `apps/api/src/modules/competition/application/use-cases/provision-season-competitions/provision-season-competitions.use-case.ts:154-179`
  - `apps/web/app/app/federations/new/competitions/_components/tabs/league-zones-tab.tsx:52, 167-177, 189-247`
  - `apps/web/app/app/federations/new/competitions/_components/competition-validation.ts:1214-1244`
- **Comportamento atual:**
  1. **100% rebaixados ou promovidos no Backend (`competition.entity.ts:149-160`):** valida apenas `promotionSlots + relegationSlots > clubsCount`, aceitando `relegationSlots === clubsCount` (ex.: liga de 4 times com 4 rebaixados, rebaixando o próprio campeão!) ou `promotionSlots === clubsCount` (na UI o stepper trava em `clubsCount - 1`, mas o backend aceita).
  2. **1ª Divisão aceita acesso no Backend:** `Competition` e `ProvisionSeasonCompetitionsUseCase` não rejeitam `divisionLevel === 1` com `promotionSlots > 0` ou `promotionDestinationId !== null`.
  3. **Auto-referência e inversão hierárquica aceitas (UI e Backend):**
     - No backend (`provision-season-competitions.use-case.ts:154-179`), basta o destino existir em `leagueTempIds`: **aceita `promotionDestinationId === league.id` e `relegationDestinationId === league.id`** (liga promovendo/rebaixando para si mesma!), bem como promover para divisão **inferior** (`Série B → Série C`) ou rebaixar para divisão **superior** (`Série B → Série A`)!
     - Na UI (`league-zones-tab.tsx:52, 171, 228`), `otherLeagues` **não filtra por `divisionLevel`**, oferecendo *"Série C (3ª Div.)"* como destino de promoção da Série B e *"Série A (1ª Div.)"* como destino de rebaixamento da Série B!
  4. **Contradição `slots ↔ destinationId` nunca validada:** nem UI nem backend impedem `promotionSlots > 0` com destino `"none"`, `relegationSlots > 0` com destino `"none"` (ex.: rebaixamento configurado em liga única ou na última divisão!), ou `slots === 0` mantendo destino preenchido.
  5. **Falso positivo `"Pirâmide Equilibrada"` (`competition-validation.ts:1214-1244`):** compara apenas `upper.relegationSlots !== lower.promotionSlots` sem checar se `upper.relegationDestinationId === lower.id` e `lower.promotionDestinationId === upper.id`. Se ambas tiverem `4` vagas apontando para `"none"` (ou para ligas erradas), a UI exibe o selo positivo **"Pirâmide Equilibrada"**!
- **Comportamento esperado:**
  - Bloquear no domínio e na UI: auto-referência (`dest !== id`), inversão hierárquica (`promotionDest.divisionLevel < league.divisionLevel` e `relegationDest.divisionLevel > league.divisionLevel`), `divisionLevel === 1` com `promotionSlots > 0`, `relegationSlots >= clubsCount` / `promotionSlots >= clubsCount` (garantindo que o 1º colocado da 1ª divisão nunca caia e ao menos 1 clube permaneça ou cumpra zona válida), e incoerência `slots ↔ destinationId` (*ver Dúvida #3*).
  - Filtrar selects da UI apenas pelas divisões hierarquicamente válidas e verificar destinos reais no cálculo de `pyramid-mismatch` / `pyramid-balanced`.

---

#### `A05-08` — Pontuação (`pointsWin/Draw/Loss`) aceita negativos/incoerentes e `tiebreakers` aceita lista vazia, duplicados ou IDs arbitrários (DTO, Domínio e UI)
- **Severidade:** `ALTA`
- **Camada:** `UI + API + Domínio`
- **Regra(s):** `fonte-unica-de-regras`, `contratos-de-api`, `typescript-e-modelagem`
- **Arquivos e linhas:**
  - `apps/api/src/modules/federation/infrastructure/http/dtos/deploy-federation-request.dto.ts:285-296`
  - `apps/web/app/app/federations/new/review/_components/use-review-wizard.ts:167-169`
  - `apps/api/src/modules/competition/domain/services/competition-stage-compiler.ts:64-78`
  - `apps/web/app/app/federations/new/competitions/_components/shared/points-scoring-fields.tsx:38-78`
  - `apps/web/app/app/federations/new/competitions/_components/tabs/tiebreakers-sortable-section.tsx:113-155`
  - `apps/web/app/app/federations/new/competitions/_components/competition-validation.ts:1070-1285`
- **Comportamento atual:**
  1. **Pontuação sem piso nem coerência:** `DeployLeagueDto` (`:285-292`) e `leagueConfigSchema` (`use-review-wizard.ts:167-169`) usam apenas `@IsInt()` / `z.number().int()` — **aceitam valores negativos** (ex.: `pointsWin: -3`) e valores ilimitados. Mesmo na UI (`points-scoring-fields.tsx` com `0..10`), não há validação contra configurações absurdas como `V=0, E=0, D=0` ou `V=1, E=3, D=5` (derrota valendo mais que vitória).
  2. **`tiebreakers` sem validação canônica:** o DTO (`:294-296`) e o compilador aceitam `tiebreakers: []` (array vazio), strings arbitrárias (`["foo"]`) ou critérios repetidos (`["wins", "wins"]`).
  3. **Critério `"Sorteio"` (`draw`) reordenável para 1º lugar:** em `tiebreakers-sortable-section.tsx`, o organizador pode arrastar `"Sorteio"` para a 1ª posição (acima de Vitórias e Saldo de Gols) sem nenhum aviso ou trava, anulando todos os critérios esportivos abaixo dele.
- **Comportamento esperado:**
  - Validar `0 <= points* <= 10` (ou faixa oficial) + coerência (`pointsWin > pointsDraw >= pointsLoss`) na UI, Zod, DTO e domínio (*ver Dúvida #4a*).
  - Definir enum canônico compartilhado de `TIEBREAKER_IDS`, exigindo no DTO e domínio critérios válidos, únicos e lista não-vazia; definir a política para `"Sorteio"` (`draw`) na UI (*ver Dúvida #4b*).

---

#### `A05-09` — Ausência de validação de unicidade de `divisionLevel`, `name`, `acronym` e formato hex de `color` (UI + Backend) e impossibilidade de reordenar divisões
- **Severidade:** `ALTA`
- **Camada:** `UI + API + Domínio`
- **Regra(s):** `CMP-SER-01`, `seguranca-de-aplicacao`, `fonte-unica-de-regras`
- **Arquivos e linhas:**
  - `apps/api/src/modules/federation/application/use-cases/deploy-federation/deploy-federation.use-case.ts:363-376, 508-510`
  - `apps/api/src/modules/competition/application/use-cases/provision-season-competitions/provision-season-competitions.use-case.ts:106-149`
  - `apps/api/src/modules/federation/infrastructure/http/dtos/deploy-federation-request.dto.ts:253-263`
  - `apps/api/src/modules/competition/domain/entities/{competition.entity.ts:86-92,179-182,competition-series.entity.ts:78-84}`
  - `apps/web/app/app/federations/new/competitions/_components/competition-validation.ts:1092-1110`
  - `apps/web/app/app/federations/new/competitions/_components/league-accordion-item.tsx:86-89`
  - `apps/web/app/app/federations/new/competitions/_components/use-competitions-wizard.ts:166-255`
- **Comportamento atual:**
  1. **`divisionLevel` duplicado ou com lacunas no Backend:** o backend aceita duas ligas ambas com `divisionLevel: 1` (o que já foi sinalizado como bug crítico na `A13`, pois `club_draw` agrupa clubes por `divisionLevel`, fundindo as duas ligas no mesmo pote!), ou saltos `1, 5`, além de `Competition` aceitar `divisionLevel: null` ou `<= 0` mesmo com `kind === 'league'` (e `divisionLevel` preenchido em `kind === 'cup'`).
  2. **Nomes e siglas duplicados sem bloqueio/aviso:** tanto a UI quanto o backend aceitam duas competições com o mesmo `name` (case-insensitive) ou mesma `acronym` (ex.: duas `"SAE"` na mesma temporada), confundindo tabelas, badges, financeiro e classificações de copas.
  3. **`color` sem validação `#RRGGBB`:** DTO e entidades aceitam qualquer string não-vazia em `color` (ex.: `"red; background:url(...)"`), que é interpolada em CSS inline (`boxShadow: \`0 0 12px ${league.color}\`` em `league-accordion-item.tsx:88`).
  4. **Sem reordenação de divisões na UI:** o organizador não consegue trocar a ordem de divisões (ex.: promover uma liga criada de 3ª para 2ª divisão) sem excluir e recriar toda a configuração.
- **Comportamento esperado:**
  - Exigir no domínio/backend: `divisionLevel` obrigatório e sequencial único `1..K` para ligas (e `null` para copas); `name` e `acronym` únicos (case-insensitive) entre competições da temporada; `color` validada por `/^#[0-9A-Fa-f]{6}$/` no DTO, domínio e UI; e avaliar botões de reordenação ↑/↓ na UI (*ver Dúvida #5b*).

---

#### `A05-10` — Ausência total de `CHECK` constraints e índice único parcial de `divisionLevel` nas tabelas de competições no PostgreSQL
- **Severidade:** `ALTA`
- **Camada:** `Banco`
- **Regra(s):** `CMP-FMT-01`, `CMP-SER-01`, `migracoes-e-schema`, `fonte-unica-de-regras`
- **Arquivos e linhas:**
  - `packages/database/prisma/schema.prisma:480-581`
  - `packages/database/prisma/migrations/20261207023855_add_federation_core_and_opt_snapshots/migration.sql:118-174`
  - `packages/database/prisma/migrations/20261213171000_consolidate_multi_season_foundation/migration.sql:350-448`
  - `apps/api/test/database-constraints.e2e-spec.ts` (nenhum teste de constraint de `competitions` / `competition_stages`)
- **Comportamento atual:**
  - Diferentemente das tabelas criadas posteriormente (`club_players`, `financial_ledger_entries`, `squad_game_plans`), as tabelas `competition_series`, `competitions`, `competition_stages` e `competition_qualification_rules` possuem **zero `CHECK` constraints** no PostgreSQL:
    - Aceitam `kind`, `format`, `category`, `status`, `type` arbitrários;
    - Aceitam `clubsCount <= 1`, `promotionSlots < 0`, `relegationSlots < 0`, `promotionSlots + relegationSlots >= clubsCount`;
    - Aceitam auto-referência (`"promotionDestinationId" = "id"` / `"relegationDestinationId" = "id"`);
    - Aceitam duas ligas com o mesmo `divisionLevel` na mesma temporada (sem índice único parcial `ON "competitions"("seasonId", "divisionLevel") WHERE "kind" = 'league'`);
    - Aceitam `divisionLevel IS NULL` em liga ou não-nulo em copa, `order < 1` em `competition_stages`, e `color` não-hex;
    - Mantêm as colunas obsoletas `promotionPlayoffSlots` e `relegationPlayoffSlots`.
- **Comportamento esperado:**
  - Criar nova migração SQL (nunca editar as já aplicadas) adicionando todos os `CHECK` constraints de domínio, índice único parcial de `("seasonId", "divisionLevel") WHERE "kind" = 'league'`, remoção de `promotionPlayoffSlots`/`relegationPlayoffSlots`, e cobrir cada constraint em `apps/api/test/database-constraints.e2e-spec.ts`.

---

### MÉDIA

#### `A05-11` — `calendarMode` e `alternateHomeAway` fora de `CompetitionStage.config`, sem validação no DTO/domínio e sem local operacional mapeado para `"manual"`
- **Severidade:** `MÉDIA`
- **Camada:** `UI + API + Domínio`
- **Regra(s):** `CMP-FMT-01`, Premissa #9 (`plano-micro-auditoria.md` §3 — *Ações Manuais*), `contratos-de-api`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/competitions/_components/tabs/league-general-tab.tsx:332-372`
  - `apps/web/lib/federations.api.ts:118-122, 362-373`
  - `apps/api/src/modules/federation/infrastructure/http/dtos/deploy-federation-request.dto.ts:323-325`
  - `apps/api/src/modules/competition/domain/services/competition-stage-compiler.ts:64-78`
  - `apps/web/app/app/federations/new/review/_components/review-types.ts:599-613`
- **Comportamento atual:**
  1. Na UI, `calendarMode` (`"auto" | "manual"`) e `alternateHomeAway` pertencem ao formato da liga (aba *"Geral & Formato"*), mas `federations.api.ts:371-372` empacota ambos dentro de `scheduleConfig`, que chega no `DeployLeagueDto` como `@IsObject()` totalmente opaco (sem validar se `calendarMode` é `"auto" | "manual"` ou se `alternateHomeAway` é booleano).
  2. `compileLeagueStages` **não persiste** `calendarMode` nem `alternateHomeAway` no `config` da stage `LEAGUE` (ficando soltos apenas no JSON não validado `Competition.scheduleConfig`). Quando `calendarMode === "manual"`, `alternateHomeAway` continua salvo como `true` sem ser normalizado para `false`.
  3. A opção `calendarMode: "manual"` promete *"O organizador monta cada rodada manualmente, definindo confronto a confronto"*, mas não informa onde o admin executará essa operação após o deploy (Premissa #9).
  4. Em `buildDeployManifest` (`review-types.ts:599-613`), `calendarMode`, `alternateHomeAway`, pontuação, desempates, opções de `points_knockout` e destinos de acesso/rebaixamento **não entram no `manifestFingerprint`** (acoplamento `A11`).
- **Comportamento esperado:**
  - Tipar e validar `calendarMode` e `alternateHomeAway` no DTO/domínio, compilá-los explicitamente na `CompetitionStage` `LEAGUE` (com `alternateHomeAway: false` quando `calendarMode === 'manual'`), incluí-los no manifesto (`A11`) e indicar claramente o local operacional de montagem manual das rodadas (*ver Dúvida #6*).

---

#### `A05-12` — Zero cobertura de testes automatizados no Passo 02 do Frontend e lacunas nos testes do módulo `competition` no Backend
- **Severidade:** `MÉDIA`
- **Camada:** `Testes (UI + Backend)`
- **Regra(s):** Invariante #8 (`AGENTS.md`), `testing-mandatory.md`, `rastreabilidade-de-regras.md`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/competitions/**` — **0 arquivos de teste** (`competition-validation.ts` com 1.285 linhas e `use-competitions-wizard.ts` com 754 linhas não têm nenhum `.test.ts`; todos os outros 5 passos do Wizard possuem suítes dedicadas)
  - `apps/api/src/modules/competition/domain/services/competition-stage-compiler.spec.ts` (sem ID `CMP-FMT-01` nos títulos, sem testes de erro/borda em `compileLeagueStages`)
  - `apps/api/src/modules/competition/domain/entities/competition.entity.spec.ts` (não testa `promotionSlots`/`relegationSlots`, overflow, `kind × format` nem `divisionLevel`)
  - `apps/api/src/modules/competition/application/use-cases/list-season-competitions/list-season-competitions.use-case.ts` e `list-seasons-competitions/list-seasons-competitions.use-case.ts` (sem arquivos `.spec.ts`)
- **Comportamento atual:**
  - Toda a lógica crítica do Passo 02 (`validateCompetitions`, `computeStandingsSlots`, `getDerivedLeagueCupQualifications`, `calculateTotalRounds`, `competitionsWizardReducer`) está 100% descoberta por testes automatizados, o que explica bugs regressivos como `REMOVE_LEAGUE`, `ADD_LEAGUE` e `pyramid-balanced`. No backend, faltam specs para os dois use cases de listagem e casos de borda na entidade e no compilador.
- **Comportamento esperado:**
  - Criar `competition-validation.test.ts` e `use-competitions-wizard.test.ts` no frontend, e completar as specs de `competition.entity.spec.ts`, `competition-stage-compiler.spec.ts`, `provision-season-competitions.use-case.spec.ts` e os use cases de listagem no backend citando os IDs `CMP-*`.

---

#### `A05-13` — Teto arbitrário de `32` clubes por liga na UI (`max={32}`) desconectado do limite de `140` clubes do `.opt` e sem limite espelhado no backend
- **Severidade:** `MÉDIA`
- **Camada:** `UI + API`
- **Regra(s):** `fonte-unica-de-regras`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/competitions/_components/tabs/league-general-tab.tsx:155` (`max={32}`)
  - `apps/web/app/app/federations/new/competitions/_components/use-competitions-wizard.ts:25` (`MAX_DIVISIONS = 5`)
  - `apps/api/src/modules/federation/infrastructure/http/dtos/deploy-federation-request.dto.ts:257-259` (`@Min(2)` sem `@Max`, sem `@ArrayMaxSize` em `leagues`)
- **Comportamento atual:**
  - A UI trava cada divisão em `max={32}` clubes e permite até `5` divisões (`5 × 32 = 160` vagas, excedendo o máximo de `140` clubes do PES 6 `.opt`), enquanto impede criar uma liga única de `36` ou `40` clubes caso o admin tenha selecionado esse volume no Passo 01. No backend, o DTO não impõe nenhum teto para `clubsCount` nem para o número de divisões.
- **Comportamento esperado:**
  - Estabelecer constantes únicas de teto (`MAX_DIVISIONS`, `MAX_CLUBS_PER_LEAGUE`, máximo global `<= 140`) sincronizadas entre Frontend, DTO, Domínio e SQL (*ver Dúvida #5a*).

---

#### `A05-14` — UX / Visualização de Zonas e Sidebar: sticky sobreposto ao header, KPI `"Clubes"` enganoso, ocultação de números acima de 24 clubes e visibilidade reduzida abaixo de `xl`
- **Severidade:** `MÉDIA`
- **Camada:** `UI`
- **Regra(s):** `estados-de-interface`, `.claude/rules/frontend.md`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/competitions/_components/competitions-summary-sidebar.tsx:62, 104-121`
  - `apps/web/app/app/federations/new/competitions/_components/tabs/standings-zones-preview.tsx:118-141`
  - `apps/web/app/app/federations/new/competitions/_components/league-accordion-item.tsx:117-155, 183`
- **Comportamento atual:**
  1. `CompetitionsSummarySidebar` usa `lg:h-screen lg:sticky lg:top-0` (`:62`) sem descontar a altura do `AppHeaderHud` (mesmo achado de `A04-15`).
  2. O card KPI `"Clubes"` (`:104-121`) fica vermelho (`border-destructive text-destructive`) quando `validation.isValid === false` por **qualquer motivo** (inclusive um erro de sigla ou de copa), induzindo o organizador a achar que a contagem de clubes está errada — enquanto não compara esse valor com os clubes do Passo 01.
  3. Em `StandingsZonesPreview` (`:124`), quando `slots.length > 24`, **todos** os números de posição desaparecem da barra (nem `1º` nem a última posição aparecem); os botões usam `cursor-crosshair` em vez de `cursor-pointer`; e todas as copas a partir da 2ª compartilham a mesma cor (`bg-quaternary`), ignorando `cup.color`.
  4. Em `LeagueAccordionItem` (`:117`), todo o resumo de clubes, turnos e acesso/rebaixamento usa `hidden xl:flex`, ficando invisível em notebooks (`< 1280px`) quando o acordeão está recolhido; além disso, `:183` faz `onTabChange(value as LeagueTabValue)` sem guard/narrowing.
- **Comportamento esperado:**
  - Ajustar altura/offset sticky da sidebar ao `AppHeaderHud`; colorir o KPI `"Clubes"` especificamente pelo casamento com o Passo 01 (`totalClubs === step1ClubsCount`); manter ao menos `1º`, limites de zona e último número legíveis acima de 24 clubes (com `cursor-pointer`) e exibir cores distintas para Mata-Mata Final e copas; exibir resumo compacto da liga também em `md/lg`; e substituir `as LeagueTabValue` por narrowing explícito.

---

### BAIXA

#### `A05-15` — Pluralização incorreta com 2 clubes (`"1 rodadas"`) e feedback visual incompleto no seletor de cor customizada
- **Severidade:** `BAIXA`
- **Camada:** `UI`
- **Regra(s):** `estados-de-interface`, `.claude/rules/frontend.md`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/competitions/_components/tabs/league-general-tab.tsx:168, 297`
  - `apps/web/app/app/federations/new/competitions/_components/shared/competition-color-picker.tsx:73-128`
- **Comportamento atual:**
  - Com `clubsCount === 2` e `format === "single"`, `calculateTotalRounds(2, "single")` retorna `1`, e a UI exibe `"1 rodadas"` (`:168`) e `"1x • 1 rodadas"` (`:297`).
  - Em `CompetitionColorPicker`, se o usuário salvou uma cor hex personalizada (fora dos 8 presets) e recarrega a etapa, `showCustom` volta a `false` e o botão da paleta não recebe destaque visual de *"cor personalizada selecionada"*.
- **Comportamento esperado:**
  - Pluralizar corretamente (`activeRounds === 1 ? "1 rodada" : `${activeRounds} rodadas``) e destacar o botão de paleta em `CompetitionColorPicker` sempre que `safeColor` não pertencer aos presets.

---

#### `A05-16` — `CompetitionSummaryDto` sub-exposto e validação defensiva incompleta na fronteira de `Competition` e `ProvisionSeasonCompetitionsUseCase`
- **Severidade:** `BAIXA`
- **Camada:** `Domínio + Aplicação (Backend)`
- **Regra(s):** `backend-clean-arch`, `CMP-SER-01`
- **Arquivos e linhas:**
  - `apps/api/src/modules/competition/application/dtos/competition-summary.dto.ts:8-24`
  - `apps/api/src/modules/competition/application/use-cases/provision-season-competitions/provision-season-competitions.use-case.ts:106-125`
  - `apps/api/src/modules/competition/domain/entities/competition.entity.ts:86-92, 171-190`
- **Comportamento atual:**
  - `CompetitionSummaryDto` omite `promotionSlots`, `relegationSlots`, `promotionDestinationId` e `relegationDestinationId` (forçando o Dashboard `A02` e futuras telas de Classificação `A17` a não terem dados de zonas).
  - `ProvisionSeasonCompetitionsUseCase` não valida `params.leagues.length >= 1` nem IDs temporários duplicados por conta própria (depende do chamador `DeployFederationUseCase`), sobrescrevendo silenciosamente o `Map` em caso de reuso futuro (ex.: expansão em T2+).
  - `Competition` e `CompetitionSeries` validam apenas tamanho mínimo (`>= 2`) para `name` e `acronym`, omitindo os tetos `<= 60` / `<= 10` que existem no DTO, e fazem fallback silencioso de `color` vazia para `'#9cff93'` em vez de validar `#RRGGBB`.
- **Comportamento esperado:**
  - Expor os campos de movimentação no `CompetitionSummaryDto` (alinhado com `A02`/`A17`), validar `leagues.length >= 1` e unicidade de IDs dentro do próprio `ProvisionSeasonCompetitionsUseCase`, e espelhar tetos de `name`/`acronym` e formato hex de `color` nas entidades de domínio.

---

## 4. Acoplamentos com Outras Seções

- **`A05 ↔ A02` (Dashboard):** `CompetitionSummaryDto` omite zonas (`promotionSlots`, `relegationSlots`, destinos) e `GetFederationDashboardUseCase` não expõe formato/zonas das divisões (`A05-16`).
- **`A05 ↔ A04` (Wizard Passo 01):** `useCompetitionsWizard` não lê `step1Setup` nem aplica a inicialização adaptativa validada na `A04 #3`, e `min={4}` cria deadlock com 2–3 clubes (`A05-02`); auto-save + schema compartilhado seguem a decisão `A04 #6` (`A05-05`).
- **`A05 ↔ A06` (Wizard Passo 02B — Copas):** `REMOVE_LEAGUE` deixa `qual-2` órfã com `sourceCompetitionId: "none"` na Copa Nacional (`A05-04`), e `INITIAL_CUPS` precisa se adaptar quando a inicialização adaptativa cria apenas 1 divisão (`A05-02`).
- **`A05 ↔ A07` (Calendário & Prazos):** `calendarMode` e `alternateHomeAway` hoje viajam dentro de `scheduleConfig` opaco em vez de `CompetitionStage.config` (`A05-11`).
- **`A05 ↔ A08` (Wizard Passo 03 — Finanças):** `budgetMode: 'by_division'` depende diretamente de quais clubes estão em cada divisão (`A05-03`), `match-bonuses-section.tsx:349` ainda menciona *"e playoffs das divisões"* (`A05-01`), e `use-finances-wizard.ts` duplica `step2StorageSchema` (`A05-05`).
- **`A05 ↔ A11` (Wizard Passo 05/06 & Deploy):** `DeployFederationUseCase` distribui clubes em divisões pela ordem de seleção, divergindo do `@repo/draft-core` (`A05-03`); `buildDeployManifest` omite quase todos os campos detalhados de liga do `manifestFingerprint` (`A05-11`); `use-draft-wizard.ts` e `use-review-wizard.ts` duplicam `step2StorageSchema` (`A05-05`) e validam `promotionPlayoffSlots`/`relegationPlayoffSlots` (`A05-01`).
- **`A05 ↔ A13` (Sorteio de Clubes `club_draw`):** ausência de unicidade de `divisionLevel` no backend/SQL (`A05-09`, `A05-10`) permite duas ligas com o mesmo `divisionLevel`, colidindo os potes de `club_draw`.
- **`A05 ↔ A17` (Protótipo Classificação `/standings`):** herda resíduos de `promotion_playoff`, `relegation_playoff` e *"Playoffs da Copa"* (`A05-01`), além de precisar suportar `points_knockout` (1ª fase + Mata-Mata Final) e as zonas reais da liga (`A05-06`, `A05-16`).

---

## 5. Dúvidas de Produto / Arquitetura Específicas da `A05`

> Nenhuma das perguntas abaixo repete as 11 premissas da Seção 3 de `docs/ai/plano-micro-auditoria.md` nem as 6 decisões já validadas na `A04`.

1. **Alocação de Clubes × Divisões no Passo 02 quando houver 2+ ligas (`A05-03`):**
   - Hoje o organizador informa apenas `clubsCount` por divisão, e o backend distribui os clubes silenciosamente na ordem em que foram clicados no Passo 01 (divergindo do simulador do Passo 05 e do preview de Onboarding).
   - Quando a federação tiver **2 ou mais divisões**, prefere:
     - **(a) [Recomendado]** Adicionar no Passo 02 um bloco **"Distribuição de Clubes por Divisão"** (pré-preenchido automaticamente na ordem dos clubes do Passo 01, permitindo arrastar/mover clubes entre divisões ou clicar em *"Sortear clubes entre divisões"*), persistindo esse mapa explícito e enviando `clubIds` por liga no Deploy (fonte única para Passos 02, 03 `by_division`, 05 e Deploy); ou
     - **(b)** Não expor alocação manual por clube no Passo 02 — manter atribuição automática (por ordem canônica ou sorteio), apenas unificando o algoritmo entre Passo 05, Preview e Deploy?

2. **Regras da 2ª Fase (Mata-Mata Final) em ligas `points_knockout` (`A05-06`):**
   - Pela Premissa #1, `points_knockout` permanece como *1ª Fase Classificatória* + *2ª Fase Eliminatória (Mata-Mata Final)* sem usar o termo "playoff".
   - **(a)** Na UI do Passo 02 para `points_knockout`, prefere:
     - **(1) [Recomendado]** Expor os controles essenciais do mata-mata (além de Top N, Fases Eliminatórias e Final): **Desempate no Mata-Mata** (`Prorrogação + Pênaltis` vs `Pênaltis Direto`), **Gol Fora** (quando ida e volta) e **Disputa de 3º Lugar**, com chaveamento fixo por campanha (`1º × Nº`, `2º × (N-1)º`, melhor campanha decide em casa); ou
     - **(2)** Manter a UI enxuta apenas com os 3 selects atuais (`Classificados`, `Fases Eliminatórias`, `Grande Final`) e gravar defaults explícitos documentados no compilador (`tiebreak: 'extra_time_penalties'`, `seedingMode: 'seeded_ranking'`, `awayGoalsRule: false`, `thirdPlaceMatch: false`)?
   - **(b)** Sobre o limite de classificados no `points_knockout`: confirmamos exigir `clubsCount >= 4` (ou permitir `2` clubes?) e permitir `qualifiers === clubsCount` (ex.: liga de 4 times onde todos os 4 vão às semifinais) ou exigir estritamente `qualifiers < clubsCount` (ex.: em liga de 4 times só Top 2 faz a final)?

3. **Destinos de Acesso e Rebaixamento vs Liga Única / Última Divisão (`A05-07`):**
   - Confirmamos:
     - **(a) [Recomendado]** Tornar **erro bloqueante** ter `promotionSlots > 0` sem destino de nível superior válido ou `relegationSlots > 0` sem destino de nível inferior válido; filtrar os selects apenas para divisões hierarquicamente válidas; e exibir na última divisão (e em liga única) um card informativo **"Base da Pirâmide"** no lugar do bloco editável de rebaixamento (espelhando o card *"Divisão de Elite"* da 1ª divisão), religando automaticamente divisões adjacentes ao remover uma divisão intermediária; ou
     - **(b)** Permitir `relegationSlots > 0` sem divisão inferior (ex.: marcação simbólica na tabela de liga única)?

4. **Pontuação (V / E / D) e posição do critério `"Sorteio"` nos desempates (`A05-08`):**
   - **(a) Pontuação:** além de bloquear negativos (`0..10` na UI, DTO e domínio), confirmamos tornar **erro bloqueante** qualquer configuração que viole `pointsWin > pointsDraw >= pointsLoss` (com `pointsWin >= 1`)?
   - **(b) Critério `"Sorteio"` (`draw`):** prefere **travar `"Sorteio"` fixo na última posição** (sempre como último recurso após todos os critérios esportivos) ou deixá-lo arrastável exibindo apenas um `warning` se sair da última posição?

5. **Teto de Clubes por Divisão, Limite de Divisões e Reordenação (`A05-09`, `A05-13`):**
   - **(a)** Confirmamos manter `MAX_DIVISIONS = 5` e qual teto deseja para clubes por divisão (ex.: `32`, `40`, ou até `140` — sempre respeitando soma total `<= 140` do `.opt`), padronizando esse limite no Frontend, DTO, Domínio e SQL?
   - **(b)** Deseja adicionar botões rápidos **↑ / ↓ (reordenar divisão)** no Passo 02 para mudar o nível de uma liga sem precisar removê-la e recriá-la?

6. **Local operacional para `calendarMode: "manual"` (`A05-11`, Premissa #9):**
   - Quando o organizador escolhe `calendarMode: "manual"` em uma liga, confirmamos mapear a montagem manual das rodadas/confrontos para uma ação administrativa em **`/matches` (Central de Jogos)** (sinalizando isso já no texto auxiliar do Passo 02 e detalhando o contrato na `A18`)?

---

## 6. Decisões Validadas

> **Validado pelo dono do produto em 2026-12-21.** Todas as diretrizes abaixo entram diretamente como especificação fechada para o `docs/ai/plano-conserto.md` e orientam também as próximas micro-auditorias (`A06`–`A19`), complementando e refinando o escopo de `A04 #3` para a faixa completa `2 <= N <= 140`.

1. **Distribuição Explícita de Clubes por Divisão (`clubIds: string[]`) — Opção (a) (`A05-03`, `CMP-DIV-01`):**
   - Cada divisão passa a possuir uma lista ordenada explícita de clubes (`clubIds: string[]`), sendo **`clubsCount` sempre derivado de `clubIds.length`**.
   - Quando houver **2 ou mais divisões**, exibir no Passo 02 o bloco **"Distribuição de Clubes por Divisão"** (pré-preenchido automaticamente na ordem dos clubes do Passo 01, permitindo mover clubes entre divisões manualmente ou clicar em *"Sortear clubes entre divisões"*).
   - Essa lista explícita é a **única fonte da verdade** consumida pelos Passos 02, 03 (`by_division`), 05 (`clubOrderMode: "by_division"`), Preview de Onboarding e payload de Deploy (`clubIds` explícitos por liga), eliminando os 3 algoritmos divergentes.

2. **Regras da 2ª Fase (`Mata-Mata Final`) em Ligas `points_knockout` — Opção (1) + Regras de Classificados (`A05-06`, `CMP-FMT-01`):**
   - **Zero Playoffs (Premissa #1):** renomear Stage 2 para **`Mata-Mata Final`** / **`Fase Eliminatória`** e remover toda terminologia *"playoff"* em UI, compilador, DTO, entidade, schema e docs.
   - **Controles expostos na UI do Passo 02 (além de Classificados, Fases Eliminatórias e Grande Final):**
     - **Desempate no Mata-Mata** (`Prorrogação + Pênaltis` vs. `Pênaltis Direto`);
     - **Gol Fora** (habilitável quando Ida e Volta);
     - **Disputa de 3º Lugar**.
   - **Chaveamento fixo por campanha:** cruzamento olímpico (`1º × Nº`, `2º × (N-1)º`, etc.) com a melhor campanha da 1ª fase decidindo em casa.
   - **Limites de participação e classificados:** exigir **`clubsCount >= 4`** para ligas `points_knockout` e permitir **`qualifiers <= clubsCount`** (incluindo `qualifiers === clubsCount`, ex.: 4 ou 8 clubes usando a 1ª fase para definir chaveamento e mando), desde que **`qualifiers` seja uma potência de 2 suportada (`2, 4, 8, 16, 32`)** e `<= clubsCount`.
   - Destacar os Top `qualifiers` na barra de zonas de `points_knockout` sem rotular o 1º colocado da 1ª fase como campeão definitivo.

3. **Zonas, Destinos Hierárquicos & Extremos da Pirâmide — Opção (a) (`A05-01`, `A05-04`, `A05-07`, `CMP-ZON-01`):**
   - **Zero Playoffs de acesso/descenso:** remover integralmente `promotionPlayoffSlots`, `relegationPlayoffSlots` e `promotionPlayoffTarget` de toda a stack (UI, API, DTO, entidade, mapper, schema/migração SQL e docs).
   - **Extremos da pirâmide travados em 0:**
     - `promotionSlots` obrigatoriamente `0` na 1ª divisão ou em liga única;
     - `relegationSlots` obrigatoriamente `0` na última divisão ou em liga única.
   - **Erro bloqueante para destino ausente ou inválido:** qualquer vaga (`promotionSlots > 0` ou `relegationSlots > 0`) sem destino hierarquicamente válido (`promotionDest.divisionLevel < league.divisionLevel` e `relegationDest.divisionLevel > league.divisionLevel`, sem auto-referência) é **erro bloqueante** na UI, no domínio e protegido no banco.
   - **UI e manutenção de cadeia:** filtrar selects de destino apenas para divisões hierarquicamente válidas; exibir o card informativo **"Base da Pirâmide"** na última divisão / liga única (espelhando *"Divisão de Elite"* na 1ª); validar destinos reais no cálculo de pirâmide; e religar automaticamente divisões adjacentes ao remover uma divisão intermediária.

4. **Pontuação (V / E / D) e `"Sorteio"` Travado em Último (`A05-08`, `CMP-PTS-01`):**
   - **Pontuação:** bloquear na UI, Zod, DTO e domínio qualquer valor fora de `0..10` ou que viole **`pointsWin > pointsDraw >= pointsLoss`** com **`pointsWin >= 1`** (erro bloqueante).
   - **Critérios de desempate (`tiebreakers`):** validar conjunto canônico não-vazio e sem duplicatas no DTO e domínio, e **travar `"Sorteio"` (`draw`) fixo na última posição** na UI e no backend (já que nenhum critério após o sorteio poderia ser avaliado).

5. **Modelo Matemático Completo de Divisões, Conservação de Clubes, Fila Contínua, Reordenação (↑ / ↓) e Ressincronização com Passo 01 (`A05-02`, `A05-03`, `A05-04`, `A05-09`, `A05-10`, `A05-13`, `CMP-DIV-01`):**
   - **Conservação de clubes (zero órfãos, zero duplicatas):** a união disjunta de todos os `clubIds` das divisões deve ser sempre exatamente igual ao conjunto de `N` clubes selecionados no Passo 01 (`∑ clubsCount_i === N`, com `2 <= N <= 140`).
   - **Limites por divisão (padronizados em Frontend, DTO, Domínio e SQL):** `MIN_CLUBS = 2` e `MAX_CLUBS = 32` (`2 <= clubsCount <= 32`).
   - **Limites de quantidade de divisões (`D`):**
     - Mínimo obrigatório por capacidade: `D_min = ceil(N / 32)` (ex.: `N = 100 → D_min = 4`; `N = 140 → D_min = 5`).
     - Máximo permitido: `D_max = min(5, floor(N / 2))` (`MAX_DIVISIONS = 5`).
     - Invariante obrigatório: `D_min <= D <= D_max`.
   - **Limites editáveis do tamanho da divisão `i` (quando `D >= 2`):**
     - `minEditable(i) = max(2, N - (D - 1) * 32)`
     - `maxEditable(i) = min(32, N - (D - 1) * 2)`
     - Em liga única (`D === 1`), `clubsCount` espelha diretamente `N` e é **somente leitura** no Passo 02 (alterações de quantidade de clubes acontecem no Passo 01).
   - **Inicialização Automática (Passo 01 → Passo 02, enquanto não customizado manualmente):**
     - Quantidade inicial de divisões: `D = min(5, ceil(N / 20))`.
     - Distribuição equilibrada dos `N` clubes (na ordem do Passo 01) entre as `D` divisões, alocando eventual resto (`+1`) de cima para baixo (da 1ª divisão para as seguintes).
     - Até `100` clubes: divisões com até `20` clubes (ex.: `16 → 16`; `24 → 12/12`; `100 → 20/20/20/20/20`).
     - Acima de `100` clubes (até `140`): fixar em `5` divisões absorvendo o excedente de forma equilibrada (ex.: `101 → 21/20/20/20/20`; `140 → 28/28/28/28/28`, sempre `<= 32`).
   - **Rebalanceamento Automático ao alterar `clubsCount` (Modelo de Fila Contínua):**
     - A pirâmide é tratada como uma fila ordenada única `flat = [...div_0.clubIds, ..., ...div_{D-1}.clubIds]`, fatiada pelos tamanhos de cada divisão.
     - Ao alterar a divisão `i` de `oldCount` para `newCount` (dentro de `minEditable(i)..maxEditable(i)`), calcula-se `delta = newCount - oldCount`.
     - **Prioridade de absorção de `-delta`** (preservando divisões intermediárias): `[D - 1, D - 2, ..., i + 1, i - 1, ..., 0]`:
       - Para `i < D - 1`: divisões intermediárias mantêm seus tamanhos intactos; a diferença é absorvida primeiro por `D - 1`; atingindo piso (`2`) ou teto (`32`), o saldo restante sobe (`D - 2, ..., i + 1`); se todas abaixo atingirem limite, absorve de baixo para cima nas divisões acima (`i - 1, ..., 0`).
       - Para `i === D - 1`: absorve de baixo para cima a partir da divisão imediatamente acima (`D - 2, ..., 0`).
     - Com o novo vetor `[c_0, ..., c_{D-1}]` validado (`∑ c_k === N`, todos em `2..32`), `flat` é re-fatiada sequencialmente.
     - Exemplos garantidos (`20/20/20`): Série A `20 → 24` vira `24/20/16` (4 primeiros de B sobem para A, 4 primeiros de C sobem para B); Série A `20 → 16` vira `16/20/24`; Série C `20 → 24` vira `20/16/24`; em `20/20/2`, Série B `20 → 24` absorve de A virando `16/24/2`.
   - **Demais Operações no Passo 02:**
     - **Mover clube manualmente (`src → dst`):** operação pontual sem cascata — remove de `src.clubIds`, insere em `dst.clubIds`, atualiza apenas `src.clubsCount (-1)` e `dst.clubsCount (+1)`; bloqueada se `src.clubsCount === 2` ou `dst.clubsCount === 32`.
     - **Sortear clubes entre divisões:** embaralha a fila global `flat` e re-fatia preservando exatamente os `clubsCount` atuais de cada divisão.
     - **Reordenar nível das divisões (`↑ / ↓`):** incluir botões de reordenação no Passo 02; move a divisão mantendo seus `clubIds` vinculados, atualiza automaticamente destinos hierárquicos de acesso/rebaixamento e zera acesso na nova 1ª divisão e rebaixamento na nova última divisão.
     - **Adicionar divisão:** permitido enquanto `D < D_max`; entra na base da pirâmide com alvo inicial `target = min(20, max(2, floor(lastDiv.clubsCount / 2)))`, absorvendo clubes de baixo para cima a partir da antiga última divisão (cascateando para cima ao atingir o piso `2`) e re-fatiando `flat`.
     - **Remover divisão `r`:** permitido apenas enquanto `D - 1 >= D_min` (bloqueado se as restantes não comportarem `N` dentro do teto `32`); os `clubIds` da divisão removida são absorvidos preservando a ordem de `flat`, priorizando `r - 1` (ou a divisão abaixo se `r === 0`) com repasse em cascata ao atingir `32`, e religando automaticamente acesso/rebaixamento entre divisões adjacentes.
   - **Ressincronização com Navegação Livre (ao voltar ao Passo 01 após customizar o Passo 02):**
     - **Clube removido no Passo 01:** removido imediatamente da divisão que o continha; se ela ficar `< 2` e `N' >= D * 2`, puxa 1 clube pela regra de fila (priorizando última divisão ou adjacente acima do piso `2`); se `N' < D * 2`, remove automaticamente a última divisão e redistribui seus clubes restantes.
     - **Clube adicionado no Passo 01:** anexado ao final da última divisão (`D - 1`); se ela estiver em `32`, transborda de baixo para cima para a primeira divisão com vaga `< 32`; se todas estiverem em `32` (`N' > D * 32`), cria automaticamente nova divisão na base respeitando `D <= 5`.
   - **Revalidação Imediata Pós-Rebalanceamento:** toda operação que altere `clubsCount` dispara imediatamente revalidação de `promotionSlots`/`relegationSlots` (com `0` nos extremos), regras de `points_knockout` (`clubsCount >= 4`, `qualifiers <= clubsCount`, potência de 2), consistência com o Passo 03 (`by_division`) e com o Passo 05.

6. **Remoção do Modo Manual de Confrontos & Mandos (`calendarMode: "manual"` removido) (`A05-11`, `CMP-CAL-01`, acoplamento `A07`/`A11`/`A18`):**
   - **Remover integralmente a opção de montagem manual de confrontos, rodadas e mandos de campo (`calendarMode: "manual"`).**
   - Todas as ligas geram a grade de confrontos e mandos **automaticamente no Deploy** (garantindo tabela íntegra, completa e estruturalmente imutável — sem re-sorteio destrutivo nem edição solta de datas por partida que comprometa o fechamento das rodadas), mantendo a opção `alternateHomeAway` (compilada em `CompetitionStage.config` da stage `LEAGUE`).
   - O controle do admin permanece integralmente sobre os **parâmetros temporais da competição** (data/momento de início e intervalo entre rodadas), que alimentam o gerador automático para calcular consistentemente as janelas de cada rodada.
