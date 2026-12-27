---
trigger: model_decision
description: "Use ao projetar, implementar ou alterar o módulo finance, ledger financeiro append-only, estornos, escrow de lances, cálculos monetários (Money/bigint) ou migrações/triggers de imutabilidade financeira."
paths:
  # ajuste os globs à estrutura real do repositório
  - "**/finance/**"
  - "**/financeiro/**"
  - "**/ledger/**"
  - "**/migrations/**"
  - "**/*.sql"
  - "**/schema.prisma"
---

# Finanças — ledger imutável e migrações

## Imutabilidade

- A tabela de lançamentos (`financial_ledger_entries`) é **append-only**: nunca `UPDATE`, `DELETE` ou `TRUNCATE`. Erro se corrige com **estorno** (novo lançamento com `reversedEntryId` referenciando o original), nunca editando.
- Garanta isso no **PostgreSQL**, não só no código: trigger `BEFORE UPDATE OR DELETE OR TRUNCATE` que levanta exceção (e/ou `REVOKE UPDATE, DELETE, TRUNCATE`).
- Migrações **nunca** alteram lançamentos existentes. Backfill = novos lançamentos.

## Dinheiro

- Valores em **inteiros** na unidade configurada pela federação (moeda configurável por federação no Wizard). Nunca `float` nem `number` fracionário; use `bigint` e o value object `Money`, mantendo inteiros no contrato HTTP/JSON com teto seguro `<= 1_000_000_000_000` por lançamento e `|saldo| <= Number.MAX_SAFE_INTEGER` antes de gravar (`FIN-LED-03`).
- Arredondamento acontece em um único lugar (`Money`), com regra explícita e testada (`half_up`).

## Estrutura mínima de um lançamento

`id`, tenant (`federationId`), `clubId`, `seasonId` (para filtro de extrato por temporada sem perder continuidade entre temporadas), `sequence` monotônico por clube, `amount` (positivo) e `direction` (`credit | debit`), `escrowDelta`, `category` (incluindo `balance_cap_adjustment`; multa de W.O. `woFineAmount` registrada em `fine`), **causa** (`causeRef` referenciando leilão, draft, partida, treino, salário ou virada de temporada), ator, `idempotencyKey` **única escopada por tenant (`@@unique([federationId, idempotencyKey])`)**, `reversedEntryId?`, `createdAt` do servidor (`TIMESTAMPTZ`) e `metadata` imutáveis.

## Operações

- Todo fato econômico grava seus lançamentos **juntos, em uma transação** (`TransactionManagerService.execute`).
- Toda operação financeira é **idempotente** por `(federationId, idempotencyKey)`: reenviar a mesma chave não duplica nada e chave divergente retorna `409 IDEMPOTENCY_KEY_CONFLICT`.
- Saldo (`accountingBalance`, `escrowReserved`, `availableBalance`) é derivado dos lançamentos e mantido em projeção transacional reconciliável (`club_financial_accounts`, atualizada na mesma transação do ledger e nunca editada diretamente).
- **Estorno manual restrito (`FIN-LED-02`):** em `/finances`, estorno manual é permitido apenas para lançamentos unilaterais (`admin_adjustment`, `fine`, `match_bonus`, `match_penalty`, `season_prize`, `cup_prize`, `fixed_revenue`, `division_movement_adjustment`, `season_rollover_injection`, `balance_cap_adjustment`), bloqueado para categorias acopladas (`opening_balance`, `reversal`, `escrow_*`, `auction_win`, `transfer_*`, `market_tax`, `release_refund`, `salary_payroll`), clubes congelados (`FED-MEM-07`) e temporadas encerradas (`finished`).
- **Débitos compulsórios vs gastos voluntários (`FIN-CAP-01`):** obrigações/penalidades automáticas e débitos manuais `admin_adjustment` são compulsórios (incidem mesmo sob `negativeBalanceMode: 'block'`); `negativeBalanceRoundFineAmount` incide exclusivamente quando `accountingBalance < 0` (nunca por escrow).
- **Continuidade entre temporadas (sem reset — `FIN-ROL-01` / ADR 0006):** saldos acumulam de temporada para temporada; entradas ou saídas da virada entram exclusivamente como lançamentos append-only na ordem `prêmios finais → acesso/rebaixamento → seasonInjection → corte de balanceCap` (`balance_cap_adjustment`).
- **Reserva de saldo (`escrow`, `FIN-ESC-01`):** configurável via `reserveBalanceOnBid` nos leilões do mercado da temporada, porém **sempre obrigatória** no Leilão de Abertura (`opening_auction`, saldo mínimo `>= 0`) e em propostas diretas aceitas aguardando aprovação administrativa (`admin_after_accept`). A reserva é um lançamento (`escrowDelta = +amount`) e a liberação ao ser superado/encerrado é outro lançamento (`escrowDelta = -amount`).

## Migrações em geral

- Nunca edite uma migração já aplicada; crie outra. Mudança destrutiva exige plano de rollback descrito no PR.
- Constraints (unique, check, FK) fazem parte do modelo: invariante que o banco consegue garantir deve ser garantido nele.

## Testes

- Propriedade: saldo == soma dos lançamentos após qualquer sequência de operações.
- Idempotência: reaplicar a mesma chave não muda o resultado.
- Estorno devolve o saldo ao valor anterior.
