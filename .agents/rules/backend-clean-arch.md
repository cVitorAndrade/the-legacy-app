---
trigger: model_decision
description: "Use sempre ao criar ou modificar código no backend NestJS (apps/api): camadas Clean Architecture/DDD, entidades, repositórios abstract class, use cases, mappers Prisma, DTOs, controllers, transações e testes por camada."
---

# Regras de Arquitetura do Backend (`apps/api`)

Ao criar ou modificar arquivos em `apps/api`:

## 1. Camadas e Direção de Dependência
- **`domain/`**:
  - `entities/*.entity.ts`: Classes puras com `private _id: string` e `private props: <Name>Props`. Use `Replace<Props, OptionalDefaults>` no construtor e `randomUUID()` para novos IDs.
  - `repositories/*.repository.ts`: Sempre `export abstract class <Name>Repository` (nunca `interface`, para servir como token de DI em runtime).
  - `enums/*.enum.ts`: Enums de domínio puros.
  - **Proibido** importar `@nestjs/*`, `@repo/database` ou adapters externos dentro de `domain/`.
- **`application/`**:
  - `use-cases/<action>/<action>.use-case.ts`: Classes `@Injectable()` com um único método público `async execute(request: <Action>Request)`.
  - `errors/<name>.error.ts`: Classes que estendem `ApplicationError` (`src/shared/domain/errors/application.error.ts`) com mensagens claras em Português (pt-BR).
- **`infrastructure/`**:
  - `database/prisma/mappers/prisma-<name>.mapper.ts`: Classe com métodos estáticos `toPersistence(entity)` e `toDomain(prismaModel)`.
  - `database/prisma/repositories/prisma-<name>.repository.ts`: Implementa `<Name>Repository` injetando `PrismaService` e usando o Mapper.
  - `http/dtos/<action>-request.dto.ts`: Classes validadas com `class-validator` e propriedades com `!:` (definite assignment).
  - `http/controllers/<name>.controller.ts`: Controllers enxutos que apenas extraem dados da request (`@Body()`, `@Req()`, `@Res({ passthrough: true })`, `@Ip()`, `@Headers()`), delegam ao Use Case e formatam cookies/status HTTP.

## 2. Transações Atômicas
- Para operações que envolvem múltiplas escritas no banco (ex.: criar usuário + identidade, processar lance + atualizar leilão + debitar orçamento), injete `TransactionManagerService` (`src/shared/application/database/protocols/transaction-manager.protocol.ts`) no Use Case e execute dentro de:
  ```ts
  await this.transactionManagerService.execute(async () => {
    // chamadas aos repositórios ou outros use cases
  });
  ```
- O `PrismaService` usa um `Proxy` ligado ao `nestjs-cls` (`TransactionHost`), portanto todos os repositórios chamados dentro do callback participarão automaticamente da mesma transação.

## 3. Mapeamento HTTP de Erros
- Toda subclasse de `ApplicationError` / `DomainError` deve declarar `code` estável e `kind` (`BAD_INPUT | DOMAIN_RULE | UNAUTHENTICATED | FORBIDDEN | NOT_FOUND | CONFLICT`), traduzidos automaticamente pelo `ApplicationErrorFilter` (`src/shared/infrastructure/http/filters/application-error.filter.ts`).

## 4. Testes Obrigatórios por Camada (`docs/ai/politica-de-testes.md`)
- **É proibido entregar código em `apps/api` sem testes automatizados colocalizados (`*.spec.ts`).**
- Todo módulo novo ou alterado deve conter testes para:
  - `domain/entities/*.entity.spec.ts` (defaults, invariantes, transições e `DomainError`);
  - `application/use-cases/<acao>/<acao>.use-case.spec.ts` (caminho feliz, todos os erros tipados, transações, ordem crítica e casos de borda com `Clock`/`Random` falsos);
  - `infrastructure/database/prisma/mappers/prisma-*.mapper.spec.ts` (round-trip, nulos/`Prisma.DbNull` e dados inválidos);
  - `infrastructure/database/prisma/repositories/prisma-*.repository.spec.ts` (filtros multi-tenant `federationId`, updates atômicos e retornos `null`);
  - `infrastructure/http/dtos/*-request.dto.spec.ts` (limites exatos `class-validator`) e `controllers/*.controller.spec.ts` (delegação, cookies e projeções seguras);
  - `<module>.module.spec.ts` (compilação DI via `Test.createTestingModule` com stubs de infra).
