# Micro-Auditoria `A10` — Wizard Passo 04D + 04E (Treinos/Posições/Envelhecimento + Mercado/Propostas/Trocas/Janelas/Empréstimos)

- **Status:** `validado`
- **Trilha:** T2 — Wizard de Criação & Deploy
- **Data da auditoria:** 2026-12-22
- **Regime:** Somente leitura de código (zero alterações em código de produção ou migrações)
- **Resumo de achados:** **15 achados** (`4 CRÍTICA` · `6 ALTA` · `4 MÉDIA` · `1 BAIXA`)

---

## 1. Escopo Auditado (Leitura Integral Linha a Linha)

### Frontend — Passo 04 (`market`: Seções 04D e 04E + Shell/Hook/Validação/Testes)
- `apps/web/app/app/federations/new/market/page.tsx`
- `apps/web/app/app/federations/new/market/_components/operations-wizard.tsx`
- `apps/web/app/app/federations/new/market/_components/training-section.tsx`
- `apps/web/app/app/federations/new/market/_components/proposals-listing-section.tsx`
- `apps/web/app/app/federations/new/market/_components/transfer-windows-section.tsx`
- `apps/web/app/app/federations/new/market/_components/auctions-defaults-section.tsx`
- `apps/web/app/app/federations/new/market/_components/loans-clause-section.tsx`
- `apps/web/app/app/federations/new/market/_components/market-locked-notice.tsx`
- `apps/web/app/app/federations/new/market/_components/operations-types.ts`
- `apps/web/app/app/federations/new/market/_components/operations-validation.ts`
- `apps/web/app/app/federations/new/market/_components/operations-validation.test.ts`
- `apps/web/app/app/federations/new/market/_components/use-operations-wizard.ts`
- `apps/web/app/app/federations/new/market/_components/operations-context-bar.tsx`
- `apps/web/app/app/federations/new/market/_components/operations-summary-sidebar.tsx`

### Cruzamentos Upstream/Downstream, Backend, Banco & Documentação
- Passo 02 (Competições/Calendário): `apps/web/app/app/federations/new/competitions/_components/types.ts`
- Passo 03 (Finanças — sync `loansEnabled`, `loanSalaryPayer`, `ovrReferenceValueEnabled`): `apps/web/app/app/federations/new/finances/_components/{finances-wizard.tsx,finances-context-bar.tsx,salaries-section.tsx,extra-economy-section.tsx,use-finances-wizard.ts}`
- Passo 05 (Draft — acoplamento `marketWindowRegime`): `apps/web/app/app/federations/new/draft/_components/{draft-validation.ts,use-draft-wizard.ts}`
- Passo 06 (Revisão & Manifesto): `apps/web/app/app/federations/new/review/_components/{review-types.ts,review-dossier-accordion.tsx,review-validation.ts,use-review-wizard.ts}`
- Ponte Web → API & Deploy Backend: `apps/web/lib/federations.api.ts`, `apps/api/src/modules/federation/infrastructure/http/dtos/deploy-federation-request.dto.ts`, `apps/api/src/modules/federation/application/use-cases/deploy-federation/deploy-federation.use-case.ts`, `apps/api/src/modules/federation/application/use-cases/list-user-federations/list-user-federations.use-case.ts`
- Backend Squad/Club/Finance & Schema Prisma: `packages/database/prisma/schema.prisma`, `apps/api/src/modules/squad/application/use-cases/update-player-transfer-listing/update-player-transfer-listing.use-case.ts`, `apps/api/src/modules/club/domain/entities/club-player.entity.ts`, `apps/api/src/modules/finance/domain/services/finance-policy.service.ts`, `apps/api/src/shared/domain/pes6/pes6-player.constants.ts`
- Telas Pós-Deploy & Protótipos (`/squad`, `/training`, `/market`): `apps/web/app/app/federations/[federationId]/squad/_components/{squad-player-sheet.tsx,squad-contracts-view.tsx,use-federation-squad.ts}`, `apps/web/app/app/federations/[federationId]/training/_components/{training-store.ts,training-engine.ts}`, `apps/web/app/app/federations/[federationId]/market/_components/{market-engine.ts,use-federation-market.ts}`
- Documentação & ADRs: `docs/adr/0003-modelo-multi-temporada-clubes-permanentes-e-evolucao.md`, `docs/adr/0006-financeiro-continuo-mercado-exports-opt-e-timestamptz.md`, `docs/ai/{plano-micro-auditoria.md,produto-e-dominio.md,catalogo-de-regras.md}`

---

## 2. Conformidades & Pontos Fortes Verificados

- **Bloqueio de erros internos de mercado sob `windowRegime: "closed"` sem emergência (`isMarketEffectivelyActive`):** `validateOperationsConfig` suprime adequadamente erros de campos internos do mercado quando o regime está totalmente fechado (`emergencyWindowEnabled: false`), emitindo aviso informativo (`market-regime-closed`) e exibindo `MarketLockedNotice` nas Seções 5, 7 e 8.
- **Cobertura inicial de testes unitários de validação pura (`operations-validation.test.ts`):** os fluxos básicos de validação de janelas vazias, datas/rodadas invertidas na mesma competição, piso mínimo fixo zerado, incremento zerado, limites por janela zerados e tipos de treino vazios possuem testes determinísticos com `node:test`.
- **Integração visual limpa entre Seção 7 (Leilões) e Seção 5 (Piso mínimo):** `AuctionsDefaultsSection` destaca o piso anti-trapaça vigente da Seção 5 com atalho de rolagem direta (`scrollToOperationSection("step4-min-transfer-price")`) e foco acessível.
- **Alinhamento estrutural com ADR 0003 e ADR 0006 na camada de dados já preparada:** `Player.growthType` já é persistido no banco (`schema.prisma:666`), `ClubPlayer` já possui `isOnLoan` + FK `loanFromClubId` (`schema.prisma:698-699`), `FinancePolicyService` já aplica `loanSalaryPayer` (`finance-policy.service.ts:844-849`), e a interface de `LoansClauseSection` já removeu os controles visuais de multa rescisória.

---

## 3. Achados Numerados (`A10-01`–`A10-15`)

### CRÍTICA

