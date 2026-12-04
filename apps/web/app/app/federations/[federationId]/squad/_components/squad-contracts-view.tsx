"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Dumbbell,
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
  type SquadFederationRules,
  type SquadKpiSummary,
  type TransferListingStatus,
} from "./squad-engine";

interface SquadContractsViewProps {
  squadState: ClubSquadState;
  rules: SquadFederationRules;
  kpiSummary: SquadKpiSummary;
  starterSlotByPlayerId: Map<string, PitchSlotAssignment>;
  canManage: boolean;
  onInspectPlayer: (playerId: string) => void;
  onUpdateTransferListing: (
    playerId: string,
    listing: TransferListingStatus,
  ) => void;
}

type TableFilterCategory = "ALL" | PositionCategory | "LISTED";

const ORIGIN_LABELS: Record<string, string> = {
  base: "Base",
  draft: "Draft",
  auction: "Leilão",
  transfer: "Mercado",
  loan: "Empréstimo",
};

export function SquadContractsView({
  squadState,
  rules,
  kpiSummary,
  starterSlotByPlayerId,
  canManage,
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
          String(player.shirtNumber) === query
        );
      })
      .sort((a, b) => b.overall - a.overall || a.shirtNumber - b.shirtNumber);
  }, [squadState.players, search, categoryFilter]);

  const capScale = Math.min(1, kpiSummary.salaryCapUsagePercent / 100);

  return (
    <div className="flex flex-col gap-5">
      {/* Faixa de KPIs Contratuais e Regulamento */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4 md:group-data-[state=expanded]/sidebar-wrapper:grid-cols-2 2xl:group-data-[state=expanded]/sidebar-wrapper:grid-cols-4">
        {/* KPI 1: Ocupação do Elenco */}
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
              / {rules.maxSquadSize} máx. (mín. {rules.minSquadSize})
            </span>
          </div>
          <p className="mt-2 font-sans text-[11px] text-muted-foreground">
            {kpiSummary.filledStartersCount} titulares • {kpiSummary.benchCount}{" "}
            no banco
          </p>
        </div>

        {/* KPI 2: Folha Salarial vs Teto */}
        <div
          className={cn(
            "rounded-2xl border bg-bento-card p-4",
            kpiSummary.isOverSalaryCap
              ? "border-tertiary/55"
              : "border-border/80",
          )}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              Folha vs Teto Salarial
            </span>
            <Wallet
              className={cn(
                "size-4",
                kpiSummary.isOverSalaryCap ? "text-tertiary" : "text-quaternary",
              )}
              aria-hidden="true"
            />
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="font-heading text-2xl font-black leading-none tabular-nums text-foreground">
              {formatSquadCurrency(kpiSummary.totalSalary, rules.currencySymbol)}
            </span>
            <span
              className={cn(
                "font-mono text-xs font-bold tabular-nums",
                kpiSummary.isOverSalaryCap
                  ? "text-tertiary"
                  : kpiSummary.salaryCapUsagePercent >= 85
                    ? "text-quaternary"
                    : "text-primary",
              )}
            >
              {kpiSummary.salaryCapUsagePercent}%
            </span>
          </div>
          <div
            aria-hidden="true"
            className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-card"
          >
            <div
              className={cn(
                "h-full w-full origin-left rounded-full",
                kpiSummary.isOverSalaryCap
                  ? "bg-tertiary"
                  : kpiSummary.salaryCapUsagePercent >= 85
                    ? "bg-quaternary"
                    : "bg-primary",
              )}
              style={{ transform: `scaleX(${capScale})` }}
            />
          </div>
          <p className="mt-1.5 font-mono text-[10px] text-muted-foreground tabular-nums">
            Teto: {formatSquadCurrency(rules.salaryCap, rules.currencySymbol)}
          </p>
        </div>

        {/* KPI 3: Valor de Mercado */}
        <div className="rounded-2xl border border-border/80 bg-bento-card p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              Valor de Mercado
            </span>
            <TrendingUp className="size-4 text-secondary" aria-hidden="true" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-heading text-2xl font-black leading-none tabular-nums text-secondary">
              {formatSquadCurrency(
                kpiSummary.totalMarketValue,
                rules.currencySymbol,
              )}
            </span>
          </div>
          <p className="mt-2 font-sans text-[11px] text-muted-foreground tabular-nums">
            OVR médio {kpiSummary.averageSquadOverall} • Idade média{" "}
            {kpiSummary.averageAge} anos
          </p>
        </div>

        {/* KPI 4: Vitrine de Mercado */}
        <div className="rounded-2xl border border-border/80 bg-bento-card p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              Lista de Mercado
            </span>
            <Tag className="size-4 text-quaternary" aria-hidden="true" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-heading text-3xl font-black leading-none tabular-nums text-foreground">
              {kpiSummary.listedForMarketCount}
            </span>
            <span className="font-mono text-xs text-muted-foreground">
              {kpiSummary.listedForMarketCount === 1
                ? "atleta negociável"
                : "atletas negociáveis"}
            </span>
          </div>
          <p className="mt-2 font-sans text-[11px] text-muted-foreground">
            Disponíveis para propostas ou empréstimo na janela
          </p>
        </div>
      </div>

      {/* Alerta se acima do teto salarial */}
      {kpiSummary.isOverSalaryCap && (
        <div
          role="alert"
          className="flex items-center gap-3 rounded-xl border border-tertiary/55 bg-tertiary/12 px-4 py-3 text-xs text-foreground"
        >
          <AlertTriangle
            className="size-4 shrink-0 text-tertiary"
            aria-hidden="true"
          />
          <p className="font-sans">
            Sua folha salarial ultrapassou o teto da divisão (
            <strong className="font-mono">
              {formatSquadCurrency(rules.salaryCap, rules.currencySymbol)}
            </strong>
            ). Coloque jogadores à venda ou empréstimo antes do fechamento da
            janela.
          </p>
        </div>
      )}

      {/* Tabela Completa do Elenco */}
      <section className="overflow-hidden rounded-2xl border border-border/85 bg-bento-card shadow-2xl">
        <div className="flex flex-col gap-3 border-b border-border/75 bg-card/65 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-heading text-xs font-black uppercase tracking-widest text-foreground">
              Contratos, Folha &amp; Vitrine ({filteredPlayers.length})
            </h2>
            <p className="mt-0.5 font-sans text-xs text-muted-foreground">
              Gerencie disponibilidade de mercado, salários, multas rescisórias
              e estatísticas da temporada.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-56">
              <Search
                className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filtrar atleta ou camisa..."
                aria-label="Filtrar tabela de contratos"
                className="h-8 border-border/80 bg-background/85 pl-8 pr-7 text-xs"
              />
              {search && (
                <button
                  type="button"
                  aria-label="Limpar busca"
                  onClick={() => setSearch("")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <X className="size-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            <div
              role="group"
              aria-label="Filtrar contratos por categoria"
              className="flex flex-wrap items-center gap-1"
            >
              {(
                [
                  { value: "ALL", label: "Todos" },
                  { value: "GK", label: "GK" },
                  { value: "DEF", label: "DEF" },
                  { value: "MID", label: "MID" },
                  { value: "FWD", label: "FWD" },
                  { value: "LISTED", label: "Negociáveis" },
                ] as const
              ).map((item) => (
                <button
                  key={item.value}
                  type="button"
                  aria-pressed={categoryFilter === item.value}
                  onClick={() => setCategoryFilter(item.value)}
                  className={cn(
                    "cursor-pointer rounded-sm border px-2 py-1 font-heading text-[10px] font-bold uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    categoryFilter === item.value
                      ? "border-primary/60 bg-primary/15 text-primary"
                      : "border-border/75 bg-background/60 text-muted-foreground hover:border-border hover:text-foreground",
                  )}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto scrollbar-thin">
          <table
            aria-label="Contratos, salários e vitrine de mercado do elenco"
            className="w-full min-w-[820px] border-collapse text-left"
          >
            <thead>
              <tr className="border-b border-border/75 bg-background/70 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                <th scope="col" className="px-4 py-3">#</th>
                <th scope="col" className="px-4 py-3">Atleta</th>
                <th scope="col" className="px-3 py-3">Posição</th>
                <th scope="col" className="px-3 py-3 text-center">OVR</th>
                <th scope="col" className="px-3 py-3 text-center">Idade</th>
                <th scope="col" className="px-3 py-3 text-center">Temporada</th>
                <th scope="col" className="px-3 py-3 text-right">Salário</th>
                <th scope="col" className="px-3 py-3 text-right">Multa</th>
                <th scope="col" className="px-3 py-3">Mercado</th>
                <th scope="col" className="px-4 py-3 text-right">Ficha</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/55 text-xs">
              {filteredPlayers.map((player) => {
                const posStyle = getPlayerPositionStyle(player.position);
                const starterSlot = starterSlotByPlayerId.get(player.id);

                return (
                  <tr
                    key={player.id}
                    className="transition-colors hover:bg-card/70"
                  >
                    <td className="px-4 py-3 font-mono text-xs font-bold text-muted-foreground tabular-nums">
                      {player.shirtNumber}
                    </td>

                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-heading text-sm font-black uppercase tracking-tight text-foreground">
                              {player.name}
                            </span>
                            {starterSlot && (
                              <span className="rounded-sm border border-primary/40 bg-primary/12 px-1 py-0.5 font-mono text-[9px] font-bold uppercase text-primary">
                                XI
                              </span>
                            )}
                            {player.isTrainingActive && (
                              <span
                                title={`Em treino: ${player.trainingDrillLabel ?? "CT"}`}
                                className="inline-flex items-center rounded-sm border border-secondary/40 bg-secondary/12 px-1 py-0.5 font-mono text-[9px] font-bold text-secondary"
                              >
                                <Dumbbell
                                  className="size-2.5"
                                  aria-hidden="true"
                                />
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 flex items-center gap-2 font-mono text-[10px] text-muted-foreground">
                            <span>
                              {ORIGIN_LABELS[player.contractOrigin] ?? "Base"} •{" "}
                              {player.contractSeasonsLeft} temp.
                            </span>
                            {player.specialSkills.length > 0 && (
                              <span className="inline-flex items-center gap-0.5 text-quaternary">
                                <Star
                                  className="size-2.5 fill-current"
                                  aria-hidden="true"
                                />
                                <span>{player.specialSkills.length}</span>
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="px-3 py-3">
                      <div className="flex flex-wrap items-center gap-1">
                        <span
                          className={cn(
                            "rounded-sm border px-1.5 py-0.5 font-heading text-[10px] font-bold uppercase leading-none",
                            posStyle.bg,
                            posStyle.border,
                            posStyle.text,
                          )}
                        >
                          {player.position}
                        </span>
                        {player.secondaryPositions.slice(0, 2).map((sec) => (
                          <span
                            key={sec}
                            className="rounded-sm border border-border/75 bg-background/70 px-1 py-0.5 font-mono text-[9px] font-semibold uppercase text-muted-foreground"
                          >
                            {sec}
                          </span>
                        ))}
                      </div>
                    </td>

                    <td className="px-3 py-3 text-center">
                      <span
                        className={cn(
                          "font-heading text-base font-black tabular-nums",
                          getRatingTextColor(player.overall),
                        )}
                      >
                        {player.overall}
                      </span>
                    </td>

                    <td className="px-3 py-3 text-center font-mono text-xs text-muted-foreground tabular-nums">
                      {player.age}
                    </td>

                    <td className="px-3 py-3 text-center font-mono text-[11px] text-muted-foreground tabular-nums">
                      <span title="Jogos / Gols / Assistências">
                        {player.matchesSeason}J •{" "}
                        <strong className="text-foreground">
                          {player.goalsSeason}G
                        </strong>{" "}
                        • {player.assistsSeason}A
                      </span>
                    </td>

                    <td className="px-3 py-3 text-right font-mono text-xs font-semibold text-foreground tabular-nums">
                      {formatSquadCurrency(player.salary, rules.currencySymbol)}
                    </td>

                    <td className="px-3 py-3 text-right font-mono text-xs text-muted-foreground tabular-nums">
                      {formatSquadCurrency(
                        player.releaseClause,
                        rules.currencySymbol,
                      )}
                    </td>

                    <td className="px-3 py-3">
                      <Select
                        value={player.transferListing}
                        disabled={!canManage}
                        onValueChange={(val) =>
                          onUpdateTransferListing(
                            player.id,
                            val as TransferListingStatus,
                          )
                        }
                      >
                        <SelectTrigger
                          aria-label={`Status de mercado de ${player.name}`}
                          className={cn(
                            "h-7 w-[124px] text-[10px] font-heading font-bold uppercase tracking-wider",
                            player.transferListing === "for_sale"
                              ? "border-quaternary/60 bg-quaternary/12 text-quaternary"
                              : player.transferListing === "for_loan"
                                ? "border-secondary/60 bg-secondary/12 text-secondary"
                                : "border-border/80 bg-background/75 text-muted-foreground",
                          )}
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="border-border/85 bg-popover text-popover-foreground">
                          <SelectItem value="none">Inegociável</SelectItem>
                          <SelectItem value="for_sale">À Venda</SelectItem>
                          <SelectItem value="for_loan">Empréstimo</SelectItem>
                        </SelectContent>
                      </Select>
                    </td>

                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => onInspectPlayer(player.id)}
                        aria-label={`Abrir Raio-X PES 6 de ${player.name}`}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-border/80 bg-card px-2.5 py-1 font-heading text-[10px] font-bold uppercase tracking-wider text-foreground transition-colors hover:border-primary/55 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <Eye className="size-3" aria-hidden="true" />
                        <span>Raio-X</span>
                      </button>
                    </td>
                  </tr>
                );
              })}

              {filteredPlayers.length === 0 && (
                <tr>
                  <td
                    colSpan={10}
                    className="px-6 py-10 text-center font-sans text-xs text-muted-foreground"
                  >
                    Nenhum atleta encontrado com os filtros aplicados.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
