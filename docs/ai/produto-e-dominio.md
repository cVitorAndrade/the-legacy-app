# THE LEGACY — produto e domínio

Leia este arquivo ao tocar em regra de negócio, nomes de domínio ou fluxo de produto. Tudo marcado `[CONFIRMAR]` é hipótese, não fato.

## Atores

| Ator | Papel |
| --- | --- |
| Organizador (cliente B) | Cria e administra ligas; define regras, orçamento e calendário. |
| Técnico (usuário C) | Participa de uma liga; disputa jogadores no draft e no leilão; gerencia elenco, treinos e finanças. |
| Admin da plataforma | Opera a plataforma: suporte, cobrança, moderação. [CONFIRMAR] |

## Ciclo de vida de uma liga

1. **Criação** (`identity`, `season`): organização, liga, temporada e convite de técnicos.
2. **Importação do OPT** (`opt` → `squad`, `skills`): extrai times, jogadores e atributos; gera relatório de divergências.
3. **Regras do draft** (`draft`): conjunto de regras versionado, validado antes de iniciar.
4. **Draft e leilão** (`draft`, `auction`, `squad`, `finance`): jogadores mudam de elenco; cada transação gera lançamentos.
5. **Temporada** (`season`, `training`, `finance`, `gamification`): treinos, salários e prêmios, conquistas e ranking.
6. **Fechamento** (`season`): resultados finais. [CONFIRMAR] exportação de OPT atualizado.

## Glossário (linguagem ubíqua)

| pt-BR | Código | Definição |
| --- | --- | --- |
| Organização | `Organization` | Cliente B2B dona de uma ou mais ligas. [CONFIRMAR] |
| Liga | `League` | Competição administrada por uma organização, com regras próprias. |
| Temporada | `Season` | Ciclo da liga, com calendário e fases. |
| Técnico | `Manager` | Participante que comanda um elenco na liga. |
| Elenco | `Squad` | Conjunto de jogadores de um técnico, com vagas e limites. |
| Jogador | `Player` | Atleta do PES 6 (vindo do OPT) com atributos e habilidades. |
| Draft | `Draft` | Distribuição de jogadores por escolhas, sob regras configuráveis. |
| Leilão | `Auction` | Disputa de um jogador por lances em tempo real. |
| Lance | `Bid` | Oferta de um técnico num leilão. |
| Habilidade | `Skill` | Atributo ou habilidade especial de um jogador. [CONFIRMAR escopo] |
| Treino | `Training` | Sessão que evolui atributos ou habilidades. |
| Lançamento | `LedgerEntry` | Registro imutável de movimentação financeira. |
| Conquista | `Achievement` | Marco desbloqueado por eventos de domínio. |
| OPT | `OptSnapshot` | Retrato tipado de um arquivo OPT já interpretado. |

## Contextos e responsabilidades

| Contexto | Responsável por | Eventos (sugestões de nome) |
| --- | --- | --- |
| `identity` | Usuários, organizações, papéis, convites | `ManagerJoinedLeague` |
| `season` | Temporadas, calendário, fases | `SeasonStarted`, `SeasonClosed` |
| `squad` | Elencos, vagas, posse de jogadores | `PlayerAcquired`, `PlayerReleased` |
| `skills` | Catálogo de atributos e habilidades | `SkillChanged` |
| `training` | Sessões de treino e evolução | `TrainingCompleted` |
| `finance` | Ledger imutável, contas, saldos | `LedgerEntryPosted` |
| `gamification` | Conquistas, XP, rankings | `AchievementUnlocked` |
| `draft` (motor) | Configuração e validação de regras; execução do draft | `DraftPickMade` |
| `auction` (motor) | Leilão em tempo real, lances, liquidação | `BidPlaced`, `AuctionSettled` |
| `opt` (adaptador) | Leitura (e talvez escrita) de arquivos OPT | — |

## Regras de negócio por área

