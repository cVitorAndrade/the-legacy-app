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
- Lance é um **comando idempotente** (`bidId` ou `idempotencyKey` gerado no cliente): reenvio por reconexão não duplica.

## Validação do lance (no caso de uso, não no gateway)

- Leilão inglês ascendente aberto no instante do servidor (`Clock`); valor ≥ lance atual + incremento mínimo (fixo ou percentual, configurável por federação); saldo disponível suficiente (`availableBalance`, já descontando `escrowReserved` quando `reserveBalanceOnBid` ativo); vaga no elenco (máx. 32 do PES 6), teto salarial e elegibilidade pela política da federação.
- Rejeição devolve `ApplicationError` / `DomainError` com `code` estável; a UI traduz.

## Concorrência

- Serialize os lances **por leilão** usando lock pessimista (`SELECT ... FOR UPDATE` na linha do lote dentro da transação PostgreSQL). Nunca podem existir dois lances vencedores.
- Qualquer mudança no caminho de lance ou de fechamento exige teste de concorrência.

## Fechamento e liquidação

- O fechamento roda **uma única vez** e é idempotente, agendado por **BullMQ** (sobre Redis) e reagendado em caso de anti-sniping.
- Liquidação atômica em **transação única no PostgreSQL** (`TransactionManagerService.execute`): fechar lote (`auction`) + transferir jogador (`squad`) + lançamentos de débito/crédito/liberação de escrow (`finance`) + registro de evento. Falha parcial faz rollback completo.
- **Anti-sniping** (janela e extensão configuráveis por federação), nunca hardcoded.

## Tempo real (Socket.IO)

- Gateway fino em `infrastructure/ws/`: autentica JWT no handshake, autoriza por `federationId` + papel, aplica rate limit por usuário (Redis) e delega ao caso de uso.
- **Broadcast só depois do commit.** Cada evento carrega `sequence` monotônico por leilão.
- Reconexão: o cliente envia `lastSequence`; o servidor responde com snapshot + eventos faltantes.
- O estado do leilão é reconstruível a partir do PostgreSQL; nada crítico vive apenas na memória do processo.

## Testes

- Relógio falso para prazo, anti-sniping e fechamento.
- Lances simultâneos, lance após o encerramento, empate e reconexão.
