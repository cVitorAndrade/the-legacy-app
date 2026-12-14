"use client";

import { type FormEvent, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Dices,
  Fingerprint,
  Layers,
  Lock,
  RefreshCw,
  Shield,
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
import { cn } from "@repo/ui/lib/utils";
import {
  MAX_CLUB_DRAW_SEED_LENGTH,
  type ClubAssignmentPolicy,
  type ClubDrawParticipant,
  type ClubDrawSimulationResult,
  type OnboardingClub,
  type OnboardingDivision,
} from "../../../_shared/club-assignment";

interface ClubDrawLobbyProps {
  clubs: readonly OnboardingClub[];
  divisions: readonly OnboardingDivision[];
  policy: ClubAssignmentPolicy;
  participants: readonly ClubDrawParticipant[];
  currentUserId: string;
  drawSeed: string;
  simulation: ClubDrawSimulationResult | null;
  isDrawLocked: boolean;
  isAdminViewer: boolean;
  canCheckIn?: boolean;
  isMutating?: boolean;
  onToggleCheckIn: () => void;
  onApplySeed: (seed: string) => void;
  onRerollSeed: () => void;
  onLockDraw: () => void;
}

export function ClubDrawLobby({
  clubs,
  divisions,
  policy,
  participants,
  currentUserId,
  drawSeed,
  simulation,
  isDrawLocked,
  isAdminViewer,
  canCheckIn = true,
  isMutating = false,
  onToggleCheckIn,
  onApplySeed,
  onRerollSeed,
  onLockDraw,
}: ClubDrawLobbyProps) {
  const [seedInput, setSeedInput] = useState(drawSeed);
  const [seedCopied, setSeedCopied] = useState(false);
  const [isConfirmLockOpen, setIsConfirmLockOpen] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setSeedInput(drawSeed);
  }, [drawSeed]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const currentParticipant = participants.find(
    (p) => p.memberId === currentUserId,
  );
  const isCurrentUserCheckedIn = currentParticipant?.checkedIn ?? false;
  const checkedInCount = participants.filter((p) => p.checkedIn).length;
  const vacantClubs = clubs.filter((club) => club.managerId === null);
  const targetSlots = Math.max(vacantClubs.length, checkedInCount);

  const handleSeedSubmit = (event: FormEvent) => {
    event.preventDefault();
    onApplySeed(seedInput);
  };

  const handleCopySeed = async () => {
    try {
      await navigator.clipboard.writeText(drawSeed);
      setSeedCopied(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => setSeedCopied(false), 1800);
    } catch {
      // Ignora erro de clipboard
    }
  };

  return (
    <section
      aria-label="Lobby de pré-temporada e sorteio de clubes"
      className="flex flex-col gap-5"
    >
      {/* Card principal de check-in no Lobby */}
      <div className="overflow-hidden rounded-xl border border-primary/35 bg-bento-card shadow-xl">
        <div
          aria-hidden="true"
          className="h-1 w-full bg-linear-to-r from-primary via-secondary to-transparent"
        />

        <div className="space-y-5 p-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-sm border border-primary/40 bg-primary/15 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest text-primary">
                  <Dices className="size-3" aria-hidden="true" />
                  <span>Lobby de Pré-Temporada</span>
                </span>
                {divisions.length > 1 && policy.respectDivisionsOnDraw && (
                  <span className="inline-flex items-center gap-1 rounded-sm border border-secondary/35 bg-secondary/10 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest text-secondary">
                    <Layers className="size-3" aria-hidden="true" />
                    <span>Potes por Divisão</span>
                  </span>
                )}
              </div>
              <h2 className="font-heading text-2xl font-black uppercase tracking-tight text-foreground">
                Sorteio Oficial de Clubes
              </h2>
              <p className="font-sans text-xs leading-relaxed text-muted-foreground">
                Todos os técnicos confirmados no lobby entram no sorteio
                reproduzível por seed. Ninguém escolhe na corrida — justiça
                total desde a pré-temporada.
              </p>
            </div>

            {!isDrawLocked && canCheckIn && (
              <Button
                type="button"
                disabled={isMutating}
                onClick={onToggleCheckIn}
                className={cn(
                  "h-10 shrink-0 cursor-pointer gap-2 px-5 font-heading text-xs font-bold uppercase tracking-widest focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bento-card disabled:opacity-60",
                  isCurrentUserCheckedIn
                    ? "border border-primary/45 bg-primary/15 text-primary hover:bg-primary/25 hover:text-primary"
                    : "bg-primary text-primary-foreground shadow-[0_0_16px_color-mix(in_srgb,var(--primary)_35%,transparent)] hover:bg-primary/90 hover:text-primary-foreground",
                )}
              >
                <CheckCircle2 className="size-4" aria-hidden="true" />
                <span>
                  {isMutating
                    ? "Atualizando..."
                    : isCurrentUserCheckedIn
                      ? "Presença Confirmada (Sair)"
                      : "Confirmar Presença no Lobby"}
                </span>
              </Button>
            )}
          </div>

          {/* Barra de prontidão do lobby */}
          <div className="space-y-2 rounded-lg border border-border/70 bg-card/55 p-3.5 tabular-nums">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="flex items-center gap-1.5 font-heading font-bold uppercase tracking-wider text-muted-foreground">
                <Users className="size-3.5 text-primary" aria-hidden="true" />
                <span>Técnicos Confirmados no Sorteio</span>
              </span>
              <span className="font-heading font-black text-foreground">
                {checkedInCount} / {targetSlots} prontos
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary transition-transform motion-reduce:transition-none duration-300 origin-left"
                style={{
                  transform: `scaleX(${targetSlots > 0 ? Math.min(1, checkedInCount / targetSlots) : 0})`,
                }}
              />
            </div>

            <div className="flex flex-wrap gap-1.5 pt-1">
              {participants.map((participant) => (
                <span
                  key={participant.memberId}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-sm border px-2 py-0.5 text-[11px]",
                    participant.checkedIn
                      ? "border-primary/35 bg-primary/10 text-foreground"
                      : "border-border/60 bg-background/50 text-muted-foreground",
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      "size-1.5 rounded-full",
                      participant.checkedIn
                        ? "bg-primary"
                        : "bg-muted-foreground/50",
                    )}
                  />
                  <span className="font-heading font-bold">
                    {participant.memberName}
                  </span>
                </span>
              ))}
            </div>
          </div>

          {/* Clubes em disputa */}
          <div className="space-y-2">
            <h3 className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              Clubes no Pote de Sorteio ({vacantClubs.length})
            </h3>
            <div className="flex flex-wrap gap-2">
              {vacantClubs.map((club) => (
                <span
                  key={club.id}
                  className="inline-flex items-center gap-1.5 rounded-md border border-border/70 bg-card/65 px-2.5 py-1 text-xs"
                >
                  <Shield
                    className="size-3 text-secondary"
                    aria-hidden="true"
                  />
                  <span className="font-heading font-bold uppercase text-foreground">
                    {club.name}
                  </span>
                  <span className="font-mono text-[10px] text-muted-foreground">
                    ({club.divisionName})
                  </span>
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Mesa de Seed & Resultado Auditável */}
      <div className="space-y-4 rounded-xl border border-border/70 bg-bento-card p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h3 className="flex items-center gap-2 font-heading text-sm font-black uppercase tracking-wider text-foreground">
              <Fingerprint
                className="size-4 text-secondary"
                aria-hidden="true"
              />
              <span>
                {isDrawLocked
                  ? "Resultado Oficial Travado"
                  : isAdminViewer
                    ? "Mesa de Sorteio do Organizador (Dry Run)"
                    : "Prévia Auditável da Seed"}
              </span>
            </h3>
            <p className="mt-0.5 font-sans text-xs text-muted-foreground">
              {isAdminViewer
                ? "Ajuste ou re-sorteie a seed abaixo e clique em 'Executar e Travar Sorteio Oficial' para vincular todos os técnicos confirmados."
                : "Apenas a comissão organizadora executa e trava o sorteio oficial. O resultado auditável ficará disponível aqui assim que o sorteio for travado."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleCopySeed}
              className="h-8 cursor-pointer gap-1.5 border-border/70 bg-card font-mono text-[11px] font-bold"
            >
              {seedCopied ? (
                <>
                  <Check className="size-3.5 text-primary" aria-hidden="true" />
                  <span className="text-primary">Seed Copiada</span>
                </>
              ) : (
                <>
                  <Copy className="size-3.5" aria-hidden="true" />
                  <span>{drawSeed}</span>
                </>
              )}
            </Button>

            {simulation && (
              <span className="rounded-sm border border-border/70 bg-background/70 px-2 py-1 font-mono text-[10px] font-bold text-muted-foreground">
                Hash: {simulation.fingerprint}
              </span>
            )}
          </div>
        </div>

        {/* Controles do organizador */}
        {isAdminViewer && !isDrawLocked && (
          <div className="flex flex-col gap-3 rounded-lg border border-secondary/35 bg-secondary/8 p-4 md:flex-row md:items-center md:justify-between">
            <form
              onSubmit={handleSeedSubmit}
              className="flex flex-1 items-center gap-2"
            >
              <Input
                type="text"
                value={seedInput}
                maxLength={MAX_CLUB_DRAW_SEED_LENGTH}
                onChange={(event) => setSeedInput(event.target.value)}
                aria-label="Seed do sorteio de clubes"
                className="h-9 max-w-xs border-border/80 bg-background/80 font-mono text-xs"
              />
              <Button
                type="submit"
                variant="outline"
                size="sm"
                disabled={isMutating}
                className="h-9 cursor-pointer font-heading text-[10px] font-bold uppercase tracking-widest disabled:opacity-60"
              >
                Aplicar
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isMutating}
                onClick={onRerollSeed}
                className="h-9 cursor-pointer gap-1.5 font-heading text-[10px] font-bold uppercase tracking-widest disabled:opacity-60"
              >
                <RefreshCw className="size-3.5" aria-hidden="true" />
                <span>Nova Seed</span>
              </Button>
            </form>

            <Button
              type="button"
              disabled={isMutating || !simulation || simulation.pairs.length === 0}
              onClick={() => setIsConfirmLockOpen(true)}
              className="h-9 cursor-pointer gap-2 bg-primary px-4 font-heading text-xs font-bold uppercase tracking-widest text-primary-foreground shadow-[0_0_16px_color-mix(in_srgb,var(--primary)_30%,transparent)] hover:bg-primary/90 hover:text-primary-foreground disabled:opacity-60"
            >
              <Lock className="size-3.5" aria-hidden="true" />
              <span>
                {isMutating
                  ? "Processando..."
                  : "Executar e Travar Sorteio Oficial"}
              </span>
            </Button>
          </div>
        )}

        {/* Tabela de pareamentos do sorteio */}
        {simulation && simulation.pairs.length > 0 ? (
          <div
            tabIndex={0}
            role="region"
            aria-label="Tabela de pareamentos do sorteio de clubes"
            className="overflow-x-auto rounded-lg border border-border/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border/70 bg-card/75 font-heading text-[10px] uppercase tracking-widest text-muted-foreground">
                <tr>
                  <th className="px-3 py-2.5">#</th>
                  <th className="px-3 py-2.5">Técnico</th>
                  <th className="px-3 py-2.5">Clube Sorteado</th>
                  <th className="px-3 py-2.5">Divisão / Pote</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50 bg-background/40">
                {simulation.pairs.map((pair) => {
                  const isYou = pair.memberId === currentUserId;
                  return (
                    <tr
                      key={`${pair.memberId}-${pair.clubId}`}
                      className={cn(isYou && "bg-primary/8")}
                    >
                      <td className="px-3 py-2.5 font-mono font-bold text-muted-foreground tabular-nums">
                        {String(pair.order).padStart(2, "0")}
                      </td>
                      <td className="px-3 py-2.5">
                        <span className="font-heading font-bold text-foreground">
                          {pair.memberName}
                        </span>
                        {isYou && (
                          <span className="ml-2 rounded-sm bg-primary/20 px-1.5 py-0.5 font-heading text-[9px] font-bold uppercase text-primary">
                            Você
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 font-heading font-black uppercase text-primary">
                        {isDrawLocked || isAdminViewer
                          ? `${pair.clubName} (${pair.clubAbbreviation})`
                          : "Revelado ao travar sorteio"}
                      </td>
                      <td className="px-3 py-2.5 text-muted-foreground">
                        {pair.potLabel}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="rounded-lg border border-dashed border-border/70 bg-card/35 px-4 py-6 text-center font-sans text-xs text-muted-foreground">
            Aguardando técnicos confirmados e clubes disponíveis para compor o
            sorteio.
          </p>
        )}
      </div>

      {/* Confirmação explícita para operação irreversível de travar o sorteio */}
      <Dialog open={isConfirmLockOpen} onOpenChange={setIsConfirmLockOpen}>
        <DialogContent className="max-w-lg border border-border bg-bento-card p-6 shadow-2xl">
          <DialogHeader className="space-y-2 text-left">
            <div className="flex w-fit items-center gap-1.5 rounded-sm border border-quaternary/45 bg-quaternary/12 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest text-quaternary">
              <AlertTriangle className="size-3.5" aria-hidden="true" />
              <span>Ação Irreversível</span>
            </div>
            <DialogTitle className="font-heading text-xl font-black uppercase tracking-tight text-foreground">
              Confirmar e Travar Sorteio Oficial?
            </DialogTitle>
            <DialogDescription className="font-sans text-xs leading-relaxed text-muted-foreground">
              Ao confirmar, o servidor executará e travará o sorteio para esta
              temporada, vinculando atomicamente{" "}
              <strong className="font-semibold text-foreground">
                {simulation?.pairs.length ?? 0} técnico(s)
              </strong>{" "}
              aos respectivos clubes, abrindo os mandatos oficiais e
              descongelando a economia das equipes sorteadas. Esta operação não
              pode ser desfeita.
            </DialogDescription>
          </DialogHeader>

          <dl className="grid grid-cols-2 gap-3 rounded-lg border border-border/70 bg-background/60 p-3.5 text-xs tabular-nums">
            <div>
              <dt className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                Seed Auditável
              </dt>
              <dd className="mt-0.5 font-mono font-bold text-primary">
                {drawSeed}
              </dd>
            </div>
            <div>
              <dt className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                Fingerprint (Hash)
              </dt>
              <dd className="mt-0.5 font-mono font-bold text-foreground">
                {simulation?.fingerprint ?? "—"}
              </dd>
            </div>
            <div>
              <dt className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                Confirmados no Lobby
              </dt>
              <dd className="mt-0.5 font-heading font-bold text-foreground">
                {checkedInCount} técnico(s)
              </dd>
            </div>
            <div>
              <dt className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                Clubes no Pote
              </dt>
              <dd className="mt-0.5 font-heading font-bold text-foreground">
                {vacantClubs.length} clube(s)
              </dd>
            </div>
          </dl>

          <DialogFooter className="flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end sm:space-x-0">
            <DialogClose asChild>
              <Button
                type="button"
                variant="outline"
                disabled={isMutating}
                className="h-9 cursor-pointer border-border/80 bg-background/70 font-heading text-xs font-bold uppercase tracking-widest text-foreground hover:bg-card hover:text-foreground"
              >
                Cancelar
              </Button>
            </DialogClose>
            <Button
              type="button"
              disabled={isMutating || !simulation || simulation.pairs.length === 0}
              onClick={() => {
                setIsConfirmLockOpen(false);
                onLockDraw();
              }}
              className="h-9 cursor-pointer gap-2 bg-primary px-4 font-heading text-xs font-bold uppercase tracking-widest text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground disabled:opacity-60"
            >
              <Lock className="size-3.5" aria-hidden="true" />
              <span>Confirmar e Travar Sorteio</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
