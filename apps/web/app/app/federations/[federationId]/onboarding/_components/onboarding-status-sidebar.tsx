"use client";

import {
  CheckCircle2,
  Clock,
  Eye,
  History,
  ShieldCheck,
  UserCheck,
  Users,
} from "lucide-react";
import { Button } from "@repo/ui/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
} from "@repo/ui/components/ui/card";
import { cn } from "@repo/ui/lib/utils";
import { useActiveFederation } from "../../../../../../components/active-federation-provider";
import {
  CLUB_ASSIGNMENT_MODE_SHORT_LABELS,
  type ClubAssignmentPolicy,
  type ClubBindingAuditEntry,
  type WaitlistEntry,
} from "../../../_shared/club-assignment";
import {
  isFederationStaffRole,
  type UserFederationRole,
} from "../../../_shared/user-memberships";

interface OnboardingStatusSidebarProps {
  federationId: string;
  timezone?: string;
  policy: ClubAssignmentPolicy;
  isPreDrawnRoster: boolean;
  stats: {
    totalClubs: number;
    occupiedClubs: number;
    vacantClubs: number;
    eligibleClubsCount: number;
    waitlistCount: number;
    pendingRequestsCount: number;
    checkedInDrawCount: number;
  };
  currentMemberRole?: UserFederationRole | null;
  currentMemberClubId: string | null;
  enteredWithoutClub: boolean;
  isMutating?: boolean;
  currentUserWaitlistEntry: WaitlistEntry | null;
  auditLog: readonly ClubBindingAuditEntry[];
  onJoinWaitlist: () => void;
  onLeaveWaitlist: () => void;
  onEnterWithoutClub: () => void;
}

function formatAuditTime(
  iso: string,
  timeZone = "America/Sao_Paulo",
): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  let formatter: Intl.DateTimeFormat;
  try {
    formatter = new Intl.DateTimeFormat("pt-BR", {
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
      timeZone,
    });
  } catch {
    formatter = new Intl.DateTimeFormat("pt-BR", {
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
      timeZone: "America/Sao_Paulo",
    });
  }
  const parts = formatter.formatToParts(date);
  const hour = parts.find((part) => part.type === "hour")?.value ?? "00";
  const minute = parts.find((part) => part.type === "minute")?.value ?? "00";
  return `${hour}:${minute}`;
}

