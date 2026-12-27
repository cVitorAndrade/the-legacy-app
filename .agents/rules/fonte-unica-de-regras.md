---
trigger: model_decision
description: "Use sempre ao criar ou alterar regras de negócio, validações, limites, constantes, enums, schemas Zod, DTOs, entidades ou constraints de banco em apps/ ou packages/ (fonte única de verdade e defesa em profundidade)."
---

# Fonte Única de Regras e Defesa em Profundidade

> Toda regra tem **uma** definição canônica. **UI e API espelham via schema ou função compartilhada; o domínio é a autoridade; o banco reforça com constraint.**

## 1. Papel de cada camada

| Camada                                | Papel                                                                | Pode ser a única barreira?  |
| ------------------------------------- | -------------------------------------------------------------------- | --------------------------- |
| UI (Zod + React Hook Form)            | Feedback imediato (UX).                                              | **Nunca.**                  |
| Borda HTTP/WS (DTO `class-validator`) | Formato, tipos, limites, whitelist.                                  | Não, para regra de negócio. |
| Domínio (entidade, VO, motor puro)    | **Autoridade** sobre invariantes e regras de negócio.                | Sim: é a fonte.             |
| Banco (constraint, trigger)           | Última linha: unicidade, integridade, faixas, imutabilidade, tenant. | Não; complementa o domínio. |

## 2. Uma definição, vários consumidores

- Limites (tamanho, faixa, quantidade) são **constantes nomeadas** exportadas de um único lugar e importadas por DTO, schema Zod, entidade e citadas na migração. Proibido número mágico duplicado (`@MaxLength(50)` na API e `.max(50)` no web).
- Regras puras usadas na UI **e** na API (motor de draft, OVR, incremento mínimo de lance, saldo disponível, compilação de formatos de competição) são **uma função compartilhada**, nunca duas implementações paralelas. A UI só simula; o backend sempre revalida.
- Local da fonte compartilhada: **`packages/contracts` (`@repo/contracts`)**, formalizado no `ADR 0008` — pacote TS estritamente puro do monorepo (sem NestJS/React/Prisma) para enums, constantes nomeadas, tipos canônicos, mapa oficial de posições/aliases PES 6, catálogo declarativo `GK ↔ Linha`, tabela declarativa `AgingPolicyConfig`, funções puras compartilhadas (`calculateTotalRounds`, `hasSemifinals`, formatador monetário compacto/exato, precisão OVR `toFixed(1)`, cálculos de percentual em `bps`/`BigInt`) e schemas Zod compartilhados. O pacote **`@repo/draft-core`** permanece focado estritamente no motor de Draft, Solver 2D de viabilidade (`Posição × OVR`) e simulação determinística. Enquanto um módulo ainda não estiver migrado para `@repo/contracts`, qualquer cópia temporária no web deve ser marcada com `// TODO(fonte-unica): espelha <CONSTANTE> de <caminho>`.
- Enums de domínio (status, papéis, tipos): uma união/enum canônica; o `enum` do Prisma e o schema Zod espelham; um teste garante que os conjuntos são idênticos.
- Mensagens: a API devolve `code`; a UI traduz por `code`/`messageKey`. O texto pt-BR do backend é fallback, nunca chave de lógica.

## 3. O banco reforça

| Tipo de regra                                                 | Como o banco garante                                                                                  |
| ------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Unicidade (slug, `idempotencyKey`, membro por federação)      | `@unique` / `@@unique` (incluindo `federationId` quando a unicidade é por tenant)                     |
| Relação obrigatória                                           | FK + `NOT NULL`                                                                                       |
| Faixa numérica (atributo `1–99`, camisa `1–99`, `amount > 0`) | `CHECK` em SQL na migração (Prisma não gera `CHECK`: `prisma migrate dev --create-only` + SQL manual) |
| Tamanho máximo de texto                                       | `@db.VarChar(N)` com o mesmo `N` da constante canônica                                                |
| Conjunto fechado de valores                                   | `enum` do Prisma                                                                                      |
| Imutabilidade (ledger, auditoria)                             | trigger `BEFORE UPDATE OR DELETE OR TRUNCATE` e/ou `REVOKE`                                           |
| Isolamento multi-tenant                                       | `federationId NOT NULL` + FK + índice                                                                 |

- Violação de constraint é traduzida **no repositório** para erro tipado (`P2002` → erro `CONFLICT` com `code` estável), nunca `500`. Referência: `prisma-federation.repository.ts`.
- Constraint sem validação equivalente no domínio = bug de UX (usuário recebe conflito genérico).
- Validação no domínio sem constraint numa regra crítica (dinheiro, unicidade, tenant, contadores) = bug de integridade sob concorrência.

## 4. Testes

- Uma **tabela única de casos de fronteira** (`min - 1`, `min`, `max`, `max + 1`) aplicada ao DTO, ao schema Zod e à entidade, com o mesmo resultado esperado.
- Constraint de banco é testada em integração com PostgreSQL real (migrações aplicadas do zero), nunca com mock.
- O título do teste cita o ID da regra (ver `rastreabilidade-de-regras.md`).

## 5. Checklist ao criar ou alterar uma regra

1. Regra registrada em `docs/ai/catalogo-de-regras.md` com ID e coluna "Reforço esperado".
2. Definição canônica (constante, schema ou função pura).
3. Domínio aplica; DTO e UI importam ou espelham a mesma definição.
4. Constraint/migração quando o banco consegue garantir a regra.
5. Testes por camada citando o ID.
