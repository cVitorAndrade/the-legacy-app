"use client";

import { cn } from "@repo/ui/lib/utils";
import React, { createContext, useContext } from "react";
import { getRating } from "../../../../../../../lib/utils";
import { Button } from "@repo/ui/components/ui/button";

type RatingStyles = {
  text: string;
  bg: string;
  glowBg: string;
  border: string;
  hoverBorder: string;
};

type RatingKey = "elite" | "great" | "good" | "common";

const ratingStylesMap: Record<RatingKey, RatingStyles> = {
  elite: {
    text: "text-rating-elite",
    bg: "bg-rating-elite",
    glowBg: "bg-rating-elite/5",
    border: "border-l-rating-elite",
    hoverBorder: "hover:border-l-rating-elite",
  },
  great: {
    text: "text-rating-great",
    bg: "bg-rating-great",
    glowBg: "bg-rating-great/5",
    border: "border-l-rating-great",
    hoverBorder: "hover:border-l-rating-great",
  },
  good: {
    text: "text-rating-good",
    bg: "bg-rating-good",
    glowBg: "bg-rating-good/5",
    border: "border-l-rating-good",
    hoverBorder: "hover:border-l-rating-good",
  },
  common: {
    text: "text-rating-common",
    bg: "bg-rating-common",
    glowBg: "bg-rating-common/5",
    border: "border-l-rating-common",
    hoverBorder: "hover:border-l-rating-common",
  },
};

const CardContext = createContext<RatingStyles | null>(null);

function useCardContext() {
  const context = useContext(CardContext);
  if (!context) {
    throw new Error(
      "Componentes filhos devem ser usados dentro de OverallDistributionRuleCard.Root",
    );
  }
  return context;
}

interface RootProps extends React.HTMLAttributes<HTMLDivElement> {
  range: { min: number; max: number };
}

const Root = React.forwardRef<HTMLDivElement, RootProps>(
  ({ className, children, range, ...props }, ref) => {
    const rating = getRating(range.min);
    const styles =
      ratingStylesMap[rating as RatingKey] || ratingStylesMap.common;

    return (
      <CardContext.Provider value={styles}>
        <div
          ref={ref}
          className={cn(
            "bg-bento-card p-4 rounded-r-md flex flex-col gap-3 border border-border border-l-4 group hover:bg-card hover:shadow-md transition-all motion-reduce:transition-none duration-300 relative overflow-hidden",
            styles.border,
            styles.hoverBorder,
            className,
          )}
          {...props}
        >
          <div
            aria-hidden="true"
            className={cn(
              "absolute top-0 right-0 w-24 h-24 rounded-full blur-2xl -mr-6 -mt-6 pointer-events-none transition-opacity motion-reduce:transition-none duration-500 group-hover:opacity-100 opacity-60",
              styles.glowBg,
            )}
          />
          {children}
        </div>
      </CardContext.Provider>
    );
  },
);
Root.displayName = "OverallDistributionRuleCard.Root";

const Header = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn(
      "flex justify-between items-start relative z-20 pointer-events-none",
      className,
    )}
    {...props}
  />
));
Header.displayName = "OverallDistributionRuleCard.Header";

const Info = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div ref={ref} className={cn("flex flex-col gap-1", className)} {...props} />
));
Info.displayName = "OverallDistributionRuleCard.Info";

const Title = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, children, ...props }, ref) => {
  const styles = useCardContext();
  return (
    <div
      ref={ref}
      className={cn("flex items-center gap-1.5", className)}
      {...props}
    >
      <span
        className={cn(
          "font-heading font-black text-xl tracking-tight uppercase tabular-nums",
          styles.text,
        )}
      >
        {children}
      </span>
    </div>
  );
});
Title.displayName = "OverallDistributionRuleCard.Title";

interface DescriptionProps extends React.HTMLAttributes<HTMLDivElement> {
  icon: React.ReactNode;
}
const Description = React.forwardRef<HTMLDivElement, DescriptionProps>(
  ({ className, children, icon, ...props }, ref) => (
    <div
      ref={ref}
      className={cn(
        "flex items-center gap-1.5 text-muted-foreground",
        className,
      )}
      {...props}
    >
      {icon}
      <span className="text-xs font-medium">{children}</span>
    </div>
  ),
);
Description.displayName = "OverallDistributionRuleCard.Description";

interface EditTriggerProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  className?: string;
  type?: "button" | "submit" | "reset";
}

const EditTrigger = React.forwardRef<HTMLButtonElement, EditTriggerProps>(
  ({ className, type = "button", ...rest }, ref) => (
    <button
      type={type}
      ref={ref}
      className={cn(
        "absolute inset-0 z-10 rounded-r-md cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
        className,
      )}
      {...rest}
    />
  ),
);
EditTrigger.displayName = "OverallDistributionRuleCard.EditTrigger";

interface ActionProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  className?: string;
  type?: "button" | "submit" | "reset";
}

const Action = React.forwardRef<HTMLButtonElement, ActionProps>(
  ({ className, type = "button", ...rest }, ref) => {
    return (
      <Button
        type={type}
        size="icon"
        variant="ghost"
        ref={ref}
        className={cn(
          "relative z-20 pointer-events-auto text-muted-foreground hover:text-destructive hover:bg-destructive/10 -mr-1.5 size-6 -mt-1.5 rounded-md transition-all motion-reduce:transition-none duration-200 cursor-pointer",
          className,
        )}
        {...rest}
      />
    );
  },
);
Action.displayName = "OverallDistributionRuleCard.Action";

const Footer = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn(
      "flex items-center justify-between mt-auto pt-2.5 border-t border-border/50 relative z-20 pointer-events-none",
      className,
    )}
    {...props}
  />
));
Footer.displayName = "OverallDistributionRuleCard.Footer";

const FooterLabel = React.forwardRef<
  HTMLSpanElement,
  React.HTMLAttributes<HTMLSpanElement>
>(({ className, ...props }, ref) => (
  <span
    ref={ref}
    className={cn(
      "text-[10px] font-mono font-bold uppercase tracking-wider text-muted-foreground tabular-nums",
      className,
    )}
    {...props}
  />
));
FooterLabel.displayName = "OverallDistributionRuleCard.FooterLabel";

interface FooterBadgeProps extends React.HTMLAttributes<HTMLDivElement> {
  icon: React.ReactNode;
  variant?: "default" | "error" | "neutral";
}
const FooterBadge = React.forwardRef<HTMLDivElement, FooterBadgeProps>(
  ({ className, children, icon, variant = "default", ...props }, ref) => {
    const styles = useCardContext();
    const isError = variant === "error";
    const isNeutral = variant === "neutral";

    return (
      <div
        ref={ref}
        className={cn(
          "flex items-center gap-1 px-2 py-0.5 rounded-sm",
          isError
            ? "bg-destructive text-background"
            : isNeutral
              ? "bg-muted text-muted-foreground border border-border"
              : cn(styles.bg, "text-background"),
          className,
        )}
        {...props}
      >
        {icon}
        <span className="text-[9px] font-black uppercase tracking-wider mt-px tabular-nums">
          {children}
        </span>
      </div>
    );
  },
);
FooterBadge.displayName = "OverallDistributionRuleCard.FooterBadge";

export const OverallDistributionRuleCard = {
  Root,
  EditTrigger,
  Header,
  Info,
  Title,
  Description,
  Action,
  Footer,
  FooterLabel,
  FooterBadge,
};