#### `A10-01` — Brecha de `windowAppliesToDirectProposals` (e `windowAppliesToAuctions`) em `fixed_windows` viola `MKT-TRF-02`, ADR 0006 e Premissa #7
- **Severidade:** `CRÍTICA`
- **Camada:** `UI + Domínio (Contrato)`
- **Regra(s):** `MKT-TRF-02`, ADR 0006 §2, Premissa #7
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/market/_components/transfer-windows-section.tsx:480-520`
  - `apps/web/app/app/federations/new/market/_components/operations-types.ts:121-122, 373-374`
  - `apps/web/app/app/federations/new/market/_components/operations-validation.ts:441-458`
  - `apps/web/app/app/federations/new/market/_components/use-operations-wizard.ts:174-175, 514-524`
- **Comportamento atual:**
  - Quando `windowRegime === "fixed_windows"`, a Seção 6 exibe o sub-bloco **"A Janela Vale Para"** com dois toggles independentes: `windowAppliesToDirectProposals` ("Propostas entre Clubes") e `windowAppliesToAuctions` ("Leilões").
  - O validador (`operations-validation.ts:441-458`) exige apenas que **um** dos dois esteja ligado — permitindo que o organizador desligue `windowAppliesToDirectProposals` mantendo apenas leilões nas janelas, o que deixa **propostas diretas, trocas e empréstimos liberados fora de janela aberta** mesmo com regime `fixed_windows` (e o inverso deixa leilões livres fora de janela).
- **Comportamento esperado:**
  - Eliminar a brecha de negociações diretas fora de janela (`MKT-TRF-02` / Premissa #7): em `fixed_windows`, **todas as negociações** (propostas diretas, contrapropostas, trocas, empréstimos e leilões — a confirmar na Dúvida #2a se leilões também ficam sempre travados junto) obedecem obrigatoriamente às janelas abertas (ou à `Janela de Emergência` aberta pelo admin).

---

#### `A10-02` — `operations.rawConfig` sem validação no backend (`DeployOperationsDto` / `DeployFederationUseCase`), `transferWindows[]` gravados com IDs temporários de competição, datas sem UTC (`PLT-TIM-01`) e `deriveMarketWindowStatus` quebrado
- **Severidade:** `CRÍTICA`
- **Camada:** `API + Domínio + Banco`
- **Regra(s):** `fonte-unica-de-regras`, `PLT-TIM-01`, `MKT-TRF-02`, `TRN-EVO-01`, `FIN-VAL-01`
- **Arquivos e linhas:**
  - `apps/api/src/modules/federation/infrastructure/http/dtos/deploy-federation-request.dto.ts:478-481`
  - `apps/api/src/modules/federation/application/use-cases/deploy-federation/deploy-federation.use-case.ts:778-821`
  - `apps/web/lib/federations.api.ts:438-440`
  - `apps/api/src/modules/federation/application/use-cases/list-user-federations/list-user-federations.use-case.ts:104-114`
  - `apps/web/app/app/federations/new/market/_components/transfer-windows-section.tsx:161-174`
  - `apps/web/app/app/federations/new/market/_components/operations-validation.ts:517-573`
- **Comportamento atual:**
  1. **Bypass total no backend:** `DeployOperationsDto` valida apenas `@IsObject() rawConfig!: JsonObject`, e `DeployFederationUseCase:801` persiste o JSON sem nenhuma validação de `04D`/`04E` — aceitando `trainingEnabled: true` sem nenhuma categoria treinável, `trainingClubSlotLimit: 999` ou `-1`, `windowRegime: "fixed_windows"` com `transferWindows: []`, datas invertidas, `minTransferPriceMode: "ovr_reference_pct"` com tabela OVR desligada, `auctionMinIncrementFixedAmount: 0`, `loanMaxDurationRounds: 0` e até `releaseClauseEnabled: true`.
  2. **IDs temporários nunca traduzidos para UUID/série:** `createSeasonUseCase.execute(...)` grava `operationsConfig: request.operations.rawConfig` na linha `801`, **antes** de `provisionSeasonCompetitionsUseCase.execute(...)` rodar na linha `814`. Assim, todos os `transferWindows[i].openCompetitionId` e `closeCompetitionId` ficam persistidos no PostgreSQL com IDs efêmeros do cliente (`"league-serie-a"`, `"cup-nacional"`), quebrando qualquer resolução real de janela por rodada na Fase 6.
  3. **Datas locais sem UTC (`PLT-TIM-01`):** `TransferWindowsSection:161-174` usa `<Input type="datetime-local">` gravando strings naive (`"2026-12-20T12:00"`, sem offset nem `Z`), e `operations-validation.ts:520, 535, 565-566` valida via `Date.parse(...)` no fuso local do navegador, sem considerar `Federation.timezone` e sem checar datas no passado.
  4. **Status de mercado incorreto em runtime (`ListUserFederationsUseCase:104-114`):** `deriveMarketWindowStatus` retorna `'closed'` apenas quando `windowRegime === 'closed'`, devolvendo **`'open'` permanentemente para `fixed_windows`** mesmo sem nenhuma janela ativa no momento.
- **Comportamento esperado:**
  - Criar schema/DTO estrito + validador de domínio para `operationsConfig` (incluindo `04D` e `04E`) no `DeployFederationUseCase`, normalizando campos inativos e removendo `releaseClause*`.
  - Inverter/atualizar o fluxo do Deploy para traduzir `openCompetitionId` / `closeCompetitionId` das janelas para os UUIDs reais das competições/séries provisionadas (e, na Fase 6, provisionar os registros na tabela `transfer_windows`).
  - Converter datas de `transferWindows` no `Federation.timezone` para **UTC ISO-8601 (`Z`)** na borda (`PLT-TIM-01`) e derivar `marketStatus` a partir das janelas efetivamente abertas no `Clock` do servidor.

---

#### `A10-03` — Conflito direto com `FIN-VAL-01` (Premissa #16): `minTransferPriceMode: "ovr_reference_pct"` continua selecionável e emite apenas `warning` quando a Tabela OVR está desligada no Passo 03
- **Severidade:** `CRÍTICA`
- **Camada:** `UI + Domínio`
- **Regra(s):** `FIN-VAL-01`, Premissa #16 (`A08`)
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/market/_components/proposals-listing-section.tsx:96-102, 297-315, 360-423`
  - `apps/web/app/app/federations/new/market/_components/operations-validation.ts:144-147, 872-887`
- **Comportamento atual:**
  - A tabela de Valor de Referência por OVR nasce **`false`** (mercado livre) no Passo 03 (`A08` / `FIN-VAL-01`).
  - Ainda assim, `ProposalsListingSection` mantém o card **`"% do valor de referência (OVR)"`** totalmente clicável/selecionável quando `finances.ovrReferenceValueEnabled === false`, e `validateOperationsConfig:872-887` gera apenas **`severity: "warning"`** (`min-price-missing-ovr-table`).
  - Consequentemente, o organizador consegue salvar o Passo 04 e **fazer deploy de uma federação** com `minTransferPriceMode: "ovr_reference_pct"` sem nenhuma tabela de referência OVR ativa — exatamente o que a `A08` (`FIN-VAL-01`) proibiu (*"Quando desativada, zero valores hardcoded existem no backend... controles dependentes de `% OVR` ficam ocultos/desabilitados"*).
  - Além disso, o botão `"Abrir no Passo 03"` (`proposals-listing-section.tsx:413`) navega via `<Link>` sem auto-save, descartando silenciosamente todas as edições não salvas no Passo 04.
- **Comportamento esperado:**
  - Quando `finances.ovrReferenceValueEnabled === false`, **desabilitar/bloquear a seleção** do card `"% do valor de referência (OVR)"` (com indicação clara + atalho ao Passo 03 após auto-save).
  - Caso um rascunho pré-existente já contenha `minTransferPriceMode === "ovr_reference_pct"` e o usuário tenha desativado a tabela ao voltar ao Passo 03, classificar `min-price-missing-ovr-table` como **`error` bloqueante** (no Passo 04, Passo 06 e Deploy) com quick-fix para trocar para `"Sem piso mínimo"` ou `"Valor fixo"`.

---

#### `A10-04` — Falta de enforcement de `loansEnabled`, `windowRegime` e `isOnLoan` na vitrine real de `/squad` (`UpdatePlayerTransferListingUseCase` + UI)
- **Severidade:** `CRÍTICA`
- **Camada:** `API + Domínio + UI`
- **Regra(s):** `MKT-TRF-02`, `SQD-AUT-01`, `SQD-ELE-03`
- **Arquivos e linhas:**
  - `apps/api/src/modules/squad/application/use-cases/update-player-transfer-listing/update-player-transfer-listing.use-case.ts:70-115`
  - `apps/web/app/app/federations/[federationId]/squad/_components/squad-player-sheet.tsx:460-483`
  - `apps/web/app/app/federations/[federationId]/squad/_components/squad-contracts-view.tsx:383-401`
  - `apps/web/app/app/federations/[federationId]/squad/_components/use-federation-squad.ts:880-915`
- **Comportamento atual:**
  1. `UpdatePlayerTransferListingUseCase` **nunca lê `activeSeason.operationsConfig`**: permite marcar qualquer jogador como `for_loan` mesmo quando `loansEnabled === false` e permite marcar `for_sale`/`for_loan` mesmo quando `windowRegime === "closed"` sem janela de emergência.
  2. Tanto `squad-player-sheet.tsx:480` quanto `squad-contracts-view.tsx:398` renderizam incondicionalmente `<SelectItem value="for_loan">Empréstimo</SelectItem>` e `<SelectItem value="for_sale">Lista de Venda</SelectItem>`.
  3. O caso de uso também **não verifica se o atleta já está no elenco por empréstimo (`isOnLoan === true`)**, permitindo que o clube tomador coloque o jogador de terceiros na própria vitrine de venda ou sub-empréstimo.
- **Comportamento esperado:**
  - No domínio/use case (`UpdatePlayerTransferListingUseCase`) e na UI de `/squad`:
    - Rejeitar `transferListing = 'for_loan'` (e ocultar a opção na UI) quando `loansEnabled === false` (erro tipado `LOANS_DISABLED`);
    - Bloquear `for_sale` e `for_loan` (ocultando/travando vitrine) quando `windowRegime === 'closed' && !emergencyWindowEnabled` (`MARKET_CLOSED`);
    - Rejeitar listar para venda ou empréstimo qualquer atleta com `isOnLoan === true` (`LOANED_PLAYER_CANNOT_BE_LISTED`).

---

### ALTA

