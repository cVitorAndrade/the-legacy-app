---
name: pes6-option-file-handler
description: >-
  Use this skill when the user asks to implement or modify PES 6 Option File (.opt /
  KONAMI-WIN32PES6OPT) binary upload, decryption, checksum calculation, parsing,
  player/club/tactics synchronization, or binary export.
---

# PES 6 Option File (`.opt` / PC e PS2) Binary Handler

Use este guia quando implementar o módulo de importação, leitura, manipulação e exportação binária de **Option Files do PES 6** — **PC** (`KONAMI-WIN32PES6OPT`) e **PS2** (`.psu`, `.xps`, `.max`).

> **Fonte da verdade obrigatória:** leia [`docs/ai/opt-formato.md`](../../../docs/ai/opt-formato.md) e [`docs/ai/opt-chaves-e-tabelas.md`](../../../docs/ai/opt-chaves-e-tabelas.md) antes de editar qualquer offset, bitmask, chave ou container. **Nunca** assuma layout que não esteja documentado nesses dois arquivos.

## 1. Visão Arquitetural no Backend (`apps/api`) — 100% TypeScript/Node

Mantenha a manipulação binária **100% em TypeScript puro (`Uint8Array` / `Buffer` / `DataView`)**, desacoplada das regras de negócio e sem depender de runtimes Python ou JVM em produção, seguindo a Clean Architecture de `apps/api`:

```text
apps/api/src/modules/option-file/
├── option-file.module.ts
├── domain/
│   ├── entities/                        # Estruturas de domínio extraídas (OptSnapshot, OptMutationPatch, ParsedOptPlayer, ParsedOptClub)
│   └── protocols/
│       └── option-file-parser.protocol.ts   # abstract class OptionFileParserProvider / OptionFileExporterProvider
├── application/
│   ├── errors/
│   │   ├── invalid-option-file.error.ts
│   │   └── corrupted-option-file-checksum.error.ts
│   └── use-cases/
│       ├── import-option-file/import-option-file.use-case.ts
│       └── export-option-file/export-option-file.use-case.ts
└── infrastructure/
    ├── binary/
    │   ├── containers/                  # Codecs externos: pc-raw, ps2-psu, ps2-xps, ps2-max (+ lzari & crc32)
    │   ├── pes6-keys.constants.ts       # OF_KEY[446], OF_KEY_PC[256], OPT_BLOCK_START/SIZE, magic bytes
    │   ├── pes6-offsets.constants.ts    # Offsets de jogadores (124B), clubes (88B), elencos (32), camisas, formações (364B)
    │   ├── pes6-crypto.ts               # Camada 1 (XOR PC), Camada 2 (0x7AB3684C, blocos 1..9) e 10 checksums de bloco
    │   ├── pes6-payload.codec.ts        # Leitura/escrita pura de payload canônica de 1.191.936 bytes
    │   └── pes6-option-file.adapter.ts  # Implementação das portas combinando ContainerCodec + PayloadCodec
    ├── queues/                          # Worker BullMQ (sobre Redis) para import/export assíncrono
    └── http/
        └── controllers/option-file.controller.ts
```

## 2. Regras Obrigatórias de Manipulação Binária

1. **Validação Estrita de Container, Payload e Checksums:**
   - A payload canônica do PES 6 (PC e PS2) tem **exatamente `1.191.936` bytes (`0x123000`)**.
   - **PC (`pc_raw`):** validar tamanho `1.191.936`, magic cifrado `[0x9F, 0x72, 0xE1, 0xC6]`, aplicar XOR `OF_KEY_PC` e validar os **10 checksums de bloco** antes da Camada 2.
   - **PS2 (`.psu`, `.xps`, `.max`):** validar `gameID` (`BESLES-*PES6OPT` ou `BASLUS-21464W2K7OPT`), validar **CRC32** + descomprimir **LZARI** no `.max`, preservar integralmente `headerData`/metadados do container para exportação e validar os **10 checksums de bloco** (sem XOR `OF_KEY_PC`).
   - Em falha, lançar `ApplicationError` tipado com `code` (`InvalidOptionFileError`, `CorruptedOptionFileChecksumError`).
2. **Isolamento de Offsets, Bitmasks e Escalas Reais:**
   - Concentre todos os offsets, chaves e máscaras em `pes6-offsets.constants.ts` e `pes6-keys.constants.ts`.
   - Respeite rigorosamente as escalas reais do PES 6: **26 atributos `1–99`** (piso `1`, não `40`), **4 atributos `1–8`** (`condition`, `consistency`, `weakFootFrequency`, `weakFootAccuracy`), `injuryTolerance` (`A/B/C`), `regPos` pulando índice `1`, 12 posições jogáveis e **23 estrelas especiais**.
   - Sempre faça escrita **read-modify-write preservando bits vizinhos** (especialmente `Long Throw` no bit 7 do byte `84` ao lado de `CEL2`, e `age` nos bits `1..5` do byte `113`).
   - Lembre que o PES 6 **não armazena Overall (OVR)** — o OVR é calculado nativamente pela plataforma ponderado por posição.
3. **Integridade de Elencos, Camisas e Formações (`364` bytes):**
   - Sempre resolva a indireção `Formations.getSlot()` (`677.208 + 364 * formTeam`) ao ler elencos e camisas (`num32 = 659.635`, valor `numero - 1`, `0xFF` = vazio).
   - **Nunca** remova/desloque jogadores em `SQUAD_SLOT32` (`667.730`) sem sincronizar `SQUAD_NUM32`, `Formations.slot[0..31]` e `Formations.job[0..5]`.
   - Ao exportar formações (3 planos `Normal`/`Plan A`/`Plan B`), valide clamping de `X/Y`, unicidade de códigos `1..40` e limites `DEF 2..5 / MID 2..6 / ATT 1..5`.
4. **Imutabilidade de Buffer e Pipeline de Finalização na Exportação:**
   - Trabalhe sempre sobre uma cópia (`Buffer.from(baseBuffer)`).
   - Na finalização: gravar as 4 flags (`data[45]=1, data[46]=1, data[5938]=1, data[5939]=1`) → encriptar Camada 2 (blocos `1..9`, pulando Bloco `0`) → recalcular os **10 checksums de bloco** (`0..9`) → empacotar pelo Container Codec (XOR `OF_KEY_PC` no PC; preservar `headerData` em `.psu`/`.xps`; recomprimir LZARI + recalcular CRC32 em `.max`).
5. **Sincronização Transacional e Assíncrona:**
   - A sincronização de clubes/jogadores/elencos no PostgreSQL roda atomicamente via `TransactionManagerService` escopada a `federationId` e `seasonId`, registrando entrada no `audit_log`.
   - Delegue import/export pesados a uma fila **BullMQ** (sobre Redis) mantendo o núcleo binário puro e 100% testável com Jest (`*.spec.ts`, golden files sintéticos e round-trip PC/PS2).
