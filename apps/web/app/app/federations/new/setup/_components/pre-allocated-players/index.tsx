"use client";

import { useMemo, useState } from "react";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@repo/ui/components/ui/avatar";
import { Button } from "@repo/ui/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@repo/ui/components/ui/card";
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
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  LayoutGrid,
  Link,
  Pencil,
  Plus,
  PlusCircle,
  RotateCcw,
  Search,
  Shield,
  Trash2,
  UserPlus,
  X,
} from "lucide-react";
import {
  getPlayerPositionStyle,
  getRatingTextColor,
} from "../../../../../../../lib/utils";
import type {
  FederationClub,
  OverallDistributionRule,
  PositionCounts,
  PreAllocatedPlayer,
} from "../draft-setup-types";
import type { Player as TablePlayer } from "../player-selection-table/columns";
import { AllocatedPlayerCard } from "./allocated-player-card";
import { PreAllocatedPlayersEmptyState } from "./pre-allocated-players-empty-state";
import { CreatePlayerAllocationModal } from "./create-player-allocation-modal";

interface PreAllocatedPlayersProps {
  allocations: PreAllocatedPlayer[];
  allCatalogClubs: FederationClub[];
  allCatalogPlayers: TablePlayer[];
  selectedClubs: FederationClub[];
  selectedPlayers: TablePlayer[];
  positionCounts: PositionCounts;
  overallRules: OverallDistributionRule[];
  onAddAllocations: (allocations: Array<Omit<PreAllocatedPlayer, "id">>) => void;
  onUpdateAllocation: (
    allocationId: string,
    allocation: Omit<PreAllocatedPlayer, "id">,
  ) => void;
  onRemoveAllocation: (allocationId: string) => void;
  onReactivateClub?: (clubId: string) => void;
  onReincludePlayerInPool?: (playerId: string) => void;
}

type ViewMode = "cards" | "grouped";

const CARDS_PREVIEW_LIMIT = 6;

type ClubAllocationGroup = {
  clubId: string;
  clubName: string;
  clubLogoUrl?: string;
  clubAbbreviation?: string;
  isInactive: boolean;
  canReactivateClub: boolean;
  items: PreAllocatedPlayer[];
};

