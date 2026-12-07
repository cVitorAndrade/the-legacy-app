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

## 3. Implementar, nesta ordem (testes obrigatórios em cada camada — `docs/ai/politica-de-testes.md`)

1. **Domínio**: entidades, value objects, eventos e erros tipados — com testes unitários (`*.entity.spec.ts`) cobrindo invariantes e casos de borda primeiro.
2. **Aplicação**: caso de uso e portas; transação e idempotência definidas aqui — acompanhado de `*.use-case.spec.ts` (caminho feliz, todos os erros tipados, atomicidade e casos de borda).
3. **Infraestrutura**: mapper, repositório, módulo DI e **nova** migração (nunca edite uma já aplicada) — acompanhados de `*.mapper.spec.ts`, `*.repository.spec.ts` e `*.module.spec.ts`.
4. **Interfaces**: controller ou gateway fino, DTOs de validação e tradução de erros — acompanhados de `*.dto.spec.ts` e `*.controller.spec.ts`.
5. **UI**: pasta da feature, hook de dados, componentes e estados de carregando, erro e pendente.

## 4. Verificar

- Rode `pnpm test`, `pnpm --filter api test:cov`, `pnpm lint`, `pnpm check-types` e `pnpm build` (comandos em `AGENTS.md`). Nenhum código sem testes pode ser considerado concluído.
- Delegue o diff ao `revisor-de-dominio` e, se houve UI, ao `revisor-de-ui`; se faltar cobertura ou cenários de borda, acione `escritor-de-testes`.

## 5. Documentar

- Atualize `docs/ai/produto-e-dominio.md` se uma regra mudou.
- Crie um ADR em `docs/adr/` se houve decisão de arquitetura.
