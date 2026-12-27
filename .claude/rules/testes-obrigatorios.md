---
paths:
  - "apps/api/src/**/*.ts"
  - "apps/api/test/**/*.ts"
  - "apps/web/**/*.ts"
  - "apps/web/**/*.tsx"
  - "packages/**/*.ts"
  - "packages/**/*.tsx"
---

# Política Obrigatória de Testes

**Nenhum módulo, caso de uso, entidade, mapper, repositório, DTO, controller, guard, adapter, regra de domínio ou bug fix pode ser entregue sem testes automatizados completos.**

## Checklist Obrigatório no Backend (`apps/api`)

- **Entidades e VOs (`domain/`)**: unitário puro sem Nest/banco cobrindo defaults, invariantes, transições de estado e erros `DomainError` com `code` e `kind`.
- **Casos de Uso (`application/use-cases/`)**: fakes tipados das portas + `Clock`/`Random` falsos cobrindo caminho feliz, todos os erros tipados, atomicidade transacional, efeitos pós-commit e casos de borda.
- **Mappers e Repositórios (`infrastructure/database/prisma/`)**: round-trip `toPersistence` ↔ `toDomain`, nulos/`Prisma.DbNull`, dados corrompidos, filtros multi-tenant (`federationId`) e atualizações condicionais/atômicas.
- **Borda HTTP (`dtos`, `controllers`, `guards`, `filters`, `decorators`)**: validação `class-validator` nos limites exatos, flags de cookie (`httpOnly`, `sameSite`, `secure`), entradas malformadas e projeções seguras (sem expor `password`/`tokenHash`).
- **Módulos NestJS (`*.module.ts`) e CLIs**: `*.module.spec.ts` validando resolução de providers, tokens abstratos e exports via `Test.createTestingModule` (com stubs para Prisma/Env). Nunca importe `AppModule` em runners testáveis (`*.runner.ts`) ou estaticamente no topo de `*.spec.ts` (pois `AppModule` executa `EnvModule.forRoot()` no load); `apps/api/jest.unit.setup.js` desabilita leitura do `.env` (`THE_LEGACY_DISABLE_ENV_FILE=1`) em testes unitários para manter paridade estrita com o CI.
- **Bug fix**: sempre adicionar teste de regressão cobrindo o defeito encontrado.

## Regras de Qualidade

- Um comportamento por teste; nomes descritivos em pt-BR; assertions explícitas.
- Sem `any`, sem `.skip`/`.only`, sem dependência de ordem, rede ou relógio real.
- Rode `pnpm test`, `pnpm --filter api test:cov`, `pnpm lint` e `pnpm check-types` antes de concluir qualquer tarefa.

Referência completa: `docs/ai/politica-de-testes.md`.
