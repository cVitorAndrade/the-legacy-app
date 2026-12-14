"use client";

import { useState } from "react";
import {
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
  WaitlistEntry,
} from "../../../_shared/club-assignment";

interface AdminAssignmentBoardProps {
  clubs: readonly OnboardingClub[];
  requests: readonly ClubPreferenceRequest[];
  joinRequests?: readonly OnboardingJoinRequestItem[];
  clubChangeRequests?: readonly OnboardingClubChangeRequestItem[];
  waitlist: readonly WaitlistEntry[];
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
  requests,
  joinRequests = [],
  clubChangeRequests = [],
  waitlist,
  isMutating = false,
  onAssignClub,
  onRejectRequest,
  onReviewJoinRequest,
  onReviewClubChangeRequest,
}: AdminAssignmentBoardProps) {
  const [selectedClubByRequest, setSelectedClubByRequest] = useState<
    Record<string, string>
  >({});

  const vacantClubs = clubs.filter((club) => club.managerId === null);
  const clubMap = new Map(clubs.map((club) => [club.id, club]));
  const pendingRequests = requests.filter((req) => req.status === "pending");
  const pendingJoinRequests = joinRequests.filter(
    (req) => req.status === "pending",
  );
  const pendingChangeRequests = clubChangeRequests.filter(
    (req) => req.status === "pending",
  );

  return (
    <section
      aria-label="Painel do organizador para aprovação e atribuição de clubes"
      className="flex flex-col gap-5"
    >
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
                      disabled={isMutating}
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
              const chosenId = selectedClubByRequest[req.id];
              const validChosenId =
                chosenId && clubMap.get(chosenId)?.managerId === null
                  ? chosenId
                  : undefined;
              const fallbackClubId =
                validChosenId ??
                req.preferredClubIds.find(
                  (id) => clubMap.get(id)?.managerId === null,
                ) ??
                vacantClubs[0]?.id ??
                "";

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
                        const isFree = club?.managerId === null;
                        return (
                          <Button
                            key={clubId}
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={!isFree || isMutating}
                            onClick={() =>
                              onAssignClub({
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
                              isFree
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
                          onAssignClub({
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

      {/* 4. Fila de espera FIFO */}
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
          <ul className="space-y-2">
            {waitlist.map((entry) => (
              <li
                key={entry.memberId}
                className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border/60 bg-card/55 px-3 py-2 text-xs"
              >
                <div className="flex items-center gap-2">
                  <span className="rounded-sm bg-quaternary/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-quaternary">
                    #{entry.position}
                  </span>
                  <span className="font-heading font-bold text-foreground">
                    {entry.memberName}
                  </span>
                  <span className="font-mono text-[10px] text-muted-foreground">
                    @{entry.memberUsername}
                  </span>
                </div>

                {vacantClubs[0] && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={isMutating}
                    onClick={() =>
                      onAssignClub({
                        clubId: vacantClubs[0]!.id,
                        targetMember: {
                          id: entry.memberId,
                          name: entry.memberName,
                          username: entry.memberUsername,
                        },
                      })
                    }
                    className="h-7 cursor-pointer gap-1 border-primary/40 bg-primary/10 px-2.5 font-heading text-[10px] font-bold uppercase tracking-wider text-primary hover:bg-primary hover:text-primary-foreground disabled:opacity-60"
                  >
                    <Shield className="size-3" aria-hidden="true" />
                    <span>Promover p/ {vacantClubs[0]!.abbreviation}</span>
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
