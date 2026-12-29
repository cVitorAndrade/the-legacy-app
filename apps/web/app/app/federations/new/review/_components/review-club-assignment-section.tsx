"use client";

import { useId } from "react";
import {
  AlertTriangle,
  Dices,
  EyeOff,
  Info,
  Layers,
  ListOrdered,
  ShieldCheck,
  Shuffle,
  UserCheck,
  UserPlus,
  Users,
} from "lucide-react";
import { SectionCard } from "../../_shared/section-card";
import {
  SelectableOptionCard,
  SelectableOptionGroup,
} from "../../_shared/selectable-option-card";
import { ToggleSettingRow } from "../../_shared/toggle-setting-row";
import type { DraftConfig } from "../../draft/_components/draft-types";
import type { LeagueConfig } from "../../competitions/_components/types";
import {
  CLUB_ASSIGNMENT_MODE_SHORT_LABELS,
  CLUB_DRAW_MODE_DESCRIPTIONS,
  CLUB_DRAW_MODE_LABELS,
  normalizeClubAssignmentPolicyForContext,
  type ClubAssignmentMode,
  type ClubAssignmentPolicy,
  type ClubDrawMode,
} from "../../../_shared/club-assignment";

interface ReviewClubAssignmentSectionProps {
  policy: ClubAssignmentPolicy;
  leagues: readonly LeagueConfig[];
  draftMode: DraftConfig["draftMode"];
  executionTiming: DraftConfig["executionTiming"];
  onUpdatePolicy: (patch: Partial<ClubAssignmentPolicy>) => void;
}

