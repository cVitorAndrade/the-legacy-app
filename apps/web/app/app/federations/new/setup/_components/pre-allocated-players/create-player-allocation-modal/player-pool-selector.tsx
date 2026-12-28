"use client";

import { resolveDraftPositionCategory } from "@repo/draft-core";
import { Input } from "@repo/ui/components/ui/input";
import { cn } from "@repo/ui/lib/utils";
import {
  ArrowDownWideNarrow,
  ArrowDownAZ,
  Check,
  Filter,
  Lock,
  Search,
  Users,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  getPlayerPositionStyle,
  getRatingTextColor,
} from "../../../../../../../../lib/utils";
import type { PositionFilterCategory } from "../../draft-setup-types";
import type { Player as TablePlayer } from "../../player-selection-table/columns";

interface PlayerPoolSelectorProps {
  players: TablePlayer[];
  selectedPlayerIds: string[];
  originalEditingPlayerId?: string | null;
  isEditing?: boolean;
  hasTargetClub: boolean;
  getPlayerBlockReason?: (player: TablePlayer) => string | null;
  onTogglePlayer: (id: string) => void;
}

type SortMode = "overall" | "name";

const VIRTUAL_ROW_HEIGHT = 86;
const VIRTUAL_ROW_GAP = 6;
const VIRTUAL_ROW_STRIDE = VIRTUAL_ROW_HEIGHT + VIRTUAL_ROW_GAP;
const VIRTUAL_OVERSCAN = 6;
const DEFAULT_VIEWPORT_HEIGHT = 400;
const SEARCH_DEBOUNCE_MS = 150;

const SECTOR_PILLS: ReadonlyArray<{
  value: PositionFilterCategory;
  label: string;
  activeClass: string;
}> = [
  {
    value: "ALL",
    label: "Todos",
    activeClass: "bg-primary/15 border-primary/50 text-primary",
  },
  {
    value: "GK",
    label: "GK",
    activeClass:
      "bg-pos-goalkeeper/15 border-pos-goalkeeper/60 text-pos-goalkeeper",
  },
  {
    value: "DEF",
    label: "DEF",
    activeClass: "bg-pos-defender/15 border-pos-defender/60 text-pos-defender",
  },
  {
    value: "MID",
    label: "MID",
    activeClass:
      "bg-pos-midfielder/15 border-pos-midfielder/60 text-pos-midfielder",
  },
  {
    value: "FWD",
    label: "FWD",
    activeClass: "bg-pos-forward/15 border-pos-forward/60 text-pos-forward",
  },
];

function getPlayerInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0]?.[0] ?? ""}${parts[parts.length - 1]?.[0] ?? ""}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

function resolveClubDisplayName(player: TablePlayer): string {
  const fromWire = player.originalClubName?.trim();
  if (fromWire) return fromWire;
  const fromLegacy = player.originalClub?.trim();
  return fromLegacy || "Sem Clube";
}

