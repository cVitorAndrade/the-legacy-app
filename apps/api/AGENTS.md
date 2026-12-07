# Backend (`apps/api`) — Arquitetura & Diretrizes NestJS

API construída com **NestJS 11**, **Clean Architecture**, **DDD Tático** e **Inversão de Dependência (SOLID)**.

## Estrutura de Pastas

```text
apps/api/src/
├── main.ts                          # Bootstrap, ValidationPipe global, ApplicationErrorFilter, CORS, cookieParser
├── app.module.ts                    # Módulo raiz
├── utils/                           # Utilitários de tipos puros (ex.: Replace<T, R>)
├── shared/
│   ├── domain/                      # Primitivos globais (ApplicationError, enums compartilhados)
│   ├── application/                 # Contratos/Protocols globais (HasheProvider, TokenProvider, TransactionManagerService)
│   └── infrastructure/              # Implementações globais (DatabaseModule/Prisma, CryptographyModule, EnvModule, Http Filters)
└── modules/<module-name>/
    ├── <module-name>.module.ts
    ├── domain/
    │   ├── entities/<name>.entity.ts
    │   ├── enums/<name>.enum.ts
    │   └── repositories/<name>.repository.ts
    ├── application/
    │   ├── errors/<error-name>.error.ts
    │   └── use-cases/<action-name>/<action-name>.use-case.ts
    └── infrastructure/
        ├── database/prisma/
        │   ├── mappers/prisma-<name>.mapper.ts
        │   └── repositories/prisma-<name>.repository.ts
        └── http/
            ├── controllers/<name>.controller.ts
            └── dtos/<action>-request.dto.ts
```

## Regras Arquiteturais Inegociáveis

1. **Isolamento de Camadas:**
   - `domain/` **não importa nada** de `@nestjs/*`, `@repo/database` (Prisma) ou bibliotecas externas. Usa apenas TypeScript puro, `crypto.randomUUID()` e tipos de `src/utils/replace`.
   - `application/` depende apenas de `domain/` e de contratos (`abstract class`) em `shared/application/`. O decorator `@Injectable()` do NestJS é permitido nos Use Cases apenas para registro no container de DI.
   - `infrastructure/` concentra controllers HTTP, DTOs com `class-validator`, adapters externos, mappers e repositórios Prisma.
2. **Inversão de Dependência com `abstract class`:**
   - Como o TypeScript apaga `interface` em tempo de compilação, **todo contrato injetável** (Repositórios, Providers de Criptografia, `EnvConfig`, `TransactionManagerService`) deve ser declarado como `export abstract class`.
   - No `<module>.module.ts`, faça o bind explícito:
     ```ts
     { provide: UserRepository, useClass: PrismaUserRepository }
     ```
3. **Entidades de Domínio (`*.entity.ts`):**
   - Encapsule os atributos em `private _id: string` e `private props: <Name>Props`.
   - Use o helper `Replace<Props, { createdAt?: Date; ... }>` no construtor para preencher defaults (`randomUUID()`, `new Date()`, status inicial) quando a entidade é criada no domínio, e aceite `id?: string` como segundo argumento para reconstituição pelo Mapper.
   - Exponha getters/setters explícitos e métodos de negócio semânticos (ex.: `session.revoke()`).
4. **Mappers Prisma (`prisma-*.mapper.ts`):**
   - Toda conversão entre a entidade de domínio e o modelo do `@repo/database` deve passar por métodos estáticos `toPersistence(entity): PrismaModel` e `toDomain(raw: PrismaModel): Entity`.
   - Repositórios nunca vazam objetos crus do Prisma para os Use Cases.
5. **Use Cases (`*.use-case.ts`):**
   - Cada caso de uso vive em sua própria pasta `application/use-cases/<use-case-name>/<use-case-name>.use-case.ts`.
   - Expõe um único método público `async execute(request: <UseCase>Request)` tipado por uma interface local.
   - Um Use Case de um módulo de orquestração (como `AuthModule`) pode compor Use Cases exportados por outros módulos de domínio (`UserModule`, `IdentityModule`, `RefreshTokenSessionModule`).
