"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ClipboardList,
  Clock,
  Crown,
  Dices,
  Gamepad2,
  ListOrdered,
  RefreshCw,
  Send,
  Shield,
  Ticket,
  UserCheck,
  UserPlus,
  X,
  XCircle,
} from "lucide-react";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@repo/ui/components/ui/avatar";
import { Button } from "@repo/ui/components/ui/button";
import { Label } from "@repo/ui/components/ui/label";
import { cn } from "@repo/ui/lib/utils";
import { useActiveFederation } from "../../../../../../components/active-federation-provider";
import {
  CLUB_ASSIGNMENT_MODE_SHORT_LABELS,
  MAX_JOIN_REQUEST_MESSAGE_LENGTH,
  shouldMaskClubRoster,
} from "../../../_shared/club-assignment";
import { MEMBERSHIP_ROLE_LABELS } from "../../../_shared/user-memberships";
import {
  getFederationInitials,
  getSafeImageUrl,
} from "../../../_components/federation-types";
import { FederationInvitesManager } from "../../invites/_components/federation-invites-manager";
import { AdminAssignmentBoard } from "./admin-assignment-board";
import { ClubBoundSuccessView } from "./club-bound-success-view";
import { ClubClaimConfirmDialog } from "./club-claim-confirm-dialog";
import { ClubDrawLobby } from "./club-draw-lobby";
import { OnboardingStatusSidebar } from "./onboarding-status-sidebar";
import { PreferenceSelectionPanel } from "./preference-selection-panel";
import { SelfPickClubGrid } from "./self-pick-club-grid";
import { useClubOnboarding } from "./use-club-onboarding";

interface ClubOnboardingShellProps {
  federationId: string;
}

