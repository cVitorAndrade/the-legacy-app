# THE LEGACY — Catálogo de Regras de Negócio

Fonte única dos **IDs de regra**. Todo teste de regra de negócio cita o ID no título (`it('AUC-BID-02: ...')`), o ponto de aplicação no domínio tem `// Regra: <ID>` e a migração de constraint tem `-- Regra: <ID>`. Convenções completas: `.agents/rules/rastreabilidade-de-regras.md` e `.agents/rules/fonte-unica-de-regras.md`.

> As regras abaixo foram **extraídas da documentação existente** (`AGENTS.md`, `docs/ai/produto-e-dominio.md`, `.agents/rules/`, `.claude/rules/`, `docs/ai/politica-de-testes.md`). Status `documentada` = regra decidida; **a implementação ainda não foi auditada** contra este catálogo. Regra nova só entra aqui depois de confirmada pelo desenvolvedor.

## Formato do ID

`<CTX>-<TEMA>-<NN>` — prefixo do contexto, tema de 2–4 letras, sequencial de 2 dígitos. IDs nunca são reaproveitados nem renumerados.

| Prefixo | Contexto                                                      |
| ------- | ------------------------------------------------------------- |
| `PLT`   | Transversal da plataforma (tenant, auditoria)                 |
| `IDN`   | `identity` (usuários, autenticação, sessões)                  |
| `FED`   | `federation` (federação, membros, vínculo de clube, convites) |
| `CMP`   | `season` / competições e fases                                |
| `SQD`   | `squad` (jogadores, elencos, OVR)                             |
| `TRN`   | `training`                                                    |
| `MAT`   | `match` (partidas, relatórios, conflitos, disciplina e retificação) |
| `FIN`   | `finance` (ledger, escrow, moeda)                             |
| `MKT`   | `market` (janelas, propostas diretas, trocas e empréstimos)   |
| `AUC`   | motor `auction`                                               |
| `DRF`   | motor `draft`                                                 |
| `OPT`   | adaptador `option-file`                                       |
| `GAM`   | `gamification`                                                |

## Status

`documentada` · `implementada` (com testes citando o ID) · `obsoleta` (manter linha e motivo) · `substituída por <ID>`.

## Coluna "Reforço esperado"

Camadas que devem aplicar a regra: **UI** (feedback), **API** (DTO/guard), **Dom** (domínio/caso de uso — autoridade), **BD** (constraint/trigger/índice).

---

## PLT — Transversal

| ID         | Regra                                                                                                                                                                                        | Reforço esperado            | Fonte                 | Status      |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------- | --------------------- | ----------- |
| PLT-TEN-01 | Toda leitura e escrita de dado de federação é escopada por `federationId` do contexto autenticado + papel (`owner \| admin \| commissioner \| member`).                                      | API + Dom + BD (FK, índice) | AGENTS.md inv. 5      | documentada |
| PLT-TEN-02 | Usuário sem vínculo com a federação recebe `404` (`FEDERATION_NOT_FOUND`), nunca `403` nem dados da federação.                                                                               | API + Dom                   | politica-de-testes §4 | documentada |
| PLT-TEN-03 | `federationId` vem da rota/contexto validado por guard, nunca do body.                                                                                                                       | API                         | backend-ddd           | documentada |
| PLT-AUD-01 | Ações administrativas sensíveis (ajuste de orçamento, estorno, resolução de conflito, edição manual de elenco, convites, import/export de OPT) registram `audit_log` com `before` e `after`. | Dom + BD                    | domain-pes6-legacy §2 | documentada |
| PLT-TIM-01 | Todas as datas/horários persistidos no PostgreSQL usam `@db.Timestamptz(3)` (UTC explícito), eliminando ambiguidades de fuso em prazos, leilões e agendamentos.                              | Dom + BD (`TIMESTAMPTZ`)    | ADR 0006; migracoes-e-schema | documentada |

## IDN — Identidade

