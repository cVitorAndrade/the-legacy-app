---
trigger: model_decision
description: "Use ao projetar, implementar ou alterar o motor de draft, regras configuráveis de composição de elenco, viabilidade, simulação dryRun ou auditoria de picks."
paths:
  # ajuste os globs à estrutura real do repositório
  - "**/draft/**"
  - "**/rules-engine/**"
  - "**/regras/**"
---

# Motor de draft — regras configuráveis e validação

## Modelo

- Regra = **configuração (dado, versionada por liga)** + **implementação pura**: `validate(context) → RuleResult`.
- Sem I/O dentro da regra e sem `Date.now()`. O `context` já chega carregado (elenco, orçamento, configuração, relógio injetado).
- A configuração do draft é um **snapshot imutável** a partir do início do draft. Mudar regra = nova versão, nunca editar a anterior.

## Contrato de violação

- `RuleViolation { code, severity, messageKey, params, path? }`. Nunca texto solto: a UI traduz por `messageKey`.
- O motor avalia **todas** as regras e devolve **todas** as violações, não só a primeira. Severidades confirmadas (ADR 0006): **`error`** (bloqueante — obrigatório para qualquer condição que quebre ou possa levar a erro/inviabilidade) e **`warning`** (estritamente informativo quando não compromete a viabilidade).
- Ordem de avaliação determinística. Regras não dependem da ordem; se uma depende de outra, declare a dependência explicitamente.

## Nova regra (checklist)

1. Schema da configuração (tipos + validação).
2. Implementação pura da regra.
3. Registro no registry de regras.
4. Testes tabulares: válido, inválido, limites exatos, múltiplas violações.
5. Chave de mensagem (pt-BR) e campo de configuração na UI.
6. Atualizar `docs/ai/produto-e-dominio.md`; ADR se houve decisão de design.

Para executar o passo a passo, use `/nova-regra-draft`.

## Servidor e cliente

- A UI pode **simular** (`dryRun`) para dar feedback antes de confirmar. O backend **sempre revalida** ao confirmar a escolha; nunca confie na validação do cliente.

## Desempenho e auditoria

- Regras são O(n) sobre o elenco; sem query dentro de regra.
- Registre a decisão (regra, resultado, versão da configuração) para auditar disputas entre técnicos.
