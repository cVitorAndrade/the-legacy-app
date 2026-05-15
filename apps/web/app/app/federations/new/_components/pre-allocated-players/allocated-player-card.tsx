import { cn } from "@repo/ui/lib/utils";
import React from "react";
import {
  getPlayerPositionStyle,
  getRatingTextColor,
} from "../../../../../../lib/utils";

const Root = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn(
      "flex flex-col gap-1 p-4 py-3 bg-[#212228]",
      "border-l-2 border-l-primary",
      "cursor-pointer group transition-all duration-300 hover:bg-[#161a1c]",
      className,
    )}
    {...props}
  />
));
Root.displayName = "AllocatedPlayerCard.Root";

const Header = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn("flex justify-between items-start", className)}
    {...props}
  />
));
Header.displayName = "AllocatedPlayerCard.Header";

const Info = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn("flex flex-col gap-1.5", className)}
    {...props}
  />
));
Info.displayName = "AllocatedPlayerCard.Info";

interface StatusProps extends React.HTMLAttributes<HTMLDivElement> {
  icon?: React.ReactNode;
  targetName?: string;
}
const Status = React.forwardRef<HTMLDivElement, StatusProps>(
  ({ className, children, icon, targetName, ...props }, ref) => (
    <div
      ref={ref}
      className={cn("flex items-center gap-1.5 text-primary", className)}
      {...props}
    >
      {icon}
      <div className="text-[10px] uppercase tracking-widest font-bold">
        {children}{" "}
        {targetName && (
          <strong className="text-foreground underline">{targetName}</strong>
        )}
      </div>
    </div>
  ),
);
Status.displayName = "AllocatedPlayerCard.Status";

const Name = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn(
      "text-lg font-heading font-black text-foreground/90 group-hover:text-foreground transition-colors uppercase",
      className,
    )}
    {...props}
  />
));
Name.displayName = "AllocatedPlayerCard.Name";

interface OverallProps extends React.HTMLAttributes<HTMLDivElement> {
  value: number;
}
const Overall = React.forwardRef<HTMLDivElement, OverallProps>(
  ({ className, value, ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={cn(
          "text-2xl font-heading font-black",
          getRatingTextColor(value),
          className,
        )}
        {...props}
      >
        {value}
      </div>
    );
  },
);
Overall.displayName = "AllocatedPlayerCard.Overall";

const Footer = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn("flex justify-between items-end", className)}
    {...props}
  />
));
Footer.displayName = "AllocatedPlayerCard.Footer";

const Positions = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn("flex items-center gap-2", className)}
    {...props}
  />
));
Positions.displayName = "AllocatedPlayerCard.Positions";

interface PositionBadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  position: string;
}
const PositionBadge = React.forwardRef<HTMLSpanElement, PositionBadgeProps>(
  ({ className, position, ...props }, ref) => {
    const { bg, border, text } = getPlayerPositionStyle(position);
    return (
      <span
        ref={ref}
        className={cn(
          "text-xs font-bold uppercase tracking-wider px-1.5 py-0.5 border rounded-sm font-heading",
          bg,
          border,
          text,
          className,
        )}
        {...props}
      >
        {position}
      </span>
    );
  },
);
PositionBadge.displayName = "AllocatedPlayerCard.PositionBadge";

const Action = React.forwardRef<
  HTMLButtonElement,
  React.ButtonHTMLAttributes<HTMLButtonElement>
>(({ className, ...props }, ref) => (
  <button
    ref={ref}
    className={cn(
      "p-1.5 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-md transition-all duration-200",
      className,
    )}
    {...props}
  />
));
Action.displayName = "AllocatedPlayerCard.Action";

export const AllocatedPlayerCard = {
  Root,
  Header,
  Info,
  Status,
  Name,
  Overall,
  Footer,
  Positions,
  PositionBadge,
  Action,
};
