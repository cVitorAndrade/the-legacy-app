# Runbook de Produção / Staging — THE LEGACY (`ADR 0007`)

> **Arquitetura alvo:** 1 VM **Oracle Cloud Always Free** (`VM.Standard.A1.Flex`, `1 OCPU / 6 GB RAM`, `Ubuntu 24.04 ARM64`, região `us-ashburn-1`) + **DuckDNS** + **Caddy** (TLS automático Let's Encrypt, origem única) + **Backblaze B2** (backup diário S3 off-Oracle).
>
> **Pré-requisito:** este runbook operacionaliza o **Checkpoint `7D`** (zero código novo — toda a stack, Dockerfiles ARM64, workflows e scripts já estão prontos no repositório desde o Bloco `1D`).

---

## 1. Provisionamento dos Recursos Gratuitos (Fora do Código)

### 1.1 VM Oracle Cloud Always Free (`us-ashburn-1`, Free Tier Puro)

1. Crie a conta Oracle Cloud na _home region_ **US East (Ashburn) — `us-ashburn-1`** e ignore o Free Trial (crie apenas recursos marcados como **Always Free eligible**; **não** converta para PAYG).
2. Provisione uma instância Compute com:
   - **Image:** `Canonical Ubuntu 24.04` (Minimal ou Standard, `aarch64` / ARM64)
   - **Shape:** `VM.Standard.A1.Flex` — **`1 OCPU` / `6 GB RAM`** _(mantém uso natural em ~25–33%, acima do gatilho de 20% da política de ociosidade, com upgrade gratuito posterior para até `2 OCPU / 12 GB`)_
   - **Boot Volume:** `50 GB` (dentro do teto gratuito de 200 GB)
   - **SSH Key:** adicione sua chave pública pessoal ED25519
3. Reserve **1 IPv4 público estático** (Always Free) e associe à VNIC da instância.
4. Na **OCI Security List** (ou NSG) da subnet pública, libere tráfego **Ingress**:
   - TCP `22` (SSH — restrinja ao seu IP se possível, ou mantenha apenas chave pública + sem senha)
   - TCP `80` (HTTP — obrigatório para HTTP-01 Let's Encrypt do Caddy)
   - TCP `443` (HTTPS) e UDP `443` (HTTP/3 QUIC, opcional)
   - **Nunca** exponha portas `3000`, `3001`, `5432` ou `6379` para a internet.

### 1.2 Configuração Inicial da VM (SSH como `ubuntu`)

Execute na VM:

```bash
# 1. Atualizar sistema e habilitar atualizações automáticas de segurança
sudo apt-get update && sudo apt-get upgrade -y
sudo apt-get install -y ca-certificates curl git gnupg ufw unattended-upgrades unzip

# 2. Criar swap de 2 GB (margem segura para builds Next.js em 6 GB RAM)
sudo fallocate -l 2G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab

# 3. Liberar portas 80 e 443 no iptables padrão das imagens Ubuntu da Oracle
sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 80 -j ACCEPT
sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 443 -j ACCEPT
sudo iptables -I INPUT 6 -m state --state NEW -p udp --dport 443 -j ACCEPT
sudo apt-get install -y iptables-persistent
sudo netfilter-persistent save

# 4. Instalar Docker Engine + Docker Compose plugin (ARM64)
sudo install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg | sudo gpg --dearmor -o /etc/apt/keyrings/docker.gpg
sudo chmod a+r /etc/apt/keyrings/docker.gpg
echo \
  "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/ubuntu \
  $(. /etc/os-release && echo "$VERSION_CODENAME") stable" | \
  sudo tee /etc/apt/sources.list.d/docker.list > /dev/null
sudo apt-get update
sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
sudo usermod -aG docker "$USER"

# 5. Instalar AWS CLI v2 (ARM64) para os scripts S3 (Backblaze B2 / R2 / S3)
curl -fsSL "https://awscli.amazonaws.com/awscli-exe-linux-aarch64.zip" -o /tmp/awscliv2.zip
unzip -q /tmp/awscliv2.zip -d /tmp
sudo /tmp/aws/install
rm -rf /tmp/aws /tmp/awscliv2.zip
aws --version
```

> Saia e reconecte via SSH para aplicar o grupo `docker` à sua sessão (`docker ps` deve rodar sem `sudo`).

### 1.3 Chave SSH Dedicada para Deploy (GitHub Actions)

Na VM (ou na sua máquina local):

```bash
ssh-keygen -t ed25519 -C "github-actions-thelegacy-deploy" -f ~/.ssh/thelegacy_deploy -N ""
cat ~/.ssh/thelegacy_deploy.pub >> ~/.ssh/authorized_keys
chmod 600 ~/.ssh/authorized_keys
```

- Copie o conteúdo da **chave privada** (`~/.ssh/thelegacy_deploy`) para o secret `DEPLOY_SSH_KEY` no GitHub Actions e depois apague o arquivo privado da VM (se gerado nela).

### 1.4 Subdomínio DuckDNS

1. Acesse [duckdns.org](https://www.duckdns.org/), crie seu subdomínio (ex.: `thelegacy.duckdns.org`) e aponte para o **IPv4 público reservado** da VM Oracle.
2. Valide propagação DNS antes de iniciar o Caddy:
   ```bash
   dig +short thelegacy.duckdns.org
   ```

### 1.5 Bucket Privado Backblaze B2 (Backup Off-Oracle)

1. Crie uma conta gratuita no **Backblaze B2** (10 GB grátis sem cartão de crédito).
2. Crie um bucket **Private** (ex.: `thelegacy-pg-backups`) e anote o **Endpoint S3** exibido no painel (ex.: `https://s3.us-east-005.backblazeb2.com`) e a **Region** (`us-east-005`).
3. Em **Application Keys**, gere uma chave restrita **apenas a esse bucket** com permissão de leitura/escrita/remoção (necessária para a retenção de 14 dias) e guarde `keyID` e `applicationKey`.

---

## 2. Clonagem do Repositório e Configuração de `.env.prod`

Na VM:

```bash
sudo mkdir -p /opt/the-legacy
sudo chown -R "$USER:$USER" /opt/the-legacy
git clone https://github.com/<SEU_USUARIO>/<SEU_REPO>.git /opt/the-legacy
cd /opt/the-legacy

cp .env.prod.example .env.prod
chmod 600 .env.prod
```

Gere segredos fortes e preencha `/opt/the-legacy/.env.prod`:

```bash
# Senha do PostgreSQL (use o mesmo valor em POSTGRES_PASSWORD e DATABASE_URL)
openssl rand -hex 24

# ACCESS_TOKEN_SECRET (>= 32 chars)
openssl rand -hex 32
```

### Inventário Completo de Variáveis e GitHub Secrets

| Variável / Secret             | Onde configurar       | Valor / Exemplo                                                                    |
| :---------------------------- | :-------------------- | :--------------------------------------------------------------------------------- |
| `DOMAIN`                      | `.env.prod` (VM)      | `thelegacy.duckdns.org`                                                            |
| `NEXT_PUBLIC_API_URL`         | `.env.prod` (VM)      | `https://thelegacy.duckdns.org/api`                                                |
| `WEB_URL`                     | `.env.prod` (VM)      | `https://thelegacy.duckdns.org`                                                    |
| `CORS_ORIGINS`                | `.env.prod` (VM)      | `https://thelegacy.duckdns.org`                                                    |
| `NODE_ENV`                    | `.env.prod` (VM)      | `production`                                                                       |
| `API_PORT`                    | `.env.prod` (VM)      | `3001`                                                                             |
| `TRUST_PROXY`                 | `.env.prod` (VM)      | `1`                                                                                |
| `COOKIE_SAME_SITE`            | `.env.prod` (VM)      | `lax`                                                                              |
| `COOKIE_DOMAIN`               | `.env.prod` (VM)      | _(vazio — cookie host-only)_                                                       |
| `POSTGRES_USER`               | `.env.prod` (VM)      | `thelegacy`                                                                        |
| `POSTGRES_PASSWORD`           | `.env.prod` (VM)      | `<openssl rand -hex 24>`                                                           |
| `POSTGRES_DB`                 | `.env.prod` (VM)      | `thelegacy`                                                                        |
| `DATABASE_URL`                | `.env.prod` (VM)      | `postgresql://thelegacy:<POSTGRES_PASSWORD>@postgres:5432/thelegacy?schema=public` |
| `REDIS_URL`                   | `.env.prod` (VM)      | `redis://redis:6379`                                                               |
| `REDIS_MAXMEMORY`             | `.env.prod` (VM)      | `512mb`                                                                            |
| `ACCESS_TOKEN_SECRET`         | `.env.prod` (VM)      | `<openssl rand -hex 32>`                                                           |
| `ACCESS_TOKEN_EXPIRES_IN_MS`  | `.env.prod` (VM)      | `900000`                                                                           |
| `REFRESH_TOKEN_EXPIRES_IN_MS` | `.env.prod` (VM)      | `604800000`                                                                        |
| `OPT_STORAGE_DIR`             | `.env.prod` (VM)      | `/data/opt`                                                                        |
| `BACKUP_S3_ENDPOINT`          | `.env.prod` (VM)      | `https://s3.us-east-005.backblazeb2.com`                                           |
| `BACKUP_S3_REGION`            | `.env.prod` (VM)      | `us-east-005`                                                                      |
| `BACKUP_S3_BUCKET`            | `.env.prod` (VM)      | `thelegacy-pg-backups`                                                             |
| `BACKUP_S3_ACCESS_KEY_ID`     | `.env.prod` (VM)      | `keyID` da Application Key restrita ao bucket                                      |
| `BACKUP_S3_SECRET_ACCESS_KEY` | `.env.prod` (VM)      | `applicationKey` da Application Key restrita ao bucket                             |
| `BACKUP_RETENTION_DAYS`       | `.env.prod` (VM)      | `14`                                                                               |
| `DEPLOY_HOST`                 | GitHub Actions Secret | IPv4 público reservado da VM (ou subdomínio DuckDNS)                               |
| `DEPLOY_USER`                 | GitHub Actions Secret | `ubuntu`                                                                           |
| `DEPLOY_SSH_KEY`              | GitHub Actions Secret | Conteúdo completo da chave privada ED25519                                         |
| `DEPLOY_PORT`                 | GitHub Actions Secret | `22`                                                                               |
| `DEPLOY_PATH`                 | GitHub Actions Secret | `/opt/the-legacy`                                                                  |
| `DEPLOY_SSH_KNOWN_HOSTS`      | GitHub Actions Secret _(opcional)_ | Saída de `ssh-keyscan -p 22 <DEPLOY_HOST>` (ativa `StrictHostKeyChecking=yes`) |

---

## 3. Instalação do `cron` Diário de Backup Off-Oracle

Na VM, agende o backup diário às 03:00 UTC com log em `/var/log/thelegacy-backup.log`:

```bash
sudo touch /var/log/thelegacy-backup.log
sudo chown "$USER:$USER" /var/log/thelegacy-backup.log

(crontab -l 2>/dev/null; echo "0 3 * * * /opt/the-legacy/scripts/backup-postgres-s3.sh >> /var/log/thelegacy-backup.log 2>&1") | crontab -
crontab -l
```

---

## 4. Checklist de Execução do Checkpoint `7D` (7 Passos Obrigatórios)

Execute na ordem exata abaixo após provisionar a VM, DuckDNS e Backblaze B2:

1. **Recursos Provisionados:** VM Oracle `1 OCPU / 6 GB RAM` em `us-ashburn-1` com IPv4 reservado, swap 2 GB, portas `22/80/443`, DuckDNS resolvendo e bucket privado Backblaze B2 criado.
2. **Variáveis e Secrets Preenchidos:** `/opt/the-legacy/.env.prod` (`chmod 600`) completo + 5 secrets cadastrados no GitHub Actions (`DEPLOY_HOST`, `DEPLOY_USER`, `DEPLOY_SSH_KEY`, `DEPLOY_PORT`, `DEPLOY_PATH`).
3. **Pipeline de Deploy Real (`deploy.yml`) e Build ARM64 na VM:**
   - No GitHub Actions, execute manualmente **Deploy Production (SSH ARM64)** (`workflow_dispatch`).
   - Confirme na VM que todos os 5 serviços estão `healthy`:
     ```bash
     cd /opt/the-legacy
     docker compose --env-file .env.prod -f docker-compose.prod.yml ps
     ```
4. **TLS Automático (Let's Encrypt) e Healthcheck:**
   ```bash
   curl -fsS "https://${DOMAIN}/api/health"
   ```
   - Esperado: HTTP `200` com `{"status":"ok","timestamp":"...","checks":{"database":"up","redis":"up"}}`.
   - Abra `https://<DOMAIN>` no navegador e valide o cadeado HTTPS sem avisos.
5. **Auth, Cookies e Links de Convite sob Origem Única (`A01-02`):**
   - Crie uma conta de teste, faça login e confirme no DevTools que `refresh_token` possui `HttpOnly`, `Secure`, `SameSite=Lax` e sem `Domain`.
   - Recarregue `/app` (sessão mantida sem redirecionar para `/login`).
   - Abra um link externo `/app/federations/join/<codigo>` a partir de outro site/chat e confirme que o cookie é preservado (`SameSite=Lax`).
   - Faça logout e confirme a limpeza do cookie.
6. **WebSocket, Persistência `.opt` e Redis AOF (`A01-22`, `A01-24`):**
   - Valide handshake WebSocket em `wss://<DOMAIN>/api/socket.io` (ou abra uma Sala de Draft) sem `404` nem erro CORS.
   - Suba 1 arquivo `.opt` de teste, reinicie a stack e valide a persistência em `/data/opt` e no Redis:
     ```bash
     docker compose --env-file .env.prod -f docker-compose.prod.yml restart
     docker compose --env-file .env.prod -f docker-compose.prod.yml exec -T api ls -la /data/opt
     docker compose --env-file .env.prod -f docker-compose.prod.yml exec -T redis redis-cli CONFIG GET appendonly maxmemory-policy
     ```
7. **Backup & Restore Real no Backblaze B2 (`A01-24`):**
   ```bash
   cd /opt/the-legacy
   ./scripts/backup-postgres-s3.sh

   # Liste o objeto mais recente no bucket B2 e teste restauração em banco temporário:
   ./scripts/restore-postgres.sh \
     --s3-key "postgres/thelegacy-pg-<TIMESTAMP>.sql.gz" \
     --target-db thelegacy_restore_check \
     --create-db \
     --drop-after-verify
   ```
   - Ative o `cron` diário (Seção 3) e cadastre um monitor externo gratuito apontando para `https://<DOMAIN>/api/health` (ex.: UptimeRobot ou Better Stack).

---

## 5. Smoke Test Local (Sem VM Oracle / Sem HTTPS)

Para validar toda a stack localmente em máquina com Docker:

```bash
DOMAIN=:80 \
NEXT_PUBLIC_API_URL=http://localhost/api \
WEB_URL=http://localhost \
CORS_ORIGINS=http://localhost \
NODE_ENV=production \
API_PORT=3001 \
TRUST_PROXY=1 \
COOKIE_SAME_SITE=lax \
COOKIE_DOMAIN="" \
POSTGRES_USER=thelegacy \
POSTGRES_PASSWORD=local_smoke_password_123 \
POSTGRES_DB=thelegacy \
DATABASE_URL=postgresql://thelegacy:local_smoke_password_123@postgres:5432/thelegacy?schema=public \
REDIS_URL=redis://redis:6379 \
ACCESS_TOKEN_SECRET=local-smoke-access-token-secret-minimum-32-chars \
ACCESS_TOKEN_EXPIRES_IN_MS=900000 \
REFRESH_TOKEN_EXPIRES_IN_MS=604800000 \
OPT_STORAGE_DIR=/data/opt \
docker compose -f docker-compose.prod.yml up -d --build

curl -fsS http://127.0.0.1/api/health
```

Para encerrar e limpar volumes temporários locais:

```bash
docker compose -f docker-compose.prod.yml down -v
```

---

## 6. Diagnóstico, Rollback e Portabilidade

- **Logs em tempo real:**
  ```bash
  docker compose --env-file .env.prod -f docker-compose.prod.yml logs -f --tail=200 api web caddy
  ```
- **Rollback de código para commit anterior:**
  ```bash
  cd /opt/the-legacy
  git checkout <COMMIT_ESTAVEL>
  docker compose --env-file .env.prod -f docker-compose.prod.yml up -d --build
  ```
  _(Atenção: migrações SQL já aplicadas nunca são revertidas automaticamente. Se precisar restaurar o backup `.sql.gz` diretamente sobre o banco principal, **pare o container `api` antes** para evitar locks com o outbox/conexões ativas e suba novamente após a conclusão:)_
  ```bash
  docker compose --env-file .env.prod -f docker-compose.prod.yml stop api
  ./scripts/restore-postgres.sh --s3-key "postgres/thelegacy-pg-<TIMESTAMP>.sql.gz" --target-db "$POSTGRES_DB" --allow-primary-db
  docker compose --env-file .env.prod -f docker-compose.prod.yml start api
  ```
- **Migração para domínio próprio ou outra VPS Linux (ex.: Hetzner CAX11):**
  - **Domínio próprio:** aponte o registro `A` para o IPv4 da VM, atualize `DOMAIN`, `NEXT_PUBLIC_API_URL`, `WEB_URL` e `CORS_ORIGINS` em `.env.prod` e execute `docker compose --env-file .env.prod -f docker-compose.prod.yml up -d --build`.
  - **Outra VPS:** clone o repositório, copie `.env.prod`, suba `postgres`, restaure o último dump do Backblaze B2 via `restore-postgres.sh` e suba o restante da stack com `docker compose`.
