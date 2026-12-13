---
trigger: model_decision
description: "Use ao criar ou alterar telas, rotas, formulários, mutações, estados assíncronos (loading/vazio/erro/sucesso), tratamento de erros por code, estado na URL, Zustand ou acessibilidade em apps/web."
---

# Estados de Interface e Mutações (`apps/web`)

Complementa `frontend-nextjs-ui.md` e `.claude/rules/frontend.md`.

## Todo dado assíncrono tem quatro estados

- **Carregando** (skeleton com as dimensões finais, sem layout shift), **vazio** (mensagem pt-BR + próxima ação), **erro** (mensagem por `code` + tentar novamente) e **sucesso**. Nenhuma tela entregue sem os quatro.
- Rotas têm `loading.tsx`, `error.tsx` e `not-found.tsx` quando buscam dados. `404` da API (inclusive outro tenant) vira `notFound()`.

## Formulários e mutações

- O mesmo schema/limite da API (ver `fonte-unica-de-regras.md`); nunca uma regra mais frouxa nem mais rígida que o servidor.
- Erro de servidor mapeado por `code`: erros de campo via `setError(campo, ...)`; erros gerais em alerta acessível (`role="alert"`). Nunca exiba `message` cru de erro inesperado.
- Botão de envio desabilitado e com indicação de pendente enquanto a mutação roda; duplo clique não envia duas vezes (e comandos sensíveis carregam `idempotencyKey`).
- Dinheiro, lance, pick de draft e vínculo de clube: **sem UI otimista**; demais mutações podem ser otimistas só com rollback testado.
- Após mutação, revalide a fonte (`router.refresh()`/`revalidatePath`) em vez de editar à mão cópias locais divergentes.
- Ação destrutiva ou irreversível (revogar convite, estornar, encerrar temporada) pede confirmação explícita com o efeito descrito.

## Estado

- Filtro, ordenação, página e aba selecionada vivem na **URL** (`searchParams`): compartilháveis e sobrevivem a reload.
- Zustand só para estado de cliente realmente global (sessão, federação ativa, sala de tempo real). Não duplique no store dados que vêm do servidor por props.
- Dado derivado é calculado, não armazenado em `useState` sincronizado por `useEffect`.

## Autorização na UI

- Ocultar/desabilitar ações por papel é cosmético; o servidor decide. A UI ainda trata `403`/`404` de forma amigável.

## Acessibilidade mínima por componente

- Todo controle tem nome acessível (label, `aria-label`); ícone sozinho não basta.
- Erros de campo ligados por `aria-describedby`; foco vai para o primeiro campo inválido no submit.
- Status não depende só de cor (posição, rating, saldo negativo têm texto ou ícone).

## Testes [CONFIRMAR ferramenta: Vitest + Testing Library; Playwright para E2E]

- Hooks e engines puros com testes unitários; componentes de fluxo crítico testados por papel/rótulo acessível (`getByRole`), não por classe CSS.
- Cubra os quatro estados e o mapeamento de pelo menos um `code` de erro por formulário.
