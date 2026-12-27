# PES 6 Option File (`.opt`) — Especificação Binária & Contrato Técnico

> **Fonte da verdade** para importação, leitura, validação, mutação e exportação de Option Files do **Pro Evolution Soccer 6 (PES 6)** na plataforma **The Legacy**.
> Especificação auditada diretamente contra implementações de referência de comunidade (Python `COFPES-OF-Editor-6` e Java `PES 6 EDITOR 7.0` / derivado de `PES Fan Editor 6`).
> As tabelas verbatim de chaves e lookups (`OF_KEY[446]`, `OF_KEY_PC[256]`, `NATIONALITIES[106]`, presets de formação e códigos táticos) vivem em [`docs/ai/opt-chaves-e-tabelas.md`](./opt-chaves-e-tabelas.md).

---

## 1. Decisão Arquitetural: 100% TypeScript/Node (sem Python/JVM em produção)

- **Implementação alvo:** TypeScript puro sobre `Uint8Array` / `Buffer` / `DataView`, sem dependência de NestJS, Prisma ou runtimes externos (Python/Java).
- **Execução assíncrona:** o processamento pesado (importação/validação completa de 5.183 jogadores e geração/exportação de `.opt` atualizado) deve rodar fora do event loop HTTP — via **worker BullMQ** (sobre Redis) ou `worker_threads`, consumindo a mesma biblioteca pura de parsing/serialização.
- **Arquitetura em 2 camadas (desacoplamento PC ↔ PS2):**
  1. **Camada de Container (`OptContainerCodec`):** detecta plataforma, valida integridade externa (tamanho, magic bytes, CRC32 no `.max`), extrai a payload bruta de **`1.191.936` bytes** + `containerMeta` (preservando `headerData`/`gameID`/strings originais) e reempacota na exportação.
  2. **Motor Core de Payload (`Pes6PayloadCodec`):** opera sempre sobre um buffer canônico de **`1.191.936` bytes** (idêntico entre PC e PS2!), aplicando Camada 2 de criptografia, validação/recalculo dos 10 checksums de bloco e leitura/escrita de jogadores, clubes, elencos, camisas e formações.
- **Imutabilidade:** nunca mutar o buffer de entrada nem sobrescrever o arquivo `.opt` base armazenado da temporada. Toda exportação clona o buffer base (`Buffer.from(baseBuffer)`), aplica o patch (`OptMutationPatch`), atualiza checksums, re-encripta e devolve um novo buffer.

---

## 2. Plataformas Suportadas: PC vs PS2 (Containers e Validação)

A descoberta mais importante para suportar múltiplas plataformas é que **a payload interna de `1.191.936` bytes (`0x123000`), os 10 blocos, a cifra de Camada 2 e os 10 checksums de bloco são 100% IDÊNTICOS entre PC e PS2**. O que muda é apenas o **empacotamento externo**:

| Plataforma / Formato | Tipo lógico | Identificação / Magic Bytes | Tamanho / Layout Externo | XOR `OF_KEY_PC`? | Validação / Finalização Extra |
|---|---|---|---|---|---|
| **PC Raw** (`KONAMI-WIN32PES6OPT` / `KONAMI-WIN32WEXUOPT`) | `pc_raw` | Tamanho exato `1.191.936` B; primeiros 4 bytes cifrados = `[0x9F, 0x72, 0xE1, 0xC6]` (que após XOR `OF_KEY_PC[0..3]` resultam em `4844` uint32 LE = `blockSize[0]`) | Apenas os `1.191.936` bytes | **Sim** (Camada 1 XOR na entrada e na saída) | Flags de salvamento + Camada 2 + 10 checksums de bloco + XOR `OF_KEY_PC` |
| **PS2 `.psu`** (EMS / uLaunchELF) | `ps2_psu` | Extensão `.psu`; `gameID` (19 bytes ASCII em `headerData[64..82]`) satisfaz `isPs2Pes6(gameID)` | `headerData` (`fileLength - 1.191.936` B) + `1.191.936` B payload | **Não** | Preservar `headerData` original + flags + Camada 2 + 10 checksums de bloco |
| **PS2 `.xps`** (X-Port / SharkPort) | `ps2_xps` | Extensão `.xps`; prefixo 17 bytes `SHARKPORT_MAGIC` (`0D 00 00 00` + `"SharkPortSave"`), seguido de 4 bytes ignorados (`offset 17..20`), depois 3 strings com prefixo `uint32` LE (`gameName`, `saveName`, `notes`), depois `headerData` contendo `gameID` em `[6..24]` | `17B magic` + `4B` + strings + `headerData` + `1.191.936` B payload + `4B 0x00` finais | **Não** | Preservar `gameName`/`saveName`/`notes`/`headerData` + flags + Camada 2 + 10 checksums + 4 bytes `0x00` finais |
| **PS2 `.max`** (Action Replay MAX) | `ps2_max` | Extensão `.max`; magic `"Ps2PowerSave"` em `[0..11]`; `gameID` em `[16..34]`; **CRC32** em `[12..15]` | Header 88B (`[0..11]` magic, `[12..15]` CRC32, `[16..47]` `gameID`, `[48..79]` `gameName`, `[80..83]` `compressedSize` LE, `[84..87]` `fileCount` LE) + stream **LZARI** contendo arquivos empacotados (entrada do OPT: `4B size=1191936 LE` + `32B nome/meta` + `1.191.936B payload`, alinhado em `((len + 23) / 16) * 16 - 8`) | **Não** | Validar **CRC32** na leitura (zerando `[12..15]` antes do CRC32); na escrita: recomprimir com **LZARI**, montar header 88B e recalcular **CRC32** sobre `(header88_com_zeros_12_15 + compressedStream)` |

### Regra de validação de `gameID` PS2 (`isPs2Pes6`)
- PES 6 Europeu/PAL: `gameID.startsWith('BESLES-') && gameID.endsWith('PES6OPT')` (ex.: `BESLES-54203PES6OPT`).
- Winning Eleven 2007 (US): `gameID === 'BASLUS-21464W2K7OPT'` (atenção: WE 2007 possui diferenças de IDs de face/cabelo/kits, mas a estrutura base de 1.191.936 bytes é compatível).

