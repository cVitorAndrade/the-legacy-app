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
  Search,
  Shield,
  Trash2,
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
}

type ViewMode = "cards" | "grouped";

const CARDS_PREVIEW_LIMIT = 6;

type ClubAllocationGroup = {
  clubId: string;
  clubName: string;
  clubLogoUrl?: string;
  clubAbbreviation?: string;
  isInactive: boolean;
  items: PreAllocatedPlayer[];
};

export function PreAllocatedPlayers({
  allocations,
  selectedClubs,
  selectedPlayers,
  positionCounts,
  overallRules,
  onAddAllocations,
  onUpdateAllocation,
  onRemoveAllocation,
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
  }, [filteredAllocations, selectedClubsMap]);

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
            Pule o sorteio geral para jogadores específicos. Clique em qualquer
            vínculo para editar o clube ou o atleta, ou alterne para a visão por
            clube quando houver muitos atletas vinculados.
          </CardDescription>
        </div>

        <div className="shrink-0">
          <Button
            type="button"
            disabled={
              selectedClubs.length === 0 || selectedPlayers.length === 0
            }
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
            selectedClubs={selectedClubs}
            selectedPlayers={selectedPlayers}
            existingAllocations={allocations}
            positionCounts={positionCounts}
            overallRules={overallRules}
            onCreateAllocations={onAddAllocations}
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

                    return (
                      <AllocatedPlayerCard.Root
                        key={allocation.id}
                        className={
                          isClubInactive ? "border-l-quaternary" : undefined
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
                                isClubInactive ? (
                                  <AlertTriangle
                                    className="w-3 h-3 text-quaternary"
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
                                isClubInactive ? "text-quaternary" : undefined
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

                          <AllocatedPlayerCard.Overall
                            value={allocation.overall}
                          />
                        </AllocatedPlayerCard.Header>

                        <AllocatedPlayerCard.Footer>
                          <AllocatedPlayerCard.Positions>
                            {allocation.positions.map((pos) => (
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
              /* Visão agrupada por clube (compacta e escalável para dezenas de vínculos) */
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
                        ? "border-quaternary/45"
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
                              <span className="inline-flex items-center gap-1 font-mono text-[9px] font-bold uppercase px-1.5 py-0.5 rounded-sm bg-quaternary/15 text-quaternary shrink-0">
                                <AlertTriangle
                                  className="w-2.5 h-2.5"
                                  aria-hidden="true"
                                />
                                Inativo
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

                      {!group.isInactive && selectedPlayers.length > 0 && (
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
                      )}
                    </div>

                    <ul className="divide-y divide-border/40 max-h-64 overflow-y-auto scrollbar-thin">
                      {group.items.map((allocation) => {
                        const primaryPos = allocation.positions[0] ?? "CF";
                        const posStyle = getPlayerPositionStyle(primaryPos);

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
                            </div>

                            <div className="flex items-center gap-2 shrink-0 relative z-20 pointer-events-none">
                              <span
                                className={cn(
                                  "font-heading font-black text-sm tabular-nums",
                                  getRatingTextColor(allocation.overall),
                                )}
                              >
                                {allocation.overall}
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
