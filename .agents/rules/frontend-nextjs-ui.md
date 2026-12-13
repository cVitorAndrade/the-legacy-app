---
trigger: model_decision
description: "Use sempre ao criar ou modificar páginas, componentes, estilos ou formulários em apps/web, packages/ui ou packages/tailwind-config: Next.js 16 App Router, Server vs Client Components, Design System Tailwind v4 e @repo/ui."
---

# Regras de Frontend & UI (`apps/web` e `packages/ui`)

Ao criar ou modificar arquivos em `apps/web` ou `packages/ui`:

## 1. Server vs Client Components e Exports
- **Server Components por padrão:** Não adicione `"use client";` em `page.tsx` ou `layout.tsx`. Isole a interatividade em componentes filhos dentro da pasta `_components/` da rota.
- **Data Fetching:** Busque dados no Server Component (`page.tsx`) e passe via props para os componentes filhos. Nunca faça data fetching inicial dentro de Client Components.
- **Named Exports Obrigatórios:** Todos os componentes em `_components/`, `components/` e `packages/ui/src/` devem usar named exports (`export function MyComponent()`). `export default` só é permitido em `page.tsx`, `layout.tsx` e `next.config.ts`.

## 2. Imports do `@repo/ui`
- Importe sempre via subpath export do pacote:
  - `@repo/ui/components/ui/<component>`
  - `@repo/ui/lib/utils`
- Nunca importe de caminhos relativos para `packages/ui/dist/...` ou `packages/ui/src/...`.
- Se criar ou alterar um componente em `packages/ui/src/`, lembre-se de que `packages/ui` compila para `dist/` (`pnpm --filter @repo/ui build:components` e `build:styles`).

## 3. Design System & Tailwind CSS v4
- Utilize a sintaxe do **Tailwind CSS v4** (ex.: `bg-linear-to-r`, `bg-linear-to-br`, `size-*`, `shrink-0`, variáveis de tema).
- Use os tokens semânticos de `@repo/tailwind-config`:
  - Fundos e bordas: `bg-background`, `bg-card`, `bg-bento-card`, `bg-popover`, `bg-muted`, `border-border`, `border-input`.
  - Ações e destaques: `primary` (`#9cff93`), `secondary` (`#00e3fd`), `tertiary` / `destructive` (`#ff6e81`), `quaternary` (`#ffe333`).
  - Posições de atletas: `pos-goalkeeper`, `pos-defender`, `pos-midfielder`, `pos-forward` (ou use `getPlayerPositionStyle` de `apps/web/lib/utils.ts`).
  - Ratings / Overall: `rating-common`, `rating-good`, `rating-great`, `rating-elite` (use `getRatingTextColor`, `getProgressColorClass`, `getRatingStyle` de `apps/web/lib/utils.ts`).
  - Tipografia: `font-heading` (`Space Grotesk`) para títulos, números de destaque e badges; `font-sans` (`Manrope`) para textos; `tabular-nums` para valores monetários, overalls e contadores de tempo.

## 4. Formulários e Cliente HTTP
- Construa formulários com `react-hook-form`, `Controller`, `zodResolver` e schemas `zod` com mensagens em Português (pt-BR).
- Para valores financeiros (lances, salários, orçamento), utilize o componente `<MonetaryInput />` de `@repo/ui/components/ui/monetary-input`.
- Para chamadas autenticadas à API a partir de ações do usuário no cliente, utilize a instância `api` de `apps/web/lib/api.ts`.