### Filiação e Vínculo a Clubes
- **Dois momentos distintos:** entrar na federação (`community_members` com papel `owner | admin | commissioner | member` e `clubId` opcional) é separado de assumir um clube (`clubId` vinculado na temporada). Isso permite organizadores que só administram, espectadores em modo leitura, fila de espera e troca de técnico no meio da temporada (com economia congelada enquanto o clube está vago).
- **Três modos configuráveis por federação (`clubAssignmentMode`):**
  1. `self_pick` (**Escolha Livre**): o técnico assume um clube vago na tela intermediária de vínculo, com validação atômica/concorrência otimista no servidor. Suporta **Escolha às cegas** (`hidePreDrawnRoster`, ocultando elenco/OVR pré-sorteado até confirmar) e restrição de novatos à última divisão (`restrictNewcomersToLowestDivision`).
  2. `admin_assign` (**Admin Atribui**): o técnico envia até 3 clubes em ordem de preferência (ou marca *"Qualquer clube disponível"*), e a comissão aprova vinculando o clube; ou o admin atribui diretamente no painel.
  3. `club_draw` (**Sorteio de Clubes**): os técnicos confirmam presença no Lobby de Pré-Temporada e o organizador executa sorteio determinístico por seed auditável (com opção de potes por divisão).
- **Fila de espera e acesso sem clube:** quando todos os clubes estiverem ocupados, membros podem entrar em fila FIFO (`allowWaitlistWhenFull`); organizadores ou espectadores podem continuar sem ocupar vaga de clube (`allowSpectatorOrAdminWithoutClub`).
- **Sinergia com o Draft:** quando o draft de jogadores ocorre pós-deploy/ao vivo, o vínculo de clube acontece obrigatoriamente antes da abertura da sala de draft.

### Sistema de Convites
- **Separação entre Wizard e Operação:** o Wizard de criação define apenas a política inicial (visibilidade da federação e regra de vínculo a clubes) e gera o primeiro código geral. A gestão contínua de convites acontece **dentro da federação** (`/app/federations/[federationId]/invites` e na aba de convites do Organizador) com resgate em `/app/federations/join/[code]`.
- **Três tipos de convite (`FederationInviteKind`):**
  1. `general` (**Convite Geral**): filia o técnico à federação (limite configurável ou ilimitado, com ou sem expiração) e o encaminha à etapa de vínculo seguindo a regra configurada (`self_pick`, `admin_assign` ou `club_draw`).
  2. `club_locked` (**Convite Direto de Clube**): reservado para um clube vago específico — sempre **uso único** (`maxUses = 1`), no máximo um convite ativo por clube vago. Ao resgatar, vincula o clube atomicamente, descongelando a economia imediatamente e encerrando o convite.
  3. `staff` (**Convite de Staff / Comissão**): concede papel `commissioner` ou `admin` sem ocupar vaga de clube.
- **Ciclo de vida e auditoria:** convites suportam revogação irreversível, rotação (revoga o código anterior e emite um novo mantendo as regras), validação de status efetivo (`active | revoked | expired | exhausted | club_occupied`), controle de concorrência por versão e registro auditável de emissões, revogações, rotações e resgates.

### Carreira Multi-Federação & Navegação por Páginas Próprias
- **Um técnico, múltiplos clubes em federações diferentes:** um usuário pode participar simultaneamente de várias federações (comandando um clube diferente em cada uma, ou atuando como `owner`/`admin`/`commissioner` sem clube em uma federação enquanto joga em outra). Cada federação mantém orçamento, elenco, patch PES 6, calendário e ledger completamente isolados (`communityId`).
- **Painel Expandido da Federação Ativa (`/app`) e Seletor Global (`TeamSwitcher` + `AppHeaderHud`):** a tela inicial autenticada foca integralmente na federação ativa em formato de centro de comando (hero com capa e KPIs, próximo confronto, classificação por divisão, espinha dorsal do elenco, economia/mercado, estrutura da liga e atividade recente). O seletor na Sidebar (`Alt+1`–`Alt+9`) e a barra de troca rápida atualizam `/app` instantaneamente.
- **Visão Consolidada de Todas as Federações (`/app/my-federations`):** panorama completo de todos os clubes, cargos e pendências do usuário em modo **Grade** ou **Tabela Comparativa**, com atalho direto para colocar qualquer federação em foco em `/app`.
- **Páginas Próprias por Área (sem hub por abas):** cada funcionalidade da federação possui sua própria página dedicada (ex.: **Mercado & Leilões**, **Vínculo de Clube**, **Central de Convites**, e as futuras páginas próprias de elenco, jogos, competições e financeiro).