| ID         | Regra                                                                                                   | Reforço esperado              | Fonte                 | Status      |
| ---------- | ------------------------------------------------------------------------------------------------------- | ----------------------------- | --------------------- | ----------- |
| IDN-SES-01 | Refresh token é rotativo; reuso de token revogado revoga toda a família (`familyId`).                   | Dom + BD (update condicional) | domain-pes6-legacy §1 | documentada |
| IDN-SES-02 | `refresh_token` trafega só em cookie `httpOnly`, `sameSite: 'strict'`, `secure` em produção.            | API                           | core-invariants §4    | documentada |
| IDN-AUT-01 | Falha de login não diferencia usuário inexistente, senha incorreta ou conta suspensa (anti-enumeração). | API + Dom                     | politica-de-testes §4 | documentada |
| IDN-AUT-02 | Nenhuma resposta expõe `password`, `tokenHash` ou segredos.                                             | API + Dom                     | core-invariants §4    | documentada |
| IDN-DEL-01 | Exclusão de conta de usuário usa soft-delete/anonimização (`status = 'deleted'`), sem `DELETE` físico em cascata que destrua histórico de federações, partidas, auditoria ou troféus. | Dom + BD (`Restrict`) | ADR 0006 | documentada |

## FED — Federação, membros e convites

