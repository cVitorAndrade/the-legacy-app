# THE LEGACY

Plataforma de gestão de ligas de **PES 6**. Organizadores criam ligas e temporadas; técnicos (participantes) montam elencos por **draft** e por **leilão em tempo real**; o estado do jogo entra por **arquivos OPT** (binários do PES 6); toda a economia passa por um **ledger financeiro imutável**; a progressão vem de **treinos e habilidades**, com uma camada de **gamificação**. Modelo de negócio B2B2C.

> Itens marcados `[CONFIRMAR]` são suposições, não fatos. Se a tarefa depender de um deles, pergunte antes de seguir e depois atualize este arquivo.

## Como a plataforma funciona

1. O organizador (cliente B) cria a liga e define orçamento, calendário e as **regras do draft** (configuráveis por liga).
2. Um arquivo **OPT** é importado; o parser binário extrai times, jogadores e atributos.
3. **Draft** e **leilão** distribuem os jogadores. Cada compra, venda, multa ou salário vira lançamentos no **ledger**.
4. Durante a temporada, **treinos** evoluem habilidades, o ledger registra a economia e a **gamificação** concede conquistas e ranking.
5. O estado atualizado da temporada (transferências, camisas, evoluções de treino e táticas) pode ser **exportado de volta para `.opt`** (PC e PS2) sobre cópia imutável do arquivo base.

Glossário, atores e regras de negócio: `docs/ai/produto-e-dominio.md`. IDs de regra (citados em testes e PRs): `docs/ai/catalogo-de-regras.md`. Camadas e módulos: `docs/ai/arquitetura.md`. Política obrigatória de testes: `docs/ai/politica-de-testes.md`. Especificação binária do PES 6: `docs/ai/opt-formato.md` e `docs/ai/opt-chaves-e-tabelas.md`.

## Stack

- Frontend: Next.js 16 + React 19 + TypeScript, Tailwind CSS v4, Zustand, TanStack Query, React Hook Form + Zod, Motion/GSAP; tema escuro "gaming" (`apps/web` + `@repo/ui`).
- Backend: Node.js + NestJS 11 + TypeScript (`apps/api`, camadas `domain/`, `application/`, `infrastructure/{database/prisma,http,ws,queues}`).
- Banco e ORM: PostgreSQL + Prisma 7 (`@repo/database`) com transações via `nestjs-cls` (`TransactionManagerService`).
- Tempo real e Filas (introduzidos a partir da Fase 4 — Draft/Leilão/OPT): **Socket.IO** (`@nestjs/platform-socket.io`) + **Redis** + **BullMQ** (incluindo worker de `.opt` em TypeScript puro).
- Gerenciador de pacotes e monorepo: **pnpm** + **Turborepo**.

## Comandos Principais

- `pnpm dev` — Inicia todos os apps em modo desenvolvimento via Turborepo.
- `pnpm build` — Compila pacotes e aplicações respeitando o grafo `^build`.
- `pnpm test` — Executa todas as suítes de testes automatizados via Turborepo.
- `pnpm --filter api test:cov` — Executa a suíte de testes da API com relatório de cobertura.
- `pnpm lint` — Executa o ESLint em todo o monorepo (`--max-warnings 0` no frontend/UI).
- `pnpm check-types` — Gera tipos do Next (`next typegen`) e executa `tsc --noEmit`.
- `pnpm format` — Formata arquivos `.ts`, `.tsx` e `.md` com Prettier + `prettier-plugin-tailwindcss`.
- `pnpm --filter @repo/database generate | push | migrate | studio` — Comandos do Prisma CLI lendo o `.env` da raiz.
- `pnpm --filter @repo/ui build:styles && pnpm --filter @repo/ui build:components` — Recompila CSS e componentes do pacote `@repo/ui`.

## Arquitetura (resumo)

- Clean Architecture + DDD + SOLID. Dependências sempre para dentro: `infrastructure/{http,ws,queues,database} → application → domain`; `infrastructure` implementa as portas (`abstract class`).
- Contextos: `identity` (users/auth), `federation` (tenant raiz), `season` (temporadas/competições), `squad`, `training`, `match`, `finance`, `gamification`. Motores: `draft`, `auction`, `option-file` (OPT em TS puro, PC e PS2).
- Contextos se comunicam por eventos de domínio e contratos explícitos, nunca importando entidades uns dos outros.

## Invariantes inegociáveis (quebrar = bug grave)

1. **Ledger append-only**: sem UPDATE/DELETE; correção por estorno; valores inteiros; operações idempotentes.
2. **Servidor é a autoridade no leilão**: relógio, validação de lances e liquidação são do backend; o cliente só exibe.
3. **Regras do draft são dados + funções puras**; o backend sempre revalida o que a UI simulou.
4. **Parser/Exporter OPT puro e isolado em TS**: `Uint8Array`/`Buffer` → `OptSnapshot` / `OptMutationPatch`; suporta PC (`pc_raw`) e PS2 (`ps2_psu`, `ps2_xps`, `ps2_max`); zero regra de negócio, sem mutar o buffer de entrada, validação de checksums e constantes em `docs/ai/opt-formato.md` e `docs/ai/opt-chaves-e-tabelas.md`.
5. **Isolamento por tenant (`federationId`)**: `Federation` é a entidade máxima (tenant raiz, sem `Organization` acima); toda leitura e escrita escopada por `federationId` vindo do contexto autenticado + papel (`owner | admin | commissioner | member`).
6. **Nenhuma regra de negócio** em controller, gateway WS, hook de ORM ou componente React.
7. **Tempo e aleatoriedade injetados** (`Clock`, `Random`) para testes determinísticos.
8. **Testes automatizados obrigatórios (Definition of Done)**: nenhum módulo, entidade, caso de uso, mapper, repositório, DTO, controller, guard, filter, adapter ou correção de bug pode ser entregue sem testes cobrindo caminho feliz, erros esperados e casos de borda (`docs/ai/politica-de-testes.md`).