### Estratégia recomendada para suportar PC e PS2
1. **Desde a Fase 1 (Schema do Banco):** armazenar `baseOptPlatform` (`pc_raw | ps2_psu | ps2_xps | ps2_max`), `baseOptStorageKey`, `baseOptSha256` e `baseOptContainerMeta` (JSON/blob pequeno contendo `gameID`, `headerData`, `gameName`, `saveName`, `notes`, `fileCount` quando for PS2).
2. **Na implementação do Worker (Fase 7):**
   - **Entrega 7A (Core + PC + PS2 `.psu` e `.xps`):** `.psu` e `.xps` têm menos de ~60 linhas de container wrapping sobre o mesmo motor de `1.191.936` bytes — vale entregar os 3 juntos!
   - **Entrega 7B (PS2 `.max`):** adicionar o codec `LZARI` + `CRC32` como mais um `OptContainerCodec` plugável, sem tocar em nenhuma linha do motor de domínio ou do payload.

---

## 3. Mapa dos 10 Blocos, Criptografia e Checksums

### 3.1 Tabela exata dos 10 blocos (`LENGTH = 1.191.936` bytes / `0x123000`)

| Bloco | Início (dec) | Início (hex) | Tamanho (B) | Fim (excl.) | Checksum (`uint32` LE) | Camada 2? | Conteúdo Principal |
|---:|---:|---|---:|---:|---:|:---:|---|
| `0` | `12` | `0x00000C` | `4.844` | `4.856` | `4..7` | **Não** | Header/opções gerais, PES Points (`48..50`), unlock flag (`52`), flags salvamento (`45..46`) |
| `1` | `5.144` | `0x001418` | `1.268` | `6.412` | `5.136..5.139` | Sim | PES Shop (`5.144..5.169`), cópia PES Points (`5.208..5.210`), flags salvamento (`5.938..5.939`) |
| `2` | `9.544` | `0x002548` | `4.730` | `14.274` | `9.536..9.539` | Sim | 36 Estádios (`9.544..11.775`) + 29 Ligas/Copas (`11.859..14.273`) *(sobram 2B fora do loop de 4B)* |
| `3` | `14.288` | `0x0037D0` | `22.816` | `37.104` | `14.280..14.283` | Sim | **184 Jogadores Editados/Criados** (`184 × 124`), IDs `32768..32951` |
| `4` | `37.116` | `0x0090FC` | `620.000` | `657.116` | `37.108..37.111` | Sim | **5.000 Jogadores Base** (`5000 × 124`), IDs `0..4999` *(seguido por 828B de boots em `657.116`)* |
| `5` | `657.956` | `0x0A0A24` | `93.501` | `751.457` | `657.948..657.951` | Sim | **Números de camisa (`657.956` / `659.635`), Elencos (`664.372` / `667.730`) e Formações/Táticas (`677.202`, 204×364)** *(sobra 1B fora do loop de 4B)* |
| `6` | `751.472` | `0x0B7770` | `12.320` | `763.792` | `751.464..751.467` | Sim | **140 Clubes** (`140 × 88`) |
| `7` | `763.804` | `0x0BA79C` | `147.328` | `911.132` | `763.796..763.799` | Sim | Kits seleções (`763.804`, 64×352) + Kits clubes (`786.332`, 140×544) + 80 Logos (`862.492`, 80×608) |
| `8` | `911.144` | `0x0DE728` | `259.364` | `1.170.508` | `911.136..911.139` | Sim | **Emblemas/Escudos** (pool compartilhado 128 cores / 16 cores) |
| `9` | `1.170.520` | `0x11DC58` | `21.032` | `1.191.552` | `1.170.512..1.170.515` | Sim | Memorial match / galeria / dados extras |

### 3.2 Pipeline Exato de Leitura (Descriptografia + Validação)

1. **Extração pelo Container Codec:**
   - Se `pc_raw`: validar `buffer.length === 1_191_936` e magic `[0x9F, 0x72, 0xE1, 0xC6]`, clonar buffer e aplicar **Camada 1 XOR**:
     ```ts
     for (let i = 0; i < 1_191_936; i++) {
       payload[i] = payload[i] ^ OF_KEY_PC[i & 0xff];
     }
     ```
   - Se `ps2_psu` / `ps2_xps` / `ps2_max`: validar magic/header (`CRC32` + `LZARI` no `.max`), guardar `containerMeta` e extrair os `1.191.936` bytes **sem** XOR `OF_KEY_PC`.
2. **Validação estrita dos 10 Checksums de Bloco (ANTES da Camada 2!):**
   - Os checksums são calculados sobre os bytes **ainda encriptados pela Camada 2** (e sem XOR PC).
   - Para cada bloco `b = 0..9`:
     ```ts
     let sum = 0;
     const start = OF_BLOCK[b];
     const end = start + OF_BLOCK_SIZE[b];
     for (let pos = start; pos + 4 <= end; pos += 4) {
       sum = (sum + view.getUint32(pos, true)) >>> 0;
     }
     const stored = view.getUint32(start - 8, true);
     // Se sum !== stored → lançar CorruptedOptionFileChecksumError({ block: b, expected: stored, actual: sum })
     ```
   - *Nota:* os editores Python/Java originais **não** validavam checksums na leitura; no The Legacy a validação é obrigatória (com opção controlada apenas se algum patch comunitário conhecido quebrar checksum de bloco não-crítico, sempre reportado no relatório de divergências).
3. **Descriptografia Camada 2 (`decrypt` — blocos `1..9`, PULANDO Bloco 0):**
   - Constante mágica: **`CIPHER_CONST = 0x7AB3684C`** (`2058577996`).
   - Tabela **`OF_KEY`** com `446` inteiros `uint32` (em [`opt-chaves-e-tabelas.md`](./opt-chaves-e-tabelas.md)).
   - Para cada bloco `b = 1..9`, reiniciando `k = 0`:
     ```ts
     for (let pos = start; pos + 4 <= end; pos += 4) {
       const cipher = view.getUint32(pos, true);
       const plain = ((((cipher - OF_KEY[k] + 0x7AB3684C) >>> 0) ^ 0x7AB3684C) >>> 0);
       view.setUint32(pos, plain, true);
       k = (k + 1) % 446;
     }
     ```
   - **Atenção:** bytes finais fora de múltiplos de 4 (últimos 2 bytes do Bloco 2 e último 1 byte do Bloco 5) **não** entram no loop.

### 3.3 Pipeline Exato de Escrita / Finalização (Exportação Segura)

1. Clonar o buffer descriptografado base (ou descriptografar uma cópia do arquivo base da temporada).
2. Aplicar mutações (`OptMutationPatch`: atributos/estrelas/posições jogáveis/idade de treino, transferências/elencos, números de camisa, formações/táticas).
3. Gravar as **4 flags de salvamento** obrigatórias do jogo:
   ```ts
   payload[45] = 1;
   payload[46] = 1;
   payload[5938] = 1;
   payload[5939] = 1;
   ```
