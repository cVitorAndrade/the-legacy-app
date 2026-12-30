"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Eye,
  Lock,
  Search,
  Star,
  Tag,
  TrendingUp,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { Input } from "@repo/ui/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@repo/ui/components/ui/select";
import { cn } from "@repo/ui/lib/utils";
import {
  getPlayerPositionStyle,
  getRatingTextColor,
} from "../../../../../../lib/utils";
import type { PositionCategory } from "../../../../../../types/players";
import type { TransferWindowRegime } from "../../../../../../types/squad";
import {
  formatOverallDecimal,
  formatSquadCurrency,
  resolvePlayerListingLockReason,
  type PitchSlotAssignment,
  type SquadKpiSummary,
  type SquadPlayer,
  type TransferListingStatus,
} from "./squad-engine";

interface SquadContractsViewProps {
  players: SquadPlayer[];
  currencySymbol: string;
  salariesEnabled: boolean;
  ovrReferenceValueEnabled: boolean;
  loansEnabled: boolean;
  windowRegime: TransferWindowRegime;
  hasOpenEmergencyWindow: boolean;
  canListForSale: boolean;
  canListForLoan: boolean;
  clubIsEconomyFrozen: boolean;
  maxRosterSize: number;
  kpiSummary: SquadKpiSummary;
  starterSlotByPlayerId: Map<string, PitchSlotAssignment>;
  canManage: boolean;
  isSaving: boolean;
  onInspectPlayer: (playerId: string) => void;
  onUpdateTransferListing: (
    playerId: string,
    listing: TransferListingStatus,
  ) => void;
}

type TableFilterCategory = "ALL" | PositionCategory | "LISTED";
type ContractSortColumn =
  | "shirtNumber"
  | "name"
  | "overall"
  | "age"
  | "salary"
  | "acquiredPrice"
  | "marketValue";
type SortDirection = "asc" | "desc";

const DEFAULT_SORT_DIR: Readonly<Record<ContractSortColumn, SortDirection>> = {
  shirtNumber: "asc",
  name: "asc",
  overall: "desc",
  age: "asc",
  salary: "desc",
  acquiredPrice: "desc",
  marketValue: "desc",
};

