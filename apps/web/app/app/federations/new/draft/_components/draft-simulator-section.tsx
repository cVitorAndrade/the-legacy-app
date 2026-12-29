"use client";

import { type FormEvent, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Dices,
  Gavel,
  History,
  Lock,
  LockOpen,
  Play,
  RefreshCw,
  Search,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@repo/ui/components/ui/avatar";
import { Button } from "@repo/ui/components/ui/button";
import { Input } from "@repo/ui/components/ui/input";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@repo/ui/components/ui/tabs";
import { cn } from "@repo/ui/lib/utils";
import {
  getPlayerPositionStyle,
  getRatingTextColor,
} from "../../../../../../lib/utils";
import type { PositionCategory } from "../../../../../../types/players";
import { SectionCard } from "../../_shared/section-card";
import {
  DRAFT_ENGINE_VERSION,
  MAX_DRAFT_SEED_LENGTH,
  formatOvrAverage,
  formatOvrSpread,
  resolveDraftPositionCategory,
  type DraftConfig,
  type DraftHistoryEntry,
  type DraftSetupContext,
  type DraftSimulationResult,
} from "./draft-types";

interface DraftSimulatorSectionProps {
  config: DraftConfig;
  setup: DraftSetupContext;
  simulation: DraftSimulationResult | null;
  isDrawLocked: boolean;
  autoUnlockedNote: string | null;
  history: readonly DraftHistoryEntry[];
  onRunDraw: (seed?: string) => void;
  onRerollDraw: () => void;
  onToggleLock: () => void;
  onDismissAutoUnlockNote: () => void;
  onPendingSeedChange?: (pendingSeed: string | null) => void;
}

const SURPLUS_ROW_HEIGHT = 52;
const SURPLUS_VIEWPORT_HEIGHT = 320;
const SURPLUS_OVERSCAN = 8;

const SURPLUS_FILTERS: ReadonlyArray<{
  value: "ALL" | PositionCategory;
  label: string;
}> = [
  { value: "ALL", label: "Todos" },
  { value: "GK", label: "GK" },
  { value: "DEF", label: "DEF" },
  { value: "MID", label: "MID" },
  { value: "FWD", label: "FWD" },
];

export function DraftSimulatorSection({
  config,
  setup,
  simulation,
  isDrawLocked,
  autoUnlockedNote,
  history,
  onRunDraw,
  onRerollDraw,
  onToggleLock,
  onDismissAutoUnlockNote,
  onPendingSeedChange,
}: DraftSimulatorSectionProps) {
  const [selectedClubId, setSelectedClubId] = useState<string | null>(null);
  const [surplusFilter, setSurplusFilter] = useState<"ALL" | PositionCategory>(
    "ALL",
  );
  const [surplusSearch, setSurplusSearch] = useState("");
  const [seedDraft, setSeedDraft] = useState(config.seed);
  const [copiedSeed, setCopiedSeed] = useState(false);
  const [liveAnnouncement, setLiveAnnouncement] = useState("");

  useEffect(() => {
    setSeedDraft(config.seed);
    onPendingSeedChange?.(null);
  }, [config.seed, onPendingSeedChange]);

  const isPreDeployAuto =
    config.draftMode === "balanced_auto" &&
    config.executionTiming === "pre_deploy";

  const trimmedDraft = seedDraft.trim();
  const hasPendingSeedEdit =
    trimmedDraft.length > 0 && trimmedDraft !== config.seed.trim();

  const activeClubResult = useMemo(() => {
    if (!simulation || simulation.clubResults.length === 0) return null;
    if (selectedClubId) {
      const match = simulation.clubResults.find(
        (item) => item.club.id === selectedClubId,
      );
      if (match) return match;
    }
    return simulation.clubResults[0] ?? null;
  }, [simulation, selectedClubId]);

  const filteredSurplus = useMemo(() => {
    if (!simulation) return [];
    const byPos =
      surplusFilter === "ALL"
        ? simulation.surplusPlayers
        : simulation.surplusPlayers.filter(
            (player) =>
              resolveDraftPositionCategory(player.position) === surplusFilter,
          );
    const query = surplusSearch.trim().toLowerCase();
    if (!query) return byPos;
    return byPos.filter(
      (player) =>
        player.name.toLowerCase().includes(query) ||
        player.position.toLowerCase().includes(query) ||
        player.originalClub.toLowerCase().includes(query) ||
        player.nationality.toLowerCase().includes(query),
    );
  }, [simulation, surplusFilter, surplusSearch]);

  useEffect(() => {
    if (!copiedSeed) return;
    const timer = window.setTimeout(() => setCopiedSeed(false), 1800);
    return () => window.clearTimeout(timer);
  }, [copiedSeed]);

  const handleCopySeed = async () => {
    const value = config.seed.trim();
    if (!value || typeof navigator === "undefined" || !navigator.clipboard) {
      return;
    }
    try {
      await navigator.clipboard.writeText(value);
      setCopiedSeed(true);
      setLiveAnnouncement(`Seed ${value} copiada para a área de transferência.`);
    } catch {
      // Ignora erro de permissão de clipboard
    }
  };

  const handleSeedSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isDrawLocked) return;
    const nextSeed = seedDraft.trim();
    if (!nextSeed) return;
    onRunDraw(nextSeed);
    setLiveAnnouncement(`Sorteio simulado com a seed ${nextSeed}.`);
  };

  const handleRerollClick = () => {
    onRerollDraw();
    setLiveAnnouncement("Novo sorteio gerado com nova seed determinística.");
  };

  const handleLockClick = () => {
    const nextStateLabel = isDrawLocked
      ? "Sorteio destravado para novos re-sorteios."
      : `Sorteio travado com a seed ${simulation?.seed ?? config.seed}.`;
    onToggleLock();
    setLiveAnnouncement(nextStateLabel);
  };

  const spreadTarget = config.maxOvrSpreadTenths / 10;
  const isSpreadWithinGoal =
    !simulation ||
    !config.balanceOvrEnabled ||
    simulation.metrics.ovrSpread <= spreadTarget;

  return (
    <SectionCard
      id="step5-simulator"
      headingLevel="h2"
      title={
        isPreDeployAuto
          ? "3. Mesa de Sorteio, Re-Sorteio & Auditoria de Elencos"
          : config.draftMode === "balanced_auto"
            ? "3. Simulador de Auditoria (Dry Run)"
            : "4. Simulador de Equilíbrio & Viabilidade (Dry Run)"
      }
      description={
        isPreDeployAuto
          ? "Execute o sorteio determinístico por seed, re-sorteie quantas vezes desejar e use o cadeado opcional para evitar cliques acidentais (ao publicar no Passo 06, o servidor trava o snapshot automaticamente)."
          : "Teste a viabilidade das regras do Passo 01 com uma simulação balanceada reproduzível antes de publicar o draft ao vivo."
      }
      icon={<Dices className="size-4" />}
      accent="primary"
      badge={
        isDrawLocked ? (
          <span className="inline-flex items-center gap-1.5 rounded-sm border border-primary/40 bg-primary/15 px-2.5 py-1 font-heading text-[10px] font-bold uppercase tracking-widest text-primary">
            <Lock className="size-3" aria-hidden="true" />
            Sorteio Travado
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-sm border border-secondary/35 bg-secondary/10 px-2.5 py-1 font-heading text-[10px] font-bold uppercase tracking-widest text-secondary">
            {isPreDeployAuto ? "Prévia Editável" : "Simulação Dry Run"}
          </span>
        )
      }
    >
      <p aria-live="polite" className="sr-only">
        {liveAnnouncement}
      </p>

      {autoUnlockedNote && (
        <div
          role="status"
          className="flex items-start justify-between gap-3 rounded-md border border-quaternary/40 bg-quaternary/10 px-3.5 py-2.5 text-xs text-foreground"
        >
          <div className="flex items-start gap-2">
            <AlertTriangle
              className="mt-0.5 size-4 shrink-0 text-quaternary"
              aria-hidden="true"
            />
            <p className="leading-relaxed">{autoUnlockedNote}</p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Fechar aviso de destravamento"
            onClick={onDismissAutoUnlockNote}
            className="size-6 shrink-0 text-muted-foreground hover:text-foreground cursor-pointer"
          >
            <X className="size-3.5" aria-hidden="true" />
          </Button>
        </div>
      )}

      {/* Barra de controle: Seed + Aplicar/Re-sortear + Travar */}
      <div className="rounded-lg border border-border/60 bg-card/45 p-4 space-y-3.5">
        <form
          onSubmit={handleSeedSubmit}
          className="flex flex-col lg:flex-row lg:items-end justify-between gap-3"
        >
          <div className="flex-1 min-w-0 space-y-1.5">
            <label
              htmlFor="draft-seed-input"
              className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground block"
            >
              Seed Determinística de Auditoria
            </label>
            <div className="flex items-center gap-2">
              <Input
                id="draft-seed-input"
                value={seedDraft}
                maxLength={MAX_DRAFT_SEED_LENGTH}
                disabled={isDrawLocked}
                onChange={(e) => {
                  const nextVal = e.target.value.toUpperCase();
                  setSeedDraft(nextVal);
                  const trimmed = nextVal.trim();
                  onPendingSeedChange?.(
                    trimmed.length > 0 && trimmed !== config.seed.trim()
                      ? trimmed
                      : null,
                  );
                }}
                onBlur={(event) => {
                  if (isDrawLocked) return;
                  const nextFocused = event.relatedTarget as HTMLElement | null;
                  if (nextFocused?.dataset.seedReroll === "true") {
                    return;
                  }
                  const trimmed = seedDraft.trim();
                  if (trimmed.length === 0) {
                    setSeedDraft(config.seed);
                    onPendingSeedChange?.(null);
                    return;
                  }
                  if (trimmed !== config.seed.trim()) {
                    onRunDraw(trimmed);
                    setLiveAnnouncement(`Sorteio simulado com a seed ${trimmed}.`);
                  }
                }}
                placeholder="Ex: LEGACY-2026-01"
                className="h-9 bg-background/80 border-border font-heading font-bold uppercase tracking-wider text-xs text-foreground"
              />
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label={
                  copiedSeed ? "Seed copiada" : "Copiar seed atual"
                }
                title="Copiar seed atual"
                onClick={() => void handleCopySeed()}
                className="size-9 shrink-0 border-border/70 bg-background/70 text-muted-foreground hover:text-foreground cursor-pointer"
              >
                {copiedSeed ? (
                  <Check className="size-4 text-primary" aria-hidden="true" />
                ) : (
                  <Copy className="size-4" aria-hidden="true" />
                )}
              </Button>
              <Button
                type="submit"
                variant="outline"
                disabled={!hasPendingSeedEdit || isDrawLocked}
                className="h-9 shrink-0 border-primary/45 bg-primary/10 px-3 font-heading text-xs font-bold uppercase tracking-widest text-primary hover:bg-primary hover:text-primary-foreground cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bento-card"
              >
                Aplicar
              </Button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {!simulation ? (
              <Button
                type="submit"
                className="h-9 gap-2 bg-primary text-primary-foreground hover:bg-primary/90 font-heading text-xs font-bold uppercase tracking-widest cursor-pointer focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bento-card"
              >
                <Play className="size-3.5" aria-hidden="true" />
                <span>Executar Sorteio</span>
              </Button>
            ) : (
              <Button
                type="button"
                variant="outline"
                data-seed-reroll="true"
                disabled={isDrawLocked}
                onClick={handleRerollClick}
                className="h-9 gap-2 border-secondary/45 bg-secondary/10 text-secondary hover:bg-secondary hover:text-secondary-foreground font-heading text-xs font-bold uppercase tracking-widest cursor-pointer disabled:cursor-not-allowed focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bento-card"
              >
                <RefreshCw className="size-3.5" aria-hidden="true" />
                <span>Re-sortear</span>
              </Button>
            )}

            {isPreDeployAuto && simulation && (
              <Button
                type="button"
                disabled={!isDrawLocked && simulation.hasHardRuleFailures}
                onClick={handleLockClick}
                className={cn(
                  "h-9 gap-2 font-heading text-xs font-bold uppercase tracking-widest cursor-pointer transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bento-card",
                  isDrawLocked
                    ? "border border-quaternary/45 bg-quaternary/15 text-quaternary hover:bg-quaternary/25"
                    : "bg-primary text-primary-foreground hover:bg-primary/90 shadow-[0_0_16px_color-mix(in_srgb,var(--primary)_25%,transparent)]",
                )}
              >
                {isDrawLocked ? (
                  <>
                    <LockOpen className="size-3.5" aria-hidden="true" />
                    <span>Destravar p/ Re-sortear</span>
                  </>
                ) : (
                  <>
                    <Lock className="size-3.5" aria-hidden="true" />
                    <span>Travar Sorteio</span>
                  </>
                )}
              </Button>
            )}
          </div>
        </form>

        {/* Histórico das últimas seeds sorteadas */}
        {history.length > 1 && (
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-border/40">
            <span className="inline-flex items-center gap-1 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              <History className="size-3" aria-hidden="true" />
              Histórico:
            </span>
            {history.map((entry) => {
              const isCurrent = entry.seed === simulation?.seed;
              return (
                <button
                  key={entry.seed}
                  type="button"
                  aria-pressed={isCurrent}
                  disabled={isDrawLocked && !isCurrent}
                  onClick={() => {
                    onRunDraw(entry.seed);
                    setLiveAnnouncement(`Seed ${entry.seed} restaurada.`);
                  }}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-sm border px-2 py-1 font-heading text-[10px] font-bold uppercase tracking-wider tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    isCurrent
                      ? "border-primary/50 bg-primary/15 text-primary"
                      : isDrawLocked
                        ? "border-border/50 bg-background/40 text-muted-foreground/75 cursor-not-allowed"
                        : "border-border/70 bg-background/70 text-muted-foreground hover:border-foreground/30 hover:text-foreground cursor-pointer",
                  )}
                >
                  <span>{entry.seed}</span>
                  <span className="text-muted-foreground/85">
                    Δ {formatOvrAverage(entry.ovrSpread)}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Placar de Equilíbrio + Comparativo de Clubes + Inspeção */}
      {simulation ? (
        <div className="space-y-5">
          {/* 4 KPIs de resumo do sorteio */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 tabular-nums">
            <div className="rounded-md border border-border/60 bg-background/60 p-3">
              <p className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                OVR Médio Geral
              </p>
              <p className="mt-1 font-heading text-xl font-black text-foreground">
                {formatOvrAverage(simulation.metrics.overallAverageOvr)}
              </p>
              <p className="mt-0.5 font-sans text-[11px] text-muted-foreground">
                {formatOvrAverage(simulation.metrics.lowestClubAvgOvr)} –{" "}
                {formatOvrAverage(simulation.metrics.highestClubAvgOvr)}
              </p>
            </div>

            <div
              className={cn(
                "rounded-md border p-3",
                isSpreadWithinGoal
                  ? "border-primary/35 bg-primary/5"
                  : "border-quaternary/45 bg-quaternary/5",
              )}
            >
              <p className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                Desvio (Spread)
              </p>
              <p
                className={cn(
                  "mt-1 font-heading text-xl font-black",
                  isSpreadWithinGoal ? "text-primary" : "text-quaternary",
                )}
              >
                Δ {formatOvrAverage(simulation.metrics.ovrSpread)}
              </p>
              <p className="mt-0.5 font-sans text-[11px] text-muted-foreground">
                {config.balanceOvrEnabled
                  ? `Meta ≤ ${formatOvrSpread(config.maxOvrSpreadTenths)} • ${simulation.metrics.swapsPerformed} ajustes`
                  : "Balanceamento livre"}
              </p>
            </div>

            <div className="rounded-md border border-border/60 bg-background/60 p-3">
              <p className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                Elencos Conformes
              </p>
              <p
                className={cn(
                  "mt-1 font-heading text-xl font-black",
                  simulation.hasHardRuleFailures
                    ? "text-destructive"
                    : "text-primary",
                )}
              >
                {simulation.metrics.clubsMeetingAllRules}/
                {simulation.metrics.totalClubs}
              </p>
              <p className="mt-0.5 font-sans text-[11px] text-muted-foreground">
                {simulation.metrics.totalDrawnPlayers} sorteados +{" "}
                {simulation.metrics.totalPreAllocatedUsed} pré
              </p>
            </div>

            <div className="rounded-md border border-border/60 bg-background/60 p-3">
              <p className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                Excedentes Mercado
              </p>
              <p className="mt-1 font-heading text-xl font-black text-secondary">
                {simulation.metrics.surplusCount}
              </p>
              <p className="mt-0.5 font-sans text-[11px] text-muted-foreground">
                Top livre:{" "}
                {simulation.surplusPlayers[0]
                  ? `${simulation.surplusPlayers[0].name} (${simulation.surplusPlayers[0].overall})`
                  : "—"}
              </p>
            </div>
          </div>

          {/* Grid comparativo clicável de clubes */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-heading text-xs font-bold uppercase tracking-widest text-muted-foreground flex items-center gap-1.5">
                <Users className="size-3.5 text-primary" aria-hidden="true" />
                Comparativo de Clubes (selecione para inspecionar o elenco)
              </h3>
              <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground tabular-nums">
                Seed: {simulation.seed}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {simulation.clubResults.map((clubRes) => {
                const isSelected = activeClubResult?.club.id === clubRes.club.id;
                return (
                  <button
                    key={clubRes.club.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setSelectedClubId(clubRes.club.id)}
                    className={cn(
                      "group flex flex-col gap-2.5 rounded-lg border p-3 text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      isSelected
                        ? "border-primary bg-primary/5 ring-1 ring-primary/35"
                        : "border-border/60 bg-card/45 hover:border-border hover:bg-card",
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="font-heading text-[10px] font-black text-muted-foreground tabular-nums shrink-0">
                          #{clubRes.orderIndex + 1}
                        </span>
                        <Avatar className="size-8 rounded-md border border-border bg-background shrink-0">
                          <AvatarImage
                            src={clubRes.club.logoUrl}
                            alt={clubRes.club.name}
                            className="object-contain p-0.5"
                          />
                          <AvatarFallback className="rounded-md font-heading text-[10px] font-bold">
                            {clubRes.club.abbreviation}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          <p className="truncate font-heading text-xs font-black uppercase tracking-wide text-foreground">
                            {clubRes.club.name}
                          </p>
                          <div className="flex items-center gap-1.5 text-[10px] font-heading font-bold uppercase text-muted-foreground tabular-nums">
                            <span>{clubRes.players.length} atl.</span>
                            {clubRes.divisionLabel && (
                              <>
                                <span aria-hidden="true">•</span>
                                <span>{clubRes.divisionLabel}</span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      {clubRes.allRulesSatisfied ? (
                        <span className="shrink-0 text-primary">
                          <CheckCircle2 className="size-4" aria-hidden="true" />
                          <span className="sr-only">Regras cumpridas</span>
                        </span>
                      ) : (
                        <span className="shrink-0 text-destructive">
                          <AlertTriangle className="size-4" aria-hidden="true" />
                          <span className="sr-only">Pendência de regras</span>
                        </span>
                      )}
                    </div>

                    <div className="flex items-baseline justify-between gap-2 border-t border-border/40 pt-2 tabular-nums">
                      <div>
                        <span className="font-heading text-[9px] font-bold uppercase tracking-widest text-muted-foreground block">
                          OVR Médio
                        </span>
                        <span className="font-heading text-base font-black text-foreground">
                          {formatOvrAverage(clubRes.averageOvr)}
                        </span>
                      </div>

                      <div className="text-right">
                        <span className="font-heading text-[9px] font-bold uppercase tracking-widest text-muted-foreground block">
                          Top 11
                        </span>
                        <span className="font-heading text-sm font-bold text-secondary">
                          {formatOvrAverage(clubRes.startingElevenAvgOvr)}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-1 text-[10px] font-heading font-bold tabular-nums">
                      <span className="rounded-sm bg-pos-goalkeeper/15 px-1.5 py-0.5 text-pos-goalkeeper">
                        GK {clubRes.positionCounts.GK}
                      </span>
                      <span className="rounded-sm bg-pos-defender/15 px-1.5 py-0.5 text-pos-defender">
                        DEF {clubRes.positionCounts.DEF}
                      </span>
                      <span className="rounded-sm bg-pos-midfielder/15 px-1.5 py-0.5 text-pos-midfielder">
                        MID {clubRes.positionCounts.MID}
                      </span>
                      <span className="rounded-sm bg-pos-forward/15 px-1.5 py-0.5 text-pos-forward">
                        FWD {clubRes.positionCounts.FWD}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Abas de Inspeção: Elenco Selecionado vs Pool Excedente */}
          <Tabs defaultValue="roster" className="w-full">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/50 pb-2">
              <TabsList className="bg-card border border-border/60">
                <TabsTrigger
                  value="roster"
                  className="font-heading text-xs font-bold uppercase tracking-wider cursor-pointer"
                >
                  Elenco: {activeClubResult?.club.abbreviation ?? "Clube"}
                </TabsTrigger>
                <TabsTrigger
                  value="surplus"
                  className="font-heading text-xs font-bold uppercase tracking-wider cursor-pointer tabular-nums"
                >
                  Pool Excedente ({simulation.surplusPlayers.length})
                </TabsTrigger>
              </TabsList>

              {activeClubResult && (
                <div className="flex flex-wrap items-center gap-1.5 tabular-nums">
                  {activeClubResult.overallRuleCompliance.map((rule) => (
                    <span
                      key={rule.ruleId}
                      className={cn(
                        "inline-flex items-center gap-1 rounded-sm border px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-wider",
                        rule.satisfied
                          ? "border-primary/35 bg-primary/10 text-primary"
                          : "border-destructive/40 bg-destructive/10 text-destructive",
                      )}
                    >
                      {rule.min}–{rule.max}: {rule.actual}/{rule.required}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <TabsContent value="roster" className="mt-3">
              {activeClubResult ? (
                <div
                  tabIndex={0}
                  role="region"
                  aria-label={`Elenco sorteado de ${activeClubResult.club.name}`}
                  className="max-h-96 overflow-y-auto scrollbar-thin rounded-lg border border-border/60 bg-background/50 divide-y divide-border/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                >
                  {activeClubResult.players.map((entry) => {
                    const posStyle = getPlayerPositionStyle(
                      entry.player.position,
                    );
                    return (
                      <div
                        key={entry.player.id}
                        className="flex items-center justify-between gap-3 px-3.5 py-2.5 hover:bg-card/50 transition-colors"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span
                            className={cn(
                              "w-11 text-center shrink-0 rounded-sm border px-1.5 py-0.5 font-heading text-[10px] font-bold uppercase",
                              posStyle.bg,
                              posStyle.border,
                              posStyle.text,
                            )}
                          >
                            {entry.player.position}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate font-heading text-xs font-bold uppercase tracking-wide text-foreground">
                              {entry.player.name}
                            </p>
                            <p className="truncate font-sans text-[11px] text-muted-foreground">
                              {entry.player.originalClub} •{" "}
                              {entry.player.nationality}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2.5 shrink-0 tabular-nums">
                          {entry.source === "pre_allocated" ? (
                            <span className="inline-flex items-center gap-1 rounded-sm border border-primary/40 bg-primary/10 px-2 py-0.5 font-heading text-[9px] font-bold uppercase tracking-widest text-primary">
                              <Lock className="size-2.5" aria-hidden="true" />
                              Pré-alocado
                            </span>
                          ) : (
                            <span className="rounded-sm border border-border/60 bg-card px-2 py-0.5 font-heading text-[9px] font-bold uppercase tracking-widest text-muted-foreground">
                              Sorteado
                            </span>
                          )}

                          <span
                            className={cn(
                              "w-7 text-right font-heading text-base font-black",
                              getRatingTextColor(entry.player.overall),
                            )}
                          >
                            {entry.player.overall}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : null}
            </TabsContent>

            <TabsContent value="surplus" className="mt-3 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {SURPLUS_FILTERS.map((filter) => {
                    const active = surplusFilter === filter.value;
                    return (
                      <button
                        key={filter.value}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setSurplusFilter(filter.value)}
                        className={cn(
                          "rounded-sm border px-2.5 py-1 font-heading text-[10px] font-bold uppercase tracking-widest transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                          active
                            ? "border-secondary/50 bg-secondary/15 text-secondary"
                            : "border-border/60 bg-card/50 text-muted-foreground hover:text-foreground",
                        )}
                      >
                        {filter.label}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-2">
                  <div className="relative flex-1 sm:w-52">
                    <Search
                      className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground"
                      aria-hidden="true"
                    />
                    <Input
                      type="search"
                      value={surplusSearch}
                      onChange={(e) => setSurplusSearch(e.target.value)}
                      placeholder="Buscar atleta ou clube..."
                      aria-label="Buscar na pool excedente"
                      className="h-7 pl-8 bg-background/70 border-border/70 text-xs"
                    />
                  </div>
                  <span className="inline-flex items-center gap-1.5 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground tabular-nums shrink-0">
                    <Gavel className="size-3 text-secondary" aria-hidden="true" />
                    {filteredSurplus.length} atletas
                  </span>
                </div>
              </div>

              {filteredSurplus.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-2.5 rounded-lg border border-dashed border-border/60 bg-card/30 px-4 py-8 text-center font-sans text-xs text-muted-foreground">
                  <p>
                    Nenhum atleta excedente encontrado com os filtros atuais.
                  </p>
                  {simulation.surplusPlayers.length > 0 && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setSurplusFilter("ALL");
                        setSurplusSearch("");
                      }}
                      className="h-7 cursor-pointer border-border/80 bg-card px-3 font-heading text-[10px] font-bold uppercase tracking-widest text-foreground hover:border-secondary/50 hover:text-secondary"
                    >
                      Limpar filtros
                    </Button>
                  )}
                </div>
              ) : (
                <VirtualizedSurplusList
                  players={filteredSurplus}
                  resetKey={`${surplusFilter}:${surplusSearch}:${simulation.seed}`}
                />
              )}
            </TabsContent>
          </Tabs>
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border/70 bg-card/25 px-6 py-10 text-center">
          <Dices
            className="size-8 text-muted-foreground/60 mb-3"
            aria-hidden="true"
          />
          <p className="font-heading text-sm font-black uppercase tracking-wide text-foreground">
            Nenhum sorteio executado ainda
          </p>
          <p className="mt-1 max-w-md font-sans text-xs text-muted-foreground">
            Rode a simulação determinística com a seed acima para validar todas
            as {setup.overallRules.length} faixas de Overall, cotas posicionais
            e pré-alocações antes de prosseguir.
          </p>
        </div>
      )}

      {/* Aviso arquitetural de autoridade do servidor */}
      <div className="flex items-start gap-2.5 rounded-md border border-border/50 bg-background/50 px-3.5 py-2.5 text-xs text-muted-foreground">
        <ShieldCheck
          className="mt-0.5 size-4 shrink-0 text-secondary"
          aria-hidden="true"
        />
        <p className="leading-relaxed">
          <strong className="text-foreground">
            Auditoria &amp; Reprodutibilidade:
          </strong>{" "}
          a simulação usa PRNG determinístico vinculado à seed exibida (motor v
          {simulation?.engineVersion ?? DRAFT_ENGINE_VERSION}). Ao publicar a
          federação no Passo 06, o servidor revalida o snapshot imutável das
          regras e confirma os elencos de forma autoritativa.
        </p>
      </div>
    </SectionCard>
  );
}

interface VirtualizedSurplusListProps {
  players: DraftSimulationResult["surplusPlayers"];
  resetKey: string;
}

/**
 * Regra: A11-14 — subcomponente isolado para virtualização da Pool Excedente.
 * Mantém DOM constante mesmo com 5.000+ atletas, isola re-renders de scroll do restante do simulador
 * e reinicia o offset automaticamente quando a aba é remontada.
 */
function VirtualizedSurplusList({
  players,
  resetKey,
}: VirtualizedSurplusListProps) {
  const [scrollTop, setScrollTop] = useState(0);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = 0;
    }
    setScrollTop(0);
  }, [resetKey]);

  const totalHeight = players.length * SURPLUS_ROW_HEIGHT;
  const maxScrollTop = Math.max(0, totalHeight - SURPLUS_VIEWPORT_HEIGHT);
  const clampedScrollTop = Math.min(scrollTop, maxScrollTop);
  const startIndex = Math.max(
    0,
    Math.floor(clampedScrollTop / SURPLUS_ROW_HEIGHT) - SURPLUS_OVERSCAN,
  );
  const visibleCount =
    Math.ceil(SURPLUS_VIEWPORT_HEIGHT / SURPLUS_ROW_HEIGHT) +
    SURPLUS_OVERSCAN * 2;
  const endIndex = Math.min(players.length, startIndex + visibleCount);
  const visiblePlayers = players.slice(startIndex, endIndex);

  return (
    <div
      ref={scrollRef}
      tabIndex={0}
      role="region"
      aria-label="Pool excedente de atletas para mercado"
      onScroll={(event) => setScrollTop(event.currentTarget.scrollTop)}
      className="h-80 overflow-y-auto scrollbar-thin rounded-lg border border-border/60 bg-background/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
    >
      <div className="relative w-full" style={{ height: `${totalHeight}px` }}>
        {visiblePlayers.map((player, offsetIndex) => {
          const rowIndex = startIndex + offsetIndex;
          const posStyle = getPlayerPositionStyle(player.position);
          return (
            <div
              key={player.id}
              style={{
                position: "absolute",
                top: `${rowIndex * SURPLUS_ROW_HEIGHT}px`,
                left: 0,
                right: 0,
                height: `${SURPLUS_ROW_HEIGHT}px`,
              }}
              className="flex items-center justify-between gap-3 px-3.5 border-b border-border/40 hover:bg-card/50 transition-colors"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span
                  className={cn(
                    "w-11 text-center shrink-0 rounded-sm border px-1.5 py-0.5 font-heading text-[10px] font-bold uppercase",
                    posStyle.bg,
                    posStyle.border,
                    posStyle.text,
                  )}
                >
                  {player.position}
                </span>
                <div className="min-w-0">
                  <p className="truncate font-heading text-xs font-bold uppercase tracking-wide text-foreground">
                    {player.name}
                  </p>
                  <p className="truncate font-sans text-[11px] text-muted-foreground">
                    {player.originalClub} • {player.nationality}
                  </p>
                </div>
              </div>

              <span
                className={cn(
                  "font-heading text-base font-black tabular-nums",
                  getRatingTextColor(player.overall),
                )}
              >
                {player.overall}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