| ID         | Regra                                                                                                                     | Reforço esperado           | Fonte                        | Status      |
| ---------- | ------------------------------------------------------------------------------------------------------------------------- | -------------------------- | ---------------------------- | ----------- |
| FED-CAD-01 | `slug` da federação é único.                                                                                              | UI + Dom + BD (`@unique`)  | domain-pes6-legacy §1        | documentada |
| FED-MEM-01 | Entrar na federação é separado de assumir um clube (`clubId` opcional no membro).                                         | Dom                        | produto-e-dominio (Filiação) | implementada |
| FED-MEM-02 | Modo de vínculo por federação: `self_pick`, `admin_assign` ou `club_draw`.                                                | UI + API + Dom + BD (enum) | produto-e-dominio (Filiação) | implementada |
| FED-MEM-03 | `self_pick`: assumir clube vago com validação atômica/concorrência otimista no servidor.                                  | Dom + BD                   | produto-e-dominio (Filiação) | implementada |
| FED-MEM-04 | `admin_assign`: técnico envia até 3 clubes em ordem de preferência ou "qualquer clube disponível".                        | UI + API + Dom             | produto-e-dominio (Filiação) | implementada |
| FED-MEM-05 | `club_draw`: sorteio determinístico por seed auditável (potes por divisão opcionais), com check-ins (incluindo `owner`/`admin`/`commissioner` que optarem por comandar clube via check-in) e resultado persistidos (`club_draw_sessions` / `club_draw_checkins`). | Dom + BD | ADR 0004; produto-e-dominio (Filiação) | implementada |
| FED-MEM-06 | Com todos os clubes ocupados, fila FIFO quando `allowWaitlistWhenFull`.                                                   | Dom                        | produto-e-dominio (Filiação) | implementada |
| FED-MEM-07 | Clube vago tem economia congelada até ser assumido.                                                                       | Dom                        | produto-e-dominio (Filiação) | implementada |
| FED-MEM-08 | Com draft ao vivo, o vínculo de clube ocorre antes da abertura da sala de draft; o organizador (`owner`/`admin`) pode optar explicitamente no Lobby por abrir com clubes vagos (`allowVacantClubs`), caso em que o sistema executa auto-pick no timeout e o organizador também pode operar escolhas/nomeações para clubes vagos. | UI + API + Dom + BD | Decisão Onda 3B; produto-e-dominio (Filiação) | implementada |
| FED-MEM-09 | `owner`, `admin` e `commissioner` podem comandar 1 clube normalmente mantendo seu `role` administrativo (`role` é independente de `clubId`). | Dom + BD | ADR 0004; produto-e-dominio (Filiação) | implementada |
| FED-MEM-10 | Técnico vinculado não pode largar ou trocar de clube por conta própria; envia solicitação (`club_change_requests`) para aprovação de `owner`/`admin`. | UI + Dom + BD | ADR 0004; produto-e-dominio (Filiação) | implementada |
| FED-MEM-11 | Todo vínculo/desvinculação de técnico a um clube registra histórico em `club_manager_tenures`, com no máximo 1 mandato ativo (`endedAt IS NULL`) por clube e por membro. | Dom + BD (índice parcial) | ADR 0004; produto-e-dominio (Filiação) | implementada |
| FED-MEM-12 | Não existe restrição de divisão para novatos: qualquer membro elegível escolhe ou concorre a qualquer clube vago. Pedidos de entrada (`federation_join_requests`) são separados de preferências de clube (`club_preference_requests`). | UI + Dom + BD | ADR 0004; produto-e-dominio (Filiação) | implementada |
| FED-INV-01 | Convite `club_locked` é sempre de uso único (`maxUses = 1`), no máximo um ativo por clube vago (garantido por índice único parcial no PostgreSQL). | Dom + BD (índice parcial) | ADR 0004; produto-e-dominio (Convites) | implementada |
| FED-INV-02 | Resgate de `club_locked` vincula o clube atomicamente, abre mandato em `club_manager_tenures`, descongela a economia e encerra o convite. | Dom + BD (transação)       | ADR 0004; produto-e-dominio (Convites) | implementada |
| FED-INV-03 | Convite `staff` concede `commissioner` ou `admin` sem ocupar vaga de clube.                                               | Dom                        | produto-e-dominio (Convites) | implementada |
| FED-INV-04 | Revogação é irreversível (registra `revokedByUserId`); rotação revoga o código anterior e emite novo com as mesmas regras. | Dom + BD                   | ADR 0004; produto-e-dominio (Convites) | implementada |
| FED-INV-05 | Status efetivo: `active \| revoked \| expired \| exhausted \| club_occupied`, com controle de concorrência por `version`. | Dom + BD                   | produto-e-dominio (Convites) | implementada |
| FED-INV-06 | Convites armazenam rótulo (`label`) e registram cada resgate em `federation_invite_redemptions` (usuário, membro, papel/clube atribuído e data). | UI + Dom + BD              | ADR 0004; produto-e-dominio (Convites) | implementada |
| FED-OPT-01 | `.opt` base é fixo e imutável para toda a vida da federação (uma federação por `.opt`); temporadas seguintes herdam a mesma matriz e exportam aplicando o estado acumulado do banco. | Dom + BD (`Federation`) | ADR 0003; produto-e-dominio | documentada |
| FED-CLB-01 | `Club` é permanente na federação (mantendo `clubId`, técnico, conta no ledger e histórico de títulos entre temporadas); participação e divisão por temporada vivem em `SeasonClub`. | Dom + BD (`Club` + `SeasonClub`) | ADR 0003; produto-e-dominio | documentada |
| FED-EXP-01 | A federação pode ser expandida em temporadas futuras (T2+) com novos clubes, novas ligas/copas e liberação adicional de jogadores do `.opt` base original. | UI + Dom + BD | ADR 0003; produto-e-dominio | documentada |

## CMP — Competições e fases

