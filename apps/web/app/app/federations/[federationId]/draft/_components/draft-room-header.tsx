"use client";

import { memo, useRef, type KeyboardEvent } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  ClipboardCheck,
  Dices,
  Gamepad2,
  Grid2x2,
  History,
  LayoutDashboard,
  Lock,
  Radio,
  RefreshCw,
  ShieldCheck,
  Shirt,
  Users,
  type LucideIcon,
} from "lucide-react";
import { Avatar, AvatarFallback } from "@repo/ui/components/ui/avatar";
import { Button } from "@repo/ui/components/ui/button";
import { cn } from "@repo/ui/lib/utils";
import { useActiveFederation } from "../../../../../../components/active-federation-provider";
import { getFederationInitials } from "../../../_components/federation-types";
import {
  DRAFT_MODE_LABELS,
  DRAFT_ROOM_STATUS_LABELS,
  DRAFT_ROOM_VIEW_DESCRIPTORS,
  DRAFT_SURPLUS_LABELS,
  DRAFT_TIMEOUT_LABELS,
  formatOvrAverage,
  type DraftRoomKpiSummary,
  type DraftRoomState,
  type DraftRoomViewTab,
} from "./draft-room-engine";
import type { DraftConnectionState } from "./use-federation-draft-room";

const TAB_ICONS: Record<DraftRoomViewTab, LucideIcon> = {
  live: Radio,
  board: Grid2x2,
  rosters: Users,
  audit: History,
};

const CONNECTION_LABELS: Record<DraftConnectionState, string> = {
  connected: "Tempo Real Conectado",
  connecting: "Conectando à Sala...",
  reconnecting: "Reconectando (contingência)...",
  offline: "Sem conexão (Offline)",
  disconnected: "Desconectado (contingência)",
  syncing: "Confirmando no servidor...",
};

interface DraftRoomHeaderProps {
  roomState: DraftRoomState;
  kpis: DraftRoomKpiSummary;
  activeTab: DraftRoomViewTab;
  onSelectTab: (tab: DraftRoomViewTab) => void;
  connectionState: DraftConnectionState;
  isSyncStale?: boolean;
  isMemberOfFederation: boolean;
  onReconnectSocket?: () => void;
  onSyncNow?: () => void;
}

