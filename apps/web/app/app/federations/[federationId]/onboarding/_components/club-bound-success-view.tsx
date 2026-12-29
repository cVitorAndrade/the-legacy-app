"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import {
  ArrowLeftRight,
  ArrowRight,
  CheckCircle2,
  Clock,
  Coins,
  Dices,
  Gavel,
  Send,
  Shield,
  Sparkles,
  Star,
  Trophy,
  Users,
  XCircle,
} from "lucide-react";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@repo/ui/components/ui/avatar";
import { Button } from "@repo/ui/components/ui/button";
import { Label } from "@repo/ui/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@repo/ui/components/ui/select";
import { cn } from "@repo/ui/lib/utils";
import { useActiveFederation } from "../../../../../../components/active-federation-provider";
import type { OnboardingClubChangeRequestItem } from "../../../../../../lib/federations.api";
import {
  getPlayerPositionStyle,
  getRatingTextColor,
} from "../../../../../../lib/utils";
import { formatCompactCurrencyAmount } from "../../../new/finances/_components/finances-types";
import {
  MAX_CLUB_CHANGE_REASON_LENGTH,
  type LockedClubDrawRound,
  type OnboardingClub,
} from "../../../_shared/club-assignment";
import { ClubDrawOfficialResultsCard } from "./club-draw-official-results-card";
import type { BindingOrigin } from "./use-club-onboarding";

interface ClubBoundSuccessViewProps {
  federationId: string;
  federationName: string;
  seasonLabel: string;
  timezone?: string;
  club: OnboardingClub;
  vacantClubs: readonly OnboardingClub[];
  bindingOrigin: BindingOrigin;
  wasBlindPick: boolean;
  isLiveDraftPending: boolean;
  hasActiveDraftSession?: boolean;
  isClubDrawMode?: boolean;
  drawSeed: string;
  drawRounds?: readonly LockedClubDrawRound[];
  currentMemberId?: string | null;
  pendingChangeRequest: OnboardingClubChangeRequestItem | null;
  isMutating?: boolean;
  onSubmitChangeRequest: (payload: {
    requestedClubId?: string | null;
    reason?: string;
  }) => Promise<{ ok: boolean; message?: string }>;
  onCancelChangeRequest: () => Promise<void>;
}

const ORIGIN_LABELS: Record<
  NonNullable<ClubBoundSuccessViewProps["bindingOrigin"]>,
  string
> = {
  self_pick: "Escolha Livre Confirmada",
  admin_assign: "Vinculado pela Comissão",
  club_draw: "Definido no Sorteio Oficial",
  club_invite: "Vinculado por Convite Direto",
};

