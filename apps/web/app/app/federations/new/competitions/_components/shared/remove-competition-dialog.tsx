"use client";

import { useState } from "react";
import { AlertTriangle, Trash2 } from "lucide-react";
import { Button } from "@repo/ui/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@repo/ui/components/ui/dialog";

interface RemoveCompetitionDialogProps {
  triggerLabel: string;
  title: string;
  description: string;
  impactedItems?: readonly string[];
  onConfirm: () => void;
}

export function RemoveCompetitionDialog({
  triggerLabel,
  title,
  description,
  impactedItems = [],
  onConfirm,
}: RemoveCompetitionDialogProps) {
  const [open, setOpen] = useState(false);

  return (
    <div className="flex justify-end pt-1">
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="text-muted-foreground hover:text-destructive hover:bg-destructive/10 text-xs font-heading uppercase tracking-wider cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            {triggerLabel}
          </Button>
        </DialogTrigger>

        <DialogContent className="bg-card border-border">
          <DialogHeader>
            <DialogTitle className="font-heading uppercase tracking-wide text-foreground">
              {title}
            </DialogTitle>
            <DialogDescription className="text-muted-foreground">
              {description}
            </DialogDescription>
          </DialogHeader>

          {impactedItems.length > 0 && (
            <div
              role="alert"
              className="rounded-lg border border-quaternary/40 bg-quaternary/10 p-3 space-y-2"
            >
              <div className="flex items-center gap-2 text-xs font-heading font-bold uppercase tracking-wider text-quaternary">
                <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                Competições afetadas por esta remoção ({impactedItems.length})
              </div>
              <ul className="list-disc pl-5 space-y-1 text-xs text-muted-foreground">
                {impactedItems.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
              <p className="text-[11px] text-muted-foreground">
                As referências de classificação ou calendário afetadas serão
                limpas e precisarão ser revisadas.
              </p>
            </div>
          )}

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              className="cursor-pointer"
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={() => {
                setOpen(false);
                onConfirm();
              }}
              className="cursor-pointer"
            >
              Confirmar remoção
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