export function OnboardingStatusSidebar({
  federationId,
  timezone = "America/Sao_Paulo",
  policy,
  isPreDrawnRoster,
  stats,
  currentMemberRole = null,
  currentMemberClubId,
  enteredWithoutClub,
  isMutating = false,
  currentUserWaitlistEntry,
  auditLog,
  onJoinWaitlist,
  onLeaveWaitlist,
  onEnterWithoutClub,
}: OnboardingStatusSidebarProps) {
  const { selectFederation } = useActiveFederation();
  const isStaff = isFederationStaffRole(currentMemberRole);
  const allOccupied = stats.vacantClubs === 0;
  const showWaitlistCard =
    policy.allowWaitlistWhenFull &&
    currentMemberClubId === null &&
    (allOccupied || currentUserWaitlistEntry !== null);
  // Regra: FED-MEM-09 (A12-07) — card de acesso sem clube sempre visível para staff, mesmo com toggle desligado para técnicos
  const showWithoutClubCard =
    currentMemberClubId === null &&
    (isStaff || policy.allowSpectatorOrAdminWithoutClub);

  return (
    <aside
      aria-label="Resumo da política de vínculo, vagas e auditoria"
      className="flex w-full shrink-0 flex-col gap-4 xl:sticky xl:top-4"
    >
      <Card className="overflow-hidden rounded-xl border border-border bg-bento-card shadow-xl">
        <CardHeader className="space-y-3 border-b border-border/50 bg-card/35 p-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-heading text-base font-black uppercase tracking-tight text-foreground">
                Status do Lobby
              </h2>
              <p className="mt-0.5 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                {CLUB_ASSIGNMENT_MODE_SHORT_LABELS[policy.mode]}
              </p>
            </div>
            <ShieldCheck
              aria-hidden="true"
              className={cn(
                "size-5 shrink-0",
                currentMemberClubId
                  ? "text-primary"
                  : allOccupied
                    ? "text-quaternary"
                    : "text-secondary",
              )}
            />
          </div>

          <div className="grid grid-cols-3 divide-x divide-border overflow-hidden rounded-md border border-border bg-card text-center tabular-nums">
            <div className="px-2 py-2">
              <span className="block font-heading text-[9px] font-bold uppercase tracking-widest text-muted-foreground">
                Livres
              </span>
              <span
                className={cn(
                  "font-heading text-base font-black",
                  stats.vacantClubs > 0 ? "text-primary" : "text-destructive",
                )}
              >
                {stats.vacantClubs}
              </span>
            </div>
            <div className="px-2 py-2">
              <span className="block font-heading text-[9px] font-bold uppercase tracking-widest text-muted-foreground">
                Ocupados
              </span>
              <span className="font-heading text-base font-black text-foreground">
                {stats.occupiedClubs}/{stats.totalClubs}
              </span>
            </div>
            <div className="px-2 py-2">
              <span className="block font-heading text-[9px] font-bold uppercase tracking-widest text-muted-foreground">
                Fila
              </span>
              <span className="font-heading text-base font-black text-quaternary">
                {stats.waitlistCount}
              </span>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-5 p-4">
          {/* Regras ativas da federação */}
          <section className="space-y-2" aria-label="Regras de vínculo ativas">
            <h3 className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              Regras de Vínculo
            </h3>
            <dl className="divide-y divide-border/40 rounded-lg border border-border/60 bg-card/40 text-[11px]">
              <div className="flex items-center justify-between gap-2 px-3 py-2">
                <dt className="text-muted-foreground">Dinâmica</dt>
                <dd className="text-right font-heading font-bold text-primary">
                  {CLUB_ASSIGNMENT_MODE_SHORT_LABELS[policy.mode]}
                </dd>
              </div>
              {policy.mode === "self_pick" && isPreDrawnRoster && (
                <div className="flex items-center justify-between gap-2 px-3 py-2">
                  <dt className="text-muted-foreground">Elenco Pré-Sorteado</dt>
                  <dd className="text-right font-heading font-bold text-quaternary">
                    {policy.hidePreDrawnRoster
                      ? "Oculto (às cegas)"
                      : "Visível"}
                  </dd>
                </div>
              )}
              <div className="flex items-center justify-between gap-2 px-3 py-2">
                <dt className="text-muted-foreground">Fila de Espera</dt>
                <dd className="text-right font-heading font-bold text-foreground">
                  {policy.allowWaitlistWhenFull ? "Ativada (FIFO)" : "Desativada"}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 px-3 py-2">
                <dt className="text-muted-foreground">Acesso Sem Clube</dt>
                <dd className="text-right font-heading font-bold text-foreground">
                  {policy.allowSpectatorOrAdminWithoutClub
                    ? "Permitido (Espectador)"
                    : "Exige clube (técnicos)"}
                </dd>
              </div>
            </dl>
          </section>

          {/* Fila de espera */}
          {showWaitlistCard && (
            <section
              aria-label="Fila de espera"
              className="space-y-3 rounded-lg border border-quaternary/40 bg-quaternary/8 p-3.5"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="flex items-center gap-1.5 font-heading text-xs font-black uppercase tracking-wider text-quaternary">
                  <Users className="size-3.5" aria-hidden="true" />
                  <span>Fila de Espera</span>
                </h3>
                <span className="font-mono text-[10px] font-bold text-quaternary tabular-nums">
                  {stats.waitlistCount} na fila
                </span>
              </div>

              {currentUserWaitlistEntry ? (
                <>
                  <div className="rounded-md border border-quaternary/35 bg-background/70 px-3 py-2 text-xs">
                    <p className="font-heading font-black uppercase text-foreground tabular-nums">
                      Sua posição: #{currentUserWaitlistEntry.position}
                    </p>
                    <p className="mt-0.5 font-sans text-[11px] text-muted-foreground">
                      Você será notificado automaticamente assim que um técnico
                      liberar um clube.
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isMutating}
                    onClick={onLeaveWaitlist}
                    className="h-8 w-full cursor-pointer border-border/80 bg-background/70 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground hover:text-foreground disabled:opacity-60"
                  >
                    {isMutating ? "Saindo..." : "Sair da Fila de Espera"}
                  </Button>
                </>
              ) : (
                <>
                  <p className="font-sans text-xs leading-relaxed text-muted-foreground">
                    Todos os clubes desta temporada estão ocupados. Entre na
                    fila FIFO para ter prioridade na próxima vaga aberta.
                  </p>
                  <Button
                    type="button"
                    size="sm"
                    disabled={isMutating}
                    onClick={onJoinWaitlist}
                    className="h-9 w-full cursor-pointer gap-1.5 bg-quaternary font-heading text-xs font-bold uppercase tracking-widest text-background hover:bg-quaternary/90 disabled:opacity-60"
                  >
                    <Clock className="size-3.5" aria-hidden="true" />
                    <span>
                      {isMutating ? "Entrando..." : "Entrar na Fila de Espera"}
                    </span>
                  </Button>
                </>
              )}
            </section>
          )}

          {/* Acesso sem clube (Staff / Espectador — FED-MEM-09, A12-07) */}
          {showWithoutClubCard && (
            <section
              aria-label="Acesso sem clube"
              className="space-y-2.5 rounded-lg border border-border/60 bg-card/45 p-3.5"
            >
              <div className="flex items-center gap-2">
                <Eye
                  className="size-4 shrink-0 text-secondary"
                  aria-hidden="true"
                />
                <h3 className="font-heading text-xs font-black uppercase tracking-wider text-foreground">
                  {isStaff ? "Gestão / Staff Sem Clube" : "Modo Espectador (Leitura)"}
                </h3>
              </div>
              <p className="font-sans text-xs leading-relaxed text-muted-foreground">
                {isStaff
                  ? "Membros da organização/comissão podem atuar normalmente sem ocupar vaga de clube — e assumir uma equipe quando desejarem."
                  : "Acompanhe tabelas, regulamento e painel da federação sem ocupar vaga de clube. Você poderá assumir um clube vago depois."}
              </p>

              {enteredWithoutClub ? (
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5 rounded-sm border border-secondary/35 bg-secondary/10 px-2.5 py-1.5 font-heading text-[10px] font-bold uppercase tracking-widest text-secondary">
                    <CheckCircle2 className="size-3.5" aria-hidden="true" />
                    <span>
                      {isStaff
                        ? "Modo gestão / staff ativo"
                        : "Modo espectador (leitura) ativo"}
                    </span>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() =>
                      selectFederation(federationId, {
                        navigateTo: "dashboard",
                      })
                    }
                    className="h-8 w-full cursor-pointer bg-secondary font-heading text-[10px] font-bold uppercase tracking-widest text-secondary-foreground hover:bg-secondary/90"
                  >
                    Abrir Painel da Federação
                  </Button>
                </div>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isMutating}
                  onClick={onEnterWithoutClub}
                  className="h-9 w-full cursor-pointer gap-1.5 border-border/80 bg-background/70 font-heading text-[11px] font-bold uppercase tracking-widest text-foreground hover:border-secondary/50 hover:text-secondary focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
                >
                  <UserCheck className="size-3.5" aria-hidden="true" />
                  <span>
                    {isMutating ? "Atualizando..." : "Continuar Sem Clube"}
                  </span>
                </Button>
              )}
            </section>
          )}

          {/* Log de Auditoria Recente */}
          <section className="space-y-2.5" aria-label="Log de auditoria recente">
            <h3 className="flex items-center gap-1.5 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              <History className="size-3.5 text-primary" aria-hidden="true" />
              <span>Auditoria de Vínculos</span>
            </h3>

            {auditLog.length === 0 ? (
              <p className="rounded-md border border-dashed border-border/60 bg-background/40 px-3 py-4 text-center font-sans text-[11px] text-muted-foreground">
                Nenhum evento de vínculo registrado ainda nesta temporada.
              </p>
            ) : (
              <ul className="space-y-2">
                {auditLog.slice(0, 5).map((entry) => (
                  <li
                    key={entry.id}
                    className="rounded-md border border-border/50 bg-background/60 px-3 py-2 text-[11px]"
                  >
                    <div className="flex items-center justify-between gap-2 text-[10px] text-muted-foreground">
                      <span className="truncate font-heading font-bold uppercase tracking-wider text-foreground/80">
                        {entry.actorName}
                      </span>
                      <span className="shrink-0 font-mono tabular-nums">
                        {formatAuditTime(entry.timestampIso, timezone)}
                      </span>
                    </div>
                    <p className="mt-0.5 font-sans leading-relaxed text-muted-foreground">
                      {entry.summary}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </CardContent>
      </Card>
    </aside>
  );
}
