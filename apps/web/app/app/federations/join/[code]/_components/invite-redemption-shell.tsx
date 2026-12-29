"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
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
  Dices,
  EyeOff,
  Gamepad2,
  KeyRound,
  Lock,
  RefreshCw,
  Shield,
  ShieldCheck,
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
import { useActiveFederation } from "../../../../../../components/active-federation-provider";
import {
  extractOnboardingApiError,
  previewInviteClient,
  redeemInviteClient,
  type PreviewInviteApiResponse,
  type RedeemInviteApiResponse,
} from "../../../../../../lib/federations.api";
import { useAuthStore } from "../../../../../../store/auth.store";
import {
  getFederationInitials,
  getSafeImageUrl,
} from "../../../_components/federation-types";
import {
  CLUB_ASSIGNMENT_MODE_DESCRIPTIONS,
  CLUB_ASSIGNMENT_MODE_LABELS,
  CLUB_ASSIGNMENT_MODE_SHORT_LABELS,
} from "../../../_shared/club-assignment";
import {
  INVITE_KIND_LABELS,
  INVITE_ROLE_LABELS,
  INVITE_STATUS_LABELS,
  MIN_INVITE_CODE_LENGTH,
  buildInviteSharePath,
  getInviteExpirationLabel,
  normalizeInviteCode,
  type FederationInviteStatus,
} from "../../../_shared/federation-invites";
import {
  canManageFederationInvites,
  hasEqualOrHigherStaffRole,
  isFederationStaffRole,
} from "../../../_shared/user-memberships";
import { saveActiveFederationId } from "../../../_shared/user-memberships-store";
import { formatCompactCurrencyAmount } from "../../../new/finances/_components/finances-types";

interface InviteRedemptionShellProps {
  rawCode: string;
}

function getInactiveReasonCopy(
  status: Exclude<FederationInviteStatus, "active">,
  preview: PreviewInviteApiResponse,
): { title: string; description: string } {
  switch (status) {
    case "revoked":
      return {
        title: "Convite Revogado",
        description: `Este código foi revogado por ${preview.invite.revokedBy ?? "um organizador"} e não aceita novos resgates. Solicite um link atualizado à comissão.`,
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
          preview.invite.kind === "club_locked"
            ? "Este convite direto de uso único já foi utilizado para assumir o clube reservado."
            : "Todas as vagas permitidas por este convite já foram preenchidas.",
      };
    case "club_occupied":
      return {
        title: "Clube Já Ocupado",
        description: `O clube ${preview.invite.targetClubName ?? "vinculado"} já possui técnico ativo nesta temporada. O organizador precisará emitir um convite para outra vaga livre.`,
      };
  }
}

