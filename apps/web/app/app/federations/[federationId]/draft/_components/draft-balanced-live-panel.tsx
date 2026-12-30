"use client";

import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Dices,
  Lock,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { Button } from "@repo/ui/components/ui/button";
import { Input } from "@repo/ui/components/ui/input";
import { cn } from "@repo/ui/lib/utils";
import {
  getPlayerPositionStyle,
  getRatingTextColor,
} from "../../../../../../lib/utils";
import {
  DRAFT_SURPLUS_LABELS,
  MAX_DRAFT_SEED_LENGTH,
  formatOvrAverage,
  formatOvrSpread,
  type DraftRoomState,
} from "@repo/draft-core";
import type { PendingDraftAction } from "./use-federation-draft-room";

interface DraftBalancedLivePanelProps {
  roomState: DraftRoomState;
  serverNonce?: string | null;
  canControlRoom: boolean;
  pendingAction: PendingDraftAction | null;
  onReroll: (seedTag?: string) => void;
  onFinalize: () => void;
}

export function DraftBalancedLivePanel({
  roomState,
  serverNonce = null,
  canControlRoom,
  pendingAction,
  onReroll,
  onFinalize,
}: DraftBalancedLivePanelProps) {
  const [seedTagInput, setSeedTagInput] = useState("");
  const simulation = roomState.balancedSimulation;
  const isBusy = pendingAction !== null;

  if (!simulation) {
    return (
      <section className="rounded-2xl border border-border/80 bg-bento-card p-6 text-center">
        <Dices
          className="mx-auto mb-2.5 size-8 text-primary/70"
          aria-hidden="true"
        />
        <h2 className="font-heading text-base font-black uppercase tracking-wider text-foreground">
          Prévia do Sorteio Balanceado Indisponível
        </h2>
        <p className="mt-1 font-sans text-xs text-muted-foreground">
          Aguarde o servidor gerar o sorteio determinístico ou recarregue a Sala
          de Draft.
        </p>
      </section>
    );
  }

  const remainingRerolls = Math.max(
    0,
    roomState.config.maxPostDeployRerolls - roomState.rerollsUsed,
  );
  const canReroll =
    canControlRoom &&
    roomState.config.allowPostDeployReroll &&
    remainingRerolls > 0 &&
    !isBusy;

  return (
    <div className="flex flex-col gap-5">
      {/* Cabeçalho da Mesa de Sorteio Balanceado ao Vivo */}
      <section className="rounded-2xl border border-primary/45 bg-bento-card p-5 shadow-xl">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-sm border border-primary/45 bg-primary/14 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest text-primary">
                <Dices className="size-3" aria-hidden="true" />
                <span>Sorteio Balanceado Pós-Deploy</span>
              </span>
              <span className="rounded-sm border border-border/80 bg-background/70 px-2 py-0.5 font-mono text-[10px] font-bold text-foreground">
                Seed: {simulation.seed}
              </span>
              {serverNonce && (
                <span
                  title={`Entropia CSPRNG do servidor: ${serverNonce}`}
                  className="rounded-sm border border-secondary/40 bg-secondary/10 px-2 py-0.5 font-mono text-[10px] text-secondary"
                >
                  Nonce: {serverNonce.slice(0, 10)}…
                </span>
              )}
              <span className="rounded-sm border border-border/80 bg-background/70 px-2 py-0.5 font-mono text-[10px] text-muted-foreground tabular-nums">
                Re-sorteios: {roomState.rerollsUsed}/
                {roomState.config.maxPostDeployRerolls}
              </span>
            </div>
            <h2 className="font-heading text-2xl font-black uppercase tracking-tight text-foreground">
              Mesa de Auditoria da Seed ao Vivo
            </h2>
            <p className="max-w-2xl font-sans text-xs leading-relaxed text-muted-foreground">
              Média geral:{" "}
              <strong className="text-foreground tabular-nums">
                {formatOvrAverage(simulation.metrics.overallAverageOvr)} OVR
              </strong>{" "}
              • Desvio entre clubes:{" "}
              <strong className="text-primary tabular-nums">
                ±{formatOvrAverage(simulation.metrics.ovrSpread)}
              </strong>{" "}
              (meta ≤ {formatOvrSpread(roomState.config.maxOvrSpreadTenths)}) •{" "}
              {simulation.metrics.surplusCount} excedentes →{" "}
              {DRAFT_SURPLUS_LABELS[roomState.config.surplusPolicy]}.
            </p>
            <p className="font-sans text-[11px] text-muted-foreground">
              Fair-play anti-cherry-picking: cada re-sorteio gera um{" "}
              <span className="font-mono text-foreground">serverNonce</span>{" "}
              criptográfico (CSPRNG) no servidor combinado à tag opcional via
              SHA-256.
            </p>
          </div>

          {canControlRoom && (
            <div className="flex flex-wrap items-center gap-2">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!canReroll) return;
                  onReroll(seedTagInput.trim() || undefined);
                  setSeedTagInput("");
                }}
                className="flex flex-wrap items-center gap-2"
              >
                <Input
                  value={seedTagInput}
                  onChange={(e) => setSeedTagInput(e.target.value)}
                  maxLength={MAX_DRAFT_SEED_LENGTH}
                  placeholder="Tag opcional..."
                  aria-label="Tag opcional de auditoria combinada ao serverNonce"
                  disabled={!canReroll}
                  className="h-9 w-40 border-border/80 bg-background/80 font-mono text-xs"
                />
                <Button
                  type="submit"
                  variant="outline"
                  size="sm"
                  disabled={!canReroll}
                  className="h-9 cursor-pointer gap-1.5 border-secondary/50 bg-secondary/10 px-3 font-heading text-[10px] font-bold uppercase tracking-widest text-secondary hover:bg-secondary/20 hover:text-secondary"
                >
                  <RefreshCw className="size-3.5" aria-hidden="true" />
                  <span>
                    {pendingAction?.kind === "reroll"
                      ? "Sorteando..."
                      : `Re-sortear (${remainingRerolls})`}
                  </span>
                </Button>
              </form>

              <Button
                type="button"
                disabled={isBusy || simulation.hasHardRuleFailures}
                onClick={onFinalize}
                className="h-9 cursor-pointer gap-1.5 bg-primary px-4 font-heading text-[11px] font-black uppercase tracking-widest text-primary-foreground shadow-[0_0_16px_color-mix(in_srgb,var(--primary)_24%,transparent)] hover:bg-primary/90 hover:text-primary-foreground"
              >
                <Lock className="size-3.5" aria-hidden="true" />
                <span>
                  {pendingAction?.kind === "finalize"
                    ? "Travando Elencos..."
                    : "Travar e Liberar Temporada"}
                </span>
              </Button>
            </div>
          )}
        </div>

        {/* Checklist de Auditoria de Regras */}
        <div className="mt-4 grid grid-cols-1 gap-2 border-t border-border/70 pt-4 sm:grid-cols-2 lg:grid-cols-3">
          {simulation.ruleAudits.map((audit) => {
            const Icon =
              audit.status === "pass"
                ? CheckCircle2
                : audit.status === "warning"
                  ? AlertTriangle
                  : XCircle;
            return (
              <div
                key={audit.code}
                className={cn(
                  "flex items-start gap-2.5 rounded-xl border p-3 text-xs",
                  audit.status === "pass"
                    ? "border-primary/35 bg-primary/8"
                    : audit.status === "warning"
                      ? "border-quaternary/45 bg-quaternary/10"
                      : "border-tertiary/50 bg-tertiary/10",
                )}
              >
                <Icon
                  className={cn(
                    "mt-0.5 size-4 shrink-0",
                    audit.status === "pass"
                      ? "text-primary"
                      : audit.status === "warning"
                        ? "text-quaternary"
                        : "text-tertiary",
                  )}
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <p className="font-heading text-[11px] font-black uppercase tracking-wider text-foreground">
                    {audit.label}
                  </p>
                  <p className="mt-0.5 font-sans text-[11px] leading-snug text-muted-foreground">
                    {audit.detail}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Grade de Elencos Sorteados */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3 md:group-data-[state=expanded]/sidebar-wrapper:grid-cols-1 lg:group-data-[state=expanded]/sidebar-wrapper:grid-cols-2 2xl:group-data-[state=expanded]/sidebar-wrapper:grid-cols-3">
        {simulation.clubResults.map((clubResult) => {
          const isUserClub = roomState.clubs.some(
            (c) => c.id === clubResult.club.id && c.isUserClub,
          );
          const sortedPlayers = [...clubResult.players].sort(
            (a, b) => b.player.overall - a.player.overall,
          );

          return (
            <article
              key={clubResult.club.id}
              className={cn(
                "flex flex-col overflow-hidden rounded-2xl border bg-bento-card",
                isUserClub
                  ? "border-primary/55 shadow-[0_0_18px_color-mix(in_srgb,var(--primary)_12%,transparent)]"
                  : "border-border/80",
              )}
            >
              <div className="flex items-center justify-between gap-2 border-b border-border/70 bg-card/55 px-4 py-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-heading text-xs font-black uppercase tracking-wider text-foreground">
                      {clubResult.club.name}
                    </span>
                    {isUserClub && (
                      <span className="rounded-sm bg-primary/20 px-1.5 py-0.5 font-heading text-[9px] font-bold uppercase text-primary">
                        Você
                      </span>
                    )}
                  </div>
                  {/* Regra: SQD-OVR-01 / T01-07 — rótulo padronizado "Top 11" em 1 casa decimal */}
                  <p className="font-mono text-[10px] text-muted-foreground tabular-nums">
                    {clubResult.players.length} atletas • Top 11:{" "}
                    {formatOvrAverage(clubResult.startingElevenAvgOvr)}
                  </p>
                </div>

                <div className="flex flex-col items-end tabular-nums">
                  <span className="font-heading text-lg font-black text-primary">
                    {formatOvrAverage(clubResult.averageOvr)}
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono text-[9px] text-muted-foreground">
                    <ShieldCheck
                      className={cn(
                        "size-3",
                        clubResult.allRulesSatisfied
                          ? "text-primary"
                          : "text-tertiary",
                      )}
                      aria-hidden="true"
                    />
                    <span>OVR Médio</span>
                  </span>
                </div>
              </div>

              <ul className="divide-y divide-border/50 px-4 py-2">
                {sortedPlayers.slice(0, 6).map((entry) => {
                  const posStyle = getPlayerPositionStyle(entry.player.position);
                  return (
                    <li
                      key={entry.player.id}
                      className="flex items-center justify-between gap-2 py-1.5 text-xs"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className={cn(
                            "w-9 shrink-0 rounded-sm border px-1 py-0.5 text-center font-heading text-[9px] font-bold uppercase",
                            posStyle.bg,
                            posStyle.border,
                            posStyle.text,
                          )}
                        >
                          {entry.player.position}
                        </span>
                        <span className="truncate font-sans font-medium text-foreground">
                          {entry.player.name}
                        </span>
                      </div>
                      <span
                        className={cn(
                          "shrink-0 font-heading text-xs font-black tabular-nums",
                          getRatingTextColor(entry.player.overall),
                        )}
                      >
                        {entry.player.overall}
                      </span>
                    </li>
                  );
                })}
                {sortedPlayers.length > 6 && (
                  <li className="py-1.5 text-center font-mono text-[10px] text-muted-foreground">
                    +{sortedPlayers.length - 6} atleta(s) no elenco
                  </li>
                )}
              </ul>
            </article>
          );
        })}
      </div>
    </div>
  );
}
