"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Dices,
  EyeOff,
  Layers,
  Lock,
  PlusCircle,
  RefreshCw,
  Shield,
  Ticket,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
} from "lucide-react";
import { Button } from "@repo/ui/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@repo/ui/components/ui/dialog";
import { Input } from "@repo/ui/components/ui/input";
import { Label } from "@repo/ui/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@repo/ui/components/ui/select";
import { cn } from "@repo/ui/lib/utils";
import {
  CLUB_DRAW_MODE_DESCRIPTIONS,
  CLUB_DRAW_MODE_LABELS,
  CLUB_DRAW_MODE_SHORT_LABELS,
  MAX_CLUB_DRAW_SEED_LENGTH,
  validateClubDrawPots,
  type ClubAssignmentPolicy,
  type ClubDrawMode,
  type ClubDrawParticipant,
  type ClubDrawPotValidationResult,
  type LockedClubDrawRound,
  type OnboardingClub,
  type OnboardingDivision,
} from "../../../_shared/club-assignment";
import {
  MEMBERSHIP_ROLE_LABELS,
  MEMBERSHIP_STATUS_LABELS,
} from "../../../_shared/user-memberships";
import { ClubDrawOfficialResultsCard } from "./club-draw-official-results-card";

const NO_POT_VALUE = "__no_pot__";
// eslint-disable-next-line no-control-regex
const CONTROL_CHAR_PATTERN = /[\x00-\x1f\x7f]/;

const MULTI_DIVISION_DRAW_MODES: ReadonlyArray<ClubDrawMode> = [
  "random_all",
  "top_down_divisions",
  "division_pots",
];

interface ClubDrawLobbyProps {
  clubs: readonly OnboardingClub[];
  divisions: readonly OnboardingDivision[];
  policy: ClubAssignmentPolicy;
  timezone?: string;
  roundNumber: number;
  drawMode: ClubDrawMode;
  participants: readonly ClubDrawParticipant[];
  potValidation?: ClubDrawPotValidationResult | null;
  lockedRounds: readonly LockedClubDrawRound[];
  currentMemberId: string | null;
  isDrawLocked: boolean;
  hasActiveDraftSession?: boolean;
  isAdminViewer: boolean;
  canCheckIn?: boolean;
  isMutating?: boolean;
  isRefreshingLobby?: boolean;
  onToggleCheckIn: () => void;
  onRefreshLobby: () => void;
  onOpenNewRound: (drawMode?: ClubDrawMode) => void;
  onUpdateDrawMode: (drawMode: ClubDrawMode) => void;
  onAdminSetCheckin: (
    memberId: string,
    checkedIn: boolean,
    potDivisionId?: string | null,
  ) => void;
  onAdminSetPot: (memberId: string, potDivisionId: string | null) => void;
  onLockDraw: (adminTag?: string) => void;
}

/**
 * Regra: FED-MEM-05, FED-MEM-06, FED-MEM-09, FED-INV-01 (A13-01..15)
 * Lobby 100% cego pré-lock com suporte a múltiplos modos (`random_all`, `top_down_divisions`,
 * `division_pots`), potes parciais por `divisionId`, gestão de check-ins pelo admin,
 * múltiplas rodadas e auditoria pós-lock permanente.
 */
