# Frontend (`apps/web`) — Arquitetura & Diretrizes Next.js 16

Aplicação web construída com **Next.js 16 (App Router)**, **React 19**, **Tailwind CSS v4**, **Zustand**, **React Hook Form + Zod** e **@repo/ui**.

## Estrutura de Pastas

```text
apps/web/
├── app/
│   ├── layout.tsx                   # RootLayout (Space Grotesk + Manrope, dark mode, AuthProvider)
│   ├── globals.css                  # Importa tailwindcss, @repo/tailwind-config e @source de @repo/ui
│   ├── page.tsx                     # Landing / visualização
│   ├── (auth)/                      # Grupo de rotas públicas (guest-only)
│   │   ├── login/
│   │   │   ├── page.tsx
│   │   │   └── _components/login-form.tsx
│   │   └── signup/
│   │       ├── page.tsx
│   │       └── _components/create-user-form.tsx
│   └── app/                         # Área autenticada (/app/* protegida via proxy.ts)
│       ├── layout.tsx               # AppLayout com SidebarProvider, AppSidebar e Header
│       ├── page.tsx                 # Visão Geral
│       └── federations/
│           ├── page.tsx
│           ├── _components/
│           └── [federationId]/
│               └── market/
│                   ├── page.tsx
│                   └── _components/
├── components/                      # Componentes globais de layout (app-sidebar, nav-*, team-switcher, user-notifications)
├── hooks/                           # Hooks customizados (ex.: use-auth-actions.ts)
├── lib/                             # Clientes HTTP e utilitários (api.ts, auth.api.ts, menu-list.ts, utils.ts)
├── providers/                       # Context/Store Providers client-side (auth-provider.tsx)
├── store/                           # Stores Zustand (auth.store.ts)
├── types/                           # Tipagens de domínio do frontend (players.ts)
└── proxy.ts                         # Middleware/Proxy Next.js 16 de proteção de rotas (/app vs /login, /signup)
```

## Regras Arquiteturais Inegociáveis

1. **Server Components por Padrão:**
   - Todo componente em `app/` é Server Component a menos que precise de interatividade, hooks (`useState`, `useEffect`, `useForm`, `useRouter`, `useAuthStore`) ou callbacks de eventos (`onClick`, `onSubmit`).
   - Adicione `"use client";` apenas nos componentes folhas interativos (geralmente em `_components/`).
2. **Data Fetching:**
   - Busque dados no Server Component (`page.tsx`) e passe para os componentes filhos via props.
   - Nunca faça fetch de listagens/dados iniciais dentro de um Client Component com `useEffect`.
   - Client Components usam `api` (`lib/api.ts`) ou `authApi` (`lib/auth.api.ts`) apenas para **mutações/ações disparadas pelo usuário** (login, signup, dar lance, enviar proposta, filtros interativos).
3. **Named Exports:**
   - Use **apenas named exports** (`export function ComponentName()`) em todos os componentes (`_components/*`, `components/*`, `hooks/*`, `lib/*`, `store/*`).
   - `export default` só é permitido em arquivos especiais do Next.js: `page.tsx`, `layout.tsx`, `loading.tsx`, `error.tsx`, `not-found.tsx` e `next.config.ts`.
4. **Organização de Componentes de Rota (`_components`):**
   - Componentes exclusivos de uma rota ficam colocalizados em uma subpasta `_components/` dentro daquela rota (ex.: `app/app/federations/[federationId]/market/_components/player-auction-card.tsx`).
   - Componentes reutilizados em múltiplas rotas do app ficam em `apps/web/components/`.
   - Componentes primitivos de UI agnósticos de domínio ficam em `packages/ui/src/components/ui/`.
5. **Consumo de `@repo/ui`:**
   - Sempre importe componentes usando o pacote exportado:
     ```tsx
     import { Button } from "@repo/ui/components/ui/button";
     import { cn } from "@repo/ui/lib/utils";
     ```
   - **Proibido** importar via caminho relativo atravessando pacotes (ex.: `../../../../packages/ui/dist/...`).
6. **Autenticação & Sessão:**
   - O cookie `refresh_token` (`httpOnly`) é gerenciado pela API e verificado no servidor pelo `proxy.ts` para redirecionar rotas `/app/*` (protegidas) e `/login` ou `/signup` (guest-only).
   - O `accessToken` JWT vive apenas em memória na store Zustand (`useAuthStore` em `store/auth.store.ts`), hidratado em rotas protegidas pelo `AuthProvider` via `refreshAccessTokenSingleFlight()` (`lib/api.ts`).
   - Para requisições autenticadas no cliente, use sempre a instância `api` de `lib/api.ts`, que injeta `Authorization: Bearer <token>` e faz refresh single-flight automático em respostas `401`, disparando o evento `auth:session-expired` quando a sessão expira.
7. **Formulários & Validação:**
   - Use `react-hook-form` + `@hookform/resolvers/zod` + `zod` (v4).
   - Mensagens de validação sempre em Português (pt-BR).
   - Utilize `Controller` do `react-hook-form` ao integrar com componentes controlados de `@repo/ui` (`Input`, `MonetaryInput`, `DynamicSlider`, `Select`, `ToggleGroup`, `MultiSelect`, `Checkbox`).
8. **Estilização & Design System (Dark Tactical Aesthetic):**
   - A interface opera em tema escuro (`dark` fixo no `<html>`), com estética inspirada em painéis táticos de futebol / Master League.
   - Use os tokens semânticos definidos em `@repo/tailwind-config`:
     - Superfícies: `bg-background`, `bg-card`, `bg-bento-card`, `bg-popover`, `bg-muted`, `border-border`, `border-input`.
     - Cores de destaque: `text-primary` / `bg-primary` (verde neon `#9cff93`), `secondary` (ciano `#00e3fd`), `tertiary` / `destructive` (rosa/vermelho `#ff6e81`), `quaternary` (amarelo `#ffe333`).
     - Cores por posição de jogador: `text-pos-goalkeeper` / `border-pos-goalkeeper` (`GOL`), `pos-defender` (`DEF`/`ZAG`/`LAT`), `pos-midfielder` (`MEI`/`VOL`/`MC`), `pos-forward` (`ATA`/`PE`/`PD`/`CA`).
     - Cores de Overall/Rating (via helpers `getRatingTextColor`, `getProgressColorClass`, `getRatingStyle` em `lib/utils.ts`): `rating-common` (<75), `rating-good` (75–79), `rating-great` (80–89), `rating-elite` (90+).
   - Tipografia: `font-heading` (`Space Grotesk`, títulos caixa-alta com `tracking-tighter` ou labels técnicos com `tracking-widest uppercase text-[10px] font-bold`) e `font-sans` (`Manrope`, corpo de texto). Use `tabular-nums` para valores financeiros, cronômetros e estatísticas.
