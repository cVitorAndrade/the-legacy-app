---
trigger: model_decision
description: "Use ao projetar, implementar ou alterar o parser/exporter binário de Option Files do PES 6 (.opt — PC e PS2: pc_raw, ps2_psu, ps2_xps, ps2_max), checksums, criptografia, bit-packing ou workers de importação/exportação OPT."
paths:
  # ajuste os globs à estrutura real do repositório
  - "**/opt/**"
  - "**/opt-parser/**"
  - "**/option-file/**"
---

# Parser e Exporter de arquivos OPT (binário do PES 6 — PC e PS2)

## Isolamento

- O parser/exporter é um **adaptador em TypeScript puro** (camada anticorrupção, zero runtime Python/JVM): `Uint8Array`/`Buffer` ↔ `OptSnapshot` / `OptMutationPatch`. **Zero** regra de negócio dentro dele.
- O mapeamento `OptSnapshot` → domínio (`squad`, `training`) e o cálculo nativo de Overall (OVR) ponderado por posição ficam na camada de domínio/aplicação, produzindo um relatório de divergências.
- Arquitetura em 2 camadas: **Container Codec** (`pc_raw`, `ps2_psu`, `ps2_xps`, `ps2_max` com LZARI+CRC32) + **Core Payload Codec** canônico de **`1.191.936` bytes** (`0x123000`).
- Funções puras sobre `Uint8Array`/`Buffer`: sem I/O, sem estado global, sem dependência de framework.

## Layout do formato

- Offsets, tamanhos, chaves (`OF_KEY`, `OF_KEY_PC`), endianness (LE) e encodings vivem em **tabelas de dados** com constantes nomeadas. Nada de número mágico solto no código.
- A fonte da verdade completa está em `docs/ai/opt-formato.md` e `docs/ai/opt-chaves-e-tabelas.md`. Não presuma layout nem replique os bugs conhecidos listados na seção 8 de `docs/ai/opt-formato.md`.
- Leia com `DataView` ou helper com **bounds-check** e aritmética `uint32` explícita (`>>> 0`).
- Escrita bit-packed **sempre** read-modify-write preservando bits vizinhos (ex.: `Long Throw` bit 7 do byte 84, `age` bits 1..5 do byte 113).

## Robustez e Exportação

- Valide tamanho, assinatura/magic (`[0x9F, 0x72, 0xE1, 0xC6]` no PC ou `gameID`/CRC32 no PS2) e os **10 checksums de bloco** **antes** de interpretar o conteúdo.
- Erros tipados: `OptParseError { code, offset, field }`. Falhe alto e com contexto; nunca devolva dado parcial silenciosamente.
- Nunca mute o buffer de entrada. Na exportação, trabalhe numa cópia, aplique as 4 flags (`45, 46, 5938, 5939`), encripte Camada 2 (blocos `1..9`, pulando Bloco `0`), recalcule os 10 checksums e reempacote pelo Container Codec preservando `headerData`.
- Ao ler/escrever elencos, sempre respeite `Formations.getSlot()` e sincronize `SQUAD_SLOT32`, `SQUAD_NUM32` e `Formations.job`.
- Strings: nome do jogador em **UTF-16LE** completo (nunca truncar bytes pares como `latin-1`); nome de camisa em ASCII uppercase; nome de clube em UTF-8.

## Segurança do upload

- Trate o arquivo como **não confiável**: limite de tamanho, validação antes de processar, sem path traversal e sem `eval`.
- Parsing de upload (`POST /option-file/parse`) fora do event loop HTTP via **`worker_threads`** (com rate limit e limite de concorrência — `A03` Decisão #3); **exportação `.opt` assíncrona** (`option_file_exports`, Fase 7) via worker **BullMQ** (sobre Redis).

## Testes

- **Golden files** com fixtures sintéticas pequenas em `fixtures/opt/`. Não versione OPTs reais de usuários nem a pasta `references/`.
- **Round-trip**: `export(parse(x))` preserva byte a byte os campos não editados e gera checksums válidos em `pc_raw`, `ps2_psu`, `ps2_xps` e `ps2_max`.
- Testes dedicados para cada um dos bugs conhecidos (Long Throw/CEL2, age byte 113, `regPos` índice 1, deslocamento de camisas/formação, UTF-16LE com acentos, arquivo truncado e checksum corrompido).
