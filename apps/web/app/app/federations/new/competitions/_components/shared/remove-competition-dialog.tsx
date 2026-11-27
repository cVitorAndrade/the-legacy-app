"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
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
  onConfirm: () => void;
}

export function RemoveCompetitionDialog({
  triggerLabel,
  title,
  description,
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
