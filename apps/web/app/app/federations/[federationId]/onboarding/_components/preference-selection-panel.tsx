"use client";

import { useEffect, useId, useState } from "react";
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Clock,
  ListOrdered,
  Lock,
  Send,
  Shield,
  Sparkles,
  Ticket,
  Trash2,
  XCircle,
} from "lucide-react";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@repo/ui/components/ui/avatar";
import { Button } from "@repo/ui/components/ui/button";
import { Checkbox } from "@repo/ui/components/ui/checkbox";
import { Label } from "@repo/ui/components/ui/label";
import { cn } from "@repo/ui/lib/utils";
import { useActiveFederation } from "../../../../../../components/active-federation-provider";
import { formatCompactCurrencyAmount } from "../../../new/finances/_components/finances-types";
import {
  MAX_CLUB_PREFERENCES,
  MAX_PREFERENCE_NOTE_LENGTH,
  evaluateClubEligibility,
  type ClubAssignmentPolicy,
  type ClubPreferenceRequest,
  type OnboardingClub,
  type PreferenceViolation,
  type WaitlistEntry,
} from "../../../_shared/club-assignment";

interface PreferenceSelectionPanelProps {
  federationId: string;
  clubs: readonly OnboardingClub[];
  policy: ClubAssignmentPolicy;
  pendingRequest: ClubPreferenceRequest | null;
  currentUserWaitlistEntry?: WaitlistEntry | null;
  isMutating?: boolean;
  onSubmitRequest: (params: {
    preferredClubIds: string[];
    anyAvailableClub: boolean;
    note: string;
  }) =>
    | Promise<{ ok: boolean; violations?: PreferenceViolation[] }>
    | { ok: boolean; violations?: PreferenceViolation[] }
    | boolean;
  onCancelRequest: () => void;
}