4. **Criptografia Camada 2 (`encrypt` — blocos `1..9`, PULANDO Bloco 0):**
   ```ts
   for (let pos = start; pos + 4 <= end; pos += 4) {
     const plain = view.getUint32(pos, true);
     const cipher = ((OF_KEY[k] + (((plain ^ 0x7AB3684C) >>> 0) - 0x7AB3684C)) >>> 0);
     view.setUint32(pos, cipher, true);
     k = (k + 1) % 446;
   }
   ```
5. **Recálculo dos 10 Checksums de Bloco (`b = 0..9`)** gravando `sum >>> 0` em `uint32` LE em `start - 8`.
6. **Empacotamento pelo Container Codec:**
   - `pc_raw`: aplicar XOR `OF_KEY_PC` em todos os `1.191.936` bytes.
   - `ps2_psu`: concatenar `headerData + payload`.
   - `ps2_xps`: montar `SHARKPORT_MAGIC + 4B + strings + headerData + payload + 4B(0x00)`.
   - `ps2_max`: concatenar `headerData + payload` (com padding de alinhamento `((len + 23) / 16) * 16 - 8`), comprimir via **LZARI**, montar header de 88 bytes com `[12..15] = 0`, calcular **CRC32** sobre header+stream e gravar o CRC32 em `[12..15]` LE.

---

## 4. Jogadores (`124` bytes por registro)

### 4.1 Faixas de IDs (`optPlayerId`) e Endereçamento

- **`0`**: slot vazio (`<empty>`).
- **Jogadores Base (Bloco 4, `BASE_PLAYER_START = 37.116`) — IDs `1..4.999`**:
  - `address = 37_116 + optPlayerId * 124`
  - Subdivisões padrão do jogo:
    - `1..1.311`: Seleções Nacionais (57 × 23)
    - `1.312..1.472`: Seleções Clássicas (7 × 23)
    - `1.473..3.953`: Clubes / Free Agents
    - `3.954..4.413`: PES United, WE United e extras
    - `4.414..4.436`: Master League Default (23 jogadores)
    - `4.437..4.596`: PES Shop (160 jogadores)
    - `4.597..4.773`: ML Youth (177 jovens)
    - `4.774..4.783`: ML Old (10 veteranos)
    - `4.784..4.999`: 216 slots `<Unused>`
- **Jogadores Editados/Criados (Bloco 3, `EDIT_PLAYER_START = 14.288`) — IDs `32.768..32.951` (`0x8000..0x80B7`, 184 slots)**:
  - `address = 14_288 + (optPlayerId - 32_768) * 124`
  - `32.768..32.919`: `<Edited> National 1..7` (152 slots)
  - `32.920..32.951`: `<Edited>` livres (32 slots)
- **Total de jogadores endereçáveis:** `4.999 + 184 = 5.183`.

### 4.2 Cabeçalho do Jogador (bytes `0..53` relativos a `address`)

| Bytes rel. | Tamanho | Campo | Encoding / Regra Exata |
|---|---:|---|---|
| `0..31` | 32 B | `name` | **UTF-16LE** null-terminated (`0x00 0x00`), máx. **15 caracteres**, padding `0x00`. Ao editar nome: setar `nameEdited = 1`. *(Nunca ler pegando só bytes pares em `latin-1`, pois corrompe caracteres Unicode).* |
| `32..47` | 16 B | `shirtName` | **ASCII** maiúsculo (`A-Z`, `.`, ` `, `_`), null-terminated, máx. **15 caracteres**, padding `0x00`. Ao editar: setar `shirtEdited = 1`. |
| `48..49` | 2 B | `callName` | `uint16` LE (`0..65535`; `65535` desativa, `52685`/`0xCDCD` ao renomear). |
| `50` | 1 B | Flags de edição | `bit 0 = nameEdited`, `bit 1 = shirtEdited`, `bit 2 = callEdited`. |
| `52` | 1 B | Pé / Estilos de cobrança | `bit 0 = foot` (`0 = R`, `1 = L`); `bits 1..4 = fkStyle` (`0..9` → `1..10`); `bits 5..7 = pkStyle` (`0..4` → `1..5`). |
| `53` | 1 B | Estilos + **Posição Registrada** | `bits 0..1 = dribbleStyle` (`0..3` → `1..4`); `bits 2..3 = dropKickStyle` (`0..3` → `1..4`); **`bits 4..7 = regPos`** (ver tabela abaixo). |

#### Codificação exata de `regPos` (byte `53`, `(byte >> 4) & 0x0F`)
> **ATENÇÃO:** o índice **`1` é reservado/não utilizado (`"?"`)** no PES 6! Pular o índice `1` desloca todas as posições de linha em 1.

| Código (`0..12`) | Posição PES 6 | Código (`0..12`) | Posição PES 6 |
|---:|---|---:|---|
| `0` | `GK` | `7` | `CM` |
| `1` | *(reservado / não usado)* | `8` | `SM` |
| `2` | `SW` (`CWP`) | `9` | `AM` |
| `3` | `CB` (`CBT`) | `10` | `WF` (`WG`) |
| `4` | `SB` | `11` | `SS` |
| `5` | `DM` | `12` | `CF` |
| `6` | `WB` | | |

### 4.3 Fórmula Universal Bit-Packed (bytes `48..123`)

Para qualquer campo definido como `{ statsOffset, shift, mask }` (convenção de `Stats.java` / `mapear_elencos.py`):
- `addr = address + 48 + statsOffset`
- **Leitura:**
  ```ts
  const word16 = (payload[addr] << 8) | payload[addr - 1];
  const raw = (word16 >>> shift) & mask;
  ```
- **Escrita segura (SEMPRE read-modify-write preservando os demais bits!):**
  ```ts
  const current = (payload[addr] << 8) | payload[addr - 1];
  const clearMask = 0xffff & ~(mask << shift);
  const next = (current & clearMask) | ((rawValue & mask) << shift);
  payload[addr - 1] = next & 0xff;
  payload[addr] = (next >>> 8) & 0xff;
  ```
- Sempre que alterar atributos ou habilidades especiais de um jogador, setar **`abilityEdited = 1`** (`byte 87`, `bit 4`, ou seja, `statsOffset = 40, shift = 4, mask = 1`).

### 4.4 Os 26 Atributos (`1–99`), 12 Posições Jogáveis e 14 Primeiras Estrelas (bytes `54..79`)