export function ReviewClubAssignmentSection({
  policy,
  leagues,
  draftMode,
  executionTiming,
  onUpdatePolicy,
}: ReviewClubAssignmentSectionProps) {
  const baseId = useId();
  const hasMultipleDivisions = leagues.length > 1;

  const isPreDeployAutoDraw =
    draftMode === "balanced_auto" && executionTiming === "pre_deploy";
  const isLiveOrPostDeployDraft = !isPreDeployAutoDraw;

  const normalized = normalizeClubAssignmentPolicyForContext({
    policy,
    leaguesCount: leagues.length,
    hasPreDeployAutoRoster: isPreDeployAutoDraw,
  });

  const handleModeChange = (mode: ClubAssignmentMode) => {
    const nextPolicy = normalizeClubAssignmentPolicyForContext({
      policy: {
        ...policy,
        mode,
        ...(mode === "self_pick" && isPreDeployAutoDraw
          ? { hidePreDrawnRoster: policy.hidePreDrawnRoster }
          : {}),
        ...(mode === "admin_assign"
          ? { allowPreferenceList: policy.allowPreferenceList }
          : {}),
      },
      leaguesCount: leagues.length,
      hasPreDeployAutoRoster: isPreDeployAutoDraw,
    });
    onUpdatePolicy(nextPolicy);
  };

  const handleDrawModeChange = (drawMode: ClubDrawMode) => {
    onUpdatePolicy({
      drawMode,
      respectDivisionsOnDraw: drawMode === "division_pots",
    });
  };

  return (
    <SectionCard
      id="step6-club-assignment"
      headingLevel="h2"
      title="Dinâmica de Vínculo a Clubes"
      description="Defina como os técnicos filiados assumem um clube na temporada. A entrada na federação é separada do vínculo de clube, permitindo staff sem time, fila de espera e trocas no meio da temporada."
      icon={<UserCheck className="size-4" />}
      accent="primary"
      badge={
        <span className="rounded-sm border border-primary/35 bg-primary/10 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest text-primary">
          {CLUB_ASSIGNMENT_MODE_SHORT_LABELS[policy.mode]}
        </span>
      }
    >
      <SelectableOptionGroup
        id={`${baseId}-mode-group`}
        label="Modo de Atribuição na Tela Intermediária"
        labelIcon={<ShieldCheck className="size-3.5" />}
        gridClassName="grid-cols-1 sm:grid-cols-2 2xl:grid-cols-3 gap-3"
      >
        <SelectableOptionCard
          selected={policy.mode === "self_pick"}
          onSelect={() => handleModeChange("self_pick")}
          title="Escolha Livre"
          description="Ao entrar, o técnico vê os clubes disponíveis na tela intermediária e assume sua equipe por ordem de chegada com trava atômica."
          icon={<UserPlus className="size-5" />}
          footerLabel="Fluxo"
          footerBadge="Imediato"
        />
        <SelectableOptionCard
          selected={policy.mode === "admin_assign"}
          onSelect={() => handleModeChange("admin_assign")}
          title="Admin Atribui"
          description="O técnico solicita vínculo (opcionalmente indicando até 3 clubes preferidos) e a comissão aprova ou atribui manualmente no painel."
          icon={<ListOrdered className="size-5" />}
          footerLabel="Fluxo"
          footerBadge="Comissão"
        />
        <SelectableOptionCard
          selected={policy.mode === "club_draw"}
          onSelect={() => handleModeChange("club_draw")}
          title="Sorteio de Clubes"
          description="Os técnicos confirmam presença no Lobby de Pré-Temporada e o organizador sorteia os clubes de forma cega com seed auditável."
          icon={<Dices className="size-5" />}
          footerLabel="Fluxo"
          footerBadge="Seed Auditável"
        />
      </SelectableOptionGroup>

      {/* Regras específicas do modo selecionado */}
      <div className="space-y-3">
        {policy.mode === "self_pick" && (
          <ToggleSettingRow
            id={`${baseId}-blind-roster`}
            title="Escolha às cegas (ocultar elenco pré-sorteado)"
            description={
              isPreDeployAutoDraw
                ? "Como o Passo 05 já pré-sorteou os elencos, oculta atletas e média de OVR dos clubes vagos até o técnico confirmar o vínculo — evitando caça ao melhor elenco."
                : "Disponível apenas quando os elencos já nascem pré-sorteados no Passo 05 (Sorteio Automático pré-deploy). Em draft pós-deploy os clubes começam vazios."
            }
            icon={<EyeOff className="size-4" />}
            checked={normalized.hidePreDrawnRoster}
            disabled={!isPreDeployAutoDraw}
            onCheckedChange={(checked) =>
              onUpdatePolicy({ hidePreDrawnRoster: checked })
            }
            badge={
              isPreDeployAutoDraw ? (
                <span className="rounded-sm border border-primary/35 bg-primary/10 px-1.5 py-0.5 font-heading text-[9px] font-bold uppercase tracking-widest text-primary">
                  Recomendado p/ Pré-Deploy
                </span>
              ) : (
                <span className="rounded-sm border border-border/60 bg-muted/40 px-1.5 py-0.5 font-heading text-[9px] font-bold uppercase tracking-widest text-muted-foreground">
                  N/A em Pós-Deploy
                </span>
              )
            }
          />
        )}

        {policy.mode === "admin_assign" && (
          <ToggleSettingRow
            id={`${baseId}-allow-preferences`}
            title="Permitir lista de até 3 clubes preferidos"
            description="Na tela intermediária, o técnico ordena 1ª, 2ª e 3ª opção (ou marca 'Qualquer clube disponível') antes de enviar o pedido à comissão."
            icon={<ListOrdered className="size-4" />}
            checked={normalized.allowPreferenceList}
            onCheckedChange={(checked) =>
              onUpdatePolicy({ allowPreferenceList: checked })
            }
            badge={
              <span className="rounded-sm border border-secondary/35 bg-secondary/10 px-1.5 py-0.5 font-heading text-[9px] font-bold uppercase tracking-widest text-secondary">
                Até 3 opções
              </span>
            }
          />
        )}

        {/* Regra: Premissa #5, A11-10 — 2 modos explícitos em múltiplas divisões ou random_all com 1 divisão */}
        {policy.mode === "club_draw" &&
          (hasMultipleDivisions ? (
            <div className="rounded-lg border border-border/60 bg-card/35 p-4">
              <SelectableOptionGroup
                id={`${baseId}-club-draw-mode-group`}
                label="Formato do Sorteio entre Divisões"
                labelIcon={<Layers className="size-3.5" />}
                accent="secondary"
                gridClassName="grid-cols-1 md:grid-cols-2 gap-3"
              >
                <SelectableOptionCard
                  selected={normalized.drawMode === "top_down_divisions"}
                  onSelect={() => handleDrawModeChange("top_down_divisions")}
                  title={CLUB_DRAW_MODE_LABELS.top_down_divisions}
                  description={CLUB_DRAW_MODE_DESCRIPTIONS.top_down_divisions}
                  compact
                  accent="secondary"
                  icon={<Shuffle className="size-4" aria-hidden="true" />}
                />
                <SelectableOptionCard
                  selected={normalized.drawMode === "division_pots"}
                  onSelect={() => handleDrawModeChange("division_pots")}
                  title={CLUB_DRAW_MODE_LABELS.division_pots}
                  description={CLUB_DRAW_MODE_DESCRIPTIONS.division_pots}
                  compact
                  accent="secondary"
                  icon={<Layers className="size-4" aria-hidden="true" />}
                />
              </SelectableOptionGroup>
            </div>
          ) : (
            <div className="flex items-start gap-2.5 rounded-md border border-border/60 bg-card/45 px-3.5 py-2.5 text-xs text-muted-foreground">
              <Dices
                className="mt-0.5 size-4 shrink-0 text-secondary"
                aria-hidden="true"
              />
              <p className="font-sans leading-relaxed">
                <strong className="font-heading uppercase text-foreground">
                  {CLUB_DRAW_MODE_LABELS.random_all}:
                </strong>{" "}
                {CLUB_DRAW_MODE_DESCRIPTIONS.random_all} Para dividir o sorteio
                em potes por divisão, adicione 2 ou mais divisões no Passo 02.
              </p>
            </div>
          ))}

        {/* Políticas transversais de ocupação e papel sem clube */}
        <div className="grid grid-cols-1 gap-3 pt-1 lg:grid-cols-2">
          <ToggleSettingRow
            id={`${baseId}-waitlist`}
            title="Fila de espera quando lotar"
            description="Se todos os clubes estiverem ocupados, permite entrar em fila FIFO para assumir a próxima vaga aberta."
            icon={<Users className="size-4" />}
            accent="secondary"
            checked={policy.allowWaitlistWhenFull}
            onCheckedChange={(checked) =>
              onUpdatePolicy({ allowWaitlistWhenFull: checked })
            }
          />

          {/* Regra: FED-MEM-09, A11-16 — explicita que desligar restringe apenas `member`, nunca staff */}
          <ToggleSettingRow
            id={`${baseId}-spectator-admin`}
            title="Permitir membros comuns como espectadores sem clube"
            description="Aplica-se apenas a membros comuns (member): se desligado, todo membro comum deve escolher clube ou entrar na fila. Staff (owner, admin e comissário) sempre pode operar sem clube."
            icon={<UserCheck className="size-4" />}
            accent="secondary"
            checked={policy.allowSpectatorOrAdminWithoutClub}
            onCheckedChange={(checked) =>
              onUpdatePolicy({ allowSpectatorOrAdminWithoutClub: checked })
            }
          />
        </div>
      </div>

      {/* Avisos de sinergia com o Passo 05 */}
      {isPreDeployAutoDraw &&
        policy.mode === "self_pick" &&
        !normalized.hidePreDrawnRoster && (
          <div className="flex items-start gap-2.5 rounded-md border border-quaternary/40 bg-quaternary/10 px-3.5 py-2.5 text-xs text-quaternary">
            <AlertTriangle
              className="mt-0.5 size-4 shrink-0"
              aria-hidden="true"
            />
            <p className="font-sans leading-relaxed">
              <strong className="font-heading uppercase">
                Atenção ao equilíbrio:
              </strong>{" "}
              O Passo 05 está configurado com sorteio pré-deploy e os elencos
              estarão visíveis na Escolha Livre. Para evitar corrida pelo elenco
              mais forte, ative a{" "}
              <strong className="text-foreground">Escolha às cegas</strong> ou
              use <strong className="text-foreground">Sorteio de Clubes</strong>.
            </p>
          </div>
        )}

      {isLiveOrPostDeployDraft && (
        <div className="flex items-start gap-2.5 rounded-md border border-secondary/35 bg-secondary/10 px-3.5 py-2.5 text-xs text-secondary">
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <p className="font-sans leading-relaxed">
            <strong className="font-heading uppercase">
              Sinergia com o Passo 05:
            </strong>{" "}
            Como o draft de jogadores ocorrerá após o deploy, o vínculo de cada
            técnico ao clube acontece obrigatoriamente antes da abertura da sala
            de draft.
          </p>
        </div>
      )}
    </SectionCard>
  );
}
