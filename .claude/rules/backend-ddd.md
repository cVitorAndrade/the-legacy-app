---
paths:
  # ajuste os globs à estrutura real do repositório
  - "**/domain/**"
  - "**/application/**"
  - "**/infrastructure/**"
  - "**/interfaces/**"
  - "**/*.module.ts"
  - "**/*.controller.ts"
---

# Backend — Clean Architecture + DDD (NestJS)

## Camadas (alinhado a `apps/api/AGENTS.md`)

- `domain`: entidades, agregados, value objects, enums, eventos de domínio e portas de repositório (`abstract class`). **Zero** import de NestJS, ORM, HTTP ou biblioteca de infraestrutura.
- `application`: um caso de uso por intenção em sua própria pasta (`application/use-cases/<acao>/`). Recebe DTO/Request tipado, orquestra agregados e portas, controla a transação via `TransactionManagerService`.
- `infrastructure`: implementa todas as portas e bordas — `database/prisma/` (mappers + repositórios; entidade do ORM nunca vaza para fora), `http/` (controllers finos + DTOs `class-validator`), `ws/` (gateways Socket.IO finos), `queues/` (workers BullMQ) e `binary/` (parser/exporter OPT).

## Regras

- Agregados protegem os próprios invariantes. Construtores e fábricas validam e nunca deixam o objeto em estado inválido.
- Value objects são imutáveis e comparados por valor (`Money`, `FederationId`, ...).
- Violação de regra = `ApplicationError` / `DomainError` tipado com `code` estável e mensagem pt-BR. Nada de `throw new Error("...")` para regra de negócio.
- Tradução de erros na borda (`ApplicationErrorFilter`): violação de regra → `422`; conflito de concorrência/unicidade → `409`; não autenticado → `401`; sem permissão → `403`; inexistente ou de outro tenant → `404`.
- Toda leitura e escrita é escopada por tenant **`federationId`** (`Federation` é a entidade máxima). `federationId` e o papel do membro vêm sempre do contexto autenticado/rota validada por Guard, nunca confiando cegamente no body.
- Dependências por injeção de `abstract class` / tokens (SOLID, DIP). Nada de `new` de infraestrutura dentro de domínio ou aplicação.
- Eventos de domínio são publicados **depois do commit** (outbox quando assíncrono) e consumidos de forma idempotente.
- Sem `Date.now()` nem `Math.random()` em domínio e aplicação: use `Clock` e `Random` injetados.
- Validação de entrada na borda com `class-validator` (`ValidationPipe` global com `whitelist: true` e `forbidNonWhitelisted: true`); o domínio protege seus invariantes mesmo assim.

## Testes

- Domínio: unitário puro, sem `Test.createTestingModule` e sem banco.
- Caso de uso: fakes ou implementações in-memory das portas com `Clock` e `Random` falsos.