#### `A10-05` — Seção 4 (Treinos) incompleta frente à Premissa #8, ADR 0003 e catálogo `TRN-*`: faltam `trainingAllowPositions`, Envelhecimento/Aposentadoria (`TRN-AGE-01`), `maxAttributeCap` (`TRN-EVO-01`) e política de aceleração com custo
- **Severidade:** `ALTA`
- **Camada:** `UI + Domínio (Contrato)`
- **Regra(s):** `TRN-EVO-01`, `TRN-POS-01`, `TRN-POS-02`, `TRN-AGE-01`, `FIN-CAP-01`, ADR 0003 §5, Premissa #8
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/market/_components/training-section.tsx:76-205`
  - `apps/web/app/app/federations/new/market/_components/operations-types.ts:99-105, 344-350`
  - `apps/web/app/app/federations/new/market/_components/operations-validation.ts:384-401`
  - `apps/web/app/app/federations/[federationId]/training/_components/training-engine.ts:139-148`
  - `packages/database/prisma/schema.prisma:666`
- **Comportamento atual:**
  1. **Sem `trainingAllowPositions` (`TRN-EVO-01`, `TRN-POS-01`, `TRN-POS-02`):** o bloco `"Pode Treinar"` (`training-section.tsx:161-196`) oferece apenas 2 toggles (`trainingAllowStats` e `trainingAllowSpecialSkills`), omitindo completamente o treino de novas posições jogáveis (que já está documentado no ADR 0003, no catálogo e na Premissa #8, com distância posicional e bloqueio `GK ↔ linha`).
  2. **Sem Envelhecimento & Aposentadoria (`TRN-AGE-01`):** não existe nenhum controle no Wizard para escolher entre **desenvolvimento/envelhecimento estilo PES** (usando a curva `growthType` já salva em `players.growthType`, habilitando declínio etário e aposentadoria com retorno do atleta à pool do admin) vs. **idade congelada/estática**.
  3. **Sem `maxAttributeCap` (`TRN-EVO-01`):** `TRN-EVO-01` e `FederationTrainingPolicy` (`training-engine.ts:146`) referenciam `maxAttributeCap`, mas o Wizard não o expõe nem define se é configurável ou fixo em `99`.
  4. **Sem política/custo de aceleração (Premissa #8 & `FIN-CAP-01`):** a Premissa #8 determina que aceleração de treino deve ter custo, e `FIN-CAP-01` cita aceleração de treino como gasto voluntário no ledger, mas a Seção 4 não possui nenhuma configuração para habilitar/precificar aceleração.
- **Comportamento esperado:**
  - Evoluir a Seção 4 (*"4. Treinos & Evolução"*) e `OperationsConfig` para incluir `trainingAllowPositions` (exigindo ao menos 1 de 3 categorias treináveis quando `trainingEnabled = true`, explicando `TRN-POS-01`/`TRN-POS-02`), controle explícito de Envelhecimento/Aposentadoria (`TRN-AGE-01` + menção à curva `growthType` do `.opt`), e — conforme validação na Seção 5 abaixo — `maxAttributeCap` e política de aceleração com custo.

---

#### `A10-06` — `trainingClubSlotLimit` permite `1..32` e `"Sem limite"` (violando Premissa #8) + bug de schema em `training-store.ts` e armadilha `"PES 6 Vanilla"` que desliga treinos por padrão
- **Severidade:** `ALTA`
- **Camada:** `UI + Domínio`
- **Regra(s):** Premissa #8, `TRN-EVO-01`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/market/_components/training-section.tsx:81-98, 250-324`
  - `apps/web/app/app/federations/new/market/_components/operations-validation.ts:403-420`
  - `apps/web/app/app/federations/new/market/_components/use-operations-wizard.ts:154`
  - `apps/web/app/app/federations/[federationId]/training/_components/training-store.ts:141-149, 218-246`
  - `apps/web/app/app/federations/[federationId]/training/_components/training-engine.ts:287, 1141-1195`
  - `apps/web/app/app/federations/new/review/_components/review-types.ts:288`
- **Comportamento atual:**
  1. **Teto incompatível com as estações físicas do CT:** o Wizard aceita `trainingClubSlotLimit = null` (*"Sem limite fixo de jogadores treinando ao mesmo tempo"*) ou qualquer inteiro em **`1..32`**, enquanto a Premissa #8 proíbe múltiplos jogadores na mesma estação do CT e `training-engine.ts:287, 1190-1195` limita silenciosamente tudo a `MAX_PITCH_STATIONS = 6`.
  2. **Bug de leitura no acoplamento Passo 04D → `/training` (`training-store.ts:141-149, 218-246`):** o Passo 04 grava `{ loansEnabled, config: { trainingEnabled, ... } }` em `sessionStorage`, mas `wizardStep4TrainingSchema` em `training-store.ts` valida os campos na **raiz** do objeto. Como todos os campos são `.optional()`, o parse devolve `{}` e **ignora 100% da configuração de Treinos do Wizard**.
  3. **Armadilha `"PES 6 Vanilla"` (`training-engine.ts:1141-1157` + `review-types.ts:288`):** `createInitialReviewIdentity` define `patchLabel: "PES 6 Vanilla"` por padrão, e `buildFederationTrainingPolicy` desliga treinos (`trainingEnabled: false`) sempre que `patchLabel.toLowerCase().includes("vanilla")`. Somado ao bug #2, toda federação criada com patch padrão nasce com o CT bloqueado mesmo com `trainingEnabled: true` no Passo 04D.
- **Comportamento esperado:**
  - Limitar `trainingClubSlotLimit` no Wizard, validação e backend estritamente ao número físico de estações do CT (`1..MAX_PITCH_STATIONS`, sem `"Sem limite"` nem `32`), usando `NumberStepper` com default igual ao total de estações e copy transparente (*"1 atleta por estação do campo"*).
  - Corrigir a integração com `/training` (lendo `Season.operationsConfig` da API real / `.config` no fallback) e remover a heurística destrutiva baseada na string `"vanilla"` em `patchLabel`.

---

#### `A10-07` — Janelas Fixas (`TransferWindowsSection` + `operations-validation.ts`) sem detecção de sobreposição, liberando Copas `knockout` sem rodadas (`roundsCount: null`), sem checar datas vs calendário do Passo 02, sem painel operacional de janelas manuais e com default quebrado em ligas curtas
- **Severidade:** `ALTA`
- **Camada:** `UI + Domínio`
- **Regra(s):** `MKT-TRF-02`, `CMP-CAL-02`, `PLT-TIM-01`, Premissa #9
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/market/_components/transfer-windows-section.tsx:177-218, 360-476`
  - `apps/web/app/app/federations/new/market/_components/operations-validation.ts:495-591, 944-994`
  - `apps/web/app/app/federations/new/market/_components/operations-types.ts:282-302, 366-372`
  - `apps/web/app/app/federations/new/market/_components/use-operations-wizard.ts:238, 272-292, 505-512, 681, 832-844`
  - `apps/web/app/app/federations/new/review/_components/review-types.ts:413`
- **Comportamento atual:**
  1. **Sobreposição entre janelas nunca validada:** duas ou mais janelas podem ter intervalos de datas ou rodadas sobrepostos/duplicados (ex.: Janela 1 `rod. 10..15` e Janela 2 `rod. 12..18`) sem nenhum erro nem aviso.
  2. **Copas `knockout` liberadas em `competition_round` + `roundsCount: null`:** `use-operations-wizard.ts:238, 681` e `review-types.ts:413` gravam `roundsCount: null` para **todas as copas**. O seletor em `TransferWindowsSection:189-195` lista até copas `knockout` direto (ex.: Supercopa de 2 times / jogo único), permitindo configurar `"Rodada 62 da Supercopa"` sem erro nem aviso porque `window-round-exceeds-league` (`operations-validation.ts:951-971`) pula qualquer competição com `roundsCount === null`.
  3. **Rodada acima do total da liga é apenas `warning` (não erro):** mesmo em ligas, configurar `openRound: 35, closeRound: 42` em uma liga de 18 rodadas gera apenas `warning`, permitindo deploy de uma janela que jamais abrirá/fechará.
  4. **Default `openRound: 10, closeRound: 15` nasce inválido em ligas curtas:** tanto `createInitialOperationsConfig:370-371` quanto o quick-fix `add_default_transfer_window` (`use-operations-wizard.ts:508-509`) usam `10..15` fixos — em uma liga de 2 a 8 times (2 a 14 rodadas), o Passo 04 já nasce com aviso/erro imediato.
  5. **Datas das janelas não cruzadas com o calendário do Passo 02:** `OperationCompetitionContext` não lê `startTrigger`/`startDateTime` do Passo 02, logo não detecta janela por data fechando antes da temporada começar ou com data no passado.
  6. **Semântica inclusiva/exclusiva de rodadas e local operacional de janelas manuais/emergência não documentados:** `win.closeRound < win.openRound` permite `openRound === closeRound` sem explicar na UI se a abertura ocorre no início da rodada X e o fechamento no encerramento da rodada Y; além disso, nenhuma tela/regra mapeia ainda onde o admin abre/fecha janelas `manual` e a `Janela de Emergência` (Premissa #9).
  7. **Reconciliação silenciosa de competição excluída:** `reconcileTransferWindows` (`use-operations-wizard.ts:272-292`) troca silenciosamente uma competição removida no Passo 02 por `competitions[0]?.id` (que pode ter total de rodadas totalmente diferente).
- **Comportamento esperado:**
  - Restringir `competition_round` a competições com fase por rodadas (Ligas e 1ª fase de `groups_knockout`/`league_knockout`, calculando `roundsCount` real de cada uma, alinhado a `CMP-CAL-02`), promover rodada fora de `1..roundsCount` para **erro bloqueante**, bloquear **sobreposição** entre janelas do mesmo tipo, ajustar o default de criação de janela proporcionalmente ao `roundsCount` da liga (ex.: metade da temporada, clamped em `1..roundsCount`), validar datas contra passado e contra `startDateTime` quando aplicável, e mapear o painel admin de `/market` (+ atalho no Dashboard + `audit_log`) como local operacional de janelas manuais/emergência.

---

#### `A10-08` — Contradições de negócio em Propostas, Leilões e Empréstimos: `loansEnabled: true` com `directProposalsEnabled: false`, sobrescrita livre de regras de leilão por membros, leilão cruzando fechamento de janela e padrões divergentes em `/market`
- **Severidade:** `ALTA`
- **Camada:** `UI + Domínio`
- **Regra(s):** `MKT-TRF-01`, `MKT-TRF-02`, `AUC-AUT-01`, `AUC-BID-02`, `AUC-SNP-01`, Premissa #7
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/market/_components/proposals-listing-section.tsx:150-264`
  - `apps/web/app/app/federations/new/market/_components/auctions-defaults-section.tsx:74-77, 136-153, 250-342`
  - `apps/web/app/app/federations/new/market/_components/loans-clause-section.tsx:60-125`
  - `apps/web/app/app/federations/new/market/_components/operations-validation.ts:601-817`
  - `apps/web/app/app/federations/[federationId]/market/_components/market-engine.ts:154-156, 798-815`
