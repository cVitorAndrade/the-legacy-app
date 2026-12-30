"use client";

import { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Gavel,
  Search,
  Star,
  UserPlus,
  X,
} from "lucide-react";
import { decodePes6GrowthType } from "@repo/contracts";
import {
  DRAFT_SURPLUS_LABELS,
  computeOpeningAuctionBid,
  formatDraftCurrency,
  formatDraftRuleViolation,
  resolveDraftPlayerSalaryByOvr,
  resolveRoomOpeningBidPolicy,
  type DraftPlayer,
  type DraftRoomState,
} from "@repo/draft-core";
import { Button } from "@repo/ui/components/ui/button";
import { Input } from "@repo/ui/components/ui/input";
import { ScrollArea } from "@repo/ui/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@repo/ui/components/ui/select";
import { Switch } from "@repo/ui/components/ui/switch";
import { cn } from "@repo/ui/lib/utils";
import {
  getPlayerPositionStyle,
  getRatingTextColor,
} from "../../../../../../lib/utils";
import type {
  DraftPoolSectorFilter,
  DraftPoolSortKey,
  EnrichedPoolPlayer,
  PendingDraftAction,
} from "./use-federation-draft-room";

const POOL_PAGE_SIZE = 60;

const SECTOR_PILLS: ReadonlyArray<{
  key: DraftPoolSectorFilter;
  label: string;
}> = [
  { key: "ALL", label: "Todos" },
  { key: "GK", label: "GK" },
  { key: "DEF", label: "DEF" },
  { key: "MID", label: "MID" },
  { key: "FWD", label: "FWD" },
];

interface DraftPoolPanelProps {
  roomState: DraftRoomState;
  filteredPool: readonly EnrichedPoolPlayer[];
  sectorAvailableCounts: Record<DraftPoolSectorFilter, number>;
  eligiblePoolCount: number;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  sectorFilter: DraftPoolSectorFilter;
  onSectorChange: (sector: DraftPoolSectorFilter) => void;
  onlyEligible: boolean;
  onOnlyEligibleChange: (only: boolean) => void;
  sortKey: DraftPoolSortKey;
  onSortChange: (sort: DraftPoolSortKey) => void;
  isUsersTurn: boolean;
  hasOperatingClub: boolean;
  canManageShortlist: boolean;
  pendingAction: PendingDraftAction | null;
  onToggleShortlist: (playerId: string) => void;
  onSelectCandidate: (player: DraftPlayer) => void;
}

