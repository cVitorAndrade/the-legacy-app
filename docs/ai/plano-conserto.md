# THE LEGACY — Plano Consolidado de Conserto e Evolução (`A01`–`A19` + `T00`)

> **Propósito:** consolidar **100% dos achados** das 19 micro-auditorias (`A01`–`A19`), dos 5 eixos transversais de código (`T01`–`T05`) e da reconciliação documental (`T06`), organizados em **10 Ondas divididas em 42 blocos sequenciais de código (1 bloco = 1 chat limpo = 1 branch = 1 PR) + 1 checkpoint operacional de ativação real (`7D`, zero código, posicionado ao final após `10C` para concluir toda a V1 antes de subir em produção) + 1 Marco documental**, por ordem estrita de dependência técnica — **infra & CI/Docker → contratos puros & `.opt` → Wizard & Deploy → Onboarding & `club_draw` → Finanças → Sala de Draft → Elenco & Shell + Hardening Wizard → Fase 5 (Standings/Matches) → Fase 6 (Training/Market/Virada) → Fase 7 (Exporter `.opt`) → Smoke Test & Ativação Real em Produção (`7D`)** — garantindo **zero retrabalho** e **zero achado esquecido**.
>
> **Fontes canônicas:** `docs/ai/plano-micro-auditoria.md` (30 Premissas Globais), `docs/ai/auditoria/A01..A19` + `T00-varredura-transversal.md`, `docs/ai/catalogo-de-regras.md`, `docs/ai/produto-e-dominio.md`, `docs/ai/politica-de-testes.md`, `docs/adr/0001`–`0008`.
>
> **Data de consolidação:** 2026-12-27

---

## 1. Sumário Executivo & Escopo Auditado

| Origem                                         |    Relatórios     | Achados Totais | Crítica |  Alta   |  Média  | Baixa  | Status no Plano                                     |
| :--------------------------------------------- | :---------------: | :------------: | :-----: | :-----: | :-----: | :----: | :-------------------------------------------------- |
| **Trilha 1 — Base, Shell & OPT**               |    `A01`–`A03`    |     **61**     |   12    |   26    |   19    |   4    | Ondas 1, 2, 7 e 10                                  |
| **Trilha 2 — Wizard & Deploy**                 |    `A04`–`A11`    |    **125**     |   33    |   48    |   33    |   11   | Onda 3 (com reflexos nas Ondas 2, 5, 6, 8 e 9)      |
| **Trilha 3 — Pós-Deploy Integrado**            |    `A12`–`A16`    |     **84**     |   26    |   32    |   21    |   5    | Ondas 4, 5, 6 e 7 (+ virada T1→T2 na Onda 9)        |
| **Trilha 4 — Protótipos (Fases 5 e 6)**        |    `A17`–`A19`    |     **51**     |   16    |   20    |   12    |   3    | Desacoplamento Onda 7 + Construção Ondas 8 e 9      |
| **Transversal — Código (`T01`–`T05`)**         |    `T00` §2–§6    |     **46**     |   11    |   23    |   11    |   1    | Absorvidos nas Ondas 2–9                            |
| **Subtotal Executável (Código/Infra/SQL/UI)**  | **20 relatórios** |    **367**     | **98**  | **149** | **96**  | **24** | **100% mapeados nas Ondas 1–10**                    |
| **Transversal — Coerência Documental (`T06`)** |     `T00` §7      |     **19**     |    7    |    7    |    4    |   1    | **Quitado no Marco 0** (reconciliado em 2026-12-27) |
| **Total Geral Rastreado**                      | **20 relatórios** |    **386**     | **105** | **156** | **100** | **25** | **386 / 386 rastreados (§15)**                      |

### Invariantes Arquiteturais Não-Negociáveis em Todas as Ondas

1. **Zero código de produção alterado na `main`:** cada sub-bloco (`1A`, `1B`, ..., `10C`) roda em branch dedicada (`fix/...`, `feat/...`, `chore/...`) com PR revisável.
2. **Plan mode obrigatório em áreas sensíveis:** antes de editar código em `finance/`, `auction/`, `draft/` ou `option-file/`, validar plano técnico detalhado do sub-bloco (`AGENTS.md`).
3. **Fonte única de verdade (`ADR 0008`):** constantes, enums, mapas PES 6, catálogo `GK ↔ Linha`, `AgingPolicyConfig`, funções puras compartilhadas e schemas Zod nascem em **`packages/contracts` (`@repo/contracts`)**; o grafo de build é estritamente acíclico: `@repo/contracts` → `@repo/draft-core` → `apps/api` & `apps/web`.
4. **Percentuais e dinheiro zero-float (`FIN-LED-03`, `ADR 0008`):** valores monetários sempre inteiros (`BigInt`/`Money`, teto HTTP `<= 1_000_000_000_000`, `|saldo| <= Number.MAX_SAFE_INTEGER`); percentuais em DTOs/Wizard sempre `Int 0..100` (`*Percent`, ou `*Bps` `0..10_000` para futuras frações), convertidos para `bps` (`percent * 100`) e calculados via `Money.applyBasisPoints(bps, 'half_up')`.
5. **Escala OVR `1..99` sem piso fixo (`Premissa #10`):** nenhuma camada assume piso `40`, `50`, `60` ou `70`. Médias OVR (`averageOvr`, `Top 11` no Draft/Sorteio, `XI Titular` natural em `/squad`) padronizadas em **`1` casa decimal (`toFixed(1)`)**.
6. **Multi-tenant estrito (`PLT-TEN-01/02/03`):** `federationId` exclusivamente do contexto autenticado; não-membro recebe `404 FEDERATION_NOT_FOUND`; toda `idempotencyKey` é única por tenant (`@@unique([federationId, idempotencyKey])`); `commissioner` nunca administra convites, tesouraria de terceiros (`club_and_admins`), partidas de terceiros nem negócios de terceiros.
7. **Migrações SQL imutáveis:** sempre criar nova migração (nunca editar migração já aplicada); incluir `CHECK`s, FKs multi-tenant, índices parciais e cobertura em `apps/api/test/database-constraints.e2e-spec.ts`.
8. **Definition of Done bloqueante (`docs/ai/politica-de-testes.md`):** todo sub-bloco exige testes cobrindo caminho feliz, erros tipados, bordas e IDs de regra nos títulos (`it('FIN-LED-04: ...')`), passando `pnpm test`, `pnpm lint`, `pnpm check-types` e `pnpm build`, além de revisão via `revisor-de-dominio` / `revisor-de-ui` e atualização de status em `docs/ai/catalogo-de-regras.md` (`parcial`/`documentada` → `implementada`).

---

## 2. Mapa Mestre das 10 Ondas & Marcos de Entrega

```mermaid
flowchart TD
    M0["Marco 0: Commit Documentação & T06 Quitado"] --> O1
    O1["Onda 1: Auth, Segurança, Pino, ValidationPipe, DB Core & Docker/CI ARM64 (A01 + ADR 0007)"] --> STG{{"MARCO PRONTIDÃO PROD/CI (Docker Local + Build ARM64 no CI)"}}
    STG --> O2["Onda 2: @repo/contracts (ADR 0008) + Transversais + OPT/Player (A03)"]
    O2 --> O3["Onda 3: @repo/draft-core + Wizard 01-06 + DeployFederation (A04-A11)"]
    O3 --> O4["Onda 4: Onboarding, Convites, Resgate & Club Draw Cego (A12-A13)"]
    O4 --> O5["Onda 5: Financeiro & Tesouraria Real (A15)"]
    O5 --> O6["Onda 6: Sala de Draft ao Vivo, WS & BullMQ (A14)"]
    O6 --> O7["Onda 7: Elenco/Táticas 364B + Shell/Dashboard/Catálogo + Ponte Protótipos + Hardening Wizard (A16 + A02 + A06/A07)"]
    O7 --> BETA{{"MARCO BASE INTEGRADA PRONTA (Pré-Temporada, Draft, Elenco & Finanças — 0 Mocks)"}}
    BETA --> O8["Onda 8 (Fase 5): Competições Vivas, /standings, /matches IA-First & /rules (A17 + A18)"]
    O8 --> O9["Onda 9 (Fase 6): CT /training, TRN-AGE-01, Mercado 4 Abas /market & Virada T1->T2 (A19)"]
    O9 --> O10["Onda 10 (Fase 7): Exporter Binário .opt (PC/PS2 .max) & BullMQ (A03-03)"]
    O10 --> G7D["Checkpoint 7D (Zero Código): Ativação & Smoke Test Real em Produção (Oracle + DuckDNS + B2; antecipável pós-1D)"]
    G7D --> GA{{"MARCO V1 COMPLETA EM PRODUÇÃO (Ciclo Multi-Temporada Ponta a Ponta)"}}
```

### 2.1 Painel Resumo das Ondas

|  Onda   | Título & Escopo Principal                                 |      Blocos (PRs)      | Migração SQL? | Principais Fontes                        | Marco / Critério de Saída                                                                                         |     Status      |
| :-----: | :-------------------------------------------------------- | :--------------------: | :-----------: | :--------------------------------------- | :---------------------------------------------------------------------------------------------------------------- | :-------------: |
| **M0**  | Reconciliação Documental & Commit Base                    |        1 (`M0`)        |      Não      | `T06-01..19`, `ADR 0008`                 | Docs 100% coerentes na `main` antes de abrir branches de código                                                   | `em_fechamento` |
| **O1**  | Base Auth, Erros, Pino, DB Core & Empacotamento Prod/CI   |     `1A`–`1D` (4)      |  **Sim** (3)  | `A01-01..24`, `Prem. #30`                | Stack 100% pronta (Docker local + build ARM64 em `ubuntu-24.04-arm` + scripts S3/runbook); VM Oracle sem bloqueio |   `concluida`   |
| **O2**  | `@repo/contracts`, Utilitários Transversais & OPT/Player  |     `2A`–`2B` (2)      |  **Sim** (1)  | `ADR 0008`, `A03` (`-03`), `T01/T03/T05` | Pacote `@repo/contracts` verde + `.opt` seguro em `worker_threads` + `growthType`                                 |   `concluida`   |
| **O3**  | `@repo/draft-core`, Wizard 01–06 & `DeployFederation`     |    `3A`–`3D-3` (8)     |  **Sim** (1)  | `A04`–`A11`, `T01/T02/T04/T05`           | Toda federação publicada nasce 100% válida, com UUIDs reais e zero playoffs                                       |   `concluida`   |
| **O4**  | Onboarding, Convites, Resgate & `club_draw` Cego          |     `4A`–`4C` (3)      |  **Sim** (1)  | `A12`, `A13`, `T05-04/05`                | Convites/FIFO/potes cegos blindados contra escalação, vazamento e corridas                                        |   `concluida`   |
| **O5**  | Financeiro & Tesouraria Real (`/finances`)                |     `5A`–`5C` (3)      |  **Sim** (1)  | `A15`, `T02/T03/T04/T05`                 | Ledger multi-tenant, `FIN-AUT-01`/`FIN-VAL-01`, folha por divisão, sem mocks                                      |   `concluida`   |
| **O6**  | Sala de Draft ao Vivo (`/draft`, WS & BullMQ)             |     `6A`–`6C` (3)      |  **Sim** (1)  | `A14`, `T01/T02/T03/T05`                 | Draft/Leilão resiliente, `DRF-FIN-01` no Lobby, deltas WS, teste concorrência DB                                  |   `concluida`   |
| **O7**  | Elenco 364B (`/squad`), Shell/Dashboard/Catálogo & Hardening | `7A`–`7C-2` (4) |  **Sim** (1)  | `A16`, `A02`, `A10-04`, ponte `A17–19`, `A06/A07` | **Base Integrada Pronta** — 0 mocks + Wizard blindado (`CMP-QLF-02`/`CMP-CAL-02`) |  `concluida`    |
| **O8**  | **Fase 5:** `/standings`, `/matches` IA-First & `/rules`  |    `8A`–`8D-2` (6)     |  **Sim** (1)  | `A17`, `A18`, `A06/07/09`, `T02/T04`     | Temporada jogável ponta a ponta (tabelas, copas, súmula IA, disciplina, folha auto)                               |   `pendente`    |
| **O9**  | **Fase 6:** `/training`, `TRN-AGE-01`, `/market` & Virada |    `9A`–`9D-2` (6)     |  **Sim** (1)  | `A19`, `A16-04`, `A02-11`, `Prem. #30`   | CT + envelhecimento/aposentadoria + Mercado 4 abas + virada `T1 → T2` completa                                    |   `pendente`    |
| **O10** | **Fase 7:** Exporter `.opt` (PC/PS2 `.max`) & Gate Prod   | `10A`–`10C` (3) + `7D`\* |  **Sim** (1)  | `A03-03` (`OPT-EXP-01..03`), `A01-21..24` | **V1 Completa em Produção** — exportação `.opt` round-trip via BullMQ + **Checkpoint `7D`** (Oracle/DuckDNS/B2 validados, zero código novo) |   `pendente`    |

_\* `7D` é um checkpoint puramente operacional (zero código novo — apenas preenchimento de variáveis/secrets e execução do smoke test real). Reposicionado para o final (`#43`, pós-`10C`) para finalizar toda a V1 antes do deploy em produção; continua podendo ser antecipado em qualquer momento após `1D`._

### 2.2 Fila Sequencial Oficial de Execução (`#01` a `#43` — Fonte Única de Ordem)

> **Regra de trava operacional:** a execução avança **estritamente de cima para baixo** nesta tabela (`#01` → `#02` → ... → `#43`). Quando o desenvolvedor pedir **"execute o próximo bloco pendente"**, o agente seleciona **exclusivamente a primeira linha com `Status = pendente`**, verifica a coluna **`Plan Mode?`** (apresentando plano curto para aprovação antes de editar se **`SIM`**, ou executando diretamente se **`NÃO`**), e marca a linha como `concluido` ao fechar o bloco. É **proibido** executar uma Onda inteira em um único chat ou pular qualquer bloco de código `pendente` anterior. **Única exceção permitida:** o Checkpoint Operacional **`7D`** (`#43`, zero código, movido para após `10C` para concluir toda a V1 antes da ativação em produção) pode ser antecipado pelo desenvolvedor em qualquer momento após `1D` (quando provisionar a VM Oracle) sem quebrar a ordem dos blocos de código.

| Ord. | Bloco      | Onda | Escopo Resumido (1 Bloco = 1 Chat = 1 Branch = 1 PR; `7D` = Checkpoint Operacional)                     | Migração | Plan Mode? |   Status    |
| :--: | :--------- | :--: | :------------------------------------------------------------------------------------------------------ | :------: | :--------: | :---------: |
| #01  | **`1A`**   |  O1  | Migrações M1 (`identities.passwordHash` expand) + M3 (triggers `audit_logs`, `CHECK`s, índices)         | M1 + M3  |   `NÃO`    | `concluido` |
| #02  | **`1B`**   |  O1  | Backend Auth, Segurança HTTP, `nestjs-pino`, `ValidationPipe`, Outbox allowlist + M2 (drop `password`)  |    M2    |   `NÃO`    | `concluido` |
| #03  | **`1C`**   |  O1  | Frontend Auth, Anti-Open Redirect, Higiene Next.js & Runner `"test"` em `apps/web`                      |    —     |   `NÃO`    | `concluido` |
| #04  | **`1D`**   |  O1  | Dockerfiles ARM64, `GET /health`, Caddy, CI (`ubuntu-24.04-arm`), `.env.prod.example`, S3 & Runbook     |    —     |   `NÃO`    | `concluido` |
| #05  | **`2A`**   |  O2  | Criação `packages/contracts` (`@repo/contracts`, ADR 0008), `@repo/ui` monetário & políticas shared     |    —     |   `NÃO`    | `concluido` |
| #06  | **`2B`**   |  O2  | Migração M4 + Option File (`.opt` em `worker_threads`, IDOR, `growthType`, fidelidade) & `Player`       |    M4    | **`SIM`**  | `concluido` |
| #07  | **`3A`**   |  O3  | Migração M5 (Federação/Competições/Zero Playoffs/`balance_cap_adjustment`) & `@repo/draft-core`         |    M5    | **`SIM`**  | `concluido` |
| #08  | **`3B-1`** |  O3  | Backend DTOs estritos, `CompetitionStageCompiler` & `ProvisionSeasonCompetitionsUseCase` (DAG/UTC)      |    —     | **`SIM`**  | `concluido` |
| #09  | **`3B-2`** |  O3  | Backend `DeployFederationUseCase` (UUIDs, `DRF-FIN-01`/`VIA-02`, IDOR OPT, `Idempotency-Key`, SHA256)   |    —     | **`SIM`**  | `concluido` |
| #10  | **`3C-1`** |  O3  | Frontend Wizard: `wizard-storage-schemas.ts` unificado, `WizardStepHeader` & Passo 01 (`setup`)         |    —     | **`SIM`**  | `concluido` |
| #11  | **`3C-2`** |  O3  | Frontend Wizard: Passo 02 (`competitions` — Ligas `CMP-DIV-01`, Copas `2..140`/DAG, Calendário/TZ)      |    —     |   `NÃO`    | `concluido` |
| #12  | **`3D-1`** |  O3  | Frontend Wizard: Passo 03 (`finances` — OVR `1..99`, Tabela OVR opcional, `DRF-FIN-01`, Prêmios)        |    —     | **`SIM`**  | `concluido` |
| #13  | **`3D-2`** |  O3  | Frontend Wizard: Passo 04 (`market`/operações — Súmula/Notas, Disciplina, Prazos/W.O., CT, Janelas)     |    —     |   `NÃO`    | `concluido` |
| #14  | **`3D-3`** |  O3  | Frontend Wizard: Passo 05 (`draft` + `opening_auction`), Passo 06 (`review`) & Rota `/f/[slug]`         |    —     | **`SIM`**  | `concluido` |
| #15  | **`4A`**   |  O4  | Migração M6 (Onboarding/Convites/`club_draw` multi-rodada) & verificador `club_draw` em `contracts`     |    M6    |   `NÃO`    | `concluido` |
| #16  | **`4B`**   |  O4  | Backend Onboarding, Convites (`OWNER`/`ADMIN`, RBAC interno) & `club_draw` 100% cego pré-lock           |    —     |   `NÃO`    | `concluido` |
| #17  | **`4C`**   |  O4  | Frontend Onboarding, Convites, Resgate (`/join/[code]`) & `ClubDrawLobby` cego multi-rodada             |    —     |   `NÃO`    | `concluido` |
| #18  | **`5A`**   |  O5  | Migração M7 (`idempotencyKey` por tenant, FK estorno) & domínio `FinancePolicyService`/salários         |    M7    | **`SIM`**  | `concluido` |
| #19  | **`5B`**   |  O5  | Backend `/finances`: `FED-MEM-02`, `FIN-AUT-01`, estorno unilateral, folha por divisão & SQL paging     |    —     | **`SIM`**  | `concluido` |
| #20  | **`5C`**   |  O5  | Frontend Tesouraria (`/finances`: contrato vigente, OVR desligada, Simulador `half_up`, CSV UTF-8)      |    —     | **`SIM`**  | `concluido` |
| #21  | **`6A`**   |  O6  | Migração M8 (`idempotencyKey` por tenant, `serverNonce`), `FED-MEM-02`, `DraftStateAssembler` & WS      |    M8    | **`SIM`**  | `concluido` |
| #22  | **`6B`**   |  O6  | Backend `DraftRoomOrchestrator`: `DRF-FIN-01` Lobby, anti-cherry-picking, BullMQ sweeper & deltas       |    —     | **`SIM`**  | `concluido` |
| #23  | **`6C`**   |  O6  | Frontend Sala de Draft (`/draft`: ajustes Lobby, `openingBidOverride`, Livre/Escrow, `"Top 11"`)        |    —     | **`SIM`**  | `concluido` |
| #24  | **`7A`**   |  O7  | Migração M9 (`<= 32` SQL, drop `releaseClause`) + Backend & Frontend `/squad`, `club` e `season`        |    M9    |   `NÃO`    | `concluido` |
| #25  | **`7B`**   |  O7  | Backend & Frontend Shell Global, Dashboard (`/app`), `/my-federations` & Catálogo (`/federations`)      |    —     |   `NÃO`    | `concluido` |
| #26  | **`7C`**   |  O7  | Desacoplamento & Ponte Segura das Rotas Protótipo + Limpeza Stores Mortos                               |    —     |   `NÃO`    | `concluido` |
| #27  | **`7C-2`** |  O7  | Hardening Wizard Passo 02/06 & Deploy: Contingência Explícita `CMP-QLF-02` e Calendário de Jogo Único   |    —     |   `NÃO`    | `concluido` |
| #28  | **`8A`**   |  O8  | Migração M10 (Fase 5: Tabelas, Copas, `competition_rounds`, Partidas, Provas, Notas & Disciplina)       |   M10    |   `NÃO`    | `concluido` |
| #29  | **`8B`**   |  O8  | Backend `modules/competition` (Gerador automático, Copas `2..140`, `CMP-QLF-02/03`, Rankings/MVP)       |    —     |   `NÃO`    | `pendente`  |
| #30  | **`8C-1`** |  O8  | Backend `modules/match` Core (Súmula 3 camadas, Disciplina, Arbitragem, W.O., Retificação, Rodadas)     |    —     | **`SIM`**  | `pendente`  |
| #31  | **`8C-2`** |  O8  | Backend Extração **IA-First** PES 6 (`@google/genai`, 5 telas + `own_goal_events`, Notas `1.0–10.0`, Provas) |    —     | **`SIM`**  | `pendente`  |
| #32  | **`8D-1`** |  O8  | Frontend `/standings` & `/standings/[ranking]` (incl. `/standings/mvp`, `points_knockout`, Copas)       |    —     |   `NÃO`    | `pendente`  |
| #33  | **`8D-2`** |  O8  | Frontend `/matches` (5 blocos inline IA-first + `own_goal_events`, Arbitragem, Rodadas), `/rules` & Matchday |    —     | **`SIM`**  | `pendente`  |
| #34  | **`9A`**   |  O9  | Migração M11 (Fase 6: Treinos, `player_progression_events` append-only, Janelas, Leilões, Propostas)    |   M11    |   `NÃO`    | `pendente`  |
| #35  | **`9B`**   |  O9  | Backend `modules/training` (`GK ↔ Linha`, drills puros), Motor `TRN-AGE-01` & Virada `T1 → T2`         |    —     | **`SIM`**  | `pendente`  |
| #36  | **`9C-1`** |  O9  | Backend `modules/market` (Janelas + Emergência, Propostas/Trocas N×M, Empréstimos, Agentes Livres)      |    —     | **`SIM`**  | `pendente`  |
| #37  | **`9C-2`** |  O9  | Backend `modules/auction` (Leilões Contínuos Socket.IO/BullMQ, `FOR UPDATE`, Reserva Oculta/Virtual)    |    —     | **`SIM`**  | `pendente`  |
| #38  | **`9D-1`** |  O9  | Frontend `/training` (6 estações, `growthType`, Gráfico, Selo Aposentadoria em `/squad`/`/finances`)    |    —     |   `NÃO`    | `pendente`  |
| #39  | **`9D-2`** |  O9  | Frontend `/market` (4 Abas: Leilões WS, Propostas/Trocas, Agentes Livres, Gestão + Selo Aposent.)       |    —     | **`SIM`**  | `pendente`  |
| #40  | **`10A`**  | O10  | Migração M12 (`option_file_exports`) & Storage Versionado                                               |   M12    | **`SIM`**  | `pendente`  |
| #41  | **`10B`**  | O10  | Exporter Binário Puro TS (`OptMutationPatch`), Codec PS2 `.max` (`LZARI`+`CRC32`) & Golden Tests        |    —     | **`SIM`**  | `pendente`  |
| #42  | **`10C`**  | O10  | Worker BullMQ de Exportação `.opt`, Endpoints de Download & UI (**→ V1 Completa em Código**)            |    —     | **`SIM`**  | `pendente`  |
| #43  | **`7D`**   | O10  | **Checkpoint Operacional (Zero Código):** Ativação & Smoke Test Real (Oracle + DuckDNS + B2 → **Produção V1**) |    —     |   `NÃO`    | `pendente`  |

---

## 3. Mapa Consolidado de Migrações SQL (Ordem Segura Expand/Contract)

> Todas as migrações abaixo serão criadas **como novos arquivos** em `packages/database/prisma/migrations/` via `pnpm --filter @repo/database migrate`. Nenhuma migração já aplicada será editada. Cada migração inclui comentários `-- Regra: <ID>` e testes de integração em `apps/api/test/database-constraints.e2e-spec.ts`.

