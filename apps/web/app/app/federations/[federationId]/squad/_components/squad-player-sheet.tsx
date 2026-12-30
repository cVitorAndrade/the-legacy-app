"use client";

import { useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Compass,
  Crown,
  Dumbbell,
  Hash,
  Lock,
  RefreshCw,
  Star,
  Tag,
  TrendingUp,
  Wallet,
  X,
} from "lucide-react";
import { Button } from "@repo/ui/components/ui/button";
import { Input } from "@repo/ui/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@repo/ui/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@repo/ui/components/ui/sheet";
import { cn } from "@repo/ui/lib/utils";
import {
  getPlayerPositionStyle,
  getRatingStyle,
  getRatingTextColor,
} from "../../../../../../lib/utils";
import type {
  Pes6DefenseMentality,
  TransferWindowRegime,
} from "../../../../../../types/squad";
import {
  evaluatePlayerAtRole,
  formatSquadCurrency,
  getPlayerAttr99GroupAverage,
  mapUiRoleToBasePosition,
  PES6_ATTR8_META,
  PES6_ATTR99_GROUPS,
  PES6_SPECIAL_SKILL_LABELS,
  resolvePlayerListingLockReason,
  SHIRT_NUMBER_MAX,
  SHIRT_NUMBER_MIN,
  type ClubSquadState,
  type PitchSlotAssignment,
  type SetPieceRoleKey,
  type SquadGamePlanUi,
  type SquadPlayer,
  type TacticalRoleCode,
  type TransferListingStatus,
} from "./squad-engine";
import { SquadSlotInstructions } from "./squad-slot-instructions";
import type { SquadFeedbackBanner } from "./use-federation-squad";

interface SquadPlayerSheetProps {
  federationId: string;
  currencySymbol: string;
  salariesEnabled: boolean;
  ovrReferenceValueEnabled: boolean;
  loansEnabled: boolean;
  windowRegime: TransferWindowRegime;
  hasOpenEmergencyWindow: boolean;
  canListForSale: boolean;
  canListForLoan: boolean;
  clubIsEconomyFrozen: boolean;
  trainingEnabled: boolean;
  trainingAllowPositions: boolean;
  player: SquadPlayer | null;
  squadState: ClubSquadState | null;
  activePlan: SquadGamePlanUi | null;
  starterSlot: PitchSlotAssignment | null;
  canManage: boolean;
  isSaving: boolean;
  feedback: SquadFeedbackBanner | null;
  onDismissFeedback: () => void;
  onReload: () => void;
  onClose: () => void;
  onUpdateShirtNumber: (playerId: string, shirtNumber: number) => void;
  onUpdateTransferListing: (
    playerId: string,
    listing: TransferListingStatus,
  ) => void;
  onUpdateSetPiece: (role: SetPieceRoleKey, playerId: string) => void;
  onToggleAttackArrow: (slotIndex: number, bitMask: number) => void;
  onUpdateDefenseMentality: (
    slotIndex: number,
    mentality: Pes6DefenseMentality,
  ) => void;
}

const FAVOURED_SIDE_LABELS: Readonly<Record<string, string>> = {
  S: "Mesmo lado",
  O: "Lado oposto",
  B: "Ambos lados",
};

function isValidShirtNumberInput(raw: string): {
  valid: boolean;
  value: number;
} {
  if (!/^\d+$/.test(raw)) {
    return { valid: false, value: NaN };
  }
  const value = Number.parseInt(raw, 10);
  return {
    valid: value >= SHIRT_NUMBER_MIN && value <= SHIRT_NUMBER_MAX,
    value,
  };
}

