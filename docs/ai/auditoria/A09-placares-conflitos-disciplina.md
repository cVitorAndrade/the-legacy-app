# Micro-Auditoria `A09` — Wizard Passo 04A + 04C (Registro de Placares, IA, Aprovação, Conflitos & Disciplina)

- **Status:** `validado`
- **Trilha:** T2 — Wizard de Criação & Deploy
- **Data da auditoria:** 2026-12-22
- **Regime:** Somente leitura de código (zero alterações em código de produção ou migrações)
- **Resumo de achados:** **14 achados** (`2 CRÍTICA` · `6 ALTA` · `5 MÉDIA` · `1 BAIXA`)

---

## 1. Escopo Auditado (Leitura Integral Linha a Linha)

### Frontend — Passo 04 (`market`: Seções 04A e 04C + Shell/Hook/Validação)
- `apps/web/app/app/federations/new/market/page.tsx`
- `apps/web/app/app/federations/new/market/_components/operations-wizard.tsx`
- `apps/web/app/app/federations/new/market/_components/match-registration-section.tsx`
- `apps/web/app/app/federations/new/market/_components/discipline-section.tsx`
- `apps/web/app/app/federations/new/market/_components/deadlines-wo-section.tsx` *(cruzamento 04A × 04B)*
- `apps/web/app/app/federations/new/market/_components/proposals-listing-section.tsx` *(cruzamento terminologia `admin_or_moderator`)*
- `apps/web/app/app/federations/new/market/_components/operations-context-bar.tsx`
- `apps/web/app/app/federations/new/market/_components/operations-summary-sidebar.tsx`
- `apps/web/app/app/federations/new/market/_components/operations-types.ts`
- `apps/web/app/app/federations/new/market/_components/operations-validation.ts`
- `apps/web/app/app/federations/new/market/_components/operations-validation.test.ts`
- `apps/web/app/app/federations/new/market/_components/use-operations-wizard.ts`
- `apps/web/app/app/federations/new/_shared/number-stepper.tsx`
- `apps/web/app/app/federations/new/_shared/selectable-option-card.tsx`
- `apps/web/app/app/federations/new/_shared/toggle-setting-row.tsx`
- `apps/web/app/app/federations/new/_shared/wizard-step-header.tsx`

### Cruzamentos Downstream, Backend, Banco & Documentação
- Passo 02 (Tiebreakers & formatos): `apps/web/app/app/federations/new/competitions/_components/types.ts`
- Passo 03 (Prêmios individuais): `apps/web/app/app/federations/new/finances/_components/season-prizes-section.tsx`
- Passo 06 (Revisão & Manifesto): `apps/web/app/app/federations/new/review/_components/{review-types.ts,review-dossier-accordion.tsx,review-validation.ts,use-review-wizard.ts}`
- Ponte Web → API: `apps/web/lib/federations.api.ts`
- Backend Deploy & Schema: `apps/api/src/modules/federation/infrastructure/http/dtos/deploy-federation-request.dto.ts`, `apps/api/src/modules/federation/application/use-cases/deploy-federation/deploy-federation.use-case.ts`, `packages/database/prisma/schema.prisma`
- Protótipo Central de Jogos (`/matches`, acoplamentos 04A/04C): `apps/web/app/app/federations/[federationId]/matches/_components/{matches-engine.ts,match-report-dialog.tsx}`
- Documentação & ADRs: `docs/adr/0005-series-de-competicoes-partidas-disciplina-e-sala-de-trofeus.md`, `docs/ai/{plano-micro-auditoria.md,produto-e-dominio.md,catalogo-de-regras.md}`, `docs/ai/auditoria/{A07-calendario-prazos-wo.md,A08-wizard-financas.md}`

---

## 2. Conformidades & Pontos Fortes Verificados

- **Coerência básica Disciplina × Nível de Detalhe da Súmula:** `validateOperationsConfig` bloqueia salvar (`discipline-requires-full-detail`) quando suspensões por cartões estão ativas sem `resultDetailLevel === "full_with_cards"`, com quick-fixes diretos tanto na Seção 1 quanto na Sidebar (`upgrade_detail_to_full` e `disable_card_suspensions`).
- **Avisos cruzados não-destrutivos entre Passos 02, 03 e 04:** baixar `resultDetailLevel` não apaga tiebreakers de cartões no Passo 02 nem prêmios no Passo 03; apenas alerta que ficarão inativos enquanto o registro não coletar os dados necessários.
- **Acessibilidade sólida nos componentes-base compartilhados:** `SelectableOptionGroup` implementa `role="radiogroup"` com roving `tabIndex` e navegação por setas; `NumberStepper` implementa `role="spinbutton"` com `aria-valuemin/max/valuenow/valuetext`; `ToggleSettingRow` associa `FieldLabel` ao `Switch`; regiões de aviso (`autoExpireAdjustedNote`, `autoPromotedDetailNote`) usam `role="status"` + `aria-live="polite"`.
- **Arquitetura prevista no ADR 0005 bem estruturada para a Fase 5:** `match_reports` separados de `matches` (a evoluir para coleção `proofAttachments[]`), `match_events` com FK obrigatória para `playerId` em gols/assistências/cartões e exceção controlada `playerId: null` exclusivamente em `own_goal` (`MAT-EVT-01`), `player_suspensions` auditáveis e retificação apenas com temporada `active` (`MAT-RET-01`).

---

## 3. Achados Numerados (`A09-01`–`A09-14`)

### CRÍTICA

