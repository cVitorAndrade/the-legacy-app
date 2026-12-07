---
name: create-backend-module
description: >-
  Use this skill when the user asks to create a new domain module, entity, repository,
  use case, application error, or HTTP controller/DTO in the NestJS backend (apps/api).
---

# Create Backend Module & Use Case (`apps/api`)

Siga este procedimento passo a passo para criar novos módulos ou casos de uso em `apps/api` mantendo 100% de aderência à Clean Architecture do projeto.

## Estrutura Padrão de um Módulo

```text
apps/api/src/modules/<module-name>/
├── <module-name>.module.ts
├── <module-name>.module.spec.ts
├── domain/
│   ├── entities/<entity>.entity.ts
│   ├── entities/<entity>.entity.spec.ts
│   ├── enums/<enum>.enum.ts
│   └── repositories/<entity>.repository.ts
├── application/
│   ├── errors/<error-name>.error.ts
│   └── use-cases/<use-case-name>/
│       ├── <use-case-name>.use-case.ts
│       └── <use-case-name>.use-case.spec.ts
└── infrastructure/
    ├── database/prisma/
    │   ├── mappers/prisma-<entity>.mapper.ts
    │   ├── mappers/prisma-<entity>.mapper.spec.ts
    │   ├── repositories/prisma-<entity>.repository.ts
    │   └── repositories/prisma-<entity>.repository.spec.ts
    └── http/
        ├── controllers/<module-name>.controller.ts
        ├── controllers/<module-name>.controller.spec.ts
        ├── dtos/<action>-request.dto.ts
        └── dtos/<action>-request.dto.spec.ts
```

## Passo a Passo

### 1. Entidade de Domínio (`domain/entities/<entity>.entity.ts`)
- Importe `randomUUID` de `'crypto'` e `Replace` de `'src/utils/replace'`.
- Declare `interface <Entity>Props` com todas as propriedades da entidade.
- No construtor, torne opcionais as propriedades com valor padrão (`createdAt`, `updatedAt`, `status`, campos nullable) via `Replace<Props, { ... }>` e aceite `id?: string`.
- Gere `this._id = id ?? randomUUID()` e exponha getters e setters explícitos + métodos de comportamento do domínio.

### 2. Contrato do Repositório (`domain/repositories/<entity>.repository.ts`)
- Declare sempre como **`export abstract class`** (nunca `interface`) para funcionar como token de Injeção de Dependência no NestJS:
  ```ts
  import { Club } from '../entities/club.entity';

  export abstract class ClubRepository {
    abstract create(club: Club): Promise<void>;
    abstract findById(id: string): Promise<Club | null>;
  }
  ```

### 3. Erros de Aplicação (`application/errors/<error>.error.ts`)
- Estenda `ApplicationError` de `'src/shared/domain/errors/application.error'` (ou `DomainError` para violações de regra de domínio) informando `code` estável, `kind` (`BAD_INPUT | DOMAIN_RULE | UNAUTHENTICATED | FORBIDDEN | NOT_FOUND | CONFLICT`) e mensagem em Português:
  ```ts
  import { ApplicationError } from 'src/shared/domain/errors/application.error';

  export class ClubAlreadyExistsError extends ApplicationError {
    constructor(name: string) {
      super(`O clube "${name}" já existe nesta federação.`, {
        code: 'CLUB_ALREADY_EXISTS',
        kind: 'CONFLICT',
      });
    }
  }
  ```
- O `ApplicationErrorFilter` (`apps/api/src/shared/infrastructure/http/filters/application-error.filter.ts`) traduz `kind` automaticamente para o status HTTP correspondente (`400`, `422`, `401`, `403`, `404`, `409`).

### 4. Use Case (`application/use-cases/<action>/<action>.use-case.ts`)
- Crie uma pasta dedicada para cada Use Case.
- Defina a interface `<Action>Request` no próprio arquivo.
- Anote a classe com `@Injectable()`, injete os contratos abstratos (repositórios, outros use cases, providers ou `TransactionManagerService`) e implemente `async execute(request: <Action>Request)`.
- Se o Use Case realizar múltiplas operações de escrita no banco, envolva-as em `await this.transactionManagerService.execute(async () => { ... })`.

### 5. Mapper e Repositório Prisma (`infrastructure/database/prisma/`)
- **Mapper (`prisma-<entity>.mapper.ts`)**: Importe o tipo do Prisma de `'@repo/database'` com alias (`import { Club as PrismaClub } from '@repo/database'`) e implemente `static toPersistence(entity: Club): PrismaClub` e `static toDomain(raw: PrismaClub): Club`.
- **Repositório (`prisma-<entity>.repository.ts`)**: Anote com `@Injectable()`, implemente `<Entity>Repository`, injete `PrismaService` de `'src/shared/infrastructure/database/prisma/prisma.service'` e converta entradas/saídas sempre pelo Mapper.

### 6. DTOs e Controller HTTP (`infrastructure/http/`)
- **DTO (`dtos/<action>-request.dto.ts`)**: Use decorators do `class-validator` (`@IsString()`, `@IsNotEmpty()`, `@IsUUID()`, etc.) com definite assignment (`field!: string;`).
- **Controller (`controllers/<module-name>.controller.ts`)**: Injete os Use Cases, use `@HttpCode(HttpStatus.OK)` ou `HttpStatus.CREATED` quando apropriado e retorne apenas os dados públicos necessários (nunca retorne a instância privada da entidade diretamente sem serializar para um objeto plano seguro).

### 7. Registro no Módulo (`<module-name>.module.ts` e `app.module.ts`)
- No `<module-name>.module.ts`, importe `DatabaseModule` (e outros módulos necessários), faça o bind `{ provide: <Entity>Repository, useClass: Prisma<Entity>Repository }`, registre os Use Cases em `providers` e exporte os Use Cases que outros módulos precisarem consumir.
- Importe o novo módulo em `apps/api/src/app.module.ts`.

### 8. Testes Obrigatórios (`*.spec.ts`) — Bloqueante
Nenhum módulo ou caso de uso está concluído sem a suíte completa de testes colocalizados (consulte `docs/ai/politica-de-testes.md`):
- **Entidade (`<entity>.entity.spec.ts`)**: defaults, reconstituição, invariantes, `DomainError` (`code`/`kind`), transições de estado e getters/setters.
- **Cada Use Case (`<action>.use-case.spec.ts`)**: caminho feliz, **todos** os erros de negócio (`ApplicationError`/`DomainError`), ordem de chamadas/transações, `Clock`/`Random` falsos, propagação de erros e casos de borda.
- **Mapper e Repositório (`prisma-<entity>.mapper.spec.ts` e `prisma-<entity>.repository.spec.ts`)**: round-trip `toPersistence` ↔ `toDomain`, nulos/`Prisma.DbNull`, dados corrompidos, filtros multi-tenant (`federationId`) e retorno `null`.
- **DTOs e Controller (`<action>-request.dto.spec.ts` e `<module-name>.controller.spec.ts`)**: limites exatos de validação `class-validator`, delegação, cookies de segurança e projeção segura.
- **Módulo DI (`<module-name>.module.spec.ts`)**: compilação com `Test.createTestingModule` (substituindo `PrismaService`/`PRISMA_REAL_CLIENT` e `EnvConfig` por stubs) confirmando resolução de repositórios, casos de uso, controllers e exports.
- Execute `pnpm --filter api test:cov`, `pnpm --filter api lint` e `pnpm --filter api build` antes de concluir.