Em cada byte `54..79`:
- **Bits `0..6` (`& 0x7F`)**: valor numérico real **`1..99`** *(o mínimo real no jogo é `1`, não `40` — goleiros reais possuem `Attack` entre `30` e `35`)*.
- **Bit `7` (`& 0x80`)**: flag booleana (`0/1`) de posição jogável (`54..65`) ou estrela especial (`66..79`).

| Byte rel. | `statsOffset` | Bits `0..6` — Atributo (`1–99`) | Chave canônica TS | Bit `7` (`0x80`) — Flag (`0/1`) |
|---:|---:|---|---|---|
| `54` | `7` | Attack | `attack` | Posição **`GK`** |
| `55` | `8` | Defence | `defense` | Posição **`SW`** (`CWP`) |
| `56` | `9` | Body Balance | `balance` | Posição **`CB`** (`CBT`) |
| `57` | `10` | Stamina | `stamina` | Posição **`SB`** |
| `58` | `11` | Top Speed | `topSpeed` | Posição **`DM`** |
| `59` | `12` | Acceleration | `acceleration` | Posição **`WB`** |
| `60` | `13` | Response | `response` | Posição **`CM`** |
| `61` | `14` | Agility | `agility` | Posição **`SM`** |
| `62` | `15` | Dribble Accuracy | `dribbleAccuracy` | Posição **`AM`** |
| `63` | `16` | Dribble Speed | `dribbleSpeed` | Posição **`WF`** (`WG`) |
| `64` | `17` | Short Pass Accuracy | `shortPassAccuracy` | Posição **`SS`** |
| `65` | `18` | Short Pass Speed | `shortPassSpeed` | Posição **`CF`** |
| `66` | `19` | Long Pass Accuracy | `longPassAccuracy` | Estrela **`penaltis`** (`Penalties`) |
| `67` | `20` | Long Pass Speed | `longPassSpeed` | Estrela **`centro`** (`Centre`) |
| `68` | `21` | Shot Accuracy | `shotAccuracy` | Estrela **`drible`** (`Dribbling`) |
| `69` | `22` | Shot Power | `shotPower` | Estrela **`drible_tatico`** (`Tactical Drib`) |
| `70` | `23` | Shot Technique | `shotTechnique` | Estrela **`posicionamento`** (`Positioning`) |
| `71` | `24` | Free Kick Accuracy | `freeKickAccuracy` | Estrela **`reacao`** (`Reaction`) |
| `72` | `25` | Swerve / Curling | `curling` | Estrela **`criador_jogadas`** (`Playmaking`) |
| `73` | `26` | Header | `header` | Estrela **`passador`** (`Passing`) |
| `74` | `27` | Jump | `jump` | Estrela **`artilheiro`** (`Scoring`) |
| `75` | `28` | **Teamwork** *(vem antes de Technique!)* | `teamwork` | Estrela **`matador_1x1`** (`1-1 Scoring`) |
| `76` | `29` | Technique | `technique` | Estrela **`pivo`** (`Post Player`) |
| `77` | `30` | Aggression | `aggressiveness` | Estrela **`posicionamento_linha`** (`Lines`) |
| `78` | `31` | Mentality | `mentality` | Estrela **`chute_media_distancia`** (`Middle Shooting`) |
| `79` | `32` | Keeper Skills | `goalkeepingSkills` | Estrela **`lado_campo`** (`Side`) |

### 4.5 Os 4 Atributos (`1–8`), Tolerância a Lesão (`A/B/C`), Lado Preferido e 9 Estrelas Restantes (bytes `80..84`)

| Byte rel. | Bits / Mask | Campo | Chave canônica TS | Escala / Codificação |
|---:|---|---|---|---|
| `80` | `0..2` (`& 0x07`, `+ 1`) | Consistency | `consistency` | **`1..8`** (3 bits) |
| `80` | `3..5` (`>> 3 & 0x07`, `+ 1`) | Weak Foot Frequency | `weakFootFrequency` | **`1..8`** (3 bits) |
| `80` | `6..7` (`>> 6 & 0x03`) | Injury Tolerance | `injuryTolerance` | **`0 = 'C'`, `1 = 'B'`, `2 = 'A'`** |
| `81` | `0..2` (`& 0x07`, `+ 1`) | Condition / Fitness | `condition` | **`1..8`** (3 bits) |
| `81` | `3..5` (`>> 3 & 0x07`, `+ 1`) | Weak Foot Accuracy | `weakFootAccuracy` | **`1..8`** (3 bits) |
| `81` | `6..7` (`>> 6 & 0x03`) | Favoured Side | `favouredSide` | **`0 = 'S'` (mesmo lado do pé forte), `1 = 'O'` (oposto), `2 = 'B'` (ambos)** |
| `82` | `bit 0` (`0x01`) | Estrela 1-Touch Pass | `passe_de_primeira` | `boolean` |
| `82` | `bit 1` (`0x02`) | Estrela Outside | `chute_de_tres_dedos` | `boolean` |
| `82` | `bit 2` (`0x04`) | Estrela Marking | `marcacao` | `boolean` |
| `82` | `bit 3` (`0x08`) | Estrela Sliding | `carrinho` | `boolean` |
| `82` | `bit 4` (`0x10`) | Estrela Covering | `cobertura` | `boolean` |
| `82` | `bit 5` (`0x20`) | Estrela D-Line Control | `linha_de_impedimento` | `boolean` |
| `82` | `bit 6` (`0x40`) | Estrela Penalty Stopper | `goleiro_pegador_penalti` | `boolean` |
| `82` | `bit 7` (`0x80`) | Estrela 1-on-1 Stopper | `goleiro_1x1` | `boolean` |
| `84` | **`bit 7`** (`0x80`) | Estrela Long Throw | `arremesso_longo` | `boolean` *(bits `0..6` = `CEL2` `0..76` — **NUNCA** usar máscara `0xFF` ao gravar `CEL2`!)* |

**Total oficial:** **26** atributos `1–99` + **4** atributos `1–8` + **1** `injuryTolerance` (`A/B/C`) + **12** posições jogáveis + **23** estrelas especiais.

### 4.6 Metadados Físicos, Idade e Nacionalidade (bytes `86..113`)

