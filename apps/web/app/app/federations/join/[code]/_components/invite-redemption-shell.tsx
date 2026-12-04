"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Ban,
  CheckCircle2,
  Clock,
  Coins,
  Crown,
  Gamepad2,
  KeyRound,
  Lock,
  Shield,
  ShieldCheck,
  Sparkles,
  Ticket,
  Trophy,
  Users,
} from "lucide-react";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@repo/ui/components/ui/avatar";
import { Button } from "@repo/ui/components/ui/button";
import { Input } from "@repo/ui/components/ui/input";
import { Label } from "@repo/ui/components/ui/label";
import { cn } from "@repo/ui/lib/utils";
import {
  getFederationInitials,
  getSafeImageUrl,
} from "../../../_components/federation-types";
import {
  CLUB_ASSIGNMENT_MODE_DESCRIPTIONS,
  CLUB_ASSIGNMENT_MODE_LABELS,
  CLUB_ASSIGNMENT_MODE_SHORT_LABELS,
  type OnboardingClub,
} from "../../../_shared/club-assignment";
import {
  INVITE_KIND_LABELS,
  INVITE_ROLE_LABELS,
  INVITE_STATUS_LABELS,
  buildInviteSharePath,
  getEffectiveInviteStatus,
  getInviteExpirationLabel,
  normalizeInviteCode,
  tryRedeemFederationInvite,
  type FederationInvite,
  type FederationInviteRole,
  type FederationInviteStatus,
  type RedeemInviteRedirectTarget,
} from "../../../_shared/federation-invites";
import {
  DEMO_INVITE_SHORTCUTS,
  applyInviteRedemptionToOnboardingStorage,
  loadLiveClubsForFederation,
  loadStoredOnboardingPatch,
  resolveInviteByCodeClient,
  savePersistedFederationInvites,
  type ResolvedInviteLookup,
} from "../../../_shared/federation-invites-store";
import {
  notifyUserMembershipsChanged,
  saveActiveFederationId,
} from "../../../_shared/user-memberships-store";
import { formatCompactCurrencyAmount } from "../../../new/finances/_components/finances-types";

interface InviteRedemptionShellProps {
  rawCode: string;
}

interface RedemptionCompletedState {
  federationId: string;
  federationName: string;
  inviteCode: string;
  redirectTarget: RedeemInviteRedirectTarget;
  assignedClub: OnboardingClub | null;
  assignedRole: FederationInviteRole;
}

interface ResolvedClientState {
  isHydrated: boolean;
  lookup: ResolvedInviteLookup | null;
  liveClubs: OnboardingClub[];
  currentMemberClubId: string | null;
  nowIso: string;
}

function getInactiveReasonCopy(
  status: Exclude<FederationInviteStatus, "active">,
  invite: FederationInvite,
): { title: string; description: string } {
  switch (status) {
    case "revoked":
      return {
        title: "Convite Revogado",
        description: `Este código foi revogado por ${invite.revokedBy ?? "um organizador"} e não aceita novos resgates. Solicite um link atualizado à comissão.`,
      };
    case "expired":
      return {
        title: "Convite Expirado",
        description:
          "O prazo de validade deste convite encerrou. Peça ao organizador da federação para rotacionar ou emitir um novo código.",
      };
    case "exhausted":
      return {
        title: "Limite de Usos Atingido",
        description:
          invite.kind === "club_locked"
            ? "Este convite direto de uso único já foi utilizado para assumir o clube reservado."
            : "Todas as vagas permitidas por este convite já foram preenchidas.",
      };
    case "club_occupied":
      return {
        title: "Clube Já Ocupado",
        description: `O clube ${invite.targetClubName ?? "vinculado"} já possui técnico ativo nesta temporada. O organizador precisará emitir um convite para outra vaga livre.`,
      };
  }
}

