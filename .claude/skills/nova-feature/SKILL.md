---
name: nova-feature
description: Implementa uma feature nova de ponta a ponta (domínio, aplicação, infraestrutura, API e UI) seguindo a arquitetura da THE LEGACY. Use quando o desenvolvedor pedir uma funcionalidade ou caso de uso novo.
argument-hint: "[descrição da feature]"
disable-model-invocation: true
---

Implemente a feature: $ARGUMENTS

## 1. Entender

- Leia a seção do contexto afetado em `docs/ai/produto-e-dominio.md` e a regra da área em `.claude/rules/`.
- Identifique os contextos tocados, os invariantes envolvidos e os eventos que nascem ou são consumidos.
- Se faltar regra de negócio ou houver item em "Decisões em aberto" no caminho, **pare e pergunte**. Não invente.

## 2. Planejar

Apresente um plano curto: arquivos por camada, contratos (DTOs, eventos), migração, testes. Em `finance`, `auction`, `draft` ou `opt`, espere aprovação antes de editar.

## 3. Implementar, nesta ordem

1. **Domínio**: entidades, value objects, eventos e erros tipados — com testes unitários primeiro.
2. **Aplicação**: caso de uso e portas; transação e idempotência definidas aqui.
3. **Infraestrutura**: repositório e **nova** migração (nunca edite uma já aplicada).
4. **Interfaces**: controller ou gateway fino, validação de entrada e tradução de erros.
5. **UI**: pasta da feature, hook de dados, componentes e estados de carregando, erro e pendente.

## 4. Verificar

- Rode lint, tipos e testes (comandos em `AGENTS.md`).
- Delegue o diff ao `revisor-de-dominio` e, se houve UI, ao `revisor-de-ui`.

## 5. Documentar

- Atualize `docs/ai/produto-e-dominio.md` se uma regra mudou.
- Crie um ADR em `docs/adr/` se houve decisão de arquitetura.