export function DraftPoolPanel({
  roomState,
  filteredPool,
  sectorAvailableCounts,
  eligiblePoolCount,
  searchQuery,
  onSearchChange,
  sectorFilter,
  onSectorChange,
  onlyEligible,
  onOnlyEligibleChange,
  sortKey,
  onSortChange,
  isUsersTurn,
  hasOperatingClub,
  canManageShortlist,
  pendingAction,
  onToggleShortlist,
  onSelectCandidate,
}: DraftPoolPanelProps) {
  const filterKey = `${searchQuery}|${sectorFilter}|${onlyEligible}|${sortKey}`;
  // Regra: A14-18 — reseta paginação incremental automaticamente ao trocar qualquer filtro/busca/ordenação
  const [paginationState, setPaginationState] = useState<{
    filterKey: string;
    limit: number;
  }>({ filterKey, limit: POOL_PAGE_SIZE });
  const visibleLimit =
    paginationState.filterKey === filterKey
      ? paginationState.limit
      : POOL_PAGE_SIZE;

  const isAuctionMode = roomState.config.draftMode === "opening_auction";
  const isPoolDryRunPaused =
    isAuctionMode &&
    roomState.status === "live" &&
    roomState.activeAuction !== null;
  const openingBidPolicy = resolveRoomOpeningBidPolicy(roomState.config).policy;
  const visiblePool = filteredPool.slice(0, visibleLimit);
  const remainingCount = Math.max(0, filteredPool.length - visiblePool.length);
  const isCompleted = roomState.status === "completed";
  const isBusy = pendingAction !== null;

  return (
    <section
      aria-label={
        isCompleted
          ? "Atletas excedentes da pool após encerramento do draft"
          : "Pool oficial de atletas disponíveis para o draft"
      }
      className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-border/80 bg-bento-card"
    >
      {/* Barra de filtros */}
      <div className="flex flex-col gap-3 border-b border-border/70 bg-card/55 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-heading text-sm font-black uppercase tracking-widest text-foreground">
              {isCompleted ? "Excedentes da Pool PES 6" : "Pool Oficial PES 6"}
            </h2>
            <p className="font-sans text-[11px] text-muted-foreground">
              {isCompleted
                ? `Atletas não selecionados no draft (destino configurado: ${DRAFT_SURPLUS_LABELS[roomState.config.surplusPolicy]}).`
                : "Pré-validação automática de posições, faixas de OVR e viabilidade global da sala."}
            </p>
          </div>

          <span className="rounded-md border border-border/80 bg-background/75 px-2.5 py-1 font-mono text-[10px] font-bold text-primary tabular-nums">
            {filteredPool.length === 1
              ? "1 exibido"
              : `${filteredPool.length} exibidos`}
          </span>
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="relative min-w-0 flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Buscar atleta, posição, país ou clube base..."
              aria-label="Buscar atleta na pool do draft"
              className="h-9 border-border/80 bg-background/80 pl-9 pr-10 text-xs"
            />
            {searchQuery.length > 0 && (
              <button
                type="button"
                aria-label="Limpar busca"
                onClick={() => onSearchChange("")}
                className="absolute right-1 top-1/2 flex size-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-sm text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          <Select
            value={sortKey}
            onValueChange={(value) => onSortChange(value as DraftPoolSortKey)}
          >
            <SelectTrigger
              aria-label="Ordenar pool de atletas"
              className="h-9 w-full border-border/80 bg-background/80 text-xs sm:w-40"
            >
              <SelectValue placeholder="Ordenar por" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="overall_desc">Maior OVR</SelectItem>
              <SelectItem value="overall_asc">Menor OVR</SelectItem>
              <SelectItem value="name_asc">Nome (A–Z)</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            role="group"
            aria-label="Filtrar por setor tático"
            className="flex flex-wrap items-center gap-1.5"
          >
            {SECTOR_PILLS.map((pill) => {
              const isSelected = sectorFilter === pill.key;
              return (
                <button
                  key={pill.key}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => onSectorChange(pill.key)}
                  className={cn(
                    "inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-2.5 py-1 font-heading text-[10px] font-bold uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    isSelected
                      ? "border-primary/60 bg-primary/15 text-primary"
                      : "border-border/75 bg-background/60 text-muted-foreground hover:border-border hover:text-foreground",
                  )}
                >
                  <span>{pill.label}</span>
                  <span className="font-mono text-[9px] tabular-nums opacity-80">
                    {sectorAvailableCounts[pill.key]}
                  </span>
                </button>
              );
            })}
          </div>

          {hasOperatingClub && !isCompleted && (
            <label
              htmlFor="draft-pool-only-eligible"
              className={cn(
                "flex items-center gap-2 text-[11px] text-muted-foreground",
                isPoolDryRunPaused
                  ? "cursor-not-allowed opacity-70"
                  : "cursor-pointer",
              )}
            >
              <Switch
                id="draft-pool-only-eligible"
                checked={isPoolDryRunPaused ? false : onlyEligible}
                disabled={isPoolDryRunPaused}
                onCheckedChange={onOnlyEligibleChange}
                className="border border-border/80 data-[state=unchecked]:bg-muted [&>span]:data-[state=unchecked]:bg-muted-foreground"
              />
              <span className="tabular-nums">
                {isPoolDryRunPaused
                  ? "Pré-validação pausada durante lote aberto"
                  : `Apenas elegíveis (${eligiblePoolCount})`}
              </span>
            </label>
          )}
        </div>
      </div>

      {/* Lista de atletas com scroll controlado */}
      {filteredPool.length === 0 ? (
        <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
          <p className="font-heading text-sm font-bold uppercase tracking-wider text-foreground">
            {isCompleted && sectorAvailableCounts.ALL === 0
              ? "Nenhum atleta excedente restante"
              : "Nenhum atleta encontrado com os filtros atuais"}
          </p>
          <p className="mt-1 font-sans text-xs text-muted-foreground">
            {isCompleted && sectorAvailableCounts.ALL === 0
              ? "Todos os atletas da pool foram selecionados no draft."
              : isCompleted
                ? "Tente limpar a busca ou selecionar outro setor tático."
                : "Tente limpar a busca ou desativar o filtro de elegibilidade."}
          </p>
        </div>
      ) : (
        <ScrollArea className="w-full [&>[data-radix-scroll-area-viewport]]:max-h-[620px] [&>[data-radix-scroll-area-viewport]>div]:block!">
          <div className="divide-y divide-border/55">
            {visiblePool.map((entry) => {
              const { player, isShortlisted, dryRun } = entry;
              const posStyle = getPlayerPositionStyle(player.position);
              const isEligible = dryRun ? dryRun.valid : true;
              const firstError = dryRun?.errors[0]
                ? formatDraftRuleViolation(dryRun.errors[0])
                : null;
              const openingBid =
                isAuctionMode && !isCompleted
                  ? computeOpeningAuctionBid(player.overall, openingBidPolicy)
                  : null;
              const playerSalary = resolveDraftPlayerSalaryByOvr(
                player.overall,
                roomState.config,
              );
              const decodedGrowth =
                player.growthType !== undefined && player.growthType !== null
                  ? decodePes6GrowthType(player.growthType)
                  : null;
              const isPendingThisPlayer = pendingAction?.playerId === player.id;

              return (
                <div
                  key={player.id}
                  className={cn(
                    "flex flex-col gap-3 py-3 pl-4 pr-5 transition-colors sm:flex-row sm:items-center sm:justify-between",
                    isEligible
                      ? "hover:bg-card/65"
                      : "bg-background/50 hover:bg-card/45",
                  )}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    {/* Overall */}
                    <div className="flex size-10 shrink-0 flex-col items-center justify-center rounded-lg border border-border/80 bg-background/80 tabular-nums">
                      <span
                        className={cn(
                          "font-heading text-base font-black leading-none",
                          getRatingTextColor(player.overall),
                        )}
                      >
                        {player.overall}
                      </span>
                      <span className="mt-0.5 font-mono text-[8px] uppercase text-muted-foreground">
                        OVR
                      </span>
                    </div>

                    {/* Identidade */}
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={cn(
                            "rounded-sm border px-1.5 py-0.5 font-heading text-[10px] font-bold uppercase",
                            posStyle.bg,
                            posStyle.border,
                            posStyle.text,
                          )}
                        >
                          {player.position}
                        </span>
                        <span className="truncate font-heading text-sm font-bold tracking-tight text-foreground">
                          {player.name}
                        </span>
                        {openingBid !== null && (
                          <span className="rounded-sm border border-quaternary/35 bg-quaternary/10 px-1.5 py-0.5 font-mono text-[10px] font-bold text-quaternary tabular-nums">
                            Base{" "}
                            {formatDraftCurrency(
                              openingBid,
                              roomState.config.currencySymbol,
                            )}
                          </span>
                        )}
                        {playerSalary > 0 && (
                          <span className="rounded-sm border border-secondary/35 bg-secondary/10 px-1.5 py-0.5 font-mono text-[10px] font-bold text-secondary tabular-nums">
                            Sal.{" "}
                            {formatDraftCurrency(
                              playerSalary,
                              roomState.config.currencySymbol,
                            )}
                            /rod
                          </span>
                        )}
                        {decodedGrowth && (
                          <span
                            title={`Curva de evolução PES 6: ${decodedGrowth.labelPtBr}`}
                            className="rounded-sm border border-border/80 bg-background/80 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground"
                          >
                            {decodedGrowth.shortLabelPtBr}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 font-sans text-[11px] text-muted-foreground">
                        <span>{player.nationality}</span>
                        <span aria-hidden="true">•</span>
                        <span className="truncate">{player.originalClub}</span>
                        {hasOperatingClub && dryRun && (
                          <>
                            <span aria-hidden="true">•</span>
                            {isEligible ? (
                              <span className="inline-flex items-center gap-1 font-medium text-primary">
                                <CheckCircle2
                                  className="size-3"
                                  aria-hidden="true"
                                />
                                <span>Elegível</span>
                              </span>
                            ) : (
                              <span
                                className="inline-flex items-center gap-1 font-medium text-tertiary"
                                title={firstError?.detail}
                              >
                                <AlertCircle
                                  className="size-3 shrink-0"
                                  aria-hidden="true"
                                />
                                <span className="truncate">
                                  {firstError?.title ?? "Bloqueado por regra"}
                                  {dryRun.errors.length > 1
                                    ? ` (+${dryRun.errors.length - 1})`
                                    : ""}
                                </span>
                              </span>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Ações do atleta */}
                  {hasOperatingClub && !isCompleted && (
                    <div className="flex shrink-0 items-center justify-end gap-2">
                      {canManageShortlist && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          aria-label={`Fila de prioridades: ${player.name}`}
                          aria-pressed={isShortlisted}
                          onClick={() => onToggleShortlist(player.id)}
                          className={cn(
                            "h-8 cursor-pointer gap-1 px-2.5 font-heading text-[10px] font-bold uppercase tracking-wider",
                            isShortlisted
                              ? "border-quaternary/55 bg-quaternary/14 text-quaternary hover:bg-quaternary/20 hover:text-quaternary"
                              : "border-border/80 bg-background/70 text-muted-foreground hover:border-quaternary/45 hover:text-quaternary",
                          )}
                        >
                          <Star
                            className={cn(
                              "size-3.5",
                              isShortlisted && "fill-current",
                            )}
                            aria-hidden="true"
                          />
                          <span className="hidden sm:inline">
                            {isShortlisted ? "Na Fila" : "Fila"}
                          </span>
                        </Button>
                      )}

                      {roomState.status === "live" && (
                        <Button
                          type="button"
                          size="sm"
                          disabled={isBusy}
                          aria-label={
                            isPendingThisPlayer
                              ? `Confirmando escolha de ${player.name} (OVR ${player.overall})`
                              : isUsersTurn && isEligible
                                ? isAuctionMode
                                  ? `Nomear ${player.name} (OVR ${player.overall}) no leilão`
                                  : `Escolher ${player.name} (OVR ${player.overall})`
                                : isUsersTurn
                                  ? `Ver bloqueio de ${player.name} (OVR ${player.overall})`
                                  : `Inspecionar elegibilidade de ${player.name} (OVR ${player.overall})`
                          }
                          variant={
                            isUsersTurn && isEligible ? "default" : "outline"
                          }
                          onClick={() => onSelectCandidate(player)}
                          className={cn(
                            "h-8 cursor-pointer gap-1.5 px-3 font-heading text-[10px] font-black uppercase tracking-widest",
                            isUsersTurn && isEligible
                              ? "bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
                              : "border-border/80 bg-card text-muted-foreground hover:border-border hover:text-foreground",
                          )}
                        >
                          {isAuctionMode ? (
                            <Gavel className="size-3.5" aria-hidden="true" />
                          ) : (
                            <UserPlus className="size-3.5" aria-hidden="true" />
                          )}
                          <span>
                            {isPendingThisPlayer
                              ? "Confirmando..."
                              : isUsersTurn && isEligible
                                ? isAuctionMode
                                  ? "Nomear"
                                  : "Escolher"
                                : isUsersTurn
                                  ? "Ver bloqueio"
                                  : "Inspecionar"}
                          </span>
                        </Button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
            {remainingCount > 0 && (
              <div className="flex items-center justify-center px-4 py-3.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setPaginationState({
                      filterKey,
                      limit: visibleLimit + POOL_PAGE_SIZE,
                    })
                  }
                  className="h-8 cursor-pointer border-border/80 bg-card px-4 font-heading text-[10px] font-bold uppercase tracking-widest text-foreground hover:border-primary/50 hover:text-primary"
                >
                  Mostrar mais atletas ({remainingCount} restantes)
                </Button>
              </div>
            )}
          </div>
        </ScrollArea>
      )}
    </section>
  );
}
