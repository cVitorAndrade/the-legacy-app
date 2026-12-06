# THE LEGACY

**THE LEGACY** é uma plataforma **B2B2C** de gestão completa de ligas, federações e temporadas competitivas de **Pro Evolution Soccer 6 (PES 6)**.

O objetivo do projeto é substituir planilhas manuais, sorteios informais e controles espalhados em grupos de mensagens por um ecossistema unificado de Master League online — com **isolamento multi-tenant por federação**, **regras configuráveis de draft**, **mercado e leilões**, **prancheta tática**, **treinos de atributos e estrelas do PES 6**, **central de partidas** e um **ledger financeiro imutável**.

---

## Sumário

- [O que é a plataforma](#o-que-é-a-plataforma)
- [Atores e papéis](#atores-e-papéis)
- [Como a aplicação funciona](#como-a-aplicação-funciona)
  - [Fluxo geral de uma temporada](#fluxo-geral-de-uma-temporada)
  - [1. Autenticação e sessão segura](#1-autenticação-e-sessão-segura)
  - [2. Carreira multi-federação e descoberta](#2-carreira-multi-federação-e-descoberta)
  - [3. Criação de federação (Wizard em 6 etapas)](#3-criação-de-federação-wizard-em-6-etapas)
  - [4. Convites e vínculo de clubes](#4-convites-e-vínculo-de-clubes)
  - [5. Sala de Draft e viabilidade conjunta](#5-sala-de-draft-e-viabilidade-conjunta)
  - [6. Operação da temporada](#6-operação-da-temporada)
- [Arquitetura e estrutura do monorepo](#arquitetura-e-estrutura-do-monorepo)
- [Invariantes do domínio](#invariantes-do-domínio)
- [Stack tecnológica](#stack-tecnológica)
- [Estado atual de implementação e roadmap](#estado-atual-de-implementação-e-roadmap)
- [Endpoints atuais da API](#endpoints-atuais-da-api)
- [Como executar localmente](#como-executar-localmente)
- [Comandos úteis](#comandos-úteis)
- [Documentação complementar](#documentação-complementar)

---

## O que é a plataforma

Em comunidades competitivas de PES 6, organizadores precisam estruturar temporadas com múltiplas divisões, copas, distribuição equilibrada de jogadores vindos de um **Option File (`.opt`)**, controle de salários e premiações, validação de placares e janelas de transferências.

O **THE LEGACY** organiza essa operação em torno do conceito de **Federação (`Federation`)** — a entidade máxima e unidade de isolamento (tenant raiz) da plataforma. Cada federação mantém de forma independente:

- Seu próprio patch/base de clubes e jogadores de PES 6;
- Suas divisões, ligas, copas, critérios de desempate e zonas de classificação;
- Suas regras de draft, economia, folha salarial, premiações e mercado;
- Seu calendário de partidas, auditoria e histórico financeiro.

Um mesmo usuário pode participar de **várias federações simultaneamente** — atuando como técnico de um clube diferente em cada liga ou como organizador/comissário em uma federação enquanto compete em outra.

---

## Atores e papéis

| Papel                      | Código         | Responsabilidades                                                                                                                                    |
| -------------------------- | -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Dono da Federação**      | `owner`        | Cria a federação, define toda a estrutura da temporada, gerencia convites, staff, mercado, auditoria e decisões finais.                              |
| **Administrador**          | `admin`        | Opera a federação junto ao dono: gerencia convites, atribuição de clubes, ajustes de tesouraria e resolução de conflitos.                            |
| **Comissário / Moderador** | `commissioner` | Auxilia na arbitragem da liga: aprovações de resultados, disputas de placar, W.O. e governança operacional.                                          |
| **Técnico / Participante** | `member`       | Assume um clube, disputa o draft e leilões, monta a escalação tática, evolui jogadores nos treinos, agenda/reporta partidas e gere o caixa do clube. |

> Filiação à federação e posse de clube são etapas intencionalmente separadas: um organizador, comissário ou espectador pode participar da federação sem ocupar vaga de clube.

---

## Como a aplicação funciona

### Fluxo geral de uma temporada

```mermaid
flowchart TD
    A["1. Conta e Login — /signup e /login"] --> B["2. Descoberta ou Criação — /app/federations"]
    B --> C["3. Wizard em 6 Etapas — Setup, Competições, Finanças, Mercado, Draft e Deploy"]
    C --> D["4. Convites e Vínculo de Clubes — /invites, /join e /onboarding"]
    D --> E["5. Sala de Draft — Balanced, Snake ou Leilão de Abertura"]
    E --> F["6. Painel da Federação — Centro de Comando em /app"]
    F --> G["Classificação e Copas — /standings"]
    F --> H["Elenco e Prancheta Tática — /squad"]
    F --> I["Centro de Treinos PES 6 — /training"]
    F --> J["Central de Jogos — /matches"]
    F --> K["Mercado e Leilões — /market"]
    F --> L["Financeiro e Ledger — /finances"]
```

### 1. Autenticação e sessão segura

- Rotas públicas de cadastro (`/signup`) e login (`/login`) integradas à API NestJS.
- Proteção de rotas no servidor (`apps/web/proxy.ts`): acessos a `/app/*` exigem sessão ativa, enquanto usuários autenticados são redirecionados automaticamente de `/login` e `/signup` para `/app`.
- Modelo híbrido de tokens:
  - **`accessToken` (JWT)** mantido apenas em memória na store Zustand (`useAuthStore`), hidratado no boot via `AuthProvider`.
  - **`refresh_token` rotativo** armazenado exclusivamente em cookie `httpOnly` (`sameSite: 'strict'`, `secure` em produção), persistido no banco apenas como hash e agrupado por `familyId` — em caso de tentativa de reuso de um token já revogado, toda a família de sessões é revogada em cascata.
- O cliente HTTP (`apps/web/lib/api.ts`) realiza refresh _single-flight_ automático em respostas `401`, evitando múltiplas renovações simultâneas.

### 2. Carreira multi-federação e descoberta

- **Painel da Federação Ativa (`/app`)**: centro de comando focado na federação selecionada, exibindo hero com KPIs, próximo confronto, tabela da divisão, espinha dorsal do elenco, resumo financeiro/mercado e atividades recentes.
- **Seletor Global (`TeamSwitcher` + `AppHeaderHud`)**: troca instantânea entre federações pela sidebar (com atalhos `Alt+1`–`Alt+9`).
- **Minhas Federações (`/app/my-federations`)**: visão consolidada de todos os clubes, cargos e pendências do usuário nos modos **Grade** ou **Tabela Comparativa**.
- **Explorar Federações (`/app/federations`)**: catálogo com filtros, modal de detalhes da federação e atalho para entrada via código de convite.

### 3. Criação de federação (Wizard em 6 etapas)

Em `/app/federations/new`, o organizador configura toda a temporada antes de publicá-la:

1. **Setup de Base & Regras (`/setup`)**: importação de Option File (`.opt`) ou pool base, seleção de clubes e jogadores participantes, cotas por categoria posicional (`GK`, `DEF`, `MID`, `FWD`), faixas mínimas de Overall (OVR), pré-alocações manuais e validação de viabilidade em tempo real.
2. **Competições & Formatos (`/competitions`)**: criação de ligas/divisões (pontos corridos ou pontos + playoffs) e copas (mata-mata, grupos + mata-mata ou liga + mata-mata), critérios de desempate, zonas de acesso/rebaixamento, regras de classificação para copas e calendário.
3. **Orçamento & Premiações (`/finances`)**: orçamento inicial por clube, tabela salarial por faixa de OVR, teto salarial, bônus por partida, premiações de liga e copa, regras para saldo negativo, reembolso de dispensa e rolagem de temporada.
4. **Operação & Mercado (`/market`)**: política de registro/aprovação de placares (manual, screenshot, IA), prazos e W.O., disciplina/cartões, cadência de treinos, janelas de transferências, propostas diretas, empréstimos, cláusula de rescisão e padrões de leilão (incremento mínimo e anti-sniping).
5. **Sorteio do Draft (`/draft`)**: definição do modo de distribuição (`balanced_auto`, `snake`, `position_snake` ou `opening_auction`), momento de execução (`pre_deploy` ou `post_deploy`), ordem dos clubes, tolerância de equilíbrio de OVR e simulação/travamento por `seed` reproduzível.
6. **Revisão & Deploy (`/review`)**: identidade pública, política de vínculo de clubes, auditoria cruzada em dossiê unificado e lançamento da federação.

### 4. Convites e vínculo de clubes

- **Central de Convites (`/app/federations/[federationId]/invites`)** e **Resgate (`/app/federations/join/[code]`)**:
  - `general` (**Convite Geral**): filia o participante à federação com limite de usos/expiração configuráveis e o direciona à etapa de vínculo.
  - `club_locked` (**Convite Direto de Clube**): uso único (`maxUses = 1`), reservado para um clube vago específico; ao ser resgatado, vincula o clube atomicamente e descongela sua economia.
  - `staff` (**Convite de Staff**): concede papel `commissioner` ou `admin` sem ocupar vaga de clube.
  - Suporta revogação irreversível, rotação de código e trilha auditável de ações.
- **Vínculo de Clube (`/app/federations/[federationId]/onboarding`)**:
  - `self_pick` (**Escolha Livre**): o técnico escolhe um clube vago, com opção de **escolha às cegas** (ocultando elenco/OVR pré-sorteado até confirmar) e restrição de novatos à última divisão.
  - `admin_assign` (**Admin Atribui**): o técnico envia preferências de clube e a comissão aprova ou atribui diretamente no painel.
  - `club_draw` (**Sorteio de Clubes**): lobby de confirmação com sorteio determinístico por seed auditável.
  - Suporte a fila de espera FIFO quando todos os clubes estiverem ocupados.

### 5. Sala de Draft e viabilidade conjunta

Acessível em `/app/federations/[federationId]/draft`, a Sala de Draft centraliza o evento de formação dos elencos:

- **Quatro modos de execução**: sorteio automático equilibrado (`balanced_auto`), draft por turno (`snake`), draft por posição (`position_snake`) e leilão de abertura (`opening_auction`).
- **Validação completa de regras**: cada escolha, nomeação ou lance é avaliado contra todas as regras ativas, devolvendo **todas** as violações tipadas (nunca apenas a primeira).
- **Solver de Viabilidade Conjunta (`Posição × Faixa de OVR × Orçamento`)**: algoritmo determinístico de fluxo de custo mínimo (**Min-Cost Max-Flow**, em [`draft-feasibility-solver.ts`](apps/web/app/app/federations/_shared/draft-feasibility-solver.ts)) que impede qualquer escolha ou lance que deixe o próprio clube ou o restante da sala sem combinação matematicamente válida ou sem reserva financeira mínima real para completar o plantel.
- **Timeout com auto-pick garantido**: ao zerar o relógio do turno, o motor executa um auto-pick válido (priorizando a fila pessoal do técnico quando elegível), evitando elencos incompletos.
- **Visões dedicadas**: Sala Ao Vivo, Board de Escolhas, Elencos e Trilha de Auditoria.

### 6. Operação da temporada

Cada área operacional da federação possui sua própria página dedicada:

| Módulo                    | Rota                                                  | O que o usuário faz                                                                                                                                                                                                                         |
| ------------------------- | ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Painel da Federação**   | `/app`                                                | Acompanha KPIs, próximo confronto, tabela da divisão, núcleo do elenco, finanças e atividade recente da federação ativa.                                                                                                                    |
| **Classificação & Copas** | `/app/federations/[federationId]/standings`           | Consulta tabelas de liga (geral, casa e fora), zonas de acesso/rebaixamento/copas, forma recente, raio-X de clubes, grupos e chaveamento de mata-mata.                                                                                      |
| **Rankings Individuais**  | `/app/federations/[federationId]/standings/[ranking]` | Analisa pódio e leaderboard de artilheiros (`scorers`), assistências (`assists`), goleiros (`goalkeepers`), notas (`ratings`) e disciplina (`discipline`).                                                                                  |
| **Meu Elenco & Tática**   | `/app/federations/[federationId]/squad`               | Monta a prancheta tática em 9 formações (`4-3-3`, `4-4-2`, `4-2-3-1`, `3-5-2`, etc.), configura 3 planos de jogo (A/B/C), mentalidade, estratégias rápidas do PES 6, cobradores de bola parada, contratos e listagem para venda/empréstimo. |
| **Centro de Treinos**     | `/app/federations/[federationId]/training`            | Distribui jogadores em estações de treino no campo para evoluir atributos oficiais do PES 6 (**26 atributos `1–99`**, **4 atributos `1–8`** e **23 habilidades especiais/estrelas**) por rodada ou semana. |
| **Central de Jogos**      | `/app/federations/[federationId]/matches`             | Gerencia agenda, calendário, agendamento com adversários, registro de placares (gols, assistências, cartões e evidência), fila de aprovações, aplicação de W.O. e resolução de conflitos.                                                   |
| **Mercado & Leilões**     | `/app/league/[leagueId]/market`                       | Explora lotes de jogadores com cards táticos (atributos e estrelas), filtros, watchlist, histórico de lances, incremento mínimo e cronômetro com anti-sniping.                                                                              |
| **Financeiro & Ledger**   | `/app/federations/[federationId]/finances`            | Audita o **ledger imutável** (lançamentos append-only, escrow, idempotência e estornos), gerencia folha salarial, simula impacto financeiro e acompanha a saúde financeira da liga.                                                         |

---

## Arquitetura e estrutura do monorepo

O projeto utiliza **Turborepo** com **pnpm workspaces**, separando aplicações e pacotes compartilhados com fronteiras estritas:

```text
.
├── apps/
│   ├── api/                 # Backend NestJS 11 (Clean Architecture + DDD + Prisma 7)
│   │   └── src/
│   │       ├── modules/     # auth, user, identity, refresh-token-session (+ próximos domínios)
│   │       └── shared/      # domain (ApplicationError), application (protocols), infrastructure (Prisma, Env, Crypto, Filters)
│   ├── web/                 # Frontend Next.js 16 (App Router + React 19 + Tailwind v4)
│   │   ├── app/             # Rotas públicas /(auth), área autenticada /app/* e subcomponentes _components/
│   │   ├── components/      # Shell global (Sidebar, Header HUD, TeamSwitcher, Notificações)
│   │   ├── hooks/           # Hooks reutilizáveis (ações de autenticação, upload)
│   │   ├── lib/             # Cliente Axios (refresh single-flight), API de auth, navegação e helpers
│   │   ├── providers/       # AuthProvider (hidratação de sessão)
│   │   ├── store/           # Stores Zustand (auth.store)
│   │   └── proxy.ts         # Proteção server-side de rotas (/app vs /login, /signup)
│   └── docs/                # App Next.js auxiliar de documentação (:3002)
├── packages/
│   ├── database/            # @repo/database — schema.prisma, migrações PostgreSQL e PrismaClient
│   ├── ui/                  # @repo/ui — Biblioteca de componentes (Radix UI, CVA, dnd-kit, Lucide)
│   ├── tailwind-config/     # @repo/tailwind-config — Tokens semânticos do tema escuro tático (v4)
│   ├── eslint-config/       # @repo/eslint-config — Regras ESLint compartilhadas
│   └── typescript-config/   # @repo/typescript-config — tsconfig base, Next.js e bibliotecas React
├── docs/
│   └── ai/                  # Documentação viva de produto, domínio e arquitetura
├── docker-compose.yml       # PostgreSQL 15 + workspace container
└── .devcontainer/           # Configuração pronta para VS Code Dev Containers (Node 22)
```

### Fronteiras arquiteturais principais

- **Backend (`apps/api`)**: segue **Clean Architecture + DDD Tático + SOLID**, com dependências apontando sempre para dentro (`infrastructure → application → domain`).
  - `domain/` não importa NestJS, Prisma nem bibliotecas externas.
  - Contratos injetáveis (repositórios, criptografia, `EnvConfig`, `TransactionManagerService`) são declarados como `abstract class`.
  - Transações multi-repositório usam `TransactionManagerService` sobre `nestjs-cls`, sem vazar objetos de transação (`tx`) pelas assinaturas dos repositórios.
  - Erros de negócio herdam de `ApplicationError` e são traduzidos centralmente pelo `ApplicationErrorFilter`.
- **Frontend (`apps/web`)**: prioriza **Server Components** por padrão, mantendo `'use client'` apenas nas folhas interativas, e nunca acessa o banco diretamente — toda persistência remota passa pela API HTTP/WebSocket.
- **Banco de Dados (`@repo/database`)**: exclusivo de `apps/api`, usando Prisma 7 com driver adapter `@prisma/adapter-pg` e `pg.Pool`.

---

## Invariantes do domínio

As regras abaixo são tratadas como restrições críticas de engenharia em todo o projeto:

1. **Isolamento Multi-Tenant (`federationId`)**: toda entidade, consulta, mutação e evento escopado a uma federação filtra explicitamente por `federationId` e valida o papel do membro.
2. **Ledger Financeiro Append-Only**: lançamentos financeiros nunca sofrem `UPDATE` ou `DELETE`; valores são inteiros, operações são idempotentes (`idempotencyKey`) e correções ocorrem exclusivamente por **estorno**.
3. **Autoridade do Servidor no Leilão**: relógio (`endsAt`), incremento mínimo, anti-sniping, validação de lances e liquidação atômica pertencem ao servidor; o cliente apenas exibe e envia comandos idempotentes.
4. **Motor de Draft Puro e Versionado**: regras do draft são modeladas como dados versionados + funções puras determinísticas; a configuração torna-se imutável no início do draft e o servidor sempre revalida o que a UI simula.
5. **Parser de Option File (`.opt`) Isolado**: camada anticorrupção pura (`bytes → OptSnapshot`), sem regras de negócio, sem mutar buffers de entrada e sem números mágicos soltos.
6. **Tempo e Aleatoriedade Injetados**: seeds, relógios e sorteios determinísticos para auditoria e testes reproduzíveis.
7. **Segurança de Credenciais**: senhas com Argon2, refresh tokens apenas como hash no banco e em cookies `httpOnly`, e zero exposição de segredos ou hashes em respostas HTTP.

---

## Stack tecnológica

| Camada                             | Tecnologias                                                                                                                                       |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Monorepo & Tooling**             | Turborepo 2.9, pnpm 10.19, TypeScript 5.7/5.9 (`strict`), ESLint 9, Prettier + `prettier-plugin-tailwindcss`                                      |
| **Frontend (`apps/web`)**          | Next.js 16 (App Router), React 19, Tailwind CSS v4, Zustand 5, React Hook Form 7, Zod 4, TanStack Table 8, Axios, Motion, Lucide React            |
| **UI System (`@repo/ui`)**         | Radix UI, Class Variance Authority (CVA), `dnd-kit`, `cmdk`, `vaul`, `tailwind-merge`                                                             |
| **Backend (`apps/api`)**           | NestJS 11, Express, `class-validator`, `class-transformer`, `nestjs-cls` (`@nestjs-cls/transactional`), Zod 4, Argon2, JWT (`jsonwebtoken`), Jest |
| **Banco & ORM (`@repo/database`)** | PostgreSQL 15 (via Docker Compose), Prisma 7 (`@prisma/client`, `@prisma/adapter-pg`, `pg`)                                                       |

---

## Estado atual de implementação e roadmap

Para transparência sobre o estágio atual do repositório:

| Área                                                     | Status atual                                                 | Detalhes                                                                                                                                                                                                                                                                                                  |
| -------------------------------------------------------- | ------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Autenticação, Usuários e Sessões**                     | **Integrado ponta a ponta**                                  | Fluxo completo entre `apps/web`, `apps/api` e PostgreSQL/Prisma (`users`, `identities`, `refresh_tokens_sessions`) com Argon2, JWT e rotação de refresh token.                                                                                                                                            |
| **Experiência de Federações & Motores de Domínio (Web)** | **Implementado no frontend (motores puros + stores locais)** | Catálogo, Minhas Federações, Wizard em 6 passos, Convites, Onboarding/Vínculo, Sala de Draft (com solver Min-Cost Max-Flow), Painel, Classificação/Copas/Rankings, Elenco/Prancheta, Treinos PES 6, Central de Jogos, Mercado/Leilões e Financeiro/Ledger com testes unitários (`apps/web/**/*.test.ts`). |
| **Persistência & API dos Domínios de Liga**              | **Próximas etapas (Roadmap)**                                | Modelagem Prisma e módulos NestJS para Federações (`federations`), Clubes, Temporadas, Competições, Elencos/Treinos, Partidas, Ledger append-only em PostgreSQL, Gamificação, Notificações e Auditoria.                                                                                                   |
| **Tempo Real & Option File PES 6**                       | **Próximas etapas (Roadmap)**                                | Gateway Socket.IO + Redis/BullMQ autoritativo para leilões e draft ao vivo com reconexão por `sequence`, além do parser/exportador binário em TypeScript puro para Option Files de PC e PS2 (`.psu`, `.xps`, `.max`). |

---

## Endpoints atuais da API

O módulo de autenticação exposto atualmente em `apps/api` disponibiliza:

| Método | Rota             | Descrição                                                                                                                                                         |
| ------ | ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST` | `/auth/register` | Cadastra usuário + identidade `LOCAL` + sessão de refresh token de forma atômica, define o cookie `refresh_token` (`httpOnly`) e retorna `{ accessToken, user }`. |
| `POST` | `/auth/login`    | Valida credenciais com Argon2, cria nova sessão de refresh token, define o cookie `refresh_token` e retorna `{ accessToken, user }`.                              |
| `POST` | `/auth/refresh`  | Lê o cookie `refresh_token`, valida expiração/revogação (revogando a família em caso de reuso), rotaciona a sessão e emite um novo `{ accessToken }`.             |
| `POST` | `/auth/logout`   | Revoga a sessão associada ao cookie `refresh_token` e limpa o cookie no cliente.                                                                                  |

---

## Como executar localmente

### Pré-requisitos

- **Node.js** `>= 18` (recomendado **Node 22**, mesma versão do `.devcontainer/Dockerfile`)
- **pnpm** `10.19.0` (ou via Corepack: `corepack enable`)
- **Docker** e **Docker Compose** (para o banco PostgreSQL 15) — ou uma instância local de PostgreSQL 15+

### 1. Instalar dependências

```bash
pnpm install
```

### 2. Configurar variáveis de ambiente

Copie o arquivo [`.env.example`](.env.example) para `.env` na raiz do monorepo (nunca commite o `.env`):

```bash
cp .env.example .env
```

Preencha as variáveis conforme o schema validado em [`apps/api/src/shared/infrastructure/env/schema/env.schema.ts`](apps/api/src/shared/infrastructure/env/schema/env.schema.ts):

| Variável                      | Exemplo                                                                   | Descrição                                                                                                                                 |
| ----------------------------- | ------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `POSTGRES_USER`               | `legacy`                                                                  | Usuário do PostgreSQL usado pelo Docker Compose e `DATABASE_URL`.                                                                         |
| `POSTGRES_PASSWORD`           | `legacy_pass`                                                             | Senha do PostgreSQL.                                                                                                                      |
| `POSTGRES_DB`                 | `the_legacy`                                                              | Nome do banco de dados PostgreSQL.                                                                                                        |
| `DATABASE_URL`                | `postgresql://legacy:legacy_pass@localhost:5432/the_legacy?schema=public` | String de conexão do Prisma/PostgreSQL. Use host `db` dentro do DevContainer/Docker Compose ou `localhost` rodando direto na sua máquina. |
| `API_PORT`                    | `3001`                                                                    | Porta HTTP da API NestJS (`apps/api`).                                                                                                    |
| `NODE_ENV`                    | `development`                                                             | Ambiente de execução (`development` \| `production`).                                                                                     |
| `ACCESS_TOKEN_SECRET`         | `<chave-secreta-forte>`                                                   | Segredo para assinatura do JWT de acesso.                                                                                                 |
| `REFRESH_TOKEN_SECRET`        | `<chave-secreta-forte>`                                                   | Segredo usado para tokens de atualização.                                                                                                 |
| `ACCESS_TOKEN_EXPIRES_IN_MS`  | `900000`                                                                  | Validade do `accessToken` em milissegundos (ex.: 15 min).                                                                                 |
| `REFRESH_TOKEN_EXPIRES_IN_MS` | `604800000`                                                               | Validade do `refresh_token` em milissegundos (ex.: 7 dias).                                                                               |
| `WEB_URL`                     | `http://localhost:3000`                                                   | Origem permitida no CORS da API (URL do `apps/web`).                                                                                      |
| `NEXT_PUBLIC_API_URL`         | `http://localhost:3001`                                                   | URL base da API consumida pelo frontend (`apps/web`).                                                                                     |

### 3. Subir o banco de dados e aplicar migrações

```bash
# Sobe o container PostgreSQL 15
docker compose up -d db

# Gera o Prisma Client e aplica as migrações
pnpm --filter @repo/database generate
pnpm --filter @repo/database migrate
```

### 4. Compilar a biblioteca de UI (se necessário) e iniciar em desenvolvimento

```bash
# Recompila estilos e componentes de @repo/ui (sempre que alterar packages/ui)
pnpm --filter @repo/ui build:styles
pnpm --filter @repo/ui build:components

# Inicia web, api e docs simultaneamente via Turborepo
pnpm dev
```

> **VS Code Dev Container**: o repositório também inclui [`.devcontainer/devcontainer.json`](.devcontainer/devcontainer.json) conectado ao [`docker-compose.yml`](docker-compose.yml), subindo automaticamente o ambiente Node 22 + `pnpm` + PostgreSQL 15 com portas `3000`, `3001` e `3002` encaminhadas.

### Serviços e portas padrão

| Aplicação / Serviço    | Endereço padrão                                    | Descrição                         |
| ---------------------- | -------------------------------------------------- | --------------------------------- |
| **Web (`apps/web`)**   | `http://localhost:3000`                            | Aplicação principal do THE LEGACY |
| **API (`apps/api`)**   | `http://localhost:3001` _(definido em `API_PORT`)_ | API REST NestJS                   |
| **Docs (`apps/docs`)** | `http://localhost:3002`                            | App auxiliar de documentação      |
| **PostgreSQL (`db`)**  | `localhost:5432`                                   | Banco de dados relacional         |

---

## Comandos úteis

### Monorepo (raiz)

| Comando            | Descrição                                                                  |
| ------------------ | -------------------------------------------------------------------------- |
| `pnpm dev`         | Inicia todas as aplicações em modo desenvolvimento via Turborepo.          |
| `pnpm build`       | Compila pacotes e apps respeitando o grafo de dependências (`^build`).     |
| `pnpm lint`        | Executa o ESLint em todo o monorepo (`--max-warnings 0` no frontend e UI). |
| `pnpm check-types` | Executa `next typegen` e verificação de tipos `tsc --noEmit`.              |
| `pnpm format`      | Formata arquivos `.ts`, `.tsx` e `.md` com Prettier + plugin do Tailwind.  |

### Banco de dados (`@repo/database`)

| Comando                                 | Descrição                                                         |
| --------------------------------------- | ----------------------------------------------------------------- |
| `pnpm --filter @repo/database generate` | Regenera os tipos e o `PrismaClient` após editar `schema.prisma`. |
| `pnpm --filter @repo/database migrate`  | Cria e aplica migrações Prisma lendo o `.env` da raiz.            |
| `pnpm --filter @repo/database push`     | Sincroniza o schema diretamente com o banco em desenvolvimento.   |
| `pnpm --filter @repo/database studio`   | Abre o Prisma Studio para inspeção visual das tabelas.            |

### Pacote de UI (`@repo/ui`) e API (`apps/api`)

| Comando                                   | Descrição                                                     |
| ----------------------------------------- | ------------------------------------------------------------- |
| `pnpm --filter @repo/ui build:styles`     | Compila o CSS de `@repo/ui` para `dist/index.css`.            |
| `pnpm --filter @repo/ui build:components` | Compila os componentes TypeScript de `@repo/ui` para `dist/`. |
| `pnpm --filter api dev`                   | Inicia apenas a API NestJS em modo watch.                     |
| `pnpm --filter api test`                  | Executa a suíte Jest de testes unitários da API.              |
| `pnpm --filter api test:e2e`              | Executa os testes end-to-end da API.                          |

---

## Documentação complementar

- [Produto, Glossário e Regras de Domínio](docs/ai/produto-e-dominio.md)
- [Arquitetura, Fronteiras e Estratégia de Testes](docs/ai/arquitetura.md)
- [Especificação Binária do Option File PES 6 — PC e PS2](docs/ai/opt-formato.md)
- [Chaves Criptográficas e Tabelas de Lookup do OPT](docs/ai/opt-chaves-e-tabelas.md)
- [ADR 0001 — Tenant `Federation`, Tempo Real e Arquitetura do OPT](docs/adr/0001-arquitetura-opt-e-tenant-federation.md)
- [ADR 0002 — Modelagem de Competições por Fases (`CompetitionStage`)](docs/adr/0002-modelagem-competicoes-por-stages.md)
- [Diretrizes Gerais do Repositório (`AGENTS.md`)](AGENTS.md)
- [Arquitetura do Backend (`apps/api/AGENTS.md`)](apps/api/AGENTS.md)
- [Arquitetura do Frontend (`apps/web/AGENTS.md`)](apps/web/AGENTS.md)
- [Diretrizes dos Pacotes Compartilhados (`packages/AGENTS.md`)](packages/AGENTS.md)
- [Mapa de Domínio e Entidades Planejadas](.agents/rules/domain-pes6-legacy.md)
- [Invariantes Globais](.agents/rules/core-invariants.md)
