---
trigger: model_decision
description: "Use ao projetar, implementar ou alterar leilões em tempo real (auction), validação de lances, locks de concorrência, anti-sniping, fechamento/liquidação via BullMQ ou gateways Socket.IO."
paths:
  # ajuste os globs à estrutura real do repositório
  - "**/auction/**"
  - "**/leilao/**"
  - "**/realtime/**"
  - "**/*gateway*.ts"
---

# Leilão em tempo real (Socket.IO + Redis/BullMQ)

## Autoridade do servidor

- O **servidor** decide relógio, validade do lance, vencedor e liquidação. O cliente só exibe: countdown derivado do `endsAt` do servidor mais o offset de sincronização.
- Lance é um **comando idempotente** (`bidId` ou `idempotencyKey` gerado no cliente) com unicidade **escopada por tenant (`@@unique([federationId, idempotencyKey])`)**: reenvio por reconexão não duplica e não permite colisão/DoS cross-tenant (`AUC-BID-05`).

## Validação do lance (no caso de uso, não no gateway)

- Leilão inglês ascendente aberto no instante do servidor (`Clock`); valor ≥ `minNextBid` (`startingPrice` com `0` lances; `currentBid + effectiveIncrement` com `>= 1` lance; em modo percentual, sem pisos hardcoded `100k`/`50k`: `effectiveIncrement = Math.max(1, Math.ceil(valorBase * pct / 100))` — `AUC-BID-02`); saldo disponível suficiente (`availableBalance`, já descontando `escrowReserved` quando `reserveBalanceOnBid` ativo); **reserva virtual de vaga** (`elencoAtual + leiloesQueLidero + propostasAceitasEmEscrow <= 32` e mesma soma contra `maxIncomingPerWindow`, com liberação imediata ao ser superado/rejeitado/cancelado — `AUC-BID-04`), teto salarial (`FIN-CAP-01`) e elegibilidade pela política da federação.
- Rejeição devolve `ApplicationError` / `DomainError` com `code` estável; a UI traduz.

## Concorrência

- Serialize os lances **por leilão** usando lock pessimista (`SELECT ... FOR UPDATE` na linha do lote dentro da transação PostgreSQL). Nunca podem existir dois lances vencedores.
- Qualquer mudança no caminho de lance ou de fechamento exige teste de concorrência.

## Fechamento e liquidação

- O fechamento roda **uma única vez** e é idempotente, agendado por **BullMQ** (sobre Redis com AOF + `noeviction`) e reagendado em caso de anti-sniping.
- Liquidação atômica em **transação única no PostgreSQL** (`TransactionManagerService.execute`): fechar lote (`auction`) + validar **reserva oculta (`reservePrice`)** (se não atingida, encerra sem venda, devolve 100% do escrow e informa `"Reserva não atingida"` sem revelar valor — `AUC-LIQ-02`) + transferir jogador (`squad`, firmando novo salário pelo OVR atual conforme `FIN-SAL-01`) + **cancelar sessão de treino ativa (`TRN-TRF-01`)** + lançamentos de débito/crédito/liberação de escrow (`finance`) + registro de evento. Falha parcial faz rollback completo.
- **Anti-sniping** (janela e extensão configuráveis por federação), nunca hardcoded.

## Tempo real (Socket.IO)

- Gateway fino em `infrastructure/ws/`: autentica JWT no handshake, autoriza por `federationId` + papel, aplica rate limit por usuário (Redis) e delega ao caso de uso.
- **Broadcast só depois do commit.** Cada evento carrega `sequence` monotônico por leilão.
- Reconexão: o cliente envia `lastSequence`; o servidor responde com snapshot + eventos faltantes.
- O estado do leilão é reconstruível a partir do PostgreSQL; nada crítico vive apenas na memória do processo.

## Testes

- Relógio falso para prazo, anti-sniping e fechamento.
- Lances simultâneos, lance após o encerramento, empate e reconexão.
