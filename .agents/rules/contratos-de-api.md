---
trigger: model_decision
description: "Use ao criar ou alterar endpoints HTTP, controllers, DTOs, filtros de erro, eventos WebSocket (apps/api/src/**/infrastructure/{http,ws}) ou clientes/tipos de API no frontend (apps/web/lib, apps/web/types)."
---

# Contratos de API (HTTP e WebSocket)

O contrato entre `apps/api` e `apps/web` é público e estável. Quebrá-lo sem aviso é bug.

## Erros

- Envelope único (já implementado no `ApplicationErrorFilter`): `{ statusCode, error, code, message, details? }`.
- `code` em `SCREAMING_SNAKE_CASE` é **contrato**: nunca renomeie nem mude o significado. Significado novo = `code` novo.
- A UI ramifica por `code`, nunca por `message` nem só por `statusCode`.
- Falhas de validação do `ValidationPipe` também devem sair com `code` próprio e campos em `details` [CONFIRMAR formato atual].
- `500` nunca expõe stack, SQL, nome de tabela ou detalhes de infraestrutura.

## Rotas e status

- Recursos de tenant são aninhados: `/federations/:federationId/<recurso>`; o `federationId` vem da rota validada pelo guard, nunca do body.
- Paths em `kebab-case` e no plural; JSON em `camelCase`; verbos HTTP semânticos; ações de domínio como sub-recurso (`POST /auctions/:auctionId/bids`, `POST /invites/:inviteId/revoke`). Mutação nunca via `GET`.
- `201` em criação (com corpo), `204` sem corpo, `404` para inexistente **ou de outro tenant**, `409` para conflito/versão, `422` para regra de negócio.

## Formatos no fio

- Datas: ISO-8601 em UTC com `Z`. Datas sem hora: `YYYY-MM-DD`.
- Dinheiro: inteiro na unidade da federação, nunca fração. Conversão `bigint → number` só na borda via helper único com guarda `Number.isSafeInteger` (falhar alto com `422 MONETARY_RANGE_OVERFLOW` em vez de perder precisão); teto seguro validado de `<= 1_000_000_000_000` por lançamento e `|saldo| <= Number.MAX_SAFE_INTEGER` antes de gravar (`FIN-LED-03`, `A15` Decisão #2b).
- IDs: UUID string. Nunca exponha contadores internos (`sequence`) como identificador.
- Enums: strings literais, nunca índice numérico.
- `null` significa "conhecido e vazio"; campo omitido significa "não se aplica". Seja consistente por endpoint.

## Respostas são projeções explícitas

- Controllers e gateways devolvem um DTO de resposta tipado, nunca a entidade, suas `props` ou o model Prisma. Campos sensíveis (`password`, `tokenHash`, segredos) jamais.
- Os tipos consumidos pelo web vêm da fonte única de contratos (ver `fonte-unica-de-regras.md`); até ela existir, o tipo em `apps/web/lib/*.api.ts` espelha a resposta e é atualizado no mesmo PR.

## Listas

- Coleções que crescem (ledger, lances, auditoria, partidas, jogadores) são paginadas com `limit` máximo imposto pelo servidor; prefira cursor em dados append-only.
- Ordenação sempre determinística, com desempate por `id`. Filtros e ordenação por allowlist.

## Escrita segura

- Comandos com efeito econômico ou repetíveis por reconexão/duplo clique aceitam `Idempotency-Key` (HTTP) ou `idempotencyKey` (WS), persistida com unicidade. Repetição com mesmo payload devolve o resultado original.
- Recursos com `version`: o cliente envia a versão lida; divergência → `409` com `code` específico.

## Evolução

- Em contrato existente, só mudanças **aditivas**. Remover/renomear campo, mudar tipo ou semântica é breaking: exige deprecação, atualização do web no mesmo PR e destaque na descrição do PR.
- Eventos WebSocket seguem as mesmas regras e carregam `sequence` monotônico (ver regra do leilão).

## Testes

- Controller/gateway: status, envelope de erro e projeção (sem campos sensíveis).
- Todo `code` novo tem teste no caso de uso que o lança; o web trata explicitamente os `code` esperados do fluxo.
