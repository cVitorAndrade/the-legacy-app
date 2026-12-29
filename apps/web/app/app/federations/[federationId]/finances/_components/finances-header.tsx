"use client";

import { useRef, type KeyboardEvent } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Banknote,
  Building2,
  Calculator,
  Calendar,
  Coins,
  Eye,
  Gavel,
  Landmark,
  LayoutDashboard,
  Lock,
  Plus,
  ReceiptText,
  Shirt,
  TrendingUp,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@repo/ui/components/ui/avatar";
import { Button } from "@repo/ui/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@repo/ui/components/ui/select";
import { cn } from "@repo/ui/lib/utils";
import { useActiveFederation } from "../../../../../../components/active-federation-provider";
import type {
  FederationFinancesOverviewApiResponse,
  FinanceSeasonOptionApi,
  LeagueClubFinanceRowApi,
} from "../../../../../../lib/finances.api";
import {
  getFederationInitials,
  getSafeImageUrl,
} from "../../../_components/federation-types";
import type { FinanceRole } from "../../../../../../types/finances";
import {
  FINANCE_VIEW_DESCRIPTORS,
  formatFinanceCompact,
  resolvePolicySalaryCapAmount,
  type ClubFinanceState,
  type ClubPayrollSummary,
  type FederationFinancePolicy,
  type FinanceViewTab,
  type LedgerBalanceSummary,
} from "./finance-engine";
import type { ActiveInspectedClubInfo } from "./use-federation-finances";

const TAB_ICONS: Record<FinanceViewTab, LucideIcon> = {
  overview: TrendingUp,
  ledger: ReceiptText,
  payroll: Banknote,
  simulator: Calculator,
  league: Building2,
};

interface FinancesHeaderProps {
  federation: FederationFinancesOverviewApiResponse["federation"];
  seasons: FinanceSeasonOptionApi[];
  selectedSeasonId: string | null;
  onSelectSeason: (seasonId: string | null) => void;
  activeSeasonName: string;
  isSeasonFinished?: boolean;
  inspectableClubs: LeagueClubFinanceRowApi[];
  totalClubsCount: number;
  activeClub: ActiveInspectedClubInfo | null;
  selectedClubId: string | null;
  onSelectClub: (clubId: string) => void;
  viewerRole: FinanceRole;
  viewerClubId: string | null;
  isViewingOtherClub: boolean;
  policy: FederationFinancePolicy;
  financeState: ClubFinanceState | null;
  balances: LedgerBalanceSummary | null;
  payroll: ClubPayrollSummary | null;
  totalFilteredCount?: number;
  hasActiveLedgerFilters?: boolean;
  activeTab: FinanceViewTab;
  onSelectTab: (tab: FinanceViewTab) => void;
  hasLedgerError?: boolean;
  isDraftLocked: boolean;
  canWriteTreasury: boolean;
  isEconomyFrozen: boolean;
  isMutating: boolean;
  onOpenAdjustmentDialog: () => void;
  onOpenPayrollDialog: () => void;
}

