import Link from "next/link";
import {
  ArrowUpRight,
  Lock,
  Shield,
  Sliders,
  Users,
} from "lucide-react";
import { WIZARD_ROUTES } from "../../_shared/wizard-steps";
import type { DraftSetupContext } from "./draft-types";
import type { DraftValidationSummary } from "./draft-validation";

interface DraftContextBarProps {
  setup: DraftSetupContext;
  validation: DraftValidationSummary;
}

export function DraftContextBar({ setup, validation }: DraftContextBarProps) {
  const activeClubIds = new Set(setup.selectedClubs.map((club) => club.id));
  const activePlayerIds = new Set(
    setup.selectedPlayers.map((player) => player.id),
  );
  const totalPreAllocations = setup.preAllocatedPlayers.length;
  const invalidPreAllocationsCount = setup.preAllocatedPlayers.filter(
    (item) =>
      !activeClubIds.has(item.allocatedClubId) ||
      !activePlayerIds.has(item.playerId),
  ).length;

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-border/60 bg-bento-card/70 px-4 py-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-muted-foreground tabular-nums">
        <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-foreground/80">
          Base Herdada
        </span>
        <span aria-hidden="true" className="text-border">
          |
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Shield className="size-3.5 text-primary" aria-hidden="true" />
          <strong className="font-heading text-foreground">
            {setup.selectedClubs.length}
          </strong>{" "}
          {setup.selectedClubs.length === 1 ? "clube" : "clubes"}
        </span>
        <span aria-hidden="true" className="text-muted-foreground/50">
          •
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Users className="size-3.5 text-secondary" aria-hidden="true" />
          <strong className="font-heading text-foreground">
            {validation.totalPlayersPerClub}
          </strong>{" "}
          atl./clube ({validation.requiredPlayersTotal} vagas)
        </span>
        <span aria-hidden="true" className="text-muted-foreground/50">
          •
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Sliders className="size-3.5 text-quaternary" aria-hidden="true" />
          <strong className="font-heading text-foreground">
            {setup.overallRules.length}
          </strong>{" "}
          {setup.overallRules.length === 1 ? "faixa OVR" : "faixas OVR"}
        </span>
        <span aria-hidden="true" className="text-muted-foreground/50">
          •
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Lock className="size-3.5 text-primary/80" aria-hidden="true" />
          <strong className="font-heading text-foreground">
            {totalPreAllocations}
          </strong>{" "}
          pré-alocados
          {invalidPreAllocationsCount > 0 && (
            <span className="font-heading font-bold text-destructive">
              ({invalidPreAllocationsCount} invál.)
            </span>
          )}
        </span>
        <span aria-hidden="true" className="text-muted-foreground/50">
          •
        </span>
        <span>
          Pool:{" "}
          <strong className="font-heading text-foreground">
            {setup.selectedPlayers.length}
          </strong>{" "}
          ({validation.surplusPlayersCount} excedentes)
        </span>
      </div>

      <Link
        href={WIZARD_ROUTES.setup}
        className="inline-flex items-center gap-1 font-heading text-[10px] font-bold uppercase tracking-widest px-2.5 py-1 rounded-sm bg-card text-muted-foreground border border-border/70 hover:border-primary/40 hover:text-primary transition-colors w-fit shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span>Editar Base</span>
        <ArrowUpRight className="size-3" aria-hidden="true" />
      </Link>
    </div>
  );
}
