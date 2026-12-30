"use client";

import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight, KeyRound, Ticket } from "lucide-react";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { Button } from "@repo/ui/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@repo/ui/components/ui/dialog";
import { Input } from "@repo/ui/components/ui/input";
import { Label } from "@repo/ui/components/ui/label";
import {
  MIN_INVITE_CODE_LENGTH,
  buildInviteSharePath,
  normalizeInviteCode,
} from "../_shared/federation-invites";

const joinByInviteSchema = z.object({
  inviteInput: z
    .string()
    .refine(
      (value) => normalizeInviteCode(value).length >= MIN_INVITE_CODE_LENGTH,
      {
        message:
          "Informe um código de convite válido (mín. 6 caracteres, ex.: LGCY-MLB1-G202) ou cole o link completo recebido.",
      },
    ),
});

type JoinByInviteFormValues = z.infer<typeof joinByInviteSchema>;

interface JoinByInviteDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

// Regra: A02-19, frontend-nextjs-ui §4 — formulário validado via react-hook-form + zod
export function JoinByInviteDialog({
  open,
  onOpenChange,
}: JoinByInviteDialogProps) {
  const router = useRouter();
  const {
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<JoinByInviteFormValues>({
    resolver: zodResolver(joinByInviteSchema),
    defaultValues: {
      inviteInput: "",
    },
  });

  const errorMessage = errors.inviteInput?.message ?? null;

  const onSubmit = (values: JoinByInviteFormValues) => {
    const normalized = normalizeInviteCode(values.inviteInput);
    onOpenChange(false);
    reset({ inviteInput: "" });
    router.push(buildInviteSharePath(normalized));
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          reset({ inviteInput: "" });
        }
        onOpenChange(nextOpen);
      }}
    >
      <DialogContent className="flex max-h-[90vh] w-[calc(100vw-2rem)] max-w-lg flex-col gap-0 overflow-hidden border border-border bg-bento-card p-0 shadow-2xl motion-reduce:data-[state=open]:animate-none motion-reduce:data-[state=closed]:animate-none sm:rounded-lg">
        <div
          aria-hidden="true"
          className="h-1 w-full shrink-0 bg-linear-to-r from-secondary via-primary to-transparent"
        />

        <form
          onSubmit={handleSubmit(onSubmit)}
          className="flex-1 space-y-5 overflow-y-auto p-6"
          noValidate
        >
          <DialogHeader className="space-y-2 text-left">
            <div className="flex w-fit items-center gap-1.5 rounded-sm border border-secondary/40 bg-secondary/10 px-2 py-0.5">
              <Ticket className="size-3.5 text-secondary" aria-hidden="true" />
              <span className="font-heading text-[10px] font-bold uppercase tracking-widest text-secondary">
                Acesso Direto por Convite
              </span>
            </div>
            <DialogTitle className="font-heading text-2xl font-black uppercase tracking-tight text-foreground">
              Entrar com Convite
            </DialogTitle>
            <DialogDescription className="font-sans text-xs leading-relaxed text-muted-foreground">
              Cole o código ou o link enviado pelo organizador para validar sua
              vaga, assumir um clube reservado ou ingressar como staff.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-1.5">
            <Label
              htmlFor="join-invite-code-input"
              className="font-heading text-[11px] font-bold uppercase tracking-widest text-muted-foreground"
            >
              Código ou Link de Convite
            </Label>
            <Controller
              name="inviteInput"
              control={control}
              render={({ field }) => (
                <Input
                  {...field}
                  id="join-invite-code-input"
                  type="text"
                  placeholder="Ex.: LGCY-MLB1-G202 ou https://.../join/LGCY-MLB1-CVAG"
                  autoComplete="off"
                  spellCheck={false}
                  aria-required="true"
                  aria-invalid={Boolean(errorMessage)}
                  aria-describedby={
                    errorMessage
                      ? "join-invite-code-error"
                      : "join-invite-hint"
                  }
                  className="h-11 border-border/80 bg-background/80 font-mono text-base text-foreground placeholder:font-sans placeholder:text-muted-foreground/70 md:text-sm"
                />
              )}
            />
            {errorMessage ? (
              <p
                id="join-invite-code-error"
                role="alert"
                className="font-sans text-xs text-tertiary"
              >
                {errorMessage}
              </p>
            ) : (
              <p
                id="join-invite-hint"
                className="font-sans text-[11px] text-muted-foreground"
              >
                Aceita códigos curtos ou links completos da plataforma.
              </p>
            )}
          </div>

          <DialogFooter className="flex-col-reverse gap-2 sm:flex-row sm:justify-end sm:space-x-0">
            <DialogClose asChild>
              <Button
                type="button"
                variant="outline"
                className="h-10 cursor-pointer border-border/80 bg-background/70 font-heading text-xs font-bold uppercase tracking-widest text-foreground hover:bg-card hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bento-card"
              >
                Cancelar
              </Button>
            </DialogClose>

            <Button
              type="submit"
              variant="default"
              disabled={isSubmitting}
              className="h-10 cursor-pointer gap-2 bg-secondary px-5 font-heading text-xs font-bold uppercase tracking-widest text-secondary-foreground shadow-[0_0_16px_color-mix(in_srgb,var(--secondary)_30%,transparent)] hover:bg-secondary/90 hover:text-secondary-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bento-card"
            >
              <KeyRound className="size-4" aria-hidden="true" />
              <span>{isSubmitting ? "Validando..." : "Validar Convite"}</span>
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
