# ADR 0002 — Modelagem de Competições por Fases (`Competition` → `CompetitionStage`)

- **Status:** Aceito *(parcialmente retificado em `A05`/`A06` — ver nota abaixo)*
- **Data:** 2026-12-06

> **Nota de Retificação (`A05`/`A06`, Premissas #1, #13 e #14):** não existem playoffs de acesso, descenso/permanência nem *"Playoffs da Copa"* (`promotionPlayoffSlots`/`relegationPlayoffSlots` removidos — `CMP-ZON-01`). O formato `points_knockout` permanece como competição em 2 fases (*1ª Fase Classificatória* + *2ª Fase Mata-Mata Final*, sem usar o termo "playoff"), exigindo `clubsCount >= 4` e `qualifiers <= clubsCount` potência de 2.

## Contexto

O THE LEGACY suporta ligas e copas em múltiplos formatos combinados já desenhados no Wizard do frontend (`apps/web/app/app/federations/new/competitions/_components/types.ts`):
- **Ligas:** pontos corridos (`points`) ou pontos corridos + mata-mata de playoffs (`points_knockout`), além de eventuais playoffs de acesso/rebaixamento.
- **Copas:** mata-mata direto (`knockout`), fase de grupos + mata-mata (`groups_knockout`) e fase de liga + mata-mata (`league_knockout`, estilo nova Champions League), além de entrada de clubes com *bye* direto na fase eliminatória (`entryStage: 'initial' | 'knockout_bye'`).

O rascunho inicial de schema separava `standings`, `cup_group_standings` e `cup_rounds` diretamente sob `competitions`, o que duplicaria tabelas/motores de classificação, dificultaria playoffs em ligas e exigiria colunas condicionais espalhadas na tabela `matches`.

## Decisão

1. **Toda `Competition` é composta por um pipeline ordenado de `CompetitionStage`**, onde cada stage tem exatamente um tipo puro:
   - `LEAGUE` — tabela única de pontos corridos;
   - `GROUP_STAGE` — grupos (`StageGroup`) com tabelas independentes;
   - `KNOCKOUT` — rodadas eliminatórias (`KnockoutRound` + `KnockoutTie`, jogo único ou ida/volta, final configurável e opcional 3º lugar).
2. **Compilação automática a partir dos presets do Wizard (sem over-engineering na UI):** o caso de uso `POST /federations/deploy` traduz automaticamente os 5 formatos configurados pelo organizador em 1 ou 2 `CompetitionStage`s ordenadas (`order = 1, 2, ...`) com suas configurações tipadas e regras de avanço.
3. **Classificação, mata-mata e partidas unificados sob `stageId`:**
   - `StageStanding` atende tanto `LEAGUE` (`groupId = null`) quanto `GROUP_STAGE` (`groupId != null`);
   - `KnockoutRound` e `KnockoutTie` atendem copas diretas, fases finais de copas e playoffs de ligas;
   - `Match` sempre referencia `stageId` (+ `groupId?` em grupos ou `knockoutTieId?` + `legNumber?` em mata-mata);
   - `CompetitionQualificationRule` referencia a competição/fase alvo (`entryStage: 'initial' | 'knockout_bye'`, `targetStageOrder`).

## Alternativas Consideradas

- **Tabelas separadas por formato (`league_standings`, `cup_group_standings`, `cup_league_standings`, `cup_rounds`, `league_playoff_rounds`):** descartado pela duplicação de lógica de classificação, desempate e geração de calendário, além de acoplar `matches` a múltiplos FKs opcionais.
- **Construtor livre de grafo arbitrário de stages no Wizard do MVP:** descartado por complexidade desnecessária na UX inicial; o banco suporta N stages ordenadas, mas o Wizard expõe apenas os 5 formatos claros e validados.

## Consequências

- **Fase 1 (Core & Deploy):** o schema Prisma já cria `Competition`, `CompetitionStage` e `CompetitionQualificationRule`, compilando os formatos do Wizard no deploy da federação.
- **Fase 5 (Partidas & Classificação):** `StageGroup`, `StageStanding`, `KnockoutRound`, `KnockoutTie` e `Match` se conectam diretamente em `CompetitionStage.id`, com um único motor de classificação e um único motor de mata-mata.
- Evoluções futuras (ex.: repescagens intermediárias ou competições com 3+ fases) passam a ser suportadas sem refatoração estrutural do banco.
