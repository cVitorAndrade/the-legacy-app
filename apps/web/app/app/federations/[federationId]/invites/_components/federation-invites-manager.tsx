"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Ban,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Crown,
  ExternalLink,
  History,
  KeyRound,
  Link2,
  Plus,
  RefreshCw,
  Search,
  Shield,
  Ticket,
  Users,
  X,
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
import { cn } from "@repo/ui/lib/utils";
import { MEMBERSHIP_ROLE_LABELS } from "../../../_shared/user-memberships";
import {
  CLUB_ASSIGNMENT_MODE_SHORT_LABELS,
  type OnboardingClub,
} from "../../../_shared/club-assignment";
import {
  INVITE_KIND_LABELS,
  INVITE_ROLE_LABELS,
  INVITE_STATUS_LABELS,
  buildInviteSharePath,
  getInviteExpirationLabel,
  type FederationInvite,
  type FederationInviteKind,
  type FederationInviteStatus,
} from "../../../_shared/federation-invites";
import { CreateInviteModal } from "./create-invite-modal";
import {
  useFederationInvites,
  type InviteFilterKey,
  type InvitesFederationHeader,
} from "./use-federation-invites";

interface FederationInvitesManagerProps {
  federationId: string;
  externalClubs?: readonly OnboardingClub[];
  variant?: "standalone" | "embedded";
  onFederationLoaded?: (federation: InvitesFederationHeader) => void;
  onInvitesMutated?: () => void;
}

const FILTER_OPTIONS: ReadonlyArray<{ key: InviteFilterKey; label: string }> = [
  { key: "all", label: "Todos" },
  { key: "active", label: "Ativos" },
  { key: "club_locked", label: "Clube Direto" },
  { key: "staff", label: "Staff" },
  { key: "inactive", label: "Inativos" },
];

const KIND_BADGE_STYLES: Record<FederationInviteKind, string> = {
  general: "border-primary/35 bg-primary/10 text-primary",
  club_locked: "border-secondary/40 bg-secondary/12 text-secondary",
  staff: "border-quaternary/45 bg-quaternary/12 text-quaternary",
};

const STATUS_BADGE_STYLES: Record<FederationInviteStatus, string> = {
  active: "border-primary/40 bg-primary/12 text-primary",
  revoked: "border-tertiary/40 bg-tertiary/12 text-tertiary",
  expired: "border-border bg-muted/50 text-muted-foreground",
  exhausted: "border-quaternary/40 bg-quaternary/12 text-quaternary",
  club_occupied: "border-tertiary/35 bg-tertiary/10 text-tertiary",
};

function formatAuditTime(
  iso: string,
  timeZone = "America/Sao_Paulo",
): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  let formatter: Intl.DateTimeFormat;
  try {
    formatter = new Intl.DateTimeFormat("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
      timeZone,
    });
  } catch {
    formatter = new Intl.DateTimeFormat("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
      timeZone: "America/Sao_Paulo",
    });
  }
  const parts = formatter.formatToParts(date);
  const day = parts.find((part) => part.type === "day")?.value ?? "00";
  const month = parts.find((part) => part.type === "month")?.value ?? "00";
  const hour = parts.find((part) => part.type === "hour")?.value ?? "00";
  const minute = parts.find((part) => part.type === "minute")?.value ?? "00";
  return `${day}/${month} ${hour}:${minute}`;
}

function getKindIcon(kind: FederationInviteKind) {
  switch (kind) {
    case "club_locked":
      return Shield;
    case "staff":
      return Crown;
    default:
      return Users;
  }
}

