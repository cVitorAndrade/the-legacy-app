---
trigger: model_decision
description: "Use ao implementar qualquer escrita no banco, transação, lock pessimista, versão otimista, atualização de contadores/saldos, idempotência, outbox pós-commit, filas BullMQ ou broadcasts WebSocket em apps/api."
---

# Consistência, Concorrência e Idempotência

Regras gerais para **qualquer** escrita. Leilão, ledger e draft têm regras próprias mais rígidas em `.claude/rules/`.

## Classifique toda escrita antes de implementar

| Pergunta                                                                                            | Se sim                                                                  |
| --------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Toca mais de uma linha/tabela que precisam ficar coerentes?                                         | `TransactionManagerService.execute(...)`                                |
| Dois usuários disputam o mesmo recurso ao mesmo tempo (lance, vaga de clube, pick, uso de convite)? | Lock pessimista (`SELECT ... FOR UPDATE`) ou update condicional atômico |
| O recurso é editado por pessoas em telas abertas (táticas, configuração, convite)?                  | Versão otimista (`version`)                                             |
| Pode chegar duplicado (retry, reconexão, duplo clique, job reprocessado)?                           | Idempotência com chave única                                            |

## Padrões obrigatórios

- **Proibido read-modify-write sem proteção** em contadores e saldos (`usedCount`, vagas, estoque): use update condicional atômico (`updateMany({ where: { id, usedCount: { lt: maxUses } }, data: { usedCount: { increment: 1 } } })`) e trate `count === 0` como conflito tipado.
- **Versão otimista:** `updateMany({ where: { id, federationId, version } , data: { ..., version: { increment: 1 } } })`; `count === 0` → erro `CONFLICT` com `code` específico.
- **Idempotência:** a chave é persistida com `@unique` no banco (não só checada em memória). Reenvio devolve o resultado original sem novo efeito; mesma chave com payload diferente → erro.
- **Efeitos colaterais fora da transação:** broadcast WebSocket, e-mail, notificação, enfileiramento e chamadas externas só **depois do commit**, via outbox (evento gravado na mesma transação) quando precisam de garantia.
- **Consumidores e jobs idempotentes:** deduplicação por `eventId`/`jobId` determinístico (ex.: `auction-close:<auctionId>`); entrega é pelo menos uma vez.
- **Retry** apenas em operação idempotente, com backoff exponencial e jitter e limite de tentativas. Erro de regra de negócio nunca é retentado.
- **Ordem determinística de locks:** ao travar vários recursos, sempre na mesma ordem (ex.: por `id` crescente) para evitar deadlock.
- Nenhum estado crítico vive só na memória do processo; tudo é reconstruível do PostgreSQL. Timers de negócio via BullMQ, nunca `setTimeout`.

## Testes

- Caminho com disputa → teste simulando a corrida (update condicional devolvendo `count: 0`, versão divergente, duas execuções da mesma chave).
- Falha no meio da transação → nenhum efeito parcial e nenhum evento/broadcast emitido.
- Reprocessar o mesmo evento/job → estado final idêntico.
