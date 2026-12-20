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
| Federação | `Federation` | Entidade máxima e unidade de isolamento multi-tenant (`federationId`). Não há `Organization` acima. Detém o arquivo `.opt` base imutável e a moeda fixos para todo o ciclo de vida. |
| Competição | `Competition` | Liga (divisão) ou Copa dentro de uma temporada da federação, composta por um pipeline ordenado de `CompetitionStage`. |
| Fase de Competição | `CompetitionStage` | Etapa pura de uma competição (`LEAGUE`, `GROUP_STAGE` ou `KNOCKOUT`), com ordem, regras próprias e transição de classificados para a fase seguinte. |
| Temporada | `Season` | Ciclo competitivo numerado da federação (`1, 2, 3...`), com no máximo uma temporada `active` por vez; temporadas encerradas permanecem disponíveis em histórico (tabelas, resultados, artilheiros e elencos). |
| Técnico | `Manager` (`FederationMember`) | Participante vinculado a uma federação com papel (`owner \| admin \| commissioner \| member`) e clube opcional (mantido entre temporadas). |
| Clube | `Club` | Entidade permanente dentro da federação (`optClubIndex` `0..139`), mantendo o mesmo `clubId`, técnico, conta no ledger e histórico de títulos entre temporadas. Sua participação e divisão em cada temporada vivem em `SeasonClub`. |
| Elenco | `Squad` (`ClubPlayer` + `SquadGamePlan`) | Jogadores vinculados ao clube na temporada (máx. 32 no PES 6), camisas (`1..99` únicas por `(seasonId, clubId)`) e planos táticos A/B/C fiéis ao PES 6 por `(seasonId, clubId)`. |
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

### Filiação e Vínculo a Clubes (ADR 0004)
- **Dois momentos distintos e papéis independentes:** entrar na federação (`federation_members` com papel `owner | admin | commissioner | member` e `clubId` opcional) é separado de assumir um clube (`clubId` vinculado na temporada). O papel administrativo (`role`) é independente de comandar um clube: `owner`, `admin` e `commissioner` podem apenas administrar (`clubId = null`) **ou** comandar 1 clube normalmente mantendo seu `role`.
- **Três modos configuráveis por federação (`clubAssignmentMode`):**
  1. `self_pick` (**Escolha Livre**): o técnico assume qualquer clube vago na tela intermediária de vínculo, com validação atômica/concorrência otimista no servidor. Suporta **Escolha às cegas** (`hidePreDrawnRoster`, ocultando elenco/OVR pré-sorteado até confirmar). Não há restrição de divisão para novatos.
  2. `admin_assign` (**Admin Atribui**): o técnico envia pedido em `club_preference_requests` com até 3 clubes em ordem de preferência (ou marca *"Qualquer clube disponível"*), e a comissão aprova vinculando o clube; ou o admin atribui diretamente no painel.
  3. `club_draw` (**Sorteio de Clubes**): os técnicos confirmam presença no Lobby de Pré-Temporada (`club_draw_checkins`) e o organizador executa sorteio determinístico por seed auditável (com opção de potes por divisão), persistido em `club_draw_sessions` com `seed`, `fingerprint` e pares sorteados.
- **Pedidos separados por intenção:** federações com `visibility = 'request'` registram solicitações de entrada em `federation_join_requests` (separado de `federation_members`); após vinculado a um clube, o técnico **não** pode largar ou trocar de clube por conta própria — deve enviar uma solicitação em `club_change_requests` para aprovação de `owner`/`admin`.
- **Histórico de técnicos (`club_manager_tenures`):** toda passagem de técnico por um clube é registrada com data/temporada de início, fim e motivo (garantindo no banco no máximo 1 mandato ativo por clube e por membro), preservando histórico de títulos e carreira mesmo com trocas no meio da temporada (economia congelada enquanto o clube fica vago).
- **Fila de espera e acesso sem clube:** quando todos os clubes estiverem ocupados, membros podem entrar em fila FIFO (`allowWaitlistWhenFull`); organizadores ou espectadores podem continuar sem ocupar vaga de clube (`allowSpectatorOrAdminWithoutClub`).
- **Sinergia com o Draft (`FED-MEM-08`):** quando o draft de jogadores ocorre pós-deploy/ao vivo, o vínculo de clube acontece antes da abertura da sala de draft; o organizador (`owner`/`admin`) pode optar explicitamente no Lobby por abrir a sala mesmo com clubes vagos (`allowVacantClubs`), permitindo tanto auto-pick automático no timeout quanto escolhas/nomeações operadas por `owner`/`admin` para os clubes vagos.