| Byte rel. | Bits / Mask | Campo | Escala / Codificação |
|---:|---|---|---|
| `86` | `0..7` | `growthType` | Curva de evolução Master League (preservar na escrita) |
| `87` | `bit 4` (`0x10`) | `abilityEdited` | `1` quando atributos/estrelas forem modificados |
| `88` | `0..5` (`& 0x3F`, `+ 148`) | `heightCm` | `148..211` cm *(bits `6..7` = `skinColor` `0..3`)* |
| `89` | `0..6` (`& 0x7F`) | `weightKg` | `1..127` kg *(bit `7` = `shirtType`: `0 = tucked`, `1 = untucked`)* |
| `112` | `0..7` (`& 0xFF`) | `nationalityCode` | `0..105` (106 nacionalidades em [`opt-chaves-e-tabelas.md`](./opt-chaves-e-tabelas.md); `45 = Brazil`, `105 = Free Nationality`) |
| `113` | **`1..5`** (`>> 1 & 0x1F`, `+ 15`) | `age` | `15..46` anos *(sempre preservar bits `0, 6, 7` ao escrever!)* |

### 4.7 Viabilidade de Treinos e Cálculo Nativo de Overall (OVR)

- **Treinos 100% refletíveis na `.opt`:** qualquer sessão de treino do The Legacy pode evoluir:
  - Os **26 atributos `1–99`** (clamp `[1, Math.min(99, policy.maxAttributeCap)]`);
  - Os **4 atributos `1–8`** (`condition`, `consistency`, `weakFootFrequency`, `weakFootAccuracy`, clamp `[1, 8]` — ex.: `+1` por treino específico);
  - `injuryTolerance` (`C → B → A`), caso habilitado;
  - Qualquer uma das **23 estrelas especiais** (`false → true`);
  - Eventual aprendizagem de nova posição entre as **12 posições** (se desejado no futuro).
- **Overall (OVR) nativo da plataforma:** o PES 6 **não grava OVR na `.opt`**. A plataforma calcula `overall` deterministicamente em função pura no domínio, **ponderada por posição registrada** (`GK`, `SW`, `CB`, `SB`, `DM`, `WB`, `CM`, `SM`, `AM`, `WF`, `SS`, `CF`) a partir dos 26 atributos `1–99` (+ bônus calibrado opcional de consistência/estrelas), recalculando automaticamente após cada importação de `.opt` ou conclusão de treino.

---

## 5. Clubes (`88` bytes × 140), Elencos (`32` vagas), Camisas e Transferências

### 5.1 Clubes (Bloco 6 — `CLUBS_START = 751.472`, `140` clubes, `optClubIndex ∈ [0..139]`)

Endereço base: `clubAddr = 751_472 + optClubIndex * 88`.

| Offset rel. | Tam. | Campo | Detalhes |
|---|---:|---|---|
| `+0..+48` | 49 B | `name` | UTF-8 null-terminated, máx. 48 bytes |
| `+49..+51` | 3 B | `abbreviation` (`TLA`) | 3 chars ASCII maiúsculos (ex.: `ARS`, `RMA`) |
| `+56` | 1 B | `nameEdited` | Setar `1` ao alterar nome ou sigla |
| `+60..+61` e `+64..+65` | 2+2 B | `emblemId` | `uint16` LE duplicado (default `115 + optClubIndex`; custom `292 + idx`) |
| `+68..+69` | 2 B | `emblemEdited` | `1, 1` se customizado; `0, 0` se default |
| `+70` | 1 B | `flagBackground` | Estilo de fundo `0..11` |
| `+72..+74` | 3 B | `primaryColorRgb` | `[R, G, B]` |
| `+76..+78` | 3 B | `secondaryColorRgb` | `[R, G, B]` |
| `+81` | 1 B | `stadiumIndex` | `0..35` (`+83` = `stadiumEdited` flag) |

### 5.2 Tabelas de Elencos e Números de Camisa (Bloco 5)

| Estrutura | Offset base | Escopo | Formato por vaga |
|---|---:|---|---|
| `SQUAD_SLOT23` | `664.372` | Times `0..71` (57 seleções + 7 clássicas + `<Japan 1>` + 7 `<Edited> National`, sendo o `71` de 14 vagas) | `uint16` LE (`optPlayerId`, `0` = vazio) |
| `SQUAD_EDITED32` | `667.666` | Índice `72` (`<Edited>`, 32 vagas) | `uint16` LE |
| **`SQUAD_SLOT32`** | **`667.730`** | **140 Clubes (`teamIdx = 73..212`, `optClubIndex = 0..139`)** + 6 especiais (`213..218`: ML Default, Shop 1..5) | **32 vagas × 2 bytes = 64 bytes/clube** (`uint16` LE; `0` = vazio) |
| `SQUAD_NUM23` | `657.956` | Números de camisa de `0..71` (`659.603` para `72`) | 1 byte/vaga |
| **`SQUAD_NUM32`** | **`659.635`** | **Números de camisa dos 140 Clubes (`optClubIndex = 0..139`)** | **32 bytes/clube**: **`shirtNumber - 1`** (`0..98` → camisas `1..99`); **`0xFF` (`255`) = vaga vazia** |

Relação matemática exata entre endereço do slot e da camisa:
`numAddr = 657_956 + (slotAddr - 664_372) / 2` (para clube `c`: `slotAddr = 667_730 + c * 64 + slot * 2`, `numAddr = 659_635 + c * 32 + slot`).

### 5.3 Indireção `Formations.getSlot()` e Protocolo Seguro de Transferências

> **REGRA DE OURO:** no PES 6, os 32 slots do elenco e da tabela de camisas passam por uma **tabela de permutação de 32 bytes** dentro do bloco de Formações (`677_208 + 364 * formTeam + i`, onde `formTeam = 64 + optClubIndex`). Os índices `0..10` são os 11 titulares e `11..31` são os 21 reservas.

1. **Na leitura (`parse`):** sempre resolver cada vaga lógica `i ∈ [0..31]` via `physIdx = getSlot(formTeam, i)` antes de ler `optPlayerId` e `shirtNumber` — ou normalizar o clone em memória executando `fixForm(club)` (materializando `slots[i] = rawSlots[perm[i]]`, `nums[i] = rawNums[perm[i]]`, remapeando os 6 `jobs` para o novo índice `0..10` e redefinindo `perm[0..31] = 0..31`).
2. **Na escrita de transferências (`export`):**
   - **Nunca** fazer `remove + append(0)` só no array de `SQUAD_SLOT32` sem sincronizar `SQUAD_NUM32`, `Formations.slot[0..31]` e `Formations.job[0..5]`!
   - **Protocolo seguro recomendado para o exporter do The Legacy:** como o banco já é a fonte da verdade do elenco e da escalação de cada clube da federação, na exportação de cada clube participante da liga escrevemos **o elenco completo normalizado (`perm = [0..31]`)**:
     - Vagas `0..10`: os 11 titulares do plano ativo (`slot 0` = GK);
     - Vagas `11..N-1`: reservas em ordem compacta;
     - Vagas `N..31`: `optPlayerId = 0` e `shirtNumberByte = 0xFF`;
     - Remover qualquer `optPlayerId` transferido de qualquer outro clube dentre os 140 clubes que ainda o possua (evitando clones entre clubes; seleções nacionais `0..63` não são alteradas!);
     - Garantir no clube de origem não-participante (se um jogador for retirado dele) substituição segura caso estivesse nos `0..10` + compactação sincronizada de `SQUAD_SLOT32` e `SQUAD_NUM32` com `optClubIndex` correto (sem o bug `team - 75` do Java!).
   - **Limites do PES 6:** mínimo de **16 jogadores** (recomendação `Safe Mode` do jogo para evitar crash em Master League/amistosos com lesões/expulsões; mínimo absoluto de 11 titulares) e máximo rígido de **32 jogadores** por clube.
   - **Camisa:** se não houver camisa válida `1..99` livre no destino, atribuir o menor inteiro livre em `1..99`.

