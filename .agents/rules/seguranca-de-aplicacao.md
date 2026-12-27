---
trigger: model_decision
description: "Use ao implementar ou revisar rotas HTTP/WS, autenticação, autorização/guards, acesso multi-tenant (IDOR), validação de entrada, uploads (.opt/imagens), rate limit, cookies, logs ou renderização de dados de usuário em apps/api e apps/web."
---

# Segurança de Aplicação (baseline OWASP)

Complementa `core-invariants.md` (credenciais e cookies) e o isolamento por `federationId`.

## Autorização (OWASP A01)

- **Negado por padrão:** rota nova nasce autenticada. Rota pública só com marcação explícita e justificativa no PR.
- Autorização em duas camadas: guard (membro + papel na federação) **e** caso de uso no nível do recurso, carregando por `{ id, federationId }`, nunca só por `id` (IDOR).
- O papel exigido é declarado por rota; a matriz papel × ação é testada com `it.each`.
- Esconder botões por papel na UI é cosmético: o servidor sempre decide.

## Entrada (A03)

- Validação na borda (DTO com whitelist) **e** no domínio.
- Proibido espalhar `body`/DTO em entidade ou no `data` do Prisma (mass assignment): mapeie campo a campo.
- SQL bruto só com `$queryRaw` em tagged template. Proibido `$queryRawUnsafe` / `$executeRawUnsafe` com dado externo.
- Limites explícitos: tamanho do body, `@ArrayMaxSize`, `@MaxLength`, tamanho de upload.
- Nada de `eval`, `new Function` ou `RegExp` montada com entrada do usuário (ReDoS).

## Uploads (`.opt`, imagens)

- Valide tamanho máximo e magic bytes/assinatura, não a extensão nem o `Content-Type`.
- Nome de armazenamento gerado pelo servidor (UUID); nunca monte caminho a partir do nome enviado (path traversal).
- Armazene fora de diretório servido estaticamente; processe em worker.

## Sessão e abuso (A07)

- Rate limit por IP e por usuário em login, signup, refresh, resgate de convite, uploads/parse de `.opt` e lances usando `@nestjs/throttler` com storage Redis (`A01` Decisão #5).
- Tokens e códigos gerados por `Random` criptográfico com entropia adequada; convites com expiração, limite de uso e rate limit no resgate.
- Armazene apenas hash de tokens; compare segredos em tempo constante.

## Dados sensíveis e logs (A09)

- Nunca logar: senha, hashes, tokens, cookies, header `Authorization`, variáveis de ambiente, e-mail completo.
- Erro inesperado: resposta genérica ao cliente; detalhe só no log, com `correlationId`.
- Frontend: segredo nunca em `NEXT_PUBLIC_*`; Server Components não repassam campos sensíveis via props para Client Components.

## Navegador

- Proibido `dangerouslySetInnerHTML` com conteúdo de usuário.
- URLs fornecidas pelo usuário (logo, avatar, links) são validadas com allowlist de esquema (`https:`); nunca `javascript:` nem `data:` arbitrário.
- API com headers de segurança (`helmet`), `TRUST_PROXY` numérico (1 hop em prod sob Caddy / 0 em dev) e CORS com allowlist de origens (`CORS_ORIGINS`) vinda do `EnvConfig` (`A01` Decisão #1 / `ADR 0007`).

## Dependências (A06)

- Nova dependência exige justificativa e `pnpm audit` sem vulnerabilidade alta/crítica não tratada.

## Testes obrigatórios de segurança

- Sem token → `401`; papel insuficiente → `403`; recurso de outra federação → `404`; campo extra no payload → `400`; upload com assinatura inválida → rejeitado; resposta sem campos sensíveis.
