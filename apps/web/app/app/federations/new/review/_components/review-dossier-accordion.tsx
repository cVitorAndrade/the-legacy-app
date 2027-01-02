"use client";

import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  ClipboardList,
  Coins,
  Dices,
  Gavel,
  Shield,
  ShieldAlert,
  Trophy,
  XCircle,
} from "lucide-react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@repo/ui/components/ui/accordion";
import { cn } from "@repo/ui/lib/utils";
import { SectionCard } from "../../_shared/section-card";
import { WIZARD_ROUTES } from "../../_shared/wizard-steps";
import type { FederationClub } from "../../setup/_components/draft-setup-types";
import { evaluateCupMissingOrigins } from "@repo/contracts";
import {
  CUP_CATEGORY_LABELS,
  CUP_FORMAT_LABELS,
  MISSING_ORIGIN_CONTINGENCY_LABELS,
} from "../../competitions/_components/types";
import {
  BUDGET_MODE_LABELS,
  formatCompactCurrencyAmount,
  formatCurrencyAmount,
} from "../../finances/_components/finances-types";
import {
  APPROVAL_MODE_LABELS,
  AUCTION_OPENER_LABELS,
  CARD_COUNT_SCOPE_LABELS,
  CONFLICT_RESOLVER_LABELS,
  EXPIRE_ACTION_LABELS,
  PLAYER_RATINGS_MODE_LABELS,
  REGISTER_MODE_LABELS,
  RESULT_DETAIL_LABELS,
  WINDOW_REGIME_LABELS,
} from "../../market/_components/operations-types";
import {
  DEFAULT_AUCTION_ANTI_SNIPING_EXTENSION_SEC,
  DEFAULT_AUCTION_ANTI_SNIPING_WINDOW_SEC,
  DEFAULT_AUCTION_LOT_TIMER_SECONDS,
  DEFAULT_FIXED_OPENING_BID,
  DEFAULT_MIN_BID_INCREMENT,
  DEFAULT_OPENING_BID_OVR_PERCENT,
  DRAFT_CLUB_ORDER_LABELS,
  DRAFT_EXECUTION_LABELS,
  DRAFT_MODE_LABELS,
  DRAFT_SURPLUS_LABELS,
  DRAFT_TIMEOUT_LABELS,
  formatOvrAverage,
  formatOvrSpread,
  type DraftSimulationResult,
} from "../../draft/_components/draft-types";
import { resolveEffectiveOpeningBidMode } from "../../draft/_components/draft-validation";
import type { ReviewHydratedSnapshot } from "./review-types";
import type { ReviewAuditSummary, StepAuditStatus } from "./review-validation";

interface ReviewDossierAccordionProps {
  snapshot: ReviewHydratedSnapshot;
  audit: ReviewAuditSummary;
  simulation: DraftSimulationResult | null;
  catalogClubs?: readonly FederationClub[];
}

const ACCORDION_TRIGGER_CLASS =
  "cursor-pointer rounded-md py-3.5 hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset";

const ROUND_DATE_MODEL_SHORT_LABELS: Record<string, string> = {
  recurrent: "Recorrente",
  fixed: "Duração fixa",
  manual: "Manual",
  none: "Sem datas",
};

function StepStatusPill({ status }: { status: StepAuditStatus }) {
  const pillClass =
    status.status === "error"
      ? "border-destructive/40 bg-destructive/15 text-destructive"
      : status.status === "warning"
        ? "border-quaternary/40 bg-quaternary/15 text-quaternary"
        : "border-primary/35 bg-primary/12 text-primary";

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-sm border px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest tabular-nums",
        pillClass,
      )}
    >
      {status.status === "error" ? (
        <XCircle className="size-3" aria-hidden="true" />
      ) : status.status === "warning" ? (
        <AlertTriangle className="size-3" aria-hidden="true" />
      ) : (
        <CheckCircle2 className="size-3" aria-hidden="true" />
      )}
      <span>
        {status.errorCount > 0
          ? `${status.errorCount} bloq.`
          : status.warningCount > 0
            ? `${status.warningCount} ${status.warningCount === 1 ? "aviso" : "avisos"}`
            : "Validado"}
      </span>
    </span>
  );
}

function DossierMetric({
  label,
  value,
  tone = "default",
}: {
  label: string;
  value: string;
  tone?: "default" | "primary" | "secondary" | "quaternary";
}) {
  return (
    <div className="min-w-0 rounded-md border border-border/60 bg-card/55 px-3 py-2.5 tabular-nums">
      <dt className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
        {label}
      </dt>
      <dd
        className={cn(
          "mt-1 min-w-0 break-words font-heading text-xs font-black uppercase tracking-tight",
          tone === "primary"
            ? "text-primary"
            : tone === "secondary"
              ? "text-secondary"
              : tone === "quaternary"
                ? "text-quaternary"
                : "text-foreground",
        )}
      >
        {value}
      </dd>
    </div>
  );
}