| ID         | Regra                                                                                                                                                                                                                                                | Reforço esperado  | Fonte                           | Status      |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------- | ------------------------------- | ----------- |
| CMP-FMT-01 | Os 5 formatos do Wizard compilam deterministicamente em stages: `points` → `[LEAGUE]`; `points_knockout` → `[LEAGUE, KNOCKOUT]`; `knockout` → `[KNOCKOUT]`; `groups_knockout` → `[GROUP_STAGE, KNOCKOUT]`; `league_knockout` → `[LEAGUE, KNOCKOUT]`. | Dom (função pura) | produto-e-dominio (Competições) | documentada |
| CMP-STG-01 | `StageStanding` usa `groupId = null` em `LEAGUE` e `groupId != null` em `GROUP_STAGE`.                                                                                                                                                               | Dom + BD          | produto-e-dominio (Competições) | documentada |
| CMP-STG-02 | Toda `Match` aponta para `stageId` (+ `groupId?` ou `knockoutTieId?` + `legNumber?`).                                                                                                                                                                | Dom + BD (FK)     | produto-e-dominio (Competições) | documentada |
| CMP-QLF-01 | Regra de classificação entra na fase inicial (`initial`) ou com bye no mata-mata (`knockout_bye`).                                                                                                                                                   | Dom + BD (enum)   | produto-e-dominio (Competições) | documentada |
| CMP-TEM-01 | Há no máximo uma temporada `active` por federação; temporadas encerradas permanecem preservadas em histórico completo (resultados, tabelas, artilheiros, campeões e elencos).                                                                       | Dom + BD (índice parcial) | ADR 0003; produto-e-dominio | documentada |
| CMP-QLF-02 | Em nova copa criada na Temporada 2+, se a competição-origem já possuir resultado encerrado na temporada anterior (`T-1`), usa essa classificação; se a origem também for nova, o organizador define os participantes na edição inaugural.           | UI + Dom          | ADR 0003; produto-e-dominio | documentada |
| CMP-SER-01 | Competições possuem identidade contínua entre temporadas (`competition_series`) com edições anuais em `competitions` (`@@unique([seasonId, seriesId])`) e FKs explícitas para destinos de acesso/rebaixamento.                                       | Dom + BD (FK, `@@unique`) | ADR 0005; produto-e-dominio | documentada |

## SQD — Jogadores, elencos e OVR

| ID         | Regra                                                                                                                                                                                                                           | Reforço esperado              | Fonte                         | Status      |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- | ----------------------------- | ----------- |
| SQD-ELE-01 | Elenco tem no máximo 32 jogadores (limite do PES 6).                                                                                                                                                                            | UI + Dom                      | produto-e-dominio (Glossário) | implementada |
| SQD-ELE-02 | Número de camisa entre `1` e `99`, único por `(seasonId, clubId)` com troca atômica via número livre temporário em `1..99`.                                                                                                     | UI + API + Dom + BD (`CHECK`) | domain-pes6-legacy §1         | implementada |
| SQD-ELE-03 | Na virada de temporada, `ClubPlayer` é copiado (*carry-over*) para a nova `seasonId` (preservando a temporada anterior congelada com `closingOverall` e `closingAge`), com camisa única por `(seasonId, clubId, shirtNumber)` e retorno automático de emprestados (`isOnLoan`) ao `loanFromClubId`. | Dom + BD (`@@unique`, FK, `CHECK`) | ADR 0003; produto-e-dominio | documentada |
| SQD-TAC-01 | Planos táticos (`SquadGamePlan`) seguem integralmente o modelo de 364 bytes do PES 6 (3 planos `plan_a/b/c`, 41 roles `0..40`, limites DEF 2..5 / MID 2..6 / ATT 1..5, exclusividade LWB/RWB, setas de ataque máx. 2 bits e GK `0x11`, mentalidade individual, 6 cobradores, 4 Team Settings `A/B/C` por plano e 4 estratégias rápidas `0..11` + `CB Overlap`), escopados por `(seasonId, clubId)` com trava otimista (`version`). | UI + API + Dom + BD (`CHECK`) | ADR 0003; opt-formato §6 | implementada |
| SQD-PLY-01 | 26 atributos na escala `1–99`; 4 na escala `1–8` (`condition`, `consistency`, `weakFootFrequency`, `weakFootAccuracy`); `injuryTolerance` `A \| B \| C`.                                                                        | UI + API + Dom + BD (`CHECK`) | produto-e-dominio (Treino)    | implementada |
| SQD-OVR-01 | OVR é calculado por função pura ponderada pela posição registrada sobre os 26 atributos `1–99`, ajuste `[-2, +2]` pelos 4 atributos `1–8` e bônus `+0/+1` de estrelas relevantes; recalculado na importação e após cada treino. | Dom (função pura)             | produto-e-dominio (Treino)    | implementada |
| SQD-AUT-01 | Edição de escalação, táticas 364B, numeração de camisa e vitrine de transferência é restrita ao técnico vinculado ao clube ou a `owner`/`admin` da federação; `commissioner` e rivais têm acesso somente leitura.             | UI + API + Dom                | Decisão Onda 3A               | implementada |

