"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Clock,
  Coins,
  EyeOff,
  Lock,
  Search,
  Shield,
  ShieldCheck,
  Snowflake,
  Star,
  Ticket,
  Trophy,
  UserCheck,
  UserMinus,
  UserPlus,
} from "lucide-react";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@repo/ui/components/ui/avatar";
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
import { formatCompactCurrencyAmount } from "../../../new/finances/_components/finances-types";
import {
  evaluateClubEligibility,
  shouldMaskClubRoster,
  type ClubAssignmentPolicy,
  type OnboardingClub,
  type OnboardingDivision,
  type OnboardingUnassignedMember,
} from "../../../_shared/club-assignment";

interface SelfPickClubGridProps {
  clubs: readonly OnboardingClub[];
  divisions: readonly OnboardingDivision[];
  policy: ClubAssignmentPolicy;
  isPreDrawnRoster: boolean;
  isMidSeason?: boolean;
  hasActiveDraftSession?: boolean;
  isAdminViewer: boolean;
  currentMemberClubId: string | null;
  waitlistCount?: number;
  currentUserWaitlistPosition?: number | null;
  unassignedMembers?: readonly OnboardingUnassignedMember[];
  isMutating?: boolean;
  allowClaim?: boolean;
  onSelectClubToClaim: (clubId: string) => void;
  onUnassignClub?: (memberId: string, club: OnboardingClub) => void;
  onAssignClubToMember?: (params: {
    clubId: string;
    targetMember: { id: string; name: string; username: string };
  }) => void;
}

