---
trigger: always_on
description: "Fluxo de entrega para agentes e pessoas: escopo pequeno, documentação viva, ADR, dependências, PR com IDs de regra e evidência real de verificação."
---

# Fluxo de Entrega

## Escopo

- Uma intenção por tarefa/PR. Refatoração não pedida vira sugestão no relatório, não código.
- Branch no padrão já usado no repositório: `feat/…`, `fix/…`, `docs/…`, `test/…`, `chore/…`.
- Antes de editar uma área, leia a regra dela; em `finance`, `auction`, `draft` e `opt`, plano aprovado primeiro.

## Documentação viva (mesmo PR do código)

- Mudou regra de negócio → `docs/ai/catalogo-de-regras.md` + `docs/ai/produto-e-dominio.md`.
- Mudou fronteira, consistência, concorrência ou formato de dados → ADR em `docs/adr/NNNN-titulo.md`.
- Mudou convenção ou estrutura que uma regra de agente descreve → atualize a regra (`.agents/rules/`, `.claude/rules/`). Regra desatualizada é bug.
- Resolveu um `[CONFIRMAR]` com o desenvolvedor → substitua pelo fato e remova a marcação.

## Dependências

- Prefira o que já está no monorepo. Nova dependência exige: motivo, alternativa considerada, manutenção ativa, licença compatível e `pnpm audit` limpo. Instale no pacote que a usa, nunca na raiz por conveniência.

## Descrição do PR

1. O quê e por quê (link da issue).
2. IDs de regra criados/alterados/afetados.
3. Testes adicionados e resultado de `pnpm test`, `pnpm lint`, `pnpm check-types`.
4. Migração: sim/não; se destrutiva, plano de rollback.
5. Contrato de API: mudança aditiva ou breaking.
6. UI: capturas dos estados (carregando, vazio, erro, sucesso).

## Honestidade da entrega (agentes)

- Só declare "testes passando" depois de executá-los nesta sessão; informe comando e resultado. Se não pôde rodar, diga isso explicitamente.
- Nunca faça um check passar por atalho: sem `.skip`, sem afrouxar asserção, sem `eslint-disable`/`@ts-expect-error` sem motivo, sem reduzir limiar de cobertura.
- Relate suposições feitas e pontos que dependem de confirmação.
