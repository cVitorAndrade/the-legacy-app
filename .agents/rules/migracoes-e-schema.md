---
trigger: model_decision
description: "Use ao alterar packages/database/prisma/schema.prisma ou criar/revisar migrações SQL no PostgreSQL (expand/contract, CHECK constraints, triggers, índices, backfill e rollback)."
---

# Migrações e Evolução de Schema

Complementa `database-prisma.md` e a regra do ledger.

## Princípios

- **Proibido criar migrações manualmente (regra inviolável):** toda migração nova deve ser criada **exclusivamente pela CLI oficial do Prisma** (`pnpm --filter @repo/database exec dotenv -e ../../.env -- prisma migrate dev --create-only --name <nome>`). Nunca crie pastas/timestamps via `mkdir` nem gere arquivos de migração manualmente com `prisma migrate diff`.
- **Bloqueio por ambiente não-interativo / TTY:** se `prisma migrate dev --create-only` falhar por exigir confirmação interativa de `⚠️ Warnings` em terminal sem TTY (ex.: novos `@@unique` em tabelas existentes ou detecção de ambiente de agente pelo Prisma), **pare imediatamente**, **não** improvise criação manual nem mascare variáveis de ambiente do agente — informe o comando exato para o desenvolvedor executar no terminal interativo e só edite o `migration.sql` (para `CHECK`s, triggers e índices parciais) depois que a CLI oficial gerar o arquivo.
- Nunca edite migração já aplicada; nunca use `prisma db push` em ambiente compartilhado. Toda mudança de schema é uma migração nova e versionada.
- **Revise o SQL gerado** em `migration.sql` antes de commitar: drops, recriação de coluna e perda de dados aparecem ali, não no `schema.prisma`.
- Uma migração = uma intenção. Não misture refatoração de schema com feature.

## Mudanças sem quebra (expand → migrate → contract)

- **Renomear coluna/tabela:** adicionar a nova → escrever nas duas/copiar dados → ler da nova → remover a antiga em migração posterior. Nunca rename direto em coluna em uso.
- **Nova coluna obrigatória em tabela com dados:** adicionar nullable ou com default → backfill → `SET NOT NULL` em seguida.
- **Remover coluna:** primeiro o código para de usá-la (deploy), depois a migração remove.
- **Enum:** adicionar valor é seguro; remover/renomear exige migrar os dados antes.
- Backfill de dados é idempotente e, em tabelas grandes, feito em lotes. No ledger, backfill = novos lançamentos.

## O banco reforça regras

- `CHECK`, triggers e índices parciais não são gerados pelo Prisma: crie com `pnpm --filter @repo/database migrate --create-only --name <nome>` e edite o SQL, com comentário `-- Regra: <ID>` (ver `rastreabilidade-de-regras.md`).
- Constraint nova sobre dados existentes: valide os dados antes (ou `NOT VALID` + `VALIDATE CONSTRAINT`) para a migração não falhar em produção.
- Unicidade por tenant inclui `federationId` na chave composta.
- Datas (ADR 0006 — `PLT-TIM-01`): todas as colunas `DateTime` no PostgreSQL devem usar **`@db.Timestamptz(3)`** (UTC explícito). Migração das colunas existentes deve usar `USING "<col>" AT TIME ZONE 'UTC'`.
- Soft-delete de usuários (`IDN-DEL-01`): tabelas históricas referenciando `users(id)` (`federation_members`, `trophies`, `match_reports`, `federation_invite_redemptions`) usam `onDelete: Restrict` (nunca `Cascade` que destrua histórico).

## Revisão

- Mudança destrutiva (drop, tipo incompatível, `NOT NULL` sem default) → plano de rollback descrito no PR.
- Após alterar o schema: `pnpm --filter @repo/database generate`, ajustar mappers e seus testes no mesmo PR.
- Constraint/trigger nova → teste de integração com PostgreSQL real provando que o banco rejeita o dado inválido.