export function FinancesHeader({
  federation,
  seasons,
  selectedSeasonId,
  onSelectSeason,
  activeSeasonName,
  isSeasonFinished = false,
  inspectableClubs,
  totalClubsCount,
  activeClub,
  selectedClubId,
  onSelectClub,
  viewerRole,
  viewerClubId,
  isViewingOtherClub,
  policy,
  financeState,
  balances,
  payroll,
  totalFilteredCount = 0,
  hasActiveLedgerFilters = false,
  activeTab,
  onSelectTab,
  hasLedgerError = false,
  isDraftLocked,
  canWriteTreasury,
  isEconomyFrozen,
  isMutating,
  onOpenAdjustmentDialog,
  onOpenPayrollDialog,
}: FinancesHeaderProps) {
  const { selectFederation } = useActiveFederation();
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const safeAvatarUrl = getSafeImageUrl(
    activeClub?.logoUrl || federation.logoUrl || undefined,
  );
  const effectiveSalaryCap = resolvePolicySalaryCapAmount(policy);
  const avatarFallback = activeClub
    ? activeClub.abbreviation
    : getFederationInitials(federation.name);

  const canOperateAdjustment =
    canWriteTreasury &&
    policy.economyEnabled &&
    policy.manualAdminAdjustmentEnabled &&
    !isDraftLocked &&
    !isSeasonFinished &&
    !isEconomyFrozen &&
    Boolean(activeClub && financeState);

  const canBillPayroll =
    canWriteTreasury &&
    policy.economyEnabled &&
    !isDraftLocked &&
    !isSeasonFinished &&
    (policy.salariesEnabled ||
      policy.fixedRoundRevenueEnabled ||
      policy.negativeBalanceRoundFineEnabled);

  const showClubSelector = inspectableClubs.length > 1;
  const showSeasonSelector = seasons.length > 1;

  const squadHref =
    activeClub && isViewingOtherClub
      ? `/app/federations/${federation.id}/squad?club=${encodeURIComponent(activeClub.id)}`
      : `/app/federations/${federation.id}/squad`;

  const handleTabKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) => {
    const total = FINANCE_VIEW_DESCRIPTORS.length;
    let nextIndex: number | null = null;
    if (event.key === "ArrowRight") {
      nextIndex = (index + 1) % total;
    } else if (event.key === "ArrowLeft") {
      nextIndex = (index - 1 + total) % total;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = total - 1;
    }

    if (nextIndex !== null) {
      event.preventDefault();
      const target = FINANCE_VIEW_DESCRIPTORS[nextIndex];
      if (target) {
        onSelectTab(target.key);
        tabRefs.current[nextIndex]?.focus();
      }
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Breadcrumb + atalhos */}
      <nav
        aria-label="Navegação da federação"
        className="flex flex-wrap items-center justify-between gap-3"
      >
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <Link
            href="/app/federations"
            className="inline-flex items-center gap-1.5 font-heading font-bold uppercase tracking-wider text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            <span>Federações</span>
          </Link>
          <span aria-hidden="true">/</span>
          <button
            type="button"
            onClick={() =>
              selectFederation(federation.id, {
                navigateTo: "dashboard",
              })
            }
            className="cursor-pointer font-heading font-bold uppercase tracking-wider text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {federation.name}
          </button>
          <span aria-hidden="true">/</span>
          <span
            aria-current="page"
            className="font-heading font-bold uppercase tracking-wider text-primary"
          >
            Gestão Financeira
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            asChild
            variant="outline"
            size="sm"
            className="h-8 gap-1.5 border-border/80 bg-bento-card px-3 font-heading text-[10px] font-bold uppercase tracking-widest text-foreground hover:border-primary/50 hover:bg-card hover:text-primary"
          >
            <Link href={squadHref}>
              <Shirt className="size-3.5 text-primary" aria-hidden="true" />
              <span>Elenco</span>
            </Link>
          </Button>
          <Button
            asChild
            variant="outline"
            size="sm"
            className="h-8 gap-1.5 border-border/80 bg-bento-card px-3 font-heading text-[10px] font-bold uppercase tracking-widest text-foreground hover:border-secondary/50 hover:bg-card hover:text-secondary"
          >
            <Link href={`/app/federations/${federation.id}/market`}>
              <Gavel className="size-3.5 text-secondary" aria-hidden="true" />
              <span>Mercado</span>
            </Link>
          </Button>
          <Button
            asChild
            variant="outline"
            size="sm"
            className="h-8 gap-1.5 border-border/80 bg-bento-card px-3 font-heading text-[10px] font-bold uppercase tracking-widest text-foreground hover:border-primary/45 hover:bg-card hover:text-primary"
          >
            <Link href="/app">
              <LayoutDashboard
                className="size-3.5 text-primary"
                aria-hidden="true"
              />
              <span>Painel</span>
            </Link>
          </Button>
        </div>
      </nav>

      {/* Cabeçalho Hero da Tesouraria */}
      <header className="relative overflow-hidden rounded-2xl border border-border/85 bg-bento-card shadow-2xl">
        <div
          aria-hidden="true"
          className="h-1 w-full bg-linear-to-r from-primary via-secondary to-quaternary/80"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-14 -top-14 size-64 rounded-full bg-primary/10 blur-3xl"
        />

        <div className="relative z-10 flex flex-col gap-4 p-5 sm:p-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div className="flex min-w-0 items-start gap-3.5 sm:gap-4">
              <Avatar className="size-14 shrink-0 rounded-xl border border-primary/40 bg-card shadow-lg sm:size-16">
                {safeAvatarUrl && (
                  <AvatarImage
                    src={safeAvatarUrl}
                    alt={
                      activeClub
                        ? `Escudo de ${activeClub.name}`
                        : `Escudo de ${federation.name}`
                    }
                    className={
                      activeClub ? "object-contain p-1.5" : "object-cover"
                    }
                  />
                )}
                <AvatarFallback className="rounded-xl bg-primary/12 font-heading text-base font-black uppercase text-primary">
                  {avatarFallback}
                </AvatarFallback>
              </Avatar>

              <div className="min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-sm border px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest tabular-nums",
                      !policy.economyEnabled
                        ? "border-border/80 bg-muted/70 text-muted-foreground"
                        : isSeasonFinished
                          ? "border-border/80 bg-muted/70 text-muted-foreground"
                          : isEconomyFrozen
                            ? "border-quaternary/45 bg-quaternary/12 text-quaternary"
                            : isDraftLocked
                              ? "border-secondary/45 bg-secondary/12 text-secondary"
                              : "border-primary/40 bg-primary/12 text-primary",
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        "size-1.5 rounded-full motion-safe:animate-pulse",
                        !policy.economyEnabled || isSeasonFinished
                          ? "bg-muted-foreground"
                          : isEconomyFrozen
                            ? "bg-quaternary"
                            : isDraftLocked
                              ? "bg-secondary"
                              : "bg-primary",
                      )}
                    />
                    <span>
                      {!policy.economyEnabled
                        ? "Sem Economia Ativa"
                        : isSeasonFinished
                          ? "Temporada Encerrada • Leitura"
                          : isEconomyFrozen
                            ? "Economia Congelada"
                            : isDraftLocked
                              ? "Pré-Temporada • Draft Pendente"
                              : `Ledger Ativo • Rodada ${financeState?.currentRoundNumber ?? 0}/${policy.totalSeasonRounds}`}
                    </span>
                  </span>

                  <span className="rounded-sm border border-border/80 bg-background/75 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest text-foreground">
                    {activeSeasonName}
                  </span>

                  <span className="inline-flex items-center gap-1 rounded-sm border border-border/80 bg-background/75 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                    <Landmark
                      className="size-3 text-secondary"
                      aria-hidden="true"
                    />
                    <span>{policy.economyModelLabel}</span>
                  </span>

                  {balances?.integrityVerified && (
                    <span className="inline-flex items-center gap-1 rounded-sm border border-primary/30 bg-background/75 px-2 py-0.5 font-mono text-[10px] font-semibold text-primary">
                      <Lock className="size-2.5" aria-hidden="true" />
                      <span>Append-Only</span>
                    </span>
                  )}

                  {viewerRole === "commissioner" && (
                    <span className="inline-flex items-center gap-1 rounded-sm border border-secondary/40 bg-secondary/12 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-wider text-secondary">
                      <Eye className="size-2.5" aria-hidden="true" />
                      <span>
                        Comissário •{" "}
                        {policy.balanceVisibility === "club_and_admins"
                          ? "Somente Próprio Clube"
                          : "Somente Leitura"}
                      </span>
                    </span>
                  )}
                </div>

                <h1 className="font-heading text-3xl font-black uppercase leading-none tracking-tighter text-foreground sm:text-4xl">
                  Gestão{" "}
                  <span className="text-accent-foreground drop-shadow-[0_0_8px_color-mix(in_srgb,var(--primary)_55%,transparent)]">
                    Financeira
                  </span>
                </h1>

                <p className="max-w-2xl font-sans text-xs leading-relaxed text-muted-foreground sm:text-sm">
                  {activeClub ? (
                    <>
                      Tesouraria oficial do{" "}
                      <strong className="text-foreground">
                        {activeClub.name}
                      </strong>
                      : acompanhe o livro-razão imutável, controle de folha e
                      teto salarial, simulador de mercado e projeção da
                      temporada.
                    </>
                  ) : (
                    <>
                      Panorama financeiro, regras econômicas e tesouraria
                      oficial da federação{" "}
                      <strong className="text-foreground">
                        {federation.name}
                      </strong>
                      .
                    </>
                  )}
                </p>
              </div>
            </div>

            {/* Pílulas de Telemetria + Ações de Tesouraria (owner/admin) */}
            <div className="flex shrink-0 flex-col items-start gap-2 lg:items-end">
              {balances && payroll && (
                <div className="flex flex-wrap gap-1.5 lg:justify-end">
                  <span className="inline-flex items-center gap-1 rounded-md border border-primary/40 bg-primary/10 px-2.5 py-1 font-mono text-[10px] font-bold text-primary tabular-nums">
                    <Coins className="size-3" aria-hidden="true" />
                    <span>
                      Livre{" "}
                      {formatFinanceCompact(
                        balances.availableBalance,
                        policy.currencySymbol,
                      )}
                    </span>
                  </span>

                  {balances.escrowReserved > 0 && (
                    <span className="inline-flex items-center gap-1 rounded-md border border-quaternary/45 bg-quaternary/10 px-2.5 py-1 font-mono text-[10px] font-bold text-quaternary tabular-nums">
                      <Lock className="size-3" aria-hidden="true" />
                      <span>
                        Escrow{" "}
                        {formatFinanceCompact(
                          balances.escrowReserved,
                          policy.currencySymbol,
                        )}
                      </span>
                    </span>
                  )}

                  {policy.salariesEnabled && (
                    <span
                      className={cn(
                        "inline-flex items-center gap-1 rounded-md border px-2.5 py-1 font-mono text-[10px] font-semibold tabular-nums",
                        payroll.isOverSalaryCap
                          ? "border-tertiary/55 bg-tertiary/12 text-tertiary"
                          : "border-border/80 bg-background/75 text-muted-foreground",
                      )}
                    >
                      <Wallet
                        className={cn(
                          "size-3",
                          payroll.isOverSalaryCap
                            ? "text-tertiary"
                            : "text-secondary",
                        )}
                        aria-hidden="true"
                      />
                      <span>
                        Folha{" "}
                        {formatFinanceCompact(
                          payroll.totalRoundSalary,
                          policy.currencySymbol,
                        )}
                        /rod.
                        {effectiveSalaryCap !== null
                          ? ` (${payroll.salaryCapUsagePercent}%)`
                          : ""}
                      </span>
                    </span>
                  )}
                </div>
              )}

              {(canOperateAdjustment || canBillPayroll) && (
                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  {canOperateAdjustment && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={isMutating}
                      onClick={onOpenAdjustmentDialog}
                      className="h-8 cursor-pointer gap-1.5 border-quaternary/50 bg-quaternary/10 px-3 font-heading text-[10px] font-bold uppercase tracking-widest text-quaternary hover:bg-quaternary/20 hover:text-quaternary"
                    >
                      <Plus className="size-3.5" aria-hidden="true" />
                      <span>Lançamento Manual</span>
                    </Button>
                  )}

                  {canBillPayroll && (
                    <Button
                      type="button"
                      size="sm"
                      disabled={isMutating}
                      onClick={onOpenPayrollDialog}
                      className="h-8 cursor-pointer gap-1.5 bg-primary px-3 font-heading text-[10px] font-black uppercase tracking-widest text-primary-foreground shadow-[0_0_16px_color-mix(in_srgb,var(--primary)_24%,transparent)] hover:bg-primary/90 hover:text-primary-foreground"
                    >
                      <Banknote className="size-3.5" aria-hidden="true" />
                      <span>Cobrar Folha</span>
                    </Button>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Seletores de Clube Inspecionado + Temporada (FIN-LED-08) */}
          {(showClubSelector || showSeasonSelector || isViewingOtherClub) &&
            policy.economyEnabled && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/75 bg-background/60 px-3.5 py-2.5">
                <div className="flex flex-wrap items-center gap-3">
                  {showClubSelector && (
                    <div className="flex items-center gap-2">
                      <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                        Clube:
                      </span>
                      <Select
                        value={selectedClubId ?? ""}
                        onValueChange={onSelectClub}
                      >
                        <SelectTrigger
                          aria-label="Selecionar clube para inspecionar finanças"
                          className="h-8 min-w-[210px] border-border/80 bg-card text-xs font-medium"
                        >
                          <SelectValue placeholder="Selecione um clube" />
                        </SelectTrigger>
                        <SelectContent className="border-border/85 bg-popover text-popover-foreground">
                          {inspectableClubs.map((club) => (
                            <SelectItem key={club.clubId} value={club.clubId}>
                              {club.clubName} ({club.divisionName})
                              {club.isCurrentUserClub ? " • Seu Clube" : ""}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}

                  {showSeasonSelector && (
                    <div className="flex items-center gap-2">
                      <Calendar
                        className="size-3.5 text-secondary"
                        aria-hidden="true"
                      />
                      <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                        Temporada:
                      </span>
                      <Select
                        value={selectedSeasonId ?? "all"}
                        onValueChange={(value) =>
                          onSelectSeason(value === "all" ? null : value)
                        }
                      >
                        <SelectTrigger
                          aria-label="Filtrar lançamentos por temporada"
                          className="h-8 min-w-[180px] border-border/80 bg-card text-xs font-medium"
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="border-border/85 bg-popover text-popover-foreground">
                          <SelectItem value="all">
                            Histórico Contínuo (Todas)
                          </SelectItem>
                          {seasons.map((season) => (
                            <SelectItem key={season.id} value={season.id}>
                              T{season.number} • {season.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                </div>

                {isViewingOtherClub && viewerClubId && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => onSelectClub(viewerClubId)}
                    className="h-7 cursor-pointer border-primary/45 bg-primary/10 px-2.5 font-heading text-[10px] font-bold uppercase tracking-wider text-primary hover:bg-primary/20 hover:text-primary"
                  >
                    Voltar ao Meu Clube
                  </Button>
                )}
              </div>
            )}

          {/* Barra de Abas */}
          {policy.economyEnabled &&
            !isDraftLocked &&
            !hasLedgerError &&
            activeClub && (
              <div className="flex flex-col gap-3 border-t border-border/70 pt-3.5 sm:flex-row sm:items-center sm:justify-between">
                <div
                  role="tablist"
                  aria-label="Visões da Gestão Financeira"
                  className="flex flex-wrap items-center gap-2"
                >
                  {FINANCE_VIEW_DESCRIPTORS.map((item, idx) => {
                    const Icon = TAB_ICONS[item.key];
                    const isActive = activeTab === item.key;
                    // Regra: A15-15 — badge do Extrato reflete exatamente o escopo filtrado/temporada selecionada
                    const periodEntriesCount = balances?.entriesCount ?? 0;
                    const badgeValue =
                      item.key === "ledger"
                        ? hasActiveLedgerFilters
                          ? `${totalFilteredCount}/${periodEntriesCount}`
                          : String(periodEntriesCount)
                        : item.key === "payroll"
                          ? `${payroll?.totalPlayersCount ?? 0}`
                          : item.key === "league"
                            ? String(totalClubsCount)
                            : null;

                    return (
                      <button
                        key={item.key}
                        ref={(el) => {
                          tabRefs.current[idx] = el;
                        }}
                        id={`finances-tab-${item.key}`}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        aria-controls={`finances-tabpanel-${item.key}`}
                        tabIndex={isActive ? 0 : -1}
                        onKeyDown={(e) => handleTabKeyDown(e, idx)}
                        onClick={() => onSelectTab(item.key)}
                        className={cn(
                          "inline-flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                          isActive
                            ? item.key === "overview"
                              ? "border-primary/65 bg-primary/14 text-foreground shadow-[0_0_16px_color-mix(in_srgb,var(--primary)_18%,transparent)]"
                              : item.key === "ledger"
                                ? "border-secondary/65 bg-secondary/14 text-foreground shadow-[0_0_16px_color-mix(in_srgb,var(--secondary)_18%,transparent)]"
                                : item.key === "payroll"
                                  ? "border-quaternary/65 bg-quaternary/14 text-foreground shadow-[0_0_16px_color-mix(in_srgb,var(--quaternary)_18%,transparent)]"
                                  : item.key === "simulator"
                                    ? "border-primary/65 bg-primary/14 text-foreground shadow-[0_0_16px_color-mix(in_srgb,var(--primary)_18%,transparent)]"
                                    : "border-secondary/65 bg-secondary/14 text-foreground shadow-[0_0_16px_color-mix(in_srgb,var(--secondary)_18%,transparent)]"
                            : "border-border/75 bg-background/65 text-muted-foreground hover:border-border hover:bg-card hover:text-foreground",
                        )}
                      >
                        <Icon
                          className={cn(
                            "size-4",
                            isActive
                              ? item.key === "payroll"
                                ? "text-quaternary"
                                : item.key === "ledger" || item.key === "league"
                                  ? "text-secondary"
                                  : "text-primary"
                              : "text-muted-foreground",
                          )}
                          aria-hidden="true"
                        />
                        <span className="font-heading text-[11px] font-black uppercase tracking-wider">
                          {item.label}
                        </span>
                        {badgeValue && (
                          <span
                            className={cn(
                              "rounded-sm border px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums",
                              isActive
                                ? item.key === "payroll"
                                  ? "border-quaternary/45 bg-quaternary/18 text-quaternary"
                                  : "border-secondary/45 bg-secondary/18 text-secondary"
                                : "border-border/80 bg-card text-muted-foreground",
                            )}
                          >
                            {badgeValue}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {balances && (
                  <div className="hidden items-center gap-2 font-mono text-[10px] font-bold text-muted-foreground xl:flex tabular-nums">
                    <span>Checksum</span>
                    <span className="rounded-sm border border-border/75 bg-background/75 px-2 py-0.5 text-primary">
                      {balances.ledgerChecksum}
                    </span>
                  </div>
                )}
              </div>
            )}
        </div>
      </header>
    </div>
  );
}
