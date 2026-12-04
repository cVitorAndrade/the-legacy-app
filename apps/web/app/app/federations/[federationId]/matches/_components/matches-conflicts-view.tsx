"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Eye,
  Gavel,
  Scale,
  ShieldCheck,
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
import { formatAuditTimestampBr } from "../../../../_components/active-federation-dashboard-utils";
import { getSafeImageUrl } from "../../../_components/federation-types";
import {
  MATCH_OUTCOME_LABELS,
  REGISTRATION_METHOD_LABELS,
  type ConflictVerdict,
  type FederationMatchPolicy,
  type MatchActionResult,
  type MatchFixture,
  type MatchReportSubmission,
} from "./matches-engine";

interface MatchesConflictsViewProps {
  matches: readonly MatchFixture[];
  policy: FederationMatchPolicy;
  canResolveConflicts: boolean;
  onInspect: (matchId: string) => void;
  onResolveConflict: (params: {
    matchId: string;
    verdict: ConflictVerdict;
    customHomeScore?: number;
    customAwayScore?: number;
    justification: string;
  }) => MatchActionResult;
}

function ConflictSideReportColumn({
  sideLabel,
  clubName,
  clubAbbreviation,
  clubLogoUrl,
  report,
  accent,
}: {
  sideLabel: string;
  clubName: string;
  clubAbbreviation: string;
  clubLogoUrl: string;
  report: MatchReportSubmission;
  accent: "primary" | "secondary";
}) {
  const safeLogo = getSafeImageUrl(clubLogoUrl);
  const goals = report.events.filter(
    (ev) => ev.type === "goal" || ev.type === "own_goal",
  );
  const cards = report.events.filter(
    (ev) => ev.type === "yellow" || ev.type === "red",
  );

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border/80 bg-background/70 p-4 tabular-nums">
      <div className="flex items-center justify-between gap-2 border-b border-border/60 pb-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <Avatar className="size-8 shrink-0 rounded-lg border border-border/80 bg-card">
            {safeLogo && (
              <AvatarImage
                src={safeLogo}
                alt={`Escudo de ${clubName}`}
                className="object-contain p-1"
              />
            )}
            <AvatarFallback className="rounded-lg bg-card font-heading text-[10px] font-black text-primary">
              {clubAbbreviation}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <span
              className={cn(
                "block font-heading text-[9px] font-bold uppercase tracking-widest",
                accent === "primary" ? "text-primary" : "text-secondary",
              )}
            >
              {sideLabel}
            </span>
            <p className="truncate font-heading text-xs font-black uppercase text-foreground">
              {report.reportedByName}
            </p>
          </div>
        </div>

        <span className="shrink-0 rounded-lg border border-border/80 bg-card px-2.5 py-1 font-heading text-base font-black text-foreground">
          {report.homeScore} × {report.awayScore}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono text-muted-foreground">
        <span>{REGISTRATION_METHOD_LABELS[report.method]}</span>
        <span aria-hidden="true">•</span>
        <span>{formatAuditTimestampBr(report.reportedAtIso)}</span>
      </div>

      {report.evidence.screenshotName && (
        <div className="inline-flex w-fit items-center gap-1.5 rounded-md border border-secondary/40 bg-secondary/10 px-2.5 py-1 font-mono text-[10px] font-semibold text-secondary">
          <Camera className="size-3 shrink-0" aria-hidden="true" />
          <span className="truncate">{report.evidence.screenshotName}</span>
        </div>
      )}

      {report.evidence.note && (
        <p className="rounded-lg border border-border/60 bg-card/55 p-2.5 font-sans text-xs leading-relaxed text-foreground/90">
          &ldquo;{report.evidence.note}&rdquo;
        </p>
      )}

      <div className="grid grid-cols-2 gap-2 text-[11px]">
        <div className="rounded-lg border border-border/55 bg-card/40 p-2">
          <span className="block font-heading text-[9px] font-bold uppercase tracking-widest text-muted-foreground">
            Gols Lançados ({goals.length})
          </span>
          <p className="mt-1 truncate font-sans text-foreground/90">
            {goals.length > 0
              ? goals.map((g) => `${g.playerName} ${g.minute}'`).join(", ")
              : "Sem detalhamento"}
          </p>
        </div>

        <div className="rounded-lg border border-border/55 bg-card/40 p-2">
          <span className="block font-heading text-[9px] font-bold uppercase tracking-widest text-muted-foreground">
            Cartões ({cards.length})
          </span>
          <p className="mt-1 truncate font-sans text-foreground/90">
            {cards.length > 0
              ? cards
                  .map(
                    (c) =>
                      `${c.playerName} (${c.type === "red" ? "CV" : "CA"})`,
                  )
                  .join(", ")
              : "Nenhum cartão"}
          </p>
        </div>
      </div>
    </div>
  );
}

