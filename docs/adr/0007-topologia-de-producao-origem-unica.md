# ADR 0007 — Topologia de Produção em Origem Única (Oracle Cloud Always Free, Caddy, DuckDNS e Deploy ARM64)

- **Status:** Aceito
- **Data:** 2026-12-26 _(retifica a Decisão 1 inicial da `A01` de 2026-12-20; consolidado em 2026-12-24..26)_

## Contexto

Ao fechar a auditoria base (`A01`) e avaliar a prontidão de implantação da THE LEGACY com **custo R$ 0** e **sem domínio próprio comprado inicialmente**, quatro restrições arquiteturais do código atual determinaram o desenho da topologia de produção:

1. **Autenticação baseada em cookie `refresh_token` + `apps/web/proxy.ts`:** o backend emite o cookie `refresh_token` _host-only_ (`httpOnly`), e `apps/web/proxy.ts` decide o acesso às rotas `/app/**` lendo esse cookie **no host do frontend**. Em desenvolvimento local (`localhost:3000` e `localhost:3333`) o navegador compartilha cookies entre portas do mesmo host; em produção com origens distintas (ex.: `*.vercel.app` + `*.onrender.com` ou subdomínios sem `COOKIE_DOMAIN`), o cookie nunca chega ao Next.js e todos os usuários ficam presos em `/login`.
2. **Processo stateful e sempre ativo na API (`apps/api`):** a API NestJS executa gateway **Socket.IO** (`/draft`, com futuras salas de leilão contínuo), workers **BullMQ** com timers persistentes de turno/leilão (exigindo Redis com `maxmemory-policy noeviction`) e o relay do outbox consultando o PostgreSQL a cada 3 s (`apps/api/src/modules/outbox/outbox.module.ts:35`). Plataformas _serverless_ ou com hibernação (_scale-to-zero_) quebram os timers e estouram cotas gratuitas de banco/Redis.
3. **Armazenamento de arquivos `.opt` em disco local:** `LocalOptionFileBinaryStorage` grava binários em `OPT_STORAGE_DIR`, exigindo armazenamento persistente entre redeploys (até eventual migração para adapter S3/Cloudflare R2 via porta `OptionFileBinaryStorage`).
4. **Perfil de operação inicial:** repositório **público** no GitHub, comunidade de PES 6 com carga moderada (mas com picos interativos em drafts/leilões ao vivo), necessidade de proteger o **ledger financeiro imutável** (Invariante 1) com backups confiáveis e objetivo de manter a operação 100% gratuita na fase inicial sem criar _vendor lock-in_.

## Decisão

1. **Hospedagem em VM única — Oracle Cloud Always Free (Free Tier puro, `us-ashburn-1`, `linux/arm64`):**
   - Executar toda a stack em **1 VM Oracle Cloud Always Free** (`VM.Standard.A1.Flex`, processador Ampere A1 ARM64) em **conta Free Tier pura (PAYG descartado)**, dentro do teto atual do Always Free verificado em 2026: **2 OCPU / 12 GB RAM / 200 GB de Block Storage total / 10 TB egress/mês**, provisionada na _home region_ **US East — Ashburn (`us-ashburn-1`)** (3 _Availability Domains_, maior disponibilidade de capacidade A1 no Free Tier puro) com **1 IPv4 público reservado gratuito**.
   - **Dimensionamento inicial em `1 OCPU / 6 GB RAM`:** a stack completa consome ~1,5–2 GB de RAM; com 6 GB, a memória fica naturalmente em **~25–33%** (acima do gatilho de 20% da política de ociosidade da Oracle) e facilita a alocação de capacidade no Free Tier puro, mantendo possibilidade de **upgrade gratuito** para até `2 OCPU / 12 GB` via _Edit Shape_ quando necessário (e com 2 GB de swap opcional em disco como margem extra para builds do Next.js).
   - **Ignorar o Free Trial (US$ 300 por 30 dias):** provisionar desde o dia 1 exclusivamente recursos marcados como _Always Free eligible_, que seguem gratuitos após o término do trial (sem possibilidade de cobrança acidental).
   - Orquestração via `docker-compose.prod.yml` com os serviços `caddy`, `web` (`next start` em modo `standalone`), `api` (`node dist/main`), `postgres` e `redis` (`--appendonly yes --maxmemory-policy noeviction`), além de volumes persistentes dedicados (`postgres_data`, `redis_data`, `opt_data`, `caddy_data`, `caddy_config`).

