"use client";

import Link from "next/link";
import { ArrowRight, Snowflake, Trophy } from "lucide-react";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@repo/ui/components/ui/avatar";
import { cn } from "@repo/ui/lib/utils";
import type { DashboardDivisionSummary } from "../../../types/federation-dashboard";
import { getSafeImageUrl } from "../federations/_components/federation-types";
import type { UserFederationClubSummary } from "../federations/_shared/user-memberships";
import { resolveDashboardStandingRowZone } from "./active-federation-dashboard-utils";

interface FederationStandingsCardProps {
  federationId: string;
  seasonLabel: string;
  divisions: readonly DashboardDivisionSummary[];
  selectedDivisionId: string | null;
  onSelectDivision: (divisionId: string) => void;
  standings: readonly UserFederationClubSummary[];
  userClubId: string | null;
  isLiveDraftPending: boolean;
}

export function FederationStandingsCard({
  federationId,
  seasonLabel,
  divisions,
  selectedDivisionId,
  onSelectDivision,
  standings,
  userClubId,
  isLiveDraftPending,
}: FederationStandingsCardProps) {
  const activeDivision =
    divisions.find((div) => div.id === selectedDivisionId) ??
    divisions[0] ??
    null;

  // Fallback defensivo: caso os dados tragam posições repetidas na mesma divisão, exibe o índice ordenado 1..N
  const positionsSeen = new Set<number>();
  let hasDuplicateStandingPositions = false;
  for (const club of standings) {
    if (club.standing) {
      if (positionsSeen.has(club.standing.position)) {
        hasDuplicateStandingPositions = true;
        break;
      }
      positionsSeen.add(club.standing.position);
    }
  }

  const hasKnockoutZone =
    activeDivision?.format === "points_knockout" &&
    (activeDivision.knockoutQualifiers ?? 0) > 0;
  const hasPromotionZone = (activeDivision?.promotionSlots ?? 0) > 0;
  const hasRelegationZone = (activeDivision?.relegationSlots ?? 0) > 0;
  const hasAnyZoneLegend =
    hasKnockoutZone || hasPromotionZone || hasRelegationZone;

  return (
    <section
      aria-label="Classificação da federação"
      className="overflow-hidden rounded-2xl border border-border/80 bg-bento-card"
    >
      <div className="flex flex-col gap-3 border-b border-border/70 bg-card/55 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <Trophy className="size-4 text-secondary" aria-hidden="true" />
            <h2 className="font-heading text-sm font-black uppercase tracking-widest text-foreground">
              Tabela &amp; Clubes da Divisão
            </h2>
          </div>
          <p className="font-sans text-xs text-muted-foreground">
            {activeDivision ? activeDivision.name : "Classificação Geral"} •{" "}
            {seasonLabel}
            {activeDivision?.totalRounds
              ? ` • ${activeDivision.totalRounds} rodadas`
              : ""}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="w-fit rounded-sm border border-border/70 bg-background/60 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tabular-nums text-muted-foreground">
            {standings.length} clubes
          </span>
          <Link
            href={
              activeDivision
                ? `/app/federations/${federationId}/standings?competition=${encodeURIComponent(activeDivision.id)}`
                : `/app/federations/${federationId}/standings`
            }
            className="inline-flex items-center gap-1 rounded-md border border-primary/40 bg-primary/10 px-2.5 py-1 font-heading text-[10px] font-bold uppercase tracking-widest text-primary transition-colors hover:bg-primary/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span>Classificação Completa</span>
            <ArrowRight className="size-3" aria-hidden="true" />
          </Link>
        </div>
      </div>

      {/* Seletor de divisões quando a federação tem múltiplas divisões */}
      {divisions.length > 1 && (
        <div
          role="group"
          aria-label="Selecionar divisão"
          className="flex flex-wrap items-center gap-1.5 border-b border-border/60 bg-background/45 px-5 py-2.5"
        >
          {divisions.map((division) => {
            const isSelected = division.id === activeDivision?.id;
            return (
              <button
                key={division.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => onSelectDivision(division.id)}
                className={cn(
                  "cursor-pointer rounded-md border px-2.5 py-1 font-heading text-[10px] font-bold uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  isSelected
                    ? "border-primary/55 bg-primary/15 text-primary"
                    : "border-border/70 bg-card/60 text-muted-foreground hover:text-foreground",
                )}
              >
                {division.name}
              </button>
            );
          })}
        </div>
      )}

      {standings.length === 0 ? (
        <div className="px-5 py-10 text-center">
          <p className="font-sans text-xs text-muted-foreground">
            Nenhum clube listado nesta divisão ainda.
          </p>
        </div>
      ) : (
        <>
          <div
            role="region"
            tabIndex={0}
            aria-label={`Tabela de classificação de ${activeDivision?.name ?? "classificação geral"}`}
            className="overflow-x-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
          >
            <table className="w-full min-w-[540px] text-left text-xs">
              <thead>
                <tr className="border-b border-border/70 bg-background/55 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                  <th scope="col" className="w-12 px-4 py-3 text-center">
                    #
                  </th>
                  <th scope="col" className="px-3 py-3">
                    Clube
                  </th>
                  <th scope="col" className="px-3 py-3">
                    Técnico
                  </th>
                  <th scope="col" className="px-3 py-3 text-center">
                    J
                  </th>
                  <th scope="col" className="px-3 py-3 text-center">
                    V-E-D
                  </th>
                  <th scope="col" className="px-3 py-3 text-center">
                    OVR
                  </th>
                  <th scope="col" className="px-4 py-3 text-right">
                    PTS
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/55 tabular-nums">
                {standings.map((item, index) => {
                  const isUserClub = userClubId === item.id;
                  const safeLogo = getSafeImageUrl(item.logoUrl);
                  const rankNumber =
                    !hasDuplicateStandingPositions && item.standing
                      ? item.standing.position
                      : index + 1;

                  // Regra: CMP-FMT-01, CMP-ZON-01 (A02-12) — zonas reais configuradas na divisão
                  const rowZone = resolveDashboardStandingRowZone({
                    rankNumber,
                    totalClubs: standings.length,
                    division: activeDivision,
                  });

                  const rankBadgeClass =
                    rowZone === "knockout"
                      ? "bg-quaternary/18 text-quaternary"
                      : rowZone === "promotion"
                        ? "bg-primary/15 text-primary"
                        : rowZone === "relegation"
                          ? "bg-tertiary/15 text-tertiary"
                          : "text-muted-foreground";

                  const rowZoneLabel =
                    rowZone === "knockout"
                      ? "Zona de classificação ao Mata-Mata Final"
                      : rowZone === "promotion"
                        ? "Zona de acesso direto"
                        : rowZone === "relegation"
                          ? "Zona de rebaixamento"
                          : null;

                  return (
                    <tr
                      key={item.id}
                      className={cn(
                        "transition-colors hover:bg-card/50",
                        isUserClub && "bg-primary/10",
                      )}
                    >
                      <td className="px-4 py-2.5 text-center">
                        <span
                          title={rowZoneLabel ?? undefined}
                          className={cn(
                            "inline-flex size-6 items-center justify-center rounded-sm font-heading text-[11px] font-black",
                            rankBadgeClass,
                          )}
                        >
                          {rankNumber}
                          {rowZoneLabel && (
                            <span className="sr-only"> — {rowZoneLabel}</span>
                          )}
                        </span>
                      </td>

                      <td className="px-3 py-2.5">
                        <div className="flex items-center gap-2.5">
                          <Avatar className="size-7 shrink-0 rounded-md border border-border/80 bg-background">
                            {safeLogo && (
                              <AvatarImage
                                src={safeLogo}
                                alt={`Escudo de ${item.name}`}
                                className="object-contain p-0.5"
                              />
                            )}
                            <AvatarFallback className="rounded-md bg-card font-heading text-[9px] font-black text-primary">
                              {item.abbreviation}
                            </AvatarFallback>
                          </Avatar>

                          <span className="truncate font-heading font-bold uppercase text-foreground">
                            {item.name}
                          </span>

                          {isUserClub && (
                            <span className="shrink-0 rounded-sm border border-primary/45 bg-primary/15 px-1.5 py-0.25 font-heading text-[9px] font-bold uppercase tracking-widest text-primary">
                              Você
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="px-3 py-2.5">
                        {item.managerName ? (
                          <span className="font-sans text-muted-foreground">
                            {item.managerName}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 font-heading text-[10px] font-bold uppercase tracking-wider text-secondary">
                            {item.isEconomyFrozen && (
                              <Snowflake
                                className="size-3"
                                aria-hidden="true"
                              />
                            )}
                            <span>Vago</span>
                          </span>
                        )}
                      </td>

                      <td className="px-3 py-2.5 text-center font-mono text-muted-foreground">
                        {item.standing?.played ?? "—"}
                      </td>

                      <td className="px-3 py-2.5 text-center font-mono text-muted-foreground">
                        {item.standing
                          ? `${item.standing.wins}-${item.standing.draws}-${item.standing.losses}`
                          : "—"}
                      </td>

                      <td className="px-3 py-2.5 text-center font-heading font-bold text-foreground">
                        {isLiveDraftPending
                          ? "—"
                          : (item.averageOvr?.toFixed(1) ?? "—")}
                      </td>

                      <td className="px-4 py-2.5 text-right font-heading text-sm font-black text-primary">
                        {item.standing ? item.standing.points : "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {hasAnyZoneLegend && (
            <div className="flex flex-wrap items-center gap-3 border-t border-border/60 bg-background/40 px-5 py-2.5 font-heading text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              {hasKnockoutZone && (
                <span className="inline-flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className="size-2 rounded-xs bg-quaternary"
                  />
                  <span>
                    Mata-Mata Final (Top {activeDivision?.knockoutQualifiers})
                  </span>
                </span>
              )}
              {hasPromotionZone && (
                <span className="inline-flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className="size-2 rounded-xs bg-primary"
                  />
                  <span>Acesso Direto ({activeDivision?.promotionSlots})</span>
                </span>
              )}
              {hasRelegationZone && (
                <span className="inline-flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className="size-2 rounded-xs bg-tertiary"
                  />
                  <span>Rebaixamento ({activeDivision?.relegationSlots})</span>
                </span>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}