- **Comportamento atual:**
  1. **`loansEnabled: true` órfão quando `directProposalsEnabled: false`:** `LoansClauseSection:65` afirma que empréstimos ocorrem *"durante a janela de propostas"*, mas `validateOperationsConfig` permite desligar `directProposalsEnabled` mantendo `loansEnabled: true`. Como `directProposalApprovalMode`, `directProposalResponseHours` e `allowCounterProposals` desaparecem sob `directProposalsEnabled: false`, empréstimos ficam sem prazo de resposta nem modo de aprovação.
  2. **Risco anti-trapaça na sobrescrita de padrões de leilão por membros:** `AuctionsDefaultsSection:75-76, 151-152` promete que *"Cada leilão pode sobrescrever estes valores na abertura"* sem distinguir **admin** vs. **membro**. Sob `auctionOpenerRole: "members_without_approval"`, permitir que um técnico sobrescreva duração (ex.: 1h na madrugada), incremento (+50%) ou desligue anti-sniping cria vetor óbvio de colusão.
  3. **Leilão aberto perto do fechamento de uma `fixed_window` sem regra definida:** não há especificação sobre se um leilão aberto antes do fim da janela termina normalmente (inclusive sob prorrogações de anti-sniping) ou se é bloqueado/cortado em `window.closesAt`.
  4. **Protótipo `/market` desconectado e com defaults divergentes:** `market-engine.ts:808-812` hardcoda `minIncrementFixed: 250_000` (vs. Wizard `500_000`), `antiSnipingWindowSec: 120` = 2 min e `antiSnipingExtensionSec: 120` = 2 min (vs. Wizard `5 min` / `5 min`), além de `MARKET_MIN_OVERALL = 60` (`market-engine.ts:154`, ferindo Premissa #10 `1..99`).
- **Comportamento esperado:**
  - Fechar a dependência `loansEnabled ↔ directProposalsEnabled`, restringir sobrescrita de parâmetros de leilão exclusivamente a `owner`/`admin` (membros herdam os padrões da federação escolhendo apenas o lance inicial `>= piso mínimo`), explicitar que a Seção 7 rege exclusivamente leilões do mercado da temporada (não o Leilão de Abertura do Passo 05), definir o comportamento no encerramento de janela e sincronizar `/market` com `Season.operationsConfig` (escala OVR `1..99`).

---

#### `A10-09` — Terminologia `"moderador"` e governança indefinida de `commissioner` em Propostas e Leilões (`MKT-AUT-01` ausente + risco de auto-aprovação)
- **Severidade:** `ALTA`
- **Camada:** `UI + Domínio`
- **Regra(s):** `PLT-TEN-01`, `FIN-AUT-01`, `SQD-AUT-01`, `MAT-AUT-01`, Premissa #17 (`A09`)
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/market/_components/proposals-listing-section.tsx:52-76, 198-206`
  - `apps/web/app/app/federations/new/market/_components/operations-types.ts:40-41, 249-252`
  - `apps/web/app/app/federations/new/market/_components/auctions-defaults-section.tsx:252`
  - `apps/web/app/app/federations/new/market/_components/transfer-windows-section.tsx:669`
- **Comportamento atual:**
  - `ProposalsListingSection` e `operations-types.ts` continuam usando o termo inexistente **`"moderador"`** (`admin_or_moderator_after_accept`, `"Admin ou moderador aprova depois do aceite"`, `"admin ou moderador aprova antes de abrir"`, `"aguarda aprovação do admin ou moderador"`), em choque com a decisão já fechada na `A09` (`MAT-AUT-01`) de padronizar para **`"comissário"`** (`owner | admin | commissioner | member`).
  - Mais importante: ao contrário de Financeiro (`FIN-AUT-01`), Elenco (`SQD-AUT-01`), Draft (`DRF-AUT-01`) e Partidas (`MAT-AUT-01`), não existe regra formal `MKT-AUT-01` definindo se `commissioner` pode aprovar listagens de leilão / propostas diretas de terceiros (e proibindo auto-aprovação quando o clube do próprio comissário participa do negócio) ou se toda aprovação/operação administrativa de mercado é exclusiva de `owner`/`admin`.
- **Comportamento esperado:**
  - Remover 100% das referências a `"moderador"`, formalizar a regra **`MKT-AUT-01`** no catálogo e na UI (alinhada à decisão da Dúvida #3a) e explicitar que `auctionOpenerRole: "admin_only"`, `auctionHiddenReserveEnabled` e `emergencyWindowEnabled` são exclusivos de `owner`/`admin`.

---

#### `A10-10` — Sincronização frágil `loansEnabled` (Passo 03 ↔ Passo 04), perda de edições ao voltar ao Passo 03, `loanMaxDurationRounds` cego para `minLeagueRounds` e lacunas em `loanOriginCanRecall`
- **Severidade:** `ALTA`
- **Camada:** `UI + Domínio`
- **Regra(s):** `FIN-SAL-01`, `SQD-ELE-01`, `SQD-ELE-03`, `TRN-TRF-01`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/finances/_components/use-finances-wizard.ts:1049-1057, 1127-1147`
  - `apps/web/app/app/federations/new/finances/_components/finances-context-bar.tsx:65-85`
  - `apps/web/app/app/federations/new/finances/_components/salaries-section.tsx:507-537`
  - `apps/web/app/app/federations/new/market/_components/use-operations-wizard.ts:785-818`
  - `apps/web/app/app/federations/new/market/_components/proposals-listing-section.tsx:413`
  - `apps/web/app/app/federations/new/market/_components/loans-clause-section.tsx:31-35, 86-125`
  - `apps/web/app/app/federations/new/market/_components/operations-validation.ts:925-942`
- **Comportamento atual:**
  1. **Escrita parcial assimétrica entre Passo 03 e Passo 04:** no Passo 03, `setLoansEnabled` (`use-finances-wizard.ts:1127-1147`) grava apenas a chave raiz `{ loansEnabled }` em `step4Market`, deixando `existingRecord.config.loansEnabled` desatualizado. No Passo 04, `updateConfig` (`use-operations-wizard.ts:785-818`) persiste em tempo real **somente** `loansEnabled`, enquanto todas as outras edições do Passo 04 se perdem se o usuário clicar em `"Voltar ao Passo 03"` ou `"Abrir no Passo 03"` (`proposals-listing-section.tsx:413`) sem salvar antes.
  2. **Passo 03 ignora mercado `closed`:** se o organizador fecha o mercado no Passo 04 (`windowRegime: "closed"`, `emergencyWindowEnabled: false`) deixando `loansEnabled: true`, o Passo 03 continua exibindo `"Empréstimos ativos em Operação & Mercado"` e o bloco `"Empréstimo: Quem Paga o Salário"`.
  3. **`loanMaxDurationRounds` validado apenas contra `maxLeagueRounds`:** em pirâmide com divisões de tamanhos diferentes (ex.: Série A 38 rodadas, Série B 10 rodadas), um limite de 20 rodadas não avisa sobre a Série B (falta checar também `minLeagueRounds`, e explicitar que a contagem segue as rodadas da liga do clube que recebeu o atleta, encerrando antes caso a temporada vire — `SQD-ELE-03`).
  4. **Regras operacionais de `loanOriginCanRecall` não definidas:** não está especificado se o cancelamento antecipado pelo clube de origem exige janela aberta ou pode ocorrer a qualquer momento, nem que deve validar limite de 32 atletas no elenco de origem (`SQD-ELE-01`), cancelar treino ativo (`TRN-TRF-01`) e não consumir o limite de entradas/saídas da janela.
- **Comportamento esperado:**
  - Introduzir auto-save debounced completo no `useOperationsWizard` (consistente com `A04`–`A09`), unificar a leitura/escrita de `loansEnabled` + estado efetivo de mercado fechado entre Passos 03 e 04, validar `loanMaxDurationRounds` também contra `minLeagueRounds` e formalizar as invariantes de `loanOriginCanRecall`.

---

### MÉDIA

#### `A10-11` — Resíduos fantasmas de `releaseClause` (`releaseClauseEnabled`/`releaseClauseMandatory`, `loans-clause-section.tsx`, `ClubPlayer.releaseClause`) espalhados por Passo 04, Revisão/Manifesto, Banco e `/squad`
- **Severidade:** `MÉDIA`
- **Camada:** `UI + Domínio + Banco`
- **Regra(s):** `MKT-TRF-02`, ADR 0006 §2, Premissa #7
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/market/_components/loans-clause-section.tsx` (nome do arquivo, componente `LoansClauseSection` e `id="step4-loans-clause"`)
  - `apps/web/app/app/federations/new/market/_components/operations-types.ts:138-143, 177, 391-392`
  - `apps/web/app/app/federations/new/market/_components/use-operations-wizard.ts:194-199, 743-744`
  - `apps/web/app/app/federations/new/review/_components/review-types.ts:208, 642`
  - `apps/web/app/app/federations/new/review/_components/use-review-wizard.ts:467-468, 1123-1124`
  - `packages/database/prisma/schema.prisma:701`, `apps/api/src/modules/club/domain/entities/club-player.entity.ts:45`, `apps/api/src/modules/squad/application/dtos/squad-serialization.dto.ts:60, 205`, `apps/web/types/squad.ts:167`, `apps/web/app/app/federations/[federationId]/squad/_components/squad-engine.ts:637, 973`
- **Comportamento atual:**
  - Embora a multa rescisória tenha sido oficialmente removida do escopo atual (ADR 0006 §2 / Premissa #7), os campos `releaseClauseEnabled` e `releaseClauseMandatory` continuam presentes em `OperationsConfig`, nos schemas Zod, no **Manifesto de Deploy e seu `fingerprint`** (`review-types.ts:208, 642`), no nome do componente/arquivo/âncora (`loans-clause-section.tsx` / `step4-loans-clause`) e na serialização/entidade de `/squad` (`ClubPlayer.releaseClause`).
- **Comportamento esperado:**
  - Remover `releaseClauseEnabled` e `releaseClauseMandatory` de `OperationsConfig`, dos schemas do Wizard e do `FederationDeployManifestPayload`, renomear `loans-clause-section.tsx` → `loans-section.tsx` (`LoansSection` / `#step4-loans`), e remover a exposição de `releaseClause` no DTO/UI de `/squad` (avaliando na `A16`/plano de conserto se a coluna nullable `club_players.releaseClause` permanece inativa no banco ou é removida por migração).

---

#### `A10-12` — Passo 06 (`buildDeployManifest` e `ReviewDossierAccordion`) omite quase toda a configuração de `04D` e `04E` e exibe mercado ativo quando `windowRegime === "closed"`
- **Severidade:** `MÉDIA`
- **Camada:** `UI + Domínio`
- **Regra(s):** `PLT-AUD-01`, `MKT-TRF-02`, `TRN-EVO-01`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/review/_components/review-types.ts:200-217, 634-643`
  - `apps/web/app/app/federations/new/review/_components/review-dossier-accordion.tsx:557-613`
- **Comportamento atual:**
  - `FederationDeployManifestPayload.operations` inclui apenas 9 campos (sendo 1 obsoleto, `releaseClauseEnabled`). Para Treinos (`04D`), registra apenas `trainingEnabled` (alterar ritmo, categorias, multiplicador, vagas ou envelhecimento **não altera o `manifestFingerprint`**); para Mercado (`04E`), registra apenas `windowRegime`, `transferWindowsCount` (só a contagem, sem as janelas nem limites nem emergência) e `loansEnabled`, omitindo 100% de Propostas, Piso Mínimo, Leilões e detalhes de Empréstimos.
  - No `ReviewDossierAccordion:557-613`, quando `windowRegime === "closed"` sem emergência, o Dossiê continua exibindo `"Abertura de Leilão: Membros (com aprovação)"`, `"Anti-sniping: +5m"` e `"Empréstimos: Permitidos"`, contradizendo o `OperationsSummarySidebar`, que exibe `"Bloqueado"`.
- **Comportamento esperado:**
  - Incluir o resumo estruturado completo de `04D` (Treinos/Evolução) e `04E` (Propostas, Piso, Janelas, Limites, Emergência, Padrões de Leilão e Empréstimos) no `FederationDeployManifestPayload` (protegendo a integridade do `fingerprint`) e refletir corretamente o estado `"Bloqueado"` no Dossiê quando o mercado estiver fechado.

---

#### `A10-13` — Campos de modos inativos permanecem sujos ao alternar opções, schema Zod de `step4` duplicado sem limites numéricos e ausência de testes de reducer/borda para `04D`/`04E`
- **Severidade:** `MÉDIA`
- **Camada:** `UI + Testes`
- **Regra(s):** `fonte-unica-de-regras`, `testing-mandatory`, `padroes-de-teste`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/market/_components/use-operations-wizard.ts:99-202, 345-380`
  - `apps/web/app/app/federations/new/review/_components/use-review-wizard.ts:380-471`
  - `apps/web/app/app/federations/new/market/_components/operations-validation.test.ts:1-465`
- **Comportamento atual:**
  1. **Resíduos de estado ao trocar modos:** mudar `windowRegime` de `"fixed_windows"` para `"always_open"` ou `"closed"` mantém `transferWindows[]`, `windowTransferLimitsEnabled` e limites antigos sujos no objeto enviado ao deploy; o mesmo ocorre ao trocar `minTransferPriceMode`, `auctionMinIncrementMode` ou desativar `trainingEnabled`/`directProposalsEnabled`/`loansEnabled`.
  2. **Duplicação de schema Zod (~90 linhas):** `persistedOperationsSchema` (`use-operations-wizard.ts:99-202`) e `step4StorageSchema` (`use-review-wizard.ts:380-471`) são cópias paralelas e omitem validações `.min()/.max()` para a maioria dos inteiros (`directProposalResponseHours`, `minTransferPriceOvrPct`, `auctionDefaultDurationHours`, `auctionMinIncrementPct`, `auctionAntiSniping*`, `loanMaxDurationRounds`).
  3. **Cobertura de testes incompleta:** `operations-validation.test.ts` testa apenas a função pura de validação atual — não há testes para `operationsWizardReducer`, `reconcileTransferWindows`, `reconcileOperationsConfig`, sobreposição de janelas, `loansEnabled && !directProposalsEnabled`, `ovr_reference_pct` bloqueante nem testes backend de validação de `operationsConfig` e `UpdatePlayerTransferListingUseCase` com `loansEnabled: false`.
- **Comportamento esperado:**
  - Extrair um schema Zod único compartilhado para `step4Market`, normalizar campos inativos no contrato efetivo enviado ao deploy e adicionar cobertura completa de testes unitários (frontend + backend) cobrindo todos os casos de borda e IDs de regra (`TRN-*`, `MKT-*`, `AUC-*`).

---

#### `A10-14` — Semântica ambígua de `trainingProgressBy: "closed_round"` em multi-divisões/copas, input de `trainingClubSlotLimit` fora do padrão `NumberStepper` e resumo incompleto na Sidebar
- **Severidade:** `MÉDIA`
- **Camada:** `UI + Domínio`
- **Regra(s):** `TRN-EVO-01`, `FIN-SAL-01`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/market/_components/training-section.tsx:50-56, 86-98, 250-324`
  - `apps/web/app/app/federations/new/market/_components/operations-summary-sidebar.tsx:101-103`
- **Comportamento atual:**
  1. `TrainingSection:54-56` descreve `"Rodada fechada"` como *"avança a cada rodada oficial encerrada na federação"*, sem esclarecer o comportamento quando existem múltiplas divisões com calendários diferentes ou copas (cada clube deve avançar pela **rodada fechada da própria liga/divisão**, assim como a folha salarial em `FIN-SAL-01`, ou por qualquer jogo oficial?).
  2. `trainingClubSlotLimit` (`training-section.tsx:86-98, 250-324`) usa `<Input type="text">` manual que reescreve silenciosamente `"0"` para `"1"` e `"40"` para `"32"`, divergindo do `NumberStepper` acessível usado no resto da tela.
  3. `OperationsSummarySidebar:101-103` resume Treinos apenas como ritmo + multiplicador + vagas, sem indicar quais categorias treináveis (Stats / Estrelas / Posições) nem se Envelhecimento/Aposentadoria está ativo.
- **Comportamento esperado:**
  - Substituir o input manual de `trainingClubSlotLimit` por `NumberStepper` (`1..MAX_PITCH_STATIONS`), explicitar na copy a cadência por rodada da divisão do clube e enriquecer o resumo da Sidebar com categorias ativas + envelhecimento.

---

### BAIXA

#### `A10-15` — Comentários com numeração errada em `operations-types.ts` / `use-operations-wizard.ts`, destaque de erro impreciso em `WindowBoundaryControl` e copy incompleta de Trocas N×M e escopo de Leilões
- **Severidade:** `BAIXA`
- **Camada:** `UI`
- **Regra(s):** `MKT-TRF-01`, `estados-de-interface`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/market/_components/operations-types.ts:46, 62, 118, 128, 138, 365, 378`
  - `apps/web/app/app/federations/new/market/_components/use-operations-wizard.ts:171, 182, 194`
  - `apps/web/app/app/federations/new/market/_components/transfer-windows-section.tsx:419-424, 444-447`
  - `apps/web/app/app/federations/new/market/_components/proposals-listing-section.tsx:258-260`
  - `apps/web/app/app/federations/new/market/_components/auctions-defaults-section.tsx:74-77`
- **Comportamento atual:**
  1. Os comentários de seções em `operations-types.ts` e `use-operations-wizard.ts` numeram `// 5. Propostas`, `// 5. Janelas` (duplicado), `// 6. Leilões` e `// 7. Empréstimos e Cláusula` em vez de `5 / 6 / 7 / 8`.
  2. Em `TransferWindowsSection:419-447`, `invalid={hasError}` marca **ambos** os blocos de `Abertura` e `Fechamento` com borda vermelha mesmo quando o único erro da janela está no campo `Nome` (ou apenas no `Fechamento`).
  3. A copy de `"Troca com Jogadores"` (`proposals-listing-section.tsx:258-260`) não explicita suporte a trocas **N×M jogadores + dinheiro** (`MKT-TRF-01`), e a Seção 7 (`auctions-defaults-section.tsx:74-77`) não distingue visualmente os **leilões do mercado da temporada** (em horas/minutos) do **Leilão de Abertura do Draft** no Passo 05 (em segundos).
- **Comportamento esperado:**
  - Corrigir a numeração dos comentários, aplicar `invalid` granular por campo (nome / abertura / fechamento) em `TransferWindowsSection` e refinar a copy de Trocas N×M e do escopo da Seção 7.

---

## 4. Acoplamentos com Outras Seções

- **`A10 ↔ A02` (Dashboard & Minhas Federações):** `ListUserFederationsUseCase.deriveMarketWindowStatus` retorna `'open'` permanentemente sob `windowRegime === 'fixed_windows'` ignorando `transferWindows` (`A10-02`).
- **`A10 ↔ A03` (Option File & `Player`):** `players.growthType` (byte 86) já existe no banco e precisa alimentar o motor de evolução/envelhecimento (`TRN-AGE-01`, `A10-05`), além de adicionar `basePlayablePositions` para `TRN-POS-01` (ADR 0003 §5).
- **`A10 ↔ A06` & `A07` (Passo 02 — Competições & Calendário):** `OperationCompetitionContext` precisa receber `roundsCount` real das fases por rodadas de Copas (`groups_knockout` / `league_knockout`), bloquear `knockout` direto em `competition_round`, ler `startTrigger`/`startDateTime` e usar `Federation.timezone` + UTC (`PLT-TIM-01`, `A10-02`, `A10-07`).
- **`A10 ↔ A08` (Passo 03 — Finanças):** `minTransferPriceMode: "ovr_reference_pct"` precisa ficar bloqueado/desabilitado quando `ovrReferenceValueEnabled === false` (`FIN-VAL-01`, `A10-03`); sync `loansEnabled` ↔ `loanSalaryPayer` precisa considerar mercado `closed` e auto-save completo (`A10-10`); *aceleração de treino foi cortada do MVP (Decisão #1)*.
- **`A10 ↔ A09` (Passo 04A/04C):** compartilham `useOperationsWizard` (auto-save + schema Zod único), `DeployOperationsDto` (`A10-02`, `A10-13`) e a padronização `"moderador"` → `"comissário"` (`A10-09`).
- **`A10 ↔ A11` (Passo 05/06 — Draft, Revisão & `DeployFederationUseCase`):** `DeployFederationUseCase` precisa validar `operationsConfig` e traduzir `openCompetitionId`/`closeCompetitionId` das janelas para UUIDs reais das competições (`A10-02`); Passo 05 (`surplusPolicy`: simplificado na `A19` para `free_agents | admin_pool`) lê `windowRegime === "closed"`; Passo 06 precisa limpar `releaseClauseEnabled` do Manifesto e incluir todas as regras de `04D`/`04E` no `fingerprint` e no Dossiê (`A10-11`, `A10-12`).
- **`A10 ↔ A16` (Elenco & Vitrine `/squad`):** `UpdatePlayerTransferListingUseCase` e UI de `/squad` precisam respeitar `loansEnabled`, `windowRegime` e `isOnLoan` (`A10-04`), além de remover resíduos de `releaseClause` (`A10-11`).
- **`A10 ↔ A19` (Protótipos `/training` & `/market`):** corrigir o bug de schema em `training-store.ts` (lendo `.config`), remover a armadilha `"PES 6 Vanilla"`, alinhar `MAX_PITCH_STATIONS` + `trainingAllowPositions` + `TRN-AGE-01` (sem aceleração no MVP) em `/training` (`A10-05`, `A10-06`), e conectar `/market` a `Season.operationsConfig` (removendo defaults divergentes `250k`/`2min`/`OVR 60` e mapeando o painel admin de janelas manuais/emergência — `A10-07`, `A10-08`).

---

## 5. Dúvidas de Produto / Arquitetura Específicas da `A10`

> Nenhuma das perguntas abaixo repete as 17 premissas já fechadas na Seção 3 de `docs/ai/plano-micro-auditoria.md` nem as decisões já validadas em `A01`–`A09`.

1. **Treinos, Estações Físicas, `maxAttributeCap`, Envelhecimento (`TRN-AGE-01`) & Aceleração (`A10-05`, `A10-06`, `A10-14`):**
   - **(a) Independência entre Treinos do CT e Envelhecimento/Desenvolvimento por Idade (`TRN-AGE-01`):** confirmamos manter **2 toggles independentes** dentro da Seção 4 (*"4. Treinos & Evolução"*): (1) **Treinos no CT** (`trainingEnabled`) e (2) **Envelhecimento & Evolução por Idade** (`playerAgingEnabled` — usando a curva `growthType` do `.opt`, declínio etário e aposentadoria automática com retorno do atleta à pool do admin)? E para a reentrada de aposentados, basta retorná-los à **pool do admin** (para o admin listar em mercado/leilão quando quiser), sem criar opção de "Draft de Novatos" no Wizard agora?
   - **(b) Estações físicas do CT & `trainingAllowPositions` (`TRN-POS-01`):** ao ativar treino de novas posições jogáveis, prefere:
     - **(1) [Recomendado]** Usar as **6 estações físicas existentes** do campo (mapeando cada posição ao setor correspondente no campo; `GK` bloqueado por `TRN-POS-01`), fixando o limite de treinos simultâneos em **`1..6`** (padrão `6`, sem `"Sem limite"` nem `32`); ou
     - **(2)** Adicionar uma **7ª estação física** dedicada a *"Tática & Posições"* no campo (`1..7`, padrão `7`)?
   - **(c) `maxAttributeCap` (`TRN-EVO-01`) & Aceleração de Treino com Custo (Premissa #8):**
     - **`maxAttributeCap`:** prefere expor um controle configurável no Passo 04D (ex.: **`85..99`**, default **`99`**) ou manter fixo em **`99`** (sem campo extra no Wizard)?
     - **Aceleração de treino:** no Passo 04D, o organizador configura um toggle **"Permitir Aceleração de Treino"** + **custo por aceleração em moeda virtual da federação** (gasto voluntário no ledger do clube, conforme `FIN-CAP-01`), ou o custo de aceleração será exclusivamente de **monetização da plataforma** (fora da moeda da federação), ou moeda da federação agora com possibilidade de camada premium no futuro?
   - **(d) Cadência de `"Rodada fechada"` (`closed_round`):** confirmamos que avança o progresso do treino de cada clube a cada **rodada fechada da própria liga/divisão do clube** (mesma cadência da folha salarial `FIN-SAL-01`, sem duplicar por jogos de copa)?

2. **Janelas de Transferências (`MKT-TRF-02`, `A10-01`, `A10-07`):**
   - **(a) Remoção do bloco *"A Janela Vale Para"* (`windowAppliesToDirectProposals` e `windowAppliesToAuctions`):** já que `MKT-TRF-02` / Premissa #7 proíbem propostas diretas fora de janela em `fixed_windows`:
     - **(1) [Recomendado]** Remover ambos os toggles (`windowAppliesToDirectProposals` e `windowAppliesToAuctions`): em `fixed_windows`, **todas as operações de mercado** (propostas diretas, trocas, empréstimos **e** leilões) ocorrem estritamente dentro de janela aberta (ou janela de emergência); ou
     - **(2)** Remover apenas `windowAppliesToDirectProposals` e manter opção para **leilões do admin** (ex.: agentes livres) poderem abrir fora da janela?
   - **(b) `competition_round`, sobreposição, leilão cruzando fechamento & painel operacional:**
     - Confirmamos restringir `competition_round` apenas a competições com fase por rodadas (**Ligas e 1ª fase de `groups_knockout`/`league_knockout`**, bloqueando `knockout` direto), com semântica **inclusiva** (*abre no início da Rodada X e fecha no encerramento da Rodada Y*, erro bloqueante fora de `1..roundsCount`) e **bloqueando sobreposição** entre janelas fixas do mesmo tipo?
     - Quando um **leilão** é aberto com a janela aberta, mas seu `endsAt` (ou prorrogação por anti-sniping) passa do `closesAt` da janela:
       - **(1) [Recomendado]** Fechar a janela bloqueia **novas listagens/propostas**, mas leilões já abertos **concluem normalmente** até o fim (incluindo anti-sniping); ou
       - **(2)** Bloquear abertura de leilão cujo `endsAt` inicial ultrapasse `window.closesAt` (permitindo apenas que o anti-sniping ultrapasse)?
     - Confirmamos centralizar a abertura/fechamento de janelas `manual` e da **`Janela de Emergência`** (com motivo obrigatório em `audit_log`) no **painel administrativo de `/market`** (exclusivo de `owner`/`admin`, com atalho no Dashboard)?

3. **Permissões no Mercado (`MKT-AUT-01`), Sobrescrita de Leilões, Piso Mínimo & Escrow (`A10-03`, `A10-08`, `A10-09`):**
   - **(a) Papel do `commissioner` na aprovação de listagens de leilão e propostas diretas (`MKT-AUT-01`):** substituindo `"moderador"` por **`"comissário"`**:
     - **(1) [Recomendado]** Aprovação de listagens (`members_with_approval`) e propostas diretas (`after_accept`) é **exclusiva de `owner` e `admin`** (alinhado a `FIN-AUT-01`, `SQD-AUT-01` e `MAT-AUT-01`); ou
     - **(2)** Permitir que `commissioner` também aprove negócios de **clubes terceiros** (bloqueando estritamente auto-aprovação quando o próprio clube do comissário estiver envolvido)?
   - **(b) Sobrescrita dos padrões de leilão (Seção 7 — duração, incremento, anti-sniping):** confirmamos que **apenas `owner` e `admin`** podem sobrescrever duração/incremento/anti-sniping ao abrir um leilão (enquanto membros, quando autorizados a listar, herdam os padrões da federação e definem apenas o lance inicial `>= piso mínimo`)?
   - **(c) Piso Mínimo Anti-Trapaça em Trocas e Empréstimos + Escrow em Propostas Diretas:**
     - Confirmamos que o `minTransferPriceMode` se aplica a **lances iniciais de leilão e vendas diretas em dinheiro** (com trocas e empréstimos protegidos pela aprovação administrativa quando ativa, sem travar trocas puras de `cashAmount = 0`)?
     - Confirmamos que `reserveBalanceOnBid` (Passo 03) controla apenas **lances de leilão**, enquanto propostas diretas **aceitas aguardando aprovação administrativa** sempre travam escrow do dinheiro e dos atletas envolvidos até a decisão?

4. **Empréstimos (`loansEnabled`), `directProposalsEnabled`, Recall & Vitrine `/squad` (`A10-04`, `A10-08`, `A10-10`):**
   - **(a) Dependência entre `loansEnabled` e `directProposalsEnabled`:**
     - **(1) [Recomendado]** Empréstimos entre clubes dependem de **`directProposalsEnabled === true`** (ao desligar Propostas Diretas, desabilitar/bloquear `loansEnabled`, garantindo que empréstimos herdem prazo de resposta, aprovação e contrapropostas); ou
     - **(2)** Permitir ligar empréstimos mesmo com vendas diretas desligadas (expondo prazo de resposta e aprovação para empréstimos)?
   - **(b) Cancelamento antecipado pelo clube de origem (`loanOriginCanRecall`):** quando habilitado, o clube dono do passe pode chamar o atleta de volta:
     - **(1) [Recomendado]** Apenas com **janela aberta**, respeitando vaga no elenco (`< 32`, `SQD-ELE-01`), cancelando treino ativo (`TRN-TRF-01`) e sem consumir o limite de entradas/saídas da janela; ou
     - **(2)** A qualquer momento da temporada (mesmo com janela fechada, respeitando `< 32` e `TRN-TRF-01`)?
   - **(c) Regras de Vitrine em `/squad` (`UpdatePlayerTransferListingUseCase`):** confirmamos bloquear `for_loan` quando `loansEnabled === false`, bloquear `for_sale`/`for_loan` quando `windowRegime === "closed" && !emergencyWindowEnabled` (liberando marcar a vitrine normalmente antes de uma `fixed_window` abrir), e bloquear listar (`for_sale`/`for_loan`) jogadores que estão no clube **por empréstimo** (`isOnLoan === true`)?

---

## 6. Decisões Validadas

> **Validado pelo dono do produto em 2026-12-22.** Todas as diretrizes abaixo entram como especificação fechada para o `docs/ai/plano-conserto.md` e passam a orientar também as próximas micro-auditorias (`A11`–`A19`).

1. **Treinos & Evolução — Toggle Mestre Único, 6 Estações Físicas, `maxAttributeCap`, Sem Aceleração no MVP & Cadência Exclusiva `closed_round` (`A10-05`, `A10-06`, `A10-14`, `TRN-EVO-01`, `TRN-POS-01/02`, `TRN-AGE-01`):**
   - **Toggle único mestre na Seção 4 (*"4. Treinos & Evolução"*):** unifica Treinos no CT e Envelhecimento/Evolução por Idade em uma única chave mestra (`trainingEnabled`, sem dois toggles independentes):
     - **Ligado:** todo o elenco envelhece e evolui/declina naturalmente seguindo a curva `growthType` (byte `86` do `.opt`), com aposentadoria automática retornando o atleta à **pool do admin** (sem *"Draft de Novatos"* no Wizard agora), enquanto as estações do CT atuam como **foco/bônus adicional** para direcionar atributos prioritários, desbloquear estrelas especiais ou ensinar novas posições jogáveis (garantindo que atletas fora dos slots do CT não envelheçam estagnados).
     - **Desligado:** idade e atributos de todos os jogadores permanecem **estáticos** (congelados como importados).
   - **`trainingAllowPositions` (*"Novas Posições Jogáveis"*) & 6 Estações Físicas:** reutiliza as **6 estações físicas existentes** no campo (`MAX_PITCH_STATIONS = 6`), mapeando cada nova posição ao setor correspondente (`GK` ↔ linha bloqueado por `TRN-POS-01`). Trava `trainingClubSlotLimit` em **`1..6`** (padrão **`6`**, usando `NumberStepper`, removendo `"Sem limite"` e o limite `32`). Exige ao menos 1 categoria selecionada entre `trainingAllowStats`, `trainingAllowSpecialSkills` e `trainingAllowPositions` quando ligado.
   - **`maxAttributeCap` (`TRN-EVO-01`) & Remoção da Aceleração no MVP:**
     - Expor **`maxAttributeCap`** configurável no Passo 04D na faixa **`85..99`** (padrão **`99`**). Jogadores que já iniciarem acima do teto configurado **mantêm o valor original** (nunca sofrem corte retroativo) e apenas não evoluem além do teto.
     - **Aceleração de treino cortada do MVP por enquanto** (remover toggle, ação e custo do Passo 04D e do fluxo do CT, evitando pay-to-win e complexidade extra no caixa agora).
   - **Cadência exclusiva `"closed_round"`:** remover `"calendar_week"` (dias reais). O progresso dos treinos de cada clube avança exclusivamente a cada **rodada fechada da própria liga/divisão do clube**, na mesma cadência da folha salarial (`FIN-SAL-01`), sem duplicar em jogos de copa.

2. **Janelas de Transferências — Simplificação de `fixed_windows`, 0 Janelas Não-Bloqueante, Gestão Pós-Deploy & Janela de Emergência Nativa (`A10-01`, `A10-02`, `A10-07`, `MKT-TRF-02`, `PLT-TIM-01`):**
   - **Remoção total de *"A Janela Vale Para"* (`windowAppliesToDirectProposals` e `windowAppliesToAuctions`):** no regime `fixed_windows`, janela aberta libera **todo o mercado** (propostas diretas, contrapropostas, trocas, empréstimos e leilões); janela fechada pausa todo o mercado.
   - **`0` janelas em `fixed_windows` = aviso gentil não-bloqueante + gestão pós-deploy:** escolher `fixed_windows` com `0` janelas cadastradas no Wizard **não bloqueia** o deploy (remover erro bloqueante `fixed-windows-empty`) — exibe apenas um **`warning` não-bloqueante** informando que o mercado iniciará fechado até que o admin crie/abra uma janela. Pós-deploy, `owner` e `admin` podem **criar novas janelas e editar/agendar janelas futuras** diretamente no painel admin de `/market` (com registro obrigatório em `audit_log`).
   - **`competition_round`, sobreposição & leilão cruzando `closesAt`:**
     - `competition_round` fica restrito a competições com fase por rodadas (**Ligas e 1ª fase de `groups_knockout`/`league_knockout`**, bloqueando `knockout` direto), com semântica **inclusiva** (*abre no início da Rodada X e fecha no fim da Rodada Y*, erro bloqueante fora de `1..roundsCount`), e **bloqueando sobreposição** entre janelas do mesmo tipo (`date` × `date` ou `competition_round` × `competition_round` na mesma competição).
     - **Leilão aberto cruzando `closesAt`:** o fechamento da janela bloqueia apenas **novos leilões e novas propostas**; leilões já em andamento **concluem normalmente** até o encerramento (incluindo prorrogações anti-sniping e liquidação/escrow final).
   - **Janela de Emergência como recurso nativo (sem toggle no Wizard):** remover o toggle `emergencyWindowEnabled` do Wizard e torná-la um **recurso nativo exclusivo de `owner` e `admin`** no painel admin de `/market` (com atalho no Dashboard), disponível tanto sob `fixed_windows` quanto sob `closed`, sempre exigindo **motivo obrigatório** registrado em `audit_log` e notificando os técnicos ao abrir/fechar.
   - **Deploy & `PLT-TIM-01`:** validar `operationsConfig` no backend, traduzir `openCompetitionId`/`closeCompetitionId` das janelas para UUIDs reais das competições/séries após `provisionSeasonCompetitions`, converter datas no `Federation.timezone` para UTC ISO-8601 (`Z`) e derivar `marketStatus` das janelas efetivamente abertas no `Clock`.

3. **Permissões no Mercado (`MKT-AUT-01`), Sobrescrita de Leilões, Piso Mínimo (`FIN-VAL-01`) & Escrow (`A10-03`, `A10-08`, `A10-09`, `A10-12`):**
   - **Terminologia & `MKT-AUT-01`:** substituir `"moderador"` por **`"comissário"`** em toda a UI/tipos; a aprovação de listagens de leilão (`members_with_approval`) e de propostas diretas (`admin_after_accept`, substituindo `admin_or_moderator_after_accept`), assim como abrir leilões `admin_only`, definir reserva oculta (`auctionHiddenReserveEnabled`) e gerir janelas manuais/futuras/emergência em `/market`, são **exclusivos de `owner` e `admin`** (`commissioner` não aprova negócios de terceiros, alinhado a `FIN-AUT-01`, `SQD-AUT-01`, `DRF-AUT-01` e `MAT-AUT-01`).
   - **Sobrescrita de parâmetros de leilão:** **apenas `owner` e `admin`** podem sobrescrever duração, incremento e anti-sniping ao abrir um leilão; membros comuns (quando autorizados a listar) herdam estritamente os padrões da federação e definem apenas o lance inicial (`>= piso mínimo`).
   - **Piso Mínimo Anti-Trapaça (`FIN-VAL-01`) & Escrow em Propostas Diretas:**
     - `minTransferPriceMode` incide sobre **lances iniciais de leilão e vendas diretas em dinheiro** (deixando trocas e empréstimos livres de piso em dinheiro e protegidos pela aprovação administrativa quando ativa). Quando a tabela OVR estiver desligada no Passo 03 (`ovrReferenceValueEnabled = false`), `"% do valor de referência (OVR)"` fica **desabilitado** (erro bloqueante se stale no rascunho/deploy), e piso fixo `0` ou `"none"` preserva o mercado livre.
     - Propostas diretas **aceitas aguardando aprovação admin** **sempre travam escrow** (valor ofertado + atletas envolvidos) até aprovação ou rejeição, independentemente de `reserveBalanceOnBid` do Passo 03 (que rege exclusivamente lances de leilão em andamento).

4. **Empréstimos (`MKT-LOA-01`), Vínculo com Propostas Diretas, Recall, Vitrine `/squad` & Limpeza de `releaseClause` (`A10-04`, `A10-08`, `A10-10`, `A10-11`):**
   - **Vínculo `loansEnabled → directProposalsEnabled`:** `loansEnabled` exige `directProposalsEnabled === true` (desligar *"Propostas Diretas entre Clubes"* desabilita/desliga empréstimos junto — com erro bloqueante no deploy se houver estado stale — herdando prazo de resposta, contraproposta e aprovação).
   - **Recall antecipado (`loanOriginCanRecall`):** exige **janela aberta**, valida vaga no elenco de origem (`< 32`, `SQD-ELE-01`), cancela eventual sessão de treino ativa (`TRN-TRF-01`) e **não consome** o limite de entradas/saídas da janela (`maxIncoming/OutgoingPerWindow`).
   - **Vitrine `/squad` (`UpdatePlayerTransferListingUseCase` + UI):**
     - bloquear `for_loan` quando `loansEnabled === false`;
     - bloquear listar (`for_sale` ou `for_loan`) jogadores emprestados (`isOnLoan === true`);
     - manter liberado preparar a vitrine (`for_sale`/`for_loan`) **antes** de uma `fixed_window` abrir;
     - sob `windowRegime === "closed"`, manter `for_sale`/`for_loan` bloqueados por padrão, **destravando apenas enquanto houver uma Janela de Emergência efetivamente aberta**.
   - **Limpeza de `releaseClause` e integridade do Passo 06:** remover `releaseClauseEnabled`/`releaseClauseMandatory` de `OperationsConfig`/Manifesto/schemas, renomear `loans-clause-section.tsx` → `loans-section.tsx`, remover exposição de `releaseClause` no DTO/UI de `/squad`, e incluir o resumo completo de `04D`/`04E` no Manifesto/`fingerprint` e Dossiê do Passo 06 (com auto-save completo em `useOperationsWizard` e schema Zod único).