### Sistema de Convites (ADR 0004)
- **Separação entre Wizard e Operação:** o Wizard de criação define apenas a política inicial (visibilidade da federação e regra de vínculo a clubes) e gera o primeiro código geral. A gestão contínua de convites acontece **dentro da federação** (`/app/federations/[federationId]/invites` e na aba de convites do Organizador) com resgate em `/app/federations/join/[code]`.
- **Três tipos de convite (`FederationInviteKind`):**
  1. `general` (**Convite Geral**): filia o técnico à federação (limite configurável ou ilimitado, com ou sem expiração) e o encaminha à etapa de vínculo seguindo a regra configurada (`self_pick`, `admin_assign` ou `club_draw`).
  2. `club_locked` (**Convite Direto de Clube**): reservado para um clube vago específico — sempre **uso único** (`maxUses = 1`), no máximo um convite ativo por clube vago (garantido por índice único parcial no PostgreSQL). Ao resgatar, vincula o clube atomicamente, registra o mandato em `club_manager_tenures`, descongela a economia imediatamente e encerrando o convite.
  3. `staff` (**Convite de Staff / Comissão**): concede papel `commissioner` ou `admin` sem ocupar vaga de clube.
- **Ciclo de vida e auditoria:** convites possuem rótulo (`label`), rastreamento de quem revogou (`revokedByUserId`), tabela dedicada de histórico de resgates (`federation_invite_redemptions`), suporte a revogação irreversível e rotação (revoga o código anterior e emite um novo mantendo as regras), validação de status efetivo (`active | revoked | expired | exhausted | club_occupied`), controle de concorrência por `version` e registro auditável em `audit_logs`.

### Carreira Multi-Federação & Navegação por Páginas Próprias
- **Um técnico, múltiplos clubes em federações diferentes:** um usuário pode participar simultaneamente de várias federações (comandando um clube diferente em cada uma, ou atuando como `owner`/`admin`/`commissioner` sem clube em uma federação enquanto joga em outra). Cada federação mantém orçamento, elenco, patch PES 6, calendário e ledger completamente isolados (`federationId`).
- **Painel Expandido da Federação Ativa (`/app`) e Seletor Global (`TeamSwitcher` + `AppHeaderHud`):** a tela inicial autenticada foca integralmente na federação ativa em formato de centro de comando (hero com capa e KPIs, próximo confronto, classificação por divisão, espinha dorsal do elenco, economia/mercado, estrutura da liga e atividade recente). O seletor na Sidebar (`Alt+1`–`Alt+9`) e a barra de troca rápida atualizam `/app` instantaneamente.
- **Visão Consolidada de Todas as Federações (`/app/my-federations`):** panorama completo de todos os clubes, cargos e pendências do usuário em modo **Grade** ou **Tabela Comparativa**, com atalho direto para colocar qualquer federação em foco em `/app`.
- **Páginas Próprias por Área (sem hub por abas):** cada funcionalidade da federação possui sua própria página dedicada (ex.: **Mercado & Leilões**, **Vínculo de Clube**, **Central de Convites**, e as futuras páginas próprias de elenco, jogos, competições e financeiro).

### Competições por Fases (`CompetitionSeries` → `Competition` → `CompetitionStage`) (ADR 0002 & ADR 0005)
- **Identidade contínua entre temporadas (`CompetitionSeries`):** ligas e copas não existem apenas em uma única temporada — assim como no futebol real, cada competição possui uma identidade permanente na federação (`competition_series`, ex.: *"Série A"*, *"Copa The Legacy"*, com metadados do seu troféu próprio) e uma edição anual em `competitions` (`seriesId` + `seasonId`), preservando acessos/rebaixamentos (com FKs explícitas), qualificação entre temporadas (`CMP-QLF-02`) e histórico consolidado de campeões.
- **Pipeline ordenado de fases puras:** toda edição de competição (`Competition`) é modelada como uma sequência ordenada de `CompetitionStage`, cada uma com um único tipo puro:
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