|  Seq.   | Onda / Bloco | Nome Sugerido da Migração                                    | Alterações Principais (Schema, `CHECK`s, Triggers & Índices)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Backfill / Rollback                                                                                                                        |
| :-----: | :----------: | :----------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------- |
| **M1**  |     `1A`     | `expand_identity_password_hash_and_case_insensitive_uniques` | `identities.passwordHash String?` (nullable); backfill `passwordHash = old providerId` e `providerId = lower(user.email)` para `provider = 'LOCAL'`; índices únicos funcionais `UNIQUE (lower(email))` e `UNIQUE (lower(username))` em `users` (`A01-08`, `A01-09`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Backfill validado antes de M2; rollback = manter `users.password` intacta em M1.                                                           |
| **M2**  |     `1B`     | `contract_drop_users_password_after_identity_cutover`        | **Somente após código da API (`1B`) ler/gravar 100% em `identities.passwordHash`:** `DROP COLUMN users.password` (`A01-09`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Aplicada em 2º passo após cutover; rollback via restauração de snapshot se necessário.                                                     |
| **M3**  |     `1A`     | `harden_foundation_audit_outbox_and_auth_constraints`        | Triggers append-only em `audit_logs` (`BEFORE UPDATE/DELETE/TRUNCATE`); `CHECK`s em `users`, `identities`, `refresh_tokens_sessions`, `audit_logs`, `outbox_events`, `option_file_snapshots`; índice parcial `outbox_events("eventType", "availableAt", "createdAt", id) WHERE status = 'PENDING'`; índice `refresh_tokens_sessions("expiresAt")`; índice `audit_logs("federationId", "createdAt" DESC, id DESC)`; drop dos 3 índices redundantes (`A01-11`, `A01-12`, `A01-14`, `A01-18`, `A01-19`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Limpar/normalizar eventuais registros legados de teste antes de ativar `CHECK`s; 100% aditiva/reversível.                                  |
| **M4**  |     `2B`     | `harden_opt_snapshots_and_player_base_positions`             | `players.basePlayablePositions String[]` (backfill de `playablePositions`), `players.retiringAtSeasonEnd Boolean @default(false)`; `CHECK`s em `players` (`optPlayerId`, `heightCm 148..211`, `weightKg 1..127`, `nationalityCode 0..105`, `preferredFoot`, `favouredSide`, `injuryTolerance`, `registeredPosition` 12 siglas); `option_file_snapshots.projectionVersion Int @default(1)` + índice único parcial `WHERE "isDefaultTemplate" = true` (`A03-02`, `A03-06`, `Prem. #30`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Backfill 1-liner SQL `SET "basePlayablePositions" = "playablePositions"`. Aditiva.                                                         |
| **M5**  |     `3A`     | `harden_federation_season_competition_and_drop_playoffs`     | `federations.timezone String @default("America/Sao_Paulo")`, `CHECK`s em `federations` (`visibility`, `status` sem `'pending'`, `clubAssignmentMode`, `planTier`, `currencyPreset`, `currencySymbol`, `timezone`), `seasons` (`status`, `launchMode IN ('open_registrations','active_season')`, `number >= 1`, `rulesVersion >= 1`) + índice único parcial `WHERE status = 'active'`; `season_clubs` (`initialBudget >= 0`); **DROP** `competitions.promotionPlayoffSlots` & `relegationPlayoffSlots` (zero playoffs); `competition_qualification_rules.priority Int @default(0)` + `onDelete: Restrict`; `CHECK`s em `competition_series`, `competitions` (com `'skipped'`, `clubsCount 2..32` ligas / `>= 2` geral, `color #RRGGBB`, sem auto-referência), `competition_stages`, `competition_qualification_rules` + índice único parcial `("seasonId", "divisionLevel") WHERE kind = 'league'`; atualizar `CHECK` `financial_ledger_entries.category` com **`balance_cap_adjustment`**; tabela `deploy_idempotency_records` (`A05-01/10`, `A06-02/06/11`, `A07-03`, `A08-10/13`, `A11-06/08/13`). | Atualizar eventuais `federations.status = 'pending'` → `'open'` e `launchMode = 'draft_only'` → `'open_registrations'` antes dos `CHECK`s. |
| **M6**  |     `4A`     | `harden_onboarding_invites_and_multi_round_club_draw`        | `federation_members.version Int @default(1)`, `CHECK`s (com `'spectator'`, sem `'pending_request'`, `bound ↔ clubId`, `waitlist ↔ waitlistPosition > 0`) + índice único parcial `("federationId", "waitlistPosition") WHERE status = 'waitlist'`; `CHECK`s em `federation_invites` & `federation_invite_redemptions`; `club_draw_sessions` com `roundNumber Int @default(1)`, `drawMode`, `serverNonce`, `unassignedClubIdsJson`, `unassignedMemberIdsJson`, troca de `@@unique([seasonId])` → `@@unique([seasonId, roundNumber])` + `CHECK` lifecycle endurecido; `club_draw_checkins.potDivisionId String?` + FK multi-tenant (`A12-04/07/12`, `A13-02/03/04/11`).                                                                                                                                                                                                                                                                                                                                                                                                                               | Backfill `roundNumber = 1`, `drawMode = 'top_down_divisions'` nas sessões existentes.                                                      |
| **M7**  |     `5A`     | `scope_finance_idempotency_per_tenant_and_harden_ledger`     | Trocar `@unique` global de `idempotencyKey` em `financial_ledger_entries` e `finance_idempotency_records` para **`@@unique([federationId, idempotencyKey])`**; `UNIQUE(federationId, clubId, id)` + FK composta `(federationId, clubId, reversedEntryId)` em `financial_ledger_entries`; suporte de `lastBilledRoundByDivision` / escopo por `(seasonId, divisionCompetitionId)` (`A15-03/04/12`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Seguro pois chaves já são únicas globalmente (subconjunto de únicas por tenant).                                                           |
| **M8**  |     `6A`     | `scope_draft_idempotency_per_tenant_and_add_server_nonce`    | Trocar `@unique` global de `idempotencyKey` em `draft_picks` e `draft_auction_bids` para **`@@unique([federationId, idempotencyKey])`** (`T05-01`); adicionar `serverNonce String?` em `draft_sessions` (`A14-05`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Aditiva / segura.                                                                                                                          |
| **M9**  |     `7A`     | `harden_squad_constraints_and_drop_release_clause`           | `squad_game_plans` (`jsonb_array_length = 11` + chaves `plan_a/b/c`); `club_players`: `CHECK ("isOnLoan" = ("loanFromClubId" IS NOT NULL))`, índice único parcial `("seasonId", "clubId", "optSlotIndex") WHERE "optSlotIndex" IS NOT NULL`, trigger SQL `SQD-ELE-01` (`<= 32` atletas por `(seasonId, clubId)`), **DROP `club_players.releaseClause`**; `club_manager_tenures` (`endReason` + enums); `clubs` `CHECK`s (`A16-06/08/10`, `A10-11`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Limpar eventuais `optSlotIndex` duplicados antes do índice parcial.                                                                        |
| **M10** |     `8A`     | `add_phase5_standings_matches_rounds_and_discipline`         | Tabelas da **Fase 5**: `stage_groups`, `stage_standings`, `knockout_rounds`, `knockout_ties`, `competition_participants`, `trophies`, `competition_rounds`, `matches`, `match_reports`, `match_report_attachments` (ciclo `pending \| linked` p/ upload único + TTL 24h de órfãos + `screenType` das 5 telas/`own_goal_events`/`motm_highlight`), `match_events`, `match_player_appearances` (`rating` `CHECK 1.0..10.0` nullable), `match_conflicts`, `match_conflict_evidence_requests`, `match_conflict_attachments`, `player_suspensions`, `match_ai_extraction_telemetry` (**append-only** best-effort de correções humanas) — todas com `federationId`, `@db.Timestamptz(3)`, `version`, `CHECK`s SQL e `@@unique([federationId, idempotencyKey])` (`A17-12`, `A18-12`). | 100% aditiva (tabelas novas).                                                                                                              |
| **M11** |     `9A`     | `add_phase6_training_progression_market_and_auctions`        | Tabelas da **Fase 6**: `player_training_sessions` (índices únicos parciais por estação e atleta ativos), `player_progression_events` (**triggers append-only**), `player_season_snapshots`, `transfer_windows`, `auctions` (índice único parcial 1 leilão ativo por `(seasonId, playerId)`), `auction_bids` (`@@unique([federationId, idempotencyKey])`), `transfer_proposals` (`@@unique([federationId, idempotencyKey])`), `transfer_proposal_items` (`A19-12`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | 100% aditiva (tabelas novas).                                                                                                              |
| **M12** |    `10A`     | `add_phase7_option_file_exports`                             | Tabela `option_file_exports` (`federationId`, `seasonId`, `version`, `platform`, `storageKey`, `sha256`, `status`, `createdByUserId`, `createdAt`, `OPT-EXP-03`, `A03-03`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | 100% aditiva.                                                                                                                              |

---

## 4. Marco 0 — Quitação Documental (`T06-01`–`T06-19`) & Preparação da Base

- **IDs cobertos:** `T06-01`, `T06-02`, `T06-03`, `T06-04`, `T06-05`, `T06-06`, `T06-07`, `T06-08`, `T06-09`, `T06-10`, `T06-11`, `T06-12`, `T06-13`, `T06-14`, `T06-15`, `T06-16`, `T06-17`, `T06-18`, `T06-19` (**19/19 reconciliados em 2026-12-27**).
- **Ação imediata pré-Onda 1:**
  1. Revisar e commitar o conjunto documental atual (`docs/adr/0008-pacote-contratos-compartilhados.md`, atualizações em `docs/ai/*`, `.agents/rules/*` e este `docs/ai/plano-conserto.md`) em PR documental dedicado (`docs/consolidate-audit-and-fix-plan`) para que a `main` fique 100% limpa antes da Onda 1.
  2. Espelhar quaisquer atualizações recentes de `.agents/rules/*` em `.claude/rules/*` caso ainda haja divergência de espelhamento.
  3. Confirmar localmente `pnpm test`, `pnpm lint` e `pnpm check-types` como linha de base antes de abrir `fix/wave-1a-db-identity-and-constraints`.

---

## 5. ONDA 1 — Fundação: Auth, Segurança, Observabilidade, Banco Core & Empacotamento Prod/CI (`A01` + `ADR 0007` + `Premissa #30`)

> **Marco de saída:** Stack 100% pronta para produção validada localmente em Docker + build nativo `linux/arm64` no runner `ubuntu-24.04-arm` do GitHub Actions (Caddy origem única, `GET /health`, Redis AOF + `noeviction`, scripts S3, `.env.prod.example`, runbook e CI verde). A ativação real na VM Oracle Always Free (`1 OCPU / 6 GB RAM`, `us-ashburn-1`, DuckDNS + Backblaze B2) é **desacoplada** no **Checkpoint Operacional `7D`** (zero código novo — reposicionado para `#43` após `10C` para concluir toda a V1 antes do deploy em produção, mantendo-se antecipável a qualquer momento após `1D`).

### Bloco `1A` — Migrações SQL de Identidade, Imutabilidade `audit_logs`, Outbox & Constraints Fases 0–1

- **Branch sugerida:** `fix/wave-1a-db-identity-and-constraints`
- **IDs cobertos:** `A01-08`, `A01-09` (expand), `A01-11` (índice parcial), `A01-12`, `A01-14` (índice `expiresAt`), `A01-18` (índice `audit_logs`), `A01-19`
- **Escopo técnico:**
  1. **Migração M1 (Expand):** adicionar `identities.passwordHash String?`, fazer backfill (`providerId = lower(user.email)`, `passwordHash = old providerId`) para `provider = 'LOCAL'`, e criar índices únicos funcionais `UNIQUE (lower(email))` e `UNIQUE (lower(username))` em `users` (`A01-08`, `A01-09`).
  2. **Migração M3 (Hardening):**
     - Triggers append-only (`BEFORE UPDATE/DELETE` `FOR EACH ROW` + `BEFORE TRUNCATE` `FOR EACH STATEMENT`) em `audit_logs` (`PLT-AUD-01`, `A01-12`);
     - `CHECK` constraints em `users`, `identities`, `refresh_tokens_sessions`, `audit_logs`, `outbox_events`, `option_file_snapshots` (`A01-12` — os `CHECK`s específicos de `federations`/`seasons`/`competitions` e `federation_members`/`invites` são fechados em M5/M6 já com os novos enums limpos para evitar churn duplo);
     - Índice parcial `outbox_events("eventType", "availableAt", "createdAt", id) WHERE status = 'PENDING'` (`A01-11`), índice `refresh_tokens_sessions("expiresAt")` (`A01-14`), índice `audit_logs("federationId", "createdAt" DESC, id DESC)` (`A01-18`);
     - Drop dos 3 índices redundantes (`refresh_tokens_sessions.tokenHash`, `federation_members(federationId, clubId)`, `club_financial_accounts(federationId)`) (`A01-19`).
  3. **Testes:** corrigir fixtures `'MEMBER'` maiúsculas em `apps/api/test/database-constraints.e2e-spec.ts` e cobrir 100% dos novos `CHECK`s, triggers de `audit_logs` e `claimPendingForRelay` (`FOR UPDATE SKIP LOCKED`).

### Bloco `1B` — Backend Auth, Segurança HTTP, `nestjs-pino`, `ValidationPipe` Estruturado & Outbox

- **Branch sugerida:** `fix/wave-1b-api-auth-security-observability`
- **IDs cobertos:** `A01-01` (API), `A01-02` (API), `A01-05`, `A01-06`, `A01-07`, `A01-08` (API/Dom), `A01-09` (cutover + M2), `A01-10`, `A01-11`, `A01-13`, `A01-14`, `A01-15`, `A01-18`, `A01-19` (`app.e2e-spec`), `A01-20` (API/Dom), `Premissa #30`
- **Escopo técnico:**
  1. **Observabilidade & Validação (`Premissa #30`, `A01-06`):**
     - Instalar e configurar **`nestjs-pino`** (`pino-http`, JSON em produção, pretty-print em dev, `requestId` / `correlationId` propagado de `x-correlation-id` validado + header de resposta + CLS, `redact` nativo para `req.headers.authorization`, `req.headers.cookie`, `password`, `passwordHash`, tokens e segredos).
     - `ValidationPipe` global com `exceptionFactory` estruturado retornando sempre `{ statusCode: 400, error: 'Bad Request', code: 'VALIDATION_ERROR', message: '<pt-BR>', correlationId, details: Array<{ field, code, message }> }` preservando caminhos aninhados (`leagues[0].pointsWin`, `overallRules[1].max`).
     - Evoluir `ApplicationErrorFilter` para `@Catch()` global tratando `ApplicationError`, `HttpException` (incl. `ValidationPipe`, `404`, `413`, JSON malformado) e fallback `500 INTERNAL_SERVER_ERROR` no envelope canônico sem vazar stack/SQL; fallback automático de `correlationId` do CLS em `RecordAuditLogUseCase` e `EnqueueOutboxEventUseCase`.
  2. **Segurança, Env & Cookies (`A01-01`, `A01-02`, `A01-05`, `A01-07`, `A01-10`, `A01-15`, `A01-20`):**
     - `env.schema.ts`: `NODE_ENV` `z.enum(['development','test','production'])`, URLs `.url()`, `API_PORT` `1..65535`, segredos `.min(32)` fora de `test`, remover `REFRESH_TOKEN_SECRET` e métodos mortos `createRefreshToken`/`verifyRefreshToken` de `AuthTokenService`, adicionar `COOKIE_SAME_SITE` (default `lax`), `COOKIE_DOMAIN` (default vazio), `CORS_ORIGINS`, `TRUST_PROXY` (`0` dev / `1` prod).
     - `main.ts`: `helmet`, `app.set('trust proxy', envConfig.getTrustProxy())`, limite JSON global enxuto (reservando `5mb` apenas onde necessário); instalar `@nestjs/throttler` com storage Redis (fallback memória sem Redis) protegendo `/auth/login`, `/auth/register`, `/auth/refresh`.
     - `AuthController.refresh`: `response.clearCookie(...)` com flags idênticas em qualquer `401` terminal; `sameSite` vindo de `COOKIE_SAME_SITE`.
     - Credencial local em `identities.passwordHash` (`providerId = normalizedEmail`), `Argon2Adapter.compare` retornando `false` em hash malformado, normalização `email`/`username` + tradução `P2002` → `409`, dummy Argon2 anti-timing no login, `Clock`/`Random` injetados em `CreateUser`/`CreateIdentity`/`CreateRefreshTokenSession`. Após cutover dos specs e código, aplicar **Migração M2** (`DROP COLUMN users.password`).
     - `user.status === 'ACTIVE'` verificado em `PrismaFederationAccessChecker` (join na mesma query) e `GET /auth/me` (leitura real no banco) + revogação de sessões em `RefreshTokenUseCase` quando conta inativa; `revokeAllByFamilyId(familyId, revokedAt)` filtrando `revokedAt: null` e `LogoutUseCase` usando `revokeIfActive`; `iss`/`aud` no `JwtAdapter`, guarda `context.getType() !== 'http'` no `JwtAuthGuard`, correção de typos `HasherProvider` e `IdentityAlreadyInUseError`.
  3. **Outbox, Recursos & Auditoria (`A01-11`, `A01-13`, `A01-18`):**
     - Allowlist explícita em `EnqueueOutboxEventUseCase` (apenas eventos com consumidor registrado — hoje `'DraftRoomUpdated'`).
     - `OutboxRelayService`: remover transação única longa para I/O externo (processar por item com timeout), tratar `error.message === ''`, backoff exponencial com jitter determinístico via `Random`, tie-breaker `id ASC`.
     - `PrismaService.onModuleDestroy()` (`$disconnect()` + `pool.end()`), `DatabaseModule` proxy ignorando lifecycle hooks NestJS, `RedisIoAdapter` sem leak no `catch`, `WsRateLimiterService` com evicção FIFO/LRU acima de `5_000` chaves + log `warn` em erro Redis, `PrismaAuditLogRepository` ordenado `createdAt DESC, id DESC` com paginação por cursor e filtros (`actions`, `entityType`) direto no SQL.
  4. **Testes:** atualizar/criar specs unitários de todos os arquivos + ciclo E2E completo em `apps/api/test/app.e2e-spec.ts` (registro, login, flags `httpOnly/sameSite=lax`, rotação, detecção de reuso + revogação de família, limpeza de cookie em `401`, logout, `400 VALIDATION_ERROR`).

### Bloco `1C` — Frontend Auth, Anti-Open Redirect, Higiene Next.js & Runner de Testes Web

- **Branch sugerida:** `fix/wave-1c-web-auth-and-test-runner`
- **IDs cobertos:** `A01-01` (UI), `A01-03`, `A01-04`, `A01-16`, `A01-17`, `A01-20` (UI), `A12-11` (parcial: `?redirect` entre `/login`↔`/signup`), `A17-17`/`A18-16`/`A19-16` (parcial: script `"test"` em `apps/web/package.json`)
- **Escopo técnico:**
  1. Sanitizador puro `sanitizeRedirectPath` em `use-auth-actions.ts` (relativo interno, bloqueando `//`, `\`, `/login`, `/signup`) + `proxy.ts` preservando `pathname + search` + propagação de `?redirect=` nos links entre `/login` e `/signup`.
  2. `LoginForm` e `CreateUserForm`: banner `role="alert"`, mapeamento por `code` (`INVALID_CREDENTIALS`, `EMAIL_ALREADY_IN_USE`, `USERNAME_ALREADY_IN_USE`, `VALIDATION_ERROR` com `details` → `setError`), tratamento de erro de rede/timeout, `isSubmitting` anti-double-submit, named exports + `<Suspense>`, `htmlFor`/`id`/`type="email"`/`autoComplete`, imagens locais (sem `lh3.googleusercontent.com`), `"Comunidades"` → `"Federações"`, botões Discord/Google `disabled` + `"Em breve"`, ocultar métricas/ticker fictícios da lateral de `/login`.
  3. `auth.store.ts` / `api.ts` / `auth-provider.tsx`: contador `authEpoch` contra corrida `logout()` × `refreshAccessTokenSingleFlight()`, `AuthUser.role`, `isTokenExpired <=`, `timeout: 10_000` em `authBase`, remover `authApi.refresh()` fora do single-flight, pular hidratação em `/login`/`/signup`, redirecionar para `/login` em `401` após cookie limpo pelo backend.
  4. `next.config.ts`: remover `ignoreBuildErrors: true`; atualizar metadata de `apps/web/app/layout.tsx` (remover `"Create Turborepo"`).
  5. **Runner de testes do `apps/web`:** adicionar script `"test"` em `apps/web/package.json` integrado ao `pnpm test` do Turborepo (executando todos os `*.test.ts(x)` do frontend; testes de protótipos obsoletos serão saneados nas Ondas 3/7/8/9, garantindo desde já execução contínua no CI).

### Bloco `1D` — Empacotamento ARM64, `GET /health`, CI/CD, Scripts S3 & Runbook (100% Testável Local + CI)

- **Branch sugerida:** `feat/wave-1d-prod-packaging-ci-staging`
- **IDs cobertos:** `A01-02` (infra), `A01-21`, `A01-22`, `A01-23`, `A01-24` (`ADR 0007`)
- **Escopo técnico (entrega 100% do código/infra/scripts/runbook pronto — zero código fica pendente para a VM):**
  1. `GET /health` (`@Public()`) na API verificando conectividade real com PostgreSQL (`SELECT 1`) e Redis (`PING`), sem vazar detalhes internos + testes unitários/controller.
  2. `apps/api/package.json`: mover `@repo/database` de `devDependencies` para `dependencies`; `packages/database/package.json`: script `migrate:deploy` (`prisma migrate deploy`).
  3. `apps/web/next.config.ts`: habilitar `output: 'standalone'`.
  4. `apps/api/Dockerfile` e `apps/web/Dockerfile` multi-stage sobre **`node:22-bookworm-slim` (`>= 22.18`, `linux/arm64` / multi-arch, glibc — nunca Alpine)** usando obrigatoriamente **`turbo prune api --docker`** / **`turbo prune web --docker`** (para descobrir e compilar automaticamente os `packages/*` atuais e futuros — como `@repo/contracts` no `2A` — sem hardcode de pastas nos Dockerfiles), respeitando `onlyBuiltDependencies` do `pnpm-workspace.yaml` (`argon2`, `prisma`, `@prisma/engines`, `sharp`), incluindo `packages/database/prisma` no estágio `runner` da API (para `migrate:deploy`) e `NEXT_PUBLIC_API_URL` via `build-arg` no `web`.
  5. `docker-compose.prod.yml` + `Caddyfile`: `caddy` (HTTPS automático Let's Encrypt via `DOMAIN` DuckDNS em prod e modo HTTP/local para smoke test, volumes `caddy_data`/`caddy_config`, `handle_path /api/*` → `api:3001` incluindo `/api/socket.io` WS nativo, resto → `web:3000`), `web`, `api` (rodando `migrate:deploy` antes de `node dist/main`, volume `opt_data:/data/opt`, `OPT_STORAGE_DIR=/data/opt`), `postgres` (`postgres_data`), `redis` (`--appendonly yes --maxmemory-policy noeviction --maxmemory ...`, volume `redis_data`).
  6. `.github/workflows/ci.yml`:
     - Job de qualidade em todo PR/push (`pnpm test`, `pnpm lint`, `pnpm check-types`, `pnpm build`);
     - Job de validação **nativa `linux/arm64`** no runner gratuito **`ubuntu-24.04-arm`** do GitHub Actions (repositório público) construindo `apps/api/Dockerfile` e `apps/web/Dockerfile` com cache de camadas GHA (`type=gha`) e subindo smoke test contra `GET /api/health`, comprovando compatibilidade ARM64 (`argon2`, Prisma, Next standalone) **sem depender de VM Oracle**.
  7. `.github/workflows/deploy.yml`: acionamento via `workflow_dispatch` (e opcional em push na `main` condicionado aos secrets `DEPLOY_HOST`/`DEPLOY_SSH_KEY`, sem falhar o CI enquanto a VM não existir) executando SSH na VM Oracle `us-ashburn-1` → `git pull` → `docker compose -f docker-compose.prod.yml up -d --build` → check `GET /api/health`.
  8. **Artefatos operacionais entregues prontos no repositório:**
     - `.env.prod.example`: template completo comentado de todas as variáveis da VM (nunca commitar `.env.prod` real);
     - `scripts/backup-postgres-s3.sh`: executa `pg_dump | gzip`, envia via protocolo S3 padrão usando `BACKUP_S3_*` (compatível com Backblaze B2, Cloudflare R2, AWS S3 e MinIO local) e aplica retenção rotativa (`BACKUP_RETENTION_DAYS`, padrão `14`);
     - `scripts/restore-postgres.sh`: restaura um `.sql.gz` (local ou baixado do bucket `BACKUP_S3_*`) em banco alvo e valida contagem básica de tabelas;
     - `docs/infra/deploy-staging-runbook.md`: passo a passo copiável de provisionamento da VM Oracle (`1 OCPU / 6 GB RAM`, `us-ashburn-1`, swap 2 GB, firewall OCI + `iptables`), DuckDNS, Backblaze B2, instalação do `cron` diário e execução do Checkpoint `7D`.

- **Inventário Oficial de Variáveis & Secrets Necessários na Ativação Real (`7D`):**

  | Variável / Secret             | Onde configurar       | Consumidor(es)                | Valor / Exemplo em Produção (Oracle + DuckDNS + B2)                                   |
  | :---------------------------- | :-------------------- | :---------------------------- | :------------------------------------------------------------------------------------ |
  | `DOMAIN`                      | `.env.prod` (VM)      | `caddy`, `web`, `api`         | `thelegacy.duckdns.org` (subdomínio DuckDNS apontando para o IPv4 reservado da VM)    |
  | `NEXT_PUBLIC_API_URL`         | `.env.prod` (VM)      | `web` (build-arg)             | `https://thelegacy.duckdns.org/api`                                                   |
  | `WEB_URL`                     | `.env.prod` (VM)      | `api`                         | `https://thelegacy.duckdns.org`                                                       |
  | `CORS_ORIGINS`                | `.env.prod` (VM)      | `api`                         | `https://thelegacy.duckdns.org`                                                       |
  | `NODE_ENV`                    | `.env.prod` (VM)      | `api`, `web`                  | `production`                                                                          |
  | `API_PORT`                    | `.env.prod` (VM)      | `api`, `caddy`                | `3001` (interno na rede Docker)                                                       |
  | `TRUST_PROXY`                 | `.env.prod` (VM)      | `api`                         | `1` (1 hop do Caddy)                                                                  |
  | `COOKIE_SAME_SITE`            | `.env.prod` (VM)      | `api`                         | `lax` (`ADR 0007` — preserva links `/app/federations/join/[code]`)                    |
  | `COOKIE_DOMAIN`               | `.env.prod` (VM)      | `api`                         | _(vazio — cookie host-only; `duckdns.org` está na Public Suffix List)_                |
  | `POSTGRES_USER`               | `.env.prod` (VM)      | `postgres`, `backup`          | `thelegacy`                                                                           |
  | `POSTGRES_PASSWORD`           | `.env.prod` (VM)      | `postgres`, `api`, `backup`   | Senha forte aleatória (`openssl rand -hex 24`)                                        |
  | `POSTGRES_DB`                 | `.env.prod` (VM)      | `postgres`, `api`, `backup`   | `thelegacy`                                                                           |
  | `DATABASE_URL`                | `.env.prod` (VM)      | `api`, `prisma`               | `postgresql://thelegacy:<POSTGRES_PASSWORD>@postgres:5432/thelegacy?schema=public`    |
  | `REDIS_URL`                   | `.env.prod` (VM)      | `api` (BullMQ/Socket.IO/rate) | `redis://redis:6379` (ou com senha se configurado `REDIS_PASSWORD`)                   |
  | `ACCESS_TOKEN_SECRET`         | `.env.prod` (VM)      | `api`                         | Segredo aleatório `>= 32` chars (`openssl rand -hex 32`)                              |
  | `ACCESS_TOKEN_EXPIRES_IN_MS`  | `.env.prod` (VM)      | `api`                         | `900000` (15 min)                                                                     |
  | `REFRESH_TOKEN_EXPIRES_IN_MS` | `.env.prod` (VM)      | `api`                         | `604800000` (7 dias; `REFRESH_TOKEN_SECRET` removido em `1B`)                         |
  | `OPT_STORAGE_DIR`             | `.env.prod` (VM)      | `api`                         | `/data/opt` (montado no volume persistente `opt_data`)                                |
  | `BACKUP_S3_ENDPOINT`          | `.env.prod` (VM)      | `backup-postgres-s3.sh`       | `https://s3.<region>.backblazeb2.com` (ex.: `https://s3.us-east-005.backblazeb2.com`) |
  | `BACKUP_S3_REGION`            | `.env.prod` (VM)      | `backup-postgres-s3.sh`       | `<region>` do bucket B2 (ex.: `us-east-005`)                                          |
  | `BACKUP_S3_BUCKET`            | `.env.prod` (VM)      | `backup-postgres-s3.sh`       | Nome do bucket privado no Backblaze B2 (ex.: `thelegacy-pg-backups`)                  |
  | `BACKUP_S3_ACCESS_KEY_ID`     | `.env.prod` (VM)      | `backup-postgres-s3.sh`       | `keyID` da Application Key restrita ao bucket                                         |
  | `BACKUP_S3_SECRET_ACCESS_KEY` | `.env.prod` (VM)      | `backup-postgres-s3.sh`       | `applicationKey` da Application Key restrita ao bucket                                |
  | `BACKUP_RETENTION_DAYS`       | `.env.prod` (VM)      | `backup-postgres-s3.sh`       | `14`                                                                                  |
  | `DEPLOY_HOST`                 | GitHub Actions Secret | `deploy.yml`                  | IPv4 público reservado da VM Oracle (ou subdomínio DuckDNS)                           |
  | `DEPLOY_USER`                 | GitHub Actions Secret | `deploy.yml`                  | Usuário SSH na VM (ex.: `ubuntu`)                                                     |
  | `DEPLOY_SSH_KEY`              | GitHub Actions Secret | `deploy.yml`                  | Chave privada SSH dedicada para deploy (ED25519)                                      |
  | `DEPLOY_PORT`                 | GitHub Actions Secret | `deploy.yml`                  | `22` (ou porta SSH customizada)                                                       |
  | `DEPLOY_PATH`                 | GitHub Actions Secret | `deploy.yml`                  | Diretório do repo na VM (ex.: `/opt/the-legacy`)                                      |

- **Critério de aceite do Bloco `1D` (100% local + CI, sem VM):**
  1. `docker compose -f docker-compose.prod.yml up --build` sobe a stack completa localmente (`caddy` + `web` + `api` + `postgres` + `redis`), `GET /api/health` responde `200`, login/cadastro/refresh/logout funcionam atrás do Caddy sem loop e `/app/federations/join/[code]` preserva sessão sob `sameSite=lax`;
  2. `scripts/backup-postgres-s3.sh` + `scripts/restore-postgres.sh` testados em container local (Postgres + storage S3 local/MinIO efêmero ou arquivo local em teste);
  3. GitHub Actions verde tanto no job padrão quanto no build **`linux/arm64`** nativo (`ubuntu-24.04-arm`).
- **Ativação em Nuvem (Zero código adicional):** quando o desenvolvedor provisionar a VM Oracle + DuckDNS + Backblaze B2 e preencher as variáveis/secrets da tabela acima, basta executar o **Checkpoint Operacional `7D`** (posicionado em `#43`, após `10C`, para finalizar toda a V1 antes de colocar em produção — ou antecipável a qualquer momento após `1D`).

---

## 6. ONDA 2 — Pacote `@repo/contracts` (`ADR 0008`), Políticas Transversais & Option File / `Player` (`A03`)

> **Por que antes de tudo de negócio?** Cria a fonte única de contratos/regras puras compartilhadas e garante que a matéria-prima de toda federação (`.opt`, clubes, jogadores, `growthType`, `basePlayablePositions` e escala `1..99`) seja 100% segura e fiel antes de mexer no Wizard e nos módulos pós-deploy.

### Bloco `2A` — Criação de `packages/contracts` (`@repo/contracts`) + Consolidação de Políticas Transversais

- **Branch sugerida:** `feat/wave-2a-contracts-package-and-shared-policies`
- **IDs cobertos:** `ADR 0008`, `Premissa #30`, `A03-17`, `A04-15` (`DynamicSlider`), `A15-17` (formatador/tipos), `A16-14` (constantes PES 6), `T01-07` (helper OVR), `T01-09` (posições/aliases PES 6), `T03-03`, `T03-04`, `T03-05` (helper `half_up`), `T03-06`, `T05-07`, `T05-09`
- **Escopo técnico:**
  1. **Criar `packages/contracts` (`@repo/contracts`):** pacote TS estritamente puro (zero NestJS/React/Prisma, named exports, compilado no `turbo.json` via `^build`, suíte unitária integrada ao `pnpm test`) contendo:
     - **Constantes & Limites:** `MIN_SQUAD_SIZE = 11`, `MAX_SQUAD_SIZE = 32`, `MIN_OVR = 1`, `MAX_OVR = 99`, `MIN_CLUBS = 2`, `MAX_CLUBS = 140`, `MIN_CLUBS_PER_LEAGUE = 2`, `MAX_CLUBS_PER_LEAGUE = 32`, `MAX_DIVISIONS = 5`, `MAX_CUPS = 10`, `MAX_LEAGUE_ROUNDS = 62`, `MAX_MONETARY_ENTRY_AMOUNT = 1_000_000_000_000n`, `OPT_PAYLOAD_LENGTH`, `OPT_MAX_UPLOAD_BYTES`.
     - **Enums & Tipos Canônicos:** papéis, `FederationStatus` (`open | request | closed`), `FederationMemberStatus` (`bound | staff | waitlist | unassigned | spectator`), `LaunchMode` (`open_registrations | active_season`), `ClubDrawMode` (`random_all | top_down_divisions | division_pots`), `ResultDetailLevel` (`full_with_cards | score_and_scorers | score_only`), `PlayerRatingsMode` (`off | optional | required`), `ResultApprovalMode` (`manual | auto_timed`), `SurplusPolicy` (`free_agents | admin_pool`), `TiebreakerId` (`goals_for`, `"draw"` último), `Weekday` (`mon..sun`), `LedgerCategory` (incl. `balance_cap_adjustment`), códigos estáveis `ApiErrorCode` e tipo `ValidationErrorDetail`.
     - **Catálogos PES 6:** 12 posições oficiais (`GK..CF`, sem `SWB`) + mapa completo de aliases (`LM/RM/LW/RW/SMF/WG/ST/CBT/CWP/ASW`) → setor (`GK/DEF/MID/FWD`), 26 stats `1–99`, 4 stats `1–8`, 23 estrelas, 41 tactical roles `0..40`, **tabela de decodificação de `growthType`** (byte `86` + fallback `standard`), **Catálogo Declarativo Global `GK ↔ Linha`** (`eligibility` + `allowAutoAllocateForGK`, partição `1+7+12+6` e `2+2+19`, `TRN-POS-01`), **`AgingPolicyConfig`** (`early`/`standard`/`late` + offset `GK +3`, grupos Físico vs Técnico, `TRN-AGE-01`).
     - **Funções Puras Compartilhadas:** `calculateLeagueTotalRounds(clubsCount, format)`, `calculateLeagueMatchesPerClub(clubsCount, format)`, `hasCupSemifinals(cupConfig)`, `formatOverallDecimal(value)` (`toFixed(1)`), `formatCompactCurrency` / `formatExactCurrency` (com `B` e promoção correta em `999_500`/`999_950_000`, sem `1000k`, `T03-06`), `percentToBps` + `applyBasisPointsHalfUp` (`BigInt`, `T03-05`), motor puro de pirâmide/fila contínua (`CMP-DIV-01`).
  2. **Pacote `@repo/ui`:** substituir `MonetaryInput` (`packages/ui/src/components/ui/monetary-input.tsx`) pela versão estritamente inteira com `currencySymbol` dinâmico (`T03-03`); adicionar `aria-label` nos thumbs de `DynamicSlider` (`A04-15`).
  3. **Backend `apps/api/src/shared/`:**
     - Consolidar `toSafeMonetaryNumber` único lançando `DomainError('MONETARY_RANGE_OVERFLOW')` (`422`), removendo duplicatas em `pes6-squad.constants.ts` e nos 5 use cases de `modules/federation` (`T03-04`);
     - Unificar `shouldMaskClubRoster`, `deriveIsPreDrawnRoster` e `deriveIsLiveDraftPending` em `shared/domain/federation/federation-visibility.policy.ts`, removendo `roster-visibility.service.ts` e as cópias em `list-user-federations` e `get-federation-finances-overview` (`T05-07`);
     - Expor `memberStatus` em `FederationAccessContext` (`T05-09`);
     - Helper único de seleção de temporada priorizando `active` antes de `draft` (`T05-07`).

### Bloco `2B` — Option File (`.opt`) Seguro em `worker_threads`, Fidelidade Binária, `growthType` & `Player`

- **Branch sugerida:** `fix/wave-2b-opt-parser-security-and-player-domain`
- **IDs cobertos:** `A03-01`, `A03-02`, `A03-04`, `A03-05`, `A03-06`, `A03-07`, `A03-08`, `A03-09`, `A03-10`, `A03-11`, `A03-12`, `A03-13`, `A03-14`, `A03-15`, `A03-16`, `A03-18` _(Obs.: `A03-03` — Exporter `.opt`/`.max` — é entregue na Onda 10 / Fase 7)_
- **Escopo técnico:**
  1. **Migração M4:** `players.basePlayablePositions String[]` (backfill de `playablePositions`), `players.retiringAtSeasonEnd Boolean @default(false)`, `CHECK`s faltantes em `players`, `option_file_snapshots.projectionVersion Int @default(1)` + índice único parcial `WHERE "isDefaultTemplate" = true` (`A03-02`, `A03-06`).
  2. **Segurança & Concorrência OPT (`A03-01`, `A03-02`, `A03-07`, `A03-08`):**
     - Remover `@Public()` de `GET /option-file/catalog`; validar UUID + autorização em `GET /option-file/snapshots/:snapshotId` (`isOfficialTemplate || uploadedByUserId === user.id || membroDeFederacaoVinculada`, senão `404`); aplicar `@Throttle` dedicado;
     - Executar parsing de `POST /option-file/parse` em **`worker_threads`** com semáforo de concorrência;
     - `ParseAndStoreOptionFileUseCase`: tratar `P2002` (convergir idempotentemente para `cacheHit: true`), re-parsear em `cacheHit` se `projectionVersion` defasada / sem `formationsJson`/`growthType`, registrar `audit_log` (`OPT_SNAPSHOT_IMPORTED`, `OPT_DEFAULT_TEMPLATE_PROMOTED`), reparar `storageKey` em transação;
     - `LocalOptionFileBinaryStorage`: resolver `OPT_STORAGE_DIR` independente de `cwd` (absoluto obrigatório em prod), escrita atômica `.tmp.<uuid>` + `rename()` verificando `sha256` em `EEXIST`, regex permitindo `base/<sha256>.opt.bin` e `exports/<fed>/<season>/v<N>.opt.bin` sem path traversal;
     - `OptParseError` com `ErrorKind` corretos (`400`/`404`/`413`/`422`), Multer `413` normalizado para `OPT_FILE_TOO_LARGE` pt-BR no filtro global.
  3. **Fidelidade Binária & `Player` (`A03-04`, `A03-05`, `A03-06`, `A03-10`, `A03-13`, `A03-14`):**
     - Parser: `shirtName` ASCII uppercase máx. 15 chars (`OPT-STR-01`), `name` UTF-16LE máx. 15 chars, `shirtNumber: number | null` para `0xFF`, filtrar/alertar `optPlayerId` fantasma/duplicado, `OptParseWarning` explícitos em `regPos`/`natCode`/`roleCode`/`GK↔linha`, `resolveStarterIndex` fallback `1` (nunca GK `0`), detecção `.psu` por `gameID` + teto `256 KB` em `headerData` + validar 4 bytes finais `.xps`, manter 10 checksums 100% estritos;
     - `Player`: `basePlayablePositions`, guarda `TRN-POS-01` em evoluções, `Player.create` vs `Player.rehydrate`, `Number.isFinite` em `calculatePes6Overall`, injetar `PlayerOverallCalculator` + deduplicar `optPlayerId` em `ProvisionFederationPlayersUseCase`, métodos paginados e de atualização/consulta por `optPlayerId` em `PlayerRepository`;
     - CLI `import-opt-template`: `stat` antes de `readFile` + validação estrita de flags;
     - Docs: tabela oficial `growthType` em `docs/ai/opt-chaves-e-tabelas.md` e atualização de `opt-formato.md`/`ADR 0003`/`catalogo-de-regras.md` (`A03-05`, `A03-15`).
  4. **API Projeção Leve + Frontend OPT (`A03-05`, `A03-09`, `A03-11`, `A03-12`, `A03-18`):**
     - `OptionFileController`: projeção leve no repo (sem `squadsJson`/`formationsJson`/`containerMeta`), `ETag` imutável por `sha256`, expor `growthType` + rótulo + ficha de atributos, retornar `originalClubName: string | null` sem `logoUrl: ''`;
     - Frontend: carregar catálogo **1 única vez no layout/provider do Wizard** (`apps/web/app/app/federations/new/layout.tsx`), mover tipos para `apps/web/types/option-file.ts`, remover `apps/web/hooks/use-uploader.ts` morto, `fetchDefaultOptCatalogServer` retornando erro explícito (com `AbortSignal.timeout`), `parseOptFileClient` sem `Content-Type` manual + `AbortSignal`, `validateOptFile` aceitando `KONAMI-WIN32WEXUOPT`, exibir `snapshot.warnings`, mapear erros por `code`, `retry()` e limpeza de `404` em `useActiveOptCatalog`, botão `X` sem descartar OPT customizado anterior, e `selectDefaultCatalogPlayerIds` com fallback por categoria para OVR `1..99` (sem `DEFAULT_EXCLUDED_POOL_IDS`).
  5. **Testes (`A03-16`):** cobrir bordas binárias, `P2002`, `cacheHit` legado, CLI, `PlayerRepository` chunking `> 500`, `option-file.api`, `useActiveOptCatalog` e `FederationOptUpload` com IDs `OPT-*`/`SQD-*`.

---

## 7. ONDA 3 — `@repo/draft-core`, Wizard Completo (Passos 01–06) & `DeployFederationUseCase` (`A04`–`A11`)

> **Por que em 4 PRs sequenciais dentro de uma única Onda?** Os 6 passos do Wizard, os schemas de `sessionStorage`, `@repo/draft-core` e `DeployFederationUseCase` compõem um único funil atômico. Ao final desta Onda, qualquer nova federação criada pelo Wizard nasce 100% íntegra no PostgreSQL (UUIDs traduzidos, `Federation.timezone`, `division.clubIds`, zero playoffs, `1..99`, `DRF-FIN-01`, `DRF-VIA-02`, manifesto SHA-256 server-side).

### Bloco `3A` — Migração SQL M5 (Federação/Competições/Zero Playoffs) & Evolução de `@repo/draft-core`

- **Branch sugerida:** `feat/wave-3a-draft-core-and-competitions-migration`
- **IDs cobertos:** `A04-07`, `A04-08` (core), `A05-01` (SQL), `A05-10`, `A05-13` (SQL), `A06-02` (SQL), `A06-06` (SQL `priority`), `A06-11`, `A07-03` (SQL `timezone`), `A07-11` (SQL), `A08-10` (SQL `balance_cap_adjustment`), `A08-13` (SQL), `A11-06` (SQL tabela idempotência), `A11-08` (SQL `timezone`), `A11-13`, `T01-01` (core), `T01-04` (core), `T01-05` (core), `T01-08` (core), `T01-09` (core), `T01-11` (`draft-core` specs), `A14-01` (core `computeOpeningBid`), `A14-16` (core), `A14-18` (limpeza `DraftConfig`)
- **Escopo técnico:**
  1. **Migração M5:** executar integralmente o especificado na §3 (M5) + testes em `database-constraints.e2e-spec.ts`.
  2. **Evolução de `@repo/draft-core` (dependendo de `@repo/contracts`):**
     - Implementar função pura unificada de **Cota Mínima + Vagas Livres + Proteção de Excedente Global + guarda 2D `Posição × OVR`** (`DRF-OVR-01`, `DRF-VIA-01/02`, `A04-08`); rejeitar `overallRules` sobrepostas (removendo `if (!isDisjoint) return true` em `DRF-FIN-01`, `A04-07`) e rejeitar `rule.id` duplicado (`T01-08`).
     - Evoluir `simulateBalancedDraft` para usar o avaliador 2D (ou witness determinístico do solver), garantindo alocação válida sempre que factível (`T01-01`).
     - Substituir fatiamento posicional em `resolveClubOrder` e `getDivisionAssignments` por `division.clubIds` / `club.divisionId` explícitos (corrigindo `uniqueClubs` vs `canonicalClubs` `T01-04` e inversão `T01-05`).
     - Implementar validador financeiro único clube a clube **`checkOpeningAuctionFinancialFeasibility`** (`DRF-FIN-01`, `A08-04`, `A11-02`): sem tabela hardcoded `1M..14M` (`A08-03`, `A14-01`), piso mínimo `>= 1` (fixo ou `%` `10%..100%` sobre `ovrReferenceValueTiers` com efetivo `>= 1`), checando `initialBudget >= minSquadSize * pisoMinimo` + cotas `overallRules`, e retornando déficit exato por clube.
     - Extrair `advanceOpeningAuctionSchedule` e `validateAuctionNomination` como funções puras únicas (`A14-16`); remover `bandTemplates` piso `70` e sigla `SWB` (`T01-09`); remover `pauseTimerOutsideHours`, `allowPickTrading`, `skip_turn` e atualizar `surplusPolicy: 'free_agents' | 'admin_pool'` (`A11-03`, `A14-18`).
     - Atualizar todas as suítes de `@repo/draft-core` (`T01-11`).

### Bloco `3B-1` — Backend: DTOs Estritos, `CompetitionStageCompiler` & `ProvisionSeasonCompetitionsUseCase`

- **Branch sugerida:** `fix/wave-3b1-backend-deploy-dtos-and-competitions`
- **IDs cobertos:** `A05-01/03/06/07/08/09/11/12/13/16` (BE), `A06-01..09/12/14/16` (BE), `A07-01/02/03/05/06/07/13` (BE), `A08-01/02/07/08/10/12/13` (DTOs), `A09-02/05/06/07/08` (DTOs), `A10-02/03/05/07/08/09/10/11/13/14` (DTOs), `A11-03/05/08/12` (DTOs), `T02-01` (`CompetitionSummaryDto`), `T02-08` (DTO), `T04-03` (BE)
- **Escopo técnico:**
  1. **DTOs & Validação Estrita na Borda:** tipar e validar integralmente `DeployFederationRequestDto`, `DeployLeagueDto` (`clubIds`, `2..32`, `MAX_DIVISIONS = 5`, sem playoffs, sem `calendarMode: 'manual'`, `pointsWin/Draw/Loss 0..10`, `tiebreakers` canônico com `goals_for` e `draw` último, `color #RRGGBB`), `DeployCupDto` (`2..140`, `MAX_CUPS = 10`, `priority`, `startReferenceCompetitionIds[]`, contingência `SKIP|MANUAL|RANDOM`), `DeployFinancesDto` (sem `rawConfig` opaco, percentuais `@IsInt() 0..100`, `1..99` cobertura total, `currencyPreset` enum, sem `season_upfront`/`unassignedClubBehavior`/`reset`/`dynamicMarketValue*`), `DeployOperationsDto` (sem `rawConfig` opaco, sem `auto_immediate`/`releaseClause*`/`windowAppliesTo*`/`emergencyWindowEnabled`/`calendar_week`/aceleração, com `score_and_scorers`, `playerRatingsMode`, `technicalStatsEnabled`, `trainingAllowPositions`, `trainingClubSlotLimit 1..6`, `maxAttributeCap 85..99`, `admin_after_accept`), `DeployDraftDto` (`seed 1..40 @IsNotEmpty()`, parâmetros `opening_auction` com piso `>= 1`, sem `skip_turn`/`pauseTimerOutsideHours`/`allowPickTrading`, `surplusPolicy: free_agents|admin_pool`), `@IsUUID()` em `optSnapshotId`, `timezone` IANA, `connectionType` opcional.
  2. **`ProvisionSeasonCompetitionsUseCase` & `CompetitionStageCompiler`:**
     - Validar `divisionLevel` `1..D` único/contíguo, nomes/siglas únicos na temporada, destinos hierarquicamente válidos sem auto-referência/inversão, extremos zerados (`CMP-ZON-01`), `points_knockout` (`clubsCount >= 4`, `qualifiers <= clubsCount`, Stage 2 _Mata-Mata Final_ com `tiebreak`, `awayGoalsRule`, `thirdPlaceMatch`, `seedingMode: 'seeded_ranking'`), `alternateHomeAway` na stage `LEAGUE` (`T04-03`);
     - Copas `2..140`: separar `initialStageSlots` e `byeStageSlots` (`knockout_bye` só em 2 fases), regras "todos avançam" (`groups_knockout`: `clubsPerGroup >= 3` sem `random`; `league_knockout`: só `seeded_ranking`), `allocatedSlots === totalSlots` obrigatório, rejeitar `sourceCompetitionId: null` silencioso e `kind` invertido, bloquear `all_federation` + outra regra, alinhar default `groupStageMatchFormat: 'round_trip'` (`T04-03`), validador **DAG** unificando `qualificationRules` + `startTrigger` (`A06-02`), `scheduleConfig` discriminado + UTC + `after_round` `1..totalRounds-1` (só Ligas e Stage 1 de copas 2 fases), traduzir `startReferenceCompetitionIds[]` para UUID + `seriesId`;
     - Enriquecer `CompetitionSummaryDto` com `matchFormat`, `totalRounds` (`calculateLeagueTotalRounds`), `promotionSlots`/`relegationSlots`/destinos e `scheduleConfig` (`A05-16`, `A07-05`, `T02-01`).
  3. **Testes:** `deploy-federation-request.dto.spec.ts`, `competition-stage-compiler.spec.ts`, `provision-season-competitions.use-case.spec.ts`, `competition.entity.spec.ts` com IDs `CMP-*`/`PLT-*`.

### Bloco `3B-2` — Backend: `DeployFederationUseCase` Blindado (UUIDs, `DRF-FIN-01`, IDOR OPT & Idempotência)

- **Branch sugerida:** `fix/wave-3b2-backend-deploy-federation-hardening`
- **IDs cobertos:** `A04-04/07/08` (BE), `A07-02/05` (Deploy), `A08-01/04/05/11/15` (Deploy), `A09-02/11` (Deploy), `A10-02/13` (Deploy), `A11-01/02/03/05/06/08/09/10/12/16/17` (BE), `T01-02`, `T01-06` (BE), `T01-11` (`deploy-federation.use-case.spec`), `T02-04` (BE `100M`), `T02-08` (`formatLabel`), `T04-02` (Deploy), `T05-08` (Deploy IDs)
- **Escopo técnico:**
  1. **Segurança & Pré-Validações:** checar posse/acesso de `optSnapshotId` contra IDOR (`A11-12`); recalcular OVR canônico via `calculatePes6Overall` antes de validar `overallRules` e `rosterSnapshot` (`A11-02`); validar `preAllocatedPlayers` (sem duplicatas, órfãs nem fora da pool, `T01-06`), `overallRules` disjuntas + `checkInitialDraftSetupFeasibility` também em `post_deploy`, `DRF-FIN-01` clube a clube, `FIN-SAL-01` cobertura 100% da pool em `1..99`, `division.clubIds` partição exata de `selectedClubIds`, `resolveInitialClubBudget` sem fallback silencioso `100M` (`T02-04`), bloqueio `active_season` com draft pós-deploy/`club_draw`, bloqueio `pre_deploy` sem `rosterSnapshot` (e `rosterSnapshot` fora de `pre_deploy`), `isDrawLocked = true` automático em `pre_deploy`, normalização de `clubAssignment` (`respectDivisionsOnDraw`, `hidePreDrawnRoster`, `allowPreferenceList`, `drawMode` — `A11-10`).
  2. **Ordem Transacional & Tradução de UUIDs (`A11-05`, `A07-02`, `A08-01`, `A10-02`, `T05-08`):** provisionar `Competitions` e `Clubs` (via `division.clubIds`) → traduzir **100% das chaves temporárias para UUIDs reais** em `financesConfig` (`divisionBudgets`, `clubBudgets`, `positionPrizesByDivision`, `cupPrizesByCup`, `matchBonusOverridesByCompetition`), `operationsConfig.transferWindows` (+ datas em UTC ISO-8601 `Z`), `setupConfig.preAllocatedPlayers` e `draftConfig.manualClubOrder` → gravar `Season` já com JSONBs canônicos e limpos.
  3. **`SquadGamePlan` 364B (`T01-02`):** inicializar planos táticos **exclusivamente quando `hasPreDeployAutoRoster === true`** (nunca em `post_deploy`).
  4. **Idempotência, Rate Limit & Metadados (`A11-06`, `A11-08`, `T02-08`):** `Idempotency-Key` em `POST /federations/deploy` (tabela `deploy_idempotency_records` por `ownerUserId`), retry em colisão `P2002` de `inviteCode`, `@Throttle` dedicado, cálculo server-side de `manifestFingerprint` (SHA-256) e `manifestSnapshot` completo, `scheduleCadence` derivado da liga principal, `formatLabel` derivado das competições reais, `salariesEnabled` único sem contradição.
  5. **Testes (`A11-17`, `T01-11`):** reescrever/expandir `deploy-federation.use-case.spec.ts` (corrigindo OVR obsoleto e `points_knockout` 2 clubes) cobrindo todos os bloqueios e casos de borda com IDs `FED-*`/`DRF-*`/`FIN-*`.

### Bloco `3C-1` — Frontend Wizard: Schemas Unificados, `WizardStepHeader` & Passo 01 (`setup`)

- **Branch sugerida:** `fix/wave-3c1-wizard-schemas-and-step1-setup`
- **IDs cobertos:** `T05-06` (base + Passo 01), `T04-07` (`WizardStepHeader`), `T01-06/08/09/11` (Passo 01), `A04-01..16`
- **Escopo técnico:**
  1. **Infra Compartilhada do Wizard:** criar `apps/web/app/app/federations/new/_shared/wizard-storage-schemas.ts` (1 schema Zod versionado canônico por passo `step1..step6`, sem cópias divergentes, `T05-06`); auto-save reativo + badges de pendência no `WizardStepHeader` (`A04-01`, `T04-07`).
  2. **Passo 01 (`setup` — `A04-01..16`):**
     - Tratar `isLoadingSnapshot`/`snapshotLoadError` sem corromper `.opt` customizado; confirmação ao trocar `.opt` / _"Usar Padrão"_ com customizações (sem recálculo heurístico de OVR);
     - Faixa `1..99` no modal OVR + inputs numéricos + slider + presets desde `1` + remover `DEFAULT_EXCLUDED_POOL_IDS`; default `16` clubes (`min 2`); `>= 1` por setor; sobreposição OVR e `rule.id` duplicado como **erros bloqueantes**;
     - Pré-alocações: erro bloqueante para clube inativo / fora da pool / duplicata com badges e quick-fixes; regra unificada **cota mínima + vagas livres + excedente global + solver 2D** no modal e em `validateDraftSetup` (UI `COTA OK 2/2`, `3/2 (+1 livre)`, `Vagas livres de OVR: X/Y`, copy `"Mín. X atletas/time"`, sem teto rígido); estado neutro `< 2` clubes;
     - Virtualizar `PlayerPoolSelector`, 1 instância do modal OVR, exibir `age`/`playablePositions`/`growthType`, busca por sigla + ordenação + _"Só selecionados"_, `originalClubName: null → "Sem Clube"`, remover ~1.750 linhas de mocks legados (só 12 posições canônicas PES 6), renomear `overal-ditribution-manager/` → `overall-distribution-manager/`.
  3. **Testes (`A04-14`, `T01-11`):** suítes completas para `validateDraftSetup`, `use-draft-setup-wizard`, modais, upload e `default-player-pool.test.ts` executando no `pnpm test`.

### Bloco `3C-2` — Frontend Wizard: Passo 02 (`competitions` — Ligas, Copas `2..140`/DAG & Calendário/Timezone)

- **Branch sugerida:** `fix/wave-3c2-wizard-step2-competitions`
- **IDs cobertos:** `T05-06` (Passo 02), `T04-08` (Passo 02), `A05-01..15` (UI), `A06-01..16` (UI), `A07-01/03/04/06/07/10/12/13/14` (Passo 02C)
- **Escopo técnico:**
  1. **Ligas & Pirâmide (`A05`):** remover integralmente playoffs (`promotionPlayoffSlots`, `relegationPlayoffSlots`, `promotionPlayoffTarget`) e `calendarMode: "manual"`; SSR catálogo + modelo matemático `CMP-DIV-01` (`D = min(5, ceil(N/20))`, `min = 2`, `max = 32`, `MAX_DIVISIONS = 5`, fila contínua, bloco _"Distribuição de Clubes por Divisão"_ para `D >= 2`, sorteio mantendo tamanhos, reordenação `↑/↓`, ressincronização automática com Passo 01, card _"Base da Pirâmide"_, extremos travados em `0`, destinos filtrados por hierarquia); `points_knockout` (_Mata-Mata Final_, `clubsCount >= 4`, desempate/gol fora/3º lugar, destaque Top N nas zonas); `CMP-PTS-01` (`0..10`, `pointsWin > pointsDraw >= pointsLoss`, `goals_for`, critérios opcionais ativáveis com `>= 1` esportivo e `"Sorteio"` fixo por último — `T04-08`).
  2. **Copas `2..140` & DAG (`A06`):** `MAX_CUPS = 10` + `Copa Nacional` default sincronizada com `N`, `knockout_bye` apenas em 2 fases, regras "todos avançam", `remainingSlots > 0` bloqueante, validador **DAG**, contingência `SKIP | MANUAL | RANDOM`, `after_competition` multi-origem + atalho _"Aguardar todas as origens"_, `after_round` restrito a competições com rodadas em `1..totalRounds-1`, aviso de impacto no `RemoveCompetitionDialog`, `ResizeObserver` em `useCupFlowMeasurements`, auto-save com schema compartilhado (`A05-05`, `A06-15`).
  3. **Calendário (Passo 02C — `A07`):** seletor de **`Federation.timezone`** (IANA, default `"America/Sao_Paulo"`), default `startTrigger: "manual"`, `"date"` obrigatório não-passado em UTC, `recurrent` multi-dia (`mon..sun`), `autoOpenNextRound` travado `false` em `manual`/`none`, duração estimada e data prevista de término informativas.
  4. **Testes (`A05-12`, `A06-14`, `A07-13`):** suítes completas para `competition-validation`, `use-competitions-wizard`, pirâmide/fila contínua, DAG, copas e calendário executando no `pnpm test`.

### Bloco `3D-1` — Frontend Wizard: Passo 03 (`finances`)

- **Branch sugerida:** `fix/wave-3d1-wizard-step3-finances`
- **IDs cobertos:** `A06-12` (Passo 03), `A08-01..16` (UI), `T02-04/05/06/08` (Passo 03), `T04-01` (Passo 03), `T04-02` (Passo 03), `T05-06` (Passo 03)
- **Escopo técnico:**
  1. Auto-save contínuo com schema compartilhado (`wizard-storage-schemas.ts`) + `isLoadingSnapshot`/`snapshotLoadError` (`A08-06`).
  2. Faixa OVR `1..99` sem buracos/sobreposição + cobertura 100% da pool (`A08-02`); `ovrReferenceValueEnabled` opcional (default `false`) + _"Restaurar padrão"_ (`A08-03`); validador `DRF-FIN-01` clube a clube (erro bloqueante se Passo 05 = `opening_auction`, aviso nos demais, `A08-04`).
  3. Remover `season_upfront`, `unassignedClubBehavior`, `dynamicMarketValue*` e `seasonRolloverMode: "reset"` (`A08-05/10`); consumir `division.clubIds` + `matchesPerClub` (sem contar folgas `bye` `T02-05`) + `hasSemifinals` real (`T02-06`) + ordenação por `divisionLevel` (`T02-08`).
  4. Prêmios individuais com Padrão Global + Sobrescrita (`HERDAR`/`PERSONALIZAR`/`DESATIVAR`, Ligas herdando / Copas desativadas, incluindo `Líder de Assistências`, `Mais MOTMs`, `Maior Nota Média`, lendo `resultDetailLevel` para não somar prêmios incompatíveis na projeção `T04-01`); podar chaves órfãs de `matchBonusOverridesByCompetition` (`T04-02`); `divisionMovementAdjustment` cruzado com zonas reais; Seção 7 com erros bloqueantes em valores `<= 0` (`A08-12`); busca/filtro em `by_club` (`A08-14`); zero `"playoffs"` + copy `MAT-WO-01` (`A08-09`); teto salarial opcional global; foco acessível e sub-âncoras (`A08-16`).
  5. **Testes (`A08-15`):** `finances-validation.test.ts` + testes de reducer/auto-save/poda/projeção com IDs `FIN-*`/`DRF-FIN-01`.

### Bloco `3D-2` — Frontend Wizard: Passo 04 (`market` / Operações, Súmula, Disciplina, Prazos, CT & Janelas)

- **Branch sugerida:** `fix/wave-3d2-wizard-step4-operations`
- **IDs cobertos:** `A06-12` (Passo 04), `A07-04/08/09/10/12/13/14` (Passo 04B), `A09-01/03..14` (UI), `A10-01/03/05..15` (UI), `T02-05` (`yellowCardResetRounds`), `T02-07` (Passo 04), `T04-01` (Passo 04), `T04-07` (`loansEnabled` sync), `T04-08` (Passo 04), `T05-06` (Passo 04)
- **Escopo técnico:**
  1. Auto-save completo via schema compartilhado (eliminando gravação parcial de `loansEnabled` `T04-07`, `A09-10`, `A10-10`).
  2. **04A/04C (Placares & Disciplina — `A09`):** remover `auto_immediate`; `resultDetailLevel` (`full_with_cards` _Recomendado_ | `score_and_scorers` | `score_only`) + `playerRatingsMode: 'off'|'optional'|'required'` (auto-`required` com `Maior Nota Média`) + `technicalStatsEnabled` (default `false`); `autoConfirmMatchingScore` em `any`/`winner` sob `auto_timed` (oculto/falso em `manual`); copy IA auxiliar em todos os modos; `"comissário"` (nunca `"moderador"`); `second_yellow`; `cardCountScope` oculto sem suspensões + bloqueio `each_knockout_phase` em `federation_wide` + `max={62}` em `yellowCardResetRounds` (`T02-05`); prêmios incompatíveis como **erro bloqueante** com quick-fixes (`T04-01`) e `ignored-card-tiebreakers` como `info` (`T04-08`).
  3. **04B (Prazos & W.O. — `A07`):** `registerMode: "admin"` bloqueando `auto_wo` e `mark_not_played`, exceção mata-mata abrangendo `points_knockout`, recolher/desabilitar expiração quando 100% das competições forem `"none"`, distinguir `"manual"` vs `"none"` na context bar, exibir linha do tempo clara (`postRoundGraceHours`/`extend_once`) e resumo completo na sidebar.
  4. **04D/04E (Treinos & Mercado — `A10`):** `trainingEnabled` toggle mestre + `trainingAllowPositions` + `trainingClubSlotLimit 1..6` (`NumberStepper`) + `maxAttributeCap 85..99` (remover `calendar_week` e aceleração); remover `windowAppliesToDirectProposals`/`Auctions`, `emergencyWindowEnabled`, `releaseClause*` (renomear `loans-section.tsx`); `fixed_windows` `0` janelas = `warning`, `competition_round` com `roundsCount` real (filtrando `knockout` direto, bloqueando sobreposição e fora de `1..roundsCount`, erro explícito em competição excluída sem reescrever silenciosamente `T02-07`), `ovr_reference_pct` bloqueante sem tabela OVR, `loansEnabled` exigindo `directProposalsEnabled`, sync limpo Passo 03 ↔ Passo 04.
  5. **Testes (`A09-10/13`, `A10-13`):** suítes completas de `operations-validation.test.ts` e `operationsWizardReducer` com IDs `MAT-*`/`TRN-*`/`MKT-*`.

### Bloco `3D-3` — Frontend Wizard: Passo 05 (`draft`), Passo 06 (`review`) & Rota `/f/[slug]`

- **Branch sugerida:** `fix/wave-3d3-wizard-steps-5-6-and-slug-route`
- **IDs cobertos:** `A06-12` (Passo 06), `A07-05` (Passo 06), `A08-11` (Passo 06), `A09-11` (Passo 06), `A10-12` (Passo 06), `A11-01..18` (UI), `T01-01/04/06/08/10/11` (Passos 05–06), `T02-04/07/08` (Passos 05–06), `T04-01/02/03/07` (Passo 06), `T05-06` (Passos 05–06)
- **Escopo técnico:**
  1. **Passo 05 (`draft` — `A11`, `T01`):** `isLoadingSnapshot`/`snapshotLoadError` + auto-save com schema compartilhado; sub-seção dedicada `opening_auction` (`pickTimerSeconds`, `auctionLotTimerSeconds`, `minBidIncrement`, anti-sniping, piso `>= 1` ou `%` OVR com efetivo `>= 1`); validador `DRF-FIN-01`; remover `pauseTimerOutsideHours`, `allowPickTrading`, `skip_turn`; `surplusPolicy: free_agents | admin_pool`; só bloquear falha de `simulation` em `balanced_auto + pre_deploy` (`T01-01`); alinhar `blockingMarginalCodes` ao Passo 01 (`T01-08`); `maxPostDeployRerolls >= 1` quando ativo + `seedDraft` sem perda (`T01-10`); `division.clubIds` unificado (`T01-04`); virtualizar `Pool Excedente` + botões rápidos na ordem manual + copy de spread adaptada (`A11-14`).
  2. **Passo 06 (`review` — `A11`) & Rota `/f/[slug]`:** remover `draft_only`, bloquear `active_season` em draft pós-deploy/`club_draw`, remover warning de cadeado aberto em `pre_deploy`, `connectionType` opcional/editável com presets + sugestão do `.opt`, 2 modos + potes de `club_draw` (normalizado com 1 divisão), normalizar `hidePreDrawnRoster`/`allowPreferenceList`, copy explícita de `allowSpectatorOrAdminWithoutClub` (só `member`), Dossiê e Manifesto completos (`activeBonusCount/5`, sem `releaseClauseEnabled`), `buildDeployFederationApiPayload` sem descartar pré-alocações silenciosamente (`A04-04`, `T01-06`), `Idempotency-Key` no envio + `extractDeployErrorMessage` mapeado por `code` com foco em `slug` no `409` (`A11-11`), limpar `ReviewDeploySuccess` (remover `"Voltar à Revisão"`, `"Abrir Lobby de Vínculo"`, `"Copiar link de convite"`, atalho `/draft`, formatar data no `Federation.timezone`), remover `createDeployedReceipt` e `"Moderação"` (`A11-18`), criar **rota real fina `apps/web/app/f/[slug]/page.tsx`** + endpoint `GET /federations/by-slug/:slug` redirecionando ao destino canônico por UUID (`A11-15`).
  3. **Testes (`A11-17`, `T01-11`):** suítes para `draftWizardReducer`, `reviewWizardReducer`, `federations.api.test.ts`, `review-validation.test.ts`, `draft-engine.test.ts` e `/f/[slug]`.

---

## 8. ONDA 4 — Onboarding, Convites (`/join/[code]`) & Sorteio de Clubes Cego (`club_draw`) (`A12` + `A13`)

> **Objetivo:** Blindar 100% da entrada de técnicos, gestão de convites, fila FIFO e sorteio de clubes (nos 3 modos: `random_all`, `top_down_divisions` e `division_pots` com potes parciais e múltiplas rodadas), eliminando escalação de privilégio, vazamentos pré-lock e corridas de banco.

### Bloco `4A` — Migração SQL M6 & Verificador Puro `club_draw` em `@repo/contracts`

- **Branch sugerida:** `feat/wave-4a-onboarding-club-draw-schema`
- **IDs cobertos:** `A12-04` (SQL), `A12-07` (SQL), `A12-12`, `A13-02/03/04` (SQL), `A13-10` (core), `A13-11`
- **Escopo técnico:**
  1. **Migração M6:** executar integralmente a §3 (M6) (`federation_members.version` + `CHECK`s com `'spectator'` sem `'pending_request'` + índice parcial waitlist; `CHECK`s `federation_invites`/`redemptions`; `club_draw_sessions` multi-rodada `@@unique([seasonId, roundNumber])`, `drawMode`, `serverNonce`, `unassigned*Json`, `CHECK` lifecycle; `club_draw_checkins.potDivisionId` + FK multi-tenant) + testes em `database-constraints.e2e-spec.ts`.
  2. **Pacote `@repo/contracts` (`A13-10`):** extrair função pura determinística de verificação pós-lock do sorteio (`verifyClubDrawFingerprint`) eliminando a duplicação do motor em `apps/web/app/app/federations/_shared/club-assignment.ts`.

### Bloco `4B` — Backend Onboarding, Convites, Resgate & `club_draw` Cego

- **Branch sugerida:** `fix/wave-4b-backend-onboarding-invites-club-draw`
- **IDs cobertos:** `A12-01..11/14/16/17` (BE), `A13-01..05/08/09/12/14/15` (BE), `T05-05`
- **Escopo técnico:**
  1. **RBAC & Defesa em Profundidade (`A12-01`, `T05-05`):** restringir `/invites` e `GET /federations/:id/invites` exclusivamente a `OWNER`/`ADMIN` (removendo `COMMISSIONER`), retornar `actorRole`/`canManageInvites` direto na API, e validar `actorRole ∈ {OWNER, ADMIN}` dentro de **todos** os use cases privilegiados de `modules/federation` (`create/revoke/rotate/list-invites`, `manage-club-draw`, `manage-club-preferences`, `manage-club-changes`, `manage-join-requests`).
  2. **Sigilo `FED-MEM-02` & Auditoria Segura (`A12-02`, `A12-03`):** aplicar `shouldMaskClubRoster` unificado (somente `balanced_auto + pre_deploy` e apenas clubes vagos, inclusive no `preview` de `club_locked`, omitindo `targetClub` em convites inativos); filtrar `audit_logs` por `actions[]` no SQL antes do `LIMIT`, restringindo `JOIN_REQUEST_*`, `PREFERENCE_*`, `CLUB_CHANGE_*`, `CLUB_DRAW_SEED_UPDATED` a `OWNER`/`ADMIN`, adicionando `JOIN_REQUEST_SUBMITTED/CANCELLED` e nomes de técnico/clube em `metadata.summary` (`A12-14`).
  3. **Concorrência, Reserva `club_locked`, Fila FIFO, `spectator` & Trava de Draft (`A12-04..10`, `A12-14`, `A12-17`):**
     - Controle otimista `version` em `federation_members` + `lockFederationForWaitlist` em todas mutações de fila;
     - `club_locked` ativo bloqueia `self_pick` e exclui o clube de `club_draw`; atribuição/troca manual auto-revoga `club_locked` pendente na mesma transação;
     - Bloquear `claim`, aprovação de `club_change_requests` e `unassignMemberClub` quando `DraftSession.status IN ('live', 'paused')`, impedir `admin` de desvincular `owner`, exigir `season.status IN ('draft', 'active')` e `existing.seasonId === activeSeason.id`;
     - Zero consumo de `usedCount` para membro já filiado (`ALREADY_FEDERATION_MEMBER`) ou staff igual/superior (`ALREADY_HAS_STAFF_ROLE`), cancelar `FederationJoinRequest` pendente no resgate, retry em colisão `P2002` de `code` (create/rotate), `@Throttle` em `/invites/:code`, `/redeem`, `/join`, `/join-requests`, `/onboarding`, validar UUIDs;
     - `FEDERATION_FULL` em pública lotada sem fila nem espectador; prioridade estrita da Fila FIFO em `self_pick` (`#1` ou promoção admin com clube explícito); impedir `waitlist` + `ClubPreferenceRequest` simultâneos; persistir `status = 'spectator'` em `enterWithoutClub`; expor `unassignedMembers` para `admin_assign`; retornar saldo vivo de `ClubFinancialAccount` sob `FIN-AUT-01` + `club.managerId = memberId` (sem `'occupied'`); `isLiveDraftPending` em `RedeemFederationInviteResponse`.
  4. **Sorteio de Clubes Cego Multi-Rodada (`A13-01..05`, `A13-08`, `A13-09`, `A13-12`, `A13-15`):**
     - Enquanto `status === 'lobby'`, nunca retornar `seed`, `fingerprint`, `pairs` nem logs de seed; desacoplar 100% de `draftConfig.seed`;
     - No `lockDraw`: gerar `serverNonce` (`CSPRNG`), combinar com tag opcional (`SHA-256(tagAdmin + serverNonce)`), executar atomicamente respeitando `drawMode` (`random_all | top_down_divisions | division_pots` com potes parciais por `divisionId` e `"Sem pote"` top-down, bloqueando `tecnicosNoPote > clubesVagosDaDivisao`), persistir `unassignedClubIds`/`unassignedMemberIds`, migrar excedentes para FIFO se `allowWaitlistWhenFull = true`, e só então revelar resultado auditável;
     - Suportar novas rodadas (`POST /club-draw/rounds`, `roundNumber + 1`) enquanto houver vagas e nenhum draft `IN ('live', 'paused')`; serializar criação lazy de sessão anti-`P2002`; limpar `ClubDrawCheckin` órfãos ao vincular por convite/admin; endpoints admin para check-in de membros elegíveis, alternar `drawMode` e atribuir `potDivisionId`; enriquecer `participants` com `role`/`memberStatus`/`potDivisionId`; ordenar locks por codepoint.
  5. **Testes (`A12-16`, `A13-14`):** regressão completa com IDs `FED-MEM-*`/`FED-INV-*`/`PLT-TEN-*` (incluindo correção de `federation-visibility.policy.spec.ts`).

### Bloco `4C` — Frontend Onboarding, Convites, Resgate & Lobby `club_draw`

- **Branch sugerida:** `fix/wave-4c-web-onboarding-invites-club-draw`
- **IDs cobertos:** `A12-01/05/06/07/08/09/10/11/13/16/17` (UI), `A13-01/02/03/06/07/08/09/10/13/14/15` (UI), `T05-04`
- **Escopo técnico:**
  1. **RBAC UI unificado (`T05-04`, `A12-01`):** helper `canManageFederationInvites(role)` (`owner | admin`) aplicado em `menu-list.ts`, `federation-hero-banner.tsx`, `membership-club-card.tsx`, `use-club-onboarding.ts`, `club-onboarding-shell.tsx`, `user-memberships.ts`, `team-switcher.tsx`, `federation-invites-manager.tsx` e `invite-redemption-shell.tsx`.
  2. **Onboarding & Convites (`A12`):** UI de Atribuição Direta em `AdminAssignmentBoard` + seletor explícito de clube na Fila FIFO (`A12-06`); card staff sempre visível mesmo com `allowSpectatorOrAdminWithoutClub = false` + CTAs de leitura para `/app` (`A12-07`); badge _"Reservado por convite"_ em `club_locked`; esconder `"Rotacionar"` em convites revogados (`A12-10`); tratar `ALREADY_FEDERATION_MEMBER`/`ALREADY_HAS_STAFF_ROLE`/`FEDERATION_FULL`/`CLUB_MANAGER_TENURE_CONFLICT` por `code` + atalho `/draft` pós-resgate (`A12-05/11/17`); reset `onlyAvailable`, `<Select>` no `CreateInviteModal` sem perder digitação, `Federation.timezone` (`A12-13`).
  3. **`ClubDrawLobby` Cego & Multi-Rodada (`A13`):** remover dry-run client-side pré-lock e tabela/seed antes do lock; seletor de `drawMode` no Lobby + editor de potes parciais por `divisionId` (`"Sem pote"` explícito) + check-in admin com badges (`Admin`, `Comissário`, `Espectador`, `Fila`); botão `"Atualizar Lobby"` + polling leve em `lobby`; modal de lock com resumo de potes/excesso e tag opcional; visão Organizador com tabela viva de todos os clubes (**"Desvincular Técnico"**, atribuição direta, botão **"Abrir Nova Rodada de Sorteio"**); card expansível permanente **"Resultado Oficial do Sorteio (Seed + Hash + Pares)"** em todas as telas pós-lock (inclusive `ClubBoundSuccessView`, ocultando `/market` quando `isLiveDraftPending`); ARIA `role="progressbar"` e feedback de clipboard (`A13-13`).
  4. **Testes:** suítes de hooks e componentes para `/onboarding`, `/invites`, `/join/[code]` e `ClubDrawLobby`.

---

## 9. ONDA 5 — Financeiro & Tesouraria Real (`/finances`, `modules/finance`) (`A15` + `T02`/`T03`/`T04`/`T05`)

> **Por que antes da Onda 6 (Sala de Draft)?** Porque a Sala de Draft ao Vivo (`opening_auction`) depende diretamente de `FinancePolicyService`, `pes6-salary.policy.ts`, `ovrReferenceValueTiers` e do ledger multi-tenant. Corrigindo `finance` primeiro, a Onda 6 acopla em uma Tesouraria 100% blindada.

### Bloco `5A` — Migração SQL M7 & Domínio `FinancePolicyService` / `pes6-salary.policy`

- **Branch sugerida:** `fix/wave-5a-finance-schema-and-policy-domain`
- **IDs cobertos:** `A15-01` (Dom), `A15-03` (SQL), `A15-04` (Dom/SQL), `A15-05` (Dom), `A15-12` (SQL), `A15-14` (SHA-256), `T02-01`, `T02-02`, `T02-06`, `T03-02` (Dom), `T03-08` (Dom), `T04-02` (Dom)
- **Escopo técnico:**
  1. **Migração M7:** `@@unique([federationId, idempotencyKey])` em `financial_ledger_entries` e `finance_idempotency_records`; FK composta `(federationId, clubId, reversedEntryId)` em `financial_ledger_entries`; rastreamento de rodada cobrada por `(seasonId, divisionCompetitionId)` (`A15-03/04/12`).
  2. **`FinancePolicyService` & `pes6-salary.policy.ts`:**
     - Remover `COMMISSIONER` de `canViewerSeeClubFinance`, `canViewerSeeFinanceAuditLog` e `canInspectAllClubs` sob `club_and_admins` (`A15-01`, `FIN-AUT-01`);
     - Remover `estimatePlayerReferenceValue` hardcoded (`FIN-VAL-01`), piso OVR `40`/`60` (`1..99`), `season_upfront`, `unassignedClubBehavior: 'normal'` e fallback escalonado de `defaultSalaryCap` (`salaryCapAmount` global opcional `null` default, `pointsDeduction >= 1`, `T03-08`);
     - Consumir `matchFormat` e `calculateLeagueTotalRounds` de `@repo/contracts` (matando bug `format === 'single'` e teto `38`, `T02-01`); lookup por UUID real sem clonar Série A nem reativar copas (`T02-02`); `hasCupSemifinals` por `knockoutSlots >= 4` (`T02-06`); parse integral de `matchBonusAppliesTo`, `matchBonusOverridesByCompetition`, `woFineAmount` (categoria `fine`, `T04-02`), `balanceCap`, `seasonInjection`, `divisionMovement*`, `individualPrizes*`;
     - Contrato salarial vigente (`T03-02`): folha cobra `club_players.salary` vigente na temporada, retornando separadamente a faixa do contrato vigente (`contractTierLabel`) e a projeção da próxima temporada (`projectedNextSeasonSalary`/`projectedTierLabel`) quando o OVR atual já estiver em outra faixa;
     - Migrar `computeLedgerChecksum` de FNV-1a 32-bit para **SHA-256** (`A15-14`).

### Bloco `5B` — Use Cases, Endpoints & Performance de `/finances`

- **Branch sugerida:** `fix/wave-5b-finance-use-cases-and-security`
- **IDs cobertos:** `A15-01..08`, `A15-12`, `A15-13` (API), `A15-14` (API), `A15-15` (API), `A15-16` (BE), `A15-17` (`economyEnabled`), `T05-03`, `T05-07` (finance)
- **Escopo técnico:**
  1. **Segurança & Multi-Temporada (`T05-03`, `T05-07`, `A15-01`, `A15-07`):** aplicar `shouldMaskClubRoster` (`FED-MEM-02`) em `GetFederationFinancesOverviewUseCase` (ambos ramos `public` e `club_and_admins`) e `GetClubFinanceLedgerUseCase` (ocultando `payroll.players[]` de clubes vagos mascarados); priorizar temporada `active` antes de `draft`; retornar `404 FINANCE_SEASON_NOT_FOUND` para `seasonId` inexistente e lista vazia para clube criado em temporada posterior.
  2. **Integridade do Ledger & Escrita (`A15-02`, `A15-03`, `A15-04`, `A15-06`, `A15-12`):**
     - `ReverseLedgerEntryUseCase`: permitir estorno manual **apenas nas 10 categorias unilaterais** (`admin_adjustment`, `fine`, `match_bonus`, `match_penalty`, `season_prize`, `cup_prize`, `fixed_revenue`, `division_movement_adjustment`, `season_rollover_injection`, `balance_cap_adjustment`), bloqueando as 10 acopladas, clubes congelados (`FED-MEM-07`) e temporadas `finished`;
     - `PostAdminAdjustmentUseCase`: débito `admin_adjustment` compulsório (mesmo sob `block`), direções estritas por categoria, teto `<= 1_000_000_000_000` por lançamento e `|saldo| <= Number.MAX_SAFE_INTEGER` antes de gravar;
     - `BillPayrollRoundUseCase`: escopo opcional por `divisionCompetitionId` validando `1 <= roundNumber <= division.totalSeasonRounds` (`"Todas"` pula divisões mais curtas), incluir cedidos (`loanFromClubId`) na folha do clube de origem sob `loanSalaryPayer = 'origin_club'`, multa negativa exclusivamente sobre `accountingBalance < 0`, revalidação idempotente pós-lock (`P2002` safe) e replay fiel dos metadados originais;
     - `PrismaClubFinancialAccountRepository.save`: guarda otimista `where: { id, federationId, version: account.version - 1 }`; remover enfileiramento de 6 eventos `finance.*` sem consumidor no outbox (`A01-11`).
  3. **SQL Indexado, Segurança de Borda & Auditoria (`A15-07`, `A15-08`, `A15-13`, `A15-14`, `A15-17`):**
     - Filtragem, paginação por cursor, `summary.*` por `seasonId`, `categoryBreakdown`, `cashflowTimeline` (com `runningEscrow`) e exportação CSV completos no servidor via SQL indexado (eliminando full-scan de 100% do ledger em RAM);
     - Filtrar `audit_logs` por `FINANCE_*` (e `clubId`) direto no SQL antes do `LIMIT`; `@Throttle` nas 6 rotas; `@Transform` com `.trim()` e normalização de string vazia antes de `@Type(() => Number)` nos DTOs; `economyEnabled` booleano explícito.
  4. **Testes (`A15-16`):** atualizar asserções de `COMMISSIONER` (`FIN-AUT-01`), testes de `origin_club` na origem, estorno unilateral/bloqueado, teto `1T`, replay idempotente cross-tenant, e teste de integração concorrente de `BillPayrollRoundUseCase` contra PostgreSQL.

### Bloco `5C` — Frontend Tesouraria (`/finances`)

- **Branch sugerida:** `fix/wave-5c-web-finances-treasury`
- **IDs cobertos:** `A15-01/02/04/05/06/07/09/10/11/13/15/16/17` (UI), `T03-02` (UI), `T03-05`, `T03-08` (UI), `T04-02` (UI)
- **Escopo técnico:**
  1. Consumir filtros, paginação, `summary`, `categoryBreakdown`, `cashflowTimeline` e exportação CSV (com BOM `\uFEFF`) do servidor; aplicar escala proporcional (`Math.max(1, ...)`) no gráfico de fluxo de caixa (`A15-13`).
  2. Exibir contrato salarial vigente + tag discreta de projeção de renovação para a próxima temporada (`T03-02`) e badge `"Cedido • Salário pago pela origem"` (`A15-04`); adaptar coluna `"Valor Mercado"` (`"—"`/`"Livre"`), KPI híbrido `"Valor do Elenco"` e venda inicial `0` quando `ovrReferenceValueEnabled = false` (`A15-05`).
  3. Exibir todas as regras ativas no card _"Regulamento Econômico Ativo"_ (`T03-08`), rótulo _"Teto Salarial da Federação"_, `Escrow` + `Lance máx.` simultâneos no KPI 1 + escrow na tabela da Liga (`A15-15`), direções coerentes no modal de ajuste e estorno apenas nas 10 categorias unilaterais; card de reconciliação verde após `repaired: true`; `Federation.timezone` com ano; reset de filtros/simulador ao trocar clube; `?club=` no link `"Gerir"` (`A15-11`).
  4. **Projeção & Simulador `"E se?"` (`A15-10`, `T03-05`, `T04-02`):** `1..division.clubsCount`, todas as copas/fases reais, `lossPenalty`, `matchBonusOverrides`, cálculo de taxa/reembolso com `applyBasisPointsHalfUp` (`BigInt`), simulação rodada a rodada de saldo negativo, bloquear venda/dispensa de `isOnLoan`, respeitar `loansEnabled`, agente livre `0`, faixa `11..32` e `balanceCap` apenas na virada.
  5. Eliminar `types/ → app/` importando de `@repo/contracts` (`A15-17`); preparar remoção de `finance-store.ts` (finalizada junto com Header HUD/Dashboard no Bloco `7B` — `A15-09`).
  6. **Testes (`A15-16`):** suíte de testes para hook, simulador, modal de folha/ajuste e views de `/finances`.

---

## 10. ONDA 6 — Sala de Draft ao Vivo (`/draft`, `modules/draft`, WS, BullMQ & Leilão de Abertura) (`A14` + `T01`/`T02`/`T03`/`T05`)

> **Objetivo:** Blindar a sala de draft ao vivo contra vazamentos de sigilo, falhas de resiliência BullMQ/WebSocket, bypass financeiro em `opening_auction`, seed cherry-picking e gargalos de rede (tempestade de `GET /draft` com 5k atletas).

### Bloco `6A` — Migração SQL M8, Segurança Multi-Tenant, `DraftStateAssembler` & Gateway WS

- **Branch sugerida:** `fix/wave-6a-draft-security-assembler-and-ws`
- **IDs cobertos:** `A14-04`, `A14-07`, `A14-08`, `A14-09`, `A14-12`, `T01-03`, `T01-05` (BE), `T01-06` (BE `existingClubPlayers`), `T02-04` (`DraftStateAssembler`), `T03-07`, `T05-01`, `T05-02`, `T05-08` (Draft `managerId`)
- **Escopo técnico:**
  1. **Migração M8:** `@@unique([federationId, idempotencyKey])` em `draft_picks` e `draft_auction_bids` (`T05-01`, eliminando oráculo/DoS cross-tenant); adicionar `serverNonce String?` em `draft_sessions` (`A14-05`).
  2. **Bypass `FED-MEM-02` (`T05-02`):** carregar `clubAssignmentMode`/`clubAssignmentPolicy` em `DraftFederationContextPort` e aplicar `shouldMaskClubRoster` em `GET /federations/:federationId/draft`, mascarando `picks`, atletas e OVR dos clubes vagos em `balanced_auto + pre_deploy`.
  3. **Correções em `DraftStateAssemblerService` & Repositórios:**
     - `parseSeasonDraftSetup`: aceitar `1..29` por setor validando `>= 1` por setor, soma `11..32` e `sum(overallRules.quantity) <= total` (`A14-04`, `T01-03`); `overallRules` em `1..99`;
     - Preservar `club.divisionId`/`divisionLevel` reais de `SeasonClub` sem re-fatiar via `getDivisionAssignments` (`A14-04`, `T01-05`, `T02-04`);
     - Carregar `Season.operationsConfig` propagando `windowRegime` real (`T03-07`); filtrar `isRetired: false` em `existingClubPlayers` (sem sintetizar `'CF'/75`, `T01-06`); padronizar `managerId = memberId` (`T05-08`);
     - `listRecentRoomEvents`: ordenar `sequence DESC` no snapshot inicial (`afterSequence === undefined`) e `sequence ASC` no catch-up incremental (`A14-07`);
     - `listBidsByLot`: ordenar `[{ amount: 'desc' }, { createdAt: 'desc' }]` (`A14-09`);
     - `FIN-AUT-01`: remover `COMMISSIONER` de `canUserControlDraftRoom` / sigilo `club_and_admins` em `snake`/`position_snake`/`balanced_auto`, mantendo caixa `Livre`/`Em Escrow` visível na mesa de `opening_auction` (`A14-08`).
  4. **Segurança WS/HTTP (`A14-12`):** corrigir `extractClientIp` no `DraftGateway` usando `client.conn.remoteAddress` / último hop confiável conforme `TRUST_PROXY` (bloqueando spoofing de `X-Forwarded-For`); aplicar `@Throttle` nas rotas HTTP de `FederationDraftController`.

### Bloco `6B` — Orquestrador, Viabilidade `DRF-FIN-01`, Anti-Cherry-Picking, Resiliência BullMQ & Performance

- **Branch sugerida:** `fix/wave-6b-draft-orchestrator-auction-and-bullmq`
- **IDs cobertos:** `A14-01`, `A14-02`, `A14-03`, `A14-05`, `A14-06`, `A14-10`, `A14-11`, `A14-13`, `A14-14`, `A14-16`, `A14-18` (BE), `T01-05` (`clubOrder` reroll), `T01-10` (`DRAFT_OVR_BALANCE_ADVISORY`), `T01-11` (`draft-room-orchestrator.service.spec`)
- **Escopo técnico:**
  1. **Leilão de Abertura & `DRF-FIN-01` (`A14-01`, `A14-02`, `T01-10`):** conectar `DraftRoomConfigSnapshot` ao contrato `FIN-VAL-01` do Passo 05 (piso fixo `>= 1` ou `% OVR` efetivo `>= 1`, `auctionLotTimerSeconds`, `minBidIncrement`, anti-sniping); rodar `checkOpeningAuctionFinancialFeasibility` em `changeLobbyMode` (diagnóstico) e `startDraftRoom` (`DRAFT_AUCTION_BUDGET_INFEASIBLE` com déficit por clube); criar endpoint admin `PATCH /draft/lobby/auction-config` (ajustar aportes/orçamentos, piso, fator `%`, tabela OVR no Lobby com `audit_log`); enforçar `salaryCapExceedAction = 'block_signings'` em `validateDraftPick` e `validateOpeningAuctionBid` e emitir `DRAFT_OVR_BALANCE_ADVISORY` também em lances (`T01-10`).
  2. **Integridade de Ciclo de Vida & Trava Cruzada (`A14-03`, `A14-05`, `A14-06`, `A14-11`, `A14-14`, `A14-16`):**
     - Bloquear qualquer criação de `DraftSession(status='lobby')` ou mutação quando `season.status !== 'draft'`, `!deriveIsLiveDraftPending(season)` ou já existirem `ClubPlayer`s não pré-alocados; bloquear `updateShortlist` em `completed` e filtrar `draftedIds` (`A14-03`, `A14-18`);
     - `balanced_auto` pós-deploy: remover `customSeed` livre, gerar `CSPRNG serverNonce` (`SHA-256(tagOpcional + serverNonce)`), atualizar `this.props.clubOrder = params.preview.orderedClubIds` em `applyBalancedReroll` (`A14-05`, `T01-05`);
     - `resolveTurnTimeout` sem candidato em `opening_auction`: usar `advanceOpeningAuctionSchedule` e detectar deadlock real antes de finalizar clube com `< 11` atletas (`A14-06`); formalizar clubes vagos (nomeações/arremates não cobertos apenas, sem lances competitivos manuais, `FED-MEM-08`);
     - `startDraftRoom` em `club_draw`: exigir `>= 1` `ClubDrawSession` `locked` salvo `allowVacantClubs = true`; atualizar `federations.status` ao concluir draft (`A14-11`);
     - Eliminar gap de `sequence` em `finalizeDraftRoom`, proibir `pauseDraftRoom` em `balanced_auto`, gravar `audit_logs` em todas as intervenções manuais + `correlationId` em `resumeDraftRoom`, corrigir `optSlotIndex` real na finalização (`A14-14`, `A14-16`).
  3. **Resiliência BullMQ / Realtime & Performance (`A14-10`, `A14-13`):**
     - Adicionar sweeper periódico de recuperação (`turnEndsAt <= NOW()` e `lots.endsAt <= NOW()`); substituir `queue.getDelayed(0, 500)` por rastreamento determinístico de `activeJobId` (`queue.remove(jobId)`); falhar explicitamente em `InProcessRealtimePublisherAdapter` quando não houver broadcaster (ou publicar via `@socket.io/redis-emitter`) para o outbox retentar;
     - Omitir `attributes99` e `formationsJson` na carga normal da sala (ler só em `completeDraftAndActivateSeasonInTx`); eliminar as 2 leituras redundantes de `requireContext` por mutação; emitir **deltas leves** em `draft:state_changed`/`draft:sync` (mantendo pool imutável em cache no cliente); short-circuit por `overall DESC` em `selectAutoPickCandidate('best_fit')`.
  4. **Testes (`A14-18`, `T01-11`):** atualizar fixtures de `draft-room-orchestrator.service.spec.ts` (elencos `>= 11`, sem `10M` hardcoded), adicionar testes reais de BullMQ (`jobId`/`delay`/`cancel`/retry) e **teste de integração concorrente real (`Promise.all`) de lances simultâneos no PostgreSQL** (`AUC-CON-01`).

### Bloco `6C` — Frontend Sala de Draft (`/draft`)

- **Branch sugerida:** `fix/wave-6c-web-draft-room`
- **IDs cobertos:** `A14-01/02/05/08/11/13/15/17/18` (UI), `T01-07` (`"Top 11"` `toFixed(1)`), `T03-09`
- **Escopo técnico:**
  1. **Lobby & Viabilidade (`A14-02`, `A14-11`, `A14-17`):** exibir diagnóstico de déficit por clube quando `opening_auction` for inviável + painel/modal direto de ajuste (aportes, piso, fator `%`, tabela OVR) antes de habilitar _"Iniciar Draft Agora"_; exibir alerta de `club_draw` pendente e atalho `/onboarding` no `DraftTurnBanner`.
  2. **Leilão de Abertura & Transparência (`A14-01`, `A14-08`, `A14-15`, `T03-09`):** exibir **"Saldo Livre"**, **"Em Escrow"** e **folha projetada/rodada** em `DraftMyClubSidebar` e na mesa; expor input opcional **`openingBidOverride`** (`piso >= 1` até `maxAllowedBid`) e identificação de clube vago em `DraftPickConfirmDialog`, atualizando os 2 chamadores diretos de `computeOpeningBidByOvr` (`draft-pool-panel.tsx`, `draft-pick-confirm-dialog.tsx`, `T03-09`); desabilitar _"Dar Lance"_ em `00:00` e presets acima de `maxAllowedBid`; exibir _"Arrematado por [SIGLA]"_ no `DraftBoardView`.
  3. **Performance, Precisão & UI (`A14-05`, `A14-13`, `A14-17`, `A14-18`, `T01-07`):** consumir deltas leves via WS sem refetch completo de 5k jogadores a cada lance; pausar `shouldEvaluatePoolDryRun` enquanto `activeAuction !== null`; `DraftBalancedLivePanel` com tag opcional pós-deploy (sem `customSeed` manipulável) e rótulo **`"Top 11"` (`toFixed(1)`)**; `DraftPoolPanel` exibindo `growthType` + salário/rodada + reset de `visibleLimit` ao filtrar; `DraftAuditView` com parâmetros do leilão e datas em `Federation.timezone`; ocultar `Timeout` em `balanced_auto` e adaptar copy de excedentes para `free_agents | admin_pool`.
  4. **Testes (`A14-18`):** suíte de testes de hook (`use-federation-draft-room`) e componentes críticos da Sala de Draft.

---

## 11. ONDA 7 — Elenco/Táticas 364B (`/squad`), Shell Global/Dashboard/Catálogo & Ponte Limpa dos Protótipos (`A16` + `A02` + `A10-04`)

> **Marco de saída:** **BASE INTEGRADA PRONTA** — 100% dos módulos já existentes no backend (`auth`, `option-file`, `federation`, `onboarding`, `invites`, `club_draw`, `draft`, `finance`, `squad`, `dashboard`, `catalog`) saneados, sem mocks, sem vazamentos, sem _"Federação Não Encontrada"_, com dados vivos do PostgreSQL, Wizard blindado (`CMP-QLF-02`/`CMP-CAL-02`) e cobertura completa de testes. _(Nota: o **Checkpoint Operacional `7D`** — ativação real Oracle + DuckDNS + Backblaze B2, zero código — foi reposicionado para `#43`, logo após `10C` na Onda 10, para finalizar todas as Ondas 8–10 antes de colocar em produção.)_

### Bloco `7A` — Banco M9, Backend & Frontend de `/squad`, `club` e `season` (Pré-Virada)

- **Branch sugerida:** `fix/wave-7a-squad-tactics-364b-and-contracts`
- **IDs cobertos:** `A10-04`, `A10-11` (`releaseClause` `/squad`), `A16-01`, `A16-02`, `A16-03`, `A16-04` (seleção temporada + histórico `finished` + `FEDERATION_LAUNCH_MODES`; virada completa T1→T2 fecha na Onda 9), `A16-05`, `A16-06`, `A16-07`, `A16-08`, `A16-09`, `A16-10`, `A16-11`, `A16-12`, `A16-13`, `A16-14`, `A16-15`, `A16-16`, `A16-17`, `T01-07` (`XI Titular` `toFixed(1)`), `T03-01`
- **Escopo técnico:**
  1. **Migração M9:** `CHECK`s em `squad_game_plans` (`jsonb_array_length = 11` + chaves `plan_a/b/c`), `club_players` (`isOnLoan = (loanFromClubId IS NOT NULL)`, índice único parcial `(seasonId, clubId, optSlotIndex) WHERE optSlotIndex IS NOT NULL`, trigger SQL `<= 32` `SQD-ELE-01`, **DROP `club_players.releaseClause`**), `club_manager_tenures` (`endReason` + enums) e `clubs` (`A16-06/08/10`).
  2. **Backend `squad`, `club` e `season`:**
     - Carregar `operationsConfig` e checar `DraftSession.status IN ('live', 'paused')` / `deriveIsLiveDraftPending` em todos os 4 casos de uso de escrita; `UpdatePlayerTransferListingUseCase` sob `FOR UPDATE` aplicando `MKT-LOA-01` (bloquear `for_loan` se `!loansEnabled`, bloquear listar `isOnLoan`/`isRetired`, bloquear sob `windowRegime === 'closed'` sem Janela de Emergência) e `FED-MEM-07` (`owner`/`admin` editam táticas/camisas de clube vago, vitrine bloqueada — `A16-01`, `A10-04`);
     - `GetClubSquadUseCase`: `shouldMaskClubRoster` unificado (só `pre_deploy` + clubes vagos, nunca em `finished` — `A16-02`), `marketValue` via `FIN-VAL-01` sem tabela hardcoded (`A16-03`), folha salarial via função compartilhada com `FinancePolicyService` (`loanSalaryPayer`, `salariesEnabled` — `T03-01`), seleção `active` antes de `draft` + modo histórico `finished` (técnico via `club_manager_tenures`, `audit_logs` por `seasonId`, `closingOverall`/`closingAge` — `A16-04`), expor `growthType`, `basePlayablePositions`, `retiringAtSeasonEnd`, `trainingEnabled`, `trainingAllowPositions` (`A16-07`), `XI Titular` em `toFixed(1)` sobre OVR natural (`A16-15`, `T01-07`);
     - Planos `A/B/C` 1:1 com 364B (`Plano A` sempre `Normal`/Slot 0; endpoint/ação de swap _"Tornar este o Plano Principal"_; `cbOverlapStarterIndex` validado estritamente contra o `Plano A` e vinculado ao código `6` — `A16-05`);
     - `syncClubPlayerOptSlots` em batch `UPDATE ... FROM (VALUES ...)` sob `FOR UPDATE` limpando sobras; criar e exportar `ReconcileClubGamePlansUseCase`; corrigir colisões multi-temporada em `getRosterStatsByClubIds`/`FindClubsByIdsUseCase` (`A16-06`); `@Throttle` + UUID + `audit_log` com `playerName`/`seasonId` + limpar 4 eventos outbox órfãos (`A16-09`); remover `draft_only` de `FEDERATION_LAUNCH_MODES` (`A16-04`).
  3. **Frontend `/squad`:**
     - `evaluatePlayerAtRole`: sem piso `30/35/40` elevando OVR `< 40` (`A16-03`), `WB`/`LWB`/`RWB` como ponte `DEF+MID` (`Improvisado -6` para `SB`/`SM`, mantendo `WB` como `DEF` no Draft/filtros), flanco invertido sem penalidade com tag `"Pé invertido"`, fix `favouredSide === 'B'` (`A16-12`);
     - Remover botão enganoso _"Ativar Plano B/C"_ → troca de aba apenas edita + botão _"Tornar este o Plano Principal (Trocar com Plano A)"_ + fix `version === 0` (`A16-05`); não gerar `ASW (5)`, erro claro em setor cheio sem teleporte, reset seguro, `touch-none` no drag mobile, `cbOverlap` vinculado ao código `6` (`A16-11`);
     - Liberar aba _"Elenco & Contratos"_ e ficha para `1..10` atletas (bloqueio só nas abas táticas — `A16-13`), resetar filtros ao trocar clube/temporada, retornar entrada de auditoria nas mutações (sem refetch integral duplicado), `?club=` no botão Finanças, `?player=` condicional no CTA CT, exibir `acquiredPrice`, `shirtName`, `growthType`, `basePlayablePositions`, selo `"Aposenta ao fim da temporada"`, deltas negativos `-N`, alerta `< 16` (_PES 6 Safe Mode_), `Federation.timezone`, `expectedVersion` obrigatório, remover `releaseClause` (`A16-07/08/13/14/16`).
  4. **Testes (`A16-17`, `T01-11`):** atualizar `pes6-salary.policy.spec.ts` / `pes6-squad.constants.spec.ts`, cobrir todos os casos de borda backend e criar suítes de hook/componentes de `/squad`.

### Bloco `7B` — Shell Global, Dashboard (`/app`), `/my-federations` & Catálogo (`/federations`)

- **Branch sugerida:** `fix/wave-7b-shell-dashboard-catalog-live-data`
- **IDs cobertos:** `A02-01`, `A02-02`, `A02-03`, `A02-04`, `A02-05`, `A02-06` (estado vazio honesto), `A02-07`, `A02-08`, `A02-09`, `A02-10`, `A02-12`, `A02-13`, `A02-14`, `A02-15`, `A02-16`, `A02-17`, `A02-18`, `A02-19`, `A15-09` (remoção `finance-store.ts`), `T05-04` (complemento), `T05-08` (`managerId`), Adendo `A02`/`A18` (Card & Modal Explorar)
- **Escopo técnico:**
  1. **Backend `/me/federations`, `/dashboard` e `/federations`:**
     - `ListUserFederationsUseCase`: consultar `ClubFinancialAccount` vivo (`accountingBalance`, `availableBalance`, `escrowReserved` — `A02-01`), retornar `pendingJoinRequests`, `pendingPreferencesCount`/`hasPendingClubPreference` reais e `adminPendingActionsCount` para `owner`/`admin` (`A02-07`), padronizar `club.managerId = memberId` (`A02-09`), remover `isDeployedFromWizard` (`A02-16`), tie-breaker `{ id: 'asc' }` (`A02-10`);
     - `GetFederationDashboardUseCase`: `isPreDrawnRoster` real (`A02-03`), allowlist de `audit_logs` pré-`LIMIT` (restringindo `INVITE_*`/`JOIN_REQUEST_*`/`PREFERENCE_*`/`CLUB_CHANGE_*`/`FINANCE_*` a `OWNER`/`ADMIN`), remover `draftSeed` (`A02-04`), enriquecer `divisions` (`format`/`stages`/zonas) e retornar `cups` (`A02-12`), `divisionId: null` para clube sem divisão (`A02-16`);
     - `ListPublicFederationsUseCase` (`GET /federations`): filtros server-side (busca sem acento, `status = 'full'`, `patch`, `format`, `onlyWithSlots`, `onlyVerified`), ordenação allowlist, paginação `page`/`limit` com teto máximo + `{ id: 'asc' }`, otimização `DISTINCT ON` + `ROW_NUMBER()` (`A02-10`), `FederationStatus` global (`open | request | closed`, sem `'pending'`) + badge `"Pré-Temporada / Draft"` + indicador pessoal `viewerJoinRequestStatus` (`A02-02`), e metadados de regras de súmula/prints para transparência automática no Explorar (Adendo `A02`/`A18`).
  2. **Frontend Shell, Dashboard, `/my-federations` & `/federations`:**
     - Remover `UserNotifications` mock (`A02-05`), `buildUpcomingFixtures` fake (estado vazio honesto em `FederationMatchdayCard`, `A02-06`), `finance-store.ts` + heurística `18%` de `AppHeaderHud`/`Dashboard` (`A02-01`, `A15-09`), `FEDERATIONS_MOCK_DATA` do bundle, `federation-banners-data.ts` (preservando `FederationHighlightsCarousel` oculto quando vazio), `loadAllUserMembershipsClient` e `federation-grid.tsx` (`A02-17`);
     - Priorizar CTA `"Sala de Draft"` durante `isLiveDraftPending`, derivar clube do Dashboard de `currentDashboard.clubs` (`A02-14`), badge numérico de pendências na Sidebar e `/my-federations` (`A02-07`);
     - Estados explícitos de erro (`role="alert"` + retry) + `loading.tsx`/`error.tsx` nas 3 rotas (`A02-08`), `searchParams` na URL (`A02-15`), `TeamSwitcher` checando papel na federação destino + fix race + limpar `activeFederationId` no logout (`A02-13`), **badges compactos (`Súmula Completa | Placar + Gols | Só Placar`, `Prints Obrigatórios`, `Notas PES 6`) no Card do Explorar + seção automática `"Regras de Súmula & Prints"` no modal expandido** (Adendo `A02`/`A18`), e toda a higiene `A02-19` (_"Federações"_, `standing === null → "—"` em temporada ativa, `max === 0`, `aria-hidden`, `size-8`, `react-hook-form + zod` no `JoinByInviteDialog`).
  3. **Testes (`A02-18`):** `list-public-federations-query.dto.spec.ts`, regressões de `GetFederationDashboardUseCase`/`ListUserFederationsUseCase` e testes de comportamento UI dos 4 estados assíncronos.

### Bloco `7C` — Desacoplamento & Ponte Segura das Rotas Protótipo (`/standings`, `/matches`, `/training`, `/market`)

- **Branch sugerida:** `fix/wave-7c-decouple-prototype-routes-and-clean-dead-stores`
- **IDs cobertos:** `A11-07` (ponte), `A12-15` (remoção ~1.500 linhas mortas `sessionStorage`), consertos imediatos pré-Fase 5/6 de `A17-01`, `A17-11`, `A18-01`, `A18-17`, `A19-01`, `A19-08`, `A19-16` (parcial)
- **Escopo técnico:**
  1. Conectar `/standings`, `/matches`, `/training` e `/market` ao contexto real via `GET /federations/:id/dashboard` + `loading.tsx`/`error.tsx`/`not-found.tsx`, eliminando 100% das quedas em _"Federação Não Encontrada"_ e o fallback falso de `€ 85M` / 12 leilões fictícios em `/market` para federações reais (`A11-07`, `A17-01`, `A18-01`, `A19-01`).
  2. Quebrar todos os imports cruzados entre `_components/` de rotas distintas (`matches → standings`, `market → training/squad/finances`, `standings → onboarding/new`), promovendo tipos compartilhados para `apps/web/types/{competitions,standings,matches,training,market,pes6}.ts` e formatadores para `apps/web/lib/` (`A17-11`, `A18-17`, `A19-08`).
  3. Remover `federation-invites-store.ts`, `onboarding-mock-data.ts`, `matches-store.ts`, `training-store.ts` e código morto de protótipo em `club-assignment.ts`/`federation-invites.ts` (`A12-15`, `A18-01`, `A19-01`).
  4. Para rotas cuja API completa nasce nas Ondas 8–9, exibir estado honesto de pré-temporada / módulo em implantação sincronizado às regras reais da federação (sem jamais fabricar jogos, suspensões ou saldos fictícios), mantendo 100% da suíte `pnpm test` verde.

### Bloco `7C-2` — Hardening Wizard Passo 02/06 & Deploy: Contingência Explícita `CMP-QLF-02` e Calendário de Jogo Único (`CMP-CAL-02`)

- **Branch sugerida:** `fix/wave-7c2-wizard-cup-contingency-and-single-match-schedule`
- **IDs cobertos:** `A06-01`, `A06-12`, `A06-13`, `A07-04`, `A07-06`, `A07-10` (refinamento pré-Beta de `CMP-QLF-02` e `CMP-CAL-02` levantado em validação manual do Wizard)
- **Por que entrou no fechamento da Onda 7 (pré-Onda 8):** corrigir esses pontos antes de iniciar a Fase 5 impede que federações nasçam com contingência `"MANUAL"` silenciosa sem ciência do admin ou com Supercopas de jogo único configuradas em recorrência semanal, deixando os dados 100% prontos para a Onda 8 (`8B` / `8D-1`) sem retrabalho.
- **Escopo técnico:**
  1. **Fonte Única em `@repo/contracts` & Backend (`DeployCupDto`, `ProvisionSeasonCompetitionsUseCase`):**
     - Promover a avaliação pura de origens pendentes na T1 (`evaluateCupMissingOrigins`) para `@repo/contracts` (fonte única entre UI e API, cobrindo `league_positions`, `cup_champion`, fechamento transitivo de `after_competition` e propagação de `SKIP` por qualificação ou `startTrigger`);
     - Em `ProvisionSeasonCompetitionsUseCase`: rodar `evaluateCupMissingOrigins` no deploy da T1 — **exigir `missingOriginContingency` explícito (`SKIP | MANUAL | RANDOM`)** sempre que `hasPendingOrigins === true` (rejeitando `null`/`undefined` com `DomainError('INVALID_COMPETITION_SCHEDULE')`), omitir o campo quando `hasPendingOrigins === false`, e já persistir **`Competition.status = 'skipped'`** no deploy quando `effectiveSkippedInSeason1 === true` (inclusive em copas dependentes que escolherem `SKIP` em cascata);
     - **Regra de competição de jogo/ciclo único (`totalCycles === 1`, ex.: Supercopa de 2 clubes em Final Única):** rejeitar `roundDateModel: 'recurrent'` e `autoOpenNextRound: true` quando a competição tiver apenas `1` ciclo/fase (aceitando apenas `fixed` como prazo da partida única, `manual` ou `none`, com `autoOpenNextRound = false`).
  2. **Frontend Wizard Passo 02 (`competitions/**`) & Passo 06 (`review/**`):**
     - **Eliminar default silencioso `"MANUAL"` & tirar o seletor do esconderijo (`CMP-QLF-02`):** `missingOriginContingency` passa a ser `MissingOriginContingency | null` (nascendo `null` em `createDefaultCup`); sempre que `hasPendingOrigins === true` e `missingOriginContingency === null`, emitir **erro bloqueante** na `CompetitionsSummarySidebar` (`Checklist de Regras`, clicável para abrir e focar diretamente o seletor), badge de pendência nas abas `Classificação & Vagas` e `Calendário` e no cabeçalho do `CupAccordionItem` — só liberando o avanço quando o organizador ou ajustar o calendário para `after_competition` (todas as origens) ou escolher explicitamente `SKIP`, `MANUAL` ou `RANDOM`. Na aba `Classificação & Vagas`, promover o card de contingência para **destaque no topo da aba quando houver pendência** (em vez de escondido no rodapé abaixo das regras);
     - **Aviso + ação imediata na própria aba `Calendário` (`CompetitionScheduleTab`):** assim que o gatilho escolhido (`manual`, `date` — inclusive data anterior à liga de origem — ou `after_round`) deixar alguma origem sem tabela final encerrada na T1, exibir alerta inline destacado na própria aba `Calendário` listando os motivos + botão de 1 clique **"Ajustar para Após Encerramento de todas as origens"** + **o próprio seletor rápido `SKIP | MANUAL | RANDOM` acessível ali mesmo** (sincronizado com a aba `Classificação & Vagas`, sem obrigar o usuário a caçar o componente em outra aba);
     - **Visibilidade permanente na Sidebar, Accordion e Dossiê do Passo 06:** mesmo após o organizador escolher `SKIP`, `MANUAL` ou `RANDOM`, manter um **aviso explícito na `CompetitionsSummarySidebar`** (no `Checklist de Regras` e como badge/subtítulo no card da copa), no `CupAccordionItem` e em linha dedicada no `ReviewDossierAccordion` (Passo 06), deixando sempre visível qual contingência está ativa na T1;
     - **Calendário de Jogo Único (`estimatedCycles === 1`, `CMP-CAL-02`):** desabilitar `Recorrente Semanal` (`recurrent`) com `lockedHint` (*"Disponível para competições com 2 ou mais fases — para final única use Duração Fixa, Manual ou Sem Datas"*), migrando automaticamente para `fixed` no reducer se o organizador reduzir uma copa para `1` fase/jogo único; ocultar e travar `autoOpenNextRound = false` quando `estimatedCycles === 1`; adaptar a descrição/rótulo de `Duração Fixa` para *"Prazo da final única (1 a 30 dias)"*;
     - **Clareza de copy na regra `1º` de liga:** exibir *"Classifica o 1º colocado (Campeão) da tabela final..."* quando `sourceType === 'league_positions' && positionFrom === 1 && slotsCount === 1`.
  3. **Testes:** `@repo/contracts` (`evaluateCupMissingOrigins`), `ProvisionSeasonCompetitionsUseCase` (rejeição de pendência sem contingência, persistência de `status = 'skipped'`, bloqueio `recurrent`/`autoOpenNextRound` em jogo único), `competition-validation.test.ts`, `use-competitions-wizard.test.tsx`, `competitions-ui.test.tsx` e `review` com IDs `CMP-QLF-02` e `CMP-CAL-02`.

_(O **Checkpoint Operacional `7D`** foi reposicionado para o encerramento da Onda 10 — item `#43` após `10C`, §14 — para concluir todas as funcionalidades da V1 antes de colocar o sistema em produção.)_

---

## 12. ONDA 8 — Fase 5: Competições Vivas, `/standings`, `/matches` IA-First & `/rules` (`A17` + `A18`)

> **Objetivo:** Entregar a experiência completa de temporada em andamento — tabelas reais, copas 2..140 clubes, central de jogos, fluxo de súmula **IA-first** com upload contextual inline nas 5 telas reais do PES 6 (+ subfluxo sob demanda `own_goal_events`), Notas `1.0–10.0` (alerta âmbar fora de `5.0–9.0`) & Participação, disciplina real, sala de arbitragem com provas, fechamento automático de rodada por divisão disparando folha salarial (`FIN-SAL-01`) e a nova tela fixa `/rules`.

### Bloco `8A` — Migração SQL M10 (Fase 5: Tabelas, Copas, Rodadas, Partidas, Provas, Telemetria IA & Disciplina)

- **Branch sugerida:** `feat/wave-8a-phase5-standings-matches-schema`
- **IDs cobertos:** `A17-12` (SQL), `A18-12` (SQL), `A06-07` (`competition_participants`), `A07-11` (`competition_rounds`), `A09-06` (`second_yellow`)
- **Escopo técnico:**
  1. **Migração M10:** criar com `federationId`, `@db.Timestamptz(3)`, `version`, `CHECK`s e índices multi-tenant:
     - Competições: `stage_groups`, `stage_standings` (`pointsDeduction`, `previousRank`, `yellowCards`, `secondYellowCards`, `redCards`, splits `overall/home/away`), `knockout_rounds`, `knockout_ties` (`roundType`, `isBye`, `loserNextTieId`, `decidedBy` com `walkover`/`admin_decision`), `competition_participants` (`qualificationRuleId`, `originPosition`, `manualOrder`, `entryStage`), `trophies`;
     - Partidas & Rodadas: `competition_rounds` (`opensAt`, `closesAt?`, `graceEndsAt?`, `extendedClosesAt?`, `status`, `closedAt?`, `payrollBilledAt?`, `trainingProcessedAt?`, `version`), `matches` (`CHECK homeClubId <> awayClubId`, `outcomeKind` 7 valores, `scheduleStatus`, `scheduledAt`, `autoApprovalAt`, `complementSubmittedAt/By`, `rectifiedAt/By`, `motmPlayerId`, `technicalStatsJson`), `match_reports` + `match_report_attachments` (`uploadedByUserId`, `status`: `pending | linked`, `screenType`: `match_details | assists | individual_ratings_home | individual_ratings_away | match_stats | own_goal_events | motm_highlight`, `classifiedBy`: `ai | manual`, `storageKey`, `sha256`, `expiresAt?` para limpeza 24h de órfãos, `@@unique([federationId, idempotencyKey])` em `match_reports`), `match_events` (`playerId` nullable somente em `own_goal`, `second_yellow`, `minute 1..120`), `match_player_appearances` (titular/reserva, posição/GK real, `rating` `CHECK (rating IS NULL OR (rating >= 1.0 AND rating <= 10.0))` — sem exigir passo `0.5` no banco), `match_conflicts` + `match_conflict_evidence_requests` + `match_conflict_attachments`, `player_suspensions` (`reason` com `second_yellow`, `matchesServed <= matchesRequired`), e **`match_ai_extraction_telemetry`** (tabela leve **append-only** com triggers `BEFORE UPDATE/DELETE/TRUNCATE`: `federationId`, `matchId`, `reportId`, `screenType`, `promptVersion`, `model`, `fieldDiffsJson`, `editRate`, `createdAt`).
  2. Cobrir todas as constraints, triggers append-only e índices em `apps/api/test/database-constraints.e2e-spec.ts`.

### Bloco `8B` — Backend `modules/competition` (Gerador de Tabela, Copas, Qualificação & Rankings)

- **Branch sugerida:** `feat/wave-8b-backend-standings-cups-and-rankings`
- **IDs cobertos:** `A17-01..16` (BE), `A06-01/04/05/06/07/16` (execução Fase 5), `T02-03` (BE), `T04-04` (BE), `T04-05` (BE)
- **Escopo técnico:**
  1. **Geração Automática de Grade & Estágios (`CMP-CAL-01`, `CMP-FMT-01`):** gerar automaticamente tabela/rodadas/mandos de ligas (`single`/`round_trip`, ímpares corretos com `bye`, `alternateHomeAway`), `GROUP_STAGE`, `LEAGUE` de copas e chaves `KNOCKOUT` de `2..140` clubes (incluindo fases preliminares/byes, disputa de 3º lugar e Stage 2 _Mata-Mata Final_ de `points_knockout` em `1º × Nº`).
  2. **Qualificação Dinâmica & Seeding (`CMP-QLF-01/02/03`):** implementar resolução dinâmica dos 3 modos de contingência em `/standings` — **`SKIP`** (status `'skipped'` sem gerar partidas nesta temporada, propagando aos dependentes), **`MANUAL`** (`PUT .../participants` + pendência no Dashboard) e **`RANDOM`** (sorteio determinístico auditável em `competition_participants` + `audit_log`) —, vaga duplicada multi-via (`knockout_bye` vence `initial`; dobradinha → Vice Liga / fallback Vice Copa; ordem por `priority`), e seeding `seeded_ranking` (`1..B` por `priority` + `originPosition`/ordem manual/sorteio persistido; `B+1..N` por campanha da Stage 1), além de respeitar ciclos únicos (`totalCycles === 1`, prazo `fixed`/`manual`/`none`) e modo livre (`roundDateModel === 'none'`).
  3. **Motor de Classificação & Rankings (`CMP-ZON-01`, `CMP-PTS-01`, `FIN-PRZ-01`, `MAT-DIS-01`, `FED-MEM-02`):**
     - `zones[]` múltiplas por linha (precedência de cor + múltiplos badges), `tiebreakers[]` configurados (sem `averageOvr`, pulando cartões se sem coleta), splits `home`/`away` sem zonas oficiais nem coroa (`A17-10`), `pointsDeduction` (`FIN-CAP-01`);
     - Rankings individuais com paginação/filtros server-side: Artilharia (sem `own_goal`, sem excluir `GK`), Assistências, Luva de Ouro (**excluindo estritamente W.O. e `not_played`** `T04-04`, goleiro real quando Notas ativas ou fallback `Plano A` Slot 0, sem métricas falsas), Fair Play FIFA (`yellow=1`, `second_yellow=3`, `red=4`), `/standings/mvp` (`Mais MOTMs` + `Maior Nota Média` com corte fixo `Math.max(1, Math.ceil(maxClubMatches * 0.5))`);
     - Aplicar `shouldMaskClubRoster`, conectar `trophies` e expor endpoints separados (`GET /standings`, `/competitions/:id/standings`, `/competitions/:id/rankings/:slug`, `PUT .../participants`, `POST .../start`) + atualizar `GET /dashboard` (`standing` real).

### Bloco `8C-1` — Backend `modules/match` Core (Súmula 3 Camadas, Disciplina, Arbitragem, W.O., Retificação & Fechamento de Rodada)

- **Branch sugerida:** `feat/wave-8c1-backend-matches-core-and-round-closing`
- **IDs cobertos:** `A18-01..14` (BE core), `A07-04/08` (execução Fase 5), `A09-01/03/05/06/07/09` (execução Fase 5), `A15-04` (folha automática no fechamento), `T04-06` (BE), `T04-09` (BE)
- **Escopo técnico:**
  1. **Módulo `apps/api/src/modules/match/` (Clean Architecture):**
     - Agendamento opcional (`scheduledAt` UTC em `[opensAt, extendedClosesAt ?? closesAt]`, separar `"Aceitar proposta original"` `agreed` de `"Enviar contraproposta"` `proposed`);
     - Registro de súmula respeitando `registerMode` (`any | winner | admin`), `approvalMode` (`manual | auto_timed`, sem `auto_immediate`), `resultDetailLevel` (`full_with_cards | score_and_scorers | score_only`), `playerRatingsMode`, `technicalStatsEnabled` (default `false`), `requireScoreScreenshot` independente;
     - Comparação em **3 camadas** + fluxo **"Confirmar e complementar"** (1× apenas, travando Layer 1, autoria por campo); `own_goal` (`clubId` beneficiado, `playerId: null` ou adversário), assistência liberada em `normal` e `free_kick` (`T04-09`), `second_yellow` (1 jogo, padrão FIFA/CBF sem somar em `yellowCardsThreshold`);
     - Disciplina (`player_suspensions`): reset sem cancelar suspensões pendentes/atingidas, alerta automático de escalação irregular por eventos **e** por participação em campo (`match_player_appearances`), cumprimento em W.O. unilateral apenas para clube inocente;
     - **Arbitragem & `MAT-AUT-01`:** bloqueio de conflito de interesse para `commissioner`/`admin` (escala para staff neutro; `owner` único destrava com `isSelfArbitration: true` em `audit_log`), `owner`/`admin` sem bypass no próprio jogo, `commissioner` restrito a vereditos esportivos (sem W.O.), `custom_score` editando eventos/pênaltis/MOTM/notas completos, conflito exclusivo Layer 2 com _"Homologar sem complemento divergente"_, solicitação formal + acervo persistente de provas (`match_conflict_evidence_requests`/`attachments`);
     - **W.O. & Retificação (`MAT-WO-01`, `MAT-RET-01`):** solicitação por técnico em rodada aberta (`pending_approval`), bloqueio `wo_double` em `KNOCKOUT`, `winBonus` + `woFineAmount` compulsório em categoria **`fine`** (sem `lossPenalty`), tracking `woSeasonLimitCount`; retificação admin exclusiva em `season.status === 'active'` recalculando tabelas/cartões e estornando/relançando prêmios no ledger + `audit_log`;
     - **Rodadas, Jobs BullMQ & Fechamento Automático (`MAT-PRZ-01`, `FIN-SAL-01`):** gestão admin de `competition_rounds` (`opensAt`, `closesAt`, `extend_once` sem mutar `closesAt` nem empurrar futuras, proteção de súmula pendente em `graceEndsAt`), jobs BullMQ + sweeper, **fechamento automático da rodada isolado por divisão** ao homologar o último jogo disparando `BillPayrollRoundUseCase` (com idempotência) e evento de domínio para treinos (consumido na Onda 9).
  2. **Testes:** unitários completos, `expectedVersion`/`Idempotency-Key` (`409`), isolamento multi-tenant (`404`) e integração real de fechamento de rodada + folha salarial no PostgreSQL.

### Bloco `8C-2` — Backend Extração **IA-First** PES 6 (`@google/genai`), Storage Persistente de Provas & Telemetria (`Plan Mode obrigatório`)

- **Branch sugerida:** `feat/wave-8c2-backend-match-ai-extraction`
- **IDs cobertos:** `A18-04` (IA/provas), `A09-04/06/09` (IA PES 6), `MAT-RPT-01`, `MAT-EVT-01`, `PLT-TEN-01`
- **Escopo técnico:**
  1. **Storage Persistente de Provas (`MatchProofStorage` Port + `LocalMatchProofStorage` Adapter):**
     - Seguir o padrão seguro de `LocalOptionFileBinaryStorage` (escrita atômica, anti-path-traversal, verificação SHA-256), gravando em volume local persistente da VM Oracle (`MATCH_PROOF_STORAGE_DIR=/data/proofs`, montado em `proofs_data:/data/proofs` no `docker-compose.prod.yml`, trocável no futuro para S3/B2/R2 via novo Adapter sem tocar no domínio);
     - Re-encode/compressão na entrada (WebP/JPEG leve removendo metadados EXIF), validação estrita de MIME/magic bytes/tamanho e **leitura servida exclusivamente via endpoint autenticado da API** (`GET /federations/:id/matches/:matchId/attachments/:attachmentId` validando `federationId` + membro, sem URL pública);
     - **Política de limpeza/retenção no MVP:** job BullMQ recorrente removendo anexos pendentes/órfãos (`status = 'pending'`) após TTL curto (**24h**); prints vinculados a partidas confirmadas ou conflitos mantidos integralmente no MVP (preservando timestamps e vínculos para futura expiração pós-temporada sem jamais remover provas de conflitos);
     - No `POST .../reports`, validar sempre que cada `attachmentId` vinculado pertence a `(federationId, matchId, uploadedByUserId)` e está `pending` antes de promover para `linked`.
  2. **Integração Gemini (`@google/genai`) via Port & Adapter + Variáveis de Ambiente:**
     - Criar `MatchScreenshotExtractorPort` (domínio/application) + `GeminiMatchScreenshotExtractorAdapter` usando exclusivamente o SDK oficial **`@google/genai`** rodando **no backend (`apps/api`)**, com **`store: false`**, **`responseMimeType: 'application/json'`** + **`responseSchema`** estrito por tela, e estratégia **zero-shot forte** (regras visuais explícitas PT/EN do PES 6 + elenco oficial dos 2 clubes injetado no prompt para matching);
     - Adicionar e validar no `env.schema.ts`, `EnvConfig`, `.env.prod.example` e `docker-compose.prod.yml`: `GEMINI_API_KEY` (opcional em dev/test com fallback manual limpo se ausente), `GEMINI_MODEL`, `AI_EXTRACTION_TIMEOUT_MS` e `MATCH_PROOF_STORAGE_DIR`.
  3. **Contrato Contextual de Extração (`POST /federations/:id/matches/:matchId/reports/extract` — `expectedScreenType` obrigatório, sem `'auto'`):**
     - **Telas com rolagem (`expectedScreenType` ∈ `match_details` [1–6 prints], `individual_ratings_home` [1–4], `individual_ratings_away` [1–4], `match_stats` [1–3], `own_goal_events` [1–3], `motm_highlight` [1]):** recebem `expectedScreenType` obrigatório + array `images[]` numa única chamada de IA por seção (instruindo o modelo a unificar e deduplicar linhas sobrepostas quando `images.length > 1`);
     - **Assistências (`expectedScreenType: 'assists'`):** 1 imagem por chamada (suportando chamadas paralelas `Promise.allSettled` do front até teto de **20 prints por partida**), retornando `{ rawName, matchedPlayerId, assistCount, confidence }`;
     - **Subfluxo condicional `own_goal_events` (Acontecimentos):** prompt cirúrgico ignorando todos os demais eventos e extraindo apenas `Gol Contra / Own Goal / GC / OG` (`{ rawName, matchedPlayerId, minute, confidence }`) validado estritamente contra o elenco do clube adversário (`MAT-EVT-01`); `match_details` reconhece `(GC)/(OG)` se o patch exibir e devolve `isExpectedScreen: false` + `detectedScreenType: 'own_goal_events'` se print de Acontecimentos for enviado no slot principal;
     - **MOTM pelo destaque visual oficial (nunca inferido pela maior nota):** extraído da barra amarela/estrela em `individual_ratings_home`/`individual_ratings_away` (ou via `motm_highlight` quando `playerRatingsMode === 'off'`), validando unicidade (`exatamente 1 MOTM`) na consolidação entre Mandante e Visitante com warning em âmbar se ambos ou nenhum trouxerem destaque;
     - **Retorno seguro e ciclo de vida de `attachmentIds[]`:** inclui `isExpectedScreen`, `detectedScreenType`, `warnings[]`, `extractionId` e `{ rawName, matchedPlayerId, confidence }`:
       - `isExpectedScreen: true`: persiste prints já com `screenType = expectedScreenType` (`classifiedBy = 'ai'`, `status = 'pending'`) e retorna `attachmentIds[]` + rascunho;
       - `isExpectedScreen: false`: **não grava** classificação errada no anexo; devolve `detectedScreenType` para o botão de 1 clique da UI;
       - Fallback manual (sem `GEMINI_API_KEY` ou provedor indisponível): endpoint de upload direto/fallback persiste o anexo já com `screenType = expectedScreenType` (`classifiedBy = 'manual'`).
  4. **Pós-Validação Determinística no Backend, Cache Redis, Rate Limit & Telemetria:**
     - **Validação determinística:** nunca confiar em UUID vindo da IA (validar pertencimento ao clube + fallback fuzzy em `shirtName`/`name`); validar soma dos gols vs. placar aplicando `placar - marcadores` → `own_goal` (`playerId: null`), condensação de 3 linhas de `second_yellow` conciliada com totais, pênaltis só em `isKnockoutDecider`, duplicatas na lista de notas/participação, **escala de notas rígida `1.0..10.0` (sem exigir incremento `0.5`) + `null` para `"-"` com warning não bloqueante em âmbar fora de `5.0..9.0`**, `soma(assistCount do clube) <= golsElegiveis(clube)` (descontando `penalty` e `own_goal`), goleiro real e detecção automática de atleta suspenso em campo;
     - **Cache Redis tenant-scoped (`PLT-TEN-01`):** chave `ai:extract:${sha256([federationId, matchId, expectedScreenType, resultDetailLevel, promptVersion, ...sortedImageHashes].join(':'))}` (TTL 15–30 min), gravando **somente o JSON extraído quando `isExpectedScreen === true`** — nunca `attachmentIds[]` e nunca respostas `isExpectedScreen: false`;
     - **Rate limit por partida/usuário:** `@Throttle` + contador Redis por `(federationId, matchId, userId)` sem descontar cache hits;
     - **Telemetria de correções humanas (best-effort):** armazenar rascunho sugerido por `extractionId` no Redis (TTL curto); ao salvar `POST .../reports` com `extractionIds[]`, comparar silenciosamente sugerido vs. confirmado e gravar resumo em `match_ai_extraction_telemetry` (append-only) + log estruturado `nestjs-pino`, sem jamais bloquear ou atrasar o envio da súmula em caso de falha.
  5. **Testes:** fixtures de extração/reconciliação cobrindo todas as 5 telas + `own_goal_events` + `motm_highlight`, `images[]` com rolagem/deduplicação, `assists` paralelo e invariante `golsElegiveis`, `second_yellow`, `own_goal`, notas `1.0..10.0` + warning `< 5.0` / `> 9.0` + `"-"`, unicidade de MOTM, `isExpectedScreen: false` sem poluir cache/anexo, isolamento multi-tenant do cache/storage, vínculo seguro de `attachmentIds[]`, limpeza de órfãos 24h, telemetria best-effort e fallback manual.

### Bloco `8D-1` — Frontend `/standings` & `/standings/[ranking]` (Tabelas, Copas `2..140` & `/standings/mvp`)

- **Branch sugerida:** `feat/wave-8d1-web-standings-and-rankings`
- **IDs cobertos:** `A17-01..17` (UI), `T02-03` (`/standings`), `T04-04/05` (`/standings`)
- **Escopo técnico:**
  1. Consumir `apps/web/lib/standings.api.ts`; `zones[]` múltiplas com borda primária + todos os badges; ligas `points_knockout` (alternador Fase 1 ↔ Mata-Mata Final); copas `2..140` + card 3º lugar + banner `skipped`; splits `home`/`away` sem zonas oficiais nem coroa (`A17-10`).
  2. Painel admin em `/standings` cobrindo os 3 modos de `CMP-QLF-02` (`MANUAL`: _"Definir Participantes"_, `RANDOM`: _"Sortear Participantes"_ auditável, `SKIP`: banner explicativo de edição pulada sem jogos + propagação; além de _"Iniciar Competição"_ e atalho Calendário — exclusivo `owner`/`admin`); 5ª aba `/standings/mvp` (`Mais MOTMs | Nota Média` sob `full_with_cards` + Notas), Fair Play FIFA (`1/3/4`), Luva de Ouro sem W.O., ocultação de abas por `resultDetailLevel` com recomendação do modo Completo.
  3. Seletor `?season=` read-only, URL state corrigindo precedência, Raio-X com links `/matches`/`/squad?club=`, margem Z, `selectFederation`, a11y (`pointerdown` externo, `role="tablist"`, `Competition.color`), 4 estados assíncronos + suíte de testes no `pnpm test`.

### Bloco `8D-2` — Frontend `/matches` (5 Blocos Contextuais IA-First, Arbitragem, Calendário/Rodadas), Nova Rota `/rules` & Dashboard Matchday Real (`Plan Mode obrigatório`)

- **Branch sugerida:** `feat/wave-8d2-web-matches-rules-and-matchday`
- **IDs cobertos:** `A18-01..17` (UI), `A02-06` (Matchday real), Adendo `A02`/`A18` (`/rules` + Guia Visual PES 6), `T02-03` (`/matches`), `T04-05/06/09` (UI)
- **Escopo técnico:**
  1. **`/matches` (`A18`):** consumir `apps/web/lib/matches.api.ts`; `MatchReportDialog` adaptativo com **upload contextual inline nas 5 telas reais do PES 6 (sem dropzone genérica e sem modo `'auto'`)**:
     - `match_details` (1–6 prints em `images[]`, sempre visível, adaptado a `resultDetailLevel`; `score_only` abre direto nos inputs de placar + print com IA não bloqueante) + **subfluxo condicional inline de `own_goal_events`** dentro do card de gol contra (seletor manual do clube adversário mantendo `playerId: null` válido + upload sob demanda de 1–3 prints de Acontecimentos);
     - `assists` (apenas `full_with_cards`; até 20 prints disparados 1 por chamada em paralelo via `Promise.allSettled`, preenchimento progressivo, deduplicação por `playerId`, warning se `soma(assistCount) > golsElegiveis` e retry individual por print);
     - `individual_ratings_home` e `individual_ratings_away` (1–4 prints cada, exibidos sob `full_with_cards` + `playerRatingsMode !== 'off'`, com pré-preenchimento de MOTM pelo destaque visual oficial + warning em âmbar se duplicado/ausente e destaque âmbar para notas fora de `5.0..9.0` ou baixa confiança); quando `full_with_cards` + `playerRatingsMode === 'off'`, dropdown manual de MOTM + upload opcional de 1 print (`motm_highlight`);
     - `match_stats` (1–3 prints, exibido apenas quando `technicalStatsEnabled === true`, estritamente opcional e não bloqueante);
     - Paralelismo `Promise.allSettled` + retry granular por bloco/print, botão de **1 clique** para mover print ao bloco correto quando `isExpectedScreen: false`, fallback manual (`classifiedBy = 'manual'`), envio de `attachmentIds[]` + `extractionIds[]`, e **Guia Visual PT/EN das 5 telas + Acontecimentos**.
     - `MatchDetailSheet` com `own_goal` consistente no clube beneficiado (`T04-06`) e _"Retificar Partida (Admin)"_; Sala de Arbitragem com comparativo lado a lado de prints autenticados, solicitação/upload de provas adicionais, `custom_score` completo e Layer 2; `MatchWoDialog` e `MatchScheduleDialog` UTC + aceitar vs contrapropor; aba admin **Calendário & Rodadas**; badge `SUSPENSO` + alerta de escalação irregular; `expectedVersion` + `Idempotency-Key` + `isSubmitting`; URL state sem trava em `"Todas"`; KPIs honestos; a11y (`role="alert"`, `aria-describedby`, `<DialogTitle>`); suíte de testes no `pnpm test`.
  2. **Nova rota `/app/federations/[federationId]/rules` (_Regulamento & Regras da Liga_) & Dashboard:** adicionar item na Sidebar (`menu-list.ts`), renderizar bloco automático `"Regras de Súmula, Prints & Arbitragem"` + **Guia Visual das Telas do PES 6** + bloco separado de **Regras Livres do Organizador**; conectar `FederationMatchdayCard` no Dashboard (`/app`) às partidas reais da rodada.

---

## 13. ONDA 9 — Fase 6: Centro de Treinamento (`/training`), Motor Etário `TRN-AGE-01`, Mercado 4 Abas (`/market`) & Virada `T1 → T2` (`A19` + `A16-04` + `A02-11` + `Premissa #30`)

> **Objetivo:** Completar o ciclo econômico e evolutivo multi-temporada da THE LEGACY — CT com drills puros e catálogo `GK ↔ Linha`, envelhecimento/aposentadoria automatizados em 2 etapas, mercado completo em 4 abas com leilões em tempo real Socket.IO/BullMQ, e a virada oficial de temporada `CloseSeason → StartNextSeason`.

### Bloco `9A` — Migração SQL M11 (Fase 6: Treinos, Progressão, Janelas, Leilões & Propostas)

- **Branch sugerida:** `feat/wave-9a-phase6-training-market-schema`
- **IDs cobertos:** `A19-12`, `A10-02` (`transfer_windows`)
- **Escopo técnico:**
  1. **Migração M11:** criar todas as tabelas especificadas em §3 (M11):
     - `player_training_sessions` (`CHECK` 6 estações, categorias `stats|special_skill|position`, `cyclesCompleted <= cyclesRequired`, índices únicos parciais: 1 ativa por `(seasonId, clubId, stationId)` e 1 ativa por `(seasonId, playerId)`);
     - `player_progression_events` (**triggers SQL append-only** `BEFORE UPDATE/DELETE/TRUNCATE`);
     - `player_season_snapshots` (`@@unique([seasonId, playerId])`);
     - `transfer_windows` (`isEmergency`, `reason?`, `opensAt/closesAt Timestamptz(3)`, `openCompetitionId/Round`, `closeCompetitionId/Round`, `CHECK` anti-inversão);
     - `auctions` (índice único parcial 1 leilão pendente/ativo por `(seasonId, playerId)`), `auction_bids` (`@@unique([federationId, idempotencyKey])`);
     - `transfer_proposals` (`sale|loan|swap`, `parentProposalId`, `@@unique([federationId, idempotencyKey])`, `version`), `transfer_proposal_items` (`CHECK fromClubId <> toClubId`).
  2. Cobertura integral em `apps/api/test/database-constraints.e2e-spec.ts` (incluindo triggers append-only de `player_progression_events`).

### Bloco `9B` — Backend `modules/training`, Motor Etário `TRN-AGE-01` & Virada de Temporada (`CloseSeason → StartNextSeason`)

- **Branch sugerida:** `feat/wave-9b-backend-training-aging-and-season-rollover`
- **IDs cobertos:** `A19-01/03/04/05/10/12` (training BE), `A16-04` (virada `SQD-ELE-03`), `A03-10` (expansão `FED-EXP-01`), `A08-10` (`balance_cap_adjustment` execução), `T03-02` (renovação simétrica), `Premissa #30` (`TRN-AGE-01`)
- **Escopo técnico:**
  1. **`apps/api/src/modules/training/`:**
     - Consumir catálogo declarativo global `GK ↔ Linha` (`TRN-POS-01`, partição `1+7+12+6` e `2+2+19`) de `@repo/contracts` + drills temáticos puros (sem misturar `both` e `outfield_only`) + Auto-Alocar estritamente conservador;
     - Suportar 4 drills dedicados de escala `1–8` sob `trainingAllowStats` (`condition` 6, `consistency` 6, `weakFootAccuracy` 5, `weakFootFrequency` 4 rodadas base, `+1` até `8`; `injuryTolerance` imutável), estrelas e treino de posições `3/5/8` rodadas (`TRN-POS-02`) nas 6 estações (`1..6`, `maxAttributeCap 85..99` sem corte retroativo);
     - Conectar ao evento/transação de **fechamento oficial da rodada da divisão** (`Bloco 8C-1`): avançar `cyclesCompleted` e, ao atingir `cyclesRequired`, **aplicar automaticamente na mesma transação** (atualizar `Player` + `calculatePes6Overall`, gravar `player_progression_events`, liberar estação imediatamente, sem `ready_to_claim`);
     - Exportar `CancelActivePlayerTrainingUseCase` (`TRN-TRF-01`) para transferências/empréstimos/recall; aplicar `SQD-AUT-01` estrito (bloqueando `commissioner`, clubes congelados, draft ativo e `finished`).
  2. **Motor Etário & Aposentadoria em 2 Etapas (`TRN-AGE-01`, `Premissa #30`):**
     - Função pura desacoplada consumindo `AgingPolicyConfig` (`@repo/contracts`) + PRNG determinístico (`seasonSeed + playerId`):
       - **Etapa 1** (fim do deploy `pre_deploy`, fim do draft `post_deploy` e início de cada temporada seguinte): marcar `players.retiringAtSeasonEnd = true` na janela de risco da curva (offset `GK +3`) quando `trainingEnabled = true`;
       - **Etapa 2** (na virada): efetivar `isRetired = true` / `retiringAtSeasonEnd = false` devolvendo aposentados à **Pool do Admin**, envelhecer remanescentes `+1` ano com deltas físicos/técnicos `1–99` (piso `40` preservando `< 40`, teto `99`, respeitando `GK ↔ Linha`, sem mexer em `1–8` nem `Injury Tolerance`), gravar `player_season_snapshots` + `player_progression_events` e reexecutar Etapa 1.
  3. **Ciclo Multi-Temporada (`CloseSeasonUseCase` → `StartNextSeasonUseCase` em `modules/season`):**
     - Fechamento financeiro na ordem `FIN-ROL-01`: `prêmios finais → acesso/rebaixamento → seasonInjection → corte de balanceCap (balance_cap_adjustment)`;
     - Retorno automático de emprestados (`isOnLoan → loanFromClubId`), carry-over de `ClubPlayer` preservando `closingOverall`/`closingAge` na temporada encerrada (`SQD-ELE-03`), **renovação salarial simétrica** pelo OVR atualizado (`FIN-SAL-01`, `T03-02`), reset total de cartões/suspensões (`MAT-DIS-01`), e fluxo de expansão T2+ (`FED-EXP-01`: novos clubes, competições e liberação adicional de atletas do `.opt` base).

### Bloco `9C-1` — Backend `modules/market` (Janelas + Emergência, Propostas/Trocas N×M, Empréstimos & Agentes Livres)

- **Branch sugerida:** `feat/wave-9c1-backend-market-windows-proposals-free-agents`
- **IDs cobertos:** `A19-01/02/05/12` (market BE), `A02-11` (`deriveMarketWindowStatus` real), `A10-01/02/07/08/09/10` (execução Fase 6), `T03-02` (novo contrato salarial em transferência)
- **Escopo técnico:**
  1. **Gestão de Janelas (`transfer_windows`) & Dashboard (`A02-11`, `MKT-TRF-02`):** CRUD de janelas futuras/manuais, disparo automático por `competition_round` acoplado a `competition_rounds`, **Janela de Emergência nativa** (`owner`/`admin`, motivo obrigatório em `audit_log`), e atualização de `deriveMarketWindowStatus` em `ListUserFederationsUseCase`/`GetFederationDashboardUseCase` usando `Clock.now()`.
  2. **Propostas, Trocas N×M, Empréstimos, Agentes Livres & Pool do Admin (`MKT-*`):**
     - Propostas diretas (dinheiro, empréstimo, troca N×M, jogador+dinheiro) + contrapropostas (`parentProposalId`), escrow obrigatório em propostas aceitas aguardando aprovação admin (`FIN-ESC-01`), recall de empréstimo (`MKT-LOA-01`), **bloqueio de auto-aprovação por conflito de interesse (`MKT-AUT-01`, `owner` único com `isSelfApproval: true` em `audit_log`)**;
     - _Agentes Livres_ & _Pool do Admin_ (`surplusPolicy: free_agents | admin_pool`): contratação direta imediata em janela aberta sob `FOR UPDATE` (validando `<= 32` + reservas virtuais, teto salarial, limite da janela e preço `FIN-VAL-01` inclusive `0` livre, com **novo contrato salarial pelo OVR atual** `T03-02`, `ReconcileClubGamePlans` e `CancelActivePlayerTraining` `TRN-TRF-01`) + autonomia híbrida de `owner`/`admin` para leiloar ou liberar qualquer atleta sem clube/aposentado.
  3. **Testes:** testes unitários e concorrência real (`Promise.all`) em contratação de agente livre e aceite de proposta no PostgreSQL, conflito de interesse `MKT-AUT-01` e virada de janela.

### Bloco `9C-2` — Backend `modules/auction` (Leilões Contínuos Socket.IO, BullMQ, Reserva Oculta & Reserva Virtual)

- **Branch sugerida:** `feat/wave-9c2-backend-realtime-auctions`
- **IDs cobertos:** `A19-01/02/05/06/07/12/14/16` (auction BE), `A10-08` (leilões), `T03-02` (novo contrato salarial em arremate)
- **Escopo técnico:**
  1. **Gateway Socket.IO & Tempo Real (`AUC-AUT-01`, `AUC-RT-01`):** JWT handshake, `TRUST_PROXY`, rate limit, `serverNowIso` para `serverOffsetMs`, catch-up `lastSequence`, broadcast somente pós-commit.
  2. **Lances, Concorrência, Reserva Oculta & Liquidação (`AUC-BID-*`, `AUC-CON-01`, `AUC-SNP-01`, `AUC-LIQ-01/02`):**
     - Lock pessimista `SELECT ... FOR UPDATE`, `idempotencyKey` por tenant, incremento percentual sem piso `100k`/`50k` (`Math.max(1, Math.ceil(valorBase * pct / 100))`), teto seguro `1_000_000_000_000`, anti-sniping + liquidação idempotente via BullMQ (+ sweeper), leilão já aberto concluindo normalmente após `closesAt`;
     - **Reserva virtual de vaga (`AUC-BID-04`, `SQD-ELE-01`):** validar `elencoAtual + leiloesQueLidero + propostasAceitasEmEscrow <= 32` e `<= maxIncomingPerWindow`, além de `salaryCapExceedAction = 'block_signings'` e `negativeBalanceMode` (inclusive `'limit'`);
     - Reserva oculta (`reservePrice`: sem venda + devolução 100% escrow + status `"reserve_not_met"` sem revelar valor); cancelamento pelo vendedor apenas com `0` lances (admin excepcional com `audit_log`); liquidação atômica (`ClubPlayer` + **novo contrato salarial pelo OVR atual** `T03-02` + `ReconcileClubGamePlans` + `CancelActivePlayerTraining` `TRN-TRF-01` + ledger `transfer_in`/`transfer_out`/`market_tax` `half_up` + liberação escrow).
  3. **Testes (`A19-16` BE):** concorrência real (`Promise.all`) em lances simultâneos no PostgreSQL (`AUC-CON-01`), anti-sniping, reserva virtual, reserva oculta e fechamento idempotente BullMQ.

### Bloco `9D-1` — Frontend `/training` (CT 6 Estações, Drills Puros & Selo Aposentadoria em `/squad`/`/finances`)

- **Branch sugerida:** `feat/wave-9d1-web-training-center`
- **IDs cobertos:** `A10-06` (`/training`), `A16-07` (`?player=` completo), `A19-01/03/04/05/08/09/10/11/13/14/15/16/17` (`/training`), `Premissa #30` (selo `"Aposenta ao fim da temporada"` em `/squad`, `/finances` e `/training`)
- **Escopo técnico:**
  1. Conectar `/training` 100% à API (`apps/web/lib/training.api.ts`), 6 estações físicas com drills temáticos puros (26 stats `1–99`, 4 drills `1–8`, 23 estrelas, Posições `3/5/8`), `growthType`, selo `"Aposenta ao fim da temporada"`, gráfico linear multi-temporada (`TRN-EVO-03`), `?player=` deep-link, fallback automático de aba elegível no `TrainingDeployDialog`, `squadIntensityPercent` partindo de `0%`.
  2. Remover `staminaLoad`, Aceleração, `calendar_week`, armadilha `"Vanilla"`, `"Simular +1 Rodada"` e `draggable` duplicado; `useId()` no SVG; `Federation.timezone`; modo gestor/leitor sem clube (`A19-15`); URL state + `selectFederation`.
  3. Renderizar selo `"Aposenta ao fim da temporada"` (`Premissa #30`) de forma consistente também em `/squad` e `/finances` quando `player.retiringAtSeasonEnd === true`.
  4. **Testes (`A19-16` `/training`):** suíte completa de engines, hooks e componentes no `pnpm test` citando IDs `TRN-*`.

### Bloco `9D-2` — Frontend `/market` (4 Abas, Leilões WS, Propostas/Trocas, Agentes Livres & Gestão)

- **Branch sugerida:** `feat/wave-9d2-web-market-4-tabs`
- **IDs cobertos:** `A19-01/02/03/05/06/07/08/09/11/13/14/15/16/17` (`/market`), `Premissa #30` (selo aposentadoria em `/market`)
- **Escopo técnico:**
  1. Conectar `/market` à API + Socket.IO (`serverOffsetMs`, `lastSequence`, `idempotencyKey` estável por intenção, códigos `BID_IN_FLIGHT`/`SOCKET_DISCONNECTED`), estruturando as **4 abas**: **`Leilões`**, **`Propostas & Trocas`** (incl. Empréstimos/recall + _"Nova Proposta"_), **`Agentes Livres`** e **`Gestão do Mercado`** (exclusiva `owner`/`admin`: aprovações, janelas/emergência, Pool do Admin/Aposentados).
  2. 4 presets dinâmicos (`Mínimo`, `+1×`, `+3×`, `+5×`); filtro pelas 12 posições PES 6 (`1..99`); exibição de `growthType`, `1–8`, salário/rodada, selo `"Aposenta ao fim da temporada"` e aviso `TRN-TRF-01`; paginação server-side; escrow retido até `auction.settled`; modo observador/gestor sem clube; sem countdown fictício em `always_open`/`manual`; anti-sniping formatado em seg/min exatos; `role="alert"`; `MultiSelect` sincronizado; ticker 1s compartilhado; `isCurrentUser` derivado do `viewerClubId`; higiene `A19-17` (dias em `formatRelativeBidTime`, padding, remover comentário `exemplo/image`).
  3. **Testes (`A19-16` `/market`):** suíte completa de engines, hooks e componentes no `pnpm test` citando IDs `MKT-*`, `AUC-*`.

---

## 14. ONDA 10 — Fase 7: Exporter Binário `.opt` (PC & PS2 `.max`), `option_file_exports` & Worker BullMQ (`A03-03`)

> **Marco de saída:** **V1 COMPLETA** — fechamento 100% do ciclo PES 6: importar `.opt` → draft/leilão → temporada com partidas, finanças, treinos e evoluções → **exportar `.opt` atualizado (PC, `.psu`, `.xps` e `.max`)** sem corromper nenhum bit vizinho.

### Bloco `10A` — Migração SQL M12 (`option_file_exports`) & Storage Versionado

- **Branch sugerida:** `feat/wave-10a-opt-exports-schema`
- **IDs cobertos:** `A03-03` (`OPT-EXP-03`, `ADR 0006` §4)
- **Escopo técnico:** Migração M12 criando `option_file_exports` (com `federationId`, `seasonId`, `version`, `platform`, `storageKey` em `exports/<federationId>/<seasonId>/v<N>.opt.bin`, `sha256`, `status`, `createdByUserId`, `CHECK`s e índices multi-tenant) + testes E2E de constraints.

### Bloco `10B` — Exporter Binário Puro TS (`OptMutationPatch`) & Codec PS2 `.max` (`LZARI` + `CRC32`)

- **Branch sugerida:** `feat/wave-10b-opt-binary-exporter-and-ps2-max`
- **IDs cobertos:** `A03-03` (`OPT-EXP-01`, `OPT-EXP-02`, `OPT-ISO-01`, `OPT-VAL-01`, `TRN-EVO-02`)
- **Escopo técnico:**
  1. Implementar `Pes6OptionFileExporter` 100% TS puro sobre cópia imutável do binário base (`Uint8Array` → `Uint8Array`):
     - Aplicar transferências/elencos (`ClubPlayer` + `optSlotIndex`), números de camisa (`1..99`), táticas 364B (`Plano A = Normal / Slot 0`, `Plano B = Strategy A / Slot 1`, `Plano C = Strategy B / Slot 2`, `cbOverlap`), atributos `1–99` e `1–8`, estrelas especiais, `playablePositions` (bit `7` bytes `54..65`), idades e aposentados/sem clube;
     - Aplicar as 4 flags de salvamento (`45, 46, 5938, 5939`), escrita read-modify-write preservando `CEL2` e bits `0/6/7` do byte `113`, encriptação Camada 2, recálculo dos 10 checksums (`0..9`) e reempacotamento `pc_raw`, `ps2_psu`, `ps2_xps`;
     - Implementar codec completo **`ps2_max`** (Action Replay MAX com descompressão/compressão **`LZARI`** e validação/geração **`CRC32`**) tanto na leitura quanto na exportação.
  2. **Testes golden round-trip obrigatórios (`docs/ai/opt-formato.md` §8):** verificar zero mutação do buffer de entrada, preservação byte-a-byte de bits vizinhos, validação de checksums nos 10 blocos e parse→mutate→export→re-parse em PC, `.psu`, `.xps` e `.max`.

### Bloco `10C` — Worker BullMQ de Exportação, Endpoints de Download & UI

- **Branch sugerida:** `feat/wave-10c-opt-export-worker-and-ui`
- **IDs cobertos:** `A03-03` (`OPT-EXP-03`, `PLT-AUD-01`)
- **Escopo técnico:**
  1. Fila e worker **BullMQ** gerando exportação assíncrona com cache versionado por hash do estado da temporada (reutilizando arquivo se nada mudou), registro em `audit_logs` (`OPT_EXPORT_GENERATED`), rate limit e autorização multi-tenant (`404` para não-membros).
  2. Endpoints `POST /federations/:id/seasons/:seasonId/opt-exports`, `GET .../opt-exports`, `GET .../opt-exports/:exportId/download` devolvendo `Content-Disposition` com o nome exato esperado pelo PES 6 (`KONAMI-WIN32PES6OPT` / `.psu` / `.xps` / `.max`).
  3. UI de geração/histórico/download de `.opt` no Dashboard e em `/squad`, com status assíncrono (`carregando`, `pronto`, `erro por code`) + testes completos backend e frontend.

### Checkpoint Operacional `7D` — Ativação & Smoke Test Real em Produção (Oracle + DuckDNS + Backblaze B2 — Zero Código)

- **Natureza:** **100% operacional / validação em ambiente real — ZERO desenvolvimento novo.** Todo o código, Dockerfiles, `Caddyfile`, `docker-compose.prod.yml`, workflows, `scripts/backup-postgres-s3.sh`, `scripts/restore-postgres.sh`, `.env.prod.example` e `docs/infra/deploy-staging-runbook.md` já nascem prontos e testados no Bloco `1D` (com variáveis adicionais da Fase 5, como `GEMINI_API_KEY` e `MATCH_PROOF_STORAGE_DIR`, incorporadas no Bloco `8C-2`).
- **Quando executar:** reposicionado para o encerramento da V1 (**`#43`**, logo após `10C`) como **Gate Final de Produção** para finalizar todas as funcionalidades antes de colocar online; continua podendo ser **antecipado em qualquer momento após `1D`** assim que a VM Oracle, DuckDNS e Backblaze B2 estiverem criados.
- **IDs validados em ambiente real:** `A01-02`, `A01-21`, `A01-22`, `A01-23`, `A01-24` (`ADR 0007`)
- **Checklist Exato de Execução (seguir na ordem, usando `docs/infra/deploy-staging-runbook.md`):**
  1. **Provisionar recursos gratuitos (fora do código):**
     - VM Oracle Cloud Always Free (`us-ashburn-1`, `VM.Standard.A1.Flex`, `1 OCPU / 6 GB RAM`, Ubuntu 24.04 ARM64, IPv4 público reservado, portas `80/443/22` abertas na OCI Security List + `iptables`, swap 2 GB, Docker + Compose plugin instalados);
     - Subdomínio gratuito **DuckDNS** apontando para o IPv4 reservado da VM;
     - Bucket privado no **Backblaze B2** + Application Key restrita somente a esse bucket.
  2. **Preencher variáveis e secrets:**
     - Na VM, copiar `.env.prod.example` → `/opt/the-legacy/.env.prod` (permissão `chmod 600`) e preencher todas as variáveis listadas na tabela do Bloco `1D` + `8C-2` (`DOMAIN`, `NEXT_PUBLIC_API_URL`, `WEB_URL`, `CORS_ORIGINS`, `POSTGRES_*`, `DATABASE_URL`, `REDIS_URL`, `ACCESS_TOKEN_SECRET`, `OPT_STORAGE_DIR=/data/opt`, `MATCH_PROOF_STORAGE_DIR=/data/proofs`, `GEMINI_API_KEY`, `TRUST_PROXY=1`, `COOKIE_SAME_SITE=lax`, `BACKUP_S3_*`);
     - No GitHub (`Settings → Secrets and variables → Actions`), cadastrar `DEPLOY_HOST`, `DEPLOY_USER`, `DEPLOY_SSH_KEY`, `DEPLOY_PORT` e `DEPLOY_PATH`.
  3. **Validar pipeline de deploy real (`deploy.yml`) e build ARM64 na VM:**
     - Disparar `.github/workflows/deploy.yml` manualmente (`workflow_dispatch`);
     - Confirmar que o SSH conecta, faz `git pull`, compila as imagens `linux/arm64` dentro do teto de `1 OCPU / 6 GB RAM`, roda `prisma migrate deploy` sem erro e deixa todos os serviços `healthy` em `docker compose -f docker-compose.prod.yml ps`.
  4. **Validar TLS automático (Let's Encrypt) e Healthcheck:**
     - Executar `curl -fsS https://<DOMAIN>/api/health` e confirmar HTTP `200` com PostgreSQL e Redis saudáveis;
     - Abrir `https://<DOMAIN>` no navegador e confirmar cadeado HTTPS válido (sem avisos de certificado).
  5. **Validar Auth, Cookies e Convites sob Origem Única (`A01-02`):**
     - Criar conta de teste, fazer login e conferir no DevTools o cookie `refresh_token` (`HttpOnly`, `Secure`, `SameSite=Lax`, sem `Domain`);
     - Recarregar `/app` (sessão mantida sem loop de `/login`), abrir um link externo `/app/federations/join/<codigo>` (cookie preservado sob `SameSite=Lax`) e testar logout (cookie limpo).
  6. **Validar WebSocket, Persistência `.opt`/Provas e Redis AOF:**
     - Abrir a Sala de Draft/Leilão ou testar handshake `wss://<DOMAIN>/api/socket.io` confirmando upgrade WebSocket sem erro `404`/CORS;
     - Subir 1 arquivo `.opt` de teste, rodar `docker compose -f docker-compose.prod.yml restart` e confirmar que os volumes persistentes (`opt_data` e `proofs_data`) e o Redis AOF (`appendonly yes` + `noeviction`) mantiveram o estado.
  7. **Validar Backup & Restore Real no Backblaze B2 (`A01-23`):**
     - Executar `./scripts/backup-postgres-s3.sh` manualmente na VM e confirmar no painel/CLI do Backblaze B2 que o objeto `.sql.gz` foi gravado no bucket privado com tamanho `> 0`;
     - Testar `./scripts/restore-postgres.sh` restaurando esse arquivo em um banco temporário de verificação (sem tocar no banco principal) e confirmar as tabelas restauradas;
     - Ativar o `cron` diário de backup na VM e cadastrar monitor externo gratuito apontando para `https://<DOMAIN>/api/health` (ex.: UptimeRobot / Better Stack).
- **Saída esperada:** se os 7 itens passarem, **nenhum código é alterado** — apenas marcar `7D` como `concluido` na §2.2 e abrir a V1 em produção. _(Somente se algum teste real revelar um ajuste pontual de infra/config, abrir uma branch pequena `fix/infra-smoke-...` exclusivamente para esse ajuste.)_

---

## 15. Matriz Mestre de Rastreabilidade 100% (`386 / 386` IDs)

> Prova auditável de cobertura completa: **todos os 321 achados individuais (`A01`–`A19`) + 46 achados transversais de código (`T01`–`T05`) + 19 reconciliações documentais (`T06`) = 386 IDs** mapeados explicitamente abaixo. Nenhum ID ficou fora do plano.

| Relatório | Total | Mapeamento Completo ID → Onda / Sub-Bloco                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| :-------: | :---: | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **`A01`** |  24   | `A01-01` → `1B,1C` · `A01-02` → `1B,1D,7D` · `A01-03` → `1C` · `A01-04` → `1C` · `A01-05` → `1B` · `A01-06` → `1B` · `A01-07` → `1B` · `A01-08` → `1A,1B` · `A01-09` → `1A,1B` · `A01-10` → `1B` · `A01-11` → `1A,1B` · `A01-12` → `1A` · `A01-13` → `1B` · `A01-14` → `1A,1B` · `A01-15` → `1B` · `A01-16` → `1C` · `A01-17` → `1C` · `A01-18` → `1A,1B` · `A01-19` → `1A,1B` · `A01-20` → `1B,1C` · `A01-21` → `1D,7D` · `A01-22` → `1D,7D` · `A01-23` → `1D,7D` · `A01-24` → `1D,7D`          |
| **`A02`** |  19   | `A02-01` → `7B` · `A02-02` → `7B` · `A02-03` → `7B` · `A02-04` → `7B` · `A02-05` → `7B` · `A02-06` → `7B,8D-2` · `A02-07` → `7B` · `A02-08` → `7B` · `A02-09` → `7B` · `A02-10` → `7B` · `A02-11` → `9C-1` · `A02-12` → `7B` · `A02-13` → `7B` · `A02-14` → `7B` · `A02-15` → `7B` · `A02-16` → `7B` · `A02-17` → `7B` · `A02-18` → `7B` · `A02-19` → `7B`                                                                                                                                       |
| **`A03`** |  18   | `A03-01` → `2B` · `A03-02` → `2B` · `A03-03` → `10A,10B,10C` · `A03-04` → `2B` · `A03-05` → `2B` · `A03-06` → `2B` · `A03-07` → `2B` · `A03-08` → `2B` · `A03-09` → `2B` · `A03-10` → `2B,9B` · `A03-11` → `2B` · `A03-12` → `2B` · `A03-13` → `2B` · `A03-14` → `2B` · `A03-15` → `2B` · `A03-16` → `2B` · `A03-17` → `2A` · `A03-18` → `2B`                                                                                                                                                    |
| **`A04`** |  16   | `A04-01` → `3C-1` · `A04-02` → `3C-1` · `A04-03` → `3C-1` · `A04-04` → `3B-2,3C-1` · `A04-05` → `3C-1` · `A04-06` → `3C-1` · `A04-07` → `3A,3B-2,3C-1` · `A04-08` → `3A,3B-2,3C-1` · `A04-09` → `3C-1` · `A04-10` → `3C-1` · `A04-11` → `3C-1` · `A04-12` → `3C-1` · `A04-13` → `3C-1` · `A04-14` → `3C-1` · `A04-15` → `2A,3C-1` · `A04-16` → `3C-1`                                                                                                                                            |
| **`A05`** |  16   | `A05-01` → `3A,3B-1,3C-2` · `A05-02` → `3C-2` · `A05-03` → `3B-1,3C-2` · `A05-04` → `3C-2` · `A05-05` → `3C-2` · `A05-06` → `3B-1,3C-2` · `A05-07` → `3B-1,3C-2` · `A05-08` → `3B-1,3C-2` · `A05-09` → `3B-1,3C-2` · `A05-10` → `3A` · `A05-11` → `3B-1,3C-2` · `A05-12` → `3B-1,3C-2` · `A05-13` → `3A,3B-1,3C-2` · `A05-14` → `3C-2` · `A05-15` → `3C-2` · `A05-16` → `3B-1`                                                                                                                   |
| **`A06`** |  16   | `A06-01` → `3B-1,3C-2,7C-2,8B` · `A06-02` → `3A,3B-1,3C-2` · `A06-03` → `3B-1,3C-2` · `A06-04` → `3B-1,3C-2,8B` · `A06-05` → `3B-1,3C-2,8B` · `A06-06` → `3A,3B-1,3C-2,8B` · `A06-07` → `3B-1,3C-2,8A,8B` · `A06-08` → `3B-1,3C-2` · `A06-09` → `3B-1,3C-2` · `A06-10` → `3C-2` · `A06-11` → `3A` · `A06-12` → `3B-1,3C-2,3D-1,3D-2,3D-3,7C-2` · `A06-13` → `3C-2,7C-2` · `A06-14` → `3B-1,3C-2,7C-2` · `A06-15` → `3C-2` · `A06-16` → `3B-1,3C-2,8B`                                                         |
| **`A07`** |  14   | `A07-01` → `3B-1,3C-2` · `A07-02` → `3B-1,3B-2` · `A07-03` → `3A,3B-1,3C-2` · `A07-04` → `3C-2,3D-2,7C-2,8C-1` · `A07-05` → `3B-1,3B-2,3D-3` · `A07-06` → `3B-1,3C-2,7C-2` · `A07-07` → `3B-1,3C-2` · `A07-08` → `3D-2,8C-1` · `A07-09` → `3D-2` · `A07-10` → `3C-2,3D-2,7C-2` · `A07-11` → `3A,8A` · `A07-12` → `3C-2,3D-2` · `A07-13` → `3B-1,3C-2,3D-2,7C-2` · `A07-14` → `3C-2,3D-2`                                                                                                               |
| **`A08`** |  16   | `A08-01` → `3B-1,3B-2,3D-1` · `A08-02` → `3B-1,3D-1` · `A08-03` → `3A,3D-1,5A` · `A08-04` → `3A,3B-2,3D-1` · `A08-05` → `3B-2,3D-1,5A` · `A08-06` → `3D-1` · `A08-07` → `3B-1,3D-1` · `A08-08` → `3B-1,3D-1` · `A08-09` → `3D-1` · `A08-10` → `3A,3B-1,3D-1,9B` · `A08-11` → `3B-2,3D-3` · `A08-12` → `3B-1,3D-1` · `A08-13` → `3A,3B-1,3D-1,5A` · `A08-14` → `2A,3D-1` · `A08-15` → `3B-2,3D-1` · `A08-16` → `3D-1`                                                                             |
| **`A09`** |  14   | `A09-01` → `3D-2,8C-1` · `A09-02` → `3B-1,3B-2` · `A09-03` → `3D-2,8C-1` · `A09-04` → `3D-2,8C-2` · `A09-05` → `3B-1,3D-2,8C-1` · `A09-06` → `3B-1,3D-2,8A,8C-1,8C-2` · `A09-07` → `3B-1,3D-2,8C-1` · `A09-08` → `3B-1,3D-2` · `A09-09` → `3D-2,8C-1,8C-2` · `A09-10` → `3D-2` · `A09-11` → `3B-2,3D-3` · `A09-12` → `3D-2` · `A09-13` → `3D-2` · `A09-14` → `3D-2`                                                                                                                              |
| **`A10`** |  15   | `A10-01` → `3D-2,9C-1` · `A10-02` → `3B-1,3B-2,9A,9C-1` · `A10-03` → `3B-1,3D-2` · `A10-04` → `7A` · `A10-05` → `3B-1,3D-2` · `A10-06` → `3D-2,9D-1` · `A10-07` → `3B-1,3D-2,9C-1` · `A10-08` → `3B-1,3D-2,9C-1,9C-2` · `A10-09` → `3B-1,3D-2,9C-1` · `A10-10` → `3B-1,3D-2,9C-1` · `A10-11` → `3B-1,3D-2,7A` · `A10-12` → `3D-3` · `A10-13` → `3B-1,3B-2,3D-2` · `A10-14` → `3B-1,3D-2` · `A10-15` → `3D-2`                                                                                     |
| **`A11`** |  18   | `A11-01` → `3B-2,3D-3` · `A11-02` → `3A,3B-2,3D-3` · `A11-03` → `3A,3B-1,3B-2,3D-3` · `A11-04` → `3D-3` · `A11-05` → `3B-1,3B-2,3D-3` · `A11-06` → `3A,3B-2,3D-3` · `A11-07` → `3D-3,7C` · `A11-08` → `3A,3B-1,3B-2,3D-3` · `A11-09` → `3B-2,3D-3` · `A11-10` → `3B-2,3D-3` · `A11-11` → `3D-3` · `A11-12` → `3B-1,3B-2` · `A11-13` → `3A` · `A11-14` → `3D-3` · `A11-15` → `3D-3` · `A11-16` → `3B-2,3D-3` · `A11-17` → `3B-2,3D-3` · `A11-18` → `3D-3`                                         |
| **`A12`** |  17   | `A12-01` → `4B,4C` · `A12-02` → `2A,4B` · `A12-03` → `4B` · `A12-04` → `4A,4B` · `A12-05` → `4B,4C` · `A12-06` → `4B,4C` · `A12-07` → `4A,4B,4C` · `A12-08` → `4B,4C` · `A12-09` → `4B,4C` · `A12-10` → `4B,4C` · `A12-11` → `1C,4B,4C` · `A12-12` → `4A` · `A12-13` → `4C` · `A12-14` → `4B` · `A12-15` → `7C` · `A12-16` → `4B,4C` · `A12-17` → `4B,4C`                                                                                                                                        |
| **`A13`** |  15   | `A13-01` → `4B,4C` · `A13-02` → `4A,4B,4C` · `A13-03` → `4A,4B,4C` · `A13-04` → `4A,4B` · `A13-05` → `4B` · `A13-06` → `4C` · `A13-07` → `4C` · `A13-08` → `4B,4C` · `A13-09` → `4B,4C` · `A13-10` → `4A,4C` · `A13-11` → `4A` · `A13-12` → `4B,6B` · `A13-13` → `4C` · `A13-14` → `4B,4C` · `A13-15` → `4B,4C`                                                                                                                                                                                  |
| **`A14`** |  18   | `A14-01` → `3A,6B,6C` · `A14-02` → `6B,6C` · `A14-03` → `6B` · `A14-04` → `6A` · `A14-05` → `6A,6B,6C` · `A14-06` → `6B` · `A14-07` → `6A` · `A14-08` → `6A,6C` · `A14-09` → `6A` · `A14-10` → `6B` · `A14-11` → `6B,6C` · `A14-12` → `6A` · `A14-13` → `6B,6C` · `A14-14` → `6B` · `A14-15` → `6C` · `A14-16` → `3A,6B` · `A14-17` → `6C` · `A14-18` → `3A,6B,6C`                                                                                                                               |
| **`A15`** |  17   | `A15-01` → `5A,5B,5C` · `A15-02` → `5B,5C` · `A15-03` → `5A,5B` · `A15-04` → `5A,5B,5C,8C-1` · `A15-05` → `5A,5B,5C` · `A15-06` → `5B,5C` · `A15-07` → `5B,5C` · `A15-08` → `5B` · `A15-09` → `5C,7B` · `A15-10` → `5C` · `A15-11` → `5C` · `A15-12` → `5A,5B` · `A15-13` → `5B,5C` · `A15-14` → `5A,5B` · `A15-15` → `5B,5C` · `A15-16` → `5B,5C` · `A15-17` → `2A,5B,5C`                                                                                                                       |
| **`A16`** |  17   | `A16-01` → `7A` · `A16-02` → `7A` · `A16-03` → `7A` · `A16-04` → `7A,9B` · `A16-05` → `7A` · `A16-06` → `7A` · `A16-07` → `7A,9D-1` · `A16-08` → `7A` · `A16-09` → `7A` · `A16-10` → `7A` · `A16-11` → `7A` · `A16-12` → `7A` · `A16-13` → `7A` · `A16-14` → `2A,7A` · `A16-15` → `7A` · `A16-16` → `7A` · `A16-17` → `7A`                                                                                                                                                                       |
| **`A17`** |  17   | `A17-01` → `7C,8B,8D-1` · `A17-02` → `8B,8D-1` · `A17-03` → `8B,8D-1` · `A17-04` → `8B,8D-1` · `A17-05` → `8B,8D-1` · `A17-06` → `8B,8D-1` · `A17-07` → `8B,8D-1` · `A17-08` → `8B,8D-1` · `A17-09` → `8D-1` · `A17-10` → `8B,8D-1` · `A17-11` → `7C,8D-1` · `A17-12` → `8A,8B` · `A17-13` → `8D-1` · `A17-14` → `8B,8D-1` · `A17-15` → `8D-1` · `A17-16` → `8B,8D-1` · `A17-17` → `1C,8D-1`                                                                                                     |
| **`A18`** |  17   | `A18-01` → `7C,8C-1,8D-2` · `A18-02` → `8C-1,8D-2` · `A18-03` → `8C-1,8D-2` · `A18-04` → `8C-1,8C-2,8D-2` · `A18-05` → `8C-1,8D-2` · `A18-06` → `8C-1,8D-2` · `A18-07` → `8C-1,8D-2` · `A18-08` → `8C-1,8D-2` · `A18-09` → `8C-1,8D-2` · `A18-10` → `8C-1,8D-2` · `A18-11` → `8C-1,8D-2` · `A18-12` → `8A,8C-1` · `A18-13` → `8C-1,8D-2` · `A18-14` → `8C-1,8D-2` · `A18-15` → `8D-2` · `A18-16` → `1C,8D-2` · `A18-17` → `7C,8D-2`                                                              |
| **`A19`** |  17   | `A19-01` → `7C,9B,9C-1,9C-2,9D-1,9D-2` · `A19-02` → `9C-1,9C-2,9D-2` · `A19-03` → `9B,9D-1,9D-2` · `A19-04` → `9B,9D-1` · `A19-05` → `9B,9C-1,9C-2,9D-1,9D-2` · `A19-06` → `9C-2,9D-2` · `A19-07` → `9C-2,9D-2` · `A19-08` → `7C,9D-1,9D-2` · `A19-09` → `9D-1,9D-2` · `A19-10` → `9B,9D-1` · `A19-11` → `9D-1,9D-2` · `A19-12` → `9A,9B,9C-1,9C-2` · `A19-13` → `9D-1,9D-2` · `A19-14` → `9C-2,9D-1,9D-2` · `A19-15` → `9D-1,9D-2` · `A19-16` → `1C,7C,9C-2,9D-1,9D-2` · `A19-17` → `9D-1,9D-2` |
| **`T01`** |  11   | `T01-01` → `3A,3D-3` · `T01-02` → `3B-2` · `T01-03` → `6A` · `T01-04` → `3A,3D-3` · `T01-05` → `3A,6A,6B` · `T01-06` → `3B-2,3C-1,3D-3,6A` · `T01-07` → `2A,6C,7A` · `T01-08` → `3A,3C-1,3D-3` · `T01-09` → `2A,3A,3C-1` · `T01-10` → `3D-3,6B` · `T01-11` → `3A,3B-2,3C-1,3D-3,6B,7A`                                                                                                                                                                                                           |
| **`T02`** |   8   | `T02-01` → `3B-1,5A` · `T02-02` → `5A` · `T02-03` → `8B,8D-1,8D-2` · `T02-04` → `3B-2,3D-1,3D-3,6A` · `T02-05` → `3D-1,3D-2` · `T02-06` → `3D-1,5A` · `T02-07` → `3D-2,3D-3` · `T02-08` → `3B-1,3B-2,3D-1,3D-3`                                                                                                                                                                                                                                                                                  |
| **`T03`** |   9   | `T03-01` → `7A` · `T03-02` → `5A,5C,9B,9C-1,9C-2` · `T03-03` → `2A` · `T03-04` → `2A` · `T03-05` → `2A,5C` · `T03-06` → `2A` · `T03-07` → `6A` · `T03-08` → `5A,5C` · `T03-09` → `6C`                                                                                                                                                                                                                                                                                                            |
| **`T04`** |   9   | `T04-01` → `3D-1,3D-2,3D-3` · `T04-02` → `3B-2,3D-1,3D-3,5A,5C` · `T04-03` → `3B-1,3D-3` · `T04-04` → `8B,8D-1` · `T04-05` → `8B,8D-1,8D-2` · `T04-06` → `8C-1,8D-2` · `T04-07` → `3C-1,3D-2,3D-3` · `T04-08` → `3C-2,3D-2` · `T04-09` → `8C-1,8D-2`                                                                                                                                                                                                                                             |
| **`T05`** |   9   | `T05-01` → `6A` · `T05-02` → `6A` · `T05-03` → `5B` · `T05-04` → `4C,7B` · `T05-05` → `4B` · `T05-06` → `3C-1,3C-2,3D-1,3D-2,3D-3` · `T05-07` → `2A,5B` · `T05-08` → `3B-2,6A,7B` · `T05-09` → `2A`                                                                                                                                                                                                                                                                                              |
| **`T06`** |  19   | `T06-01`..`T06-19` → **Quitados no Marco 0** (`T06-01`, `T06-02`, `T06-03`, `T06-04`, `T06-05`, `T06-06`, `T06-07`, `T06-08`, `T06-09`, `T06-10`, `T06-11`, `T06-12`, `T06-13`, `T06-14`, `T06-15`, `T06-16`, `T06-17`, `T06-18`, `T06-19`)                                                                                                                                                                                                                                                      |

---

## 16. Protocolo Operacional de Execução, Travas & Backlog Pós-MVP

### 16.1 Prompt Único Universal (Cole Sempre Igual em Cada Chat Novo)

> _"Leia `docs/ai/plano-conserto.md`, localize o **próximo bloco com status `pendente`** na Tabela Sequencial de Execução (§2.2) e execute-o seguindo estritamente as travas e o protocolo da §16."_

_(Você não precisa informar o ID do bloco nem escolher entre prompts diferentes: o agente lê a primeira linha `pendente` da §2.2 e consulta a coluna `Plan Mode?` automaticamente.)_

### 16.2 Regras de Trava Obrigatórias do Agente (Invioláveis)

1. **Uma linha da §2.2 por chat (Trava Anti-Onda-Inteira):** é **proibido** executar uma Onda inteira (`O1`, `O3`, `O8`...) ou combinar múltiplos blocos em um único chat/PR. Se o usuário pedir uma Onda inteira por engano, o agente deve alertar e propor executar apenas o primeiro bloco `pendente` daquela Onda.
2. **Ordem estrita sem pulo:** o agente **nunca** pode executar o bloco `#N` enquanto existir qualquer bloco `#1..#(N-1)` com `Status = pendente` na §2.2 (ex.: `3B-1` deve estar `concluido` na `main` antes de abrir `3B-2`, e `3B-2` antes de `3C-1`).
3. **Verificação automática de `Plan Mode?` (`§2.2`):**
   - Se a linha do bloco indicar **`Plan Mode: SIM`**: **NÃO** editar nenhum arquivo de código/migração antes de ler os arquivos afetados, apresentar ao usuário um plano técnico curto (arquivos a criar/editar, migrações SQL se houver, contratos, invariantes e cenários de teste) e receber aprovação explícita;
   - Se indicar **`Plan Mode: NÃO`**: criar a branch dedicada a partir da `main` limpa, ler todos os arquivos afetados e **estruturar mentalmente/em lista curta (arquivos, invariantes e testes) antes da primeira edição**, executando diretamente sem pausar para aprovação.
4. **Leitura enxuta focada no bloco:** ler apenas a seção do bloco neste plano, os achados listados nele em `docs/ai/auditoria/` e as regras da área em `.agents/rules/` e `.claude/rules/` (sem desperdiçar contexto carregando blocos de outras ondas).
5. **Infra em Nuvem Desacoplada (`1D` vs. `7D`):**
   - No Bloco **`1D`**, validar 100% localmente com Docker + build nativo `linux/arm64` no runner `ubuntu-24.04-arm` do GitHub Actions + teste local de backup/restore S3, sem exigir VM Oracle ativa;
   - O Checkpoint **`7D`** (`#43`, reposicionado para após `10C` para concluir toda a V1 antes do deploy em produção) é **puramente operacional (zero código novo)** e é a **única linha da §2.2 que pode ser antecipada** pelo usuário em qualquer momento após `1D` (sem violar a ordem dos blocos de código). Ao executá-lo, o agente não abre PR de feature: apenas auxilia o usuário a conferir as variáveis/secrets da tabela do `1D` (+ `8C-2`), guiar os 7 passos de validação real (Oracle + DuckDNS + Backblaze B2) e marcar `7D` como `concluido` na §2.2.

### 16.3 Checklist de Definition of Done por Bloco

- [ ] Branch dedicada criada a partir da `main` atualizada (`fix/...` ou `feat/...`).
- [ ] Todos os IDs listados no bloco implementados sem atalhos (zero `.skip`, zero `any`, zero `console.log`, zero `eslint-disable` sem justificativa, zero refatoração fora de escopo).
- [ ] Nova migração SQL (quando prevista na coluna `Migração` da §2.2 / §3) aplicada do zero e coberta em `apps/api/test/database-constraints.e2e-spec.ts`.
- [ ] Testes automatizados cobrindo caminho feliz, erros tipados, bordas, concorrência e isolamento multi-tenant (`404 FEDERATION_NOT_FOUND`), com IDs de regra (`docs/ai/catalogo-de-regras.md`) nos títulos `it('...')`.
- [ ] Verificação executada na sessão: `pnpm test`, `pnpm lint`, `pnpm check-types`, `pnpm build` (e `pnpm --filter api test:e2e` quando houver migração SQL ou teste de concorrência DB).
- [ ] Revisão concluída via subagentes `revisor-de-dominio` (backend/core/SQL) e/ou `revisor-de-ui` (frontend/design system).
- [ ] Status atualizado: marcar o bloco como **`concluido`** na §2.2 (e atualizar a Onda na §2.1 quando fechar o último bloco dela) + atualizar `docs/ai/catalogo-de-regras.md` (`parcial`/`documentada` → `implementada`).

### 16.4 Itens Explicitamente Mapeados para o Backlog Pós-MVP (Fora das Ondas 1–10)

Itens deliberadamente adiados nas decisões validadas das auditorias para preservar foco e velocidade até a V1:

1. **`DELETE /auth/me` (exclusão/anonimização self-service de conta — `A01-10`, `IDN-DEL-01`):** bloqueio efetivo de `SUSPENDED`/`DELETED` entra na Onda `1B`; fluxo self-service de exclusão fica pós-MVP.
2. **Central de Notificações Reais (`A02-05`):** sino mockado removido na Onda `7B`; central dedicada persistente entra pós-MVP.
3. **Curadoria Manual de Banners de Destaque no Catálogo (`A02-17`):** `FederationHighlightsCarousel` mantido oculto quando vazio; painel administrativo de curadoria entra pós-MVP.
4. **Valor Dinâmico de Mercado (`dynamicMarketValueEnabled/Volatility` — `A08-05`):** removido do Wizard até existir histórico de liquidez real pós-Fase 6.
5. **Aceleração de Treino (`A10-05`, `A19-04`), `pauseTimerOutsideHours` e `allowPickTrading` (`A11-03`):** cortados do MVP por simplicidade competitiva e anti-pay-to-win.
6. **Multa Rescisória (`releaseClause` — `A10-11`, `A16-08`):** fora do escopo atual (`MKT-TRF-02`).
7. **OAuth Google / Discord (`A01-17`):** botões mantidos `disabled` + `"Em breve"` até integração OAuth dedicada.
8. **Dashboards/Rankings de Layer 2 (estatísticas técnicas `technicalStatsEnabled` — `T00` `D6a`):** MVP cobre apenas toggle + coleta/persistência na partida.
9. **Observabilidade Avançada (Sentry / Loki / OpenTelemetry / Prometheus — `Premissa #30`):** `nestjs-pino` + `GET /health` entregues na Onda 1 deixam a base estruturada pronta para plug-in em produção real.
10. **Adapter S3/Cloudflare R2 para `OptionFileBinaryStorage` (`A01-22`, `A03-07`):** volume persistente `opt_data` atende 100% na VM única; porta já está desacoplada para futura migração para object storage.
