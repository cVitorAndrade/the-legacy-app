"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Crown,
  Dumbbell,
  Hash,
  Star,
  Tag,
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
import {
  getPlayerGroupAverage,
  PES6_ATTRIBUTE_GROUPS,
  PES6_ATTRIBUTES_CATALOG,
  PES6_SPECIAL_SKILL_MAP,
} from "../../training/_components/training-engine";
import {
  evaluatePlayerAtRole,
  formatSquadCurrency,
  type PitchSlotAssignment,
  type SetPieceRoleKey,
  type SquadFederationRules,
  type SquadGamePlan,
  type SquadPlayer,
  type TacticalRoleCode,
  type TransferListingStatus,
} from "./squad-engine";
import type { SquadFeedbackBanner } from "./use-federation-squad";

interface SquadPlayerSheetProps {
  federationId: string;
  player: SquadPlayer | null;
  activePlan: SquadGamePlan | null;
  starterSlot: PitchSlotAssignment | null;
  rules: SquadFederationRules | null;
  canManage: boolean;
  feedback: SquadFeedbackBanner | null;
  onDismissFeedback: () => void;
  onClose: () => void;
  onUpdateShirtNumber: (playerId: string, shirtNumber: number) => void;
  onUpdateTransferListing: (
    playerId: string,
    listing: TransferListingStatus,
  ) => void;
  onUpdateSetPiece: (role: SetPieceRoleKey, playerId: string) => void;
}

export function SquadPlayerSheet({
  federationId,
  player,
  activePlan,
  starterSlot,
  rules,
  canManage,
  feedback,
  onDismissFeedback,
  onClose,
  onUpdateShirtNumber,
  onUpdateTransferListing,
  onUpdateSetPiece,
}: SquadPlayerSheetProps) {
  const isOpen = Boolean(player && activePlan && rules);

  // Retém o último snapshot exibido durante a animação de fechamento do Sheet
  const [cachedSnapshot, setCachedSnapshot] = useState<{
    player: SquadPlayer;
    activePlan: SquadGamePlan;
    starterSlot: PitchSlotAssignment | null;
    rules: SquadFederationRules;
  } | null>(null);

  useEffect(() => {
    if (player && activePlan && rules) {
      setCachedSnapshot({ player, activePlan, starterSlot, rules });
    }
  }, [player, activePlan, starterSlot, rules]);

  const displayed =
    player && activePlan && rules
      ? { player, activePlan, starterSlot, rules }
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
            key={displayed.player.id}
            federationId={federationId}
            player={displayed.player}
            activePlan={displayed.activePlan}
            starterSlot={displayed.starterSlot}
            rules={displayed.rules}
            canManage={canManage}
            feedback={isOpen ? feedback : null}
            onDismissFeedback={onDismissFeedback}
            onUpdateShirtNumber={onUpdateShirtNumber}
            onUpdateTransferListing={onUpdateTransferListing}
            onUpdateSetPiece={onUpdateSetPiece}
          />
        </SheetContent>
      )}
    </Sheet>
  );
}

interface SquadPlayerSheetBodyProps {
  federationId: string;
  player: SquadPlayer;
  activePlan: SquadGamePlan;
  starterSlot: PitchSlotAssignment | null;
  rules: SquadFederationRules;
  canManage: boolean;
  feedback: SquadFeedbackBanner | null;
  onDismissFeedback: () => void;
  onUpdateShirtNumber: (playerId: string, shirtNumber: number) => void;
  onUpdateTransferListing: (
    playerId: string,
    listing: TransferListingStatus,
  ) => void;
  onUpdateSetPiece: (role: SetPieceRoleKey, playerId: string) => void;
}

const VALID_SHIRT_REGEX = /^(?:[1-9]|[1-9][0-9])$/;

