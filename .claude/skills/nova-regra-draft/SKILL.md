---
name: nova-regra-draft
description: Adiciona ou altera uma regra de validação do motor de draft (schema de configuração, implementação pura, registro, testes e mensagem na UI). Use quando o desenvolvedor pedir uma regra nova de draft ou mudar uma existente.
argument-hint: "[descrição da regra]"
---

Implemente a regra de draft: $ARGUMENTS

Antes de começar, leia `.claude/rules/draft-engine.md` e `docs/ai/produto-e-dominio.md`. Se a regra depender de uma decisão em aberto, pergunte primeiro.

1. **Contrato**: defina o schema da configuração da regra (tipos + validação) e a violação (`code`, `messageKey`, `params`).
2. **Implementação pura**: `validate(context)` sem I/O e sem `Date.now()`; o contexto já chega carregado.
3. **Registro**: adicione ao registry de regras. A configuração da liga ganha **nova versão**; nunca mute a anterior.
4. **Testes tabulares**: casos válidos, inválidos e de borda (limite exato, elenco vazio, várias violações ao mesmo tempo).
5. **Revalidação no backend**: confirme que o caso de uso do draft executa a regra no servidor, mesmo que a UI já tenha simulado.
6. **UI**: campo de configuração para o organizador e mensagem em pt-BR para a violação (chave de i18n).
7. **Docs**: atualize a lista de regras em `docs/ai/produto-e-dominio.md`; crie ADR se houve decisão de design.
8. Rode lint, tipos e testes e chame o `revisor-de-dominio` no diff.