export function FederationInvitesManager({
  federationId,
  externalClubs,
  variant = "standalone",
  onFederationLoaded,
  onInvitesMutated,
}: FederationInvitesManagerProps) {
  const {
    isHydrated,
    isLoading,
    isMutating,
    loadError,
    canManageInvites,
    federation,
    clubs,
    vacantClubs,
    clubsWithActiveInviteIds,
    filteredInvites,
    auditLog,
    filter,
    searchQuery,
    isCreateModalOpen,
    pendingRevokeInvite,
    feedback,
    copiedState,
    stats,
    nowIso,
    retryLoad,
    setFilter,
    setSearchQuery,
    setCreateModalOpen,
    setPendingRevokeInviteId,
    dismissFeedback,
    createInvite,
    confirmRevokeInvite,
    rotateInvite,
    copyInviteCode,
    copyInviteLink,
  } = useFederationInvites({
    federationId,
    externalClubs,
    onInvitesMutated,
  });

  useEffect(() => {
    if (federation && onFederationLoaded) {
      onFederationLoaded(federation);
    }
  }, [federation, onFederationLoaded]);

  const [expandedInviteIds, setExpandedInviteIds] = useState<
    Record<string, boolean>
  >({});

  const toggleRedemptions = (inviteId: string) => {
    setExpandedInviteIds((prev) => ({
      ...prev,
      [inviteId]: !prev[inviteId],
    }));
  };

  if (isLoading && !federation) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex flex-col items-center justify-center gap-3 rounded-xl border border-border/70 bg-bento-card px-6 py-14 text-center"
      >
        <div className="h-4 w-48 motion-safe:animate-pulse rounded-sm bg-muted/60" />
        <p className="font-heading text-xs font-bold uppercase tracking-widest text-muted-foreground">
          Carregando gestão de convites...
        </p>
      </div>
    );
  }

  if (loadError && !federation) {
    return (
      <div
        role="alert"
        className="mx-auto flex max-w-lg flex-col items-center justify-center gap-3 rounded-xl border border-tertiary/45 bg-bento-card px-6 py-12 text-center"
      >
        <AlertTriangle className="size-8 text-tertiary" aria-hidden="true" />
        <h2 className="font-heading text-lg font-black uppercase tracking-tight text-foreground">
          Não foi possível carregar os convites
        </h2>
        <p className="font-sans text-xs leading-relaxed text-muted-foreground">
          {loadError}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
          <Button
            type="button"
            variant="outline"
            onClick={() => void retryLoad()}
            className="h-9 cursor-pointer gap-1.5 border-border/80 bg-background/70 font-heading text-xs font-bold uppercase tracking-widest text-foreground hover:bg-card hover:text-foreground"
          >
            <RefreshCw className="size-3.5" aria-hidden="true" />
            <span>Tentar Novamente</span>
          </Button>
          <Button
            asChild
            variant="default"
            className="h-9 bg-primary font-heading text-xs font-bold uppercase tracking-widest text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
          >
            <Link href="/app/federations">Voltar para Federações</Link>
          </Button>
        </div>
      </div>
    );
  }

  if (!isHydrated || !federation) {
    return null;
  }

  const isClubStillVacant = (invite: FederationInvite): boolean => {
    if (invite.kind !== "club_locked" || !invite.targetClubId) return true;
    const club = clubs.find((item) => item.id === invite.targetClubId);
    return Boolean(club && club.managerId === null && club.isOccupied !== true);
  };

  const copiedAnnouncement = copiedState
    ? copiedState.kind === "code"
      ? "Código de convite copiado para a área de transferência."
      : "Link de convite copiado para a área de transferência."
    : "";

  return (
    <div className="flex flex-col gap-5">
      <p aria-live="polite" aria-atomic="true" className="sr-only">
        {copiedAnnouncement}
      </p>

      {/* Cabeçalho de ações (compacto no modo embedded) */}
      <div className="flex flex-col gap-3 rounded-xl border border-border/70 bg-bento-card p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-sm border border-primary/35 bg-primary/10 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest text-primary">
              <Ticket className="size-3" aria-hidden="true" />
              <span>Central de Convites</span>
            </span>
          </div>
          <h2 className="font-heading text-xl font-black uppercase tracking-tight text-foreground">
            {variant === "embedded"
              ? "Convites, Reposição de Clubes & Staff"
              : `Convites de ${federation.federationName}`}
          </h2>
          <p className="font-sans text-xs leading-relaxed text-muted-foreground">
            Emita convites gerais (seguindo{" "}
            <strong className="font-semibold text-foreground">
              {CLUB_ASSIGNMENT_MODE_SHORT_LABELS[federation.policy.mode]}
            </strong>
            ), convites diretos travados em um clube vago ou acessos de
            comissão/arbitragem sem ocupar vaga de clube.
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {variant === "embedded" && (
            <Button
              asChild
              variant="outline"
              size="sm"
              className="h-9 border-border/80 bg-background/70 font-heading text-[11px] font-bold uppercase tracking-widest text-foreground hover:bg-card hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Link href={`/app/federations/${federation.federationId}/invites`}>
                <ExternalLink className="size-3.5" aria-hidden="true" />
                <span>Tela Cheia</span>
              </Link>
            </Button>
          )}
          {canManageInvites && (
            <Button
              type="button"
              variant="default"
              disabled={isMutating}
              onClick={() => setCreateModalOpen(true)}
              className="h-10 cursor-pointer gap-2 bg-primary px-4 font-heading text-xs font-bold uppercase tracking-widest text-primary-foreground shadow-[0_0_16px_color-mix(in_srgb,var(--primary)_30%,transparent)] hover:bg-primary/90 hover:text-primary-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bento-card disabled:opacity-60"
            >
              <Plus className="size-4" aria-hidden="true" />
              <span>Novo Convite</span>
            </Button>
          )}
        </div>
      </div>

      {/* KPIs */}
      <dl className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <div className="rounded-xl border border-border/70 bg-bento-card p-3.5">
          <dt className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
            Convites Ativos
          </dt>
          <dd className="mt-1 font-heading text-2xl font-black tabular-nums text-primary">
            {stats.activeCount}
          </dd>
        </div>

        <div className="rounded-xl border border-border/70 bg-bento-card p-3.5">
          <dt className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
            Clubes c/ Convite Direto
          </dt>
          <dd className="mt-1 font-heading text-2xl font-black tabular-nums text-secondary">
            {stats.clubLockedActiveCount}
          </dd>
        </div>

        <div className="rounded-xl border border-border/70 bg-bento-card p-3.5">
          <dt className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
            Resgates Totais
          </dt>
          <dd className="mt-1 font-heading text-2xl font-black tabular-nums text-foreground">
            {stats.totalRedemptions}
          </dd>
        </div>

        <div className="rounded-xl border border-border/70 bg-bento-card p-3.5">
          <dt className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
            Inativos / Revogados
          </dt>
          <dd className="mt-1 font-heading text-2xl font-black tabular-nums text-muted-foreground">
            {stats.inactiveCount}
          </dd>
        </div>
      </dl>

      {/* Banner de feedback */}
      {feedback && (
        <div
          role={feedback.tone === "error" ? "alert" : "status"}
          aria-live={feedback.tone === "error" ? undefined : "polite"}
          aria-atomic="true"
          className={cn(
            "flex items-center justify-between gap-3 rounded-lg border px-4 py-3 text-xs",
            feedback.tone === "success" &&
              "border-primary/40 bg-primary/10 text-primary",
            feedback.tone === "error" &&
              "border-tertiary/45 bg-tertiary/10 text-tertiary",
            feedback.tone === "info" &&
              "border-secondary/40 bg-secondary/10 text-secondary",
          )}
        >
          <div className="flex items-center gap-2 font-sans font-medium">
            {feedback.tone === "error" ? (
              <AlertTriangle className="size-4 shrink-0" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
            )}
            <span>{feedback.text}</span>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={dismissFeedback}
            aria-label="Fechar aviso"
            className="size-7 shrink-0 cursor-pointer text-current hover:bg-background/40 hover:text-current"
          >
            <X className="size-3.5" aria-hidden="true" />
          </Button>
        </div>
      )}

      {/* Conteúdo principal + Log de Auditoria */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_310px] xl:group-data-[state=expanded]/sidebar-wrapper:grid-cols-1 2xl:group-data-[state=expanded]/sidebar-wrapper:grid-cols-[minmax(0,1fr)_310px]">
        <div className="min-w-0 space-y-4">
          {/* Filtros e busca */}
          <div className="flex flex-col gap-3 rounded-xl border border-border/70 bg-bento-card p-3.5 lg:flex-row lg:items-center lg:justify-between">
            <div
              role="group"
              aria-label="Filtrar convites"
              className="flex flex-wrap items-center gap-1.5"
            >
              {FILTER_OPTIONS.map((option) => {
                const isActive = filter === option.key;
                return (
                  <button
                    key={option.key}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => setFilter(option.key)}
                    className={cn(
                      "cursor-pointer rounded-md border px-2.5 py-1.5 font-heading text-[11px] font-bold uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      isActive
                        ? "border-primary/60 bg-primary/15 text-primary"
                        : "border-border/70 bg-background/60 text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>

            <div className="relative w-full lg:w-64">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                type="search"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Buscar código, rótulo ou clube..."
                aria-label="Buscar convites por código, rótulo ou clube"
                className="h-9 border-border/80 bg-background/80 pl-8 text-base text-foreground placeholder:text-muted-foreground/70 md:text-sm"
              />
            </div>
          </div>

          {/* Lista de convites */}
          {filteredInvites.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-bento-card px-6 py-12 text-center">
              <KeyRound
                className="mb-3 size-8 text-muted-foreground/60"
                aria-hidden="true"
              />
              <h3 className="font-heading text-base font-bold uppercase tracking-wide text-foreground">
                Nenhum convite encontrado
              </h3>
              <p className="mt-1 max-w-md font-sans text-xs text-muted-foreground">
                Ajuste os filtros ou emita um novo convite para compartilhar com
                técnicos e membros da comissão.
              </p>
              {canManageInvites && (
                <Button
                  type="button"
                  variant="default"
                  size="sm"
                  onClick={() => setCreateModalOpen(true)}
                  className="mt-4 h-9 cursor-pointer gap-1.5 bg-primary font-heading text-[11px] font-bold uppercase tracking-widest text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
                >
                  <Plus className="size-3.5" aria-hidden="true" />
                  <span>Criar Convite</span>
                </Button>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {filteredInvites.map(({ invite, effectiveStatus }) => {
                const KindIcon = getKindIcon(invite.kind);
                const sharePath = buildInviteSharePath(invite.code);
                const isCodeCopied =
                  copiedState?.inviteId === invite.id &&
                  copiedState.kind === "code";
                const isLinkCopied =
                  copiedState?.inviteId === invite.id &&
                  copiedState.kind === "link";
                const isExpanded = Boolean(expandedInviteIds[invite.id]);
                // Regra: FED-INV-04 (A12-10) — convite revogado não pode ser rotacionado
                const isRevoked = invite.revokedAtIso !== null;
                const canRotate = !isRevoked && isClubStillVacant(invite);

                return (
                  <article
                    key={invite.id}
                    className={cn(
                      "rounded-xl border bg-bento-card p-4 transition-colors",
                      effectiveStatus === "active"
                        ? "border-border/80"
                        : "border-border/50 opacity-85",
                    )}
                  >
                    {/* Linha superior: badges + ações administrativas */}
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={cn(
                              "inline-flex items-center gap-1 rounded-sm border px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest",
                              KIND_BADGE_STYLES[invite.kind],
                            )}
                          >
                            <KindIcon
                              className="size-3"
                              aria-hidden="true"
                            />
                            <span>{INVITE_KIND_LABELS[invite.kind]}</span>
                          </span>
                          <span
                            className={cn(
                              "inline-flex items-center rounded-sm border px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest",
                              STATUS_BADGE_STYLES[effectiveStatus],
                            )}
                          >
                            {INVITE_STATUS_LABELS[effectiveStatus]}
                          </span>
                        </div>
                        <h3 className="truncate font-heading text-base font-extrabold uppercase tracking-tight text-foreground">
                          {invite.label}
                        </h3>
                      </div>

                      {canManageInvites && !isRevoked && (
                        <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={!canRotate || isMutating}
                            onClick={() => void rotateInvite(invite.id)}
                            title={
                              canRotate
                                ? "Revoga este código e gera um novo com as mesmas configurações"
                                : "Clube já ocupado: não é possível rotacionar"
                            }
                            className="h-8 cursor-pointer gap-1.5 border-border/80 bg-background/70 px-2.5 font-heading text-[10px] font-bold uppercase tracking-wider text-foreground hover:bg-card hover:text-foreground disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            <RefreshCw className="size-3" aria-hidden="true" />
                            <span>Rotacionar</span>
                          </Button>

                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={isMutating}
                            onClick={() =>
                              setPendingRevokeInviteId(invite.id)
                            }
                            className="h-8 cursor-pointer gap-1.5 border-tertiary/40 bg-tertiary/10 px-2.5 font-heading text-[10px] font-bold uppercase tracking-wider text-tertiary hover:bg-tertiary/20 hover:text-tertiary disabled:opacity-60"
                          >
                            <Ban className="size-3" aria-hidden="true" />
                            <span>Revogar</span>
                          </Button>
                        </div>
                      )}
                    </div>

                    {/* Bloco do Código + Link + Ações de Compartilhamento */}
                    <div className="mt-3 flex flex-col gap-2.5 rounded-lg border border-border/70 bg-background/65 p-3 2xl:flex-row 2xl:items-center 2xl:justify-between">
                      <div className="min-w-0 space-y-0.5">
                        <p className="font-mono text-sm font-bold tracking-wider text-primary">
                          {invite.code}
                        </p>
                        <p className="truncate font-mono text-[11px] text-muted-foreground">
                          {sharePath}
                        </p>
                      </div>

                      <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => copyInviteCode(invite)}
                          className="h-8 cursor-pointer gap-1.5 border-border/80 bg-card/70 px-2.5 font-heading text-[10px] font-bold uppercase tracking-wider text-foreground hover:bg-card hover:text-foreground"
                        >
                          {isCodeCopied ? (
                            <Check
                              className="size-3 text-primary"
                              aria-hidden="true"
                            />
                          ) : (
                            <Copy className="size-3" aria-hidden="true" />
                          )}
                          <span>
                            {isCodeCopied ? "Copiado" : "Copiar Código"}
                          </span>
                        </Button>

                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => copyInviteLink(invite)}
                          className="h-8 cursor-pointer gap-1.5 border-border/80 bg-card/70 px-2.5 font-heading text-[10px] font-bold uppercase tracking-wider text-foreground hover:bg-card hover:text-foreground"
                        >
                          {isLinkCopied ? (
                            <Check
                              className="size-3 text-primary"
                              aria-hidden="true"
                            />
                          ) : (
                            <Link2 className="size-3" aria-hidden="true" />
                          )}
                          <span>
                            {isLinkCopied ? "Link Copiado" : "Copiar Link"}
                          </span>
                        </Button>

                        <Button
                          asChild
                          variant="outline"
                          size="sm"
                          className="h-8 gap-1.5 border-secondary/40 bg-secondary/10 px-2.5 font-heading text-[10px] font-bold uppercase tracking-wider text-secondary hover:bg-secondary/20 hover:text-secondary"
                        >
                          <Link href={sharePath}>
                            <ExternalLink
                              className="size-3"
                              aria-hidden="true"
                            />
                            <span>Abrir Link de Resgate</span>
                          </Link>
                        </Button>
                      </div>
                    </div>

                    {/* Metadados estruturados */}
                    <dl className="mt-3 grid grid-cols-2 gap-3 text-xs lg:grid-cols-4">
                      <div>
                        <dt className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                          Destino
                        </dt>
                        <dd className="mt-0.5 font-sans font-medium text-foreground">
                          {invite.kind === "club_locked"
                            ? `${invite.targetClubName ?? "Clube"} (${invite.targetDivisionName ?? "—"})`
                            : invite.kind === "staff"
                              ? `${INVITE_ROLE_LABELS[invite.targetRole]} (Sem Clube)`
                              : CLUB_ASSIGNMENT_MODE_SHORT_LABELS[
                                  federation.policy.mode
                                ]}
                        </dd>
                      </div>

                      <div>
                        <dt className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                          Utilizações
                        </dt>
                        <dd className="mt-0.5 font-mono font-semibold tabular-nums text-foreground">
                          {invite.usedCount} /{" "}
                          {invite.maxUses === null ? "∞" : invite.maxUses}
                        </dd>
                      </div>

                      <div>
                        <dt className="flex items-center gap-1 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                          <Clock className="size-3" aria-hidden="true" />
                          <span>Validade</span>
                        </dt>
                        <dd className="mt-0.5 font-sans text-foreground">
                          {invite.revokedAtIso
                            ? `Revogado por ${invite.revokedBy ?? "Admin"}`
                            : getInviteExpirationLabel(
                                invite.expiresAtIso,
                                nowIso,
                              )}
                        </dd>
                      </div>

                      <div>
                        <dt className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                          Emitido por
                        </dt>
                        <dd className="mt-0.5 truncate font-sans text-foreground">
                          {invite.createdBy}
                        </dd>
                      </div>
                    </dl>

                    {/* Histórico de resgates (expansível) */}
                    {invite.redemptions.length > 0 && (
                      <div className="mt-3 border-t border-border/60 pt-2.5">
                        <button
                          type="button"
                          aria-expanded={isExpanded}
                          aria-controls={`invite-redemptions-${invite.id}`}
                          onClick={() => toggleRedemptions(invite.id)}
                          className="flex w-full cursor-pointer items-center justify-between rounded-md px-1 py-1 text-left font-heading text-[11px] font-bold uppercase tracking-wider text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <span>
                            Histórico de resgates ({invite.redemptions.length})
                          </span>
                          {isExpanded ? (
                            <ChevronUp
                              className="size-3.5"
                              aria-hidden="true"
                            />
                          ) : (
                            <ChevronDown
                              className="size-3.5"
                              aria-hidden="true"
                            />
                          )}
                        </button>

                        {isExpanded && (
                          <ul
                            id={`invite-redemptions-${invite.id}`}
                            className="mt-2 space-y-1.5"
                          >
                            {invite.redemptions.map((entry) => (
                              <li
                                key={entry.id}
                                className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border/60 bg-background/50 px-3 py-2 text-xs"
                              >
                                <span className="font-sans text-foreground">
                                  <strong>{entry.memberName}</strong>{" "}
                                  <span className="text-muted-foreground">
                                    @{entry.memberUsername}
                                  </span>
                                </span>
                                <span className="font-mono text-[11px] text-muted-foreground">
                                  {MEMBERSHIP_ROLE_LABELS[entry.assignedRole]} •{" "}
                                  {formatAuditTime(
                                    entry.redeemedAtIso,
                                    federation.timezone,
                                  )}
                                </span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>

        {/* Coluna lateral: Auditoria de Convites */}
        <aside className="min-w-0 space-y-3">
          <section className="rounded-xl border border-border/70 bg-bento-card p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <History
                  className="size-4 text-secondary"
                  aria-hidden="true"
                />
                <h3 className="font-heading text-xs font-bold uppercase tracking-widest text-foreground">
                  Auditoria de Convites
                </h3>
              </div>
              <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                {auditLog.length}
              </span>
            </div>

            {auditLog.length === 0 ? (
              <p className="mt-3 font-sans text-xs text-muted-foreground">
                Nenhum evento de convite registrado ainda.
              </p>
            ) : (
              <ol className="mt-3 space-y-2.5">
                {auditLog.slice(0, 12).map((entry) => (
                  <li
                    key={entry.id}
                    className="rounded-lg border border-border/60 bg-background/55 p-2.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] font-bold text-primary">
                        {entry.inviteCode}
                      </span>
                      <span className="font-mono text-[10px] tabular-nums text-muted-foreground">
                        {formatAuditTime(
                          entry.timestampIso,
                          federation.timezone,
                        )}
                      </span>
                    </div>
                    <p className="mt-1 font-sans text-[11px] leading-relaxed text-muted-foreground">
                      {entry.summary}
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </aside>
      </div>

      {/* Modal de criação de convite */}
      <CreateInviteModal
        open={isCreateModalOpen}
        onOpenChange={setCreateModalOpen}
        federationName={federation.federationName}
        vacantClubs={vacantClubs}
        clubsWithActiveInviteIds={clubsWithActiveInviteIds}
        isSubmitting={isMutating}
        onCreateInvite={createInvite}
      />

      {/* Modal de confirmação de revogação */}
      <Dialog
        open={Boolean(pendingRevokeInvite)}
        onOpenChange={(open) => {
          if (!open) setPendingRevokeInviteId(null);
        }}
      >
        <DialogContent className="flex max-h-[90vh] w-[calc(100vw-2rem)] max-w-md flex-col gap-0 overflow-hidden border border-border bg-bento-card p-0 shadow-2xl motion-reduce:data-[state=open]:animate-none motion-reduce:data-[state=closed]:animate-none sm:rounded-lg">
          <div
            aria-hidden="true"
            className="h-1 w-full shrink-0 bg-linear-to-r from-tertiary via-quaternary to-transparent"
          />
          <div className="flex-1 space-y-4 overflow-y-auto p-6">
            <DialogHeader className="space-y-2 text-left">
              <div className="flex w-fit items-center gap-1.5 rounded-sm border border-tertiary/40 bg-tertiary/10 px-2 py-0.5">
                <Ban className="size-3.5 text-tertiary" aria-hidden="true" />
                <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-tertiary">
                  Ação Irreversível
                </span>
              </div>
              <DialogTitle className="font-heading text-xl font-black uppercase tracking-tight text-foreground">
                Revogar convite {pendingRevokeInvite?.code}?
              </DialogTitle>
              <DialogDescription className="font-sans text-xs leading-relaxed text-muted-foreground">
                Quem tentar entrar com este código ou link receberá erro de
                convite revogado. Membros que já entraram não são afetados.
              </DialogDescription>
            </DialogHeader>

            <DialogFooter className="flex-col-reverse gap-2 sm:flex-row sm:justify-end sm:space-x-0">
              <DialogClose asChild>
                <Button
                  type="button"
                  variant="outline"
                  className="h-9 cursor-pointer border-border/80 bg-background/70 font-heading text-xs font-bold uppercase tracking-widest text-foreground hover:bg-card hover:text-foreground"
                >
                  Cancelar
                </Button>
              </DialogClose>

              <Button
                type="button"
                variant="default"
                disabled={isMutating}
                onClick={() => {
                  if (pendingRevokeInvite) {
                    void confirmRevokeInvite(pendingRevokeInvite.id);
                  }
                }}
                className="h-9 cursor-pointer gap-1.5 bg-tertiary px-4 font-heading text-xs font-bold uppercase tracking-widest text-tertiary-foreground hover:bg-tertiary/90 hover:text-tertiary-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bento-card disabled:opacity-60"
              >
                <Ban className="size-3.5" aria-hidden="true" />
                <span>
                  {isMutating ? "Revogando..." : "Confirmar Revogação"}
                </span>
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