#### `A09-01` — Modo `auto_immediate` unilateral ainda ativo na stack + contradição direta de `autoConfirmMatchingScore` sobre `approvalMode: "manual"`
- **Severidade:** `CRÍTICA`
- **Camada:** `UI + Domínio (Contrato)`
- **Regra(s):** `MAT-PRZ-01`, `MAT-RPT-01`, `MAT-RET-01`, Premissa #6, Premissa #15 (`A07`)
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/market/_components/operations-types.ts:10, 203-207`
  - `apps/web/app/app/federations/new/market/_components/match-registration-section.tsx:96-116, 173-192`
  - `apps/web/app/app/federations/new/market/_components/use-operations-wizard.ts:104-106`
  - `apps/web/app/app/federations/new/review/_components/use-review-wizard.ts:389-391`
  - `apps/web/app/app/federations/[federationId]/matches/_components/matches-engine.ts:1853-1855, 1948`
- **Comportamento atual:**
  1. **`approvalMode: "auto_immediate"` unilateral permanece disponível na UI, tipos, Zod e `/matches`:** `MatchRegistrationSection:110-115` oferece `"Automática imediata"` (*"Confirmado no momento do envio; divergências posteriores ainda podem abrir conflito"*), contrariando a decisão já fechada na `A07` (`MAT-PRZ-01` / Premissa #15: **nenhum envio isolado de um técnico pode homologar instantaneamente**). Além disso, no próprio protótipo `matches-engine.ts:1853, 1948`, quando `auto_immediate` muda a partida para `status: "confirmed"`, `openMatchConflict` bloqueia qualquer contestação posterior (`status !== "pending_approval"`), tornando falsa a promessa da UI.
  2. **Contradição frontal entre `autoConfirmMatchingScore` e `approvalMode: "manual"`:** em `MatchRegistrationSection:177-182`, quando `approvalMode === "manual"`, o toggle continua habilitado com o texto: *"Mesmo com aprovação manual, quando tudo bate a partida é confirmada na hora"*. Isso viola diretamente `MAT-PRZ-01` (validado na `A07`): quando a federação exige revisão obrigatória do admin (`approvalMode === "manual"`), **mesmo placares concordantes ou pedidos de W.O. devem aguardar aprovação manual**.
- **Comportamento esperado:**
  - Remover `"auto_immediate"` de `ResultApprovalMode`, UI do Passo 04A, schemas Zod, Revisão e `/matches`, mantendo estritamente os dois modos: **`"manual"`** (revisão obrigatória do admin para todos os envios, inclusive concordantes) e **`"auto_timed"`** (aprovação imediata apenas por confirmação mútua quando habilitada, ou automática após `autoApprovalHours` sem contestação).
  - Quando `approvalMode === "manual"`, ocultar/desabilitar `autoConfirmMatchingScore` e normalizá-lo para `false` no estado efetivo/deploy.
  - Esclarecer na copy da Seção 1 que divergências antes da homologação abrem conflito (`match_conflicts`) e correções pós-homologação ocorrem exclusivamente via retificação administrativa de `owner`/`admin` enquanto a temporada estiver ativa (`MAT-RET-01`).

---

#### `A09-02` — `operations.rawConfig` aceito sem validação de schema no backend (`DeployOperationsDto` / `DeployFederationUseCase`) para todas as regras de `04A` e `04C`
- **Severidade:** `CRÍTICA`
- **Camada:** `API + Domínio + Banco`
- **Regra(s):** `fonte-unica-de-regras`, `MAT-RPT-01`, `MAT-EVT-01`, `MAT-PRZ-01`, `MAT-WO-01`
- **Arquivos e linhas:**
  - `apps/api/src/modules/federation/infrastructure/http/dtos/deploy-federation-request.dto.ts:478-481`
  - `apps/api/src/modules/federation/application/use-cases/deploy-federation/deploy-federation.use-case.ts:801`
  - `apps/web/lib/federations.api.ts:438-440`
  - `packages/database/prisma/schema.prisma:448`
- **Comportamento atual:**
  - `DeployOperationsDto:478-481` valida apenas `@IsObject() rawConfig!: JsonObject`, e `DeployFederationUseCase:801` persiste `request.operations.rawConfig` verbatim em `Season.operationsConfig` sem nenhuma validação de domínio ou schema.
  - Um payload HTTP pode criar uma federação no PostgreSQL com:
    - `yellowCardSuspensionEnabled: true` ou `redCardSuspensionEnabled: true` junto com `resultDetailLevel: "score_only"` ou `"score_goals_assists"` (quebra estrutural de `04C`);
    - `approvalMode: "auto_immediate"` ou enum inexistente em `registerMode`, `resultDetailLevel`, `conflictResolver`, `cardCountScope`, `yellowCardResetMode`;
    - `autoApprovalHours` fora de `1..168`, `yellowCardsThreshold` fora de `2..10`, `yellowCardResetRounds` fora de `1..60`, `redCardSuspensionMatches` fora de `1..10`, ou números negativos/decimais;
    - `registerMode: "admin"` combinado com `expireAction: "auto_wo"` ou `"mark_not_played"` (violando `MAT-WO-01`);
    - campos residuais de modos inativos gravados no JSON (`autoConfirmMatchingScore: true` sob `manual` ou `admin`, `requireScoreScreenshot: true` sob `admin`).
- **Comportamento esperado:**
  - Introduzir validação tipada completa para `operationsConfig` (DTO + política/validador de domínio compartilhado no `DeployFederationUseCase`), rejeitando combinações inválidas/fora de faixa e normalizando campos de modos inativos antes de persistir em `Season.operationsConfig`.

---

### ALTA

#### `A09-03` — `registerMode: "winner"` oculta `autoConfirmMatchingScore` deixando valor stale e contradiz fluxo de empate e confirmação/contestação
- **Severidade:** `ALTA`
- **Camada:** `UI + Domínio`
- **Regra(s):** `MAT-RPT-01`, Premissa #6
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/market/_components/match-registration-section.tsx:52-57, 136, 173-192`
  - `apps/web/app/app/federations/new/market/_components/operations-types.ts:312-313`
- **Comportamento atual:**
  1. `MatchRegistrationSection:136` define `const allowsBothSides = config.registerMode === "any"` e só renderiza o toggle `autoConfirmMatchingScore` nesse modo. Quando o organizador escolhe **`"winner"` ("Só o vencedor")**, o toggle desaparece da tela, **mas `config.autoConfirmMatchingScore` permanece `true` (default)** sem visibilidade nem controle!
  2. Isso entra em choque com a própria descrição do card `"Só o vencedor"` (`linhas 54-55`: *"Em caso de empate, qualquer um dos dois pode lançar no mesmo fluxo"*) e com a **Premissa #6** (*"com empate permitindo qualquer um dos dois, e quem enviar primeiro atua como vencedor sujeito a confirmação/contestação"*): tanto no empate (envio simultâneo possível pelos dois lados) quanto no jogo com vencedor (vencedor envia e perdedor confirma ou envia relato divergente), a regra de confirmação automática de relatos concordantes continua aplicável sempre que `approvalMode === "auto_timed"`.
  3. A descrição do card `"Só o vencedor"` também não explica a regra fechada na Premissa #6 para divergência sobre quem venceu (*"quem enviar primeiro atua como vencedor, ficando sujeito a confirmação ou contestação pelo adversário"*).
- **Comportamento esperado:**
  - Exibir o controle `autoConfirmMatchingScore` para **ambos** `"any"` e `"winner"` sempre que `approvalMode === "auto_timed"` (ocultando apenas em `registerMode === "admin"` ou `approvalMode === "manual"`), e atualizar a copy de `"Só o vencedor"` para refletir integralmente o fluxo da Premissa #6 (empate + envio inicial sujeito a confirmação/contestação).

---

#### `A09-04` — Assistência de IA (`ai_image` / `ai_text`) oculta fora do modo `"Só o admin"`, sem explicação para técnicos nem frente a `requireScoreScreenshot`
- **Severidade:** `ALTA`
- **Camada:** `UI`
- **Regra(s):** `MAT-RPT-01`, Premissa #6
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/market/_components/match-registration-section.tsx:372-408`
  - `apps/web/app/app/federations/[federationId]/matches/_components/match-report-dialog.tsx:118-122`
- **Comportamento atual:**
  1. A única menção à leitura por IA no Passo 04A está dentro do banner exibido **somente quando `registerMode === "admin"`** (`match-registration-section.tsx:385`: *"(inclusive para leitura automática pela IA na hora de lançar)"*).
  2. Nos modos `"any"` e `"winner"`, o organizador vê apenas o toggle `"Exigir Print do Placar"` sem nenhuma informação de que **a IA auxiliar (`ai_image` para print e `ai_text` para texto rápido) está sempre disponível** para técnicos e administradores, nem que **nunca substitui ou bloqueia a digitação/edição manual** (mesmo quando o print for obrigatório, o técnico anexa o print como prova e pode preencher/corrigir os campos manualmente).
- **Comportamento esperado:**
  - Apresentar de forma clara e transversal em `MatchRegistrationSection` (para todos os `registerMode`: `"any"`, `"winner"` e `"admin"`) que a extração assistida por **IA nativa do MVP** (`ai_image` sobre os prints do PES 6 e `ai_text`) já nasce disponível para agilizar o preenchimento, sempre com revisão/edição manual liberada antes do envio e sem jamais bloquear o preenchimento 100% manual.

---

#### `A09-05` — Nomenclatura divergente `"admin_or_moderator"` (`"Admin ou moderador"`) vs papel real do domínio `commissioner` (`"Comissário"`) + escalada indevida de permissão no protótipo `/matches`
- **Severidade:** `ALTA`
- **Camada:** `UI + Domínio + Contrato`
- **Regra(s):** `PLT-TEN-01`, `FED-INV-03`, `MAT-WO-01`, `MAT-RET-01`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/market/_components/operations-types.ts:12, 209-212, 254-258`
  - `apps/web/app/app/federations/new/market/_components/match-registration-section.tsx:118-131`
  - `apps/web/app/app/federations/new/market/_components/proposals-listing-section.tsx:52, 65-67`
  - `apps/web/app/app/federations/[federationId]/matches/_components/matches-engine.ts:1653-1683, 1851`
  - `apps/web/app/app/federations/[federationId]/matches/_components/match-report-dialog.tsx:104`
- **Comportamento atual:**
  1. Todo o domínio, banco e sistema de convites da THE LEGACY define exatamente 4 papéis: **`owner | admin | commissioner | member`** (em pt-BR: Dono, Administrador, **Comissário** e Técnico). Não existe papel `"moderator"`. Porém o Passo 04 usa `"admin_or_moderator"` e exibe `"Admin ou moderador"` / *"moderadores escolhidos pela administração"* (também repetido em `proposals-listing-section.tsx`, escopo de `A10`).
  2. Em `registerMode: "admin"`, a descrição diz apenas *"Somente administradores"*, sem explicitar que abrange **`owner` e `admin`** (excluindo `commissioner`).
  3. No protótipo `/matches` (`matches-engine.ts:1653, 1674, 1851` e `match-report-dialog.tsx:104`), enquanto `canActorResolveConflict` checa corretamente `commissioner && policy.conflictResolver === "admin_or_moderator"`, as funções `canActorManageMatch`, `canActorConfirmPendingReport` e `homologateDirectly` testam `actor.role !== "member"` — concedendo ao **`commissioner`** poder irrestrito de registrar e homologar diretamente partidas de terceiros, em desacordo com a separação de papéis consolidada em `SQD-AUT-01`, `FIN-AUT-01`, `DRF-AUT-01` e `MAT-WO-01`.
