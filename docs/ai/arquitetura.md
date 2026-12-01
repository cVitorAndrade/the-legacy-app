# THE LEGACY — arquitetura

Leia este arquivo ao criar módulos, mexer em fronteiras entre contextos ou decidir onde algo deve morar. Estrutura de pastas e tecnologias marcadas `[CONFIRMAR]` devem ser ajustadas ao repositório real.

## Camadas e regra de dependência

```
interfaces ──▶ application ──▶ domain
infrastructure ──▶ implementa as portas definidas em application/domain
```

- `domain`: entidades, agregados, value objects, eventos e portas de repositório. Não conhece framework, ORM nem HTTP.
- `application`: casos de uso (um por intenção). Orquestra agregados e portas; controla a transação.
- `infrastructure`: repositórios, filas, relógio, adaptadores externos e o parser OPT.
- `interfaces`: controllers HTTP, gateways WebSocket e presenters. Finos: validam, delegam, traduzem erros.

## Estrutura sugerida [CONFIRMAR — ajuste ao repositório]

```
apps/
  api/src/
    modules/<contexto>/
      domain/
      application/
      infrastructure/
      interfaces/
      <contexto>.module.ts
    shared-kernel/        # Clock, Random, Result, DomainError, Money, ids
  web/src/
    features/<feature>/   # components, hooks, api, types, index.ts
    components/ui/        # primitivos do design system
    lib/                  # utilidades (cn, formatadores, clients)
docs/
  ai/                     # estes documentos
  adr/                    # decisões arquiteturais
```

## Comunicação entre contextos

- Um contexto **não importa** `domain` de outro. Leitura cruzada passa por uma porta (interface) implementada por um adaptador, ou por um read model.
- Efeitos entre contextos usam **eventos de domínio** com contratos tipados. Publicação via **outbox**: o evento é gravado na mesma transação da mudança e despachado depois. [CONFIRMAR monolito modular ou serviços separados]
- Consumidores de eventos são **idempotentes**.

## Consistência e transações

- Uma transação por agregado. Fluxos que atravessam agregados ou contextos usam saga/process manager com idempotência.
- Exemplo canônico, a **liquidação do leilão**: fechar leilão → transferir jogador (`squad`) → lançar débito e crédito (`finance`) → publicar eventos. Se tudo couber numa transação local, use uma; senão, saga com compensação por estorno. [CONFIRMAR]
- Concorrência: escolha explícita por caso (lock pessimista, versão otimista, fila por agregado) e documentada em ADR.

## Tempo real

- Gateway fino: autentica no handshake, autoriza por liga e delega a um caso de uso.
- Eventos com `sequence` monotônico por leilão; reconexão por snapshot + eventos desde `lastSequence`.
- Broadcast só depois do commit. Nada crítico vive só na memória do processo.

## Observabilidade

- Logs estruturados com `organizationId`, `leagueId`, `auctionId` e `correlationId`.
- Métricas mínimas: lances por segundo, latência de liquidação, falhas de parsing de OPT.

## Estratégia de testes

| Camada | Tipo | Observações |
| --- | --- | --- |
| Domínio e regras do draft | Unitário puro, tabular | Sem Nest, sem banco |
| Casos de uso | Unitário com fakes das portas | `Clock` falso |
| Infraestrutura | Integração com banco real [CONFIRMAR] | Migrações aplicadas do zero |
| Ledger | Propriedades e idempotência | Saldo == soma dos lançamentos |
| Leilão | Concorrência e tempo simulado | Lances simultâneos, reconexão |
| Parser OPT | Golden files + round-trip | Fixtures sintéticas pequenas |
| Frontend | Hooks e componentes críticos; E2E dos fluxos de leilão e draft [CONFIRMAR] | |

## ADRs

Decisão que afeta fronteiras, consistência, concorrência ou formato de dados vira ADR curto em `docs/adr/NNNN-titulo.md`: contexto, decisão, alternativas, consequências.