export function PreferenceSelectionPanel({
  federationId,
  clubs,
  policy,
  pendingRequest,
  currentUserWaitlistEntry = null,
  isMutating = false,
  onSubmitRequest,
  onCancelRequest,
}: PreferenceSelectionPanelProps) {
  const { selectFederation } = useActiveFederation();
  const baseId = useId();
  const [preferredClubIds, setPreferredClubIds] = useState<string[]>([]);
  const [anyAvailableClub, setAnyAvailableClub] = useState(
    !policy.allowPreferenceList,
  );
  const [note, setNote] = useState("");
  const [submitViolations, setSubmitViolations] = useState<
    PreferenceViolation[]
  >([]);

  // Remove da bandeja qualquer clube que deixou de ficar vago/elegível após recarga do servidor
  useEffect(() => {
    const eligibleIds = new Set(
      clubs
        .filter(
          (c) =>
            evaluateClubEligibility({
              club: c,
              currentMemberClubId: null,
            }).eligible,
        )
        .map((c) => c.id),
    );
    setPreferredClubIds((current) => {
      const next = current.filter((id) => eligibleIds.has(id));
      return next.length === current.length ? current : next;
    });
  }, [clubs]);

  const clubMap = new Map(clubs.map((club) => [club.id, club]));

  const eligibleVacantClubs = clubs.filter(
    (club) =>
      evaluateClubEligibility({
        club,
        currentMemberClubId: null,
      }).eligible,
  );

  // Se já existe pedido pendente, exibe o rastreador do pedido
  if (pendingRequest) {
    return (
      <section
        aria-label="Solicitação de vínculo em análise"
        className="overflow-hidden rounded-xl border border-quaternary/45 bg-bento-card shadow-xl"
      >
        <div
          aria-hidden="true"
          className="h-1 w-full bg-linear-to-r from-quaternary via-secondary to-transparent"
        />
        <div className="space-y-5 p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1.5">
              <span className="inline-flex items-center gap-1.5 rounded-sm border border-quaternary/40 bg-quaternary/15 px-2.5 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest text-quaternary">
                <Clock className="size-3" aria-hidden="true" />
                <span>Aguardando Aprovação da Comissão</span>
              </span>
              <h2 className="font-heading text-2xl font-black uppercase tracking-tight text-foreground">
                Pedido de Vínculo Registrado
              </h2>
              <p className="font-sans text-xs leading-relaxed text-muted-foreground">
                A comissão organizadora recebeu suas preferências e atribuirá
                seu clube assim que aprovar sua entrada. Enquanto aguarda, você
                pode consultar o mercado e as regras em modo leitura.
              </p>
            </div>
          </div>

          <div className="space-y-2.5 rounded-lg border border-border/70 bg-card/55 p-4">
            <h3 className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              Preferências Enviadas
            </h3>

            {pendingRequest.anyAvailableClub ? (
              <div className="flex items-center gap-2 rounded-md border border-secondary/35 bg-secondary/10 px-3 py-2.5 text-xs text-secondary">
                <Sparkles className="size-4 shrink-0" aria-hidden="true" />
                <span className="font-heading font-bold uppercase">
                  Qualquer clube disponível indicado pela comissão
                </span>
              </div>
            ) : (
              <ol className="space-y-2">
                {pendingRequest.preferredClubIds.map((clubId, index) => {
                  const club = clubMap.get(clubId);
                  return (
                    <li
                      key={clubId}
                      className="flex items-center justify-between gap-3 rounded-md border border-border/60 bg-background/70 px-3 py-2"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="flex size-6 shrink-0 items-center justify-center rounded-sm bg-primary/15 font-heading text-xs font-black text-primary">
                          {index + 1}º
                        </span>
                        <span className="truncate font-heading text-xs font-bold uppercase text-foreground">
                          {club?.name ?? clubId}
                        </span>
                        {club && (
                          <span className="text-[11px] text-muted-foreground">
                            • {club.divisionName}
                          </span>
                        )}
                      </div>
                      {(() => {
                        const isOccupied =
                          !club ||
                          club.managerId !== null ||
                          club.isOccupied === true;
                        const isReserved =
                          !isOccupied && club.isReservedByInvite === true;
                        return (
                          <span
                            className={cn(
                              "rounded-sm border px-2 py-0.5 font-heading text-[9px] font-bold uppercase tracking-widest",
                              isReserved
                                ? "border-quaternary/45 bg-quaternary/12 text-quaternary"
                                : !isOccupied
                                  ? "border-primary/35 bg-primary/10 text-primary"
                                  : "border-destructive/35 bg-destructive/10 text-destructive",
                            )}
                          >
                            {isReserved
                              ? "Reservado"
                              : !isOccupied
                                ? "Livre"
                                : "Ocupado"}
                          </span>
                        );
                      })()}
                    </li>
                  );
                })}
              </ol>
            )}

            {pendingRequest.note && (
              <div className="rounded-md border border-border/50 bg-background/50 px-3 py-2 text-xs text-muted-foreground">
                <span className="block font-heading text-[9px] font-bold uppercase tracking-widest text-muted-foreground">
                  Observação enviada
                </span>
                <p className="mt-0.5 font-sans text-foreground/90">
                  {pendingRequest.note}
                </p>
              </div>
            )}
          </div>

          <div className="flex flex-col gap-2.5 border-t border-border/60 pt-4 sm:flex-row sm:items-center sm:justify-between">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isMutating}
              onClick={onCancelRequest}
              className="h-9 cursor-pointer gap-1.5 border-destructive/40 bg-destructive/5 font-heading text-xs font-bold uppercase tracking-widest text-destructive hover:bg-destructive/15 hover:text-destructive disabled:opacity-60"
            >
              <XCircle className="size-3.5" aria-hidden="true" />
              <span>
                {isMutating ? "Cancelando..." : "Cancelar e Alterar Pedido"}
              </span>
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                selectFederation(federationId, { navigateTo: "dashboard" })
              }
              className="h-9 cursor-pointer gap-1.5 border-secondary/45 bg-secondary/10 font-heading text-xs font-bold uppercase tracking-widest text-secondary hover:bg-secondary hover:text-secondary-foreground"
            >
              <span>Abrir Painel da Federação (Leitura)</span>
            </Button>
          </div>
        </div>
      </section>
    );
  }

  const toggleClubPreference = (clubId: string) => {
    setAnyAvailableClub(false);
    setPreferredClubIds((current) => {
      if (current.includes(clubId)) {
        return current.filter((id) => id !== clubId);
      }
      if (current.length >= MAX_CLUB_PREFERENCES) {
        return current;
      }
      return [...current, clubId];
    });
  };

  const movePreference = (index: number, delta: -1 | 1) => {
    setPreferredClubIds((current) => {
      const targetIndex = index + delta;
      if (targetIndex < 0 || targetIndex >= current.length) return current;
      const next = [...current];
      const temp = next[index]!;
      next[index] = next[targetIndex]!;
      next[targetIndex] = temp;
      return next;
    });
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (isMutating) return;
    setSubmitViolations([]);
    const res = await onSubmitRequest({
      preferredClubIds: anyAvailableClub ? [] : preferredClubIds,
      anyAvailableClub: !policy.allowPreferenceList || anyAvailableClub,
      note,
    });
    const ok = typeof res === "boolean" ? res : res.ok;
    if (ok) {
      setPreferredClubIds([]);
      setNote("");
      setSubmitViolations([]);
    } else if (typeof res !== "boolean" && res.violations?.length) {
      setSubmitViolations(res.violations);
    }
  };

  const isInWaitlist = currentUserWaitlistEntry !== null;
  const canSubmit =
    !isInWaitlist &&
    (!policy.allowPreferenceList ||
      anyAvailableClub ||
      preferredClubIds.length > 0);

  return (
    <form
      onSubmit={handleSubmit}
      aria-label="Solicitação de vínculo com preferências de clube"
      className="flex flex-col gap-5"
    >
      {/* Cabeçalho explicativo + Bandeja de preferências */}
      <div className="space-y-4 rounded-xl border border-border/70 bg-bento-card p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <h2 className="flex items-center gap-2 font-heading text-lg font-black uppercase tracking-tight text-foreground">
              <ListOrdered className="size-4 text-primary" aria-hidden="true" />
              <span>
                {policy.allowPreferenceList
                  ? "Indique até 3 Clubes em Ordem de Preferência"
                  : "Solicitar Atribuição de Clube pela Comissão"}
              </span>
            </h2>
            <p className="font-sans text-xs leading-relaxed text-muted-foreground">
              {policy.allowPreferenceList
                ? "Selecione suas opções abaixo na ordem desejada (1ª, 2ª e 3ª) ou marque que aceita qualquer clube livre. O organizador confirmará qual clube será vinculado à sua conta."
                : "Nesta federação, os organizadores vinculam o clube diretamente após aprovar sua entrada."}
            </p>
          </div>

          {policy.allowPreferenceList && (
            <span className="rounded-sm border border-primary/35 bg-primary/10 px-2.5 py-1 font-heading text-[10px] font-bold uppercase tracking-widest text-primary tabular-nums">
              {anyAvailableClub
                ? "Qualquer clube"
                : `${preferredClubIds.length}/${MAX_CLUB_PREFERENCES} selecionados`}
            </span>
          )}
        </div>

        {policy.allowPreferenceList && (
          <>
            {/* Lista ordenada de preferências */}
            {!anyAvailableClub && preferredClubIds.length > 0 && (
              <div className="space-y-2 rounded-lg border border-primary/30 bg-primary/5 p-3.5">
                <p className="font-heading text-[10px] font-bold uppercase tracking-widest text-primary">
                  Sua Ordem de Preferência
                </p>
                <ol className="space-y-2">
                  {preferredClubIds.map((clubId, index) => {
                    const club = clubMap.get(clubId);
                    if (!club) return null;
                    return (
                      <li
                        key={clubId}
                        className="flex items-center justify-between gap-2 rounded-md border border-border/70 bg-card/85 px-3 py-2"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span className="flex size-6 shrink-0 items-center justify-center rounded-sm bg-primary font-heading text-xs font-black text-primary-foreground">
                            {index + 1}º
                          </span>
                          <span className="truncate font-heading text-xs font-bold uppercase text-foreground">
                            {club.name}
                          </span>
                          <span className="hidden text-[11px] text-muted-foreground sm:inline">
                            • {club.divisionName}
                          </span>
                        </div>

                        <div className="flex items-center gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            disabled={index === 0}
                            onClick={() => movePreference(index, -1)}
                            aria-label={`Subir ${club.name} na preferência`}
                            className="size-7 cursor-pointer"
                          >
                            <ArrowUp className="size-3.5" aria-hidden="true" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            disabled={index === preferredClubIds.length - 1}
                            onClick={() => movePreference(index, 1)}
                            aria-label={`Descer ${club.name} na preferência`}
                            className="size-7 cursor-pointer"
                          >
                            <ArrowDown
                              className="size-3.5"
                              aria-hidden="true"
                            />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => toggleClubPreference(clubId)}
                            aria-label={`Remover ${club.name} das preferências`}
                            className="size-7 cursor-pointer text-muted-foreground hover:text-destructive"
                          >
                            <Trash2 className="size-3.5" aria-hidden="true" />
                          </Button>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              </div>
            )}

            <label
              htmlFor={`${baseId}-any-club`}
              className={cn(
                "flex cursor-pointer items-center gap-3 rounded-lg border px-3.5 py-3 transition-colors",
                anyAvailableClub
                  ? "border-secondary/45 bg-secondary/10"
                  : "border-border/70 bg-card/50 hover:border-border",
              )}
            >
              <Checkbox
                id={`${baseId}-any-club`}
                checked={anyAvailableClub}
                onCheckedChange={(checked) => {
                  const next = checked === true;
                  setAnyAvailableClub(next);
                  if (next) {
                    setPreferredClubIds([]);
                  }
                }}
              />
              <span className="space-y-0.5">
                <span className="block font-heading text-xs font-black uppercase tracking-wide text-foreground">
                  Aceito qualquer clube disponível
                </span>
                <span className="block font-sans text-xs text-muted-foreground">
                  Acelera a aprovação: a comissão pode vincular você diretamente
                  à vaga aberta mais adequada.
                </span>
              </span>
            </label>
          </>
        )}

        {/* Observação para a comissão */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <Label
              htmlFor={`${baseId}-note`}
              className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground"
            >
              Mensagem para a Comissão (Opcional)
            </Label>
            <span className="font-mono text-[10px] text-muted-foreground tabular-nums">
              {note.length}/{MAX_PREFERENCE_NOTE_LENGTH}
            </span>
          </div>
          <textarea
            id={`${baseId}-note`}
            rows={2}
            maxLength={MAX_PREFERENCE_NOTE_LENGTH}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Ex.: Horários em que costumo jogar, servidor (PES6J/Radmin), conexão cabeada..."
            className="w-full rounded-md border border-border/80 bg-card/80 px-3 py-2 text-sm text-foreground shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          />
        </div>

        {submitViolations.length > 0 && (
          <div
            role="alert"
            className="space-y-1 rounded-lg border border-tertiary/45 bg-tertiary/10 p-3 text-xs text-tertiary"
          >
            <div className="flex items-center gap-1.5 font-heading text-[11px] font-bold uppercase tracking-widest">
              <AlertCircle className="size-3.5 shrink-0" aria-hidden="true" />
              <span>Revise sua solicitação</span>
            </div>
            <ul className="list-disc space-y-0.5 pl-4 font-sans">
              {submitViolations.map((violation, index) => (
                <li key={`${violation.code}-${index}`}>{violation.message}</li>
              ))}
            </ul>
          </div>
        )}

        {isInWaitlist && (
          <div
            role="status"
            className="flex items-start gap-2 rounded-lg border border-quaternary/45 bg-quaternary/10 p-3 text-xs text-quaternary"
          >
            <Clock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <p className="font-sans leading-relaxed">
              Você está atualmente na{" "}
              <strong className="font-heading uppercase">
                Fila de Espera FIFO (#{currentUserWaitlistEntry.position})
              </strong>
              . Saia da fila no painel lateral caso prefira enviar uma lista de
              preferências para a comissão.
            </p>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/50 pt-3">
          <p className="font-sans text-xs text-muted-foreground">
            {eligibleVacantClubs.length === 0
              ? "Sem clubes elegíveis vagos no momento — use a Fila de Espera ao lado."
              : `${eligibleVacantClubs.length} clube(s) elegíveis disponíveis para indicação.`}
          </p>
          <Button
            type="submit"
            disabled={isMutating || !canSubmit || eligibleVacantClubs.length === 0}
            className="h-10 cursor-pointer gap-2 bg-primary px-5 font-heading text-xs font-bold uppercase tracking-widest text-primary-foreground shadow-[0_0_16px_color-mix(in_srgb,var(--primary)_30%,transparent)] hover:bg-primary/90 hover:text-primary-foreground disabled:opacity-60"
          >
            <Send className="size-3.5" aria-hidden="true" />
            <span>
              {isMutating ? "Enviando..." : "Enviar Solicitação de Vínculo"}
            </span>
          </Button>
        </div>
      </div>

      {/* Grade clicável para selecionar preferências */}
      {policy.allowPreferenceList && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {clubs.map((club) => {
            const eligibility = evaluateClubEligibility({
              club,
              currentMemberClubId: null,
            });
            const rankIndex = preferredClubIds.indexOf(club.id);
            const isSelected = rankIndex !== -1;
            const reachedLimit =
              !isSelected && preferredClubIds.length >= MAX_CLUB_PREFERENCES;
            const disabled = !eligibility.eligible || reachedLimit;

            return (
              <button
                key={club.id}
                type="button"
                disabled={disabled}
                aria-pressed={isSelected}
                onClick={() => toggleClubPreference(club.id)}
                className={cn(
                  "flex items-center justify-between gap-3 rounded-xl border p-3.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  isSelected
                    ? "cursor-pointer border-primary bg-primary/10"
                    : eligibility.eligible && !reachedLimit
                      ? "cursor-pointer border-border/70 bg-bento-card hover:border-primary/45"
                      : "cursor-not-allowed border-border/45 bg-bento-card/60 opacity-65",
                )}
              >
                <div className="flex min-w-0 items-center gap-3">
                  <Avatar className="size-10 shrink-0 rounded-lg border border-border/70 bg-card">
                    {club.logoUrl && (
                      <AvatarImage
                        src={club.logoUrl}
                        alt={`Escudo de ${club.name}`}
                        className="object-contain p-1"
                      />
                    )}
                    <AvatarFallback className="rounded-lg bg-card font-heading text-xs font-black uppercase text-foreground">
                      {club.abbreviation}
                    </AvatarFallback>
                  </Avatar>

                  <div className="min-w-0">
                    <p className="truncate font-heading text-sm font-black uppercase text-foreground">
                      {club.name}
                    </p>
                    <p className="font-sans text-[11px] text-muted-foreground tabular-nums">
                      {club.divisionName} •{" "}
                      {club.isBudgetMasked
                        ? "Caixa oculto"
                        : formatCompactCurrencyAmount(
                            club.budget,
                            club.currencySymbol,
                          )}
                    </p>
                  </div>
                </div>

                {isSelected ? (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-sm bg-primary px-2 py-1 font-heading text-[10px] font-black uppercase tracking-widest text-primary-foreground">
                    <CheckCircle2 className="size-3" aria-hidden="true" />
                    <span>{rankIndex + 1}ª Opção</span>
                  </span>
                ) : !eligibility.eligible ? (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-sm border border-border bg-muted/60 px-2 py-0.5 font-heading text-[9px] font-bold uppercase tracking-widest text-muted-foreground">
                    {eligibility.reasonCode === "CLUB_RESERVED_BY_INVITE" ? (
                      <>
                        <Ticket className="size-3 text-quaternary" aria-hidden="true" />
                        <span className="text-quaternary">Reservado</span>
                      </>
                    ) : (
                      <>
                        <Lock className="size-3" aria-hidden="true" />
                        <span>
                          {club.managerId !== null || club.isOccupied
                            ? "Ocupado"
                            : "Indisponível"}
                        </span>
                      </>
                    )}
                  </span>
                ) : (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-sm border border-border/70 bg-card px-2 py-0.5 font-heading text-[9px] font-bold uppercase tracking-widest text-muted-foreground">
                    <Shield className="size-3" aria-hidden="true" />
                    <span>Selecionar</span>
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </form>
  );
}