---

## 6. Formações e Táticas (`364` bytes por time)

### 6.1 Endereçamento

- **Início:** `FORMATIONS_START = 677.202` (`0x0A5552`, dentro do Bloco 5).
- **Tamanho por time:** `364` bytes.
- **Quantidade:** `204` times (`0..56` seleções + `57..63` clássicas + **`64..203` os 140 clubes**; `204 × 364 = 74.256` B, terminando em `751.457`, exato fim do Bloco 5).
- Para qualquer clube `optClubIndex ∈ [0..139]`: **`formTeam = 64 + optClubIndex`**, **`base = 677_202 + 364 * formTeam`**.

### 6.2 Layout Completo dos 364 Bytes

| Offset rel. | Tam. | Campo | Detalhes & Faixas |
|---:|---:|---|---|
| `+0..+5` | 6 B | Header reservado | Preservar bytes originais |
| `+6..+37` | 32 B | `slotPermutation[0..31]` | Mapeia ordem da escalação (`0..10` titulares, `11..31` reservas) → índice físico do elenco |
| `+38..+101` | 64 B | Dados internos | Marcações/subs automáticas — preservar bytes originais |
| `+102..+105` | 4 B | `quickStrategies[0..3]` | 4 botões (`0=○`, `1=×`, `2=△`, `3=□`), códigos **`0..11`** (ver tabela em [`opt-chaves-e-tabelas.md`](./opt-chaves-e-tabelas.md)) |
| `+106` | 1 B | `cbOverlapStarterIndex` | Índice do titular (`1..10`) que joga como zagueiro (`pos 1..7`) para `CB Overlap`, ou `0` = nenhum |
| `+107` | 1 B | `strategyAuto` | `0 = Manual`, `1 = Auto` |
| `+108..+110` | 3 B | Reservado | Preservar |
| `+111..+116` | 6 B | `setPieces[0..5]` (`jobs`) | Índice **`0..10`** nos 11 titulares: **`0 = longFreeKick (F-L)`**, **`1 = shortFreeKick (F-S)`**, **`2 = leftCorner (C-L)`**, **`3 = rightCorner (C-R)`**, **`4 = penalty (PK)`**, **`5 = captain (C)`** |
| `+117` | 1 B | Reservado | Preservar |
| `+118..+199` | 82 B | **Plano 0 — `normal`** | Bloco de Plano Tático (`alt = 0`, 82 bytes) |
| `+200..+281` | 82 B | **Plano 1 — `plan_a`** | Strategy Plan A (`alt = 1`, 82 bytes) |
| `+282..+363` | 82 B | **Plano 2 — `plan_b`** | Strategy Plan B (`alt = 2`, 82 bytes) |

### 6.3 Layout Interno de Cada Plano Tático (`82` bytes)

`planBase = base + 118 + alt * 82` (`alt ∈ {0, 1, 2}`):

| Offset no plano | Tam. | Campo | Detalhes & Invariantes |
|---:|---:|---|---|
| `+0..+19` | 20 B | `coords[1..10]` (`X`, `Y`) | 10 jogadores de linha (`slot = 1..10`) intercalados: `X = planBase + 2*(slot - 1)`, `Y = planBase + 2*(slot - 1) + 1`. O **GK (`slot = 0`) não possui X/Y**. |
| `+20..+30` | 11 B | `roles[0..10]` (`pos`) | Role tático de cada um dos 11 titulares (`0..40`; `slot 0` sempre `0 = GK`). |
| `+31..+41` | 11 B | `attackArrows[0..10]` | Bitmask de 8 direções (campo horizontal atacando `→`): `b0=←`, `b1=↖`, `b2=↑`, `b3=↗`, `b4=→`, `b5=↘`, `b6=↓`, `b7=↙`. **Máx. 2 bits ativos**; GK só aceita `b0` e/ou `b4`. |
| `+42..+52` | 11 B | `defenseMentality[0..10]` | Mentalidade defensiva individual: **`0 = High`**, **`1 = Normal`**, **`2 = Low`**. |
| `+53..+75` | 23 B | Interno do plano | Preservar bytes originais |
| `+76..+79` | 4 B | `teamSettings[0..3]` | Ajustes coletivos **por plano**, cada um `0 = A`, `1 = B`, `2 = C`: **`0 = backLine`**, **`1 = pressure`**, **`2 = offsideTrap`**, **`3 = counterAttack`**. |
| `+80..+81` | 2 B | Padding | Preservar |

### 6.4 Invariantes Táticas Rígidas do PES 6 (Validação no Backend antes de Exportar)

1. **Mapeamento de coordenadas Frontend ↔ PES 6:**
   - No PES 6 o campo é **horizontal** (ataque da esquerda `X=2` para a direita `X=47`; `Y=6` flanco esquerdo/topo → `Y=99` flanco direito/base, centro `Y ≈ 52`).
   - No frontend (`squad-engine.ts`) o campo é **vertical** (`x ∈ [0..100]` esquerda→direita, `y ∈ [0..100]` gol adversário `0` → próprio gol `100`).
   - **Conversão canônica:**
     - `pesX = clampSector(round(47 - (webY / 100) * 45))`
     - `pesY = clampFlank(round(6 + (webX / 100) * 93))`
2. **Clamping obrigatório por setor e flanco:**
   - **Defensores (`pos 1..9`):** `X ∈ [2..15]` (default `8`)
   - **Meio-campistas (`pos 10..28`):** `X ∈ [16..34]` (default `25`)
   - **Atacantes (`pos 29..40`):** `X ∈ [35..47]` (default `41`)
   - **Flanco Esquerdo (`LB=8, LWB=15, LM=22, LW=29`):** `Y ≤ 50` (default `28`)
   - **Flanco Direito (`RB=9, RWB=16, RM=23, RW=30`):** `Y ≥ 54` (default `76`)
