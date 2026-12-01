"use client";

import {
  Eye,
  FileText,
  Shield,
  SlidersHorizontal,
  Snowflake,
  UserX,
} from "lucide-react";
import { SectionCard } from "../../_shared/section-card";
import {
  SelectableOptionCard,
  SelectableOptionGroup,
} from "../../_shared/selectable-option-card";
import { ToggleSettingRow } from "../../_shared/toggle-setting-row";
import type {
  BalanceVisibility,
  FinancesConfig,
  UnassignedClubBehavior,
} from "./finances-types";

interface ControlSectionProps {
  config: FinancesConfig;
  onUpdateConfig: (patch: Partial<FinancesConfig>) => void;
}

const VISIBILITY_OPTIONS: ReadonlyArray<{
  value: BalanceVisibility;
  title: string;
  description: string;
}> = [
  {
    value: "public",
    title: "Público",
    description:
      "Todos os técnicos e membros da federação podem consultar o caixa de todos os clubes.",
  },
  {
    value: "club_and_admins",
    title: "Só o clube e admins",
    description:
      "O saldo fica privado — visível apenas para o técnico do clube e administradores.",
  },
];

const UNASSIGNED_CLUB_OPTIONS: ReadonlyArray<{
  value: UnassignedClubBehavior;
  title: string;
  description: string;
}> = [
  {
    value: "frozen_economy",
    title: "Economia congelada",
    description:
      "Sem cobrança de salários, bônus por partida ou premiações enquanto o clube estiver sem técnico.",
  },
  {
    value: "normal",
    title: "Normal",
    description:
      "O clube segue participando normalmente de salários, bônus e premiações mesmo sem técnico.",
  },
];

export function ControlSection({
  config,
  onUpdateConfig,
}: ControlSectionProps) {
  return (
    <SectionCard
      id="step3-control"
      title="6. Controle"
      description="Defina transparência financeira, auditoria de ajustes manuais pela administração e comportamento econômico de clubes sem técnico."
      icon={<Shield className="w-4 h-4" />}
      accent="secondary"
      headingLevel="h2"
      badge={
        <span className="font-mono text-[10px] font-bold uppercase tracking-widest px-2 py-1 rounded-sm bg-secondary/10 text-secondary border border-secondary/25">
          {config.balanceVisibility === "public"
            ? "Saldo Público"
            : "Saldo Privado"}
        </span>
      }
    >
      {/* Visibilidade do saldo */}
      <SelectableOptionGroup
        id="step3-balance-visibility-label"
        label="Visibilidade do Saldo"
        labelIcon={<Eye className="w-3.5 h-3.5" />}
        accent="secondary"
        gridClassName="grid-cols-1 md:grid-cols-2 gap-3"
      >
        {VISIBILITY_OPTIONS.map((option) => (
          <SelectableOptionCard
            key={option.value}
            compact
            accent="secondary"
            selected={config.balanceVisibility === option.value}
            onSelect={() => onUpdateConfig({ balanceVisibility: option.value })}
            title={option.title}
            description={option.description}
          />
        ))}
      </SelectableOptionGroup>

      {/* Ajuste manual pelo admin */}
      <div className="pt-4 border-t border-border/40 flex flex-col gap-3">
        <ToggleSettingRow
          id="step3-manual-adjustment-toggle"
          title="Ajuste Manual pelo Admin"
          description="Permite que administradores creditem ou debitem valores manualmente no caixa de um clube."
          icon={<SlidersHorizontal className="size-5" />}
          accent="secondary"
          checked={config.manualAdminAdjustmentEnabled}
          onCheckedChange={(manualAdminAdjustmentEnabled) =>
            onUpdateConfig({ manualAdminAdjustmentEnabled })
          }
        />

        {config.manualAdminAdjustmentEnabled && (
          <div className="pl-4 border-l-2 border-secondary/40 motion-safe:animate-in motion-safe:fade-in duration-150">
            <div className="flex items-start gap-3 rounded-lg border border-secondary/25 bg-secondary/5 px-4 py-3">
              <FileText
                className="size-4 text-secondary shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div className="space-y-1">
                <p className="font-heading text-xs font-bold uppercase tracking-wider text-foreground">
                  Motivo Obrigatório &amp; Registro no Extrato
                </p>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Todo ajuste manual exige justificativa obrigatória e gera um
                  lançamento imutável (append-only) visível no extrato do clube
                  e no log de auditoria da federação.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Clube sem membro */}
      <div className="pt-4 border-t border-border/40">
        <SelectableOptionGroup
          id="step3-unassigned-club-label"
          label="Clube sem Membro"
          labelIcon={<UserX className="w-3.5 h-3.5" />}
          accent="secondary"
          gridClassName="grid-cols-1 md:grid-cols-2 gap-3"
        >
          {UNASSIGNED_CLUB_OPTIONS.map((option) => (
            <SelectableOptionCard
              key={option.value}
              compact
              accent="secondary"
              icon={
                option.value === "frozen_economy" ? (
                  <Snowflake className="w-4 h-4" />
                ) : undefined
              }
              selected={config.unassignedClubBehavior === option.value}
              onSelect={() =>
                onUpdateConfig({ unassignedClubBehavior: option.value })
              }
              title={option.title}
              description={option.description}
            />
          ))}
        </SelectableOptionGroup>
      </div>
    </SectionCard>
  );
}
