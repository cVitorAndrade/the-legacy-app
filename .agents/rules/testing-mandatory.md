---
trigger: always_on
description: "Política obrigatória de testes automatizados: todo código novo ou alterado (módulos, use cases, entidades, mappers, repositórios, DTOs, controllers, guards, adaptadores e correções de bug) DEVE possuir testes completos e casos de borda."
---

# Testes Obrigatórios — Regra Inegociável

Na THE LEGACY, **nenhuma implementação está concluída sem testes automatizados**. Não é opcional e não pode ser adiado para "depois".

## Obrigação por Entrega

1. **Todo código novo ou modificado exige testes (`*.spec.ts`)** na mesma tarefa/branch:
   - **Domínio** (`entities`, value objects, regras puras): testar defaults, invariantes, transições válidas/inválidas e `DomainError` (`code`/`kind`).
   - **Casos de Uso** (`use-cases`): testar caminho feliz, **todos** os erros tipados (`ApplicationError`/`DomainError`), ordem de execução, atomicidade transacional, segurança (sem vazar `password`/`tokenHash`) e propagação de falhas.
   - **Infraestrutura Prisma** (`mappers` e `repositories`): testar round-trip, valores nulos/`Prisma.DbNull`, dados corrompidos, filtros multi-tenant (`federationId`) e condições atômicas (`revokedAt: null`, etc.).
   - **Borda HTTP** (`dtos`, `controllers`, `guards`, `filters`, `decorators`): testar limites exatos de validação, cookies de segurança (`httpOnly`, `sameSite`, `secure` em prod/dev), headers/cookies malformados e mapeamento de erros.
   - **Módulos NestJS** (`*.module.ts`) e CLIs: criar `*.module.spec.ts` validando o grafo de DI e todos os bindings/exports com `Test.createTestingModule` (sem banco real nem `.env`). **Nunca** importe `AppModule` em módulos testáveis (`*.runner.ts`) ou estaticamente no topo de `*.spec.ts` (pois `AppModule` executa `EnvModule.forRoot()` e valida `envSchema` no load): isole a lógica de CLIs em um runner com injeção de dependências (deixando `AppModule` restrito ao entrypoint `*.cli.ts`) e use `jest.requireActual('./app.module')` após configurar `process.env` em `app.module.spec.ts`. Os testes unitários da API rodam via `apps/api/jest.unit.setup.js` com `.env` desabilitado (`THE_LEGACY_DISABLE_ENV_FILE=1`) para espelhar estritamente o CI.
   - **Adapters compartilhados**: testar comportamento real e casos limite de criptografia, env schema, clock, random e transações.
2. **Todo bug fix exige teste de regressão** que reproduza o cenário falho antes da correção.
3. **Casos de borda são obrigatórios**: limites exatos (`<` vs `<=`, `min-1`/`min`/`max`/`max+1`), strings vazias/espaços, `null`/`undefined`, concorrência/TOCTOU, idempotência e isolamento multi-tenant (`federationId`).
4. **Proibido** entregar testes com `any`, `.skip`, `.only`, dependência de ordem, rede ou relógio real (use `Clock`/`Random` falsos).
5. **Verificação obrigatória antes de concluir**: rodar `pnpm test` (ou `pnpm --filter api test:cov`), `pnpm lint` e `pnpm check-types`.

Consulte a política completa e checklists em `docs/ai/politica-de-testes.md`.