## TRN — Treino

| ID         | Regra                                                                                                                                                                                                                                                                  | Reforço esperado     | Fonte                      | Status      |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------- | -------------------------- | ----------- |
| TRN-EVO-01 | Treino evolui atributos `1–99` até `maxAttributeCap`, atributos `1–8` até `8`, desbloqueia estrelas especiais e adiciona posições jogáveis (`playablePositions`), conforme permissões configuradas na federação (`trainingAllowStats`, `trainingAllowSpecialSkills`, `trainingAllowPositions`). | UI + API + Dom       | produto-e-dominio (Treino) | documentada |
| TRN-EVO-02 | Evoluções de treino (atributos, estrelas especiais e posições jogáveis) se refletem na exportação do `.opt`.                                                                                                                                                           | Dom                  | produto-e-dominio (Treino) | documentada |
| TRN-EVO-03 | Evolução usa modelo híbrido: estado atual materializado em `Player` (`attributes99`, `attributes8`, `specialSkills`, `playablePositions`, `overall`) + linha de base original (`base*`) + trilha append-only (`player_progression_events`) e retrato por temporada (`player_season_snapshots`) para auditoria e gráfico linear. | Dom + BD (transação) | ADR 0003; produto-e-dominio | documentada |
| TRN-POS-01 | Treino de posições apenas adiciona novas posições jogáveis ao leque do atleta (`playablePositions`, bit `7` dos bytes `54..65` do PES 6), sem alterar `registeredPosition` e bloqueando cruzamento entre goleiro (`GK`) e jogadores de linha (`GK` ↔ linha proibido). | UI + API + Dom + BD  | ADR 0003; produto-e-dominio (Treino) | documentada |
| TRN-POS-02 | A duração/ciclos do treino de posição aplica peso proporcional à similaridade/distância posicional: posições similares/adjacentes levam menos tempo para aprender, enquanto posições distantes entre setores opostos (ex.: atacante → zagueiro) recebem peso maior e levam mais tempo. | UI + Dom             | ADR 0003; produto-e-dominio (Treino) | documentada |
| TRN-TRF-01 | Venda ou empréstimo de atleta com treino em andamento cancela automaticamente a sessão ativa, preservando integralmente o histórico de treinos já concluídos ligado a `(playerId, clubId, seasonId)`.                                                                  | Dom + BD             | ADR 0003; produto-e-dominio | documentada |
| TRN-AGE-01 | Envelhecimento e aposentadoria são configuráveis por federação (modo com avanço de idade vs. modo estático); quando aposentado no modo com idade, o atleta retorna à pool reaproveitando seu `optPlayerId`.                                                            | UI + Dom + BD        | ADR 0003; produto-e-dominio | documentada |

## MAT — Partidas e Disciplina

| ID         | Regra                                                                                                                                                                                                                                   | Reforço esperado       | Fonte                       | Status      |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- | --------------------------- | ----------- |
| MAT-RPT-01 | Partidas persistem agendamento (data/hora/sala + aceite), envios individuais de relatório (`match_reports` com placar, pênaltis, eventos, pedido de W.O. e print) e estatísticas técnicas opcionais; envios divergentes abrem `match_conflicts`. | UI + Dom + BD          | ADR 0005; produto-e-dominio | documentada |
| MAT-EVT-01 | Eventos de partida (`match_events`: gols, assistências, cartões) vinculam-se sempre por `playerId` real (`relatedPlayerId?` para assistência); suspensões e resets de cartões são auditáveis em `player_suspensions`.                    | Dom + BD (FK)          | ADR 0005; produto-e-dominio | documentada |
| MAT-RET-01 | `owner`/`admin` pode retificar partida confirmada apenas enquanto a temporada estiver `active` (recalculando tabela/artilharia/cartões, gravando `audit_log` e ajustando prêmios via estorno no ledger); em temporada `finished`, partidas são imutáveis. | Dom + BD (transação)   | ADR 0005; produto-e-dominio | documentada |

