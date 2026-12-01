---
paths:
  # ajuste os globs à estrutura real do repositório
  - "**/auction/**"
  - "**/leilao/**"
  - "**/realtime/**"
  - "**/*gateway*.ts"
---

# Leilão em tempo real

## Autoridade do servidor

- O **servidor** decide relógio, validade do lance, vencedor e liquidação. O cliente só exibe: countdown derivado do `endsAt` do servidor mais o offset de sincronização.
- Lance é um **comando idempotente** (`bidId` ou `idempotencyKey` gerado no cliente): reenvio por reconexão não duplica.

## Validação do lance (no caso de uso, não no gateway)

- Leilão aberto no instante do servidor; valor ≥ lance atual + incremento mínimo; saldo disponível suficiente (descontadas as reservas); elegibilidade, como vaga no elenco e regras da liga. [CONFIRMAR]
- Rejeição devolve erro de domínio com `code` estável; a UI traduz.

## Concorrência

- Serialize os lances **por leilão** (lock pessimista, versão otimista ou fila por leilão). [CONFIRMAR estratégia] Nunca podem existir dois lances vencedores.
- Qualquer mudança no caminho de lance ou de fechamento exige teste de concorrência.

## Fechamento e liquidação

- O fechamento roda **uma única vez** e é idempotente (timer ou job com trava).
- Liquidação atômica: transferência do jogador (`squad`) + lançamentos no ledger (`finance`) + evento. Falha parcial não pode deixar estado intermediário. [CONFIRMAR: transação única ou saga com estorno]
- Anti-sniping (extensão do prazo por lance tardio) [CONFIRMAR]: regra configurável, nunca hardcoded.

## Tempo real

- Gateway fino: autentica no handshake, autoriza por liga, aplica rate limit por usuário e delega ao caso de uso.
- **Broadcast só depois do commit.** Cada evento carrega `sequence` monotônico por leilão.
- Reconexão: o cliente envia `lastSequence`; o servidor responde com snapshot + eventos faltantes.
- O estado do leilão é reconstruível a partir do banco; nada crítico vive apenas na memória do processo.

## Testes

- Relógio falso para prazo, anti-sniping e fechamento.
- Lances simultâneos, lance após o encerramento, empate e reconexão.