- **Comportamento esperado:**
  - Padronizar a linguagem ubíqua da UI para **"Dono e administradores"** vs **"Admins e comissários"** (alinhando o enum canônico de `ConflictResolverRole` ou mantendo alias tipado na migração) e documentar explicitamente na fronteira de partidas que `commissioner` atua apenas nos conflitos quando habilitado (e no próprio clube, se comandar um), nunca registrando/homologando/retificando partidas de terceiros.

---

#### `A09-06` — Lacuna no ADR 0005 e na Seção 3: expulsão por 2º amarelo (`second_yellow`) sem tipo/reason dedicado, acoplamento ambíguo com toggles CA/CV e regra indefinida de dupla contagem
- **Severidade:** `ALTA`
- **Camada:** `Domínio + Docs (ADR 0005) + UI`
- **Regra(s):** `MAT-EVT-01`, `fonte-unica-de-regras`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/market/_components/discipline-section.tsx:298-307`
  - `docs/adr/0005-series-de-competicoes-partidas-disciplina-e-sala-de-trofeus.md:29-30`
  - `apps/web/app/app/federations/[federationId]/matches/_components/matches-engine.ts:27-32`
- **Comportamento atual:**
  1. `DisciplineSection:303` promete no texto do toggle **"Vermelho Direto"**: *"(expulsão por 2º amarelo na mesma partida cumpre 1 jogo)"*.
  2. Entretanto, o **ADR 0005 (`linhas 29-30`)** define:
     - `match_events.type`: apenas `goal | assist | yellow | red | own_goal` (não existe `second_yellow` nem atributo distinguindo vermelho direto de expulsão por 2º amarelo);
     - `player_suspensions.reason`: apenas `yellow_accumulation | direct_red | admin_discipline` — **não existe `second_yellow`**!
  3. Se o técnico/admin lançar um cartão vermelho para um jogador que recebeu 2º amarelo e `redCardSuspensionMatches = 2` (ou `3`), o motor não terá como distinguir se deve aplicar `1` jogo (`second_yellow`) ou `N` jogos (`direct_red`), nem auditar o motivo real em `player_suspensions`.
  4. **Duas regras de negócio permanecem indefinidas:**
     - Se `yellowCardSuspensionEnabled = true` e `redCardSuspensionEnabled = false` (ou o inverso), a expulsão por 2º amarelo suspende por 1 jogo ou fica desligada?
     - Os 2 amarelos recebidos na mesma partida que geraram a expulsão por 2º amarelo **somam** no acumulador de `yellowCardsThreshold` (podendo gerar dupla punição imediata quando `threshold = 2` ou `3`) ou **são absorvidos pela expulsão** (não somando no acumulador, padrão FIFA/CBF)?
- **Comportamento esperado:**
  - Atualizar ADR 0005, catálogo de regras e contrato de súmula para suportar explicitamente `second_yellow` (em `match_events` e `player_suspensions.reason`), além de fechar e exibir claramente na UI a regra de ativação e de não-dupla contagem dos amarelos de expulsão.

---

#### `A09-07` — `cardCountScope` sempre editável com suspensões desligadas + ambiguidades críticas de `yellowCardResetMode` (`every_x_rounds` e `each_knockout_phase`) sob `federation_wide` e múltiplas divisões
- **Severidade:** `ALTA`
- **Camada:** `UI + Domínio`
- **Regra(s):** `MAT-EVT-01`, `fonte-unica-de-regras`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/market/_components/discipline-section.tsx:37-76, 148-291`
  - `apps/web/app/app/federations/new/market/_components/operations-validation.ts:910-949`
  - `apps/web/app/app/federations/new/market/_components/operations-summary-sidebar.tsx:91-94`
- **Comportamento atual:**
  1. **`cardCountScope` editável mesmo sem suspensões nem cartões:** `DisciplineSection:148-163` mantém o grupo `"Contagem de Cartões"` (`Por competição` | `Única na federação`) 100% ativo mesmo quando `yellowCardSuspensionEnabled === false && redCardSuspensionEnabled === false` (e até quando `resultDetailLevel === "score_only"`!). Se não há suspensão ativa, o controle não tem efeito prático (desempates e Fair Play são por competição), gerando ruído e confusão.
  2. **Contradição estrutural de `every_x_rounds` sob `federation_wide`:** na conta única da federação, um clube joga Liga (ex.: 38 rodadas) e Copas em paralelo. `"Limpar a cada X rodadas"` não tem definição determinística sob `federation_wide` (são X jogos oficiais do clube? X rodadas da liga? E quando o clube não joga uma copa?).
  3. **Contradição estrutural de `each_knockout_phase` sob `federation_wide` e ligas puras:**
     - Sob `federation_wide`, quando uma Copa avança de fase eliminatória, não está definido se isso zera os amarelos acumulados na Liga também!
     - Sob `per_competition`, quando a federação tem uma Liga `points` (sem mata-mata) e uma Copa `knockout`, `hasAnyKnockoutCompetition` é `true` (`operations-validation.ts:116`), logo **nenhum aviso informa** que `each_knockout_phase` nunca limpará cartões na Liga `points`.
  4. **Comparação apenas contra `maxLeagueRounds` (`operations-validation.ts:931-936`):** em pirâmides com divisões de tamanhos diferentes (ex.: Série A 20 times = 38 rodadas; Série B 8 times = 14 rodadas), configurar `yellowCardResetRounds = 18` não dispara aviso, embora a limpeza nunca aconteça na Série B. Além disso, `every_x_rounds` não informa (como `each_knockout_phase` faz) se suspensões já atingidas na rodada do reset continuam válidas, nem está definido se **W.O. conta como jogo cumprido** de suspensão ou se suspensões/cartões **zeram na virada de temporada**.
- **Comportamento esperado:**
  - Ocultar ou desabilitar `cardCountScope` quando ambas as suspensões estiverem desligadas; definir contrato determinístico para `every_x_rounds` e `each_knockout_phase` em `federation_wide` vs `per_competition`; avisar explicitamente sobre ligas sem mata-mata e sobre `minLeagueRounds` (menor divisão); explicitar regras de suspensão em W.O. e na virada de temporada.

---

