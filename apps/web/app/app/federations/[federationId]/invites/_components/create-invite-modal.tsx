"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  AlertCircle,
  Clock,
  Crown,
  KeyRound,
  Lock,
  Shield,
  Ticket,
  Users,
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
import { Label } from "@repo/ui/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@repo/ui/components/ui/select";
import { Switch } from "@repo/ui/components/ui/switch";
import { cn } from "@repo/ui/lib/utils";
import type { OnboardingClub } from "../../../_shared/club-assignment";
import {
  INVITE_EXPIRATION_PRESETS,
  INVITE_KIND_DESCRIPTIONS,
  INVITE_KIND_LABELS,
  INVITE_ROLE_LABELS,
  MAX_INVITE_LABEL_LENGTH,
  MAX_INVITE_MAX_USES,
  type CreateInviteInput,
  type CreateInviteViolation,
  type FederationInvite,
  type FederationInviteKind,
  type FederationInviteRole,
} from "../../../_shared/federation-invites";

interface CreateInviteModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  federationName: string;
  vacantClubs: readonly OnboardingClub[];
  clubsWithActiveInviteIds: ReadonlySet<string>;
  isSubmitting?: boolean;
  onCreateInvite: (
    input: CreateInviteInput,
  ) =>
    | Promise<
        | { ok: true; invite: FederationInvite }
        | { ok: false; violations: CreateInviteViolation[] }
      >
    | { ok: true; invite: FederationInvite }
    | { ok: false; violations: CreateInviteViolation[] };
}

const INVITE_KINDS: ReadonlyArray<{
  kind: FederationInviteKind;
  shortLabel: string;
  icon: typeof Users;
}> = [
  { kind: "general", shortLabel: "Geral", icon: Users },
  { kind: "club_locked", shortLabel: "Clube Direto", icon: Shield },
  { kind: "staff", shortLabel: "Staff / Comissão", icon: Crown },
];

const STAFF_ROLES: ReadonlyArray<{
  role: Extract<FederationInviteRole, "commissioner" | "admin">;
  description: string;
}> = [
  {
    role: "commissioner",
    description:
      "Arbitra resultados, acompanha disciplina e apoia a comissão sem ocupar clube.",
  },
  {
    role: "admin",
    description:
      "Gerencia convites, atribuições de clubes e operações da temporada sem ocupar clube.",
  },
];

