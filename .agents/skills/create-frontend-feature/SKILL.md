---
name: create-frontend-feature
description: >-
  Use this skill when the user asks to create or update a page, route, form, drawer,
  filter sidebar, or shared UI component in apps/web or packages/ui.
---

# Create Frontend Feature (`apps/web` & `packages/ui`)

Siga este guia para implementar novas rotas, telas e componentes no frontend Next.js 16 mantendo o padrão visual e arquitetural do **The Legacy**.

## 1. Onde Colocar Cada Arquivo

- **Rota Autenticada:** `apps/web/app/app/<route>/page.tsx` (protegida automaticamente por `apps/web/proxy.ts` que exige o cookie `refresh_token`).
- **Rota Pública (Guest-Only):** `apps/web/app/(auth)/<route>/page.tsx`.
- **Componentes Exclusivos da Rota:** `apps/web/app/app/<route>/_components/<component-name>.tsx`.
- **Componentes Globais do App (Layout/Navegação):** `apps/web/components/<component-name>.tsx` e menu lateral em `apps/web/lib/menu-list.ts`.
- **Componentes Primitivos de UI Reutilizáveis:** `packages/ui/src/components/ui/<component-name>.tsx`.

## 2. Regras de Ouro de Componentes

1. **Exports:**
   - Em `page.tsx` e `layout.tsx`: use `export default function <Name>Page()`.
   - Em **qualquer outro arquivo** (`_components/*.tsx`, `components/*.tsx`, `hooks/*.ts`, `packages/ui/src/**/*.tsx`): use **apenas named exports** (`export function <ComponentName>()`).
2. **Server vs Client Components:**
   - `page.tsx` deve ser **Server Component**. Ele realiza o fetch dos dados e passa via props para os componentes em `_components/`.
   - Adicione `"use client";` apenas nos arquivos de `_components/` que utilizam `useState`, `useEffect`, `useForm`, `useRouter`, `useAuthStore` ou handlers de clique/submit.
3. **Imports de UI:**
   - Sempre importe de `@repo/ui/components/ui/<component>` e `@repo/ui/lib/utils`.
   - Nunca use caminhos relativos para dentro de `packages/ui/dist` ou `packages/ui/src`.

## 3. Padrão de Formulários e Filtros

- Use `zod` + `react-hook-form` + `@hookform/resolvers/zod`:
  ```tsx
  "use client";

  import { zodResolver } from "@hookform/resolvers/zod";
  import { Controller, useForm } from "react-hook-form";
  import z from "zod";
  import { Button } from "@repo/ui/components/ui/button";
  import { Input } from "@repo/ui/components/ui/input";
  import { Label } from "@repo/ui/components/ui/label";
  ```
- Para campos monetários (orçamento, lances em euros), use `<MonetaryInput />` de `@repo/ui/components/ui/monetary-input`.
- Para faixas de Overall (60–99), use `<DynamicSlider />` de `@repo/ui/components/ui/dynamic-slider`.
- Para seleção múltipla (ex.: estrelas de habilidade), use `<MultiSelect />` de `@repo/ui/components/ui/multi-select`.

## 4. Padrões Visuais do Design System (The Legacy)

- **Cabeçalhos de Página:**
  - Badge superior opcional com indicador pulsante (`size-2 bg-primary rounded-full animate-pulse shadow-[0_0_10px_#9cff93]`).
  - Título principal com `text-4xl md:text-5xl font-heading uppercase font-black tracking-tighter text-foreground`.
  - Palavra de destaque com `text-accent-foreground drop-shadow-[0_0_8px_rgba(156,255,147,0.6)]`.
- **Labels Técnicos:** `text-[10px] font-bold text-muted-foreground uppercase tracking-widest`.
- **Botão CTA Principal (Verde Neon):**
  - `bg-linear-to-br from-[#9cff93] to-[#00fc40] text-[#006413] font-sans font-black text-xs tracking-widest uppercase rounded-md hover:brightness-105 transition-all shadow-[0_0_15px_rgba(0,252,64,0.2)] cursor-pointer` (ou `<Button>` com variant padrão `bg-primary text-primary-foreground`).
- **Cores de Posição e Overall de Jogadores:**
  - Utilize os helpers em `apps/web/lib/utils.ts` (`getPlayerPositionStyle`, `getRatingTextColor`, `getProgressColorClass`, `getRatingStyle`) e os tokens `pos-goalkeeper`, `pos-defender`, `pos-midfielder`, `pos-forward`.
- **Responsividade com Sidebar:**
  - Ao criar grids dentro de `/app/*`, considere o estado da sidebar usando variantes de grupo como `lg:group-data-[state=expanded]/sidebar-wrapper:grid-cols-*` para evitar quebra de cards quando a sidebar estiver aberta.

## 5. Atualizando `@repo/ui`

Se você adicionar ou modificar um componente dentro de `packages/ui/src/`:
1. Exporte o componente como named export.
2. Execute o build do pacote UI (`pnpm --filter @repo/ui build:components` e `pnpm --filter @repo/ui build:styles`) para atualizar `packages/ui/dist/`.