export function ClubDrawLobby({
  clubs,
  divisions,
  policy,
  timezone = "America/Sao_Paulo",
  roundNumber,
  drawMode,
  participants,
  potValidation,
  lockedRounds,
  currentMemberId,
  isDrawLocked,
  hasActiveDraftSession = false,
  isAdminViewer,
  canCheckIn = true,
  isMutating = false,
  isRefreshingLobby = false,
  onToggleCheckIn,
  onRefreshLobby,
  onOpenNewRound,
  onUpdateDrawMode,
  onAdminSetCheckin,
  onAdminSetPot,
  onLockDraw,
}: ClubDrawLobbyProps) {
  const [adminTagInput, setAdminTagInput] = useState("");
  const [adminTagError, setAdminTagError] = useState<string | null>(null);
  const [isConfirmLockOpen, setIsConfirmLockOpen] = useState(false);

  const hasMultipleDivisions = divisions.length > 1;
  const effectiveDrawMode: ClubDrawMode = hasMultipleDivisions
    ? drawMode
    : "random_all";

  const currentParticipant = participants.find(
    (p) => currentMemberId !== null && p.memberId === currentMemberId,
  );
  const isCurrentUserCheckedIn = currentParticipant?.checkedIn ?? false;
  const checkedInCount = participants.filter((p) => p.checkedIn).length;

  const eligibleVacantClubs = useMemo(
    () =>
      clubs.filter(
        (club) =>
          club.managerId === null &&
          club.isOccupied !== true &&
          club.isReservedByInvite !== true,
      ),
    [clubs],
  );

  const reservedByInviteClubs = useMemo(
    () =>
      clubs.filter(
        (club) =>
          club.managerId === null &&
          club.isOccupied !== true &&
          club.isReservedByInvite === true,
      ),
    [clubs],
  );

  const sortedDivisions = useMemo(
    () =>
      [...divisions].sort((a, b) =>
        a.divisionLevel !== b.divisionLevel
          ? a.divisionLevel - b.divisionLevel
          : a.id.localeCompare(b.id),
      ),
    [divisions],
  );

  const eligibleClubsByDivision = useMemo(() => {
    const groups = new Map<
      string,
      {
        divisionId: string;
        divisionName: string;
        divisionLevel: number;
        clubs: OnboardingClub[];
      }
    >();

    for (const club of eligibleVacantClubs) {
      const existing = groups.get(club.divisionId);
      if (existing) {
        existing.clubs.push(club);
      } else {
        groups.set(club.divisionId, {
          divisionId: club.divisionId,
          divisionName: club.divisionName,
          divisionLevel: club.divisionLevel,
          clubs: [club],
        });
      }
    }

    return Array.from(groups.values()).sort((a, b) =>
      a.divisionLevel !== b.divisionLevel
        ? a.divisionLevel - b.divisionLevel
        : a.divisionId.localeCompare(b.divisionId),
    );
  }, [eligibleVacantClubs]);

  const effectivePotValidation = useMemo<ClubDrawPotValidationResult>(() => {
    if (potValidation) return potValidation;
    return validateClubDrawPots({
      clubs,
      participants,
      drawMode: effectiveDrawMode,
    });
  }, [potValidation, clubs, participants, effectiveDrawMode]);

  const surplusParticipantsCount = Math.max(
    0,
    checkedInCount - eligibleVacantClubs.length,
  );
  const remainingVacantAfterDraw = Math.max(
    0,
    eligibleVacantClubs.length - checkedInCount,
  );
  const expectedPairsCount = Math.min(
    checkedInCount,
    eligibleVacantClubs.length,
  );

  const progressRatio =
    eligibleVacantClubs.length > 0
      ? Math.min(1, checkedInCount / eligibleVacantClubs.length)
      : 0;

  const canLockDraw =
    isAdminViewer &&
    !isDrawLocked &&
    !hasActiveDraftSession &&
    checkedInCount > 0 &&
    eligibleVacantClubs.length > 0 &&
    effectivePotValidation.valid;

  const showClubsPotSection =
    !isDrawLocked ||
    eligibleVacantClubs.length > 0 ||
    reservedByInviteClubs.length > 0;

  const handleConfirmLockSubmit = () => {
    const trimmed = adminTagInput.trim();
    if (trimmed.length > MAX_CLUB_DRAW_SEED_LENGTH) {
      setAdminTagError(
        `A tag opcional deve ter no máximo ${MAX_CLUB_DRAW_SEED_LENGTH} caracteres.`,
      );
      return;
    }
    if (CONTROL_CHAR_PATTERN.test(trimmed)) {
      setAdminTagError("A tag não pode conter caracteres de controle.");
      return;
    }
    setAdminTagError(null);
    setIsConfirmLockOpen(false);
    onLockDraw(trimmed || undefined);
    setAdminTagInput("");
  };

  return (
    <section
      aria-label="Lobby de pré-temporada e sorteio de clubes"
      className="flex flex-col gap-5"
    >
      {/* Card principal de check-in, modo e potes no Lobby */}
      <div className="overflow-hidden rounded-xl border border-primary/35 bg-bento-card shadow-xl">
        <div
          aria-hidden="true"
          className="h-1 w-full bg-linear-to-r from-primary via-secondary to-transparent"
        />

        <div className="space-y-5 p-5">
          {/* Cabeçalho */}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-sm border border-primary/40 bg-primary/15 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest text-primary">
                  <Dices className="size-3" aria-hidden="true" />
                  <span>
                    Rodada #{roundNumber} •{" "}
                    {isDrawLocked ? "Travada" : "Lobby Aberto"}
                  </span>
                </span>
                <span className="inline-flex items-center gap-1 rounded-sm border border-secondary/35 bg-secondary/10 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest text-secondary">
                  <Layers className="size-3" aria-hidden="true" />
                  <span>{CLUB_DRAW_MODE_SHORT_LABELS[effectiveDrawMode]}</span>
                </span>
                {!isDrawLocked && (
                  <span className="inline-flex items-center gap-1 rounded-sm border border-quaternary/40 bg-quaternary/10 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest text-quaternary">
                    <EyeOff className="size-3" aria-hidden="true" />
                    <span>Sorteio 100% Cego</span>
                  </span>
                )}
              </div>

              <h2 className="font-heading text-2xl font-black uppercase tracking-tight text-foreground">
                Sorteio Oficial de Clubes
              </h2>
              <p className="font-sans text-xs leading-relaxed text-muted-foreground">
                {isDrawLocked
                  ? "Esta rodada foi executada no servidor com entropia criptográfica e os vínculos oficiais já foram registrados."
                  : "Ninguém (nem membros nem a organização) vê os pares ou a seed antes do travamento. No momento do sorteio, o servidor gera entropia CSPRNG e publica a prova auditável (SHA-256 + Hash) para todos."}
              </p>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              {!isDrawLocked && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isMutating || isRefreshingLobby}
                  onClick={onRefreshLobby}
                  className="h-10 cursor-pointer gap-1.5 border-border/80 bg-background/70 px-3 font-heading text-[11px] font-bold uppercase tracking-widest text-foreground hover:bg-card hover:text-foreground disabled:opacity-60"
                >
                  <RefreshCw
                    className={cn(
                      "size-3.5",
                      isRefreshingLobby && "motion-safe:animate-spin",
                    )}
                    aria-hidden="true"
                  />
                  <span>Atualizar Lobby</span>
                </Button>
              )}

              {!isDrawLocked && canCheckIn && (
                <Button
                  type="button"
                  disabled={isMutating || hasActiveDraftSession}
                  onClick={onToggleCheckIn}
                  className={cn(
                    "h-10 cursor-pointer gap-2 px-5 font-heading text-xs font-bold uppercase tracking-widest focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bento-card disabled:opacity-60",
                    isCurrentUserCheckedIn
                      ? "border border-primary/45 bg-primary/15 text-primary hover:bg-primary/25 hover:text-primary"
                      : "bg-primary text-primary-foreground shadow-[0_0_16px_color-mix(in_srgb,var(--primary)_35%,transparent)] hover:bg-primary/90 hover:text-primary-foreground",
                  )}
                >
                  <CheckCircle2 className="size-4" aria-hidden="true" />
                  <span>
                    {isMutating
                      ? "Atualizando..."
                      : isCurrentUserCheckedIn
                        ? "Presença Confirmada (Sair)"
                        : "Confirmar Presença no Lobby"}
                  </span>
                </Button>
              )}
            </div>
          </div>

          {/* Alerta quando há Draft ao Vivo ativo/pausado */}
          {hasActiveDraftSession && (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-lg border border-quaternary/45 bg-quaternary/10 px-4 py-3 text-xs text-quaternary"
            >
              <AlertTriangle
                className="mt-0.5 size-4 shrink-0"
                aria-hidden="true"
              />
              <p className="font-sans leading-relaxed">
                <strong className="font-heading uppercase">
                  Sala de Draft ao Vivo em andamento:
                </strong>{" "}
                executar o sorteio ou abrir novas rodadas fica bloqueado até o
                término do draft para proteger os elencos.
              </p>
            </div>
          )}

          {/* Seletor de Modo do Sorteio (Admin em lobby com 2+ divisões — A13-03) */}
          {isAdminViewer && !isDrawLocked && hasMultipleDivisions && (
            <fieldset className="space-y-2.5 rounded-lg border border-secondary/35 bg-secondary/8 p-4">
              <legend className="px-1 font-heading text-[10px] font-bold uppercase tracking-widest text-secondary">
                Modo de Sorteio da Rodada #{roundNumber}
              </legend>
              <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
                {MULTI_DIVISION_DRAW_MODES.map((modeOption) => {
                  const isSelected = effectiveDrawMode === modeOption;
                  return (
                    <button
                      key={modeOption}
                      type="button"
                      aria-pressed={isSelected}
                      disabled={isMutating || hasActiveDraftSession}
                      onClick={() => {
                        if (!isSelected) onUpdateDrawMode(modeOption);
                      }}
                      className={cn(
                        "flex cursor-pointer flex-col items-start gap-1 rounded-md border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60",
                        isSelected
                          ? "border-secondary bg-secondary/15 text-foreground"
                          : "border-border/70 bg-background/60 text-muted-foreground hover:border-border hover:text-foreground",
                      )}
                    >
                      <span className="font-heading text-xs font-black uppercase tracking-wider text-foreground">
                        {CLUB_DRAW_MODE_SHORT_LABELS[modeOption]}
                      </span>
                      <span className="font-sans text-[11px] leading-snug text-muted-foreground">
                        {CLUB_DRAW_MODE_DESCRIPTIONS[modeOption]}
                      </span>
                    </button>
                  );
                })}
              </div>
            </fieldset>
          )}

          {/* Barra de prontidão do lobby com métricas honestas e ARIA (A13-13) */}
          {!isDrawLocked && (
            <div className="space-y-3 rounded-lg border border-border/70 bg-card/55 p-4 tabular-nums">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="flex items-center gap-1.5 font-heading font-bold uppercase tracking-wider text-muted-foreground">
                  <Users className="size-3.5 text-primary" aria-hidden="true" />
                  <span>Prontidão do Lobby (Rodada #{roundNumber})</span>
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-heading font-black text-foreground">
                    {checkedInCount} confirmado(s) •{" "}
                    {eligibleVacantClubs.length} vaga(s) elegível(is)
                  </span>
                  {surplusParticipantsCount > 0 && (
                    <span className="rounded-sm border border-quaternary/45 bg-quaternary/12 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-wider text-quaternary">
                      +{surplusParticipantsCount} excedente(s)
                    </span>
                  )}
                  {checkedInCount > 0 && remainingVacantAfterDraw > 0 && (
                    <span className="rounded-sm border border-secondary/40 bg-secondary/10 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-wider text-secondary">
                      Parcial ({remainingVacantAfterDraw} vaga(s) sobrando)
                    </span>
                  )}
                </div>
              </div>

              <div
                role="progressbar"
                aria-label="Técnicos confirmados em relação às vagas elegíveis do sorteio"
                aria-valuemin={0}
                aria-valuemax={Math.max(1, eligibleVacantClubs.length)}
                aria-valuenow={Math.min(
                  checkedInCount,
                  Math.max(1, eligibleVacantClubs.length),
                )}
                aria-valuetext={`${checkedInCount} confirmados para ${eligibleVacantClubs.length} vagas elegíveis`}
                className="h-2 w-full overflow-hidden rounded-full bg-muted"
              >
                <div
                  className={cn(
                    "h-full origin-left rounded-full transition-transform duration-300 motion-reduce:transition-none",
                    surplusParticipantsCount > 0
                      ? "bg-quaternary"
                      : "bg-primary",
                  )}
                  style={{
                    transform: `scaleX(${progressRatio})`,
                  }}
                />
              </div>

              {surplusParticipantsCount > 0 && (
                <p
                  role="status"
                  className="font-sans text-[11px] leading-relaxed text-quaternary"
                >
                  Há <strong>{surplusParticipantsCount}</strong> técnico(s)
                  confirmado(s) acima das vagas elegíveis.{" "}
                  {policy.allowWaitlistWhenFull
                    ? "Ao travar o sorteio, os excedentes não sorteados serão movidos automaticamente para a Fila de Espera FIFO."
                    : "Ao travar o sorteio, os excedentes não sorteados permanecerão sem clube."}
                </p>
              )}

              {/* Resumo dos potes por divisão (modo `division_pots` — A13-03) */}
              {effectiveDrawMode === "division_pots" &&
                hasMultipleDivisions && (
                  <div className="space-y-2.5 border-t border-border/60 pt-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-heading text-[10px] font-bold uppercase tracking-widest text-secondary">
                        Composição dos Potes por Divisão
                      </h3>
                      <span className="font-mono text-[11px] text-muted-foreground">
                        Sem pote (Top-Down):{" "}
                        <strong className="text-foreground">
                          {effectivePotValidation.unassignedPotParticipantsCount}
                        </strong>
                      </span>
                    </div>

                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                      {effectivePotValidation.potSummaries.map((pot) => {
                        const isOverflow =
                          pot.assignedParticipantsCount > pot.vacantClubsCount;
                        return (
                          <div
                            key={pot.divisionId}
                            className={cn(
                              "rounded-md border px-3 py-2 text-xs",
                              isOverflow
                                ? "border-tertiary/55 bg-tertiary/10 text-tertiary"
                                : "border-border/70 bg-background/60 text-foreground",
                            )}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="truncate font-heading font-bold uppercase">
                                {pot.divisionName}
                              </span>
                              <span className="shrink-0 font-mono text-[11px] font-bold">
                                {pot.assignedParticipantsCount}/
                                {pot.vacantClubsCount}
                              </span>
                            </div>
                            <p className="mt-0.5 font-sans text-[10px] text-muted-foreground">
                              {isOverflow
                                ? `Excesso de ${pot.assignedParticipantsCount - pot.vacantClubsCount} técnico(s) no pote`
                                : `${pot.remainingClubsCount} vaga(s) aberta(s) para "Sem pote"`}
                            </p>
                          </div>
                        );
                      })}
                    </div>

                    {!effectivePotValidation.valid && (
                      <div
                        role="alert"
                        className="flex items-start gap-2 rounded-md border border-tertiary/50 bg-tertiary/10 px-3 py-2.5 text-xs text-tertiary"
                      >
                        <AlertTriangle
                          className="mt-0.5 size-4 shrink-0"
                          aria-hidden="true"
                        />
                        <div className="space-y-0.5 font-sans">
                          <p className="font-heading text-[11px] font-bold uppercase tracking-wider">
                            Potes inválidos — ajuste antes de travar o sorteio
                          </p>
                          <ul className="list-disc pl-4 text-[11px]">
                            {effectivePotValidation.violations.map(
                              (violation) => (
                                <li
                                  key={`${violation.code}-${violation.divisionId}`}
                                >
                                  {violation.code === "POT_OVERFLOW"
                                    ? `${violation.divisionName ?? violation.divisionId}: ${violation.assignedParticipantsCount} técnico(s) para apenas ${violation.vacantClubsCount} clube(s) vago(s).`
                                    : `Divisão de pote inexistente (${violation.divisionId}).`}
                                </li>
                              ),
                            )}
                          </ul>
                        </div>
                      </div>
                    )}
                  </div>
                )}

              {/* Lista de Participantes com badges, check-in admin e editor de potes (A13-03, A13-09, A13-13) */}
              <div className="space-y-2 border-t border-border/60 pt-3">
                <h3 className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                  Membros Elegíveis Sem Clube ({participants.length})
                </h3>

                {participants.length === 0 ? (
                  <p className="rounded-md border border-dashed border-border/70 bg-background/40 px-4 py-5 text-center font-sans text-xs text-muted-foreground">
                    Nenhum membro sem clube listado nesta rodada ainda.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {participants.map((participant) => {
                      const isYou =
                        currentMemberId !== null &&
                        participant.memberId === currentMemberId;
                      const roleBadge =
                        participant.role && participant.role !== "member"
                          ? MEMBERSHIP_ROLE_LABELS[participant.role]
                          : null;
                      const statusBadge =
                        participant.memberStatus === "spectator" ||
                        participant.memberStatus === "waitlist"
                          ? MEMBERSHIP_STATUS_LABELS[participant.memberStatus]
                          : null;
                      const assignedDivision = participant.potDivisionId
                        ? sortedDivisions.find(
                            (d) => d.id === participant.potDivisionId,
                          )
                        : null;

                      return (
                        <li
                          key={participant.memberId}
                          className={cn(
                            "flex flex-col gap-2.5 rounded-lg border px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between",
                            participant.checkedIn
                              ? "border-primary/40 bg-primary/8"
                              : "border-border/65 bg-background/50",
                          )}
                        >
                          <div className="flex min-w-0 flex-wrap items-center gap-1.5 text-xs">
                            <span
                              aria-hidden="true"
                              className={cn(
                                "size-2 shrink-0 rounded-full",
                                participant.checkedIn
                                  ? "bg-primary"
                                  : "bg-muted-foreground/50",
                              )}
                            />
                            <span className="font-heading font-bold text-foreground">
                              {participant.memberName}
                            </span>
                            <span className="font-mono text-[10px] text-muted-foreground">
                              @{participant.memberUsername}
                            </span>

                            {isYou && (
                              <span className="rounded-sm bg-primary/20 px-1.5 py-0.5 font-heading text-[9px] font-bold uppercase text-primary">
                                Você
                              </span>
                            )}
                            {roleBadge && (
                              <span className="rounded-sm border border-quaternary/45 bg-quaternary/12 px-1.5 py-0.5 font-heading text-[9px] font-bold uppercase tracking-wider text-quaternary">
                                {roleBadge}
                              </span>
                            )}
                            {statusBadge && (
                              <span className="rounded-sm border border-secondary/35 bg-secondary/10 px-1.5 py-0.5 font-heading text-[9px] font-bold uppercase tracking-wider text-secondary">
                                {statusBadge}
                              </span>
                            )}
                            {participant.checkedIn &&
                              effectiveDrawMode === "division_pots" &&
                              !isAdminViewer && (
                                <span className="rounded-sm border border-border/70 bg-card px-1.5 py-0.5 font-heading text-[9px] font-bold uppercase tracking-wider text-muted-foreground">
                                  {assignedDivision
                                    ? `Pote: ${assignedDivision.name}`
                                    : "Sem pote"}
                                </span>
                              )}
                          </div>

                          {isAdminViewer ? (
                            <div className="flex shrink-0 flex-wrap items-center gap-2">
                              {effectiveDrawMode === "division_pots" &&
                                hasMultipleDivisions &&
                                participant.checkedIn && (
                                  <Select
                                    value={
                                      participant.potDivisionId ?? NO_POT_VALUE
                                    }
                                    disabled={isMutating || hasActiveDraftSession}
                                    onValueChange={(value) =>
                                      onAdminSetPot(
                                        participant.memberId,
                                        value === NO_POT_VALUE ? null : value,
                                      )
                                    }
                                  >
                                    <SelectTrigger
                                      aria-label={`Pote de divisão de ${participant.memberName}`}
                                      className="h-8 min-w-44 border-border/80 bg-background/80 text-xs"
                                    >
                                      <SelectValue placeholder="Sem pote (Top-Down)" />
                                    </SelectTrigger>
                                    <SelectContent>
                                      <SelectItem value={NO_POT_VALUE}>
                                        Sem pote (Top-Down)
                                      </SelectItem>
                                      {sortedDivisions.map((division) => (
                                        <SelectItem
                                          key={division.id}
                                          value={division.id}
                                        >
                                          Pote • {division.name}
                                        </SelectItem>
                                      ))}
                                    </SelectContent>
                                  </Select>
                                )}

                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                aria-label={
                                  participant.checkedIn
                                    ? `Remover check-in de ${participant.memberName}`
                                    : `Confirmar check-in de ${participant.memberName}`
                                }
                                disabled={isMutating || hasActiveDraftSession}
                                onClick={() =>
                                  onAdminSetCheckin(
                                    participant.memberId,
                                    !participant.checkedIn,
                                  )
                                }
                                className={cn(
                                  "h-8 cursor-pointer gap-1.5 px-2.5 font-heading text-[10px] font-bold uppercase tracking-wider disabled:opacity-60",
                                  participant.checkedIn
                                    ? "border-tertiary/40 bg-tertiary/10 text-tertiary hover:bg-tertiary/20 hover:text-tertiary"
                                    : "border-primary/40 bg-primary/10 text-primary hover:bg-primary/20 hover:text-primary",
                                )}
                              >
                                {participant.checkedIn ? (
                                  <>
                                    <UserMinus
                                      className="size-3"
                                      aria-hidden="true"
                                    />
                                    <span>Remover</span>
                                  </>
                                ) : (
                                  <>
                                    <UserPlus
                                      className="size-3"
                                      aria-hidden="true"
                                    />
                                    <span>Confirmar</span>
                                  </>
                                )}
                              </Button>
                            </div>
                          ) : (
                            <span
                              className={cn(
                                "shrink-0 font-heading text-[10px] font-bold uppercase tracking-wider",
                                participant.checkedIn
                                  ? "text-primary"
                                  : "text-muted-foreground",
                              )}
                            >
                              {participant.checkedIn
                                ? "Confirmado"
                                : "Aguardando check-in"}
                            </span>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </div>
          )}

          {/* Clubes no Pote agrupados por divisão + reservados por convite (A13-05, A13-13) */}
          {showClubsPotSection && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                  Clubes Elegíveis no Pote de Sorteio (
                  {eligibleVacantClubs.length})
                </h3>
                {reservedByInviteClubs.length > 0 && (
                  <span className="inline-flex items-center gap-1 font-heading text-[10px] font-bold uppercase tracking-widest text-quaternary">
                    <Ticket className="size-3" aria-hidden="true" />
                    <span>
                      {reservedByInviteClubs.length} reservado(s) por convite
                    </span>
                  </span>
                )}
              </div>

              {eligibleClubsByDivision.length === 0 ? (
                <p className="rounded-md border border-dashed border-border/70 bg-card/35 px-4 py-4 text-center font-sans text-xs text-muted-foreground">
                  Nenhum clube vago elegível para sorteio no momento.
                </p>
              ) : (
                <div className="space-y-3">
                  {eligibleClubsByDivision.map((group) => (
                    <div
                      key={group.divisionId}
                      className="space-y-2 rounded-lg border border-border/65 bg-card/45 p-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-heading text-[11px] font-black uppercase tracking-wider text-secondary">
                          {group.divisionName}
                        </span>
                        <span className="font-mono text-[10px] font-bold text-muted-foreground tabular-nums">
                          {group.clubs.length} vaga(s)
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {group.clubs.map((club) => (
                          <span
                            key={club.id}
                            className="inline-flex items-center gap-1.5 rounded-md border border-border/70 bg-background/70 px-2.5 py-1 text-xs"
                          >
                            <Shield
                              className="size-3 text-secondary"
                              aria-hidden="true"
                            />
                            <span className="font-heading font-bold uppercase text-foreground">
                              {club.name}
                            </span>
                            <span className="font-mono text-[10px] text-muted-foreground">
                              {club.abbreviation}
                            </span>
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {reservedByInviteClubs.length > 0 && (
                <div className="space-y-2 rounded-lg border border-quaternary/35 bg-quaternary/8 p-3">
                  <p className="flex items-center gap-1.5 font-heading text-[10px] font-bold uppercase tracking-widest text-quaternary">
                    <Ticket className="size-3.5" aria-hidden="true" />
                    <span>
                      Fora do Pote — Reservados por Convite Direto (
                      {reservedByInviteClubs.length})
                    </span>
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {reservedByInviteClubs.map((club) => (
                      <span
                        key={club.id}
                        className="inline-flex items-center gap-1.5 rounded-md border border-quaternary/40 bg-background/70 px-2.5 py-1 text-xs text-quaternary"
                      >
                        <Lock className="size-3" aria-hidden="true" />
                        <span className="font-heading font-bold uppercase">
                          {club.name}
                        </span>
                        <span className="font-mono text-[10px]">
                          ({club.divisionName})
                        </span>
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Barra de Execução do Organizador: Travar Rodada (Cego) ou Abrir Nova Rodada */}
          {isAdminViewer && (
            <div className="flex flex-col gap-3 rounded-lg border border-primary/35 bg-primary/8 p-4 sm:flex-row sm:items-center sm:justify-between">
              {!isDrawLocked ? (
                <>
                  <div className="space-y-0.5">
                    <p className="flex items-center gap-1.5 font-heading text-xs font-black uppercase tracking-wider text-foreground">
                      <EyeOff
                        className="size-3.5 text-primary"
                        aria-hidden="true"
                      />
                      <span>
                        Execução Cega da Rodada #{roundNumber} (CSPRNG)
                      </span>
                    </p>
                    <p className="font-sans text-[11px] text-muted-foreground">
                      {expectedPairsCount > 0
                        ? `Pronto para sortear e vincular ${expectedPairsCount} clube(s) no servidor sem prévia pré-lock.`
                        : "Aguardando ao menos 1 técnico confirmado e 1 clube vago elegível."}
                    </p>
                  </div>

                  <Button
                    type="button"
                    disabled={isMutating || !canLockDraw}
                    onClick={() => setIsConfirmLockOpen(true)}
                    className="h-10 shrink-0 cursor-pointer gap-2 bg-primary px-5 font-heading text-xs font-bold uppercase tracking-widest text-primary-foreground shadow-[0_0_16px_color-mix(in_srgb,var(--primary)_30%,transparent)] hover:bg-primary/90 hover:text-primary-foreground disabled:opacity-60"
                  >
                    <Lock className="size-3.5" aria-hidden="true" />
                    <span>
                      {isMutating
                        ? "Processando..."
                        : "Executar e Travar Sorteio Oficial"}
                    </span>
                  </Button>
                </>
              ) : (
                <>
                  <div className="space-y-0.5">
                    <p className="flex items-center gap-1.5 font-heading text-xs font-black uppercase tracking-wider text-foreground">
                      <UserCheck
                        className="size-3.5 text-primary"
                        aria-hidden="true"
                      />
                      <span>Rodada #{roundNumber} Concluída</span>
                    </p>
                    <p className="font-sans text-[11px] text-muted-foreground">
                      {eligibleVacantClubs.length > 0
                        ? `Ainda há ${eligibleVacantClubs.length} clube(s) vago(s) elegível(is). Abra a Rodada #${roundNumber + 1} ou atribua manualmente abaixo.`
                        : "Todos os clubes elegíveis já foram preenchidos ou reservados por convite direto."}
                    </p>
                  </div>

                  {eligibleVacantClubs.length > 0 && (
                    <Button
                      type="button"
                      disabled={isMutating || hasActiveDraftSession}
                      onClick={() => onOpenNewRound()}
                      className="h-10 shrink-0 cursor-pointer gap-2 bg-secondary px-4 font-heading text-xs font-bold uppercase tracking-widest text-secondary-foreground hover:bg-secondary/90 hover:text-secondary-foreground disabled:opacity-60"
                    >
                      <PlusCircle className="size-4" aria-hidden="true" />
                      <span>
                        {isMutating
                          ? "Abrindo..."
                          : `Abrir Nova Rodada de Sorteio (#${roundNumber + 1})`}
                      </span>
                    </Button>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Resultado Oficial Permanente (Seed + Nonce + Hash + Pares) de todas as rodadas travadas */}
      {lockedRounds.length > 0 && (
        <ClubDrawOfficialResultsCard
          rounds={lockedRounds}
          currentMemberId={currentMemberId}
          timezone={timezone}
          defaultExpanded={isDrawLocked}
        />
      )}

      {/* Modal de Confirmação do Lock Cego com Tag Opcional e Resumo de Potes/Excesso */}
      <Dialog
        open={isConfirmLockOpen}
        onOpenChange={(open) => {
          setIsConfirmLockOpen(open);
          if (!open) {
            setAdminTagError(null);
            setAdminTagInput("");
          }
        }}
      >
        <DialogContent className="max-w-lg border border-border bg-bento-card p-6 shadow-2xl">
          <DialogHeader className="space-y-2 text-left">
            <div className="flex w-fit items-center gap-1.5 rounded-sm border border-quaternary/45 bg-quaternary/12 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest text-quaternary">
              <AlertTriangle className="size-3.5" aria-hidden="true" />
              <span>Ação Irreversível • Sorteio Cego</span>
            </div>
            <DialogTitle className="font-heading text-xl font-black uppercase tracking-tight text-foreground">
              Executar e Travar Rodada #{roundNumber}?
            </DialogTitle>
            <DialogDescription className="font-sans text-xs leading-relaxed text-muted-foreground">
              O servidor gerará um{" "}
              <strong className="font-semibold text-foreground">
                serverNonce criptográfico (CSPRNG)
              </strong>{" "}
              no instante da confirmação, executará o sorteio às cegas e
              vinculará atomicamente{" "}
              <strong className="font-semibold text-foreground">
                {expectedPairsCount} técnico(s)
              </strong>{" "}
              aos respectivos clubes, revelando a seed SHA-256 e o hash oficial
              para todos os membros.
            </DialogDescription>
          </DialogHeader>

          <dl className="grid grid-cols-2 gap-3 rounded-lg border border-border/70 bg-background/60 p-3.5 text-xs tabular-nums">
            <div>
              <dt className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                Modo da Rodada
              </dt>
              <dd className="mt-0.5 font-heading font-bold text-secondary">
                {CLUB_DRAW_MODE_LABELS[effectiveDrawMode]}
              </dd>
            </div>
            <div>
              <dt className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                Pares a Vincular
              </dt>
              <dd className="mt-0.5 font-heading font-bold text-primary">
                {expectedPairsCount} par(es)
              </dd>
            </div>
            <div>
              <dt className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                Confirmados no Lobby
              </dt>
              <dd className="mt-0.5 font-heading font-bold text-foreground">
                {checkedInCount} técnico(s)
              </dd>
            </div>
            <div>
              <dt className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                Clubes Elegíveis no Pote
              </dt>
              <dd className="mt-0.5 font-heading font-bold text-foreground">
                {eligibleVacantClubs.length} clube(s)
              </dd>
            </div>
          </dl>

          {/* Resumo de Potes no modal (A13-03 Decisão #2) */}
          {effectiveDrawMode === "division_pots" && hasMultipleDivisions && (
            <div className="space-y-1.5 rounded-lg border border-secondary/35 bg-secondary/8 p-3 text-xs">
              <p className="font-heading text-[10px] font-bold uppercase tracking-widest text-secondary">
                Resumo dos Potes Configurados
              </p>
              <ul className="space-y-1 font-sans text-[11px] text-foreground">
                {effectivePotValidation.potSummaries.map((pot) => (
                  <li
                    key={pot.divisionId}
                    className="flex items-center justify-between gap-2"
                  >
                    <span>{pot.divisionName}</span>
                    <span className="font-mono text-muted-foreground">
                      {pot.assignedParticipantsCount} no pote /{" "}
                      {pot.vacantClubsCount} vaga(s)
                    </span>
                  </li>
                ))}
                <li className="flex items-center justify-between gap-2 border-t border-border/50 pt-1 text-secondary">
                  <span>Sem pote (preenchimento Top-Down)</span>
                  <span className="font-mono font-bold">
                    {effectivePotValidation.unassignedPotParticipantsCount}{" "}
                    técnico(s)
                  </span>
                </li>
              </ul>
            </div>
          )}

          {/* Alertas de Sorteio Parcial ou Excesso (A13-04, A13-13) */}
          {remainingVacantAfterDraw > 0 && (
            <div
              role="status"
              className="flex items-start gap-2 rounded-md border border-secondary/40 bg-secondary/10 px-3 py-2 text-xs text-secondary"
            >
              <AlertTriangle
                className="mt-0.5 size-3.5 shrink-0"
                aria-hidden="true"
              />
              <p className="font-sans leading-relaxed">
                <strong>Sorteio parcial:</strong> restarão{" "}
                <strong>{remainingVacantAfterDraw}</strong> clube(s) vago(s)
                após esta rodada. Você poderá abrir uma Rodada #
                {roundNumber + 1} ou atribuí-los manualmente depois.
              </p>
            </div>
          )}

          {surplusParticipantsCount > 0 && (
            <div
              role="status"
              className="flex items-start gap-2 rounded-md border border-quaternary/45 bg-quaternary/10 px-3 py-2 text-xs text-quaternary"
            >
              <AlertTriangle
                className="mt-0.5 size-3.5 shrink-0"
                aria-hidden="true"
              />
              <p className="font-sans leading-relaxed">
                <strong>Excesso de técnicos:</strong>{" "}
                <strong>{surplusParticipantsCount}</strong> técnico(s)
                confirmado(s) ficarão sem clube nesta rodada
                {policy.allowWaitlistWhenFull
                  ? " e serão movidos automaticamente para a Fila de Espera FIFO."
                  : "."}
              </p>
            </div>
          )}

          {/* Tag Opcional do Organizador (A13-02) */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <Label
                htmlFor="club-draw-admin-tag"
                className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground"
              >
                Tag Pública Opcional da Rodada (Combinada com Nonce CSPRNG)
              </Label>
              <span className="font-mono text-[10px] tabular-nums text-muted-foreground">
                {adminTagInput.length}/{MAX_CLUB_DRAW_SEED_LENGTH}
              </span>
            </div>
            <Input
              id="club-draw-admin-tag"
              type="text"
              value={adminTagInput}
              maxLength={MAX_CLUB_DRAW_SEED_LENGTH}
              onChange={(event) => {
                setAdminTagInput(event.target.value);
                if (adminTagError) setAdminTagError(null);
              }}
              placeholder="Ex.: TEMPORADA-01-AO-VIVO (opcional)"
              aria-invalid={Boolean(adminTagError)}
              aria-describedby={
                adminTagError ? "club-draw-admin-tag-error" : undefined
              }
              className="h-9 border-border/80 bg-background/80 font-mono text-xs"
            />
            {adminTagError && (
              <p
                id="club-draw-admin-tag-error"
                role="alert"
                className="font-sans text-xs text-tertiary"
              >
                {adminTagError}
              </p>
            )}
          </div>

          <DialogFooter className="flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end sm:space-x-0">
            <DialogClose asChild>
              <Button
                type="button"
                variant="outline"
                disabled={isMutating}
                className="h-9 cursor-pointer border-border/80 bg-background/70 font-heading text-xs font-bold uppercase tracking-widest text-foreground hover:bg-card hover:text-foreground"
              >
                Cancelar
              </Button>
            </DialogClose>
            <Button
              type="button"
              disabled={isMutating || !canLockDraw}
              onClick={handleConfirmLockSubmit}
              className="h-9 cursor-pointer gap-2 bg-primary px-4 font-heading text-xs font-bold uppercase tracking-widest text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground disabled:opacity-60"
            >
              <Lock className="size-3.5" aria-hidden="true" />
              <span>Confirmar e Travar Sorteio</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
