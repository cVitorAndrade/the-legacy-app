import type { ReactNode } from "react";
import { cn } from "@repo/ui/lib/utils";

interface SectionCardProps {
  id?: string;
  title: string;
  description?: string;
  icon: ReactNode;
  badge?: ReactNode;
  accent?: "primary" | "secondary";
  headingLevel?: "h2" | "h3" | "h4";
  children: ReactNode;
  className?: string;
}

export function SectionCard({
  id,
  title,
  description,
  icon,
  badge,
  accent = "primary",
  headingLevel = "h4",
  children,
  className,
}: SectionCardProps) {
  const Heading = headingLevel;

  return (
    <section
      id={id}
      className={cn(
        "bg-muted/10 border border-border/50 rounded-lg p-4 md:p-5 space-y-5 scroll-mt-4",
        className,
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border/40 pb-3">
        <div className="space-y-1">
          <Heading className="font-bold tracking-wide text-sm flex items-center gap-2 text-muted-foreground font-heading uppercase">
            <span
              className={cn(
                "shrink-0",
                accent === "secondary" ? "text-secondary" : "text-primary",
              )}
              aria-hidden="true"
            >
              {icon}
            </span>
            {title}
          </Heading>
          {description && (
            <p className="text-xs font-sans text-muted-foreground/85">
              {description}
            </p>
          )}
        </div>
        {badge && <div className="shrink-0">{badge}</div>}
      </div>

      {children}
    </section>
  );
}
