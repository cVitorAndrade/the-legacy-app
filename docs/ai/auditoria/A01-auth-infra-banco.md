# Micro-Auditoria `A01` — Auth, Sessões Rotativas, Guards, Erros Globais, `audit`, `outbox` & Constraints SQL

- **Status:** `validado`
- **Trilha:** T1 — Base, Acesso, Navegação & Option File
- **Data da auditoria:** 2026-12-20
- **Regime:** Somente leitura de código (zero alterações em código de produção ou migrações)
- **Resumo de achados:** **24 achados** (`5 CRÍTICA` · `11 ALTA` · `7 MÉDIA` · `1 BAIXA`)

---

## 1. Escopo Auditado (Leitura Integral Linha a Linha)

### Backend — Auth, User, Identity & Refresh Token Session

- `apps/api/src/modules/auth/auth.module.ts`
- `apps/api/src/modules/auth/infrastructure/http/controllers/auth.controller.ts` (+ `.spec.ts`)
- `apps/api/src/modules/auth/infrastructure/http/dtos/local-login-request.dto.ts` (+ `.spec.ts`)
- `apps/api/src/modules/auth/infrastructure/http/dtos/local-register-request.dto.ts` (+ `.spec.ts`)
- `apps/api/src/modules/auth/application/use-cases/local-login/local-login.use-case.ts` (+ `.spec.ts`)
- `apps/api/src/modules/auth/application/use-cases/local-register/local-register.use-case.ts` (+ `.spec.ts`)
- `apps/api/src/modules/auth/application/use-cases/logout/logout.use-case.ts` (+ `.spec.ts`)
- `apps/api/src/modules/auth/application/use-cases/refresh-token/refresh-token.use-case.ts` (+ `.spec.ts`)
- `apps/api/src/modules/auth/application/errors/{inactive-user,invalid-credentials,invalid-refresh-token,refresh-token-expired,refresh-token-reused}.error.ts`
- `apps/api/src/modules/user/user.module.ts`
- `apps/api/src/modules/user/domain/{entities/user.entity.ts,enums/user-role.enum.ts,enums/user-status.enum.ts,repositories/user.repository.ts}`
- `apps/api/src/modules/user/application/{use-cases/create-user/create-user.use-case.ts,use-cases/find-user-by-email/find-user-by-email.use-case.ts,use-cases/find-user-by-id/find-user-by-id.use-case.ts,errors/email-already-in-use.error.ts,errors/username-already-in-use.error.ts}` (+ `create-user.use-case.spec.ts`)
- `apps/api/src/modules/user/infrastructure/database/prisma/{mappers/prisma-user.mapper.ts,repositories/prisma-user.repository.ts}`
- `apps/api/src/modules/identity/identity.module.ts`
- `apps/api/src/modules/identity/domain/{entities/identity.entity.ts,repositories/identity.repository.ts}`
- `apps/api/src/modules/identity/application/{use-cases/create-identity/create-identity.use-case.ts,use-cases/find-identity-by-provider-and-user-id/find-identity-by-provider-and-user-id.use-case.ts,errors/identity-already-in-use.error.ts,errors/provider-already-linked-error.ts}`
- `apps/api/src/modules/identity/infrastructure/database/prisma/{mappers/prisma-identity.mapper.ts,repositories/prisma-identity.repository.ts}`
- `apps/api/src/modules/refresh-token-session/refresh-token-session.module.ts`
- `apps/api/src/modules/refresh-token-session/domain/{entities/refresh-token-session.entity.ts,repositories/refresh-token-session.repository.ts}`
- `apps/api/src/modules/refresh-token-session/application/{errors/refresh-token-session-not-found.error.ts,use-cases/**}`
- `apps/api/src/modules/refresh-token-session/infrastructure/database/prisma/{mappers/prisma-refresh-token-session.mapper.ts,repositories/prisma-refresh-token-session.repository.ts}` (+ `.spec.ts`)

### Backend — Infraestrutura Compartilhada, Autorização, Audit & Outbox

- `apps/api/src/main.ts`, `apps/api/src/app.module.ts`, `apps/api/package.json`
- `apps/api/src/shared/application/authorization/**` (erros, `parse-access-token-claims.ts`, protocolos e tipos)
- `apps/api/src/shared/application/{cryptography/protocols/**,database/protocols/transaction-manager.protocol.ts,realtime/protocols/realtime-publisher.protocol.ts}`
- `apps/api/src/shared/domain/{errors/application.error.ts,errors/domain.error.ts,enums/**,federation/federation-visibility.policy.ts,protocols/{clock,random}.protocol.ts,types/json.type.ts}`
- `apps/api/src/shared/infrastructure/cryptography/**` (`argon2`, `crypto`, `crypto-token-hash`, `jwt`, `auth-token.service`, `cryptography.module`)
- `apps/api/src/shared/infrastructure/database/**` (`database.module.ts`, `prisma.service.ts`, `prisma-transaction-manager.service.ts` + specs)
- `apps/api/src/shared/infrastructure/env/**` (`env.schema.ts`, `nest-env-config.ts`, `env-config.protocol.ts`, `env.module.ts` + `env.schema.spec.ts`)
- `apps/api/src/shared/infrastructure/http/**` (`security.module.ts`, `application-error.filter.ts`, `jwt-auth.guard.ts`, `federation-role.guard.ts`, `default-federation-access-checker.adapter.ts`, `create-global-validation-pipe.ts`, decorators, tipos + specs)
- `apps/api/src/shared/infrastructure/{random/crypto-random.adapter.ts,time/system-clock.adapter.ts,shared-kernel.module.ts}`
- `apps/api/src/shared/infrastructure/realtime/**` (`realtime.module.ts`, `in-process-realtime-publisher.adapter.ts`, `redis-io.adapter.ts`, `ws-rate-limiter.service.ts` + specs)
- `apps/api/src/modules/federation/infrastructure/authorization/{federation-access.module.ts,prisma-federation-access-checker.adapter.ts}` (+ `.spec.ts`)
- `apps/api/src/modules/audit/**` (entidade, repositório, DTO, use cases, mapper, repo Prisma + repo spec)
- `apps/api/src/modules/outbox/**` (entidade, enum, repositório, use case, `outbox-relay.service.ts`, mapper, repo Prisma + specs)
- `apps/api/src/utils/replace.ts`

### Frontend — Autenticação, Sessão & Proxy

- `apps/web/proxy.ts`
- `apps/web/providers/auth-provider.tsx`
- `apps/web/store/auth.store.ts`
- `apps/web/hooks/use-auth-actions.ts`
- `apps/web/lib/api.ts` (+ `api.test.ts`)
- `apps/web/lib/auth.api.ts`
- `apps/web/app/(auth)/login/{page.tsx,_components/login-form.tsx}`
- `apps/web/app/(auth)/signup/{page.tsx,_components/create-user-form.tsx}`
- `apps/web/app/layout.tsx`, `apps/web/next.config.ts`, `apps/web/package.json`

### Banco de Dados, Migrações & Testes de Integração

- `packages/database/prisma/schema.prisma` (linhas 1–999 integralmente)
- `packages/database/prisma.config.ts`, `packages/database/src/index.ts`
- Todas as 14 migrações em `packages/database/prisma/migrations/*/migration.sql`
- `apps/api/test/database-constraints.e2e-spec.ts` (linhas 1–2409 integralmente)
- `apps/api/test/app.e2e-spec.ts`

### Documentos & Regras Cruzados

- `docs/ai/produto-e-dominio.md`, `docs/ai/catalogo-de-regras.md`, `docs/adr/0001-*.md`, `docs/adr/0006-*.md`
- `.agents/rules/{core-invariants,seguranca-de-aplicacao,contratos-de-api,observabilidade-e-erros,consistencia-e-concorrencia,migracoes-e-schema,tempo-dinheiro-e-unidades}.md`

---

## 2. Conformidades & Pontos Fortes Verificados

Antes dos achados, vale registrar o que já está sólido nesta camada:

- **`PLT-TIM-01` (100% conforme no schema):** todas as colunas `DateTime` dos 22 models de `schema.prisma` usam `@db.Timestamptz(3)` e a migração `20261213171000` converteu corretamente as colunas legadas com `AT TIME ZONE 'UTC'`.
- **`PLT-TEN-01/02/03` (núcleo de guards):** `JwtAuthGuard` é `APP_GUARD` global (negado por padrão); `FederationRoleGuard` lê `federationId` exclusivamente de `request.params.federationId` (nunca do body) e devolve `404 FEDERATION_NOT_FOUND` para não-membros; todos os controllers escopados a federação aplicam `@RequireFederationMember()` ou `@FederationRoles(...)` corretamente.
- **`IDN-SES-01` (núcleo atômico):** `RefreshTokenUseCase` usa `revokeIfActive` (`updateMany` com `revokedAt: null`) dentro de transação e revoga toda a família **fora** da transação em caso de reuso/TOCTOU, garantindo que a revogação da família não sofra rollback ao lançar `RefreshTokenReusedError`.
- **`IDN-AUT-02` (projeção HTTP):** `AuthController` nunca retorna `password`, `tokenHash` nem `rawRefreshToken` no JSON; `GET /auth/me` faz projeção explícita sem `sessionId`.
- **`ValidationPipe` global:** `whitelist: true`, `forbidNonWhitelisted: true`, `transform: true` sem coerção implícita perigosa, com `code: 'VALIDATION_ERROR'` e `details` achatados.
- **Imutabilidade financeira e constraints da Onda 1–3:** triggers SQL (`ROW` + `STATEMENT`) em `financial_ledger_entries`, índices únicos parciais (`seasons`, `club_manager_tenures`, `federation_invites`, `draft_picks`, `draft_auction_lots`, etc.) e ótima cobertura em `database-constraints.e2e-spec.ts`.
- **Single-flight no frontend (`api.ts`):** deduplicação de `POST /auth/refresh` entre `AuthProvider`, interceptor HTTP e Socket.IO, preservando sessão em quedas transitórias de rede.

