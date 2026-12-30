import Link from "next/link";
import {
  ArrowRight,
  CalendarDays,
  Crown,
  Dices,
  Ticket,
  UserCheck,
} from "lucide-react";
import { Button } from "@repo/ui/components/ui/button";
import {
  canManageFederationInvites,
  type UserFederationClubSummary,
  type UserFederationMembership,
} from "../federations/_shared/user-memberships";

interface FederationMatchdayCardProps {
  federationId: string;
  membership: UserFederationMembership;
  club: UserFederationClubSummary | null;
  isLiveDraftPending: boolean;
}

// Regra: A02-06, FED-INV-03 (T05-04) — sem partidas fictícias; estado vazio honesto até a Fase 5
export function FederationMatchdayCard({
  federationId,
  membership,
  club,
  isLiveDraftPending,
}: FederationMatchdayCardProps) {
  const onboardingHref = `/app/federations/${federationId}/onboarding`;
  const invitesHref = `/app/federations/${federationId}/invites`;
  const matchesHref = `/app/federations/${federationId}/matches`;
  const draftHref = `/app/federations/${federationId}/draft`;
  const canManageInvites = canManageFederationInvites(membership.role);

  if (!club) {
    return (
      <section className="rounded-2xl border border-border/80 bg-bento-card p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3.5">
            <div className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-secondary/40 bg-secondary/12 text-secondary">
              {membership.status === "staff" ? (
                <Crown className="size-5 text-quaternary" aria-hidden="true" />
              ) : (
                <CalendarDays className="size-5" aria-hidden="true" />
              )}
            </div>
            <div className="space-y-1">
              <p className="font-heading text-[10px] font-bold uppercase tracking-widest text-secondary">
                {membership.status === "staff"
                  ? "Operação da Comissão"
                  : "Central de Jogos"}
              </p>
              <h2 className="font-heading text-lg font-black uppercase tracking-tight text-foreground">
                {membership.status === "staff"
                  ? "Acompanhe a Temporada e Gerencie a Liga"
                  : "Assuma um Clube para Desbloquear Sua Agenda"}
              </h2>
              <p className="max-w-xl font-sans text-xs leading-relaxed text-muted-foreground">
                {membership.status === "staff"
                  ? "Você atua sem clube nesta federação. Use a tabela abaixo para monitorar vagas, aprovar vínculos no lobby ou acompanhar a agenda oficial."
                  : "Assim que seu clube for confirmado, seus próximos confrontos oficiais e mandos de campo aparecerão aqui em destaque."}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {membership.role !== "member" && (
              <Button
                asChild
                variant="outline"
                size="sm"
                className="h-9 gap-1.5 border-primary/45 bg-primary/10 font-heading text-[11px] font-bold uppercase tracking-widest text-primary hover:bg-primary/20 hover:text-primary"
              >
                <Link href={matchesHref}>
                  <CalendarDays className="size-3.5" aria-hidden="true" />
                  <span>Central de Jogos</span>
                </Link>
              </Button>
            )}
            {canManageInvites && (
              <Button
                asChild
                variant="outline"
                size="sm"
                className="h-9 gap-1.5 border-quaternary/45 bg-quaternary/10 font-heading text-[11px] font-bold uppercase tracking-widest text-quaternary hover:bg-quaternary/20 hover:text-quaternary"
              >
                <Link href={invitesHref}>
                  <Ticket className="size-3.5" aria-hidden="true" />
                  <span>Convites</span>
                </Link>
              </Button>
            )}
            <Button
              asChild
              variant="outline"
              size="sm"
              className="h-9 gap-1.5 border-border/80 bg-background/75 px-4 font-heading text-[11px] font-bold uppercase tracking-widest text-foreground hover:border-secondary/50 hover:text-secondary"
            >
              <Link href={onboardingHref}>
                <UserCheck className="size-3.5" aria-hidden="true" />
                <span>Lobby de Vínculos</span>
              </Link>
            </Button>
          </div>
        </div>
      </section>
    );
  }

  if (isLiveDraftPending) {
    return (
      <section className="rounded-2xl border border-secondary/40 bg-bento-card p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3.5">
            <div className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-secondary/40 bg-secondary/12 text-secondary">
              <Dices className="size-5" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <p className="font-heading text-[10px] font-bold uppercase tracking-widest text-secondary">
                Pré-Temporada • Draft Pendente
              </p>
              <h2 className="font-heading text-lg font-black uppercase tracking-tight text-foreground">
                Calendário Liberado Após a Sala de Draft
              </h2>
              <p className="font-sans text-xs leading-relaxed text-muted-foreground">
                Os confrontos e o OVR oficial de{" "}
                <strong className="text-foreground">{club.name}</strong> serão
                definidos assim que a distribuição de jogadores da temporada for
                concluída.
              </p>
            </div>
          </div>

          <Button
            asChild
            size="sm"
            className="h-9 shrink-0 gap-1.5 bg-primary px-4 font-heading text-[10px] font-black uppercase tracking-widest text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
          >
            <Link href={draftHref}>
              <Dices className="size-3.5" aria-hidden="true" />
              <span>Abrir Sala de Draft</span>
            </Link>
          </Button>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label="Próximo confronto do seu clube"
      className="rounded-2xl border border-border/80 bg-bento-card p-5 sm:p-6"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3.5">
          <div className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-border/80 bg-card text-secondary">
            <CalendarDays className="size-5" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <p className="font-heading text-[10px] font-bold uppercase tracking-widest text-secondary">
              Próximo Confronto • {club.name}
            </p>
            <h2 className="font-heading text-lg font-black uppercase tracking-tight text-foreground">
              Calendário de Partidas Ainda Não Gerado
            </h2>
            <p className="max-w-xl font-sans text-xs leading-relaxed text-muted-foreground">
              Nenhum confronto oficial foi agendado para{" "}
              <strong className="text-foreground">{club.name}</strong> nesta
              temporada até o momento. Assim que as rodadas forem abertas, sua
              agenda e prazos aparecerão aqui.
            </p>
          </div>
        </div>

        <Button
          asChild
          variant="outline"
          size="sm"
          className="h-9 shrink-0 gap-1.5 border-primary/40 bg-primary/10 px-4 font-heading text-[10px] font-bold uppercase tracking-widest text-primary hover:bg-primary/20 hover:text-primary"
        >
          <Link href={matchesHref}>
            <span>Central de Jogos</span>
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
        </Button>
      </div>
    </section>
  );
}