2. **Origem única sem domínio próprio (DuckDNS + Caddy):**
   - Usar subdomínio gratuito **DuckDNS** (ex.: `thelegacy.duckdns.org`, configurável pela env `DOMAIN`) apontando para o IPv4 público reservado da VM. Como `duckdns.org` integra a _Public Suffix List_, os navegadores isolam cookies entre subdomínios de usuários distintos.
   - **Caddy** na borda da VM termina HTTPS automaticamente via Let's Encrypt (HTTP-01 com portas `80`/`443` abertas e volume `/data` persistente para não perder certificados em redeploys) e roteia tudo sob a mesma origem:
     - `/api/*` → `api:3001` removendo o prefixo `/api` (via `handle_path /api/*`), incluindo `/api/socket.io` com upgrade nativo de WebSocket (`resolveDraftSocketEndpoint` em `apps/web/lib/draft-socket.ts` já deriva `<pathname>/socket.io` de `NEXT_PUBLIC_API_URL`);
     - todas as demais rotas (`/*`) → `web:3000`.
   - Envs públicas/internas: `NEXT_PUBLIC_API_URL=https://<DOMAIN>/api` (injetada como `build-arg` do `web`) e `WEB_URL=https://<DOMAIN>`.

3. **Política de cookies, CORS e proxy reverso (`A01-02`, `A01-05`):**
   - Manter **`sameSite: 'lax'`** como padrão do cookie `refresh_token` (preservando proteção CSRF em mutações e permitindo abertura direta de links externos de convite em `/app/federations/join/[code]`).
   - Parametrizar e validar no `env.schema.ts`:
     - `COOKIE_SAME_SITE` (default `lax`);
     - `COOKIE_DOMAIN` (vazio = _host-only_);
     - `CORS_ORIGINS` (prod = própria origem; dev = `http://localhost:3000`);
     - `TRUST_PROXY` (prod = `1` hop/Caddy; dev = `0`, eliminando `trust proxy: true` irrestrito).
   - Com domínio próprio no futuro, basta alterar `DOMAIN` (e opcionalmente colocar Cloudflare na frente); eventual separação em `app.`/`api.` permanece suportada via `COOKIE_DOMAIN`.

4. **Imagens ARM64 base Debian slim e CI/CD com build na própria VM:**
   - Utilizar base oficial **`node:22-bookworm-slim` (`>= 22.18`, Debian slim / glibc)** em vez de Alpine, evitando limitações de musl e atrito com dependências nativas (`argon2`, Prisma, etc.) e garantindo suporte ao type stripping de `@repo/database` (que migra de `devDependencies` para `dependencies` de `apps/api`). Todas as imagens oficiais usadas (`node`, `postgres`, `redis`, `caddy`) são multi-arquitetura (`linux/arm64`).
   - **Repositório público + GitHub Actions + deploy via SSH na VM:**
     ```
     PR / merge → GitHub Actions: pnpm test + pnpm lint + pnpm check-types
               → se tudo passar (branch principal): SSH na VM
               → git pull → build ARM64 nativo na VM (docker compose -f docker-compose.prod.yml up -d --build)
               → prisma migrate deploy antes do start da API + verificação GET /health
     ```
   - O build nativo `linux/arm64` na própria VM aproveita cache local de camadas Docker, evita emulação QEMU lenta e dispensa registry externo (caso o build migre no futuro para CI, o repositório público também conta com runners `ubuntu-24.04-arm` gratuitos no GitHub Actions).

5. **Requisitos obrigatórios de resiliência (em qualquer região) e lançamento em ondas:**
   - **Backup off-Oracle desacoplado (protocolo S3):** rotina diária via `cron` na VM (`pg_dump | gzip` + envio por CLI S3 padrão via variáveis `BACKUP_S3_*`, totalmente fora da aplicação NestJS/Next.js) gravando em storage S3-compatível **fora da Oracle** — iniciando com **Backblaze B2** (bucket privado, **10 GB sempre grátis sem cartão de crédito**, trocável por Cloudflare R2, AWS S3 ou qualquer outro provedor S3 alterando apenas envs) — com retenção rotativa de 14 dias e procedimento de restauração testado periodicamente.
   - **Persistência AOF no Redis (BullMQ):** ativar `--appendonly yes` em volume persistente `redis_data` + `--maxmemory-policy noeviction` para garantir que os jobs do BullMQ responsáveis por encerrar turnos de draft e leilões sobrevivam a reinícios da VM ou do container.
   - **Imagens Docker `linux/arm64`:** como a Ampere A1 é arquitetura ARM64, toda imagem gerada para produção (`api`, `web`) e toda imagem base (`caddy`, `postgres`, `redis`) deve ser construída/consumida em `linux/arm64`.
   - **Persistência de `.opt`:** binários `.opt` ficam em volume persistente dedicado (`opt_data:/data/opt`, `OPT_STORAGE_DIR=/data/opt`), mantendo a porta `OptionFileBinaryStorage` pronta para futuro adapter S3-compatível.
   - **Lançamento progressivo:** a **Onda 1** do futuro `docs/ai/plano-conserto.md` (`A01` completa + adendo `A01-21..24`) entrega um **ambiente de staging fechado** online (testers convidados, banco passível de reset, sem promessa de persistência); a abertura para a comunidade ocorre apenas após as ondas que cobrem os fluxos efetivamente usados por ela (no mínimo `A12` convites/onboarding, `A14` draft e `A15` finanças).

## Alternativas Consideradas e Rejeitadas