function ConflictResolutionCard({
  match,
  policy,
  canResolveConflicts,
  onInspect,
  onResolveConflict,
}: {
  match: MatchFixture;
  policy: FederationMatchPolicy;
  canResolveConflicts: boolean;
  onInspect: (matchId: string) => void;
  onResolveConflict: MatchesConflictsViewProps["onResolveConflict"];
}) {
  const conflict = match.conflict;
  const radioRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [verdict, setVerdict] = useState<ConflictVerdict>("accept_home");
  const [customHomeScore, setCustomHomeScore] = useState<number>(
    conflict?.homeReport.homeScore ?? 0,
  );
  const [customAwayScore, setCustomAwayScore] = useState<number>(
    conflict?.awayReport.awayScore ?? 0,
  );
  const [justification, setJustification] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!conflict) return null;

  const verdictOptions = [
    {
      value: "accept_home" as const,
      label: `Validar ${match.homeClub.abbreviation} (${conflict.homeReport.homeScore}×${conflict.homeReport.awayScore})`,
    },
    {
      value: "accept_away" as const,
      label: `Validar ${match.awayClub.abbreviation} (${conflict.awayReport.homeScore}×${conflict.awayReport.awayScore})`,
    },
    {
      value: "custom_score" as const,
      label: "Definir Placar Arbitrado",
    },
    {
      value: "wo_home" as const,
      label: `W.O. p/ ${match.homeClub.abbreviation} (${policy.woDefaultWinnerGoals}×0)`,
    },
    {
      value: "wo_away" as const,
      label: `W.O. p/ ${match.awayClub.abbreviation} (0×${policy.woDefaultWinnerGoals})`,
    },
    {
      value: "wo_double" as const,
      label: "W.O. Duplo (0×0)",
    },
  ];

  const handleVerdictKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    idx: number,
  ) => {
    const total = verdictOptions.length;
    let nextIdx: number | null = null;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      nextIdx = (idx + 1) % total;
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      nextIdx = (idx - 1 + total) % total;
    }
    if (nextIdx !== null) {
      event.preventDefault();
      const target = verdictOptions[nextIdx];
      if (target) {
        setVerdict(target.value);
        radioRefs.current[nextIdx]?.focus();
      }
    }
  };

  const sanitizeScore = (raw: string, fallback: number): number => {
    const parsed = Number.parseInt(raw, 10);
    if (Number.isNaN(parsed)) return fallback;
    return Math.min(30, Math.max(0, parsed));
  };

  const isResolved = conflict.status === "resolved";

  const handleApplyVerdict = () => {
    const res = onResolveConflict({
      matchId: match.id,
      verdict,
      customHomeScore: verdict === "custom_score" ? customHomeScore : undefined,
      customAwayScore: verdict === "custom_score" ? customAwayScore : undefined,
      justification,
    });
    if (!res.ok) {
      setErrorMessage(res.message);
    } else {
      setErrorMessage(null);
    }
  };

  return (
    <article
      className={cn(
        "overflow-hidden rounded-2xl border bg-bento-card shadow-xl",
        isResolved ? "border-primary/40" : "border-tertiary/55",
      )}
    >
      <div
        className={cn(
          "flex flex-wrap items-center justify-between gap-2 border-b px-5 py-3.5",
          isResolved
            ? "border-primary/30 bg-primary/10"
            : "border-tertiary/35 bg-tertiary/10",
        )}
      >
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-sm border px-2 py-0.5 font-heading text-[10px] font-black uppercase tracking-widest",
              isResolved
                ? "border-primary/45 bg-primary/15 text-primary"
                : "border-tertiary/50 bg-tertiary/15 text-tertiary",
            )}
          >
            <Scale className="size-3" aria-hidden="true" />
            <span>{isResolved ? "Conflito Resolvido" : "Conflito Aberto"}</span>
          </span>

          <span className="font-heading text-xs font-black uppercase text-foreground">
            {match.homeClub.name} vs {match.awayClub.name}
          </span>
          <span className="font-mono text-[10px] text-muted-foreground">
            • {match.competitionName} ({match.stageLabel})
          </span>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onInspect(match.id)}
          className="h-7 cursor-pointer gap-1 border-border/80 bg-card px-2.5 font-heading text-[10px] font-bold uppercase tracking-wider text-foreground hover:border-primary/45 hover:text-primary"
        >
          <Eye className="size-3" aria-hidden="true" />
          <span>Histórico</span>
        </Button>
      </div>

      <div className="space-y-4 p-5">
        {/* Divergências detectadas automaticamente */}
        <div className="rounded-xl border border-tertiary/35 bg-tertiary/8 p-3.5">
          <p className="flex items-center gap-1.5 font-heading text-[10px] font-black uppercase tracking-widest text-tertiary">
            <AlertTriangle className="size-3.5" aria-hidden="true" />
            <span>Divergências Detectadas</span>
          </p>
          <ul className="mt-2 space-y-1 text-xs text-foreground/90">
            {conflict.discrepancies.map((item) => (
              <li key={item} className="flex items-start gap-2 font-sans">
                <span
                  aria-hidden="true"
                  className="mt-1.5 size-1.5 shrink-0 rounded-full bg-tertiary"
                />
                <span>{item}</span>
              </li>
            ))}
          </ul>
          <p className="mt-2 border-t border-tertiary/20 pt-2 font-sans text-[11px] text-muted-foreground">
            <strong className="text-foreground">Motivo alegado:</strong>{" "}
            {conflict.reason}
          </p>
        </div>

        {/* Comparativo lado a lado */}
        <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2 lg:group-data-[state=expanded]/sidebar-wrapper:grid-cols-1 xl:group-data-[state=expanded]/sidebar-wrapper:grid-cols-2">
          <ConflictSideReportColumn
            sideLabel={`Relato do Mandante (${match.homeClub.abbreviation})`}
            clubName={match.homeClub.name}
            clubAbbreviation={match.homeClub.abbreviation}
            clubLogoUrl={match.homeClub.logoUrl}
            report={conflict.homeReport}
            accent="primary"
          />

          <ConflictSideReportColumn
            sideLabel={`Relato do Visitante (${match.awayClub.abbreviation})`}
            clubName={match.awayClub.name}
            clubAbbreviation={match.awayClub.abbreviation}
            clubLogoUrl={match.awayClub.logoUrl}
            report={conflict.awayReport}
            accent="secondary"
          />
        </div>

        {/* Painel de Veredito ou Resolução Encerrada */}
        {isResolved && conflict.resolution ? (
          <div className="rounded-xl border border-primary/40 bg-primary/10 p-4 tabular-nums">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="flex items-center gap-1.5 font-heading text-xs font-black uppercase tracking-wider text-primary">
                <CheckCircle2 className="size-4" aria-hidden="true" />
                <span>
                  Veredito Oficial: {match.homeClub.abbreviation}{" "}
                  {conflict.resolution.officialHomeScore} ×{" "}
                  {conflict.resolution.officialAwayScore}{" "}
                  {match.awayClub.abbreviation} (
                  {MATCH_OUTCOME_LABELS[conflict.resolution.outcomeKind]})
                </span>
              </p>
              <span className="font-mono text-[10px] text-muted-foreground">
                Por {conflict.resolution.resolvedBy} •{" "}
                {formatAuditTimestampBr(conflict.resolution.resolvedAtIso)}
              </span>
            </div>
            <p className="mt-1.5 font-sans text-xs text-foreground/90">
              {conflict.resolution.justification}
            </p>
          </div>
        ) : canResolveConflicts ? (
          <div className="space-y-4 rounded-xl border border-border/80 bg-card/60 p-4">
            <div className="flex items-center gap-2">
              <Gavel className="size-4 text-primary" aria-hidden="true" />
              <h3 className="font-heading text-xs font-black uppercase tracking-widest text-foreground">
                Julgamento da Comissão (Registrado em Auditoria)
              </h3>
            </div>

            <div
              role="radiogroup"
              aria-label="Escolher veredito da arbitragem"
              className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 tabular-nums"
            >
              {verdictOptions.map((option, idx) => {
                const selected = verdict === option.value;
                return (
                  <button
                    key={option.value}
                    ref={(el) => {
                      radioRefs.current[idx] = el;
                    }}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    tabIndex={selected ? 0 : -1}
                    onKeyDown={(e) => handleVerdictKeyDown(e, idx)}
                    onClick={() => setVerdict(option.value)}
                    className={cn(
                      "cursor-pointer rounded-lg border px-3 py-2 text-left font-heading text-[10px] font-bold uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      selected
                        ? "border-primary/65 bg-primary/15 text-primary"
                        : "border-border/80 bg-background/70 text-muted-foreground hover:border-border hover:text-foreground",
                    )}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>

            {verdict === "custom_score" && (
              <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border/70 bg-background/70 p-3">
                <div className="flex items-center gap-2">
                  <Label
                    htmlFor={`custom-home-${match.id}`}
                    className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground"
                  >
                    {match.homeClub.abbreviation}
                  </Label>
                  <Input
                    id={`custom-home-${match.id}`}
                    type="number"
                    min={0}
                    max={30}
                    value={customHomeScore}
                    onChange={(e) =>
                      setCustomHomeScore(
                        e.target.value === ""
                          ? 0
                          : sanitizeScore(e.target.value, customHomeScore),
                      )
                    }
                    className="h-8 w-16 bg-card text-center font-heading text-sm font-black tabular-nums"
                  />
                </div>
                <span className="font-heading text-sm font-black text-muted-foreground">
                  ×
                </span>
                <div className="flex items-center gap-2">
                  <Input
                    id={`custom-away-${match.id}`}
                    type="number"
                    min={0}
                    max={30}
                    value={customAwayScore}
                    onChange={(e) =>
                      setCustomAwayScore(
                        e.target.value === ""
                          ? 0
                          : sanitizeScore(e.target.value, customAwayScore),
                      )
                    }
                    className="h-8 w-16 bg-card text-center font-heading text-sm font-black tabular-nums"
                  />
                  <Label
                    htmlFor={`custom-away-${match.id}`}
                    className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground"
                  >
                    {match.awayClub.abbreviation}
                  </Label>
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <Label
                htmlFor={`verdict-reason-${match.id}`}
                className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground"
              >
                Justificativa Oficial da Arbitragem (Obrigatória)
              </Label>
              <Input
                id={`verdict-reason-${match.id}`}
                value={justification}
                onChange={(e) => {
                  setJustification(e.target.value);
                  if (errorMessage) setErrorMessage(null);
                }}
                placeholder="Ex.: Print da tela final do PES 6 confirma gol válido aos 87' antes da desconexão."
                className="h-9 border-border/80 bg-background text-xs text-foreground"
              />
              {errorMessage && (
                <p
                  role="alert"
                  className="font-sans text-[11px] font-medium text-tertiary"
                >
                  {errorMessage}
                </p>
              )}
            </div>

            <div className="flex justify-end">
              <Button
                type="button"
                onClick={handleApplyVerdict}
                className="h-9 cursor-pointer gap-1.5 bg-primary px-4 font-heading text-[11px] font-black uppercase tracking-widest text-primary-foreground hover:bg-primary/90"
              >
                <Gavel className="size-3.5" aria-hidden="true" />
                <span>Homologar Veredito Oficial</span>
              </Button>
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-border/75 bg-background/65 px-4 py-3 font-sans text-xs text-muted-foreground">
            Este conflito está sob análise da comissão organizadora. Assim que
            um administrador ou comissário publicar o veredito, o placar oficial
            e a justificativa aparecerão aqui.
          </div>
        )}
      </div>
    </article>
  );
}

export function MatchesConflictsView({
  matches,
  policy,
  canResolveConflicts,
  onInspect,
  onResolveConflict,
}: MatchesConflictsViewProps) {
  const openConflicts = matches.filter(
    (m) => m.status === "conflict" && m.conflict?.status === "open",
  );
  const resolvedConflicts = matches.filter(
    (m) => m.conflict?.status === "resolved",
  );

  return (
    <div className="flex flex-col gap-6">
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Scale className="size-4 text-tertiary" aria-hidden="true" />
            <h2 className="font-heading text-xs font-black uppercase tracking-widest text-foreground">
              Sala de Mediação — Conflitos Abertos ({openConflicts.length})
            </h2>
          </div>
          <span className="font-mono text-[10px] uppercase text-muted-foreground">
            {canResolveConflicts
              ? "Você possui permissão de arbitragem nesta federação"
              : "Visualização transparente das disputas da federação"}
          </span>
        </div>

        {openConflicts.length > 0 ? (
          <div className="flex flex-col gap-4">
            {openConflicts.map((match) => (
              <ConflictResolutionCard
                key={match.id}
                match={match}
                policy={policy}
                canResolveConflicts={canResolveConflicts}
                onInspect={onInspect}
                onResolveConflict={onResolveConflict}
              />
            ))}
          </div>
        ) : (
          <div className="flex items-center gap-3 rounded-2xl border border-primary/35 bg-bento-card p-6">
            <div className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-primary/45 bg-primary/12 text-primary">
              <ShieldCheck className="size-5" aria-hidden="true" />
            </div>
            <div>
              <h3 className="font-heading text-sm font-black uppercase tracking-wider text-foreground">
                Nenhum Conflito Aberto
              </h3>
              <p className="font-sans text-xs text-muted-foreground">
                Todos os confrontos disputados até agora estão em consenso entre
                os técnicos ou já foram arbitrados pela comissão.
              </p>
            </div>
          </div>
        )}
      </section>

      {resolvedConflicts.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-heading text-xs font-black uppercase tracking-widest text-muted-foreground">
            Histórico de Arbitragens Encerradas ({resolvedConflicts.length})
          </h2>
          <div className="flex flex-col gap-4">
            {resolvedConflicts.map((match) => (
              <ConflictResolutionCard
                key={match.id}
                match={match}
                policy={policy}
                canResolveConflicts={canResolveConflicts}
                onInspect={onInspect}
                onResolveConflict={onResolveConflict}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
