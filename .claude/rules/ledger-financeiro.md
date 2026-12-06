---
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

- Valores em **inteiros** na unidade configurada pela federação (moeda configurável por federação no Wizard). Nunca `float` nem `number` fracionário; use `bigint` e o value object `Money`.
- Arredondamento acontece em um único lugar (`Money`), com regra explícita e testada.

## Estrutura mínima de um lançamento

`id`, tenant (`federationId`), `clubId`, `sequence` monotônico por clube, `amount` (positivo) e `direction` (`credit | debit`), `escrowDelta`, `category`, **causa** (`causeRef` referenciando leilão, draft, partida, treino ou salário), ator, `idempotencyKey` **única**, `reversedEntryId?`, `createdAt` do servidor e `metadata` imutáveis.

## Operações

- Todo fato econômico grava seus lançamentos **juntos, em uma transação** (`TransactionManagerService.execute`).
- Toda operação financeira é **idempotente**: reenviar a mesma `idempotencyKey` não duplica nada.
- Saldo (`accountingBalance`, `escrowReserved`, `availableBalance`) é derivado dos lançamentos. Se existir projeção/cache materializado, ele é reconciliável e nunca é editado direto.
- Reserva de saldo para lances (`escrow`, configurável por federação via `reserveBalanceOnBid`) também é lançamento (`escrowDelta`); a liberação ao ser superado/encerrado é outro lançamento.

## Migrações em geral

- Nunca edite uma migração já aplicada; crie outra. Mudança destrutiva exige plano de rollback descrito no PR.
- Constraints (unique, check, FK) fazem parte do modelo: invariante que o banco consegue garantir deve ser garantido nele.

## Testes

- Propriedade: saldo == soma dos lançamentos após qualquer sequência de operações.
- Idempotência: reaplicar a mesma chave não muda o resultado.
- Estorno devolve o saldo ao valor anterior.
