"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Crown,
  Dices,
  Gamepad2,
  ListOrdered,
  Shield,
  SlidersHorizontal,
  Ticket,
  UserCheck,
  UserPlus,
  X,
} from "lucide-react";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@repo/ui/components/ui/avatar";
import { Button } from "@repo/ui/components/ui/button";
import { cn } from "@repo/ui/lib/utils";
import { useActiveFederation } from "../../../../../../components/active-federation-provider";
import {
  CLUB_ASSIGNMENT_MODE_SHORT_LABELS,
  shouldMaskClubRoster,
  type ClubAssignmentMode,
} from "../../../_shared/club-assignment";
import { INVITE_ROLE_LABELS } from "../../../_shared/federation-invites";
import { getFederationInitials, getSafeImageUrl } from "../../../_components/federation-types";
import { FederationInvitesManager } from "../../invites/_components/federation-invites-manager";
import { AdminAssignmentBoard } from "./admin-assignment-board";
import { ClubBoundSuccessView } from "./club-bound-success-view";
import { ClubClaimConfirmDialog } from "./club-claim-confirm-dialog";
import { ClubDrawLobby } from "./club-draw-lobby";
import type { FederationOnboardingScenario } from "./onboarding-mock-data";
import { OnboardingStatusSidebar } from "./onboarding-status-sidebar";
import { PreferenceSelectionPanel } from "./preference-selection-panel";
import { SelfPickClubGrid } from "./self-pick-club-grid";
import { useClubOnboarding } from "./use-club-onboarding";

interface ClubOnboardingShellProps {
  federationId: string;
  initialScenario: FederationOnboardingScenario | null;
}

const PREVIEW_MODES: ReadonlyArray<{
  mode: ClubAssignmentMode;
  label: string;
}> = [
  { mode: "self_pick", label: "Escolha Livre" },
  { mode: "admin_assign", label: "Admin Atribui" },
  { mode: "club_draw", label: "Sorteio de Clubes" },
];

