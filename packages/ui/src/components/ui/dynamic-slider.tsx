"use client";

import { Slider as SliderPrimitive } from "radix-ui";
import * as React from "react";

import { cn } from "@repo/ui/lib/utils";

function resolveThumbAriaLabel(
  index: number,
  totalThumbs: number,
  thumbLabels?: readonly string[],
): string {
  const customLabel = thumbLabels?.[index]?.trim();
  if (customLabel) {
    return customLabel;
  }
  if (totalThumbs === 2) {
    return index === 0 ? "Valor mínimo" : "Valor máximo";
  }
  if (totalThumbs === 1) {
    return "Valor";
  }
  return `Valor ${index + 1}`;
}

export interface SliderProps
  extends React.ComponentPropsWithoutRef<typeof SliderPrimitive.Root> {
  thumbLabels?: readonly string[];
}

const Slider = React.forwardRef<
  React.ElementRef<typeof SliderPrimitive.Root>,
  SliderProps
>(({ className, thumbLabels, ...props }, ref) => {
  const thumbs = props.value ?? props.defaultValue ?? [];
  return (
    <SliderPrimitive.Root
      className={cn(
        "relative flex w-full touch-none select-none items-center",
        className,
      )}
      ref={ref}
      {...props}
    >
      <SliderPrimitive.Track className="relative h-1.5 w-full grow overflow-hidden rounded-full bg-primary/20">
        <SliderPrimitive.Range className="absolute h-full bg-primary" />
      </SliderPrimitive.Track>
      {thumbs.map((_, index) => (
        <SliderPrimitive.Thumb
          aria-label={resolveThumbAriaLabel(index, thumbs.length, thumbLabels)}
          className="block size-4 rounded border-2 border-foreground bg-primary shadow-sm transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50"
          key={index}
        />
      ))}
    </SliderPrimitive.Root>
  );
});
Slider.displayName = SliderPrimitive.Root.displayName;

export interface DynamicSliderProps {
  value: number[];
  onValueChange: React.Dispatch<React.SetStateAction<number[]>>;
  min?: number;
  max?: number;
  step?: number;
  thumbLabels?: readonly string[];
  disabled?: boolean;
}

export function DynamicSlider({
  max = 100,
  min = 1,
  step = 1,
  value,
  onValueChange,
  thumbLabels,
  disabled,
}: DynamicSliderProps) {
  return (
    <div className="mx-auto w-full">
      <div className="flex w-full items-center justify-between gap-2">
        <span
          aria-hidden="true"
          className="font-heading text-base font-semibold tracking-wide text-muted-foreground tabular-nums"
        >
          {min}
        </span>
        <Slider
          disabled={disabled}
          max={max}
          min={min}
          onValueChange={onValueChange}
          step={step}
          thumbLabels={thumbLabels}
          value={value}
        />
        <span
          aria-hidden="true"
          className="font-heading text-base font-semibold tracking-wide text-muted-foreground tabular-nums"
        >
          {max}
        </span>
      </div>
    </div>
  );
}
