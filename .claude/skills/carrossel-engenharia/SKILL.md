---
name: carrossel-engenharia
description: Transforma uma decisão de engenharia da THE LEGACY (por exemplo o motor de validação do draft, o ledger imutável ou o parser OPT) em roteiro de carrossel para redes sociais, em pt-BR. Use quando o desenvolvedor pedir conteúdo ou post sobre o projeto.
argument-hint: "[tema ou módulo]"
disable-model-invocation: true
---

Gere um roteiro de carrossel sobre: $ARGUMENTS

1. **Levante os fatos**: leia o código e os ADRs (`docs/adr/`) do tema. Use só o que o repositório comprova; não invente métricas nem resultados.
2. **Monte a narrativa**: problema → alternativas consideradas → decisão → trade-offs → resultado ou aprendizado.
3. **Escreva de 7 a 10 slides**:
   - Slide 1: gancho (pergunta ou afirmação forte, até 12 palavras).
   - Slides do meio: um ponto por slide; título com até 8 palavras; corpo com até 25 palavras; trecho de código opcional (até 8 linhas, simplificado).
   - Último slide: conclusão e chamada para ação.
   - Para cada slide, sugira o visual (diagrama, antes e depois, código) no estilo escuro "gaming" da marca.
4. **Entregue também**: legenda (até 600 caracteres) e de 5 a 8 hashtags.
5. **Segurança**: nada de segredos, dados reais de ligas ou usuários, nem trechos que exponham uma vulnerabilidade.
6. Salve em `content/carrosseis/<slug>.md` e mostre um resumo de 3 linhas.
