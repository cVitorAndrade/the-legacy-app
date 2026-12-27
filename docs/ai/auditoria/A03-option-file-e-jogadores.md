# Micro-Auditoria `A03` — Option File (`.opt` parser/storage/cache/`growthType`) & Jogadores/OVR

- **Status:** `validado`
- **Trilha:** T1 — Base, Acesso, Navegação & Option File
- **Data da auditoria:** 2026-12-21
- **Regime:** Somente leitura de código (zero alterações em código de produção ou migrações)
- **Resumo de achados:** **18 achados** (`3 CRÍTICA` · `7 ALTA` · `6 MÉDIA` · `2 BAIXA`)

---

## 1. Escopo Auditado (Leitura Integral Linha a Linha)

### Backend — Módulo `option-file`
- `apps/api/src/modules/option-file/option-file.module.ts` (+ `.spec.ts`)
- `apps/api/src/modules/option-file/domain/constants/opt-limits.constants.ts`
- `apps/api/src/modules/option-file/domain/types/opt-snapshot.types.ts`
- `apps/api/src/modules/option-file/domain/errors/opt-parse.error.ts`
- `apps/api/src/modules/option-file/domain/entities/option-file-snapshot.entity.ts` (+ `.spec.ts`)
- `apps/api/src/modules/option-file/domain/protocols/option-file-binary-storage.protocol.ts`
- `apps/api/src/modules/option-file/domain/protocols/option-file-parser.protocol.ts`
- `apps/api/src/modules/option-file/domain/repositories/option-file-snapshot.repository.ts`
- `apps/api/src/modules/option-file/application/errors/option-file-snapshot-not-found.error.ts`
- `apps/api/src/modules/option-file/application/use-cases/parse-and-store-option-file/parse-and-store-option-file.use-case.ts` (+ `.spec.ts`)
- `apps/api/src/modules/option-file/application/use-cases/get-default-option-file-catalog/get-default-option-file-catalog.use-case.ts` (+ `.spec.ts`)
- `apps/api/src/modules/option-file/application/use-cases/get-option-file-snapshot/get-option-file-snapshot.use-case.ts` (+ `.spec.ts`)
- `apps/api/src/modules/option-file/infrastructure/adapters/pes6-option-file-parser.adapter.ts` (+ `.spec.ts`)
- `apps/api/src/modules/option-file/infrastructure/binary/pes6-opt.constants.ts`
- `apps/api/src/modules/option-file/infrastructure/binary/pes6-opt-container.codec.ts` (+ `.spec.ts`)
- `apps/api/src/modules/option-file/infrastructure/binary/pes6-opt-payload.parser.ts` (+ `.spec.ts`)
- `apps/api/src/modules/option-file/infrastructure/binary/pes6-opt-synthetic.builder.ts`
- `apps/api/src/modules/option-file/infrastructure/storage/local-option-file-binary.storage.ts` (+ `.spec.ts`)
- `apps/api/src/modules/option-file/infrastructure/database/prisma/mappers/prisma-option-file-snapshot.mapper.ts` (+ `.spec.ts`)
- `apps/api/src/modules/option-file/infrastructure/database/prisma/repositories/prisma-option-file-snapshot.repository.ts` (+ `.spec.ts`)
- `apps/api/src/modules/option-file/infrastructure/http/controllers/option-file.controller.ts` (+ `.spec.ts`)
- `apps/api/src/modules/option-file/infrastructure/cli/import-opt-template.args.ts` (+ `.spec.ts`)
- `apps/api/src/modules/option-file/infrastructure/cli/import-opt-template.cli.ts`

### Backend — Módulo `player`, Constantes PES 6 & Infra Compartilhada de Suporte
- `apps/api/src/modules/player/player.module.ts` (+ `.spec.ts`)
- `apps/api/src/modules/player/domain/constants/pes6-player.constants.ts`
- `apps/api/src/modules/player/domain/entities/player.entity.ts` (+ `.spec.ts`)
- `apps/api/src/modules/player/domain/errors/invalid-player-attribute.error.ts`
- `apps/api/src/modules/player/domain/repositories/player.repository.ts`
- `apps/api/src/modules/player/domain/services/pes6-overall-calculator.ts` (+ `.spec.ts`)
- `apps/api/src/modules/player/application/use-cases/provision-federation-players/provision-federation-players.use-case.ts` (+ `.spec.ts`)
- `apps/api/src/modules/player/infrastructure/adapters/pes6-player-overall-calculator.adapter.ts` (+ `.spec.ts`)
- `apps/api/src/modules/player/infrastructure/database/prisma/mappers/prisma-player.mapper.ts` (+ `.spec.ts`)
- `apps/api/src/modules/player/infrastructure/database/prisma/repositories/prisma-player.repository.ts` (+ `.spec.ts`)
- `apps/api/src/shared/domain/pes6/pes6-player.constants.ts`
- `apps/api/src/shared/domain/pes6/pes6-tactics.constants.ts`
- `apps/api/src/shared/domain/pes6/pes6-squad.constants.ts`
- `apps/api/src/shared/domain/protocols/player-overall-calculator.protocol.ts`
- `apps/api/src/shared/domain/errors/domain.error.ts`
- `apps/api/src/shared/infrastructure/http/filters/application-error.filter.ts`
- `apps/api/src/shared/infrastructure/http/security.module.ts`
- `apps/api/src/shared/infrastructure/database/database.module.ts`, `prisma/prisma.service.ts`, `prisma/prisma-transaction-manager.service.ts`
- `apps/api/src/shared/infrastructure/env/schema/env.schema.ts`, `adapters/nest-env-config.ts`
- `apps/api/src/main.ts`, `apps/api/src/app.module.ts`
- Verificações de acoplamento cruzado: `deploy-federation.use-case.ts` (consumo de snapshot/players/formations), `pes6-tactics.service.ts` (`buildInitialSquadGamePlan364B`) e `apps/api/test/database-constraints.e2e-spec.ts`

### Frontend — Upload, API & Catálogo OPT
- `apps/web/lib/option-file.api.ts`
- `apps/web/hooks/use-uploader.ts`
- `apps/web/app/app/federations/new/_shared/use-active-opt-catalog.ts`
- `apps/web/app/app/federations/new/_shared/default-player-pool.ts` (+ `.test.ts`)
- `apps/web/app/app/federations/new/setup/page.tsx`
- `apps/web/app/app/federations/new/setup/_components/federation-opt-upload.tsx`
- `apps/web/app/app/federations/new/setup/_components/player-selection-table/columns.tsx`

### Banco, ADRs & Documentação de Referência
- `packages/database/prisma/schema.prisma` (`OptionFileSnapshot`, `Federation`, `Player`, `ClubPlayer`, `SquadGamePlan`)
- `packages/database/prisma/migrations/{20261213171000_consolidate_multi_season_foundation,20261213182000_harden_foundation_constraints,20261214163000_add_squad_game_plans_and_tactics}/migration.sql`
- `docs/ai/opt-formato.md`, `docs/ai/opt-chaves-e-tabelas.md`, `docs/ai/catalogo-de-regras.md`, `docs/ai/plano-micro-auditoria.md`
- `docs/adr/0001-*.md`, `docs/adr/0003-*.md`, `docs/adr/0006-*.md`, `.claude/rules/opt-parser.md`

---

## 2. Conformidades & Pontos Fortes Verificados

