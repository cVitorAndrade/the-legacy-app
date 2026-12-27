# THE LEGACY — Política Obrigatória de Testes

> **REGRA INEGOCIÁVEL:** Nenhum módulo, entidade, caso de uso, mapper, repositório, DTO, controller, guard, filter, adapter, regra de motor ou correção de bug pode ser entregue, considerado concluído ou mergeado sem testes automatizados cobrindo o funcionamento correto, todos os caminhos de erro esperados e os casos de borda relevantes.

Leia este documento antes de implementar qualquer funcionalidade ou corrigir qualquer defeito na plataforma THE LEGACY.

---

## 1. Por que testes são extremamente necessários aqui

A THE LEGACY possui domínios críticos onde regressões silenciosas causam corrupção de dados, falhas de segurança ou quebra de confiança nas ligas:

- **Segurança e Sessões (`auth`, `user`, `identity`, `refresh-token-session`)**: rotação atômica de refresh tokens, detecção de reuso (TOCTOU) com revogação de família, prevenção de enumeração de contas, cookies `httpOnly`/`sameSite`/`secure` e verificação estrita de JWT.
- **Isolamento Multi-Tenant (`federationId`)**: todo dado de liga pertence estritamente a uma federação; uma falha em guard ou filtro de repositório pode vazar ou corromper dados de outro tenant.
- **Economia e Ledger (`finance`)**: lançamentos imutáveis (`append-only`), valores inteiros, estornos, escrow e idempotência.
- **Tempo Real e Concorrência (`auction`, `draft`)**: servidor autoritativo, lances concorrentes, anti-sniping, solver de viabilidade posicional/OVR/financeira e auto-pick garantido.
- **Binários PES 6 (`option-file`)**: leitura, mutação, checksums e round-trip sem corromper bits vizinhos (PC e PS2).
- **Auditoria e Consistência Assíncrona (`audit`, `outbox`)**: trilha imutável de ações administrativas e garantia de entrega pós-commit via Outbox Pattern.

**Entregar código sem testes é tratado como bug grave de processo e impede a aprovação de qualquer tarefa ou PR.**

---

## 2. Definition of Done (DoD) para Qualquer Mudança

Uma implementação só é considerada **pronta** quando todos os critérios abaixo são atendidos:

1. **Todo código novo possui testes colocalizados (`*.spec.ts`)** cobrindo todas as camadas tocadas.
2. **Toda correção de bug vem acompanhada de um teste de regressão** que falha sem a correção e passa com ela.
3. **Casos de borda estão explicitamente cobertos** (limites exatos, valores vazios/malformados, estados inválidos, concorrência, multi-tenant e propagação de erros).
4. **A suíte completa de testes passa sem falhas nem testes ignorados (`.skip` / `.only` proibidos)**.
5. **Lint, verificação de tipos e build passam sem erros**.

---

## 3. Matriz de Cobertura Obrigatória no Backend (`apps/api`)

Ao criar ou alterar qualquer arquivo em `apps/api/src/`, os testes correspondentes abaixo são **obrigatórios**:

