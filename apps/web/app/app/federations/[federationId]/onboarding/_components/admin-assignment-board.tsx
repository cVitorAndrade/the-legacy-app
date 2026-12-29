"use client";

import { useState } from "react";
import {
  AlertTriangle,
  ArrowLeftRight,
  CheckCircle2,
  ClipboardCheck,
  Shield,
  Sparkles,
  UserCheck,
  UserPlus,
  Users,
  XCircle,
} from "lucide-react";
import { Button } from "@repo/ui/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@repo/ui/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@repo/ui/components/ui/select";
import { cn } from "@repo/ui/lib/utils";
import type {
  OnboardingClubChangeRequestItem,
  OnboardingJoinRequestItem,
} from "../../../../../../lib/federations.api";
import type {
  ClubPreferenceRequest,
  OnboardingClub,
  OnboardingUnassignedMember,
  WaitlistEntry,
} from "../../../_shared/club-assignment";
import {
  MEMBERSHIP_ROLE_LABELS,
  MEMBERSHIP_STATUS_LABELS,
} from "../../../_shared/user-memberships";

interface AdminAssignmentBoardProps {
  clubs: readonly OnboardingClub[];
  unassignedMembers?: readonly OnboardingUnassignedMember[];
  requests: readonly ClubPreferenceRequest[];
  joinRequests?: readonly OnboardingJoinRequestItem[];
  clubChangeRequests?: readonly OnboardingClubChangeRequestItem[];
  waitlist: readonly WaitlistEntry[];
  hasActiveDraftSession?: boolean;
  isMutating?: boolean;
  onAssignClub: (params: {
    clubId: string;
    targetMember: { id: string; name: string; username: string };
    requestId?: string;
  }) => void;
  onRejectRequest: (requestId: string) => void;
  onReviewJoinRequest?: (
    requestId: string,
    decision: "approve" | "reject",
  ) => void;
  onReviewClubChangeRequest?: (
    requestId: string,
    decision: "approve" | "reject",
  ) => void;
}

