# THE LEGACY — produto e domínio

Leia este arquivo ao tocar em regra de negócio, nomes de domínio ou fluxo de produto. Tudo marcado `[CONFIRMAR]` é hipótese ainda aberta.

## Atores

| Ator | Papel |
| --- | --- |
| Organizador (`owner` / `admin` / `commissioner`) | Cria e administra a federação; define regras, orçamento, calendário, convites e media conflitos. |
| Técnico (`member`) | Participa de uma ou mais federações; disputa jogadores no draft e no leilão; gerencia elenco, táticas, partidas, treinos e finanças. |
| Admin da plataforma (`ADMIN`) | Opera a plataforma globalmente: suporte, cobrança, moderação. |

## Ciclo de vida de uma federação / temporada

1. **Criação** (`federation`, `season`): federação (entidade máxima / tenant raiz), temporada, competições (ligas e copas), política de vínculo e convite de técnicos.
2. **Importação do OPT** (`option-file` → `squad`, `player`): lê arquivo `.opt` de PES 6 (PC `pc_raw` ou PS2 `.psu`/`.xps`/`.max`), extrai clubes, jogadores, 26 atributos `1–99`, 4 atributos `1–8`, tolerância a lesão, 12 posições, 23 estrelas, elencos, camisas e formações; calcula Overall (OVR) nativo ponderado por posição e gera relatório de divergências.
3. **Regras do draft** (`draft`): conjunto de regras versionado, validado antes de iniciar (incluindo viabilidade conjunta `Posição × Faixa OVR × Orçamento`).
4. **Vínculo de clubes, draft e leilão** (`onboarding`, `draft`, `auction`, `squad`, `finance`): técnicos assumem clubes, elencos são montados e cada transação gera lançamentos no ledger.
5. **Temporada** (`season`, `match`, `training`, `finance`, `gamification`): partidas, classificação, treinos evoluindo atributos/estrelas (recalculando OVR), salários, prêmios, conquistas e ranking.
6. **Exportação do OPT e fechamento** (`option-file`, `season`): gera novo `.opt` atualizado (transferências, camisas, evoluções de treino e formações/táticas) sobre cópia imutável do arquivo base, mantendo a plataforma como **fonte da verdade** durante a temporada.

## Glossário (linguagem ubíqua)

| pt-BR | Código | Definição |
| --- | --- | --- |
| Federação | `Federation` | Entidade máxima e unidade de isolamento multi-tenant (`federationId`). Não há `Organization` acima. |
| Competição | `Competition` | Liga (divisão) ou Copa dentro de uma temporada da federação, composta por um pipeline ordenado de `CompetitionStage`. |
| Fase de Competição | `CompetitionStage` | Etapa pura de uma competição (`LEAGUE`, `GROUP_STAGE` ou `KNOCKOUT`), com ordem, regras próprias e transição de classificados para a fase seguinte. |
| Temporada | `Season` | Ciclo competitivo da federação, com calendário, fases e arquivo `.opt` base associado. |
| Técnico | `Manager` (`FederationMember`) | Participante vinculado a uma federação com papel (`owner \| admin \| commissioner \| member`) e clube opcional. |
| Clube | `Club` | Time dentro da federação (com `optClubIndex` `0..139` quando oriundo de OPT). |
| Elenco | `Squad` (`ClubPlayer` + `SquadGamePlan`) | Jogadores vinculados ao clube (máx. 32 no PES 6), camisas e planos táticos A/B/C. |
| Jogador | `Player` | Atleta do PES 6 (vindo do OPT com `optPlayerId`) com 26 atributos `1–99`, 4 atributos `1–8`, tolerância a lesão (`A/B/C`), 12 posições, 23 estrelas e OVR calculado pela plataforma. |
| Draft | `Draft` | Distribuição inicial de jogadores por turnos ou leilão de abertura, sob regras configuráveis e versionadas. |
| Leilão | `Auction` | Disputa de um jogador por lances em tempo real via servidor autoritativo. |
| Lance | `Bid` | Oferta idempotente de um técnico num leilão. |
| Habilidade Especial | `SpecialSkill` | Uma das 23 estrelas especiais oficiais do PES 6. |
| Treino | `Training` | Sessão que evolui atributos (`1–99` e `1–8`), desbloqueia estrelas e recalcula OVR — refletido na exportação do OPT. |
| Lançamento | `LedgerEntry` | Registro imutável (append-only) de movimentação financeira. |
| Conquista | `Achievement` | Marco/missão/troféu desbloqueado por eventos de domínio. |
| OPT | `OptSnapshot` / `OptMutationPatch` | Retrato tipado de um `.opt` interpretado e pacote de mutações para exportação (ver `docs/ai/opt-formato.md`). |

