"use client";
import { cn } from "@repo/ui/lib/utils";
import React, { createContext, useContext } from "react";
import { getRating } from "../../../../../../lib/utils";
import { Button } from "@repo/ui/components/ui/button";

type RatingStyles = {
  text: string;
  bg: string;
  border: string;
  hoverBorder: string;
};

type RatingKey = "elite" | "great" | "good" | "common";

const ratingStylesMap: Record<RatingKey, RatingStyles> = {
  elite: {
    text: "text-rating-elite",
    bg: "bg-rating-elite",
    border: "border-l-rating-elite",
    hoverBorder: "hover:border-l-rating-elite",
  },
  great: {
    text: "text-rating-great",
    bg: "bg-rating-great",
    border: "border-l-rating-great",
    hoverBorder: "hover:border-l-rating-great",
  },
  good: {
    text: "text-rating-good",
    bg: "bg-rating-good",
    border: "border-l-rating-good",
    hoverBorder: "hover:border-l-rating-good",
  },
  common: {
    text: "text-rating-common",
    bg: "bg-rating-common",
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
            "bg-[#212228] p-4 rounded-r-md flex flex-col gap-3 border border-border border-l-4 group hover:bg-[#161a1c] cursor-pointer hover:border-border/10 hover:shadow-[0_4px_15px_rgba(0,0,0,0.2)] transition-all duration-300 relative overflow-hidden",
            styles.border,
            styles.hoverBorder,
            className,
          )}
          {...props}
        >
          <div className="absolute top-0 right-0 w-24 h-24 bg-[#ffe792]/5 rounded-full blur-2xl -mr-6 -mt-6 pointer-events-none transition-opacity duration-500 group-hover:opacity-100 opacity-60" />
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
    className={cn("flex justify-between items-start relative z-10", className)}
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

const Action = React.forwardRef<
  HTMLButtonElement,
  React.ButtonHTMLAttributes<HTMLButtonElement>
>(({ className, ...props }, ref) => (
  <Button
    size={"icon"}
    variant={"ghost"}
    ref={ref}
    className={cn(
      "text-muted-foreground hover:text-destructive hover:bg-destructive/10 -mr-1.5 size-6 -mt-1.5 rounded-md transition-all duration-200",
      className,
    )}
    {...props}
  />
));
Action.displayName = "OverallDistributionRuleCard.Action";

const Footer = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn(
      "flex items-center justify-between mt-auto pt-2.5 border-t border-white/5 relative z-10",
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
      "text-[9px] font-bold uppercase tracking-widest text-muted-foreground",
      className,
    )}
    {...props}
  />
));
FooterLabel.displayName = "OverallDistributionRuleCard.FooterLabel";

interface FooterBadgeProps extends React.HTMLAttributes<HTMLDivElement> {
  icon: React.ReactNode;
}
const FooterBadge = React.forwardRef<HTMLDivElement, FooterBadgeProps>(
  ({ className, children, icon, ...props }, ref) => {
    const styles = useCardContext();
    return (
      <div
        ref={ref}
        className={cn(
          "flex items-center gap-1 px-2 py-0.5 rounded-sm shadow-[0_0_10px_rgba(255,231,146,0.15)]",
          styles.bg,
          className,
        )}
        {...props}
      >
        {icon}
        <span className="text-[#111415] text-[9px] font-black uppercase tracking-wider mt-px">
          {children}
        </span>
      </div>
    );
  },
);
FooterBadge.displayName = "OverallDistributionRuleCard.FooterBadge";

export const OverallDistributionRuleCard = {
  Root,
  Header,
  Info,
  Title,
  Description,
  Action,
  Footer,
  FooterLabel,
  FooterBadge,
};