export function AdminAssignmentBoard({
  clubs,
  unassignedMembers = [],
  requests,
  joinRequests = [],
  clubChangeRequests = [],
  waitlist,
  hasActiveDraftSession = false,
  isMutating = false,
  onAssignClub,
  onRejectRequest,
  onReviewJoinRequest,
  onReviewClubChangeRequest,
}: AdminAssignmentBoardProps) {
  const [selectedClubByRequest, setSelectedClubByRequest] = useState<
    Record<string, string>
  >({});
  const [selectedClubByWaitlist, setSelectedClubByWaitlist] = useState<
    Record<string, string>
  >({});
  const [selectedClubByUnassigned, setSelectedClubByUnassigned] = useState<
    Record<string, string>
  >({});

  const vacantClubs = clubs.filter(
    (club) => club.managerId === null && club.isOccupied !== true,
  );
  const clubMap = new Map(clubs.map((club) => [club.id, club]));
  const pendingRequests = requests.filter((req) => req.status === "pending");
  const pendingJoinRequests = joinRequests.filter(
    (req) => req.status === "pending",
  );
  const pendingChangeRequests = clubChangeRequests.filter(
    (req) => req.status === "pending",
  );

  const resolveSelectedVacantClubId = (
    chosenId: string | undefined,
    preferredIds: readonly string[] = [],
  ): string => {
    if (
      chosenId &&
      vacantClubs.some((club) => club.id === chosenId)
    ) {
      return chosenId;
    }
    const preferredVacant = preferredIds.find((id) =>
      vacantClubs.some((club) => club.id === id),
    );
    if (preferredVacant) return preferredVacant;
    // Prioriza clubes não reservados por convite direto como sugestão padrão
    const nonReservedVacant = vacantClubs.find(
      (club) => !club.isReservedByInvite,
    );
    return nonReservedVacant?.id ?? vacantClubs[0]?.id ?? "";
  };

  type PendingAssignmentPayload = Parameters<
    AdminAssignmentBoardProps["onAssignClub"]
  >[0];
  const [pendingReservedAssign, setPendingReservedAssign] =
    useState<PendingAssignmentPayload | null>(null);
  const pendingReservedClub = pendingReservedAssign
    ? (clubMap.get(pendingReservedAssign.clubId) ?? null)
    : null;

  // Regra: FED-INV-01 — solicita confirmação explícita antes de atribuir clube com convite `club_locked` ativo (auto-revogação irreversível)
  const requestAssignClub = (payload: PendingAssignmentPayload) => {
    const club = clubMap.get(payload.clubId);
    if (club?.isReservedByInvite) {
      setPendingReservedAssign(payload);
      return;
    }
    onAssignClub(payload);
  };

  return (
    <section
      aria-label="Painel do organizador para aprovação e atribuição de clubes"
      className="flex flex-col gap-5"
    >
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
            aprovações de troca/liberação de clube estão bloqueadas até a
            conclusão do draft para preservar a integridade dos turnos.
          </p>
        </div>
      )}
      {/* 1. Pedidos de Entrada na Federação (FED-MEM-12) */}
      {onReviewJoinRequest && (
        <div className="space-y-4 rounded-xl border border-primary/35 bg-bento-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 font-heading text-lg font-black uppercase tracking-tight text-foreground">
                <Users className="size-4 text-primary" aria-hidden="true" />
                <span>Pedidos de Entrada na Federação</span>
              </h2>
              <p className="mt-0.5 font-sans text-xs text-muted-foreground">
                Usuários aguardando aprovação para se filiar à federação antes
                de assumir um clube.
              </p>
            </div>
            <span className="rounded-sm border border-primary/35 bg-primary/10 px-2.5 py-1 font-heading text-[10px] font-bold uppercase tracking-widest text-primary tabular-nums">
              {pendingJoinRequests.length} pendente(s)
            </span>
          </div>

          {pendingJoinRequests.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border/70 bg-card/35 px-4 py-6 text-center">
              <p className="font-sans text-xs text-muted-foreground">
                Nenhum pedido de entrada pendente no momento.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {pendingJoinRequests.map((req) => (
                <article
                  key={req.id}
                  className="flex flex-col gap-3 rounded-lg border border-border/70 bg-card/60 p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-heading text-sm font-black uppercase text-foreground">
                        {req.userName}
                      </h3>
                      <span className="font-mono text-[11px] text-muted-foreground">
                        @{req.username}
                      </span>
                    </div>
                    {req.message && (
                      <p className="font-sans text-xs text-muted-foreground">
                        “{req.message}”
                      </p>
                    )}
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={isMutating}
                      onClick={() => onReviewJoinRequest(req.id, "reject")}
                      className="h-8 cursor-pointer gap-1 font-heading text-[10px] font-bold uppercase tracking-widest text-destructive hover:bg-destructive/10 hover:text-destructive disabled:opacity-60"
                    >
                      <XCircle className="size-3.5" aria-hidden="true" />
                      <span>Recusar</span>
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      disabled={isMutating}
                      onClick={() => onReviewJoinRequest(req.id, "approve")}
                      className="h-8 cursor-pointer gap-1.5 bg-primary px-3 font-heading text-[10px] font-bold uppercase tracking-widest text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground disabled:opacity-60"
                    >
                      <CheckCircle2 className="size-3.5" aria-hidden="true" />
                      <span>Aprovar Filiação</span>
                    </Button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 2. Solicitações de Troca ou Liberação de Clube (FED-MEM-10) */}
      {onReviewClubChangeRequest && (
        <div className="space-y-4 rounded-xl border border-quaternary/35 bg-bento-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 font-heading text-lg font-black uppercase tracking-tight text-foreground">
                <ArrowLeftRight
                  className="size-4 text-quaternary"
                  aria-hidden="true"
                />
                <span>Solicitações de Troca / Liberação de Clube</span>
              </h2>
              <p className="mt-0.5 font-sans text-xs text-muted-foreground">
                Técnicos vinculados que solicitaram trocar para outro clube vago
                ou encerrar o mandato atual.
              </p>
            </div>
            <span className="rounded-sm border border-quaternary/35 bg-quaternary/10 px-2.5 py-1 font-heading text-[10px] font-bold uppercase tracking-widest text-quaternary tabular-nums">
              {pendingChangeRequests.length} pendente(s)
            </span>
          </div>

          {pendingChangeRequests.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border/70 bg-card/35 px-4 py-6 text-center">
              <p className="font-sans text-xs text-muted-foreground">
                Nenhuma solicitação de troca ou liberação pendente.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {pendingChangeRequests.map((req) => (
                <article
                  key={req.id}
                  className="flex flex-col gap-3 rounded-lg border border-border/70 bg-card/60 p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-heading text-sm font-black uppercase text-foreground">
                        {req.memberName}
                      </h3>
                      <span className="font-mono text-[11px] text-muted-foreground">
                        @{req.memberUsername}
                      </span>
                    </div>
                    <p className="font-sans text-xs text-foreground">
                      {req.requestedClubName ? (
                        <>
                          Trocar{" "}
                          <strong className="text-quaternary">
                            {req.currentClubName}
                          </strong>{" "}
                          →{" "}
                          <strong className="text-primary">
                            {req.requestedClubName}
                          </strong>
                        </>
                      ) : (
                        <>
                          Liberar o comando de{" "}
                          <strong className="text-quaternary">
                            {req.currentClubName}
                          </strong>
                        </>
                      )}
                    </p>
                    {req.reason && (
                      <p className="font-sans text-xs text-muted-foreground">
                        “{req.reason}”
                      </p>
                    )}
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={isMutating}
                      onClick={() =>
                        onReviewClubChangeRequest(req.id, "reject")
                      }
                      className="h-8 cursor-pointer gap-1 font-heading text-[10px] font-bold uppercase tracking-widest text-destructive hover:bg-destructive/10 hover:text-destructive disabled:opacity-60"
                    >
                      <XCircle className="size-3.5" aria-hidden="true" />
                      <span>Recusar</span>
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      disabled={isMutating || hasActiveDraftSession}
                      onClick={() =>
                        onReviewClubChangeRequest(req.id, "approve")
                      }
                      className="h-8 cursor-pointer gap-1.5 bg-primary px-3 font-heading text-[10px] font-bold uppercase tracking-widest text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground disabled:opacity-60"
                    >
                      <CheckCircle2 className="size-3.5" aria-hidden="true" />
                      <span>
                        {req.requestedClubName
                          ? "Aprovar Troca"
                          : "Aprovar Liberação"}
                      </span>
                    </Button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 3. Fila de solicitações de preferências pendentes (FED-MEM-04) */}
      <div className="space-y-4 rounded-xl border border-secondary/35 bg-bento-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 font-heading text-lg font-black uppercase tracking-tight text-foreground">
              <ClipboardCheck
                className="size-4 text-secondary"
                aria-hidden="true"
              />
              <span>Solicitações de Preferência de Clube</span>
            </h2>
            <p className="mt-0.5 font-sans text-xs text-muted-foreground">
              Aprove escolhendo uma das preferências livres do técnico ou
              atribua qualquer clube disponível na federação.
            </p>
          </div>
          <span className="rounded-sm border border-secondary/35 bg-secondary/10 px-2.5 py-1 font-heading text-[10px] font-bold uppercase tracking-widest text-secondary tabular-nums">
            {pendingRequests.length} pendente(s)
          </span>
        </div>

        {pendingRequests.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border/70 bg-card/35 px-4 py-8 text-center">
            <UserCheck
              className="mx-auto mb-2 size-6 text-muted-foreground/70"
              aria-hidden="true"
            />
            <p className="font-heading text-xs font-bold uppercase tracking-wider text-foreground">
              Nenhuma solicitação de preferência pendente
            </p>
            <p className="mt-1 font-sans text-xs text-muted-foreground">
              Quando técnicos enviarem suas preferências de clube, elas
              aparecerão aqui para aprovação.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {pendingRequests.map((req) => {
              const fallbackClubId = resolveSelectedVacantClubId(
                selectedClubByRequest[req.id],
                req.preferredClubIds,
              );

              return (
                <article
                  key={req.id}
                  className="space-y-3 rounded-lg border border-border/70 bg-card/60 p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-heading text-sm font-black uppercase text-foreground">
                          {req.memberName}
                        </h3>
                        <span className="font-mono text-[11px] text-muted-foreground">
                          @{req.memberUsername}
                        </span>
                      </div>
                      {req.note && (
                        <p className="mt-1 font-sans text-xs text-muted-foreground">
                          “{req.note}”
                        </p>
                      )}
                    </div>

                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={isMutating}
                      onClick={() => onRejectRequest(req.id)}
                      className="h-8 cursor-pointer gap-1 font-heading text-[10px] font-bold uppercase tracking-widest text-destructive hover:bg-destructive/10 hover:text-destructive disabled:opacity-60"
                    >
                      <XCircle className="size-3.5" aria-hidden="true" />
                      <span>Recusar</span>
                    </Button>
                  </div>

                  {/* Preferências indicadas */}
                  <div className="flex flex-wrap items-center gap-2">
                    {req.anyAvailableClub ? (
                      <span className="inline-flex items-center gap-1 rounded-sm border border-secondary/35 bg-secondary/10 px-2.5 py-1 font-heading text-[10px] font-bold uppercase tracking-wider text-secondary">
                        <Sparkles className="size-3" aria-hidden="true" />
                        <span>Aceita qualquer clube disponível</span>
                      </span>
                    ) : (
                      req.preferredClubIds.map((clubId, index) => {
                        const club = clubMap.get(clubId);
                        const isFree = Boolean(
                          club &&
                            club.managerId === null &&
                            club.isOccupied !== true,
                        );
                        const isReserved = Boolean(
                          isFree && club?.isReservedByInvite,
                        );
                        return (
                          <Button
                            key={clubId}
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={!isFree || isMutating}
                            onClick={() =>
                              requestAssignClub({
                                clubId,
                                targetMember: {
                                  id: req.memberId,
                                  name: req.memberName,
                                  username: req.memberUsername,
                                },
                                requestId: req.id,
                              })
                            }
                            className={cn(
                              "h-8 gap-1.5 font-heading text-[10px] font-bold uppercase tracking-wider",
                              isReserved
                                ? "cursor-pointer border-quaternary/45 bg-quaternary/10 text-quaternary hover:bg-quaternary/20 hover:text-quaternary"
                                : isFree
                                  ? "cursor-pointer border-primary/45 bg-primary/10 text-primary hover:bg-primary hover:text-primary-foreground"
                                  : "border-border/60 bg-muted/50 text-muted-foreground line-through",
                            )}
                          >
                            <CheckCircle2
                              className="size-3"
                              aria-hidden="true"
                            />
                            <span>
                              {index + 1}ª: {club?.name ?? clubId}
                              {isReserved ? " (Reservado)" : ""}
                            </span>
                          </Button>
                        );
                      })
                    )}
                  </div>

                  {/* Atribuição manual com qualquer clube vago */}
                  {vacantClubs.length > 0 && (
                    <div className="flex flex-col gap-2 border-t border-border/50 pt-3 sm:flex-row sm:items-center">
                      <Select
                        value={fallbackClubId}
                        onValueChange={(value) =>
                          setSelectedClubByRequest((current) => ({
                            ...current,
                            [req.id]: value,
                          }))
                        }
                      >
                        <SelectTrigger
                          aria-label={`Selecionar clube para ${req.memberName}`}
                          className="h-9 flex-1 border-border/80 bg-background/70 text-xs"
                        >
                          <SelectValue placeholder="Escolha um clube vago..." />
                        </SelectTrigger>
                        <SelectContent>
                          {vacantClubs.map((club) => (
                            <SelectItem key={club.id} value={club.id}>
                              {club.name} ({club.divisionName})
                              {club.isReservedByInvite
                                ? " • Reservado por convite"
                                : ""}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>

                      <Button
                        type="button"
                        size="sm"
                        disabled={!fallbackClubId || isMutating}
                        onClick={() => {
                          if (!fallbackClubId) return;
                          requestAssignClub({
                            clubId: fallbackClubId,
                            targetMember: {
                              id: req.memberId,
                              name: req.memberName,
                              username: req.memberUsername,
                            },
                            requestId: req.id,
                          });
                        }}
                        className="h-9 cursor-pointer gap-1.5 bg-primary px-4 font-heading text-[11px] font-bold uppercase tracking-widest text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground disabled:opacity-60"
                      >
                        <UserPlus className="size-3.5" aria-hidden="true" />
                        <span>Aprovar e Vincular</span>
                      </Button>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* 4. Atribuição Direta para Membros Sem Clube (FED-MEM-04, A12-06) */}
      <div className="space-y-4 rounded-xl border border-primary/35 bg-bento-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 font-heading text-lg font-black uppercase tracking-tight text-foreground">
              <UserPlus className="size-4 text-primary" aria-hidden="true" />
              <span>Atribuição Direta (Membros Sem Clube)</span>
            </h2>
            <p className="mt-0.5 font-sans text-xs text-muted-foreground">
              Vincule diretamente qualquer membro filiado sem clube — incluindo
              organizadores e staff — a uma vaga aberta da temporada.
            </p>
          </div>
          <span className="rounded-sm border border-primary/35 bg-primary/10 px-2.5 py-1 font-heading text-[10px] font-bold uppercase tracking-widest text-primary tabular-nums">
            {unassignedMembers.length} sem clube
          </span>
        </div>

        {unassignedMembers.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border/70 bg-card/35 px-4 py-6 text-center">
            <p className="font-sans text-xs text-muted-foreground">
              Todos os membros desta federação já comandam um clube nesta
              temporada.
            </p>
          </div>
        ) : (
          <ul className="space-y-2.5">
            {unassignedMembers.map((member) => {
              const targetClubId = resolveSelectedVacantClubId(
                selectedClubByUnassigned[member.memberId],
              );

              return (
                <li
                  key={member.memberId}
                  className="flex flex-col gap-3 rounded-lg border border-border/70 bg-card/60 p-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-heading text-sm font-black uppercase text-foreground">
                        {member.memberName}
                      </span>
                      <span className="font-mono text-[11px] text-muted-foreground">
                        @{member.memberUsername}
                      </span>
                      <span className="rounded-sm border border-border/80 bg-background/70 px-1.5 py-0.5 font-heading text-[9px] font-bold uppercase tracking-widest text-muted-foreground">
                        {MEMBERSHIP_ROLE_LABELS[member.role]}
                      </span>
                      <span className="rounded-sm border border-secondary/35 bg-secondary/10 px-1.5 py-0.5 font-heading text-[9px] font-bold uppercase tracking-widest text-secondary">
                        {member.status === "waitlist"
                          ? `Fila #${member.waitlistPosition ?? 1}`
                          : MEMBERSHIP_STATUS_LABELS[member.status]}
                      </span>
                    </div>
                  </div>

                  {vacantClubs.length > 0 ? (
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                      <Select
                        value={targetClubId}
                        onValueChange={(value) =>
                          setSelectedClubByUnassigned((current) => ({
                            ...current,
                            [member.memberId]: value,
                          }))
                        }
                      >
                        <SelectTrigger
                          aria-label={`Selecionar clube para atribuir a ${member.memberName}`}
                          className="h-9 min-w-52 border-border/80 bg-background/70 text-xs"
                        >
                          <SelectValue placeholder="Escolha um clube vago..." />
                        </SelectTrigger>
                        <SelectContent>
                          {vacantClubs.map((club) => (
                            <SelectItem key={club.id} value={club.id}>
                              {club.name} ({club.divisionName})
                              {club.isReservedByInvite
                                ? " • Reservado por convite"
                                : ""}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>

                      <Button
                        type="button"
                        size="sm"
                        disabled={!targetClubId || isMutating}
                        onClick={() => {
                          if (!targetClubId) return;
                          requestAssignClub({
                            clubId: targetClubId,
                            targetMember: {
                              id: member.memberId,
                              name: member.memberName,
                              username: member.memberUsername,
                            },
                          });
                        }}
                        className="h-9 shrink-0 cursor-pointer gap-1.5 bg-primary px-3.5 font-heading text-[10px] font-bold uppercase tracking-widest text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground disabled:opacity-60"
                      >
                        <Shield className="size-3.5" aria-hidden="true" />
                        <span>Atribuir Clube</span>
                      </Button>
                    </div>
                  ) : (
                    <span className="font-sans text-[11px] text-muted-foreground">
                      Sem clubes vagos disponíveis
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* 5. Fila de espera FIFO com seletor explícito de clube (FED-MEM-06, A12-06) */}
      {waitlist.length > 0 && (
        <div className="space-y-3 rounded-xl border border-quaternary/35 bg-bento-card p-5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-heading text-sm font-black uppercase tracking-wider text-quaternary">
              Fila de Espera FIFO ({waitlist.length})
            </h3>
            <span className="font-mono text-[10px] text-muted-foreground">
              {vacantClubs.length} clube(s) vago(s)
            </span>
          </div>
          <ul className="space-y-2.5">
            {waitlist.map((entry) => {
              const targetClubId = resolveSelectedVacantClubId(
                selectedClubByWaitlist[entry.memberId],
              );

              return (
                <li
                  key={entry.memberId}
                  className="flex flex-col gap-2.5 rounded-md border border-border/60 bg-card/55 px-3 py-2.5 text-xs sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-center gap-2">
                    <span className="rounded-sm bg-quaternary/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-quaternary tabular-nums">
                      #{entry.position}
                    </span>
                    <span className="font-heading font-bold text-foreground">
                      {entry.memberName}
                    </span>
                    <span className="font-mono text-[10px] text-muted-foreground">
                      @{entry.memberUsername}
                    </span>
                  </div>

                  {vacantClubs.length > 0 && (
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                      <Select
                        value={targetClubId}
                        onValueChange={(value) =>
                          setSelectedClubByWaitlist((current) => ({
                            ...current,
                            [entry.memberId]: value,
                          }))
                        }
                      >
                        <SelectTrigger
                          aria-label={`Selecionar clube para promover ${entry.memberName}`}
                          className="h-8 min-w-48 border-border/80 bg-background/70 text-xs"
                        >
                          <SelectValue placeholder="Escolha o clube..." />
                        </SelectTrigger>
                        <SelectContent>
                          {vacantClubs.map((club) => (
                            <SelectItem key={club.id} value={club.id}>
                              {club.name} ({club.divisionName})
                              {club.isReservedByInvite
                                ? " • Reservado por convite"
                                : ""}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>

                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={!targetClubId || isMutating}
                        onClick={() => {
                          if (!targetClubId) return;
                          requestAssignClub({
                            clubId: targetClubId,
                            targetMember: {
                              id: entry.memberId,
                              name: entry.memberName,
                              username: entry.memberUsername,
                            },
                          });
                        }}
                        className="h-8 shrink-0 cursor-pointer gap-1 border-primary/40 bg-primary/10 px-3 font-heading text-[10px] font-bold uppercase tracking-wider text-primary hover:bg-primary hover:text-primary-foreground disabled:opacity-60"
                      >
                        <Shield className="size-3" aria-hidden="true" />
                        <span>Promover</span>
                      </Button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {/* Confirmação explícita ao atribuir clube reservado por convite club_locked ativo */}
      <Dialog
        open={pendingReservedAssign !== null}
        onOpenChange={(open) => {
          if (!open) setPendingReservedAssign(null);
        }}
      >
        <DialogContent className="max-w-md border border-border bg-bento-card p-6 shadow-2xl">
          <DialogHeader className="space-y-2 text-left">
            <div className="flex w-fit items-center gap-1.5 rounded-sm border border-quaternary/45 bg-quaternary/12 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest text-quaternary">
              <AlertTriangle className="size-3.5" aria-hidden="true" />
              <span>Clube Reservado por Convite</span>
            </div>
            <DialogTitle className="font-heading text-lg font-black uppercase tracking-tight text-foreground">
              Revogar convite e vincular {pendingReservedClub?.name ?? "clube"}?
            </DialogTitle>
            <DialogDescription className="font-sans text-xs leading-relaxed text-muted-foreground">
              Este clube possui um convite direto (<code>club_locked</code>)
              ativo. Ao vinculá-lo manualmente a{" "}
              <strong className="font-semibold text-foreground">
                {pendingReservedAssign?.targetMember.name}
              </strong>
              , o convite direto pendente será{" "}
              <strong className="font-semibold text-quaternary">
                revogado automaticamente de forma irreversível
              </strong>
              .
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setPendingReservedAssign(null)}
              className="h-9 cursor-pointer font-heading text-xs font-bold uppercase tracking-wider"
            >
              Cancelar
            </Button>
            <Button
              type="button"
              disabled={isMutating}
              onClick={() => {
                if (!pendingReservedAssign) return;
                const payload = pendingReservedAssign;
                setPendingReservedAssign(null);
                onAssignClub(payload);
              }}
              className="h-9 cursor-pointer bg-quaternary font-heading text-xs font-bold uppercase tracking-widest text-quaternary-foreground hover:bg-quaternary/90 hover:text-quaternary-foreground"
            >
              Confirmar e Revogar Convite
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
