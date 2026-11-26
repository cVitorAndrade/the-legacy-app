---
paths:
  # ajuste os globs à estrutura real do repositório
  - "**/*.tsx"
  - "**/*.css"
  - "**/components/**"
  - "**/hooks/**"
  - "**/tailwind.config.*"
---

# Frontend — React, Tailwind e GSAP (tema escuro "gaming")

## Estrutura

- Organização por feature: `features/<feature>/{components,hooks,api,types,index.ts}`. Outras features importam **só** pelo `index.ts`.
- Primitivos reutilizáveis (botão, card, modal) ficam em `components/ui`, sem conhecer regra de negócio.

## Hooks e composição

- Lógica de dados, tempo real e UI vai para **hooks customizados** (`useAuction(auctionId)`, `useDraftValidation()`). Componente renderiza; não busca nem decide.
- Prefira **composição** (`children`, slots, compound components) a props booleanas em cascata e prop drilling.
- Estado de servidor com [CONFIRMAR biblioteca]. Assinaturas de WebSocket vivem num hook dedicado, com cleanup no unmount.

## Tailwind e estética

- Tokens de design (cores, raios, sombras, espaçamentos) no tema do Tailwind [CONFIRMAR versão: config v3 ou `@theme` v4]. Sem hex solto nos componentes.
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