## FIN — Finanças

| ID         | Regra                                                                                                                                                                                                           | Reforço esperado              | Fonte                                    | Status       |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- | ---------------------------------------- | ------------ |
| FIN-LED-01 | Ledger é append-only: sem `UPDATE`, `DELETE` ou `TRUNCATE`, garantido por triggers SQL no PostgreSQL.                                                                                                           | Dom + BD (triggers SQL)       | AGENTS.md inv. 1; ledger-financeiro      | implementada |
| FIN-LED-02 | Correção apenas por estorno (novo lançamento `category = 'reversal'` com `reversedEntryId` único via índice parcial).                                                                                           | Dom + BD (FK + índice parcial)| ledger-financeiro                        | implementada |
| FIN-LED-03 | Valores inteiros (`bigint`/`Money`), `amount` positivo com `direction` `credit \| debit` e `signedAmount` coerente.                                                                                             | Dom + BD (`CHECK`)            | ledger-financeiro                        | implementada |
| FIN-LED-04 | Toda operação é idempotente por `idempotencyKey` única e valida `requestPayloadHash` contra reuso divergente (`409 IDEMPOTENCY_KEY_CONFLICT`).                                                                  | Dom + BD (`@unique`)          | ledger-financeiro                        | implementada |
| FIN-LED-05 | Saldo é derivado da soma dos lançamentos (`availableBalance + escrowReserved = accountingBalance`); projeção `club_financial_accounts` é reconciliável e auditável via `POST .../reconcile`.                    | Dom + BD (`CHECK`)            | ledger-financeiro                        | implementada |
| FIN-LED-06 | Os lançamentos de um fato econômico (ex.: transferência multi-clube, folha + cota + multas) são gravados juntos, em uma transação ACID com lock ordenado `FOR UPDATE`.                                          | Dom + BD (transação)          | ledger-financeiro                        | implementada |
| FIN-LED-07 | `sequence` monotônico contínuo por clube (`@@unique([clubId, sequence])`).                                                                                                                                      | Dom + BD (`@@unique`)         | ledger-financeiro                        | implementada |
| FIN-LED-08 | Todo lançamento registra `seasonId` (permitindo extrato contínuo ou filtrado por temporada) e atualiza na mesma transação a projeção reconciliável `club_financial_accounts`.                                   | Dom + BD (transação)          | ADR 0006; ledger-financeiro              | implementada |
| FIN-ROL-01 | Saldo financeiro é contínuo e acumulativo entre temporadas (sem reset); entradas e saídas da virada de temporada entram exclusivamente como lançamentos append-only.                                            | Dom + BD                      | ADR 0006; produto-e-dominio              | implementada |
| FIN-ESC-01 | Com `reserveBalanceOnBid`, o lance reserva escrow (`escrowDelta = +amount`) e a liberação ao ser superado/encerrado é outro lançamento (`escrowDelta = -amount`), garantindo `escrowReserved >= 0`.             | Dom + BD (`CHECK`)            | ledger-financeiro                        | implementada |
| FIN-MOE-01 | Moeda (símbolo/nome) configurável por federação, fixa por todo o ciclo de vida (não muda entre temporadas) e sempre em inteiros (`BigInt`).                                                                     | UI + Dom + BD (`Federation`)  | ADR 0003; produto-e-dominio (Financeiro) | implementada |
| FIN-SAL-01 | Salário por rodada de cada `ClubPlayer` nasce calculado pela tabela `OvrSalaryTier` da federação no deploy e é recalculado automaticamente pela mesma tabela na virada de temporada conforme o OVR atualizado.  | Dom + BD (`ClubPlayer.salary`)| produto-e-dominio (Financeiro)           | implementada |
| FIN-AUT-01 | Operações de escrita na tesouraria (ajustes manuais, estornos, cobrança oficial de folha salarial e reconciliação) são restritas a `owner` e `admin`; `commissioner` possui acesso somente leitura.             | UI + API (`@FederationRoles`) + Dom | produto-e-dominio (Financeiro)     | implementada |