| Artefato | Arquivo de Teste Obrigatório | O que DEVE ser testado |
| --- | --- | --- |
| **Entidade / Agregado / VO** (`domain/entities/*.entity.ts`) | `*.entity.spec.ts` | Defaults no construtor (UUID, status, timestamps), reconstituição com `id` explícito, normalização/trim, invariantes e `DomainError` (`code` e `kind`), transições de estado válidas e bloqueio após estado terminal, getters/setters. |
| **Caso de Uso** (`application/use-cases/<acao>/*.use-case.ts`) | `*.use-case.spec.ts` | Caminho feliz completo; **todos** os erros tipados (`ApplicationError`/`DomainError` verificando classe, `code` e `kind`); ordem de chamadas críticas (ex.: checagens antes de escrita, efeitos pós-commit); atomicidade via `TransactionManagerService`; ausência de vazamento de campos sensíveis (`password`, `tokenHash`); propagação de falhas de dependências. |
| **Mapper Prisma** (`infrastructure/database/prisma/mappers/prisma-*.mapper.ts`) | `*.mapper.spec.ts` | Conversão `toPersistence`, `toDomain` e round-trip completo; tratamento de campos `null` / `Prisma.DbNull`; validação/rejeição de dados corrompidos ou inesperados do banco (enums/JSON inválidos). |
| **Repositório Prisma** (`infrastructure/database/prisma/repositories/prisma-*.repository.ts`) | `*.repository.spec.ts` | Filtros obrigatórios (`federationId`, chaves compostas, `revokedAt: null`), ordenação e limites (`orderBy`, `take`), retorno `null` quando registro não existe, atualização restrita às colunas esperadas, delegação pelo mapper. |
| **DTO HTTP** (`infrastructure/http/dtos/*-request.dto.ts`) | `*.dto.spec.ts` | Validação real com `class-validator` + `class-transformer` nos limites exatos (`min - 1`, `min`, `max`, `max + 1`), formatos inválidos, campos obrigatórios vazios e tipos incorretos. |
| **Controller HTTP** (`infrastructure/http/controllers/*.controller.ts`) | `*.controller.spec.ts` | Delegação limpa ao Use Case (sem regra de negócio), fallback de headers/cookies ausentes ou malformados, flags de cookie (`httpOnly`, `sameSite` vindo de `COOKIE_SAME_SITE` [default `'lax'`, `ADR 0007`], `secure` em `development` vs `production`), projeção segura da resposta (nunca retornar `rawRefreshToken`, `password` ou `passwordHash` no JSON). |
| **Guards, Filters e Decorators** (`shared/infrastructure/http/**`) | `*.spec.ts` | Rotas públicas vs autenticadas, rejeição de tokens expirados/malformados/incompletos, isolamento multi-tenant (`params.federationId`, nunca confiar em `body`), RBAC por papel, modo fail-closed, mapeamento de todos os `ErrorKind` para HTTP status. |
| **Módulo NestJS** (`*.module.ts`) | `*.module.spec.ts` | Compilação real com `Test.createTestingModule` (usando stubs para `PrismaService` e `EnvConfig` sem depender de banco ou `.env`), garantindo que todos os tokens abstratos (`abstract class`), fábricas (`useFactory`), controllers, guards e exports resolvem para as classes corretas. |
| **Adapters de Infraestrutura** (`shared/infrastructure/**`) | `*.spec.ts` | Comportamento real do adaptador (hash Argon2, SHA-256 com vetor conhecido, JWT HS256 rejeitando `alg: none`/expirado/adulterado, `envSchema` Zod com coerção e campos ausentes, `CryptoRandomAdapter` com seed determinística e limites, `SystemClockAdapter`, `PrismaTransactionManagerService`, proxy do `DatabaseModule`). |

---

## 4. Checklist Obrigatório de Casos de Borda

Antes de encerrar os testes de qualquer funcionalidade, verifique sistematicamente cada item:

1. **Fronteiras exatas (Off-by-one)**:
   - Tempo: `expiresAt < now`, `expiresAt === now` e `expiresAt === now + 1ms`.
   - Tamanho/quantidade: `min - 1`, `min`, `max`, `max + 1`, `0`, negativos, decimais (`1.5`), `NaN`, `Infinity`.
   - Coleções: lista vazia `[]`, 1 elemento, múltiplos elementos, duplicatas.
2. **Entradas inválidas e malformadas**:
   - Strings vazias `""`, apenas espaços `"   "`, `null`, `undefined`, tipos inesperados em runtime (ex.: objeto ou array no cookie ou `req.params`).
3. **Segurança e Privacidade**:
   - Nenhum retorno expõe `password`, `passwordHash`, `tokenHash` ou segredos.
   - Falhas de login não diferenciam "usuário inexistente", "senha incorreta" ou "conta suspensa" (anti-enumeração).
   - Tokens JWT rejeitam `alg: none`, assinatura adulterada, segredo errado, expiração e claims faltantes/em branco.
   - Cookies de autenticação usam `httpOnly: true`, `sameSite` parametrizado via `COOKIE_SAME_SITE` (default `'lax'`, `ADR 0007`) e `secure: true` em `production`.
4. **Isolamento Multi-Tenant (`federationId`)**:
   - Usuário autenticado sem vínculo na federação recebe `404` (`FederationNotFoundOrForbiddenError`, `code: 'FEDERATION_NOT_FOUND'`), nunca `403` ou dados da federação.
   - `federationId` vem exclusivamente da rota/contexto autenticado, nunca do `body`.
   - Consultas de repositório filtram explicitamente por `federationId`.