## Contextos e responsabilidades

| Contexto | Responsável por | Eventos (sugestões de nome) |
| --- | --- | --- |
| `identity` (`user` / `auth`) | Usuários globais, credenciais, sessões rotativas | `UserRegistered` |
| `federation` | Federações (tenant raiz `federationId`), membros, papéis, convites e vínculo de clubes | `MemberJoinedFederation`, `ClubBoundToManager` |
| `season` | Temporadas, competições (ligas/copas), classificação e calendário | `SeasonStarted`, `SeasonClosed` |
| `squad` | Catálogo de jogadores, clubes, contratos (`ClubPlayer`), camisas e planos táticos A/B/C | `PlayerAcquired`, `PlayerReleased`, `SquadTacticsUpdated` |
| `match` | Confrontos, placares, eventos, aprovações e conflitos | `MatchConfirmed`, `MatchConflictResolved` |
| `training` | Sessões de treino, evolução de atributos (`1–99`/`1–8`), desbloqueio das 23 estrelas e recálculo de OVR | `TrainingCompleted`, `PlayerAttributesEvolved` |
| `finance` | Ledger append-only, contas de clubes, escrow, folha salarial, estornos | `LedgerEntryPosted` |
| `gamification` | Missões, conquistas, troféus, XP, rankings | `AchievementUnlocked` |
| `draft` (motor) | Configuração versionada, solver de viabilidade, execução em tempo real | `DraftPickMade`, `DraftCompleted` |
| `auction` (motor) | Leilão em tempo real, lances idempotentes, anti-sniping, liquidação | `BidPlaced`, `AuctionSettled` |
| `option-file` (adaptador/worker) | Leitura e escrita binária de `.opt` em TS puro (PC + PS2 `.psu`/`.xps`/`.max`) | `OptionFileImported`, `OptionFileExported` |

## Regras de negócio por área

### Filiação e Vínculo a Clubes
- **Dois momentos distintos:** entrar na federação (`federation_members` com papel `owner | admin | commissioner | member` e `clubId` opcional) é separado de assumir um clube (`clubId` vinculado na temporada). Isso permite organizadores que só administram, espectadores em modo leitura, fila de espera e troca de técnico no meio da temporada (com economia congelada enquanto o clube está vago).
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
- **Um técnico, múltiplos clubes em federações diferentes:** um usuário pode participar simultaneamente de várias federações (comandando um clube diferente em cada uma, ou atuando como `owner`/`admin`/`commissioner` sem clube em uma federação enquanto joga em outra). Cada federação mantém orçamento, elenco, patch PES 6, calendário e ledger completamente isolados (`federationId`).
- **Painel Expandido da Federação Ativa (`/app`) e Seletor Global (`TeamSwitcher` + `AppHeaderHud`):** a tela inicial autenticada foca integralmente na federação ativa em formato de centro de comando (hero com capa e KPIs, próximo confronto, classificação por divisão, espinha dorsal do elenco, economia/mercado, estrutura da liga e atividade recente). O seletor na Sidebar (`Alt+1`–`Alt+9`) e a barra de troca rápida atualizam `/app` instantaneamente.
- **Visão Consolidada de Todas as Federações (`/app/my-federations`):** panorama completo de todos os clubes, cargos e pendências do usuário em modo **Grade** ou **Tabela Comparativa**, com atalho direto para colocar qualquer federação em foco em `/app`.
- **Páginas Próprias por Área (sem hub por abas):** cada funcionalidade da federação possui sua própria página dedicada (ex.: **Mercado & Leilões**, **Vínculo de Clube**, **Central de Convites**, e as futuras páginas próprias de elenco, jogos, competições e financeiro).