### Draft
- A organização configura um **conjunto de regras** por liga: cotas exatas por categoria posicional (`GK`, `DEF`, `MID`, `FWD`), faixas mínimas de Overall (ex.: `90–99`, `85–89`, `80–84`, `70–79`), pré-alocações e regras de turno/leilão de abertura.
- Cada escolha, nomeação ou lance é validado pelo motor antes de ser confirmado. O motor devolve **todas** as violações, não só a primeira.
- **Viabilidade conjunta (`Posição × Faixa de OVR`, local e global):** nenhuma escolha (manual, auto-pick ou lance de leilão) pode deixar o próprio clube ou o restante da sala sem combinação válida para cumprir todas as cotas de posição e faixas de OVR ao final do draft. A viabilidade conjunta inicial também é validada no setup da liga antes de abrir a sala.
- **Reserva financeira real no Leilão de Abertura (local e global):** quando o lance inicial é guiado por referência de OVR, o teto máximo de lance de cada clube reserva o custo mínimo real das vagas e faixas obrigatórias restantes na pool e valida a viabilidade financeira global da sala, impedindo que qualquer clube fique sem saldo ou sem opções acessíveis para fechar o elenco.
- **Timeout com auto-pick garantido:** quando o relógio do turno zera (mesmo sob configuração `skip_turn`), o motor executa um auto-pick válido (priorizando a fila pessoal do técnico quando elegível) para impedir elencos incompletos ou posições vazias ao final.
- A configuração é **versionada** e vira imutável quando o draft começa.

### Leilão
- Leilão por jogador, com lances em tempo real e incremento mínimo; encerra no `endsAt` definido pelo servidor. [CONFIRMAR variante: inglês, selado ou holandês]
- Anti-sniping (extensão do prazo por lance tardio). [CONFIRMAR]
- O lance só é aceito se o técnico tem saldo disponível e, se a regra existir, vaga no elenco.
- Ao encerrar: transferência do jogador + lançamentos no ledger + eventos, de forma atômica.

### Financeiro
- Toda movimentação (lance vencedor, salário, prêmio, multa, custo de treino) é um lançamento imutável.
- Saldo = soma dos lançamentos. Correção = estorno.
- Moeda do jogo, unidade mínima e partidas dobradas: [CONFIRMAR]

### Treino e habilidades
- Treinos consomem recursos [CONFIRMAR: moeda, tempo ou ambos] e alteram atributos dentro de limites.
- Alterações de habilidade geram eventos. [CONFIRMAR] se elas se refletem no OPT exportado.

### Gamificação
- Conquistas, XP e rankings derivam de eventos de domínio.
- Diretriz: gamificação nunca altera saldo diretamente. Recompensa em moeda entra como lançamento via `finance`.

## Modelo de negócio

B2B2C: a organização (B) contrata a plataforma; seus técnicos (C) a usam. [CONFIRMAR modelo de cobrança: por liga, por técnico, recursos premium]

## Decisões em aberto

Se a tarefa depender de um item abaixo, pergunte ao desenvolvedor. Quando ele responder, mova a resposta para a seção certa e apague o item.

- [ ] Direção do OPT: só importar ou também exportar? Quem é a fonte da verdade em caso de conflito?
- [ ] Moeda do jogo: nome, unidade mínima, ledger de partidas dobradas?
- [ ] Variante do leilão, incremento mínimo e anti-sniping.
- [ ] Reserva de saldo (escrow) ao dar um lance?
- [ ] Escopo do multi-tenant: organização, liga ou ambos?
- [ ] Modelo de cobrança do B2B2C.
