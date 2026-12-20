"use client";

import {
  CheckCircle2,
  Clock,
  Fingerprint,
  History,
  Lock,
  ShieldCheck,
} from "lucide-react";
import { ScrollArea } from "@repo/ui/components/ui/scroll-area";
import { cn } from "@repo/ui/lib/utils";
import {
  getPlayerPositionStyle,
  getRatingTextColor,
} from "../../../../../../lib/utils";
import {
  DRAFT_CLUB_ORDER_LABELS,
  DRAFT_MODE_LABELS,
  DRAFT_SURPLUS_LABELS,
  DRAFT_TIMEOUT_LABELS,
  POSITION_CATEGORY_ORDER,
  formatDraftCurrency,
  formatOvrAverage,
  formatOvrSpread,
  type ClubDraftRoomSummary,
  type DraftRoomState,
} from "@repo/draft-core";

interface DraftRostersViewProps {
  roomState: DraftRoomState;
  clubSummaries: readonly ClubDraftRoomSummary[];
}

export function DraftRostersView({
  roomState,
  clubSummaries,
}: DraftRostersViewProps) {
  const isAuctionMode = roomState.config.draftMode === "opening_auction";

  return (
    <section
      aria-label="Comparativo de elencos e conformidade das regras por clube"
      className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3 md:group-data-[state=expanded]/sidebar-wrapper:grid-cols-1 lg:group-data-[state=expanded]/sidebar-wrapper:grid-cols-2 2xl:group-data-[state=expanded]/sidebar-wrapper:grid-cols-3"
    >
      {clubSummaries.map((summary) => {
        const { club } = summary;
        const sortedPicks = [...summary.picks].sort(
          (a, b) => b.overall - a.overall,
        );

        return (
          <article
            key={club.id}
            className={cn(
              "flex flex-col overflow-hidden rounded-2xl border bg-bento-card",
              club.isUserClub
                ? "border-primary/55 shadow-[0_0_18px_color-mix(in_srgb,var(--primary)_12%,transparent)]"
                : "border-border/80",
            )}
          >
            <div className="flex items-center justify-between gap-2 border-b border-border/70 bg-card/55 px-4 py-3.5">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="truncate font-heading text-sm font-black uppercase tracking-wider text-foreground">
                    {club.name}
                  </span>
                  {club.isUserClub && (
                    <span className="rounded-sm bg-primary/20 px-1.5 py-0.5 font-heading text-[9px] font-bold uppercase text-primary">
                      Seu Clube
                    </span>
                  )}
                </div>
                <p className="truncate font-sans text-[11px] text-muted-foreground">
                  {club.managerName ?? "Sem técnico (vago)"} • Ordem #
                  {club.orderIndex + 1}
                </p>
              </div>

              <div className="text-right tabular-nums">
                <span className="block font-heading text-lg font-black leading-none text-primary">
                  {summary.averageOvr > 0
                    ? formatOvrAverage(summary.averageOvr)
                    : "—"}
                </span>
                <span className="font-mono text-[10px] text-muted-foreground">
                  {summary.totalPlayers}/{summary.targetPlayers} atletas
                </span>
              </div>
            </div>

            <div className="space-y-3 p-4">
              {/* Cotas rápidas */}
              <div className="grid grid-cols-4 gap-1.5 tabular-nums">
                {POSITION_CATEGORY_ORDER.map((cat) => {
                  const done =
                    summary.positionCounts[cat] >= summary.positionTargets[cat];
                  return (
                    <div
                      key={cat}
                      className={cn(
                        "rounded-md border px-2 py-1 text-center font-mono text-[10px] font-bold",
                        done
                          ? "border-primary/40 bg-primary/10 text-primary"
                          : "border-border/70 bg-background/60 text-muted-foreground",
                      )}
                    >
                      {cat} {summary.positionCounts[cat]}/
                      {summary.positionTargets[cat]}
                    </div>
                  );
                })}
              </div>

              {isAuctionMode && (
                <div className="flex items-center justify-between rounded-lg border border-border/70 bg-background/60 px-3 py-1.5 font-mono text-[11px] tabular-nums">
                  <span className="text-muted-foreground">Saldo restante</span>
                  <span className="font-bold text-primary">
                    {formatDraftCurrency(
                      club.remainingBudget,
                      roomState.config.currencySymbol,
                    )}
                  </span>
                </div>
              )}

              {/* Status das faixas de OVR */}
              {summary.overallRuleCompliance.length > 0 && (
                <div className="flex flex-wrap gap-1.5 tabular-nums">
                  {summary.overallRuleCompliance.map((rule) => (
                    <span
                      key={rule.ruleId}
                      className={cn(
                        "inline-flex items-center gap-1 rounded-sm border px-1.5 py-0.5 font-mono text-[10px] font-semibold",
                        rule.satisfied
                          ? "border-primary/40 bg-primary/10 text-primary"
                          : "border-border/75 bg-background/60 text-muted-foreground",
                      )}
                    >
                      {rule.satisfied && (
                        <CheckCircle2 className="size-2.5" aria-hidden="true" />
                      )}
                      <span>
                        {rule.min}–{rule.max}: {rule.actual}/{rule.required}
                      </span>
                    </span>
                  ))}
                </div>
              )}

              {/* Lista de atletas escolhidos */}
              <div className="border-t border-border/60 pt-2">
                {sortedPicks.length === 0 ? (
                  <p className="py-3 text-center font-sans text-xs text-muted-foreground">
                    Sem escolhas confirmadas ainda.
                  </p>
                ) : (
                  <ScrollArea className="w-full [&>[data-radix-scroll-area-viewport]]:max-h-56 [&>[data-radix-scroll-area-viewport]>div]:block!">
                    <ul className="divide-y divide-border/45 pr-3">
                      {sortedPicks.map((pick) => {
                        const posStyle = getPlayerPositionStyle(
                          pick.playerPosition,
                        );
                        return (
                          <li
                            key={pick.id}
                            className="flex items-center justify-between gap-2 py-1.5 text-xs"
                          >
                            <div className="flex min-w-0 items-center gap-2">
                              <span
                                className={cn(
                                  "w-9 shrink-0 rounded-sm border px-1 py-0.5 text-center font-heading text-[9px] font-bold uppercase",
                                  posStyle.bg,
                                  posStyle.border,
                                  posStyle.text,
                                )}
                              >
                                {pick.playerPosition}
                              </span>
                              <span className="truncate font-sans font-medium text-foreground">
                                {pick.playerName}
                              </span>
                            </div>
                            <span
                              className={cn(
                                "shrink-0 font-heading text-xs font-black tabular-nums",
                                getRatingTextColor(pick.overall),
                              )}
                            >
                              {pick.overall}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  </ScrollArea>
                )}
              </div>
            </div>
          </article>
        );
      })}
    </section>
  );
}

function formatAuditTime(timestampMs: number): string {
  const date = new Date(timestampMs);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

interface DraftAuditViewProps {
  roomState: DraftRoomState;
}

export function DraftAuditView({ roomState }: DraftAuditViewProps) {
  const { config } = roomState;

  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.4fr)] xl:group-data-[state=expanded]/sidebar-wrapper:grid-cols-1 2xl:group-data-[state=expanded]/sidebar-wrapper:grid-cols-[minmax(0,0.9fr)_minmax(0,1.4fr)]">
      {/* Snapshot Imutável */}
      <section className="overflow-hidden rounded-2xl border border-border/80 bg-bento-card">
        <div className="flex items-center justify-between gap-2 border-b border-border/70 bg-card/55 px-5 py-4">
          <div className="flex items-center gap-2">
            <Fingerprint className="size-4 text-primary" aria-hidden="true" />
            <h2 className="font-heading text-sm font-black uppercase tracking-widest text-foreground">
              Snapshot Imutável de Regras
            </h2>
          </div>
          <span className="inline-flex items-center gap-1 rounded-sm border border-primary/40 bg-primary/10 px-2 py-0.5 font-mono text-[10px] font-bold text-primary">
            <Lock className="size-2.5" aria-hidden="true" />
            <span>v{config.configVersion}</span>
          </span>
        </div>

        <dl className="divide-y divide-border/55 px-5 py-2 text-xs">
          <div className="flex items-center justify-between gap-2 py-2.5">
            <dt className="text-muted-foreground">Motor / Versão</dt>
            <dd className="font-mono font-bold text-foreground">
              engine v{config.engineVersion}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-2 py-2.5">
            <dt className="shrink-0 text-muted-foreground">Fingerprint</dt>
            <dd className="min-w-0 break-all text-right font-mono font-bold text-primary">
              {config.snapshotFingerprint}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-2 py-2.5">
            <dt className="text-muted-foreground">Seed Reproduzível</dt>
            <dd className="font-mono font-bold text-foreground">
              {config.seed}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-2 py-2.5">
            <dt className="text-muted-foreground">Formato do Draft</dt>
            <dd className="font-heading font-bold uppercase text-foreground">
              {DRAFT_MODE_LABELS[config.draftMode]}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-2 py-2.5">
            <dt className="text-muted-foreground">Ordem dos Clubes</dt>
            <dd className="font-sans font-semibold text-foreground">
              {DRAFT_CLUB_ORDER_LABELS[config.clubOrderMode]}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-2 py-2.5">
            <dt className="text-muted-foreground">Relógio / Timeout</dt>
            <dd className="font-mono text-foreground tabular-nums">
              {config.pickTimerSeconds}s •{" "}
              {DRAFT_TIMEOUT_LABELS[config.timeoutPolicy]}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-2 py-2.5">
            <dt className="text-muted-foreground">Equilíbrio OVR</dt>
            <dd className="font-mono text-foreground tabular-nums">
              {config.balanceOvrEnabled
                ? `Ativo (meta ±${formatOvrSpread(config.maxOvrSpreadTenths)})`
                : "Desativado"}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-2 py-2.5">
            <dt className="text-muted-foreground">Destino Excedentes</dt>
            <dd className="font-sans font-semibold text-foreground">
              {DRAFT_SURPLUS_LABELS[config.surplusPolicy]}
            </dd>
          </div>
        </dl>
      </section>

      {/* Log de Auditoria Append-Only */}
      <section className="overflow-hidden rounded-2xl border border-border/80 bg-bento-card">
        <div className="flex items-center justify-between gap-2 border-b border-border/70 bg-card/55 px-5 py-4">
          <div className="flex items-center gap-2">
            <History className="size-4 text-secondary" aria-hidden="true" />
            <h2 className="font-heading text-sm font-black uppercase tracking-widest text-foreground">
              Trilha de Auditoria do Draft
            </h2>
          </div>
          <span className="font-mono text-[10px] font-bold text-muted-foreground tabular-nums">
            {roomState.auditLog.length} evento(s) • seq #{roomState.sequence}
          </span>
        </div>

        <ScrollArea className="w-full [&>[data-radix-scroll-area-viewport]]:max-h-[480px] [&>[data-radix-scroll-area-viewport]>div]:block!">
          {roomState.auditLog.length === 0 ? (
            <p className="px-5 py-8 text-center font-sans text-xs text-muted-foreground">
              Nenhum evento registrado ainda na trilha de auditoria desta Sala
              de Draft.
            </p>
          ) : (
            <ol
              aria-label="Eventos registrados na trilha de auditoria do draft"
              className="divide-y divide-border/55 py-2 pl-5 pr-6"
            >
              {roomState.auditLog.map((entry) => (
                <li key={entry.id} className="py-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-background/80 px-1.5 py-0.5 font-mono text-[10px] font-bold text-primary tabular-nums">
                        #{entry.sequence}
                      </span>
                      <span className="font-heading text-[11px] font-bold uppercase tracking-wider text-foreground">
                        {entry.actorName}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded border border-border/70 bg-background/60 px-1.5 py-0.5 font-mono text-[9px] text-muted-foreground">
                        <ShieldCheck className="size-2.5" aria-hidden="true" />
                        <span>v{entry.configVersion}</span>
                      </span>
                    </div>

                    <span className="inline-flex items-center gap-1 font-mono text-[10px] text-muted-foreground tabular-nums">
                      <Clock className="size-3" aria-hidden="true" />
                      <span>{formatAuditTime(entry.timestampMs)}</span>
                    </span>
                  </div>

                  <p className="mt-1.5 font-sans text-xs leading-relaxed text-muted-foreground">
                    {entry.summary}
                  </p>
                </li>
              ))}
            </ol>
          )}
        </ScrollArea>
      </section>
    </div>
  );
}