export function SquadPlayerSheet({
  federationId,
  currencySymbol,
  salariesEnabled,
  ovrReferenceValueEnabled,
  loansEnabled,
  windowRegime,
  hasOpenEmergencyWindow,
  canListForSale,
  canListForLoan,
  clubIsEconomyFrozen,
  trainingEnabled,
  trainingAllowPositions,
  player,
  squadState,
  activePlan,
  starterSlot,
  canManage,
  isSaving,
  feedback,
  onDismissFeedback,
  onReload,
  onClose,
  onUpdateShirtNumber,
  onUpdateTransferListing,
  onUpdateSetPiece,
  onToggleAttackArrow,
  onUpdateDefenseMentality,
}: SquadPlayerSheetProps) {
  // Regra: D5 (A16-13) — Sheet abre sempre que houver atleta selecionado (inclusive em elencos com 1..10 atletas)
  const isOpen = Boolean(player);

  // Mantém o último snapshot exibido durante a animação de fechamento sem usar useEffect
  const [cachedSnapshot, setCachedSnapshot] = useState<{
    player: SquadPlayer;
    squadState: ClubSquadState | null;
    activePlan: SquadGamePlanUi | null;
    starterSlot: PitchSlotAssignment | null;
  } | null>(null);

  if (
    player &&
    (cachedSnapshot?.player !== player ||
      cachedSnapshot?.squadState !== squadState ||
      cachedSnapshot?.activePlan !== activePlan ||
      cachedSnapshot?.starterSlot !== starterSlot)
  ) {
    setCachedSnapshot({ player, squadState, activePlan, starterSlot });
  }

  const displayed = player
    ? { player, squadState, activePlan, starterSlot }
    : cachedSnapshot;

  return (
    <Sheet
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      {displayed && (
        <SheetContent
          side="right"
          className="w-full overflow-y-auto border-border/85 bg-bento-card p-0 text-foreground scrollbar-thin sm:max-w-lg"
        >
          <SquadPlayerSheetBody
            key={`${displayed.player.id}:${displayed.player.shirtNumber}`}
            federationId={federationId}
            currencySymbol={currencySymbol}
            salariesEnabled={salariesEnabled}
            ovrReferenceValueEnabled={ovrReferenceValueEnabled}
            loansEnabled={loansEnabled}
            windowRegime={windowRegime}
            hasOpenEmergencyWindow={hasOpenEmergencyWindow}
            canListForSale={canListForSale}
            canListForLoan={canListForLoan}
            clubIsEconomyFrozen={clubIsEconomyFrozen}
            trainingEnabled={trainingEnabled}
            trainingAllowPositions={trainingAllowPositions}
            player={displayed.player}
            squadState={displayed.squadState}
            activePlan={displayed.activePlan}
            starterSlot={displayed.starterSlot}
            canManage={canManage}
            isSaving={isSaving}
            feedback={isOpen ? feedback : null}
            onDismissFeedback={onDismissFeedback}
            onReload={onReload}
            onUpdateShirtNumber={onUpdateShirtNumber}
            onUpdateTransferListing={onUpdateTransferListing}
            onUpdateSetPiece={onUpdateSetPiece}
            onToggleAttackArrow={onToggleAttackArrow}
            onUpdateDefenseMentality={onUpdateDefenseMentality}
          />
        </SheetContent>
      )}
    </Sheet>
  );
}

interface SquadPlayerSheetBodyProps {
  federationId: string;
  currencySymbol: string;
  salariesEnabled: boolean;
  ovrReferenceValueEnabled: boolean;
  loansEnabled: boolean;
  windowRegime: TransferWindowRegime;
  hasOpenEmergencyWindow: boolean;
  canListForSale: boolean;
  canListForLoan: boolean;
  clubIsEconomyFrozen: boolean;
  trainingEnabled: boolean;
  trainingAllowPositions: boolean;
  player: SquadPlayer;
  squadState: ClubSquadState | null;
  activePlan: SquadGamePlanUi | null;
  starterSlot: PitchSlotAssignment | null;
  canManage: boolean;
  isSaving: boolean;
  feedback: SquadFeedbackBanner | null;
  onDismissFeedback: () => void;
  onReload: () => void;
  onUpdateShirtNumber: (playerId: string, shirtNumber: number) => void;
  onUpdateTransferListing: (
    playerId: string,
    listing: TransferListingStatus,
  ) => void;
  onUpdateSetPiece: (role: SetPieceRoleKey, playerId: string) => void;
  onToggleAttackArrow: (slotIndex: number, bitMask: number) => void;
  onUpdateDefenseMentality: (
    slotIndex: number,
    mentality: Pes6DefenseMentality,
  ) => void;
}

