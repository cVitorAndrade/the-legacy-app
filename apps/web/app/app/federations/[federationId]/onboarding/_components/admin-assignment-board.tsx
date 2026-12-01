"use client";

import { useState } from "react";
import {
  CheckCircle2,
  ClipboardCheck,
  Shield,
  Sparkles,
  UserCheck,
  UserPlus,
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
  ClubPreferenceRequest,
  OnboardingClub,
  WaitlistEntry,
} from "../../../_shared/club-assignment";

interface AdminAssignmentBoardProps {
  clubs: readonly OnboardingClub[];
  requests: readonly ClubPreferenceRequest[];
  waitlist: readonly WaitlistEntry[];
  onAssignClub: (params: {
    clubId: string;
    targetMember: { id: string; name: string; username: string };
    requestId?: string;
  }) => void;
  onRejectRequest: (requestId: string) => void;
}

export function AdminAssignmentBoard({
  clubs,
  requests,
  waitlist,
  onAssignClub,
  onRejectRequest,
}: AdminAssignmentBoardProps) {
  const [selectedClubByRequest, setSelectedClubByRequest] = useState<
    Record<string, string>
  >({});

  const vacantClubs = clubs.filter((club) => club.managerId === null);
  const clubMap = new Map(clubs.map((club) => [club.id, club]));
  const pendingRequests = requests.filter((req) => req.status === "pending");

  return (
    <section
      aria-label="Painel do organizador para atribuição de clubes"
      className="flex flex-col gap-5"
    >
      {/* Fila de solicitações pendentes */}
      <div className="space-y-4 rounded-xl border border-secondary/35 bg-bento-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 font-heading text-lg font-black uppercase tracking-tight text-foreground">
              <ClipboardCheck
                className="size-4 text-secondary"
                aria-hidden="true"
              />
              <span>Solicitações de Vínculo Pendentes</span>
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
              Nenhuma solicitação pendente
            </p>
            <p className="mt-1 font-sans text-xs text-muted-foreground">
              Troque para a Visão Técnico para enviar um pedido de preferência e
              testar a aprovação aqui.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {pendingRequests.map((req) => {
              const fallbackClubId =
                selectedClubByRequest[req.id] ??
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
                        <span
                          className={cn(
                            "rounded-sm border px-1.5 py-0.5 font-heading text-[9px] font-bold uppercase tracking-widest",
                            req.isNewcomer
                              ? "border-secondary/35 bg-secondary/10 text-secondary"
                              : "border-primary/35 bg-primary/10 text-primary",
                          )}
                        >
                          {req.isNewcomer ? "Novato" : "Veterano"}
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
                      onClick={() => onRejectRequest(req.id)}
                      className="h-8 cursor-pointer gap-1 font-heading text-[10px] font-bold uppercase tracking-widest text-destructive hover:bg-destructive/10 hover:text-destructive"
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
                            disabled={!isFree}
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
                        disabled={!fallbackClubId}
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
                        className="h-9 cursor-pointer gap-1.5 bg-primary px-4 font-heading text-[11px] font-bold uppercase tracking-widest text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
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

      {/* Fila de espera (se houver vagas abertas e fila ativa) */}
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
                    className="h-7 cursor-pointer gap-1 border-primary/40 bg-primary/10 px-2.5 font-heading text-[10px] font-bold uppercase tracking-wider text-primary hover:bg-primary hover:text-primary-foreground"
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