6. **Transações (`TransactionManagerService`):**
   - O `DatabaseModule` envolve o `PrismaService` em um `Proxy` conectado ao `TransactionHost` do `nestjs-cls`.
   - Quando um Use Case executa escrita em múltiplos repositórios/casos de uso que precisam ser atômicos, injete `TransactionManagerService` e envolva as chamadas em `await this.transactionManagerService.execute(async () => { ... })`. Não passe objetos `tx` manualmente pelas assinaturas dos repositórios.
7. **Tratamento de Erros (`ApplicationError` / `DomainError`):**
   - Erros de negócio herdam de `ApplicationError` (`src/shared/domain/errors/application.error.ts`) ou `DomainError` (`src/shared/domain/errors/domain.error.ts`, default `kind: 'DOMAIN_RULE'`), declarando sempre `code` estável, `kind` agnóstico de transporte (`BAD_INPUT | DOMAIN_RULE | UNAUTHENTICATED | FORBIDDEN | NOT_FOUND | CONFLICT`) e mensagem em pt-BR.
   - O `ApplicationErrorFilter` (`src/shared/infrastructure/http/filters/application-error.filter.ts`) traduz `kind` na borda HTTP (`400`, `422`, `401`, `403`, `404`, `409`) devolvendo `{ statusCode, error, code, message, details? }`.
8. **DTOs & Validação HTTP:**
   - DTOs de entrada ficam em `infrastructure/http/dtos/` com sufixo `RequestDto`, validados com decorators do `class-validator` (`@IsString()`, `@IsNotEmpty()`, `@IsEmail()`, `@MinLength()`, etc.) e propriedades com definite assignment (`field!: string;`).
   - O `ValidationPipe` global já está configurado com `whitelist: true`, `forbidNonWhitelisted: true` e `transform: true`.
9. **Configuração & Ambiente:**
   - Nunca leia `process.env` diretamente dentro de Use Cases, Services ou Controllers. Injete `EnvConfig` (`src/shared/infrastructure/env/protocols/env-config.protocol.ts`) e valide novas variáveis em `env.schema.ts` com Zod.
10. **Código Limpo:**
    - Não deixe `console.log` de depuração em Use Cases ou Controllers.
    - Use imports absolutos a partir de `src/...` para referências entre módulos e `shared/`.

## Política Obrigatória de Testes (`docs/ai/politica-de-testes.md`)

Nenhum módulo, entidade, caso de uso, mapper, repositório, DTO, controller, guard, filter, decorator, adapter ou correção de bug pode ser entregue sem testes automatizados (`*.spec.ts`) colocalizados:

- **Entidades e Value Objects (`domain/`)**: unitário puro (`*.entity.spec.ts`) validando defaults, invariantes, transições de estado e `DomainError` (`code`/`kind`).
- **Casos de Uso (`application/use-cases/`)**: `*.use-case.spec.ts` com fakes tipados (sem `any`) e `Clock`/`Random` falsos, cobrindo caminho feliz, **todos** os erros tipados, atomicidade transacional, efeitos pós-commit, privacidade (sem expor `password`/`tokenHash`) e casos de borda.
- **Mappers e Repositórios (`infrastructure/database/prisma/`)**: `*.mapper.spec.ts` (round-trip, nulos/`Prisma.DbNull`, dados corrompidos) e `*.repository.spec.ts` (filtros `federationId`, condições atômicas, ordenação/limites).
- **Borda HTTP (`dtos/`, `controllers/`, `guards/`, `filters/`, `decorators/`)**: limites exatos de `class-validator`, flags de cookie (`httpOnly`, `sameSite: 'strict'`, `secure` em dev/prod), entradas malformadas e projeção segura.
- **Módulos NestJS (`*.module.ts`)**: `*.module.spec.ts` compilando o módulo via `Test.createTestingModule` (com stubs de infra, sem banco real nem `.env`) para validar o grafo de DI e todos os bindings/exports.

Antes de concluir qualquer alteração em `apps/api`, execute `pnpm --filter api test:cov`, `pnpm --filter api lint` e `pnpm --filter api build`.
