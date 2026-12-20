# THE LEGACY — arquitetura

Leia este arquivo ao criar módulos, mexer em fronteiras entre contextos ou decidir onde algo deve morar.

## Camadas e regra de dependência (padrão oficial do repositório)

```
infrastructure/{http,ws,queues} ──▶ application ──▶ domain
infrastructure/database/prisma  ──▶ implementa as portas definidas em domain/application
```

- `domain`: entidades, agregados, value objects, enums, eventos e portas de repositório (`abstract class`). Não conhece framework, ORM nem HTTP.
- `application`: casos de uso (uma pasta por intenção) e erros tipados (`ApplicationError` / `DomainError` com `code` estável). Orquestra agregados e portas; controla a transação via `TransactionManagerService`.
- `infrastructure`: implementa todas as bordas e adaptadores — `database/prisma/` (mappers + repositórios), `http/` (controllers finos + DTOs `class-validator`), `ws/` (gateways Socket.IO), `queues/` (workers BullMQ) e `binary/` (parser/exporter `.opt` puro).

## Estrutura real do monorepo

```
apps/
  api/src/
    modules/<contexto>/
      domain/
        entities/
        enums/
        repositories/
      application/
        errors/
        use-cases/<acao>/
      infrastructure/
        database/prisma/{mappers,repositories}/
        http/{controllers,dtos}/
        ws/               # quando houver tempo real (draft, auction)
        queues/           # quando houver jobs/workers (draft, auction, option-file)
        binary/           # adaptador binário puro (option-file)
      <contexto>.module.ts
    shared/               # domain (ApplicationError/DomainError, Clock, Random, Money), application (protocols), infrastructure (database, env, cryptography, http/guards, filters)
  web/
    app/                  # Next.js 16 App Router (Server Components por padrão + _components/ colocalizados)
    components/           # componentes compartilhados do app
    hooks/                # hooks globais
    lib/                  # api client, utilidades
    providers/            # AuthProvider, ActiveFederationProvider
    store/                # Zustand stores
packages/
  database/               # Prisma 7 + PostgreSQL (@repo/database)
  draft-core/             # motor puro compartilhado de regras e viabilidade do Draft (@repo/draft-core)
  ui/                     # design system compartilhado (@repo/ui)
docs/
  ai/                     # documentação de domínio, arquitetura e formato OPT
  adr/                    # decisões arquiteturais (ADRs)
```

## Comunicação entre contextos

- **Monólito modular** em `apps/api` (com workers assíncronos BullMQ rodando sobre Redis a partir da Fase 4).
- Um contexto **não importa** entidades de `domain` de outro. Leitura cruzada passa por uma porta (`abstract class`) ou Use Case exportado pelo módulo dono.
- Efeitos assíncronos entre contextos usam **eventos de domínio** com contratos tipados e publicação pós-commit (outbox em PostgreSQL quando necessário).
- Consumidores de eventos são **idempotentes**.

## Consistência e transações

- Transações locais no PostgreSQL coordenadas por `TransactionManagerService.execute(...)` (via `nestjs-cls`).
- Exemplo canônico, a **liquidação do leilão**: fechar leilão → transferir jogador (`squad`) → lançar débito/crédito/liberação de escrow (`finance`) → gravar outbox/eventos, tudo na mesma transação local do PostgreSQL.
- Concorrência: lock pessimista (`SELECT ... FOR UPDATE`) em lances de leilão/draft e controle de versão otimista (`version`) em convites, onboarding e edições táticas.

## Tempo real e Filas (a partir da Fase 4)

- **Stack confirmada:** **Socket.IO** (`@nestjs/websockets` + `@nestjs/platform-socket.io`) + **Redis** + **BullMQ**. *(Fases 0 a 3 rodam apenas sobre PostgreSQL para reduzir peso de infra inicial.)*
- Gateway fino em `infrastructure/ws/`: autentica JWT no handshake, autoriza por `federationId` + papel, aplica rate limit e delega ao caso de uso.
- Eventos com `sequence` monotônico por sala de draft/leilão; reconexão por snapshot + eventos desde `lastSequence`.
- Broadcast só depois do commit. Timers persistentes (timeout de turno de draft, encerramento/anti-sniping de leilão) rodam via **BullMQ**, nunca `setTimeout` solto em memória.
- Processamento pesado de `.opt` (PC e PS2, 100% TypeScript puro) roda via worker **BullMQ** (detalhes em `docs/ai/opt-formato.md`).

## Observabilidade

- Logs estruturados com `federationId`, `seasonId`, `auctionId`/`draftId` e `correlationId`.
- Métricas mínimas: lances por segundo, latência de liquidação, falhas de parsing/checksum de OPT.

## Estratégia de testes

> **Política completa e obrigatória:** leia `docs/ai/politica-de-testes.md`. Nenhum módulo, entidade, caso de uso, mapper, repositório, DTO, controller, guard, adapter ou bug fix pode ser entregue sem testes automatizados cobrindo caminho feliz, erros tipados e casos de borda.

| Camada | Tipo | Observações |
| --- | --- | --- |
| Domínio e regras do draft | Unitário puro, tabular | Sem Nest, sem banco |
| Casos de uso | Unitário com fakes das portas | `Clock` e `Random` falsos |
| Infraestrutura | Integração com PostgreSQL real | Migrações Prisma aplicadas do zero |
| Ledger | Propriedades e idempotência | Saldo == soma dos lançamentos |
| Leilão | Concorrência e tempo simulado | Lances simultâneos, anti-sniping, reconexão |
| Parser/Exporter OPT | Golden files + round-trip (PC & PS2) | Fixtures sintéticas pequenas + validação de checksum e bits vizinhos |
| Frontend | Hooks, engines puros e E2E dos fluxos críticos | |

## ADRs

Decisão que afeta fronteiras, consistência, concorrência ou formato de dados vira ADR curto em `docs/adr/NNNN-titulo.md`: contexto, decisão, alternativas, consequências.
