"use client";

import { type ReactNode, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowDown,
  CheckCircle2,
  GitBranch,
  LayoutGrid,
  ListOrdered,
  Network,
  Swords,
  Trophy,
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
  DialogTrigger,
} from "@repo/ui/components/ui/dialog";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@repo/ui/components/ui/tooltip";
import { cn } from "@repo/ui/lib/utils";
import {
  buildCompetitionReferences,
  buildCupRelationFlow,
  getCupCriticalIssues,
  getKnockoutStageName,
  type CupFlowStageNode,
} from "./competition-validation";
import {
  CUP_CATEGORY_LABELS,
  CUP_FORMAT_LABELS,
  type CupConfig,
  type LeagueConfig,
} from "./types";
import { useCupFlowMeasurements } from "./use-cup-flow-measurements";

interface CupRelationsModalProps {
  cup: CupConfig;
  allLeagues: LeagueConfig[];
  allCups: CupConfig[];
  totalFederationClubs?: number;
  trigger?: ReactNode;
}

function StageIcon({ kind }: { kind: CupFlowStageNode["accentKind"] }) {
  switch (kind) {
    case "groups":
      return (
        <LayoutGrid className="w-4 h-4 text-secondary" aria-hidden="true" />
      );
    case "league":
      return (
        <ListOrdered className="w-4 h-4 text-secondary" aria-hidden="true" />
      );
    case "knockout":
      return <Swords className="w-4 h-4 text-primary" aria-hidden="true" />;
  }
}

