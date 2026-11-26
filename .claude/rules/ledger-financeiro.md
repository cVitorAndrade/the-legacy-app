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

- A tabela de lançamentos é **append-only**: nunca `UPDATE`, `DELETE` ou `TRUNCATE`. Erro se corrige com **estorno** (novo lançamento que referencia o original), nunca editando.
- Garanta isso no banco, não só no código. [CONFIRMAR SGBD] No PostgreSQL, por exemplo: `REVOKE UPDATE, DELETE, TRUNCATE` do papel da aplicação, ou um trigger que levanta exceção.
- Migrações **nunca** alteram lançamentos existentes. Backfill = novos lançamentos.

## Dinheiro

- Valores em **inteiros** na menor unidade da moeda do jogo. [CONFIRMAR unidade] Nunca `float` nem `number` fracionário; use `bigint` ou o value object `Money`.
- Arredondamento acontece em um único lugar (`Money`), com regra explícita e testada.

## Estrutura mínima de um lançamento

`id`, tenant (`organizationId` e/ou `leagueId`), conta, valor e direção, tipo, **causa** (referência ao leilão, draft, treino ou salário que originou), ator, `idempotencyKey` **única**, `createdAt` do servidor e metadados imutáveis.

## Operações

- Todo fato econômico grava seus lançamentos **juntos, em uma transação**. Se o ledger for de partidas dobradas [CONFIRMAR], a soma do fato é zero.
- Toda operação financeira é **idempotente**: reenviar a mesma `idempotencyKey` não duplica nada.
- Saldo é derivado dos lançamentos. Se existir saldo materializado, ele é só cache reconciliável e nunca é editado direto.
- Reserva de saldo para lances (escrow) [CONFIRMAR] também é lançamento; a liberação é outro lançamento.

## Migrações em geral

- Nunca edite uma migração já aplicada; crie outra. Mudança destrutiva exige plano de rollback descrito no PR.
- Constraints (unique, check, FK) fazem parte do modelo: invariante que o banco consegue garantir deve ser garantido nele.

## Testes

- Propriedade: saldo == soma dos lançamentos após qualquer sequência de operações.
- Idempotência: reaplicar a mesma chave não muda o resultado.
- Estorno devolve o saldo ao valor anterior.