- **Vercel Hobby (web) + Render Free (API) + Neon Free (Postgres) + Upstash Free (Redis):**
  - Vercel Hobby proíbe uso comercial (produto B2B2C) e **não faz proxy de WebSocket** em `rewrites` externos, quebrando o Socket.IO da sala de draft;
  - Render Free dorme após 15 min de inatividade (quebrando timers BullMQ e relay do outbox, além de cold start ~1 min) e utiliza disco efêmero (perde `.opt`);
  - Neon Free (100 CU-h/mês) nunca entra em suspensão devido ao polling do outbox a cada 3 s (~182 CU-h/mês, esgotando a cota na metade do mês);
  - Upstash Free (500 mil comandos/mês) esgota em poucos dias apenas com o polling ocioso do BullMQ + Socket.IO Redis adapter.
- **Subdomínios distintos (`app.*` e `api.*`) com `COOKIE_DOMAIN` desde o início:**
  - Exige compra imediata de domínio próprio (sob a _Public Suffix List_, `duckdns.org` não permite cookie compartilhado entre subdomínios separados, nem domínios de PaaS distintos) e acrescenta complexidade de CORS sem ganho inicial; permanece suportado no futuro via `COOKIE_DOMAIN`.
- **Rewrites do Next.js self-hosted como proxy principal (`/api/*`):**
  - Redundante quando o Caddy já está na borda encerrando TLS; proxies HTTP do Next têm suporte limitado para WebSockets de longa duração e consomem memória/event-loop do processo Node do frontend sem necessidade.
- **Google Cloud Run:**
  - Escala a zero por padrão (interrompe timers BullMQ e outbox); fixar `min-instances=1` deixa de ser gratuito; conexões WebSocket possuem teto de duração de 60 minutos, incompatível com salas de draft/leilão longas.
- **Imagens base Alpine (`node:22-alpine` / musl):**
  - Rejeitada em favor de `node:22-bookworm-slim` (glibc) devido às limitações conhecidas com dependências nativas (`argon2`, binários/engines do Prisma e eventuais bibliotecas de imagem) e menor ergonomia de diagnóstico, sendo irrelevante a diferença de tamanho diante dos 200 GB de Block Storage.

- **Upgrade da conta Oracle para PAYG:**
  - Rejeitado porque a conversão exige pré-autorização temporária de ~US$ 100 no cartão internacional e a OCI não oferece bloqueio rígido automático de cobrança (apenas alertas de orçamento por e-mail). A operação permanece 100% no **Free Tier puro**.

## Consequências

- **Operação própria (self-hosted):** o projeto assume responsabilidade por atualizações do SO (unattended-upgrades), regras de firewall (OCI Security Lists/NSG + `iptables` padrão das imagens Ubuntu na Oracle), rotação de logs Docker e monitoramento externo gratuito do `GET /health` (ex.: UptimeRobot / Better Stack).
- **Backups obrigatórios fora da Oracle e Redis com AOF:** sem banco gerenciado com PITR, o cron diário de `pg_dump` para storage S3-compatível externo (14 dias) e o teste documentado de restauração são requisitos bloqueantes para preservar o Invariante 1 (ledger imutável); o Redis com AOF (`--appendonly yes` + `noeviction` + volume persistente) assegura sobrevivência dos jobs BullMQ de fechamento de turnos/leilões em reinícios.
- **Arquitetura `linux/arm64`:** toda dependência nativa adicionada ao monorepo precisa manter suporte a ARM64 em glibc; o build nativo na VM elimina gargalos de emulação QEMU.
- **Limites de capacidade, ociosidade e _home region_ `us-ashburn-1` no Free Tier puro:**
  - Começar em **`1 OCPU / 6 GB RAM`** mantém a memória naturalmente acima de 20% (~25–33% com a stack em ~1,5–2 GB), evitando a política de _Idle Compute Reclamation_ (`< 20%` simultâneo em CPU p95, rede e memória por 7 dias) sem scripts artificiais, preservando upgrade gratuito para até `2 OCPU / 12 GB` dentro do Always Free.
  - A escolha de **`us-ashburn-1`** (3 _Availability Domains_) reduz o risco de `Out of host capacity` na criação e no upgrade futuro frente às regiões do Brasil (`sa-saopaulo-1` / `sa-vinhedo-1`, 1 AD cada). A latência adicional (~110–140 ms) é absorvida sem impacto competitivo pelo servidor autoritativo (Invariante 2), pela compensação de relógio do cliente (`draft:ping`) e pelo anti-sniping nos leilões.
  - Permanecem aplicáveis as regras antifraude da OCI (1 conta Free Tier por pessoa e cartão real na verificação inicial de ~US$ 1), reforçando a obrigatoriedade do backup diário desacoplado **fora da Oracle** (Backblaze B2 via S3).
- **Portabilidade e evolução limpa:** o mesmo `docker-compose.prod.yml` sobe sem mudança de código em qualquer VPS Linux (ex.: Hetzner CAX11) se a Oracle falhar ou se a carga crescer; e a adoção futura de domínio próprio resume-se a atualizar `DOMAIN` (e, se desejado, adicionar Cloudflare na frente).