export function PlayerPoolSelector({
  players,
  selectedPlayerIds,
  originalEditingPlayerId = null,
  isEditing = false,
  hasTargetClub,
  getPlayerBlockReason,
  onTogglePlayer,
}: PlayerPoolSelectorProps) {
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [sectorFilter, setSectorFilter] =
    useState<PositionFilterCategory>("ALL");
  const [sortBy, setSortBy] = useState<SortMode>("overall");
  const [onlyCompatible, setOnlyCompatible] = useState(false);

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(DEFAULT_VIEWPORT_HEIGHT);

  // Regra: A04-11 — debounce na busca para manter responsividade com ~5.183 atletas
  useEffect(() => {
    if (searchInput === "") {
      setDebouncedSearch("");
      return;
    }
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput);
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;

    const updateHeight = () => {
      const nextHeight = container.clientHeight;
      if (nextHeight > 0) {
        setViewportHeight(nextHeight);
      }
    };

    updateHeight();

    if (typeof ResizeObserver === "undefined") {
      return;
    }

    const observer = new ResizeObserver(() => {
      updateHeight();
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  const selectedSet = useMemo(
    () => new Set(selectedPlayerIds),
    [selectedPlayerIds],
  );

  const filteredPlayers = useMemo(() => {
    const trimmed = debouncedSearch.trim().toLowerCase();

    const matched = players.filter((player) => {
      // Regra: A04-08 — usa resolveDraftPositionCategory de @repo/draft-core (sem fallback FWD)
      if (
        sectorFilter !== "ALL" &&
        resolveDraftPositionCategory(player.position) !== sectorFilter
      ) {
        return false;
      }

      if (trimmed) {
        const clubLabel = resolveClubDisplayName(player).toLowerCase();
        const matchesQuery =
          player.name.toLowerCase().includes(trimmed) ||
          player.nationality.toLowerCase().includes(trimmed) ||
          clubLabel.includes(trimmed) ||
          player.position.toLowerCase().includes(trimmed);
        if (!matchesQuery) return false;
      }

      if (
        onlyCompatible &&
        hasTargetClub &&
        !selectedSet.has(player.id) &&
        getPlayerBlockReason?.(player)
      ) {
        return false;
      }

      return true;
    });

    return [...matched].sort((a, b) => {
      const aSelected = selectedSet.has(a.id) ? 1 : 0;
      const bSelected = selectedSet.has(b.id) ? 1 : 0;
      if (isEditing && aSelected !== bSelected) {
        return bSelected - aSelected;
      }

      if (sortBy === "overall") {
        if (b.overall !== a.overall) return b.overall - a.overall;
        return a.name.localeCompare(b.name);
      }

      return a.name.localeCompare(b.name);
    });
  }, [
    players,
    sectorFilter,
    debouncedSearch,
    onlyCompatible,
    hasTargetClub,
    selectedSet,
    getPlayerBlockReason,
    isEditing,
    sortBy,
  ]);

  useEffect(() => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
    }
    setScrollTop(0);
  }, [debouncedSearch, sectorFilter, sortBy, onlyCompatible]);

  // Regra: A04-11 — virtualização por janela visível mantendo DOM constante mesmo com 5.183 atletas
  const totalCount = filteredPlayers.length;
  const totalHeight =
    totalCount > 0 ? totalCount * VIRTUAL_ROW_STRIDE - VIRTUAL_ROW_GAP : 0;
  const startIndex = Math.max(
    0,
    Math.floor(scrollTop / VIRTUAL_ROW_STRIDE) - VIRTUAL_OVERSCAN,
  );
  const visibleCount =
    Math.ceil(viewportHeight / VIRTUAL_ROW_STRIDE) + VIRTUAL_OVERSCAN * 2;
  const endIndex = Math.min(totalCount, startIndex + visibleCount);
  const visiblePlayers = filteredPlayers.slice(startIndex, endIndex);

  const hasActiveLocalFilter =
    searchInput.trim().length > 0 || sectorFilter !== "ALL" || onlyCompatible;

  const handleResetFilters = () => {
    setSearchInput("");
    setDebouncedSearch("");
    setSectorFilter("ALL");
    setOnlyCompatible(false);
  };

  return (
    <div className="bg-card/40 border border-border/60 rounded-lg flex flex-col flex-1 min-h-0 md:overflow-hidden">
      <div className="border-b border-border/40 px-3.5 py-3 shrink-0 flex items-center justify-between gap-2 bg-card/30">
        <div className="flex items-center gap-2 min-w-0">
          <Users
            className="w-4 h-4 text-primary shrink-0"
            aria-hidden="true"
          />
          <h3 className="font-heading font-bold tracking-wider text-xs text-muted-foreground uppercase truncate">
            {isEditing ? "Escolher Atleta" : "Pool Disponível"}
          </h3>
          <span
            aria-live="polite"
            className="font-mono text-[10px] font-bold text-muted-foreground bg-muted/60 px-1.5 py-0.5 rounded-sm tabular-nums shrink-0"
          >
            {filteredPlayers.length}
          </span>
        </div>

        <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-primary bg-primary/10 border border-primary/25 px-2 py-0.5 rounded-sm tabular-nums shrink-0">
          {selectedPlayerIds.length}{" "}
          {selectedPlayerIds.length === 1 ? "selecionado" : "selecionados"}
        </span>
      </div>

      {/* Busca + Filtros rápidos de setor e ordenação */}
      <div className="p-3 border-b border-border/40 shrink-0 bg-background/40 space-y-2.5">
        <div className="relative group">
          <Search
            aria-hidden="true"
            className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground group-focus-within:text-primary transition-colors pointer-events-none"
          />
          <Input
            type="text"
            aria-label="Buscar jogador por nome, país, clube ou posição"
            placeholder="Buscar por nome, país, clube ou posição..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            className="w-full h-9 bg-bento-card border-border/60 pl-9 pr-8 text-sm font-sans text-foreground placeholder:text-muted-foreground"
          />
          {searchInput && (
            <button
              type="button"
              onClick={() => {
                setSearchInput("");
                setDebouncedSearch("");
              }}
              aria-label="Limpar busca"
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded text-muted-foreground hover:text-foreground cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            className="flex flex-wrap items-center gap-1"
            role="group"
            aria-label="Filtrar pool por setor"
          >
            {SECTOR_PILLS.map((pill) => {
              const isActive = sectorFilter === pill.value;
              return (
                <button
                  key={pill.value}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => setSectorFilter(pill.value)}
                  className={cn(
                    "px-2 py-1 rounded-sm border font-heading text-[10px] font-bold uppercase tracking-wider transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    isActive
                      ? pill.activeClass
                      : "bg-bento-card/60 border-border/70 text-muted-foreground hover:text-foreground hover:border-border",
                  )}
                >
                  {pill.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5">
            {hasTargetClub && (
              <button
                type="button"
                aria-pressed={onlyCompatible}
                onClick={() => setOnlyCompatible((prev) => !prev)}
                className={cn(
                  "inline-flex items-center gap-1 px-2 py-1 rounded-sm border font-heading text-[10px] font-bold uppercase tracking-wider transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  onlyCompatible
                    ? "bg-secondary/15 border-secondary/50 text-secondary"
                    : "bg-bento-card/60 border-border/70 text-muted-foreground hover:text-foreground",
                )}
              >
                <Filter className="w-3 h-3" aria-hidden="true" />
                Só disponíveis
              </button>
            )}

            <button
              type="button"
              onClick={() =>
                setSortBy((prev) => (prev === "overall" ? "name" : "overall"))
              }
              aria-label={`Ordenação atual: ${sortBy === "overall" ? "maior overall" : "ordem alfabética"}. Clique para alternar.`}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-sm border border-border/70 bg-bento-card/60 font-heading text-[10px] font-bold uppercase tracking-wider text-muted-foreground hover:text-foreground transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {sortBy === "overall" ? (
                <>
                  <ArrowDownWideNarrow className="w-3 h-3" aria-hidden="true" />
                  OVR
                </>
              ) : (
                <>
                  <ArrowDownAZ className="w-3 h-3" aria-hidden="true" />
                  A–Z
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Lista rolável virtualizada */}
      <div
        ref={scrollContainerRef}
        onScroll={(event) => setScrollTop(event.currentTarget.scrollTop)}
        className="md:flex-1 overflow-y-auto h-64 md:h-auto md:min-h-0 p-2.5 scrollbar-thin"
      >
        {totalCount === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-muted-foreground space-y-2.5 py-8 px-4 text-center">
            <Search className="w-7 h-7" aria-hidden="true" />
            <p className="text-sm font-sans font-medium">
              {hasActiveLocalFilter
                ? "Nenhum atleta encontrado com os filtros atuais."
                : "Todos os atletas da base já possuem vínculo direto."}
            </p>
            {hasActiveLocalFilter && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="font-heading text-xs font-bold uppercase tracking-wider text-primary hover:underline cursor-pointer rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Limpar filtros
              </button>
            )}
          </div>
        ) : (
          <div
            className="relative w-full"
            style={{ height: `${totalHeight}px` }}
          >
            {visiblePlayers.map((player, offset) => {
              const absoluteIndex = startIndex + offset;
              const top = absoluteIndex * VIRTUAL_ROW_STRIDE;
              const isSelected = selectedSet.has(player.id);
              const isOriginal = originalEditingPlayerId === player.id;
              const blockReason =
                !isSelected && hasTargetClub
                  ? (getPlayerBlockReason?.(player) ?? null)
                  : null;
              const isBlocked = Boolean(blockReason);
              const positionStyle = getPlayerPositionStyle(player.position);
              const clubLabel = resolveClubDisplayName(player);

              return (
                <button
                  key={player.id}
                  type="button"
                  aria-pressed={isSelected}
                  title={blockReason ?? undefined}
                  onClick={() => onTogglePlayer(player.id)}
                  style={{
                    position: "absolute",
                    top: `${top}px`,
                    left: 0,
                    right: 0,
                    height: `${VIRTUAL_ROW_HEIGHT}px`,
                  }}
                  className={cn(
                    "w-full group flex items-center gap-3 py-2 px-2.5 bg-bento-card border rounded-md transition-colors motion-reduce:transition-none duration-200 text-left overflow-hidden cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    isSelected
                      ? "border-primary/70 bg-primary/10 shadow-[inset_3px_0_0_var(--primary)]"
                      : isBlocked
                        ? "border-destructive/25 bg-bento-card/60 hover:border-destructive/45"
                        : "border-border/70 hover:bg-card hover:border-border",
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      "size-5 rounded-sm border flex items-center justify-center shrink-0 transition-colors motion-reduce:transition-none",
                      isSelected
                        ? "bg-primary border-primary text-primary-foreground"
                        : isBlocked
                          ? "bg-destructive/10 border-destructive/30 text-destructive"
                          : "bg-background/60 border-border group-hover:border-primary/50",
                    )}
                  >
                    {isSelected ? (
                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                    ) : isBlocked ? (
                      <Lock className="w-3 h-3" />
                    ) : null}
                  </span>

                  <span
                    aria-hidden="true"
                    className={cn(
                      "w-9 h-9 rounded-md border flex items-center justify-center font-heading font-black text-[11px] uppercase shrink-0 transition-colors motion-reduce:transition-none",
                      isSelected
                        ? "border-primary/40 bg-primary/15 text-primary"
                        : isBlocked
                          ? "border-border/50 bg-muted/40 text-muted-foreground"
                          : "border-border/60 bg-muted/60 text-muted-foreground group-hover:text-foreground",
                    )}
                  >
                    {getPlayerInitials(player.name)}
                  </span>

                  <span className="flex-1 flex justify-between items-center min-w-0 gap-2">
                    <span className="flex flex-col justify-center min-w-0">
                      <span className="flex items-center gap-1.5 min-w-0">
                        <span
                          className={cn(
                            "text-sm font-heading font-black uppercase truncate transition-colors",
                            isSelected
                              ? "text-foreground"
                              : isBlocked
                                ? "text-muted-foreground"
                                : "text-foreground/90 group-hover:text-foreground",
                          )}
                        >
                          {player.name}
                        </span>
                        {isOriginal && (
                          <span className="font-mono text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-sm bg-secondary/15 text-secondary border border-secondary/30 shrink-0">
                            Atual
                          </span>
                        )}
                      </span>

                      <span className="flex items-center gap-1.5 mt-1 min-w-0">
                        <span
                          className={cn(
                            "text-[10px] rounded-sm font-bold uppercase tracking-wider px-1.5 py-0.5 border font-heading leading-none shrink-0",
                            positionStyle.bg,
                            positionStyle.border,
                            positionStyle.text,
                          )}
                        >
                          {player.position || "—"}
                        </span>
                        <span className="text-[11px] font-sans text-muted-foreground truncate">
                          {clubLabel} • {player.nationality}
                        </span>
                      </span>

                      {blockReason && (
                        <span className="text-[10px] font-mono font-bold text-destructive mt-0.5 truncate">
                          {blockReason}
                        </span>
                      )}
                    </span>

                    <span className="flex flex-col items-end justify-center shrink-0 pl-1">
                      <span
                        className={cn(
                          "text-xl font-heading font-black leading-none tabular-nums tracking-tight",
                          getRatingTextColor(player.overall),
                        )}
                      >
                        {player.overall}
                      </span>
                      <span className="text-[9px] font-mono font-bold text-muted-foreground uppercase tracking-widest mt-0.5">
                        OVR
                      </span>
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