#### `A09-08` — Validação cruzada `ignoredPrizes` desatualizada frente à `A08` (`FIN-PRZ-01` por competição), omissão de `bestGoalkeeperPrizeEnabled` e conflito no quick-fix `upgrade_detail_to_goals`
- **Severidade:** `ALTA`
- **Camada:** `UI + Domínio`
- **Regra(s):** `FIN-PRZ-01`, `MAT-RPT-01`, Premissa #16 (`A08`)
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/market/_components/use-operations-wizard.ts:71-80, 722-744`
  - `apps/web/app/app/federations/new/market/_components/operations-types.ts:154-159`
  - `apps/web/app/app/federations/new/market/_components/operations-validation.ts:135-138, 836-868`
  - `apps/web/app/app/federations/new/review/_components/review-types.ts:439-444`
  - `apps/web/app/app/federations/new/finances/_components/season-prizes-section.tsx:573-615`
- **Comportamento atual:**
  1. **Desalinhamento com `FIN-PRZ-01` (decisão da `A08`):** os prêmios individuais (`Artilheiro`, `Melhor Goleiro`, `Fair Play`) agora operam com **Padrão Global + Sobrescrita por Competição** (`HERDAR PADRÃO | PERSONALIZAR | DESATIVAR`, com Ligas herdando e Copas desativadas por padrão). Porém `use-operations-wizard.ts:71-80` e `review-types.ts:439-444` leem apenas os booleans globais `topScorerPrizeEnabled` e `fairPlayPrizeEnabled`. Se uma liga desativar no override ou uma copa personalizar com o global desligado, `ignoredPrizes` produzirá **falso positivo ou falso negativo**.
  2. **Omissão de `bestGoalkeeperPrizeEnabled`:** o Passo 04 não lê `bestGoalkeeperPrizeEnabled` nem esclarece se Melhor Goleiro depende apenas de placar/clean sheets do clube (válido em `score_only`) ou de identificação individual de goleiro na súmula.
  3. **Bug no quick-fix `upgrade_detail_to_goals` (`operations-validation.ts:843-848`):** quando `resultDetailLevel === "score_only"` e existem **simultaneamente** `topScorerPrizeEnabled` e suspensões de disciplina ativas (ou `fairPlayPrizeEnabled` / tiebreakers de cartões), clicar em `"Ativar Placar + Gols"` promove apenas para `score_goals_assists` — mantendo o erro bloqueante `discipline-requires-full-detail` e os avisos de cartões abertos em vez de oferecer/promover direto para `full_with_cards` quando cartões também são exigidos.
- **Comportamento esperado:**
  - Derivar `ignoredPrizes` avaliando efetivamente quais competições possuem `Artilheiro` / `Fair Play` (e `Melhor Goleiro`, se aplicável) ativos após resolução de `HERDAR | PERSONALIZAR | DESATIVAR` (`FIN-PRZ-01`), listando os nomes das competições afetadas tal como `ignoredTiebreakers`.
  - No quick-fix de `ignored-topscorer-prize`, quando houver disciplina ativa, Fair Play ou tiebreakers de cartões dependentes, apontar/promover para `"Completo, com cartões"` (ou exibir o impacto restante).

---

### MÉDIA

#### `A09-09` — Estatísticas técnicas opcionais (`technicalStatsJson`), MOTM e retificação (`MAT-RET-01`) ausentes da especificação na Seção 1 (`MatchRegistrationSection`)
- **Severidade:** `MÉDIA`
- **Camada:** `UI + Docs`
- **Regra(s):** `MAT-RPT-01`, `MAT-RET-01`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/market/_components/match-registration-section.tsx:62-84, 415-430`
  - `docs/adr/0005-series-de-competicoes-partidas-disciplina-e-sala-de-trofeus.md:25, 32-34`
  - `apps/web/app/app/federations/[federationId]/matches/_components/matches-engine.ts:154-170`
- **Comportamento atual:**
  - O ADR 0005 e `produto-e-dominio.md` preveem **estatísticas técnicas opcionais** (`technicalStatsJson`: posse de bola, chutes, chutes no gol, faltas) e `/matches` modela também **MOTM** (`MatchMotm`, ligado ao troféu `mvp`), além de **retificação administrativa** em temporada ativa (`MAT-RET-01`).
  - Entretanto, a Seção 1 do Passo 04 (`MatchRegistrationSection`) não menciona nenhum desses recursos: o organizador não sabe se estatísticas técnicas e MOTM são sempre opcionais em qualquer `resultDetailLevel`, se gols contra/pênaltis em mata-mata entram em `"Só placar"`, nem que placares confirmados podem ser retificados por `owner`/`admin` enquanto a temporada estiver ativa.
- **Comportamento esperado:**
  - Explicitar na Seção 1 o contrato de estatísticas técnicas opcionais, MOTM, pênaltis em jogos eliminatórios e retificação administrativa (`MAT-RET-01`), alinhando a copy do Wizard ao ADR 0005 e ao motor de `/matches`.

---

#### `A09-10` — `useOperationsWizard` sem auto-save em `sessionStorage`, com persistência parcial assimétrica só para `loansEnabled` e zero testes de hook/reducer
- **Severidade:** `MÉDIA`
- **Camada:** `UI + Testes`
- **Regra(s):** `testing-mandatory`, `estados-de-interface`, alinhamento `A04`/`A05`/`A08`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/market/_components/use-operations-wizard.ts:766-815, 874-909`
  - `apps/web/app/app/federations/new/market/_components/operations-validation.test.ts:1-465`
- **Comportamento atual:**
  1. `useOperationsWizard` só persiste `config` completo em `sessionStorage` quando o usuário clica em `"Avançar para Sorteio"` (`saveDraft:874`). Navegar para qualquer outro passo via `WizardStepHeader` ou `"Voltar ao Passo 03"` (por exemplo, para corrigir um prêmio ou tiebreaker apontado pelo próprio alerta da Seção 1!) **descarta silenciosamente** todas as alterações feitas nas Seções 1–8.
  2. Paradoxalmente, `updateConfig:769-815` escreve imediatamente em `sessionStorage` **somente `loansEnabled`** — criando persistência parcial assimétrica que mascara o problema para empréstimos enquanto perde Registro de Resultados e Disciplina.
  3. Não existe nenhum teste para o reducer `operationsWizardReducer` (nem para `TOGGLE_YELLOW_SUSPENSION`, `TOGGLE_RED_SUSPENSION`, `UPDATE_CONFIG`, `APPLY_QUICK_FIX` ou `HYDRATE`).
- **Comportamento esperado:**
  - Implementar auto-save contínuo (pós-hidratação, com debounce curto ou efeito no reducer) de `step4Market` em `sessionStorage` (padrão definido na `A04`–`A08`), removendo a gravação isolada de `loansEnabled`, e cobrir o reducer/hidratação com testes automatizados.

---

#### `A09-11` — Manifesto de Deploy (`manifestFingerprint`) e Dossiê da Revisão (`ReviewDossierAccordion`) omitem 100% da Disciplina (`04C`) e metade de `04A`, além de exibir bugs de texto
- **Severidade:** `MÉDIA`
- **Camada:** `UI + Contrato de Deploy`
- **Regra(s):** `MAT-RPT-01`, `MAT-EVT-01`, `MAT-PRZ-01`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/review/_components/review-types.ts:199-209, 633-643`
  - `apps/web/app/app/federations/new/review/_components/review-dossier-accordion.tsx:520-600`
  - `apps/web/app/app/federations/new/market/_components/operations-types.ts:203-207`
- **Comportamento atual:**
  1. `FederationDeployManifestPayload.operations` (`review-types.ts:199-209`) registra apenas `registerMode`, `resultDetailLevel`, `approvalMode`, `expireAction`, `trainingEnabled`, `windowRegime`, `transferWindowsCount`, `loansEnabled` e o campo morto `releaseClauseEnabled`.
  2. **Omissões graves no `manifestFingerprint` e no Dossiê do Passo 06:** `autoConfirmMatchingScore`, `requireScoreScreenshot`, `autoApprovalHours`, `conflictResolver` e **todos os 7 campos de Disciplina** (`cardCountScope`, `yellowCardSuspensionEnabled`, `yellowCardsThreshold`, `yellowCardResetMode`, `yellowCardResetRounds`, `redCardSuspensionEnabled`, `redCardSuspensionMatches`) ficam completamente de fora! Mudar qualquer regra de disciplina ou de print/conflitos **não altera o hash do manifesto** nem aparece no Dossiê da Revisão.
  3. **Dois bugs de renderização no Dossiê (`review-dossier-accordion.tsx:553-556`):**
     - Exibe `APPROVAL_MODE_LABELS[snapshot.step4.approvalMode]` mesmo quando `registerMode === "admin"` (divergindo da `OperationsSummarySidebar:276`, que exibe `"Direta (admin)"`);
     - Quando `approvalMode === "auto_timed"`, renderiza literalmente **`"Automática após X horas"`** (com `"X"` literal vindo de `operations-types.ts:205`) em vez de `Auto (${snapshot.step4.autoApprovalHours}h)`!
- **Comportamento esperado:**
  - Incluir todos os campos efetivos de `04A` e `04C` no `FederationDeployManifestPayload` (calculando o `manifestFingerprint` real), remover `releaseClauseEnabled`, exibir resumo de Disciplina, Print e Conflitos no `ReviewDossierAccordion`, e formatar corretamente `Aprovação` para `"Direta (admin)"` / `"Auto (${hours}h)"`.

---