Detalhes por área ficam em `.claude/rules/`. No Claude Code esses arquivos carregam sozinhos ao abrir arquivos da área; em outras ferramentas, leia o arquivo da área antes de editar.

## Recomendações globais (`.agents/rules/`, espelhadas em `.claude/rules/`)

- `fonte-unica-de-regras.md` — UI e API espelham via schema ou função compartilhada; o domínio é a autoridade; o banco reforça com constraint.
- `rastreabilidade-de-regras.md` — ID da regra no título do teste (`it('AUC-BID-02: ...')`), no código, na migração e no PR.
- `contratos-de-api.md` — envelope de erro, `code` estável, formatos no fio, paginação, idempotência e evolução aditiva.
- `seguranca-de-aplicacao.md` — baseline OWASP (autorização negada por padrão, IDOR, uploads, rate limit, logs).
- `consistencia-e-concorrencia.md` — transação, lock, versão otimista, idempotência e outbox em qualquer escrita.
- `migracoes-e-schema.md` — expand/contract, `CHECK`/trigger em SQL, backfill e rollback.
- `tempo-dinheiro-e-unidades.md` — UTC, `Clock`, intervalos semiabertos, dinheiro inteiro e escalas do PES 6.
- `observabilidade-e-erros.md` — logs estruturados com `correlationId`, sem `catch` vazio.
- `typescript-e-modelagem.md` — unions discriminadas, máquinas de estado como dado, parse na borda.
- `estados-de-interface.md` — loading/vazio/erro/sucesso, erros por `code`, estado na URL.
- `padroes-de-teste.md` — AAA, builders, tabulares, propriedades e integração real para constraints.
- `fluxo-de-entrega.md` — escopo, documentação viva, dependências e PR com evidência de verificação.

## Code Style & Convenções Globais (além do linter)

- **Named exports sempre:** Use `export function` / `export class` / `export const`. `export default` é permitido **apenas** em arquivos de rota do Next.js (`page.tsx`, `layout.tsx`, `next.config.ts`) e configs de ferramentas.
- **Server Components por padrão (`apps/web`):** Adicione `'use client'` apenas na folha da árvore que precisar de hooks (`useState`, `useEffect`, `useForm`, `useAuthStore`) ou event handlers.
- **Data Fetching no Frontend:** Busque dados na página (Server Component) e passe para baixo via props. Nunca faça data fetching inicial dentro de um Client Component (exceto mutações de formulário/ações do usuário e hidratação do token no `AuthProvider`).
- **Imports de UI Compartilhada:** Sempre importe de `@repo/ui/components/ui/<component>` ou `@repo/ui/lib/utils`. Nunca importe caminhos relativos apontando para `../../packages/ui/dist/...` ou `../../packages/ui/src/...`.
- **Variáveis de Ambiente:** Centralizadas no arquivo `.env` na raiz do monorepo. Toda nova variável usada pelo backend deve ser validada no schema Zod em `apps/api/src/shared/infrastructure/env/schema/env.schema.ts` e exposta pela abstração `EnvConfig`.
- **Idioma:** Mensagens de erro voltadas ao usuário e textos de interface em **Português (pt-BR)**; identificadores de código (classes, métodos, variáveis, tabelas, colunas) em **Inglês**, com arquivos em `kebab-case`.

## Convenções

- TypeScript `strict`; sem `any` (use `unknown` + narrowing).
- Código e schema em inglês; textos de UI e documentação em pt-BR [CONFIRMAR]. Responda ao desenvolvedor em pt-BR.
- Erros de negócio são erros de domínio tipados (com `code`), nunca strings soltas.
- Valide toda entrada externa na borda: HTTP, WebSocket e upload de OPT.
- Commits no padrão Conventional Commits [CONFIRMAR].
- Decisão arquitetural relevante vira ADR em `docs/adr/NNNN-titulo.md`.

## Como trabalhar aqui

- Leia o doc ou a regra da área antes de editar.
- Em `finance`, `auction`, `draft` e `opt`, proponha um plano curto antes de mexer no código.
- Não invente regra de negócio. Se faltar, pergunte e registre em "Decisões em aberto" de `docs/ai/produto-e-dominio.md`.
- **Testes são obrigatórios e bloqueantes:** todo código novo ou alterado e toda correção de bug devem incluir testes completos (incluindo casos de borda) conforme `docs/ai/politica-de-testes.md`. Rode `pnpm test`, `pnpm lint` e `pnpm check-types` antes de dar qualquer tarefa por concluída.
- Migrações: crie uma nova; nunca edite uma já aplicada.
- Nunca leia nem commite `.env` ou segredos; nunca use dados reais de usuários em fixtures.
- Mudanças pequenas e revisáveis; sem refatoração paralela que ninguém pediu.


- Em `finance/`, `auction/`, `draft/` e `opt/`, comece em plan mode e só edite depois de o plano ser aprovado.
- As regras de `.claude/rules/` carregam sozinhas quando você lê ou edita arquivos da área correspondente. Se uma não carregar, o glob `paths` dela precisa ser ajustado à estrutura real do repositório.
- Antes de concluir uma mudança de domínio, delegue ao subagente `revisor-de-dominio`; para UI, ao `revisor-de-ui`; para testes, ao `escritor-de-testes`.
- Fluxos prontos: `/nova-feature`, `/nova-regra-draft`, `/carrossel-engenharia`.
- Preferências pessoais ficam em `CLAUDE.local.md` (no `.gitignore`), não aqui.
