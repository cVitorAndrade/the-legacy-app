"use client";

import { cn } from "@repo/ui/lib/utils";
import React from "react";
import {
  getPlayerPositionStyle,
  getRatingTextColor,
} from "../../../../../../../lib/utils";

const Root = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn(
      "relative flex flex-col gap-2 p-4 py-3 bg-bento-card rounded-r-md border border-border",
      "border-l-2 border-l-primary",
      "group transition-all motion-reduce:transition-none duration-300 hover:bg-card",
      className,
    )}
    {...props}
  />
));
Root.displayName = "AllocatedPlayerCard.Root";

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
EditTrigger.displayName = "AllocatedPlayerCard.EditTrigger";

const Header = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn(
      "flex justify-between items-start gap-2 relative z-20 pointer-events-none",
      className,
    )}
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
    className={cn("flex flex-col gap-1 min-w-0", className)}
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
      <div className="text-[10px] uppercase tracking-widest font-bold truncate">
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
      "text-lg font-heading font-black text-foreground/90 group-hover:text-foreground transition-colors uppercase truncate",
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
          "text-2xl font-heading font-black tabular-nums shrink-0",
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
    className={cn(
      "flex justify-between items-end gap-2 mt-auto relative z-20 pointer-events-none",
      className,
    )}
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
    className={cn("flex flex-wrap items-center gap-1.5", className)}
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

interface ActionProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  className?: string;
  type?: "button" | "submit" | "reset";
}

const Action = React.forwardRef<HTMLButtonElement, ActionProps>(
  ({ className, type = "button", ...rest }, ref) => {
    return (
      <button
        type={type}
        ref={ref}
        className={cn(
          "relative z-20 pointer-events-auto p-1.5 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-md transition-all motion-reduce:transition-none duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          className,
        )}
        {...rest}
      />
    );
  },
);
Action.displayName = "AllocatedPlayerCard.Action";

export const AllocatedPlayerCard = {
  Root,
  EditTrigger,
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
