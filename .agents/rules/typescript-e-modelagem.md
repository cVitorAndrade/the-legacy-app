---
trigger: model_decision
description: "Use ao modelar tipos, entidades, máquinas de estado (status/transições), unions discriminadas, parsers de borda ou funções puras em TypeScript em apps/ ou packages/."
---

# TypeScript e Modelagem de Domínio

## Estados ilegais irrepresentáveis

- Prefira **unions discriminadas** a objetos com campos opcionais combináveis. Ex.: `{ status: 'finished'; winnerClubId: string; finalPrice: bigint } | { status: 'active'; endsAt: Date }` em vez de tudo opcional.
- `switch` sobre union/enum termina com verificação exaustiva (`const _exhaustive: never = value`) para que um caso novo quebre a compilação.
- IDs de agregados distintos não são intercambiáveis: use VO ou tipo marcado (`FederationId`, `ClubId`) nas assinaturas de domínio quando houver risco de troca [CONFIRMAR adoção gradual].

## Máquinas de estado explícitas

- Todo `status` com ciclo de vida (temporada, competição, fase, leilão, draft, convite, partida, sessão de treino) tem a **tabela de transições como dado** no domínio (`ALLOWED_TRANSITIONS: Record<Status, readonly Status[]>`) e um método que a valida.
- Transição inválida → `DomainError` tipado. Estado terminal não sai.
- Testes tabulares cobrem **todas** as combinações `de → para` (válidas e inválidas).

## Parse na borda, confie no tipo dentro

- Dado externo (HTTP, WS, fila, JSON do banco, arquivo, `localStorage`) entra como `unknown` e é validado (DTO, Zod ou parser dedicado) antes de virar tipo de domínio. Colunas `Json` do Prisma passam por schema no mapper.
- Dentro do domínio não há revalidação defensiva redundante nem `?.` para algo que o tipo garante.

## Proibições

- `any` (use `unknown` + narrowing), `as` para "convencer" o compilador (exceto `as const` e na borda já validada), non-null assertion `!` fora de DTOs com definite assignment.
- `@ts-ignore`; `@ts-expect-error` e `eslint-disable` só pontuais, com motivo na mesma linha.
- Mutação de parâmetros e de estado compartilhado; prefira `readonly`, `ReadonlyArray` e retornos novos em funções puras.
- Booleanos posicionais em assinaturas (`create(x, true, false)`): use objeto com nomes.
- Números mágicos: constante nomeada (ver `fonte-unica-de-regras.md`).

## Recomendado

- `satisfies` para tabelas de configuração tipadas sem perder inferência.
- Funções puras para regra de negócio (draft, OVR, compilação de competições, cálculo de saldo): entrada → saída, sem I/O, sem relógio, sem aleatoriedade implícita.
- Retorno explícito em funções exportadas.