export function ClubBoundSuccessView({
  federationId,
  federationName,
  seasonLabel,
  timezone = "America/Sao_Paulo",
  club,
  vacantClubs,
  bindingOrigin,
  wasBlindPick,
  isLiveDraftPending,
  hasActiveDraftSession = false,
  isClubDrawMode = false,
  drawSeed,
  drawRounds = [],
  currentMemberId = null,
  pendingChangeRequest,
  isMutating = false,
  onSubmitChangeRequest,
  onCancelChangeRequest,
}: ClubBoundSuccessViewProps) {
  const { selectFederation } = useActiveFederation();
  const [isChangeFormOpen, setIsChangeFormOpen] = useState(false);
  const [requestKind, setRequestKind] = useState<"release" | "swap">("release");
  const [requestedClubId, setRequestedClubId] = useState<string>("");
  const [reason, setReason] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const eligibleSwapClubs = vacantClubs.filter(
    (item) => item.id !== club.id && !item.isReservedByInvite,
  );

  // Regra: FED-MEM-05 (A13-07) — seleciona a rodada específica que vinculou este técnico (ou a mais recente por roundNumber)
  const matchedDrawRound = (() => {
    const descending = [...drawRounds].sort(
      (a, b) => b.roundNumber - a.roundNumber,
    );
    if (currentMemberId) {
      const ownRound = descending.find((round) =>
        round.pairs.some(
          (pair) =>
            pair.memberId === currentMemberId && pair.clubId === club.id,
        ),
      );
      if (ownRound) return ownRound;
    }
    return descending[0] ?? null;
  })();
  const resolvedDrawHash = matchedDrawRound?.fingerprint ?? null;
  const resolvedDrawSeed = matchedDrawRound?.seed ?? drawSeed ?? null;

  const handleChangeSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isMutating) return;

    if (requestKind === "swap" && !requestedClubId) {
      setFormError("Selecione o clube vago desejado para solicitar a troca.");
      return;
    }

    if (reason.trim().length > MAX_CLUB_CHANGE_REASON_LENGTH) {
      setFormError(
        `A justificativa deve ter no máximo ${MAX_CLUB_CHANGE_REASON_LENGTH} caracteres.`,
      );
      return;
    }

    setFormError(null);
    const result = await onSubmitChangeRequest({
      requestedClubId: requestKind === "swap" ? requestedClubId : null,
      reason: reason.trim() || undefined,
    });

    if (result.ok) {
      setIsChangeFormOpen(false);
      setReason("");
      setRequestedClubId("");
    } else {
      setFormError(
        result.message ?? "Não foi possível enviar a solicitação.",
      );
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <section
        aria-label="Confirmação de vínculo ao clube"
        className="overflow-hidden rounded-xl border border-primary/40 bg-bento-card shadow-2xl"
      >
      <div
        aria-hidden="true"
        className="h-1 w-full bg-linear-to-r from-primary via-secondary to-primary/40"
      />

      <div className="relative space-y-6 p-6 md:p-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-14 -top-14 size-64 rounded-full bg-primary/10 blur-3xl"
        />

        <div className="relative z-10 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <Avatar className="size-20 rounded-xl border-2 border-primary/50 bg-card shadow-xl ring-4 ring-primary/10">
              {club.logoUrl && (
                <AvatarImage
                  src={club.logoUrl}
                  alt={`Escudo oficial de ${club.name}`}
                  className="object-contain p-2"
                />
              )}
              <AvatarFallback className="rounded-xl bg-primary/10 font-heading text-lg font-black uppercase text-primary">
                {club.abbreviation}
              </AvatarFallback>
            </Avatar>

            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-sm border border-primary/40 bg-primary/15 px-2.5 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest text-primary">
                  <CheckCircle2 className="size-3" aria-hidden="true" />
                  <span>Vínculo Ativo</span>
                </span>
                {bindingOrigin && (
                  <span className="rounded-sm border border-secondary/35 bg-secondary/10 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest text-secondary">
                    {ORIGIN_LABELS[bindingOrigin]}
                  </span>
                )}
                {wasBlindPick && (
                  <span className="inline-flex items-center gap-1 rounded-sm border border-quaternary/40 bg-quaternary/10 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest text-quaternary">
                    <Sparkles className="size-3" aria-hidden="true" />
                    <span>Elenco Revelado</span>
                  </span>
                )}
              </div>

              <h2 className="font-heading text-3xl font-black uppercase tracking-tight text-foreground">
                {club.name}
              </h2>
              <p className="font-sans text-xs text-muted-foreground">
                {federationName} • {seasonLabel} • {club.divisionName}
              </p>
            </div>
          </div>

          {bindingOrigin === "club_draw" &&
            (resolvedDrawHash || resolvedDrawSeed) && (
              <div className="rounded-md border border-secondary/35 bg-card/70 px-3.5 py-2.5 font-mono text-xs">
                <span className="block font-heading text-[10px] font-bold uppercase tracking-widest text-secondary">
                  {resolvedDrawHash
                    ? `Hash Oficial do Sorteio${matchedDrawRound ? ` • Rodada #${matchedDrawRound.roundNumber}` : ""}`
                    : "Seed do Sorteio"}
                </span>
                <span className="mt-0.5 flex items-center gap-1.5 font-bold text-foreground">
                  <Dices className="size-3.5 text-primary" aria-hidden="true" />
                  {resolvedDrawHash ?? resolvedDrawSeed}
                </span>
              </div>
            )}
        </div>

        {/* KPIs do clube assumido */}
        <dl className="relative z-10 grid grid-cols-2 gap-3 tabular-nums sm:grid-cols-4">
          <div className="rounded-lg border border-border/70 bg-card/55 p-3.5">
            <dt className="flex items-center gap-1.5 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              <Trophy className="size-3.5 text-secondary" aria-hidden="true" />
              <span>Divisão</span>
            </dt>
            <dd className="mt-1 font-heading text-sm font-black uppercase text-foreground">
              {club.divisionName}
            </dd>
          </div>

          <div className="rounded-lg border border-border/70 bg-card/55 p-3.5">
            <dt className="flex items-center gap-1.5 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              <Coins className="size-3.5 text-primary" aria-hidden="true" />
              <span>Orçamento</span>
            </dt>
            <dd className="mt-1 font-heading text-lg font-black text-primary">
              {formatCompactCurrencyAmount(club.budget, club.currencySymbol)}
            </dd>
          </div>

          <div className="rounded-lg border border-border/70 bg-card/55 p-3.5">
            <dt className="flex items-center gap-1.5 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              <Shield className="size-3.5 text-quaternary" aria-hidden="true" />
              <span>Média OVR</span>
            </dt>
            <dd className="mt-1 font-heading text-lg font-black text-foreground">
              {club.averageOvr !== null
                ? club.averageOvr.toFixed(1)
                : isLiveDraftPending
                  ? "Draft"
                  : "—"}
            </dd>
          </div>

          <div className="rounded-lg border border-border/70 bg-card/55 p-3.5">
            <dt className="flex items-center gap-1.5 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              <Users className="size-3.5 text-secondary" aria-hidden="true" />
              <span>Plantel</span>
            </dt>
            <dd className="mt-1 font-heading text-lg font-black text-foreground">
              {isLiveDraftPending ? "A definir" : `${club.squadCount} atletas`}
            </dd>
          </div>
        </dl>

        {/* Destaques revelados do elenco */}
        {!isLiveDraftPending && club.highlightPlayers.length > 0 && (
          <div className="relative z-10 space-y-2.5 rounded-lg border border-border/60 bg-card/45 p-4">
            <h3 className="flex items-center gap-1.5 font-heading text-xs font-black uppercase tracking-widest text-foreground">
              <Star className="size-3.5 text-quaternary" aria-hidden="true" />
              <span>Principais Destaques do Seu Elenco</span>
            </h3>
            <ul className="grid grid-cols-1 gap-2 md:grid-cols-3 md:group-data-[state=expanded]/sidebar-wrapper:grid-cols-1 lg:group-data-[state=expanded]/sidebar-wrapper:grid-cols-3">
              {club.highlightPlayers.map((player) => {
                const posStyle = getPlayerPositionStyle(player.position);
                return (
                  <li
                    key={player.id}
                    className="flex items-center justify-between gap-2 rounded-md border border-border/60 bg-background/70 px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-heading text-xs font-bold text-foreground">
                        {player.name}
                      </p>
                      <div className="mt-0.5 flex items-center gap-1.5">
                        <span
                          className={cn(
                            "rounded-sm border px-1.5 py-0.25 font-heading text-[9px] font-bold uppercase",
                            posStyle.bg,
                            posStyle.border,
                            posStyle.text,
                          )}
                        >
                          {player.position}
                        </span>
                        {player.isPreAllocated && (
                          <span className="font-heading text-[9px] font-bold uppercase tracking-wider text-quaternary">
                            Pré-alocado
                          </span>
                        )}
                      </div>
                    </div>
                    <span
                      className={cn(
                        "font-heading text-lg font-black tabular-nums",
                        getRatingTextColor(player.overall),
                      )}
                    >
                      {player.overall}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {isLiveDraftPending && (
          <div className="relative z-10 flex flex-col gap-3 rounded-md border border-secondary/35 bg-secondary/10 px-3.5 py-3 text-xs text-secondary sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2.5">
              <Dices className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <p className="font-sans leading-relaxed">
                <strong className="font-heading uppercase">
                  Pronto para a Sala de Draft:
                </strong>{" "}
                seu clube já está vinculado! Assim que o organizador abrir o
                draft de jogadores da temporada, você comandará{" "}
                <strong className="text-foreground">{club.name}</strong> nas
                escolhas.
              </p>
            </div>
            <Button
              asChild
              size="sm"
              className="h-8 shrink-0 gap-1.5 bg-primary px-3 font-heading text-[10px] font-black uppercase tracking-widest text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
            >
              <Link href={`/app/federations/${federationId}/draft`}>
                <Dices className="size-3.5" aria-hidden="true" />
                <span>Abrir Sala de Draft</span>
              </Link>
            </Button>
          </div>
        )}

        {/* Solicitação Pendente de Troca ou Liberação (FED-MEM-10) */}
        {pendingChangeRequest && (
          <div
            role="status"
            aria-live="polite"
            className="relative z-10 flex flex-col gap-3 rounded-lg border border-quaternary/45 bg-quaternary/10 p-4 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-start gap-2.5 text-xs">
              <Clock
                className="mt-0.5 size-4 shrink-0 text-quaternary"
                aria-hidden="true"
              />
              <div className="space-y-1">
                <p className="font-heading font-bold uppercase tracking-wider text-quaternary">
                  {pendingChangeRequest.requestedClubName
                    ? `Solicitação de Troca para ${pendingChangeRequest.requestedClubName} (Em Análise)`
                    : "Solicitação de Liberação de Clube (Em Análise)"}
                </p>
                <p className="font-sans text-muted-foreground">
                  A comissão organizadora precisa aprovar sua solicitação antes
                  que o vínculo atual seja alterado.
                </p>
                {pendingChangeRequest.reason && (
                  <p className="font-sans italic text-foreground/85">
                    “{pendingChangeRequest.reason}”
                  </p>
                )}
              </div>
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isMutating}
              onClick={() => void onCancelChangeRequest()}
              className="h-9 shrink-0 cursor-pointer gap-1.5 border-quaternary/45 bg-background/70 font-heading text-[10px] font-bold uppercase tracking-widest text-quaternary hover:bg-quaternary/15 hover:text-quaternary disabled:opacity-60"
            >
              <XCircle className="size-3.5" aria-hidden="true" />
              <span>Cancelar Solicitação</span>
            </Button>
          </div>
        )}

        {/* Formulário de Solicitação de Troca/Liberação (FED-MEM-10) */}
        {!pendingChangeRequest && isChangeFormOpen && (
          <form
            onSubmit={(event) => void handleChangeSubmit(event)}
            noValidate
            className="relative z-10 space-y-4 rounded-lg border border-border/80 bg-card/65 p-4"
          >
            <div className="space-y-1">
              <h3 className="font-heading text-sm font-black uppercase tracking-wider text-foreground">
                Solicitar Troca ou Liberação à Comissão
              </h3>
              <p className="font-sans text-xs text-muted-foreground">
                Por segurança da temporada, técnicos vinculados não podem largar
                o clube diretamente. Envie seu pedido para aprovação de um
                administrador.
              </p>
            </div>

            <div className="flex flex-wrap gap-2" role="group" aria-label="Tipo de solicitação">
              <Button
                type="button"
                size="sm"
                aria-pressed={requestKind === "release"}
                variant={requestKind === "release" ? "default" : "outline"}
                onClick={() => {
                  setRequestKind("release");
                  setFormError(null);
                }}
                className="h-8 cursor-pointer font-heading text-[10px] font-bold uppercase tracking-widest"
              >
                Apenas Liberar Clube
              </Button>
              <Button
                type="button"
                size="sm"
                aria-pressed={requestKind === "swap"}
                variant={requestKind === "swap" ? "default" : "outline"}
                disabled={eligibleSwapClubs.length === 0}
                onClick={() => {
                  setRequestKind("swap");
                  setRequestedClubId((prev) => prev || eligibleSwapClubs[0]?.id || "");
                  setFormError(null);
                }}
                className="h-8 cursor-pointer font-heading text-[10px] font-bold uppercase tracking-widest"
              >
                Trocar p/ Clube Vago ({eligibleSwapClubs.length})
              </Button>
            </div>

            {requestKind === "swap" && (
              <div className="space-y-1.5">
                <Label
                  htmlFor="club-change-target"
                  className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground"
                >
                  Clube Desejado
                </Label>
                <Select
                  value={requestedClubId}
                  onValueChange={(value) => {
                    setRequestedClubId(value);
                    setFormError(null);
                  }}
                >
                  <SelectTrigger
                    id="club-change-target"
                    aria-label="Selecionar clube vago desejado"
                    className="h-9 border-border/80 bg-background/70 text-xs"
                  >
                    <SelectValue placeholder="Escolha um clube vago..." />
                  </SelectTrigger>
                  <SelectContent>
                    {eligibleSwapClubs.map((item) => (
                      <SelectItem key={item.id} value={item.id}>
                        {item.name} ({item.divisionName})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label
                  htmlFor="club-change-reason"
                  className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground"
                >
                  Justificativa para a Comissão (Opcional)
                </Label>
                <span className="font-mono text-[10px] tabular-nums text-muted-foreground">
                  {reason.length}/{MAX_CLUB_CHANGE_REASON_LENGTH}
                </span>
              </div>
              <textarea
                id="club-change-reason"
                value={reason}
                maxLength={MAX_CLUB_CHANGE_REASON_LENGTH}
                onChange={(event) => {
                  setReason(event.target.value);
                  if (formError) setFormError(null);
                }}
                aria-invalid={Boolean(formError)}
                aria-describedby={formError ? "club-change-error" : undefined}
                placeholder="Explique brevemente o motivo da troca ou saída..."
                className="min-h-20 w-full rounded-md border border-border/80 bg-background/70 px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>

            {formError && (
              <p
                id="club-change-error"
                role="alert"
                className="font-sans text-xs text-tertiary"
              >
                {formError}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setIsChangeFormOpen(false);
                  setFormError(null);
                }}
                className="h-9 cursor-pointer font-heading text-xs font-bold uppercase tracking-widest text-muted-foreground hover:text-foreground"
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={isMutating}
                className="h-9 cursor-pointer gap-1.5 bg-secondary px-4 font-heading text-xs font-bold uppercase tracking-widest text-secondary-foreground hover:bg-secondary/90 hover:text-secondary-foreground disabled:opacity-60"
              >
                <Send className="size-3.5" aria-hidden="true" />
                <span>
                  {isMutating ? "Enviando..." : "Enviar Solicitação"}
                </span>
              </Button>
            </div>
          </form>
        )}

        <div className="relative z-10 flex flex-col gap-3 border-t border-border/60 pt-5 sm:flex-row sm:items-center sm:justify-between">
          {!pendingChangeRequest ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={hasActiveDraftSession}
              onClick={() => setIsChangeFormOpen((prev) => !prev)}
              className="h-9 cursor-pointer gap-1.5 font-heading text-xs font-bold uppercase tracking-widest text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
            >
              <ArrowLeftRight className="size-3.5" aria-hidden="true" />
              <span>
                {hasActiveDraftSession
                  ? "Troca bloqueada (Draft ativo)"
                  : "Solicitar Troca ou Liberação"}
              </span>
            </Button>
          ) : (
            <div />
          )}

          <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-end">
            <Button
              asChild
              variant="outline"
              className="h-10 cursor-pointer gap-2 border-border/80 bg-card font-heading text-xs font-bold uppercase tracking-widest text-foreground hover:border-secondary/50 hover:text-secondary focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Link href="/app/my-federations">Minhas Federações</Link>
            </Button>

            {/* Regra: A13-07 — oculta /market enquanto draft ao vivo ainda não foi concluído */}
            {!isLiveDraftPending && (
              <Button
                asChild
                variant="outline"
                className="h-10 cursor-pointer gap-2 border-secondary/45 bg-secondary/10 font-heading text-xs font-bold uppercase tracking-widest text-secondary hover:bg-secondary/20 hover:text-secondary focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Link href={`/app/federations/${federationId}/market`}>
                  <Gavel className="size-4" aria-hidden="true" />
                  <span>Mercado &amp; Leilões</span>
                </Link>
              </Button>
            )}

            <Button
              type="button"
              variant="default"
              onClick={() =>
                selectFederation(federationId, { navigateTo: "dashboard" })
              }
              className="h-10 cursor-pointer gap-2 bg-primary px-5 font-heading text-xs font-bold uppercase tracking-widest text-primary-foreground shadow-[0_0_18px_color-mix(in_srgb,var(--primary)_35%,transparent)] hover:bg-primary/90 hover:text-primary-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bento-card"
            >
              <Shield className="size-4" aria-hidden="true" />
              <span>Abrir Painel da Federação</span>
              <ArrowRight className="size-4" aria-hidden="true" />
            </Button>
          </div>
        </div>
      </div>
    </section>

      {/* Regra: FED-MEM-05 (A13-07) — Resultado Oficial permanente acessível a todos os membros sorteados */}
      {(isClubDrawMode || bindingOrigin === "club_draw") &&
        drawRounds.length > 0 && (
          <ClubDrawOfficialResultsCard
            rounds={drawRounds}
            currentMemberId={currentMemberId}
            timezone={timezone}
          />
        )}
    </div>
  );
}
