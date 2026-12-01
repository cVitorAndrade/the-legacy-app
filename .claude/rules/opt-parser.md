---
paths:
  # ajuste os globs à estrutura real do repositório
  - "**/opt/**"
  - "**/opt-parser/**"
  - "**/option-file/**"
---

# Parser de arquivos OPT (binário do PES 6)

## Isolamento

- O parser é um **adaptador** (camada anticorrupção): bytes → DTO tipado (`OptSnapshot`). **Zero** regra de negócio dentro dele.
- O mapeamento `OptSnapshot` → domínio (`squad`, `skills`) fica em outra camada e produz um relatório de divergências.
- Funções puras sobre `Uint8Array`/`Buffer`: sem I/O, sem estado global, sem dependência de framework.

## Layout do formato

- Offsets, tamanhos, endianness e encodings vivem em **tabelas de dados** com constantes nomeadas. Nada de número mágico solto no código de leitura.
- Documente o mapa de offsets em `docs/ai/opt-formato.md` (crie se não existir). Esse arquivo é a fonte da verdade do formato; não presuma layout que ele não descreva.
- Leia com `DataView` ou um helper com **bounds-check** e endianness explícita.

## Robustez

- Valide tamanho, assinatura e checksum **antes** de interpretar o conteúdo. [CONFIRMAR se o formato tem checksum]
- Erros tipados: `OptParseError { code, offset, field }`. Falhe alto e com contexto; nunca devolva dado parcial silenciosamente.
- Nunca mute o buffer de entrada. Se houver escrita (export), trabalhe numa cópia.
- Strings: respeite encoding e padding do formato; teste com acentos e caracteres especiais.

## Segurança do upload

- Trate o arquivo como **não confiável**: limite de tamanho, validação antes de processar, sem path traversal e sem `eval`.
- Parsing pesado fora do event loop principal (worker thread ou job). [CONFIRMAR necessidade]

## Testes

- **Golden files** com fixtures sintéticas pequenas em `fixtures/opt/`. Não versione OPTs reais de usuários.
- **Round-trip**: `serialize(parse(x))` é byte a byte igual ao original para os campos não editados. [CONFIRMAR se há export]
- Casos de borda: arquivo truncado, corrompido, assinatura errada, campo de texto com acento.