5. **Concorrência, Atomicidade e Idempotência**:
   - Falha no meio de uma transação interrompe passos subsequentes e impede emissão de tokens/eventos pós-commit.
   - Operações concorrentes (ex.: `revokeIfActive` retornando `false` por TOCTOU) acionam o tratamento de conflito/revogação de forma consistente.
   - Operações idempotentes (ex.: logout sem sessão ativa, lançamento com mesma `idempotencyKey`) não falham nem duplicam efeito.
6. **Determinismo**:
   - Nunca dependa de `new Date()`, `Date.now()` ou `Math.random()` sem controle: injete `Clock` e `Random` falsos (ou `jest.useFakeTimers()` com epoch numérico ao testar o próprio `SystemClockAdapter`).

---

## 5. Padrões de Qualidade dos Testes

- **Um comportamento claro por teste**: o título (`it(...)`) deve descrever o comportamento esperado e a condição testada em pt-BR.
- **ID da regra no título**: teste de regra de negócio começa com o ID de `docs/ai/catalogo-de-regras.md` (ex.: `it('AUC-BID-02: rejeita lance abaixo do incremento mínimo', ...)`; regressão: `'FIN-LED-04 [regressão #123]: ...'`). Detalhes em `.agents/rules/rastreabilidade-de-regras.md` e `.agents/rules/padroes-de-teste.md`.
- **Testes tabulares (`it.each`)**: use para regras com múltiplos cenários equivalentes (status de erro, limites de validação, provedores, `ErrorKind` → HTTP status).
- **Tipagem estrita (`strict`, sem `any`)**: declare mocks tipados (`jest.fn<Promise<T>, [Args]>()`) e implemente explicitamente as portas abstratas (`abstract class`).
- **Independência total**: nenhum teste pode depender da ordem de execução, estado global mutável, rede externa, `.env` local ou banco de dados real em testes unitários. No backend (`apps/api`), `jest.unit.setup.js` força paridade estrita com o CI ativando `THE_LEGACY_DISABLE_ENV_FILE=1` (`ignoreEnvFile: true` em `EnvModule.forRoot()`) e removendo variáveis de aplicação do `process.env`; por isso, **nunca** importe `AppModule` em runners testáveis (`*.runner.ts`) ou estaticamente no topo de `*.spec.ts` (mantenha `AppModule` apenas no entrypoint `main.ts`/`*.cli.ts` ou use `jest.requireActual('./app.module')` após configurar `process.env`).
- **Sem snapshots gigantes**: faça assertions explícitas sobre os campos e contratos relevantes.
- **Não teste a implementação interna de mocks**: valide contratos reais (valores retornados, erros lançados, argumentos críticos passados às portas e invariantes preservados).
- **Proibido deixar `.only`, `.skip` ou testes vazios/triviais** que não validam comportamento real.

---

## 6. Comandos de Verificação

Execute sempre antes de finalizar qualquer entrega ou abrir PR:

```bash
# Rodar todos os testes do monorepo
pnpm test

# Rodar testes da API com relatório de cobertura
pnpm --filter api test:cov

# Rodar um arquivo ou pasta específica durante o desenvolvimento
pnpm --filter api test -- src/modules/<modulo>/

# Rodar testes E2E da API (requer banco configurado)
pnpm --filter api test:e2e

# Validações complementares obrigatórias
pnpm lint
pnpm check-types
pnpm build
```

---

## 7. Fluxo Obrigatório para Agentes de IA

Todo agente atuando neste repositório deve:

1. Ler este documento (`docs/ai/politica-de-testes.md`) e as regras da área em `.claude/rules/` e `.agents/rules/` antes de editar.
2. Nunca criar um módulo, entidade, caso de uso, mapper, repositório, controller, DTO, guard ou adaptador sem criar/atualizar imediatamente os respectivos `*.spec.ts`.
3. Delegar ao subagente `escritor-de-testes` quando precisar ampliar cobertura ou escrever suítes especializadas, e ao `revisor-de-dominio` / `revisor-de-ui` antes de concluir.
4. Executar os testes e reportar explicitamente na entrega quais testes foram criados/executados e o resultado da cobertura.