function SquadPlayerSheetBody({
  federationId,
  player,
  activePlan,
  starterSlot,
  rules,
  canManage,
  feedback,
  onDismissFeedback,
  onUpdateShirtNumber,
  onUpdateTransferListing,
  onUpdateSetPiece,
}: SquadPlayerSheetBodyProps) {
  const [shirtInput, setShirtInput] = useState(String(player.shirtNumber));
  const [shirtError, setShirtError] = useState<string | null>(null);

  useEffect(() => {
    setShirtInput(String(player.shirtNumber));
    setShirtError(null);
  }, [player.shirtNumber]);

  const posStyle = getPlayerPositionStyle(player.position);
  const isCaptain = activePlan.setPieces.captain === player.id;
  const isPenaltyTaker = activePlan.setPieces.penalty === player.id;
  const isFreeKickTaker = activePlan.setPieces.shortFreeKick === player.id;

  const trimmedShirt = shirtInput.trim();
  const isShirtFormatValid = VALID_SHIRT_REGEX.test(trimmedShirt);
  const parsedShirt = isShirtFormatValid ? Number.parseInt(trimmedShirt, 10) : NaN;
  const canSubmitShirt =
    canManage && isShirtFormatValid && parsedShirt !== player.shirtNumber;

  const affinityRoles: TacticalRoleCode[] = [
    player.position,
    ...player.secondaryPositions,
  ];

  const handleSaveShirt = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!isShirtFormatValid) {
      setShirtError("Digite um número inteiro entre 1 e 99.");
      return;
    }
    if (parsedShirt === player.shirtNumber) {
      setShirtError(null);
      return;
    }
    setShirtError(null);
    onUpdateShirtNumber(player.id, parsedShirt);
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
            {starterSlot ? (
              <span className="rounded-sm border border-primary/45 bg-primary/14 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-wider text-primary">
                Titular • {starterSlot.role}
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
          </div>

          <div className="flex items-end justify-between gap-3">
            <div>
              <SheetTitle className="font-heading text-2xl font-black uppercase tracking-tight text-foreground">
                #{player.shirtNumber} {player.name}
              </SheetTitle>
              <SheetDescription className="mt-0.5 font-sans text-xs text-muted-foreground">
                {player.age} anos • Pé{" "}
                {player.preferredFoot === "left" ? "Canhoto" : "Destro"} •{" "}
                {player.matchesSeason}J / {player.goalsSeason}G /{" "}
                {player.assistsSeason}A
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
            </div>
          </div>
        </SheetHeader>

        {/* Feedback acessível dentro do Sheet modal (visível e anunciado por leitores de tela) */}
        <div role="status" aria-live="polite" aria-atomic="true">
          {feedback && (
            <div
              key={feedback.id}
              className={cn(
                "flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs",
                feedback.tone === "primary"
                  ? "border-primary/45 bg-primary/12 text-foreground"
                  : feedback.tone === "secondary"
                    ? "border-secondary/45 bg-secondary/12 text-foreground"
                    : feedback.tone === "quaternary"
                      ? "border-quaternary/45 bg-quaternary/12 text-foreground"
                      : "border-tertiary/50 bg-tertiary/12 text-foreground",
              )}
            >
              <div className="flex items-center gap-2">
                {feedback.tone === "tertiary" ? (
                  <AlertTriangle
                    className="size-3.5 shrink-0 text-tertiary"
                    aria-hidden="true"
                  />
                ) : (
                  <CheckCircle2
                    className={cn(
                      "size-3.5 shrink-0",
                      feedback.tone === "primary"
                        ? "text-primary"
                        : feedback.tone === "secondary"
                          ? "text-secondary"
                          : "text-quaternary",
                    )}
                    aria-hidden="true"
                  />
                )}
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

        {/* Gestão Rápida do Atleta (Camisa, Mercado, Funções, CT) */}
        <div className="space-y-3 rounded-xl border border-border/80 bg-background/75 p-4">
          <h3 className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
            Gestão do Atleta
          </h3>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {/* Editar Camisa em <form> com suporte a Enter e validação explícita */}
            <form onSubmit={handleSaveShirt} className="space-y-1.5" noValidate>
              <label
                htmlFor="sheet-shirt-number"
                className="inline-flex items-center gap-1 font-heading text-[10px] font-bold uppercase tracking-wider text-muted-foreground"
              >
                <Hash className="size-3" aria-hidden="true" />
                <span>Número da Camisa</span>
              </label>
              <div className="flex items-center gap-1.5">
                <Input
                  id="sheet-shirt-number"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={99}
                  step={1}
                  disabled={!canManage}
                  aria-invalid={Boolean(shirtError)}
                  aria-describedby={shirtError ? "sheet-shirt-error" : undefined}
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
                  <span>Salvar</span>
                </Button>
              </div>
              {shirtError && (
                <p
                  id="sheet-shirt-error"
                  role="alert"
                  className="font-sans text-[10px] font-medium text-tertiary"
                >
                  {shirtError}
                </p>
              )}
            </form>

            {/* Status de Mercado */}
            <div className="space-y-1.5">
              <span
                id="sheet-market-status-label"
                className="inline-flex items-center gap-1 font-heading text-[10px] font-bold uppercase tracking-wider text-muted-foreground"
              >
                <Tag className="size-3" aria-hidden="true" />
                <span>Status de Mercado</span>
              </span>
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
                  aria-labelledby="sheet-market-status-label"
                  className="h-8 border-border/80 bg-card text-xs font-semibold"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="border-border/85 bg-popover text-popover-foreground">
                  <SelectItem value="none">Inegociável</SelectItem>
                  <SelectItem value="for_sale">Lista de Venda</SelectItem>
                  <SelectItem value="for_loan">Empréstimo</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Atalhos de Funções em Campo */}
          {canManage && starterSlot && (
            <div className="flex flex-wrap items-center gap-1.5 border-t border-border/60 pt-3">
              <button
                type="button"
                disabled={isCaptain}
                onClick={() => onUpdateSetPiece("captain", player.id)}
                className={cn(
                  "cursor-pointer rounded-md border px-2 py-1 font-heading text-[10px] font-bold uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default",
                  isCaptain
                    ? "border-quaternary/55 bg-quaternary/15 text-quaternary"
                    : "border-border/80 bg-card text-muted-foreground hover:border-quaternary/50 hover:text-quaternary",
                )}
              >
                {isCaptain ? "★ Capitão Atual" : "Definir Capitão"}
              </button>
              <button
                type="button"
                disabled={isFreeKickTaker}
                onClick={() => onUpdateSetPiece("shortFreeKick", player.id)}
                className={cn(
                  "cursor-pointer rounded-md border px-2 py-1 font-heading text-[10px] font-bold uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default",
                  isFreeKickTaker
                    ? "border-secondary/55 bg-secondary/15 text-secondary"
                    : "border-border/80 bg-card text-muted-foreground hover:border-secondary/50 hover:text-secondary",
                )}
              >
                {isFreeKickTaker ? "Cobrador de Faltas" : "Bater Faltas"}
              </button>
              <button
                type="button"
                disabled={isPenaltyTaker}
                onClick={() => onUpdateSetPiece("penalty", player.id)}
                className={cn(
                  "cursor-pointer rounded-md border px-2 py-1 font-heading text-[10px] font-bold uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default",
                  isPenaltyTaker
                    ? "border-primary/55 bg-primary/15 text-primary"
                    : "border-border/80 bg-card text-muted-foreground hover:border-primary/50 hover:text-primary",
                )}
              >
                {isPenaltyTaker ? "Cobrador de Pênaltis" : "Bater Pênaltis"}
              </button>
            </div>
          )}

          {/* Atalho para Treinos */}
          <div className="flex items-center justify-between gap-2 border-t border-border/60 pt-3">
            <span className="font-sans text-[11px] text-muted-foreground">
              {player.isTrainingActive
                ? `Em evolução no CT (${player.trainingDrillLabel ?? "Ativo"})`
                : "Evolua atributos ou desbloqueie estrelas no CT"}
            </span>
            <Button
              asChild
              variant="outline"
              size="sm"
              className="h-8 gap-1.5 border-primary/45 bg-primary/10 px-2.5 font-heading text-[10px] font-black uppercase tracking-wider text-primary hover:bg-primary/20 hover:text-primary"
            >
              <Link href={`/app/federations/${federationId}/training`}>
                <Dumbbell className="size-3" aria-hidden="true" />
                <span>Ir ao CT</span>
              </Link>
            </Button>
          </div>
        </div>

        {/* Resumo Contratual */}
        <div className="grid grid-cols-3 gap-2.5">
          <div className="rounded-xl border border-border/75 bg-card/65 p-3">
            <span className="inline-flex items-center gap-1 font-heading text-[9px] font-bold uppercase tracking-widest text-muted-foreground">
              <Wallet className="size-2.5 text-quaternary" aria-hidden="true" />
              <span>Salário</span>
            </span>
            <p className="mt-1 font-mono text-xs font-bold text-foreground tabular-nums">
              {formatSquadCurrency(player.salary, rules.currencySymbol)}
            </p>
          </div>
          <div className="rounded-xl border border-border/75 bg-card/65 p-3">
            <span className="font-heading text-[9px] font-bold uppercase tracking-widest text-muted-foreground">
              Valor Mercado
            </span>
            <p className="mt-1 font-mono text-xs font-bold text-secondary tabular-nums">
              {formatSquadCurrency(player.marketValue, rules.currencySymbol)}
            </p>
          </div>
          <div className="rounded-xl border border-border/75 bg-card/65 p-3">
            <span className="font-heading text-[9px] font-bold uppercase tracking-widest text-muted-foreground">
              Multa
            </span>
            <p className="mt-1 font-mono text-xs font-bold text-foreground tabular-nums">
              {formatSquadCurrency(player.releaseClause, rules.currencySymbol)}
            </p>
          </div>
        </div>

        {/* Mapa de Afinidade Posicional */}
        <div className="space-y-2 rounded-xl border border-border/80 bg-card/65 p-4">
          <h3 className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
            Posições Compatíveis (PES 6)
          </h3>
          <div className="flex flex-wrap gap-1.5">
            {affinityRoles.map((role) => {
              const style = getPlayerPositionStyle(role);
              const evalRole = evaluatePlayerAtRole(player, role);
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
                <span>{PES6_SPECIAL_SKILL_MAP[skillId]?.label ?? skillId}</span>
              </span>
            ))}
            {player.specialSkills.length === 0 && (
              <p className="font-sans text-xs text-muted-foreground">
                Nenhuma estrela especial desbloqueada ainda.
              </p>
            )}
          </div>
        </div>

        {/* Raio-X Completo de Atributos PES 6 */}
        <div className="space-y-3">
          <h3 className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
            Atributos Técnicos PES 6
          </h3>

          <div className="space-y-2.5">
            {PES6_ATTRIBUTE_GROUPS.map((group) => {
              const groupAttrs = PES6_ATTRIBUTES_CATALOG.filter(
                (attr) => attr.group === group.key,
              );
              const avg = getPlayerGroupAverage(player.attributes, group.key);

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
                    {groupAttrs.map((attr) => {
                      const val = player.attributes[attr.key];
                      const ratingStyle = getRatingStyle(val);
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
                              style={{ transform: `scaleX(${val / 99})` }}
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