#### `A09-12` — Duplicação de schemas Zod sem bounds numéricos, preservação de estado stale em campos inativos e `autoPromotedDetailNote` sem limpeza ao desativar suspensões
- **Severidade:** `MÉDIA`
- **Camada:** `UI`
- **Regra(s):** `fonte-unica-de-regras`, `typescript-e-modelagem`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/market/_components/use-operations-wizard.ts:95-197, 369-436`
  - `apps/web/app/app/federations/new/review/_components/use-review-wizard.ts:380-465`
- **Comportamento atual:**
  1. `persistedOperationsSchema` (`use-operations-wizard.ts:95-197`) e `step4StorageSchema` (`use-review-wizard.ts:380-465`) duplicam integralmente ~90 linhas de schema Zod (além de duplicar `step2StorageSchema` e `step3StorageSchema`), e aceitam qualquer `z.number().int()` (inclusive negativos!) em `autoApprovalHours`, `yellowCardsThreshold`, `yellowCardResetRounds` e `redCardSuspensionMatches`.
  2. Ao alternar `registerMode` para `"admin"`, `approvalMode` para `"manual"` ou desligar suspensões, campos inativos preservam valores residuais sem sanitização canônica no momento de serializar/enviar no deploy.
  3. Quando o usuário ativa `yellowCardSuspensionEnabled` ou `redCardSuspensionEnabled` com `resultDetailLevel !== "full_with_cards"`, o reducer auto-promove a Seção 1 e exibe `autoPromotedDetailNote` na Seção 3 (`use-operations-wizard.ts:402-436`). Se o usuário desativar novamente o toggle logo em seguida, `autoPromotedDetailNote` **permanece preso na tela** (e não existe atalho para desfazer a promoção automática).
- **Comportamento esperado:**
  - Extrair um único schema Zod canônico compartilhado para `step4Market` com bounds explícitos, adicionar normalização de campos inativos na borda do deploy e limpar `autoPromotedDetailNote` quando ambas as suspensões forem desativadas (ou oferecer botão "Desfazer").

---

#### `A09-13` — Lacunas de validação de borda em `04A` e `04C` (`autoApprovalHours >= shortestRoundDurationHours`, `minLeagueRounds`) e cobertura de testes incompleta
- **Severidade:** `MÉDIA`
- **Camada:** `UI + Testes`
- **Regra(s):** `testing-mandatory`, `padroes-de-teste`, `MAT-PRZ-01`, `MAT-EVT-01`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/market/_components/operations-validation.ts:199-216, 349-410, 910-949`
  - `apps/web/app/app/federations/new/market/_components/operations-validation.test.ts:1-465`
- **Comportamento atual:**
  1. **`autoApprovalHours` sem cruzamento com `shortestRoundDurationHours`:** `validateOperationsConfig` alerta quando `earlyWarningHours >= shortestRoundDurationHours`, mas não emite nenhum aviso quando `approvalMode === "auto_timed"` e `autoApprovalHours >= shortestRoundDurationHours` (ex.: rodada de 2 ou 3 dias com janela de auto-aprovação de 72h–168h, acumulando jogos pendentes além do fechamento da rodada).
  2. **`yellowCardResetRounds` só checa `maxLeagueRounds` (`linhas 931-948`):** em ligas com divisões de tamanhos diferentes, não alerta quando `yellowCardResetRounds >= minLeagueRounds` (limpeza inoperante nas divisões menores).
  3. **Cobertura de testes de `04A` e `04C` insuficiente (`operations-validation.test.ts`):** faltam testes para bordas exatas (`min-1`, `min`, `max`, `max+1`, float) de `autoApprovalHours`, `yellowCardsThreshold`, `yellowCardResetRounds` e `redCardSuspensionMatches`; nenhum teste exercita `registerMode: "winner"`, `redCardSuspensionEnabled` isolado sem `full_with_cards`, tiebreakers de cartões em copas de 2 fases (`groups_knockout`/`league_knockout`), nem o reducer `operationsWizardReducer` (auto-promoção e quick-fixes).
- **Comportamento esperado:**
  - Adicionar avisos cruzados para `autoApprovalHours >= shortestRoundDurationHours` e `yellowCardResetRounds >= minLeagueRounds` (além do aviso sobre ligas sem mata-mata sob `each_knockout_phase`), e completar a suíte de testes unitários com casos de borda exatos e IDs de regra (`MAT-RPT-01`, `MAT-EVT-01`, `MAT-PRZ-01`).

---

### BAIXA

