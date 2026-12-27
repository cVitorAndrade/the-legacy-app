---
trigger: model_decision
description: "Use ao tratar erros, exceções, filtros globais, logging estruturado, correlationId, workers BullMQ ou auditoria (audit_log) no backend (apps/api)."
---

# Observabilidade e Tratamento de Erros (backend)

## Logs

- Logs estruturados via **`nestjs-pino`** (logger oficial da API): saída estruturada em **JSON** em produção e **pretty-print** em desenvolvimento local. Proibido `console.*`.
- Injeção automática de `requestId` (`correlationId`) em toda requisição HTTP e job, propagado via `nestjs-cls` nos logs de domínio/erro, no header de resposta, em jobs BullMQ (no `data` do job), em eventos de outbox e em payloads WebSocket.
- Configurar `redact` nativo no `nestjs-pino` bloqueando vazamento de `req.headers.authorization`, `req.headers.cookie`, `password`, `passwordHash`, tokens e segredos (ver `seguranca-de-aplicacao.md`).
- Todo log de negócio carrega contexto: `requestId`/`correlationId`, `federationId`, `userId` e o ID do agregado (`seasonId`, `auctionId`, `draftId`, `jobId`).
- Níveis:
  - `error`: falha inesperada que exige ação (bug, infraestrutura fora).
  - `warn`: situação anômala tratada (retry, conflito de concorrência acima do normal, checksum de OPT inválido).
  - `info`: fatos de negócio relevantes (leilão liquidado, OPT importado, draft concluído).
  - `debug`: diagnóstico; desligado em produção.
- Erro de domínio esperado (`ApplicationError`/`DomainError`) **não** é `error`: é resposta normal ao usuário (no máximo `info`/`warn`).
- Dados sensíveis nunca entram em log (ver `seguranca-de-aplicacao.md`).

## Erros

- Proibido `catch` vazio ou `catch` que só loga e segue como se nada tivesse acontecido. Ou trata (com intenção explícita), ou traduz para erro tipado, ou propaga.
- Um erro inesperado é logado **uma vez**, na borda (filter global/worker), com stack e contexto. Não logue e relance em cada camada.
- Ao traduzir erro de infraestrutura, preserve a causa (`cause`) para o log, sem expô-la ao cliente.
- `throw` só de `Error` ou subclasse; nunca string ou objeto literal.
- Workers BullMQ: falha de regra de negócio = job concluído com resultado de falha (sem retry); falha transitória = retry com backoff.

## Log técnico × auditoria

- `audit_log` é **dado de negócio** (quem, o quê, `before`/`after`, quando), gravado na mesma transação da ação. Log técnico é diagnóstico e pode ser descartado. Um não substitui o outro.

## Escopo de observabilidade (MVP → escala)

- **Escopo oficial do MVP:** manter apenas a fundação enxuta — logs estruturados em JSON via `nestjs-pino` (com `requestId` e `redact`) + healthcheck básico (`GET /health`) verificando PostgreSQL e Redis (`A01-23`), **sem** provisionar stack pesada de métricas/tracing (Prometheus, Grafana, Loki, OpenTelemetry) nesta etapa.
- **Evolução futura (produção com usuários reais):** base estruturada pronta para acoplar Sentry, Loki ou OpenTelemetry, medindo latência e taxa de erro por rota, lances/s e latência de liquidação, duração/falhas de parsing/exportação de OPT e profundidade/falhas das filas.

## Testes

- Caminho de erro inesperado: o filter devolve resposta genérica sem stack e com `correlationId`.
- Propagação do `correlationId` da requisição para o job enfileirado.
