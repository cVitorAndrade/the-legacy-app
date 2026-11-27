"use client";

import type { ReactNode } from "react";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
  FieldTitle,
} from "@repo/ui/components/ui/field";
import { Switch } from "@repo/ui/components/ui/switch";
import { cn } from "@repo/ui/lib/utils";

interface ToggleSettingRowProps {
  id: string;
  title: string;
  description: string;
  icon: ReactNode;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  badge?: ReactNode;
  disabled?: boolean;
  accent?: "primary" | "secondary";
}

export function ToggleSettingRow({
  id,
  title,
  description,
  icon,
  checked,
  onCheckedChange,
  badge,
  disabled = false,
  accent = "primary",
}: ToggleSettingRowProps) {
  const isSecondary = accent === "secondary";

  return (
    <FieldLabel
      htmlFor={id}
      className={cn(
        "group relative block w-full rounded-xl bg-card border border-border/50 transition-all motion-reduce:transition-none duration-300 has-[>[data-slot=field]]:border-border/50 overflow-hidden",
        disabled
          ? "opacity-65 cursor-not-allowed"
          : cn(
              "cursor-pointer hover:bg-accent/30",
              isSecondary
                ? "hover:border-secondary/30 has-data-[state=checked]:border-secondary/50 has-data-[state=checked]:bg-secondary/5 dark:has-data-[state=checked]:bg-secondary/5 has-data-[state=checked]:has-[>[data-slot=field]]:border-secondary/50"
                : "hover:border-primary/30 has-data-[state=checked]:border-primary/50 has-data-[state=checked]:bg-primary/5 dark:has-data-[state=checked]:bg-primary/5 has-data-[state=checked]:has-[>[data-slot=field]]:border-primary/50",
            ),
      )}
    >
      <div
        className={cn(
          "absolute top-0 left-0 w-0.5 h-full z-10 transition-all motion-reduce:transition-none duration-300 bg-muted-foreground/50",
          !disabled &&
            (isSecondary
              ? "group-has-data-[state=checked]:bg-secondary group-has-data-[state=checked]:shadow-[0_0_12px_var(--secondary)]"
              : "group-has-data-[state=checked]:bg-primary group-has-data-[state=checked]:shadow-[0_0_12px_var(--primary)]"),
        )}
      />

      <Field
        orientation="horizontal"
        className="flex w-full items-center has-[>[data-slot=field-content]]:items-center gap-4 border-none"
      >
        <div
          aria-hidden="true"
          className={cn(
            "flex size-10 shrink-0 items-center justify-center rounded-lg border border-border bg-background transition-colors duration-300",
            !disabled &&
              (isSecondary
                ? "group-has-data-[state=checked]:border-secondary/30 group-has-data-[state=checked]:bg-secondary/10"
                : "group-has-data-[state=checked]:border-primary/30 group-has-data-[state=checked]:bg-primary/10"),
          )}
        >
          <span
            className={cn(
              "text-muted-foreground transition-colors duration-300",
              !disabled &&
                (isSecondary
                  ? "group-has-data-[state=checked]:text-secondary"
                  : "group-has-data-[state=checked]:text-primary"),
            )}
          >
            {icon}
          </span>
        </div>

        <FieldContent className="grid grow gap-1">
          <FieldTitle className="flex flex-wrap items-center gap-2 text-sm font-medium tracking-wide text-foreground">
            <span>{title}</span>
            {badge}
          </FieldTitle>
          <FieldDescription className="text-xs text-muted-foreground">
            {description}
          </FieldDescription>
        </FieldContent>

        <Switch
          id={id}
          checked={disabled ? false : checked}
          disabled={disabled}
          onCheckedChange={(nextChecked) => {
            if (disabled) return;
            onCheckedChange(nextChecked);
          }}
          className={cn(
            "border border-border/80 data-[state=unchecked]:bg-muted [&>span]:data-[state=unchecked]:bg-muted-foreground",
            isSecondary
              ? "data-[state=checked]:bg-secondary data-[state=checked]:border-secondary"
              : "data-[state=checked]:border-primary",
          )}
        />
      </Field>
    </FieldLabel>
  );
}
