---
trigger: model_decision
description: "Use sempre ao implementar, alterar, documentar ou testar regras de negócio em apps/, packages/ ou docs/ai/ para aplicar IDs estáveis do catálogo (ex.: AUC-BID-02) em testes, comentários de domínio, migrações SQL e PRs."
---

# Rastreabilidade de Regras de Negócio (IDs)

Toda regra de negócio tem um **ID estável** no catálogo `docs/ai/catalogo-de-regras.md`. O ID liga documento → implementação → constraint → teste → PR: `grep -rn "FIN-LED-04"` deve encontrar todos esses pontos.

## Formato

`<CTX>-<TEMA>-<NN>`: `CTX` é o prefixo do contexto (tabela no catálogo), `TEMA` tem 2–4 letras maiúsculas e `NN` é sequencial com 2 dígitos. Ex.: `FIN-LED-01`, `AUC-BID-02`, `DRF-VIA-01`.

- IDs **nunca** são reaproveitados nem renumerados.
- Regra removida: permanece no catálogo com status `obsoleta` e motivo.
- Regra alterada de forma substancial: ganha novo ID; a antiga fica `substituída por <ID>`.
- Só regra de negócio ou invariante ganha ID. Detalhe técnico (nome de coluna, padrão de pasta) não.

## Nos testes

```ts
describe("PlaceBidUseCase", () => {
  it("AUC-BID-02: rejeita lance abaixo do lance atual + incremento mínimo", async () => {
    /* ... */
  });
  it("AUC-BID-02: aceita lance exatamente igual ao lance atual + incremento mínimo", async () => {
    /* ... */
  });
  it.each(quotaCases)("DRF-QUO-01: $description", ({ input, expected }) => {
    /* ... */
  });
});
```

- O ID abre o título, seguido de `: ` e do comportamento esperado em pt-BR.
- Uma regra → vários testes (caminho feliz, erro, bordas). Um teste → uma regra principal; se exercitar duas: `'AUC-BID-03 / FIN-ESC-01: ...'`.
- Regressão de bug: `'FIN-LED-04 [regressão #123]: ...'`, com o número da issue/PR.
- Testes puramente técnicos (round-trip de mapper, grafo de DI, flags de cookie) não precisam de ID.

## No código e no banco

- No ponto em que o domínio aplica a regra: comentário curto `// Regra: AUC-BID-02` acima do guard/validação. Não copie o texto da regra; a fonte é o catálogo.
- Na migração SQL de constraint ou trigger: `-- Regra: FIN-LED-01`.
- Nas regras do motor de draft, o `code` da `RuleViolation` deve ser mapeável ao ID do catálogo.

## No fluxo de trabalho

- Antes de implementar, localize o ID. Se a regra não está no catálogo nem em `docs/ai/produto-e-dominio.md`, **não invente**: pergunte ao desenvolvedor, registre em "Decisões em aberto" e só depois da resposta adicione ao catálogo.
- O PR lista os IDs criados, alterados ou afetados.
- Alterou uma regra → atualize o catálogo e `docs/ai/produto-e-dominio.md` no mesmo PR.