## MKT — Mercado e Transferências Diretas

| ID         | Regra                                                                                                                                                                     | Reforço esperado | Fonte                       | Status      |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- | --------------------------- | ----------- |
| MKT-TRF-01 | Propostas diretas entre clubes suportam venda, empréstimo, troca direta e troca combinada com dinheiro (`transfer_proposals` + `transfer_proposal_items`) com cadeia de contrapropostas (`parentProposalId`). | UI + Dom + BD | ADR 0006; produto-e-dominio | documentada |
| MKT-TRF-02 | Negociações diretas entre clubes só podem ser realizadas com janela de transferência aberta (`transfer_windows`); multa rescisória permanece fora do escopo atual.        | UI + Dom + BD | ADR 0006; produto-e-dominio | documentada |

## AUC — Leilão

| ID         | Regra                                                                                                       | Reforço esperado     | Fonte             | Status      |
| ---------- | ----------------------------------------------------------------------------------------------------------- | -------------------- | ----------------- | ----------- |
| AUC-AUT-01 | Servidor decide relógio, validade do lance, vencedor e liquidação; o cliente só exibe.                      | Dom                  | AGENTS.md inv. 2  | documentada |
| AUC-BID-01 | Lance só é aceito com o leilão ativo no instante do servidor (`Clock`).                                     | Dom                  | leilao-tempo-real | documentada |
| AUC-BID-02 | Valor ≥ lance atual + incremento mínimo (fixo ou percentual, configurável por federação).                   | UI + Dom             | leilao-tempo-real | documentada |
| AUC-BID-03 | Saldo disponível suficiente (`availableBalance`, descontando `escrowReserved` quando aplicável).            | Dom                  | leilao-tempo-real | documentada |
| AUC-BID-04 | Exige vaga no elenco (máx. 32), teto salarial e elegibilidade pela política da federação.                   | Dom                  | leilao-tempo-real | documentada |
| AUC-BID-05 | Lance é comando idempotente (`bidId`/`idempotencyKey`): reenvio não duplica.                                | Dom + BD (`@unique`) | leilao-tempo-real | documentada |
| AUC-CON-01 | Lances serializados por leilão (lock pessimista); nunca dois lances vencedores.                             | Dom + BD             | leilao-tempo-real | documentada |
| AUC-SNP-01 | Anti-sniping com janela e extensão configuráveis por federação, nunca hardcoded.                            | Dom                  | leilao-tempo-real | documentada |
| AUC-LIQ-01 | Fechamento roda uma única vez e é idempotente.                                                              | Dom + fila           | leilao-tempo-real | documentada |
| AUC-LIQ-02 | Liquidação atômica: fechar lote + transferir jogador + lançamentos + evento; falha parcial = rollback.      | Dom + BD (transação) | leilao-tempo-real | documentada |
| AUC-RT-01  | Broadcast só após commit, com `sequence` monotônico; reconexão por snapshot + eventos desde `lastSequence`. | WS + Dom             | leilao-tempo-real | documentada |

## DRF — Draft