export function ClubOnboardingShell({
  federationId,
}: ClubOnboardingShellProps) {
  const { selectFederation } = useActiveFederation();
  const [adminWorkspaceTab, setAdminWorkspaceTab] = useState<
    "clubs" | "requests" | "invites"
  >("clubs");
  const [joinMessage, setJoinMessage] = useState("");

  const {
    isLoading,
    isRefreshingLobby,
    isMutating,
    loadError,
    accessState,
    visibility,
    timezone,
    hasActiveDraftSession,
    pendingJoinRequest,
    scenario,
    currentUserRole,
    currentMemberId,
    canManageAdmin,
    canAccessInvites,
    perspective,
    policy,
    clubs,
    unassignedMembers,
    currentMemberClub,
    bindingOrigin,
    enteredWithoutClub,
    grantedStaffRole,
    preferenceRequests,
    currentUserPendingRequest,
    clubChangeRequests,
    currentUserPendingChangeRequest,
    joinRequests,
    waitlist,
    currentUserWaitlistEntry,
    drawRounds,
    drawMode,
    drawRoundNumber,
    drawParticipants,
    potValidation,
    isDrawLocked,
    latestLockedDrawSeed,
    auditLog,
    pendingClaimClub,
    feedbackMessage,
    stats,
    retryLoad,
    refreshLobby,
    setPerspective,
    openClaimDialog,
    confirmClaimClub,
    joinFederation,
    submitJoinRequest,
    cancelJoinRequest,
    reviewJoinRequest,
    submitPreferenceRequest,
    cancelCurrentUserRequest,
    assignClubAsAdmin,
    rejectRequestAsAdmin,
    toggleCurrentUserDrawCheckin,
    openNewDrawRound,
    updateDrawMode,
    setDrawParticipantCheckin,
    setDrawParticipantPot,
    lockClubDraw,
    joinWaitlist,
    leaveWaitlist,
    enterWithoutClub,
    submitClubChangeRequest,
    cancelClubChangeRequest,
    reviewClubChangeRequest,
    unassignMemberClub,
    dismissFeedback,
  } = useClubOnboarding(federationId);

  // Regra: A12-13 — deriva isMemberOfFederation diretamente do accessState da tela (sem depender do store global)
  const isMemberOfFederation = accessState === "member";

  if (isLoading && !scenario) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex flex-col items-center justify-center gap-3 rounded-xl border border-border/70 bg-bento-card px-6 py-16 text-center"
      >
        <div className="h-4 w-52 motion-safe:animate-pulse rounded-sm bg-muted/60" />
        <p className="font-heading text-xs font-bold uppercase tracking-widest text-muted-foreground">
          Carregando lobby de vínculo...
        </p>
      </div>
    );
  }

  if (loadError && !scenario) {
    const isNotFound = loadError.code === "FEDERATION_NOT_FOUND";
    return (
      <div
        role="alert"
        className="mx-auto mt-8 flex max-w-lg flex-col items-center justify-center rounded-xl border border-dashed border-border bg-bento-card px-6 py-14 text-center"
      >
        <Shield
          className="mb-3 size-10 text-muted-foreground/70"
          aria-hidden="true"
        />
        <h1 className="font-heading text-2xl font-black uppercase tracking-tight text-foreground">
          {isNotFound
            ? "Federação Não Encontrada"
            : "Erro ao Carregar Lobby"}
        </h1>
        <p className="mt-2 font-sans text-xs leading-relaxed text-muted-foreground">
          {loadError.message}
        </p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          {!isNotFound && (
            <Button
              type="button"
              variant="outline"
              onClick={() => void retryLoad()}
              className="h-10 cursor-pointer gap-1.5 border-border/80 bg-background/70 font-heading text-xs font-bold uppercase tracking-widest text-foreground hover:bg-card hover:text-foreground"
            >
              <RefreshCw className="size-3.5" aria-hidden="true" />
              <span>Tentar Novamente</span>
            </Button>
          )}
          <Button
            asChild
            className="h-10 bg-primary font-heading text-xs font-bold uppercase tracking-widest text-primary-foreground"
          >
            <Link href="/app/federations">
              <ArrowLeft className="size-4" aria-hidden="true" />
              <span>Voltar para Federações</span>
            </Link>
          </Button>
        </div>
      </div>
    );
  }

  if (!scenario) {
    return null;
  }

  const safeLogoUrl = getSafeImageUrl(scenario.logo);
  const vacantClubs = clubs.filter(
    (club) => club.managerId === null && club.isOccupied !== true,
  );

  // =========================================================================
  // Etapa 01: Usuário ainda não é membro (Federação Pública ou Sob Aprovação)
  // =========================================================================
  if (accessState === "not_joined" || accessState === "join_request_pending") {
    const isRequestPending = accessState === "join_request_pending";
    const handleJoinRequestFormSubmit = async (
      event: FormEvent<HTMLFormElement>,
    ) => {
      event.preventDefault();
      const result = await submitJoinRequest(joinMessage);
      if (result.ok) {
        setJoinMessage("");
      }
    };

    return (
      <div className="mx-auto flex max-w-2xl flex-col gap-5 pb-12 pt-5">
        <Link
          href="/app/federations"
          className="inline-flex w-fit items-center gap-1.5 font-heading text-xs font-bold uppercase tracking-widest text-muted-foreground transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          <span>Explorar Federações</span>
        </Link>

        {feedbackMessage && (
          <div
            role={feedbackMessage.tone === "error" ? "alert" : "status"}
            className={cn(
              "flex items-center justify-between gap-3 rounded-lg border px-4 py-3 text-xs",
              feedbackMessage.tone === "error"
                ? "border-destructive/45 bg-destructive/10 text-destructive"
                : feedbackMessage.tone === "success"
                  ? "border-primary/45 bg-primary/10 text-primary"
                  : "border-secondary/40 bg-secondary/10 text-secondary",
            )}
          >
            <span>{feedbackMessage.text}</span>
            <button
              type="button"
              onClick={dismissFeedback}
              aria-label="Fechar aviso"
              className="cursor-pointer rounded-sm p-1 opacity-75 hover:opacity-100"
            >
              <X className="size-3.5" aria-hidden="true" />
            </button>
          </div>
        )}

        <section className="overflow-hidden rounded-xl border border-border/80 bg-bento-card shadow-2xl">
          <div
            aria-hidden="true"
            className="h-1.5 w-full bg-linear-to-r from-primary via-secondary to-transparent"
          />
          <div className="space-y-6 p-6 sm:p-8">
            <div className="flex items-center gap-4">
              <Avatar className="size-16 shrink-0 rounded-xl border border-primary/35 bg-card">
                {safeLogoUrl && (
                  <AvatarImage
                    src={safeLogoUrl}
                    alt={`Escudo de ${scenario.federationName}`}
                    className="object-cover"
                  />
                )}
                <AvatarFallback className="rounded-xl bg-primary/10 font-heading text-base font-black uppercase text-primary">
                  {getFederationInitials(scenario.federationName)}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0 space-y-1">
                <span className="inline-flex items-center gap-1 rounded-sm border border-primary/35 bg-primary/10 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest text-primary">
                  Etapa 01 • Filiação à Federação
                </span>
                <h1 className="font-heading text-2xl font-black uppercase tracking-tight text-foreground">
                  {scenario.federationName}
                </h1>
                <p className="font-sans text-xs text-muted-foreground">
                  {scenario.seasonLabel} • {scenario.patchLabel} •{" "}
                  {stats.vacantClubs} clube(s) vago(s) de {stats.totalClubs}
                </p>
              </div>
            </div>

            {isRequestPending ? (
              <div className="space-y-4 rounded-lg border border-quaternary/45 bg-quaternary/10 p-5">
                <div className="flex items-start gap-3">
                  <Clock
                    className="mt-0.5 size-5 shrink-0 text-quaternary"
                    aria-hidden="true"
                  />
                  <div className="space-y-1">
                    <h2 className="font-heading text-sm font-black uppercase tracking-wider text-quaternary">
                      Pedido de Entrada Aguardando Aprovação
                    </h2>
                    <p className="font-sans text-xs leading-relaxed text-muted-foreground">
                      Sua solicitação foi registrada e enviada aos organizadores
                      de <strong>{scenario.federationName}</strong>. Assim que
                      aprovada, você avançará para a etapa de vínculo de clube.
                    </p>
                    {pendingJoinRequest?.message && (
                      <p className="font-sans text-xs italic text-foreground/85">
                        “{pendingJoinRequest.message}”
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex justify-end">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isMutating}
                    onClick={() => void cancelJoinRequest()}
                    className="h-9 cursor-pointer gap-1.5 border-quaternary/45 bg-background/70 font-heading text-xs font-bold uppercase tracking-widest text-quaternary hover:bg-quaternary/15 hover:text-quaternary disabled:opacity-60"
                  >
                    <XCircle className="size-3.5" aria-hidden="true" />
                    <span>Cancelar Pedido</span>
                  </Button>
                </div>
              </div>
            ) : visibility === "public" ? (
              (() => {
                // Regra: FED-MEM-01 (A12-08) — bloqueia beco sem saída em federação pública lotada sem fila nem espectador
                const isPublicFullBlocked =
                  stats.isFull &&
                  !policy.allowWaitlistWhenFull &&
                  !policy.allowSpectatorOrAdminWithoutClub;
                const isPublicFullWithAlternatives =
                  stats.isFull && !isPublicFullBlocked;

                return (
                  <div
                    className={cn(
                      "space-y-4 rounded-lg border p-5",
                      isPublicFullBlocked
                        ? "border-tertiary/45 bg-tertiary/10"
                        : "border-primary/35 bg-primary/8",
                    )}
                  >
                    {isPublicFullBlocked ? (
                      <div
                        role="status"
                        className="flex items-start gap-2.5 text-xs text-tertiary"
                      >
                        <AlertTriangle
                          className="mt-0.5 size-4 shrink-0"
                          aria-hidden="true"
                        />
                        <div className="space-y-1">
                          <h2 className="font-heading text-sm font-black uppercase tracking-wider">
                            Federação Lotada no Momento
                          </h2>
                          <p className="font-sans leading-relaxed text-foreground/90">
                            Todos os {stats.totalClubs} clubes desta temporada já
                            possuem técnico vinculado, e esta federação não
                            habilitou Fila de Espera nem Modo Espectador.
                            Aguarde a abertura de uma vaga ou solicite um convite
                            direto à comissão.
                          </p>
                        </div>
                      </div>
                    ) : isPublicFullWithAlternatives ? (
                      <p className="font-sans text-xs leading-relaxed text-muted-foreground">
                        Todos os {stats.totalClubs} clubes estão ocupados no
                        momento. Ao confirmar sua filiação, você poderá{" "}
                        {policy.allowWaitlistWhenFull &&
                        policy.allowSpectatorOrAdminWithoutClub
                          ? "entrar na Fila de Espera FIFO ou acompanhar a liga em Modo Espectador."
                          : policy.allowWaitlistWhenFull
                            ? "entrar na Fila de Espera FIFO para ter prioridade na próxima vaga."
                            : "acompanhar a liga em Modo Espectador (leitura)."}
                      </p>
                    ) : (
                      <p className="font-sans text-xs leading-relaxed text-muted-foreground">
                        Esta federação tem entrada aberta. Ao confirmar sua
                        filiação, você acessará imediatamente o lobby no modo{" "}
                        <strong className="text-foreground">
                          {CLUB_ASSIGNMENT_MODE_SHORT_LABELS[policy.mode]}
                        </strong>{" "}
                        para escolher ou disputar seu clube.
                      </p>
                    )}

                    <Button
                      type="button"
                      disabled={isMutating || isPublicFullBlocked}
                      onClick={() => void joinFederation()}
                      className="h-11 w-full cursor-pointer gap-2 bg-primary font-heading text-xs font-bold uppercase tracking-widest text-primary-foreground shadow-[0_0_18px_color-mix(in_srgb,var(--primary)_30%,transparent)] hover:bg-primary/90 hover:text-primary-foreground disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto sm:px-6"
                    >
                      <UserPlus className="size-4" aria-hidden="true" />
                      <span>
                        {isPublicFullBlocked
                          ? "Federação Lotada"
                          : isMutating
                            ? "Confirmando Filiação..."
                            : "Entrar na Federação"}
                      </span>
                    </Button>
                  </div>
                );
              })()
            ) : (
              <form
                onSubmit={(event) => void handleJoinRequestFormSubmit(event)}
                className="space-y-4 rounded-lg border border-secondary/35 bg-secondary/8 p-5"
              >
                <p className="font-sans text-xs leading-relaxed text-muted-foreground">
                  Esta federação exige aprovação da comissão para novos membros.
                  Envie uma mensagem opcional de apresentação (máx.{" "}
                  {MAX_JOIN_REQUEST_MESSAGE_LENGTH} caracteres).
                </p>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label
                      htmlFor="join-request-message"
                      className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground"
                    >
                      Mensagem para a Comissão (Opcional)
                    </Label>
                    <span className="font-mono text-[10px] tabular-nums text-muted-foreground">
                      {joinMessage.length}/{MAX_JOIN_REQUEST_MESSAGE_LENGTH}
                    </span>
                  </div>
                  <textarea
                    id="join-request-message"
                    value={joinMessage}
                    maxLength={MAX_JOIN_REQUEST_MESSAGE_LENGTH}
                    onChange={(event) => setJoinMessage(event.target.value)}
                    placeholder="Ex.: Jogo PES 6 há anos, tenho disponibilidade à noite..."
                    className="min-h-20 w-full rounded-md border border-border/80 bg-background/70 px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                </div>
                <Button
                  type="submit"
                  disabled={isMutating}
                  className="h-10 cursor-pointer gap-2 bg-secondary px-5 font-heading text-xs font-bold uppercase tracking-widest text-secondary-foreground hover:bg-secondary/90 hover:text-secondary-foreground disabled:opacity-60"
                >
                  <Send className="size-3.5" aria-hidden="true" />
                  <span>
                    {isMutating ? "Enviando..." : "Enviar Pedido de Entrada"}
                  </span>
                </Button>
              </form>
            )}
          </div>
        </section>
      </div>
    );
  }

  // =========================================================================
  // Etapa 02: Membro da Federação — Vínculo de Clube & Gestão
  // =========================================================================
  const isAdminViewer = canManageAdmin && perspective === "admin";
  const isRosterMaskedForClaim = shouldMaskClubRoster({
    policy,
    isPreDrawnRoster: scenario.isPreDrawnRoster,
    isAssignedToCurrentUser: false,
    isAdminViewer,
  });

  const totalAdminPendingCount =
    stats.pendingRequestsCount +
    stats.pendingJoinRequestsCount +
    stats.pendingChangeRequestsCount;

  const step2StatusLabel = currentMemberClub
    ? `Vinculado: ${currentMemberClub.name}`
    : grantedStaffRole
      ? `Staff ativo: ${MEMBERSHIP_ROLE_LABELS[grantedStaffRole]} (Sem clube)`
      : currentUserWaitlistEntry
        ? `Fila de Espera (#${currentUserWaitlistEntry.position})`
        : enteredWithoutClub
          ? "Modo Espectador (Leitura)"
          : currentUserPendingRequest
            ? "Aguardando aprovação"
            : CLUB_ASSIGNMENT_MODE_SHORT_LABELS[policy.mode];

  return (
    <div className="flex flex-col gap-5 pb-8 pt-4">
      {/* Navegação de volta + Seletor de Perspectiva apenas para Organizadores reais */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Link
          href="/app/federations"
          className="inline-flex w-fit items-center gap-1.5 font-heading text-xs font-bold uppercase tracking-widest text-muted-foreground transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          <span>Explorar Federações</span>
        </Link>

        {canManageAdmin && (
          <div
            role="region"
            aria-label="Alternar visão entre técnico e organizador"
            className="flex flex-wrap items-center gap-2 rounded-lg border border-border/70 bg-card/70 px-3 py-1.5 text-[11px]"
          >
            <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              Visão:
            </span>

            <div
              role="group"
              aria-label="Alternar perspectiva"
              className="inline-flex rounded-md border border-border/70 bg-background/70 p-0.5"
            >
              <button
                type="button"
                aria-pressed={perspective === "member"}
                onClick={() => setPerspective("member")}
                className={cn(
                  "cursor-pointer rounded-sm px-2.5 py-1 font-heading text-[10px] font-bold uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  perspective === "member"
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                Técnico
              </button>
              <button
                type="button"
                aria-pressed={perspective === "admin"}
                onClick={() => setPerspective("admin")}
                className={cn(
                  "cursor-pointer rounded-sm px-2.5 py-1 font-heading text-[10px] font-bold uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  perspective === "admin"
                    ? "bg-secondary text-secondary-foreground"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                Organizador
                {totalAdminPendingCount > 0 && (
                  <span className="ml-1.5 rounded-sm bg-background/25 px-1 font-mono text-[9px] tabular-nums">
                    {totalAdminPendingCount}
                  </span>
                )}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Hero da Federação + Jornada em 2 Momentos */}
      <header className="overflow-hidden rounded-xl border border-border/80 bg-bento-card shadow-xl">
        <div
          aria-hidden="true"
          className="h-1 w-full bg-linear-to-r from-primary via-secondary to-transparent"
        />
        <div className="space-y-5 p-5 md:p-6">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="flex items-center gap-4">
              <Avatar className="size-16 shrink-0 rounded-xl border border-primary/35 bg-card shadow-lg">
                {safeLogoUrl && (
                  <AvatarImage
                    src={safeLogoUrl}
                    alt={`Escudo de ${scenario.federationName}`}
                    className="object-cover"
                  />
                )}
                <AvatarFallback className="rounded-xl bg-primary/10 font-heading text-sm font-black uppercase text-primary">
                  {getFederationInitials(scenario.federationName)}
                </AvatarFallback>
              </Avatar>

              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-sm border border-primary/35 bg-primary/10 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest text-primary">
                    {policy.mode === "self_pick" ? (
                      <UserPlus className="size-3" aria-hidden="true" />
                    ) : policy.mode === "admin_assign" ? (
                      <ListOrdered className="size-3" aria-hidden="true" />
                    ) : (
                      <Dices className="size-3" aria-hidden="true" />
                    )}
                    <span>{CLUB_ASSIGNMENT_MODE_SHORT_LABELS[policy.mode]}</span>
                  </span>
                  <span className="rounded-sm border border-border/70 bg-card px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                    {scenario.seasonLabel}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-sm border border-border/70 bg-card px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                    <Gamepad2 className="size-3" aria-hidden="true" />
                    <span>{scenario.patchLabel}</span>
                  </span>
                </div>

                <h1 className="font-heading text-2xl font-black uppercase tracking-tight text-foreground md:text-3xl">
                  {scenario.federationName}
                </h1>
              </div>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              {isMemberOfFederation && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    selectFederation(federationId, { navigateTo: "dashboard" })
                  }
                  className="h-9 cursor-pointer gap-1.5 border-border/80 bg-background/70 font-heading text-[11px] font-bold uppercase tracking-widest text-foreground hover:border-primary/50 hover:bg-card hover:text-primary focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Shield className="size-3.5" aria-hidden="true" />
                  <span>Painel da Federação</span>
                </Button>
              )}

              {canAccessInvites && (
                <Button
                  asChild
                  variant="outline"
                  size="sm"
                  className="h-9 gap-1.5 border-secondary/45 bg-secondary/10 font-heading text-[11px] font-bold uppercase tracking-widest text-secondary hover:bg-secondary/20 hover:text-secondary focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Link href={`/app/federations/${federationId}/invites`}>
                    <Ticket className="size-3.5" aria-hidden="true" />
                    <span>Convites</span>
                  </Link>
                </Button>
              )}
            </div>
          </div>

          {/* 2 Momentos Distintos: Filiação vs Vínculo de Clube */}
          <ol
            aria-label="Etapas de entrada na federação"
            className="grid grid-cols-1 gap-2.5 sm:grid-cols-2"
          >
            <li className="flex items-center gap-3 rounded-lg border border-primary/35 bg-primary/8 px-3.5 py-2.5">
              <span className="flex size-7 shrink-0 items-center justify-center rounded-sm bg-primary font-heading text-xs font-black text-primary-foreground">
                01
              </span>
              <div className="min-w-0">
                <p className="font-heading text-[10px] font-bold uppercase tracking-widest text-primary">
                  Filiação à Federação
                </p>
                <p className="truncate font-heading text-xs font-bold text-foreground">
                  Membro ativo ({scenario.currentUser.name})
                </p>
              </div>
              <CheckCircle2
                className="ml-auto size-4 shrink-0 text-primary"
                aria-hidden="true"
              />
            </li>

            <li
              className={cn(
                "flex items-center gap-3 rounded-lg border px-3.5 py-2.5",
                currentMemberClub
                  ? "border-primary/45 bg-primary/10"
                  : "border-secondary/40 bg-secondary/8",
              )}
            >
              <span
                className={cn(
                  "flex size-7 shrink-0 items-center justify-center rounded-sm font-heading text-xs font-black",
                  currentMemberClub
                    ? "bg-primary text-primary-foreground"
                    : "bg-secondary text-secondary-foreground",
                )}
              >
                02
              </span>
              <div className="min-w-0">
                <p
                  className={cn(
                    "font-heading text-[10px] font-bold uppercase tracking-widest",
                    currentMemberClub ? "text-primary" : "text-secondary",
                  )}
                >
                  Vínculo ao Clube
                </p>
                <p className="truncate font-heading text-xs font-bold text-foreground">
                  {step2StatusLabel}
                </p>
              </div>
              {currentMemberClub ? (
                <CheckCircle2
                  className="ml-auto size-4 shrink-0 text-primary"
                  aria-hidden="true"
                />
              ) : (
                <UserCheck
                  className="ml-auto size-4 shrink-0 text-secondary"
                  aria-hidden="true"
                />
              )}
            </li>
          </ol>
        </div>
      </header>

      {/* Feedback de ação (aria-live) */}
      {feedbackMessage && (
        <div
          role={feedbackMessage.tone === "error" ? "alert" : "status"}
          aria-live={feedbackMessage.tone === "error" ? undefined : "polite"}
          aria-atomic="true"
          className={cn(
            "flex items-center justify-between gap-3 rounded-lg border px-4 py-3 text-xs",
            feedbackMessage.tone === "error"
              ? "border-destructive/45 bg-destructive/10 text-destructive"
              : feedbackMessage.tone === "success"
                ? "border-primary/45 bg-primary/10 text-primary"
                : "border-secondary/40 bg-secondary/10 text-secondary",
          )}
        >
          <div className="flex items-center gap-2">
            {feedbackMessage.tone === "error" ? (
              <AlertTriangle className="size-4 shrink-0" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
            )}
            <span className="font-sans font-medium">
              {feedbackMessage.text}
            </span>
          </div>
          <button
            type="button"
            onClick={dismissFeedback}
            aria-label="Fechar aviso"
            className="cursor-pointer rounded-sm p-1 opacity-75 hover:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X className="size-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Banner de Staff ativo (inclui owner, admin e commissioner — A12-07) */}
      {grantedStaffRole && !isAdminViewer && (
        <div
          role="region"
          aria-label="Acesso de staff ativo"
          className="flex flex-col gap-3 rounded-xl border border-quaternary/45 bg-quaternary/10 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-2.5 text-xs">
            <Crown
              className="mt-0.5 size-4 shrink-0 text-quaternary"
              aria-hidden="true"
            />
            <div className="space-y-0.5">
              <p className="font-heading font-bold uppercase tracking-wider text-quaternary">
                Acesso de {MEMBERSHIP_ROLE_LABELS[grantedStaffRole]} Ativo (Sem
                Clube)
              </p>
              <p className="font-sans text-muted-foreground">
                Você atua na organização/comissão da federação sem ocupar vaga de
                clube. Se quiser comandar uma equipe, pode participar normalmente
                da dinâmica abaixo mantendo seu cargo administrativo.
              </p>
            </div>
          </div>
          {canManageAdmin && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setPerspective("admin");
                setAdminWorkspaceTab("invites");
              }}
              className="h-9 shrink-0 cursor-pointer gap-1.5 border-quaternary/50 bg-background/70 font-heading text-[11px] font-bold uppercase tracking-widest text-quaternary hover:bg-quaternary/15 hover:text-quaternary"
            >
              <Ticket className="size-3.5" aria-hidden="true" />
              <span>Abrir Gestão de Convites</span>
            </Button>
          )}
        </div>
      )}

      {/* Abas da visão Organizador: Clubes/Sorteio vs Pedidos & Trocas vs Convites */}
      {isAdminViewer && (
        <div
          role="tablist"
          aria-label="Áreas do organizador"
          className="flex flex-wrap items-center gap-2 rounded-xl border border-border/70 bg-bento-card p-2"
        >
          <button
            id="organizer-tab-clubs"
            type="button"
            role="tab"
            aria-selected={adminWorkspaceTab === "clubs"}
            aria-controls="organizer-panel-clubs"
            onClick={() => setAdminWorkspaceTab("clubs")}
            className={cn(
              "inline-flex cursor-pointer items-center gap-2 rounded-lg px-3.5 py-2 font-heading text-xs font-bold uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              adminWorkspaceTab === "clubs"
                ? "bg-primary/15 text-primary ring-1 ring-primary/40"
                : "text-muted-foreground hover:bg-card hover:text-foreground",
            )}
          >
            <UserCheck className="size-3.5" aria-hidden="true" />
            <span>Clubes &amp; Dinâmica</span>
          </button>

          <button
            id="organizer-tab-requests"
            type="button"
            role="tab"
            aria-selected={adminWorkspaceTab === "requests"}
            aria-controls="organizer-panel-requests"
            onClick={() => setAdminWorkspaceTab("requests")}
            className={cn(
              "inline-flex cursor-pointer items-center gap-2 rounded-lg px-3.5 py-2 font-heading text-xs font-bold uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              adminWorkspaceTab === "requests"
                ? "bg-quaternary/15 text-quaternary ring-1 ring-quaternary/40"
                : "text-muted-foreground hover:bg-card hover:text-foreground",
            )}
          >
            <ClipboardList className="size-3.5" aria-hidden="true" />
            <span>Pedidos &amp; Trocas</span>
            {totalAdminPendingCount > 0 && (
              <span className="rounded-sm bg-quaternary/20 px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-quaternary">
                {totalAdminPendingCount}
              </span>
            )}
          </button>

          <button
            id="organizer-tab-invites"
            type="button"
            role="tab"
            aria-selected={adminWorkspaceTab === "invites"}
            aria-controls="organizer-panel-invites"
            onClick={() => setAdminWorkspaceTab("invites")}
            className={cn(
              "inline-flex cursor-pointer items-center gap-2 rounded-lg px-3.5 py-2 font-heading text-xs font-bold uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              adminWorkspaceTab === "invites"
                ? "bg-secondary/15 text-secondary ring-1 ring-secondary/40"
                : "text-muted-foreground hover:bg-card hover:text-foreground",
            )}
          >
            <Ticket className="size-3.5" aria-hidden="true" />
            <span>Gestão de Convites</span>
          </button>
        </div>
      )}

      {/* Layout Principal + Sidebar */}
      {isAdminViewer && adminWorkspaceTab === "invites" ? (
        <div
          id="organizer-panel-invites"
          role="tabpanel"
          aria-labelledby="organizer-tab-invites"
        >
          <FederationInvitesManager
            federationId={federationId}
            externalClubs={clubs}
            variant="embedded"
            onInvitesMutated={() => void refreshLobby()}
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
          <div
            className="min-w-0"
            id={
              isAdminViewer
                ? adminWorkspaceTab === "requests"
                  ? "organizer-panel-requests"
                  : "organizer-panel-clubs"
                : undefined
            }
            role={isAdminViewer ? "tabpanel" : undefined}
            aria-labelledby={
              isAdminViewer
                ? adminWorkspaceTab === "requests"
                  ? "organizer-tab-requests"
                  : "organizer-tab-clubs"
                : undefined
            }
          >
            {isAdminViewer && adminWorkspaceTab === "requests" ? (
              <AdminAssignmentBoard
                clubs={clubs}
                unassignedMembers={unassignedMembers}
                requests={preferenceRequests}
                joinRequests={joinRequests}
                clubChangeRequests={clubChangeRequests}
                waitlist={waitlist}
                hasActiveDraftSession={hasActiveDraftSession}
                isMutating={isMutating}
                onAssignClub={(params) => void assignClubAsAdmin(params)}
                onRejectRequest={(id) => void rejectRequestAsAdmin(id)}
                onReviewJoinRequest={(id, decision) =>
                  void reviewJoinRequest(id, decision)
                }
                onReviewClubChangeRequest={(id, decision) =>
                  void reviewClubChangeRequest(id, decision)
                }
              />
            ) : currentMemberClub && !isAdminViewer ? (
              <ClubBoundSuccessView
                federationId={federationId}
                federationName={scenario.federationName}
                seasonLabel={scenario.seasonLabel}
                timezone={timezone}
                club={currentMemberClub}
                vacantClubs={vacantClubs}
                bindingOrigin={bindingOrigin}
                wasBlindPick={
                  bindingOrigin === "self_pick" &&
                  scenario.isPreDrawnRoster &&
                  policy.hidePreDrawnRoster
                }
                isLiveDraftPending={scenario.isLiveDraftPending}
                hasActiveDraftSession={hasActiveDraftSession}
                isClubDrawMode={policy.mode === "club_draw"}
                drawSeed={latestLockedDrawSeed}
                drawRounds={drawRounds}
                currentMemberId={currentMemberId}
                pendingChangeRequest={currentUserPendingChangeRequest}
                isMutating={isMutating}
                onSubmitChangeRequest={submitClubChangeRequest}
                onCancelChangeRequest={cancelClubChangeRequest}
              />
            ) : policy.mode === "self_pick" ? (
              <SelfPickClubGrid
                clubs={clubs}
                divisions={scenario.divisions}
                policy={policy}
                isPreDrawnRoster={scenario.isPreDrawnRoster}
                isMidSeason={scenario.isMidSeason}
                hasActiveDraftSession={hasActiveDraftSession}
                isAdminViewer={isAdminViewer}
                currentMemberClubId={currentMemberClub?.id ?? null}
                waitlistCount={stats.waitlistCount}
                currentUserWaitlistPosition={
                  currentUserWaitlistEntry?.position ?? null
                }
                unassignedMembers={isAdminViewer ? unassignedMembers : []}
                isMutating={isMutating}
                onSelectClubToClaim={(clubId) => openClaimDialog(clubId)}
                onUnassignClub={
                  isAdminViewer
                    ? (memberId) => void unassignMemberClub(memberId)
                    : undefined
                }
                onAssignClubToMember={
                  isAdminViewer
                    ? (params) => void assignClubAsAdmin(params)
                    : undefined
                }
              />
            ) : policy.mode === "admin_assign" ? (
              isAdminViewer ? (
                <SelfPickClubGrid
                  clubs={clubs}
                  divisions={scenario.divisions}
                  policy={policy}
                  isPreDrawnRoster={scenario.isPreDrawnRoster}
                  isMidSeason={scenario.isMidSeason}
                  hasActiveDraftSession={hasActiveDraftSession}
                  isAdminViewer={isAdminViewer}
                  currentMemberClubId={currentMemberClub?.id ?? null}
                  unassignedMembers={unassignedMembers}
                  isMutating={isMutating}
                  allowClaim={false}
                  onSelectClubToClaim={(clubId) => openClaimDialog(clubId)}
                  onUnassignClub={(memberId) =>
                    void unassignMemberClub(memberId)
                  }
                  onAssignClubToMember={(params) =>
                    void assignClubAsAdmin(params)
                  }
                />
              ) : (
                <PreferenceSelectionPanel
                  federationId={federationId}
                  clubs={clubs}
                  policy={policy}
                  pendingRequest={currentUserPendingRequest}
                  currentUserWaitlistEntry={currentUserWaitlistEntry}
                  isMutating={isMutating}
                  onSubmitRequest={submitPreferenceRequest}
                  onCancelRequest={() => void cancelCurrentUserRequest()}
                />
              )
            ) : (
              <div className="flex flex-col gap-6">
                <ClubDrawLobby
                  clubs={clubs}
                  divisions={scenario.divisions}
                  policy={policy}
                  timezone={timezone}
                  roundNumber={drawRoundNumber}
                  drawMode={drawMode}
                  participants={drawParticipants}
                  potValidation={potValidation}
                  lockedRounds={drawRounds}
                  currentMemberId={currentMemberId}
                  isDrawLocked={isDrawLocked}
                  hasActiveDraftSession={hasActiveDraftSession}
                  isAdminViewer={isAdminViewer}
                  canCheckIn={currentMemberClub === null}
                  isMutating={isMutating}
                  isRefreshingLobby={isRefreshingLobby}
                  onToggleCheckIn={() => void toggleCurrentUserDrawCheckin()}
                  onRefreshLobby={() => void refreshLobby()}
                  onOpenNewRound={(nextMode) => void openNewDrawRound(nextMode)}
                  onUpdateDrawMode={(nextMode) =>
                    void updateDrawMode(nextMode)
                  }
                  onAdminSetCheckin={(memberId, checkedIn, potDivisionId) =>
                    void setDrawParticipantCheckin(
                      memberId,
                      checkedIn,
                      potDivisionId,
                    )
                  }
                  onAdminSetPot={(memberId, potDivisionId) =>
                    void setDrawParticipantPot(memberId, potDivisionId)
                  }
                  onLockDraw={(adminTag) => void lockClubDraw(adminTag)}
                />

                {/* Regra: FED-MEM-10 (A13-06) — tabela viva de clubes no painel do Organizador em club_draw */}
                {isAdminViewer && (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="font-heading text-base font-black uppercase tracking-tight text-foreground">
                          Clubes &amp; Vínculos Atuais da Temporada
                        </h3>
                        <p className="font-sans text-xs text-muted-foreground">
                          Gerencie vínculos vivos de todos os clubes (desvincular
                          técnicos ou atribuir vagas remanescentes diretamente).
                        </p>
                      </div>
                    </div>

                    <SelfPickClubGrid
                      clubs={clubs}
                      divisions={scenario.divisions}
                      policy={policy}
                      isPreDrawnRoster={scenario.isPreDrawnRoster}
                      isMidSeason={scenario.isMidSeason}
                      hasActiveDraftSession={hasActiveDraftSession}
                      isAdminViewer={true}
                      currentMemberClubId={currentMemberClub?.id ?? null}
                      unassignedMembers={unassignedMembers}
                      isMutating={isMutating}
                      allowClaim={false}
                      onSelectClubToClaim={(clubId) => openClaimDialog(clubId)}
                      onUnassignClub={(memberId) =>
                        void unassignMemberClub(memberId)
                      }
                      onAssignClubToMember={(params) =>
                        void assignClubAsAdmin(params)
                      }
                    />
                  </div>
                )}
              </div>
            )}
          </div>

          <OnboardingStatusSidebar
            federationId={federationId}
            timezone={timezone}
            policy={policy}
            isPreDrawnRoster={scenario.isPreDrawnRoster}
            stats={stats}
            currentMemberRole={currentUserRole}
            currentMemberClubId={currentMemberClub?.id ?? null}
            enteredWithoutClub={enteredWithoutClub}
            isMutating={isMutating}
            currentUserWaitlistEntry={currentUserWaitlistEntry}
            auditLog={auditLog}
            onJoinWaitlist={() => void joinWaitlist()}
            onLeaveWaitlist={() => void leaveWaitlist()}
            onEnterWithoutClub={() => void enterWithoutClub()}
          />
        </div>
      )}

      <ClubClaimConfirmDialog
        club={pendingClaimClub}
        federationName={scenario.federationName}
        isRosterMasked={isRosterMaskedForClaim}
        isMidSeason={scenario.isMidSeason}
        isSubmitting={isMutating}
        onOpenChange={(open) => {
          if (!open) openClaimDialog(null);
        }}
        onConfirm={() => void confirmClaimClub()}
      />
    </div>
  );
}