function SquadPlayerSheetBody({
  federationId,
  currencySymbol,
  salariesEnabled,
  ovrReferenceValueEnabled,
  loansEnabled,
  windowRegime,
  hasOpenEmergencyWindow,
  canListForSale,
  canListForLoan,
  clubIsEconomyFrozen,
  trainingEnabled,
  trainingAllowPositions,
  player,
  squadState,
  activePlan,
  starterSlot,
  canManage,
  isSaving,
  feedback,
  onDismissFeedback,
  onReload,
  onUpdateShirtNumber,
  onUpdateTransferListing,
  onUpdateSetPiece,
  onToggleAttackArrow,
  onUpdateDefenseMentality,
}: SquadPlayerSheetBodyProps) {
  const [shirtInput, setShirtInput] = useState(String(player.shirtNumber));
  const [shirtError, setShirtError] = useState<string | null>(null);
  const shirtInputRef = useRef<HTMLInputElement | null>(null);

  const posStyle = getPlayerPositionStyle(player.position);
  const ovrDelta = player.overall - player.baseOverall;
  const isCaptain = squadState?.setPieces.captain === player.id;
  const isPenaltyTaker = squadState?.setPieces.penalty === player.id;
  const isFreeKickTaker = squadState?.setPieces.shortFreeKick === player.id;

  const trimmedShirt = shirtInput.trim();
  const shirtValidation = isValidShirtNumberInput(trimmedShirt);
  // Mantém o submit acessível ao clique para validar entradas inválidas (0, 100, etc.) com role="alert" e foco
  const canSubmitShirt =
    canManage && !isSaving && trimmedShirt !== String(player.shirtNumber);

  const affinityRoles: TacticalRoleCode[] = [
    player.position,
    ...player.secondaryPositions,
  ];
  const basePositionSet = new Set(player.basePlayablePositions);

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
  const allowForLoan = loansEnabled && canListForLoan && lockReason === null;
  const showLockedListing =
    lockReason !== null && player.transferListing === "none";

  const handleSaveShirt = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!shirtValidation.valid) {
      setShirtError(
        `Digite um número inteiro entre ${SHIRT_NUMBER_MIN} e ${SHIRT_NUMBER_MAX}.`,
      );
      shirtInputRef.current?.focus();
      return;
    }
    if (shirtValidation.value === player.shirtNumber || isSaving) {
      setShirtError(null);
      return;
    }
    setShirtError(null);
    onUpdateShirtNumber(player.id, shirtValidation.value);
  };

  return (
    <div className="flex flex-col">
      <div
        aria-hidden="true"
        className="h-1 w-full bg-linear-to-r from-primary via-secondary to-quaternary/70"
      />

      <div className="space-y-5 p-5 sm:p-6">
        <SheetHeader className="space-y-2 text-left">
          <div className="flex flex-wrap items-center gap-1.5 pr-6">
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
            {starterSlot && activePlan ? (
              <span className="rounded-sm border border-primary/45 bg-primary/14 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-wider text-primary">
                Titular • {starterSlot.role} ({activePlan.shortLabel})
              </span>
            ) : (
              <span className="rounded-sm border border-border/80 bg-card px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                Banco de Reservas
              </span>
            )}
            {isCaptain && (
              <span className="inline-flex items-center gap-1 rounded-sm border border-quaternary/45 bg-quaternary/14 px-1.5 py-0.5 font-heading text-[10px] font-bold uppercase text-quaternary">
                <Crown className="size-2.5" aria-hidden="true" />
                <span>Capitão</span>
              </span>
            )}
            {player.isRetired ? (
              <span className="rounded-sm border border-tertiary/45 bg-tertiary/12 px-1.5 py-0.5 font-heading text-[10px] font-bold uppercase text-tertiary">
                Aposentado
              </span>
            ) : player.retiringAtSeasonEnd ? (
              <span className="rounded-sm border border-quaternary/45 bg-quaternary/12 px-1.5 py-0.5 font-heading text-[10px] font-bold uppercase text-quaternary">
                Aposenta ao fim da temporada
              </span>
            ) : null}
          </div>

          <div className="flex items-end justify-between gap-3">
            <div className="min-w-0">
              <SheetTitle className="font-heading text-2xl font-black uppercase tracking-tight text-foreground">
                #{player.shirtNumber} {player.name}
              </SheetTitle>
              <SheetDescription className="mt-0.5 font-sans text-xs text-muted-foreground">
                {player.shirtName && (
                  <>
                    <span className="font-mono font-bold uppercase text-foreground/85">
                      {player.shirtName}
                    </span>
                    {" • "}
                  </>
                )}
                {player.nationality} • {player.age} anos
                {player.heightCm ? ` • ${player.heightCm}cm` : ""}
                {player.weightKg ? ` / ${player.weightKg}kg` : ""} • Pé{" "}
                {player.preferredFoot === "left" ? "Canhoto" : "Destro"} (
                {FAVOURED_SIDE_LABELS[player.favouredSide] ??
                  player.favouredSide}
                )
              </SheetDescription>
            </div>

            <div className="flex shrink-0 flex-col items-center rounded-lg border border-border/80 bg-card px-3 py-1.5 tabular-nums">
              <span className="font-heading text-[9px] font-bold uppercase tracking-widest text-muted-foreground">
                OVR
              </span>
              <span
                className={cn(
                  "font-heading text-2xl font-black leading-none",
                  getRatingTextColor(player.overall),
                )}
              >
                {player.overall}
              </span>
              {ovrDelta !== 0 && (
                <span
                  className={cn(
                    "mt-0.5 font-mono text-[10px] font-bold leading-none",
                    ovrDelta > 0 ? "text-primary" : "text-tertiary",
                  )}
                >
                  {ovrDelta > 0 ? `+${ovrDelta}` : ovrDelta}
                </span>
              )}
            </div>
          </div>
        </SheetHeader>

        {/* Regiões live estáveis (status/polite e alert/assertive) enquanto o Sheet está aberto */}
        <div role="status" aria-live="polite" aria-atomic="true">
          {feedback && feedback.tone !== "tertiary" && (
            <div
              key={feedback.id}
              className={cn(
                "flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs",
                feedback.tone === "primary"
                  ? "border-primary/45 bg-primary/12 text-foreground"
                  : feedback.tone === "secondary"
                    ? "border-secondary/45 bg-secondary/12 text-foreground"
                    : "border-quaternary/45 bg-quaternary/12 text-foreground",
              )}
            >
              <div className="flex items-center gap-2">
                <CheckCircle2
                  className="size-3.5 shrink-0 text-primary"
                  aria-hidden="true"
                />
                <p className="font-sans text-[11px] font-medium leading-snug">
                  {feedback.message}
                </p>
              </div>
              <button
                type="button"
                aria-label="Fechar aviso"
                onClick={onDismissFeedback}
                className="flex size-5 shrink-0 cursor-pointer items-center justify-center rounded-sm text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X className="size-3" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
        <div role="alert" aria-live="assertive" aria-atomic="true">
          {feedback && feedback.tone === "tertiary" && (
            <div
              key={feedback.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-tertiary/50 bg-tertiary/12 px-3 py-2 text-xs text-foreground"
            >
              <div className="flex items-center gap-2">
                <AlertTriangle
                  className="size-3.5 shrink-0 text-tertiary"
                  aria-hidden="true"
                />
                <p className="font-sans text-[11px] font-medium leading-snug">
                  {feedback.message}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                {feedback.isVersionConflict && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={onReload}
                    className="h-7 cursor-pointer gap-1 border-tertiary/60 bg-tertiary/15 px-2 font-heading text-[10px] font-black uppercase tracking-wider text-tertiary hover:bg-tertiary/25"
                  >
                    <RefreshCw className="size-3" aria-hidden="true" />
                    <span>Recarregar</span>
                  </Button>
                )}
                <button
                  type="button"
                  aria-label="Fechar aviso"
                  onClick={onDismissFeedback}
                  className="flex size-5 shrink-0 cursor-pointer items-center justify-center rounded-sm text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <X className="size-3" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Gestão Rápida do Atleta */}
        <div className="space-y-3 rounded-xl border border-border/80 bg-background/75 p-4">
          <h3 className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
            Gestão do Atleta
          </h3>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <form onSubmit={handleSaveShirt} className="space-y-1.5" noValidate>
              <label
                htmlFor="sheet-shirt-number"
                className="inline-flex items-center gap-1 font-heading text-[10px] font-bold uppercase tracking-wider text-muted-foreground"
              >
                <Hash className="size-3" aria-hidden="true" />
                <span>
                  Camisa ({SHIRT_NUMBER_MIN}–{SHIRT_NUMBER_MAX})
                </span>
              </label>
              <div className="flex items-center gap-1.5">
                <Input
                  ref={shirtInputRef}
                  id="sheet-shirt-number"
                  type="number"
                  inputMode="numeric"
                  min={SHIRT_NUMBER_MIN}
                  max={SHIRT_NUMBER_MAX}
                  step={1}
                  disabled={!canManage || isSaving}
                  aria-invalid={Boolean(shirtError)}
                  aria-describedby={
                    shirtError ? "sheet-shirt-number-error" : undefined
                  }
                  value={shirtInput}
                  onChange={(e) => {
                    setShirtInput(e.target.value);
                    if (shirtError) setShirtError(null);
                  }}
                  className="h-8 w-20 border-border/80 bg-card font-mono text-xs font-bold tabular-nums"
                />
                <Button
                  type="submit"
                  size="sm"
                  variant="outline"
                  disabled={!canSubmitShirt}
                  className="h-8 cursor-pointer gap-1 border-primary/50 bg-primary/12 px-2.5 font-heading text-[10px] font-black uppercase text-primary hover:bg-primary/20 hover:text-primary disabled:opacity-45"
                >
                  <Check className="size-3" aria-hidden="true" />
                  <span>{isSaving ? "..." : "Salvar"}</span>
                </Button>
              </div>
              {shirtError && (
                <p
                  id="sheet-shirt-number-error"
                  role="alert"
                  className="font-sans text-[10px] text-tertiary"
                >
                  {shirtError}
                </p>
              )}
            </form>

            <div className="space-y-1.5">
              <span
                id="sheet-market-status-label"
                className="inline-flex items-center gap-1 font-heading text-[10px] font-bold uppercase tracking-wider text-muted-foreground"
              >
                <Tag className="size-3" aria-hidden="true" />
                <span>Status de Vitrine</span>
              </span>
              {showLockedListing ? (
                <div className="flex h-8 items-center gap-1.5 rounded-md border border-border/80 bg-card/70 px-2.5 font-sans text-xs text-muted-foreground">
                  <Lock
                    className="size-3 shrink-0 opacity-75"
                    aria-hidden="true"
                  />
                  <span>{lockReason}</span>
                </div>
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
                    aria-labelledby="sheet-market-status-label"
                    className="h-8 border-border/80 bg-card text-xs font-semibold"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="border-border/85 bg-popover text-popover-foreground">
                    <SelectItem value="none">Inegociável</SelectItem>
                    {(allowForSale ||
                      player.transferListing === "for_sale") && (
                      <SelectItem value="for_sale" disabled={!allowForSale}>
                        Lista de Venda
                      </SelectItem>
                    )}
                    {(allowForLoan ||
                      player.transferListing === "for_loan") && (
                      <SelectItem value="for_loan" disabled={!allowForLoan}>
                        Empréstimo
                      </SelectItem>
                    )}
                  </SelectContent>
                </Select>
              )}
            </div>
          </div>

          {canManage && starterSlot && squadState && (
            <div className="flex flex-wrap items-center gap-1.5 border-t border-border/60 pt-3">
              <button
                type="button"
                disabled={isCaptain || isSaving}
                onClick={() => onUpdateSetPiece("captain", player.id)}
                className={cn(
                  "cursor-pointer rounded-md border px-2 py-1 font-heading text-[10px] font-bold uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default",
                  isCaptain
                    ? "border-quaternary/55 bg-quaternary/15 text-quaternary"
                    : "border-border/80 bg-card text-muted-foreground hover:border-quaternary/50 hover:text-quaternary",
                )}
              >
                {isCaptain ? "★ Capitão" : "Definir Capitão"}
              </button>
              <button
                type="button"
                disabled={isFreeKickTaker || isSaving}
                onClick={() => onUpdateSetPiece("shortFreeKick", player.id)}
                className={cn(
                  "cursor-pointer rounded-md border px-2 py-1 font-heading text-[10px] font-bold uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default",
                  isFreeKickTaker
                    ? "border-secondary/55 bg-secondary/15 text-secondary"
                    : "border-border/80 bg-card text-muted-foreground hover:border-secondary/50 hover:text-secondary",
                )}
              >
                {isFreeKickTaker ? "Faltas Curtas" : "Bater Faltas"}
              </button>
              <button
                type="button"
                disabled={isPenaltyTaker || isSaving}
                onClick={() => onUpdateSetPiece("penalty", player.id)}
                className={cn(
                  "cursor-pointer rounded-md border px-2 py-1 font-heading text-[10px] font-bold uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default",
                  isPenaltyTaker
                    ? "border-primary/55 bg-primary/15 text-primary"
                    : "border-border/80 bg-card text-muted-foreground hover:border-primary/50 hover:text-primary",
                )}
              >
                {isPenaltyTaker ? "Pênaltis" : "Bater Pênaltis"}
              </button>
            </div>
          )}

          {/* Instrução Individual 364B quando for Titular (reutiliza componente DRY) */}
          {starterSlot && activePlan && (
            <div className="space-y-2.5 border-t border-border/60 pt-3">
              <div className="flex items-center gap-1 font-heading text-[10px] font-bold uppercase tracking-widest text-secondary">
                <Compass className="size-3" aria-hidden="true" />
                <span>Instruções PES 6 ({activePlan.shortLabel})</span>
              </div>
              <SquadSlotInstructions
                slot={starterSlot}
                playerLabel={player.name}
                canManage={canManage}
                isSaving={isSaving}
                compact
                onToggleAttackArrow={onToggleAttackArrow}
                onUpdateDefenseMentality={onUpdateDefenseMentality}
              />
            </div>
          )}

          {/* CTA condicional do Centro de Treinamento (A16-07, A16-16) */}
          <div className="flex items-center justify-between gap-2 border-t border-border/60 pt-3">
            {trainingEnabled ? (
              <>
                <span className="font-sans text-[11px] text-muted-foreground">
                  {trainingAllowPositions
                    ? "Evolua atributos e aprenda novas posições no Centro de Treinamento"
                    : "Evolua atributos técnicos no Centro de Treinamento"}
                </span>
                <Button
                  asChild
                  variant="outline"
                  size="sm"
                  className="h-8 shrink-0 gap-1.5 border-primary/45 bg-primary/10 px-2.5 font-heading text-[10px] font-black uppercase tracking-wider text-primary hover:bg-primary/20 hover:text-primary"
                >
                  <Link
                    href={`/app/federations/${federationId}/training?player=${encodeURIComponent(player.id)}`}
                  >
                    <Dumbbell className="size-3" aria-hidden="true" />
                    <span>Ir ao CT</span>
                  </Link>
                </Button>
              </>
            ) : (
              <span className="font-sans text-[11px] text-muted-foreground">
                Centro de Treinamento desativado nas configurações desta
                temporada.
              </span>
            )}
          </div>
        </div>

        {/* Resumo Contratual & Curva PES 6 */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-xl border border-border/75 bg-card/65 p-3">
            <span className="inline-flex items-center gap-1 font-heading text-[9px] font-bold uppercase tracking-widest text-muted-foreground">
              <Wallet className="size-2.5 text-quaternary" aria-hidden="true" />
              <span>Salário/Rod.</span>
            </span>
            <p className="mt-1 font-mono text-xs font-bold text-foreground tabular-nums">
              {salariesEnabled
                ? formatSquadCurrency(player.salary, currencySymbol)
                : "Isento"}
            </p>
            {salariesEnabled && player.isSalaryPaidByOriginClub && (
              <p className="mt-0.5 font-sans text-[10px] text-secondary">
                Pago pelo clube de origem
              </p>
            )}
          </div>

          <div className="rounded-xl border border-border/75 bg-card/65 p-3">
            <span className="font-heading text-[9px] font-bold uppercase tracking-widest text-muted-foreground">
              Aquisição
            </span>
            <p className="mt-1 font-mono text-xs font-bold text-foreground tabular-nums">
              {player.acquiredPrice > 0
                ? formatSquadCurrency(player.acquiredPrice, currencySymbol)
                : "Livre"}
            </p>
          </div>

          <div className="rounded-xl border border-border/75 bg-card/65 p-3">
            <span className="font-heading text-[9px] font-bold uppercase tracking-widest text-muted-foreground">
              Valor Ref.
            </span>
            <p className="mt-1 font-mono text-xs font-bold text-secondary tabular-nums">
              {player.marketValue !== null
                ? formatSquadCurrency(player.marketValue, currencySymbol)
                : "—"}
            </p>
            {!ovrReferenceValueEnabled && player.marketValue === null && (
              <p className="mt-0.5 font-sans text-[10px] text-muted-foreground">
                Tabela OVR desativada
              </p>
            )}
          </div>

          <div className="rounded-xl border border-border/75 bg-card/65 p-3">
            <span className="inline-flex items-center gap-1 font-heading text-[9px] font-bold uppercase tracking-widest text-muted-foreground">
              <TrendingUp className="size-2.5 text-primary" aria-hidden="true" />
              <span>Curva / Lesão</span>
            </span>
            <p className="mt-1 font-heading text-xs font-black text-foreground">
              {player.growthCurveLabel}
            </p>
            <p className="mt-0.5 font-mono text-[10px] text-muted-foreground">
              Lesão: Grau {player.injuryTolerance}
            </p>
          </div>
        </div>

        {/* 4 Atributos 1–8 do PES 6 */}
        <div className="rounded-xl border border-border/80 bg-card/65 p-4">
          <h3 className="mb-2.5 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
            Índices PES 6 (Escala 1–8)
          </h3>
          <div className="grid grid-cols-2 gap-2.5">
            {PES6_ATTR8_META.map((item) => {
              const val = player.attributes8[item.key];
              const delta = val - player.baseAttributes8[item.key];
              return (
                <div
                  key={item.key}
                  className="flex items-center justify-between rounded-lg border border-border/70 bg-background/60 px-3 py-2"
                >
                  <span className="font-sans text-[11px] text-muted-foreground">
                    {item.label}
                  </span>
                  <span className="font-mono text-xs font-black text-foreground tabular-nums">
                    {val}/8
                    {delta !== 0 && (
                      <span
                        className={cn(
                          "ml-1 text-[10px]",
                          delta > 0 ? "text-primary" : "text-tertiary",
                        )}
                      >
                        {delta > 0 ? `+${delta}` : delta}
                      </span>
                    )}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Posições Compatíveis (nativas vs aprendidas no CT + Pé invertido) */}
        <div className="space-y-2 rounded-xl border border-border/80 bg-card/65 p-4">
          <h3 className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
            Posições Compatíveis (PES 6)
          </h3>
          <div className="flex flex-wrap gap-1.5">
            {affinityRoles.map((role) => {
              const style = getPlayerPositionStyle(role);
              const evalRole = evaluatePlayerAtRole(player, role);
              const basePos = mapUiRoleToBasePosition(role);
              const isLearnedAtCt =
                basePos !== player.registeredPosition &&
                !basePositionSet.has(basePos);

              return (
                <span
                  key={role}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-md border px-2 py-1 font-heading text-[10px] font-bold uppercase",
                    style.bg,
                    style.border,
                    style.text,
                  )}
                >
                  <span>{role}</span>
                  <span className="font-mono text-foreground tabular-nums">
                    {evalRole.effectiveOverall}
                  </span>
                  {isLearnedAtCt && (
                    <span
                      title="Posição aprendida no Centro de Treinamento"
                      className="rounded-sm bg-primary/20 px-1 py-0 font-mono text-[8px] font-black text-primary"
                    >
                      CT
                    </span>
                  )}
                  {evalRole.isInvertedFoot && (
                    <span
                      title="Atua de pé invertido neste flanco"
                      className="rounded-sm bg-secondary/20 px-1 py-0 font-mono text-[8px] font-bold text-secondary"
                    >
                      Pé inv.
                    </span>
                  )}
                </span>
              );
            })}
          </div>
        </div>

        {/* Estrelas Especiais PES 6 */}
        <div className="space-y-2.5 rounded-xl border border-border/80 bg-card/65 p-4">
          <h3 className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
            Estrelas Especiais PES 6 ({player.specialSkills.length})
          </h3>
          <div className="flex flex-wrap gap-1.5">
            {player.specialSkills.map((skillId) => (
              <span
                key={skillId}
                className="inline-flex items-center gap-1 rounded-md border border-quaternary/45 bg-quaternary/12 px-2 py-1 font-heading text-[10px] font-bold uppercase tracking-wider text-quaternary"
              >
                <Star className="size-3 fill-current" aria-hidden="true" />
                <span>{PES6_SPECIAL_SKILL_LABELS[skillId] ?? skillId}</span>
              </span>
            ))}
            {player.specialSkills.length === 0 && (
              <p className="font-sans text-xs text-muted-foreground">
                Nenhuma estrela especial desbloqueada.
              </p>
            )}
          </div>
        </div>

        {/* 26 Atributos Técnicos 1–99 do PES 6 */}
        <div className="space-y-3">
          <h3 className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
            Atributos Técnicos PES 6 (26 × 1–99)
          </h3>

          <div className="space-y-2.5">
            {PES6_ATTR99_GROUPS.map((group) => {
              const avg = getPlayerAttr99GroupAverage(
                player.attributes99,
                group.key,
              );
              return (
                <div
                  key={group.key}
                  className="rounded-xl border border-border/75 bg-background/60 p-3.5"
                >
                  <div className="mb-2.5 flex items-center justify-between gap-2">
                    <span className="font-heading text-xs font-black uppercase tracking-wider text-foreground">
                      {group.label}
                    </span>
                    <span
                      className={cn(
                        "font-heading text-sm font-black tabular-nums",
                        getRatingTextColor(avg),
                      )}
                    >
                      {avg}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-2">
                    {group.attrs.map((attr) => {
                      const val = player.attributes99[attr.key];
                      const delta = val - player.baseAttributes99[attr.key];
                      const ratingStyle = getRatingStyle(val);
                      const scaleX = Math.max(0, Math.min(1, val / 99));
                      return (
                        <div key={attr.key} className="space-y-1">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="font-sans text-muted-foreground">
                              {attr.label}
                            </span>
                            <span
                              className={cn(
                                "font-mono font-bold tabular-nums",
                                getRatingTextColor(val),
                              )}
                            >
                              {val}
                              {delta !== 0 && (
                                <span
                                  className={cn(
                                    "ml-1 text-[10px]",
                                    delta > 0
                                      ? "text-primary"
                                      : "text-tertiary",
                                  )}
                                >
                                  {delta > 0 ? `+${delta}` : delta}
                                </span>
                              )}
                            </span>
                          </div>
                          <div
                            aria-hidden="true"
                            className="h-1.5 w-full overflow-hidden rounded-full bg-card"
                          >
                            <div
                              className={cn(
                                "h-full w-full origin-left rounded-full",
                                ratingStyle.bg,
                              )}
                              style={{ transform: `scaleX(${scaleX})` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