### Competições por Fases (`Competition` → `CompetitionStage`)
- **Pipeline ordenado de fases puras:** toda competição (liga ou copa) é modelada como uma sequência ordenada de `CompetitionStage`, cada uma com um único tipo puro:
  1. `LEAGUE`: tabela única de pontos corridos (turno único ou ida/volta, critérios de desempate e zonas).
  2. `GROUP_STAGE`: grupos (`StageGroup`) com tabela de classificação independente por grupo e número configurável de classificados por grupo.
  3. `KNOCKOUT`: chaveamento eliminatório (`KnockoutRound` + `KnockoutTie`) em jogo único ou ida/volta, final configurável, regra de gol fora/pênaltis e disputa opcional de 3º lugar.
- **Compilação automática a partir do Wizard:** os 5 formatos configuráveis na UI são compilados deterministicamente no deploy da federação (`POST /federations/deploy`):
  - Liga `points` → `[Stage 1: LEAGUE]`
  - Liga `points_knockout` → `[Stage 1: LEAGUE] → [Stage 2: KNOCKOUT (Playoffs)]`
  - Copa `knockout` → `[Stage 1: KNOCKOUT]`
  - Copa `groups_knockout` → `[Stage 1: GROUP_STAGE] → [Stage 2: KNOCKOUT]`
  - Copa `league_knockout` → `[Stage 1: LEAGUE] → [Stage 2: KNOCKOUT]`
- **Unificação operacional:** `StageStanding` unifica classificação de `LEAGUE` (`groupId = null`) e `GROUP_STAGE` (`groupId != null`); `KnockoutRound`/`KnockoutTie` unificam mata-matas de copas e playoffs de ligas; `Match` sempre aponta para `stageId` (+ `groupId?` ou `knockoutTieId?` + `legNumber?`); e `CompetitionQualificationRule` suporta entrada na fase inicial (`initial`) ou com *bye* direto no mata-mata (`knockout_bye`).

### Draft
- A organização configura um **conjunto de regras** por liga: cotas exatas por categoria posicional (`GK`, `DEF`, `MID`, `FWD`), faixas mínimas de Overall (ex.: `90–99`, `85–89`, `80–84`, `70–79`), pré-alocações e regras de turno/leilão de abertura.
- Cada escolha, nomeação ou lance é validado pelo motor antes de ser confirmado. O motor devolve **todas** as violações, não só a primeira.
- **Viabilidade conjunta (`Posição × Faixa de OVR`, local e global):** nenhuma escolha (manual, auto-pick ou lance de leilão) pode deixar o próprio clube ou o restante da sala sem combinação válida para cumprir todas as cotas de posição e faixas de OVR ao final do draft. A viabilidade conjunta inicial também é validada no setup da liga antes de abrir a sala.
- **Reserva financeira real no Leilão de Abertura (local e global):** quando o lance inicial é guiado por referência de OVR, o teto máximo de lance de cada clube reserva o custo mínimo real das vagas e faixas obrigatórias restantes na pool e valida a viabilidade financeira global da sala, impedindo que qualquer clube fique sem saldo ou sem opções acessíveis para fechar o elenco.
- **Timeout com auto-pick garantido:** quando o relógio do turno zera (mesmo sob configuração `skip_turn`), o motor executa um auto-pick válido (priorizando a fila pessoal do técnico quando elegível) para impedir elencos incompletos ou posições vazias ao final.
- A configuração é **versionada** e vira imutável quando o draft começa.

