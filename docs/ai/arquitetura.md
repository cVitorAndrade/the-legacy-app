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
  contracts/              # fonte única TS pura de contratos, enums, mapas PES 6, regras puras e schemas Zod (@repo/contracts — ADR 0008)
  database/               # Prisma 7 + PostgreSQL (@repo/database)
  draft-core/             # motor puro compartilhado de Draft, Solver 2D (Posição × OVR) e simulação determinística (@repo/draft-core)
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

- **Stack confirmada:** **Socket.IO** (`@nestjs/websockets` + `@nestjs/platform-socket.io`) + **Redis** + **BullMQ**. _(Fases 0 a 3 rodam apenas sobre PostgreSQL para reduzir peso de infra inicial.)_
- Gateway fino em `infrastructure/ws/`: autentica JWT no handshake, autoriza por `federationId` + papel, aplica rate limit e delega ao caso de uso.
- Eventos com `sequence` monotônico por sala de draft/leilão; reconexão por snapshot + eventos desde `lastSequence`.
- Broadcast só depois do commit. Timers persistentes (timeout de turno de draft, encerramento/anti-sniping de leilão) rodam via **BullMQ**, nunca `setTimeout` solto em memória.
- Processamento pesado de `.opt` (PC e PS2, 100% TypeScript puro): upload/parse (`POST /option-file/parse`) executa fora do event loop HTTP via **`worker_threads`** com limite de concorrência e rate limit (`A03`), enquanto a **exportação `.opt` assíncrona** (`option_file_exports`, Fase 7) roda via worker **BullMQ** (detalhes em `docs/ai/opt-formato.md`).

## Observabilidade

- **Logger oficial da API (`nestjs-pino`):** saída estruturada em JSON em produção e pretty-print em desenvolvimento local, com injeção automática de `requestId` (`correlationId`) propagado em logs HTTP/domínio/erro, header de resposta, jobs BullMQ, outbox e WS, além de `redact` nativo para `req.headers.authorization`, `req.headers.cookie`, `password`, `passwordHash`, tokens e segredos.
- **Escopo do MVP:** fundação enxuta composta por logs JSON estruturados (`nestjs-pino`) + healthcheck básico (`GET /health` verificando PostgreSQL e Redis), sem provisionar stack pesada de métricas/tracing (Prometheus, Grafana, Loki, OpenTelemetry) nesta etapa — mantendo a base estruturada pronta para acoplar Sentry/Loki/OTel quando a plataforma entrar em produção com usuários reais.
- **Validação na borda (`ValidationPipe`):** `exceptionFactory` estruturado retornando sempre `statusCode: 400`, `code: "VALIDATION_ERROR"`, `message` pt-BR e `details: Array<{ field, code, message }>` com caminhos aninhados (ex.: `leagues[0].pointsWin`, `overallRules[1].max`).

## Estratégia de testes

> **Política completa e obrigatória:** leia `docs/ai/politica-de-testes.md`. Nenhum módulo, entidade, caso de uso, mapper, repositório, DTO, controller, guard, adapter ou bug fix pode ser entregue sem testes automatizados cobrindo caminho feliz, erros tipados e casos de borda.

| Camada                    | Tipo                                           | Observações                                                          |
| ------------------------- | ---------------------------------------------- | -------------------------------------------------------------------- |
| Domínio e regras do draft | Unitário puro, tabular                         | Sem Nest, sem banco                                                  |
| Casos de uso              | Unitário com fakes das portas                  | `Clock` e `Random` falsos                                            |
| Infraestrutura            | Integração com PostgreSQL real                 | Migrações Prisma aplicadas do zero                                   |
| Ledger                    | Propriedades e idempotência                    | Saldo == soma dos lançamentos                                        |
| Leilão                    | Concorrência e tempo simulado                  | Lances simultâneos, anti-sniping, reconexão                          |
| Parser/Exporter OPT       | Golden files + round-trip (PC & PS2)           | Fixtures sintéticas pequenas + validação de checksum e bits vizinhos |
| Frontend                  | Hooks, engines puros e E2E dos fluxos críticos |                                                                      |

## Implantação (produção)

A topologia oficial da fase inicial mantém **100% da stack em origem única** dentro de **1 VM Oracle Cloud Always Free — Free Tier puro (sem PAYG)** (Ampere A1 `linux/arm64`, _home region_ **`us-ashburn-1`** — iniciando em `1 OCPU / 6 GB RAM` com upgrade gratuito até `2 OCPU / 12 GB / 200 GB disco`) usando `docker compose` e imagens `linux/arm64` base `node:22-bookworm-slim` (`>= 22.18`, Debian slim / glibc), sem rewrites do Next.js:

```
Navegador ──▶ Caddy (HTTPS automático Let's Encrypt · DuckDNS / DOMAIN)
                ├── /*                       ──▶ web:3000 (Next.js standalone)
                └── /api/* e /api/socket.io  ──▶ api:3001 (NestJS · strip /api · WS nativo)
                                                    ├── PostgreSQL 15 (volume postgres_data + cron pg_dump → S3 off-Oracle / Backblaze B2)
                                                    ├── Redis 7 (volume redis_data · AOF appendonly yes · noeviction · BullMQ resiliente)
                                                    └── Disco persistente .opt (volume opt_data → /data/opt)

GitHub Actions (repo público: pnpm test · lint · check-types)
  └── merge aprovado ──▶ SSH na VM ──▶ git pull ──▶ build ARM64 local (docker compose up -d --build) + migrate:deploy
```

- **Autenticação e proxy:** origem única resolve `proxy.ts` + cookie `refresh_token` (`sameSite: 'lax'`, parametrizado por `COOKIE_SAME_SITE`, `COOKIE_DOMAIN`, `CORS_ORIGINS` e `TRUST_PROXY=1`).
- **Resiliência obrigatória em qualquer região:** backup diário desacoplado do PostgreSQL fora da Oracle via protocolo S3 (`BACKUP_S3_*`, iniciando com Backblaze B2 10 GB grátis sem cartão), Redis com AOF (`--appendonly yes` + `noeviction`) para que jobs do BullMQ de fechamento de leilões/draft sobrevivam a reinícios, e imagens Docker `linux/arm64`.
- **Portabilidade:** o mesmo `docker-compose.prod.yml` roda em qualquer VPS Linux (ex.: Hetzner) e aceita migração para domínio próprio apenas trocando `DOMAIN`.
- **Decisão completa, alternativas rejeitadas e riscos (Free Tier puro / `us-ashburn-1` / backups):** ver [ADR 0007 — Topologia de Produção em Origem Única](../adr/0007-topologia-de-producao-origem-unica.md).

## ADRs

Decisão que afeta fronteiras, consistência, concorrência ou formato de dados vira ADR curto em `docs/adr/NNNN-titulo.md`: contexto, decisão, alternativas, consequências.