export function InviteRedemptionShell({ rawCode }: InviteRedemptionShellProps) {
  const router = useRouter();
  const normalizedCode = normalizeInviteCode(rawCode);

  const [resolved, setResolved] = useState<ResolvedClientState>({
    isHydrated: false,
    lookup: null,
    liveClubs: [],
    currentMemberClubId: null,
    nowIso: "",
  });

  const [redeemError, setRedeemError] = useState<string | null>(null);
  const [completed, setCompleted] = useState<RedemptionCompletedState | null>(
    null,
  );
  const [alternativeCodeInput, setAlternativeCodeInput] = useState("");
  const [alternativeCodeError, setAlternativeCodeError] = useState<
    string | null
  >(null);

  useEffect(() => {
    const lookup = resolveInviteByCodeClient(rawCode);
    const nowIso = new Date().toISOString();

    if (!lookup) {
      setResolved({
        isHydrated: true,
        lookup: null,
        liveClubs: [],
        currentMemberClubId: null,
        nowIso,
      });
      setRedeemError(null);
      setCompleted(null);
      return;
    }

    const liveClubs = loadLiveClubsForFederation(
      lookup.federationId,
      lookup.scenario.clubs,
    );
    const storedPatch = loadStoredOnboardingPatch(lookup.federationId);

    setResolved({
      isHydrated: true,
      lookup,
      liveClubs,
      currentMemberClubId: storedPatch
        ? storedPatch.currentMemberClubId
        : lookup.scenario.initialMemberClubId,
      nowIso,
    });
    setRedeemError(null);
    setCompleted(null);
  }, [rawCode]);

  const handleTryAnotherCode = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nextCode = normalizeInviteCode(alternativeCodeInput);
    if (nextCode.length < 4) {
      setAlternativeCodeError(
        "Informe um código de convite válido (ex.: LGCY-MLB1-G202) ou cole o link completo.",
      );
      return;
    }
    setAlternativeCodeError(null);
    setAlternativeCodeInput("");
    router.push(buildInviteSharePath(nextCode));
  };

  if (!resolved.isHydrated) {
    return (
      <div className="mx-auto mt-8 flex max-w-2xl flex-col items-center justify-center rounded-xl border border-border/70 bg-bento-card px-6 py-16 text-center">
        <p className="font-heading text-xs font-bold uppercase tracking-widest text-muted-foreground">
          Validando convite {normalizedCode || "..."}...
        </p>
      </div>
    );
  }

  // Estado 1: Convite resgatado com sucesso
  if (completed) {
    const isStaff = completed.redirectTarget === "staff_panel";
    const isClubBound =
      completed.redirectTarget === "club_bound" && completed.assignedClub;

    const primaryHref =
      isClubBound || isStaff
        ? "/app"
        : `/app/federations/${completed.federationId}/onboarding`;

    return (
      <div className="mx-auto flex max-w-2xl flex-col gap-5 pb-12 pt-6">
        <section
          aria-label="Convite resgatado com sucesso"
          className="overflow-hidden rounded-xl border border-primary/45 bg-bento-card shadow-2xl"
        >
          <div
            aria-hidden="true"
            className="h-1.5 w-full bg-linear-to-r from-primary via-secondary to-transparent"
          />

          <div className="space-y-5 p-6 sm:p-8">
            <div
              role="status"
              aria-live="polite"
              aria-atomic="true"
              className="flex w-fit items-center gap-1.5 rounded-sm border border-primary/40 bg-primary/12 px-2.5 py-1"
            >
              <CheckCircle2
                className="size-3.5 text-primary"
                aria-hidden="true"
              />
              <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-primary">
                Convite Resgatado com Sucesso
              </span>
            </div>

            <div className="space-y-2">
              <h1 className="font-heading text-3xl font-black uppercase tracking-tight text-foreground">
                {isClubBound
                  ? `Bem-vindo ao comando do ${completed.assignedClub?.name}!`
                  : isStaff
                    ? `Acesso de ${INVITE_ROLE_LABELS[completed.assignedRole]} Ativado!`
                    : `Filiação Confirmada em ${completed.federationName}!`}
              </h1>
              <p className="font-sans text-sm leading-relaxed text-muted-foreground">
                {isClubBound
                  ? `Seu vínculo direto via código ${completed.inviteCode} foi registrado no log de auditoria e a economia do clube já está desbloqueada.`
                  : isStaff
                    ? `Você ingressou como ${INVITE_ROLE_LABELS[completed.assignedRole]} em ${completed.federationName} sem ocupar nenhuma vaga de clube.`
                    : `Seu ingresso na federação foi validado pelo convite ${completed.inviteCode}. Avance agora para a etapa de vínculo de clube da temporada.`}
              </p>
            </div>

            {isClubBound && completed.assignedClub && (
              <dl className="grid grid-cols-2 gap-3 rounded-lg border border-border/70 bg-card/55 p-4 text-xs sm:grid-cols-3">
                <div>
                  <dt className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                    Clube Assumido
                  </dt>
                  <dd className="mt-1 font-heading font-bold text-foreground">
                    {completed.assignedClub.name} (
                    {completed.assignedClub.abbreviation})
                  </dd>
                </div>
                <div>
                  <dt className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                    Divisão
                  </dt>
                  <dd className="mt-1 font-heading font-bold text-secondary">
                    {completed.assignedClub.divisionName}
                  </dd>
                </div>
                <div>
                  <dt className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                    Caixa Liberado
                  </dt>
                  <dd className="mt-1 font-heading font-bold text-primary tabular-nums">
                    {formatCompactCurrencyAmount(
                      completed.assignedClub.budget,
                      completed.assignedClub.currencySymbol,
                    )}
                  </dd>
                </div>
              </dl>
            )}

            <div className="flex flex-col gap-2.5 pt-2 sm:flex-row sm:items-center">
              <Button
                asChild
                variant="default"
                className="h-11 gap-2 bg-primary px-6 font-heading text-xs font-bold uppercase tracking-widest text-primary-foreground shadow-[0_0_18px_color-mix(in_srgb,var(--primary)_35%,transparent)] hover:bg-primary/90 hover:text-primary-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bento-card"
              >
                <Link
                  href={primaryHref}
                  onClick={() => {
                    saveActiveFederationId(completed.federationId);
                    notifyUserMembershipsChanged();
                  }}
                >
                  <span>
                    {isClubBound
                      ? "Abrir Painel da Federação"
                      : isStaff
                        ? "Abrir Painel da Federação (Staff)"
                        : "Avançar para Escolha de Clube"}
                  </span>
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
              </Button>

              {isStaff && (
                <Button
                  asChild
                  variant="outline"
                  className="h-11 border-border/80 bg-background/70 px-5 font-heading text-xs font-bold uppercase tracking-widest text-foreground hover:bg-card hover:text-foreground"
                >
                  <Link
                    href={`/app/federations/${completed.federationId}/invites`}
                  >
                    <span>Central de Convites</span>
                  </Link>
                </Button>
              )}

              {isClubBound && (
                <Button
                  asChild
                  variant="outline"
                  className="h-11 border-border/80 bg-background/70 px-5 font-heading text-xs font-bold uppercase tracking-widest text-foreground hover:bg-card hover:text-foreground"
                >
                  <Link href="/app/my-federations">
                    <span>Ver Minhas Federações</span>
                  </Link>
                </Button>
              )}
            </div>
          </div>
        </section>
      </div>
    );
  }

  // Estado 2: Convite não encontrado
  if (!resolved.lookup) {
    return (
      <div className="mx-auto flex max-w-xl flex-col gap-5 pb-12 pt-6">
        <Link
          href="/app/federations"
          className="inline-flex w-fit items-center gap-1.5 font-heading text-xs font-bold uppercase tracking-wider text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          <span>Voltar para Federações</span>
        </Link>

        <section
          aria-label="Convite não localizado"
          className="overflow-hidden rounded-xl border border-tertiary/45 bg-bento-card shadow-xl"
        >
          <div
            aria-hidden="true"
            className="h-1 w-full bg-linear-to-r from-tertiary via-quaternary to-transparent"
          />
          <div className="space-y-5 p-6">
            <div
              role="status"
              aria-live="polite"
              aria-atomic="true"
              className="flex w-fit items-center gap-1.5 rounded-sm border border-tertiary/40 bg-tertiary/10 px-2.5 py-1"
            >
              <Ban className="size-3.5 text-tertiary" aria-hidden="true" />
              <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-tertiary">
                Convite Não Localizado
              </span>
            </div>

            <div className="space-y-1.5">
              <h1 className="font-heading text-2xl font-black uppercase tracking-tight text-foreground">
                Código {normalizedCode || "inválido"} não encontrado
              </h1>
              <p className="font-sans text-xs leading-relaxed text-muted-foreground">
                Verifique se o link foi copiado por completo ou se o convite
                pertence a outra sessão/federação. Você pode testar outro código
                abaixo.
              </p>
            </div>

            <form
              onSubmit={handleTryAnotherCode}
              className="space-y-1.5"
              noValidate
            >
              <div className="flex flex-col gap-2 sm:flex-row">
                <Label htmlFor="retry-invite-code" className="sr-only">
                  Testar outro código de convite
                </Label>
                <Input
                  id="retry-invite-code"
                  type="text"
                  value={alternativeCodeInput}
                  onChange={(event) => {
                    setAlternativeCodeInput(event.target.value);
                    if (alternativeCodeError) setAlternativeCodeError(null);
                  }}
                  placeholder="Digite outro código (ex.: LGCY-MLB1-G202)"
                  aria-invalid={Boolean(alternativeCodeError)}
                  aria-describedby={
                    alternativeCodeError ? "retry-invite-code-error" : undefined
                  }
                  className="h-10 flex-1 border-border/80 bg-background/80 font-mono text-base text-foreground placeholder:font-sans md:text-sm"
                />
                <Button
                  type="submit"
                  variant="default"
                  className="h-10 cursor-pointer gap-1.5 bg-secondary px-4 font-heading text-xs font-bold uppercase tracking-widest text-secondary-foreground hover:bg-secondary/90 hover:text-secondary-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bento-card"
                >
                  <KeyRound className="size-3.5" aria-hidden="true" />
                  <span>Validar</span>
                </Button>
              </div>
              {alternativeCodeError && (
                <p
                  id="retry-invite-code-error"
                  role="alert"
                  className="font-sans text-xs text-tertiary"
                >
                  {alternativeCodeError}
                </p>
              )}
            </form>

            <div className="space-y-2 rounded-lg border border-border/70 bg-card/45 p-3.5">
              <p className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                Códigos de demonstração disponíveis
              </p>
              <div className="flex flex-wrap gap-1.5">
                {DEMO_INVITE_SHORTCUTS.map((shortcut) => (
                  <Link
                    key={shortcut.code}
                    href={buildInviteSharePath(shortcut.code)}
                    className="inline-flex items-center gap-1.5 rounded-md border border-border/80 bg-background/70 px-2.5 py-1 text-xs transition-colors hover:border-secondary/60 hover:bg-secondary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span className="font-mono text-[11px] font-bold text-primary">
                      {shortcut.code}
                    </span>
                    <span className="font-sans text-[11px] text-muted-foreground">
                      {shortcut.label}
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </section>
      </div>
    );
  }

  // Estado 3: Convite localizado (ativo ou inativo)
  const { lookup, liveClubs, currentMemberClubId, nowIso } = resolved;
  const { scenario, invite, invitesPayload } = lookup;
  const effectiveStatus = getEffectiveInviteStatus({
    invite,
    clubs: liveClubs,
    nowIso,
  });
  const safeLogoUrl = getSafeImageUrl(scenario.logo);
  const targetClub =
    invite.kind === "club_locked" && invite.targetClubId
      ? liveClubs.find((club) => club.id === invite.targetClubId) ?? null
      : null;

  const isAlreadyClubManagerConflict =
    invite.kind === "club_locked" &&
    (currentMemberClubId !== null ||
      liveClubs.some((club) => club.managerId === scenario.currentUser.id));

  const hasAlreadyRedeemedInvite = invite.redemptions.some(
    (entry) => entry.memberId === scenario.currentUser.id,
  );

  const handleAcceptInvite = (simulateConflict = false) => {
    const result = tryRedeemFederationInvite({
      invites: invitesPayload.invites,
      clubs: liveClubs,
      code: invite.code,
      expectedVersion: simulateConflict ? invite.version - 1 : invite.version,
      member: {
        id: scenario.currentUser.id,
        name: scenario.currentUser.name,
        username: scenario.currentUser.username,
        currentClubId: currentMemberClubId,
      },
      nowIso: new Date().toISOString(),
    });

    if (!result.ok) {
      setRedeemError(result.message);
      return;
    }

    savePersistedFederationInvites(scenario.federationId, {
      invites: result.updatedInvites,
      auditLog: [result.inviteAuditEntry, ...invitesPayload.auditLog].slice(
        0,
        50,
      ),
    });

    applyInviteRedemptionToOnboardingStorage({
      scenario,
      updatedClubs: result.updatedClubs,
      assignedClubId: result.assignedClub?.id ?? null,
      assignedRole: result.assignedRole,
      inviteKind: invite.kind,
      clubAuditEntry: result.clubAuditEntry,
    });
    saveActiveFederationId(scenario.federationId);
    notifyUserMembershipsChanged();

    setRedeemError(null);
    setCompleted({
      federationId: scenario.federationId,
      federationName: scenario.federationName,
      inviteCode: result.redeemedInvite.code,
      redirectTarget: result.redirectTarget,
      assignedClub: result.assignedClub,
      assignedRole: result.assignedRole,
    });
  };

  const inactiveCopy =
    effectiveStatus !== "active"
      ? getInactiveReasonCopy(effectiveStatus, invite)
      : null;

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5 pb-12 pt-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/app/federations"
          className="inline-flex items-center gap-1.5 font-heading text-xs font-bold uppercase tracking-wider text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          <span>Voltar para Federações</span>
        </Link>

        <span className="rounded-sm border border-border/70 bg-bento-card px-2.5 py-1 font-mono text-[11px] font-bold text-primary">
          {invite.code}
        </span>
      </div>

      {/* Cartão Principal de Validação */}
      <section className="overflow-hidden rounded-xl border border-border/80 bg-bento-card shadow-2xl">
        <div
          aria-hidden="true"
          className={cn(
            "h-1.5 w-full bg-linear-to-r to-transparent",
            effectiveStatus === "active"
              ? invite.kind === "club_locked"
                ? "from-secondary via-primary"
                : invite.kind === "staff"
                  ? "from-quaternary via-secondary"
                  : "from-primary via-secondary"
              : "from-tertiary via-quaternary",
          )}
        />

        <div className="space-y-6 p-6 sm:p-8">
          {/* Cabeçalho da Federação */}
          <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              <Avatar className="size-16 shrink-0 rounded-xl border border-primary/35 bg-card">
                {safeLogoUrl && (
                  <AvatarImage
                    src={safeLogoUrl}
                    alt={`Escudo de ${scenario.federationName}`}
                    className="object-cover"
                  />
                )}
                <AvatarFallback className="rounded-xl bg-primary/10 font-heading text-lg font-black uppercase text-primary">
                  {getFederationInitials(scenario.federationName)}
                </AvatarFallback>
              </Avatar>

              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 rounded-sm border border-primary/35 bg-primary/10 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest text-primary">
                    <Ticket className="size-3" aria-hidden="true" />
                    <span>{INVITE_KIND_LABELS[invite.kind]}</span>
                  </span>
                  <span
                    className={cn(
                      "rounded-sm border px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest",
                      effectiveStatus === "active"
                        ? "border-primary/40 bg-primary/12 text-primary"
                        : "border-tertiary/45 bg-tertiary/12 text-tertiary",
                    )}
                  >
                    {INVITE_STATUS_LABELS[effectiveStatus]}
                  </span>
                </div>

                <h1 className="font-heading text-2xl font-black uppercase tracking-tight text-foreground sm:text-3xl">
                  {scenario.federationName}
                </h1>
                <div className="flex flex-wrap items-center gap-2 font-sans text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    <Gamepad2
                      className="size-3.5 text-primary"
                      aria-hidden="true"
                    />
                    <span>{scenario.patchLabel}</span>
                  </span>
                  <span aria-hidden="true">•</span>
                  <span>{scenario.seasonLabel}</span>
                  <span aria-hidden="true">•</span>
                  <span>Organização: {scenario.organizerName}</span>
                </div>
              </div>
            </div>
          </header>

          {/* Alerta quando convite não está mais ativo */}
          {inactiveCopy && (
            <div className="space-y-3 rounded-lg border border-tertiary/45 bg-tertiary/10 p-4">
              <div
                role="status"
                aria-live="polite"
                aria-atomic="true"
                className="flex items-start gap-2.5 text-tertiary"
              >
                <Ban className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
                <div className="space-y-1">
                  <h2 className="font-heading text-sm font-black uppercase tracking-wider">
                    {inactiveCopy.title}
                  </h2>
                  <p className="font-sans text-xs leading-relaxed text-foreground/90">
                    {inactiveCopy.description}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <Button
                  asChild
                  variant="outline"
                  size="sm"
                  className="h-9 border-border/80 bg-background/70 font-heading text-xs font-bold uppercase tracking-widest text-foreground hover:bg-card hover:text-foreground"
                >
                  <Link href="/app/federations">
                    <ArrowLeft className="size-3.5" aria-hidden="true" />
                    <span>Explorar Catálogo</span>
                  </Link>
                </Button>
              </div>
            </div>
          )}

          {/* Bloco específico por tipo de convite */}
          {effectiveStatus === "active" &&
            invite.kind === "club_locked" &&
            targetClub && (
              <div className="space-y-4 rounded-xl border border-secondary/40 bg-secondary/8 p-5">
                <div className="flex items-center gap-3.5">
                  <Avatar className="size-14 shrink-0 rounded-lg border border-secondary/45 bg-card">
                    {targetClub.logoUrl && (
                      <AvatarImage
                        src={targetClub.logoUrl}
                        alt={`Escudo de ${targetClub.name}`}
                        className="object-contain p-1.5"
                      />
                    )}
                    <AvatarFallback className="rounded-lg bg-secondary/15 font-heading text-sm font-black uppercase text-secondary">
                      {targetClub.abbreviation}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0">
                    <p className="font-heading text-[10px] font-bold uppercase tracking-widest text-secondary">
                      Clube Pré-Vinculado (Uso Único)
                    </p>
                    <h2 className="font-heading text-2xl font-black uppercase tracking-tight text-foreground">
                      {targetClub.name}
                    </h2>
                    <p className="font-sans text-xs text-muted-foreground">
                      {invite.label}
                    </p>
                  </div>
                </div>

                <dl className="grid grid-cols-2 gap-3 rounded-lg border border-border/70 bg-background/65 p-3.5 text-xs sm:grid-cols-4">
                  <div>
                    <dt className="flex items-center gap-1 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                      <Trophy
                        className="size-3 text-secondary"
                        aria-hidden="true"
                      />
                      <span>Divisão</span>
                    </dt>
                    <dd className="mt-1 font-heading font-bold text-foreground">
                      {targetClub.divisionName}
                    </dd>
                  </div>

                  <div>
                    <dt className="flex items-center gap-1 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                      <Coins
                        className="size-3 text-primary"
                        aria-hidden="true"
                      />
                      <span>Caixa</span>
                    </dt>
                    <dd className="mt-1 font-heading font-bold tabular-nums text-primary">
                      {formatCompactCurrencyAmount(
                        targetClub.budget,
                        targetClub.currencySymbol,
                      )}
                    </dd>
                  </div>

                  <div>
                    <dt className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                      Elenco / OVR
                    </dt>
                    <dd className="mt-1 font-heading font-bold tabular-nums text-foreground">
                      {targetClub.squadCount} atletas •{" "}
                      {targetClub.averageOvr?.toFixed(1) ?? "—"}
                    </dd>
                  </div>

                  <div>
                    <dt className="flex items-center gap-1 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                      <Clock className="size-3" aria-hidden="true" />
                      <span>Validade</span>
                    </dt>
                    <dd className="mt-1 font-sans text-foreground">
                      {getInviteExpirationLabel(invite.expiresAtIso, nowIso)}
                    </dd>
                  </div>
                </dl>

                {targetClub.isEconomyFrozen && (
                  <div className="flex items-start gap-2 rounded-md border border-primary/35 bg-primary/10 px-3 py-2.5 text-xs text-primary">
                    <Sparkles
                      className="mt-0.5 size-4 shrink-0"
                      aria-hidden="true"
                    />
                    <p className="font-sans leading-relaxed">
                      A economia deste clube estava congelada aguardando
                      reposição. Ao aceitar o convite, o caixa e as negociações
                      são liberados imediatamente.
                    </p>
                  </div>
                )}
              </div>
            )}

          {effectiveStatus === "active" && invite.kind === "staff" && (
            <div className="space-y-3 rounded-xl border border-quaternary/45 bg-quaternary/10 p-5">
              <div className="flex items-center gap-2 text-quaternary">
                <Crown className="size-5 shrink-0" aria-hidden="true" />
                <h2 className="font-heading text-lg font-black uppercase tracking-tight text-foreground">
                  Convite de Staff — {INVITE_ROLE_LABELS[invite.targetRole]}
                </h2>
              </div>
              <p className="font-sans text-xs leading-relaxed text-muted-foreground">
                Você entrará em{" "}
                <strong className="font-semibold text-foreground">
                  {scenario.federationName}
                </strong>{" "}
                com permissões de{" "}
                <strong className="font-semibold text-quaternary">
                  {INVITE_ROLE_LABELS[invite.targetRole]}
                </strong>{" "}
                sem ocupar nenhuma vaga de clube. Ideal para arbitragem, gestão
                de convites e administração da temporada.
              </p>
            </div>
          )}

          {effectiveStatus === "active" && invite.kind === "general" && (
            <div className="space-y-3 rounded-xl border border-primary/35 bg-primary/8 p-5">
              <div className="flex items-center gap-2 text-primary">
                <Users className="size-5 shrink-0" aria-hidden="true" />
                <h2 className="font-heading text-lg font-black uppercase tracking-tight text-foreground">
                  Filiação Geral —{" "}
                  {CLUB_ASSIGNMENT_MODE_SHORT_LABELS[scenario.policy.mode]}
                </h2>
              </div>
              <p className="font-sans text-xs leading-relaxed text-muted-foreground">
                <strong className="font-semibold text-foreground">
                  {CLUB_ASSIGNMENT_MODE_LABELS[scenario.policy.mode]}:
                </strong>{" "}
                {CLUB_ASSIGNMENT_MODE_DESCRIPTIONS[scenario.policy.mode]}
              </p>
            </div>
          )}

          {/* Metadados gerais do convite */}
          <dl className="grid grid-cols-2 gap-3 rounded-lg border border-border/70 bg-card/45 p-4 text-xs sm:grid-cols-4">
            <div>
              <dt className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                Rótulo
              </dt>
              <dd className="mt-1 font-sans font-medium text-foreground">
                {invite.label}
              </dd>
            </div>
            <div>
              <dt className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                Seu Perfil Atual
              </dt>
              <dd className="mt-1 font-sans text-foreground">
                {scenario.currentUser.name} (@{scenario.currentUser.username})
              </dd>
            </div>
            <div>
              <dt className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                Usos Registrados
              </dt>
              <dd className="mt-1 font-mono font-semibold tabular-nums text-foreground">
                {invite.usedCount} /{" "}
                {invite.maxUses === null ? "∞" : invite.maxUses}
              </dd>
            </div>
            <div>
              <dt className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                Validade
              </dt>
              <dd className="mt-1 font-sans text-foreground">
                {getInviteExpirationLabel(invite.expiresAtIso, nowIso)}
              </dd>
            </div>
          </dl>

          {/* Aviso se o usuário já resgatou este convite anteriormente */}
          {effectiveStatus === "active" && hasAlreadyRedeemedInvite && (
            <div className="flex flex-col gap-3 rounded-lg border border-secondary/40 bg-secondary/10 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-2.5 text-xs">
                <CheckCircle2
                  className="mt-0.5 size-4 shrink-0 text-secondary"
                  aria-hidden="true"
                />
                <div className="space-y-0.5">
                  <p className="font-heading font-bold uppercase tracking-wider text-secondary">
                    Você já resgatou este convite
                  </p>
                  <p className="font-sans text-foreground/90">
                    Seu ingresso já foi registrado nesta federação. Acesse
                    diretamente o painel da temporada.
                  </p>
                </div>
              </div>
              <Button
                asChild
                variant="outline"
                size="sm"
                className="h-9 shrink-0 border-secondary/50 bg-background/70 font-heading text-[11px] font-bold uppercase tracking-widest text-secondary hover:bg-secondary/20 hover:text-secondary"
              >
                <Link
                  href={
                    invite.kind === "staff"
                      ? `/app/federations/${scenario.federationId}/invites`
                      : `/app/federations/${scenario.federationId}/onboarding`
                  }
                >
                  <span>Abrir Federação</span>
                  <ArrowRight className="size-3.5" aria-hidden="true" />
                </Link>
              </Button>
            </div>
          )}

          {/* Aviso se já comanda clube ao abrir um convite club_locked */}
          {effectiveStatus === "active" &&
            !hasAlreadyRedeemedInvite &&
            isAlreadyClubManagerConflict && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-lg border border-quaternary/45 bg-quaternary/10 p-3.5 text-xs text-quaternary"
              >
                <AlertTriangle
                  className="mt-0.5 size-4 shrink-0"
                  aria-hidden="true"
                />
                <div className="space-y-1">
                  <p className="font-heading font-bold uppercase tracking-wider">
                    Você já comanda um clube nesta federação
                  </p>
                  <p className="font-sans text-foreground/90">
                    Libere seu clube atual na tela de vínculo antes de assumir
                    um novo clube via convite direto.
                  </p>
                </div>
              </div>
            )}

          {/* Erro dinâmico no resgate (ex.: concorrência ou duplicidade) */}
          {redeemError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-lg border border-tertiary/45 bg-tertiary/10 p-3.5 text-xs text-tertiary"
            >
              <AlertTriangle
                className="mt-0.5 size-4 shrink-0"
                aria-hidden="true"
              />
              <p className="font-sans leading-relaxed">{redeemError}</p>
            </div>
          )}

          {/* Rodapé de ações quando convite está ativo */}
          {effectiveStatus === "active" && !hasAlreadyRedeemedInvite && (
            <div className="flex flex-col gap-3 border-t border-border/70 pt-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                <Lock
                  className="size-3.5 shrink-0 text-primary"
                  aria-hidden="true"
                />
                <span className="font-sans">
                  Validação atômica no servidor com controle de versão.
                </span>
              </div>

              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center">
                {invite.kind === "club_locked" && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => handleAcceptInvite(true)}
                    className="h-10 cursor-pointer gap-1.5 font-heading text-[10px] font-bold uppercase tracking-widest text-quaternary hover:bg-quaternary/10 hover:text-quaternary"
                    title="Testa conflito otimista quando o convite muda no mesmo segundo"
                  >
                    <AlertTriangle className="size-3.5" aria-hidden="true" />
                    <span>Simular conflito</span>
                  </Button>
                )}

                <Button
                  type="button"
                  variant="default"
                  disabled={isAlreadyClubManagerConflict}
                  onClick={() => handleAcceptInvite(false)}
                  className="h-11 cursor-pointer gap-2 bg-primary px-6 font-heading text-xs font-bold uppercase tracking-widest text-primary-foreground shadow-[0_0_18px_color-mix(in_srgb,var(--primary)_35%,transparent)] hover:bg-primary/90 hover:text-primary-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bento-card disabled:cursor-not-allowed"
                >
                  {invite.kind === "club_locked" ? (
                    <ShieldCheck className="size-4" aria-hidden="true" />
                  ) : invite.kind === "staff" ? (
                    <Crown className="size-4" aria-hidden="true" />
                  ) : (
                    <Shield className="size-4" aria-hidden="true" />
                  )}
                  <span>
                    {invite.kind === "club_locked" && targetClub
                      ? `Aceitar e Assumir ${targetClub.abbreviation}`
                      : invite.kind === "staff"
                        ? `Aceitar Cargo de ${INVITE_ROLE_LABELS[invite.targetRole]}`
                        : "Aceitar Convite e Continuar"}
                  </span>
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Button>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