export function ClubOnboardingShell({
  federationId,
  initialScenario,
}: ClubOnboardingShellProps) {
  const { memberships, selectFederation } = useActiveFederation();
  const isMemberOfFederation = memberships.some(
    (item) => item.federationId === federationId,
  );
  const [adminWorkspaceTab, setAdminWorkspaceTab] = useState<
    "clubs" | "invites"
  >("clubs");

  const {
    isHydrated,
    scenario,
    perspective,
    isNewcomerPreview,
    policy,
    clubs,
    currentMemberClub,
    bindingOrigin,
    enteredWithoutClub,
    grantedStaffRole,
    preferenceRequests,
    currentUserPendingRequest,
    waitlist,
    currentUserWaitlistEntry,
    drawSeed,
    drawParticipants,
    drawSimulation,
    isDrawLocked,
    auditLog,
    pendingClaimClub,
    feedbackMessage,
    stats,
    setPerspective,
    setNewcomerPreview,
    setPreviewMode,
    openClaimDialog,
    confirmClaimClub,
    submitPreferenceRequest,
    cancelCurrentUserRequest,
    assignClubAsAdmin,
    rejectRequestAsAdmin,
    toggleCurrentUserDrawCheckin,
    applyDrawSeed,
    rerollDrawSeed,
    lockClubDraw,
    joinWaitlist,
    leaveWaitlist,
    enterWithoutClub,
    exitWithoutClub,
    releaseCurrentClub,
    dismissFeedback,
  } = useClubOnboarding(federationId, initialScenario);

  if (!scenario && !isHydrated) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-border/70 bg-bento-card px-6 py-16 text-center">
        <p className="font-heading text-xs font-bold uppercase tracking-widest text-muted-foreground">
          Carregando lobby de vínculo...
        </p>
      </div>
    );
  }

  if (!scenario) {
    return (
      <div className="mx-auto mt-8 flex max-w-lg flex-col items-center justify-center rounded-xl border border-dashed border-border bg-bento-card px-6 py-14 text-center">
        <Shield
          className="mb-3 size-10 text-muted-foreground/70"
          aria-hidden="true"
        />
        <h1 className="font-heading text-2xl font-black uppercase tracking-tight text-foreground">
          Federação Não Encontrada
        </h1>
        <p className="mt-2 font-sans text-xs leading-relaxed text-muted-foreground">
          Não localizamos o lobby de vínculo para este identificador nesta
          sessão. Retorne ao catálogo para escolher uma federação ativa.
        </p>
        <Button
          asChild
          className="mt-5 h-10 bg-primary font-heading text-xs font-bold uppercase tracking-widest text-primary-foreground"
        >
          <Link href="/app/federations">
            <ArrowLeft className="size-4" aria-hidden="true" />
            <span>Voltar para Federações</span>
          </Link>
        </Button>
      </div>
    );
  }

  const safeLogoUrl = getSafeImageUrl(scenario.logo);
  const isAdminViewer = perspective === "admin";
  const isRosterMaskedForClaim = shouldMaskClubRoster({
    policy,
    isPreDrawnRoster: scenario.isPreDrawnRoster,
    isAssignedToCurrentUser: false,
    isAdminViewer,
  });

  const step2StatusLabel = currentMemberClub
    ? `Vinculado: ${currentMemberClub.name}`
    : grantedStaffRole
      ? `Staff ativo: ${INVITE_ROLE_LABELS[grantedStaffRole]} (Sem clube)`
      : currentUserWaitlistEntry
        ? `Fila de Espera (#${currentUserWaitlistEntry.position})`
        : enteredWithoutClub
          ? "Acesso sem clube (Leitura)"
          : currentUserPendingRequest
            ? "Aguardando aprovação"
            : CLUB_ASSIGNMENT_MODE_SHORT_LABELS[policy.mode];

  return (
    <div className="flex flex-col gap-5 pb-8 pt-4">
      {/* Navegação de volta + Barra de prévia interativa */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Link
          href="/app/federations"
          className="inline-flex w-fit items-center gap-1.5 font-heading text-xs font-bold uppercase tracking-widest text-muted-foreground transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          <span>Explorar Federações</span>
        </Link>

        {/* Toolbar de simulação (prévia sem backend) */}
        <div
          role="region"
          aria-label="Controles de prévia da dinâmica de vínculo"
          className="flex flex-wrap items-center gap-2 rounded-lg border border-border/70 bg-card/70 px-3 py-2 text-[11px]"
        >
          <span className="inline-flex items-center gap-1.5 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
            <SlidersHorizontal className="size-3 text-secondary" aria-hidden="true" />
            <span>Simular:</span>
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
                "cursor-pointer rounded-sm px-2 py-1 font-heading text-[10px] font-bold uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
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
                "cursor-pointer rounded-sm px-2 py-1 font-heading text-[10px] font-bold uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                perspective === "admin"
                  ? "bg-secondary text-secondary-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              Organizador
            </button>
          </div>

          {perspective === "member" && scenario.divisions.length > 1 && (
            <button
              type="button"
              aria-pressed={!isNewcomerPreview}
              onClick={() => setNewcomerPreview(!isNewcomerPreview)}
              className="cursor-pointer rounded-sm border border-border/70 bg-background/70 px-2 py-1 font-heading text-[10px] font-bold uppercase tracking-wider text-foreground hover:border-secondary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Perfil: {isNewcomerPreview ? "Novato" : "Veterano"}
            </button>
          )}

          <div
            role="group"
            aria-label="Alternar modo de vínculo na prévia"
            className="inline-flex flex-wrap rounded-md border border-border/70 bg-background/70 p-0.5"
          >
            {PREVIEW_MODES.map((item) => (
              <button
                key={item.mode}
                type="button"
                aria-pressed={policy.mode === item.mode}
                onClick={() => setPreviewMode(item.mode)}
                className={cn(
                  "cursor-pointer rounded-sm px-2 py-1 font-heading text-[10px] font-bold uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  policy.mode === item.mode
                    ? "bg-card text-primary shadow-sm"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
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
            <span className="font-sans font-medium">{feedbackMessage.text}</span>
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

      {/* Banner de Staff ativo (quando usuário entrou via convite de Staff) */}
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
                Acesso de {INVITE_ROLE_LABELS[grantedStaffRole]} Ativo (Sem
                Clube)
              </p>
              <p className="font-sans text-muted-foreground">
                Você ingressou pela equipe da federação via convite de staff e
                pode operar convites e vínculos sem ocupar nenhuma vaga de
                clube.
              </p>
            </div>
          </div>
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
        </div>
      )}

      {/* Abas da visão Organizador: Vínculos & Clubes vs Gestão de Convites */}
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
            aria-controls={
              adminWorkspaceTab === "clubs"
                ? "organizer-panel-clubs"
                : undefined
            }
            tabIndex={adminWorkspaceTab === "clubs" ? 0 : -1}
            onClick={() => setAdminWorkspaceTab("clubs")}
            onKeyDown={(event) => {
              if (
                event.key === "ArrowRight" ||
                event.key === "ArrowLeft" ||
                event.key === "End"
              ) {
                event.preventDefault();
                setAdminWorkspaceTab("invites");
                document.getElementById("organizer-tab-invites")?.focus();
              } else if (event.key === "Home") {
                event.preventDefault();
                setAdminWorkspaceTab("clubs");
              }
            }}
            className={cn(
              "inline-flex cursor-pointer items-center gap-2 rounded-lg px-3.5 py-2 font-heading text-xs font-bold uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              adminWorkspaceTab === "clubs"
                ? "bg-primary/15 text-primary ring-1 ring-primary/40"
                : "text-muted-foreground hover:bg-card hover:text-foreground",
            )}
          >
            <UserCheck className="size-3.5" aria-hidden="true" />
            <span>Vínculos &amp; Clubes</span>
          </button>

          <button
            id="organizer-tab-invites"
            type="button"
            role="tab"
            aria-selected={adminWorkspaceTab === "invites"}
            aria-controls={
              adminWorkspaceTab === "invites"
                ? "organizer-panel-invites"
                : undefined
            }
            tabIndex={adminWorkspaceTab === "invites" ? 0 : -1}
            onClick={() => setAdminWorkspaceTab("invites")}
            onKeyDown={(event) => {
              if (
                event.key === "ArrowRight" ||
                event.key === "ArrowLeft" ||
                event.key === "Home"
              ) {
                event.preventDefault();
                setAdminWorkspaceTab("clubs");
                document.getElementById("organizer-tab-clubs")?.focus();
              } else if (event.key === "End") {
                event.preventDefault();
                setAdminWorkspaceTab("invites");
              }
            }}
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
            initialScenario={scenario}
            externalClubs={clubs}
            variant="embedded"
          />
        </div>
      ) : (
        <div
          id={isAdminViewer ? "organizer-panel-clubs" : undefined}
          role={isAdminViewer ? "tabpanel" : undefined}
          aria-labelledby={isAdminViewer ? "organizer-tab-clubs" : undefined}
          className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_340px]"
        >
        <div className="min-w-0">
          {currentMemberClub && !isAdminViewer ? (
            <ClubBoundSuccessView
              federationId={federationId}
              federationName={scenario.federationName}
              seasonLabel={scenario.seasonLabel}
              club={currentMemberClub}
              bindingOrigin={bindingOrigin}
              wasBlindPick={
                bindingOrigin === "self_pick" &&
                scenario.isPreDrawnRoster &&
                policy.hidePreDrawnRoster
              }
              isLiveDraftPending={scenario.isLiveDraftPending}
              drawSeed={drawSeed}
              onReleaseForPreview={releaseCurrentClub}
            />
          ) : policy.mode === "self_pick" ? (
            <SelfPickClubGrid
              clubs={clubs}
              divisions={scenario.divisions}
              policy={policy}
              isNewcomer={isNewcomerPreview}
              isPreDrawnRoster={scenario.isPreDrawnRoster}
              isAdminViewer={isAdminViewer}
              currentMemberClubId={currentMemberClub?.id ?? null}
              onSelectClubToClaim={(clubId) => openClaimDialog(clubId)}
            />
          ) : policy.mode === "admin_assign" ? (
            isAdminViewer ? (
              <AdminAssignmentBoard
                clubs={clubs}
                requests={preferenceRequests}
                waitlist={waitlist}
                onAssignClub={assignClubAsAdmin}
                onRejectRequest={rejectRequestAsAdmin}
              />
            ) : (
              <PreferenceSelectionPanel
                federationId={federationId}
                clubs={clubs}
                divisions={scenario.divisions}
                policy={policy}
                isNewcomer={isNewcomerPreview}
                pendingRequest={currentUserPendingRequest}
                onSubmitRequest={submitPreferenceRequest}
                onCancelRequest={cancelCurrentUserRequest}
              />
            )
          ) : (
            <ClubDrawLobby
              clubs={clubs}
              divisions={scenario.divisions}
              policy={policy}
              participants={drawParticipants}
              currentUserId={scenario.currentUser.id}
              drawSeed={drawSeed}
              simulation={drawSimulation}
              isDrawLocked={isDrawLocked}
              isAdminViewer={isAdminViewer}
              onToggleCheckIn={toggleCurrentUserDrawCheckin}
              onApplySeed={applyDrawSeed}
              onRerollSeed={rerollDrawSeed}
              onLockDraw={lockClubDraw}
            />
          )}
        </div>

        <OnboardingStatusSidebar
          federationId={federationId}
          policy={policy}
          divisions={scenario.divisions}
          isPreDrawnRoster={scenario.isPreDrawnRoster}
          stats={stats}
          currentMemberClubId={currentMemberClub?.id ?? null}
          enteredWithoutClub={enteredWithoutClub}
          currentUserWaitlistEntry={currentUserWaitlistEntry}
          auditLog={auditLog}
          onJoinWaitlist={joinWaitlist}
          onLeaveWaitlist={leaveWaitlist}
          onEnterWithoutClub={enterWithoutClub}
          onExitWithoutClub={exitWithoutClub}
        />
        </div>
      )}

      <ClubClaimConfirmDialog
        club={pendingClaimClub}
        federationName={scenario.federationName}
        isRosterMasked={isRosterMaskedForClaim}
        onOpenChange={(open) => {
          if (!open) openClaimDialog(null);
        }}
        onConfirm={confirmClaimClub}
      />
    </div>
  );
}