### Ciclo Multi-Temporada, Histórico & Expansão (ADR 0003)
- **`.opt` base e Moeda imutáveis na Federação:** uma federação usa um único `.opt` base e uma única moeda por todo o seu ciclo de vida (não troca entre temporadas). Em temporadas seguintes (`T2, T3...`), toda exportação `.opt` continua partindo de uma **cópia limpa do `.opt` base imutável** aplicando **todo o estado acumulado no PostgreSQL** (transferências, camisas, treinos evoluídos, idade e táticas acumuladas).
- **Continuidade de Clubes (`Club` permanente + `SeasonClub`):** os clubes permanecem os mesmos entre temporadas (mesmo `clubId` preservando técnico, conta financeira contínua no ledger e histórico de títulos), alterando apenas divisão/participação em cada temporada via `SeasonClub` (acesso e rebaixamento).
- **Virada de Temporada e Histórico Completo:** há no máximo uma temporada `active` por federação. Ao encerrar uma temporada (`CloseSeason`), resultados, classificações, campeões, artilheiros e elencos permanecem congelados para consulta histórica, registrando o retrato final de cada atleta naquele ano (`closingOverall` e `closingAge` em `ClubPlayer` + `PlayerSeasonSnapshot`). Ao abrir a temporada seguinte (`StartNextSeason`), os vínculos de `ClubPlayer` e `SquadGamePlan` são copiados (*carry-over*) para a nova `seasonId`, retornando automaticamente jogadores emprestados (`isOnLoan = true`) ao clube de origem (`loanFromClubId`).
- **Expansão em Temporadas Futuras:** a partir da Temporada 2+, o organizador pode expandir a federação adicionando novos clubes do `.opt` base, criando novas ligas/divisões ou novas copas e liberando jogadores adicionais do `.opt` base que não entraram na pool inicial da Temporada 1.
- **Classificação para Novas Copas na Temporada 2+:** quando uma nova copa referencia uma competição-origem que já possui resultado encerrado na temporada anterior (`T-1`), utiliza a classificação prévia dessa competição; quando a competição-origem também é nova (sem resultado anterior), o organizador define os participantes na edição inaugural.
- **Táticas (`SquadGamePlan`) fiéis ao PES 6, Camisas, Vitrine & Permissões (`SQD-TAC-01`, `SQD-ELE-02`, `SQD-AUT-01`):** o banco persiste o modelo completo compatível com os 364 bytes do PES 6 (3 planos `plan_a`/`plan_b`/`plan_c`, 41 roles `0..40`, setas de ataque em 8 direções com máx. 2 bits e restrição `0x11` para GK, mentalidade defensiva individual, 6 cobradores, 4 Team Settings `A/B/C`, 4 estratégias rápidas `0..11` + `CB Overlap`), escopado por `(seasonId, clubId)`. Cada `ClubPlayer` mantém numeração única (`1..99`, com troca atômica sob lock `FOR UPDATE`), `optSlotIndex` sincronizado (`0..10` titulares, `11..31` reservas) e disponibilidade na vitrine de mercado (`transferListing`: `none | for_sale | for_loan`). Apenas o técnico vinculado ao clube ou `owner`/`admin` da federação pode editar elenco, tática, camisas ou vitrine (`commissioner` tem acesso somente leitura aos demais clubes).

