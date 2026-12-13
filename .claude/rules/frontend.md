---
trigger: model_decision
description: "Use ao criar ou revisar UI em apps/web ou packages/ui: estrutura colocalizada por rota (_components/), hooks customizados, composição, estética dark gaming, animações GSAP, acessibilidade e regras de UI para dinheiro/leilão/draft."
paths:
  - "**/*.tsx"
  - "**/*.css"
  - "**/components/**"
  - "**/_components/**"
  - "**/hooks/**"
  - "packages/ui/src/**"
  - "packages/tailwind-config/**"
---

# Frontend — React, Tailwind e GSAP (tema escuro "gaming")

## Estrutura

- Organização por rota (Next.js App Router): componentes, hooks (`use-*.ts`), stores e utilitários exclusivos de uma rota ficam em `_components/` colocalizado na própria rota (ex.: `app/app/federations/[federationId]/market/_components/`).
- Código compartilhado pelas etapas de um mesmo fluxo (ex.: wizard em `app/app/federations/new/*`) fica de preferência no `_components/` do segmento pai comum, em vez de uma etapa importar o `_components/` da etapa vizinha. Os imports cruzados que já existem no wizard são dívida conhecida: não refatore sem pedido.
- Reuso entre áreas não relacionadas sobe de nível: componentes em `apps/web/components/`, hooks em `apps/web/hooks/`, clientes HTTP em `apps/web/lib/<area>.api.ts`, stores Zustand globais em `apps/web/store/`, tipos em `apps/web/types/`.
- Primitivos reutilizáveis e agnósticos de domínio (botão, card, modal) ficam em `packages/ui/src/components/ui/`, importados via `@repo/ui/components/ui/<component>`, sem conhecer regra de negócio.

## Hooks e composição

- Lógica de dados, tempo real e UI vai para **hooks customizados** (`useAuction(auctionId)`, `useDraftValidation()`). Componente renderiza; não busca nem decide.
- Prefira **composição** (`children`, slots, compound components) a props booleanas em cascata e prop drilling.
- Estado de servidor no cliente com **TanStack Query (`@tanstack/react-query`)** (mantendo busca inicial de página em Server Components; use no cliente para cache, filtros/paginação dinâmicos, mutações e invalidação). Assinaturas de WebSocket vivem num hook dedicado, com cleanup no unmount.

## Tailwind e estética

- Tokens de design (cores, raios, sombras, espaçamentos) no **Tailwind CSS v4** via `@theme inline` em `packages/tailwind-config/shared-styles.css`. Sem hex solto nos componentes.
- Dark gaming: superfícies escuras em camadas, acentos vibrantes e brilho/borda sutis, **contraste mínimo AA** em texto e controles.
- Combine classes com `cn()` (`clsx` + `tailwind-merge`). Padrão repetido vira componente.

## GSAP

- Use `useGSAP` de `@gsap/react` (ou `gsap.context()` com `revert()` no cleanup). Nunca crie timeline sem cleanup.
- Anime apenas `transform` e `opacity`; não anime propriedades de layout.
- Respeite `prefers-reduced-motion` com `gsap.matchMedia()`: sem movimento, apenas o estado final.
- Animações reutilizáveis viram hooks (`useRevealOnMount`). Registre plugins uma vez, na raiz.

## Dinheiro, leilão e draft

- **Nunca UI otimista** para saldo, lance ou escolha de draft: mostre "pendente" até o servidor confirmar.
- Exiba estados de conexão (conectando, reconectando, desconectado) e de erro com mensagem por `messageKey`.
- O relógio exibido vem do servidor (`endsAt` + offset); nunca `Date.now()` do cliente como verdade.

## Acessibilidade e desempenho

- Foco visível, navegação por teclado, `aria-live="polite"` para eventos do leilão (sem inundar leitores de tela).
- Virtualize listas grandes (elencos, catálogo de jogadores). `memo` só com medição.
- Timers de countdown não devem re-renderizar a árvore inteira a cada tick.
- Textos de UI em pt-BR via chaves de i18n. [CONFIRMAR]
