"use client";

import { CheckCircle2, ClipboardCheck, ShieldCheck, UserCheck } from "lucide-react";
import { Label } from "@repo/ui/components/ui/label";
import { cn } from "@repo/ui/lib/utils";
import type {
  ApprovalMode,
  RegisterMode,
  RegistrationSettings,
} from "../types";
import { NumberStepper } from "../../../_shared/number-stepper";
import { SectionCard } from "../../../_shared/section-card";
import {
  SelectableOptionCard,
  SelectableOptionGroup,
} from "../../../_shared/selectable-option-card";
import { ToggleSettingRow } from "../../../_shared/toggle-setting-row";

interface CompetitionRegistrationTabProps {
  competitionId: string;
  settings: RegistrationSettings;
  accent?: "primary" | "secondary";
  onUpdate: (patch: Partial<RegistrationSettings>) => void;
}

const REGISTER_OPTIONS: {
  value: RegisterMode;
  label: string;
  description: string;
}[] = [
  {
    value: "any",
    label: "Qualquer Técnico",
    description: "Ambos os clubes da partida podem registrar o placar.",
  },
  {
    value: "winner",
    label: "Só o Vencedor",
    description: "Apenas o clube vencedor (ou mandante em empate) registra.",
  },
  {
    value: "admin",
    label: "Só a Administração",
    description: "Somente admins e comissários inserem resultados.",
  },
];

const APPROVAL_OPTIONS: {
  value: ApprovalMode;
  label: string;
  description: string;
}[] = [
  {
    value: "manual",
    label: "Sempre Manual",
    description: "Admin valida e aprova cada resultado manualmente.",
  },
  {
    value: "auto_timed",
    label: "Auto após X horas",
    description: "Confirmado automaticamente se não houver contestação.",
  },
  {
    value: "auto_immediate",
    label: "Automático Imediato",
    description: "Resultado confirmado no momento do registro.",
  },
];

export function CompetitionRegistrationTab({
  competitionId,
  settings,
  accent = "primary",
  onUpdate,
}: CompetitionRegistrationTabProps) {
  const isAdminOnly = settings.registerMode === "admin";
  const allowsBothSides = settings.registerMode === "any";

  return (
    <div className="flex flex-col gap-5 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2 duration-200">
      <SectionCard
        title="Registro e Aprovação de Resultados"
        description="Defina quem registra placares e como os confrontos desta competição são homologados."
        icon={<ClipboardCheck className="w-4 h-4" />}
        accent={accent}
      >
        <SelectableOptionGroup
          id={`${competitionId}-register-mode-label`}
          label="Quem Pode Registrar Resultado"
          labelIcon={<UserCheck className="w-3.5 h-3.5" />}
          accent={accent}
          gridClassName="grid-cols-1 md:grid-cols-3 gap-2.5"
        >
          {REGISTER_OPTIONS.map((opt) => (
            <SelectableOptionCard
              key={opt.value}
              compact
              accent={accent}
              selected={settings.registerMode === opt.value}
              onSelect={() => onUpdate({ registerMode: opt.value })}
              title={opt.label}
              description={opt.description}
            />
          ))}
        </SelectableOptionGroup>

        {allowsBothSides && (
          <ToggleSettingRow
            id={`${competitionId}-auto-confirm`}
            title="Auto-Confirmar se Ambos Registrarem Igual"
            description="Quando os dois técnicos informam o mesmo placar, a partida é confirmada na hora sem pendência."
            icon={<CheckCircle2 className="size-5" />}
            accent={accent}
            checked={settings.autoConfirmMatchingScore}
            onCheckedChange={(autoConfirmMatchingScore) =>
              onUpdate({ autoConfirmMatchingScore })
            }
          />
        )}

        {isAdminOnly ? (
          <div
            className={cn(
              "flex items-start gap-3 rounded-lg border p-4 bg-card/40",
              accent === "secondary"
                ? "border-secondary/30"
                : "border-primary/30",
            )}
          >
            <ShieldCheck
              aria-hidden="true"
              className={cn(
                "w-5 h-5 shrink-0 mt-0.5",
                accent === "secondary" ? "text-secondary" : "text-primary",
              )}
            />
            <div className="space-y-1">
              <p className="text-xs font-heading font-bold uppercase tracking-wider text-foreground">
                Homologação Direta pela Administração
              </p>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Como somente administradores e comissários inserem os placares
                desta competição, os resultados já são confirmados
                imediatamente no lançamento.
              </p>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <SelectableOptionGroup
              id={`${competitionId}-approval-mode-label`}
              label="Modo de Aprovação"
              accent={accent}
              gridClassName="grid-cols-1 md:grid-cols-3 gap-2.5"
            >
              {APPROVAL_OPTIONS.map((opt) => (
                <SelectableOptionCard
                  key={opt.value}
                  compact
                  accent={accent}
                  selected={settings.approvalMode === opt.value}
                  onSelect={() => onUpdate({ approvalMode: opt.value })}
                  title={opt.label}
                  description={opt.description}
                />
              ))}
            </SelectableOptionGroup>

            {settings.approvalMode === "auto_timed" && (
              <div className="flex flex-col gap-2 pt-1 motion-safe:animate-in motion-safe:fade-in duration-150">
                <Label
                  htmlFor={`${competitionId}-auto-approval-hours`}
                  className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest"
                >
                  Janela de contestação antes da aprovação automática
                </Label>
                <NumberStepper
                  id={`${competitionId}-auto-approval-hours`}
                  label="Horas para aprovação automática"
                  value={settings.autoApprovalHours}
                  onChange={(autoApprovalHours) =>
                    onUpdate({ autoApprovalHours })
                  }
                  min={1}
                  max={168}
                  suffix="h"
                  tone={accent}
                  className="max-w-xs"
                />
              </div>
            )}
          </div>
        )}
      </SectionCard>
    </div>
  );
}
