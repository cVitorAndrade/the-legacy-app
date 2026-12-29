"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Dices,
  Fingerprint,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@repo/ui/components/ui/button";
import { cn } from "@repo/ui/lib/utils";
import {
  CLUB_DRAW_MODE_SHORT_LABELS,
  verifyClubDrawFingerprint,
  type LockedClubDrawRound,
} from "../../../_shared/club-assignment";

interface ClubDrawOfficialResultsCardProps {
  rounds: readonly LockedClubDrawRound[];
  currentMemberId: string | null;
  timezone?: string;
  defaultExpanded?: boolean;
}

function formatDrawDateTime(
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
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
      timeZone,
    });
  } catch {
    formatter = new Intl.DateTimeFormat("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
      timeZone: "America/Sao_Paulo",
    });
  }
  return formatter.format(date);
}

/**
 * Regra: FED-MEM-05 (A13-07, A13-10, A13-13) — Card expansível permanente com o resultado
 * oficial de todas as rodadas travadas do sorteio de clubes (Seed, Nonce, Hash e Pares),
 * incluindo verificação independente client-side via `verifyClubDrawFingerprint` (`@repo/contracts`).
 */
export function ClubDrawOfficialResultsCard({
  rounds,
  currentMemberId,
  timezone = "America/Sao_Paulo",
  defaultExpanded = false,
}: ClubDrawOfficialResultsCardProps) {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [copiedAnnouncement, setCopiedAnnouncement] = useState<string>("");
  const [copyError, setCopyError] = useState<string | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const orderedRounds = useMemo(
    () =>
      [...rounds]
        .sort((a, b) => b.roundNumber - a.roundNumber)
        .map((round) => ({
          round,
          verification: verifyClubDrawFingerprint({
            seed: round.seed,
            fingerprint: round.fingerprint,
            drawMode: round.drawMode,
            respectDivisions: round.respectDivisions,
            pairs: round.pairs,
            serverNonce: round.serverNonce,
            adminTag: round.adminTag,
          }),
        })),
    [rounds],
  );

  if (orderedRounds.length === 0) {
    return null;
  }

  const latestRound = orderedRounds[0]!.round;

  const handleCopyText = async (key: string, value: string, label: string) => {
    setCopyError(null);
    if (
      typeof navigator === "undefined" ||
      !navigator.clipboard ||
      typeof navigator.clipboard.writeText !== "function"
    ) {
      setCopyError(
        `Área de transferência indisponível para copiar ${label}. Selecione e copie manualmente.`,
      );
      return;
    }

    try {
      await navigator.clipboard.writeText(value);
      if (!isMountedRef.current) return;
      setCopiedKey(key);
      setCopiedAnnouncement(`${label} copiado para a área de transferência.`);
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = setTimeout(() => {
        if (!isMountedRef.current) return;
        setCopiedKey(null);
        setCopiedAnnouncement("");
      }, 1800);
    } catch {
      if (!isMountedRef.current) return;
      setCopyError(
        `Não foi possível copiar ${label} automaticamente. Copie o texto exibido manualmente.`,
      );
    }
  };

  return (
    <section
      aria-label="Resultado Oficial do Sorteio de Clubes"
      className="overflow-hidden rounded-xl border border-secondary/40 bg-bento-card shadow-lg"
    >
      <p aria-live="polite" aria-atomic="true" className="sr-only">
        {copiedAnnouncement}
      </p>
      <button
        type="button"
        aria-expanded={isExpanded}
        aria-controls="club-draw-official-results-panel"
        onClick={() => setIsExpanded((prev) => !prev)}
        className="flex w-full cursor-pointer items-center justify-between gap-3 px-5 py-4 text-left transition-colors hover:bg-card/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-sm border border-secondary/40 bg-secondary/12 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest text-secondary">
              <Fingerprint className="size-3" aria-hidden="true" />
              <span>Auditoria Pós-Sorteio</span>
            </span>
            <span className="rounded-sm border border-border/70 bg-background/70 px-2 py-0.5 font-mono text-[10px] font-bold text-foreground tabular-nums">
              {orderedRounds.length} rodada(s) travada(s)
            </span>
            <span className="rounded-sm border border-primary/35 bg-primary/10 px-2 py-0.5 font-mono text-[10px] font-bold text-primary">
              Último Hash: {latestRound.fingerprint}
            </span>
          </div>
          <h3 className="font-heading text-base font-black uppercase tracking-tight text-foreground">
            Resultado Oficial do Sorteio (Seed + Hash + Pares)
          </h3>
        </div>

        <span className="flex shrink-0 items-center gap-1.5 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
          <span>{isExpanded ? "Ocultar" : "Ver Resultado"}</span>
          {isExpanded ? (
            <ChevronUp className="size-4" aria-hidden="true" />
          ) : (
            <ChevronDown className="size-4" aria-hidden="true" />
          )}
        </span>
      </button>

      {isExpanded && (
        <div
          id="club-draw-official-results-panel"
          className="space-y-5 border-t border-border/60 p-5"
        >
          {copyError && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-md border border-tertiary/45 bg-tertiary/10 px-3 py-2 text-xs text-tertiary"
            >
              <AlertTriangle className="size-3.5 shrink-0" aria-hidden="true" />
              <span className="font-sans">{copyError}</span>
            </div>
          )}

          {orderedRounds.map(({ round, verification }) => {
            const seedKey = `${round.id}:seed`;
            const fpKey = `${round.id}:fp`;

            return (
              <article
                key={round.id}
                className="space-y-4 rounded-lg border border-border/75 bg-card/45 p-4"
              >
                <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 rounded-sm border border-primary/40 bg-primary/15 px-2 py-0.5 font-heading text-[10px] font-black uppercase tracking-widest text-primary">
                        <Dices className="size-3" aria-hidden="true" />
                        <span>Rodada #{round.roundNumber}</span>
                      </span>
                      <span className="rounded-sm border border-secondary/35 bg-secondary/10 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest text-secondary">
                        {CLUB_DRAW_MODE_SHORT_LABELS[round.drawMode]}
                      </span>
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 rounded-sm border px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest",
                          verification.valid
                            ? "border-primary/40 bg-primary/10 text-primary"
                            : "border-tertiary/45 bg-tertiary/10 text-tertiary",
                        )}
                      >
                        {verification.valid ? (
                          <>
                            <ShieldCheck
                              className="size-3"
                              aria-hidden="true"
                            />
                            <span>
                              {verification.seedVerified
                                ? "Verificado (SHA-256 + Hash)"
                                : "Hash Verificado"}
                            </span>
                          </>
                        ) : (
                          <>
                            <AlertTriangle
                              className="size-3"
                              aria-hidden="true"
                            />
                            <span>Divergência de Integridade</span>
                          </>
                        )}
                      </span>
                    </div>
                    <p className="font-sans text-[11px] text-muted-foreground">
                      Executado em{" "}
                      <span className="font-mono text-foreground">
                        {formatDrawDateTime(round.executedAtIso, timezone)}
                      </span>{" "}
                      • {round.pairs.length} par(es) sorteado(s)
                      {round.unassignedClubIds.length > 0
                        ? ` • ${round.unassignedClubIds.length} clube(s) remanescente(s)`
                        : ""}
                      {round.unassignedMemberIds.length > 0
                        ? ` • ${round.unassignedMemberIds.length} técnico(s) excedente(s)`
                        : ""}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        void handleCopyText(
                          seedKey,
                          round.seed,
                          `a seed da Rodada #${round.roundNumber}`,
                        )
                      }
                      className="h-8 cursor-pointer gap-1.5 border-border/70 bg-background/70 font-mono text-[11px] font-bold"
                    >
                      {copiedKey === seedKey ? (
                        <>
                          <Check
                            className="size-3.5 text-primary"
                            aria-hidden="true"
                          />
                          <span className="text-primary">Seed Copiada</span>
                        </>
                      ) : (
                        <>
                          <Copy className="size-3.5" aria-hidden="true" />
                          <span>Copiar Seed</span>
                        </>
                      )}
                    </Button>

                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        void handleCopyText(
                          fpKey,
                          round.fingerprint,
                          `o hash da Rodada #${round.roundNumber}`,
                        )
                      }
                      className="h-8 cursor-pointer gap-1.5 border-border/70 bg-background/70 font-mono text-[11px] font-bold"
                    >
                      {copiedKey === fpKey ? (
                        <>
                          <Check
                            className="size-3.5 text-primary"
                            aria-hidden="true"
                          />
                          <span className="text-primary">Hash Copiado</span>
                        </>
                      ) : (
                        <>
                          <Fingerprint
                            className="size-3.5 text-secondary"
                            aria-hidden="true"
                          />
                          <span>Hash: {round.fingerprint}</span>
                        </>
                      )}
                    </Button>
                  </div>
                </div>

                {/* Prova criptográfica detalhada */}
                <dl className="grid grid-cols-1 gap-2 rounded-md border border-border/60 bg-background/60 p-3 text-[11px] sm:grid-cols-3">
                  <div className="min-w-0">
                    <dt className="font-heading text-[9px] font-bold uppercase tracking-widest text-muted-foreground">
                      Seed Efetiva (SHA-256)
                    </dt>
                    <dd className="mt-0.5 break-all font-mono text-foreground">
                      {round.seed}
                    </dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="font-heading text-[9px] font-bold uppercase tracking-widest text-muted-foreground">
                      Nonce do Servidor (CSPRNG)
                    </dt>
                    <dd className="mt-0.5 break-all font-mono text-muted-foreground">
                      {round.serverNonce ?? "—"}
                    </dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="font-heading text-[9px] font-bold uppercase tracking-widest text-muted-foreground">
                      Tag do Organizador
                    </dt>
                    <dd className="mt-0.5 truncate font-mono text-muted-foreground">
                      {round.adminTag ?? "Nenhuma (100% aleatória)"}
                    </dd>
                  </div>
                </dl>

                {/* Tabela de pares oficiais */}
                <div
                  tabIndex={0}
                  role="region"
                  aria-label={`Pareamentos oficiais da Rodada #${round.roundNumber}`}
                  className="overflow-x-auto rounded-lg border border-border/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-border/70 bg-card/75 font-heading text-[10px] uppercase tracking-widest text-muted-foreground">
                      <tr>
                        <th className="px-3 py-2">#</th>
                        <th className="px-3 py-2">Técnico</th>
                        <th className="px-3 py-2">Clube Sorteado</th>
                        <th className="px-3 py-2">Divisão / Pote</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/50 bg-background/40">
                      {round.pairs.map((pair) => {
                        const isYou =
                          currentMemberId !== null &&
                          pair.memberId === currentMemberId;
                        return (
                          <tr
                            key={`${round.id}-${pair.memberId}-${pair.clubId}`}
                            className={cn(isYou && "bg-primary/8")}
                          >
                            <td className="px-3 py-2 font-mono font-bold text-muted-foreground tabular-nums">
                              {String(pair.order).padStart(2, "0")}
                            </td>
                            <td className="px-3 py-2">
                              <span className="font-heading font-bold text-foreground">
                                {pair.memberName}
                              </span>
                              <span className="ml-1.5 font-mono text-[10px] text-muted-foreground">
                                @{pair.memberUsername}
                              </span>
                              {isYou && (
                                <span className="ml-2 rounded-sm bg-primary/20 px-1.5 py-0.5 font-heading text-[9px] font-bold uppercase text-primary">
                                  Você
                                </span>
                              )}
                            </td>
                            <td className="px-3 py-2 font-heading font-black uppercase text-primary">
                              {pair.clubName} ({pair.clubAbbreviation})
                            </td>
                            <td className="px-3 py-2 text-muted-foreground">
                              {pair.potLabel}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