#### `A09-14` — Acessibilidade de foco nos saltos da sidebar, ausência de alerta bloqueante inline na Seção 3 e inconsistências menores de UI/copy
- **Severidade:** `BAIXA`
- **Camada:** `UI`
- **Regra(s):** `estados-de-interface`, `frontend`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/market/_components/match-registration-section.tsx:411`
  - `apps/web/app/app/federations/new/market/_components/discipline-section.tsx:129-145, 167, 294, 309, 327`
  - `apps/web/app/app/federations/new/market/_components/operations-summary-sidebar.tsx:91-94`
  - `apps/web/app/app/federations/new/market/_components/use-operations-wizard.ts:570-599`
- **Comportamento atual:**
  1. **Foco impreciso nos saltos da sidebar (`scrollToOperationSection`):**
     - `step4-approval` (`match-registration-section.tsx:411`) foca o primeiro radio de `APPROVAL_MODE_OPTIONS` em vez do `NumberStepper` `step4-auto-approval-hours`;
     - `step4-yellow-cards` (`discipline-section.tsx:167`) foca o `Switch` de desligar `Amarelos Acumulados` ao saltar de `yellow-threshold-invalid`, `yellow-reset-knockout-missing` ou `yellow-reset-rounds-exceeds-season`;
     - `step4-red-cards` (`discipline-section.tsx:294`) foca o `Switch` de desligar `Vermelho Direto` em vez do `NumberStepper` `step4-red-suspension-matches`.
  2. **Erro bloqueante de disciplina sem alerta inline na Seção 3:** quando `hasActiveDisciplineSuspensions && !includesCards`, o banner vermelho com quick-fixes aparece na Seção 1 (`MatchRegistrationSection:241-283`) e na Sidebar, mas **não** na própria Seção 3 (`DisciplineSection:130` exibe aviso apenas quando `!hasActiveDisciplineSuspensions`).
  3. **Token de cor inconsistente na Seção 3:** o bloco de Vermelho Direto usa `border-destructive/45` e ícone `text-destructive`, mas `NumberStepper` (`discipline-section.tsx:327`) usa `tone="tertiary"`.
  4. **Legenda ambígua na sidebar (`OperationsSummarySidebar:91-94`):** quando `includesCards === true` e ambas as suspensões estão desligadas, a linha `"Cartões"` mostra `"Por competição"`, sem deixar claro que cartões são apenas registrados (sem suspensões).
- **Comportamento esperado:**
  - Criar alvos de foco dedicados para os campos numéricos/sub-blocos de `04A` e `04C`, exibir banner inline contextual na Seção 3 em caso de conflito com a Seção 1, harmonizar o tom visual de Vermelho Direto e exibir `"Apenas registro (sem suspensões)"` na sidebar quando `includesCards && !hasActiveDisciplineSuspensions`.

---

## 4. Acoplamentos com Outras Seções

- **`A09 ↔ A05` & `A06` (Passo 02 — Competições):** `ignoredTiebreakers` depende dos tiebreakers de cartões de ligas e copas de 2 fases (`groups_knockout`/`league_knockout`); `yellowCardResetMode` (`each_knockout_phase` e `every_x_rounds`) depende de `hasKnockout` por competição e de `minLeagueRounds` / `maxLeagueRounds` (`A09-07`, `A09-13`).
- **`A09 ↔ A07` (Passo 04B — Prazos & W.O.):** consolida a remoção de `auto_immediate` unilateral e do bypass de `autoConfirmMatchingScore` sobre `approvalMode: "manual"` (`A09-01`), alinha `registerMode: "admin"` (`MAT-WO-01`) e define interação de `autoApprovalHours` com o fechamento de rodada (`graceEndsAt`) (`A09-13`).
- **`A09 ↔ A08` (Passo 03 — Finanças):** `ignoredPrizes` precisa evoluir para ler o escopo por competição (`HERDAR | PERSONALIZAR | DESATIVAR`) definido em `FIN-PRZ-01`, incluindo os novos prêmios opcionais **`Líder de Assistências`** e **`Mais MOTMs`** (ambos desligados por padrão e sinalizados se `resultDetailLevel === "score_only"`), enquanto **`Melhor Goleiro`** independe de súmula detalhada (`A09-08`, Decisão #2).
- **`A09 ↔ A10` (Passo 04D/04E — Treinos & Mercado):** compartilham `useOperationsWizard` (auto-save + schema Zod único, `A09-10`, `A09-12`), `DeployOperationsDto` (`A09-02`) e a renomeação de `"moderador"` → `"comissário"` (`admin_or_moderator_after_accept` e `members_with_approval` em `proposals-listing-section.tsx`, `A09-05`).
- **`A09 ↔ A11` (Passo 06 — Revisão & `DeployFederationUseCase`):** `DeployOperationsDto` / `DeployFederationUseCase` sem validação de `operations.rawConfig` (`A09-02`), `buildDeployManifest` e `ReviewDossierAccordion` omitindo 100% de Disciplina e metade de `04A` + `"Automática após X horas"` literal (`A09-11`), e schema duplicado em `use-review-wizard.ts` (`A09-12`).
- **`A09 ↔ A18` (Protótipo Central de Jogos `/matches`):** remoção de `auto_immediate` unilateral (`A09-01`), implementação real de `registerMode: "winner"`, 3 camadas da súmula e fluxo *"Confirmar e complementar"* (`A09-03`), separação de permissões do `commissioner` (`actor.role !== "member"` indevido em `matches-engine.ts` e `match-report-dialog.tsx`, `A09-05`), suporte a `second_yellow` nos eventos/suspensões + reconciliação entre *Result* e *Card record* (`A09-06`), `own_goal` com `clubId` sempre igual ao clube beneficiado (corrigindo inversão de `matches-engine.ts:1780`) + `playerId` nullable do clube adversário, coleção `proofAttachments[]` para os prints dinâmicos PES 6 + IA nativa no MVP e estatísticas técnicas/`motmPlayerId` (`A09-09`).

---

## 5. Dúvidas de Produto / Arquitetura Específicas da `A09`

> Nenhuma das perguntas abaixo repete as 16 premissas já fechadas na Seção 3 de `docs/ai/plano-micro-auditoria.md` nem as decisões já validadas em `A01`–`A08`.

1. **Homologação, `autoConfirmMatchingScore` & Súmula Pendente no Fechamento da Rodada (`A09-01`, `A09-03`, `A09-13`):**
   - **(a) Disponibilidade do toggle `autoConfirmMatchingScore`:** já removendo `auto_immediate` (`A07`), confirmamos:
     - sob `approvalMode === "manual"`: ocultar/desabilitar `autoConfirmMatchingScore` (travando `false`, pois revisão do admin é obrigatória até quando ambos concordam);
     - sob `approvalMode === "auto_timed"`: disponibilizar `autoConfirmMatchingScore` tanto em **`"any"`** quanto em **`"winner"`** (cobrindo empates e envios paralelos)?
   - **(b) Regra de equivalência no envio paralelo (`autoConfirmMatchingScore: true`):** quando ambos os técnicos enviam súmula separadamente (em vez de um clicar em "Concordar"), o que precisa coincidir exatamente para homologar sem abrir conflito?
     - **(1) [Recomendado]** Coincidir os **dados esportivos oficiais** do `resultDetailLevel` ativo (**placar + pênaltis**; em `score_goals_assists`: + **autores de gols/gols contra e assistências**; em `full_with_cards`: + **cartões por jogador e tipo**), **ignorando** minutos exatos, estilo de gol, observações e estatísticas técnicas opcionais (evitando conflitos artificiais por 1 minuto de diferença); ou
     - **(2)** Coincidir apenas **placar + pênaltis + autores de gols + cartões** (ignorando divergências em assistências/minutos/estilo); ou
     - **(3)** Coincidir estritamente **todos os campos** (incluindo assistências, minutos e estilo de gol)?
   - **(c) Partida em `pending_approval` quando o prazo da rodada encerra (`graceEndsAt`):** confirmamos que, se um técnico já enviou a súmula antes do fechamento e o rival não respondeu, a partida **não cai em `expireAction` (W.O./Não realizada)** e simplesmente aguarda o término da janela `submittedAt + autoApprovalHours` (em `auto_timed`) ou revisão do admin (em `manual`)?

2. **Nomenclatura `commissioner`, Estatísticas Técnicas Opcionais / MOTM & Melhor Goleiro (`A09-05`, `A09-08`, `A09-09`):**
   - **(a) Troca de `"moderador"` para `"comissário"` (`commissioner`):** confirmamos padronizar toda a UI do Passo 04 (e Revisão/`/matches`) para **"Dono e administradores"** vs **"Admins e comissários"** (espelhando `owner | admin | commissioner | member`) e garantir que `commissioner` **nunca** possa registrar, homologar diretamente ou retificar partidas de terceiros — atuando apenas na mediação de conflitos quando habilitado (e no próprio clube)?
   - **(b) Estatísticas técnicas opcionais (`technicalStatsJson`: posse, chutes, chutes no gol, faltas) e MOTM:** prefere:
     - **(1) [Recomendado]** Manter estatísticas técnicas **sempre disponíveis como preenchimento opcional** na súmula em qualquer `resultDetailLevel` (apenas explicitando isso na Seção 1, sem criar mais um toggle no Wizard), e definir se **MOTM/MVP** é opcional apenas quando `resultDetailLevel !== "score_only"` (ou em qualquer nível, já que envolve seleção de jogador)? ou
     - **(2)** Adicionar um toggle explícito no Passo 04A para ligar/desligar coleta de estatísticas técnicas e MOTM?
   - **(c) Prêmio `Melhor Goleiro` (Passo 03) × `resultDetailLevel: "score_only"`:** o ranking de Melhor Goleiro considera **gols sofridos / clean sheets do clube** (atribuído ao goleiro titular, funcionando normalmente mesmo em `"Só placar"`) ou depende de registro detalhado na súmula?

3. **Disciplina — Expulsão por 2º Amarelo (`second_yellow`) & Não-Dupla Contagem (`A09-06`):**
   - **(a) `second_yellow` no ADR 0005:** confirmamos adicionar `second_yellow` de forma dedicada nos eventos da partida (`match_events`) e em `player_suspensions.reason` (`yellow_accumulation | second_yellow | direct_red | admin_discipline`), sempre gerando **1 jogo** de suspensão?
   - **(b) Ativação e contagem de amarelos na expulsão por 2º amarelo:**
     - **(1) [Recomendado]** A suspensão de 1 jogo por 2º amarelo fica ativa sempre que o bloco de **Vermelho / Expulsões** (`redCardSuspensionEnabled`, ou qualquer suspensão de cartões) estiver ativo, e **os 2 amarelos da mesma partida que geraram a expulsão NÃO somam no acumulador de `yellowCardsThreshold`** (padrão FIFA/CBF, evitando dupla punição imediata); ou
     - **(2)** Os 2 amarelos da partida **somam** normalmente no contador de amarelos acumulados (ou apenas o 1º amarelo soma)?

4. **Disciplina — `cardCountScope`, Limpeza de Amarelos (`yellowCardResetMode`), W.O. & Virada de Temporada (`A09-07`):**
   - **(a) `cardCountScope` com suspensões desligadas:** confirmamos **ocultar/desabilitar** o seletor `"Contagem de Cartões"` quando `yellowCardSuspensionEnabled === false && redCardSuspensionEnabled === false` (já que desempates e Fair Play são sempre por competição)?
   - **(b) `yellowCardResetMode` sob `cardCountScope: "federation_wide"` (conta única entre ligas e copas):** como deve se comportar a limpeza quando o escopo for único na federação?
     - **(1) [Recomendado]** Sob `federation_wide`, **`each_knockout_phase` fica indisponível** (pois não existe fase única de mata-mata entre liga e copas — disponível apenas em `per_competition`), e **`every_x_rounds` conta a cada X jogos oficiais disputados pelo clube na temporada** (ou só `"Nunca"` sob `federation_wide`); ou
     - **(2)** Sob `federation_wide`, manter apenas **`"Nunca"`** (limpeza periódica só faz sentido em `per_competition`, onde cada competição tem suas próprias rodadas/fases)?
   - **(c) Cumprimento de suspensão em W.O. & Virada de Temporada (`T1 → T2`):**
     - Partida oficial decidida por **W.O.** (unilateral ou duplo) **conta como 1 jogo cumprido** de suspensão do atleta, ou **não conta**?
     - Na **virada de temporada**, confirmamos que tanto os amarelos acumulados quanto eventuais suspensões pendentes **zeram** para a nova temporada (não carregam para a 1ª rodada da `T2`)?

---

## 6. Decisões Validadas

> **Validado pelo dono do produto em 2026-12-22.** Todas as diretrizes abaixo entram como especificação fechada para o `docs/ai/plano-conserto.md` e passam a orientar também as próximas micro-auditorias (`A10`–`A19`).

1. **Modos de Aprovação, `autoConfirmMatchingScore`, 3 Camadas da Súmula, Fluxo *"Confirmar e Complementar"* & Fechamento de Rodada (`A09-01`, `A09-03`, `A09-13`, `MAT-RPT-01`, `MAT-PRZ-01`):**
   - **Apenas 2 modos de aprovação (`ResultApprovalMode = "manual" | "auto_timed"`):** removido `"auto_immediate"` unilateral em toda a stack.
     - Sob **`"manual"`**: ocultar e travar **`autoConfirmMatchingScore = false`** (toda súmula — inclusive concordante ou complementada — aguarda revisão obrigatória de `owner`/`admin`).
     - Sob **`"auto_timed"`**: liberar **`autoConfirmMatchingScore`** tanto em **`registerMode: "any"`** quanto em **`registerMode: "winner"`**.
   - **Separação da súmula em 3 camadas (anti-fraude e anti-ruído):**
     1. **Dados esportivos oficiais** (conforme `resultDetailLevel`): placar + pênaltis (PK); + autores de gols e **contagem de gols contra** (nos níveis com gols); + **cartões por jogador e tipo** (em `full_with_cards`). Qualquer divergência aqui **sempre** impede auto-confirmação e exige contestação/conflito (**cartões nunca entram como campo complementar**).
     2. **Dados opcionais ranqueáveis / auditáveis:** assistências (`assistPlayerId`), MOTM (`motmPlayerId`), estatísticas técnicas (`technicalStatsJson`) e autor nominal de gol contra (`own_goal.playerId`).
     3. **Dados puramente cosméticos:** minutos exatos de gol, estilo de gol (`normal | penalty | free_kick`) e observações — **únicos campos ignorados** na comparação (em divergência cosmética, prevalece a 1ª súmula enviada).
   - **Envio em paralelo (`autoConfirmMatchingScore: true` sob `"auto_timed"`):**
     - Oficiais batem + opcionais ranqueáveis iguais (ou ambos vazios) → **homologa imediatamente**.
     - Oficiais batem + apenas um lado preencheu opcionais ranqueáveis → **não homologa no escuro**: mantém pendente na janela de `autoApprovalHours` exibindo os extras preenchidos para o adversário confirmar ou contestar.
     - Oficiais batem + ambos preencheram o mesmo opcional ranqueável com valores diferentes → **abre conflito** para mediação (sem regra cega de "quem clicou primeiro vence").
   - **Fluxo sequencial — *"Confirmar e complementar"*:**
     - Ao revisar a súmula enviada pelo Técnico A, o Técnico B dispõe de **"Confirmar como está"** (homologa na hora em `"auto_timed"`, ou segue para fila em `"manual"`) e **"Confirmar e complementar"**.
     - Em *"Confirmar e complementar"*, os dados oficiais de A ficam **travados como aceitos** e B só pode preencher campos opcionais vazios (assistências, MOTM, estatísticas técnicas, autor nominal de gol contra e prints extras); tentar alterar placar, gols ou cartões segue o fluxo normal de contestação/conflito.
     - Permitido **estritamente 1 única vez** (evitando ping-pong), devolvendo a confirmação para A com notificação dedicada:
       - Sob **`"auto_timed"`**: abre uma janela única de `autoApprovalHours` para A conferir — se confirmar, homologa na hora; se contestar, abre conflito destacando que os dados oficiais já estão acordados e a disputa restringe-se aos complementos; sem resposta ao fim do prazo, homologa automaticamente com os complementos de B.
       - Sob **`"manual"`**: segue direto para revisão do admin destacando a origem de cada campo.
     - A auditoria/histórico da partida registra separadamente quem enviou a súmula base e quem adicionou cada complemento (viabilizando retificação posterior em caso de má-fé — `MAT-RET-01`).
   - **Súmula pendente no fechamento da rodada (`graceEndsAt`):** se um técnico já enviou a súmula antes de `graceEndsAt` (inclusive se a partida estiver na janela única de revisão de complemento) e o rival não respondeu, a partida **não sofre `expireAction` (`auto_wo` / `mark_not_played`)** — apenas conclui `submittedAt + autoApprovalHours` (em `"auto_timed"`) ou aguarda revisão do admin (em `"manual"`).

2. **Nomenclatura & Permissões de `commissioner`, Contrato da Súmula PES 6 (Manual + IA Nativa no MVP), `proofAttachments[]`, `own_goal`, MOTM & Prêmios Individuais (`A09-04`, `A09-05`, `A09-08`, `A09-09`, `MAT-AUT-01`, `MAT-RPT-01`, `MAT-EVT-01`, `FIN-PRZ-01`):**
   - **Terminologia & Permissões (`MAT-AUT-01`):** substituir `"moderador"` por **`"comissário"`** em toda a UI (`"Dono e administradores"` vs. `"Admins e comissários"`). Travar no backend e na UI que **`commissioner` nunca registra, homologa diretamente nem retifica partidas de terceiros** — atua exclusivamente na mediação de conflitos quando habilitado e como técnico do próprio clube.
   - **IA nativa no MVP (`A09-04`):** a extração assistida por IA (`ai_image` sobre os prints do PES 6 e `ai_text`) já nasce pronta no **MVP** para todos os `registerMode` (`"any"`, `"winner"` e `"admin"`), sempre com revisão/edição manual liberada antes do envio e sem jamais bloquear o preenchimento 100% manual.
   - **Estatísticas técnicas & MOTM (*retificado na `A18` e `T00` `D6a`*):** no Passo 04A, Layer 2 de estatísticas técnicas (posse, chutes, chutes no gol, faltas e **escanteios**) passa a ter toggle opcional independente **`technicalStatsEnabled: boolean` (default `false`)**, com escopo MVP restrito ao registro/persistência na partida sem travar homologação nem dashboards dedicados. **MOTM** (estrela `★` em *Individual game records*) e assistências ficam restritos a **`full_with_cards`** (já que `score_and_scorers` coleta apenas placar + gols/`own_goal` — ver Nota de Retificação da `A18` abaixo).
   - **Novos prêmios individuais opcionais no Passo 03 (`FIN-PRZ-01`, *retificado na `A18` e `T00` `D2`/`D6b`*):** sob o mesmo componente de sobrescrita por competição (`HERDAR PADRÃO | PERSONALIZAR | DESATIVAR`), disponibilizar **`Líder de Assistências`**, **`Mais MOTMs`** e **`Maior Nota Média`** (corte mínimo `Math.max(1, Math.ceil(maxClubMatches * 0.5))`, sem W.O.) como prêmios opcionais (**desligados por padrão**), elevando prêmios incompatíveis com `resultDetailLevel` para **erro bloqueante (`error`)** nos Passos 04 e 06 (`Artilheiro` em `score_only`; `Fair Play`, `Líder de Assistências`, `Mais MOTMs` e `Maior Nota Média` fora de `full_with_cards`).
   - **Prêmio `Melhor Goleiro` (Passo 03, *retificado na `A18` e `T00` `D4`*):** credita o **goleiro real** que atuou na partida quando Notas & Participação estiverem ativas (`optional | required` sob `full_with_cards`), mantendo o goleiro titular do `Plano A` (Slot 0; fallback maior OVR) como fallback para ligas sem notas/participação (inclusive `score_only`), sempre **excluindo partidas por W.O. (`wo_home`/`wo_away`/`wo_double`) e `not_played`**.
   - **Notas individuais de elenco (média de notas):** ~~fora desta fase (adiadas para fase futura)~~ *(**RETIFICADO NA `A18` — 2026-12-23**, ver nota abaixo: com a extração por IA como fluxo base IA-first do MVP, **Notas Individuais `5.0–9.0` e Participação em Campo entram no MVP** sob `full_with_cards`, mantendo a regra de desconsiderar `"-"` na média)*.
   - **Contrato de Súmula PES 6 (Manual + Staff + IA Nativa no MVP):**
     - **Invariante de Gol Contra (`own_goal` — `clubId × playerId`, `MAT-EVT-01`):** `playerId` permanece obrigatório em `goal`, `assist`, `yellow`, `second_yellow` e `red`, sendo **`playerId: null` permitido exclusivamente em `own_goal`**. Em `own_goal`, **`clubId` registra sempre o clube beneficiado pelo gol no placar** (garantindo o fechamento exato do resultado mesmo sem autor identificado), com exceção explícita na validação de domínio: **quando `playerId !== null` em um `own_goal`, o atleta informado deve pertencer obrigatoriamente ao clube adversário** (e não ao `clubId` beneficiado). Regra determinística para o formulário e para o extrator de IA do MVP: como a tela *Scorer(s)* do PES 6 omite gols contra (listados apenas em *Game history*), sempre que um clube tiver menos gols listados em *Scorer(s)* do que no placar da tela *Result*, a diferença **`placarResult - qtdMarcadores`** gera automaticamente `N` eventos `own_goal` para o `clubId` beneficiado com `playerId: null` — preenchendo o `playerId` do infrator (do clube adversário) apenas quando informado manualmente ou extraído do print opcional de *Game history*.
     - **Assistência (`assistPlayerId`):** sempre opcional (`nullable`) por gol (PES 6 só lista assistências lance a lance em *Total shots on goal*).
     - **Coleção de anexos (`proofAttachments[]`) em `match_reports` (*retificado na `A18`* — ver Nota de Retificação abaixo):** modelar `match_reports` com coleção **`proofAttachments[]`** cobrindo as **3 famílias oficiais de telas PES 6** (1. Placar/Gols/Assistências/Cartões com compatibilidade `Result`/`Scorer(s)`/`Card record`; 2. Avaliação Individual — **2 prints** Mandante + Visitante via `L1/R1`; 3. Estatísticas da Partida — Layer 2 opcional sob `technicalStatsEnabled`), mantendo `requireScoreScreenshot` como chave independente que controla apenas travar ou não envio sem imagem.

3. **Disciplina — Expulsão por 2º Amarelo (`second_yellow`), Reconciliação IA & Padrão FIFA/CBF (`A09-06`, `MAT-EVT-01`, `MAT-DIS-01`):**
   - **Tipo e motivo dedicados no ADR 0005:** incluir **`second_yellow`** explicitamente em `match_events.type` e em `player_suspensions.reason` (`yellow_accumulation | second_yellow | direct_red | admin_discipline`), aplicando sempre **1 jogo** de suspensão (separado de `direct_red`, que segue `redCardSuspensionMatches`).
   - **Regra de captura & reconciliação PES 6 (IA nativa no MVP):** na tela *Card record* do PES 6, uma expulsão por 2º amarelo aparece em **3 linhas** para o atleta (`1º amarelo` + ícone duplo de `2º amarelo` + `vermelho` no mesmo minuto); o parser/extrator de IA do MVP deve condensar esse padrão em um **único evento `second_yellow`** **e** mapear corretamente `second_yellow` na conferência contra os totais brutos de cartões exibidos na tela *Result*, evitando falsos alertas de divergência entre *Result* e *Card record*.
   - **Agrupamento na UI & Não-dupla contagem:** `second_yellow` acompanha o bloco de **Vermelho / Expulsões** (com copy explícita). Sob o padrão FIFA/CBF, os 2 amarelos da mesma partida que originaram a expulsão **NÃO somam no acumulador de `yellowCardsThreshold`** — o atleta cumpre 1 jogo pela expulsão e retorna preservando exatamente a contagem de amarelos que possuía antes da partida.

4. **Disciplina — `cardCountScope`, Reset de Amarelos (`yellowCardResetMode`), Cumprimento em W.O. & Virada de Temporada (`A09-07`, `MAT-DIS-01`):**
   - **Ocultar/desabilitar `cardCountScope`:** quando `yellowCardSuspensionEnabled === false && redCardSuspensionEnabled === false`, o seletor `"Contagem de Cartões"` fica oculto/desabilitado (desempates e Fair Play são sempre por competição).
   - **Regras de `yellowCardResetMode` sob `cardCountScope: "federation_wide"` (Opção 1) & Borda do Reset:**
     - **`each_knockout_phase`** fica **desabilitado/bloqueado** sob `federation_wide` (disponível exclusivamente em `per_competition`, impedindo que uma fase de Copa zere amarelos acumulados na Liga; sob `per_competition`, exibir aviso explícito quando houver ligas `points` sem mata-mata).
     - **`every_x_rounds`** sob `federation_wide` passa a contar **a cada `X` jogos oficiais disputados pelo clube na temporada** (somando liga e copas); sob `per_competition`, continua por rodadas da competição, validando avisos também contra `minLeagueRounds`.
     - **Borda do reset (`every_x_rounds` e `each_knockout_phase`):** o reset limpa **apenas cartões amarelos acumulados abaixo de `yellowCardsThreshold`** — **não** cancela suspensões já geradas/pendentes nem impede a geração e o cumprimento da suspensão quando o limite é atingido na própria partida/rodada do reset.
   - **Cumprimento de suspensão em W.O.:**
     - **W.O. unilateral:** conta como **1 partida cumprida** de suspensão pendente **apenas para o clube vencedor (inocente)**; **não conta** para o clube infrator (impedindo W.O. tático para limpar craques suspensos).
     - **W.O. duplo:** **não conta** para nenhum dos dois clubes.
   - **Virada de temporada (`T1 → T2`):** cartões amarelos acumulados e suspensões pendentes **zeram integralmente** ao iniciar a nova temporada (não carregam para a 1ª rodada da `T2`).

> **Nota de Retificação Transversal (validada na `A18` — 2026-12-23):**
> - **Comportamento Adaptativo do `MatchReportDialog` & Independência de `requireScoreScreenshot`:**
>   - **`full_with_cards` (*Completo — Recomendado*):** coleta placar, gols, assistências, cartões e **MOTM**, com **Notas Individuais (`5.0–9.0`) & Participação em Campo agora no MVP** configuráveis no Passo 04A em **3 estados** (**`Desligado`**, **`Opcional`** ou **`Obrigatório`** — tornando-se automaticamente **`Obrigatório`** quando `Maior Nota Média` estiver ativo em `FIN-PRZ-01`). Modal **IA-first** (mesmo com `requireScoreScreenshot = false`), com revisão em abas, guia visual embutido PT/EN e atalho *"Preencher manualmente"* como fallback.
>   - **`score_and_scorers` (*Placar + Marcadores* — revisando `score_goals_assists` no Passo 04A):** coleta **apenas placar + autores dos gols (`own_goal`)**, **sem cartões, assistências, MOTM nem Notas Individuais** (atualizando `ignoredPrizes` no Passo 04 para alertar sobre `Líder de Assistências`, `Mais MOTMs`, `Maior Nota Média` e `Fair Play` neste nível). Modal **IA-first** (1 print de *Detalhes da Partida*) + atalho manual visível.
>   - **`score_only` (*Só Placar*):** apenas placar + pênaltis (sem eventos, MOTM nem Notas). Modal abre **direto nos inputs de placar em tela única** + área de print (obrigatória/opcional conforme `requireScoreScreenshot`), com IA atuando no máximo como conveniência **não bloqueante** se o print for colado antes de digitar (sem aguardar IA se placar + prova já estiverem preenchidos).
>   - **`requireScoreScreenshot`** é chave independente que controla apenas bloquear ou não o envio sem imagem (sem desligar dados do nível nem a IA nos modos `full_with_cards`/`score_and_scorers`); **Layer 2 (Estatísticas extras — incluindo escanteios)** é habilitável à parte e sempre opcional.
> - **Mapeamento das 3 famílias de telas do PES 6 em `proofAttachments[]`:** (1) *Placar, Gols, Assistências e Cartões* (`Match Details → Gols/Cartões`, compatível também com `Result`/`Scorer(s)`/`Card record` por patch); (2) *Avaliação Individual — Mandante e Visitante* (**2 prints**, via `L1/R1`, alimentando `Jogos (J)`, goleiro real, notas `5.0–9.0`, MOTM e detecção de atleta suspenso em campo); (3) *Estatísticas da Partida* (Layer 2 opcional, incluindo **escanteios**).
> - **Prêmio `Maior Nota Média` no MVP:** entra no Passo 03 (`FIN-PRZ-01`) já no MVP ao lado de `Mais MOTMs` e `Líder de Assistências`, com corte mínimo de jogos.
