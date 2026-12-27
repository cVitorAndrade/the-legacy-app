---
trigger: always_on
description: "Invariantes globais de arquitetura, segurança, isolamento multi-tenant e estilo de código do projeto The Legacy."
---

# Invariantes Globais — The Legacy

1. **Exports:**
   - Utilize **exclusivamente named exports** (`export class`, `export function`, `export const`) em todo o código.
   - `export default` é restrito a arquivos de roteamento/configuração do Next.js (`page.tsx`, `layout.tsx`, `next.config.ts`) e configs de ferramentas (`eslint.config.*`).
2. **Isolamento Multi-Tenant (Federação):**
   - No domínio do The Legacy, a **Federação** (`federationId`) é a entidade máxima e unidade de isolamento (tenant) raiz (não há `Organization` acima).
   - Toda entidade, consulta, mutação, fila ou evento de domínio escopado a uma federação (temporadas, competições, clubes, jogadores, convites, leilões, propostas, partidas, treinos, finanças, auditoria) deve validar e filtrar explicitamente pelo `federationId` obtido do contexto autenticado e pelo papel do membro (`owner`, `admin`, `commissioner`, `member`).
3. **Fronteira Backend vs Banco de Dados:**
   - Apenas `apps/api` (via repositórios em `infrastructure/database/prisma/`) acessa o `@repo/database`.
   - `apps/web` **nunca** importa `@repo/database` nem acessa o banco diretamente; toda comunicação ocorre via HTTP/WebSockets com `apps/api`.
4. **Segurança & Credenciais:**
   - Nunca exponha hashes de senha (`user.password`, `identities.passwordHash`), hashes de refresh token (`tokenHash`) ou segredos de JWT nos retornos de Use Cases ou respostas HTTP.
   - O `refresh_token` trafega exclusivamente em cookie `httpOnly`, `sameSite: 'lax'` (parametrizado via `COOKIE_SAME_SITE`, default `lax` conforme `ADR 0007` para não quebrar links externos `/app/federations/join/[code]`), `secure` em produção.
   - Nunca leia variáveis de ambiente diretamente sem validação; use o schema Zod do `EnvModule` no backend.
5. **Qualidade & Tipagem:**
   - Não introduza `console.log` em código de produção.
   - Não faça imports relativos para dentro de `packages/ui/dist` ou `packages/ui/src`; use sempre o alias do pacote `@repo/ui/*`.
6. **Testes Automatizados Obrigatórios (Definition of Done):**
   - Todo módulo, entidade, caso de uso, mapper, repositório, DTO, controller, guard, filter, adapter ou correção de bug **DEVE** ser entregue com testes automatizados cobrindo caminho feliz, erros esperados e casos de borda.
   - Consulte a matriz completa de obrigatoriedade e checklists em `docs/ai/politica-de-testes.md` e `.agents/rules/testing-mandatory.md`. Nenhum código sem testes pode ser considerado concluído.
