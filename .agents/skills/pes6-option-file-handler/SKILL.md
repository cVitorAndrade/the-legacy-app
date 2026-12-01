---
name: pes6-option-file-handler
description: >-
  Use this skill when the user asks to implement or modify PES 6 Option File (.opt /
  KONAMI-WIN32PES6OPT) binary upload, decryption, checksum calculation, parsing,
  player/club/tactics synchronization, or binary export.
---

# PES 6 Option File (`.opt` / `KONAMI-WIN32PES6OPT`) Binary Handler

Use este guia quando implementar o módulo de importação, leitura, manipulação e exportação binária de **Option Files do PES 6** (`KONAMI-WIN32PES6OPT`).

## 1. Visão Arquitetural no Backend (`apps/api`)

Mantenha a manipulação binária desacoplada das regras de negócio seguindo a Clean Architecture de `apps/api`:

```text
apps/api/src/modules/option-file/
├── option-file.module.ts
├── domain/
│   ├── entities/                        # Estruturas de domínio extraídas (ParsedPlayer, ParsedClub, ParsedSquad)
│   └── protocols/
│       └── option-file-parser.protocol.ts   # abstract class OptionFileParserProvider
├── application/
│   ├── errors/
│   │   ├── invalid-option-file.error.ts
│   │   └── corrupted-option-file-checksum.error.ts
│   └── use-cases/
│       ├── import-option-file/import-option-file.use-case.ts
│       └── export-option-file/export-option-file.use-case.ts
└── infrastructure/
    ├── binary/
    │   ├── pes6-crypto.ts               # Decriptação / encriptação dos blocos e cálculo de checksum
    │   ├── pes6-offsets.constants.ts    # Offsets de blocos, jogadores, clubes, formações e elencos
    │   └── pes6-option-file.adapter.ts  # Implementação de OptionFileParserProvider usando Buffer / DataView
    └── http/
        └── controllers/option-file.controller.ts
```

## 2. Boas Práticas de Manipulação Binária

1. **Validação Estrita de Arquivo:**
   - Valide o tamanho exato esperado do buffer do Option File de PES 6 PC (`KONAMI-WIN32PES6OPT`, tipicamente `1,179,012` bytes) antes de iniciar a decriptação.
   - Verifique os magic bytes/header e valide os checksums de cada bloco antes de persistir qualquer dado no banco. Se falhar, lance um `ApplicationError` específico (`InvalidOptionFileError` ou `CorruptedOptionFileChecksumError`).
2. **Isolamento de Offsets e Bitmasks:**
   - Nunca espalhe números mágicos (offsets hexadecimais ou máscaras de bits) dentro de Use Cases. Concentre todos os offsets, tamanhos de registro e máscaras de atributos de jogadores (Overall, atributos 1–99, posições registradas, pé preferido, altura, 23 estrelas de habilidade, vínculos de elenco) em `pes6-offsets.constants.ts`.
3. **Imutabilidade de Buffer na Exportação:**
   - Para exportar um Option File atualizado com as transferências, treinos e táticas da temporada (`seasons.patchUsed`), trabalhe sobre uma cópia (`Buffer.from(baseBuffer)`), aplique as mutações nos offsets de elencos/atributos, recalcule os checksums dos blocos modificados, re-encripte e retorne o stream/buffer.
4. **Sincronização Transacional e Assíncrona:**
   - A sincronização de milhares de jogadores e dezenas de clubes no PostgreSQL deve rodar de forma atômica (via `TransactionManagerService` ou operações em lote `createMany` / `upsert`) escopada ao `communityId` e `seasonId`, registrando a operação no `audit_log`.
   - Para arquivos pesados ou processamento em background, delegue a uma fila BullMQ mantendo o parser binário puro e testável unitariamente com Jest (`*.spec.ts`).
