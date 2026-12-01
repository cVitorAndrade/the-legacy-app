@AGENTS.md

## Claude Code

- Em `finance/`, `auction/`, `draft/` e `opt/`, comece em plan mode e só edite depois de o plano ser aprovado.
- As regras de `.claude/rules/` carregam sozinhas quando você lê ou edita arquivos da área correspondente. Se uma não carregar, o glob `paths` dela precisa ser ajustado à estrutura real do repositório.
- Antes de concluir uma mudança de domínio, delegue ao subagente `revisor-de-dominio`; para UI, ao `revisor-de-ui`; para testes, ao `escritor-de-testes`.
- Fluxos prontos: `/nova-feature`, `/nova-regra-draft`, `/carrossel-engenharia`.
- Preferências pessoais ficam em `CLAUDE.local.md` (no `.gitignore`), não aqui.