- **Isolamento puro do parser binário (`OPT-ISO-01`):** `pes6-opt-container.codec.ts` e `pes6-opt-payload.parser.ts` são 100% TypeScript puro sobre `Uint8Array`/`DataView` com aritmética `uint32` explícita (`>>> 0`), **sem** dependência de NestJS/Prisma, **sem** calcular OVR dentro do parser e **sem** mutar o buffer de entrada.
- **Constantes binárias verbatim conferidas byte a byte:** `OPT_PAYLOAD_LENGTH` (`1.191.936`), `OPT_PC_HEADER_MAGIC`, `OPT_SHARKPORT_MAGIC`, `OPT_CIPHER_CONST` (`0x7AB3684C`), `OPT_BLOCK_START[10]`, `OPT_BLOCK_SIZE[10]`, `OF_KEY_PC[256]`, `OF_KEY[446]`, `PES6_NATIONALITIES[106]`, ordem dos 26 atributos `1–99` (com `teamwork` no byte 75 antes de `technique` no 76), 12 posições jogáveis no bit 7 (`54..65`), 23 estrelas (incluindo `arremesso_longo` isolado no bit 7 do byte 84), `growthType` no byte 86, `age` nos bits `1..5` do byte 113 e `regPos` pulando o índice reservado `1` batem 100% com `docs/ai/opt-formato.md` e `docs/ai/opt-chaves-e-tabelas.md`.
- **Pendências do ADR 0003 §6 já resolvidas no código:** `OptionFileBinaryStorage.read(storageKey)` (com proteção contra path traversal e `OPT_BINARY_NOT_FOUND`) e o auto-reparo do binário ausente no `cacheHit` de `ParseAndStoreOptionFileUseCase` (`:75-96`) já foram implementados e cobertos por testes unitários.
- **Transações transparentes via proxy CLS:** `DatabaseModule` envolve `PrismaService` em um `Proxy` ligado a `TransactionHost`, fazendo com que `PrismaOptionFileSnapshotRepository` e `PrismaPlayerRepository` participem automaticamente das transações abertas por `TransactionManagerService.execute()`.
- **Cálculo nativo de Overall (`SQD-OVR-01`) bem calibrado:** os pesos das 12 posições somam exatamente `1.00`, os 4 atributos `1–8` (`consistency`, `condition`, `weakFootAccuracy`, `weakFootFrequency`) aplicam ajuste `[-2, +2]` centrado em `5` (com `GK` ignorando `weakFoot`), e o bônus `+1` exige `>= 3` estrelas únicas relevantes à posição registrada.
- **Escopo multi-tenant em `PrismaPlayerRepository` (`PLT-TEN-01`):** `findById`, `findManyByFederation` e `countByFederation` filtram explicitamente por `federationId`.
- **Usabilidade intencional no picker de upload:** `<input type="file" />` em `FederationOptUpload` omite `accept` de propósito para não ocultar o arquivo PC sem extensão (`KONAMI-WIN32PES6OPT`) nos seletores de arquivo de SO.

---

## 3. Achados Numerados (`A03-01`–`A03-18`)

### CRÍTICA

#### `A03-01` — IDOR em `GET /option-file/snapshots/:snapshotId`, `GET /option-file/catalog` público sem rate limit e `POST /option-file/parse` síncrono no event loop HTTP sem rate limit
- **Severidade:** `CRÍTICA`
- **Camada:** `API`
- **Regra(s):** `seguranca-de-aplicacao`, `OPT-ISO-01`, `.claude/rules/opt-parser.md`, `docs/ai/opt-formato.md` §1
- **Arquivos e linhas:**
  - `apps/api/src/modules/option-file/infrastructure/http/controllers/option-file.controller.ts:75-135`
  - `apps/api/src/modules/option-file/application/use-cases/get-option-file-snapshot/get-option-file-snapshot.use-case.ts:11-21`
  - `apps/api/src/shared/infrastructure/http/security.module.ts:1-46`
- **Comportamento atual:**
  1. **IDOR (`GET /option-file/snapshots/:snapshotId`):** `OptionFileController.getSnapshot` (`:95-100`) e `GetOptionFileSnapshotUseCase` (`:11-21`) não recebem `@CurrentUser()` nem validam autorização. Qualquer usuário autenticado consegue ler qualquer snapshot privado enviado por outro usuário (basta conhecer/adivinhar o `snapshotId`), sem checar `isOfficialTemplate === true`, `uploadedByUserId === user.id` ou pertencimento a uma federação vinculada a esse snapshot. Além disso, `snapshotId` não passa por validação de formato na borda.
  2. **Vetor de DoS / amplificação anônima (`GET /option-file/catalog`):** a rota está anotada com `@Public()` (`:75`), sem qualquer rate limit (`SecurityModule` não configura throttling), e serializa a cada chamada todo o catálogo de ~5.183 atletas + 140 clubes (payload multi-MB) direto do banco.
  3. **Parsing pesado síncrono no event loop HTTP (`POST /option-file/parse`):** a rota (`:102-135`) não possui rate limit de upload e executa de forma síncrona no event loop principal do Node.js o hash SHA-256, extração do container, validação dos 10 checksums, descriptografia de ~1,19 MB, parsing de 5.183 jogadores + 140 clubes + 140 elencos + 140 formações 364B e cálculo de OVR de todos os jogadores, contrariando `docs/ai/opt-formato.md` §1 e `.claude/rules/opt-parser.md:38`.