### Draft
- A organização configura um **conjunto de regras** por liga: cotas exatas por categoria posicional (`GK`, `DEF`, `MID`, `FWD`), faixas mínimas de Overall (ex.: `90–99`, `85–89`, `80–84`, `70–79`), pré-alocações e regras de turno/leilão de abertura.
- Cada escolha, nomeação ou lance é validado pelo motor antes de ser confirmado. O motor devolve **todas** as violações, não só a primeira.
- **Viabilidade conjunta (`Posição × Faixa de OVR`, local e global):** nenhuma escolha (manual, auto-pick ou lance de leilão) pode deixar o próprio clube ou o restante da sala sem combinação válida para cumprir todas as cotas de posição e faixas de OVR ao final do draft. A viabilidade conjunta inicial também é validada no setup da liga antes de abrir a sala.
- **Reserva financeira real no Leilão de Abertura (local e global):** quando o lance inicial é guiado por referência de OVR, o teto máximo de lance de cada clube reserva o custo mínimo real das vagas e faixas obrigatórias restantes na pool e valida a viabilidade financeira global da sala, impedindo que qualquer clube fique sem saldo ou sem opções acessíveis para fechar o elenco.
- **Timeout com auto-pick garantido:** quando o relógio do turno zera (mesmo sob configuração `skip_turn`), o motor executa um auto-pick válido (priorizando a fila pessoal do técnico quando elegível) para impedir elencos incompletos ou posições vazias ao final.
- **Configuração, permissões (`DRF-AUT-01`) e severidades:** a configuração é **versionada** e vira imutável quando o draft começa (`DRF-CFG-01`), compartilhada como fonte única entre backend e frontend via pacote `@repo/draft-core`. O motor usa duas severidades: **`error`** (bloqueante — inclui qualquer risco que possa levar a erro ou inviabilidade) e **`warning`** (estritamente informativo quando não compromete a viabilidade). Apenas `owner` e `admin` controlam a abertura, alteração de formato no lobby, pausa/retomada, timeout manual, liquidação de lote, re-sorteio `balanced_auto`, conclusão e clubes vagos (`allowVacantClubs`); `commissioner` possui acesso somente leitura nos controles da sala e atua normalmente apenas pelo próprio clube vinculado. No Leilão de Abertura, lances retêm/liberam escrow e liquidam arremates atomicamente no ledger (`PostLedgerEntriesUseCase`), e ao encerrar o draft o servidor cria os `ClubPlayer` com salários da tabela `OvrSalaryTier` e inicializa os 3 planos táticos PES 6 de cada clube (`InitializeClubSquadGamePlansUseCase`). O fluxo padrão possui apenas o **Draft Inicial** da federação, mas o banco modela `draft_sessions` ligada a `seasonId` (`kind: initial | expansion`) para suportar eventual entrada em bloco de novos clubes em temporadas futuras.

### Mercado & Transferências Diretas (ADR 0006)
- **Negociações diretas sob janela aberta:** vendas, empréstimos, trocas diretas (N×M jogadores) e trocas combinadas com dinheiro (`transfer_proposals` + `transfer_proposal_items`) só podem ser realizadas durante **janelas de transferência abertas** (`transfer_windows`).
- **Contrapropostas encadeadas:** propostas suportam cadeia de contrapropostas (`parentProposalId`) mantendo histórico completo da negociação.
- **Multa rescisória fora do escopo atual:** cláusula/multa rescisória automática não será utilizada nesta fase do produto.

### Leilão (Baseline oficial do Wizard / Mercado)
- **Leilão inglês ascendente** por jogador, com lances em tempo real no servidor autoritativo; encerra no `endsAt` controlado pelo backend (BullMQ sobre Redis).
- **Incremento mínimo configurável por federação** (fixo ou percentual) e **anti-sniping configurável** (extensão de prazo ao receber lance nos últimos segundos).
- **Reserva de saldo (`escrow`) configurável por federação** (`reserveBalanceOnBid`): quando ativa, o lance registra reserva no ledger (`escrowDelta`) e libera automaticamente ao ser superado ou encerrado.
- O lance só é aceito se o técnico tem saldo disponível suficiente (`availableBalance`), vaga no elenco (limite máx. 32 do PES 6) e respeita teto salarial/regras da federação.
- Ao encerrar: transferência do jogador + lançamentos no ledger + eventos, de forma atômica.

### Financeiro (Baseline oficial do Wizard / Ledger — ADR 0006)
- Toda movimentação (lance vencedor, reserva/liberação de escrow, salário, prêmio por partida/posição, multa, custo/aceleração de treino, taxa de mercado, entrada/saída de virada de temporada, ajuste admin) é um **lançamento imutável** (`financial_ledger_entries`, append-only) associado a `(federationId, clubId, seasonId, sequence)`.
- **Moeda configurável por federação** (símbolo/nome definido no Wizard e fixo na `Federation`), sempre armazenada em **valores inteiros** (`BigInt` / VO `Money`, sem ponto flutuante).
- **Saldo contínuo entre temporadas (sem reset):** valores acumulam de uma temporada para outra; acréscimos ou descontos na virada de temporada entram exclusivamente como lançamentos append-only, nunca descartando nem zerando histórico.
- **Salários por tabela `OvrSalaryTier` (`FIN-SAL-01`):** o salário de cada `ClubPlayer` nasce calculado pela tabela de faixas de Overall configurada na federação durante o deploy e é recalculado automaticamente pela mesma tabela na virada de temporada conforme o OVR atualizado do atleta.
- **Permissões da Tesouraria (`FIN-AUT-01`) e Visibilidade:** apenas `owner` e `admin` podem realizar escritas na tesouraria (ajustes manuais, multas, premiações, estornos, cobrança oficial de folha salarial e reconciliação de contas); `commissioner` possui acesso **somente leitura**. Quando `balanceVisibility = 'club_and_admins'`, membros comuns visualizam apenas o próprio clube (saldos e extratos rivais são mascarados/bloqueados server-side); quando `balanceVisibility = 'public'`, podem inspecionar outros clubes em modo somente leitura.
- Saldo = soma dos lançamentos (`accountingBalance`, `escrowReserved`, `availableBalance`), apoiado pela projeção transacional reconciliável `club_financial_accounts`. Correção = estorno (`reversedEntryId`), nunca `UPDATE`/`DELETE`/`TRUNCATE` (garantido por triggers SQL).