export function InviteRedemptionShell({ rawCode }: InviteRedemptionShellProps) {
  const router = useRouter();
  const isAuthHydrated = useAuthStore((s) => s.isHydrated);
  const accessToken = useAuthStore((s) => s.accessToken);
  const { refreshMemberships, selectFederation } = useActiveFederation();
  const normalizedCode = normalizeInviteCode(rawCode);

  const [isLoading, setIsLoading] = useState(true);
  const [isRedeeming, setIsRedeeming] = useState(false);
  const [preview, setPreview] = useState<PreviewInviteApiResponse | null>(null);
  const [loadError, setLoadError] = useState<{
    code: string | null;
    message: string;
  } | null>(null);
  const [redeemError, setRedeemError] = useState<string | null>(null);
  const [completed, setCompleted] = useState<RedeemInviteApiResponse | null>(
    null,
  );
  const [alternativeCodeInput, setAlternativeCodeInput] = useState("");
  const [alternativeCodeError, setAlternativeCodeError] = useState<
    string | null
  >(null);

  const isMountedRef = useRef(true);
  const requestSeqRef = useRef(0);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const loadInvitePreview = useCallback(
    async (options?: { silent?: boolean; preserveRedeemError?: boolean }) => {
      const silent = options?.silent ?? false;
      const preserveRedeemError = options?.preserveRedeemError ?? false;

      if (!isAuthHydrated) return;
      if (!accessToken) {
        setIsLoading(false);
        setPreview(null);
        setLoadError({
          code: "UNAUTHENTICATED",
          message: "Faça login para validar e resgatar este convite.",
        });
        return;
      }

      if (normalizedCode.length < MIN_INVITE_CODE_LENGTH) {
        setIsLoading(false);
        setPreview(null);
        setLoadError({
          code: "INVITE_NOT_FOUND",
          message: "Código de convite inválido ou incompleto.",
        });
        return;
      }

      const reqId = ++requestSeqRef.current;
      if (!silent) {
        setIsLoading(true);
        setCompleted(null);
      }
      setLoadError(null);
      if (!preserveRedeemError) {
        setRedeemError(null);
      }

      try {
        const response = await previewInviteClient(normalizedCode);
        if (!isMountedRef.current || reqId !== requestSeqRef.current) return;
        setPreview(response);
      } catch (error) {
        if (!isMountedRef.current || reqId !== requestSeqRef.current) return;
        const parsed = extractOnboardingApiError(
          error,
          "Não foi possível consultar o convite no servidor.",
        );
        if (!silent) {
          setPreview(null);
          setLoadError({ code: parsed.code, message: parsed.message });
        }
      } finally {
        if (isMountedRef.current && reqId === requestSeqRef.current && !silent) {
          setIsLoading(false);
        }
      }
    },
    [isAuthHydrated, accessToken, normalizedCode],
  );

  useEffect(() => {
    void loadInvitePreview();
  }, [loadInvitePreview]);

  const handleTryAnotherCode = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nextCode = normalizeInviteCode(alternativeCodeInput);
    if (nextCode.length < MIN_INVITE_CODE_LENGTH) {
      setAlternativeCodeError(
        "Informe um código de convite válido (ex.: LGCY-XXXX-XXXX) ou cole o link completo.",
      );
      return;
    }
    setAlternativeCodeError(null);
    setAlternativeCodeInput("");
    router.push(buildInviteSharePath(nextCode));
  };

  const handleAcceptInvite = async () => {
    if (!preview || isRedeeming) return;
    setIsRedeeming(true);
    setRedeemError(null);

    try {
      const result = await redeemInviteClient(preview.invite.code);
      if (!isMountedRef.current) return;
      saveActiveFederationId(result.federationId);
      await refreshMemberships();
      if (!isMountedRef.current) return;
      setCompleted(result);
    } catch (error) {
      if (!isMountedRef.current) return;
      const parsed = extractOnboardingApiError(
        error,
        "Não foi possível resgatar este convite.",
      );
      setRedeemError(parsed.message);
      await loadInvitePreview({ silent: true, preserveRedeemError: true });
    } finally {
      if (isMountedRef.current) {
        setIsRedeeming(false);
      }
    }
  };

  if (isLoading) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="mx-auto mt-8 flex max-w-2xl flex-col items-center justify-center gap-3 rounded-xl border border-border/70 bg-bento-card px-6 py-16 text-center"
      >
        <div className="h-4 w-56 motion-safe:animate-pulse rounded-sm bg-muted/60" />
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
    const canOpenInvitesCenter = canManageFederationInvites(
      completed.assignedRole,
    );
    const isLiveDraftPending = Boolean(completed.isLiveDraftPending);

    const primaryHref =
      isClubBound && isLiveDraftPending
        ? `/app/federations/${completed.federationId}/draft`
        : isClubBound || isStaff
          ? "/app"
          : `/app/federations/${completed.federationId}/onboarding`;

    const roleLabel =
      completed.assignedRole === "owner"
        ? "Fundador"
        : INVITE_ROLE_LABELS[completed.assignedRole];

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
                    ? `Acesso de ${roleLabel} Ativado!`
                    : `Filiação Confirmada em ${completed.federationName}!`}
              </h1>
              <p className="font-sans text-sm leading-relaxed text-muted-foreground">
                {isClubBound
                  ? `Seu vínculo direto via código ${completed.inviteCode} foi registrado no log de auditoria e a economia do clube já está desbloqueada.`
                  : isStaff
                    ? `Você ingressou como ${roleLabel} em ${completed.federationName}.`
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

            <div className="flex flex-col gap-2.5 pt-2 sm:flex-row sm:flex-wrap sm:items-center">
              <Button
                asChild
                variant="default"
                className="h-11 gap-2 bg-primary px-6 font-heading text-xs font-bold uppercase tracking-widest text-primary-foreground shadow-[0_0_18px_color-mix(in_srgb,var(--primary)_35%,transparent)] hover:bg-primary/90 hover:text-primary-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bento-card"
              >
                <Link href={primaryHref}>
                  {isClubBound && isLiveDraftPending && (
                    <Dices className="size-4" aria-hidden="true" />
                  )}
                  <span>
                    {isClubBound && isLiveDraftPending
                      ? "Ir para a Sala de Draft"
                      : isClubBound
                        ? "Abrir Painel da Federação"
                        : isStaff
                          ? "Abrir Painel da Federação (Staff)"
                          : "Avançar para Escolha de Clube"}
                  </span>
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
              </Button>

              {isClubBound && isLiveDraftPending && (
                <Button
                  asChild
                  variant="outline"
                  className="h-11 border-border/80 bg-background/70 px-5 font-heading text-xs font-bold uppercase tracking-widest text-foreground hover:bg-card hover:text-foreground"
                >
                  <Link href="/app">
                    <span>Abrir Painel da Federação</span>
                  </Link>
                </Button>
              )}

              {/* Regra: FED-INV-03, A12-01, A12-11, T05-04 — Central de Convites apenas para owner e admin */}
              {isStaff && canOpenInvitesCenter && (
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

  // Estado 2: Convite não encontrado ou erro ao carregar
  if (!preview) {
    const isNotFound = loadError?.code === "INVITE_NOT_FOUND";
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
              role="alert"
              className="flex w-fit items-center gap-1.5 rounded-sm border border-tertiary/40 bg-tertiary/10 px-2.5 py-1"
            >
              {isNotFound ? (
                <Ban className="size-3.5 text-tertiary" aria-hidden="true" />
              ) : (
                <AlertTriangle
                  className="size-3.5 text-tertiary"
                  aria-hidden="true"
                />
              )}
              <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-tertiary">
                {isNotFound ? "Convite Não Localizado" : "Erro ao Validar"}
              </span>
            </div>

            <div className="space-y-1.5">
              <h1 className="font-heading text-2xl font-black uppercase tracking-tight text-foreground">
                {isNotFound
                  ? `Código ${normalizedCode || "inválido"} não encontrado`
                  : "Não foi possível validar o convite"}
              </h1>
              <p className="font-sans text-xs leading-relaxed text-muted-foreground">
                {loadError?.message ??
                  "Verifique se o link foi copiado por completo ou tente informar outro código abaixo."}
              </p>
            </div>

            {!isNotFound && (
              <Button
                type="button"
                variant="outline"
                onClick={() => void loadInvitePreview()}
                className="h-9 cursor-pointer gap-1.5 border-border/80 bg-background/70 font-heading text-xs font-bold uppercase tracking-widest text-foreground hover:bg-card hover:text-foreground"
              >
                <RefreshCw className="size-3.5" aria-hidden="true" />
                <span>Tentar Novamente</span>
              </Button>
            )}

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
                  placeholder="Digite outro código (ex.: LGCY-XXXX-XXXX)"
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
          </div>
        </section>
      </div>
    );
  }

  // Estado 3: Convite localizado (ativo ou inativo)
  const { invite, federation, targetClub, viewer, nowIso } = preview;
  const effectiveStatus = invite.effectiveStatus;
  const safeLogoUrl = getSafeImageUrl(federation.logo);
  const isAlreadyClubManagerConflict =
    invite.kind === "club_locked" && viewer.currentClubId !== null;
  const hasAlreadyRedeemedInvite = viewer.alreadyRedeemed;
  // Regra: FED-INV-05 (A12-05) — membro já filiado em general ou com papel igual/superior em staff não queima uso
  const isAlreadyMemberForGeneral =
    invite.kind === "general" && viewer.isMember;
  const hasEqualOrHigherRoleForStaff =
    invite.kind === "staff" &&
    viewer.isMember &&
    hasEqualOrHigherStaffRole(viewer.memberRole, invite.targetRole);
  const shouldGoDirectlyToFederation =
    hasAlreadyRedeemedInvite ||
    isAlreadyMemberForGeneral ||
    hasEqualOrHigherRoleForStaff;
  const shouldRouteDirectlyToDashboard =
    viewer.currentClubId !== null || isFederationStaffRole(viewer.memberRole);
  const inactiveCopy =
    effectiveStatus !== "active"
      ? getInactiveReasonCopy(effectiveStatus, preview)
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
                    alt={`Escudo de ${federation.name}`}
                    className="object-cover"
                  />
                )}
                <AvatarFallback className="rounded-xl bg-primary/10 font-heading text-lg font-black uppercase text-primary">
                  {getFederationInitials(federation.name)}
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
                  {federation.name}
                </h1>
                <div className="flex flex-wrap items-center gap-2 font-sans text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    <Gamepad2
                      className="size-3.5 text-primary"
                      aria-hidden="true"
                    />
                    <span>{federation.patchLabel}</span>
                  </span>
                  <span aria-hidden="true">•</span>
                  <span>{federation.seasonLabel}</span>
                  <span aria-hidden="true">•</span>
                  <span>Organização: {federation.organizerName}</span>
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
                      {targetClub.isBudgetMasked ? (
                        <span className="inline-flex items-center gap-1 text-muted-foreground">
                          <EyeOff className="size-3" aria-hidden="true" />
                          <span>Oculto</span>
                        </span>
                      ) : (
                        formatCompactCurrencyAmount(
                          targetClub.budget,
                          targetClub.currencySymbol,
                        )
                      )}
                    </dd>
                  </div>

                  <div>
                    <dt className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                      Elenco / OVR
                    </dt>
                    <dd className="mt-1 font-heading font-bold tabular-nums text-foreground">
                      {targetClub.squadCount > 0 &&
                      targetClub.averageOvr === null &&
                      federation.policy.hidePreDrawnRoster ? (
                        <span className="inline-flex items-center gap-1 text-quaternary">
                          <EyeOff className="size-3" aria-hidden="true" />
                          <span>Oculto até confirmar</span>
                        </span>
                      ) : (
                        <>
                          {targetClub.squadCount} atletas •{" "}
                          {targetClub.averageOvr?.toFixed(1) ?? "—"}
                        </>
                      )}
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

                <div className="flex items-start gap-2 rounded-md border border-primary/35 bg-primary/10 px-3 py-2.5 text-xs text-primary">
                  <Lock
                    className="mt-0.5 size-3.5 shrink-0"
                    aria-hidden="true"
                  />
                  <p className="font-sans leading-relaxed">
                    Ao confirmar o resgate, o clube é vinculado atomicamente à
                    sua conta, o histórico de técnico é registrado e a economia
                    é desbloqueada imediatamente.
                  </p>
                </div>
              </div>
            )}

          {effectiveStatus === "active" && invite.kind === "staff" && (
            <div className="space-y-3 rounded-xl border border-quaternary/45 bg-quaternary/10 p-5">
              <div className="flex items-center gap-3">
                <div className="flex size-12 shrink-0 items-center justify-center rounded-lg border border-quaternary/45 bg-card text-quaternary">
                  <Crown className="size-6" aria-hidden="true" />
                </div>
                <div>
                  <p className="font-heading text-[10px] font-bold uppercase tracking-widest text-quaternary">
                    Convite de Equipe &amp; Comissão
                  </p>
                  <h2 className="font-heading text-xl font-black uppercase tracking-tight text-foreground">
                    Papel: {INVITE_ROLE_LABELS[invite.targetRole]}
                  </h2>
                  <p className="font-sans text-xs text-muted-foreground">
                    {invite.label}
                  </p>
                </div>
              </div>
              <p className="font-sans text-xs leading-relaxed text-muted-foreground">
                Este convite concede permissões de{" "}
                <strong className="font-semibold text-foreground">
                  {INVITE_ROLE_LABELS[invite.targetRole]}
                </strong>{" "}
                sem ocupar vaga de clube. Caso você já comande um clube nesta
                federação, seu comando permanece intacto.
              </p>
            </div>
          )}

          {effectiveStatus === "active" && invite.kind === "general" && (
            <div className="space-y-3 rounded-xl border border-primary/35 bg-primary/8 p-5">
              <div className="flex items-center gap-3">
                <div className="flex size-12 shrink-0 items-center justify-center rounded-lg border border-primary/40 bg-card text-primary">
                  <Users className="size-6" aria-hidden="true" />
                </div>
                <div>
                  <p className="font-heading text-[10px] font-bold uppercase tracking-widest text-primary">
                    {invite.label}
                  </p>
                  <h2 className="font-heading text-xl font-black uppercase tracking-tight text-foreground">
                    {CLUB_ASSIGNMENT_MODE_LABELS[federation.policy.mode]}
                  </h2>
                </div>
              </div>
              <p className="font-sans text-xs leading-relaxed text-muted-foreground">
                {CLUB_ASSIGNMENT_MODE_DESCRIPTIONS[federation.policy.mode]}
              </p>
              <dl className="grid grid-cols-2 gap-3 rounded-lg border border-border/70 bg-background/65 p-3 text-xs sm:grid-cols-3">
                <div>
                  <dt className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                    Clubes Vagos
                  </dt>
                  <dd className="mt-1 font-heading font-bold tabular-nums text-primary">
                    {federation.vacantClubs} / {federation.totalClubs}
                  </dd>
                </div>
                <div>
                  <dt className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                    Modo de Vínculo
                  </dt>
                  <dd className="mt-1 font-heading font-bold text-secondary">
                    {CLUB_ASSIGNMENT_MODE_SHORT_LABELS[federation.policy.mode]}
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
            </div>
          )}

          {/* Bloqueios específicos do viewer */}
          {effectiveStatus === "active" && shouldGoDirectlyToFederation && (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-lg border border-secondary/45 bg-secondary/10 p-3.5 text-xs text-secondary"
            >
              <ShieldCheck
                className="mt-0.5 size-4 shrink-0"
                aria-hidden="true"
              />
              <p className="font-sans leading-relaxed">
                {hasAlreadyRedeemedInvite
                  ? "Você já resgatou este código de convite anteriormente. Acesse diretamente o painel ou lobby da federação."
                  : hasEqualOrHigherRoleForStaff
                    ? "Você já possui este papel administrativo ou superior nesta federação. Nenhum uso deste convite será consumido."
                    : "Você já faz parte desta federação. Acesse diretamente o painel ou lobby de vínculo sem consumir usos deste convite."}
              </p>
            </div>
          )}

          {effectiveStatus === "active" &&
            !shouldGoDirectlyToFederation &&
            isAlreadyClubManagerConflict && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-lg border border-tertiary/45 bg-tertiary/10 p-3.5 text-xs text-tertiary"
              >
                <AlertTriangle
                  className="mt-0.5 size-4 shrink-0"
                  aria-hidden="true"
                />
                <p className="font-sans leading-relaxed">
                  Você já comanda um clube nesta federação. Solicite liberação
                  ou troca à comissão antes de aceitar um convite direto para
                  outro clube.
                </p>
              </div>
            )}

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

          {/* Ações de resgate */}
          {effectiveStatus === "active" && (
            <div className="flex flex-col gap-2.5 border-t border-border/60 pt-4 sm:flex-row sm:items-center sm:justify-between">
              <Button
                asChild
                variant="outline"
                className="h-10 border-border/80 bg-background/70 font-heading text-xs font-bold uppercase tracking-widest text-foreground hover:bg-card hover:text-foreground"
              >
                <Link href="/app/federations">Cancelar</Link>
              </Button>

              {shouldGoDirectlyToFederation ? (
                shouldRouteDirectlyToDashboard ? (
                  <Button
                    type="button"
                    variant="default"
                    onClick={() =>
                      selectFederation(federation.id, {
                        navigateTo: "dashboard",
                      })
                    }
                    className="h-11 cursor-pointer gap-2 bg-primary px-6 font-heading text-xs font-bold uppercase tracking-widest text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
                  >
                    <Shield className="size-4" aria-hidden="true" />
                    <span>Abrir Painel da Federação</span>
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </Button>
                ) : (
                  <Button
                    asChild
                    variant="default"
                    className="h-11 gap-2 bg-primary px-6 font-heading text-xs font-bold uppercase tracking-widest text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
                  >
                    <Link href={`/app/federations/${federation.id}/onboarding`}>
                      <Shield className="size-4" aria-hidden="true" />
                      <span>Ir para o Lobby da Federação</span>
                      <ArrowRight className="size-4" aria-hidden="true" />
                    </Link>
                  </Button>
                )
              ) : (
                <Button
                  type="button"
                  variant="default"
                  disabled={isRedeeming || isAlreadyClubManagerConflict}
                  onClick={() => void handleAcceptInvite()}
                  className="h-11 cursor-pointer gap-2 bg-primary px-6 font-heading text-xs font-bold uppercase tracking-widest text-primary-foreground shadow-[0_0_18px_color-mix(in_srgb,var(--primary)_35%,transparent)] hover:bg-primary/90 hover:text-primary-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bento-card disabled:opacity-60"
                >
                  <CheckCircle2 className="size-4" aria-hidden="true" />
                  <span>
                    {isRedeeming
                      ? "Processando Resgate..."
                      : invite.kind === "club_locked" && targetClub
                        ? `Aceitar e Assumir ${targetClub.name}`
                        : invite.kind === "staff"
                          ? `Aceitar Acesso de ${INVITE_ROLE_LABELS[invite.targetRole]}`
                          : "Aceitar Convite e Continuar"}
                  </span>
                </Button>
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