---

## 3. Achados Numerados (`A01-01`–`A01-24`)

### CRÍTICA

#### `A01-01` — Loop infinito `/app ↔ /login` com cookie `refresh_token` expirado/revogado/inválido

- **Severidade:** `CRÍTICA`
- **Camada:** `API + UI`
- **Regra(s):** `IDN-SES-01`, `IDN-SES-02`
- **Arquivos e linhas:**
  - `apps/api/src/modules/auth/infrastructure/http/controllers/auth.controller.ts:99-123`
  - `apps/web/proxy.ts:6-27`
  - `apps/web/providers/auth-provider.tsx:16-48`
- **Comportamento atual:**
  1. `proxy.ts:8` decide se o usuário tem sessão apenas por `req.cookies.has("refresh_token")` (sem validar assinatura/estado) e redireciona `/login` e `/signup` para `/app` sempre que o cookie existir (`lines 20-24`).
  2. Quando o cookie `refresh_token` existe no navegador mas está expirado, revogado (inclusive após detecção de reuso) ou desconhecido no banco, `AuthController.refresh()` (`lines 108-122`) lança `401` (`InvalidRefreshTokenError`, `RefreshTokenExpiredError`, `RefreshTokenReusedError`, `InactiveUserError`) **sem limpar o cookie `refresh_token` via `response.clearCookie(...)`**.
  3. Ao receber `401`, o front dispara `auth:session-expired` → `AuthProvider` faz `router.push("/login")` → `proxy.ts` ainda vê o cookie `refresh_token` presente → redireciona de volta para `/app` → **loop infinito** até o usuário apagar cookies manualmente.
  4. Adicionalmente, na carga inicial de `/app`, `AuthProvider:21-23` chama `refreshAccessTokenSingleFlight({ emitSessionExpiredOnFailure: false })`. Em páginas de `/app` que não disparam imediatamente uma chamada `api` (ex.: telas protótipo), o usuário fica preso em `/app` com `accessToken: null` sem ser redirecionado.
- **Comportamento esperado:**
  - `AuthController.refresh()` deve limpar o cookie `refresh_token` (mesmas flags `httpOnly`, `secure`, `sameSite`, `path`) sempre que falhar por erro terminal de autenticação (`401`).
  - `AuthProvider` deve redirecionar para `/login` quando a hidratação falhar com `401` estando em rota protegida (`/app/**`), somente após a limpeza efetiva do cookie (ou coordenado com `proxy.ts`).

---

#### `A01-02` — `proxy.ts` quebra em produção se Web e API estiverem em subdomínios distintos + `SameSite=Strict` bloqueia links externos de convite

- **Severidade:** `CRÍTICA`
- **Camada:** `API + UI`
- **Regra(s):** `IDN-SES-02`, `seguranca-de-aplicacao`
- **Arquivos e linhas:**
  - `apps/api/src/modules/auth/infrastructure/http/controllers/auth.controller.ts:46-54`
  - `apps/web/proxy.ts:8-18`
  - `apps/web/next.config.ts:1-13`
- **Comportamento atual:**
  - `setRefreshTokenCookie` define o cookie sem `domain` (host-only no host da API) e `apps/web/next.config.ts` não possui `rewrites` fazendo proxy da API sob a mesma origem. Em desenvolvimento local (`localhost:3000` e `localhost:3333`), navegadores compartilham cookies entre portas do mesmo host, ocultando o bug. Em produção com origens separadas (ex.: `app.thelegacy.gg` e `api.thelegacy.gg`), `proxy.ts` **nunca receberá o cookie `refresh_token`** → `hasSession` será sempre `false` → 100% dos usuários serão bloqueados em `/login` mesmo após autenticar com sucesso.
  - Além disso, com `sameSite: 'strict'`, qualquer usuário já logado que clicar em um link de convite (`/app/federations/join/[code]`) vindo do Discord, WhatsApp ou e-mail (navegação top-level cross-site) não enviará o cookie `refresh_token` na primeira requisição GET ao Next.js; `proxy.ts` interpretará como deslogado e redirecionará para `/login`.
- **Comportamento esperado:**
  - Adotar a arquitetura oficial de origem única definida na **Decisão 1 retificada** (Seção 6) e no **ADR 0007**: servir `web` e `api` sob a mesma origem na VM Oracle Cloud Always Free atrás do Caddy + DuckDNS (`/api/*` e `/api/socket.io` → `api:3001` removendo `/api`; todo o resto → `web:3000`), descartando rewrites do Next.js, com `sameSite: 'lax'` e parametrização por envs validadas (`COOKIE_SAME_SITE`, `COOKIE_DOMAIN`, `CORS_ORIGINS`, `TRUST_PROXY`) para não quebrar `proxy.ts` nem links externos de convite.

---

#### `A01-03` — Vulnerabilidade de Open Redirect no parâmetro `?redirect=` pós-autenticação

- **Severidade:** `CRÍTICA`
- **Camada:** `UI`
- **Regra(s):** `seguranca-de-aplicacao` (OWASP A01 / Navegador)
- **Arquivos e linhas:**
  - `apps/web/hooks/use-auth-actions.ts:31-36`
  - `apps/web/proxy.ts:13-17`
- **Comportamento atual:**
  - `use-auth-actions.ts:32-34` executa `const to = params.get("redirect") ?? "/app"; router.push(to);` sem nenhuma sanitização. URLs como `/login?redirect=https://attacker.tld` ou `/login?redirect=//attacker.tld` redirecionam o usuário autenticado para domínios externos (phishing).
  - Em `proxy.ts:16`, `url.searchParams.set("redirect", pathname)` descarta `req.nextUrl.search`, perdendo parâmetros de query da página originalmente acessada.
- **Comportamento esperado:**
  - Sanitizar `redirect` por função pura compartilhada exigindo rota interna relativa (`startsWith("/") && !startsWith("//") && !includes("\\") && !startsWith("/login") && !startsWith("/signup")`), com fallback para `"/app"`.
  - Preservar `pathname + req.nextUrl.search` em `proxy.ts`.

---

#### `A01-04` — `LoginForm` e `CreateUserForm` nunca renderizam o erro na UI (falha silenciosa total) e permitem duplo submit

- **Severidade:** `CRÍTICA`
- **Camada:** `UI`
- **Regra(s):** `contratos-de-api`, `estados-de-interface`
- **Arquivos e linhas:**
  - `apps/web/app/(auth)/login/_components/login-form.tsx:31, 42-60, 62-215`
  - `apps/web/app/(auth)/signup/_components/create-user-form.tsx:52, 70-88, 90-387`
- **Comportamento atual:**
  - Ambos os formulários possuem `const [error, setError] = useState<string | null>(null)` e chamam `setError(...)` no bloco `catch`, **mas nunca renderizam `{error}` em lugar nenhum do JSX**. Credenciais inválidas (`401`), e-mail/username duplicados (`409`), rate limit (`429`) ou erro de servidor (`500`) falham em silêncio absoluto.
  - Nenhum botão de submit usa `formState.isSubmitting` para desabilitar ou indicar carregamento (permite múltiplos cliques disparando requisições simultâneas).
  - O tratamento de erro inspeciona apenas `status` (`401`/`409`/`429`) em vez de ramificar por `code` (`INVALID_CREDENTIALS`, `EMAIL_ALREADY_IN_USE`, `USERNAME_ALREADY_IN_USE`, `VALIDATION_ERROR`), não trata erros não-Axios (ex.: falha inesperada) e no cadastro não diferencia conflito de e-mail vs conflito de username.
- **Comportamento esperado:**
  - Exibir banner de erro com `role="alert"` mapeado por `error.response?.data?.code`, apontar erros de campo (`setError('email' | 'username', ...)`) quando aplicável, tratar erros de rede/timeout e bloquear duplo submit com estado de carregamento.

---

#### `A01-05` — Ausência de rate limiting HTTP, ausência de `helmet` e `trust proxy: true` irrestrito (IP spoofável)

- **Severidade:** `CRÍTICA`
- **Camada:** `API`
- **Regra(s):** `seguranca-de-aplicacao` (OWASP A07 / Navegador)
- **Arquivos e linhas:**
  - `apps/api/src/main.ts:13-25`
  - `apps/api/src/modules/auth/infrastructure/http/controllers/auth.controller.ts:57-140`
  - `apps/api/package.json:23-47`
- **Comportamento atual:**
  - Nenhum endpoint HTTP possui rate limit (`POST /auth/login`, `POST /auth/register`, `POST /auth/refresh`, `POST /invites/:code/redeem`), deixando login aberto a brute-force/credential stuffing e cadastro/convites abertos a abuso automatizado. Apenas `WsRateLimiterService` existe para WebSockets.
  - `helmet` não está instalado nem aplicado em `main.ts` (sem headers de segurança padrão; Express expõe `X-Powered-By: Express`).
  - `app.set('trust proxy', true)` (`main.ts:19`) confia em qualquer cabeçalho `X-Forwarded-For` enviado diretamente pelo cliente, permitindo falsificar `@Ip()` em `refresh_tokens_sessions`, `audit_logs` e burlar qualquer futuro rate limit por IP.
  - `app.useBodyParser('json', { limit: '5mb' })` (`main.ts:13`) libera payloads JSON de 5 MB globalmente, inclusive para rotas públicas de autenticação.