3. **Unicidade e limites de roles (`pos = 0..40`):**
   - Cada código `1..40` pode aparecer **no máximo 1 vez** nos 11 titulares (por isso existem 5 códigos dedicados para `CB`, `DM`, `CM`, `AM`, `SS`, `CF`).
   - Contagens nos 10 de linha: **`DEF ∈ [2..5]`**, **`MID ∈ [2..6]`**, **`ATT ∈ [1..5]`**.
   - Exclusividade lateral: `LWB (15)` é mutuamente exclusivo com `LB (8)` e `LM (22)`; `RWB (16)` é mutuamente exclusivo com `RB (9)` e `RM (23)`.
4. **Mapeamento dos 3 planos do Frontend (`plan_a / plan_b / plan_c`) ↔ PES 6 (`normal / plan_a / plan_b`):**
   - `plan_a` (frontend: plano principal) ↔ **Plano `0` (`Normal`)** do PES 6;
   - `plan_b` (frontend: plano alternativo 1) ↔ **Plano `1` (`Strategy Plan A`)** do PES 6;
   - `plan_c` (frontend: plano alternativo 2) ↔ **Plano `2` (`Strategy Plan B`)** do PES 6.

---

## 7. Contratos de Domínio & Preparação do Schema Prisma

### 7.1 Campos nativos de OPT no Schema (alinhado ao ADR 0003)

- **`Federation`** *(fonte imutável por toda a vida da federação — uma federação por `.opt`)*:
  - `optSnapshotId`: `String?` (FK para `OptionFileSnapshot`)
  - `baseOptPlatform`: `'pc_raw' | 'ps2_psu' | 'ps2_xps' | 'ps2_max' | null`
  - `baseOptStorageKey`: `string | null` (chave no object storage do arquivo original imutável)
  - `baseOptSha256`: `string | null`
  - `baseOptContainerMeta`: `Json | null` (`gameID`, `headerDataBase64`, `gameName`, `saveName`, `notes`, `fileCount`)
  - `patchUsed`: `string | null`
  - *(Migrado de `Season` para `Federation` em `20261213171000_consolidate_multi_season_foundation`, conforme ADR 0003.)*
- **`Club`** *(permanente na federação; participação/divisão por temporada em `SeasonClub`)*:
  - `optClubIndex`: `Int?` (`0..139`, único por `federationId` quando vinculado a OPT, com `CHECK` no PostgreSQL)
  - `abbreviation`: `String` (3 chars)
- **`Player`** *(permanente na federação)*:
  - `optPlayerId`: `Int?` (`1..4999` ou `32768..32951`, único por `federationId` quando oriundo de OPT)
  - `shirtName`: `String?` (máx. 15 chars ASCII)
  - `nationalityCode`: `Int?` (`0..105`)
  - `age`: `Int` (`15..46`, com `CHECK` no PostgreSQL)
  - `heightCm`: `Int?` (`148..211`)
  - `weightKg`: `Int?` (`1..127`)
  - `preferredFoot`: `'R' | 'L'`
  - `favouredSide`: `'S' | 'O' | 'B'`
  - `injuryTolerance`: `'A' | 'B' | 'C'`
  - `registeredPosition`: enum das 12 posições PES 6 (`GK | SW | CB | SB | DM | WB | CM | SM | AM | WF | SS | CF`)
  - `playablePositions`: array das 12 posições aptas e `basePlayablePositions` (linha de base original do `.opt`, entregue na migração M4 — `TRN-POS-01`)
  - **`attributes99`** (26 inteiros `1..99`) e **`baseAttributes99`** (linha de base original do `.opt`)
  - **`attributes8`** (4 inteiros `1..8`: `condition`, `consistency`, `weakFootFrequency`, `weakFootAccuracy`) e **`baseAttributes8`**
  - **`specialSkills`** (subconjunto das 23 estrelas especiais) e **`baseSpecialSkills`**
  - `growthType`: `Int?` (byte `86` do `.opt`, curva de evolução nativa decodificada via `@repo/contracts`)
  - `retiringAtSeasonEnd`: `Boolean` (ciclo de aposentadoria em 2 etapas — `TRN-AGE-01`, entregue na migração M4)
  - `overall`: `Int` (calculado nativamente pela plataforma ponderado por posição; recalculado em import/treino) e `baseOverall`: `Int`
- **`ClubPlayer`** *(por temporada — copiado na virada T → T+1 preservando histórico)*:
  - `optSlotIndex`: `Int?` (`0..31`, com `CHECK` no PostgreSQL)
  - `shirtNumber`: `Int` (`1..99`, único por `(seasonId, clubId)`, com `CHECK` no PostgreSQL)
  - `closingOverall` / `closingAge`: `Int?` (retrato gravado no encerramento da temporada)
- **`SquadGamePlan`** *(escopado por `(seasonId, clubId)`, 100% fiel ao layout de 364 bytes do PES 6)*:
  - 3 planos por clube (`plan_a` → Normal, `plan_b` → Strategy A, `plan_c` → Strategy B), 11 slots (`role`, `x`, `y`, `attackArrows`, `defenseMentality`), `setPieces` (6 cobradores/capitão), `teamSettings` (`backLine`, `pressure`, `offsideTrap`, `counterAttack` em `A/B/C`), `quickStrategies` (até 4 códigos `0..11` + `cbOverlapStarterIndex`).
- **`OptionFileExport`** *(cache versionado de exportações por temporada — ADR 0006)*:
  - `federationId`, `seasonId`, `versionNumber` (`@@unique([seasonId, versionNumber])`), `label`, `platform` (`pc_raw | ps2_psu | ps2_xps | ps2_max`), `status` (`queued | processing | ready | failed`), `storageKey` (`exports/<federationId>/<seasonId>/v<N>.opt.bin`), `sha256`, `changesSummaryJson`, `requestedByUserId`, `createdAt`, `completedAt`. Download entrega o nome de arquivo esperado pelo PES 6 (ex.: `KONAMI-WIN32PES6OPT` no PC).