function StepEditBar({
  stepNumber,
  href,
  savedInSession,
}: {
  stepNumber: string;
  href: string;
  savedInSession: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/50 pb-3">
      <span className="font-sans text-[11px] text-muted-foreground">
        Origem:{" "}
        <strong className="font-heading uppercase text-foreground">
          {savedInSession
            ? "Personalizado e salvo na sessão"
            : "Preset padrão da plataforma"}
        </strong>
      </span>
      <Link
        href={href}
        className="inline-flex items-center gap-1 rounded-sm border border-border/70 bg-background/70 px-2.5 py-1 font-heading text-[10px] font-bold uppercase tracking-widest text-foreground transition-colors hover:border-primary/50 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bento-card"
      >
        <span>Editar Passo {stepNumber}</span>
        <ArrowUpRight className="size-3" aria-hidden="true" />
      </Link>
    </div>
  );
}

export function ReviewDossierAccordion({
  snapshot,
  audit,
  simulation,
  catalogClubs = [],
}: ReviewDossierAccordionProps) {
  const clubLookup = new Map(catalogClubs.map((club) => [club.id, club]));
  const selectedClubEntries = snapshot.step1.selectedClubIds
    .slice(0, 12)
    .map((id) => ({
      id,
      abbr: clubLookup.get(id)?.abbreviation ?? id.toUpperCase(),
    }));
  const extraClubsCount = Math.max(
    0,
    snapshot.step1.selectedClubIds.length - selectedClubEntries.length,
  );

  // Regra: T02-08 — ordena ligas por divisionLevel ASC
  const sortedLeagues = [...snapshot.step2.leagues].sort(
    (a, b) => a.divisionLevel - b.divisionLevel,
  );

  const currency = snapshot.step3.currencySymbol.trim() || "€";
  const step1Status = audit.stepStatuses[0]!;
  const step2Status = audit.stepStatuses[1]!;
  const step3Status = audit.stepStatuses[2]!;
  const step4Status = audit.stepStatuses[3]!;
  const step5Status = audit.stepStatuses[4]!;

  // Regra: A08-11, T04-02 — inclui lossPenaltyEnabled na contagem X/5
  const activeBonusCount = [
    snapshot.step3.winBonusEnabled,
    snapshot.step3.drawBonusEnabled,
    snapshot.step3.goalScoredBonusEnabled,
    snapshot.step3.cleanSheetBonusEnabled,
    snapshot.step3.lossPenaltyEnabled,
  ].filter(Boolean).length;

  const activeIndividualPrizesCount = [
    snapshot.step3.topScorerPrizeEnabled,
    snapshot.step3.bestGoalkeeperPrizeEnabled,
    snapshot.step3.fairPlayPrizeEnabled,
    snapshot.step3.topAssisterPrizeEnabled,
    snapshot.step3.mostMotmsPrizeEnabled,
    snapshot.step3.highestAvgRatingPrizeEnabled,
  ].filter(Boolean).length;

  const isMarketClosed = snapshot.step4.windowRegime === "closed";

  const isPreDeployAuto =
    snapshot.step5.draftMode === "balanced_auto" &&
    snapshot.step5.executionTiming === "pre_deploy";
  const openingBidMode = resolveEffectiveOpeningBidMode(snapshot.step5);

  const spreadLimit = snapshot.step5.maxOvrSpreadTenths / 10;
  const spreadToneClass = !simulation
    ? "text-muted-foreground"
    : simulation.hasHardRuleFailures
      ? "text-destructive"
      : !snapshot.step5.balanceOvrEnabled ||
          simulation.metrics.ovrSpread <= spreadLimit
        ? "text-primary"
        : "text-quaternary";

  const trainingCategories: string[] = [];
  if (snapshot.step4.trainingAllowStats) trainingCategories.push("Atributos");
  if (snapshot.step4.trainingAllowSpecialSkills)
    trainingCategories.push("Estrelas");
  if (snapshot.step4.trainingAllowPositions)
    trainingCategories.push("Posições");

  return (
    <SectionCard
      id="step6-dossier"
      headingLevel="h2"
      title="Dossiê Completo da Federação (Passos 01 a 05)"
      description="Revise cada bloco configurado antes de consolidar a temporada. Você pode retornar a qualquer passo sem perder a identidade preenchida."
      icon={<ClipboardList className="size-4" />}
    >
      <Accordion
        type="multiple"
        defaultValue={["step-1", "step-2", "step-5"]}
        className="space-y-3"
      >
        {/* PASSO 01 */}
        <AccordionItem
          value="step-1"
          className="rounded-lg border border-border/70 bg-bento-card/85 px-4"
        >
          <AccordionTrigger className={ACCORDION_TRIGGER_CLASS}>
            <span className="flex flex-1 flex-wrap items-center justify-between gap-2 pr-3">
              <span className="flex items-center gap-2.5">
                <span className="flex size-7 shrink-0 items-center justify-center rounded-sm border border-primary/30 bg-primary/10 text-primary">
                  <Shield className="size-3.5" aria-hidden="true" />
                </span>
                <span className="block text-left">
                  <span className="block font-heading text-xs font-black uppercase tracking-wider text-foreground">
                    Passo 01 — Setup de Base &amp; Regras
                  </span>
                  <span className="block font-sans text-[11px] text-muted-foreground tabular-nums">
                    {audit.step1Validation.clubsCount} clubes •{" "}
                    {audit.step1Validation.totalPlayersPerClub} atletas/clube •{" "}
                    {audit.step1Validation.totalSelectedPlayers} no pool
                  </span>
                </span>
              </span>
              <StepStatusPill status={step1Status} />
            </span>
          </AccordionTrigger>
          <AccordionContent className="space-y-4 pt-1">
            <StepEditBar
              stepNumber="01"
              href={WIZARD_ROUTES.setup}
              savedInSession={snapshot.persistedSteps.step1}
            />

            <dl className="grid grid-cols-2 gap-2.5 2xl:grid-cols-4">
              <DossierMetric
                label="Option File"
                value={snapshot.step1.optFileName ?? "Catálogo Padrão"}
              />
              <DossierMetric
                label="Elenco / Clube"
                value={`${audit.step1Validation.totalPlayersPerClub} atletas`}
                tone="primary"
              />
              <DossierMetric
                label="Vagas / Excedente"
                value={`${audit.step1Validation.requiredTotalForDraft} / +${audit.step1Validation.surplusPlayers}`}
                tone="secondary"
              />
              <DossierMetric
                label="Pré-Alocados"
                value={`${snapshot.step1.preAllocatedPlayers.length} atleta(s)`}
              />
            </dl>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div className="space-y-2 rounded-md border border-border/60 bg-card/45 p-3">
                <p className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                  Cotas por Posição (por clube)
                </p>
                <div className="flex flex-wrap gap-2 font-heading text-xs font-bold tabular-nums">
                  <span className="rounded-sm border border-pos-goalkeeper/40 bg-pos-goalkeeper/10 px-2 py-0.5 text-pos-goalkeeper">
                    GK: {snapshot.step1.positionCounts.goalkeepers}
                  </span>
                  <span className="rounded-sm border border-pos-defender/40 bg-pos-defender/10 px-2 py-0.5 text-pos-defender">
                    DEF: {snapshot.step1.positionCounts.defenders}
                  </span>
                  <span className="rounded-sm border border-pos-midfielder/40 bg-pos-midfielder/10 px-2 py-0.5 text-pos-midfielder">
                    MID: {snapshot.step1.positionCounts.midfielders}
                  </span>
                  <span className="rounded-sm border border-pos-forward/40 bg-pos-forward/10 px-2 py-0.5 text-pos-forward">
                    FWD: {snapshot.step1.positionCounts.forwards}
                  </span>
                </div>
              </div>

              <div className="space-y-2 rounded-md border border-border/60 bg-card/45 p-3">
                <p className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground tabular-nums">
                  Clubes Participantes ({snapshot.step1.selectedClubIds.length})
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {selectedClubEntries.map((club) => (
                    <span
                      key={club.id}
                      className="rounded-sm border border-border/70 bg-background/70 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-foreground"
                    >
                      {club.abbr}
                    </span>
                  ))}
                  {extraClubsCount > 0 && (
                    <span className="rounded-sm border border-border/70 bg-muted/60 px-2 py-0.5 font-mono text-[10px] font-bold tabular-nums text-muted-foreground">
                      +{extraClubsCount}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Faixas de OVR e Pré-Alocados (A11-09) */}
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div className="space-y-2 rounded-md border border-border/60 bg-card/45 p-3">
                <p className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground tabular-nums">
                  Faixas de Overall ({snapshot.step1.overallRules.length})
                </p>
                {snapshot.step1.overallRules.length === 0 ? (
                  <p className="font-sans text-[11px] text-muted-foreground">
                    Nenhuma cota por faixa de OVR definida (distribuição livre).
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-1.5 tabular-nums">
                    {snapshot.step1.overallRules.map((rule) => (
                      <span
                        key={rule.id}
                        className="rounded-sm border border-quaternary/35 bg-quaternary/10 px-2 py-0.5 font-heading text-[10px] font-bold uppercase text-quaternary"
                      >
                        OVR {rule.range.min}–{rule.range.max}: mín.{" "}
                        {rule.quantity}/clube
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-2 rounded-md border border-border/60 bg-card/45 p-3">
                <p className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground tabular-nums">
                  Atletas Pré-Alocados (
                  {snapshot.step1.preAllocatedPlayers.length})
                </p>
                {snapshot.step1.preAllocatedPlayers.length === 0 ? (
                  <p className="font-sans text-[11px] text-muted-foreground">
                    Nenhum jogador pré-alocado manualmente.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-1.5 tabular-nums">
                    {snapshot.step1.preAllocatedPlayers
                      .slice(0, 6)
                      .map((item) => {
                        const clubAbbr =
                          clubLookup.get(item.allocatedClubId)?.abbreviation ??
                          item.allocatedAt;
                        return (
                          <span
                            key={item.id}
                            className="rounded-sm border border-primary/30 bg-primary/10 px-2 py-0.5 font-sans text-[10px] font-semibold text-foreground"
                          >
                            {item.name} ({item.overall}) → {clubAbbr}
                          </span>
                        );
                      })}
                    {snapshot.step1.preAllocatedPlayers.length > 6 && (
                      <span className="rounded-sm border border-border/70 bg-muted/60 px-2 py-0.5 font-mono text-[10px] font-bold text-muted-foreground">
                        +{snapshot.step1.preAllocatedPlayers.length - 6}
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>
          </AccordionContent>
        </AccordionItem>

        {/* PASSO 02 */}
        <AccordionItem
          value="step-2"
          className="rounded-lg border border-border/70 bg-bento-card/85 px-4"
        >
          <AccordionTrigger className={ACCORDION_TRIGGER_CLASS}>
            <span className="flex flex-1 flex-wrap items-center justify-between gap-2 pr-3">
              <span className="flex items-center gap-2.5">
                <span className="flex size-7 shrink-0 items-center justify-center rounded-sm border border-secondary/30 bg-secondary/10 text-secondary">
                  <Trophy className="size-3.5" aria-hidden="true" />
                </span>
                <span className="block text-left">
                  <span className="block font-heading text-xs font-black uppercase tracking-wider text-foreground">
                    Passo 02 — Competições, Formatos &amp; Calendário
                  </span>
                  <span className="block font-sans text-[11px] text-muted-foreground tabular-nums">
                    {sortedLeagues.length}{" "}
                    {sortedLeagues.length === 1 ? "liga" : "ligas"} •{" "}
                    {snapshot.step2.cups.length}{" "}
                    {snapshot.step2.cups.length === 1 ? "copa" : "copas"} •{" "}
                    {audit.step2Validation.totalClubs} vagas •{" "}
                    {snapshot.step2.timezone}
                  </span>
                </span>
              </span>
              <StepStatusPill status={step2Status} />
            </span>
          </AccordionTrigger>
          <AccordionContent className="space-y-4 pt-1">
            <StepEditBar
              stepNumber="02"
              href={WIZARD_ROUTES.competitions}
              savedInSession={snapshot.persistedSteps.step2}
            />

            <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground tabular-nums">
              <span className="rounded-sm border border-border/60 bg-card/55 px-2.5 py-1">
                Fuso horário oficial:{" "}
                <strong className="font-mono text-foreground">
                  {snapshot.step2.timezone}
                </strong>
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div className="space-y-2">
                <p className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                  Ligas &amp; Pirâmide ({sortedLeagues.length})
                </p>
                <ul className="space-y-1.5">
                  {sortedLeagues.map((league) => (
                    <li
                      key={league.id}
                      className="flex items-center justify-between gap-2 rounded-md border border-border/60 bg-card/55 px-3 py-2 text-xs tabular-nums"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-heading font-bold uppercase text-foreground">
                          {league.name || `${league.divisionLevel}ª Divisão`}{" "}
                          <span className="text-muted-foreground">
                            ({league.acronym || "DIV"})
                          </span>
                        </p>
                        <p className="font-sans text-[11px] text-muted-foreground">
                          {league.leagueFormat === "points_knockout"
                            ? `Pontos + Mata-Mata Final (Top ${league.knockoutQualifiers})`
                            : "Pontos Corridos"}{" "}
                          •{" "}
                          {league.format === "round_trip"
                            ? "Turno e Returno"
                            : "Turno Único"}{" "}
                          • ↑{league.promotionSlots} / ↓{league.relegationSlots}{" "}
                          •{" "}
                          {ROUND_DATE_MODEL_SHORT_LABELS[league.roundDateModel] ??
                            league.roundDateModel}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-sm border border-border/70 bg-background/70 px-2 py-0.5 font-heading text-[10px] font-bold uppercase text-foreground">
                        {league.clubsCount} clubes
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-2">
                <p className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                  Copas &amp; Mata-Matas ({snapshot.step2.cups.length})
                </p>
                {snapshot.step2.cups.length === 0 ? (
                  <p className="rounded-md border border-dashed border-border/60 bg-card/30 px-3 py-4 text-center font-sans text-xs text-muted-foreground">
                    Nenhuma copa configurada para esta temporada.
                  </p>
                ) : (
                  <ul className="space-y-1.5">
                    {snapshot.step2.cups.map((cup) => {
                      const missingEval = evaluateCupMissingOrigins(
                        cup,
                        snapshot.step2.leagues,
                        snapshot.step2.cups,
                      );
                      const isFinalOnly =
                        cup.cupFormat === "knockout" && cup.totalSlots <= 2;
                      const legsLabel = isFinalOnly
                        ? cup.finalLegs === "two_legs"
                          ? "Final Ida/Volta"
                          : "Final Única"
                        : cup.knockoutLegs === "two_legs"
                          ? "Ida/Volta"
                          : "Jogo Único";

                      return (
                        <li
                          key={cup.id}
                          className="flex flex-col gap-1.5 rounded-md border border-border/60 bg-card/55 px-3 py-2 text-xs tabular-nums"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <p className="truncate font-heading font-bold uppercase text-foreground">
                                {cup.name || "Copa"}
                              </p>
                              <p className="font-sans text-[11px] text-muted-foreground">
                                {CUP_CATEGORY_LABELS[cup.category]} •{" "}
                                {CUP_FORMAT_LABELS[cup.cupFormat]} • {legsLabel}{" "}
                                • {cup.qualificationRules.length} regra(s) de
                                classificação •{" "}
                                {ROUND_DATE_MODEL_SHORT_LABELS[
                                  cup.roundDateModel
                                ] ?? cup.roundDateModel}
                              </p>
                            </div>
                            <span className="shrink-0 rounded-sm border border-secondary/35 bg-secondary/10 px-2 py-0.5 font-heading text-[10px] font-bold uppercase text-secondary">
                              {cup.totalSlots} vagas
                            </span>
                          </div>

                          {/* Regra: CMP-QLF-02 (7C-2) — linha dedicada no Dossiê expondo contingência T1 ativa em pt-BR */}
                          {missingEval.hasPendingOrigins && (
                            <p
                              className={cn(
                                "flex items-center gap-1.5 border-t border-border/40 pt-1.5 font-sans text-[11px] font-semibold",
                                cup.missingOriginContingency === null
                                  ? "text-destructive"
                                  : "text-quaternary",
                              )}
                            >
                              {cup.missingOriginContingency === null ? (
                                <AlertTriangle
                                  className="size-3.5 shrink-0"
                                  aria-hidden="true"
                                />
                              ) : (
                                <ShieldAlert
                                  className="size-3.5 shrink-0"
                                  aria-hidden="true"
                                />
                              )}
                              <span>
                                Contingência T1:{" "}
                                {cup.missingOriginContingency === null
                                  ? "Pendente de definição obrigatória no Passo 02"
                                  : MISSING_ORIGIN_CONTINGENCY_LABELS[
                                      cup.missingOriginContingency
                                    ].title}
                              </span>
                            </p>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </div>
          </AccordionContent>
        </AccordionItem>

        {/* PASSO 03 */}
        <AccordionItem
          value="step-3"
          className="rounded-lg border border-border/70 bg-bento-card/85 px-4"
        >
          <AccordionTrigger className={ACCORDION_TRIGGER_CLASS}>
            <span className="flex flex-1 flex-wrap items-center justify-between gap-2 pr-3">
              <span className="flex items-center gap-2.5">
                <span className="flex size-7 shrink-0 items-center justify-center rounded-sm border border-quaternary/35 bg-quaternary/10 text-quaternary">
                  <Coins className="size-3.5" aria-hidden="true" />
                </span>
                <span className="block text-left">
                  <span className="block font-heading text-xs font-black uppercase tracking-wider text-foreground">
                    Passo 03 — Orçamento &amp; Premiações
                  </span>
                  <span className="block font-sans text-[11px] text-muted-foreground tabular-nums">
                    {BUDGET_MODE_LABELS[snapshot.step3.budgetMode]} • Injeção:{" "}
                    {formatCompactCurrencyAmount(
                      audit.step3Validation.budgetMetrics.totalInjected,
                      currency,
                    )}
                  </span>
                </span>
              </span>
              <StepStatusPill status={step3Status} />
            </span>
          </AccordionTrigger>
          <AccordionContent className="space-y-4 pt-1">
            <StepEditBar
              stepNumber="03"
              href={WIZARD_ROUTES.finances}
              savedInSession={snapshot.persistedSteps.step3}
            />

            <dl className="grid grid-cols-2 gap-2.5 2xl:grid-cols-4">
              <DossierMetric
                label="Média / Clube"
                value={formatCompactCurrencyAmount(
                  audit.step3Validation.budgetMetrics.averagePerClub,
                  currency,
                )}
                tone="primary"
              />
              <DossierMetric
                label="Salários"
                value={
                  snapshot.step3.salariesEnabled
                    ? `${snapshot.step3.ovrSalaryTiers.length} faixas • Por rodada`
                    : "Desativado"
                }
              />
              <DossierMetric
                label="Saldo Projetado"
                value={formatCompactCurrencyAmount(
                  audit.step3Validation.projection.projectedEndBalance,
                  currency,
                )}
                tone={
                  audit.step3Validation.projection.projectedEndBalance < 0
                    ? "quaternary"
                    : "secondary"
                }
              />
              <DossierMetric
                label="Pool de Prêmios"
                value={formatCompactCurrencyAmount(
                  audit.step3Validation.projection.totalSeasonPrizesPool,
                  currency,
                )}
              />
            </dl>

            {/* Regra: A08-11, T04-02 — activeBonusCount/5 + Tabela OVR + Prêmios Individuais + Visibilidade + Seção 7 */}
            <div className="flex flex-wrap gap-2 text-[11px] text-muted-foreground tabular-nums">
              <span className="rounded-sm border border-border/60 bg-card/55 px-2.5 py-1">
                Reserva no lance:{" "}
                <strong className="text-foreground">
                  {snapshot.step3.reserveBalanceOnBid ? "Ativa" : "Desativada"}
                </strong>
              </span>
              <span className="rounded-sm border border-border/60 bg-card/55 px-2.5 py-1">
                Teto salarial:{" "}
                <strong className="text-foreground">
                  {snapshot.step3.salariesEnabled &&
                  snapshot.step3.salaryCapEnabled
                    ? formatCurrencyAmount(
                        snapshot.step3.salaryCapAmount,
                        currency,
                      )
                    : "Sem teto"}
                </strong>
              </span>
              <span className="rounded-sm border border-border/60 bg-card/55 px-2.5 py-1">
                Bônus/penalidade de jogo:{" "}
                <strong className="text-foreground">
                  {activeBonusCount}/5
                </strong>
              </span>
              <span className="rounded-sm border border-border/60 bg-card/55 px-2.5 py-1">
                Tabela OVR:{" "}
                <strong className="text-foreground">
                  {snapshot.step3.ovrReferenceValueEnabled
                    ? `Ativa (${snapshot.step3.ovrReferenceValueTiers.length} faixas)`
                    : "Desativada"}
                </strong>
              </span>
              <span className="rounded-sm border border-border/60 bg-card/55 px-2.5 py-1">
                Prêmios individuais:{" "}
                <strong className="text-foreground">
                  {activeIndividualPrizesCount}/6 globais
                </strong>
              </span>
              <span className="rounded-sm border border-border/60 bg-card/55 px-2.5 py-1">
                Visibilidade do saldo:{" "}
                <strong className="text-foreground">
                  {snapshot.step3.balanceVisibility === "public"
                    ? "Pública"
                    : "Clube e Admins"}
                </strong>
              </span>
              {snapshot.step3.marketPurchaseTaxEnabled && (
                <span className="rounded-sm border border-border/60 bg-card/55 px-2.5 py-1">
                  Taxa de compra:{" "}
                  <strong className="text-foreground">
                    {snapshot.step3.marketPurchaseTaxPercent}%
                  </strong>
                </span>
              )}
              {snapshot.step3.playerReleaseRefundMode === "percentage" && (
                <span className="rounded-sm border border-border/60 bg-card/55 px-2.5 py-1">
                  Reembolso dispensa:{" "}
                  <strong className="text-foreground">
                    {snapshot.step3.playerReleaseRefundPercent}%
                  </strong>
                </span>
              )}
              {snapshot.step3.balanceCap !== null && (
                <span className="rounded-sm border border-border/60 bg-card/55 px-2.5 py-1">
                  Teto de caixa:{" "}
                  <strong className="text-foreground">
                    {formatCompactCurrencyAmount(
                      snapshot.step3.balanceCap,
                      currency,
                    )}
                  </strong>
                </span>
              )}
            </div>
          </AccordionContent>
        </AccordionItem>

        {/* PASSO 04 */}
        <AccordionItem
          value="step-4"
          className="rounded-lg border border-border/70 bg-bento-card/85 px-4"
        >
          <AccordionTrigger className={ACCORDION_TRIGGER_CLASS}>
            <span className="flex flex-1 flex-wrap items-center justify-between gap-2 pr-3">
              <span className="flex items-center gap-2.5">
                <span className="flex size-7 shrink-0 items-center justify-center rounded-sm border border-secondary/30 bg-secondary/10 text-secondary">
                  <Gavel className="size-3.5" aria-hidden="true" />
                </span>
                <span className="block text-left">
                  <span className="block font-heading text-xs font-black uppercase tracking-wider text-foreground">
                    Passo 04 — Operação, Disciplina, Treinos &amp; Mercado
                  </span>
                  <span className="block font-sans text-[11px] text-muted-foreground tabular-nums">
                    Mercado: {WINDOW_REGIME_LABELS[snapshot.step4.windowRegime]}{" "}
                    • {RESULT_DETAIL_LABELS[snapshot.step4.resultDetailLevel]}
                  </span>
                </span>
              </span>
              <StepStatusPill status={step4Status} />
            </span>
          </AccordionTrigger>
          <AccordionContent className="space-y-4 pt-1">
            <StepEditBar
              stepNumber="04"
              href={WIZARD_ROUTES.market}
              savedInSession={snapshot.persistedSteps.step4}
            />

            <dl className="grid grid-cols-2 gap-2.5 2xl:grid-cols-4">
              <DossierMetric
                label="Registro de Placar"
                value={REGISTER_MODE_LABELS[snapshot.step4.registerMode]}
              />
              <DossierMetric
                label="Aprovação / Conflito"
                value={
                  snapshot.step4.registerMode === "admin"
                    ? "Direta (admin)"
                    : snapshot.step4.approvalMode === "auto_timed"
                      ? `Auto (${snapshot.step4.autoApprovalHours}h) • ${CONFLICT_RESOLVER_LABELS[snapshot.step4.conflictResolver]}`
                      : `${APPROVAL_MODE_LABELS[snapshot.step4.approvalMode]} • ${CONFLICT_RESOLVER_LABELS[snapshot.step4.conflictResolver]}`
                }
              />
              <DossierMetric
                label="Prazo Expirado / W.O."
                value={`${EXPIRE_ACTION_LABELS[snapshot.step4.expireAction]} (${snapshot.step4.woDefaultWinnerGoals}×0)`}
              />
              <DossierMetric
                label="Abertura de Leilão"
                value={
                  isMarketClosed
                    ? "Bloqueado"
                    : AUCTION_OPENER_LABELS[snapshot.step4.auctionOpenerRole]
                }
                tone={isMarketClosed ? "default" : "secondary"}
              />
            </dl>

            {/* Regra: A09-11, A10-12 — exibe Disciplina 04C, Print/Notas, Treinos 04D e Mercado 04E ("Bloqueado" quando closed) */}
            <div className="flex flex-wrap gap-2 text-[11px] text-muted-foreground tabular-nums">
              <span className="rounded-sm border border-border/60 bg-card/55 px-2.5 py-1">
                Notas dos atletas:{" "}
                <strong className="text-foreground">
                  {PLAYER_RATINGS_MODE_LABELS[snapshot.step4.playerRatingsMode]}
                </strong>
              </span>
              <span className="rounded-sm border border-border/60 bg-card/55 px-2.5 py-1">
                Print obrigatório:{" "}
                <strong className="text-foreground">
                  {snapshot.step4.registerMode === "admin"
                    ? "Não aplicável"
                    : snapshot.step4.requireScoreScreenshot
                      ? "Sim"
                      : "Opcional"}
                </strong>
              </span>
              <span className="rounded-sm border border-border/60 bg-card/55 px-2.5 py-1">
                Disciplina:{" "}
                <strong className="text-foreground">
                  {!snapshot.step4.yellowCardSuspensionEnabled &&
                  !snapshot.step4.redCardSuspensionEnabled
                    ? "Sem suspensões"
                    : [
                        snapshot.step4.yellowCardSuspensionEnabled
                          ? `${snapshot.step4.yellowCardsThreshold} amarelos`
                          : null,
                        snapshot.step4.redCardSuspensionEnabled
                          ? `vermelho (${snapshot.step4.redCardSuspensionMatches}j)`
                          : null,
                      ]
                        .filter(Boolean)
                        .join(" • ") +
                      ` (${CARD_COUNT_SCOPE_LABELS[snapshot.step4.cardCountScope]})`}
                </strong>
              </span>
              {snapshot.step4.woFineEnabled && (
                <span className="rounded-sm border border-border/60 bg-card/55 px-2.5 py-1">
                  Multa por W.O.:{" "}
                  <strong className="text-foreground">
                    {formatCompactCurrencyAmount(
                      snapshot.step4.woFineAmount,
                      currency,
                    )}
                  </strong>
                </span>
              )}
              <span className="rounded-sm border border-border/60 bg-card/55 px-2.5 py-1">
                Treinos:{" "}
                <strong className="text-foreground">
                  {snapshot.step4.trainingEnabled
                    ? `${trainingCategories.join(", ")} • ${snapshot.step4.trainingClubSlotLimit} vagas • Teto ${snapshot.step4.maxAttributeCap}`
                    : "Desativados"}
                </strong>
              </span>
              <span className="rounded-sm border border-border/60 bg-card/55 px-2.5 py-1">
                Janelas:{" "}
                <strong className="text-foreground">
                  {snapshot.step4.windowRegime === "fixed_windows"
                    ? `${snapshot.step4.transferWindows.length} janela(s)`
                    : WINDOW_REGIME_LABELS[snapshot.step4.windowRegime]}
                </strong>
              </span>
              <span className="rounded-sm border border-border/60 bg-card/55 px-2.5 py-1">
                Propostas diretas:{" "}
                <strong className="text-foreground">
                  {isMarketClosed
                    ? "Bloqueado"
                    : snapshot.step4.directProposalsEnabled
                      ? snapshot.step4.allowPlayerSwaps
                        ? "Ativas (com trocas)"
                        : "Ativas (sem trocas)"
                      : "Desativadas"}
                </strong>
              </span>
              <span className="rounded-sm border border-border/60 bg-card/55 px-2.5 py-1">
                Anti-sniping:{" "}
                <strong className="text-foreground">
                  {isMarketClosed
                    ? "Bloqueado"
                    : snapshot.step4.auctionAntiSnipingEnabled
                      ? `+${snapshot.step4.auctionAntiSnipingExtensionMinutes}m`
                      : "Desativado"}
                </strong>
              </span>
              <span className="rounded-sm border border-border/60 bg-card/55 px-2.5 py-1">
                Empréstimos:{" "}
                <strong className="text-foreground">
                  {isMarketClosed
                    ? "Bloqueado"
                    : snapshot.step4.loansEnabled
                      ? `Permitidos (até ${snapshot.step4.loanMaxDurationRounds} rod.)`
                      : "Desativados"}
                </strong>
              </span>
            </div>
          </AccordionContent>
        </AccordionItem>

        {/* PASSO 05 */}
        <AccordionItem
          value="step-5"
          className="rounded-lg border border-border/70 bg-bento-card/85 px-4"
        >
          <AccordionTrigger className={ACCORDION_TRIGGER_CLASS}>
            <span className="flex flex-1 flex-wrap items-center justify-between gap-2 pr-3">
              <span className="flex items-center gap-2.5">
                <span className="flex size-7 shrink-0 items-center justify-center rounded-sm border border-primary/35 bg-primary/10 text-primary">
                  <Dices className="size-3.5" aria-hidden="true" />
                </span>
                <span className="block text-left">
                  <span className="block font-heading text-xs font-black uppercase tracking-wider text-foreground">
                    Passo 05 — Sorteio do Draft
                  </span>
                  <span className="block font-sans text-[11px] text-muted-foreground tabular-nums">
                    {DRAFT_MODE_LABELS[snapshot.step5.draftMode]} • Seed:{" "}
                    {snapshot.step5.seed || "—"} •{" "}
                    {isPreDeployAuto
                      ? "Trava automática no deploy"
                      : "Execução pós-deploy"}
                  </span>
                </span>
              </span>
              <StepStatusPill status={step5Status} />
            </span>
          </AccordionTrigger>
          <AccordionContent className="space-y-4 pt-1">
            <StepEditBar
              stepNumber="05"
              href={WIZARD_ROUTES.draft}
              savedInSession={snapshot.persistedSteps.step5}
            />

            <dl className="grid grid-cols-2 gap-2.5 2xl:grid-cols-4">
              <DossierMetric
                label="Execução"
                value={DRAFT_EXECUTION_LABELS[snapshot.step5.executionTiming]}
                tone="primary"
              />
              <DossierMetric
                label="Ordem dos Clubes"
                value={DRAFT_CLUB_ORDER_LABELS[snapshot.step5.clubOrderMode]}
              />
              <DossierMetric
                label="Equilíbrio OVR"
                value={
                  snapshot.step5.balanceOvrEnabled
                    ? `Meta ≤ ${formatOvrSpread(snapshot.step5.maxOvrSpreadTenths)}`
                    : "Livre"
                }
              />
              <DossierMetric
                label="Excedentes"
                value={DRAFT_SURPLUS_LABELS[snapshot.step5.surplusPolicy]}
                tone="secondary"
              />
            </dl>

            {snapshot.step5.draftMode !== "balanced_auto" && (
              <div className="flex flex-wrap gap-2 text-[11px] text-muted-foreground tabular-nums">
                <span className="rounded-sm border border-border/60 bg-card/55 px-2.5 py-1">
                  {snapshot.step5.draftMode === "opening_auction"
                    ? "Tempo nomeação"
                    : "Tempo por pick"}
                  :{" "}
                  <strong className="text-foreground">
                    {snapshot.step5.pickTimerSeconds}s
                  </strong>
                </span>
                <span className="rounded-sm border border-border/60 bg-card/55 px-2.5 py-1">
                  Timeout:{" "}
                  <strong className="text-foreground">
                    {DRAFT_TIMEOUT_LABELS[snapshot.step5.timeoutPolicy]}
                  </strong>
                </span>
                {snapshot.step5.draftMode === "opening_auction" && (
                  <>
                    <span className="rounded-sm border border-border/60 bg-card/55 px-2.5 py-1">
                      Lote:{" "}
                      <strong className="text-foreground">
                        {snapshot.step5.auctionLotTimerSeconds ??
                          DEFAULT_AUCTION_LOT_TIMER_SECONDS}
                        s (anti-sniping{" "}
                        {snapshot.step5.auctionAntiSnipingWindowSec ??
                          DEFAULT_AUCTION_ANTI_SNIPING_WINDOW_SEC}
                        s/+
                        {snapshot.step5.auctionAntiSnipingExtensionSec ??
                          DEFAULT_AUCTION_ANTI_SNIPING_EXTENSION_SEC}
                        s)
                      </strong>
                    </span>
                    <span className="rounded-sm border border-border/60 bg-card/55 px-2.5 py-1">
                      Piso / Incremento:{" "}
                      <strong className="text-foreground">
                        {openingBidMode === "ovr_reference_pct"
                          ? `${snapshot.step5.openingBidOvrPercent ?? DEFAULT_OPENING_BID_OVR_PERCENT}% Tabela OVR`
                          : formatCompactCurrencyAmount(
                              snapshot.step5.fixedOpeningBid ??
                                DEFAULT_FIXED_OPENING_BID,
                              currency,
                            )}{" "}
                        / +
                        {formatCompactCurrencyAmount(
                          snapshot.step5.minBidIncrement ??
                            DEFAULT_MIN_BID_INCREMENT,
                          currency,
                        )}
                      </strong>
                    </span>
                  </>
                )}
              </div>
            )}

            {simulation && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border/60 bg-card/45 px-3 py-2.5 text-xs tabular-nums">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-muted-foreground">
                  <span>
                    Média OVR:{" "}
                    <strong className="font-heading text-foreground">
                      {formatOvrAverage(simulation.metrics.overallAverageOvr)}
                    </strong>
                  </span>
                  <span>
                    Desvio entre clubes:{" "}
                    <strong className={cn("font-heading", spreadToneClass)}>
                      Δ {formatOvrAverage(simulation.metrics.ovrSpread)}
                    </strong>
                  </span>
                  <span>
                    Clubes 100% conformes:{" "}
                    <strong className="font-heading text-foreground">
                      {simulation.metrics.clubsMeetingAllRules}/
                      {simulation.metrics.totalClubs}
                    </strong>
                  </span>
                </div>
                <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                  Hash do Sorteio: {simulation.snapshotFingerprint.slice(0, 12)}
                </span>
              </div>
            )}
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </SectionCard>
  );
}