- **Comportamento esperado:**
  - Aplicar `helmet` em `main.ts`; substituir `trust proxy: true` por valor configurável via `EnvConfig` (ex.: `0` em dev, `1` ou CIDR do reverse proxy em prod); ativar rate limit HTTP por IP e por conta/chave nos endpoints críticos (preferencialmente `@nestjs/throttler` com backend Redis — ver Dúvida #5); reduzir limite global de body JSON reservando 5 MB apenas onde necessário.

---

### ALTA

#### `A01-06` — Ausência de filtro global `@Catch()` (erros não-`ApplicationError` quebram o envelope) e ausência total de `correlationId` HTTP/CLS

- **Severidade:** `ALTA`
- **Camada:** `API`
- **Regra(s):** `contratos-de-api`, `observabilidade-e-erros`, `seguranca-de-aplicacao` (A09)
- **Arquivos e linhas:**
  - `apps/api/src/shared/infrastructure/http/filters/application-error.filter.ts:1-44`
  - `apps/api/src/shared/infrastructure/database/database.module.ts:14-25`
  - `apps/api/src/modules/audit/application/use-cases/record-audit-log/record-audit-log.use-case.ts:52`
  - `apps/api/src/modules/outbox/application/use-cases/enqueue-outbox-event/enqueue-outbox-event.use-case.ts:47`
- **Comportamento atual:**
  - `ApplicationErrorFilter` tem `@Catch(ApplicationError)`: qualquer erro inesperado, erro Prisma (`P2002`, `P2025`, timeout) ou `HttpException` nativa (404 de rota, 413 payload grande, 400 JSON malformado) cai no filtro padrão do NestJS e devolve payload fora do contrato (sem `code`, sem `correlationId`).
  - `ClsModule.forRoot` em `database.module.ts:14-16` não lê nem gera `x-correlation-id`; nenhuma resposta HTTP retorna `x-correlation-id`; nenhum erro inesperado é logado na borda com `correlationId`/`userId`/`federationId`; e `RecordAuditLogUseCase`/`EnqueueOutboxEventUseCase` gravam `correlationId: null` na maioria absoluta dos fluxos HTTP porque dependem de passagem manual.
- **Comportamento esperado:**
  - Configurar `ClsModule` com `generateId: true` + `idGenerator` lendo `x-correlation-id` (validado/limitado) e devolvendo o cabeçalho na resposta.
  - Evoluir o filtro global para `@Catch()`, preservando envelope `{ statusCode, error, code, message, correlationId, details? }` para `ApplicationError`, `HttpException` (incluindo `ValidationPipe`) e fallback `500 INTERNAL_SERVER_ERROR` com log único estruturado na borda (sem expor stack/SQL).
  - Ler `correlationId` do CLS como fallback automático em `RecordAuditLogUseCase` e `EnqueueOutboxEventUseCase`.

---

#### `A01-07` — `env.schema.ts` permite desativar `secure: true` por typo em `NODE_ENV`, aceita segredos/URLs vazios e mantém `REFRESH_TOKEN_SECRET` como código morto

- **Severidade:** `ALTA`
- **Camada:** `API`
- **Regra(s):** `IDN-SES-02`, `core-invariants` §4, `seguranca-de-aplicacao`
- **Arquivos e linhas:**
  - `apps/api/src/shared/infrastructure/env/schema/env.schema.ts:3-14`
  - `apps/api/src/modules/auth/infrastructure/http/controllers/auth.controller.ts:48, 137`
  - `apps/api/src/shared/infrastructure/cryptography/services/auth-token.service.ts:41-54`
- **Comportamento atual:**
  - `NODE_ENV: z.string().default('development')` aceita valores arbitrários como `"prod"` ou `"Production"`. Como `AuthController` checa `getNodeEnv() === 'production'`, qualquer variação desativa silenciosamente `secure: true` no cookie `refresh_token`.
  - `ACCESS_TOKEN_SECRET`, `REFRESH_TOKEN_SECRET`, `DATABASE_URL` e `WEB_URL` aceitam string vazia `""` ou valores triviais; `API_PORT`, `ACCESS_TOKEN_EXPIRES_IN_MS` e `REFRESH_TOKEN_EXPIRES_IN_MS` aceitam `0` ou números negativos (inclusive `""` coagido para `0`).
  - `REFRESH_TOKEN_SECRET` e os métodos `createRefreshToken` / `verifyRefreshToken` em `AuthTokenService` são **código morto** (nunca usados fora de testes), pois o refresh token é uma string opaca de 64 bytes hasheada com SHA-256 simples em `CryptoTokenHashAdapter`.
- **Comportamento esperado:**
  - Tipar `NODE_ENV` como `z.enum(['development', 'test', 'production'])`, exigir `.min(1)` / `.url()` em URLs, `.int().min(1).max(65535)` em `API_PORT`, `.int().positive()` nas durações e `.min(32)` nos segredos (pelo menos fora de `test`).
  - Remover `REFRESH_TOKEN_SECRET` / métodos mortos ou promovê-lo a chave HMAC-SHA256 (pepper) no `CryptoTokenHashAdapter`. _(Ver Dúvida #3.)_

---

#### `A01-08` — Falta de normalização case-insensitive (`email`/`username`), corrida `P2002` virando `500` e divergência de validação UI vs API no cadastro

- **Severidade:** `ALTA`
- **Camada:** `Domínio + API + Banco`
- **Regra(s):** `fonte-unica-de-regras`, `consistencia-e-concorrencia`, `seguranca-de-aplicacao`
- **Arquivos e linhas:**
  - `apps/api/src/modules/user/application/use-cases/create-user/create-user.use-case.ts:22-48`
  - `apps/api/src/modules/auth/application/use-cases/local-login/local-login.use-case.ts:30-35`
  - `apps/api/src/modules/auth/infrastructure/http/dtos/local-register-request.dto.ts:10-28`
  - `apps/web/app/(auth)/signup/_components/create-user-form.tsx:18-33`
  - `packages/database/prisma/schema.prisma:14-16`
- **Comportamento atual:**
  - `email` e `username` não são normalizados (`trim`/`toLowerCase`) no cadastro nem no login, e o PostgreSQL tem apenas `@unique` case-sensitive. É possível criar duas contas para `Castolo@TheLegacy.gg` e `castolo@thelegacy.gg`, e tentar logar com caixa diferente falha com `401`.
  - `CreateUserUseCase` verifica `findByEmail` e `findByUsername` antes de `create()` sem capturar conflito de unicidade `P2002` do PostgreSQL em corrida paralela → 2ª requisição estoura `500` em vez de `409 EMAIL_ALREADY_IN_USE` / `USERNAME_ALREADY_IN_USE`.
  - Divergências DTO vs Zod: `CreateUserForm` exige `name` com `min(4)`, enquanto `LocalRegisterRequestDto` não impõe `@MinLength` nem `@MaxLength` em `name`, não impõe `@MaxLength` em `email`, aceita espaços puros (`"    "`) em `name` e `username`, e não valida formato permitido de `username` (ex.: `^[a-zA-Z0-9._-]+$`).
- **Comportamento esperado:**
  - Normalizar `email` (`trim().toLowerCase()`) e `username` (`trim()`, padrão de caracteres e unicidade case-insensitive via índice funcional `UNIQUE (lower(email))` e `UNIQUE (lower(username))`).
  - Alinhar limites exatos de `name`, `email`, `username` e `password` entre Zod e DTO.
  - Traduzir `P2002` na camada de persistência para `EmailAlreadyInUseError` / `UsernameAlreadyInUse`.

---

#### `A01-09` — Hash Argon2 da senha duplicado em `users.password` e `identities.providerId` (com índice único B-tree sobre hashes)

- **Severidade:** `ALTA`
- **Camada:** `Domínio + Banco`
- **Regra(s):** `IDN-AUT-02`, `fonte-unica-de-regras`, `core-invariants` §4
- **Arquivos e linhas:**
  - `apps/api/src/modules/auth/application/use-cases/local-register/local-register.use-case.ts:31-38`
  - `apps/api/src/modules/auth/application/use-cases/local-login/local-login.use-case.ts:36-46`
  - `apps/api/src/modules/user/application/use-cases/create-user/create-user.use-case.ts:37-48`
  - `apps/api/src/shared/infrastructure/cryptography/adapters/argon2.adapter.ts:9-11`
  - `packages/database/prisma/schema.prisma:17, 45-58`
- **Comportamento atual:**
  - `CreateUserUseCase` gera o hash Argon2, grava em `users.password` e retorna a entidade `User` contendo `password` para `LocalRegisterUseCase`, que copia o mesmo hash para `identities.providerId` (`provider = 'LOCAL'`).
  - No login (`local-login.use-case.ts:41-44`), a verificação usa exclusivamente `identity.providerId`, deixando `users.password` como cópia morta sujeita a dessincronização futura (ex.: ao implementar troca/recuperação de senha).
  - O índice `@@unique([provider, providerId])` em `identities` indexa hashes Argon2 completos na árvore B-tree.
  - `users.password` é `NOT NULL`, o que bloqueará cadastros futuros puramente via OAuth (Google/Discord).
  - `Argon2Adapter.compare` não trata exceção de hash malformado (retornaria 500 em vez de `false`).
- **Comportamento esperado:**
  - Definir uma única fonte de verdade para credencial local (ex.: `users.password` nullable e `identities.providerId = normalizedEmail` para `LOCAL`, ou mover senha exclusivamente para `identities` removendo `users.password`) e proteger `Argon2Adapter.compare` contra hashes inválidos. _(Ver Dúvida #3.)_

---

#### `A01-10` — Usuários `SUSPENDED` ou `DELETED` mantêm acesso via JWT válido; `RefreshTokenUseCase` não revoga sessão de usuário inativo

- **Severidade:** `ALTA`
- **Camada:** `API + Domínio`
- **Regra(s):** `IDN-DEL-01`, `PLT-TEN-01`, `seguranca-de-aplicacao`
- **Arquivos e linhas:**
  - `apps/api/src/shared/infrastructure/http/guards/jwt-auth.guard.ts:34-70`
  - `apps/api/src/modules/federation/infrastructure/authorization/prisma-federation-access-checker.adapter.ts:16-45`
  - `apps/api/src/modules/auth/application/use-cases/refresh-token/refresh-token.use-case.ts:82-88`
  - `apps/api/src/modules/auth/infrastructure/http/controllers/auth.controller.ts:144-158`
- **Comportamento atual:**
  - `PrismaFederationAccessChecker.findMembership` consulta o PostgreSQL em toda rota de federação, mas seleciona apenas colunas de `federation_members` sem verificar `user.status === 'ACTIVE'` (nem o status da federação). Um usuário suspenso ou soft-deleted continua executando mutações (financeiro, draft, onboarding, elenco) até a expiração do access token.
  - `GET /auth/me` devolve os claims estáticos do JWT sem consultar o estado atual do usuário no banco (mesmo que o nome/role tenha mudado ou a conta tenha sido suspensa/excluída).
  - Em `RefreshTokenUseCase:86-88`, detectar `user.status !== UserStatus.ACTIVE` lança `InactiveUserError` (`401`) sem revogar a sessão nem a família de tokens.
  - Não existe caso de uso/endpoint de soft-delete de usuário (`IDN-DEL-01`), embora `deletedAt` e as FKs `ON DELETE RESTRICT` já estejam no banco.
- **Comportamento esperado:**
  - Validar `user.status === 'ACTIVE'` dentro de `PrismaFederationAccessChecker` (join na mesma query, sem round-trip adicional) e em `GET /auth/me`.
  - Revogar sessões ativas do usuário quando suspenso/excluído (e revogar a sessão/família quando `RefreshTokenUseCase` detectar conta inativa). _(Ver Dúvida #5.)_

---

#### `A01-11` — `OutboxRelayService`: transação aberta durante I/O externo, crash de lote em erro sem mensagem, backoff sem jitter e acúmulo infinito de 21+ `eventType`s `PENDING`

- **Severidade:** `ALTA`
- **Camada:** `Domínio + Infra + Banco`
- **Regra(s):** `consistencia-e-concorrencia`, `AUC-RT-01`, `contratos-de-api`
- **Arquivos e linhas:**
  - `apps/api/src/modules/outbox/application/services/outbox-relay.service.ts:64-135`
  - `apps/api/src/modules/outbox/domain/entities/outbox-event.entity.ts:171-180`
  - `apps/api/src/modules/outbox/infrastructure/database/prisma/repositories/prisma-outbox-event.repository.ts:24-88`
  - `packages/database/prisma/schema.prisma:100-118`
- **Comportamento atual:**
  1. **I/O externo dentro da transação SQL:** `flushRegistered` mantém uma única transação Prisma (`FOR UPDATE SKIP LOCKED`) aberta enquanto executa `await handler(event)` para até 50 eventos sequencialmente (`lines 82-128`). Se um evento avançado demorar ou estourar `DEFAULT_TRANSACTION_TIMEOUT_MS` (30s) ou falhar no commit, todos os eventos anteriores já despachados sofrem rollback para `PENDING` e são duplicados.
  2. **Crash de lote por `error.message` vazio:** se um handler lançar `new Error()` (mensagem vazia `""`), `event.markFailed("", retryAt)` lança `DomainError('INVALID_OUTBOX_ERROR_MESSAGE')` dentro do `catch` (`line 113`), derrubando a transação inteira e revertendo todos os eventos já processados do lote.
  3. **Backoff sem jitter:** `1_000 * 2 ** nextAttempt` (`line 108`) sem jitter aleatório (injetado via `Random`).
  4. **Acúmulo permanente de eventos `PENDING` sem handler:** 22+ `eventType`s são gravados em `outbox_events` (deploy, convites, onboarding, finanças, elenco), mas **apenas `'DraftRoomUpdated'`** registra handler no `OutboxRelayService`. Os demais permanecem `PENDING` indefinidamente, degradando o índice `outbox_events_status_availableAt_idx` no polling de 3 em 3 segundos.
  5. **Ordenação não determinística e índice subótimo:** `claimPendingForRelay` e `findPending` ordenam apenas por `"createdAt" ASC` sem tie-breaker `"id" ASC`; e não existe índice parcial `WHERE status = 'PENDING'` cobrindo `("eventType", "availableAt", "createdAt", id)`.
- **Comportamento esperado:**
  - Normalizar mensagem de erro no `catch` (`message.trim() || 'Erro desconhecido no processamento do outbox'`); adicionar jitter determinístico via `Random`; incluir desempate `"id" ASC`; criar índice parcial para `PENDING`; evitar manter transação longa aberta durante handlers externos (ou processar/comitar por evento com timeout controlado); e definir destino dos 21+ eventos sem consumidor. _(Ver Dúvida #4.)_

---

#### `A01-12` — `audit_logs` é mutável no PostgreSQL e tabelas das Fases 0–1 não têm `CHECK` constraints de domínio (aceitando inclusive `role = 'MEMBER'` maiúsculo)

- **Severidade:** `ALTA`
- **Camada:** `Banco`
- **Regra(s):** `PLT-AUD-01`, `IDN-DEL-01`, `fonte-unica-de-regras`, `migracoes-e-schema`
- **Arquivos e linhas:**
  - `packages/database/prisma/migrations/20261206222903_add_audit_logs_and_outbox_events/migration.sql:1-55`
  - `packages/database/prisma/migrations/20261207023855_add_federation_core_and_opt_snapshots/migration.sql:1-423`
  - `packages/database/prisma/schema.prisma:12-119, 148-303, 444-570`
  - `apps/api/test/database-constraints.e2e-spec.ts:182, 389`
- **Comportamento atual:**
  - Diferente de `financial_ledger_entries`, `audit_logs` **não possui trigger SQL impedindo `UPDATE`/`DELETE`/`TRUNCATE`**, permitindo adulteração ou perda da trilha de auditoria (`PLT-AUD-01`).
  - Faltam `CHECK` constraints nas tabelas criadas nas Fases 0 e 1:
    - `users`: `role IN ('USER', 'ADMIN')`, `status IN ('ACTIVE', 'SUSPENDED', 'DELETED')`, ciclo de vida `("status" = 'DELETED') = ("deletedAt" IS NOT NULL)`;
    - `identities`: `provider IN ('LOCAL', 'GOOGLE', 'DISCORD')`;
    - `refresh_tokens_sessions`: `"expiresAt" > "createdAt"`, `"revokedAt" IS NULL OR "revokedAt" >= "createdAt"`;
    - `audit_logs`: `char_length(trim("action")) >= 1`, `entityType`, `entityId` não vazios;
    - `outbox_events`: `status IN ('PENDING', 'PROCESSED', 'FAILED')`, `attempts >= 0`, ciclo de vida `("status" = 'PROCESSED') = ("processedAt" IS NOT NULL)`;
    - `federation_members`: `role IN ('owner', 'admin', 'commissioner', 'member')`, `status`, `bindingOrigin`, `waitlistPosition >= 1`;
    - `federation_invites`: `kind IN ('general', 'club_locked', 'staff')`, `targetRole IN ('owner', 'admin', 'commissioner', 'member')`, `version >= 1`;
    - `federations` (`visibility`, `status`, `clubAssignmentMode`, `planTier`), `seasons` (`status`, `launchMode`, `number >= 1`, `rulesVersion >= 1`), `competitions` (`kind`, `format`, `status`, `clubsCount >= 2`, `promotionSlots >= 0`, `relegationSlots >= 0`), `option_file_snapshots` (`platform`, `clubsCount >= 0`, `playersCount >= 0`).
  - **Evidência real no código:** `apps/api/test/database-constraints.e2e-spec.ts:182` e `:389` inserem `role: 'MEMBER'` e `targetRole: 'MEMBER'` em maiúsculo no PostgreSQL real — valor que `PrismaFederationAccessChecker` rejeita em runtime (espera `'member'`).
- **Comportamento esperado:**
  - Adicionar migração endurecendo `audit_logs` com triggers append-only (`ROW` + `STATEMENT` + `TRUNCATE`) e adicionando `CHECK` constraints em todas as tabelas listadas (além de corrigir as fixtures maiúsculas e cobrir os novos `CHECK`s em `database-constraints.e2e-spec.ts`).

---

#### `A01-13` — Vazamento de `pg.Pool` no shutdown, `$connect()` duplicado no `DatabaseModule` e vazamento de clientes Redis na falha de conexão do `RedisIoAdapter`

- **Severidade:** `ALTA`
- **Camada:** `Infra`
- **Regra(s):** `observabilidade-e-erros`
- **Arquivos e linhas:**
  - `apps/api/src/shared/infrastructure/database/prisma/prisma.service.ts:7-21`
  - `apps/api/src/shared/infrastructure/database/database.module.ts:30-45`
  - `apps/api/src/shared/infrastructure/realtime/adapters/redis-io.adapter.ts:34-65`
- **Comportamento atual:**
  - `PrismaService` cria `const pool = new Pool(...)` como variável local no construtor e não implementa `OnModuleDestroy`. Ao desligar a API (mesmo com `app.enableShutdownHooks()`), `$disconnect()` e `pool.end()` nunca são chamados, mantendo conexões abertas até timeout no PostgreSQL.
  - Em `DatabaseModule:38-44`, o `Proxy` do token `PrismaService` delega `onModuleInit` para `prismaReal`, fazendo o NestJS invocar `$connect()` duas vezes no boot (uma para `'PRISMA_REAL_CLIENT'` e outra para o proxy).
  - Em `RedisIoAdapter.connectToRedisIfConfigured`, `this.pubClient` e `this.subClient` só são atribuídos nas linhas 51–52 (após `await Promise.all([pubClient.connect(), subClient.connect()])`). Se `connect()` rejeitar, o `catch` chama `await this.disconnectRedis()`, que encontra ambos `null` e **vaza** os dois clientes `ioredis` locais com reconexão contínua em background.
- **Comportamento esperado:**
  - Guardar `private readonly pool: Pool` em `PrismaService` e implementar `async onModuleDestroy() { await this.$disconnect(); await this.pool.end(); }`.
  - No proxy de `DatabaseModule`, interceptar hooks de ciclo de vida NestJS (`onModuleInit`, `onModuleDestroy`, `onApplicationBootstrap`, `beforeApplicationShutdown`, `onApplicationShutdown`) retornando `undefined` para que apenas `'PRISMA_REAL_CLIENT'` execute o ciclo de vida.
  - No `RedisIoAdapter`, atribuir `this.pubClient` / `this.subClient` antes do `connect()` (ou encerrar explicitamente as instâncias locais no `catch`).

---

### MÉDIA

#### `A01-14` — `revokeAllByFamilyId` e `LogoutUseCase` sobrescrevem `revokedAt` originais e aceitam `Partial<RefreshTokenSession>` direto no Prisma

- **Severidade:** `MÉDIA`
- **Camada:** `Domínio + Infra`
- **Regra(s):** `IDN-SES-01`, `consistencia-e-concorrencia`, `seguranca-de-aplicacao`
- **Arquivos e linhas:**
  - `apps/api/src/modules/refresh-token-session/infrastructure/database/prisma/repositories/prisma-refresh-token-session.repository.ts:66-74`
  - `apps/api/src/modules/refresh-token-session/domain/repositories/refresh-token-session.repository.ts:11-14`
  - `apps/api/src/modules/auth/application/use-cases/logout/logout.use-case.ts:19-30`
  - `apps/api/src/modules/refresh-token-session/application/use-cases/revoke-refresh-token-session/revoke-refresh-token-session.use-case.ts:17-32`
- **Comportamento atual:**
  - `revokeAllByFamilyId` faz `updateMany({ where: { familyId }, data })` sem `revokedAt: null`, apagando o carimbo forense original de tokens anteriormente rotacionados/revogados na mesma família; e recebe `Partial<RefreshTokenSession>` passando direto para o `data` do Prisma (risco de mass assignment / acoplamento de domínio ao ORM).
  - `LogoutUseCase` faz duas consultas (`findByTokenHash` + `findById` dentro de `RevokeRefreshTokenSessionUseCase`) e depois `save()` sobrescrevendo todas as colunas e substituindo `revokedAt` mesmo em sessão já revogada.
  - Não existe índice em `(expiresAt)` nem rotina de expurgo de sessões expiradas/revogadas antigas.
- **Comportamento esperado:**
  - Alterar assinatura para `revokeAllByFamilyId(familyId: string, revokedAt: Date)` com `where: { familyId, revokedAt: null }` e `data: { revokedAt }`.
  - No `LogoutUseCase`, usar `revokeIfActive(session.id)` (1 atualização condicional sem sobrescrever `revokedAt` existente).
  - Planejar índice em `expiresAt` e limpeza periódica de sessões antigas.

---

#### `A01-15` — Timing side-channel de enumeração de e-mail no login e uso direto de `new Date()` / `randomUUID()` fora de `Clock`/`Random`

- **Severidade:** `MÉDIA`
- **Camada:** `Domínio + API`
- **Regra(s):** `IDN-AUT-01`, `AGENTS.md` inv. 7, `tempo-dinheiro-e-unidades`
- **Arquivos e linhas:**
  - `apps/api/src/modules/auth/application/use-cases/local-login/local-login.use-case.ts:30-48`
  - `apps/api/src/modules/user/domain/entities/user.entity.ts:36-46`
  - `apps/api/src/modules/identity/domain/entities/identity.entity.ts:21-26`
  - `apps/api/src/modules/refresh-token-session/domain/entities/refresh-token-session.entity.ts:24-31, 90-102`
  - `apps/api/src/modules/user/application/use-cases/create-user/create-user.use-case.ts:40-44`
  - `apps/api/src/modules/identity/application/use-cases/create-identity/create-identity.use-case.ts:36-39`
  - `apps/api/src/modules/refresh-token-session/application/use-cases/create-refresh-token-session/create-refresh-token-session.use-case.ts:33-42`
- **Comportamento atual:**
  - `LocalLoginUseCase` retorna imediatamente (sem executar Argon2) quando `user` ou `identity` não existe, criando diferença mensurável de latência (~2ms vs ~50–150ms) que permite enumerar e-mails cadastrados por tempo de resposta.
  - `CreateUserUseCase`, `CreateIdentityUseCase` e `CreateRefreshTokenSessionUseCase` delegam geração de `id`, `familyId`, `createdAt` e `updatedAt` aos defaults `new Date()` e `randomUUID()` das entidades, em vez de injetar `Clock` e `Random`.
- **Comportamento esperado:**
  - Executar `hashProvider.compare(password, DUMMY_ARGON2_HASH)` quando usuário/identidade não existir para equalizar o tempo de resposta em `LocalLoginUseCase`.
  - Injetar `Clock` e `Random` em `CreateUserUseCase`, `CreateIdentityUseCase` e `CreateRefreshTokenSessionUseCase` (incluindo `id` e `familyId`).

---

#### `A01-16` — Corrida `logout()` × `refreshAccessTokenSingleFlight()`, `role` descartada em `AuthUser`, fronteira de `isTokenExpired`, `authApi` sem timeout e 401 ruidoso em rotas públicas

- **Severidade:** `MÉDIA`
- **Camada:** `UI`
- **Regra(s):** `IDN-SES-01`, `contratos-de-api`, `tempo-dinheiro-e-unidades`
- **Arquivos e linhas:**
  - `apps/web/hooks/use-auth-actions.ts:7-22`
  - `apps/web/lib/api.ts:50-85`
  - `apps/web/lib/auth.api.ts:1-28`
  - `apps/web/store/auth.store.ts:4-85`
  - `apps/web/providers/auth-provider.tsx:16-36`
- **Comportamento atual:**
  - **Ressurreição pós-logout:** se `logout()` executar `clearAuth()` enquanto há um `refreshAccessTokenSingleFlight()` em voo, a resolução tardia da promessa chama `setAccessToken(accessToken)` e restaura a sessão em memória.
  - **`role` descartada:** `AuthUser` / `JwtPayload` (`auth.store.ts`) e `AuthResponse` (`auth.api.ts`) omitem `role: 'USER' | 'ADMIN'` retornado pelo backend.
  - **Fronteira de expiração inconsistente:** `isAuthenticated()` testa `exp * 1000 > Date.now()`, enquanto `isTokenExpired()` testa `exp * 1000 < Date.now()` — no milissegundo exato da expiração ambos retornam `false`.
  - **`authBase` sem `timeout` + `authApi.refresh()` perigoso:** `auth.api.ts` não configura `timeout` (pode ficar pendurado indefinidamente) e expõe `authApi.refresh()` fora do single-flight (armadilha para `REFRESH_TOKEN_REUSED`).
  - **401 ruidoso em rotas públicas:** `AuthProvider` (montado no `RootLayout`) dispara `POST /auth/refresh` inclusive em `/login` e `/signup`, gerando 401 no console/rede a cada acesso deslogado.
- **Comportamento esperado:**
  - Introduzir contador de geração (`authEpoch`) incrementado em `clearAuth()`/`setAuth()` para descartar respostas obsoletas de refresh em voo; incluir `role` em `AuthUser`/`AuthResponse`; alinhar `isTokenExpired()` para `<=`; configurar `timeout: 10_000` em `authBase` e remover `authApi.refresh()` direto (ou delegar ao single-flight); pular hidratação automática em rotas guest-only (`/login`, `/signup`) ou quando não aplicável.

---

#### `A01-17` — `next.config.ts` com `ignoreBuildErrors: true`, violações de convenção/acessibilidade e elementos falsos/mortos em `/login` e `/signup`

- **Severidade:** `MÉDIA`
- **Camada:** `UI`
- **Regra(s):** `core-invariants` §1, `estados-de-interface`, `frontend-nextjs-ui`
- **Arquivos e linhas:**
  - `apps/web/next.config.ts:7-11`
  - `apps/web/app/(auth)/login/page.tsx:24-103, 152, 169`
  - `apps/web/app/(auth)/login/_components/login-form.tsx:28, 76-152`
  - `apps/web/app/(auth)/signup/page.tsx:10-14`
  - `apps/web/app/(auth)/signup/_components/create-user-form.tsx:50, 100-355`
- **Comportamento atual:**
  - `next.config.ts:8-10` define `typescript: { ignoreBuildErrors: true }`, ocultando erros de tipo no `next build`.
  - `LoginForm` e `CreateUserForm` usam `export default` (proibido em componentes fora de arquivos de rota Next.js) e invocam `useSearchParams()` (via `useAuthActions`) sem `<Suspense>` boundary em `login/page.tsx` e `signup/page.tsx`.
  - Botões **"Discord"** e **"Google"** em `/login` e `/signup` são botões mortos (`type="button"` sem `onClick`); links de **Termos de Uso** e **Política de Privacidade** apontam para `href="#"`.
  - `login/page.tsx` exibe métricas fictícias hardcoded (`14.285`, `942`, `58.419`, `134.802`), selo `"Ao vivo"` falso, termo legado `"Comunidades Criadas"` (em vez de _"Federações"_), placeholder `"TIME_A X TIME_B"`, e tanto `/login` quanto `/signup` dependem de imagens externas efêmeras (`lh3.googleusercontent.com/aida-public/...`).
  - Acessibilidade: `<Label>` dos inputs não possuem `htmlFor` pareado com `id`, faltam `type="email"` e `autoComplete` (`email`, `username`, `name`, `current-password`, `new-password`).
- **Comportamento esperado:**
  - Remover `ignoreBuildErrors: true`; migrar para named exports + `<Suspense>`; corrigir `htmlFor`/`id`/`type`/`autoComplete`; hospedar imagens localmente; atualizar copy para _"Federações"_ e resolver botões OAuth, links legais e métricas de `/login` conforme decisão de produto. _(Ver Dúvida #2.)_

---

#### `A01-18` — `WsRateLimiterService` sem teto de memória sob flood de chaves e `AuditLogRepository` sem desempate determinístico nem paginação

- **Severidade:** `MÉDIA`
- **Camada:** `Infra + API`
- **Regra(s):** `contratos-de-api`, `observabilidade-e-erros`, `seguranca-de-aplicacao`
- **Arquivos e linhas:**
  - `apps/api/src/shared/infrastructure/realtime/adapters/ws-rate-limiter.service.ts:90-108`
  - `apps/api/src/modules/audit/infrastructure/database/prisma/repositories/prisma-audit-log.repository.ts:18-33`
  - `apps/api/src/modules/audit/application/use-cases/list-federation-audit-logs/list-federation-audit-logs.use-case.ts:14-35`
- **Comportamento atual:**
  - Em `WsRateLimiterService`, o bloco de limpeza em memória (`size > 5_000`) remove apenas buckets expirados; se chaves distintas forem criadas em alta taxa dentro de `windowMs` com Redis fora do ar, o `Map` cresce indefinidamente (risco de OOM). Além disso, falhas em `redisClient.eval` (`line 94`) são engolidas sem log.
  - `PrismaAuditLogRepository.findManyByFederation` ordena apenas por `{ createdAt: 'desc' }` sem tie-breaker `{ id: 'desc' }`, e `ListFederationAuditLogsUseCase` não suporta cursor/paginação nem filtros por ação/entidade (fixo em `take: 1..50`).
- **Comportamento esperado:**
  - Evicção FIFO/LRU quando o mapa permanecer acima do limite após limpeza de expirados e log `warn` na falha de `eval` no Redis.
  - Adicionar `orderBy: [{ createdAt: 'desc' }, { id: 'desc' }]`, índice correspondente e suporte a cursor/filtros em `AuditLogRepository`.

---

#### `A01-19` — 3 índices redundantes no PostgreSQL e lacunas críticas na suíte E2E (`app.e2e-spec.ts` e `claimPendingForRelay`)

- **Severidade:** `MÉDIA`
- **Camada:** `Banco + Testes`
- **Regra(s):** `migracoes-e-schema`, `politica-de-testes`, `IDN-SES-01`, `IDN-SES-02`
- **Arquivos e linhas:**
  - `packages/database/prisma/schema.prisma:63, 75, 243, 245, 761-762`
  - `apps/api/test/app.e2e-spec.ts:1-48`
  - `apps/api/test/database-constraints.e2e-spec.ts:1-2409`
- **Comportamento atual:**
  - 3 índices redundantes no banco aumentam custo de escrita/storage sem benefício de leitura:
    1. `refresh_tokens_sessions`: `tokenHash @unique` + `@@index([tokenHash])` (`schema.prisma:63, 75`);
    2. `federation_members`: `@@unique([federationId, clubId])` + `@@index([federationId, clubId])` (`schema.prisma:243, 245`);
    3. `club_financial_accounts`: `@@index([federationId])` + `@@index([federationId, clubId])` (`schema.prisma:761-762`).
  - `apps/api/test/app.e2e-spec.ts` sobe o app sem `createGlobalValidationPipe()` e testa apenas 2 casos (`GET /auth/me` 401 e `POST /auth/refresh` 401), deixando sem E2E HTTP real o ciclo completo de registro, login, flags de cookie, rotação de refresh token, detecção de reuso com revogação de família, limpeza do cookie em erro, logout e `VALIDATION_ERROR` 400.
  - `database-constraints.e2e-spec.ts` não exercita `PrismaOutboxEventRepository.claimPendingForRelay` (`$queryRaw` + `FOR UPDATE SKIP LOCKED`) contra o PostgreSQL real.
- **Comportamento esperado:**
  - Dropar os 3 índices redundantes em migração de limpeza; ampliar `app.e2e-spec.ts` com `createGlobalValidationPipe()` cobrindo todo o ciclo HTTP de auth; adicionar testes de `claimPendingForRelay` e triggers de `audit_logs` em `database-constraints.e2e-spec.ts`.

---

### BAIXA

#### `A01-20` — Higiene técnica: typos em classes/tabela, ausência de `iss`/`aud` no JWT, guarda HTTP em `JwtAuthGuard`, `onDelete: SetNull` vs `Restrict` e metadata padrão Turborepo

- **Severidade:** `BAIXA`
- **Camada:** `API + Domínio + Banco + UI`
- **Regra(s):** `contratos-de-api`, `seguranca-de-aplicacao`, `IDN-DEL-01`
- **Arquivos e linhas:**
  - `apps/api/src/shared/application/cryptography/protocols/hasher.protocol.ts:1` (`HasheProvider` → typo de `HasherProvider`)
  - `apps/api/src/modules/identity/application/errors/identity-already-in-use.error.ts:3` (`IndetityAlreadyInUseError` → typo de `IdentityAlreadyInUseError`)
  - `apps/api/src/shared/infrastructure/cryptography/adapters/jwt.adapter.ts:10-20` (JWT assinado/verificado sem `iss` e `aud`)
  - `apps/api/src/shared/infrastructure/http/guards/jwt-auth.guard.ts:42` (assume `context.switchToHttp()` sem verificar `context.getType() === 'http'`)
  - `packages/database/prisma/schema.prisma:78, 293, 339, 365, 391, 414, 967` (`refresh_tokens_sessions` plural duplicado; colunas de revisor/executor usam `onDelete: SetNull` enquanto `createdByUserId`/`actorUserId` usam `Restrict`)
  - `apps/web/app/layout.tsx:18-21` (`title: "Create Turborepo"`, `description: "Generated by create turbo"`)
- **Comportamento atual:** Pequenos débitos de nomenclatura, endurecimento secundário de JWT/guard e metadados placeholder no root layout.
- **Comportamento esperado:** Padronizar nomes ao mexer nos respectivos módulos, adicionar `iss`/`aud` no `JwtAdapter`, checar `context.getType() !== 'http'` no `JwtAuthGuard`, e atualizar `metadata` de `apps/web/app/layout.tsx` (em conjunto com `A02`).

---

### 3.1 Adendo — Prontidão de Deploy (2026-12-24)

#### `A01-21` — Empacotamento de produção ausente (`Dockerfile`, `docker-compose.prod.yml`, `Caddyfile`, `@repo/database` em `devDependencies`, `migrate:deploy` e `output: 'standalone'`)

- **Severidade:** `ALTA`
- **Camada:** `Infra`
- **Regra(s):** `core-invariants`, `migracoes-e-schema`, `ADR 0007`
- **Arquivos e linhas:**
  - `apps/api/package.json:8-21, 54` (`"@repo/database": "workspace:*"` em `devDependencies`; sem script de migração para produção)
  - `packages/database/package.json:6-16` (`"main": "./src/index.ts"`, `"exports": { ".": "./src/index.ts" }`; `scripts` possui apenas `generate`, `push`, `migrate` = `prisma migrate dev` e `studio`, sem `prisma migrate deploy`)
  - `apps/web/next.config.ts:1-13` (lê `../../.env` na linha `5`, sem `output: 'standalone'`)
  - `apps/web/lib/api.ts:5-9, 59-64` e `apps/web/lib/draft-socket.ts:101-124` (`NEXT_PUBLIC_API_URL` fixado em tempo de build do Next.js)
  - `docker-compose.yml:1-59` (contém apenas ambiente de desenvolvimento `workspace`, `db` e `redis`; ausência de `apps/api/Dockerfile`, `apps/web/Dockerfile`, `docker-compose.prod.yml` e `Caddyfile`)
- **Comportamento atual:**
  - Não existem Dockerfiles de produção para `apps/api` e `apps/web`, nem `docker-compose.prod.yml` nem `Caddyfile`.
  - `@repo/database` está declarado em `devDependencies` de `apps/api/package.json:54` e exporta código-fonte TypeScript (`./src/index.ts`); em runtime isso faz a API depender de Node `>= 22.18` (type stripping nativo) e faz `pnpm deploy --prod` omitir o pacote.
  - `@repo/database` não possui script `prisma migrate deploy` para aplicar migrações de forma segura em produção.
  - `apps/web/next.config.ts` não habilita `output: 'standalone'` e o frontend fixa `NEXT_PUBLIC_API_URL` durante o build.
- **Comportamento esperado:**
  - Criar Dockerfiles multi-stage baseados em **`node:22-bookworm-slim` (`>= 22.18`, Debian slim / glibc — rejeitando Alpine para evitar limitações com libs nativas como `argon2` e Prisma)** compatíveis com `linux/arm64`.
  - Criar `docker-compose.prod.yml` e `Caddyfile` (com volumes persistentes `/data` e `/config` no Caddy para preservar certificados Let's Encrypt entre redeploys).
  - Mover `@repo/database` para `dependencies` em `apps/api/package.json` e adicionar script `migrate:deploy` (`prisma migrate deploy`) em `packages/database/package.json`, executado antes do start da API (`node dist/main`).
  - Habilitar `output: 'standalone'` em `apps/web/next.config.ts` e receber `NEXT_PUBLIC_API_URL` como `build-arg` no build do `web`.

---

#### `A01-22` — Binários `.opt` gravados em disco local sem volume persistente dedicado em produção

- **Severidade:** `ALTA`
- **Camada:** `Infra`
- **Regra(s):** `OPT-EXP-01`, `ADR 0006`, `ADR 0007`
- **Arquivos e linhas:**
  - `apps/api/src/modules/option-file/infrastructure/storage/local-option-file-binary.storage.ts:30-122` (`save`, `exists`, `read` em disco local via `envConfig.getOptStorageDir()`)
  - `apps/api/src/modules/option-file/domain/protocols/option-file-binary-storage.protocol.ts:6-10` (porta `OptionFileBinaryStorage`)
  - `apps/api/src/shared/infrastructure/env/schema/env.schema.ts:12` (`OPT_STORAGE_DIR` com default relativo `'./uploads/opt'`)
- **Comportamento atual:**
  - Os binários `.opt` são gravados no sistema de arquivos local em `OPT_STORAGE_DIR` (`./uploads/opt` por padrão). Sem volume persistente dedicado no container de produção, os arquivos se perdem a cada recriação/redeploy da API (além do acoplamento ao `cwd` e escrita não-atômica já registrados em `A03-07`).
- **Comportamento esperado:**
  - Montar volume persistente dedicado no `docker-compose.prod.yml` (ex.: `opt_data:/data/opt`) com `OPT_STORAGE_DIR=/data/opt` absoluto em produção.
  - Preservar a porta `OptionFileBinaryStorage` para adoção futura de adapter S3/Cloudflare R2 sem alterar casos de uso.

---

#### `A01-23` — Ausência de healthcheck HTTP (`GET /health`) e ausência de CI/CD (`.github/workflows`)

- **Severidade:** `MÉDIA`
- **Camada:** `API + Infra`
- **Regra(s):** `observabilidade-e-erros`, `politica-de-testes`, `fluxo-de-entrega`, `ADR 0007`
- **Arquivos e linhas:**
  - `apps/api/src/app.module.ts:22-49` (nenhum módulo ou controller de healthcheck registrado)
  - `.github/` (contém apenas `.github/modernize/`; pasta `.github/workflows/` inexistente)
- **Comportamento atual:**
  - A API não expõe endpoint público de verificação de saúde para `docker compose`, Caddy nem monitoramento externo (ex.: UptimeRobot / Better Stack).
  - Não existe workflow de CI/CD validando testes, lint e tipos em PR/merge nem automatizando o deploy na VM.
- **Comportamento esperado:**
  - Implementar `GET /health` público (`@Public()`) verificando conectividade com PostgreSQL e Redis (sem expor detalhes internos), acompanhado de testes automatizados.
  - Criar workflow em `.github/workflows/` executando `pnpm test`, `pnpm lint` e `pnpm check-types` em PR/merge (aproveitando minutos gratuitos ilimitados de GitHub Actions em repositório público) e job de deploy por SSH na VM executando `git pull`, build ARM64 nativo na própria VM, `docker compose -f docker-compose.prod.yml up -d --build` e `migrate:deploy` antes do start da API (o mesmo fluxo também funciona com repositório privado mediante deploy key somente leitura).

---

#### `A01-24` — Ausência de backup off-host do PostgreSQL (ledger) e Redis sem configuração de produção (`noeviction`)

- **Severidade:** `ALTA`
- **Camada:** `Banco + Infra`
- **Regra(s):** `AGENTS.md` inv. 1 (`FIN-LED-01`), `consistencia-e-concorrencia`, `ADR 0007`
- **Arquivos e linhas:**
  - `docker-compose.yml:16-48` (serviço `db` nas linhas `16-33` sem rotina de backup externo; serviço `redis` na linha `38` configurado apenas com `["redis-server", "--appendonly", "yes"]`, sem `--maxmemory-policy noeviction` nem limite de memória)
- **Comportamento atual:**
  - Não há rotina automatizada de backup externo do PostgreSQL nem procedimento testado de restauração, colocando o ledger financeiro imutável, auditoria e estado das temporadas em risco de perda em falhas de disco ou recolhimento/suspensão da VM.
  - O Redis no compose de desenvolvimento não define `--maxmemory-policy noeviction`, exigência do BullMQ para evitar despejo silencioso de filas e timers de draft/leilão sob pressão de memória.
- **Comportamento esperado:**
  - Implantar rotina diária (`cron` na VM, desacoplada da aplicação) de `pg_dump | gzip` enviado via CLI S3 padrão (envs `BACKUP_S3_*`) para storage S3-compatível **fora da Oracle** — iniciando com **Backblaze B2** (bucket privado, 10 GB sempre grátis sem cartão; trocável por Cloudflare R2 ou qualquer S3 apenas alterando envs) — com retenção de 14 dias e procedimento de restauração testado e documentado.
  - Configurar o Redis de produção com `--appendonly yes` (AOF em volume persistente `redis_data`, garantindo que jobs do BullMQ que encerram turnos/leilões sobrevivam a reinícios), `--maxmemory-policy noeviction` e teto seguro `--maxmemory`.

---

## 4. Acoplamentos com Outras Seções

- **`A01 → A02` (Shell Global / Dashboard):** `apps/web/app/layout.tsx` mantém `title: "Create Turborepo"` e monta `AuthProvider` globalmente; `AuthUser` sem `role` impede futuras checagens de admin da plataforma no shell; `AuthProvider` sem redirect na falha inicial de `/app` afeta páginas sem fetch imediato.
- **`A01 → A03` (Option File):** `LocalOptionFileBinaryStorage` grava binários `.opt` em disco local (`OPT_STORAGE_DIR`); a produção exige volume persistente dedicado no compose (`A01-22`) coordenado com caminho absoluto e gravação atômica de `A03-07`, mantendo a porta `OptionFileBinaryStorage` pronta para futuro adapter S3/Cloudflare R2.
- **`A01 → A12` (Onboarding & Convites):** `SameSite=Strict` + `proxy.ts` quebram links externos `/app/federations/join/[code]`; ausência de rate limit HTTP expõe `POST /invites/:code/redeem`; falta de `CHECK` em `federation_members.role` e `federation_invites.targetRole` permite drift de maiúsculas/minúsculas.
- **`A01 → A14` (Sala de Draft ao Vivo):** `OutboxRelayService` é o motor de broadcast de `'DraftRoomUpdated'` (bugs de transação longa, erro sem mensagem e poluição por 21+ eventos sem handler afetam diretamente a latência e confiabilidade do draft); `RedisIoAdapter` vaza conexões Redis se falhar no boot; `WsRateLimiterService` tem fallback sem teto de memória; em produção, o Socket.IO trafega via `/api/socket.io` atrás do Caddy (proxy nativo de WebSocket), e os timers persistentes do BullMQ (exigindo Redis com `noeviction`, `A01-24`) e o relay do outbox (`setInterval` de 3 s) exigem processo sempre ativo, sem _scale-to-zero_.
- **`A01 → A05 / A10 / A16` (Schema compartilhado):** `schema.prisma` ainda mantém colunas obsoletas `competitions.promotionPlayoffSlots`, `competitions.relegationPlayoffSlots` (alvo de `A05`) e `club_players.releaseClause` (alvo de `A10`/`A16`), além da tabela `players` sem `basePlayablePositions` (alvo de `A03`).

---

## 5. Dúvidas de Produto / Arquitetura Específicas da `A01`

1. **Topologia Web × API em produção e `SameSite` do cookie `refresh_token` (`A01-02`):**
   - Em produção, `apps/web` e `apps/api` serão servidos na **mesma origem via proxy reverso/rewrites** (ex.: `thelegacy.gg` + `thelegacy.gg/api`) ou em **subdomínios distintos** (ex.: `app.thelegacy.gg` + `api.thelegacy.gg`)?
   - Podemos adotar `sameSite: 'lax'` no cookie `refresh_token` (para que links de convite abertos do Discord/WhatsApp entrem já logados em `/app/federations/join/[code]`, mantendo proteção CSRF contra POST/PATCH/DELETE), ou prefere manter `sameSite: 'strict'`?
2. **Botões OAuth (Discord/Google), Termos de Uso e lateral de `/login` (`A01-17`):**
   - Os botões **Discord** e **Google** (hoje mortos) devem ser **removidos** até a etapa de OAuth ou exibidos desabilitados com selo _"Em breve"_?
   - Para **Termos de Uso** e **Política de Privacidade** (`href="#"`), criamos páginas estáticas simples no plano de conserto ou removemos o checkbox até haver redação jurídica?
   - Na lateral de `/login`, substituímos as métricas fictícias (`14.285 usuários`, `"Ao vivo"`, ticker mockado) por copy institucional limpa (como em `/signup`) ou criamos um endpoint público real de métricas agregadas?
3. **Credencial local e `REFRESH_TOKEN_SECRET` (`A01-07`, `A01-09`):**
   - Prefere manter o hash Argon2 **exclusivamente em `users.password`** (tornando-o nullable para futuro OAuth e usando `identities.providerId = normalizedEmail` para `LOCAL`), ou mover o hash para `identities` removendo `users.password`?
   - Para `REFRESH_TOKEN_SECRET` (hoje código morto), prefere **removê-lo** do `.env`/schema ou **usá-lo como chave HMAC-SHA256 (pepper)** no `CryptoTokenHashAdapter`?
4. **Eventos de domínio sem consumidor em `outbox_events` (`A01-11`):**
   - Para os 21+ eventos já gravados em `outbox_events` que ainda não têm consumidor (`federation.*`, `finance.*`, `Squad*`), prefere: (a) manter gravando com índice parcial filtrado por `eventType` ativo (ou consumidor de notificações/métricas futuro), ou (b) só gravar em `outbox_events` os eventos que já possuam consumidor registrado?
5. **Biblioteca de Rate Limit HTTP e escopo de `IDN-DEL-01` (`A01-05`, `A01-10`):**
   - Confirmamos **`@nestjs/throttler`** (com Redis quando `REDIS_URL` estiver configurado) como biblioteca oficial de rate limit HTTP (fechando o `[CONFIRMAR]` de `seguranca-de-aplicacao.md`)?
   - No plano de conserto da Fase base, basta garantir o bloqueio efetivo de usuários `SUSPENDED`/`DELETED` nos guards + revogação de sessões, ou já incluímos também um endpoint de auto-exclusão de conta (`DELETE /auth/me` com soft-delete)?

---

## 6. Decisões Validadas

> **Validado pelo dono do produto em 2026-12-20.** Todas as diretrizes abaixo entram diretamente como especificação fechada para o `docs/ai/plano-conserto.md`.

1. **Topologia Web × API, Proxy Reverso, CORS, Cookie `refresh_token` e Infraestrutura de Produção (`A01-02`, `A01-05`, `A01-21..24`, `IDN-SES-02`, `ADR 0007`) — _(Retificado em 2026-12-24)_:**
   - _Nota de retificação (2026-12-24):_ a decisão original de 2026-12-20 previa mesma origem via `rewrites` do Next.js com Web (ex.: Vercel) e API em provedores distintos. Esse mecanismo foi **descartado** porque: (i) a Vercel não faz proxy de WebSocket em rewrites externos (quebrando o Socket.IO da sala de draft) e o plano Hobby proíbe uso comercial; (ii) Render Free entra em hibernação após 15 min (quebrando timers BullMQ do draft e o relay do outbox) e tem disco efêmero (perdendo binários `.opt`); (iii) Neon Free (100 CU-h/mês) e Upstash Free (500 mil comandos/mês) estouram com o polling do outbox a cada 3 s e com os comandos do BullMQ. Os objetivos originais (mesma origem, sem domínio próprio, `sameSite: 'lax'`, cookies/CORS parametrizados) ficam integralmente preservados na nova topologia abaixo.
   - **Infraestrutura inicial (100% gratuita — Free Tier puro, sem PAYG):** **1 VM Oracle Cloud Always Free** (Ampere A1 Flex, `linux/arm64` — teto atual do Always Free: **2 OCPU / 12 GB RAM / 200 GB de Block Storage / 10 TB egress/mês**, na _home region_ **US East — Ashburn (`us-ashburn-1`)**, com 1 IPv4 público reservado gratuito). Provisionamento inicial em **`1 OCPU / 6 GB RAM`** (mantendo uso natural de memória em ~25–33%, acima do gatilho de 20% da política de ociosidade, e facilitando alocação no Free Tier puro, com upgrade gratuito posterior para até `2 OCPU / 12 GB` dentro da cota Always Free) rodando toda a stack via `docker compose`: `caddy`, `web` (`next start`), `api` (`node dist/main`), `postgres`, `redis`. Uso estimado da stack completa: ~1,5–2 GB de RAM.
   - **Imagens ARM64 e Debian slim:** usar imagens oficiais multi-arquitetura (`node:22-bookworm-slim` `>= 22.18`, `postgres`, `redis`, `caddy`), adotando **Debian slim (glibc) em vez de Alpine** para evitar limitações e atrito com bibliotecas nativas (`argon2`, Prisma, etc.). Como a Ampere A1 é ARM64, o build gera `linux/arm64` nativamente na própria VM durante o deploy (evitando emulação QEMU lenta; como o repositório é público, runners `ubuntu-24.04-arm` gratuitos no GitHub Actions também ficam disponíveis como alternativa futura).
   - **Origem única sem domínio próprio e roteamento no Caddy:** usar subdomínio gratuito **DuckDNS** (ex.: `thelegacy.duckdns.org`, definido no deploy pela env `DOMAIN`; `duckdns.org` integra a _Public Suffix List_, preservando isolamento de cookies) com HTTPS automático via **Caddy** (Let's Encrypt com volume persistente `/data`). Roteamento no Caddy: `/api/*` → `api:3001` removendo o prefixo `/api` (incluindo `/api/socket.io` com proxy nativo de WebSocket); todo o resto → `web:3000`. `NEXT_PUBLIC_API_URL=https://<DOMAIN>/api` (como `build-arg` do `web`) e `WEB_URL=https://<DOMAIN>`.
   - **Transporte Socket.IO com proxy — [RESOLVIDO]:** Caddy faz proxy nativo de WebSocket em `/api/socket.io`, e o cliente (`resolveDraftSocketEndpoint` em `apps/web/lib/draft-socket.ts:101-124`) já deriva `<NEXT_PUBLIC_API_URL>/socket.io` (`.../api/socket.io`) sem exigir alteração de código.
   - **Cookies, CORS e `TRUST_PROXY` (mantidos e consolidados):** mantido **`sameSite: 'lax'`** como padrão do cookie `refresh_token` (proteção CSRF em mutações + links de convite externos abrindo autenticados em `/app/federations/join/[code]`). Envs validadas no `env.schema.ts`: **`COOKIE_SAME_SITE`** (default `lax`), **`COOKIE_DOMAIN`** (vazio = _host-only_), **`CORS_ORIGINS`** (prod = a própria origem; dev = `http://localhost:3000`) e **`TRUST_PROXY`** (prod = `1` hop/Caddy; dev = `0`, consolidando o esperado em `A01-05`).
   - **Repositório público e fluxo de CI/CD:** repositório público no GitHub; GitHub Actions roda `pnpm test`, `pnpm lint` e `pnpm check-types` em PR/merge e, se tudo passar, dispara deploy por SSH na VM (`git pull` → build ARM64 na VM / `docker compose -f docker-compose.prod.yml up -d --build` + `migrate:deploy` antes do start da API).
   - **Conta Oracle (Free Tier puro em `us-ashburn-1`), resiliência obrigatória e portabilidade:** ignorar o Free Trial (US$ 300 por 30 dias) e criar desde o dia 1 apenas recursos dentro do Always Free na _home region_ **`us-ashburn-1`** (3 _Availability Domains_, melhor capacidade A1; latência ~110–140 ms absorvida por servidor autoritativo, clock-sync `draft:ping` e anti-sniping); **PAYG descartado** (pré-autorização temporária de ~US$ 100 inviável e ausência de trava dura de gastos). Três requisitos obrigatórios em qualquer região: (1) backup diário `pg_dump | gzip` via `cron` desacoplado **fora da Oracle** por interface S3 padrão (`BACKUP_S3_*`), iniciando no **Backblaze B2** (bucket privado, 10 GB grátis sem cartão, retenção 14 dias, trocável apenas alterando envs), (2) **AOF ativado no Redis (`--appendonly yes` + `--maxmemory-policy noeviction`)** em volume persistente para que jobs BullMQ que encerram turnos/leilões sobrevivam a reinícios, e (3) imagens Docker **`linux/arm64`**. Com domínio próprio no futuro, basta trocar `DOMAIN` (subdomínios `app.`/`api.` continuam possíveis via `COOKIE_DOMAIN`). A mesma compose é portável para qualquer VPS (ex.: Hetzner) caso a Oracle falhe.
   - _Ação documental no conserto:_ atualizar `IDN-SES-02` em `docs/ai/catalogo-de-regras.md` e `.agents/rules/core-invariants.md` refletindo `sameSite: 'lax'` (configurável via `COOKIE_SAME_SITE`). _(Especificação arquitetural completa em `docs/adr/0007-topologia-de-producao-origem-unica.md`.)_

2. **Telas `/login` e `/signup` — OAuth, Termos e Métricas (`A01-17`):**
   - **Botões sociais (Discord / Google):** manter visíveis no layout, porém **desabilitados** (`disabled` + indicação _"Em breve"_) até a implementação de OAuth.
   - **Termos de Uso e Política de Privacidade:** manter como está por enquanto (sem bloqueio; páginas jurídicas serão criadas futuramente).
   - **Lateral de `/login` (métricas/ticker):** o layout representa a visão futura com dados reais da plataforma; **omitir/ocultar esses blocos num primeiro momento** para não exibir números fictícios nem métricas baixas no lançamento inicial, reativando posteriormente conectados a dados reais. (Corrigir copy legada _"Comunidades"_ → _"Federações"_ e hospedar imagens localmente.)

3. **Fonte Única da Credencial Local e Remoção de `REFRESH_TOKEN_SECRET` (`A01-07`, `A01-09`):**
   - **Remover o campo `password` da tabela/entidade `users`** (migração segura expand → contract), centralizando o login local exclusivamente em `identities`.
   - _Detalhe técnico recomendado para o plano de conserto (`A01-09`):_ adicionar coluna nullable `passwordHash` em `identities` (preenchida apenas para `provider = 'LOCAL'`) e armazenar `providerId = normalizedEmail` (em vez de colocar o hash Argon2 dentro do índice único `@@unique([provider, providerId])`).
   - **Remover `REFRESH_TOKEN_SECRET`** do `.env` / `env.schema.ts` e remover os métodos mortos `createRefreshToken` / `verifyRefreshToken` de `AuthTokenService` (o refresh token já é opaco de 512 bits validado por hash no banco). Caso futuramente se opte por adicionar pepper HMAC-SHA256 no `CryptoTokenHashAdapter`, criar a variável com nome explícito `REFRESH_TOKEN_HASH_SECRET`.

4. **Política de `outbox_events` (`A01-11`):**
   - **Confirmado enfileirar apenas eventos com consumidor registrado** (via allowlist explícita de `eventType`s ativos — hoje `'DraftRoomUpdated'`), evitando acúmulo de linhas mortas em `PENDING` e o risco de disparar milhares de notificações antigas quando novos consumidores forem ligados no futuro. (O histórico permanente de negócios já vive em `audit_logs` e nas tabelas de domínio.)
   - Complementar com correção do `OutboxRelayService` (sem I/O longo em transação única, fallback para `error.message === ""`, backoff com jitter via `Random`, desempate `id ASC` e índice parcial `WHERE status = 'PENDING'`).

5. **Rate Limit HTTP e Escopo de `IDN-DEL-01` (`A01-05`, `A01-10`):**
   - **Confirmado `@nestjs/throttler`** usando **Redis** como storage sempre que `REDIS_URL` estiver ativo, com fallback em memória apenas para ambientes/testes sem Redis. _(Fecha o `[CONFIRMAR]` de `.agents/rules/seguranca-de-aplicacao.md` no plano de conserto.)_
   - Para `IDN-DEL-01`, priorizar no plano de conserto o bloqueio efetivo de usuários `SUSPENDED`/`DELETED` em `PrismaFederationAccessChecker` e `GET /auth/me` + revogação de sessões; o endpoint de auto-exclusão (`DELETE /auth/me`) permanece como backlog futuro não bloqueante.