- **Comportamento esperado:**
  - Remover `@Public()` de `GET /option-file/catalog` (ou restringir via autenticação + cache HTTP `ETag`/`Cache-Control` imutável por `sha256`), validar UUID em `:snapshotId` e exigir em `GET /option-file/snapshots/:snapshotId` que o snapshot seja oficial (`isOfficialTemplate = true`), pertença ao `user.id` autenticado (`uploadedByUserId`) ou esteja vinculado a uma federação da qual o usuário é membro (retornando `404` caso contrário).
  - Aplicar rate limit dedicado nas rotas `/option-file/*` (em especial `POST /option-file/parse`) e tirar o parsing CPU-bound do event loop HTTP (via `worker_threads` ou worker BullMQ). *(Ver Dúvidas #2 e #3.)*

---

#### `A03-02` — `ParseAndStoreOptionFileUseCase`: race condition (`P2002` 500) no `sha256`, cache-hit estagnado sem `formationsJson`/`growthType`, ausência de `audit_log` (`PLT-AUD-01`) e risco de múltiplos `isDefaultTemplate = true`
- **Severidade:** `CRÍTICA`
- **Camada:** `Domínio + API + Banco`
- **Regra(s):** `consistencia-e-concorrencia`, `PLT-AUD-01`, `SQD-TAC-01`, `TRN-EVO-03`
- **Arquivos e linhas:**
  - `apps/api/src/modules/option-file/application/use-cases/parse-and-store-option-file/parse-and-store-option-file.use-case.ts:71-177`
  - `apps/api/src/modules/option-file/infrastructure/database/prisma/repositories/prisma-option-file-snapshot.repository.ts:56-94`
  - `packages/database/prisma/schema.prisma:130-156`
- **Comportamento atual:**
  1. **TOCTOU em uploads simultâneos do mesmo `.opt`:** dois requests simultâneos executam `findBySha256(sha256)` (`:72`), ambos recebem `null`, ambos parseiam o arquivo e o segundo falha em `optionFileSnapshotRepository.create(snapshot)` (`:167`) com `Prisma P2002` (`Unique constraint failed on sha256`) → HTTP `500` em vez de convergir idempotentemente para `{ snapshot: existing, cacheHit: true }`.
  2. **Cache-hit eterno com dados legados incompletos (`formations` e `growthType`):** como `formationsJson` foi adicionado na migração `20261214163000` e `growthType` entrou depois no parser, qualquer `OptionFileSnapshot` já gravado antes dessas entregas continua retornando `cacheHit: true` (`:74-116`) com `formations: []` e `players[i].growthType === undefined` **mesmo quando o arquivo `.opt` é reimportado pela UI ou pela CLI `opt:import-template`**. Toda federação criada a partir desse snapshot perde as formações 364B reais e o `growthType` de todos os atletas!
  3. **Sem `audit_log` (`PLT-AUD-01`):** `catalogo-de-regras.md` exige `audit_log` com `before`/`after` para importação/exportação de OPT; `ParseAndStoreOptionFileUseCase` não registra evento de auditoria ao importar novo snapshot, reparar binário nem ao promover `isDefaultTemplate`.
  4. **Invariante de template padrão único sem constraint SQL:** `promoteToDefaultTemplate` (`prisma-option-file-snapshot.repository.ts:56-82`) executa `updateMany` + `update` sem índice único parcial `WHERE "isDefaultTemplate" = true` no PostgreSQL (permitindo 2 defaults simultâneos sob concorrência). Além disso, o reparo de `storageKey` (`:87-95`) ocorre fora de transação.
- **Comportamento esperado:**
  - Tratar `P2002` em `create(snapshot)` recarregando o snapshot por `sha256` e retornando `{ snapshot, cacheHit: true }`.
  - Versionar o formato da projeção do snapshot (ou detectar `formations.length === 0` / ausência de `growthType` nos jogadores) para re-parsear e atualizar o cache automaticamente em `cacheHit` quando o binário é reenviado.
  - Registrar `audit_log` (`OPT_SNAPSHOT_IMPORTED`, `OPT_DEFAULT_TEMPLATE_PROMOTED`) e adicionar índice único parcial `CREATE UNIQUE INDEX option_file_snapshots_single_default_key ON option_file_snapshots ((1)) WHERE "isDefaultTemplate" = true`.

---

#### `A03-03` — Ausência do Exporter binário `.opt` (`OPT-EXP-01/02`), do container PS2 `.max` (`LZARI` + `CRC32`) e da tabela `option_file_exports` (`OPT-EXP-03`, ADR 0006 §4)
- **Severidade:** `CRÍTICA`
- **Camada:** `Domínio + Infra + Banco`
- **Regra(s):** `OPT-EXP-01`, `OPT-EXP-02`, `OPT-EXP-03`, `OPT-VAL-01`, ADR 0001 §4, ADR 0006 §4
- **Arquivos e linhas:**
  - `apps/api/src/modules/option-file/infrastructure/binary/pes6-opt-container.codec.ts:272-282`
  - `apps/api/src/modules/option-file/infrastructure/binary/pes6-opt-payload.parser.ts` (somente leitura)
  - `apps/api/src/modules/option-file/infrastructure/storage/local-option-file-binary.storage.ts:13`
  - `packages/database/prisma/schema.prisma` (sem model `OptionFileExport`)
- **Comportamento atual:**
  1. O módulo `option-file` implementa hoje **apenas leitura** (`pc_raw`, `ps2_psu`, `ps2_xps`). Não existe ainda o protocolo/adaptador de exportação (`OptMutationPatch` → `Uint8Array` sobre cópia imutável do binário base, com 4 flags de salvamento `45,46,5938,5939`, escrita read-modify-write preservando `CEL2` e bits `0/6/7` do byte `113`, encriptação Camada 2, recálculo dos 10 checksums e reempacotamento PC/PS2).
  2. O container PS2 **`.max`** (Action Replay MAX com compressão `LZARI` e validação `CRC32`) ainda lança `OPT_PS2_MAX_NOT_YET_SUPPORTED` (`:276`).
  3. A tabela **`option_file_exports`** (`OPT-EXP-03`, ADR 0006 §4 — cache versionado de exportações por temporada com download no nome esperado pelo PES 6) não existe no `schema.prisma`, e `LocalOptionFileBinaryStorage` bloqueia subpastas `base/` e `exports/<federationId>/<seasonId>/` pela regex `SAFE_STORAGE_KEY_REGEX`.
- **Comportamento esperado:**
  - Manter rastreado na consolidação da Fase 7: entrega de `option_file_exports` no schema, `OptionFileExporter` puro em TS (com testes golden round-trip de todos os bugs da §8 de `opt-formato.md`), codec `ps2_max` (`LZARI` + `CRC32`), worker BullMQ de exportação e endpoint HTTP de download em cache.

---

### ALTA

#### `A03-04` — Inconsistências de fidelidade binária e sanitização no parser `.opt`: `shirtName` (`OPT-STR-01`), `shirtNumber = 0`, jogadores fantasmas/duplicados em `squads`, fallbacks silenciosos sem warning e `containerMeta` sem teto de tamanho
- **Severidade:** `ALTA`
- **Camada:** `Infra (Parser Binário)`
- **Regra(s):** `OPT-STR-01`, `OPT-VAL-01`, `SQD-ELE-02`, `SQD-TAC-01`, `docs/ai/opt-formato.md` §4.2, §5.2, §6
- **Arquivos e linhas:**
  - `apps/api/src/modules/option-file/infrastructure/binary/pes6-opt-payload.parser.ts:107-117, 295-333, 355-430, 515-525, 559-564, 593-597`
  - `apps/api/src/modules/option-file/infrastructure/binary/pes6-opt-container.codec.ts:100-141, 144-243, 289-294`
- **Comportamento atual:**
  1. **`shirtName` fere `OPT-STR-01` (`:107-117, 521-522`):** `decodeAsciiNullTerminated` usa `Buffer.toString('ascii')`, que aplica `byte & 0x7F` convertendo bytes não-ASCII (`>= 0x80`) em lixo silenciosamente, e **não** normaliza para uppercase (`A-Z`, `.`, ` `, `_`) nem limita a 15 caracteres.
  2. **`name` UTF-16LE (`:515`):** `decodeUtf16LeNullTerminated(payload, address, 32)` pode devolver 16 caracteres se os 32 bytes não tiverem terminador `0x00 0x00` (spec PES 6: máx. 15 caracteres + `\0\0`).
  3. **`shirtNumber = 0` em slot sem camisa (`:314-316`):** quando `rawNum === 0xFF` (`OPT_EMPTY_SHIRT_BYTE`), o parser emite `shirtNumber: 0` em `ParsedOptSquadSlot`, violando a faixa `1..99` (`SQD-ELE-02`) — qualquer consumidor que não passe por `pickNextFreeShirtNumber` quebrará no `CHECK` SQL `club_players_shirt_number_range_check`.
  4. **Elencos com `optPlayerId` fantasma ou duplicado (`:295-333`):** `parseClubSquads` mantém em `squads[c].slots` IDs cujo registro em `parseSinglePlayer` foi descartado (`<Unused>`, `<Empty>`, `<Edited>`, nome vazio) e, quando um mesmo `optPlayerId` aparece em 2 clubes do `.opt`, ignora o segundo silenciosamente (`if (!playerToClubIndex.has(optPlayerId))`) sem emitir `OptParseWarning`.
  5. **Fallbacks silenciosos sem `OptParseWarning`:** `regPosCode === 1` (reservado `"?"`) ou `>= 13` cai silenciosamente em `playablePositions[0] ?? 'CF'` (`:560`); `rawNatCode >= 106` cai em `Free Nationality` (`:595`); `parseClubFormations` aplica `clamp(rawRole, 1, 40)` (`:417`), transformando slots vazios `0` de clubes não preenchidos em múltiplos `roleCode = 1` (`CBT`) duplicados sem emitir warning (o que só é descartado depois no `validateSquadTactics364B` em `modules/squad`).
  6. **Fallback de `setPieces` pode apontar para o goleiro (`0`) (`:365-370`):** `resolveStarterIndex` mapeia `rawIndex` via `physToLogicalStarter` (`0..10`), mas quando `rawIndex` referencia um índice físico de reserva (`>= 11`) cai no fallback `0` (o goleiro!), colocando o GK como batedor de faltas/escanteios/pênaltis.
  7. **Container `.psu` / `.xps` (`pes6-opt-container.codec.ts:100-243, 289-291`):** (a) `.psu` é detectado **apenas** pela extensão `.psu` no nome do arquivo (se renomeado, falha em `extractPcRaw`), diferente de `.xps` e `.max` que inspecionam magic bytes; (b) `headerData` de `.psu`/`.xps` não tem teto próprio de tamanho (um arquivo de 5 MB gera ~3,8 MB de `headerData` → **~5 MB de base64 gravados dentro da coluna JSONB `containerMeta`** em `option_file_snapshots` e copiados em `federations.baseOptContainerMeta`!).
- **Comportamento esperado:**
  - Sanitizar `shirtName` estritamente para ASCII uppercase (`A-Z`, `.`, ` `, `_`, máx. 15 chars, rejeitando/removendo bytes `>= 0x80`) e limitar `name` UTF-16LE a 15 chars conforme spec.
  - Em `ParsedOptSquadSlot`, tipar `shirtNumber: number | null` quando `rawNum === 0xFF` (ou emitir warning + `null`), filtrar/alertar `optPlayerId` inexistente ou duplicado entre clubes, e emitir `OptParseWarning` explícitos para `regPos` inválido, `nationalityCode >= 106` e formações com `roleCode` zerado/duplicado.
  - Em `resolveStarterIndex`, usar fallback seguro em jogador de linha (`1`) quando o índice físico não estiver entre os 11 titulares.
  - Detectar `.psu` também por inspeção de `gameID` em `headerData[64..82]` quando `buffer.length > OPT_PAYLOAD_LENGTH`, impor teto seguro para `headerData` (ex.: `<= 256 KB`) e verificar os 4 bytes finais no `.xps`.

---

#### `A03-05` — `growthType` (byte 86) e ficha de atributos não expostos nas APIs/UI + tabela de decodificação de curvas ausente em `docs/ai/opt-chaves-e-tabelas.md`
- **Severidade:** `ALTA`
- **Camada:** `API + UI + Docs`
- **Regra(s):** Premissa Global #8, `TRN-EVO-03`, `fonte-unica-de-regras`
- **Arquivos e linhas:**
  - `apps/api/src/modules/option-file/infrastructure/http/controllers/option-file.controller.ts:51-63`
  - `apps/web/lib/option-file.api.ts:24-35`
  - `docs/ai/opt-chaves-e-tabelas.md` (seção de `growthType` ausente)
- **Comportamento atual:**
  1. Embora `growthType` já seja extraído do byte `86` em `pes6-opt-payload.parser.ts:585`, validado (`0..255`) em `Player` (`player.entity.ts:358-368`), persistido em `players.growthType` com `CHECK` SQL (`20261213182000:77-80`) e copiado no deploy (`deploy-federation.use-case.ts:852`), **nenhum endpoint HTTP o expõe**!
  2. `presentOptionFileCatalog` (`option-file.controller.ts:51-63`) projeta apenas `id`, `optPlayerId`, `name`, `nationality`, `originalClub`, `originalClubIndex`, `overall`, `position`, `playablePositions`, `age` e `attributes8` — omitindo `growthType` (e também `preferredFoot`, `favouredSide`, `injuryTolerance`, `heightCm`, `weightKg`, `attributes99` e `specialSkills`).
  3. `docs/ai/opt-chaves-e-tabelas.md` ainda não documenta a tabela oficial de decodificação do byte `86` (`growthType`) para tipo de curva de desenvolvimento (ex.: *Precoce*, *Padrão*, *Tardia*, *Duradoura*) e idade de pico/declínio no PES 6.
- **Comportamento esperado:**
  - Documentar a tabela canônica de decodificação de `growthType` em `docs/ai/opt-chaves-e-tabelas.md` + helper puro compartilhado no domínio (`pes6-player.constants.ts` ou `pes6-growth.constants.ts`).
  - Expor `growthType` (e metadado/rótulo da curva) no catálogo OPT (`/option-file/*`) e nos endpoints de leitura de atletas (`/squad`, `/draft`, futuro `/training`) para exibição nas stats do jogador. *(Ver Dúvida #1.)*

---

#### `A03-06` — `basePlayablePositions` ausente em `Player` (schema, entidade, mapper e provisionamento) + invariante `TRN-POS-01` (`GK ↔ linha`) e `CHECK` constraints faltantes na tabela `players`
- **Severidade:** `ALTA`
- **Camada:** `Banco + Domínio + Infra`
- **Regra(s):** `TRN-POS-01`, `TRN-EVO-03`, `SQD-PLY-01`, ADR 0003 §5, `docs/ai/opt-formato.md` §7.1
- **Arquivos e linhas:**
  - `packages/database/prisma/schema.prisma:643-678`
  - `packages/database/prisma/migrations/20261213171000_consolidate_multi_season_foundation/migration.sql:417-424`
  - `apps/api/src/modules/player/domain/entities/player.entity.ts:44-70, 109-133, 315-318`
  - `apps/api/src/modules/player/infrastructure/database/prisma/mappers/prisma-player.mapper.ts:132-201`
  - `apps/api/src/modules/player/application/use-cases/provision-federation-players/provision-federation-players.use-case.ts:70-95`
- **Comportamento atual:**
  1. `model Player` já possui `baseOverall`, `baseAttributes99`, `baseAttributes8` e `baseSpecialSkills`, mas **não** possui `basePlayablePositions String[]` (previsto no ADR 0003 §5 e `opt-formato.md` §7.1 para distinguir posições originais do `.opt` das aprendidas por treino).
  2. `validateAndDedupePositions` (`player.entity.ts:109-133`) aceita simultaneamente `'GK'` e posições de linha (ex.: `registeredPosition: 'GK', playablePositions: ['GK', 'CF']` ou `registeredPosition: 'CF', playablePositions: ['CF', 'GK']`), sem reforçar `TRN-POS-01`.
  3. No PostgreSQL, a tabela `players` só possui `CHECK` constraints para `age`, `overall`, `baseOverall` e `growthType` — faltando defesa em profundidade no banco para `optPlayerId` (`1..4999` ou `32768..32951`), `heightCm` (`148..211`), `weightKg` (`1..127`), `nationalityCode` (`0..105`), `preferredFoot` (`R|L`), `favouredSide` (`S|O|B`), `injuryTolerance` (`A|B|C`) e `registeredPosition` (12 posições canônicas).
- **Comportamento esperado:**
  - Adicionar `basePlayablePositions String[]` em `Player` (com migração aditiva + backfill a partir de `playablePositions`) e propagá-lo na entidade, mapper e `ProvisionFederationPlayersUseCase`.
  - Reforçar na entidade `Player` a regra `TRN-POS-01` (impedindo cruzamento `GK ↔ linha` em evoluções/treinos — mantendo cuidado na importação caso algum `.opt` editado de comunidade tenha um jogador de linha com bit `GK` ativo: sanitizar com `OptParseWarning` no parser).
  - Adicionar os `CHECK` constraints faltantes na tabela `players` seguindo `migracoes-e-schema.md`.

---

#### `A03-07` — `LocalOptionFileBinaryStorage`: `OPT_STORAGE_DIR` sensível ao `cwd`, escrita não-atômica com risco de binário corrompido em `EEXIST` e regex que bloqueia subpastas `base/` e `exports/`
- **Severidade:** `ALTA`
- **Camada:** `Infra (Storage + Env)`
- **Regra(s):** `OPT-EXP-01`, `OPT-EXP-03`, `docs/ai/opt-formato.md` §7.1.1, ADR 0006 §4
- **Arquivos e linhas:**
  - `apps/api/src/shared/infrastructure/env/schema/env.schema.ts:12`
  - `apps/api/src/modules/option-file/infrastructure/storage/local-option-file-binary.storage.ts:13, 36-84`
- **Comportamento atual:**
  1. `OPT_STORAGE_DIR` tem default relativo `'./uploads/opt'` (`env.schema.ts:12`). Como `LocalOptionFileBinaryStorage` chama `resolve(this.envConfig.getOptStorageDir())`, o diretório real varia conforme o `cwd` de execução (`apps/api/uploads/opt` via `pnpm --filter api` vs `/app/uploads/opt` se rodado da raiz), causando falsos "arquivo não encontrado" entre processos/scripts.
  2. `save()` (`:68-78`) grava diretamente no destino final com `{ flag: 'wx' }` e ignora `EEXIST` sem checar integridade. Se uma escrita anterior for interrompida (crash/OOM/disco cheio), um arquivo truncado permanece para sempre no caminho `<sha256>.opt.bin` e impede futuras gravações de repará-lo.
  3. `SAFE_STORAGE_KEY_REGEX = /^[a-f0-9]{64}\.opt\.bin$/` (`:13`) impede o particionamento `base/<sha256>.opt.bin` e `exports/<federationId>/<seasonId>/v<N>.opt.bin` definido no ADR 0006 §4 e `opt-formato.md` §7.1.1.
- **Comportamento esperado:**
  - Resolver o default de `OPT_STORAGE_DIR` de forma independente de `cwd` (ou exigir caminho absoluto em produção no `env.schema.ts`).
  - Tornar `save()` atômico: gravar em `<target>.tmp.<uuid>` no mesmo diretório e mover via `rename()` (verificando se o arquivo já existente tem o `sha256` esperado antes de pular).
  - Estender a porta/regex de storage com validação segura de subcaminhos permitidos (`base/<sha256>.opt.bin` e `exports/<uuid>/<uuid>/v<int>.opt.bin`) preservando a barreira contra path traversal.

---

#### `A03-08` — Mapeamento de status HTTP e envelope de erro quebrado em uploads `.opt` (`OptParseError` sempre `422` + Multer `413` sem `code` em inglês)
- **Severidade:** `ALTA`
- **Camada:** `API + Domínio + UI`
- **Regra(s):** `contratos-de-api`, `estados-de-interface`
- **Arquivos e linhas:**
  - `apps/api/src/modules/option-file/domain/errors/opt-parse.error.ts:3-39`
  - `apps/api/src/shared/domain/errors/domain.error.ts:3-10`
  - `apps/api/src/shared/infrastructure/http/filters/application-error.filter.ts:11-44`
  - `apps/api/src/modules/option-file/infrastructure/http/controllers/option-file.controller.ts:104-110`
  - `apps/web/app/app/federations/new/setup/_components/federation-opt-upload.tsx:66-82`
- **Comportamento atual:**
  1. `OptParseError` herda de `DomainError` sem informar `kind`, mapeando **todos** os códigos para HTTP `422` (`DOMAIN_RULE`), inclusive `OPT_EMPTY_FILE` (entrada malformada → deveria ser `400 BAD_INPUT`), `OPT_FILE_TOO_LARGE` (deveria ser `413`/`400`) e `OPT_BINARY_NOT_FOUND` (recurso ausente → deveria ser `404 NOT_FOUND`).
  2. Quando o upload ultrapassa `5 MB`, o `FileInterceptor` do Multer dispara `PayloadTooLargeException` (`HttpException` 413 com `{ statusCode: 413, message: "File too large", error: "Payload Too Large" }`) **sem `code: 'OPT_FILE_TOO_LARGE'`** e em inglês, driblando o `ApplicationErrorFilter`.
  3. No frontend, `extractBackendErrorMessage` (`federation-opt-upload.tsx:66-82`) exibe `data.message` cru em vez de mapear por `data.code`, vazando `"File too large"` em inglês ao usuário se o limite do Multer for atingido.
  4. `OPT_UNSUPPORTED_FORMAT` está definido em `OptParseErrorCode` (`opt-parse.error.ts:6`), mas nunca é lançado em lugar nenhum.
- **Comportamento esperado:**
  - Associar `ErrorKind` adequado a cada `OptParseErrorCode` (`OPT_EMPTY_FILE`/`OPT_FILE_TOO_LARGE` → `BAD_INPUT` ou `413` com `code`; `OPT_BINARY_NOT_FOUND` → `NOT_FOUND`; corrupção/magic/checksum → `DOMAIN_RULE`), normalizar exceções do Multer no filtro global para o envelope oficial `{ statusCode, error, code, message }` em pt-BR, remover `OPT_UNSUPPORTED_FORMAT` ou usá-lo adequadamente, e mapear erros por `code` em `FederationOptUpload`.

---

#### `A03-09` — Falhas de estado, cancelamento, validação e avisos na camada cliente de `.opt` (`option-file.api.ts`, `useActiveOptCatalog` e `FederationOptUpload`)
- **Severidade:** `ALTA`
- **Camada:** `UI`
- **Regra(s):** `estados-de-interface`, `contratos-de-api`, `fonte-unica-de-regras`, `docs/ai/opt-formato.md` §2
- **Arquivos e linhas:**
  - `apps/web/lib/option-file.api.ts:55-109`
  - `apps/web/app/app/federations/new/_shared/use-active-opt-catalog.ts:34-127`
  - `apps/web/app/app/federations/new/setup/_components/federation-opt-upload.tsx:84-127, 232-286, 791-800`
- **Comportamento atual:**
  1. **Erro disfarçado de estado vazio no SSR (`option-file.api.ts:55-71`):** `fetchDefaultOptCatalogServer` engole falhas de rede e respostas `!response.ok` (`500`, `503`) retornando `EMPTY_OPT_CATALOG`, fazendo a UI dizer *"Nenhum catálogo padrão configurado no servidor"* quando a API está fora do ar! Além disso, o `fetch` server-side não define `AbortSignal.timeout`.
  2. **Header manual em `FormData` e falta de cancelamento (`option-file.api.ts:84-109`):** `parseOptFileClient` força `headers: { "Content-Type": "multipart/form-data" }` manualmente (o recomendado com `FormData` é omitir para preservar o `boundary` automático) e não aceita `AbortSignal`, impedindo cancelar o request quando o usuário troca/remove o arquivo ou sai da tela.
  3. **Rejeição indevida de `KONAMI-WIN32WEXUOPT` (`federation-opt-upload.tsx:96-107`):** `validateOptFile` só aceita `KONAMI-WIN32PES6OPT` por regex, bloqueando `KONAMI-WIN32WEXUOPT` (WE 2007 PC, explicitamente suportado em `docs/ai/opt-formato.md` §2) e arquivos PC renomeados sem extensão que o backend aceita normalmente.
  4. **`snapshot.warnings` invisíveis na UI (`federation-opt-upload.tsx:791-800`):** mesmo quando o parser devolve `warnings` (ex.: permutação de slots corrompida/duplicada em um patch comunitário), o componente não renderiza os avisos e exibe sempre `"Integridade: OK"`.
  5. **`useActiveOptCatalog` sem distinção por `code` nem ação de retentativa (`use-active-opt-catalog.ts:97-113`):** qualquer falha no `GET /option-file/snapshots/:id` (404, 500, offline) mostra a mesma mensagem genérica sem botão de retentar nem limpeza do `optSnapshotId` órfão quando `404 OPTION_FILE_SNAPSHOT_NOT_FOUND`.
- **Comportamento esperado:**
  - Retornar um estado explícito de erro (`catalogError`) em `fetchDefaultOptCatalogServer` (com `AbortSignal.timeout`) diferenciando API indisponível de template padrão ausente.
  - Remover `Content-Type` manual em `parseOptFileClient`, suportar `AbortSignal` (abortando ao desmontar/cancelar), aceitar `KONAMI-WIN32WEXUOPT` na validação local, exibir `snapshot.warnings` quando presentes e tratar erros por `code` com `retry()` em `useActiveOptCatalog`.

---

#### `A03-10` — `ProvisionFederationPlayersUseCase` ignora a porta `PlayerOverallCalculator` e não deduplica `optPlayerId`; `PlayerRepository` incompleto para evolução e expansão multi-temporada (`FED-EXP-01`)
- **Severidade:** `ALTA`
- **Camada:** `Domínio + Aplicação`
- **Regra(s):** `backend-clean-arch`, `TRN-EVO-03`, `FED-EXP-01`, `SQD-OVR-01`
- **Arquivos e linhas:**
  - `apps/api/src/modules/player/application/use-cases/provision-federation-players/provision-federation-players.use-case.ts:4, 46-110`
  - `apps/api/src/modules/player/domain/repositories/player.repository.ts:1-8`
  - `apps/api/src/modules/player/infrastructure/database/prisma/repositories/prisma-player.repository.ts:39-47`
- **Comportamento atual:**
  1. `ProvisionFederationPlayersUseCase` importa `calculatePes6Overall` diretamente (`:4, 60`) em vez de injetar a porta `PlayerOverallCalculator` (que já existe no `PlayerModule`).
  2. Se a lista de entrada contiver dois itens com o mesmo `optPlayerId`, o loop (`:59-105`) sobrescreve silenciosamente a entrada no `Map` de retorno e explode em `P2002` dentro de `playerRepository.createMany(entities)` (`@@unique([federationId, optPlayerId])`), em vez de rejeitar explicitamente com `DomainError` antes de bater no banco.
  3. `PlayerRepository` expõe apenas `createMany`, `findById`, `findManyByFederation` (sem paginação — carrega todos os milhares de registros na RAM) e `countByFederation`, sem métodos para persistir evolução/aposentadoria (`save`/`updateMany`) nem consultar `optPlayerId` já provisionados para expansão de pool na Temporada 2+ (`FED-EXP-01`).
- **Comportamento esperado:**
  - Injetar `PlayerOverallCalculator` em `ProvisionFederationPlayersUseCase` e validar unicidade de `optPlayerId` no lote antes de persistir.
  - Evoluir `PlayerRepository` com operações paginadas/filtradas e métodos de atualização/consulta por `optPlayerId` para suportar Treinos (`TRN-*`) e Expansão (`FED-EXP-01`).

---

### MÉDIA

#### `A03-11` — Hook morto com upload simulado (`use-uploader.ts`), violação de fronteira de `_components/` em `option-file.api.ts` e pool default vazia para `.opt` de OVR `< 70`
- **Severidade:** `MÉDIA`
- **Camada:** `UI`
- **Regra(s):** `frontend-nextjs-ui`, `.claude/rules/frontend.md`, `fluxo-de-entrega`
- **Arquivos e linhas:**
  - `apps/web/hooks/use-uploader.ts:1-176`
  - `apps/web/lib/option-file.api.ts:2-3`
  - `apps/web/app/app/federations/new/_shared/default-player-pool.ts:4-16, 48-132`
- **Comportamento atual:**
  1. `apps/web/hooks/use-uploader.ts` não possui **nenhuma referência** no monorepo e contém um uploader fake que simula progresso com `setInterval` (`+18%` a cada 300 ms).
  2. `apps/web/lib/option-file.api.ts:2-3` importa tipos de dentro de `_components/` de uma rota (`setup/_components/draft-setup-types` e `player-selection-table/columns`), invertendo a direção de dependências entre `lib/` e rotas.
  3. `default-player-pool.ts` mantém `DEFAULT_EXCLUDED_POOL_IDS` (`"166".."175"`) e funções legadas (`getDefaultSelectedPlayers`, `getDefaultSelectedPlayerIds`), além de `DEFAULT_INITIAL_CLUBS_COUNT = 6` (que colide com as 40 vagas default do Passo 02). Mais crítico em `selectDefaultCatalogPlayerIds` (`:69-119`): as 4 faixas (`DEFAULT_TIER_QUOTAS`) cobrem apenas `overall 70..99`; em um `.opt` customizado de divisões inferiores/futebol amador onde os atletas têm OVR `< 70`, a função retorna **array vazio `[]`** deixando o Passo 01 com 0 jogadores selecionados!
- **Comportamento esperado:**
  - Remover `apps/web/hooks/use-uploader.ts` (código morto).
  - Promover os tipos de catálogo (`OptCatalogClubDto`, `OptCatalogPlayerDto`) para `apps/web/types/` sem importar de `_components/`.
  - Adicionar fallback em `selectDefaultCatalogPlayerIds` para selecionar os melhores jogadores por categoria mesmo quando houver poucos ou nenhum atleta `>= 70`. *(Ver Dúvida #5.)*

---

#### `A03-12` — Tráfego e memória excessivos no carregamento do catálogo `.opt` (4 páginas SSR em `no-store` + repositório trazendo `formationsJson` e `containerMeta` sem necessidade)
- **Severidade:** `MÉDIA`
- **Camada:** `API + UI + Banco`
- **Regra(s):** `contratos-de-api`, `database-prisma`
- **Arquivos e linhas:**
  - `apps/api/src/modules/option-file/infrastructure/database/prisma/repositories/prisma-option-file-snapshot.repository.ts:19-54`
  - `apps/api/src/modules/option-file/infrastructure/http/controllers/option-file.controller.ts:28-100`
  - `apps/web/app/app/federations/new/{setup,finances,draft,review}/page.tsx`
- **Comportamento atual:**
  - Todas as 4 páginas Server Component do Wizard (`/new/setup`, `/new/finances`, `/new/draft`, `/new/review`) chamam `fetchDefaultOptCatalogServer()` com `cache: "no-store"` a cada transição de passo.
  - A cada chamada, `PrismaOptionFileSnapshotRepository` busca a linha inteira de `option_file_snapshots` — incluindo `squadsJson`, `formationsJson` (140 clubes × 3 planos) e `containerMeta` — mesmo que `OptionFileController` descarte esses 3 campos, e transmite >1 MB de JSON com ~5.183 atletas repetidamente (mesmo quando o usuário está usando um snapshot customizado carregado depois via `useActiveOptCatalog`).
- **Comportamento esperado:**
  - Criar projeção leve no repositório (`select` excluindo `squadsJson`, `formationsJson` e `containerMeta` para endpoints de catálogo), adicionar `ETag` baseado no `sha256` imutável e centralizar o carregamento do catálogo no layout/provider do Wizard para evitar 4–5 descargas redundantes. *(Ver Dúvida #2.)*

---

#### `A03-13` — CLI `import-opt-template`: leitura irrestrita antes de checar tamanho e parse permissivo de flags
- **Severidade:** `MÉDIA`
- **Camada:** `Infra (CLI)`
- **Regra(s):** `seguranca-de-aplicacao`, `observabilidade-e-erros`
- **Arquivos e linhas:**
  - `apps/api/src/modules/option-file/infrastructure/cli/import-opt-template.cli.ts:10-12`
  - `apps/api/src/modules/option-file/infrastructure/cli/import-opt-template.args.ts:14-27`
- **Comportamento atual:**
  - `import-opt-template.cli.ts:11` lê todo o arquivo do disco (`readFile(absolutePath)`) antes de validar `stat(absolutePath).size <= OPT_MAX_UPLOAD_BYTES`.
  - `parseImportOptCliArgs` (`:15-21`) aceita outra flag como valor (ex.: `--file --default` interpreta `--default` como caminho do arquivo) e ignora flags desconhecidas em silêncio.
- **Comportamento esperado:**
  - Checar `stat(absolutePath)` (`isFile()` e `size <= OPT_MAX_UPLOAD_BYTES`) antes de chamar `readFile` e rejeitar valores iniciados com `--` ou flags não reconhecidas em `parseImportOptCliArgs`.

---

#### `A03-14` — Robustez de `calculatePes6Overall` contra `NaN`, separação `create` vs `rehydrate` em `Player` e rastreabilidade de IDs de regra (`OPT-*` / `SQD-*`)
- **Severidade:** `MÉDIA`
- **Camada:** `Domínio`
- **Regra(s):** `SQD-OVR-01`, `SQD-PLY-01`, `rastreabilidade-de-regras`
- **Arquivos e linhas:**
  - `apps/api/src/modules/player/domain/services/pes6-overall-calculator.ts:263-376`
  - `apps/api/src/modules/player/domain/entities/player.entity.ts:323-355`
- **Comportamento atual:**
  1. `clamp(value, min, max)` em `pes6-overall-calculator.ts:263-265` devolve `NaN` caso um chamador direto passe `NaN` em qualquer atributo `1–99` ou `1–8` (sem guarda `Number.isFinite`).
  2. O construtor de `Player` (`player.entity.ts:323-339`) aceita qualquer `props.overall` arbitrário em `1..99` sem distinguir criação nova (onde `overall` deve sempre derivar dos atributos) de re-hidratação do banco.
  3. Faltam comentários `// Regra: SQD-OVR-01`, `// Regra: OPT-ISO-01`, `// Regra: OPT-VAL-01`, `// Regra: OPT-STR-01` nos arquivos de domínio/parser e os respectivos IDs na maioria dos títulos `it('...')` das suítes `option-file` e `player`.
- **Comportamento esperado:**
  - Validar/sanitizar `Number.isFinite` em `calculatePes6Overall`, separar `Player.create` / `Player.rehydrate` (ou recalcular na criação) e anotar os IDs de regra nos pontos de aplicação e nos testes.

---

#### `A03-15` — Documentação viva desatualizada sobre estado atual do armazenamento e migração do `.opt`
- **Severidade:** `MÉDIA`
- **Camada:** `Docs`
- **Regra(s):** `fluxo-de-entrega`
- **Arquivos e linhas:**
  - `docs/ai/opt-formato.md:315, 344-348`
  - `docs/adr/0003-modelo-multi-temporada-clubes-permanentes-e-evolucao.md:45-46`
  - `docs/ai/catalogo-de-regras.md:191-196`
- **Comportamento atual:**
  - `docs/ai/opt-formato.md:315` ainda afirma que os campos `baseOpt*` residem em `Season` com migração pendente antes da Fase 3, mas a migração `20261213171000` já os migrou para `Federation`.
  - `docs/ai/opt-formato.md:344-347` e ADR 0003 §6 ainda listam como pendências o reparo de `cacheHit` sem binário e o método `read(storageKey)`, ambos já implementados e cobertos por testes.
  - `docs/ai/catalogo-de-regras.md:191-196` mantém `OPT-ISO-01`, `OPT-VAL-01` e `OPT-STR-01` como `documentada` sem distinguir o que já está implementado na leitura vs. o que aguarda a exportação da Fase 7.
- **Comportamento esperado:**
  - Atualizar `docs/ai/opt-formato.md`, `docs/adr/0003-*.md` e `docs/ai/catalogo-de-regras.md` no mesmo PR das correções de `A03`.

---

#### `A03-16` — Lacunas na cobertura de testes automatizados de `A03` (frontend de upload/catálogo sem testes + bordas binárias e CLI descobertas)
- **Severidade:** `MÉDIA`
- **Camada:** `Testes (API + UI)`
- **Regra(s):** `testing-mandatory`, `padroes-de-teste`, `politica-de-testes`, `.claude/rules/opt-parser.md`
- **Arquivos e linhas:**
  - Frontend sem testes: `apps/web/lib/option-file.api.ts`, `apps/web/app/app/federations/new/_shared/use-active-opt-catalog.ts`, `apps/web/app/app/federations/new/setup/_components/federation-opt-upload.tsx`
  - Backend com lacunas de borda: `pes6-opt-payload.parser.spec.ts` (não testa `regPos = 1`, `rawNatCode >= 106`, `shirtName` minúsculo/non-ASCII, `rawNum = 0xFF`, placeholders `<Unused>`/`<Empty>`/`<Edited>`, nem corrupção de checksum em todos os blocos `0..9`), `pes6-opt-container.codec.spec.ts` (não testa truncamento de length-prefixed strings no `.xps` nem `headerData` gigante), `parse-and-store-option-file.use-case.spec.ts` (não testa concorrência `P2002` nem cache-hit sem `formations`/`growthType`), `prisma-player.repository.spec.ts` (não testa chunking `> 500`), `import-opt-template.cli.ts` (sem `.spec.ts`).
- **Comportamento esperado:**
  - Cobrir cada correção desta fatia com testes de regressão determinísticos (unitários no parser/codec/use cases/CLI e testes de comportamento na UI cobrindo os 4 estados: carregando, vazio, erro por `code` e sucesso).

---

### BAIXA

#### `A03-17` — Duplicação de constantes entre backend e frontend (`OPT_MAX_UPLOAD_BYTES` / `OPT_PAYLOAD_LENGTH`) e wrapper redundante de constantes de jogador
- **Severidade:** `BAIXA`
- **Camada:** `Domínio + UI`
- **Regra(s):** `fonte-unica-de-regras`
- **Arquivos e linhas:**
  - `apps/web/app/app/federations/new/setup/_components/federation-opt-upload.tsx:31-32` (`PES6_OPT_STANDARD_BYTES`, `MAX_OPT_FILE_BYTES`)
  - `apps/api/src/modules/player/domain/constants/pes6-player.constants.ts:1` (re-export de 1 linha de `shared/domain/pes6/pes6-player.constants.ts`)
  - `apps/api/src/shared/domain/pes6/pes6-squad.constants.ts:22-29` (`estimatePlayerReferenceValue` hardcoded, descolada de `ovrReferenceValueTiers` do Passo 03)
- **Comportamento esperado:**
  - Centralizar constantes compartilhadas do contrato `.opt` em `apps/web/lib/option-file.api.ts` (ou pacote compartilhado), remover re-export redundante quando conveniente e consolidar `estimatePlayerReferenceValue` na correção cruzada com `A08`/`A15`/`A16`.

---

#### `A03-18` — Higiene de UI e contrato em `OptionFileController` e `FederationOptUpload`
- **Severidade:** `BAIXA`
- **Camada:** `API + UI`
- **Regra(s):** `contratos-de-api`, `estados-de-interface`
- **Arquivos e linhas:**
  - `apps/api/src/modules/option-file/infrastructure/http/controllers/option-file.controller.ts:48, 56` (`logoUrl: ''` hardcoded em `clubs` e string pt-BR `'Sem Clube'` gerada na API em `originalClub`)
  - `apps/web/app/app/federations/new/setup/_components/federation-opt-upload.tsx:167-172, 280-286`
- **Comportamento atual:**
  - A API devolve `logoUrl: ''` (campo vazio artificial) e traduz `originalClubName: null` para `'Sem Clube'` na borda HTTP em vez de devolver `null` para o frontend formatar.
  - Em `FederationOptUpload`, quando o usuário já tem um OPT customizado sincronizado (`isRestoredCompleted`) e tenta trocá-lo por um arquivo inválido (erro local), clicar no botão `X` (`handleRemoveFile`) executa `onResetToDefault?.()`, descartando o OPT customizado anteriormente sincronizado em vez de apenas cancelar a seleção inválida!
- **Comportamento esperado:**
  - Retornar `originalClubName: string | null` (e omitir `logoUrl: ''` vazio) no DTO HTTP, deixando o rótulo `"Sem Clube"` na UI.
  - Ao cancelar uma seleção com erro local enquanto já existia um OPT sincronizado, apenas limpar `activeFile` e restaurar o status `"completed"` anterior sem acionar `onResetToDefault`.

---

## 4. Acoplamentos com Outras Seções

- **`A03 ↔ A01` (Auth, Erros & Banco):** `ApplicationErrorFilter` + exceções do Multer (`A03-08`), falta de rate limit global no `SecurityModule` (`A03-01`), auditoria `audit_logs` (`PLT-AUD-01`, `A03-02`) e `CHECK` constraints faltantes na tabela `players` (`A03-06`).
- **`A03 ↔ A04` (Wizard Passo 01 — Setup):** `FederationOptUpload` (`A03-09`, `A03-18`), `useActiveOptCatalog` (`A03-09`, `A03-12`), `selectDefaultCatalogPlayerIds` falhando em `.opt` de OVR `< 70` e `DEFAULT_INITIAL_CLUBS_COUNT = 6` (`A03-11`), além da exposição de `growthType`/ficha de atributos no catálogo (`A03-05`).
- **`A03 ↔ A10 / A19` (Treinos, Envelhecimento & `growthType`):** tabela de decodificação de `growthType` (byte 86, `A03-05`), adição de `basePlayablePositions` e regra `TRN-POS-01` (`GK ↔ linha`, `A03-06`) e métodos de atualização em `PlayerRepository` (`A03-10`).
- **`A03 ↔ A11` (Deploy):** `DeployFederationUseCase` consome `OptionFileSnapshot.formations` (afetado pelo `cacheHit` legado sem `formations`/`growthType` em `A03-02`), `ProvisionFederationPlayersUseCase` (`A03-10`) e copia `containerMeta` para `federations.baseOptContainerMeta` (`A03-04`).
- **`A03 ↔ A14 / A16` (Draft & Squad):** `SquadPlayerWireDto` / `Draft` precisam expor `growthType` nas stats (`A03-05`), `buildInitialSquadGamePlan364B` recebe `ParsedOptFormation` do parser (`A03-04`) e `pes6-squad.constants.ts` contém `estimatePlayerReferenceValue` duplicada (`A03-17`, acoplada também a `A08`/`A15`).

---

## 5. Dúvidas de Produto / Arquitetura Específicas da `A03`

1. **Tabela de decodificação de `growthType` (byte 86) & exposição nas APIs/UI (`A03-05`):**
   - A Premissa #8 já confirmou que `growthType` entra no motor de evolução e será exibido nas stats do jogador. Confirmamos:
     - **(a)** Documentar a tabela canônica do PES 6 em `docs/ai/opt-chaves-e-tabelas.md` (mapeando os códigos do byte `86` para curvas como *Precoce*, *Precoce/Duradoura*, *Padrão*, *Padrão/Duradoura*, *Tardia*, *Tardia/Duradoura*, com fallback gracioso para códigos não-padrão de patches comunitários)?
     - **(b)** Expor `growthType` (código + rótulo da curva) tanto no catálogo do Wizard (`/option-file/*`) quanto nos endpoints de elenco/draft (`/squad`, `/draft`)?
2. **Autenticação, autorização e cache de `/option-file/catalog` e `/option-file/snapshots/:snapshotId` (`A03-01`, `A03-12`):**
   - Confirmamos remover `@Public()` de `GET /option-file/catalog` (exigindo usuário autenticado, já que todo `/app/federations/new/*` é protegido) e restringir `GET /option-file/snapshots/:snapshotId` apenas a snapshots oficiais (`isOfficialTemplate = true`), enviados pelo próprio usuário (`uploadedByUserId === user.id`) ou vinculados a uma federação da qual o usuário é membro?
   - Para eliminar as 4–5 descargas redundantes de ~5.183 jogadores ao navegar pelos passos do Wizard, prefere: **(a)** manter o catálogo carregado 1 vez no layout/provider do Wizard com projeção leve no banco + cache HTTP `ETag` por `sha256`, ou **(b)** migrar a tabela de seleção de jogadores do Passo 01 para paginação/busca server-side?
3. **Execução fora do event loop para `POST /option-file/parse` (`A03-01`, `A03-03`):**
   - No Passo 01, o usuário espera feedback imediato após enviar o `.opt`. Prefere: **(a)** executar o parsing de upload em **`worker_threads`** (síncrono na perspectiva do HTTP, sem bloquear o event loop do NestJS, + rate limit dedicado), deixando **BullMQ** para a **exportação `.opt` assíncrona** (`option_file_exports`, Fase 7), ou **(b)** já tornar também o upload/parsing um job assíncrono BullMQ com polling/WebSocket na UI?
4. **Política de checksums em patches comunitários (`A03-04` / `opt-formato.md` §3.2):**
   - Hoje o parser rejeita qualquer arquivo com divergência em qualquer um dos 10 checksums (`OPT_CHECKSUM_MISMATCH`). Confirmamos manter **validação 100% estrita** nos 10 blocos ou deseja permitir tolerância com `OptParseWarning` apenas para blocos não-críticos (ex.: Bloco 9 — galeria/memorial)?
5. **Fallback da pool inicial para `.opt` com atletas `< 70` OVR (`A03-11`):**
   - Hoje `selectDefaultCatalogPlayerIds` só seleciona jogadores com `overall >= 70`. Confirmamos adicionar fallback automático (preenchendo a seleção inicial pelos maiores OVRs de cada categoria `GK/DEF/MID/FWD`, mesmo abaixo de 70) para suportar patches de divisões inferiores/amadores sem iniciar o Passo 01 com pool vazia?

---

## 6. Decisões Validadas

> **Validado pelo dono do produto em 2026-12-21.** Todas as diretrizes abaixo entram diretamente como especificação fechada para o `docs/ai/plano-conserto.md` e orientam também as próximas micro-auditorias.

1. **Decodificação e Exposição de `growthType` (byte `86`) (`A03-05`):**
   - **Documentar em `docs/ai/opt-chaves-e-tabelas.md`** a tabela oficial de mapeamento do byte `86` do PES 6 para as curvas de evolução (*Precoce*, *Precoce/Duradoura*, *Padrão*, *Padrão/Duradoura*, *Tardia*, *Tardia/Duradoura*), definindo **fallback seguro** para códigos customizados de patches comunitários (sem nunca falhar o parse).
   - **Expor e exibir** `growthType` + texto legível da curva tanto nos endpoints de importação/catálogo (`/option-file/*`) quanto nas telas e endpoints de **Elenco (`/squad`)** e **Draft (`/draft`)** (além do futuro Centro de Treinamento `/training`).

2. **Segurança e Carregamento do Catálogo OPT (`/option-file/catalog` e `/snapshots/:snapshotId`) (`A03-01`, `A03-12`):**
   - **Remover `@Public()` de `GET /option-file/catalog`** (passando a exigir usuário autenticado; o template oficial segue acessível a todos os usuários autenticados).
   - **Restringir `GET /option-file/snapshots/:snapshotId`** apenas a snapshots oficiais (`isOfficialTemplate = true`), snapshots enviados pelo próprio usuário (`uploadedByUserId === user.id`) ou snapshots vinculados a uma federação da qual o usuário é membro (retornando `404` caso contrário).
   - **Estratégia de carregamento no Wizard (Opção A):** carregar o catálogo **1 única vez no layout/provider do Wizard**, usando projeção leve no repositório (sem trazer `squadsJson`, `formationsJson` nem `containerMeta` nas rotas de catálogo) + `ETag` imutável baseado em `sha256`, mantendo filtragem/seleção instantânea no cliente sem descargas repetidas entre passos.

3. **Parsing Fora do Event Loop em `POST /option-file/parse` (Opção A) (`A03-01`, `A03-03`):**
   - Executar o parsing de upload via **`worker_threads`** (com **rate limit dedicado** e **limite de concorrência de workers**), preservando a UX request/response imediata no Passo 01 sem travar o event loop HTTP.
   - Reservar **BullMQ** para a **exportação `.opt` assíncrona** (`option_file_exports`, Fase 7).

4. **Validação 100% Estrita dos 10 Checksums (`A03-04`):**
   - Manter **validação 100% estrita** dos 10 checksums de bloco (`0..9`), rejeitando qualquer arquivo com `OPT_CHECKSUM_MISMATCH` por segurança.

5. **Fallback da Pré-Seleção Inicial (`selectDefaultCatalogPlayerIds`) (`A03-11`):**
   - Adicionar fallback em `selectDefaultCatalogPlayerIds` para completar a pré-seleção inicial com os **maiores OVRs disponíveis no próprio `.opt` por categoria (`GK`/`DEF`/`MID`/`FWD`)**, mesmo quando abaixo de `70`, garantindo que o Passo 01 carregue atendendo às cotas mínimas do Wizard em qualquer patch.

6. **Diretriz Global de Domínio — Zero Piso Fixo de OVR (`.opt` Totalmente Editável) (`A03-11`, transversal `A04`–`A19`):**
   - Como o arquivo `.opt` é **totalmente editável**, **nenhuma camada da plataforma pode assumir um piso mínimo fixo de OVR** (como `50`, `60` ou `70`) — nem em parser/validações, nem em filtros de UI, nem em regras de Draft (`overallRules.min`), potes, salários (`OvrSalaryTier`) ou precificação (`ovrReferenceValueTiers` / lances mínimos). Toda a stack deve operar sobre a **faixa completa `1..99`**.
   - Diretriz registrada na Seção 3 (Premissa #10) de `docs/ai/plano-micro-auditoria.md`, em `docs/ai/produto-e-dominio.md`, em `docs/ai/catalogo-de-regras.md` (`SQD-OVR-01`) e em `.agents/rules/domain-pes6-legacy.md`.
