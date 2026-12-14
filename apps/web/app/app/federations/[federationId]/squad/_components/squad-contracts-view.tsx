"use client";

import { useMemo, useState } from "react";
import {
  Eye,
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
import {
  formatSquadCurrency,
  type ClubSquadState,
  type PitchSlotAssignment,
  type SquadKpiSummary,
  type TransferListingStatus,
} from "./squad-engine";

interface SquadContractsViewProps {
  squadState: ClubSquadState;
  currencySymbol: string;
  salariesEnabled: boolean;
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

export function SquadContractsView({
  squadState,
  currencySymbol,
  salariesEnabled,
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

  const filteredPlayers = useMemo(() => {
    const query = search.trim().toLowerCase();
    return squadState.players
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
      .sort((a, b) => b.overall - a.overall || a.shirtNumber - b.shirtNumber);
  }, [squadState.players, search, categoryFilter]);

  return (
    <div className="flex flex-col gap-5">
      {/* Faixa de KPIs Contratuais */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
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
            {kpiSummary.filledStartersCount} titulares • {kpiSummary.benchCount}{" "}
            no banco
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
              ? "Calculada a partir do contrato real de cada atleta"
              : "Salários desativados nesta temporada"}
          </p>
        </div>

        <div className="rounded-2xl border border-border/80 bg-bento-card p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              Valor de Referência
            </span>
            <TrendingUp className="size-4 text-secondary" aria-hidden="true" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-heading text-2xl font-black leading-none tabular-nums text-secondary">
              {formatSquadCurrency(
                kpiSummary.totalMarketValue,
                currencySymbol,
              )}
            </span>
          </div>
          <p className="mt-2 font-sans text-[11px] text-muted-foreground tabular-nums">
            OVR médio {kpiSummary.averageSquadOverall} • Idade média{" "}
            {kpiSummary.averageAge} anos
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
            Disponíveis para propostas ou empréstimo na janela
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
              Clique em um atleta para editar número de camisa, ver os 26
              atributos PES 6 e estrelas especiais.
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

            <div className="flex flex-wrap gap-1">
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
          <table className="w-full min-w-[760px] text-left text-xs">
            <thead className="border-b border-border/70 bg-background/70 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              <tr>
                <th className="px-4 py-3">#</th>
                <th className="px-4 py-3">Atleta</th>
                <th className="px-4 py-3">Posição</th>
                <th className="px-4 py-3 text-center">OVR</th>
                <th className="px-4 py-3 text-center">Idade</th>
                <th className="px-4 py-3">Vínculo</th>
                <th className="px-4 py-3 text-right">Salário/Rod.</th>
                <th className="px-4 py-3 text-right">Valor Ref.</th>
                <th className="px-4 py-3">Vitrine</th>
                <th className="px-4 py-3 text-right">Raio-X</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/55">
              {filteredPlayers.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-4 py-10 text-center">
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

                return (
                  <tr
                    key={player.id}
                    className="transition-colors hover:bg-card/55"
                  >
                    <td className="px-4 py-3 font-mono font-black text-muted-foreground tabular-nums">
                      #{player.shirtNumber}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div>
                          <p className="font-sans font-bold text-foreground">
                            {player.name}
                          </p>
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
                      {salariesEnabled
                        ? formatSquadCurrency(player.salary, currencySymbol)
                        : "—"}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-bold text-secondary tabular-nums">
                      {formatSquadCurrency(player.marketValue, currencySymbol)}
                    </td>
                    <td className="px-4 py-3">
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
                          <SelectItem value="for_sale">Lista de Venda</SelectItem>
                          <SelectItem value="for_loan">Empréstimo</SelectItem>
                        </SelectContent>
                      </Select>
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
