---
trigger: model_decision
description: "Use ao lidar com datas, horários, prazos, fusos, durações, relógio (Clock), agendamentos, ou ao exibir/converter dinheiro, percentuais e unidades."
---

# Tempo, Datas, Dinheiro e Unidades

## Tempo

- O servidor é a fonte do "agora": `Clock` injetado em domínio e aplicação; proibido `new Date()`/`Date.now()` fora do adapter de relógio (e de testes do próprio adapter).
- Armazene e trafegue **sempre em UTC** (ISO-8601 com `Z`). Converta para o fuso do usuário **só na exibição** (`Intl.DateTimeFormat('pt-BR', { timeZone })`).
- Fuso de referência de calendário (rodadas, janelas de transferência) é configuração explícita da federação (`Federation.timezone`, IANA, default `"America/Sao_Paulo"` — validado na `A07`), nunca o fuso do servidor.
- Intervalos são semiabertos `[início, fim)`. Teste `fim - 1ms`, `fim` e `fim + 1ms`.
- Prazo de negócio (turno de draft, fim de leilão, expiração de convite) é decidido no servidor. O cliente exibe `endsAt` + offset de sincronização.
- Durações são inteiros com a unidade no nome: `antiSnipingWindowSec`, `turnTimeoutMs`. Nunca `timeout: 30` sem unidade.
- Parse de data externa com validação de formato; data inválida é erro de entrada, nunca `Invalid Date` propagado.

## Dinheiro

- Inteiros na unidade da federação (`bigint` / VO `Money`); nunca `number` fracionário, `parseFloat` ou `toFixed` em cálculo.
- **Percentuais (zero float em toda a stack — `ADR 0008`):** proibido estritamente `float` para percentuais e valores monetários. Em DTOs, configurações da federação e Wizard, percentuais inteiros usam `Int` de `0` a `100` com sufixo explícito `*Percent` (`@IsInt()`, ex.: `marketTaxPercent`, `releaseRefundPercent`, `minBidIncrementPercent`). Na camada de cálculo monetário (backend e simuladores do frontend), converta `percent * 100` para basis points (`bps`, escala `0..10_000`) e execute o cálculo sempre em `BigInt` via `Money.applyBasisPoints(bps, 'half_up')` (eliminando `Math.trunc` em float). Caso alguma regra futura exija frações decimais (ex.: `2,5%`), modele explicitamente com sufixo `*Bps` (`Int 0..10_000`).
- Exibição por um único helper de formatação com símbolo/nome da moeda da federação e `tabular-nums`. Entrada pelo `<MonetaryInput />`, que entrega inteiro.
- Soma de valores sempre em `bigint`; conversão para `number` só na borda com `Number.isSafeInteger`.

## Unidades do PES 6

- Escalas distintas não se misturam: atributos `1–99`, atributos `1–8`, `injuryTolerance` `A|B|C`. Cada escala tem tipo/constante própria; nunca normalize implicitamente.
- Altura em `cm`, peso em `kg`, idade em anos inteiros; o sufixo da unidade vai no nome do campo quando não for óbvio (`heightCm`, `weightKg`).

## Testes

- `Clock` falso com instante fixo; cubra virada de dia/mês em UTC e no fuso de exibição.
- Dinheiro: zero, limite superior, arredondamento de percentuais e soma de muitos lançamentos.