### Treino, Habilidades e Overall (OVR)
- Os atributos dos jogadores seguem fielmente a estrutura binária do PES 6 (`docs/ai/opt-formato.md`): **26 atributos na escala `1–99`**, **4 atributos na escala `1–8`** (`condition`, `consistency`, `weakFootFrequency`, `weakFootAccuracy`), `injuryTolerance` (`A/B/C`), **12 posições jogáveis** e **23 estrelas especiais**.
- Treinos evoluem atributos (`1–99` até `maxAttributeCap` e `1–8` até `8`), desbloqueiam **estrelas especiais** e adicionam novas **posições jogáveis** (`playablePositions`, com permissão configurável por federação via `trainingAllowPositions`) consumindo ciclos/tempo (com aceleração opcional ligada a custo/regras configuradas na federação).
- **Treino de posições (`TRN-POS-01`, `TRN-POS-02`):** o treino apenas **adiciona** novas posições jogáveis ao leque do atleta (`playablePositions`, bit `7` dos bytes `54..65` do `.opt`), **sem alterar a posição registrada principal** (`registeredPosition`) e **sem permitir cruzamento entre goleiro e linha** (jogadores de linha não podem treinar `GK` e goleiros não podem treinar posições de linha). A duração/ciclos do treino recebe **peso proporcional à similaridade/distância posicional**: posições similares/adjacentes (ex.: `CF` → `SS`/`WF`, `CB` → `SW`/`SB`, `CM` → `DM`/`AM`) são mais rápidas de aprender, enquanto posições de setores distantes/opostos (ex.: atacante `CF`/`SS`/`WF` virando zagueiro `CB`/`SW` ou vice-versa) têm peso maior e levam substancialmente mais tempo (tabela numérica de pesos calibrada na etapa de Treinos).
- **Modelo híbrido de evolução e gráfico histórico (ADR 0003):** `Player` mantém o estado atual materializado (`attributes99`, `attributes8`, `specialSkills`, `playablePositions`, `overall`) para leitura e exportação rápidas, além da linha de base original (`baseOverall`, `baseAttributes99`, `baseAttributes8`, `baseSpecialSkills`, `basePlayablePositions`, `growthType`). Cada ganho/alteração (atributos, estrelas ou nova posição jogável) registra um evento imutável (append-only) em `player_progression_events` na mesma transação atômica, e o encerramento de temporada grava `player_season_snapshots`, permitindo auditoria, estorno e **gráfico linear de evolução** do jogador ao longo das temporadas.
- **Transferência durante treino:** se um jogador em sessão de treino ativa for vendido ou emprestado, a sessão em andamento é **cancelada automaticamente**, preservando integralmente o histórico de treinos já concluídos vinculado a `(playerId, clubId, seasonId)`.
- **Envelhecimento e aposentadoria configuráveis por federação:** o organizador define por federação se os jogadores envelhecem/aposentam por temporada ou permanecem com idade estática. No modo com envelhecimento, atletas aposentados retornam à pool reaproveitando seu `optPlayerId` (dinâmica de reentrada e curva numérica detalhadas na etapa de Treinos).
- **Overall (OVR) nativo da plataforma:** como o PES 6 não grava OVR no arquivo `.opt`, o OVR é calculado deterministicamente em função pura no domínio (`calculatePes6Overall`) ponderada por cada uma das 12 posições registradas sobre os **26 atributos `1–99`**, com ajuste calibrado (`[-2, +2]`) pelos **4 atributos `1–8`** (`consistency`, `condition`, `weakFootAccuracy`, `weakFootFrequency`) e bônus discreto (`+0/+1`) para estrelas relevantes à posição, recalculado automaticamente em importações e após cada treino concluído.
- Todas as evoluções de treino (atributos, estrelas especiais e posições jogáveis), transferências, camisas e formações/táticas (3 planos + batedores + estratégias) se refletem na **exportação do `.opt` atualizado** (PC e PS2).

