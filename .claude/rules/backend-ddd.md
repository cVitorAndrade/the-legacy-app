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

## Camadas

- `domain`: entidades, agregados, value objects, eventos de domínio e portas de repositório. **Zero** import de NestJS, ORM, HTTP ou biblioteca de infraestrutura.
- `application`: um caso de uso por intenção (por exemplo `PlaceBidUseCase`). Recebe um DTO de entrada, orquestra agregados e portas, devolve um DTO ou `Result`. Controla a transação.
- `infrastructure`: implementa as portas (repositórios, filas, relógio). Mapeia ORM ↔ domínio; a entidade do ORM nunca sai desta camada.
- `interfaces`: controllers HTTP e gateways WS **finos**: validam a entrada, chamam o caso de uso e traduzem erros.

## Regras

- Agregados protegem os próprios invariantes. Construtores e fábricas validam e nunca deixam o objeto em estado inválido.
- Value objects são imutáveis e comparados por valor (`Money`, `LeagueId`, ...).
- Violação de regra = `DomainError` tipado com `code` estável. Nada de `throw new Error("...")` para regra de negócio.
- Tradução de erros na borda: violação de regra → 422; conflito de concorrência → 409; sem permissão → 403; inexistente ou de outro tenant → 404.
- Toda leitura e escrita é escopada por tenant [CONFIRMAR]. `organizationId` e `leagueId` vêm do contexto autenticado, nunca do body.
- Dependências por injeção de interfaces/tokens (SOLID, DIP). Nada de `new` de infraestrutura dentro de domínio ou aplicação.
- Eventos de domínio são publicados **depois do commit** (outbox) e consumidos de forma idempotente.
- Sem `Date.now()` nem `Math.random()` em domínio e aplicação: use `Clock` e `Random` injetados.
- Validação de entrada na borda com [CONFIRMAR: class-validator ou zod]; o domínio assume entrada já validada, mas protege seus invariantes mesmo assim.

## Testes

- Domínio: unitário puro, sem `Test.createTestingModule` e sem banco.
- Caso de uso: fakes ou implementações in-memory das portas.