### 7.1.1 Estado Atual do Storage e Parser Binário (Atualizado no Bloco `2B`)
- **Parsing fora do event loop (`A03-01`):** `POST /option-file/parse` executa o parser puro em `worker_threads` com semáforo de concorrência (`Pes6OptionFileParserAdapter`) e rate limit dedicado.
- **`cacheHit` resiliente e versionado (`A03-02`):** `ParseAndStoreOptionFileUseCase` valida a presença do binário em disco (auto-reparo transacional + `audit_log`), trata corridas `P2002` idempotentemente e re-parseia snapshots com `projectionVersion` defasada ou sem `formationsJson`/`growthType`.
- **Storage atômico e particionado (`A03-07`):** `OptionFileBinaryStorage` expõe `save`, `exists` e `read`; `LocalOptionFileBinaryStorage` exige caminho absoluto em `OPT_STORAGE_DIR` em produção, ancora defaults relativos à raiz de `apps/api`, realiza escrita atômica (`.tmp.<uuid>` + `rename()` com verificação de `sha256` em `EEXIST`) e suporta `base/<sha256>.opt.bin`, `exports/<federationId>/<seasonId>/v<N>.opt.bin` e chaves legadas `<sha256>.opt.bin` com bloqueio de path traversal.
- **Pendente para a Fase 7 (Onda 10):** tabela `option_file_exports`, Exporter binário puro (`OptMutationPatch`), codec PS2 `.max` (`LZARI` + `CRC32`) e worker BullMQ de exportação.

### 7.2 Contrato das Portas do Módulo `option-file`

```ts
export type OptPlatform = 'pc_raw' | 'ps2_psu' | 'ps2_xps' | 'ps2_max';

export interface OptSnapshot {
  platform: OptPlatform;
  sha256: string;
  containerMeta: OptContainerMeta | null;
  clubs: ParsedOptClub[];
  players: ParsedOptPlayer[];
  squads: ParsedOptSquad[];         // já resolvidos via Formations.getSlot()
  formations: ParsedOptFormation[]; // 3 planos + jobs + estratégias por clube
  warnings: OptParseWarning[];
}

export interface OptMutationPatch {
  playerStatUpdates: Array<{
    optPlayerId: number;
    attributes99?: Partial<Pes6Attributes99>;
    attributes8?: Partial<Pes6Attributes8>;
    injuryTolerance?: 'A' | 'B' | 'C';
    /** Atualiza apenas as flags bit 7 dos bytes 54..65 (sem alterar regPos nem bits 0..6). */
    playablePositions?: Pes6PositionCode[];
    specialSkills?: Partial<Record<Pes6SpecialSkillId, boolean>>;
    age?: number;
  }>;
  clubSquadSyncs: Array<{
    optClubIndex: number;
    /** Lista ordenada: 0..10 titulares (0 = GK), 11..N-1 reservas (máx. 32). */
    slots: Array<{ optPlayerId: number; shirtNumber: number }>;
  }>;
  clubFormationSyncs?: Array<{
    optClubIndex: number;
    formation: OptFormationWriteModel;
  }>;
}
```

---

## 8. Catálogo de Bugs das Referências (NÃO Replicar!)

Estes 8 bugs foram encontrados diretamente nos códigos de referência e nos protótipos iniciais — todos devem ser explicitamente cobertos por testes unitários no nosso parser/exporter TypeScript:

1. **Tamanho incorreto em docs antigas (`1.179.012` vs `1.191.936`):** o tamanho real da payload PES 6 (PC e PS2) é sempre **`1.191.936` bytes** (`0x123000`).
2. **Deslocamento de elencos sem atualizar camisas e formação (protótipos `transferencia.py` / `trasnferir.py`):** remover um jogador fazendo shift no array `SQUAD_SLOT32` sem sincronizar `SQUAD_NUM32`, `Formations.slot` e `Formations.job` embaralha camisas e titulares no jogo.
3. **Bug `Squads.tidy()` no Java (`team - 75` em vez de `team - 73`):** corrompe 2 clubes abaixo ao compactar reservas de clubes (`team >= 73`). Sempre usar `optClubIndex = team - 73` (ou indexar diretamente por `optClubIndex ∈ [0..139]`).
4. **Bug `CEL2` zerando `Long Throw` no Java (`PlayerDialog.updateStats`):** `CEL2` ocupa apenas bits `0..6` do byte `84`; o bit `7` é a estrela `Long Throw`. Sempre aplicar máscara `0x7F` ao gravar `CEL2` e `0x80` ao gravar `Long Throw`.
5. **Bug `age` no Python (`COFPES` `player_attribute_age.py`):** sobrescreve o byte `113` inteiro ao gravar idade. Sempre mascarar apenas bits `1..5` (`mask = 0x1F, shift = 1` no byte `113`), preservando bits `0, 6, 7`.
6. **Bug índice `1` pulado em `regPos` (protótipo `mapear_elencos.py:292`):** `regPos = 1` é reservado (`"?"`); `SW = 2`, `CB = 3`, ..., `CF = 12`.
7. **Bug leitura de nome UTF-16LE no Python (`COFPES` `player.py`):** ler `bytes[::2]` como `latin-1` corrompe caracteres com byte alto diferente de `0x00`. Sempre decodificar com `TextDecoder('utf-16le')` (ou `buffer.toString('utf16le')`) até `\u0000`.
8. **Bug `FormPanel` no Java (`team > 66 ? team + 8`):** resquício do PES 5; no PES 6 existem 64 seleções (`0..63`) e os 140 clubes começam em `team = 73` (`formTeam = 64 + optClubIndex`, diferença = `+9`).
9. **Ausência de validação de checksum na leitura (ambos os projetos):** o parser do The Legacy deve validar os 10 checksums de bloco (e o CRC32 em `.max`) antes de interpretar o arquivo.

---

## 9. Requisitos de Testes do Futuro Módulo `option-file` (Fase 7)

- **Golden files sintéticos** (pequenos, versionados em `fixtures/opt/` — nunca `.opt` reais de usuários):
  - Round-trip sem mutação: `export(parse(buf))` produz exatamente os mesmos bytes de payload e checksums válidos (tanto para `pc_raw` quanto para `ps2_psu`, `ps2_xps` e `ps2_max`).
  - Mutação isolada: alterar 1 atributo (`1–99`), 1 atributo (`1–8`), 1 posição jogável (bit `7` de `54..65` preservando bits `0..6` e `regPos`), 1 estrela (inclusive **`Long Throw`**!), `age`, 1 transferência com camisa e 1 formação, verificando que **zero bits vizinhos** (como `CEL2`, `skinColor`, bits `0/6/7` do byte `113` ou outros clubes) foram corrompidos.
  - Casos de erro tipados (`OptParseError { code, offset, field }`): arquivo truncado, tamanho errado, magic inválido, checksum de bloco corrompido, CRC32 `.max` inválido, clube com > 32 jogadores, formação violando limites (`DEF/MID/ATT` ou coordenadas fora do setor).