### Partidas, Conflitos & Disciplina (ADR 0005)
- **Agendamento e Duplo Envio de Placar:** cada partida (`matches`) suporta fluxo de agendamento (proposta de data/hora/sala do servidor + aceite) e envios individuais de relatório (`match_reports` por mandante/visitante/admin, contendo placar, pênaltis, eventos propostos, pedido de W.O. e print de evidência). Quando os dois envios coincidem (e `autoConfirmMatchingScore` está ativo), a partida confirma automaticamente; quando divergem, abre-se um registro auditável em `match_conflicts`.
- **Estatísticas Técnicas Opcionais:** posse de bola, chutes, chutes no gol e faltas podem ser registrados opcionalmente em `matches` (`technicalStatsJson`).
- **Eventos Oficiais e Artilharia (`match_events`):** gols (normal, pênalti, falta), gols contra, assistências e cartões (amarelo/vermelho) são sempre vinculados por `playerId` real (`players.id`, e `relatedPlayerId?` para assistência), garantindo artilheiros, líderes de assistência e estatísticas históricas por temporada e na carreira.
- **Disciplina e Suspensões Auditáveis (`player_suspensions`):** suspensões por acúmulo de amarelos, cartão vermelho ou decisão administrativa são persistidas com origem, jogos exigidos/cumpridos, escopo (`per_competition | federation_wide`) e registro explícito de eventuais regras de reset de cartões (`never | each_knockout_phase | every_x_rounds`).
- **Retificação e Imutabilidade Pós-Temporada:** enquanto a temporada estiver `active`, `owner`/`admin` pode retificar um placar já confirmado (recalculando classificação, artilharia e cartões/suspensões, gravando `audit_log` `before`/`after` e ajustando prêmios financeiros exclusivamente por estorno + novo lançamento no ledger). Encerrada a temporada (`finished`), partidas, eventos e classificações tornam-se **imutáveis**.

### Gamificação, Troféus & Hall da Fama (ADR 0005)
- Conquistas, missões, troféus, XP e rankings derivam de eventos de domínio.
- **Troféus por Competição e Sala de Troféus (`trophies`):** cada série de competição (`competition_series`) terá seu troféu configurável (`trophyName`, `trophyAssetUrl`). Ao encerrar competições e temporadas, `trophies` registra simultaneamente `federationId`, `seasonId`, `competitionSeriesId?`, `competitionId?`, `clubId?`, `managerMemberId?`, `userId?` e `playerId?` (para títulos coletivos e prêmios individuais como Artilheiro, Garçom, MVP e Fair Play), alimentando tanto o **Hall da Fama da Federação/Clube** quanto a página global de **Sala de Troféus do Usuário** (todas as conquistas da carreira em todas as federações).
- Diretriz: gamificação nunca altera saldo diretamente. Recompensa em moeda entra como lançamento via `finance`.

## Modelo de negócio

B2B2C: organizadores contratam/operam federações na plataforma (`planTier`: `free | pro | club`); técnicos participam delas. [CONFIRMAR detalhes comerciais de cobrança/limites por plano]

## Decisões em aberto

Se a tarefa depender de um item abaixo, pergunte ao desenvolvedor. Quando ele responder, mova a resposta para a seção certa e apague o item.

- [ ] Modelo comercial detalhado dos planos B2B2C (`free | pro | club`: limites de federações, clubes ou recursos pagos).
- [ ] Reentrada na pool de jogadores aposentados/regen no modo com envelhecimento (ex.: listagem direta no mercado/leilão livre vs. Draft de Novatos por ordem inversa da classificação), curva numérica de evolução/declínio/aposentadoria por faixa etária e matriz numérica exata de pesos/ciclos por distância posicional em `TRN-POS-02` (incluindo se a distância considera `registeredPosition` ou a posição mais próxima já dominada — definir na etapa de Treinos).
- [ ] Dinâmica exata de montagem de elenco para novos clubes inseridos em expansão a partir da Temporada 2+ (ex.: orçamento inicial para mercado livre/leilão vs. Draft de Expansão com a pool disponível).
- [ ] Multa rescisória (fora do escopo atual; reavaliar em versão futura caso desejada).