function CupRelationsModalBody({
  cup,
  allLeagues,
  allCups,
  totalFederationClubs,
}: {
  cup: CupConfig;
  allLeagues: LeagueConfig[];
  allCups: CupConfig[];
  totalFederationClubs?: number;
}) {
  const [hoveredEdgeId, setHoveredEdgeId] = useState<string | null>(null);
  const [canvasEl, setCanvasEl] = useState<HTMLDivElement | null>(null);

  const { sourceNodes, stageNodes, edges, summary } = useMemo(
    () => buildCupRelationFlow(cup, allLeagues, allCups),
    [cup, allLeagues, allCups],
  );

  const criticalIssues = useMemo(
    () =>
      getCupCriticalIssues(cup, allLeagues, allCups, summary, {
        allReferences: buildCompetitionReferences(allLeagues, allCups),
        totalFederationClubs,
      }),
    [cup, allLeagues, allCups, summary, totalFederationClubs],
  );

  const { canvasSize, measuredEdges } = useCupFlowMeasurements(canvasEl, edges);

  const cupName = cup.name.trim() || "Copa sem nome";
  const hasSecondaryKnockoutFlow =
    cup.cupFormat === "groups_knockout" || cup.cupFormat === "league_knockout";
  const hasByeStage = stageNodes.some((s) => s.id === "knockout_bye");

  const advancingFromInitial =
    cup.cupFormat === "groups_knockout"
      ? cup.groupsCount * cup.advancePerGroup
      : cup.cupFormat === "league_knockout"
        ? cup.leagueStageQualifiers
        : 0;

  const hasIssues = criticalIssues.length > 0;

  const quotaTone = hasIssues
    ? "text-destructive border-destructive/30 bg-destructive/10"
    : summary.isExactMatch
      ? "text-primary border-primary/30 bg-primary/10"
      : "text-quaternary border-quaternary/30 bg-quaternary/10";

  return (
    <>
      <DialogHeader className="relative bg-bento-card border-b border-border/60 px-6 py-4 space-y-2 text-left shrink-0">
        <div
          aria-hidden="true"
          className="absolute top-0 left-0 w-1 h-full"
          style={{ backgroundColor: cup.color }}
        />

        <div className="flex flex-wrap items-center justify-between gap-3 pr-8">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="bg-secondary/15 border border-secondary/30 text-secondary text-[10px] font-heading font-bold uppercase tracking-widest px-2 py-0.5 rounded-sm">
                Fluxo de Classificação
              </span>
              <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-muted-foreground">
                {CUP_CATEGORY_LABELS[cup.category]} •{" "}
                {CUP_FORMAT_LABELS[cup.cupFormat]}
              </span>
            </div>

            <DialogTitle className="font-heading font-black text-xl uppercase tracking-tight text-foreground flex items-center gap-2">
              <Trophy
                className="w-5 h-5 text-secondary shrink-0"
                aria-hidden="true"
              />
              {cupName}
            </DialogTitle>
          </div>

          <div
            className={cn(
              "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm border font-mono text-xs font-bold uppercase tracking-wider tabular-nums",
              quotaTone,
            )}
          >
            {!hasIssues && summary.isExactMatch ? (
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            {summary.allocatedSlots} / {cup.totalSlots} clubes únicos
          </div>
        </div>

        <DialogDescription className="text-xs text-muted-foreground">
          Relações entre as competições de origem, vagas e posições
          classificatórias até a fase de entrada na copa. Passe o mouse ou foque
          qualquer conexão para destacar o trajeto.
        </DialogDescription>
      </DialogHeader>

      <div
        className="flex-1 overflow-auto scrollbar-thin"
        style={{
          backgroundImage:
            "radial-gradient(circle, color-mix(in srgb, var(--border) 85%, transparent) 1px, transparent 1px)",
          backgroundSize: "20px 20px",
        }}
      >
        {edges.length === 0 ? (
          <div className="p-10 flex flex-col items-center justify-center text-center gap-3">
            <div
              aria-hidden="true"
              className="w-12 h-12 rounded-lg bg-secondary/10 border border-secondary/30 flex items-center justify-center"
            >
              <GitBranch className="w-6 h-6 text-secondary" />
            </div>
            <h3 className="font-heading font-bold text-sm uppercase tracking-wider text-foreground">
              Nenhuma conexão configurada
            </h3>
            <p className="text-xs text-muted-foreground max-w-md">
              Adicione origens na aba{" "}
              <strong className="text-foreground">
                Classificação &amp; Vagas
              </strong>{" "}
              desta copa para visualizar o diagrama de classificação.
            </p>
          </div>
        ) : (
          <TooltipProvider delayDuration={120}>
            {/* Desktop (lg+): Diagrama de nós conectado por curvas SVG */}
            <div className="hidden lg:block p-6">
              <div className="grid grid-cols-[minmax(210px,255px)_minmax(220px,1fr)_minmax(240px,290px)] gap-0 mb-3 px-1">
                <span className="text-[10px] font-heading font-bold uppercase tracking-widest text-muted-foreground">
                  Origens ({sourceNodes.length})
                </span>
                <span className="text-[10px] font-heading font-bold uppercase tracking-widest text-muted-foreground text-center">
                  Vagas &amp; Posições
                </span>
                <span className="text-[10px] font-heading font-bold uppercase tracking-widest text-muted-foreground">
                  Destino na Copa
                </span>
              </div>

              <div
                ref={setCanvasEl}
                className="relative grid grid-cols-[minmax(210px,255px)_minmax(220px,1fr)_minmax(240px,290px)] items-center gap-0 min-h-[260px]"
              >
                {canvasSize.width > 0 && canvasSize.height > 0 && (
                  <svg
                    aria-hidden="true"
                    width={canvasSize.width}
                    height={canvasSize.height}
                    className="pointer-events-none absolute inset-0 overflow-visible z-10"
                  >
                    {measuredEdges.map((item) => {
                      const isDimmed =
                        hoveredEdgeId !== null &&
                        hoveredEdgeId !== item.edge.id;
                      const isHighlighted = hoveredEdgeId === item.edge.id;
                      const strokeColor = item.edge.hasIssue
                        ? "var(--destructive)"
                        : item.edge.sourceColor;
                      const arrowTipX = item.x2 - 8;
                      const arrowBaseX = item.x2 - 15;
                      const d = `M ${item.x1} ${item.y1} C ${item.cx} ${item.y1}, ${item.cx} ${item.y2}, ${arrowBaseX + 2} ${item.y2}`;

                      return (
                        <g
                          key={item.edge.id}
                          className="transition-opacity motion-reduce:transition-none duration-200"
                          style={{ opacity: isDimmed ? 0.18 : 1 }}
                        >
                          {isHighlighted && (
                            <path
                              d={d}
                              fill="none"
                              stroke={strokeColor}
                              strokeWidth={6}
                              strokeOpacity={0.22}
                            />
                          )}
                          <path
                            d={d}
                            fill="none"
                            stroke={strokeColor}
                            strokeWidth={isHighlighted ? 2.5 : 1.75}
                            strokeDasharray={
                              item.edge.hasIssue ? "5 4" : undefined
                            }
                          />
                          <polygon
                            points={`${arrowBaseX},${item.y2 - 4} ${arrowTipX},${item.y2} ${arrowBaseX},${item.y2 + 4}`}
                            fill={strokeColor}
                          />
                        </g>
                      );
                    })}
                  </svg>
                )}

                <div className="pointer-events-none absolute inset-0 z-20">
                  {measuredEdges.map((item) => {
                    const isDimmed =
                      hoveredEdgeId !== null && hoveredEdgeId !== item.edge.id;
                    const isHighlighted = hoveredEdgeId === item.edge.id;
                    const countLabel =
                      item.edge.slotsCount === 1
                        ? "1 time"
                        : `${item.edge.slotsCount} times`;

                    return (
                      <Tooltip key={item.edge.id}>
                        <TooltipTrigger asChild>
                          <button
                            type="button"
                            onMouseEnter={() => setHoveredEdgeId(item.edge.id)}
                            onMouseLeave={() => setHoveredEdgeId(null)}
                            onFocus={() => setHoveredEdgeId(item.edge.id)}
                            onBlur={() => setHoveredEdgeId(null)}
                            aria-label={`${item.edge.sourceName} envia ${countLabel} (${item.edge.positionsLabel}) para ${item.edge.targetStageLabel}${item.edge.issueReason ? ` — Atenção: ${item.edge.issueReason}` : ""}`}
                            style={{
                              left: `${item.pillX}px`,
                              top: `${item.pillY}px`,
                              borderColor: item.edge.hasIssue
                                ? "var(--destructive)"
                                : isHighlighted
                                  ? item.edge.sourceColor
                                  : undefined,
                            }}
                            className={cn(
                              "pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 inline-flex items-center gap-1.5 rounded-full border bg-background/95 px-2.5 py-1 shadow-md backdrop-blur-sm transition-all motion-reduce:transition-none duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                              item.edge.hasIssue
                                ? "border-destructive/70"
                                : "border-border/80 hover:border-foreground/60",
                              isHighlighted &&
                                "motion-safe:scale-105 shadow-lg z-30",
                              isDimmed && "opacity-30",
                            )}
                          >
                            <span
                              aria-hidden="true"
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{
                                backgroundColor: item.edge.hasIssue
                                  ? "var(--destructive)"
                                  : item.edge.sourceColor,
                              }}
                            />
                            <span className="font-heading font-bold text-[11px] text-foreground whitespace-nowrap tabular-nums">
                              {countLabel}
                            </span>
                            <span
                              aria-hidden="true"
                              className="w-px h-3 bg-border"
                            />
                            <span className="font-mono font-bold text-[10px] text-secondary whitespace-nowrap tabular-nums">
                              {item.edge.compactPositionsLabel}
                            </span>
                          </button>
                        </TooltipTrigger>

                        <TooltipContent
                          sideOffset={8}
                          className="flex flex-col gap-1.5 p-3 max-w-72 bg-popover border border-border shadow-xl z-50"
                        >
                          <div className="flex items-center justify-between gap-2 border-b border-border/40 pb-1.5">
                            <span className="font-heading font-bold text-xs text-foreground">
                              {item.edge.sourceName} →{" "}
                              {item.edge.targetStageLabel}
                            </span>
                          </div>
                          <p className="text-xs text-muted-foreground leading-relaxed">
                            {item.edge.detailText}
                          </p>
                          <div className="flex flex-wrap items-center gap-2 pt-1 text-[10px] font-mono uppercase tracking-wider">
                            <span className="px-1.5 py-0.5 rounded-sm bg-muted text-foreground font-bold">
                              Posições: {item.edge.positionsLabel}
                            </span>
                            {item.edge.issueReason && (
                              <span className="px-1.5 py-0.5 rounded-sm bg-destructive/15 text-destructive font-bold">
                                {item.edge.issueReason}
                              </span>
                            )}
                          </div>
                        </TooltipContent>
                      </Tooltip>
                    );
                  })}
                </div>

                {/* Coluna 1: Nós de Origem */}
                <div className="flex flex-col gap-4 z-20">
                  {sourceNodes.map((node) => {
                    const hasMultipleEdges = node.edges.length > 1;
                    const singleEdge = node.edges[0];
                    const isNodeHighlighted = node.edges.some(
                      (e) => e.id === hoveredEdgeId,
                    );

                    return (
                      <div
                        key={node.id}
                        onMouseEnter={() => {
                          if (singleEdge && !hasMultipleEdges) {
                            setHoveredEdgeId(singleEdge.id);
                          }
                        }}
                        onMouseLeave={() => setHoveredEdgeId(null)}
                        className={cn(
                          "relative rounded-lg border bg-card/95 transition-all motion-reduce:transition-none duration-200 shadow-sm",
                          isNodeHighlighted
                            ? "border-foreground/40 shadow-md"
                            : "border-border/70",
                        )}
                      >
                        <div
                          aria-hidden="true"
                          className="absolute top-0 left-0 w-1 h-full rounded-l-lg"
                          style={{ backgroundColor: node.color }}
                        />

                        <div className="px-3.5 py-3 pl-4">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-heading font-bold text-sm text-foreground truncate">
                              {node.name}
                            </span>
                            <span className="text-[9px] font-mono font-bold uppercase tracking-widest px-1.5 py-0.5 rounded-sm bg-muted text-muted-foreground shrink-0">
                              {node.badge}
                            </span>
                          </div>
                          <span className="block text-[11px] text-muted-foreground mt-0.5 tabular-nums">
                            {node.totalClubsLabel}
                          </span>

                          {hasMultipleEdges && (
                            <div className="mt-2.5 pt-2 border-t border-border/40 flex flex-col gap-1.5">
                              {node.edges.map((edge) => (
                                <button
                                  key={edge.id}
                                  type="button"
                                  onMouseEnter={() => setHoveredEdgeId(edge.id)}
                                  onMouseLeave={() => setHoveredEdgeId(null)}
                                  onFocus={() => setHoveredEdgeId(edge.id)}
                                  onBlur={() => setHoveredEdgeId(null)}
                                  aria-label={`Destacar conexão ${edge.sourceName} (${edge.positionsLabel}): ${edge.slotsCount} ${edge.slotsCount === 1 ? "time" : "times"}`}
                                  className="relative w-full text-left flex items-center justify-between gap-2 text-[11px] py-1 px-1.5 pr-2 rounded-sm hover:bg-muted/30 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                >
                                  <span className="font-mono font-bold text-foreground/90 tabular-nums">
                                    {edge.compactPositionsLabel}
                                  </span>
                                  <span className="text-muted-foreground tabular-nums">
                                    {edge.slotsCount}{" "}
                                    {edge.slotsCount === 1 ? "time" : "times"}
                                  </span>

                                  <span
                                    data-source-port={edge.id}
                                    aria-hidden="true"
                                    className="absolute -right-[21px] top-1/2 -translate-y-1/2 w-3 h-3 rounded-full border-2 border-background shadow-sm"
                                    style={{
                                      backgroundColor: edge.hasIssue
                                        ? "var(--destructive)"
                                        : node.color,
                                    }}
                                  />
                                </button>
                              ))}
                            </div>
                          )}
                        </div>

                        {!hasMultipleEdges && singleEdge && (
                          <span
                            data-source-port={singleEdge.id}
                            aria-hidden="true"
                            className="absolute -right-1.5 top-1/2 -translate-y-1/2 w-3 h-3 rounded-full border-2 border-background shadow-sm"
                            style={{
                              backgroundColor: singleEdge.hasIssue
                                ? "var(--destructive)"
                                : node.color,
                            }}
                          />
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Coluna 2: Espaço central das conexões SVG */}
                <div aria-hidden="true" className="min-h-[220px]" />

                {/* Coluna 3: Destino na Copa e suas Fases */}
                <div className="z-20">
                  <div className="rounded-xl border border-secondary/35 bg-bento-card/95 p-4 space-y-3 shadow-lg">
                    <div className="flex items-center justify-between gap-2 border-b border-border/50 pb-2.5">
                      <div className="flex items-center gap-2 min-w-0">
                        <Trophy
                          className="w-4 h-4 text-secondary shrink-0"
                          aria-hidden="true"
                        />
                        <span className="font-heading font-bold text-sm uppercase tracking-wide text-foreground truncate">
                          {cupName}
                        </span>
                      </div>
                      <span className="text-[10px] font-mono font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-sm bg-secondary/10 border border-secondary/30 text-secondary shrink-0 tabular-nums">
                        {cup.totalSlots} vagas
                      </span>
                    </div>

                    <div className="flex flex-col gap-3">
                      {stageNodes.map((stage, idx) => {
                        const isTargetHighlighted = edges.some(
                          (e) =>
                            e.id === hoveredEdgeId &&
                            e.targetStageId === stage.id,
                        );
                        const isInitialWithDownstream =
                          idx === 0 && hasSecondaryKnockoutFlow;
                        const isByeWithDownstream =
                          stage.id === "knockout_bye" &&
                          hasSecondaryKnockoutFlow;

                        return (
                          <div key={stage.id} className="flex flex-col">
                            <div
                              className={cn(
                                "relative rounded-lg border p-3.5 bg-card/90 transition-all motion-reduce:transition-none duration-200",
                                isTargetHighlighted
                                  ? "border-secondary ring-1 ring-secondary/40"
                                  : "border-border/70",
                              )}
                            >
                              <span
                                data-target-port={stage.id}
                                aria-hidden="true"
                                className="absolute -left-[22px] top-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full border-2 border-background bg-secondary shadow-[0_0_8px_var(--secondary)]"
                              />

                              <div className="flex items-start justify-between gap-2">
                                <div className="flex items-center gap-2 min-w-0">
                                  <StageIcon kind={stage.accentKind} />
                                  <span className="font-heading font-bold text-xs uppercase tracking-wider text-foreground">
                                    {stage.title}
                                  </span>
                                </div>
                                <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded-sm bg-muted text-foreground shrink-0 tabular-nums">
                                  {isByeWithDownstream
                                    ? `+${stage.incomingSlots} diretos`
                                    : `${stage.incomingSlots} ${stage.incomingSlots === 1 ? "time" : "times"}`}
                                </span>
                              </div>
                              <p className="text-[11px] text-muted-foreground mt-1.5 leading-snug">
                                {isByeWithDownstream
                                  ? `${stage.subtitle} (total no mata-mata: ${stage.incomingSlots + advancingFromInitial} clubes)`
                                  : stage.subtitle}
                              </p>
                            </div>

                            {isInitialWithDownstream && (
                              <div className="flex flex-col items-center py-1.5">
                                <div className="flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase tracking-wider text-primary/90">
                                  <ArrowDown
                                    className="w-3.5 h-3.5"
                                    aria-hidden="true"
                                  />
                                  <span>
                                    Avançam {advancingFromInitial} clubes
                                  </span>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}

                      {hasSecondaryKnockoutFlow && !hasByeStage && (
                        <div className="rounded-lg border border-primary/25 bg-primary/5 p-3.5">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <Swords
                                className="w-4 h-4 text-primary"
                                aria-hidden="true"
                              />
                              <span className="font-heading font-bold text-xs uppercase tracking-wider text-foreground">
                                Mata-mata (
                                {getKnockoutStageName(advancingFromInitial)})
                              </span>
                            </div>
                            <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded-sm bg-primary/15 text-primary tabular-nums">
                              {advancingFromInitial} times
                            </span>
                          </div>
                          <p className="text-[11px] text-muted-foreground mt-1">
                            {advancingFromInitial <= 2
                              ? cup.finalLegs === "single_leg"
                                ? "Final única"
                                : "Final ida e volta"
                              : `${cup.knockoutLegs === "two_legs" ? "Eliminatórias em ida e volta" : "Eliminatórias em jogo único"} • ${cup.finalLegs === "single_leg" ? "Final única" : "Final ida e volta"}`}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Mobile e Tablet (< lg): Fluxo vertical compacto com erros, byes e fases (`A06-13`) */}
            <div className="lg:hidden p-4 space-y-4">
              <div className="space-y-3">
                {edges.map((edge) => {
                  const countLabel =
                    edge.slotsCount === 1
                      ? "1 time"
                      : `${edge.slotsCount} times`;

                  return (
                    <div
                      key={edge.id}
                      className={cn(
                        "rounded-lg border bg-card/90 p-3.5 space-y-2.5 relative overflow-hidden",
                        edge.hasIssue
                          ? "border-destructive/60"
                          : "border-border/70",
                      )}
                    >
                      <div
                        aria-hidden="true"
                        className="absolute top-0 left-0 w-1 h-full"
                        style={{
                          backgroundColor: edge.hasIssue
                            ? "var(--destructive)"
                            : edge.sourceColor,
                        }}
                      />

                      <div className="flex items-center justify-between gap-2 pl-2">
                        <span className="font-heading font-bold text-sm text-foreground">
                          {edge.sourceName}
                        </span>
                        <span className="text-[10px] font-mono font-bold uppercase text-muted-foreground bg-muted px-1.5 py-0.5 rounded-sm shrink-0">
                          {edge.sourceBadge}
                        </span>
                      </div>

                      <div className="flex items-center justify-center py-1 pl-2">
                        <div
                          className={cn(
                            "inline-flex items-center gap-2 rounded-full border bg-background px-3 py-1 text-xs",
                            edge.hasIssue
                              ? "border-destructive/60"
                              : "border-secondary/40",
                          )}
                        >
                          <span className="font-heading font-bold text-foreground tabular-nums">
                            {countLabel}
                          </span>
                          <span
                            aria-hidden="true"
                            className="w-px h-3 bg-border"
                          />
                          <span className="font-mono font-bold text-[11px] text-secondary tabular-nums">
                            {edge.positionsLabel}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 pl-2 pt-2 border-t border-border/40 text-xs">
                        <span className="text-muted-foreground">Destino:</span>
                        <span className="font-heading font-bold uppercase tracking-wider text-secondary">
                          {edge.targetStageLabel}
                        </span>
                      </div>

                      {edge.issueReason && (
                        <p className="pl-2 text-[11px] font-medium text-destructive">
                          {edge.issueReason}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="rounded-lg border border-secondary/30 bg-bento-card/90 p-3.5 space-y-2.5">
                <span className="text-[10px] font-heading font-bold uppercase tracking-widest text-secondary block">
                  Estrutura da {cupName}
                </span>
                {stageNodes.map((stage) => {
                  const isByeWithDownstream =
                    stage.id === "knockout_bye" && hasSecondaryKnockoutFlow;
                  return (
                    <div
                      key={stage.id}
                      className="flex flex-col gap-1 text-xs bg-card/70 border border-border/50 rounded-md px-3 py-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-heading font-bold text-foreground">
                          {stage.title}
                        </span>
                        <span className="font-mono text-[10px] text-muted-foreground tabular-nums">
                          {isByeWithDownstream
                            ? `+${stage.incomingSlots} diretos`
                            : `${stage.incomingSlots} ${stage.incomingSlots === 1 ? "time" : "times"}`}
                        </span>
                      </div>
                      {isByeWithDownstream && (
                        <span className="text-[11px] text-secondary font-mono tabular-nums">
                          Total no mata-mata:{" "}
                          {stage.incomingSlots + advancingFromInitial} clubes
                        </span>
                      )}
                    </div>
                  );
                })}
                {hasSecondaryKnockoutFlow && !hasByeStage && (
                  <div className="flex items-center justify-between gap-2 text-xs bg-primary/5 border border-primary/25 rounded-md px-3 py-2">
                    <span className="font-heading font-bold text-primary">
                      → Mata-mata ({getKnockoutStageName(advancingFromInitial)})
                    </span>
                    <span className="font-mono text-[10px] text-primary tabular-nums">
                      {advancingFromInitial} times
                    </span>
                  </div>
                )}
              </div>
            </div>
          </TooltipProvider>
        )}
      </div>

      <DialogFooter className="bg-bento-card border-t border-border/60 px-6 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 shrink-0">
        <div className="text-xs text-muted-foreground">
          {criticalIssues.length > 0 ? (
            <span className="text-destructive font-medium">
              {criticalIssues[0]?.title}: {criticalIssues[0]?.description}
              {criticalIssues.length > 1
                ? ` (+${criticalIssues.length - 1} pendência(s))`
                : ""}
            </span>
          ) : (
            <span className="text-primary font-medium">
              Todas as {cup.totalSlots} vagas e regras da copa estão válidas e
              conectadas.
            </span>
          )}
        </div>

        <DialogClose asChild>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="font-heading uppercase tracking-wider text-xs cursor-pointer"
          >
            Fechar
          </Button>
        </DialogClose>
      </DialogFooter>
    </>
  );
}

export function CupRelationsModal({
  cup,
  allLeagues,
  allCups,
  totalFederationClubs,
  trigger,
}: CupRelationsModalProps) {
  const [open, setOpen] = useState(false);
  const cupName = cup.name.trim() || "Copa sem nome";

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger ?? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-label={`Ver fluxo de classificação de ${cupName}`}
            title={`Ver fluxo de classificação de ${cupName}`}
            className="h-8 px-2.5 text-[11px] font-heading font-bold uppercase tracking-wider border-secondary/35 bg-secondary/5 text-secondary hover:bg-secondary/15 hover:text-secondary cursor-pointer shrink-0"
          >
            <Network className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="sr-only sm:not-sr-only">Ver Fluxo</span>
          </Button>
        )}
      </DialogTrigger>

      <DialogContent className="max-w-5xl w-[95vw] max-h-[90vh] flex flex-col bg-background border border-border p-0 overflow-hidden gap-0">
        {open && (
          <CupRelationsModalBody
            cup={cup}
            allLeagues={allLeagues}
            allCups={allCups}
            totalFederationClubs={totalFederationClubs}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
