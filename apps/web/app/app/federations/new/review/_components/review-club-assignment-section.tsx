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
  type ClubAssignmentMode,
  type ClubAssignmentPolicy,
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
  const lowestDivision = leagues.reduce<LeagueConfig | null>(
    (lowest, current) => {
      if (!lowest || current.divisionLevel > lowest.divisionLevel) {
        return current;
      }
      return lowest;
    },
    null,
  );
  const lowestDivisionLabel =
    lowestDivision?.name.trim() ||
    (lowestDivision ? `${lowestDivision.divisionLevel}ª Divisão` : "Última Divisão");

  const isPreDeployAutoDraw =
    draftMode === "balanced_auto" && executionTiming === "pre_deploy";
  const isLiveOrPostDeployDraft =
    draftMode !== "balanced_auto" || executionTiming === "post_deploy";

  const handleModeChange = (mode: ClubAssignmentMode) => {
    onUpdatePolicy({ mode });
  };

  return (
    <SectionCard
      id="step6-club-assignment"
      headingLevel="h2"
      title="Dinâmica de Vínculo a Clubes"
      description="Defina como os técnicos filiados assumem um clube na temporada. A entrada na federação é separada do vínculo de clube, permitindo admins sem time, fila de espera e trocas no meio da temporada."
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
          footerBadge="Moderado"
        />
        <SelectableOptionCard
          selected={policy.mode === "club_draw"}
          onSelect={() => handleModeChange("club_draw")}
          title="Sorteio de Clubes"
          description="Os técnicos confirmam presença no Lobby de Pré-Temporada e o organizador sorteia os clubes com seed determinística e auditável."
          icon={<Dices className="size-5" />}
          footerLabel="Fluxo"
          footerBadge="Seed Auditável"
        />
      </SelectableOptionGroup>

      {/* Regras específicas do modo selecionado */}
      <div className="space-y-3">
        {policy.mode === "self_pick" && (
          <>
            <ToggleSettingRow
              id={`${baseId}-blind-roster`}
              title="Escolha às cegas (ocultar elenco pré-sorteado)"
              description={
                isPreDeployAutoDraw
                  ? "Como o Passo 05 já pré-sorteou os elencos, esconde atletas e média de OVR até o técnico confirmar o clube — evitando caça ao melhor elenco."
                  : "Quando houver elenco pré-sorteado antes da abertura, mantém os atletas ocultos até a confirmação do vínculo."
              }
              icon={<EyeOff className="size-4" />}
              checked={policy.hidePreDrawnRoster}
              onCheckedChange={(checked) =>
                onUpdatePolicy({ hidePreDrawnRoster: checked })
              }
              badge={
                isPreDeployAutoDraw ? (
                  <span className="rounded-sm border border-primary/35 bg-primary/10 px-1.5 py-0.5 font-heading text-[9px] font-bold uppercase tracking-widest text-primary">
                    Recomendado p/ Pré-Deploy
                  </span>
                ) : undefined
              }
            />

            <ToggleSettingRow
              id={`${baseId}-newcomer-division-self`}
              title="Restringir novatos à última divisão"
              description={
                hasMultipleDivisions
                  ? `Novos técnicos escolhem apenas clubes da divisão de acesso (${lowestDivisionLabel}), preservando a pirâmide de mérito.`
                  : "Disponível quando a federação possui 2 ou mais divisões configuradas no Passo 02."
              }
              icon={<Layers className="size-4" />}
              checked={
                hasMultipleDivisions && policy.restrictNewcomersToLowestDivision
              }
              disabled={!hasMultipleDivisions}
              onCheckedChange={(checked) =>
                onUpdatePolicy({ restrictNewcomersToLowestDivision: checked })
              }
            />
          </>
        )}

        {policy.mode === "admin_assign" && (
          <>
            <ToggleSettingRow
              id={`${baseId}-allow-preferences`}
              title="Permitir lista de até 3 clubes preferidos"
              description="Na tela intermediária, o técnico ordena 1ª, 2ª e 3ª opção (ou marca 'Qualquer clube disponível') antes de enviar o pedido à comissão."
              icon={<ListOrdered className="size-4" />}
              checked={policy.allowPreferenceList}
              onCheckedChange={(checked) =>
                onUpdatePolicy({ allowPreferenceList: checked })
              }
              badge={
                <span className="rounded-sm border border-secondary/35 bg-secondary/10 px-1.5 py-0.5 font-heading text-[9px] font-bold uppercase tracking-widest text-secondary">
                  Até 3 opções
                </span>
              }
            />

            <ToggleSettingRow
              id={`${baseId}-newcomer-division-admin`}
              title="Restringir preferências de novatos à última divisão"
              description={
                hasMultipleDivisions
                  ? `Limita as escolhas de preferência de novatos à divisão de acesso (${lowestDivisionLabel}); o admin continua livre para aprovar qualquer vaga.`
                  : "Disponível quando a federação possui 2 ou mais divisões configuradas no Passo 02."
              }
              icon={<Layers className="size-4" />}
              checked={
                hasMultipleDivisions && policy.restrictNewcomersToLowestDivision
              }
              disabled={!hasMultipleDivisions}
              onCheckedChange={(checked) =>
                onUpdatePolicy({ restrictNewcomersToLowestDivision: checked })
              }
            />
          </>
        )}

        {policy.mode === "club_draw" && (
          <ToggleSettingRow
            id={`${baseId}-draw-divisions`}
            title="Sortear clubes por potes de divisão"
            description={
              hasMultipleDivisions
                ? "Agrupa o sorteio auditável em potes separados por divisão (ex.: Pote 1 Série A, Pote 2 Série B), mantendo transparência total da seed."
                : "Ative múltiplas divisões no Passo 02 para separar o sorteio em potes por divisão."
            }
            icon={<Layers className="size-4" />}
            checked={hasMultipleDivisions && policy.respectDivisionsOnDraw}
            disabled={!hasMultipleDivisions}
            onCheckedChange={(checked) =>
              onUpdatePolicy({ respectDivisionsOnDraw: checked })
            }
          />
        )}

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

          <ToggleSettingRow
            id={`${baseId}-spectator-admin`}
            title="Permitir acesso sem clube (Admin / Leitura)"
            description="Organizadores ou espectadores podem acompanhar tabelas, regulamento e mercado sem ocupar vaga de clube."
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
        !policy.hidePreDrawnRoster && (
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
