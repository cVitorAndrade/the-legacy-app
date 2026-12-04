"use client";

import { useState } from "react";
import { CalendarClock, Check, Server } from "lucide-react";
import { Button } from "@repo/ui/components/ui/button";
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
import type {
  MatchActionActor,
  MatchActionResult,
  MatchFixture,
} from "./matches-engine";

interface MatchScheduleDialogProps {
  match: MatchFixture | null;
  actor: MatchActionActor;
  onClose: () => void;
  onSaveSchedule: (params: {
    matchId: string;
    dateLabel: string;
    timeLabel: string;
    serverRoom: string;
    note: string;
    confirmDirectly?: boolean;
  }) => MatchActionResult;
}

const QUICK_SLOTS = [
  { date: "Hoje", time: "21:00" },
  { date: "Hoje", time: "22:00" },
  { date: "Amanhã", time: "20:30" },
  { date: "Sábado", time: "19:00" },
] as const;

function MatchScheduleFormBody({
  match,
  actor,
  onClose,
  onSaveSchedule,
}: {
  match: MatchFixture;
  actor: MatchActionActor;
  onClose: () => void;
  onSaveSchedule: MatchScheduleDialogProps["onSaveSchedule"];
}) {
  const [dateLabel, setDateLabel] = useState(
    match.schedule.dateLabel || "Hoje",
  );
  const [timeLabel, setTimeLabel] = useState(
    match.schedule.timeLabel || "21:00",
  );
  const [serverRoom, setServerRoom] = useState(
    match.schedule.serverRoom || "PES6J Brasil • Sala Legacy #04",
  );
  const [note, setNote] = useState(match.schedule.note || "");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const canConfirmOpponentProposal =
    match.schedule.status === "proposed" &&
    match.schedule.proposedByClubId !== actor.clubId;

  const handleSubmit = (confirmDirectly = false) => {
    const res = onSaveSchedule({
      matchId: match.id,
      dateLabel,
      timeLabel,
      serverRoom,
      note,
      confirmDirectly,
    });
    if (!res.ok) {
      setErrorMessage(res.message);
    }
  };

  return (
    <>
      <DialogHeader>
        <div className="flex items-center gap-2">
          <CalendarClock
            className="size-4 text-secondary"
            aria-hidden="true"
          />
          <span className="font-heading text-[10px] font-black uppercase tracking-widest text-secondary">
            Combinar Horário &amp; Sala PES 6
          </span>
        </div>
        <DialogTitle className="font-heading text-xl font-black uppercase tracking-tight text-foreground">
          {match.homeClub.name} vs {match.awayClub.name}
        </DialogTitle>
        <DialogDescription className="font-sans text-xs text-muted-foreground">
          Defina o melhor horário e a sala no servidor PES 6 para jogar dentro
          do prazo ({match.deadlineLabel}).
        </DialogDescription>
      </DialogHeader>

      <div className="space-y-4">
        <div className="space-y-1.5">
          <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
            Atalhos de Horário
          </span>
          <div className="flex flex-wrap gap-1.5 tabular-nums">
            {QUICK_SLOTS.map((slot) => (
              <button
                key={`${slot.date}-${slot.time}`}
                type="button"
                onClick={() => {
                  setDateLabel(slot.date);
                  setTimeLabel(slot.time);
                }}
                className="cursor-pointer rounded-md border border-border/80 bg-card px-2.5 py-1 font-mono text-[10px] font-bold text-foreground transition-colors hover:border-secondary/55 hover:text-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {slot.date} • {slot.time}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label
              htmlFor="schedule-date"
              className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground"
            >
              Dia
            </Label>
            <Input
              id="schedule-date"
              value={dateLabel}
              onChange={(e) => {
                setDateLabel(e.target.value);
                if (errorMessage) setErrorMessage(null);
              }}
              placeholder="Ex.: Hoje, Amanhã, 06/12"
              className="h-9 border-border/80 bg-background text-xs"
            />
          </div>

          <div className="space-y-1.5">
            <Label
              htmlFor="schedule-time"
              className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground"
            >
              Horário (BRT)
            </Label>
            <Input
              id="schedule-time"
              value={timeLabel}
              onChange={(e) => {
                setTimeLabel(e.target.value);
                if (errorMessage) setErrorMessage(null);
              }}
              placeholder="Ex.: 21:00"
              className="h-9 border-border/80 bg-background font-mono text-xs tabular-nums"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label
            htmlFor="schedule-room"
            className="flex items-center gap-1.5 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground"
          >
            <Server className="size-3 text-secondary" aria-hidden="true" />
            <span>Servidor / Sala PES 6</span>
          </Label>
          <Input
            id="schedule-room"
            value={serverRoom}
            onChange={(e) => setServerRoom(e.target.value)}
            placeholder="Ex.: PES6J Brasil • Sala Legacy #04 (senha: pes6)"
            className="h-9 border-border/80 bg-background text-xs"
          />
        </div>

        <div className="space-y-1.5">
          <Label
            htmlFor="schedule-note"
            className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground"
          >
            Observação p/ Adversário (Opcional)
          </Label>
          <Input
            id="schedule-note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Ex.: Posso aguardar até 15 min de tolerância."
            className="h-9 border-border/80 bg-background text-xs"
          />
        </div>

        {errorMessage && (
          <p role="alert" className="font-sans text-xs text-tertiary">
            {errorMessage}
          </p>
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

        {canConfirmOpponentProposal && (
          <Button
            type="button"
            onClick={() => handleSubmit(true)}
            className="cursor-pointer gap-1.5 bg-primary font-heading text-xs font-black uppercase tracking-widest text-primary-foreground hover:bg-primary/90"
          >
            <Check className="size-3.5" aria-hidden="true" />
            <span>Confirmar Proposta</span>
          </Button>
        )}

        <Button
          type="button"
          onClick={() => handleSubmit(false)}
          className="cursor-pointer bg-secondary font-heading text-xs font-black uppercase tracking-widest text-secondary-foreground hover:bg-secondary/90"
        >
          {actor.role !== "member"
            ? "Definir Horário Oficial"
            : "Enviar Horário"}
        </Button>
      </DialogFooter>
    </>
  );
}

export function MatchScheduleDialog({
  match,
  actor,
  onClose,
  onSaveSchedule,
}: MatchScheduleDialogProps) {
  return (
    <Dialog open={Boolean(match)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="border-border bg-bento-card sm:max-w-md">
        {match && (
          <MatchScheduleFormBody
            key={`${match.id}-${match.version}`}
            match={match}
            actor={actor}
            onClose={onClose}
            onSaveSchedule={onSaveSchedule}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
