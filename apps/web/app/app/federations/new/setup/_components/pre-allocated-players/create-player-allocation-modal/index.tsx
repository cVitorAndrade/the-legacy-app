"use client";

import { Button } from "@repo/ui/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@repo/ui/components/ui/dialog";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@repo/ui/components/ui/avatar";
import { cn } from "@repo/ui/lib/utils";
import {
  AlertTriangle,
  ClipboardList,
  Link2,
  Shield,
  Trash2,
  UserPlus,
  X,
} from "lucide-react";
import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import z from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  getPlayerPositionStyle,
  getPositionCategory,
  getRating,
  getRatingTextColor,
} from "../../../../../../../../lib/utils";
import type {
  PlayerRating,
  PositionCategory,
} from "../../../../../../../../types/players";
import type {
  FederationClub,
  OverallDistributionRule,
  PositionCounts,
  PreAllocatedPlayer,
} from "../../draft-setup-types";
import type { Player as TablePlayer } from "../../player-selection-table/columns";
import { TargetClubSelector } from "./target-club-selector";
import { PositionDistributionStats } from "./position-distribution-stats";
import {
  OverallDistributionStats,
  type OverallAllocationStatRow,
} from "./overall-distribution-stats";
import { PlayerPoolSelector } from "./player-pool-selector";

const createPlayerAllocationSchema = z.object({
  selectedPlayers: z
    .array(z.string())
    .min(1, "Selecione pelo menos um jogador para vincular"),
  targetClub: z.string().min(1, "Clube alvo é obrigatório"),
});

type CreatePlayerAllocationFormData = z.infer<
  typeof createPlayerAllocationSchema
>;

interface CreatePlayerAllocationModalProps {
  children?: ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  editingAllocation?: PreAllocatedPlayer | null;
  initialClubId?: string | null;
  selectedClubs: FederationClub[];
  selectedPlayers: TablePlayer[];
  existingAllocations: PreAllocatedPlayer[];
  positionCounts: PositionCounts;
  overallRules: OverallDistributionRule[];
  onCreateAllocations?: (
    allocations: Array<Omit<PreAllocatedPlayer, "id">>,
  ) => void;
  onUpdateAllocation?: (
    allocationId: string,
    allocation: Omit<PreAllocatedPlayer, "id">,
  ) => void;
  onRemoveAllocation?: (allocationId: string) => void;
}

const POSITION_LABELS: Record<PositionCategory, string> = {
  GK: "Goleiros (GK)",
  DEF: "Defensores (DEF)",
  MID: "Meio-campistas (MID)",
  FWD: "Atacantes (FWD)",
};

const DEFAULT_OVERALL_TIERS: ReadonlyArray<{
  id: PlayerRating;
  label: string;
  min: number;
  max: number;
}> = [
  { id: "elite", label: "OVR 90+", min: 90, max: 99 },
  { id: "great", label: "OVR 80–89", min: 80, max: 89 },
  { id: "good", label: "OVR 75–79", min: 75, max: 79 },
  { id: "common", label: "OVR 60–74", min: 60, max: 74 },
];