export const DraftRoomHeader = memo(function DraftRoomHeader({
  roomState,
  kpis,
  activeTab,
  onSelectTab,
  connectionState,
  isSyncStale = false,
  isMemberOfFederation,
  onReconnectSocket,
  onSyncNow,
}: DraftRoomHeaderProps) {
  const { selectFederation } = useActiveFederation();
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const statusTone =
    roomState.status === "live"
      ? {
          badge: "border-primary/45 bg-primary/14 text-primary",
          dot: "bg-primary motion-safe:animate-pulse",
        }
      : roomState.status === "paused"
        ? {
            badge: "border-quaternary/45 bg-quaternary/12 text-quaternary",
            dot: "bg-quaternary",
          }
        : roomState.status === "lobby"
          ? {
              badge: "border-secondary/45 bg-secondary/12 text-secondary",
              dot: "bg-secondary motion-safe:animate-pulse",
            }
          : {
              badge: "border-border/80 bg-muted/70 text-foreground",
              dot: "bg-primary",
            };

  const handleTabKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) => {
    const total = DRAFT_ROOM_VIEW_DESCRIPTORS.length;
    let nextIndex: number | null = null;
    if (event.key === "ArrowRight") {
      nextIndex = (index + 1) % total;
    } else if (event.key === "ArrowLeft") {
      nextIndex = (index - 1 + total) % total;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = total - 1;
    }

    if (nextIndex !== null) {
      event.preventDefault();
      const target = DRAFT_ROOM_VIEW_DESCRIPTORS[nextIndex];
      if (target) {
        onSelectTab(target.key);
        tabRefs.current[nextIndex]?.focus();
      }
    }
  };

  const getTabBadge = (tab: DraftRoomViewTab): string => {
    switch (tab) {
      case "live":
        return roomState.status === "live"
          ? "AO VIVO"
          : `${kpis.availablePoolCount}`;
      case "board":
        return `${kpis.completedSlots}/${kpis.totalScheduledSlots}`;
      case "rosters":
        return `${kpis.totalClubs}`;
      case "audit":
        return `${roomState.auditLog.length}`;
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Breadcrumb + atalhos de módulos */}
      <nav
        aria-label="Navegação da federação"
        className="flex flex-wrap items-center justify-between gap-3"
      >
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <Link
            href="/app/federations"
            className="inline-flex items-center gap-1.5 font-heading font-bold uppercase tracking-wider text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            <span>Federações</span>
          </Link>
          <span aria-hidden="true">/</span>
          {isMemberOfFederation ? (
            <button
              type="button"
              onClick={() =>
                selectFederation(roomState.federationId, {
                  navigateTo: "dashboard",
                })
              }
              className="cursor-pointer font-heading font-bold uppercase tracking-wider text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {roomState.federationName}
            </button>
          ) : (
            <span className="font-heading font-bold uppercase tracking-wider text-muted-foreground">
              {roomState.federationName}
            </span>
          )}
          <span aria-hidden="true">/</span>
          <span
            aria-current="page"
            className="font-heading font-bold uppercase tracking-wider text-primary"
          >
            Sala de Draft
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            asChild
            variant="outline"
            size="sm"
            className="h-8 gap-1.5 border-border/80 bg-bento-card px-3 font-heading text-[10px] font-bold uppercase tracking-widest text-foreground hover:border-secondary/50 hover:bg-card hover:text-secondary"
          >
            <Link href={`/app/federations/${roomState.federationId}/squad`}>
              <Shirt className="size-3.5 text-secondary" aria-hidden="true" />
              <span>Elenco</span>
            </Link>
          </Button>
          <Button
            asChild
            variant="outline"
            size="sm"
            className="h-8 gap-1.5 border-border/80 bg-bento-card px-3 font-heading text-[10px] font-bold uppercase tracking-widest text-foreground hover:border-primary/45 hover:bg-card hover:text-primary"
          >
            <Link href="/app">
              <LayoutDashboard
                className="size-3.5 text-primary"
                aria-hidden="true"
              />
              <span>Painel</span>
            </Link>
          </Button>
        </div>
      </nav>

      {/* Hero da Sala de Draft */}
      <header className="relative overflow-hidden rounded-2xl border border-border/85 bg-bento-card shadow-2xl">
        <div
          aria-hidden="true"
          className="h-1 w-full bg-linear-to-r from-primary via-secondary to-quaternary/80"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-14 -top-14 size-64 rounded-full bg-secondary/12 blur-3xl"
        />

        <div className="relative z-10 flex flex-col gap-5 p-5 sm:p-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div className="flex min-w-0 items-start gap-3.5 sm:gap-4">
              <Avatar className="size-14 shrink-0 rounded-xl border border-primary/40 bg-card shadow-lg sm:size-16">
                <AvatarFallback className="rounded-xl bg-primary/12 font-heading text-base font-black uppercase text-primary">
                  {getFederationInitials(roomState.federationName)}
                </AvatarFallback>
              </Avatar>

              <div className="min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-sm border px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest",
                      statusTone.badge,
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className={cn("size-1.5 rounded-full", statusTone.dot)}
                    />
                    <span>{DRAFT_ROOM_STATUS_LABELS[roomState.status]}</span>
                  </span>

                  <span className="inline-flex items-center gap-1 rounded-sm border border-border/80 bg-background/75 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest text-foreground">
                    <Dices
                      className="size-3 text-secondary"
                      aria-hidden="true"
                    />
                    <span>{DRAFT_MODE_LABELS[roomState.config.draftMode]}</span>
                  </span>

                  <span className="rounded-sm border border-border/80 bg-background/75 px-2 py-0.5 font-heading text-[10px] font-bold uppercase tracking-widest text-foreground">
                    {roomState.seasonLabel}
                  </span>

                  <span className="hidden items-center gap-1 rounded-sm border border-border/75 bg-background/65 px-2 py-0.5 font-mono text-[10px] text-muted-foreground sm:inline-flex">
                    <Gamepad2
                      className="size-3 text-primary"
                      aria-hidden="true"
                    />
                    <span>{roomState.patchLabel}</span>
                  </span>
                </div>

                <h1 className="font-heading text-3xl font-black uppercase leading-none tracking-tighter text-foreground sm:text-4xl">
                  Sala de{" "}
                  <span className="text-accent-foreground drop-shadow-[0_0_8px_color-mix(in_srgb,var(--primary)_55%,transparent)]">
                    Draft
                  </span>
                </h1>

                <p className="max-w-2xl font-sans text-xs leading-relaxed text-muted-foreground sm:text-sm">
                  Distribuição oficial dos plantéis de{" "}
                  <strong className="text-foreground">
                    {roomState.federationName}
                  </strong>{" "}
                  com validação determinística das cotas posicionais, faixas de
                  Overall e snapshot imutável{" "}
                  <span className="font-mono text-foreground">
                    v{roomState.config.configVersion}
                  </span>
                  .
                </p>
              </div>
            </div>

            {/* Telemetria de Servidor + Snapshot */}
            <div className="flex shrink-0 flex-col items-start gap-2 lg:items-end">
              {(() => {
                const isCompletedRoom = roomState.status === "completed";
                const isSocketConnected = connectionState === "connected";
                const isSyncOnlyAction = isSocketConnected && isSyncStale;
                const shouldShowAction =
                  !isCompletedRoom &&
                  connectionState !== "syncing" &&
                  (connectionState === "disconnected" ||
                    connectionState === "reconnecting" ||
                    connectionState === "offline" ||
                    isSyncOnlyAction);
                const statusLabel = isCompletedRoom
                  ? "Sala Encerrada"
                  : isSyncOnlyAction
                    ? "Sincronização pendente..."
                    : CONNECTION_LABELS[connectionState];

                return (
                  <div className="flex items-center gap-2 rounded-lg border border-border/80 bg-background/75 px-3 py-2">
                    <span
                      aria-hidden="true"
                      className={cn(
                        "size-2 rounded-full",
                        isCompletedRoom
                          ? "bg-primary"
                          : isSocketConnected && !isSyncStale
                            ? "bg-primary motion-safe:animate-pulse"
                            : connectionState === "disconnected" ||
                                connectionState === "offline"
                              ? "bg-tertiary"
                              : "bg-quaternary motion-safe:animate-pulse",
                      )}
                    />
                    <div className="flex flex-col">
                      <span
                        role="status"
                        aria-live={
                          connectionState === "syncing" ? "off" : "polite"
                        }
                        aria-atomic="true"
                        className="font-heading text-[10px] font-bold uppercase tracking-widest text-foreground"
                      >
                        {statusLabel}
                      </span>
                      <span className="font-mono text-[10px] text-muted-foreground tabular-nums">
                        {roomState.config.seed
                          ? `Seed ${roomState.config.seed} • #${roomState.config.snapshotFingerprint.slice(0, 8)}`
                          : "Seed protegida até vínculo"}
                      </span>
                    </div>
                    {shouldShowAction &&
                      (isSyncOnlyAction ? onSyncNow : onReconnectSocket) && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={
                            isSyncOnlyAction ? onSyncNow : onReconnectSocket
                          }
                          className={cn(
                            "ml-1 h-8 cursor-pointer gap-1 px-2.5 font-heading text-[10px] font-bold uppercase tracking-wider",
                            connectionState === "disconnected" ||
                              connectionState === "offline"
                              ? "border-tertiary/50 bg-tertiary/10 text-tertiary hover:bg-tertiary/20 hover:text-tertiary"
                              : "border-quaternary/50 bg-quaternary/10 text-quaternary hover:bg-quaternary/20 hover:text-quaternary",
                          )}
                        >
                          <RefreshCw className="size-3" aria-hidden="true" />
                          <span>
                            {isSyncOnlyAction ? "Sincronizar" : "Reconectar"}
                          </span>
                        </Button>
                      )}
                  </div>
                );
              })()}

              <div className="flex flex-wrap gap-1.5">
                <span className="inline-flex items-center gap-1 rounded-md border border-border/75 bg-background/65 px-2 py-0.5 font-mono text-[10px] text-muted-foreground">
                  <Lock className="size-2.5 text-primary" aria-hidden="true" />
                  <span>
                    {roomState.status === "lobby"
                      ? "Snapshot destravado"
                      : `Snapshot v${roomState.config.configVersion} travado`}
                  </span>
                </span>
                {/* Regra: A14-17 — oculta badge de Timeout em balanced_auto (modo sem relógio de turno) */}
                {roomState.config.draftMode !== "balanced_auto" && (
                  <span className="inline-flex items-center gap-1 rounded-md border border-border/75 bg-background/65 px-2 py-0.5 font-mono text-[10px] text-muted-foreground">
                    <ShieldCheck
                      className="size-2.5 text-secondary"
                      aria-hidden="true"
                    />
                    <span>
                      Timeout:{" "}
                      {DRAFT_TIMEOUT_LABELS[roomState.config.timeoutPolicy]}
                    </span>
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* 4 KPIs principais responsivos à sidebar */}
          <dl className="grid grid-cols-2 gap-3 xl:grid-cols-4 md:group-data-[state=expanded]/sidebar-wrapper:grid-cols-2 2xl:group-data-[state=expanded]/sidebar-wrapper:grid-cols-4 tabular-nums">
            <div className="rounded-xl border border-border/80 bg-background/70 p-3.5">
              <dt className="flex items-center justify-between gap-2 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                <span>Progresso do Draft</span>
                <ClipboardCheck
                  className="size-3.5 text-primary"
                  aria-hidden="true"
                />
              </dt>
              <dd className="mt-1.5">
                <p className="font-heading text-2xl font-black text-primary">
                  {kpis.totalScheduledSlots === 0 &&
                  roomState.status === "completed"
                    ? "100%"
                    : `${kpis.progressPercent}%`}
                </p>
                <p className="mt-0.5 font-sans text-[11px] text-muted-foreground">
                  {kpis.totalScheduledSlots === 0 &&
                  roomState.status === "completed"
                    ? `${roomState.picks.length} atletas distribuídos • Sorteio Balanceado`
                    : `${kpis.completedSlots}/${kpis.totalScheduledSlots} picks • Rodada ${kpis.currentRound}/${Math.max(1, kpis.totalRounds)}`}
                </p>
              </dd>
            </div>

            <div className="rounded-xl border border-border/80 bg-background/70 p-3.5">
              <dt className="flex items-center justify-between gap-2 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                <span>Pool Disponível</span>
                <Users
                  className="size-3.5 text-secondary"
                  aria-hidden="true"
                />
              </dt>
              <dd className="mt-1.5">
                <p className="font-heading text-2xl font-black text-foreground">
                  {kpis.availablePoolCount}
                </p>
                <p className="mt-0.5 font-sans text-[11px] text-muted-foreground">
                  +{kpis.surplusProjected} excedente →{" "}
                  {DRAFT_SURPLUS_LABELS[roomState.config.surplusPolicy]}
                </p>
              </dd>
            </div>

            <div className="rounded-xl border border-border/80 bg-background/70 p-3.5">
              <dt className="flex items-center justify-between gap-2 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                <span>Equilíbrio de OVR</span>
                <Dices
                  className="size-3.5 text-quaternary"
                  aria-hidden="true"
                />
              </dt>
              <dd className="mt-1.5">
                <p className="font-heading text-2xl font-black text-foreground">
                  ±{formatOvrAverage(kpis.ovrSpread)}
                </p>
                <p className="mt-0.5 font-sans text-[11px] text-muted-foreground">
                  Meta máx.: ±
                  {formatOvrAverage(roomState.config.maxOvrSpreadTenths / 10)}{" "}
                  OVR
                </p>
              </dd>
            </div>

            <div className="rounded-xl border border-border/80 bg-background/70 p-3.5">
              <dt className="flex items-center justify-between gap-2 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                <span>Clubes Conformes</span>
                <CheckCircle2
                  className="size-3.5 text-primary"
                  aria-hidden="true"
                />
              </dt>
              <dd className="mt-1.5">
                <p className="font-heading text-2xl font-black text-foreground">
                  {kpis.clubsCompliantCount}/{kpis.totalClubs}
                </p>
                <p className="mt-0.5 font-sans text-[11px] text-muted-foreground">
                  {roomState.config.positionCounts.goalkeepers} GK •{" "}
                  {roomState.config.positionCounts.defenders} DEF •{" "}
                  {roomState.config.positionCounts.midfielders} MID •{" "}
                  {roomState.config.positionCounts.forwards} FWD
                </p>
              </dd>
            </div>
          </dl>

          {/* Navegação por Abas Acessível */}
          <div
            role="tablist"
            aria-label="Seções da Sala de Draft"
            className="flex flex-wrap items-center gap-2 border-t border-border/70 pt-4"
          >
            {DRAFT_ROOM_VIEW_DESCRIPTORS.map((descriptor, index) => {
              const Icon = TAB_ICONS[descriptor.key];
              const isSelected = activeTab === descriptor.key;
              const badge = getTabBadge(descriptor.key);

              return (
                <button
                  key={descriptor.key}
                  ref={(el) => {
                    tabRefs.current[index] = el;
                  }}
                  id={`draft-tab-${descriptor.key}`}
                  role="tab"
                  type="button"
                  aria-selected={isSelected}
                  aria-controls={`draft-tabpanel-${descriptor.key}`}
                  tabIndex={isSelected ? 0 : -1}
                  onClick={() => onSelectTab(descriptor.key)}
                  onKeyDown={(event) => handleTabKeyDown(event, index)}
                  className={cn(
                    "inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3.5 py-2 font-heading text-xs font-bold uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    isSelected
                      ? "border-primary/60 bg-primary/14 text-primary shadow-[0_0_14px_color-mix(in_srgb,var(--primary)_18%,transparent)]"
                      : "border-border/80 bg-background/60 text-muted-foreground hover:border-border hover:bg-card hover:text-foreground",
                  )}
                >
                  <Icon className="size-3.5 shrink-0" aria-hidden="true" />
                  <span>{descriptor.label}</span>
                  <span
                    className={cn(
                      "rounded-sm px-1.5 py-0.5 font-mono text-[10px] font-black tabular-nums",
                      isSelected
                        ? "bg-primary/20 text-primary"
                        : "bg-muted text-muted-foreground",
                    )}
                  >
                    {badge}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </header>
    </div>
  );
});
