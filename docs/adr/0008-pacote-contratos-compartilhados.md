# ADR 0008 — Pacote `@repo/contracts` como Fonte Única de Contratos e Regras Puras Compartilhadas

- **Status:** Aceito
- **Data:** 2026-12-27

## Contexto

Durante a micro-auditoria completa (`A01`–`A19` e varredura transversal `T00`), ficou evidente que a duplicação de constantes, enums, schemas Zod e regras puras entre `apps/api` e `apps/web` gerou regressões recorrentes e divergências diretas de comportamento:

1. **Divergências de domínio e validação:** piso de OVR `60`/`70` espalhado no frontend contra `1..99` no backend; 4 algoritmos diferentes de distribuição `clube → divisão`; 5 fórmulas/precisões diferentes para `averageOvr` e `Top 11` / `XI Titular`; sigla inexistente `SWB` e aliases PES 6 divergentes entre `@repo/draft-core`, `apps/web/lib/utils.ts` e `pes6-player.constants.ts`; `hasSemifinals = totalSlots >= 4` replicado em 4 arquivos; `totalSeasonRounds` truncado em `38` no backend vs `62` no Wizard.
2. **Divergências financeiras e de formatação:** `Math.trunc` em float no simulador web contra `Money.applyBasisPoints(bps, 'half_up')` em `BigInt` no backend; 4 formatadores monetários distintos; percentuais sem padrão único entre DTOs e cálculo monetário.
3. **Escopo do `@repo/draft-core`:** o pacote `@repo/draft-core` foi concebido especificamente para o motor de Draft, o Solver 2D de viabilidade (`Posição × OVR`) e a simulação determinística. Sobrecarregá-lo com contratos de autenticação, competições, finanças, partidas, treinos, mercado e formatação monetária diluiria sua coesão e criaria acoplamento artificial.
4. **Regra em aberto:** `.agents/rules/fonte-unica-de-regras.md` exigia decisão formal via ADR para criação e nome do pacote de contratos compartilhados no monorepo.

## Decisão

1. **Criação do pacote `packages/contracts` (`@repo/contracts`):**
   - Pacote TypeScript **estritamente puro** no monorepo, **sem** dependências de NestJS, React, Next.js, Prisma, Socket.IO ou APIs exclusivas de browser/Node.
   - Publica exclusivamente **named exports** e é consumido por `apps/api`, `apps/web` e (quando aplicável para constantes/tipos base) `packages/draft-core`.
   - **Escopo oficial de `@repo/contracts`:**
     - **Enums, constantes nomeadas e tipos canônicos** de domínio e borda (papéis, status, limites como `MIN_SQUAD_SIZE = 11`, `MAX_SQUAD_SIZE = 32`, `MAX_LEAGUE_ROUNDS = 62`, `MAX_CUPS = 10`, faixa de OVR `1..99`, códigos de erro estáveis `code`, contrato de `ValidationPipe`).
     - **Mapas e catálogos declarativos globais do PES 6:** mapa oficial das 12 posições e aliases PES 6 (`GK..CF`, sem `SWB`), catálogo declarativo global de elegibilidade `GK ↔ Linha` (`TRN-POS-01`) e tabela declarativa de envelhecimento/aposentadoria (`AgingPolicyConfig` — `TRN-AGE-01`).
     - **Funções puras compartilhadas entre API e Web:** `calculateTotalRounds`, `hasSemifinals`, cálculo e formatação de precisão OVR (`toFixed(1)`, separando `Top 11` vs `XI Titular`), formatador monetário compacto/exato com `currencySymbol`, e aritmética inteira de percentuais em `bps` (`BigInt` com arredondamento `half_up`, espelhando `Money.applyBasisPoints`).
     - **Schemas Zod compartilhados** (contratos de configuração da federação/temporada, storage versionado dos passos do Wizard e payloads compartilhados).

2. **Fronteira preservada com `@repo/draft-core`:**
   - `@repo/draft-core` permanece focado estritamente em seu escopo original: **motor de Draft**, **Solver 2D de viabilidade (`Posição × OVR`)** e **simulação determinística** (`balanced_auto`, regras da sala de draft e leilão de abertura).
   - `@repo/draft-core` pode depender de `@repo/contracts` para consumir tipos base, limites e mapa de posições PES 6; nunca o contrário (grafo acíclico: `@repo/contracts` → `@repo/draft-core` → `apps/{api,web}`).

3. **Convenção zero-float para percentuais e validação estruturada na borda:**
   - **Percentuais (`tempo-dinheiro-e-unidades.md`):** zero float em toda a stack. DTOs, configurações da federação e Wizard usam inteiros `0..100` com sufixo explícito `*Percent` (`@IsInt()`, ex.: `marketTaxPercent`, `releaseRefundPercent`, `minBidIncrementPercent`). Na camada de cálculo monetário (backend e simuladores do frontend), converte-se `percent * 100` para basis points (`bps`, escala `0..10_000`) executando sempre em `BigInt` via `Money.applyBasisPoints(bps, 'half_up')`. Futuras regras com fração decimal (ex.: `2,5%`) devem usar explicitamente o sufixo `*Bps` (`Int 0..10_000`).
   - **Validação HTTP (`contratos-de-api.md`):** `ValidationPipe` global emite `statusCode: 400`, `code: "VALIDATION_ERROR"`, `message` legível pt-BR e `details: Array<{ field: string; code: string; message: string }>` preservando caminhos aninhados (ex.: `leagues[0].pointsWin`, `overallRules[1].max`), cujo tipo de contrato reside em `@repo/contracts`.

## Alternativas Consideradas

- **Colocar todos os contratos dentro de `@repo/draft-core`:** rejeitada por misturar regras de finanças, competições, treinos, mercado e auth dentro de um pacote cujo domínio é o motor de draft, dificultando manutenção e limites de dependência.
- **Manter cópias sincronizadas manualmente com comentários `// TODO(fonte-unica)`:** rejeitada por já ter demonstrado alto índice de drift na auditoria `A01`–`A19` + `T00` (mais de 15 achados críticos/altos oriundos de cópias divergentes).
- **Gerar OpenAPI/SDK automaticamente a partir de decorators NestJS:** não substitui funções puras executáveis no cliente (como `calculateTotalRounds`, `hasSemifinals`, formatadores, catálogo `GK ↔ Linha` e simuladores determinísticos) e adiciona atrito de geração de build neste estágio; poderá complementar futuramente sem conflitar com `@repo/contracts`.

## Consequências

- **Grafo de build Turborepo:** `packages/contracts` entra como pacote raiz leve compilado antes de `@repo/draft-core`, `apps/api` e `apps/web` (`^build`).
- **Migração incremental por ondas:** o pacote nasce na onda de fundação do `docs/ai/plano-conserto.md`, absorvendo progressivamente as constantes, enums, schemas e funções puras conforme cada módulo é saneado, com suíte de testes unitários própria executada por `pnpm test`.
- **Fonte única real:** qualquer regra compartilhada criada a partir desta decisão deve nascer em `@repo/contracts` (ou `@repo/draft-core` se exclusiva do motor de draft), encerrando a prática de duplicar constantes/funções entre `apps/api` e `apps/web`.
