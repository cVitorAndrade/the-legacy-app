---
trigger: glob
globs: "apps/api/**/*.ts"
description: "Padrões de Clean Architecture, DDD, Injeção de Dependência, Tratamento de Erros e Transações para o backend NestJS (apps/api)."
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
- Sempre que criar uma nova subclasse de `ApplicationError`, verifique `src/shared/infrastructure/http/filters/application-error.filter.ts` e adicione o mapeamento em `errorToHttpMap` (ex.: `HttpStatus.CONFLICT`, `HttpStatus.UNAUTHORIZED`, `HttpStatus.NOT_FOUND`, `HttpStatus.FORBIDDEN`).
