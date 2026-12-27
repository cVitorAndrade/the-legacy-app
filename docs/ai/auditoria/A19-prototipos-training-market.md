# Micro-Auditoria `A19` — Protótipos Centro de Treinamento (`/training`) & Mercado/Leilões/Propostas (`/market`)

- **Status:** `validado`
- **Trilha:** T4 — Telas Protótipo (Auditoria de Contrato para Nascerem Corretas)
- **Data da auditoria:** 2026-12-23
- **Regime:** Somente leitura de código (zero alterações em código de produção ou migrações)
- **Resumo de achados:** **17 achados** (`6 CRÍTICA` · `6 ALTA` · `4 MÉDIA` · `1 BAIXA`)

---

## 1. Escopo Auditado (Leitura Integral Linha a Linha)

### Frontend — Rota `/training` (100% dos 13 arquivos)
- `apps/web/app/app/federations/[federationId]/training/page.tsx`
- `apps/web/app/app/federations/[federationId]/training/_components/training-page-shell.tsx`
- `apps/web/app/app/federations/[federationId]/training/_components/use-federation-training.ts`
- `apps/web/app/app/federations/[federationId]/training/_components/training-store.ts`
- `apps/web/app/app/federations/[federationId]/training/_components/training-engine.ts`
- `apps/web/app/app/federations/[federationId]/training/_components/training-engine.test.ts`
- `apps/web/app/app/federations/[federationId]/training/_components/training-header.tsx`
- `apps/web/app/app/federations/[federationId]/training/_components/training-board-view.tsx`
- `apps/web/app/app/federations/[federationId]/training/_components/training-pitch-canvas.tsx`
- `apps/web/app/app/federations/[federationId]/training/_components/training-pitch-svg.tsx`
- `apps/web/app/app/federations/[federationId]/training/_components/training-squad-sidebar.tsx`
- `apps/web/app/app/federations/[federationId]/training/_components/training-deploy-dialog.tsx`
- `apps/web/app/app/federations/[federationId]/training/_components/training-session-sheet.tsx`

### Frontend — Rota `/market` (100% dos 21 arquivos)
- `apps/web/app/app/federations/[federationId]/market/layout.tsx`
- `apps/web/app/app/federations/[federationId]/market/page.tsx`
- `apps/web/app/app/federations/[federationId]/market/_components/market-page-shell.tsx`
- `apps/web/app/app/federations/[federationId]/market/_components/use-federation-market.ts`
- `apps/web/app/app/federations/[federationId]/market/_components/market-engine.ts`
- `apps/web/app/app/federations/[federationId]/market/_components/market-engine.test.ts`
- `apps/web/app/app/federations/[federationId]/market/_components/market-header.tsx`
- `apps/web/app/app/federations/[federationId]/market/_components/market-toolbar.tsx`
- `apps/web/app/app/federations/[federationId]/market/_components/auction-filters-sidebar.tsx`
- `apps/web/app/app/federations/[federationId]/market/_components/player-auction-card.tsx`
- `apps/web/app/app/federations/[federationId]/market/_components/player-card-crest.tsx`
- `apps/web/app/app/federations/[federationId]/market/_components/wavy-card-frame.tsx`
- `apps/web/app/app/federations/[federationId]/market/_components/wavy-border-geometry.ts`
- `apps/web/app/app/federations/[federationId]/market/_components/wavy-border-geometry.test.ts`
- `apps/web/app/app/federations/[federationId]/market/_components/auction-lot-drawer.tsx`
- `apps/web/app/app/federations/[federationId]/market/_components/auction-player-details.tsx`
- `apps/web/app/app/federations/[federationId]/market/_components/player-attributes.tsx`
- `apps/web/app/app/federations/[federationId]/market/_components/player-skill-stars.tsx`
- `apps/web/app/app/federations/[federationId]/market/_components/bid-history.tsx`
- `apps/web/app/app/federations/[federationId]/market/_components/auction-countdown.tsx`
- `apps/web/app/app/federations/[federationId]/market/_components/position-visuals.ts`

### Cruzamentos Verificados (Contratos, Backend, Schema, CSS & Acoplamentos)
- Frontend acoplado: `apps/web/app/app/federations/new/market/_components/{operations-types,use-operations-wizard}.ts`, `apps/web/app/app/federations/new/review/_components/use-review-wizard.ts`, `apps/web/app/app/federations/[federationId]/finances/_components/finance-store.ts`, `apps/web/app/app/federations/[federationId]/squad/_components/squad-player-sheet.tsx`, `apps/web/app/app/federations/_shared/user-memberships.ts`, `apps/web/lib/{menu-list,utils}.ts`, `apps/web/app/globals.css`, `apps/web/package.json`
- Backend & Banco: `apps/api/src/modules/` (verificação de ausência de `training/`, `market/` e `auction/`), `apps/api/src/shared/domain/pes6/pes6-player.constants.ts`, `apps/api/src/modules/player/domain/{entities/player.entity.ts,services/pes6-overall-calculator.ts}`, `packages/database/prisma/schema.prisma`
- Documentação & Regras: `docs/ai/{plano-micro-auditoria,produto-e-dominio,catalogo-de-regras,opt-chaves-e-tabelas}.md`, `docs/adr/{0003-modelo-multi-temporada-clubes-permanentes-e-evolucao,0006-financeiro-continuo-mercado-exports-opt-e-timestamptz}.md`, `docs/ai/auditoria/A10-wizard-treinos-mercado.md`, `.claude/rules/{leilao-tempo-real,frontend}.md`, `.agents/rules/{estados-de-interface,domain-pes6-legacy}.md`

---

## 2. Conformidades & Pontos Fortes Verificados

- **Qualidade estética e ergonomia dark gaming de altíssimo nível em ambas as rotas:**
  - `/training` traz o conceito espacial de **6 estações físicas no gramado noturno (`TrainingPitchSvg`)** com interação híbrida excelente (arrastar pela alça **ou** clicar para armar o atleta iluminando zonas ideais, cancelando com `Escape`), sidebar de elenco sticky, modal de escalação focado e drawer lateral de ficha com projeção visual de deltas.
  - `/market` tem cartas-escudo GPU-otimizadas (`WavyCardFrame` + `IntersectionObserver` pausando fora da viewport e com modal aberto via `data-market-paused`, `prefers-reduced-motion`, sem `getBoundingClientRect` no `mousemove`, `PlayerCardCrest` com `useId()`), contagem regressiva isolada em `AuctionCountdown` (sem re-renderizar a grade toda a cada tick), e disciplina de **submissão não-otimista** de lance (`isSubmittingRef` + spinner `"Validando lance no servidor..."`).
- **Catálogo completo das 23 estrelas especiais do PES 6:** `PES6_SPECIAL_SKILLS_CATALOG` em `training-engine.ts` lista exatamente as **23 estrelas oficiais** com IDs 1:1 com `PES6_SPECIAL_SKILLS` do backend (`pes6-player.constants.ts:155-179`), já distribuídas entre as 6 estações físicas do CT.
- **Boas práticas pontuais de acessibilidade:** `role="tablist"` com roving `tabIndex` e navegação por teclado (`ArrowLeft`/`ArrowRight`/`Home`/`End`) tanto em `TrainingHeader` quanto em `MarketHeader`; `aria-pressed` nos filtros e chips; `role="status"` + `aria-live="polite"` para feedbacks; `tabular-nums` consistente em valores monetários, OVR e contadores; `getSafeImageUrl` nos escudos; e preservação de `/training` e `/market` ao trocar de federação via `resolveTargetHrefForSwitch` (`user-memberships.ts:149-150, 169-170`).
- **Base pura e determinística nos engines:** `training-engine.ts` e `market-engine.ts` mantêm funções puras bem estruturadas e separadas dos componentes React, facilitando a migração das regras reais para o backend na Fase 6.

---

## 3. Achados Numerados (`A19-01`–`A19-17`)

### CRÍTICA

#### `A19-01` — `/training` e `/market` 100% mock/client-side desconectados do backend real: 100% das federações reais quebram em `/training` (*"Federação Não Encontrada"*) e caem em catálogo fictício com saldo `€ 85M` em `/market`; bug de schema em `training-store.ts`, ausência de módulos `training`/`market`/`auction` e de `loading.tsx`/`error.tsx`/`not-found.tsx` (`PLT-TEN-01/02`)
- **Severidade:** `CRÍTICA`
- **Camada:** `UI + API + Banco`
- **Regra(s):** `PLT-TEN-01`, `PLT-TEN-02`, `PLT-TEN-03`, `estados-de-interface`, `Premissa #19`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/[federationId]/training/page.tsx:2, 16`
  - `apps/web/app/app/federations/[federationId]/training/_components/use-federation-training.ts:154-200`
  - `apps/web/app/app/federations/[federationId]/training/_components/training-store.ts:138-145, 200-249`
  - `apps/web/app/app/federations/[federationId]/market/page.tsx:2, 16`
  - `apps/web/app/app/federations/[federationId]/market/_components/market-page-shell.tsx:136-138`
  - `apps/web/app/app/federations/[federationId]/market/_components/use-federation-market.ts:16, 39, 249-335`
  - `apps/web/app/app/federations/new/market/_components/use-operations-wizard.ts:90-100`
  - `apps/web/app/app/federations/new/review/_components/use-review-wizard.ts:1414-1420`
  - `apps/api/src/modules/` *(inexistência de `training/`, `market/` e `auction/`)*
  - `apps/web/lib/` e `apps/web/types/` *(inexistência de `training.api.ts`, `market.api.ts`, `types/training.ts`, `types/market.ts`)*
- **Comportamento atual:**
  1. **`/training` quebrado em 100% das federações reais:** `training/page.tsx:16` usa exclusivamente `getCatalogOnboardingScenarioById(federationId)` (somente IDs mock `"1".."6"`). No cliente, `useFederationTraining` depende de `sessionStorage[WIZARD_STORAGE_KEYS.deployedFederation]`, que `use-review-wizard.ts:1420` **apaga** após o deploy real (`A11`). Resultado: qualquer federação real (UUID) renderiza *"Federação Não Encontrada"*.
  2. **Bug silencioso de schema em `training-store.ts:138-145`:** mesmo quando existia `step4Market` no `sessionStorage`, o Passo 04 grava `{ loansEnabled, config: { trainingEnabled, trainingProgressBy, ... } }` (`use-operations-wizard.ts:90-100`), mas `wizardStep4TrainingSchema` em `training-store.ts:138-145` valida todos os campos como `.optional()` **na raiz do objeto** — `safeParse` sempre retorna `{}` vazio e **100% dos overrides do Wizard são descartados silenciosamente**!
  3. **`/market` mascara a ausência de cenário real com dados falsos e saldo inventado:** `market-page-shell.tsx` **sequer verifica `!scenario`**. Para qualquer UUID real (ou até ID inexistente de outro tenant!), `use-federation-market.ts:278-335, 650-655` fabrica silenciosamente `"Master Liga Oficial"`, `"Temporada 01"`, `"PES 6 Original"`, `effectiveUserClubId = "club-demo-user"`, `DEFAULT_FALLBACK_BUDGET = 85_000_000` e 12 leilões fictícios (Adriano, Buffon, Nesta, Kaká...), persistindo apenas a `watchlist` em `sessionStorage` e simulando lances com `window.setTimeout(..., 260)`.
  4. **`/market` lê `finance-store.ts` morto (`sessionStorage`) em vez do Ledger real:** `use-federation-market.ts:16, 286` importa `loadLiveClubFinanceSnapshot` e `CLUB_FINANCES_UPDATED_EVENT` de `finances/_components/finance-store.ts` (já marcado para remoção na `A15`), ficando 100% dessincronizado do saldo real de `ClubFinancialAccount`.
  5. Nenhuma das duas rotas possui `loading.tsx`, `error.tsx` nem `not-found.tsx`, nem validação server-side de pertencimento multi-tenant (`404 FEDERATION_NOT_FOUND`), e o backend ainda não possui `modules/training/`, `modules/market/` nem `modules/auction/`.
- **Comportamento esperado:**
  - Eliminar integralmente `onboarding-mock-data`, `training-store.ts`, `finance-store.ts` e os seeds hardcoded de `/training` e `/market`.
  - Criar os módulos Clean Architecture no backend (`training`, `market`/`auction`) protegidos por `JwtAuthGuard` + `FederationMemberGuard` + `@FederationRoles`, os clientes `apps/web/lib/{training,market}.api.ts` e `apps/web/types/{training,market}.ts`, além de `loading.tsx`, `error.tsx` e `not-found.tsx` tratando os 4 estados assíncronos (`carregando`, `vazio`, `erro por code com retry`, `sucesso`).
  - Ler 100% da política real (`Season.operationsConfig`, `Season.financesConfig`, `Federation.currencySymbol`/`timezone`, saldo vivo de `ClubFinancialAccount` e elencos reais de `ClubPlayer`/`Player`) direto da API.

---

#### `A19-02` — `/market` cobre apenas leilões mockados: ZERO implementação de Propostas Diretas, Contrapropostas, Trocas N×M, Jogadores + Dinheiro, Empréstimos (`MKT-TRF-01`/`MKT-LOA-01`), Criação/Listagem de Leilões, Aprovação Admin (`MKT-AUT-01`), Agentes Livres/Pool de Aposentados e Painel Admin de Janelas/Emergência (`MKT-TRF-02`)
- **Severidade:** `CRÍTICA`
- **Camada:** `UI + API + Domínio`
- **Regra(s):** `MKT-TRF-01`, `MKT-TRF-02`, `MKT-AUT-01`, `MKT-LOA-01`, `FIN-ESC-01`, `FIN-VAL-01`, `TRN-AGE-01`, `Premissas #7, #9, #18, #19`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/[federationId]/market/_components/market-engine.ts:19, 80-93, 158-167, 801-817`
  - `apps/web/app/app/federations/[federationId]/market/_components/market-header.tsx:46-52, 502-549`
  - `apps/web/app/app/federations/[federationId]/market/_components/market-page-shell.tsx:167-205, 260-388`
  - `apps/web/app/app/federations/[federationId]/market/_components/use-federation-market.ts:294-315`