export function PreAllocatedPlayers({
  allocations,
  allCatalogClubs,
  allCatalogPlayers,
  selectedClubs,
  selectedPlayers,
  positionCounts,
  overallRules,
  onAddAllocations,
  onUpdateAllocation,
  onRemoveAllocation,
  onReactivateClub,
  onReincludePlayerInPool,
}: PreAllocatedPlayersProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingAllocation, setEditingAllocation] =
    useState<PreAllocatedPlayer | null>(null);
  const [createInitialClubId, setCreateInitialClubId] = useState<string | null>(
    null,
  );

  const [viewMode, setViewMode] = useState<ViewMode>("cards");
  const [searchTerm, setSearchTerm] = useState("");
  const [clubFilter, setClubFilter] = useState<string>("ALL");
  const [showAllCards, setShowAllCards] = useState(false);

  const selectedClubsMap = useMemo(() => {
    const map = new Map<string, FederationClub>();
    for (const club of selectedClubs) {
      map.set(club.id, club);
    }
    return map;
  }, [selectedClubs]);

  const catalogClubIds = useMemo(
    () => new Set(allCatalogClubs.map((club) => club.id)),
    [allCatalogClubs],
  );

  const selectedPlayersMap = useMemo(() => {
    const map = new Map<string, TablePlayer>();
    for (const player of selectedPlayers) {
      map.set(player.id, player);
    }
    return map;
  }, [selectedPlayers]);

  const catalogPlayersMap = useMemo(() => {
    const map = new Map<string, TablePlayer>();
    for (const player of allCatalogPlayers) {
      map.set(player.id, player);
    }
    return map;
  }, [allCatalogPlayers]);

  const duplicatePlayerIds = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of allocations) {
      counts.set(item.playerId, (counts.get(item.playerId) ?? 0) + 1);
    }
    const dups = new Set<string>();
    for (const [playerId, count] of counts.entries()) {
      if (count > 1) dups.add(playerId);
    }
    return dups;
  }, [allocations]);

  const clubFilterOptions = useMemo(() => {
    const counts = new Map<string, { id: string; name: string; count: number }>();
    for (const item of allocations) {
      const existing = counts.get(item.allocatedClubId);
      if (existing) {
        existing.count += 1;
      } else {
        counts.set(item.allocatedClubId, {
          id: item.allocatedClubId,
          name: item.allocatedAt,
          count: 1,
        });
      }
    }
    return Array.from(counts.values()).sort((a, b) =>
      a.name.localeCompare(b.name),
    );
  }, [allocations]);

  const effectiveClubFilter =
    clubFilter === "ALL" ||
    clubFilterOptions.some((option) => option.id === clubFilter)
      ? clubFilter
      : "ALL";

  const filteredAllocations = useMemo(() => {
    const trimmed = searchTerm.trim().toLowerCase();
    return allocations.filter((item) => {
      if (
        effectiveClubFilter !== "ALL" &&
        item.allocatedClubId !== effectiveClubFilter
      ) {
        return false;
      }
      if (!trimmed) return true;
      return (
        item.name.toLowerCase().includes(trimmed) ||
        item.allocatedAt.toLowerCase().includes(trimmed) ||
        item.positions.some((pos) => pos.toLowerCase().includes(trimmed))
      );
    });
  }, [allocations, effectiveClubFilter, searchTerm]);

  const groupedByClub = useMemo<ClubAllocationGroup[]>(() => {
    const groupsMap = new Map<string, ClubAllocationGroup>();
    for (const item of filteredAllocations) {
      const club = selectedClubsMap.get(item.allocatedClubId);
      const existing = groupsMap.get(item.allocatedClubId);
      if (existing) {
        existing.items.push(item);
      } else {
        groupsMap.set(item.allocatedClubId, {
          clubId: item.allocatedClubId,
          clubName: club?.name ?? item.allocatedAt,
          clubLogoUrl: club?.logoUrl,
          clubAbbreviation: club?.abbreviation,
          isInactive: !club,
          canReactivateClub: !club && catalogClubIds.has(item.allocatedClubId),
          items: [item],
        });
      }
    }

    return Array.from(groupsMap.values())
      .map((group) => ({
        ...group,
        items: [...group.items].sort((a, b) => b.overall - a.overall),
      }))
      .sort((a, b) => {
        if (a.isInactive !== b.isInactive) return a.isInactive ? -1 : 1;
        return a.clubName.localeCompare(b.clubName);
      });
  }, [filteredAllocations, selectedClubsMap, catalogClubIds]);

  const hasActiveFilter =
    searchTerm.trim().length > 0 || effectiveClubFilter !== "ALL";
  const shouldTruncateCards =
    viewMode === "cards" &&
    !hasActiveFilter &&
    !showAllCards &&
    filteredAllocations.length > CARDS_PREVIEW_LIMIT;
  const visibleCardAllocations = shouldTruncateCards
    ? filteredAllocations.slice(0, CARDS_PREVIEW_LIMIT)
    : filteredAllocations;
  const hiddenCardsCount =
    filteredAllocations.length - visibleCardAllocations.length;
  const uniqueClubsLinkedCount = clubFilterOptions.length;

  const handleOpenEditAllocation = (allocation: PreAllocatedPlayer) => {
    setCreateInitialClubId(null);
    setEditingAllocation(allocation);
    setIsModalOpen(true);
  };

  const handleOpenCreateModal = (clubId: string | null = null) => {
    setEditingAllocation(null);
    setCreateInitialClubId(clubId);
    setIsModalOpen(true);
  };

  const handleResetFilters = () => {
    setSearchTerm("");
    setClubFilter("ALL");
  };

  const canCreateAllocation =
    selectedClubs.length > 0 && selectedPlayers.length > 0;

  return (
    <Card>
      <CardHeader className="p-4 flex flex-col sm:flex-row gap-4 sm:justify-between sm:items-start">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle className="font-heading font-bold tracking-tight uppercase text-lg">
              <h2>Alocação Direta de Jogadores</h2>
            </CardTitle>
            {allocations.length > 0 && (
              <span className="font-mono text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-sm border bg-muted/50 border-border text-muted-foreground tabular-nums">
                {allocations.length}{" "}
                {allocations.length === 1 ? "vínculo" : "vínculos"} •{" "}
                {uniqueClubsLinkedCount}{" "}
                {uniqueClubsLinkedCount === 1 ? "clube" : "clubes"}
              </span>
            )}
          </div>
          <CardDescription className="font-medium">
            Pule o sorteio geral para jogadores específicos. Vínculos com clubes
            inativos ou atletas fora da base bloqueiam o avanço e podem ser
            corrigidos em um clique abaixo.
          </CardDescription>
        </div>

        <div className="shrink-0">
          <Button
            type="button"
            disabled={!canCreateAllocation}
            onClick={() => handleOpenCreateModal(null)}
            className="font-semibold font-heading cursor-pointer"
          >
            <PlusCircle aria-hidden="true" /> Vincular Jogador
          </Button>
        </div>
      </CardHeader>

      <CardContent className="px-4 pb-4 space-y-4">
        {allocations.length === 0 ? (
          <PreAllocatedPlayersEmptyState
            disabled={!canCreateAllocation}
            onOpenCreateModal={() => handleOpenCreateModal(null)}
          />
        ) : (
          <>
            {/* Barra compacta de busca, filtro por clube e modo de visualização */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-lg border border-border/60 bg-card/30 p-2.5">
              <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0">
                <div className="relative flex-1 min-w-[180px] max-w-xs">
                  <Search
                    aria-hidden="true"
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none"
                  />
                  <Input
                    type="text"
                    value={searchTerm}
                    onChange={(event) => setSearchTerm(event.target.value)}
                    aria-label="Filtrar vínculos por atleta, clube ou posição"
                    placeholder="Buscar atleta, clube ou posição..."
                    className="h-8 pl-8 pr-7 text-xs bg-bento-card border-border/60"
                  />
                  {searchTerm && (
                    <button
                      type="button"
                      onClick={() => setSearchTerm("")}
                      aria-label="Limpar busca de vínculos"
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1 rounded text-muted-foreground hover:text-foreground cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <X className="w-3 h-3" aria-hidden="true" />
                    </button>
                  )}
                </div>

                {clubFilterOptions.length > 1 && (
                  <Select
                    value={effectiveClubFilter}
                    onValueChange={setClubFilter}
                  >
                    <SelectTrigger
                      aria-label="Filtrar vínculos por clube"
                      className="h-8 w-44 text-xs bg-bento-card border-border/60"
                    >
                      <SelectValue placeholder="Todos os clubes" />
                    </SelectTrigger>
                    <SelectContent className="max-h-64">
                      <SelectItem value="ALL">
                        Todos os clubes ({allocations.length})
                      </SelectItem>
                      {clubFilterOptions.map((option) => (
                        <SelectItem key={option.id} value={option.id}>
                          {option.name} ({option.count})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}

                {hasActiveFilter && (
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="font-heading text-[10px] font-bold uppercase tracking-wider text-muted-foreground hover:text-foreground px-1.5 py-1 rounded cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    Limpar
                  </button>
                )}
              </div>

              <div
                role="group"
                aria-label="Modo de visualização dos vínculos"
                className="inline-flex items-center gap-1 rounded-md border border-border/70 bg-bento-card p-0.5 shrink-0"
              >
                <button
                  type="button"
                  aria-pressed={viewMode === "cards"}
                  onClick={() => setViewMode("cards")}
                  className={cn(
                    "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-sm font-heading text-[11px] font-bold uppercase tracking-wider transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    viewMode === "cards"
                      ? "bg-primary/15 text-primary border border-primary/40"
                      : "text-muted-foreground hover:text-foreground border border-transparent",
                  )}
                >
                  <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
                  Cards
                </button>
                <button
                  type="button"
                  aria-pressed={viewMode === "grouped"}
                  onClick={() => setViewMode("grouped")}
                  className={cn(
                    "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-sm font-heading text-[11px] font-bold uppercase tracking-wider transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    viewMode === "grouped"
                      ? "bg-primary/15 text-primary border border-primary/40"
                      : "text-muted-foreground hover:text-foreground border border-transparent",
                  )}
                >
                  <Shield className="w-3.5 h-3.5" aria-hidden="true" />
                  Por Clube
                </button>
              </div>
            </div>

            {filteredAllocations.length === 0 ? (
              <div
                aria-live="polite"
                className="rounded-lg border border-dashed border-border/70 bg-card/20 py-8 px-4 text-center space-y-2"
              >
                <p className="text-sm font-sans font-medium text-muted-foreground">
                  Nenhum vínculo encontrado para o filtro aplicado.
                </p>
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="font-heading text-xs font-bold uppercase tracking-wider text-primary hover:underline cursor-pointer rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  Limpar filtros
                </button>
              </div>
            ) : viewMode === "cards" ? (
              <div className="space-y-3">
                <div
                  className={cn(
                    "grid grid-cols-1 sm:grid-cols-2 2xl:grid-cols-3 gap-4",
                    visibleCardAllocations.length > CARDS_PREVIEW_LIMIT &&
                      "max-h-[460px] overflow-y-auto scrollbar-thin pr-1",
                  )}
                >
                  {visibleCardAllocations.map((allocation) => {
                    const isClubInactive = !selectedClubsMap.has(
                      allocation.allocatedClubId,
                    );
                    const isOutsidePool = !selectedPlayersMap.has(
                      allocation.playerId,
                    );
                    const isDuplicate = duplicatePlayerIds.has(
                      allocation.playerId,
                    );
                    const hasBlocker =
                      isClubInactive || isOutsidePool || isDuplicate;
                    const catalogPlayer = catalogPlayersMap.get(
                      allocation.playerId,
                    );
                    const canReincludePlayer =
                      isOutsidePool &&
                      Boolean(catalogPlayer) &&
                      Boolean(onReincludePlayerInPool);
                    const canReactivateClub =
                      isClubInactive &&
                      catalogClubIds.has(allocation.allocatedClubId) &&
                      Boolean(onReactivateClub);
                    const displayOverall =
                      catalogPlayer?.overall ?? allocation.overall;
                    const displayPositions = catalogPlayer
                      ? [catalogPlayer.position]
                      : allocation.positions.filter(Boolean);

                    return (
                      <AllocatedPlayerCard.Root
                        key={allocation.id}
                        className={
                          hasBlocker
                            ? "border-destructive/45 border-l-destructive"
                            : undefined
                        }
                      >
                        <AllocatedPlayerCard.EditTrigger
                          aria-label={`Editar vínculo de ${allocation.name} com ${allocation.allocatedAt}`}
                          onClick={() => handleOpenEditAllocation(allocation)}
                        />

                        <AllocatedPlayerCard.Header>
                          <AllocatedPlayerCard.Info>
                            <AllocatedPlayerCard.Status
                              icon={
                                hasBlocker ? (
                                  <AlertTriangle
                                    className="w-3 h-3 text-destructive"
                                    aria-hidden="true"
                                  />
                                ) : (
                                  <Link
                                    className="w-3 h-3"
                                    aria-hidden="true"
                                  />
                                )
                              }
                              targetName={allocation.allocatedAt}
                              className={
                                hasBlocker ? "text-destructive" : undefined
                              }
                            >
                              {isClubInactive
                                ? "Clube inativo:"
                                : "Vinculado ao"}
                            </AllocatedPlayerCard.Status>

                            <AllocatedPlayerCard.Name>
                              {allocation.name}
                            </AllocatedPlayerCard.Name>
                          </AllocatedPlayerCard.Info>

                          <AllocatedPlayerCard.Overall value={displayOverall} />
                        </AllocatedPlayerCard.Header>

                        {/* Badges de erro bloqueante + Quick-Fixes (A04-04) */}
                        {hasBlocker && (
                          <div className="relative z-20 flex flex-wrap items-center gap-1.5 pt-1">
                            {isClubInactive && (
                              <span className="inline-flex items-center gap-1 rounded-sm border border-destructive/40 bg-destructive/15 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-destructive">
                                <AlertTriangle
                                  className="w-2.5 h-2.5"
                                  aria-hidden="true"
                                />
                                Clube inativo
                              </span>
                            )}
                            {isOutsidePool && (
                              <span className="inline-flex items-center gap-1 rounded-sm border border-destructive/40 bg-destructive/15 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-destructive">
                                <AlertTriangle
                                  className="w-2.5 h-2.5"
                                  aria-hidden="true"
                                />
                                Fora da base
                              </span>
                            )}
                            {isDuplicate && (
                              <span className="inline-flex items-center gap-1 rounded-sm border border-destructive/40 bg-destructive/15 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-destructive">
                                Duplicado
                              </span>
                            )}

                            <div className="flex flex-wrap items-center gap-1.5 w-full mt-1">
                              {canReactivateClub && (
                                <button
                                  type="button"
                                  aria-label={`Reativar clube ${allocation.allocatedAt}`}
                                  onClick={(event) => {
                                    event.stopPropagation();
                                    onReactivateClub?.(
                                      allocation.allocatedClubId,
                                    );
                                  }}
                                  className="inline-flex items-center gap-1 rounded-sm border border-primary/40 bg-primary/10 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-wider text-primary hover:bg-primary/20 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                >
                                  <RotateCcw
                                    className="w-2.5 h-2.5"
                                    aria-hidden="true"
                                  />
                                  Reativar clube
                                </button>
                              )}
                              {canReincludePlayer && (
                                <button
                                  type="button"
                                  aria-label={`Re-incluir ${allocation.name} na base de jogadores`}
                                  onClick={(event) => {
                                    event.stopPropagation();
                                    onReincludePlayerInPool?.(
                                      allocation.playerId,
                                    );
                                  }}
                                  className="inline-flex items-center gap-1 rounded-sm border border-primary/40 bg-primary/10 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-wider text-primary hover:bg-primary/20 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                >
                                  <UserPlus
                                    className="w-2.5 h-2.5"
                                    aria-hidden="true"
                                  />
                                  Re-incluir na base
                                </button>
                              )}
                              <button
                                type="button"
                                aria-label={`Remover vínculo de ${allocation.name} com ${allocation.allocatedAt}`}
                                onClick={(event) => {
                                  event.stopPropagation();
                                  onRemoveAllocation(allocation.id);
                                }}
                                className="inline-flex items-center gap-1 rounded-sm border border-destructive/35 bg-destructive/10 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-wider text-destructive hover:bg-destructive/20 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                              >
                                <Trash2
                                  className="w-2.5 h-2.5"
                                  aria-hidden="true"
                                />
                                Remover vínculo
                              </button>
                            </div>
                          </div>
                        )}

                        <AllocatedPlayerCard.Footer>
                          <AllocatedPlayerCard.Positions>
                            {displayPositions.map((pos) => (
                              <AllocatedPlayerCard.PositionBadge
                                key={pos}
                                position={pos}
                              />
                            ))}
                          </AllocatedPlayerCard.Positions>

                          <div className="flex items-center gap-1">
                            <span
                              aria-hidden="true"
                              className="p-1.5 text-muted-foreground/60 group-hover:text-foreground transition-colors motion-reduce:transition-none"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </span>
                            <AllocatedPlayerCard.Action
                              title={`Excluir vínculo de ${allocation.name}`}
                              aria-label={`Excluir vínculo de ${allocation.name}`}
                              onClick={() => onRemoveAllocation(allocation.id)}
                            >
                              <Trash2 className="w-4 h-4" aria-hidden="true" />
                            </AllocatedPlayerCard.Action>
                          </div>
                        </AllocatedPlayerCard.Footer>
                      </AllocatedPlayerCard.Root>
                    );
                  })}
                </div>

                {!hasActiveFilter &&
                  filteredAllocations.length > CARDS_PREVIEW_LIMIT && (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border/50">
                      <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                        Exibindo {visibleCardAllocations.length} de{" "}
                        {filteredAllocations.length} vínculos
                      </span>

                      <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setViewMode("grouped")}
                          className="font-heading text-xs uppercase tracking-wider text-muted-foreground hover:text-foreground cursor-pointer"
                        >
                          <Shield className="w-3.5 h-3.5" aria-hidden="true" />
                          Agrupar por clube
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setShowAllCards((prev) => !prev)}
                          className="font-heading text-xs uppercase tracking-wider cursor-pointer"
                        >
                          {showAllCards ? (
                            <>
                              <ChevronUp
                                className="w-3.5 h-3.5"
                                aria-hidden="true"
                              />
                              Recolher
                            </>
                          ) : (
                            <>
                              <ChevronDown
                                className="w-3.5 h-3.5"
                                aria-hidden="true"
                              />
                              Mostrar todos (+{hiddenCardsCount})
                            </>
                          )}
                        </Button>
                      </div>
                    </div>
                  )}
              </div>
            ) : (
              /* Visão agrupada por clube */
              <div
                className={cn(
                  "grid grid-cols-1 lg:grid-cols-2 gap-3",
                  (groupedByClub.length > 4 ||
                    filteredAllocations.length > CARDS_PREVIEW_LIMIT) &&
                    "max-h-[480px] overflow-y-auto scrollbar-thin pr-1",
                )}
              >
                {groupedByClub.map((group) => (
                  <div
                    key={group.clubId}
                    className={cn(
                      "rounded-lg border bg-bento-card overflow-hidden flex flex-col",
                      group.isInactive
                        ? "border-destructive/50"
                        : "border-border",
                    )}
                  >
                    <div className="px-3.5 py-2.5 border-b border-border/60 bg-card/40 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Avatar className="h-7 w-7 bg-muted/40 rounded-sm p-0.5 border border-border/50 shrink-0">
                          {group.clubLogoUrl && (
                            <AvatarImage
                              src={group.clubLogoUrl}
                              alt={`Logo do ${group.clubName}`}
                              className="object-contain"
                            />
                          )}
                          <AvatarFallback className="bg-transparent">
                            <Shield
                              className="w-3.5 h-3.5 text-muted-foreground"
                              aria-hidden="true"
                            />
                          </AvatarFallback>
                        </Avatar>

                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-heading font-black text-xs uppercase tracking-wide text-foreground truncate">
                              {group.clubName}
                            </span>
                            {group.isInactive && (
                              <span className="inline-flex items-center gap-1 font-mono text-[9px] font-bold uppercase px-1.5 py-0.5 rounded-sm bg-destructive/15 text-destructive shrink-0">
                                <AlertTriangle
                                  className="w-2.5 h-2.5"
                                  aria-hidden="true"
                                />
                                Clube inativo
                              </span>
                            )}
                          </div>
                          <span className="font-mono text-[10px] text-muted-foreground tabular-nums">
                            {group.items.length}{" "}
                            {group.items.length === 1
                              ? "atleta vinculado"
                              : "atletas vinculados"}
                          </span>
                        </div>
                      </div>

                      {group.canReactivateClub && onReactivateClub ? (
                        <button
                          type="button"
                          aria-label={`Reativar clube ${group.clubName}`}
                          onClick={() => onReactivateClub(group.clubId)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-sm border border-primary/40 bg-primary/10 hover:bg-primary/20 font-heading text-[10px] font-bold uppercase tracking-wider text-primary transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <RotateCcw className="w-3 h-3" aria-hidden="true" />
                          Reativar clube
                        </button>
                      ) : (
                        !group.isInactive &&
                        selectedPlayers.length > 0 && (
                          <button
                            type="button"
                            onClick={() => handleOpenCreateModal(group.clubId)}
                            aria-label={`Adicionar vínculo para ${group.clubName}`}
                            title={`Vincular atleta ao ${group.clubName}`}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-sm border border-border bg-card/60 hover:border-primary/50 hover:text-primary font-heading text-[10px] font-bold uppercase tracking-wider text-muted-foreground transition-colors motion-reduce:transition-none cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            <Plus className="w-3 h-3" aria-hidden="true" />
                            Vincular
                          </button>
                        )
                      )}
                    </div>

                    <ul className="divide-y divide-border/40 max-h-64 overflow-y-auto scrollbar-thin">
                      {group.items.map((allocation) => {
                        const catalogPlayer = catalogPlayersMap.get(
                          allocation.playerId,
                        );
                        const isOutsidePool = !selectedPlayersMap.has(
                          allocation.playerId,
                        );
                        const canReincludePlayer =
                          isOutsidePool &&
                          Boolean(catalogPlayer) &&
                          Boolean(onReincludePlayerInPool);
                        // Regra: A04-15, T01-09 — sem fallback silencioso "CF"
                        const primaryPos =
                          catalogPlayer?.position ??
                          allocation.positions[0] ??
                          "—";
                        const posStyle = getPlayerPositionStyle(primaryPos);
                        const displayOverall =
                          catalogPlayer?.overall ?? allocation.overall;

                        return (
                          <li
                            key={allocation.id}
                            className="relative group flex items-center justify-between gap-2 px-3 py-2 hover:bg-card/60 transition-colors motion-reduce:transition-none"
                          >
                            <button
                              type="button"
                              aria-label={`Editar vínculo de ${allocation.name} com ${group.clubName}`}
                              onClick={() =>
                                handleOpenEditAllocation(allocation)
                              }
                              className="absolute inset-0 z-10 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
                            />

                            <div className="flex items-center gap-2 min-w-0 relative z-20 pointer-events-none">
                              <span
                                className={cn(
                                  "text-[10px] font-heading font-bold uppercase px-1.5 py-0.5 rounded-sm border leading-none shrink-0",
                                  posStyle.bg,
                                  posStyle.border,
                                  posStyle.text,
                                )}
                              >
                                {primaryPos}
                              </span>
                              <span className="font-heading font-bold text-xs uppercase text-foreground truncate">
                                {allocation.name}
                              </span>
                              {isOutsidePool && (
                                <span className="inline-flex items-center gap-0.5 rounded-sm bg-destructive/15 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-destructive shrink-0">
                                  Fora da base
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-2 shrink-0 relative z-20 pointer-events-none">
                              {canReincludePlayer && (
                                <button
                                  type="button"
                                  aria-label={`Re-incluir ${allocation.name} na base de jogadores`}
                                  onClick={(event) => {
                                    event.stopPropagation();
                                    onReincludePlayerInPool?.(
                                      allocation.playerId,
                                    );
                                  }}
                                  className="pointer-events-auto inline-flex items-center gap-1 rounded-sm border border-primary/40 bg-primary/10 px-1.5 py-0.5 font-heading text-[9px] font-bold uppercase text-primary hover:bg-primary/20 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                >
                                  Re-incluir
                                </button>
                              )}
                              <span
                                className={cn(
                                  "font-heading font-black text-sm tabular-nums",
                                  getRatingTextColor(displayOverall),
                                )}
                              >
                                {displayOverall}
                              </span>
                              <span
                                aria-hidden="true"
                                className="text-muted-foreground/60 group-hover:text-foreground transition-colors motion-reduce:transition-none"
                              >
                                <Pencil className="w-3 h-3" />
                              </span>
                              <button
                                type="button"
                                title={`Excluir vínculo de ${allocation.name}`}
                                aria-label={`Excluir vínculo de ${allocation.name}`}
                                onClick={() =>
                                  onRemoveAllocation(allocation.id)
                                }
                                className="pointer-events-auto p-1 rounded-sm text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                              >
                                <Trash2
                                  className="w-3.5 h-3.5"
                                  aria-hidden="true"
                                />
                              </button>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </CardContent>

      <CreatePlayerAllocationModal
        open={isModalOpen}
        onOpenChange={setIsModalOpen}
        editingAllocation={editingAllocation}
        initialClubId={createInitialClubId}
        selectedClubs={selectedClubs}
        selectedPlayers={selectedPlayers}
        existingAllocations={allocations}
        positionCounts={positionCounts}
        overallRules={overallRules}
        onCreateAllocations={onAddAllocations}
        onUpdateAllocation={onUpdateAllocation}
        onRemoveAllocation={onRemoveAllocation}
      />
    </Card>
  );
}
