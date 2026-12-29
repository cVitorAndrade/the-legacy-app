"use client";

import {
  Eye,
  FileText,
  Shield,
  SlidersHorizontal,
  Snowflake,
} from "lucide-react";
import { SectionCard } from "../../_shared/section-card";
import {
  SelectableOptionCard,
  SelectableOptionGroup,
} from "../../_shared/selectable-option-card";
import { ToggleSettingRow } from "../../_shared/toggle-setting-row";
import type { BalanceVisibility, FinancesConfig } from "./finances-types";

interface ControlSectionProps {
  config: FinancesConfig;
  onUpdateConfig: (patch: Partial<FinancesConfig>) => void;
}

// Regra: FIN-AUT-01 (A08-13) — sob club_and_admins, commissioner acessa apenas o próprio clube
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
      "O saldo e o extrato ficam privados ao técnico do próprio clube, dono e administradores (comissários visualizam apenas o próprio clube, se comandarem um).",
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
      description="Defina transparência financeira, auditoria de ajustes manuais pela administração e a política de clubes sem técnico."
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
          description="Permite que dono e administradores creditem ou debitem valores manualmente no caixa de um clube (exclusivo de owner/admin)."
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

      {/* Clube sem técnico: regra fixa FED-MEM-07 (opção "Normal" removida em A08-05) */}
      <div className="pt-4 border-t border-border/40">
        <div className="flex items-start gap-3 rounded-lg border border-border/60 bg-card/40 px-4 py-3">
          <Snowflake
            className="size-4 text-secondary shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <div className="space-y-1">
            <p className="font-heading text-xs font-bold uppercase tracking-wider text-foreground">
              Clube sem Técnico — Economia Sempre Congelada
            </p>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Clubes vagos permanecem com a economia congelada (sem salários,
              receitas fixas, bônus por partida, prêmios ou ajustes manuais) até
              que um técnico assuma o clube, quando o descongelamento ocorre
              automaticamente.
            </p>
          </div>
        </div>
      </div>
    </SectionCard>
  );
}