- **Comportamento atual:**
  1. `/market` expõe somente 4 abas focadas exclusivamente em leilões (`Mercado Aberto`, `Meus Lances`, `Minhas Vendas`, `Lista de Observação`) — não existe **nenhum componente, rota, modal, tipo ou fluxo** para 80% do contrato do Mercado já configurado no Wizard Passo 04E e fechado no ADR 0006 + `A10`:
     - **Propostas Diretas & Trocas (`MKT-TRF-01`):** zero UI para enviar proposta direta em dinheiro, contraproposta em cadeia (`parentProposalId`), troca direta N×M jogadores ou troca combinada jogador + dinheiro, tampouco prazo de resposta (`directProposalResponseHours`) ou exibição de escrow travado aguardando aprovação (`FIN-ESC-01`);
     - **Empréstimos (`MKT-LOA-01`):** zero UI para propor empréstimo, consultar duração restante em rodadas (`loanMaxDurationRounds`), ver pagador de salário (`loanSalaryPayer`) ou acionar recall antecipado (`loanOriginCanRecall`, sob janela aberta + `< 32` + `TRN-TRF-01`);
     - **Abertura/Listagem de Leilões & Vitrine:** não existe botão *"Listar em Leilão"* (nem para membros sob `members_with_approval`/`members_without_approval` nem para `owner`/`admin` sob `admin_only`), nem suporte a reserva oculta (`auctionHiddenReserveEnabled`), nem sobrescrita de duração/incremento/anti-sniping exclusiva de `owner`/`admin` (`MKT-AUT-01`), nem cancelamento de leilão sem lances;
     - **Fila de Aprovação Admin (`MKT-AUT-01`):** zero UI para `owner`/`admin` aprovarem/rejeitarem listagens pendentes (`members_with_approval`) ou propostas diretas aceitas (`admin_after_accept`), sempre sem acesso de `commissioner`;
     - **Agentes Livres & Pool do Admin / Aposentados (`surplusPolicy`, `TRN-AGE-01`):** zero aba/visão para contratar agentes livres (`free_agents`), ver atletas reservados para leilão (`auction_pool`) ou permitir ao admin gerir e liberar atletas de `excluded` e aposentados retornados à pool (`TRN-AGE-01`);
     - **Painel Admin de Janelas de Transferência & Janela de Emergência Nativa (`MKT-TRF-02`, Premissa #18):** zero UI para criar novas janelas, editar/agendar janelas futuras, abrir/fechar janelas `manual` e abrir/encerrar a **Janela de Emergência nativa** (disponível sob `fixed_windows` e `closed`, com motivo obrigatório em `audit_log` e notificação aos técnicos).
  2. `use-federation-market.ts:297` lê `matchingMembership?.marketStatus ?? "open"` (que `A02`/`A10` já provaram retornar `"open"` fixo!) e `buildDefaultMarketPolicy:801-817` ignora 100% de `Season.operationsConfig` (`windowRegime`, `transferWindows`, `windowTransferLimitsEnabled`, `maxIncomingPerWindow`, `maxOutgoingPerWindow`, `minTransferPriceMode`, `directProposalsEnabled`, `loansEnabled`, `auctionOpenerRole`, `auctionHiddenReserveEnabled`), inventando `windowEndsAtMs = nowMs + 4h12m58s`.
- **Comportamento esperado:**
  - Evoluir `/market` para a arquitetura multi-fluxo da Fase 6 cobrindo **Leilões**, **Propostas & Trocas (incluindo Empréstimos)**, **Agentes Livres** e **Gestão do Mercado** (exclusiva de `owner`/`admin`: aprovações, janelas/emergência e pool de aposentados/`excluded`), dirigida 100% por `Season.operationsConfig` e pelo `Clock` do servidor (ver **`D3`**).

---

#### `A19-03` — Corrupção grave do modelo PES 6 em `training-engine.ts` (herdada por `/market`): atributos `1–8` forçados em `40–99`, `consistency` ausente, piso artificial `40`/`60` violando `Premissa #10 (1..99)`, `recalculatePlayerOverall` paralelo/falso e corte retroativo de atributos acima de `maxAttributeCap` (`TRN-EVO-01`)
- **Severidade:** `CRÍTICA`
- **Camada:** `Domínio + UI`
- **Regra(s):** `SQD-PLY-01`, `SQD-OVR-01`, `TRN-EVO-01`, `Premissa #10`, `Premissa #18`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/[federationId]/training/_components/training-engine.ts:28-58, 257-259, 300-339, 750-758, 822-826, 1181-1183, 1272-1333, 1417-1425, 2264-2272`
  - `apps/web/app/app/federations/[federationId]/training/_components/training-store.ts:68-97, 108-109`
  - `apps/web/app/app/federations/[federationId]/market/_components/market-engine.ts:154-156, 761-795`
  - `apps/web/app/app/federations/[federationId]/market/_components/player-attributes.tsx:58, 129-143`
  - `apps/web/app/app/federations/[federationId]/market/_components/auction-filters-sidebar.tsx:266-288`
  - `apps/api/src/shared/domain/pes6/pes6-player.constants.ts:115-153`
  - `apps/api/src/modules/player/domain/services/pes6-overall-calculator.ts:288-377`
- **Comportamento atual:**
  1. **Escala PES 6 quebrada (`SQD-PLY-01` — 29 chaves erradas em vez de `26 [1–99] + 4 [1–8]`):** `Pes6AttributeKey` (`training-engine.ts:28-58`) mistura os 26 atributos `1–99` com 3 dos 4 atributos `1–8` (`condition`, `weakFootFrequency`, `weakFootAccuracy`) tratados como inteiros `40..99` (`buildPes6AttributesForPlayer:1289,1307-1308`, `market-engine.ts:769,787-788`, `player-attributes.tsx:58` exibindo `"Escala 40–99"` e `<Progress value={value} />` até 99!), **omite completamente `consistency`** (o 4º atributo `1–8` que pesa `45%–65%` no modificador oficial do OVR!) e omite `injuryTolerance` (`A|B|C`) e `favouredSide` (`S|O|B`). Os drills `drill-speed-engine` (`condition +2`, linha 756) e `drill-dribbling-weakfoot` (`weakFootAccuracy +2`, `weakFootFrequency +2`, linhas 824–825) evoluem atributos `1–8` até `99` — corrompendo o binário `.opt` se exportados!
  2. **Piso artificial `40` e `60` violando `Premissa #10` (`SQD-OVR-01`, `1..99`):** `PES6_ATTRIBUTE_MIN = 40` (`training-engine.ts:259`), `min(40)` em 4 schemas Zod de `training-store.ts:69,80-81,91-92,108-109`, `Math.max(40, ...)` em `market-engine.ts:763` e **`MARKET_MIN_OVERALL = 60`** (`market-engine.ts:154`, `auction-filters-sidebar.tsx:283`) ocultam ou rejeitam qualquer atleta com OVR ou atributo `1..59` vindo de um `.opt` editado (ex.: patches retrô ou divisões inferiores).
  3. **Fórmula falsa de OVR (`recalculatePlayerOverall`, `training-engine.ts:1321-1333`):** calcula média aritmética simples de 6–7 atributos por categoria (`GK/DEF/MID/FWD`) + `Math.min(3, Math.floor(skills/2)) * 0.45` e aplica `Math.max(player.baseOverall, computed)`. Além de divergir totalmente de `calculatePes6Overall` (`pes6-overall-calculator.ts:331-377`: pesos oficiais por **12 posições registradas**, modificador `[-2, +2]` dos 4 atributos `1–8` e bônus `+1` para `>= 3` estrelas relevantes), o `Math.max(player.baseOverall, ...)` **impede qualquer declínio natural de OVR** sob `TRN-AGE-01`!
  4. **Bug destrutivo de corte retroativo acima de `maxAttributeCap` (`TRN-EVO-01`):** tanto `evaluateDrillEligibilityForPlayer:1419` quanto `completeTrainingSession:2266` fazem `const after = Math.min(policy.maxAttributeCap, before + item.delta)`. Se uma federação configurar `maxAttributeCap = 90` (faixa `85..99`, Premissa #18) e um jogador já começar com `shotPower = 96`, ao concluir `drill-finishing-setpieces` (`shotPower +2`, `freeKickAccuracy +2`, `curling +2`), **`shotPower` é rebaixado retroativamente de `96` para `90` (`gain = -6`)** — violando frontalmente `TRN-EVO-01` (*"atletas já acima do teto mantêm o valor original sem corte retroativo"*).
- **Comportamento esperado:**
  - Separar rigidamente `attributes99` (`1..99`, 26 chaves) e `attributes8` (`1..8`, 4 chaves incluindo `consistency`), `injuryTolerance` e `favouredSide` em toda a stack (`/training` e `/market`), exibindo os 4 atributos `1–8` em bloco próprio (`X/8`) e com drills dedicados respeitando o teto `8`.
  - Suportar integralmente a faixa `1..99` em OVR, filtros do mercado (`MARKET_MIN_OVERALL = 1`) e atributos `1–99`.
  - Usar exclusivamente `calculatePes6Overall` no domínio (e espelho compartilhado para projeção de UI, sem `Math.max(baseOverall, ...)`).
  - Corrigir o clamp do teto para `const after = before >= cap ? before : Math.min(cap, before + delta)` (zero redução retroativa).

---

#### `A19-04` — Omissão total de Treino de Posições (`TRN-POS-01`/`TRN-POS-02`), Envelhecimento/Curva `growthType`/Aposentadoria (`TRN-AGE-01`) e Histórico/Gráfico Linear (`TRN-EVO-03`) em `/training`, somada a recursos cortados/removidos (`Aceleração`, `calendar_week`, armadilha `"PES 6 Vanilla"` e botão `"Simular +1 Rodada"` aberto a `member`)
- **Severidade:** `CRÍTICA`
- **Camada:** `Domínio + UI`
- **Regra(s):** `TRN-EVO-01`, `TRN-EVO-03`, `TRN-POS-01`, `TRN-POS-02`, `TRN-TRF-01`, `TRN-AGE-01`, `Premissas #8, #18`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/[federationId]/training/_components/training-engine.ts:18, 126-148, 1218-1270, 1941-2013, 2085-2135`
  - `apps/web/app/app/federations/[federationId]/training/_components/training-deploy-dialog.tsx:148-150, 419-466, 619-650`
  - `apps/web/app/app/federations/[federationId]/training/_components/training-session-sheet.tsx:120-124, 297-311`
  - `apps/web/app/app/federations/[federationId]/training/_components/training-header.tsx:86-87, 307-313, 430-441`
  - `apps/web/app/app/federations/[federationId]/training/_components/training-board-view.tsx:180-296`
  - `apps/web/app/app/federations/[federationId]/squad/_components/squad-player-sheet.tsx:549-562`
- **Comportamento atual:**
  1. **Zero Treino de Posições (`TRN-POS-01`, `TRN-POS-02`):** `TrainingDrillCategory` aceita apenas `"stats" | "special_skill"`. `TrainingRosterPlayer` não possui `registeredPosition`, `playablePositions` nem `basePlayablePositions` — embora `squad-player-sheet.tsx:550` já prometa *"Evolua atributos e posições no Centro de Treinamento"*. Não existe seletor de nova posição jogável, bloqueio `GK` ↔ linha, nem matriz de ciclos proporcional à distância posicional nas 6 estações físicas existentes.
  2. **Zero `growthType`, Envelhecimento Natural e Aposentadoria (`TRN-AGE-01`):** `TrainingRosterPlayer` omite `growthType` (byte `86` já salvo no banco), não exibe a curva de evolução/declínio etário do elenco todo sob o toggle mestre único `trainingEnabled`, nem alerta atletas próximos da aposentadoria (retorno à pool do admin).
  3. **Zero Histórico Multi-Temporada & Gráfico Linear (`TRN-EVO-03`, ADR 0003):** `TrainingBoardView` exibe apenas `completedHistory` em `sessionStorage`, sem consumir `player_progression_events` nem `player_season_snapshots` (e sem seletor `?season=`).
  4. **Recursos cortados/removidos na `A10` / Premissa #18 continuam ativos:**
     - **Aceleração / Regime Intensivo (`accelerated`):** switch no `TrainingDeployDialog:620-650`, botão `"Acelerar (-1)"` no `TrainingSessionSheet:298-310` e `accelerateTrainingSession` (hoje 100% gratuito e **cortado do MVP**);
     - **`calendar_week`:** ainda suportado em `buildFederationTrainingPolicy:1234`, `getCycleUnitLabel`, `training-header.tsx:86`, `training-board-view.tsx:52`, `training-session-sheet.tsx:157` (a cadência oficial é **exclusivamente `closed_round`** por divisão da liga);
     - **Armadilha `"PES 6 Vanilla"` (`training-engine.ts:1221-1224`):** desabilita treinos só porque `patchLabel` contém `"vanilla"` ou `federationId === "2"|"8"`, ignorando `operationsConfig.trainingEnabled`!
  5. **Botão `"Simular +1 Rodada"` (`training-header.tsx:430-441`):** exibido para qualquer usuário com `canManageTraining` (inclusive **`member` comum**), permitindo avançar rodadas artificialmente e maximizar o próprio elenco em segundos! Na produção, o avanço de ciclo (`closed_round`) é **100% automático no servidor** ao fechar a rodada da liga/divisão do clube (`A15`/`A18`).
- **Comportamento esperado:**
  - Remover Aceleração do MVP, `calendar_week`, a heurística `"vanilla"` e o botão client-side `"Simular +1 Rodada"`.
  - Integrar categoria `"position"` às 6 estações físicas (`TRN-POS-01`/`TRN-POS-02`), exibir `growthType` + envelhecimento/declínio/aposentadoria (`TRN-AGE-01`) e gráfico linear de evolução por temporada (`TRN-EVO-03`, ver **`D2`**).

---

#### `A19-05` — Violações de Autorização (`SQD-AUT-01`, `MKT-AUT-01`, `FED-MEM-07`), Clube Congelado/Sem Clube e Falhas Graves de Validação/Liquidação em `/training` e `/market`
- **Severidade:** `CRÍTICA`
- **Camada:** `Domínio + UI`
- **Regra(s):** `SQD-AUT-01`, `MKT-AUT-01`, `MKT-TRF-02`, `AUC-BID-03`, `AUC-BID-04`, `AUC-LIQ-01`, `AUC-LIQ-02`, `FIN-CAP-01`, `SQD-ELE-01`, `FED-MEM-07`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/[federationId]/training/_components/use-federation-training.ts:241-246`
  - `apps/web/app/app/federations/[federationId]/training/_components/training-engine.ts:1787, 1953, 2029, 2085-2104, 2219, 2376-2455`
  - `apps/web/app/app/federations/[federationId]/market/_components/use-federation-market.ts:276-282, 379, 577-643`
  - `apps/web/app/app/federations/[federationId]/market/_components/market-engine.ts:535-555, 575-758`
  - `apps/web/app/app/federations/[federationId]/market/_components/auction-lot-drawer.tsx:161-165`
- **Comportamento atual:**
  1. **`commissioner` elevado a `admin` em `/training` + funções sem validação de `actor`:** `canManageTraining` (`use-federation-training.ts:245`) e `startTrainingSession`/`accelerate`/`cancel`/`complete` (`training-engine.ts:1787,1953,2029,2219`) usam `role !== "member"`, liberando a `commissioner` gerenciar treinos de clubes terceiros (fere `SQD-AUT-01`). Pior: `advanceTrainingCycle` (`line 2085`) e `autoAssignAssistantDrill` (`line 2376`) **nunca checam `actor.clubId` nem `actor.role`**!
  2. **Usuário sem clube / espectador / não-membro dá lances em `/market` usando clube alheio:** em `use-federation-market.ts:276-282`, quando `matchingMembership?.club?.id` é `null`, o código faz fallback para **`effectiveClubs[0]` (o 1º clube da federação, pertencente a outro técnico!)** ou `"club-demo-user"`, liberando o formulário de lance em `AuctionLotDrawer` sem exigir clube vinculado nem verificar `isEconomyFrozen`, `isLiveDraftPending` (`DraftSession.status IN ('live', 'paused')`) ou `season.status === 'finished'`.
  3. **Validações obrigatórias ausentes em `validateAndApplyBid` (`AUC-BID-03`, `AUC-BID-04`, `FIN-CAP-01`, `SQD-ELE-01`, `MKT-TRF-02`):**
     - **Não valida limite de 32 atletas no elenco (`SQD-ELE-01`)** (nem considerando lotes em que o clube já lidera);
     - **Não valida teto salarial (`salaryCapAmount` + `salaryCapExceedAction === 'block_signings'`)** (`FIN-CAP-01`);
     - **Não respeita `negativeBalanceMode === 'limit'` (`negativeBalanceLimit`)**: `computeMarketKpiSummary:548` faz `Math.max(0, accountingBalance - reservedInBids)`, ignorando o limite negativo configurado no Passo 03 para o mercado da temporada;
     - **Não valida limite de entradas/saídas por janela (`windowTransferLimitsEnabled`, `maxIncomingPerWindow`, `maxOutgoingPerWindow`)** (`MKT-TRF-02`).
  4. **Fechamento da janela bloqueia lances em leilão já aberto (contradiz `MKT-TRF-02` / Premissa #18):** `validateAndApplyBid:611-616` e `auction-lot-drawer.tsx:163` rejeitam lances com `WINDOW_CLOSED` assim que `policy.windowStatus === "closed"`, violando a regra fechada na `A10` de que **o fechamento da janela bloqueia apenas novos leilões e novas propostas, enquanto leilões já abertos concluem normalmente até `endsAt` (incluindo anti-sniping)**.
  5. **Ausência de liquidação e de `reservePrice` real (`AUC-LIQ-01`, `AUC-LIQ-02`):** ao encerrar um lote, não existe liquidação atômica (transferência + `ClubPlayer` + débito/crédito/taxa de mercado/liberação de escrow no ledger + cancelamento de treino ativo `TRN-TRF-01`), e `reservePriceMet: true` é gravado cegamente no 1º lance (`market-engine.ts:738`) sem comparar contra nenhum `reservePrice` oculto real.
- **Comportamento esperado:**
  - Restringir escrita em `/training` estritamente ao técnico vinculado ao clube ou `owner`/`admin` (`SQD-AUT-01`), bloqueando temporadas `finished`, clubes congelados (`FED-MEM-07`) e draft pendente/ativo.
  - Em `/market`, bloquear lances/propostas para espectadores, não-membros, clubes congelados, draft pendente/ativo e temporadas `finished`; aplicar todas as validações `AUC-BID-01..05` + `SQD-ELE-01` + `FIN-CAP-01` + limites da janela; permitir que leilões já abertos recebam lances até `endsAt` mesmo após fechamento da janela; e validar `reservePrice` oculto na liquidação atômica BullMQ (ver **`D4`**).

---

#### `A19-06` — Arquitetura de Tempo Real de `/market` incompatível com `AUC-AUT-01` e `AUC-RT-01` (`serverOffsetMs` fixo `0`, sem Socket.IO/BullMQ, `idempotencyKey` recriada em cada tentativa, código `WINDOW_CLOSED` sobrecarregado e liberação prematura de escrow no KPI)
- **Severidade:** `CRÍTICA`
- **Camada:** `UI + API + Domínio`
- **Regra(s):** `AUC-AUT-01`, `AUC-BID-05`, `AUC-CON-01`, `AUC-LIQ-01`, `AUC-RT-01`, `FIN-ESC-01`, `contratos-de-api`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/[federationId]/market/_components/use-federation-market.ts:154-156, 577-643`
  - `apps/web/app/app/federations/[federationId]/market/_components/market-engine.ts:535-545, 575-656`
  - `apps/web/app/app/federations/[federationId]/market/_components/auction-lot-drawer.tsx:249`
- **Comportamento atual:**
  1. **Relógio 100% local do cliente (`AUC-AUT-01`):** `const [serverOffsetMs] = useState<number>(0)` (`use-federation-market.ts:154`) nunca é sincronizado com o relógio do servidor; `handleLotExpired`, `submitBid` e `AuctionCountdown` operam apenas sobre `Date.now()` da máquina local.
  2. **Zero WebSocket / BullMQ / `lastSequence` catch-up (`AUC-RT-01`, `AUC-CON-01`):** não existe gateway Socket.IO, reconexão com reenvio de `lastSequence`, lock pessimista `SELECT ... FOR UPDATE` nem fila BullMQ de fechamento/reagendamento anti-sniping.
  3. **Chave de idempotência quebrada para retries (`AUC-BID-05`):** `use-federation-market.ts:598` gera `bid:${federationId}:${lotId}:${Date.now()}:${counter}` a cada clique/submissão. Se a rede cair após o servidor processar o lance e o cliente retentar, uma nova chave é gerada e o lance pode ser reprocessado ou gerar erro espúrio (além disso, no backend a unicidade deverá ser escopada por `federationId` conforme lição da `A15`).
  4. **Sobrecarga incorreta do código de erro `WINDOW_CLOSED`:** `use-federation-market.ts:583` (*"Já existe um lance sendo validado"*) e `line 592` (*"Sem conexão estável"*) devolvem `code: "WINDOW_CLOSED"` — mascarando erros de concorrência/rede como se a janela da federação estivesse fechada (`contratos-de-api.md`).
  5. **Liberação prematura de escrow no KPI (`FIN-ESC-01`):** `computeMarketKpiSummary:539-541` só soma `reservedInBids` enquanto `status !== "finished"`. Assim que `endsAtMs <= nowMs`, o valor reservado desaparece do `reservedInBids` e volta ao `availableBudget` local **antes de a liquidação debitar o ledger no servidor** — permitindo ao técnico acreditar que recuperou o saldo de um lote que acabou de vencer!
- **Comportamento esperado:**
  - Implementar gateway Socket.IO dedicado + `Clock` autoritativo (enviando `serverNowIso` no handshake/snapshot para calcular `serverOffsetMs`), catch-up por `lastSequence`, fila BullMQ idempotente com lock `FOR UPDATE`, geração estável de `idempotencyKey` por intenção de lance, códigos de erro distintos (`BID_IN_FLIGHT`, `SOCKET_DISCONNECTED`), e manutenção do escrow no KPI até o evento oficial `auction.settled` vindo do ledger real.

---

### ALTA

#### `A19-07` — Divergências de Defaults e Escalabilidade Monetária entre Wizard Passo 04D/04E e `/market` + `/training` (incremento, anti-sniping, piso `100k`/`50k`, teto `500M`, presets fixos `+500K/+2M/+5M` e `clubSlotLimit`)
- **Severidade:** `ALTA`
- **Camada:** `Domínio + UI`
- **Regra(s):** `AUC-BID-02`, `AUC-SNP-01`, `FIN-VAL-01`, `FIN-LED-03`, `TRN-EVO-01`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/[federationId]/market/_components/market-engine.ts:156, 362-375, 801-817`
  - `apps/web/app/app/federations/[federationId]/market/_components/auction-lot-drawer.tsx:167-172`
  - `apps/web/app/app/federations/new/market/_components/operations-types.ts:352, 378-386`
  - `apps/web/app/app/federations/[federationId]/training/_components/training-engine.ts:1244-1255, 1264-1269`
- **Comportamento atual:**
  1. **Defaults divergentes do Passo 04E:** `buildDefaultMarketPolicy` usa `minIncrementFixed: 250_000` (Wizard: `500_000`) e `antiSnipingWindowSec: 120` / `antiSnipingExtensionSec: 120` (2 min vs. Wizard `5 min` = `300s`).
  2. **Piso `100_000` e arredondamento `50_000` hardcoded em modo percentual (`market-engine.ts:364-368`):** `Math.max(100_000, Math.ceil((lot.currentBid * pct) / 100 / 50_000) * 50_000)` quebra federações com escalas monetárias menores (ex.: economia em milhares ou centenas, onde um jogador custa `1.000` e o incremento mínimo salta absurdamente para `100.000`!).
  3. **Teto `MARKET_MAX_BID_AMOUNT = 500_000_000` (`market-engine.ts:156`):** bloqueia lances acima de `500M` em economias de escala maior (o teto seguro validado na `A15` para `FIN-LED-03` é `1_000_000_000_000`).
  4. **Presets rápidos fixos no drawer (`auction-lot-drawer.tsx:167-172`):** hardcoda `+500K`, `+2M` e `+5M` sem considerar `effectiveIncrement` nem a escala da moeda da federação.
  5. **Default de vagas do CT divergente:** `training-engine.ts:1244-1255` hardcoda `clubSlotLimit: 5` (e `4` na federação `3`), enquanto o contrato validado na `A10` (`TRN-EVO-01`) define `1..6` com padrão `6` (removendo `null` / `"Sem limite"`).
- **Comportamento esperado:**
  - Ler todos os parâmetros de `Season.operationsConfig` (zero defaults paralelos), alinhar teto de lance ao limite seguro de `FIN-LED-03`, substituir o piso `100k`/`50k` por `Math.max(1, Math.ceil(currentBid * pct / 100))` e derivar os botões rápidos do drawer dinamicamente de `effectiveIncrement` (ver **`D4(c)`**).

---

#### `A19-08` — Acoplamento cruzado de rotas (`market/_components → training/_components`, `squad/_components`, `finances/_components`, `new/_shared`) e divergência entre siglas táticas de 16 papéis (`TacticalRoleCode`) e as 12 posições oficiais do PES 6
- **Severidade:** `ALTA`
- **Camada:** `UI + Domínio`
- **Regra(s):** `frontend.md`, `SQD-PLY-01`, `SQD-ELE-02`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/[federationId]/market/_components/market-engine.ts:5-16`
  - `apps/web/app/app/federations/[federationId]/market/_components/auction-filters-sidebar.tsx:34-40`
  - `apps/web/app/app/federations/[federationId]/market/_components/player-attributes.tsx:17-22`
  - `apps/web/app/app/federations/[federationId]/market/_components/player-skill-stars.tsx:5-6`
  - `apps/web/app/app/federations/[federationId]/market/_components/position-visuals.ts:2, 110-152`
  - `apps/web/app/app/federations/[federationId]/market/_components/auction-lot-drawer.tsx:28`
  - `apps/web/app/app/federations/[federationId]/market/_components/use-federation-market.ts:16`
  - `apps/web/app/app/federations/[federationId]/training/_components/training-engine.ts:868-1000`
- **Comportamento atual:**
  1. Sete arquivos de `market/_components/` importam diretamente de `_components/` de **4 outras rotas** (`training`, `squad`, `finances`, `new/finances` e `new/_shared`), violando `.claude/rules/frontend.md` (*"Reuso entre áreas não relacionadas sobe de nível"*). Como resultado, o bug de `Pes6Attributes` de `training-engine.ts` (`A19-03`) contaminou automaticamente toda a rota `/market`.
  2. `/market` filtra e exibe `TacticalRoleCode` (16 siglas de prancheta: `LB`, `RB`, `LWB`, `RWB`, `DMF`, `CMF`, `LMF`, `RMF`, `AMF`, `LWF`, `RWF`), enquanto o backend `Player` / `.opt` persiste as **12 posições oficiais PES 6** (`GK, SW, CB, SB, DM, WB, CM, SM, AM, WF, SS, CF` — `pes6-player.constants.ts:1-14`) combinadas com `favouredSide` (`S|O|B`) e `preferredFoot` (`R|L`). Sem alinhamento de contrato, o filtro `positions` em `AuctionFiltersSidebar` nunca dará match contra `Player.registeredPosition`/`playablePositions` reais!
  3. Nos seeds de `training-engine.ts:868-1000`, além de usar siglas fora do enum oficial (`DMF`, `RMF`, `AMF`, `LB`, `RB`, `LWF`, `RWF`), o clube `rma` tem **dois jogadores com camisa `#5` duplicada** (`Cannavaro` linha 905 e `Zidane` linha 908 — viola `SQD-ELE-02`).
- **Comportamento esperado:**
  - Promover constantes/tipos PES 6 oficiais (26 atributos `1–99`, 4 atributos `1–8`, 23 estrelas, 12 posições oficiais, `growthType`, formatadores de moeda e `CurrencyAmountInput`) para módulos compartilhados (`apps/web/types/pes6.ts`, `apps/web/lib/pes6-constants.ts`, `apps/web/lib/currency.ts`, `apps/web/components/currency-amount-input.tsx`).
  - Alinhar o filtro de posições do `/market` às 12 posições oficiais do PES 6 (ou mapear explicitamente via `favouredSide`), preservando o agrupamento por 4 setores (`GK/DEF/MID/FWD`).

---

#### `A19-09` — Contrato `/squad` ↔ `/training` ↔ `/market` desconectado: ausência de `growthType`, atributos `1–8`, salário/rodada e `playablePositions` nas fichas + falta de deep-link `?player=` e alerta de cancelamento de treino (`TRN-TRF-01`)
- **Severidade:** `ALTA`
- **Camada:** `UI + API`
- **Regra(s):** `TRN-POS-01`, `TRN-TRF-01`, `TRN-AGE-01`, `FIN-SAL-01`, `FIN-CAP-01`, `Premissa #8`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/[federationId]/squad/_components/squad-player-sheet.tsx:549-562`
  - `apps/web/app/app/federations/[federationId]/market/_components/auction-player-details.tsx:161-202`
  - `apps/web/app/app/federations/[federationId]/market/_components/player-auction-card.tsx:419-468`
  - `apps/web/app/app/federations/[federationId]/training/_components/training-session-sheet.tsx:218-231, 358-401`
  - `apps/web/app/app/federations/[federationId]/training/_components/training-squad-sidebar.tsx:157-487`
- **Comportamento atual:**
  1. `squad-player-sheet.tsx:559` direciona para `/training` sem `?player=<playerId>` (não pré-arma/seleciona o atleta no CT) e exibe o CTA mesmo se `trainingEnabled === false`.
  2. Nem `/market` (`AuctionPlayerDetails` / `PlayerAttributes`) nem `/training` (`TrainingSessionSheet`) exibem:
     - **`growthType`** (curva de desenvolvimento do `.opt` — Premissa #8 exige exibição explícita nas stats do jogador);
     - **Salário/rodada (`salary`)** nos cards/drawer de `/market` (informação crítica antes de dar lance ou propor compra quando há folha `FIN-SAL-01` e teto salarial `FIN-CAP-01`);
     - **4 atributos `1–8` reais** (`condition`, `consistency`, `weakFootFrequency`, `weakFootAccuracy`) + `injuryTolerance` (`A/B/C`) + `favouredSide` (`S/O/B`);
     - **`playablePositions` vs `registeredPosition`** e selo de atleta **emprestado (`isOnLoan`)** ou **na vitrine (`for_sale`/`for_loan`)** no `/training`.
  3. Não há aviso nem garantia contratual ligando a listagem/transferência/recall em `/market` e `/squad` ao cancelamento automático da sessão ativa de treino (`TRN-TRF-01`) preservando histórico concluído.
- **Comportamento esperado:**
  - Suportar `?player=<playerId>` em `/training` (pré-armando o atleta livre ou abrindo o inspector se já estiver em campo) e ocultar o CTA em `/squad` quando `trainingEnabled === false`.
  - Exibir `growthType`, atributos `1–8`, `injuryTolerance`, `favouredSide`, `playablePositions` e `salary`/rodada nas fichas de `/training` e `/market`.
  - Exibir aviso claro em modais de venda/troca/empréstimo/recall quando o atleta possuir treino ativo informando que a sessão em andamento será cancelada automaticamente (`TRN-TRF-01`).

---

#### `A19-10` — Inconsistências de Regra e UX no CT (`/training`): homologação manual bloqueando estação (`ready_to_claim`), *"Auto-Alocar Auxiliar"* escalando atacante no treino de Goleiro (e GK em Finalização), zero bloqueio de drills `GK` ↔ linha e `TrainingDeployDialog` sem fallback de aba
- **Severidade:** `ALTA`
- **Camada:** `Domínio + UI`
- **Regra(s):** `TRN-EVO-01`, `TRN-POS-01`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/[federationId]/training/_components/training-engine.ts:1375-1450, 1693-1715, 2212-2363, 2365-2455`
  - `apps/web/app/app/federations/[federationId]/training/_components/training-deploy-dialog.tsx:148-189, 419-466`
  - `apps/web/app/app/federations/[federationId]/training/_components/training-squad-sidebar.tsx:384-410`
- **Comportamento atual:**
  1. **Bug grave em `autoAssignAssistantDrill` (`training-engine.ts:2405-2433`) e ausência de guarda `GK` ↔ linha em `evaluateDrillEligibilityForPlayer` (`lines 1375-1450`):**
     - `autoAssignAssistantDrill` ordena atletas livres por `isIdealStationForPlayer`, mas se a estação livre for `goalkeeping` e não houver `GK` disponível, o loop cai no primeiro jogador de linha e **escala um atacante/zagueiro na estação de Goleiros para treinar `goalkeepingSkills +2` ou `goleiro_1x1`**! Da mesma forma, pode escalar um `GK` em `finishing` para desbloquear `artilheiro`!
     - `evaluateDrillEligibilityForPlayer` e `startTrainingSession` **nunca validam compatibilidade `GK` ↔ linha** — qualquer jogador de linha pode treinar `goleiro_1x1`/`goleiro_pegador_penalti`/`goalkeepingSkills` e qualquer `GK` pode treinar `artilheiro`/`linha_de_impedimento`/`drible_tatico`.
  2. **Sessão concluída (`ready_to_claim`) retém a estação parada até clique manual:** se o técnico não clicar em *"Aplicar Evolução"* antes do fechamento da próxima rodada, a estação fica bloqueada sem evoluir ninguém e a evolução concluída não reflete no `Player` nem na exportação `.opt` até o resgate manual (ver **`D1`**).
  3. **`TrainingDeployDialog` sem fallback automático de categoria:** quando `policy.allowStats === true` e o jogador selecionado já atingiu o cap nos drills de stats da estação (ou só é elegível para estrelas/posições), o modal abre na aba `stats` toda desabilitada em vez de selecionar automaticamente a primeira categoria com exercícios elegíveis.
  4. **`draggable` aninhado em `TrainingSquadSidebar:384` e `400`:** tanto o container do card quanto o ícone `GripVertical` filho possuem `draggable`, gerando handlers duplicados de drag start.
- **Comportamento esperado:**
  - Bloquear cruzamento indevido `GK` ↔ linha em drills/estrelas exclusivos de goleiro e de linha (alinhado a `TRN-POS-01`), corrigir `autoAssignAssistantDrill` para nunca alocar atletas incompatíveis e fechar o comportamento de conclusão automática vs. resgate manual (ver **`D1`**).
  - Auto-selecionar a primeira categoria elegível no `TrainingDeployDialog` e remover `draggable` duplicado na alça.

---

#### `A19-11` — Filtros, Busca e Ordenação fora da URL (`searchParams`), Bug de Precedência de Aba em `/training`, dessincronia do `MultiSelect` em `/market`, ausência de paginação/virtualização e botão `"Painel"` sem `selectFederation`
- **Severidade:** `ALTA`
- **Camada:** `UI`
- **Regra(s):** `estados-de-interface`, `frontend.md`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/[federationId]/training/_components/use-federation-training.ts:288-330`
  - `apps/web/app/app/federations/[federationId]/training/_components/training-header.tsx:167-177`
  - `apps/web/app/app/federations/[federationId]/market/_components/use-federation-market.ts:159-165, 353-372, 463-485`
  - `apps/web/app/app/federations/[federationId]/market/_components/auction-filters-sidebar.tsx:100-115, 466-475`
  - `apps/web/app/app/federations/[federationId]/market/_components/market-header.tsx:235-249`
- **Comportamento atual:**
  1. **Filtros fora da URL (`estados-de-interface.md`):**
     - Em `/training`, `searchQuery`, `positionFilter` e `availabilityFilter` vivem só em `useState` (perdem estado em F5 e não são compartilháveis). Além disso, `activeTab` (`use-federation-training.ts:293-301`) prioriza `liveQueryTab = searchParams.get("tab") ?? initialTab`, padrão já flagrado como frágil na `A17`/`A18`.
     - Em `/market`, apenas `?tab=` vai para a URL; `sortKey`, `query`, `sector`, `positions`, `overallRange`, `minBid`, `maxBid`, `preferredFoot`, `timeRemaining`, `specialSkills` e `onlyAffordable` vivem apenas em `useState`.
  2. **Dessincronia do `MultiSelect` ao resetar filtros (`auction-filters-sidebar.tsx:466-475`):** o `MultiSelect` recebe apenas `defaultValue={field.value}` sem `key` reativa; ao limpar filtros pela toolbar (`resetAllFilters`) ou pelo botão `"Resetar Filtros"` e reabrir a gaveta, as chips internas do `MultiSelect` podem ficar desatualizadas em relação ao estado real do formulário.
  3. **Sem paginação server-side / virtualização:** no `/market` real (principalmente nas abas *Leilões* e *Agentes Livres* com centenas/milhares de atletas de um `.opt`), renderizar tudo sem paginação cursor/offset nem virtualização degradará a performance (especialmente com molduras SVG/GPU por card).
  4. **Link `"Painel"` sem `selectFederation` (`training-header.tsx:171`, `market-header.tsx:241`):** navega direto para `<Link href="/app">` sem chamar `selectFederation(federationId)`, podendo exibir o dashboard de outra federação que estava ativa antes (mesmo bug encontrado na `A17`).
- **Comportamento esperado:**
  - Sincronizar aba, ordenação e filtros principais em `searchParams` (com limpeza ao trocar federação); adicionar paginação/virtualização server-side na Fase 6; garantir controle/reset limpo do `MultiSelect` em `AuctionFiltersSidebar`; e chamar `selectFederation(federationId, { navigateTo: "dashboard" })` nos botões `"Painel"`.

---

#### `A19-12` — Lacunas de Schema Prisma, Constraints SQL, Índices Parciais, Imutabilidade Append-Only e Outbox/BullMQ para `training`, `market` e `auction` (Fase 6)
- **Severidade:** `ALTA`
- **Camada:** `Banco + Domínio + API`
- **Regra(s):** `TRN-EVO-03`, `TRN-POS-01`, `TRN-TRF-01`, `TRN-AGE-01`, `MKT-TRF-01`, `MKT-TRF-02`, `MKT-LOA-01`, `AUC-BID-05`, `AUC-CON-01`, `AUC-LIQ-01`, `AUC-LIQ-02`, `migracoes-e-schema`
- **Arquivos e linhas:**
  - `packages/database/prisma/schema.prisma:644-709` (`Player` e `ClubPlayer`)
  - `docs/adr/0003-modelo-multi-temporada-clubes-permanentes-e-evolucao.md` (§5)
  - `docs/adr/0006-financeiro-continuo-mercado-exports-opt-e-timestamptz.md` (§2)
- **Comportamento atual:**
  1. **`players` sem `basePlayablePositions String[]`** (`schema.prisma:644-678`): prevista no ADR 0003 §5 para `TRN-POS-01`/`TRN-EVO-03`, mas ainda ausente do schema (precisa de backfill a partir de `playablePositions`).
  2. **`club_players.releaseClause BigInt?` residual** (`schema.prisma:693`): coluna obsoleta cujo recurso está fora do escopo (`MKT-TRF-02`, ADR 0006, `A10`, `A16`).
  3. **Tabelas da Fase 6 ainda inexistentes no `schema.prisma`** (necessitam nascer com `federationId`, `@db.Timestamptz(3)`, `version` e `CHECK`s/índices parciais SQL desde a 1ª migração):
     - **Treinos:**
       - `player_training_sessions` (`stationId` em `CHECK` das 6 estações, `category IN ('stats','special_skill','position')`, `cyclesCompleted >= 0 AND cyclesCompleted <= cyclesRequired`, índices únicos parciais garantindo **máx. 1 sessão ativa por `(seasonId, clubId, stationId)`** e **máx. 1 sessão ativa por `(seasonId, playerId)`**);
       - `player_progression_events` (**append-only com trigger SQL bloqueando `UPDATE`/`DELETE`/`TRUNCATE`**, `cause IN ('training_drill','natural_aging','retirement','admin_adjustment')`, `overallBefore`/`overallAfter` em `1..99`, `deltasJson`);
       - `player_season_snapshots` (`@@unique([seasonId, playerId])`, `overall 1..99`, `age 15..46`, `isRetired`).
     - **Mercado & Leilões:**
       - `transfer_windows` (`isEmergency`, `reason?`, `status`, `opensAt`/`closesAt` `@db.Timestamptz(3)`, `openCompetitionId`/`openRound`/`closeCompetitionId`/`closeRound`, `CHECK` anti-inversão);
       - `auctions` (`startingBid >= 1` ou `>= 0` conforme política, `reservePrice?`, `minIncrement >= 1`, `currentBid >= 0`, `status`, `approvalStatus`, `endsAt @db.Timestamptz(3)`, `sequence`, `version`, índice único parcial garantindo **máx. 1 leilão pendente/ativo por `(seasonId, playerId)`**);
       - `auction_bids` (`@@unique([federationId, idempotencyKey])`, `amount > 0`, `@@index([auctionId, createdAt])`);
       - `transfer_proposals` (`type IN ('sale','loan','swap')`, `parentProposalId?`, `cashAmount >= 0`, `cashDirection`, `loanDurationRounds?`, `status`, `approvalStatus`, `expiresAt @db.Timestamptz(3)`, `@@unique([federationId, idempotencyKey])`, `version`) e `transfer_proposal_items` (`proposalId`, `playerId`, `fromClubId`, `toClubId`, `CHECK (fromClubId <> toClubId)`).
- **Comportamento esperado:**
  - Incluir todas essas tabelas, `CHECK`s, triggers append-only e índices únicos parciais no desenho de migração da Fase 6 em `docs/ai/plano-conserto.md`, além de adicionar `basePlayablePositions` e planejar a remoção/desativação segura de `club_players.releaseClause`.

---

### MÉDIA

#### `A19-13` — Bugs pontuais de UI, Acessibilidade, Formatação de Tempo/Fuso e Labels em `/training` e `/market`
- **Severidade:** `MÉDIA`
- **Camada:** `UI`
- **Regra(s):** `PLT-TIM-01`, `estados-de-interface`, `frontend.md`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/[federationId]/training/_components/training-pitch-svg.tsx:44-103`
  - `apps/web/app/app/federations/[federationId]/training/_components/training-board-view.tsx:31-38`
  - `apps/web/app/app/federations/[federationId]/market/_components/market-page-shell.tsx:214-215, 266, 293`
  - `apps/web/app/app/federations/[federationId]/market/_components/market-header.tsx:314, 480-496`
  - `apps/web/app/app/federations/[federationId]/market/_components/auction-lot-drawer.tsx:76-78, 249-252`
  - `apps/web/app/app/federations/[federationId]/market/_components/market-engine.ts:242-251, 747`
  - `apps/web/app/app/federations/[federationId]/market/_components/player-auction-card.tsx:160-165`
  - `apps/web/app/app/federations/[federationId]/market/_components/auction-countdown.tsx:48-74`
- **Comportamento atual:**
  1. **IDs SVG estáticos em `TrainingPitchSvg:44-103`:** `ct-turf-stripes`, `ct-tactical-grid`, `ct-floodlight-*` são strings fixas sem `useId()` (colidem se o componente for montado em duplicidade ou em transições animadas).
  2. **Data de auditoria em UTC cru sem fuso nem horário (`training-board-view.tsx:31-38`):** `formatAuditDatePtBr` fatia `isoString.slice(0, 10)` diretamente em UTC — pode exibir o dia errado em `America/Sao_Paulo` e omite `HH:mm` (`PLT-TIM-01`).
  3. **Acessibilidade de alertas e headings em `/market`:** `market-page-shell.tsx:214-215` usa `role="status"` mesmo quando `feedback.tone === "tertiary"` (erros deveriam usar `role="alert"` + `aria-live="assertive"`); e `market-page-shell.tsx:266` (`<h2 className="sr-only">Lotes em leilão</h2>`) + `line 293` (`<h2>` no empty state) criam títulos redundantes no mesmo nível semântico.
  4. **Countdown fictício de janela em regimes sem prazo (`market-header.tsx:480-496`):** `<AuctionCountdown>` sempre renderiza no KPI 4 mesmo sob `always_open` ou janela `"manual"` sem data de fechamento definida (`closesAt = null`), quando deveria exibir `"Sem prazo (Sempre aberto)"` ou `"Aberta manualmente"`.
  5. **Anti-sniping exibindo `+0 min` e `Lote #${lot.sequence}` enganoso:** `Math.round(extensionSec / 60)` (`market-engine.ts:747`, `market-header.tsx:314`, `auction-lot-drawer.tsx:250`) exibe **`+0 min`** para extensões `< 30s` (ou arredonda 90s para `2 min`), quando deveria formatar em segundos/minutos exatos; e `auction-lot-drawer.tsx:249` mostra `Lote #${lot.sequence}`, misturando o contador de eventos WebSocket `sequence` (que muda a cada lance!) com o número do lote.
  6. **`setState` durante render & timers multiplicados:** `auction-lot-drawer.tsx:76-78` (`setCachedLot`) e `player-auction-card.tsx:163` (`setPriceTracker`) chamam `setState` sincronamente no corpo do render; e cada instância de `AuctionCountdown` (`line 60`) cria um `setInterval(1000)` isolado (com dezenas de lotes na tela, um ticker compartilhado por contexto/store sincronizaria todos os relógios sem drift entre cards).
- **Comportamento esperado:**
  - Usar `useId()` em `TrainingPitchSvg`; formatar datas com `Intl.DateTimeFormat('pt-BR', { timeZone: federation.timezone })`; corrigir `role="alert"` em erros, formatação de segundos/minutos de anti-sniping, exibição de `windowEndsAt = null`, label estável do lote e compartilhamento de ticker de 1s.

---

#### `A19-14` — Bugs de Lógica Menores & Dados Mortos/Inconsistentes nos Engines de `/training` e `/market`
- **Severidade:** `MÉDIA`
- **Camada:** `Domínio`
- **Regra(s):** `SQD-ELE-02`, `TRN-EVO-01`, `AUC-RT-01`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/[federationId]/training/_components/training-engine.ts:138, 905-908, 1484, 1756-1766, 2002`
  - `apps/web/app/app/federations/[federationId]/market/_components/market-engine.ts:327-337, 716-718`
- **Comportamento atual:**
  1. **`squadIntensityPercent` mostra 28% com 0 jogadores treinando (`training-engine.ts:1758`):** `Math.round(28 + (active.length / 6) * 58 + acceleratedBonus)` começa em `28%` mesmo com o CT completamente vazio (`0/6`).
  2. **`staminaLoad` é campo morto (`training-engine.ts:138, 1484`):** gerado, salvo no `sessionStorage` e validado no Zod, mas **nunca exibido nem utilizado** em nenhuma regra ou componente.
  3. **`isCurrentUser: true` gravado estaticamente no `AuctionBidRecord` (`market-engine.ts:716`):** grava identidade do visualizador dentro do objeto de lance em vez de derivar de `bid.bidderClubId === userClubId` (em um ambiente real multi-usuário via WebSocket, outros clientes receberiam o flag invertido).
  4. **`getLotEffectiveStatus` ignora `policy.antiSnipingEnabled` (`market-engine.ts:327-337`):** classifica `closing_soon` comparando apenas com `lot.antiSnipingWindowSec` mesmo quando anti-sniping estiver desligado (`0` ou `false`).
  5. **`auditLog` truncado em 60 entradas e IDs acoplados a `version` local (`training-engine.ts:1866, 2002`):** no backend real, `audit_logs` e `player_progression_events` devem usar UUIDv7/UUIDv4 e paginação real, nunca truncamento em 60 itens.
- **Comportamento esperado:**
  - Calcular intensidade do CT partindo de `0%` quando não houver sessões ativas (ou exibir apenas ocupação real das estações); remover `staminaLoad` morto; derivar `isCurrentUser` sempre de `bidderClubId === viewerClubId` na camada de apresentação; e usar threshold explícito de urgência independente de `antiSnipingEnabled`.

---

#### `A19-15` — Tratamento Incompleto de Papéis sem Clube (`owner`/`admin` gestor, `commissioner` leitor e `spectator`) em `/training` e `/market` (`FIN-AUT-01`, `MKT-AUT-01`, `SQD-AUT-01`)
- **Severidade:** `MÉDIA`
- **Camada:** `UI + API`
- **Regra(s):** `FIN-AUT-01`, `MKT-AUT-01`, `SQD-AUT-01`, `FED-MEM-09`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/[federationId]/training/_components/training-page-shell.tsx:314-340`
  - `apps/web/app/app/federations/[federationId]/market/_components/market-header.tsx:338-455`
  - `apps/web/app/app/federations/[federationId]/market/_components/auction-lot-drawer.tsx:161-165, 470-505`
- **Comportamento atual:**
  1. Em `/training`, se o `owner`/`admin` não comandar um clube (`activeClub === null`, permitido por `FED-MEM-09`), `training-page-shell.tsx:314-340` bloqueia a tela inteira com *"Assuma um Clube para Comandar o CT"*, impedindo que o organizador inspecione treinos dos clubes ou gerencie a evolução/aposentados da federação.
  2. Em `/market`, `market-header.tsx:338-455` assume sempre que o visualizador tem clube vinculado e exibe KPIs financeiros falsos (`€ 85M` livres / `€ 0` reservado) para `owner`/`admin`/`commissioner` sem clube e para `spectator`, sem diferenciar modo gestor (painel administrativo) de modo espectador (vitrine somente leitura sem botões de lance).
- **Comportamento esperado:**
  - Em `/training`, liberar seletor de clube (somente leitura ou gestão conforme `SQD-AUT-01`) para `owner`/`admin` sem clube, e modo somente leitura claro para espectadores/comissários sem clube.
  - Em `/market`, ocultar os KPIs pessoais de caixa/escrow quando o usuário não tiver clube vinculado (exibindo resumo administrativo para `owner`/`admin` ou estado *"Modo Observador — sem clube vinculado"* para espectador/comissário), mantendo o bloqueio explícito de lances/propostas sem clube.

---

#### `A19-16` — Testes de `/training` e `/market` fora do `pnpm test` (`apps/web/package.json`), Testes Cristalizando Regras Revogadas e Zero Cobertura de Hooks/Stores/Modais
- **Severidade:** `MÉDIA`
- **Camada:** `Testes`
- **Regra(s):** `testing-mandatory`, `padroes-de-teste`
- **Arquivos e linhas:**
  - `apps/web/package.json:6-12`
  - `apps/web/app/app/federations/[federationId]/training/_components/training-engine.test.ts:81-94, 108-127, 241-355`
  - `apps/web/app/app/federations/[federationId]/market/_components/market-engine.test.ts:310-375, 420-436`
- **Comportamento atual:**
  1. `apps/web/package.json` não define script `"test"`, portanto `training-engine.test.ts`, `market-engine.test.ts` e `wavy-border-geometry.test.ts` **nunca executam** no `pnpm test` do Turborepo (mesma lacuna sistêmica flagrada em `A17`/`A18`).
  2. `training-engine.test.ts` valida e cristaliza comportamentos revogados: armadilha `"PES 6 Vanilla"` (`lines 81-94`), `accelerateTrainingSession` cortado do MVP (`lines 108-127, 299-325`) e `calendar_week`; e **não testa** `training-store.ts` (motivo pelo qual o bug `.config` de `A19-01` nunca foi pego!).
  3. `market-engine.test.ts` cristaliza o piso hardcoded `100_000`/`50_000` em modo percentual (`lines 310-360`) e o bloqueio `WINDOW_CLOSED` sobre leilão já em andamento (`lines 420-436`).
  4. Zero testes para `use-federation-training.ts`, `use-federation-market.ts`, `TrainingDeployDialog`, `AuctionLotDrawer` e `AuctionFiltersSidebar`, e nenhum teste cita os IDs do catálogo (`TRN-*`, `MKT-*`, `AUC-*`).
- **Comportamento esperado:**
  - Integrar todos os testes de `apps/web` ao `pnpm test` via Turborepo, atualizar/reescrever as suítes sobre os contratos reais da Fase 6 citando os IDs de regra (`TRN-EVO-01`, `TRN-POS-01/02`, `TRN-AGE-01`, `MKT-TRF-01/02`, `AUC-BID-01..05`, `AUC-SNP-01`, `AUC-LIQ-01/02`) e adicionar testes de concorrência real no backend (`AUC-CON-01`).

---

### BAIXA

#### `A19-17` — Higiene Menor: referência a arquivo de rascunho local, `formatRelativeBidTime` sem dias (`>= 24h`), timestamps sintéticos de 2026 e divergência de padding entre layouts irmãos
- **Severidade:** `BAIXA`
- **Camada:** `UI`
- **Regra(s):** `frontend.md`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/[federationId]/market/_components/wavy-border-geometry.ts:2`
  - `apps/web/app/app/federations/[federationId]/market/_components/market-engine.ts:242-251`
  - `apps/web/app/app/federations/[federationId]/training/_components/training-engine.ts:1540-1706`
  - `apps/web/app/app/federations/[federationId]/market/layout.tsx:1-5` vs `apps/web/app/app/federations/[federationId]/training/page.tsx:31`
- **Comportamento atual:**
  1. `wavy-border-geometry.ts:2` referencia `exemplo/image/image.png` (arquivo fora da documentação viva).
  2. `formatRelativeBidTime` (`market-engine.ts:242-251`) para em horas (`há 72h`) em vez de exibir dias (`há 3d`) em leilões longos (24h–72h, padrão do Wizard).
  3. `market/layout.tsx` aplica `py-4` enquanto `training/page.tsx` delega `pt-4` ao shell interno (leve desalinhamento vertical entre rotas irmãs).
- **Comportamento esperado:**
  - Limpar o comentário de rascunho, adicionar faixa de dias em `formatRelativeBidTime` e padronizar espaçamento de topo entre as rotas da federação na integração da Fase 6.

---

## 4. Acoplamentos Cruzados com Outras Seções

- **`A19 ↔ A02` (Dashboard, Header HUD & Catálogo):** substituir `finance-store.ts` (também lido pelo Header HUD e `/app`) e `deriveMarketWindowStatus` (`"open"` fixo) pelo estado real de `transfer_windows` + `ClubFinancialAccount`, adicionando atalho do Dashboard para a **Janela de Emergência** e pendências de aprovação do mercado (`MKT-TRF-02`).
- **`A19 ↔ A03` (Option File & `Player`):** reutilizar a estrutura real `attributes99` (`1..99`, 26 chaves) + `attributes8` (`1..8`, 4 chaves incluindo `consistency`) + `growthType` + `basePlayablePositions` + `calculatePes6Overall`, garantindo exportação `.opt` fiel de atributos, estrelas e novas posições (`TRN-EVO-02`, `TRN-POS-01`).
- **`A19 ↔ A08` & `A15` (Finanças & Tesouraria):** respeitar `FIN-VAL-01` (`ovrReferenceValueEnabled` desligado = zero valores hardcoded, piso `0` livre em vendas diretas/agentes livres), `FIN-SAL-01` (salário visível nos cards/drawer do mercado e avanço de treinos sincronizado ao fechamento de rodada isolado por divisão), `FIN-CAP-01` (`salaryCapAmount` + `negativeBalanceMode` no mercado), `FIN-ESC-01` (escrow real em lances e propostas aceitas aguardando admin, retido até liquidação efetiva) e teto monetário `<= 1_000_000_000_000` (`FIN-LED-03`).
- **`A19 ↔ A10` (Wizard Passo 04D/04E):** alinhar 100% da leitura de `Season.operationsConfig` (removendo Aceleração do MVP, `calendar_week`, armadilha `"vanilla"`, `releaseClause`, piso `100k`/`50k` e defaults `250k`/`2min`), implementando no `/market` os locais operacionais mapeados na `A10` (janelas futuras/manuais, Janela de Emergência nativa, fila de aprovação `owner`/`admin` e pool de aposentados).
- **`A19 ↔ A11` & `A14` (Deploy & Sala de Draft):** respeitar trava de draft pendente/ativo (`DraftSession.status IN ('live', 'paused')`) bloqueando `/training` e `/market` até o fim do draft, e honrar `surplusPolicy` (`free_agents` | `admin_pool`, simplificado na Decisão #4b) configurado no Passo 05.
- **`A19 ↔ A16` (Elenco & Vitrine `/squad`):** eliminar o acoplamento `market/_components → squad/_components` promovendo tipos PES 6 compartilhados, passar `?player=<playerId>` no CTA `"Ir ao CT"` (ocultando se `trainingEnabled = false`), reconciliar `SquadGamePlan` e cancelar treino ativo (`TRN-TRF-01`) automaticamente em toda venda, troca, empréstimo ou recall.
- **`A19 ↔ A18` (Central de Jogos `/matches`):** conectar o fechamento automático oficial da rodada por divisão (`competition_rounds`, `MAT-PRZ-01`) ao avanço dos treinos (`closed_round`, `TRN-EVO-01`) e à abertura/fechamento de janelas por `competition_round` (`MKT-TRF-02`).

---

## 5. Dúvidas de Produto Específicas da `A19`

> Nenhuma das perguntas abaixo repete as 26 premissas já fechadas na Seção 3 de `docs/ai/plano-micro-auditoria.md` nem as decisões já validadas na `A10` (toggle mestre único `trainingEnabled`, 6 estações `1..6`, `maxAttributeCap 85..99` sem corte retroativo, sem aceleração no MVP, `closed_round` por divisão, `MKT-TRF-02`, `MKT-AUT-01`, `MKT-LOA-01`, sem `releaseClause`).

1. **`D1` — Conclusão de Sessão no CT (Automática vs. Resgate Manual) & Barreira `GK` ↔ Linha em Drills/Estrelas (`A19-04`, `A19-10`, `TRN-EVO-01`, `TRN-POS-01`):**
   - **(a) Aplicação automática vs. resgate manual (`ready_to_claim`):** quando uma sessão atinge `cyclesCompleted === cyclesRequired` no fechamento oficial da rodada da divisão (`closed_round`):
     - **Opção A (Recomendada):** aplicar a evolução **automaticamente** na mesma transação do fechamento da rodada (atualizando `Player`, gravando `player_progression_events`, recalculando `overall`, **liberando a estação imediatamente** para a próxima rodada e notificando o técnico com card/resumo de evolução concluída — evitando perder rodadas ou exportar `.opt` desatualizado por esquecer de clicar).
     - **Opção B:** manter o estado intermediário `ready_to_claim` exigindo clique manual do técnico em *"Aplicar Evolução"* para efetivar os ganhos e liberar a estação.
   - **(b) Barreira `GK` ↔ jogadores de linha em atributos e estrelas especiais:** confirmamos impedir que jogadores de linha treinem na estação **Goleiros** (`goalkeepingSkills`, `goleiro_1x1`, `goleiro_pegador_penalti`) e impedir que goleiros treinem drills/estrelas estritamente ofensivos/de linha (ex.: `artilheiro`, `matador_1x1`, `drible_tatico`, `linha_de_impedimento`), corrigindo também o *"Auto-Alocar Auxiliar"* para só sugerir combinações válidas?

2. **`D2` — Escala de Ciclos no Treino de Posições (`TRN-POS-02`) & Cadência do Envelhecimento/Evolução Natural `growthType` (`TRN-AGE-01`):**
   - **(a) Pesos de distância posicional (`TRN-POS-02`) nas 6 estações físicas:** multiplicados pelo `trainingDurationMultiplier` (`0.5 | 1 | 2`) da federação, a distância é medida a partir da posição mais próxima que o atleta já possui em `playablePositions` (sempre entre as 11 posições de linha PES 6, com `GK` bloqueado):
     - **Mesmo setor / adjacente** (ex.: `CF ↔ SS/WF`, `CM ↔ DM/AM/SM`, `CB ↔ SW/SB`, `SB ↔ WB`): **3 rodadas** base;
     - **Setor vizinho** (`DEF ↔ MID` ou `MID ↔ FWD`, ex.: `CB → DM`, `AM → SS`, `SM → WF`, `WB → SM`): **5 rodadas** base;
     - **Setor oposto** (`DEF ↔ FWD`, ex.: `CF → CB`, `SW → WF`): **8 rodadas** base.
     *(Mapeamento nas 6 estações existentes: `CF/SS` → Finalização; `WF/SM` → Drible & 1×1; `CM/AM/DM` → Rondo & Armação; `SB/WB` → Velocidade & Físico; `CB/SW` → Bloco Defensivo.)* Essa escala `3 / 5 / 8` rodadas base está equilibrada?
   - **(b) Quando o envelhecimento natural (`+1 ano`), curva `growthType` e aposentadoria (`TRN-AGE-01`) rodam:** confirmamos executar a evolução/declínio natural etário + `+1 ano` + aposentadoria (com retorno à pool do admin) **1× por temporada na virada de temporada (`CloseSeason → StartNextSeason`)** — gerando `player_season_snapshots` e `player_progression_events` — enquanto as 6 estações do CT atuam como evolução ativa **rodada a rodada** durante a temporada? Ou deseja também micro-evoluções naturais ao longo das rodadas?

3. **`D3` — Arquitetura de 4 Abas do `/market` na Fase 6 (`A19-02`, `MKT-TRF-01/02`, `MKT-LOA-01`, `MKT-AUT-01`):**
   Propomos estruturar `/market` em **4 abas principais** (substituindo o layout atual só-leilões):
   1. **`Leilões`** (sub-filtros: *Abertos*, *Meus Lances*, *Minhas Vendas*, *Observação* + botão *"Listar em Leilão"* respeitando `auctionOpenerRole`);
   2. **`Propostas & Trocas`** (*Recebidas*, *Enviadas*, *Empréstimos Ativos* com botão de recall quando `loanOriginCanRecall`, + botão *"Nova Proposta"* suportando venda em dinheiro, empréstimo, troca N×M e jogador + dinheiro, cadeia de contrapropostas e status de aprovação/escrow);
   3. **`Agentes Livres`** (atletas sem clube liberados segundo `surplusPolicy`: contratação direta em janela aberta sob `free_agents`, ou indicação de leilão sob `auction_pool`);
   4. **`Gestão do Mercado`** *(exclusiva de `owner` e `admin`, `MKT-AUT-01`)*: fila de aprovação de listagens de leilão e propostas diretas aceitas, gestão de **Janelas de Transferência** (criar/editar futuras, abrir/fechar manuais e **Janela de Emergência nativa** com motivo obrigatório em `audit_log`) e **Pool do Admin / Aposentados** (`excluded` + retornados de `TRN-AGE-01` para liberar ou leiloar).
   - Essa divisão em 4 abas atende bem aos fluxos esperados ou prefere reagrupar alguma aba (ex.: juntar *Empréstimos* separado)?

4. **`D4` — Regras de Borda de Leilões, Reserva Oculta, Agentes Livres (`free_agents`), Incremento Percentual e Reserva de Vaga no Elenco (`A19-05`, `A19-07`, `AUC-BID-02/04`, `FIN-VAL-01`):**
   - **(a) Reserva oculta (`auctionHiddenReserveEnabled`) não atingida:** quando `owner`/`admin` define `reservePrice` oculto e o leilão encerra com lances, mas todos abaixo de `reservePrice`, confirmamos que **nenhuma venda é efetivada** (escrow integralmente devolvido, atleta permanece no vendedor/pool e o card exibe *"Reserva não atingida"* sem revelar o valor exato)?
   - **(b) Contratação direta de Agente Livre (`surplusPolicy: "free_agents"`):**
     - **Opção A (Recomendada):** contratação direta imediata em janela aberta (por ordem de chegada, transação atômica com lock `FOR UPDATE`, respeitando `< 32` atletas, teto salarial e `maxIncomingPerWindow`), custando o valor da Tabela OVR quando ativa (ou `minTransferPriceFixedAmount`, inclusive **`0` livre**, quando Tabela OVR desligada — `FIN-VAL-01`).
     - **Opção B:** mesmo sob `free_agents`, exigir abertura de mini-leilão curto ou fila/aprovação admin para evitar corrida de *"quem clica primeiro"*.
   - **(c) Incremento percentual (`AUC-BID-02`) e botões rápidos do Drawer:** confirmamos remover o piso hardcoded `100_000` / arredondamento `50_000` (usando `Math.max(1, Math.ceil(currentBid * pct / 100))` compatível com qualquer escala monetária) e derivar os 4 botões rápidos do drawer dinamicamente de `effectiveIncrement` (**`Mínimo`**, **`+1×`**, **`+3×`**, **`+5×`**) em vez de `+500K / +2M / +5M` fixos?
   - **(d) Reserva de vaga de elenco (`<= 32`) e limite da janela durante disputas simultâneas (`AUC-BID-04`, `SQD-ELE-01`):** confirmamos que ao dar um lance (ou aceitar proposta) o servidor valida **`elencoAtual + leiloesQueLidero + propostasAceitasEmEscrow <= 32`** (e analogamente para `maxIncomingPerWindow`) para impedir estouro de 32 atletas caso o clube vença múltiplos lotes simultâneos?

5. **`D5` — Cancelamento de Leilão pelo Vendedor & Conflito de Interesse na Aprovação de Negócios (`A19-02`, `A19-05`, `MKT-AUT-01`):**
   - **(a) Cancelamento de leilão listado por clube (`my_sales`):** confirmamos que o técnico vendedor pode cancelar sua listagem **somente enquanto houver `0` lances** — após o 1º lance, o lote é irrevogável pelo vendedor, cabendo cancelamento excepcional apenas a `owner`/`admin` com motivo obrigatório em `audit_log` e devolução imediata de escrow?
   - **(b) Conflito de interesse em `admin_after_accept` / `members_with_approval` (`MKT-AUT-01`):** seguindo o mesmo princípio validado na `A18` (`MAT-AUT-01`), se um `admin` for parte (comprador ou vendedor) de uma proposta direta ou listagem sujeita à aprovação administrativa, confirmamos bloquear auto-aprovação exigindo aprovação de outro `owner`/`admin` neutro (permitindo apenas ao `owner` único da federação destravar com selo explícito de **auto-aprovação** em `audit_log`)?

---

## 6. Decisões Validadas

> **Validado pelo dono do produto em 2026-12-23.** Todas as diretrizes abaixo entram como especificação fechada para o `docs/ai/plano-conserto.md`, compõem a **Premissa #27** do plano mestre, **retificam explicitamente `A11` / Premissa #19** quanto à simplificação de `surplusPolicy` para 2 modos (`free_agents | admin_pool`), e atualizam `docs/ai/catalogo-de-regras.md`, `docs/ai/produto-e-dominio.md` e `.agents/rules/domain-pes6-legacy.md`.

### 1. `D1` + Adendo + `Q1`/`Q2` — Conclusão Automática no CT, Catálogo Declarativo Global `GK ↔ Linha`, Drills Temáticos Puros e Treino dos 4 Atributos `1–8` (`A19-03`, `A19-04`, `A19-10`, `TRN-EVO-01`, `TRN-POS-01`)

- **(a) Aplicação automática de evolução no fechamento oficial da rodada (`TRN-EVO-01`):** quando uma sessão de treino atinge `cyclesCompleted === cyclesRequired` no fechamento oficial da rodada da liga/divisão do clube (`closed_round`), a evolução (atributos `1–99`, atributos `1–8`, estrela especial ou nova posição jogável) é **aplicada automaticamente dentro da mesma transação atômica**:
  - atualiza o estado materializado em `Player` (com recálculo determinístico via `calculatePes6Overall`, nunca reduzindo retroativamente atributos que já começaram acima de `maxAttributeCap`), grava registro append-only em `player_progression_events` e **libera imediatamente a estação do CT** para o técnico alocar o próximo atleta na rodada seguinte (eliminando o estado intermediário `ready_to_claim` bloqueante);
  - gera notificação e resumo consolidado das evoluções concluídas na rodada;
  - mantém o `.opt` exportado para a rodada seguinte sempre 100% sincronizado com os ganhos conquistados.

- **(b) Barreira `GK ↔ Linha` e Catálogo Declarativo Global no Domínio (sem configuração por federação):**
  - **Escopo único da restrição:** aplica-se exclusivamente na fronteira **`GK ↔ Jogadores de Linha`**. Não existem restrições artificiais cruzadas entre posições de linha (qualquer jogador de linha pode treinar qualquer atributo ou estrela que não seja exclusivo de `GK`).
  - **Arquitetura no código:** modelar a elegibilidade como **catálogo declarativo centralizado na camada de domínio** (regra global do motor do jogo — **nunca** criar colunas de configuração por federação no banco nem opções de edição para admins de liga na UI, e sem `if`/`else` espalhados pelos casos de uso). Cada item do catálogo (atributos `1–99`, atributos `1–8` e estrelas especiais) possui **duas propriedades independentes**:
    1. **`eligibility`: `'gk_only' | 'outfield_only' | 'both'`** — controla quem tem permissão para treinar manualmente aquele atributo/estrela;
    2. **`allowAutoAllocateForGK`: `boolean`** — marcada como **`true` exclusivamente para os drills do núcleo da Estação Goleiros** e **`false` para todos os demais treinos liberados manualmente para `GK`** (bola parada, passe, físico, escala `1–8` e estrelas `Penalties`/`Passing`), garantindo que o *"Auto-Alocar Auxiliar"* permaneça estritamente conservador (aloca `GK`s apenas na Estação Goleiros e nunca aloca jogadores de linha nessa estação; qualquer treino extra em goleiro é sempre decisão manual do técnico).
  - **Regra em 3 camadas:**
    1. **Camada 1 — Treino de Posição (`TRN-POS-01`, barreira 100% rígida):** `GK` nunca pode treinar posições de linha e jogadores de linha nunca podem treinar `GK`.
    2. **Camada 2 — Estação Goleiros e habilidades exclusivas de `GK` (`gk_only`):** nenhum jogador de linha pode ser alocado na Estação Goleiros, nem treinar `goalkeepingSkills` ou as estrelas `goleiro_pegador_penalti` (*Penalty Stopper*) e `goleiro_1x1` (*1-on-1 Stopper*).
    3. **Camada 3 — Classificação completa dos 26 atributos `1–99` e 23 estrelas especiais:**
       - **Atributos `1–99` (26 atributos — partição exata `1 + 7 + 12 + 6 = 26`):**
         - *Exclusivo de `GK` (`gk_only`, `allowAutoAllocateForGK: true` — 1):* `goalkeepingSkills` (*Goal Keeping Skills*).
         - *Núcleo de `GK` (`both`, treinados na Estação Goleiros com `allowAutoAllocateForGK: true` para `GK`; jogadores de linha treinam em suas estações próprias — 7):* `defense`, `response`, `agility`, `jump`, `balance`, `mentality` e `teamwork`.
         - *Liberados manualmente para `GK` fora da Estação Goleiros (`both`, `allowAutoAllocateForGK: false` — 12):* `freeKickAccuracy`, `curling`, `shotPower`, `shotAccuracy`, `shortPassAccuracy`, `shortPassSpeed`, `longPassAccuracy`, `longPassSpeed`, `technique`, `topSpeed`, `acceleration` e `stamina`.
         - *Bloqueados para `GK` (`outfield_only`, `allowAutoAllocateForGK: false` — 6):* `attack`, `dribbleAccuracy`, `dribbleSpeed`, `shotTechnique`, `header` e `aggressiveness`.
       - **Estrelas Especiais (23 estrelas — partição exata `2 + 2 + 19 = 23`):**
         - *Exclusivas de `GK` (`gk_only`, `allowAutoAllocateForGK: true` — 2):* `goleiro_pegador_penalti` (*Penalty Stopper*) e `goleiro_1x1` (*1-on-1 Stopper*).
         - *Liberadas manualmente para `GK` (`both`, `allowAutoAllocateForGK: false` — 2):* `penaltis` (*Penalties*) e `passador` (*Passing*).
         - *Bloqueadas para `GK` (`outfield_only`, `allowAutoAllocateForGK: false` — 19):* `drible`, `drible_tatico`, `posicionamento`, `reacao`, `criador_jogadas`, `artilheiro`, `matador_1x1`, `pivo`, `posicionamento_linha`, `chute_media_distancia`, `lado_campo`, `centro`, `passe_de_primeira`, `chute_de_tres_dedos`, `marcacao`, `carrinho`, `cobertura`, `linha_de_impedimento` e `arremesso_longo`.
  - **Reorganização em Drills Temáticos Puros (`Q2`, Opção A):** manter o formato imersivo de drills temáticos nas 6 estações físicas, porém **reorganizados para nunca misturar atributos `both` com `outfield_only`**:
    - a **Estação Goleiros** oferece drills puros cobrindo todos os `1 + 7` atributos do núcleo `GK` (`allowAutoAllocateForGK: true`);
    - os `12` atributos manuais liberados para `GK` ficam em drills puros sem nenhum atributo `outfield_only` (ex.: `shotAccuracy` em *Bola Parada / Pênaltis & Faltas*, `technique` em *Domínio & Passe Curto*, todos com `allowAutoAllocateForGK: false`);
    - atributos `outfield_only` ficam em drills próprios de linha (bloqueados para `GK`).

- **(c) Treino dos 4 Atributos de Escala `1–8` & Imutabilidade de `Injury Tolerance` (`Q1`):**
  - **Todos os 4 atributos `1–8` do PES 6** (`condition`, `consistency`, `weakFootAccuracy`, `weakFootFrequency`) passam a ser oficialmente treináveis no CT como **drills individuais dedicados de alto custo**, habilitados automaticamente pela chave existente **`trainingAllowStats`** no Passo 04D (sem novo toggle no Wizard).
  - **Ganho e teto:** cada ciclo completo concede estritamente **`+1` ponto**, respeitando o teto máximo **`8`** (atletas que já possuem valor `8` ficam bloqueados naquele drill).
  - **Duração base (multiplicada por `trainingDurationMultiplier` — `0.5 | 1 | 2`):**
    - **`Condition / Fitness` (`condition`)**: **`6` rodadas base**;
    - **`Consistency` (`consistency`)**: **`6` rodadas base** (permite amadurecer jovens promessas sem inflacionar OVR facilmente);
    - **`Weak Foot Accuracy` (`weakFootAccuracy`)**: **`5` rodadas base**;
    - **`Weak Foot Frequency` (`weakFootFrequency`)**: **`4` rodadas base**.
  - **Elegibilidade `GK ↔ Linha`:** todos os 4 atributos `1–8` possuem `eligibility: 'both'` e **`allowAutoAllocateForGK: false`** (escolha manual para `GK`, sem alocação automática fora da Estação Goleiros).
  - **`Injury Tolerance` (`A | B | C`):** permanece **estritamente imutável / não treinável no CT**, preservando o traço físico/biológico original do atleta no `.opt`.

---

### 2. `D2` — Pesos de Distância no Treino de Posições (`TRN-POS-02`) & Cadência do Envelhecimento `growthType` (`TRN-AGE-01`)

- **(a) Escala de ciclos por distância posicional (`TRN-POS-02`):** multiplicada por `trainingDurationMultiplier` (`0.5 | 1 | 2`) e sempre calculada a partir da **posição mais próxima já presente em `playablePositions`** (entre as 11 posições de linha PES 6, com `GK` bloqueado por `TRN-POS-01`):
  - **`3` rodadas base:** mesmo setor ou posição adjacente;
  - **`5` rodadas base:** setor vizinho (`DEF ↔ MID` ou `MID ↔ FWD`);
  - **`8` rodadas base:** setor oposto (`DEF ↔ FWD`).
  - **Mapeamento fixo nas 6 estações físicas existentes:** `CF`/`SS` → *Finalização*; `WF`/`SM` → *Drible & 1×1*; `CM`/`AM`/`DM` → *Rondo & Armação*; `SB`/`WB` → *Velocidade & Físico*; `CB`/`SW` → *Bloco Defensivo*.
- **(b) Cadência do envelhecimento natural (`TRN-AGE-01`):** quando `trainingEnabled = true`, o motor de envelhecimento (`+1` ano), aplicação dos deltas naturais da curva `growthType` (byte `86` do `.opt`) e aposentadoria executa **exatamente 1× por temporada na virada (`CloseSeason → StartNextSeason`)** — gerando `player_season_snapshots` e `player_progression_events` — mantendo as **6 estações do CT** como o único motor de evolução ativa **rodada a rodada** durante a temporada.

---

### 3. `D3` — Arquitetura Completa de 4 Abas do `/market` na Fase 6 (`A19-02`, `MKT-TRF-01/02`, `MKT-LOA-01`, `MKT-AUT-01`)

- Estruturar `/market` em **4 abas dedicadas**, cobrindo 100% dos fluxos de negociação da plataforma:
  1. **`Leilões`:** sub-filtros *Abertos*, *Meus Lances*, *Minhas Vendas* e *Observação*, além da ação **"Listar em Leilão"** (respeitando `auctionOpenerRole`, piso mínimo `FIN-VAL-01`, sobrescrita de parâmetros/reserva oculta exclusiva de `owner`/`admin` e cancelamento pelo vendedor apenas com `0` lances).
  2. **`Propostas & Trocas`:** sub-visões *Recebidas*, *Enviadas* e *Empréstimos Ativos* (com suporte a recall antecipado sob `loanOriginCanRecall`), além do fluxo completo de **"Nova Proposta"** cobrindo venda direta em dinheiro, empréstimo, troca direta N×M, troca combinada jogador + dinheiro, cadeia de contrapropostas (`parentProposalId`) e status de escrow/aprovação admin.
  3. **`Agentes Livres`:** vitrine de atletas sem clube liberados para contratação direta imediata em janela aberta (governada por `surplusPolicy` e liberações manuais do admin).
  4. **`Gestão do Mercado`** *(exclusiva de `owner` e `admin`, `MKT-AUT-01`):* fila de aprovações pendentes (listagens `members_with_approval` e propostas aceitas `admin_after_accept`), controle completo de **Janelas de Transferência** (criar novas janelas, editar/agendar futuras, abrir/fechar manuais e **Janela de Emergência nativa** com motivo obrigatório em `audit_log`) e gestão ativa da **Pool do Admin e Aposentados**.

---

### 4. `D4` + `Q3` — Reserva Oculta, Agentes Livres & Modelo Híbrido (`surplusPolicy` Simplificado), Incremento Percentual Dinâmico e Reserva Virtual de Vaga (`A19-05`, `A19-07`, `AUC-BID-02/04`, `FIN-VAL-01`, `DRF-CFG-01`)

- **(a) Reserva oculta não atingida (`auctionHiddenReserveEnabled`):** quando o leilão encerra com lances abaixo do `reservePrice` oculto, termina **sem venda**, 100% do escrow é devolvido ao maior licitante, o atleta permanece no vendedor/pool e a UI informa explicitamente **`"Reserva não atingida"`**, sem jamais revelar o valor exato da reserva oculta.
- **(b) Contratação direta de Agentes Livres + Modelo Híbrido + Simplificação de `surplusPolicy` (*retificando `A11` / Premissa #19*):**
  - **Simplificação do enum `surplusPolicy` no Passo 05 e `@repo/draft-core` para 2 modos (`"free_agents"` | `"admin_pool"`):** substitui `"auction_pool"` e `"excluded"` por um único destino **`"admin_pool"`** (*Pool do Admin*, gerenciada na aba *Gestão do Mercado*, eliminando enum redundante).
  - **Destino automático padrão por origem:**
    - **Aposentados (`TRN-AGE-01`):** retornam **sempre para a Pool do Admin** (preservando integralmente `A10` / Premissa #18, independentemente de `surplusPolicy`);
    - **Sobras de Draft e Dispensas de elenco (`release_refund`):** seguem `surplusPolicy` — caem automaticamente em **Agentes Livres** se `"free_agents"`, ou ficam retidos na **Pool do Admin** se `"admin_pool"`.
  - **Autonomia híbrida de `owner`/`admin` em *Gestão do Mercado*:** independentemente do destino padrão, `owner`/`admin` podem gerenciar manualmente qualquer atleta sem clube — colocar em **Leilão oficial** atletas da Pool do Admin ou puxar um atleta disponível em *Agentes Livres* para leilão (antes de ser contratado), liberar manualmente atletas da Pool do Admin para *Agentes Livres*, ou mantê-los retidos fora do mercado.
  - **Contratação direta imediata em *Agentes Livres*:** transferência e pagamento imediatos durante janela aberta, protegidos por lock pessimista `FOR UPDATE` contra corrida, validando estritamente: (1) elenco resultante `<= 32` incluindo reservas virtuais (`D4d`); (2) teto salarial (`FIN-CAP-01`); (3) limite de contratações da janela (`maxIncomingPerWindow`); e (4) cobrança automática pela Tabela OVR quando ativa, ou piso fixo / **`0` livre** quando desligada (`FIN-VAL-01`).
- **(c) Incremento percentual sem pisos hardcoded (`AUC-BID-02`) e Botões Rápidos Dinâmicos:**
  - Remover totalmente os pisos fixos antigos (`100_000`/`50_000`) para suportar federações em qualquer escala econômica.
  - **Incremento efetivo:** em modo percentual, `effectiveIncrement = Math.max(1, Math.ceil(valorBase * pct / 100))`, onde `valorBase = currentBid` (quando há `>= 1` lance) ou `startingPrice` (quando há `0` lances); em modo fixo, `effectiveIncrement = Math.max(lot.minIncrement, policy.minIncrementFixed)`.
  - **Âncora do próximo lance mínimo (`minNextBid`):** com `0` lances, `minNextBid = startingPrice`; com `>= 1` lance, `minNextBid = currentBid + effectiveIncrement`.
  - **4 botões rápidos dinâmicos do drawer ancorados em `minNextBid`** (exibindo o valor final formatado na moeda da federação, sem botões duplicados): **`Mínimo`** (`minNextBid`), **`+1×`** (`minNextBid + 1 * effectiveIncrement`), **`+3×`** (`minNextBid + 3 * effectiveIncrement`) e **`+5×`** (`minNextBid + 5 * effectiveIncrement`).
- **(d) Reserva virtual de vaga no elenco (`<= 32`) e limite da janela em compromissos simultâneos (`AUC-BID-04`, `SQD-ELE-01`):**
  - Validar atomicamente no momento do lance, aceite de proposta ou contratação de agente livre:
    - **`elencoAtual + leiloesQueLidero + propostasAceitasEmEscrow <= 32`**;
    - aplicar a mesma soma de compromissos ativos contra **`maxIncomingPerWindow`** (quando `windowTransferLimitsEnabled = true`).
  - **Liberação imediata:** assim que o clube for superado em um leilão ou tiver uma proposta cancelada/rejeitada, a vaga virtual reservada é liberada instantaneamente.

---

### 5. `D5` — Cancelamento de Leilão & Conflito de Interesse em Aprovações (`A19-02`, `A19-05`, `MKT-AUT-01`)

- **(a) Cancelamento de listagem de leilão:** o técnico vendedor pode cancelar a própria listagem **somente enquanto houver exatamente `0` lances**. A partir do 1º lance registrado, o cancelamento pelo vendedor é bloqueado, restando exclusivamente o **cancelamento administrativo excepcional por `owner`/`admin`** com motivo obrigatório registrado em `audit_log` e devolução integral de 100% do escrow ao licitante líder.
- **(b) Bloqueio de auto-aprovação por conflito de interesse (`MKT-AUT-01`, espelhando `MAT-AUT-01`):** quando um `admin` for parte interessada (comprador ou vendedor) em uma proposta direta (`admin_after_accept`) ou listagem pendente (`members_with_approval`), o sistema bloqueia automaticamente sua auto-aprovação, exigindo aprovação de outro `owner`/`admin` neutro. Exceção única permitida: quando o `owner` for o único staff da federação, ele pode destravar a aprovação registrando obrigatoriamente um selo explícito de **`auto-aprovação`** (`isSelfApproval: true`) em `audit_log`.