### Leilão (Baseline oficial do Wizard / Mercado)
- **Leilão inglês ascendente** por jogador, com lances em tempo real no servidor autoritativo; encerra no `endsAt` controlado pelo backend (BullMQ sobre Redis).
- **Incremento mínimo configurável por federação** (fixo ou percentual) e **anti-sniping configurável** (extensão de prazo ao receber lance nos últimos segundos).
- **Reserva de saldo (`escrow`) configurável por federação** (`reserveBalanceOnBid`): quando ativa, o lance registra reserva no ledger (`escrowDelta`) e libera automaticamente ao ser superado ou encerrado.
- O lance só é aceito se o técnico tem saldo disponível suficiente (`availableBalance`), vaga no elenco (limite máx. 32 do PES 6) e respeita teto salarial/regras da federação.
- Ao encerrar: transferência do jogador + lançamentos no ledger + eventos, de forma atômica.

### Financeiro (Baseline oficial do Wizard / Ledger)
- Toda movimentação (lance vencedor, reserva/liberação de escrow, salário, prêmio por partida/posição, multa, custo/aceleração de treino, taxa de mercado, ajuste admin) é um **lançamento imutável** (`financial_ledger_entries`, append-only).
- **Moeda configurável por federação** (símbolo/nome definido no Wizard), sempre armazenada em **valores inteiros** (`BigInt` / VO `Money`, sem ponto flutuante).
- Saldo = soma dos lançamentos (`accountingBalance`, `escrowReserved`, `availableBalance`). Correção = estorno (`reversedEntryId`), nunca `UPDATE`/`DELETE`.

### Treino, Habilidades e Overall (OVR)
- Os atributos dos jogadores seguem fielmente a estrutura binária do PES 6 (`docs/ai/opt-formato.md`): **26 atributos na escala `1–99`**, **4 atributos na escala `1–8`** (`condition`, `consistency`, `weakFootFrequency`, `weakFootAccuracy`), `injuryTolerance` (`A/B/C`), **12 posições jogáveis** e **23 estrelas especiais**.
- Treinos evoluem atributos (`1–99` até `maxAttributeCap` e `1–8` até `8`) e desbloqueiam estrelas especiais consumindo ciclos/tempo (com aceleração opcional ligada a custo/regras configuradas na federação).
- **Overall (OVR) nativo da plataforma:** como o PES 6 não grava OVR no arquivo `.opt`, o OVR é calculado deterministicamente em função pura no domínio (`calculatePes6Overall`) ponderada por cada uma das 12 posições registradas sobre os **26 atributos `1–99`**, com ajuste calibrado (`[-2, +2]`) pelos **4 atributos `1–8`** (`consistency`, `condition`, `weakFootAccuracy`, `weakFootFrequency`) e bônus discreto (`+0/+1`) para estrelas relevantes à posição, recalculado automaticamente em importações e após cada treino concluído.
- Todas as evoluções de treino, transferências, camisas e formações/táticas (3 planos + batedores + estratégias) se refletem na **exportação do `.opt` atualizado** (PC e PS2).

### Gamificação
- Conquistas, missões, troféus, XP e rankings derivam de eventos de domínio.
- Diretriz: gamificação nunca altera saldo diretamente. Recompensa em moeda entra como lançamento via `finance`.

## Modelo de negócio

B2B2C: organizadores contratam/operam federações na plataforma (`planTier`: `free | pro | club`); técnicos participam delas. [CONFIRMAR detalhes comerciais de cobrança/limites por plano]

## Decisões em aberto

Se a tarefa depender de um item abaixo, pergunte ao desenvolvedor. Quando ele responder, mova a resposta para a seção certa e apague o item.

- [ ] Modelo comercial detalhado dos planos B2B2C (`free | pro | club`: limites de federações, clubes ou recursos pagos).