export function SquadContractsView({
  players,
  currencySymbol,
  salariesEnabled,
  ovrReferenceValueEnabled,
  loansEnabled,
  windowRegime,
  hasOpenEmergencyWindow,
  canListForSale,
  canListForLoan,
  clubIsEconomyFrozen,
  maxRosterSize,
  kpiSummary,
  starterSlotByPlayerId,
  canManage,
  isSaving,
  onInspectPlayer,
  onUpdateTransferListing,
}: SquadContractsViewProps) {
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] =
    useState<TableFilterCategory>("ALL");
  const [sortBy, setSortBy] = useState<ContractSortColumn>("overall");
  const [sortDir, setSortDir] = useState<SortDirection>("desc");

  const handleToggleSort = (column: ContractSortColumn) => {
    if (sortBy === column) {
      setSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(column);
      setSortDir(DEFAULT_SORT_DIR[column]);
    }
  };

  const filteredPlayers = useMemo(() => {
    const query = search.trim().toLowerCase();
    const dir = sortDir === "asc" ? 1 : -1;
    return players
      .filter((player) => {
        if (categoryFilter === "LISTED") {
          if (player.transferListing === "none") return false;
        } else if (
          categoryFilter !== "ALL" &&
          player.positionCategory !== categoryFilter
        ) {
          return false;
        }
        if (!query) return true;
        return (
          player.name.toLowerCase().includes(query) ||
          player.position.toLowerCase().includes(query) ||
          player.nationality.toLowerCase().includes(query) ||
          String(player.shirtNumber) === query
        );
      })
      .sort((a, b) => {
        let cmp = 0;
        switch (sortBy) {
          case "shirtNumber":
            cmp = a.shirtNumber - b.shirtNumber;
            break;
          case "name":
            cmp = a.name.localeCompare(b.name, "pt-BR");
            break;
          case "overall":
            cmp = a.overall - b.overall;
            break;
          case "age":
            cmp = a.age - b.age;
            break;
          case "salary":
            cmp = a.effectivePayrollSalary - b.effectivePayrollSalary;
            break;
          case "acquiredPrice":
            cmp = a.acquiredPrice - b.acquiredPrice;
            break;
          case "marketValue": {
            const av = a.marketValue ?? -1;
            const bv = b.marketValue ?? -1;
            cmp = av - bv;
            break;
          }
        }
        if (cmp !== 0) return cmp * dir;
        return b.overall - a.overall || a.shirtNumber - b.shirtNumber;
      });
  }, [players, search, categoryFilter, sortBy, sortDir]);

  const showPes6SafeModeAlert = players.length >= 11 && players.length < 16;
  const showBelowElevenHint = players.length > 0 && players.length < 11;

  const marketValueCardLabel =
    kpiSummary.marketValueBasis === "acquired_cost"
      ? "Custo de Aquisição"
      : "Valor de Referência";

  const marketValueCardValue =
    kpiSummary.totalMarketValue !== null
      ? formatSquadCurrency(kpiSummary.totalMarketValue, currencySymbol)
      : "—";

  const marketValueBasisHint =
    kpiSummary.marketValueBasis === "acquired_cost"
      ? "Baseado no valor pago"
      : kpiSummary.marketValueBasis === "none" && !ovrReferenceValueEnabled
        ? "Tabela OVR desativada"
        : null;

  const renderSortIcon = (column: ContractSortColumn) => {
    if (sortBy !== column) {
      return (
        <ArrowUpDown
          className="size-3 shrink-0 opacity-45"
          aria-hidden="true"
        />
      );
    }
    return sortDir === "asc" ? (
      <ArrowUp className="size-3 shrink-0 text-primary" aria-hidden="true" />
    ) : (
      <ArrowDown className="size-3 shrink-0 text-primary" aria-hidden="true" />
    );
  };

  const getAriaSort = (
    column: ContractSortColumn,
  ): "ascending" | "descending" | "none" => {
    if (sortBy !== column) return "none";
    return sortDir === "asc" ? "ascending" : "descending";
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Alerta não bloqueante Modo Seguro PES 6 (11..15 atletas — A16-16, SQD-ELE-01) */}
      {showPes6SafeModeAlert && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-xl border border-quaternary/45 bg-quaternary/10 px-4 py-3 text-xs"
        >
          <AlertTriangle
            className="mt-0.5 size-4 shrink-0 text-quaternary"
            aria-hidden="true"
          />
          <div className="space-y-0.5">
            <p className="font-heading text-[11px] font-black uppercase tracking-wider text-quaternary">
              Modo Seguro PES 6 — Elenco Abaixo de 16 Atletas
            </p>
            <p className="font-sans text-muted-foreground">
              Este clube conta com{" "}
              <strong className="text-foreground">
                {players.length} atleta(s)
              </strong>
              . O mínimo operacional recomendado para exportação `.opt` no PES 6
              é de 16 atletas (11 titulares + 5 reservas). Considere reforçar o
              elenco na janela de mercado.
            </p>
          </div>
        </div>
      )}

      {showBelowElevenHint && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-xl border border-secondary/45 bg-secondary/10 px-4 py-3 text-xs"
        >
          <AlertTriangle
            className="mt-0.5 size-4 shrink-0 text-secondary"
            aria-hidden="true"
          />
          <p className="font-sans text-muted-foreground">
            Elenco em formação (
            <strong className="text-foreground">{players.length}/11</strong>{" "}
            atletas). A prancheta tática será desbloqueada assim que o clube
            atingir 11 jogadores registrados.
          </p>
        </div>
      )}

      {/* Faixa de KPIs Contratuais */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:group-data-[state=expanded]/sidebar-wrapper:grid-cols-2 xl:grid-cols-4 xl:group-data-[state=expanded]/sidebar-wrapper:grid-cols-4">
        <div className="rounded-2xl border border-border/80 bg-bento-card p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              Elenco Registrado
            </span>
            <Users className="size-4 text-primary" aria-hidden="true" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-heading text-3xl font-black leading-none tabular-nums text-foreground">
              {kpiSummary.totalPlayersCount}
            </span>
            <span className="font-mono text-xs text-muted-foreground tabular-nums">
              / {maxRosterSize} máx. (PES 6)
            </span>
          </div>
          <p className="mt-2 font-sans text-[11px] text-muted-foreground">
            {kpiSummary.filledStartersCount > 0
              ? `${kpiSummary.filledStartersCount} titulares • ${kpiSummary.benchCount} no banco`
              : `${kpiSummary.totalPlayersCount} registrado(s)`}
            {kpiSummary.onLoanCount > 0
              ? ` • ${kpiSummary.onLoanCount} emprestado(s)`
              : ""}
          </p>
        </div>

        <div className="rounded-2xl border border-border/80 bg-bento-card p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              Folha por Rodada
            </span>
            <Wallet className="size-4 text-quaternary" aria-hidden="true" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-heading text-2xl font-black leading-none tabular-nums text-foreground">
              {salariesEnabled
                ? formatSquadCurrency(kpiSummary.totalSalary, currencySymbol)
                : "Isento"}
            </span>
          </div>
          <p className="mt-2 font-sans text-[11px] text-muted-foreground">
            {salariesEnabled
              ? "Calculada com a política oficial de folha da federação"
              : "Salários desativados nesta temporada"}
          </p>
        </div>

        <div className="rounded-2xl border border-border/80 bg-bento-card p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              {marketValueCardLabel}
            </span>
            <TrendingUp className="size-4 text-secondary" aria-hidden="true" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-heading text-2xl font-black leading-none tabular-nums text-secondary">
              {marketValueCardValue}
            </span>
          </div>
          <p className="mt-2 font-sans text-[11px] text-muted-foreground tabular-nums">
            OVR médio {formatOverallDecimal(kpiSummary.averageSquadOverall)} •
            Idade {formatOverallDecimal(kpiSummary.averageAge)}a
            {marketValueBasisHint ? ` • ${marketValueBasisHint}` : ""}
          </p>
        </div>

        <div className="rounded-2xl border border-border/80 bg-bento-card p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              Vitrine de Mercado
            </span>
            <Tag className="size-4 text-quaternary" aria-hidden="true" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-heading text-3xl font-black leading-none tabular-nums text-foreground">
              {kpiSummary.listedForMarketCount}
            </span>
            <span className="font-mono text-xs text-muted-foreground">
              {kpiSummary.listedForSaleCount} venda ·{" "}
              {kpiSummary.listedForLoanCount} empr.
            </span>
          </div>
          <p className="mt-2 font-sans text-[11px] text-muted-foreground">
            {clubIsEconomyFrozen
              ? "Economia congelada (clube vago)"
              : windowRegime === "closed" && !hasOpenEmergencyWindow
                ? "Janela de mercado fechada nesta temporada"
                : !loansEnabled
                  ? "Somente venda ativa (empréstimos desativados)"
                  : "Disponíveis para propostas ou empréstimo na janela"}
          </p>
        </div>
      </div>

      {/* Tabela Completa do Elenco */}
      <section className="overflow-hidden rounded-2xl border border-border/85 bg-bento-card shadow-2xl">
        <div className="flex flex-col gap-3 border-b border-border/75 bg-card/65 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-heading text-xs font-black uppercase tracking-widest text-foreground">
              Contratos, Folha &amp; Vitrine ({filteredPlayers.length})
            </h2>
            <p className="mt-0.5 font-sans text-xs text-muted-foreground">
              Ordene por qualquer coluna ou abra a ficha para editar camisa,
              inspecionar os 26 atributos PES 6 e acompanhar evolução.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filtrar atleta..."
                aria-label="Filtrar atletas na tabela de contratos"
                className="h-8 w-44 border-border/80 bg-background/80 pl-8 pr-7 text-xs"
              />
              {search && (
                <button
                  type="button"
                  aria-label="Limpar busca"
                  onClick={() => setSearch("")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer rounded-sm text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <X className="size-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            <div
              role="group"
              aria-label="Filtrar tabela por setor ou vitrine"
              className="flex flex-wrap gap-1"
            >
              {(
                [
                  { value: "ALL", label: "Todos" },
                  { value: "GK", label: "GK" },
                  { value: "DEF", label: "DEF" },
                  { value: "MID", label: "MID" },
                  { value: "FWD", label: "FWD" },
                  { value: "LISTED", label: "Vitrine" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.value}
                  type="button"
                  aria-pressed={categoryFilter === tab.value}
                  onClick={() => setCategoryFilter(tab.value)}
                  className={cn(
                    "cursor-pointer rounded-md border px-2 py-1 font-heading text-[10px] font-bold uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    categoryFilter === tab.value
                      ? "border-primary/60 bg-primary/15 text-primary"
                      : "border-border/75 bg-background/70 text-muted-foreground hover:text-foreground",
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-xs">
            <thead className="border-b border-border/70 bg-background/70 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              <tr>
                <th
                  scope="col"
                  className="px-4 py-3"
                  aria-sort={getAriaSort("shirtNumber")}
                >
                  <button
                    type="button"
                    onClick={() => handleToggleSort("shirtNumber")}
                    className="inline-flex cursor-pointer items-center gap-1 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span>#</span>
                    {renderSortIcon("shirtNumber")}
                  </button>
                </th>
                <th
                  scope="col"
                  className="px-4 py-3"
                  aria-sort={getAriaSort("name")}
                >
                  <button
                    type="button"
                    onClick={() => handleToggleSort("name")}
                    className="inline-flex cursor-pointer items-center gap-1 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span>Atleta</span>
                    {renderSortIcon("name")}
                  </button>
                </th>
                <th scope="col" className="px-4 py-3">
                  Posição
                </th>
                <th
                  scope="col"
                  className="px-4 py-3 text-center"
                  aria-sort={getAriaSort("overall")}
                >
                  <button
                    type="button"
                    onClick={() => handleToggleSort("overall")}
                    className="inline-flex cursor-pointer items-center gap-1 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span>OVR</span>
                    {renderSortIcon("overall")}
                  </button>
                </th>
                <th
                  scope="col"
                  className="px-4 py-3 text-center"
                  aria-sort={getAriaSort("age")}
                >
                  <button
                    type="button"
                    onClick={() => handleToggleSort("age")}
                    className="inline-flex cursor-pointer items-center gap-1 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span>Idade</span>
                    {renderSortIcon("age")}
                  </button>
                </th>
                <th scope="col" className="px-4 py-3">
                  Vínculo
                </th>
                <th
                  scope="col"
                  className="px-4 py-3 text-right"
                  aria-sort={getAriaSort("salary")}
                >
                  <button
                    type="button"
                    onClick={() => handleToggleSort("salary")}
                    className="inline-flex cursor-pointer items-center gap-1 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span>Salário/Rod.</span>
                    {renderSortIcon("salary")}
                  </button>
                </th>
                <th
                  scope="col"
                  className="px-4 py-3 text-right"
                  aria-sort={getAriaSort("acquiredPrice")}
                >
                  <button
                    type="button"
                    onClick={() => handleToggleSort("acquiredPrice")}
                    className="inline-flex cursor-pointer items-center gap-1 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span>Aquisição</span>
                    {renderSortIcon("acquiredPrice")}
                  </button>
                </th>
                <th
                  scope="col"
                  className="px-4 py-3 text-right"
                  aria-sort={getAriaSort("marketValue")}
                >
                  <button
                    type="button"
                    onClick={() => handleToggleSort("marketValue")}
                    className="inline-flex cursor-pointer items-center gap-1 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span>Valor Ref.</span>
                    {renderSortIcon("marketValue")}
                  </button>
                </th>
                <th scope="col" className="px-4 py-3">
                  Vitrine
                </th>
                <th scope="col" className="px-4 py-3 text-right">
                  Raio-X
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/55">
              {filteredPlayers.length === 0 ? (
                <tr>
                  <td colSpan={11} className="px-4 py-10 text-center">
                    <p className="font-sans text-xs text-muted-foreground">
                      Nenhum atleta encontrado para os filtros atuais.
                    </p>
                    {(search.trim().length > 0 || categoryFilter !== "ALL") && (
                      <button
                        type="button"
                        onClick={() => {
                          setSearch("");
                          setCategoryFilter("ALL");
                        }}
                        className="mt-2.5 cursor-pointer rounded-md border border-primary/45 bg-primary/10 px-3 py-1.5 font-heading text-[10px] font-bold uppercase tracking-wider text-primary hover:bg-primary/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        Limpar filtros
                      </button>
                    )}
                  </td>
                </tr>
              ) : (
                filteredPlayers.map((player) => {
                  const starterSlot = starterSlotByPlayerId.get(player.id);
                  const posStyle = getPlayerPositionStyle(player.position);
                  const ovrDelta = player.overall - player.baseOverall;
                  const lockReason = resolvePlayerListingLockReason({
                    player,
                    canManage,
                    clubIsEconomyFrozen,
                    windowRegime,
                    hasOpenEmergencyWindow,
                    canListForSale,
                    canListForLoan,
                  });
                  const allowForSale = canListForSale && lockReason === null;
                  const allowForLoan =
                    loansEnabled && canListForLoan && lockReason === null;
                  const showLockedBadge =
                    lockReason !== null && player.transferListing === "none";

                  return (
                    <tr
                      key={player.id}
                      className="transition-colors hover:bg-card/55"
                    >
                      <td className="px-4 py-3 font-mono font-black text-muted-foreground tabular-nums">
                        #{player.shirtNumber}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-col gap-0.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="font-sans font-bold text-foreground">
                              {player.name}
                            </p>
                            {player.isRetired ? (
                              <span className="rounded-sm border border-tertiary/45 bg-tertiary/12 px-1.5 py-0.5 font-heading text-[9px] font-bold uppercase text-tertiary">
                                Aposentado
                              </span>
                            ) : player.retiringAtSeasonEnd ? (
                              <span className="rounded-sm border border-quaternary/45 bg-quaternary/12 px-1.5 py-0.5 font-heading text-[9px] font-bold uppercase text-quaternary">
                                Aposenta ao fim da temporada
                              </span>
                            ) : null}
                          </div>
                          <p className="font-sans text-[10px] text-muted-foreground">
                            {player.nationality}
                            {player.specialSkills.length > 0 && (
                              <span className="ml-1.5 inline-flex items-center gap-0.5 text-quaternary">
                                <Star
                                  className="size-2.5 fill-current"
                                  aria-hidden="true"
                                />
                                {player.specialSkills.length}
                              </span>
                            )}
                          </p>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={cn(
                              "rounded-sm border px-1.5 py-0.5 font-heading text-[10px] font-black uppercase",
                              posStyle.bg,
                              posStyle.border,
                              posStyle.text,
                            )}
                          >
                            {player.position}
                          </span>
                          {starterSlot && (
                            <span className="rounded-sm border border-primary/40 bg-primary/10 px-1.5 py-0.5 font-heading text-[9px] font-bold uppercase text-primary">
                              XI · {starterSlot.role}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-center tabular-nums">
                        <span
                          className={cn(
                            "font-heading text-sm font-black",
                            getRatingTextColor(player.overall),
                          )}
                        >
                          {player.overall}
                        </span>
                        {ovrDelta > 0 && (
                          <span className="ml-1 font-mono text-[10px] font-bold text-primary">
                            +{ovrDelta}
                          </span>
                        )}
                        {ovrDelta < 0 && (
                          <span className="ml-1 font-mono text-[10px] font-bold text-tertiary">
                            {ovrDelta}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-center font-mono text-muted-foreground tabular-nums">
                        {player.age}
                      </td>
                      <td className="px-4 py-3 font-sans text-[11px] text-muted-foreground">
                        {player.isOnLoan
                          ? `Empréstimo (${player.loanFromClubName ?? "Origem"})`
                          : player.isPreAllocated
                            ? "Pré-alocado"
                            : "Elenco"}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold text-foreground tabular-nums">
                        {salariesEnabled ? (
                          <div className="flex flex-col items-end">
                            <span>
                              {formatSquadCurrency(
                                player.salary,
                                currencySymbol,
                              )}
                            </span>
                            {player.isSalaryPaidByOriginClub && (
                              <span className="font-sans text-[9px] font-semibold text-secondary">
                                Pago pela origem
                              </span>
                            )}
                          </div>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-muted-foreground tabular-nums">
                        {player.acquiredPrice > 0
                          ? formatSquadCurrency(
                              player.acquiredPrice,
                              currencySymbol,
                            )
                          : "Livre"}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold text-secondary tabular-nums">
                        {player.marketValue !== null
                          ? formatSquadCurrency(
                              player.marketValue,
                              currencySymbol,
                            )
                          : "—"}
                      </td>
                      <td className="px-4 py-3">
                        {showLockedBadge ? (
                          <span
                            title={`Vitrine bloqueada: ${lockReason}`}
                            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border/75 bg-background/60 px-2.5 font-sans text-[11px] text-muted-foreground"
                          >
                            <Lock
                              className="size-3 shrink-0 opacity-75"
                              aria-hidden="true"
                            />
                            <span>{lockReason}</span>
                          </span>
                        ) : (
                          <Select
                            value={player.transferListing}
                            disabled={!canManage || isSaving}
                            onValueChange={(val) =>
                              onUpdateTransferListing(
                                player.id,
                                val as TransferListingStatus,
                              )
                            }
                          >
                            <SelectTrigger
                              aria-label={`Status de mercado de ${player.name}`}
                              className="h-8 w-36 border-border/80 bg-background/85 text-[11px] font-semibold"
                            >
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent className="border-border/85 bg-popover text-popover-foreground">
                              <SelectItem value="none">Inegociável</SelectItem>
                              {(allowForSale ||
                                player.transferListing === "for_sale") && (
                                <SelectItem
                                  value="for_sale"
                                  disabled={!allowForSale}
                                >
                                  Lista de Venda
                                </SelectItem>
                              )}
                              {(allowForLoan ||
                                player.transferListing === "for_loan") && (
                                <SelectItem
                                  value="for_loan"
                                  disabled={!allowForLoan}
                                >
                                  Empréstimo
                                </SelectItem>
                              )}
                            </SelectContent>
                          </Select>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          aria-label={`Inspecionar ${player.name}`}
                          onClick={() => onInspectPlayer(player.id)}
                          className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-border/80 bg-card px-2.5 font-heading text-[10px] font-bold uppercase tracking-wider text-foreground hover:border-primary/55 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <Eye className="size-3.5" aria-hidden="true" />
                          <span>Ficha</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