export function SelfPickClubGrid({
  clubs,
  divisions,
  policy,
  isPreDrawnRoster,
  isMidSeason = false,
  hasActiveDraftSession = false,
  isAdminViewer,
  currentMemberClubId,
  waitlistCount = 0,
  currentUserWaitlistPosition = null,
  unassignedMembers = [],
  isMutating = false,
  allowClaim = true,
  onSelectClubToClaim,
  onUnassignClub,
  onAssignClubToMember,
}: SelfPickClubGridProps) {
  const [selectedDivisionId, setSelectedDivisionId] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [onlyAvailable, setOnlyAvailable] = useState(!isAdminViewer);
  const [pendingUnassignClub, setPendingUnassignClub] =
    useState<OnboardingClub | null>(null);
  const [selectedMemberByClubId, setSelectedMemberByClubId] = useState<
    Record<string, string>
  >({});

  // Regra: A12-13 — sincroniza `onlyAvailable` ao alternar entre visão Técnico e Organizador
  useEffect(() => {
    setOnlyAvailable(!isAdminViewer);
  }, [isAdminViewer]);

  const isBlindModeActive = shouldMaskClubRoster({
    policy,
    isPreDrawnRoster,
    isAssignedToCurrentUser: false,
    isAdminViewer,
  });

  // Regra: FED-MEM-06 (A12-08) — com fila FIFO ativa em self_pick, somente o #1 pode assumir diretamente
  const isBlockedByWaitlistPriority =
    allowClaim &&
    policy.mode === "self_pick" &&
    !isAdminViewer &&
    currentMemberClubId === null &&
    waitlistCount > 0 &&
    currentUserWaitlistPosition !== 1;

  const filteredClubs = useMemo(() => {
    const normalizedSearch = searchQuery.trim().toLowerCase();
    return clubs.filter((club) => {
      if (
        selectedDivisionId !== "all" &&
        club.divisionId !== selectedDivisionId
      ) {
        return false;
      }
      if (onlyAvailable && (club.managerId !== null || club.isOccupied === true)) {
        return false;
      }
      if (normalizedSearch) {
        const hay = `${club.name} ${club.abbreviation} ${club.divisionName} ${club.managerName ?? ""}`.toLowerCase();
        if (!hay.includes(normalizedSearch)) {
          return false;
        }
      }
      return true;
    });
  }, [clubs, selectedDivisionId, onlyAvailable, searchQuery]);

  return (
    <section
      aria-label="Escolha livre de clube"
      className="flex flex-col gap-4"
    >
      {/* Aviso de política ativa */}
      {isBlindModeActive && (
        <div className="flex items-start gap-2.5 rounded-lg border border-quaternary/40 bg-quaternary/10 px-4 py-3 text-xs text-quaternary">
          <EyeOff
            className="mt-0.5 size-4 shrink-0"
            aria-hidden="true"
          />
          <p className="font-sans leading-relaxed">
            <strong className="font-heading uppercase">
              Escolha às cegas ativa:
            </strong>{" "}
            os elencos já foram pré-sorteados pela federação. Para garantir
            justiça competitiva, a média de OVR e os jogadores dos clubes vagos
            ficam ocultos até um técnico assumir o comando.
          </p>
        </div>
      )}

      {isBlockedByWaitlistPriority && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-lg border border-quaternary/45 bg-quaternary/10 px-4 py-3 text-xs text-quaternary"
        >
          <Clock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <p className="font-sans leading-relaxed">
            <strong className="font-heading uppercase">
              Prioridade da Fila FIFO ativa ({waitlistCount} técnico(s) na fila):
            </strong>{" "}
            {currentUserWaitlistPosition !== null
              ? `você está na posição #${currentUserWaitlistPosition}. Novas vagas abertas ficam reservadas primeiro ao #1 da fila ou para promoção pela comissão.`
              : "há técnicos aguardando na fila de espera FIFO. Novas vagas ficam reservadas ao #1 da fila ou à promoção pela comissão."}
          </p>
        </div>
      )}

      {isAdminViewer && hasActiveDraftSession && (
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
              Sala de Draft ao Vivo ativa:
            </strong>{" "}
            desvinculações de técnicos estão bloqueadas enquanto o draft estiver
            em andamento ou pausado.
          </p>
        </div>
      )}

      {/* Barra de filtros */}
      <div className="flex flex-col gap-3 rounded-xl border border-border/70 bg-bento-card p-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Buscar clube por nome, sigla ou divisão..."
              aria-label="Buscar clube"
              className="h-9 border-border/80 bg-card/80 pl-9 text-sm"
            />
          </div>

          <label
            htmlFor="self-pick-only-available"
            className="flex cursor-pointer items-center gap-2.5 rounded-md border border-border/60 bg-card/60 px-3 py-2 text-xs font-medium text-foreground select-none"
          >
            <Switch
              id="self-pick-only-available"
              checked={onlyAvailable}
              onCheckedChange={setOnlyAvailable}
            />
            <span className="font-heading text-[11px] font-bold uppercase tracking-wider">
              Somente vagos
            </span>
          </label>
        </div>

        {divisions.length > 1 && (
          <div
            role="group"
            aria-label="Filtrar clubes por divisão"
            className="flex flex-wrap items-center gap-2"
          >
            <button
              type="button"
              aria-pressed={selectedDivisionId === "all"}
              onClick={() => setSelectedDivisionId("all")}
              className={cn(
                "cursor-pointer rounded-sm border px-2.5 py-1 font-heading text-[10px] font-bold uppercase tracking-widest transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                selectedDivisionId === "all"
                  ? "border-primary/50 bg-primary/15 text-primary"
                  : "border-border/70 bg-card/50 text-muted-foreground hover:text-foreground",
              )}
            >
              Todas ({clubs.length})
            </button>
            {divisions.map((division) => {
              const countInDiv = clubs.filter(
                (club) => club.divisionId === division.id,
              ).length;
              const isSelected = selectedDivisionId === division.id;
              return (
                <button
                  key={division.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setSelectedDivisionId(division.id)}
                  className={cn(
                    "cursor-pointer rounded-sm border px-2.5 py-1 font-heading text-[10px] font-bold uppercase tracking-widest transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    isSelected
                      ? "border-secondary/50 bg-secondary/15 text-secondary"
                      : "border-border/70 bg-card/50 text-muted-foreground hover:text-foreground",
                  )}
                >
                  {division.name} ({countInDiv})
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Grade de clubes */}
      {filteredClubs.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-bento-card/60 px-6 py-12 text-center">
          <Shield
            className="mb-3 size-8 text-muted-foreground/70"
            aria-hidden="true"
          />
          <h3 className="font-heading text-base font-black uppercase tracking-tight text-foreground">
            Nenhum clube encontrado neste filtro
          </h3>
          <p className="mt-1 max-w-md font-sans text-xs text-muted-foreground">
            {onlyAvailable
              ? "Não há clubes vagos com os filtros atuais. Desmarque 'Somente vagos' para ver todos os clubes ou entre na Fila de Espera no painel lateral."
              : "Tente limpar a busca ou selecionar outra divisão."}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 md:group-data-[state=expanded]/sidebar-wrapper:grid-cols-1 lg:group-data-[state=expanded]/sidebar-wrapper:grid-cols-2">
          {filteredClubs.map((club) => {
            const isOccupied = club.managerId !== null || club.isOccupied === true;
            const isReservedByInvite = !isOccupied && club.isReservedByInvite === true;
            const eligibility = evaluateClubEligibility({
              club,
              currentMemberClubId,
            });
            const canClaimThisClub =
              allowClaim &&
              eligibility.eligible &&
              !isBlockedByWaitlistPriority &&
              !hasActiveDraftSession;
            // Regra: FED-MEM-02 (A12-02) — clubes ocupados nunca ficam mascarados
            const maskRoster = shouldMaskClubRoster({
              policy,
              isPreDrawnRoster,
              isAssignedToCurrentUser: currentMemberClubId === club.id,
              isAdminViewer,
              isOccupied,
            });
            const chosenMemberId =
              selectedMemberByClubId[club.id] &&
              unassignedMembers.some(
                (m) => m.memberId === selectedMemberByClubId[club.id],
              )
                ? selectedMemberByClubId[club.id]!
                : (unassignedMembers[0]?.memberId ?? "");

            return (
              <article
                key={club.id}
                className={cn(
                  "group relative flex flex-col justify-between overflow-hidden rounded-xl border bg-bento-card transition-colors motion-reduce:transition-none",
                  eligibility.eligible
                    ? "border-border/80 hover:border-primary/50"
                    : "border-border/50 opacity-85",
                )}
              >
                <div
                  aria-hidden="true"
                  className={cn(
                    "h-0.5 w-full",
                    eligibility.eligible
                      ? "bg-linear-to-r from-primary via-primary/60 to-transparent"
                      : "bg-border/60",
                  )}
                />

                <div className="space-y-4 p-4">
                  {/* Cabeçalho do clube */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <Avatar
                        className={cn(
                          "size-12 shrink-0 rounded-lg border bg-card",
                          eligibility.eligible
                            ? "border-primary/35"
                            : "border-border/60 grayscale-40",
                        )}
                      >
                        {club.logoUrl && (
                          <AvatarImage
                            src={club.logoUrl}
                            alt={`Escudo de ${club.name}`}
                            className="object-contain p-1.5"
                          />
                        )}
                        <AvatarFallback className="rounded-lg bg-card font-heading text-xs font-black uppercase text-foreground">
                          {club.abbreviation}
                        </AvatarFallback>
                      </Avatar>

                      <div className="min-w-0">
                        <h3 className="truncate font-heading text-base font-black uppercase tracking-tight text-foreground">
                          {club.name}
                        </h3>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                          <span className="rounded-sm border border-secondary/35 bg-secondary/10 px-1.5 py-0.5 font-heading text-[9px] font-bold uppercase tracking-widest text-secondary">
                            {club.divisionName}
                          </span>
                          <span className="font-mono text-[10px] font-bold text-muted-foreground">
                            {club.abbreviation}
                          </span>
                        </div>
                      </div>
                    </div>

                    <span
                      className={cn(
                        "inline-flex shrink-0 items-center gap-1 rounded-sm border px-2 py-0.5 font-heading text-[9px] font-bold uppercase tracking-widest",
                        isOccupied
                          ? "border-border bg-muted/60 text-muted-foreground"
                          : isReservedByInvite
                            ? "border-quaternary/45 bg-quaternary/12 text-quaternary"
                            : "border-primary/40 bg-primary/15 text-primary",
                      )}
                    >
                      {isOccupied ? (
                        <>
                          <UserCheck className="size-3" aria-hidden="true" />
                          <span>Ocupado</span>
                        </>
                      ) : isReservedByInvite ? (
                        <>
                          <Ticket className="size-3" aria-hidden="true" />
                          <span>Reservado por convite</span>
                        </>
                      ) : (
                        <>
                          <span
                            aria-hidden="true"
                            className="size-1.5 rounded-full bg-primary"
                          />
                          <span>Disponível</span>
                        </>
                      )}
                    </span>
                  </div>

                  {/* Métricas do clube */}
                  <dl className="grid grid-cols-3 gap-2 rounded-lg border border-border/60 bg-card/50 p-2.5 text-center tabular-nums">
                    <div>
                      <dt className="flex items-center justify-center gap-1 font-heading text-[9px] font-bold uppercase tracking-widest text-muted-foreground">
                        <Coins className="size-3 text-primary" aria-hidden="true" />
                        <span>Caixa</span>
                      </dt>
                      <dd className="mt-0.5 font-heading text-xs font-black text-foreground">
                        {club.isBudgetMasked ? (
                          <span className="inline-flex items-center gap-1 text-muted-foreground">
                            <EyeOff className="size-3" aria-hidden="true" />
                            <span>Oculto</span>
                          </span>
                        ) : (
                          formatCompactCurrencyAmount(
                            club.budget,
                            club.currencySymbol,
                          )
                        )}
                      </dd>
                    </div>

                    <div>
                      <dt className="flex items-center justify-center gap-1 font-heading text-[9px] font-bold uppercase tracking-widest text-muted-foreground">
                        <Star className="size-3 text-quaternary" aria-hidden="true" />
                        <span>OVR</span>
                      </dt>
                      <dd className="mt-0.5 font-heading text-xs font-black text-foreground">
                        {maskRoster ? (
                          <span className="inline-flex items-center gap-1 text-quaternary">
                            <EyeOff className="size-3" aria-hidden="true" />
                            <span>Oculto</span>
                          </span>
                        ) : (
                          club.averageOvr?.toFixed(1) ?? "—"
                        )}
                      </dd>
                    </div>

                    <div>
                      <dt className="flex items-center justify-center gap-1 font-heading text-[9px] font-bold uppercase tracking-widest text-muted-foreground">
                        <Trophy className="size-3 text-secondary" aria-hidden="true" />
                        <span>Tabela</span>
                      </dt>
                      <dd className="mt-0.5 font-heading text-xs font-black text-foreground">
                        {club.standing
                          ? `${club.standing.position}º (${club.standing.points}p)`
                          : isMidSeason
                            ? "Em andamento"
                            : "Pré"}
                      </dd>
                    </div>
                  </dl>

                  {/* Destaques ou estado bloqueado */}
                  {maskRoster ? (
                    <div className="flex items-center gap-2 rounded-md border border-dashed border-quaternary/35 bg-quaternary/5 px-3 py-2 text-[11px] text-quaternary">
                      <EyeOff className="size-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        Elenco pré-sorteado oculto até a confirmação do vínculo.
                      </span>
                    </div>
                  ) : club.highlightPlayers.length > 0 ? (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {club.highlightPlayers.slice(0, 3).map((player) => (
                        <span
                          key={player.id}
                          className="inline-flex items-center gap-1.5 rounded-sm border border-border/60 bg-background/60 px-2 py-0.5 text-[10px]"
                        >
                          <span
                            className={cn(
                              "font-heading font-bold uppercase",
                              getPlayerPositionStyle(player.position).text,
                            )}
                          >
                            {player.position}
                          </span>
                          <span className="max-w-24 truncate font-sans font-medium text-foreground">
                            {player.name}
                          </span>
                          <span
                            className={cn(
                              "font-heading font-black tabular-nums",
                              getRatingTextColor(player.overall),
                            )}
                          >
                            {player.overall}
                          </span>
                        </span>
                      ))}
                    </div>
                  ) : null}

                  {club.isEconomyFrozen && !isOccupied && (
                    <div className="flex items-center gap-1.5 text-[11px] text-secondary">
                      <Snowflake className="size-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        Economia congelada sem técnico • reativa ao assumir
                      </span>
                    </div>
                  )}

                  {isOccupied && club.managerName && (
                    <p className="text-[11px] text-muted-foreground">
                      Comandado por{" "}
                      <strong className="font-heading text-foreground">
                        {club.managerName}
                      </strong>{" "}
                      <span className="font-mono text-[10px]">
                        @{club.managerUsername}
                      </span>
                    </p>
                  )}
                </div>

                <footer className="border-t border-border/50 bg-card/30 px-4 py-3">
                  {isAdminViewer && isOccupied && club.managerId && onUnassignClub ? (
                    <Button
                      type="button"
                      variant="outline"
                      disabled={isMutating || hasActiveDraftSession}
                      onClick={() => setPendingUnassignClub(club)}
                      className="h-9 w-full cursor-pointer gap-2 border-tertiary/45 bg-tertiary/10 font-heading text-xs font-bold uppercase tracking-widest text-tertiary hover:bg-tertiary/20 hover:text-tertiary disabled:opacity-60"
                    >
                      <UserMinus className="size-3.5" aria-hidden="true" />
                      <span>
                        {hasActiveDraftSession
                          ? "Bloqueado (Draft Ativo)"
                          : "Desvincular Técnico"}
                      </span>
                    </Button>
                  ) : isAdminViewer &&
                    !isOccupied &&
                    onAssignClubToMember &&
                    unassignedMembers.length > 0 ? (
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                      <Select
                        value={chosenMemberId}
                        onValueChange={(value) =>
                          setSelectedMemberByClubId((current) => ({
                            ...current,
                            [club.id]: value,
                          }))
                        }
                      >
                        <SelectTrigger
                          aria-label={`Selecionar técnico sem clube para ${club.name}`}
                          className="h-9 flex-1 border-border/80 bg-background/70 text-xs"
                        >
                          <SelectValue placeholder="Escolha um técnico..." />
                        </SelectTrigger>
                        <SelectContent>
                          {unassignedMembers.map((member) => (
                            <SelectItem
                              key={member.memberId}
                              value={member.memberId}
                            >
                              {member.memberName} (@{member.memberUsername})
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>

                      <Button
                        type="button"
                        size="sm"
                        disabled={!chosenMemberId || isMutating}
                        onClick={() => {
                          const target = unassignedMembers.find(
                            (m) => m.memberId === chosenMemberId,
                          );
                          if (!target) return;
                          onAssignClubToMember({
                            clubId: club.id,
                            targetMember: {
                              id: target.memberId,
                              name: target.memberName,
                              username: target.memberUsername,
                            },
                          });
                        }}
                        className="h-9 shrink-0 cursor-pointer gap-1.5 bg-primary px-3 font-heading text-[10px] font-bold uppercase tracking-widest text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground disabled:opacity-60"
                      >
                        <UserPlus className="size-3.5" aria-hidden="true" />
                        <span>Atribuir</span>
                      </Button>
                    </div>
                  ) : (
                    <Button
                      type="button"
                      disabled={!canClaimThisClub || isMutating}
                      onClick={() => onSelectClubToClaim(club.id)}
                      className={cn(
                        "h-9 w-full gap-2 font-heading text-xs font-bold uppercase tracking-widest transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bento-card disabled:opacity-60",
                        canClaimThisClub
                          ? "cursor-pointer bg-primary text-primary-foreground shadow-[0_0_14px_color-mix(in_srgb,var(--primary)_25%,transparent)] hover:bg-primary/90 hover:text-primary-foreground"
                          : "border border-border/70 bg-muted/70 text-muted-foreground disabled:opacity-100",
                      )}
                    >
                      {canClaimThisClub ? (
                        <>
                          <ShieldCheck className="size-4" aria-hidden="true" />
                          <span>Assumir {club.abbreviation}</span>
                        </>
                      ) : isOccupied ? (
                        <>
                          <Lock className="size-3.5" aria-hidden="true" />
                          <span>Clube Ocupado</span>
                        </>
                      ) : isReservedByInvite ? (
                        <>
                          <Ticket className="size-3.5" aria-hidden="true" />
                          <span>Reservado por convite</span>
                        </>
                      ) : isBlockedByWaitlistPriority ? (
                        <>
                          <Clock className="size-3.5" aria-hidden="true" />
                          <span>Reservado p/ Fila FIFO</span>
                        </>
                      ) : hasActiveDraftSession ? (
                        <>
                          <Lock className="size-3.5" aria-hidden="true" />
                          <span>Bloqueado (Draft Ativo)</span>
                        </>
                      ) : (
                        <>
                          <Lock className="size-3.5" aria-hidden="true" />
                          <span>
                            {!allowClaim
                              ? "Atribuição pela Comissão"
                              : eligibility.reasonCode === "ALREADY_HAS_CLUB"
                                ? "Você já tem clube"
                                : "Indisponível"}
                          </span>
                        </>
                      )}
                    </Button>
                  )}
                </footer>
              </article>
            );
          })}
        </div>
      )}

      {/* Confirmação explícita para desvincular técnico de um clube */}
      <Dialog
        open={pendingUnassignClub !== null}
        onOpenChange={(open) => {
          if (!open) setPendingUnassignClub(null);
        }}
      >
        <DialogContent className="max-w-md border border-border bg-bento-card p-6 shadow-2xl">
          <DialogHeader className="space-y-2 text-left">
            <div className="flex w-fit items-center gap-1.5 rounded-sm border border-tertiary/45 bg-tertiary/10 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest text-tertiary">
              <AlertTriangle className="size-3.5" aria-hidden="true" />
              <span>Ação Administrativa</span>
            </div>
            <DialogTitle className="font-heading text-xl font-black uppercase tracking-tight text-foreground">
              Desvincular técnico de {pendingUnassignClub?.name}?
            </DialogTitle>
            <DialogDescription className="font-sans text-xs leading-relaxed text-muted-foreground">
              O mandato atual de{" "}
              <strong className="font-semibold text-foreground">
                {pendingUnassignClub?.managerName ?? "técnico atual"}
              </strong>{" "}
              será encerrado no histórico oficial, a economia de{" "}
              <strong className="font-semibold text-foreground">
                {pendingUnassignClub?.name}
              </strong>{" "}
              será congelada e a vaga ficará disponível para outro participante.
            </DialogDescription>
          </DialogHeader>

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
              disabled={isMutating || !pendingUnassignClub?.managerId}
              onClick={() => {
                if (pendingUnassignClub?.managerId && onUnassignClub) {
                  onUnassignClub(
                    pendingUnassignClub.managerId,
                    pendingUnassignClub,
                  );
                }
                setPendingUnassignClub(null);
              }}
              className="h-9 cursor-pointer gap-1.5 bg-tertiary px-4 font-heading text-xs font-bold uppercase tracking-widest text-tertiary-foreground hover:bg-tertiary/90 disabled:opacity-60"
            >
              <UserMinus className="size-3.5" aria-hidden="true" />
              <span>Confirmar Desvinculação</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
