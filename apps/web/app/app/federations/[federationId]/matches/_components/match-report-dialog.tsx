"use client";

import { useMemo, useRef, useState, type ChangeEvent, type KeyboardEvent } from "react";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ClipboardEdit,
  FileText,
  Minus,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import { Button } from "@repo/ui/components/ui/button";
import { Checkbox } from "@repo/ui/components/ui/checkbox";
import {
  Dialog,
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
import { cn } from "@repo/ui/lib/utils";
import {
  getClubMatchRoster,
  parseQuickMatchText,
  validateMatchReportSubmission,
  type FederationMatchPolicy,
  type MatchActionActor,
  type MatchActionResult,
  type MatchEvent,
  type MatchEventType,
  type MatchFixture,
  type MatchGoalStyle,
  type MatchRegistrationMethod,
  type MatchReportSubmission,
} from "./matches-engine";

interface MatchReportDialogProps {
  reportDialog: { match: MatchFixture; mode: "report" | "contest" } | null;
  federationId: string;
  policy: FederationMatchPolicy;
  actor: MatchActionActor;
  onClose: () => void;
  onSubmit: (params: {
    matchId: string;
    submission: MatchReportSubmission;
    mode: "report" | "contest";
    contestReason?: string;
    homologateDirectly?: boolean;
  }) => MatchActionResult;
}

function MatchReportFormBody({
  match,
  mode,
  federationId,
  policy,
  actor,
  onClose,
  onSubmit,
}: {
  match: MatchFixture;
  mode: "report" | "contest";
  federationId: string;
  policy: FederationMatchPolicy;
  actor: MatchActionActor;
  onClose: () => void;
  onSubmit: MatchReportDialogProps["onSubmit"];
}) {
  const homeRoster = useMemo(
    () => getClubMatchRoster(match.homeClub, federationId),
    [match.homeClub, federationId],
  );
  const awayRoster = useMemo(
    () => getClubMatchRoster(match.awayClub, federationId),
    [match.awayClub, federationId],
  );

  const [method, setMethod] = useState<MatchRegistrationMethod>("manual");
  const methodRadioRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [homeScore, setHomeScore] = useState<number>(
    mode === "contest" ? (match.primaryReport?.homeScore ?? 0) : 0,
  );
  const [awayScore, setAwayScore] = useState<number>(
    mode === "contest" ? (match.primaryReport?.awayScore ?? 0) : 0,
  );
  const [usePenalties, setUsePenalties] = useState<boolean>(false);
  const [penaltiesHome, setPenaltiesHome] = useState<number>(4);
  const [penaltiesAway, setPenaltiesAway] = useState<number>(3);
  const [events, setEvents] = useState<MatchEvent[]>([]);
  const [screenshotName, setScreenshotName] = useState<string | null>(null);
  const [note, setNote] = useState<string>("");
  const [contestReason, setContestReason] = useState<string>("");
  const [homologateDirectly, setHomologateDirectly] = useState<boolean>(
    actor.role !== "member" && mode === "report",
  );
  const [hasAttemptedSubmit, setHasAttemptedSubmit] = useState<boolean>(false);

  const sanitizeInt = (
    raw: string,
    min: number,
    max: number,
    fallback: number,
  ): number => {
    const parsed = Number.parseInt(raw, 10);
    if (Number.isNaN(parsed)) return fallback;
    return Math.min(max, Math.max(min, parsed));
  };

  const methodOptions = [
    { value: "manual" as const, label: "Manual", icon: ClipboardEdit },
    { value: "ai_image" as const, label: "Print (IA)", icon: Camera },
    { value: "ai_text" as const, label: "Texto Rápido", icon: FileText },
  ];

  const handleMethodKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    idx: number,
  ) => {
    const total = methodOptions.length;
    let nextIdx: number | null = null;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      nextIdx = (idx + 1) % total;
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      nextIdx = (idx - 1 + total) % total;
    }
    if (nextIdx !== null) {
      event.preventDefault();
      const target = methodOptions[nextIdx];
      if (target) {
        setMethod(target.value);
        methodRadioRefs.current[nextIdx]?.focus();
      }
    }
  };

  // Estado do construtor rápido de evento (gols / cartões)
  const [newEventSide, setNewEventSide] = useState<"home" | "away">("home");
  const [newEventType, setNewEventType] = useState<
    "goal" | "own_goal" | "yellow" | "red"
  >("goal");
  const [newEventPlayer, setNewEventPlayer] = useState<string>(
    homeRoster[homeRoster.length - 1]?.name ?? "",
  );
  const [newEventAssister, setNewEventAssister] = useState<string>("none");
  const [newEventMinute, setNewEventMinute] = useState<number>(25);
  const [newEventGoalStyle, setNewEventGoalStyle] =
    useState<MatchGoalStyle>("normal");

  // Texto rápido (ai_text)
  const [quickText, setQuickText] = useState<string>("");
  const [parseFeedback, setParseFeedback] = useState<string[] | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const activeSideRoster = newEventSide === "home" ? homeRoster : awayRoster;

  const handleSideChange = (side: "home" | "away") => {
    setNewEventSide(side);
    const nextRoster = side === "home" ? homeRoster : awayRoster;
    setNewEventPlayer(nextRoster[nextRoster.length - 1]?.name ?? "");
    setNewEventAssister("none");
  };

  const handlePlayerChange = (playerName: string) => {
    setNewEventPlayer(playerName);
    if (newEventAssister === playerName) {
      setNewEventAssister("none");
    }
  };

  const handleAddEvent = () => {
    if (!newEventPlayer) return;
    const clubId =
      newEventSide === "home" ? match.homeClub.id : match.awayClub.id;
    const playerObj = activeSideRoster.find((p) => p.name === newEventPlayer);
    const safeMinute = Number.isFinite(newEventMinute)
      ? Math.min(120, Math.max(1, Math.trunc(newEventMinute)))
      : 45;
    const validAssister =
      newEventType === "goal" &&
      newEventGoalStyle === "normal" &&
      newEventAssister !== "none" &&
      newEventAssister !== newEventPlayer
        ? newEventAssister
        : undefined;

    const nextEvent: MatchEvent = {
      id: `draft-ev-${Date.now()}-${events.length + 1}`,
      clubId,
      playerName: newEventPlayer,
      playerPosition: playerObj?.position,
      type: newEventType as MatchEventType,
      minute: safeMinute,
      relatedPlayerName: validAssister,
      goalStyle: newEventType === "goal" ? newEventGoalStyle : undefined,
    };

    setEvents((prev) =>
      [...prev, nextEvent].sort((a, b) => a.minute - b.minute),
    );
    setNewEventMinute((prev) =>
      Number.isFinite(prev) ? Math.min(90, prev + 11) : 45,
    );
    setSubmitError(null);
  };

  const handleAutoFillGoalsFromScore = () => {
    const nonGoalEvents = events.filter(
      (ev) => ev.type !== "goal" && ev.type !== "own_goal",
    );
    const generated: MatchEvent[] = [];
    const hOutfield = homeRoster.filter((p) => p.position !== "GK");
    const aOutfield = awayRoster.filter((p) => p.position !== "GK");

    for (let i = 0; i < homeScore; i += 1) {
      const scorer =
        hOutfield[(hOutfield.length - 1 - (i % Math.max(1, hOutfield.length))) % Math.max(1, hOutfield.length)];
      const assister =
        hOutfield.length > 1
          ? hOutfield[Math.max(0, hOutfield.length - 2 - (i % 2))]
          : undefined;
      if (!scorer) continue;
      generated.push({
        id: `auto-h-${i + 1}-${Date.now()}`,
        clubId: match.homeClub.id,
        playerName: scorer.name,
        playerPosition: scorer.position,
        type: "goal",
        minute: Math.min(89, 14 + i * 21),
        relatedPlayerName:
          assister && assister.name !== scorer.name ? assister.name : undefined,
        goalStyle: "normal",
      });
    }

    for (let i = 0; i < awayScore; i += 1) {
      const scorer =
        aOutfield[(aOutfield.length - 1 - (i % Math.max(1, aOutfield.length))) % Math.max(1, aOutfield.length)];
      const assister =
        aOutfield.length > 1
          ? aOutfield[Math.max(0, aOutfield.length - 2 - (i % 2))]
          : undefined;
      if (!scorer) continue;
      generated.push({
        id: `auto-a-${i + 1}-${Date.now()}`,
        clubId: match.awayClub.id,
        playerName: scorer.name,
        playerPosition: scorer.position,
        type: "goal",
        minute: Math.min(89, 22 + i * 19),
        relatedPlayerName:
          assister && assister.name !== scorer.name ? assister.name : undefined,
        goalStyle: "normal",
      });
    }

    setEvents(
      [...nonGoalEvents, ...generated].sort((a, b) => a.minute - b.minute),
    );
    setSubmitError(null);
  };

  const handleApplyQuickText = () => {
    const parsed = parseQuickMatchText({
      rawText: quickText,
      match,
      homePlayers: homeRoster,
      awayPlayers: awayRoster,
    });
    if (parsed.homeScore !== null && parsed.awayScore !== null) {
      setHomeScore(parsed.homeScore);
      setAwayScore(parsed.awayScore);
      setEvents(parsed.events);
    } else if (parsed.events.length > 0) {
      setEvents(parsed.events);
    }
    setParseFeedback(
      parsed.warnings.length > 0
        ? parsed.warnings
        : [
            `Leitura concluída: ${match.homeClub.abbreviation} ${parsed.homeScore ?? 0}×${parsed.awayScore ?? 0} ${match.awayClub.abbreviation} com ${parsed.events.length} evento(s). Revise na aba Manual antes de confirmar.`,
          ],
    );
    setSubmitError(null);
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setScreenshotName(file.name);
    setSubmitError(null);
  };

  const handleSimulateAiScreenshot = () => {
    const simHome = 2;
    const simAway = 1;
    const hStar = homeRoster[homeRoster.length - 1];
    const hCreator = homeRoster[homeRoster.length - 2];
    const aStar = awayRoster[awayRoster.length - 1];
    const simulatedName = `pes6_print_${match.homeClub.abbreviation.toLowerCase()}_${match.awayClub.abbreviation.toLowerCase()}.png`;

    setScreenshotName(simulatedName);
    setHomeScore(simHome);
    setAwayScore(simAway);
    const simulatedEvents: MatchEvent[] = [];
    if (hStar) {
      simulatedEvents.push(
        {
          id: `ai-img-1-${Date.now()}`,
          clubId: match.homeClub.id,
          playerName: hStar.name,
          playerPosition: hStar.position,
          type: "goal",
          minute: 27,
          relatedPlayerName: hCreator?.name,
          goalStyle: "normal",
        },
        {
          id: `ai-img-2-${Date.now()}`,
          clubId: match.homeClub.id,
          playerName: hStar.name,
          playerPosition: hStar.position,
          type: "goal",
          minute: 71,
          goalStyle: "normal",
        },
      );
    }
    if (aStar) {
      simulatedEvents.push({
        id: `ai-img-3-${Date.now()}`,
        clubId: match.awayClub.id,
        playerName: aStar.name,
        playerPosition: aStar.position,
        type: "goal",
        minute: 54,
        goalStyle: "normal",
      });
    }
    setEvents(simulatedEvents.sort((a, b) => a.minute - b.minute));
    setParseFeedback([
      `Print ${simulatedName} lido com sucesso (${simHome}×${simAway}). Confira os dados abaixo antes de enviar.`,
    ]);
    setSubmitError(null);
  };

  const countedHomeGoals = events.reduce(
    (acc, ev) =>
      acc +
      (ev.type === "goal" && ev.clubId === match.homeClub.id
        ? 1
        : ev.type === "own_goal" && ev.clubId === match.awayClub.id
          ? 1
          : 0),
    0,
  );
  const countedAwayGoals = events.reduce(
    (acc, ev) =>
      acc +
      (ev.type === "goal" && ev.clubId === match.awayClub.id
        ? 1
        : ev.type === "own_goal" && ev.clubId === match.homeClub.id
          ? 1
          : 0),
    0,
  );

  // Jogo único empatado OU jogo de volta eliminatório (onde o agregado pode empatar mesmo com placar diferente na volta)
  const showPenaltiesToggle =
    match.isKnockoutDecider &&
    (match.legNumber === 2 || homeScore === awayScore);

  const draftSubmission: MatchReportSubmission = {
    reportedByClubId: actor.clubId,
    reportedByName: actor.displayName,
    reportedAtIso: "",
    homeScore,
    awayScore,
    penaltiesHome: showPenaltiesToggle && usePenalties ? penaltiesHome : null,
    penaltiesAway: showPenaltiesToggle && usePenalties ? penaltiesAway : null,
    events,
    method,
    evidence: {
      screenshotName,
      note: note.trim(),
    },
  };

  const validationIssues = validateMatchReportSubmission({
    match,
    submission: draftSubmission,
    policy,
    actorRole: actor.role,
  });

  const handleConfirmSubmit = () => {
    setHasAttemptedSubmit(true);
    if (mode === "contest" && contestReason.trim().length < 6) {
      setSubmitError(
        "Explique claramente o motivo da contestação (mínimo 6 caracteres).",
      );
      return;
    }

    const res = onSubmit({
      matchId: match.id,
      submission: {
        ...draftSubmission,
        reportedAtIso: new Date().toISOString(),
      },
      mode,
      contestReason: mode === "contest" ? contestReason : undefined,
      homologateDirectly,
    });
    if (!res.ok) {
      setSubmitError(res.message);
    }
  };

  const exampleQuickText = `${match.homeClub.name} 2x1 ${match.awayClub.name}; Gols: ${homeRoster[homeRoster.length - 1]?.name ?? "Atacante"} 24' (assist ${homeRoster[homeRoster.length - 2]?.name ?? "Meia"}), ${homeRoster[homeRoster.length - 1]?.name ?? "Atacante"} 68', ${awayRoster[awayRoster.length - 1]?.name ?? "Atacante"} 52'; Amarelo: ${awayRoster[1]?.name ?? "Zagueiro"} 77'`;

  return (
    <>
      <DialogHeader>
        <div className="flex items-center gap-2">
          {mode === "contest" ? (
            <AlertTriangle
              className="size-4 text-tertiary"
              aria-hidden="true"
            />
          ) : (
            <ClipboardEdit
              className="size-4 text-primary"
              aria-hidden="true"
            />
          )}
          <span
            className={cn(
              "font-heading text-[10px] font-black uppercase tracking-widest",
              mode === "contest" ? "text-tertiary" : "text-primary",
            )}
          >
            {mode === "contest"
              ? "Contestar Súmula & Abrir Conflito"
              : "Registrar Súmula Oficial"}
          </span>
        </div>
        <DialogTitle className="font-heading text-xl font-black uppercase tracking-tight text-foreground">
          {match.homeClub.name} vs {match.awayClub.name}
        </DialogTitle>
        <DialogDescription className="font-sans text-xs text-muted-foreground">
          {match.competitionName} • {match.stageLabel}.{" "}
          {mode === "contest"
            ? "Informe o placar e os eventos que você registrou para comparação lado a lado pela comissão."
            : "Escolha entre lançamento manual, leitura assistida de print do PES 6 ou texto rápido."}
        </DialogDescription>
      </DialogHeader>

      <div className="flex max-h-[65vh] flex-col gap-4 overflow-y-auto pr-1 scrollbar-thin">
        {/* Seletor do Método de Registro */}
        <div
          role="radiogroup"
          aria-label="Método de registro da súmula"
          className="grid grid-cols-3 gap-2"
        >
          {methodOptions.map((tab, idx) => {
            const Icon = tab.icon;
            const selected = method === tab.value;
            return (
              <button
                key={tab.value}
                ref={(el) => {
                  methodRadioRefs.current[idx] = el;
                }}
                type="button"
                role="radio"
                aria-checked={selected}
                tabIndex={selected ? 0 : -1}
                onKeyDown={(e) => handleMethodKeyDown(e, idx)}
                onClick={() => setMethod(tab.value)}
                className={cn(
                  "flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-2.5 py-2 font-heading text-[10px] font-bold uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  selected
                    ? "border-primary/60 bg-primary/15 text-primary"
                    : "border-border/80 bg-card/60 text-muted-foreground hover:text-foreground",
                )}
              >
                <Icon className="size-3.5" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Painel Assistido: Print (IA) */}
        {method === "ai_image" && (
          <div className="space-y-3 rounded-xl border border-secondary/40 bg-secondary/8 p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-heading text-xs font-black uppercase tracking-wider text-secondary">
                  Leitura Assistida da Tela Final do PES 6
                </p>
                <p className="mt-0.5 font-sans text-xs text-muted-foreground">
                  Envie a captura da tela de placar/gols ou teste com uma
                  leitura simulada — você sempre revisa antes de confirmar.
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleSimulateAiScreenshot}
                className="h-8 shrink-0 cursor-pointer gap-1 border-secondary/50 bg-secondary/15 px-2.5 font-heading text-[10px] font-bold uppercase tracking-wider text-secondary hover:bg-secondary/25 hover:text-secondary"
              >
                <Sparkles className="size-3" aria-hidden="true" />
                <span>Simular Leitura</span>
              </Button>
            </div>

            <label className="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-secondary/45 bg-background/70 px-4 py-4 text-center transition-colors hover:border-secondary focus-within:ring-2 focus-within:ring-ring">
              <Camera className="size-5 text-secondary" aria-hidden="true" />
              <span className="font-heading text-[11px] font-bold uppercase tracking-wider text-foreground">
                {screenshotName ?? "Selecionar print da partida (.png / .jpg)"}
              </span>
              <span className="font-sans text-[10px] text-muted-foreground">
                O arquivo fica anexado como comprovante auditável da súmula
              </span>
              <input
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="sr-only"
              />
            </label>
          </div>
        )}

        {/* Painel Assistido: Texto Rápido (IA) */}
        {method === "ai_text" && (
          <div className="space-y-2.5 rounded-xl border border-primary/35 bg-primary/8 p-4">
            <div className="flex items-center justify-between gap-2">
              <Label
                htmlFor="quick-match-text"
                className="font-heading text-[10px] font-black uppercase tracking-widest text-primary"
              >
                Cole o Resumo do WhatsApp / Discord
              </Label>
              <button
                type="button"
                onClick={() => setQuickText(exampleQuickText)}
                className="cursor-pointer rounded-sm font-mono text-[10px] font-semibold text-secondary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Usar exemplo
              </button>
            </div>
            <textarea
              id="quick-match-text"
              rows={3}
              value={quickText}
              onChange={(e) => setQuickText(e.target.value)}
              placeholder={exampleQuickText}
              className="w-full rounded-lg border border-border/80 bg-background px-3 py-2 font-sans text-xs text-foreground placeholder:text-muted-foreground/85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
            <div className="flex justify-end">
              <Button
                type="button"
                size="sm"
                onClick={handleApplyQuickText}
                className="h-8 cursor-pointer gap-1.5 bg-secondary px-3 font-heading text-[10px] font-black uppercase tracking-widest text-secondary-foreground hover:bg-secondary/90"
              >
                <Sparkles className="size-3" aria-hidden="true" />
                <span>Interpretar Texto na Súmula</span>
              </Button>
            </div>
          </div>
        )}

        {parseFeedback && parseFeedback.length > 0 && (
          <div
            role="status"
            aria-live="polite"
            className="rounded-lg border border-secondary/40 bg-secondary/10 px-3 py-2 text-xs text-foreground"
          >
            {parseFeedback.map((line) => (
              <p key={line}>{line}</p>
            ))}
          </div>
        )}

        {/* Placar Principal */}
        <div className="rounded-xl border border-border/80 bg-card/55 p-4 tabular-nums">
          <p className="mb-3 text-center font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
            Placar Final da Partida
          </p>

          <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3">
            {/* Mandante */}
            <div className="flex flex-col items-center gap-2">
              <span className="w-full truncate text-center font-heading text-xs font-black uppercase text-foreground">
                {match.homeClub.name}
              </span>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  aria-label={`Diminuir gols de ${match.homeClub.name}`}
                  onClick={() => setHomeScore((s) => Math.max(0, s - 1))}
                  className="size-8 cursor-pointer border-border bg-background p-0"
                >
                  <Minus className="size-3.5" aria-hidden="true" />
                </Button>
                <span className="w-10 text-center font-heading text-2xl font-black text-primary">
                  {homeScore}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  aria-label={`Aumentar gols de ${match.homeClub.name}`}
                  onClick={() => setHomeScore((s) => Math.min(30, s + 1))}
                  className="size-8 cursor-pointer border-border bg-background p-0"
                >
                  <Plus className="size-3.5" aria-hidden="true" />
                </Button>
              </div>
            </div>

            <span className="font-heading text-xl font-black text-muted-foreground">
              ×
            </span>

            {/* Visitante */}
            <div className="flex flex-col items-center gap-2">
              <span className="w-full truncate text-center font-heading text-xs font-black uppercase text-foreground">
                {match.awayClub.name}
              </span>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  aria-label={`Diminuir gols de ${match.awayClub.name}`}
                  onClick={() => setAwayScore((s) => Math.max(0, s - 1))}
                  className="size-8 cursor-pointer border-border bg-background p-0"
                >
                  <Minus className="size-3.5" aria-hidden="true" />
                </Button>
                <span className="w-10 text-center font-heading text-2xl font-black text-secondary">
                  {awayScore}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  aria-label={`Aumentar gols de ${match.awayClub.name}`}
                  onClick={() => setAwayScore((s) => Math.min(30, s + 1))}
                  className="size-8 cursor-pointer border-border bg-background p-0"
                >
                  <Plus className="size-3.5" aria-hidden="true" />
                </Button>
              </div>
            </div>
          </div>

          {showPenaltiesToggle && (
            <div className="mt-3.5 space-y-2.5 border-t border-border/60 pt-3">
              <label className="flex cursor-pointer items-center gap-2 text-xs text-foreground">
                <Checkbox
                  checked={usePenalties}
                  onCheckedChange={(checked) =>
                    setUsePenalties(Boolean(checked))
                  }
                />
                <span className="font-heading text-[11px] font-bold uppercase tracking-wider text-quaternary">
                  Decidido na disputa por pênaltis
                </span>
              </label>

              {usePenalties && (
                <div className="flex items-center justify-center gap-3">
                  <Input
                    type="number"
                    min={0}
                    max={25}
                    aria-label={`Pênaltis de ${match.homeClub.name}`}
                    value={penaltiesHome}
                    onChange={(e) =>
                      setPenaltiesHome(
                        e.target.value === ""
                          ? 0
                          : sanitizeInt(e.target.value, 0, 25, penaltiesHome),
                      )
                    }
                    className="h-8 w-16 bg-background text-center font-heading text-sm font-black"
                  />
                  <span className="font-mono text-xs text-quaternary">
                    Pênaltis
                  </span>
                  <Input
                    type="number"
                    min={0}
                    max={25}
                    aria-label={`Pênaltis de ${match.awayClub.name}`}
                    value={penaltiesAway}
                    onChange={(e) =>
                      setPenaltiesAway(
                        e.target.value === ""
                          ? 0
                          : sanitizeInt(e.target.value, 0, 25, penaltiesAway),
                      )
                    }
                    className="h-8 w-16 bg-background text-center font-heading text-sm font-black"
                  />
                </div>
              )}
            </div>
          )}
        </div>

        {/* Eventos da Súmula (Gols, Assistências e Cartões) */}
        {policy.resultDetailLevel !== "score_only" && (
          <div className="space-y-3 rounded-xl border border-border/80 bg-card/45 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-heading text-[10px] font-black uppercase tracking-widest text-foreground">
                  Gols, Assistências &amp; Cartões
                </p>
                <p className="font-mono text-[10px] text-muted-foreground tabular-nums">
                  Gols lançados:{" "}
                  <strong
                    className={cn(
                      countedHomeGoals === homeScore &&
                        countedAwayGoals === awayScore
                        ? "text-primary"
                        : "text-quaternary",
                    )}
                  >
                    {countedHomeGoals}×{countedAwayGoals}
                  </strong>{" "}
                  (Placar: {homeScore}×{awayScore})
                </p>
              </div>

              {(homeScore > 0 || awayScore > 0) &&
                (countedHomeGoals !== homeScore ||
                  countedAwayGoals !== awayScore) && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleAutoFillGoalsFromScore}
                    className="h-7 cursor-pointer gap-1 border-primary/45 bg-primary/10 px-2.5 font-heading text-[10px] font-bold uppercase tracking-wider text-primary hover:bg-primary/20 hover:text-primary"
                  >
                    <Sparkles className="size-3" aria-hidden="true" />
                    <span>Preencher Autores</span>
                  </Button>
                )}
            </div>

            {/* Construtor de novo evento */}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <Select
                value={newEventSide}
                onValueChange={(v) => handleSideChange(v as "home" | "away")}
              >
                <SelectTrigger
                  aria-label="Clube do evento"
                  className="h-8 bg-background text-xs"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="home">
                    {match.homeClub.abbreviation}
                  </SelectItem>
                  <SelectItem value="away">
                    {match.awayClub.abbreviation}
                  </SelectItem>
                </SelectContent>
              </Select>

              <Select
                value={newEventType}
                onValueChange={(v) =>
                  setNewEventType(
                    v as "goal" | "own_goal" | "yellow" | "red",
                  )
                }
              >
                <SelectTrigger
                  aria-label="Tipo de evento"
                  className="h-8 bg-background text-xs"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="goal">Gol</SelectItem>
                  <SelectItem value="own_goal">Gol Contra</SelectItem>
                  {policy.resultDetailLevel === "full_with_cards" && (
                    <>
                      <SelectItem value="yellow">Cartão Amarelo</SelectItem>
                      <SelectItem value="red">Cartão Vermelho</SelectItem>
                    </>
                  )}
                </SelectContent>
              </Select>

              <Select value={newEventPlayer} onValueChange={handlePlayerChange}>
                <SelectTrigger
                  aria-label="Jogador do evento"
                  className="h-8 bg-background text-xs"
                >
                  <SelectValue placeholder="Jogador" />
                </SelectTrigger>
                <SelectContent>
                  {activeSideRoster.map((player) => (
                    <SelectItem key={player.id} value={player.name}>
                      {player.name} ({player.position})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <div className="flex items-center gap-1.5">
                <Input
                  type="number"
                  min={1}
                  max={120}
                  aria-label="Minuto do evento"
                  value={newEventMinute}
                  onChange={(e) =>
                    setNewEventMinute(
                      e.target.value === ""
                        ? 1
                        : sanitizeInt(e.target.value, 1, 120, newEventMinute),
                    )
                  }
                  className="h-8 w-16 bg-background text-center font-mono text-xs tabular-nums"
                />
                <Button
                  type="button"
                  size="sm"
                  aria-label="Adicionar evento à súmula"
                  onClick={handleAddEvent}
                  className="h-8 flex-1 cursor-pointer bg-secondary px-2 font-heading text-[10px] font-black uppercase text-secondary-foreground hover:bg-secondary/90"
                >
                  <Plus className="size-3.5" aria-hidden="true" />
                </Button>
              </div>
            </div>

            {newEventType === "goal" && (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <Select
                  value={newEventGoalStyle}
                  onValueChange={(v) =>
                    setNewEventGoalStyle(v as MatchGoalStyle)
                  }
                >
                  <SelectTrigger
                    aria-label="Origem do gol"
                    className="h-8 bg-background text-xs"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="normal">Bola Rolando</SelectItem>
                    <SelectItem value="penalty">Pênalti</SelectItem>
                    <SelectItem value="free_kick">Falta</SelectItem>
                  </SelectContent>
                </Select>

                {newEventGoalStyle === "normal" && (
                  <Select
                    value={newEventAssister}
                    onValueChange={setNewEventAssister}
                  >
                    <SelectTrigger
                      aria-label="Autor da assistência (opcional)"
                      className="h-8 bg-background text-xs"
                    >
                      <SelectValue placeholder="Assistência (opcional)" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Sem assistência</SelectItem>
                      {activeSideRoster
                        .filter((p) => p.name !== newEventPlayer)
                        .map((player) => (
                          <SelectItem key={player.id} value={player.name}>
                            Assist.: {player.name}
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                )}
              </div>
            )}

            {/* Lista de eventos já adicionados */}
            {events.length > 0 && (
              <ul className="max-h-36 space-y-1.5 overflow-y-auto pr-1 scrollbar-thin">
                {events.map((ev) => {
                  const isHome = ev.clubId === match.homeClub.id;
                  return (
                    <li
                      key={ev.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-border/70 bg-background/70 px-2.5 py-1.5 text-xs tabular-nums"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="font-mono text-[10px] font-bold text-primary">
                          {ev.minute}&apos;
                        </span>
                        <span className="font-mono text-[10px] uppercase text-muted-foreground">
                          {isHome
                            ? match.homeClub.abbreviation
                            : match.awayClub.abbreviation}
                        </span>
                        <span className="truncate font-heading font-bold text-foreground">
                          {ev.playerName}
                        </span>
                        <span className="font-mono text-[9px] uppercase text-secondary">
                          {ev.type === "goal"
                            ? ev.goalStyle === "penalty"
                              ? "Gol (P)"
                              : ev.goalStyle === "free_kick"
                                ? "Gol (F)"
                                : "Gol"
                            : ev.type === "own_goal"
                              ? "Gol Contra"
                              : ev.type === "yellow"
                                ? "Amarelo"
                                : "Vermelho"}
                        </span>
                        {ev.relatedPlayerName && (
                          <span className="hidden truncate font-sans text-[10px] text-muted-foreground sm:inline">
                            (ass. {ev.relatedPlayerName})
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        aria-label={`Remover evento de ${ev.playerName}`}
                        onClick={() =>
                          setEvents((prev) =>
                            prev.filter((item) => item.id !== ev.id),
                          )
                        }
                        className="cursor-pointer rounded-sm text-muted-foreground hover:text-tertiary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <Trash2 className="size-3.5" aria-hidden="true" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}

        {/* Comprovante (Print) + Observações / Motivo de Contestação */}
        <div className="space-y-3 rounded-xl border border-border/80 bg-card/45 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              Print do Placar{" "}
              {policy.requireScoreScreenshot && actor.role === "member"
                ? "(Obrigatório)"
                : "(Opcional)"}
            </span>

            <div className="flex items-center gap-2">
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-secondary/45 bg-secondary/10 px-2.5 py-1 font-heading text-[10px] font-bold uppercase tracking-wider text-secondary hover:bg-secondary/20 focus-within:ring-2 focus-within:ring-ring">
                <Camera className="size-3" aria-hidden="true" />
                <span>{screenshotName ? "Trocar Print" : "Anexar Print"}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="sr-only"
                />
              </label>
              {!screenshotName && (
                <button
                  type="button"
                  onClick={() =>
                    setScreenshotName(
                      `print_pes6_${match.homeClub.abbreviation.toLowerCase()}_${homeScore}x${awayScore}.png`,
                    )
                  }
                  className="cursor-pointer rounded-sm font-mono text-[10px] text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  Simular anexo
                </button>
              )}
            </div>
          </div>

          {screenshotName && (
            <p className="flex items-center gap-1.5 font-mono text-[11px] text-primary">
              <CheckCircle2 className="size-3.5" aria-hidden="true" />
              <span className="truncate">{screenshotName}</span>
            </p>
          )}

          {mode === "contest" && (
            <div className="space-y-1.5">
              <Label
                htmlFor="contest-reason"
                className="font-heading text-[10px] font-bold uppercase tracking-widest text-tertiary"
              >
                Motivo da Contestação (Obrigatório)
              </Label>
              <Input
                id="contest-reason"
                value={contestReason}
                onChange={(e) => {
                  setContestReason(e.target.value);
                  if (submitError) setSubmitError(null);
                }}
                placeholder="Ex.: O gol aos 88' não foi contabilizado no relato inicial."
                className="h-9 border-tertiary/45 bg-background text-xs"
              />
            </div>
          )}

          <div className="space-y-1.5">
            <Label
              htmlFor="match-report-note"
              className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground"
            >
              Observações da Partida (Opcional)
            </Label>
            <Input
              id="match-report-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ex.: Conexão estável no PES6J, partida encerrada sem incidentes."
              className="h-9 border-border/80 bg-background text-xs"
            />
          </div>

          {actor.role !== "member" && mode === "report" && (
            <label className="flex cursor-pointer items-center gap-2 pt-1 text-xs text-foreground">
              <Checkbox
                checked={homologateDirectly}
                onCheckedChange={(checked) =>
                  setHomologateDirectly(Boolean(checked))
                }
              />
              <span className="font-heading text-[11px] font-bold uppercase tracking-wider text-primary">
                Homologar diretamente pela administração (pular fila de
                aprovação)
              </span>
            </label>
          )}
        </div>

        {/* Validação em tempo real (alerta assertivo apenas após tentativa de envio) */}
        {(validationIssues.length > 0 || submitError) && (
          <div
            role={submitError || hasAttemptedSubmit ? "alert" : undefined}
            className={cn(
              "space-y-1 rounded-xl border px-3.5 py-2.5 text-xs",
              submitError || hasAttemptedSubmit
                ? "border-tertiary/45 bg-tertiary/10 text-tertiary"
                : "border-quaternary/40 bg-quaternary/8 text-quaternary",
            )}
          >
            {submitError && <p className="font-semibold">{submitError}</p>}
            {validationIssues.map((issue) => (
              <p key={issue.code} className="flex items-start gap-1.5">
                <AlertTriangle
                  className="mt-0.5 size-3.5 shrink-0"
                  aria-hidden="true"
                />
                <span>{issue.message}</span>
              </p>
            ))}
          </div>
        )}
      </div>

      <DialogFooter className="gap-2 border-t border-border/75 pt-4">
        <Button
          type="button"
          variant="outline"
          onClick={onClose}
          className="cursor-pointer border-border/80 bg-card font-heading text-xs font-bold uppercase tracking-wider"
        >
          Cancelar
        </Button>
        <Button
          type="button"
          onClick={handleConfirmSubmit}
          disabled={validationIssues.length > 0}
          className={cn(
            "cursor-pointer font-heading text-xs font-black uppercase tracking-widest",
            mode === "contest"
              ? "bg-tertiary text-tertiary-foreground hover:bg-tertiary/90"
              : "bg-primary text-primary-foreground hover:bg-primary/90",
          )}
        >
          {mode === "contest"
            ? "Abrir Conflito na Arbitragem"
            : homologateDirectly
              ? "Homologar Placar Oficial"
              : "Enviar Súmula"}
        </Button>
      </DialogFooter>
    </>
  );
}

export function MatchReportDialog({
  reportDialog,
  federationId,
  policy,
  actor,
  onClose,
  onSubmit,
}: MatchReportDialogProps) {
  return (
    <Dialog
      open={Boolean(reportDialog)}
      onOpenChange={(open) => !open && onClose()}
    >
      <DialogContent className="border-border bg-bento-card sm:max-w-2xl">
        {reportDialog && (
          <MatchReportFormBody
            key={`${reportDialog.match.id}-${reportDialog.mode}-${reportDialog.match.version}`}
            match={reportDialog.match}
            mode={reportDialog.mode}
            federationId={federationId}
            policy={policy}
            actor={actor}
            onClose={onClose}
            onSubmit={onSubmit}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
