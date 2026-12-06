# ADR 0001 — Tenant Raiz (`Federation`), Stack de Tempo Real/Filas e Arquitetura Binária do OPT (PC e PS2)

- **Status:** Aceito
- **Data:** 2026-12-06

## Contexto

Antes de iniciar a implementação dos módulos de negócio e migrations do backend (`apps/api` e `packages/database`), existiam decisões em aberto e pequenas divergências entre documentação, regras de agente e frontend:
1. O escopo multi-tenant variava entre `Organization`, `Community` (`communityId`) e `Federation` (`federationId`).
2. A estrutura de camadas do backend oscilava entre `interfaces/` e o padrão real em produção (`infrastructure/http/`).
3. Não estava definida a tecnologia de tempo real/filas nem o momento de introdução do Redis.
4. A manipulação do Option File do PES 6 (`.opt`) tinha referências externas em Python e Java, mas precisávamos decidir runtime, plataformas suportadas (PC vs PS2), escopo de escrita (transferências, camisas, treinos, táticas) e impactos no schema do banco.

## Decisão

1. **`Federation` (`federationId`) é a entidade máxima e tenant raiz:** não haverá camada `Organization` acima de `Federation`. Todas as tabelas, guards, eventos e logs usam `federationId` como escopo de isolamento.
2. **Camadas do backend NestJS:** mantemos o padrão consolidado em `apps/api/AGENTS.md` (`domain/`, `application/`, `infrastructure/{database/prisma,http,ws,queues,binary}`), enriquecendo `ApplicationError`/`DomainError` com `code` estável e mapeamento completo de status HTTP (`401/403/404/409/422`).
3. **Tempo real e filas (introduzidos a partir da Fase 4 — Draft):**
   - **Fases 0 a 3:** apenas PostgreSQL + Prisma 7 (evita complexidade operacional prematura).
   - **A partir da Fase 4:** **Socket.IO** (`@nestjs/platform-socket.io`) para tempo real + **Redis + BullMQ** para timers persistentes (draft/leilão), rate limiting, pub/sub e posteriormente worker assíncrono de `.opt`.
   - Estado autoritativo permanece no PostgreSQL; broadcast só após commit com `sequence` monotônico.
4. **Option File (`.opt`) 100% em TypeScript/Node com suporte a PC e PS2:**
   - Implementação pura em TypeScript (`Uint8Array`/`Buffer`/`DataView`) executada via worker BullMQ na Fase 7 — **sem** manter runtimes Python ou JVM em produção.
   - Separação em **Container Codec** (`pc_raw`, `ps2_psu`, `ps2_xps`, `ps2_max` com LZARI+CRC32) + **Core Payload Codec** canônico de `1.191.936` bytes (`0x123000`), já que os 10 blocos, a Camada 2 (`0x7AB3684C`) e os 10 checksums são idênticos entre PC e PS2.
   - Cobertura completa de leitura e escrita: jogadores (**26 atributos `1–99`**, **4 atributos `1–8`**, `injuryTolerance` `A/B/C`, 12 posições e **23 estrelas**), clubes (`0..139`), elencos (`32` vagas sincronizadas com `Formations.getSlot()`), números de camisa (`1..99`) e formações/táticas (`364` bytes, 3 planos + 6 batedores + 4 estratégias + 4 Team Settings).
   - **Overall (OVR) nativo da plataforma:** como o `.opt` não armazena OVR, o valor é calculado deterministicamente pela plataforma por fórmula ponderada por posição registrada e recalculado após importações e treinos.
   - Especificação completa e tabelas verbatim registradas em [`docs/ai/opt-formato.md`](../ai/opt-formato.md) e [`docs/ai/opt-chaves-e-tabelas.md`](../ai/opt-chaves-e-tabelas.md).
5. **Baseline de regras e prioridade de entrega:**
   - As regras configuráveis já modeladas no Wizard do frontend (moeda inteira configurável, escrow configurável, anti-sniping e incremento configuráveis, folha salarial, treinos) são adotadas como baseline oficial do backend.
   - Sequência de desenvolvimento: Fase 0 (Auth/Guards/Erros/`Clock`/`Random`) → Fase 1 (Federação/Temporada/Clubes/Jogadores/Deploy Wizard) → Fase 2 (Convites/Onboarding) → Fase 3 (Financeiro/Ledger) → Fase 4 (Elenco/Táticas/Draft) → Fase 5 (Partidas/Classificação/Treinos) → Fase 6 (Mercado/Leilões contínuos) → Fase 7 (Worker OPT PC/PS2 + Gamificação/Notificações).

## Alternativas Consideradas

- **Rodar microserviço Python ou Java para manipular `.opt`:** descartado pelo custo de operar um segundo runtime e duplicar deploy para manipular um arquivo binário de apenas `1,19` MB com operações bit-a-bit triviais em TypeScript.
- **Criar entidade `Organization` acima de `Federation`:** descartado por YAGNI e por duplicar RBAC e filtros de tenant sem benefício imediato no MVP.
- **Modelar táticas apenas como visualização sem vínculo ao `.opt`:** superado após auditoria de `Formations.java`, que confirmou mapeamento quase 1:1 com o bloco de 364 bytes do PES 6.

## Consequências

- O schema Prisma nasce desde a Fase 1 já preparado com `optPlayerId`, `optClubIndex`, `optSlotIndex`, `shirtNumber`, `baseOptPlatform`/`baseOptContainerMeta` e separação exata dos **26 atributos `1–99`** + **4 atributos `1–8`** + **23 estrelas**, eliminando migrações disruptivas na Fase 7.
- Ao reconectar a tela de Treinos do frontend na Fase 5, o `training-engine.ts` será ajustado para respeitar a escala `1–8` dos 4 atributos (`condition`, `consistency`, `weakFootFrequency`, `weakFootAccuracy`) e o piso `1` dos 26 atributos `1–99`.
- A pasta local `references/` fica ignorada no `.gitignore` e todo o conhecimento binário verificado permanece versionado em `docs/ai/`.
