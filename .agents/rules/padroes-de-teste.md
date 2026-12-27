---
trigger: model_decision
description: "Use sempre ao escrever ou revisar testes automatizados (*.spec.ts, *.spec.tsx, *.test.ts, *.test.tsx, apps/api/test): estrutura AAA, IDs de regra no título, builders/fakes, testes tabulares, propriedades e integração com PostgreSQL real."
---

# Padrões de Escrita de Testes (complemento)

A obrigatoriedade e a matriz de cobertura estão em `docs/ai/politica-de-testes.md`. Aqui está **como** escrever.

## Nome

- Teste de regra de negócio começa com o ID do catálogo: `it('DRF-QUO-01: rejeita pick que excede a cota de goleiros', ...)` (ver `rastreabilidade-de-regras.md`).
- O restante do título descreve **comportamento e condição** em pt-BR, não implementação ("chama o repositório").

## Estrutura

- **Arrange / Act / Assert** visíveis, separados por linha em branco; um único **Act** por teste.
- Asserção sobre o contrato: valor retornado, erro (classe + `code` + `kind`), estado persistido, argumentos críticos passados às portas. Nada de snapshots grandes.
- Erros: `await expect(promise).rejects.toMatchObject({ code: 'X', kind: 'Y' })` e também a classe com `toBeInstanceOf`.

## Dados de teste

- **Builders/fábricas** por agregado (`makeFederation(overrides)`, `makeClubPlayer(overrides)`) com valores válidos por padrão; o teste só sobrescreve o que importa para o cenário. Ficam em um local compartilhado por módulo [CONFIRMAR: `test/factories/` ou `__tests__/builders/`].
- Fakes das portas são classes que implementam a `abstract class` (in-memory), preferidas a mocks encadeados quando o comportamento importa.
- Dados fictícios e sintéticos; nunca dados reais de usuários nem OPTs reais.
- `Clock` e `Random` falsos com valores fixos e explícitos no teste.

## Tabulares e propriedades

- `it.each` para fronteiras (`min - 1`, `min`, `max`, `max + 1`) e matrizes (papel × ação, status × transição, `ErrorKind` → HTTP). A mesma tabela de fronteira serve DTO, schema Zod e entidade.
- Invariantes matemáticas (saldo == soma dos lançamentos, round-trip do OPT, viabilidade do draft) merecem testes de propriedade com geradores e seed fixa [CONFIRMAR dependência: `fast-check`].

## Níveis

- Domínio e motores puros: unitário, sem Nest, sem banco.
- Casos de uso: unitário com fakes.
- Repositórios, constraints, triggers e locks: **integração com PostgreSQL real** e migrações aplicadas do zero; constraint nunca é "testada" com mock.
- Fluxos críticos ponta a ponta (login, deploy de federação, lance, pick, import/export OPT): E2E.

## Higiene

- Testes isolados: nenhum estado compartilhado entre `it`; `beforeEach` recria fakes.
- Determinísticos: proibido depender de horário, fuso da máquina, ordem de execução, rede ou `.env` local. Em `apps/api`, `jest.unit.setup.js` ativa `THE_LEGACY_DISABLE_ENV_FILE=1` e limpa variáveis de aplicação do `process.env` para manter paridade estrita com o CI; jamais importe `AppModule` em runners testáveis ou estaticamente no topo de `*.spec.ts` (mantenha `AppModule` apenas no entrypoint `main.ts`/`*.cli.ts`, ou use `jest.requireActual` após popular `process.env`).
- Teste que falha intermitentemente é bug: corrija a causa, não repita a execução.
- Bug corrigido = teste de regressão que falha sem a correção (`'<ID> [regressão #N]: ...'`).