export function CreatePlayerAllocationModal({
  children,
  open: controlledOpen,
  onOpenChange: controlledOnOpenChange,
  editingAllocation = null,
  initialClubId = null,
  selectedClubs,
  selectedPlayers,
  existingAllocations,
  positionCounts,
  overallRules,
  onCreateAllocations,
  onUpdateAllocation,
  onRemoveAllocation,
}: CreatePlayerAllocationModalProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const [blockMessage, setBlockMessage] = useState<string | null>(null);
  const prevOpenRef = useRef(false);

  const isControlled = controlledOpen !== undefined;
  const open = isControlled ? controlledOpen : internalOpen;
  const isEditing = Boolean(editingAllocation);

  const setOpen = (nextOpen: boolean) => {
    if (!isControlled) {
      setInternalOpen(nextOpen);
    }
    controlledOnOpenChange?.(nextOpen);
  };

  const { watch, setValue, handleSubmit, reset } =
    useForm<CreatePlayerAllocationFormData>({
      resolver: zodResolver(createPlayerAllocationSchema),
      defaultValues: {
        selectedPlayers: [],
        targetClub: "",
      },
    });

  const selectedPlayerIds = watch("selectedPlayers");
  const selectedClubId = watch("targetClub");

  const otherAllocations = useMemo(() => {
    if (!open) return [];
    return editingAllocation
      ? existingAllocations.filter((item) => item.id !== editingAllocation.id)
      : existingAllocations;
  }, [open, existingAllocations, editingAllocation]);

  const alreadyAllocatedPlayerIds = useMemo(
    () => new Set(otherAllocations.map((item) => item.playerId)),
    [otherAllocations],
  );

  const availablePoolPlayers = useMemo(() => {
    if (!open) return [];
    const filtered = selectedPlayers.filter(
      (player) => !alreadyAllocatedPlayerIds.has(player.id),
    );
    if (
      editingAllocation &&
      !filtered.some((player) => player.id === editingAllocation.playerId)
    ) {
      return [
        {
          id: editingAllocation.playerId,
          name: editingAllocation.name,
          position: editingAllocation.positions[0] ?? "CF",
          overall: editingAllocation.overall,
          nationality: "Fora da base",
          originalClub: editingAllocation.allocatedAt,
        },
        ...filtered,
      ];
    }
    return filtered;
  }, [open, selectedPlayers, alreadyAllocatedPlayerIds, editingAllocation]);

  const playersMap = useMemo(() => {
    const map: Record<string, TablePlayer> = {};
    for (const player of availablePoolPlayers) {
      map[player.id] = player;
    }
    return map;
  }, [availablePoolPlayers]);

  const pickedPlayers = useMemo(
    () =>
      selectedPlayerIds
        .map((id) => playersMap[id])
        .filter((player): player is TablePlayer => Boolean(player)),
    [selectedPlayerIds, playersMap],
  );

  const allocationCountByClub = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const item of otherAllocations) {
      counts[item.allocatedClubId] = (counts[item.allocatedClubId] ?? 0) + 1;
    }
    if (selectedClubId && pickedPlayers.length > 0) {
      counts[selectedClubId] =
        (counts[selectedClubId] ?? 0) + pickedPlayers.length;
    }
    return counts;
  }, [otherAllocations, selectedClubId, pickedPlayers.length]);

  const selectedClub = useMemo(
    () => selectedClubs.find((club) => club.id === selectedClubId) ?? null,
    [selectedClubs, selectedClubId],
  );

  const squadTotal =
    positionCounts.goalkeepers +
    positionCounts.defenders +
    positionCounts.midfielders +
    positionCounts.forwards;

  const maxPositionComposition = useMemo<Record<PositionCategory, number>>(
    () => ({
      GK: positionCounts.goalkeepers,
      DEF: positionCounts.defenders,
      MID: positionCounts.midfielders,
      FWD: positionCounts.forwards,
    }),
    [positionCounts],
  );

  const clubExistingAllocations = useMemo(() => {
    if (!selectedClubId) return [];
    return otherAllocations.filter(
      (item) => item.allocatedClubId === selectedClubId,
    );
  }, [otherAllocations, selectedClubId]);

  const basePositionComposition = useMemo<Record<PositionCategory, number>>(() => {
    const counts: Record<PositionCategory, number> = {
      GK: 0,
      DEF: 0,
      MID: 0,
      FWD: 0,
    };

    for (const item of clubExistingAllocations) {
      const primaryPosition = item.positions[0];
      if (!primaryPosition) continue;
      const category = getPositionCategory(primaryPosition);
      counts[category] += 1;
    }
    return counts;
  }, [clubExistingAllocations]);

  const selectionCounts = useMemo(() => {
    return pickedPlayers.reduce<Record<PositionCategory, number>>(
      (counts, player) => {
        const category = getPositionCategory(player.position);
        counts[category] += 1;
        return counts;
      },
      { GK: 0, DEF: 0, MID: 0, FWD: 0 },
    );
  }, [pickedPlayers]);

  const overallStatRows = useMemo<OverallAllocationStatRow[]>(() => {
    if (overallRules.length > 0) {
      return overallRules.map((rule) => {
        const base = clubExistingAllocations.filter(
          (item) =>
            item.overall >= rule.range.min && item.overall <= rule.range.max,
        ).length;
        const added = pickedPlayers.filter(
          (player) =>
            player.overall >= rule.range.min &&
            player.overall <= rule.range.max,
        ).length;

        return {
          id: rule.id,
          label: `OVR ${rule.range.min}–${rule.range.max}`,
          tier: getRating(rule.range.min),
          base,
          added,
          max: rule.quantity,
        };
      });
    }

    return DEFAULT_OVERALL_TIERS.map((tier) => {
      const base = clubExistingAllocations.filter(
        (item) => item.overall >= tier.min && item.overall <= tier.max,
      ).length;
      const added = pickedPlayers.filter(
        (player) => player.overall >= tier.min && player.overall <= tier.max,
      ).length;

      return {
        id: tier.id,
        label: tier.label,
        tier: tier.id,
        base,
        added,
        max: squadTotal,
      };
    });
  }, [clubExistingAllocations, overallRules, pickedPlayers, squadTotal]);

  const validateCandidateForClub = useCallback(
    (
      player: TablePlayer,
      clubId: string,
      alreadyPickedIds: string[],
    ): string | null => {
      const allocationsForClub = otherAllocations.filter(
        (item) => item.allocatedClubId === clubId,
      );
      const currentPicked = alreadyPickedIds
        .map((pickedId) => playersMap[pickedId])
        .filter((item): item is TablePlayer => Boolean(item));

      const category = getPositionCategory(player.position);
      const existingPosCount = allocationsForClub.filter((item) => {
        const primaryPos = item.positions[0];
        return primaryPos
          ? getPositionCategory(primaryPos) === category
          : false;
      }).length;
      const pickedPosCount = currentPicked.filter(
        (item) => getPositionCategory(item.position) === category,
      ).length;

      if (existingPosCount + pickedPosCount >= maxPositionComposition[category]) {
        return `Limite atingido para ${POSITION_LABELS[category]} (${maxPositionComposition[category]} por elenco).`;
      }

      for (const rule of overallRules) {
        if (
          player.overall >= rule.range.min &&
          player.overall <= rule.range.max
        ) {
          const existingInRange = allocationsForClub.filter(
            (item) =>
              item.overall >= rule.range.min && item.overall <= rule.range.max,
          ).length;
          const pickedInRange = currentPicked.filter(
            (item) =>
              item.overall >= rule.range.min && item.overall <= rule.range.max,
          ).length;

          if (existingInRange + pickedInRange >= rule.quantity) {
            return `Limite da faixa OVR ${rule.range.min}–${rule.range.max} (${rule.quantity}/clube) já foi atingido para este clube.`;
          }
        }
      }

      return null;
    },
    [maxPositionComposition, otherAllocations, overallRules, playersMap],
  );

  const currentClubOverallCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const rule of overallRules) {
      const existingInRange = clubExistingAllocations.filter(
        (item) =>
          item.overall >= rule.range.min && item.overall <= rule.range.max,
      ).length;
      const pickedInRange = isEditing
        ? 0
        : pickedPlayers.filter(
            (player) =>
              player.overall >= rule.range.min &&
              player.overall <= rule.range.max,
          ).length;
      counts.set(rule.id, existingInRange + pickedInRange);
    }
    return counts;
  }, [clubExistingAllocations, isEditing, overallRules, pickedPlayers]);

  const getPlayerBlockReason = useCallback(
    (player: TablePlayer): string | null => {
      if (!selectedClubId) return null;

      const category = getPositionCategory(player.position);
      const currentPosCount =
        basePositionComposition[category] +
        (isEditing ? 0 : selectionCounts[category]);
      if (currentPosCount >= maxPositionComposition[category]) {
        return `Limite atingido para ${POSITION_LABELS[category]} (${maxPositionComposition[category]} por elenco).`;
      }

      for (const rule of overallRules) {
        if (
          player.overall >= rule.range.min &&
          player.overall <= rule.range.max
        ) {
          const usedInRange = currentClubOverallCounts.get(rule.id) ?? 0;
          if (usedInRange >= rule.quantity) {
            return `Limite da faixa OVR ${rule.range.min}–${rule.range.max} (${rule.quantity}/clube) atingido.`;
          }
        }
      }

      return null;
    },
    [
      basePositionComposition,
      currentClubOverallCounts,
      isEditing,
      maxPositionComposition,
      overallRules,
      selectedClubId,
      selectionCounts,
    ],
  );

  useEffect(() => {
    const justOpened = open && !prevOpenRef.current;
    prevOpenRef.current = open;
    if (!justOpened) return;

    if (editingAllocation) {
      const clubIsActive = selectedClubs.some(
        (club) => club.id === editingAllocation.allocatedClubId,
      );
      reset({
        selectedPlayers: [editingAllocation.playerId],
        targetClub: clubIsActive ? editingAllocation.allocatedClubId : "",
      });
      setBlockMessage(
        clubIsActive
          ? null
          : `O clube anterior (${editingAllocation.allocatedAt}) está inativo. Selecione um clube participante para atualizar o vínculo.`,
      );
    } else {
      setBlockMessage(null);
      const preferredClubId =
        initialClubId &&
        selectedClubs.some((club) => club.id === initialClubId)
          ? initialClubId
          : (selectedClubs[0]?.id ?? "");
      reset({
        selectedPlayers: [],
        targetClub: preferredClubId,
      });
    }
  }, [open, editingAllocation, initialClubId, selectedClubs, reset]);

  const handleTogglePlayer = (id: string) => {
    setBlockMessage(null);

    if (!selectedClubId) {
      setBlockMessage(
        "Selecione um Clube de Destino antes de escolher os jogadores.",
      );
      return;
    }

    const isSelecting = !selectedPlayerIds.includes(id);

    if (!isSelecting) {
      const updatedPlayers = selectedPlayerIds.filter((pId) => pId !== id);
      setValue("selectedPlayers", updatedPlayers);
      return;
    }

    const player = playersMap[id];
    if (!player) return;

    const alreadyPickedIds = isEditing ? [] : selectedPlayerIds;
    const error = validateCandidateForClub(
      player,
      selectedClubId,
      alreadyPickedIds,
    );
    if (error) {
      setBlockMessage(error);
      return;
    }

    setValue("selectedPlayers", isEditing ? [id] : [...selectedPlayerIds, id]);
  };

  const handleClearSelectedPlayers = () => {
    setBlockMessage(null);
    setValue("selectedPlayers", []);
  };

  const handleTeamChange = (newClubId: string) => {
    setBlockMessage(null);
    setValue("targetClub", newClubId);

    if (isEditing && newClubId && selectedPlayerIds.length === 1) {
      const currentPlayerId = selectedPlayerIds[0];
      const currentPlayer = currentPlayerId
        ? playersMap[currentPlayerId]
        : undefined;
      if (currentPlayer) {
        const error = validateCandidateForClub(currentPlayer, newClubId, []);
        if (!error) {
          return;
        }
        setBlockMessage(
          `${currentPlayer.name} não pôde ser mantido no novo clube: ${error}`,
        );
      }
    }

    setValue("selectedPlayers", []);
  };

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
  };

  const handleDeleteCurrentAllocation = () => {
    if (!editingAllocation || !onRemoveAllocation) return;
    onRemoveAllocation(editingAllocation.id);
    setOpen(false);
  };

  const onSubmit = (data: CreatePlayerAllocationFormData) => {
    const club = selectedClubs.find((item) => item.id === data.targetClub);
    if (!club) return;

    const newAllocations: Array<Omit<PreAllocatedPlayer, "id">> = [];
    for (const playerId of data.selectedPlayers) {
      const player = playersMap[playerId];
      if (!player) continue;
      newAllocations.push({
        playerId: player.id,
        name: player.name,
        positions: [player.position],
        allocatedClubId: club.id,
        allocatedAt: club.name,
        overall: player.overall,
      });
    }

    if (editingAllocation) {
      const updated = newAllocations[0];
      if (updated) {
        onUpdateAllocation?.(editingAllocation.id, updated);
      }
    } else if (newAllocations.length > 0) {
      onCreateAllocations?.(newAllocations);
    }
    setOpen(false);
  };

  const totalClubAllocatedAfterSave =
    clubExistingAllocations.length + pickedPlayers.length;
  const clubCapacityPct =
    squadTotal > 0
      ? Math.min(100, Math.round((totalClubAllocatedAfterSave / squadTotal) * 100))
      : 0;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      {children && <DialogTrigger asChild>{children}</DialogTrigger>}

      <DialogContent className="max-w-5xl w-[calc(100vw-1.5rem)] sm:w-[calc(100vw-2rem)] h-[92dvh] md:h-[86dvh] md:max-h-[820px] border-border p-0 gap-0 shadow-2xl flex flex-col overflow-hidden">
        <form
          onSubmit={handleSubmit(onSubmit)}
          className="flex flex-col flex-1 min-h-0 md:overflow-hidden overflow-y-auto scrollbar-thin"
        >
          <DialogHeader className="pl-4 pr-12 py-3.5 sm:pl-5 sm:pr-12 sm:py-4 border-b border-border/60 bg-card/40 shrink-0 text-left space-y-1.5">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 bg-primary/10 px-2 py-0.5 rounded-sm border border-primary/30 w-fit">
                <span
                  aria-hidden="true"
                  className="size-1.5 bg-primary rounded-full motion-safe:animate-pulse"
                />
                <span className="text-primary font-heading font-bold text-[10px] tracking-widest uppercase">
                  {isEditing ? "Editando Vínculo" : "Alocação Direta"}
                </span>
              </span>
            </div>

            <DialogTitle className="font-heading font-black text-xl sm:text-2xl uppercase tracking-tight text-foreground">
              {isEditing
                ? "Editar Vínculo de Jogador"
                : "Vincular Jogadores a um Clube"}
            </DialogTitle>
            <DialogDescription className="font-sans text-xs sm:text-sm font-medium text-muted-foreground">
              {isEditing
                ? "Troque o clube de destino ou escolha outro atleta respeitando as cotas de posição e overall."
                : "Escolha o clube alvo e selecione os atletas que entram direto no elenco, pulando a roleta do draft."}
            </DialogDescription>
          </DialogHeader>

          {blockMessage && (
            <div
              role="alert"
              className="mx-4 sm:mx-5 mt-3 flex items-center justify-between gap-2.5 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive shrink-0"
            >
              <span className="flex items-center gap-2 min-w-0">
                <AlertTriangle
                  className="w-4 h-4 shrink-0"
                  aria-hidden="true"
                />
                <span>{blockMessage}</span>
              </span>
              <button
                type="button"
                onClick={() => setBlockMessage(null)}
                aria-label="Fechar aviso"
                className="p-0.5 rounded text-destructive/80 hover:text-destructive cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] gap-4 p-4 sm:p-5 flex-1 md:min-h-0 md:overflow-hidden">
            {/* Coluna esquerda: Clube + Pool filtrável */}
            <div className="flex flex-col h-full min-h-0 gap-3.5">
              <TargetClubSelector
                clubs={selectedClubs}
                value={selectedClubId}
                squadTotal={squadTotal}
                allocationCountByClub={allocationCountByClub}
                onChange={handleTeamChange}
              />

              <PlayerPoolSelector
                players={availablePoolPlayers}
                selectedPlayerIds={selectedPlayerIds}
                originalEditingPlayerId={editingAllocation?.playerId ?? null}
                isEditing={isEditing}
                hasTargetClub={Boolean(selectedClubId)}
                getPlayerBlockReason={getPlayerBlockReason}
                onTogglePlayer={handleTogglePlayer}
              />
            </div>

            {/* Coluna direita: Resumo do Clube + Selecionados + Cotas */}
            <div className="bg-card/40 border border-border/60 rounded-lg h-full min-h-0 md:overflow-hidden flex flex-col">
              <div className="border-b border-border/40 px-4 py-3 bg-card/30 flex items-center justify-between gap-2 shrink-0">
                <h3 className="font-heading font-bold tracking-wider text-xs flex items-center gap-2 text-muted-foreground uppercase">
                  <ClipboardList
                    className="w-4 h-4 text-primary"
                    aria-hidden="true"
                  />
                  Resumo &amp; Impacto no Clube
                </h3>
                {selectedClub && (
                  <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-foreground tabular-nums">
                    {totalClubAllocatedAfterSave}/{squadTotal} no elenco
                  </span>
                )}
              </div>

              <div className="p-4 flex flex-col gap-5 flex-1 min-h-0 md:overflow-y-auto scrollbar-thin">
                {/* Resumo visual do clube + barra de ocupação */}
                {selectedClub ? (
                  <div className="rounded-lg border border-border/70 bg-bento-card p-3 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Avatar className="h-7 w-7 bg-muted/40 rounded-sm p-0.5 border border-border/50 shrink-0">
                          <AvatarImage
                            src={selectedClub.logoUrl}
                            alt={`Logo do ${selectedClub.name}`}
                            className="object-contain"
                          />
                          <AvatarFallback className="bg-transparent">
                            <Shield
                              className="w-3.5 h-3.5 text-muted-foreground"
                              aria-hidden="true"
                            />
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          <p className="font-heading font-black text-xs uppercase tracking-wide text-foreground truncate">
                            {selectedClub.name}
                          </p>
                          <p className="font-mono text-[10px] text-muted-foreground tabular-nums">
                            {clubExistingAllocations.length}{" "}
                            {isEditing
                              ? clubExistingAllocations.length === 1
                                ? "outro vinculado"
                                : "outros vinculados"
                              : clubExistingAllocations.length === 1
                                ? "já vinculado"
                                : "já vinculados"}
                            {pickedPlayers.length > 0 && (
                              <span className="text-primary font-bold">
                                {" "}
                                + {pickedPlayers.length}{" "}
                                {isEditing
                                  ? "neste vínculo"
                                  : pickedPlayers.length === 1
                                    ? "novo"
                                    : "novos"}
                              </span>
                            )}
                          </p>
                        </div>
                      </div>

                      <span className="font-mono text-[10px] font-bold text-primary bg-primary/10 px-2 py-0.5 rounded-sm tabular-nums shrink-0">
                        {clubCapacityPct}%
                      </span>
                    </div>

                    <div
                      aria-hidden="true"
                      className="h-1.5 w-full rounded-full bg-muted/60 overflow-hidden"
                    >
                      <div
                        className="h-full bg-primary rounded-full transition-all motion-reduce:transition-none duration-300"
                        style={{ width: `${clubCapacityPct}%` }}
                      />
                    </div>

                    {clubExistingAllocations.length > 0 && (
                      <div className="pt-2 border-t border-border/50 space-y-1.5">
                        <span className="font-mono text-[9px] font-bold uppercase tracking-widest text-muted-foreground">
                          Já vinculados ao clube
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {clubExistingAllocations.map((item) => (
                            <span
                              key={item.id}
                              className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-sm border border-border/70 bg-card/60 text-[11px] font-heading font-bold text-foreground/90 tabular-nums"
                            >
                              <Link2
                                className="w-3 h-3 text-muted-foreground shrink-0"
                                aria-hidden="true"
                              />
                              <span className="truncate max-w-[120px]">
                                {item.name}
                              </span>
                              <span className="font-mono text-[9px] text-muted-foreground">
                                {item.positions[0]}
                              </span>
                              <span
                                className={cn(
                                  "font-mono text-[10px] font-black",
                                  getRatingTextColor(item.overall),
                                )}
                              >
                                {item.overall}
                              </span>
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="rounded-lg border border-dashed border-border/70 bg-bento-card/50 p-3.5 text-xs text-muted-foreground text-center">
                    Selecione um clube à esquerda para visualizar as cotas e os
                    atletas já vinculados.
                  </div>
                )}

                {/* Bandeja de atletas selecionados agora */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="font-heading font-bold text-xs text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                      <UserPlus
                        className="w-3.5 h-3.5 text-primary"
                        aria-hidden="true"
                      />
                      {isEditing ? "Atleta do Vínculo" : "Selecionados Agora"}
                    </h4>
                    {pickedPlayers.length > 1 && (
                      <button
                        type="button"
                        onClick={handleClearSelectedPlayers}
                        className="font-heading text-[10px] font-bold uppercase tracking-wider text-muted-foreground hover:text-destructive transition-colors cursor-pointer rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        Limpar todos
                      </button>
                    )}
                  </div>

                  {pickedPlayers.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-border/70 bg-bento-card/40 px-3 py-2.5 text-xs text-muted-foreground">
                      Clique nos jogadores da lista ao lado para incluí-los neste
                      vínculo.
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {pickedPlayers.map((player) => {
                        const posStyle = getPlayerPositionStyle(player.position);
                        return (
                          <span
                            key={player.id}
                            className="inline-flex items-center gap-1.5 pl-2 pr-1 py-1 rounded-md border border-primary/40 bg-primary/10 text-xs font-heading font-bold text-foreground tabular-nums"
                          >
                            <span
                              className={cn(
                                "text-[9px] font-bold uppercase px-1 py-0.5 rounded-sm border leading-none",
                                posStyle.bg,
                                posStyle.border,
                                posStyle.text,
                              )}
                            >
                              {player.position}
                            </span>
                            <span className="truncate max-w-[130px]">
                              {player.name}
                            </span>
                            <span
                              className={cn(
                                "font-mono text-[10px] font-black",
                                getRatingTextColor(player.overall),
                              )}
                            >
                              {player.overall}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleTogglePlayer(player.id)}
                              aria-label={`Remover ${player.name} da seleção`}
                              className="p-0.5 rounded-sm text-muted-foreground hover:text-destructive hover:bg-destructive/15 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            >
                              <X className="w-3 h-3" aria-hidden="true" />
                            </button>
                          </span>
                        );
                      })}
                    </div>
                  )}
                </div>

                <PositionDistributionStats
                  baseComposition={basePositionComposition}
                  maxComposition={maxPositionComposition}
                  selectionCounts={selectionCounts}
                />

                <OverallDistributionStats
                  rows={overallStatRows}
                  hasCustomRules={overallRules.length > 0}
                />
              </div>
            </div>
          </div>

          <DialogFooter className="px-4 py-3.5 sm:px-5 border-t border-border/60 bg-card/40 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3 shrink-0 sm:space-x-0">
            <div className="flex items-center justify-between sm:justify-start gap-3 min-w-0">
              {isEditing && onRemoveAllocation && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleDeleteCurrentAllocation}
                  className="text-destructive hover:text-destructive hover:bg-destructive/10 font-heading text-xs font-bold uppercase tracking-wider cursor-pointer shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  Remover vínculo
                </Button>
              )}

              <p className="text-xs font-sans font-medium text-muted-foreground truncate">
                {selectedClub && pickedPlayers.length > 0 ? (
                  isEditing ? (
                    <>
                      Salvar{" "}
                      <strong className="text-foreground">
                        {pickedPlayers[0]?.name}
                      </strong>{" "}
                      em{" "}
                      <strong className="text-primary">
                        {selectedClub.name}
                      </strong>
                    </>
                  ) : (
                    <>
                      Vincular{" "}
                      <strong className="text-foreground">
                        {pickedPlayers.length}{" "}
                        {pickedPlayers.length === 1 ? "atleta" : "atletas"}
                      </strong>{" "}
                      ao{" "}
                      <strong className="text-primary">
                        {selectedClub.name}
                      </strong>
                    </>
                  )
                ) : (
                  "Escolha um clube e ao menos 1 atleta para continuar."
                )}
              </p>
            </div>

            <div className="flex items-center justify-end gap-2.5 shrink-0">
              <DialogClose asChild>
                <Button
                  variant="outline"
                  className="font-semibold cursor-pointer"
                  type="button"
                >
                  Cancelar
                </Button>
              </DialogClose>

              <Button
                type="submit"
                disabled={selectedPlayerIds.length === 0 || !selectedClubId}
                className="flex items-center justify-center gap-2 px-5 py-2.5 bg-primary text-primary-foreground hover:bg-primary/90 font-heading font-black text-xs tracking-widest uppercase rounded-md transition-all motion-reduce:transition-none shadow-[0_0_15px_color-mix(in_srgb,var(--primary)_30%,transparent)] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none"
              >
                {isEditing
                  ? "Salvar Alterações"
                  : pickedPlayers.length > 1
                    ? `Criar ${pickedPlayers.length} Vínculos`
                    : "Criar Vínculo"}
              </Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