| ID         | Regra                                                                                                                                     | Reforço esperado  | Fonte                     | Status       |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------- | ----------------- | ------------------------- | ------------ |
| DRF-CFG-01 | Configuração versionada e imutável a partir do início do draft; mudar regra = nova versão.                                                | Dom + BD          | draft-engine              | implementada |
| DRF-VAL-01 | O motor avalia todas as regras e devolve todas as violações com severidade `error` (bloqueante, incluindo qualquer risco de inviabilidade) ou `warning` (estritamente informativo). | Dom (função pura) | ADR 0006; draft-engine    | implementada |
| DRF-VAL-02 | A UI pode simular via `@repo/draft-core`; o backend sempre revalida ao confirmar com o mesmo motor compartilhado.                         | UI + Dom          | AGENTS.md inv. 3          | implementada |
| DRF-QUO-01 | Cotas exatas por categoria posicional (`GK`, `DEF`, `MID`, `FWD`).                                                                        | UI + Dom          | produto-e-dominio (Draft) | implementada |
| DRF-OVR-01 | Faixas mínimas de Overall configuráveis por liga.                                                                                         | UI + Dom          | produto-e-dominio (Draft) | implementada |
| DRF-VIA-01 | Nenhuma escolha (manual, auto-pick ou lance) pode deixar o clube ou a sala sem combinação válida de `Posição × Faixa de OVR`.             | UI + Dom          | produto-e-dominio (Draft) | implementada |
| DRF-VIA-02 | Viabilidade conjunta inicial validada no setup antes de abrir a sala.                                                                     | UI + Dom          | produto-e-dominio (Draft) | implementada |
| DRF-FIN-01 | No leilão de abertura, o teto de lance reserva o custo mínimo real das vagas e faixas restantes e valida a viabilidade financeira global. | UI + Dom + BD (`finance`) | produto-e-dominio (Draft) | implementada |
| DRF-TMO-01 | Timeout do turno executa auto-pick válido (priorizando a fila pessoal elegível), mesmo com `skip_turn`, agendado via BullMQ no servidor.  | Dom + fila        | produto-e-dominio (Draft) | implementada |
| DRF-AUD-01 | Cada decisão registra regra, resultado e versão da configuração em `draft_room_events` (`sequence` monotônico) e `outbox_events`.         | Dom + BD          | draft-engine              | implementada |
| DRF-AUT-01 | Controles da Sala de Draft (alterar modo no lobby, abrir, pausar, retomar, forçar timeout, liquidar lote, re-sortear `balanced_auto`, concluir e operar clubes vagos quando `allowVacantClubs = true`) são restritos a `owner` e `admin`; `commissioner` possui acesso somente leitura nos controles da sala e atua normalmente apenas pelo próprio clube vinculado. | UI + API + Dom | Decisão Onda 3B           | implementada |

## OPT — Option File

| ID         | Regra                                                                                                    | Reforço esperado | Fonte            | Status      |
| ---------- | -------------------------------------------------------------------------------------------------------- | ---------------- | ---------------- | ----------- |
| OPT-ISO-01 | Parser/exporter puro em TS, sem regra de negócio e sem mutar o buffer de entrada.                        | Adaptador        | AGENTS.md inv. 4 | documentada |
| OPT-VAL-01 | Validar tamanho, magic/CRC e os 10 checksums de bloco antes de interpretar.                              | Adaptador        | opt-parser       | documentada |
| OPT-EXP-01 | Exportação sobre cópia imutável do arquivo base, com checksums recalculados e bits vizinhos preservados. | Adaptador        | opt-parser       | documentada |
| OPT-EXP-02 | Round-trip preserva byte a byte os campos não editados (PC e PS2).                                       | Adaptador        | opt-parser       | documentada |
| OPT-EXP-03 | Exportações são versionadas e mantidas em cache (`option_file_exports`), entregando o download com o nome compatível com o jogo sem reprocessar a cada clique. | Dom + BD + Storage | ADR 0006; opt-formato | documentada |
| OPT-STR-01 | Nome do jogador em UTF-16LE completo; nome de camisa em ASCII uppercase; nome de clube em UTF-8.         | Adaptador        | opt-parser       | documentada |

## GAM — Gamificação

| ID         | Regra                                                                                                | Reforço esperado | Fonte                           | Status      |
| ---------- | ---------------------------------------------------------------------------------------------------- | ---------------- | ------------------------------- | ----------- |
| GAM-REC-01 | Gamificação nunca altera saldo diretamente; recompensa em moeda entra como lançamento via `finance`. | Dom              | produto-e-dominio (Gamificação) | documentada |
| GAM-TRF-01 | Troféus e prêmios (`trophies`) registram simultaneamente `federationId`, `seasonId`, `competitionSeriesId?`, `competitionId?`, `clubId?`, `managerMemberId?`, `userId?` e `playerId?`, alimentando o Hall da Fama e a Sala de Troféus global do usuário. | UI + Dom + BD (`@@index([userId, awardedAt])`) | ADR 0005; produto-e-dominio | documentada |