export function CreateInviteModal({
  open,
  onOpenChange,
  federationName,
  vacantClubs,
  clubsWithActiveInviteIds,
  isSubmitting = false,
  onCreateInvite,
}: CreateInviteModalProps) {
  const firstEligibleVacantClub =
    vacantClubs.find((club) => !clubsWithActiveInviteIds.has(club.id)) ?? null;

  const [kind, setKind] = useState<FederationInviteKind>("general");
  const [label, setLabel] = useState("");
  const [isLabelAutoFilled, setIsLabelAutoFilled] = useState(false);
  const [targetClubId, setTargetClubId] = useState<string>(
    firstEligibleVacantClub?.id ?? "",
  );
  const [staffRole, setStaffRole] = useState<"commissioner" | "admin">(
    "commissioner",
  );
  const [isUnlimitedUses, setIsUnlimitedUses] = useState(true);
  const [maxUsesInput, setMaxUsesInput] = useState("10");
  const [expiresInHours, setExpiresInHours] = useState<number | null>(72);
  const [violations, setViolations] = useState<CreateInviteViolation[]>([]);
  const prevOpenRef = useRef(false);
  const firstEligibleClubIdRef = useRef(firstEligibleVacantClub?.id ?? "");
  firstEligibleClubIdRef.current = firstEligibleVacantClub?.id ?? "";

  const resetFormState = (defaultClubId: string) => {
    setKind("general");
    setLabel("");
    setIsLabelAutoFilled(false);
    setTargetClubId(defaultClubId);
    setStaffRole("commissioner");
    setIsUnlimitedUses(true);
    setMaxUsesInput("10");
    setExpiresInHours(72);
    setViolations([]);
  };

  // Regra: A12-13 — reseta o formulário apenas na transição fechado -> aberto, sem apagar digitação se `vacantClubs` atualizar
  useEffect(() => {
    if (open && !prevOpenRef.current) {
      resetFormState(firstEligibleClubIdRef.current);
    }
    prevOpenRef.current = open;
  }, [open]);

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      resetFormState(firstEligibleClubIdRef.current);
    }
    onOpenChange(nextOpen);
  };

  const handleKindChange = (nextKind: FederationInviteKind) => {
    setKind(nextKind);
    setViolations([]);

    const canAutofillLabel = !label.trim() || isLabelAutoFilled;

    if (nextKind === "club_locked") {
      const preferredClub =
        vacantClubs.find(
          (club) =>
            club.id === targetClubId && !clubsWithActiveInviteIds.has(club.id),
        ) ?? firstEligibleVacantClub;
      if (preferredClub) {
        setTargetClubId(preferredClub.id);
        if (canAutofillLabel) {
          setLabel(
            `Reposição Direta — ${preferredClub.name}`.slice(
              0,
              MAX_INVITE_LABEL_LENGTH,
            ),
          );
          setIsLabelAutoFilled(true);
        }
      }
    } else if (nextKind === "staff") {
      if (canAutofillLabel) {
        setLabel("Convite Comissão & Arbitragem");
        setIsLabelAutoFilled(true);
      }
    } else if (isLabelAutoFilled) {
      setLabel("");
      setIsLabelAutoFilled(false);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;

    const trimmedMaxUses = maxUsesInput.trim();
    const parsedMaxUses =
      kind === "club_locked"
        ? 1
        : isUnlimitedUses
          ? null
          : /^\d+$/.test(trimmedMaxUses)
            ? Number(trimmedMaxUses)
            : Number.NaN;

    const input: CreateInviteInput = {
      kind,
      label: label.trim(),
      targetRole: kind === "staff" ? staffRole : "member",
      targetClubId: kind === "club_locked" ? targetClubId || null : null,
      maxUses:
        parsedMaxUses !== null && Number.isNaN(parsedMaxUses)
          ? 0
          : parsedMaxUses,
      expiresInHours,
    };

    const result = await onCreateInvite(input);
    if (!result.ok) {
      setViolations(result.violations);
      if (typeof document !== "undefined") {
        const firstField = result.violations[0]?.field;
        const focusTargetId =
          firstField === "label"
            ? "invite-label-input"
            : firstField === "targetClubId"
              ? "invite-target-club"
              : firstField === "maxUses"
                ? "invite-max-uses"
                : null;
        if (focusTargetId) {
          document.getElementById(focusTargetId)?.focus();
        }
      }
      return;
    }

    resetFormState(firstEligibleVacantClub?.id ?? "");
  };

  const labelError = violations.find((v) => v.field === "label");
  const clubError = violations.find((v) => v.field === "targetClubId");
  const maxUsesError = violations.find((v) => v.field === "maxUses");

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="flex max-h-[90vh] w-[calc(100vw-2rem)] max-w-xl flex-col gap-0 overflow-hidden border border-border bg-bento-card p-0 shadow-2xl motion-reduce:data-[state=open]:animate-none motion-reduce:data-[state=closed]:animate-none sm:rounded-lg">
        <div
          aria-hidden="true"
          className="h-1 w-full shrink-0 bg-linear-to-r from-primary via-secondary to-transparent"
        />

        <form
          onSubmit={handleSubmit}
          className="flex-1 space-y-5 overflow-y-auto p-6"
          noValidate
        >
          <DialogHeader className="space-y-2 text-left">
            <div className="flex w-fit items-center gap-1.5 rounded-sm border border-primary/35 bg-primary/10 px-2 py-0.5">
              <Ticket className="size-3.5 text-primary" aria-hidden="true" />
              <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-primary">
                Novo Convite de Acesso
              </span>
            </div>
            <DialogTitle className="font-heading text-2xl font-black uppercase tracking-tight text-foreground">
              Gerar Convite
            </DialogTitle>
            <DialogDescription className="font-sans text-xs text-muted-foreground">
              Emita um código e link compartilhável para{" "}
              <strong className="font-semibold text-foreground">
                {federationName}
              </strong>
              . Você poderá revogar ou rotacionar a qualquer momento.
            </DialogDescription>
          </DialogHeader>

          {/* Seletor de tipo de convite */}
          <fieldset className="space-y-2">
            <legend className="font-heading text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
              Tipo de Convite
            </legend>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {INVITE_KINDS.map(({ kind: itemKind, shortLabel, icon: Icon }) => {
                const isSelected = kind === itemKind;
                return (
                  <button
                    key={itemKind}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => handleKindChange(itemKind)}
                    className={cn(
                      "flex cursor-pointer flex-col items-start gap-1.5 rounded-lg border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bento-card",
                      isSelected
                        ? "border-primary/60 bg-primary/12 text-foreground"
                        : "border-border/70 bg-card/50 text-muted-foreground hover:border-border hover:bg-card hover:text-foreground",
                    )}
                  >
                    <span className="flex items-center gap-1.5 font-heading text-xs font-bold uppercase tracking-wider">
                      <Icon
                        className={cn(
                          "size-3.5 shrink-0",
                          isSelected ? "text-primary" : "text-muted-foreground",
                        )}
                        aria-hidden="true"
                      />
                      <span>{shortLabel}</span>
                    </span>
                    <span className="font-sans text-[11px] leading-snug text-muted-foreground">
                      {itemKind === "general"
                        ? "Segue regra da federação"
                        : itemKind === "club_locked"
                          ? "Reserva 1 clube vago"
                          : "Sem ocupar clube"}
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="rounded-md border border-border/60 bg-background/50 px-3 py-2 font-sans text-xs leading-relaxed text-muted-foreground">
              <strong className="font-heading uppercase text-foreground">
                {INVITE_KIND_LABELS[kind]}:
              </strong>{" "}
              {INVITE_KIND_DESCRIPTIONS[kind]}
            </p>
          </fieldset>

          {/* Identificação / rótulo */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <Label
                htmlFor="invite-label-input"
                className="font-heading text-[11px] font-bold uppercase tracking-widest text-muted-foreground"
              >
                Rótulo Interno
              </Label>
              <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                {label.length}/{MAX_INVITE_LABEL_LENGTH}
              </span>
            </div>
            <Input
              id="invite-label-input"
              type="text"
              value={label}
              maxLength={MAX_INVITE_LABEL_LENGTH}
              onChange={(event) => {
                setLabel(event.target.value);
                setIsLabelAutoFilled(false);
                if (violations.length > 0) setViolations([]);
              }}
              placeholder={
                kind === "club_locked"
                  ? "Ex.: Reposição Direta — AC Milan"
                  : kind === "staff"
                    ? "Ex.: Arbitragem & Tribunal Disciplinar"
                    : "Ex.: Lote Discord — Temporada 04"
              }
              aria-required="true"
              aria-invalid={Boolean(labelError)}
              aria-describedby={labelError ? "invite-label-error" : undefined}
              className="h-10 border-border/80 bg-background/80 text-base text-foreground placeholder:text-muted-foreground/70 md:text-sm"
            />
            {labelError && (
              <p
                id="invite-label-error"
                role="alert"
                className="font-sans text-xs text-tertiary"
              >
                {labelError.message}
              </p>
            )}
          </div>

          {/* Seleção de clube (quando club_locked) */}
          {kind === "club_locked" && (
            <div className="space-y-2 rounded-lg border border-secondary/35 bg-secondary/8 p-3.5">
              <Label
                htmlFor="invite-target-club"
                className="flex items-center gap-1.5 font-heading text-[11px] font-bold uppercase tracking-widest text-secondary"
              >
                <Shield className="size-3.5" aria-hidden="true" />
                <span>Clube Vago Vinculado</span>
              </Label>

              {vacantClubs.length === 0 ? (
                <p className="font-sans text-xs text-tertiary">
                  Não há clubes vagos disponíveis nesta federação no momento.
                </p>
              ) : (
                <Select
                  value={targetClubId}
                  onValueChange={(nextClubId) => {
                    setTargetClubId(nextClubId);
                    setViolations([]);
                    // Regra: A12-13 — atualiza o rótulo auto-preenchido ao trocar o clube alvo
                    if (isLabelAutoFilled || !label.trim()) {
                      const nextClub = vacantClubs.find(
                        (item) => item.id === nextClubId,
                      );
                      if (nextClub) {
                        setLabel(
                          `Reposição Direta — ${nextClub.name}`.slice(
                            0,
                            MAX_INVITE_LABEL_LENGTH,
                          ),
                        );
                        setIsLabelAutoFilled(true);
                      }
                    }
                  }}
                >
                  <SelectTrigger
                    id="invite-target-club"
                    aria-label="Selecionar clube vago vinculado"
                    aria-required="true"
                    aria-invalid={Boolean(clubError)}
                    aria-describedby={
                      clubError ? "invite-club-error" : undefined
                    }
                    className="h-10 w-full border-border/80 bg-background font-sans text-base text-foreground md:text-sm"
                  >
                    <SelectValue placeholder="Selecione um clube vago..." />
                  </SelectTrigger>
                  <SelectContent>
                    {vacantClubs.map((club) => {
                      const hasActiveInvite = clubsWithActiveInviteIds.has(
                        club.id,
                      );
                      return (
                        <SelectItem
                          key={club.id}
                          value={club.id}
                          disabled={hasActiveInvite}
                        >
                          {club.name} ({club.divisionName})
                          {hasActiveInvite ? " — já possui convite ativo" : ""}
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>
              )}

              {clubError && (
                <p
                  id="invite-club-error"
                  role="alert"
                  className="font-sans text-xs text-tertiary"
                >
                  {clubError.message}
                </p>
              )}

              <div className="flex items-start gap-2 rounded-md border border-border/60 bg-background/60 px-2.5 py-2 text-[11px] text-muted-foreground">
                <Lock
                  className="mt-0.5 size-3.5 shrink-0 text-secondary"
                  aria-hidden="true"
                />
                <span className="font-sans leading-relaxed">
                  Uso único garantido (1 resgate). Ao aceitar, o técnico assume
                  o clube imediatamente e a economia é descongelada.
                </span>
              </div>
            </div>
          )}

          {/* Seleção de papel (quando staff) */}
          {kind === "staff" && (
            <fieldset className="space-y-2 rounded-lg border border-quaternary/35 bg-quaternary/8 p-3.5">
              <legend className="flex items-center gap-1.5 px-1 font-heading text-[11px] font-bold uppercase tracking-widest text-quaternary">
                <Crown className="size-3.5" aria-hidden="true" />
                <span>Cargo Concedido no Resgate</span>
              </legend>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {STAFF_ROLES.map(({ role, description }) => {
                  const selected = staffRole === role;
                  return (
                    <button
                      key={role}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setStaffRole(role)}
                      className={cn(
                        "flex cursor-pointer flex-col items-start gap-1 rounded-md border p-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        selected
                          ? "border-quaternary/70 bg-quaternary/15 text-foreground"
                          : "border-border/70 bg-background/60 text-muted-foreground hover:text-foreground",
                      )}
                    >
                      <span className="font-heading text-xs font-bold uppercase tracking-wider text-foreground">
                        {INVITE_ROLE_LABELS[role]}
                      </span>
                      <span className="font-sans text-[11px] leading-snug text-muted-foreground">
                        {description}
                      </span>
                    </button>
                  );
                })}
              </div>
            </fieldset>
          )}

          {/* Limite de usos + Validade */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-2 rounded-lg border border-border/70 bg-card/45 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-heading text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
                  Limite de Usos
                </span>
                {kind === "club_locked" ? (
                  <span className="rounded-sm border border-secondary/40 bg-secondary/10 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-secondary">
                    1 uso fixo
                  </span>
                ) : (
                  <div className="flex items-center gap-2">
                    <Label
                      htmlFor="invite-unlimited-switch"
                      className="cursor-pointer font-sans text-[11px] font-normal text-muted-foreground"
                    >
                      Ilimitado
                    </Label>
                    <Switch
                      id="invite-unlimited-switch"
                      checked={isUnlimitedUses}
                      onCheckedChange={setIsUnlimitedUses}
                    />
                  </div>
                )}
              </div>

              {kind !== "club_locked" && !isUnlimitedUses ? (
                <div className="space-y-1">
                  <Input
                    id="invite-max-uses"
                    type="number"
                    min={1}
                    max={MAX_INVITE_MAX_USES}
                    value={maxUsesInput}
                    onChange={(event) => {
                      setMaxUsesInput(event.target.value);
                      if (violations.length > 0) setViolations([]);
                    }}
                    aria-label="Número máximo de usos"
                    aria-invalid={Boolean(maxUsesError)}
                    aria-describedby={
                      maxUsesError ? "invite-max-uses-error" : undefined
                    }
                    className="h-9 border-border/80 bg-background/80 font-mono text-base tabular-nums md:text-sm"
                  />
                  {maxUsesError && (
                    <p
                      id="invite-max-uses-error"
                      role="alert"
                      className="font-sans text-xs text-tertiary"
                    >
                      {maxUsesError.message}
                    </p>
                  )}
                </div>
              ) : (
                <p className="font-sans text-[11px] leading-relaxed text-muted-foreground">
                  {kind === "club_locked"
                    ? "Convites diretos de clube expiram automaticamente após o primeiro resgate."
                    : "Qualquer técnico com o código pode entrar enquanto o convite estiver ativo."}
                </p>
              )}
            </div>

            <fieldset className="space-y-2 rounded-lg border border-border/70 bg-card/45 p-3">
              <legend className="flex items-center gap-1.5 font-heading text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
                <Clock className="size-3.5 text-primary" aria-hidden="true" />
                <span>Validade</span>
              </legend>
              <div className="flex flex-wrap gap-1.5">
                {INVITE_EXPIRATION_PRESETS.map((preset) => {
                  const selected = expiresInHours === preset.hours;
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setExpiresInHours(preset.hours)}
                      className={cn(
                        "cursor-pointer rounded-md border px-2.5 py-1 font-heading text-[11px] font-bold uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        selected
                          ? "border-primary/60 bg-primary/15 text-primary"
                          : "border-border/70 bg-background/60 text-muted-foreground hover:text-foreground",
                      )}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          </div>

          {/* Lista consolidada de violações quando houver múltiplos erros */}
          {violations.length > 0 && (
            <div
              role="alert"
              className="space-y-1.5 rounded-lg border border-tertiary/45 bg-tertiary/10 p-3 text-xs text-tertiary"
            >
              <div className="flex items-center gap-1.5 font-heading text-[11px] font-bold uppercase tracking-widest">
                <AlertCircle className="size-3.5 shrink-0" aria-hidden="true" />
                <span>Ajuste os campos abaixo antes de emitir</span>
              </div>
              <ul className="list-disc space-y-0.5 pl-4 font-sans">
                {violations.map((violation) => (
                  <li key={`${violation.field}-${violation.code}`}>
                    {violation.message}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <DialogFooter className="flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end sm:space-x-0">
            <DialogClose asChild>
              <Button
                type="button"
                variant="outline"
                className="h-10 cursor-pointer border-border/80 bg-background/70 font-heading text-xs font-bold uppercase tracking-widest text-foreground hover:bg-card hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bento-card"
              >
                Cancelar
              </Button>
            </DialogClose>

            <Button
              type="submit"
              variant="default"
              disabled={isSubmitting}
              className="h-10 cursor-pointer gap-2 bg-primary px-5 font-heading text-xs font-bold uppercase tracking-widest text-primary-foreground shadow-[0_0_16px_color-mix(in_srgb,var(--primary)_35%,transparent)] hover:bg-primary/90 hover:text-primary-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bento-card disabled:opacity-60"
            >
              <KeyRound className="size-4" aria-hidden="true" />
              <span>{isSubmitting ? "Emitindo..." : "Emitir Convite"}</span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
