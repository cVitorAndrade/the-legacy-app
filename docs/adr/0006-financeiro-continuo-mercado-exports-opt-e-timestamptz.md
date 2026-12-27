# ADR 0006 — Ledger Contínuo sem Reset, Mercado de Propostas/Trocas sem Multa Rescisória, Exports Versionados de `.opt`, `@db.Timestamptz(3)` e Soft-Delete de Usuários

- **Status:** Aceito *(complementado em `A08`/`A10`/`A14`/`A15`/`A19`/`T00` — ver nota abaixo)*
- **Data:** 2026-12-13

> **Nota de Atualização (`A08`/`A10`/`A14`/`A15`/`A19`/`T00`, Premissas #16, #18, #22, #23, #27 e #29):** (1) no ledger, `idempotencyKey` tem unicidade escopada por tenant (`@@unique([federationId, idempotencyKey])`, `FIN-LED-04`), teto de segurança `<= 1_000_000_000_000`/lançamento e `|saldo| <= Number.MAX_SAFE_INTEGER` (`FIN-LED-03`), estorno manual restrito a lançamentos unilaterais (`FIN-LED-02`), categoria `balance_cap_adjustment` na virada (`FIN-ROL-01`) e multa de W.O. em `fine` (`MAT-WO-01`); (2) no mercado, mantidos os 3 regimes (`always_open | fixed_windows | closed`) com **Janela de Emergência nativa** exclusiva de `owner`/`admin` em `/market`, `surplusPolicy` simplificado para `free_agents | admin_pool`, arquitetura de 4 abas e reserva virtual de vaga (`<= 32` e `maxIncomingPerWindow`, `AUC-BID-04`).

## Contexto

Na revisão final do **Contexto 4 (Financeiro/Ledger, Mercado/Leilão, Draft, Exportação OPT & Identidade)** entre o banco atual (`packages/database/prisma/schema.prisma`), as regras de agente (`.claude/rules/ledger-financeiro.md`, `.claude/rules/draft-engine.md`, `.agents/rules/migracoes-e-schema.md`, `.agents/rules/domain-pes6-legacy.md`) e os protótipos do frontend (`finances-types.ts`, `finance-engine.ts`, `operations-types.ts`), restavam decisões estruturais e itens `[CONFIRMAR]` em aberto antes da Fase 3:

1. **Ledger financeiro entre temporadas:** `financial_ledger_entries` ainda não previa `seasonId` nem tabela de projeção reconciliável de saldo (`club_financial_accounts`), e o protótipo `finances-types.ts` incluía `seasonRolloverMode: "reset"`, incompatível com a continuidade desejada entre temporadas.
2. **Mercado direto e multa rescisória:** `transfer_proposals` não previa itens de troca multi-jogador + dinheiro nem cadeia de contrapropostas, e o status da multa rescisória (`releaseClause`) no MVP não estava fechado.
3. **Severidades do motor de draft e múltiplos drafts:** `.claude/rules/draft-engine.md` mantinha `[CONFIRMAR severidades: error e warning]`, e era necessário definir como o banco suporta o draft inicial da T1 sem impedir eventual expansão de clubes na T2+.
4. **Versionamento de exportações `.opt`:** havia tabela apenas para importação (`option_file_snapshots`), mas nenhuma para arquivos exportados em cache.
5. **Fuso horário e exclusão de conta:** `.agents/rules/migracoes-e-schema.md` mantinha `[CONFIRMAR]` sobre `TIMESTAMP` sem fuso vs. `TIMESTAMPTZ(3)`, e `federation_members` usava `onDelete: Cascade` em `userId`, podendo destruir histórico em caso de exclusão de conta.

## Decisão

1. **Financeiro / Ledger Contínuo (Sem Reset) + Projeção Reconciliável:**
   - `financial_ledger_entries` passa a registrar **`seasonId`** (FK → `seasons`) em todo lançamento, permitindo filtrar o extrato por temporada enquanto mantém o saldo **sempre contínuo e acumulativo** entre temporadas.
   - **Não existe reset de saldo entre temporadas:** qualquer ajuste ou premiação de virada de temporada entra exclusivamente como lançamentos append-only (crédito/débito) no ledger. Nada é descartado.
   - **`club_financial_accounts`** (`federationId`, `clubId` único, `accountingBalance`, `escrowReserved`, `lastSequence`, `updatedAt`) atua como projeção transacional atualizada na mesma transação do ledger (fornecendo leitura rápida e lock pessimista para leilões) e 100% reconciliável via `SUM()` dos lançamentos (`FIN-LED-05`).

2. **Mercado: Propostas Diretas, Trocas com Dinheiro, Contrapropostas e Janela Obrigatória (Sem Multa Rescisória por enquanto):**
   - **Multa rescisória fica fora do escopo atual** (não será ativada/implementada nesta etapa).
   - **`transfer_proposals`** suporta propostas diretas entre clubes (`sale | loan | swap`), cadeia de contrapropostas (`parentProposalId` FK → `transfer_proposals`), e tabela filha **`transfer_proposal_items`** permitindo transferências simples, empréstimos, trocas diretas (N×M jogadores) e trocas combinadas com valor inteiro em dinheiro (`cashAmount`, `cashDirection`).
   - Negociações diretas entre clubes só podem ser abertas/concluídas durante **janela de transferência ativa** (`transfer_windows`).

3. **Motor de Draft — Severidades Estritas e Modelo Preparado para Expansão:**
   - Severidades confirmadas: **`error`** (bloqueia a escolha/lance) e **`warning`** (estritamente informativo quando não pode evoluir para erro/inviabilidade — qualquer condição capaz de gerar erro ou inviabilidade deve ser classificada como `error`).
   - Na UX, o draft principal da federação é o **Draft Inicial** (não há múltiplos drafts na mesma temporada); no banco, `draft_sessions` liga-se a `seasonId` com `kind` (`initial | expansion`) para suportar eventual entrada em bloco de novos clubes na Temporada 2+ sem migração destrutiva.

4. **Cache Versionado de Exportações `.opt` (`option_file_exports`):**
   - Nova tabela **`option_file_exports`** (`id`, `federationId`, `seasonId`, `versionNumber`, `label`, `platform`, `status`: `queued | processing | ready | failed`, `storageKey` em `exports/<federationId>/<seasonId>/...`, `sha256`, `changesSummaryJson`, `requestedByUserId`, `createdAt`, `completedAt`, `@@unique([seasonId, versionNumber])`).
   - Todos os técnicos baixam o arquivo pronto em cache via endpoint HTTP que devolve o nome compatível com o jogo (`KONAMI-WIN32PES6OPT` no PC ou arquivo PS2), sem reprocessar o worker a cada download.

5. **Datas em `@db.Timestamptz(3)` (UTC explícito) e Soft-Delete em `users`:**
   - Todas as colunas de data/hora do PostgreSQL são padronizadas para **`@db.Timestamptz(3)`** (conversão das tabelas da Fase 0/1 com `USING "<col>" AT TIME ZONE 'UTC'`, 100% segura sem perda de dados).
   - Exclusão de conta de usuário usa **soft-delete / anonimização** (`status = 'deleted'`, `deletedAt?`), nunca `DELETE` físico em cascata — alterando FKs de `userId` em tabelas históricas (`federation_members`, `trophies`, `match_reports`, `federation_invite_redemptions`) para `onDelete: Restrict` (ou preservação de histórico).

## Consequências

- Os itens `[CONFIRMAR]` de `.claude/rules/draft-engine.md` e `.agents/rules/migracoes-e-schema.md` ficam oficialmente resolvidos.
- Na Fase 3 (Financeiro), a opção `seasonRolloverMode: "reset"` deverá ser removida do protótipo do Wizard (`finances-types.ts`), e na Fase 6 (Mercado) a multa rescisória fica desabilitada/removida do escopo inicial.
- A migração de consolidação pré-Fase 3 inclui a conversão de todas as colunas `DateTime` existentes para `@db.Timestamptz(3)` e troca de `onDelete: Cascade` para `Restrict` em `federation_members.userId`.
