"use client";

import { useState } from "react";
import { Palette } from "lucide-react";
import { Input } from "@repo/ui/components/ui/input";
import { cn } from "@repo/ui/lib/utils";
import { COMPETITION_PRESET_COLORS } from "../types";

const FULL_HEX_PATTERN = /^#[0-9A-Fa-f]{6}$/;

interface CompetitionColorPickerProps {
  id: string;
  value: string;
  onChange: (color: string) => void;
  label?: string;
}

export function CompetitionColorPicker({
  id,
  value,
  onChange,
  label = "Cor da Competição",
}: CompetitionColorPickerProps) {
  const [showCustom, setShowCustom] = useState(false);
  const [hexDraft, setHexDraft] = useState(value);
  const [isEditingHex, setIsEditingHex] = useState(false);

  const safeColor = FULL_HEX_PATTERN.test(value) ? value : "#9cff93";

  const handleHexChange = (raw: string) => {
    const cleaned = raw.replace(/[^#0-9A-Fa-f]/g, "");
    const normalized = cleaned.startsWith("#")
      ? cleaned.slice(0, 7)
      : cleaned
        ? `#${cleaned.slice(0, 6)}`
        : "";

    setHexDraft(normalized);

    if (FULL_HEX_PATTERN.test(normalized)) {
      onChange(normalized.toLowerCase());
    }
  };

  const handleHexFocus = () => {
    setHexDraft(safeColor);
    setIsEditingHex(true);
  };

  const handleHexBlur = () => {
    setIsEditingHex(false);
    if (FULL_HEX_PATTERN.test(hexDraft)) {
      onChange(hexDraft.toLowerCase());
    } else {
      setHexDraft(safeColor);
    }
  };

  return (
    <div
      className="flex flex-col gap-3"
      role="group"
      aria-labelledby={`${id}-label`}
    >
      <span
        id={`${id}-label`}
        className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest"
      >
        {label}
      </span>

      <div className="flex flex-wrap items-center gap-2">
        {COMPETITION_PRESET_COLORS.map((preset) => {
          const isSelected =
            safeColor.toLowerCase() === preset.hex.toLowerCase();

          return (
            <button
              key={preset.hex}
              type="button"
              onClick={() => {
                onChange(preset.hex);
                setHexDraft(preset.hex);
                setShowCustom(false);
              }}
              aria-label={`Selecionar cor ${preset.name}`}
              aria-pressed={isSelected}
              title={`${preset.name} (${preset.hex})`}
              className={cn(
                "relative w-8 h-8 rounded-md border-2 transition-all duration-200 hover:scale-110 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                isSelected
                  ? "border-foreground scale-110 shadow-lg"
                  : "border-transparent hover:border-border/60",
              )}
              style={{ backgroundColor: preset.hex }}
            >
              {isSelected && (
                <span
                  aria-hidden="true"
                  className="absolute inset-0 flex items-center justify-center"
                >
                  <span className="w-2 h-2 rounded-full bg-background/85 shadow" />
                </span>
              )}
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => setShowCustom((prev) => !prev)}
          aria-label="Escolher cor personalizada"
          aria-expanded={showCustom}
          className={cn(
            "w-8 h-8 rounded-md border-2 flex items-center justify-center transition-all duration-200 hover:scale-110 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            showCustom
              ? "border-primary bg-primary/10 text-primary"
              : "border-border/50 bg-muted/20 text-muted-foreground hover:border-border",
          )}
        >
          <Palette className="w-4 h-4" aria-hidden="true" />
        </button>

        <div className="flex items-center gap-2 ml-1 border border-border/40 rounded-md px-3 py-1.5 bg-card/30">
          <div
            aria-hidden="true"
            className="w-4 h-4 rounded-sm shadow-sm ring-1 ring-border/30"
            style={{ backgroundColor: safeColor }}
          />
          <span className="font-mono text-xs font-bold text-muted-foreground uppercase">
            {safeColor}
          </span>
        </div>
      </div>

      {showCustom && (
        <div className="flex items-center gap-3 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-top-1 duration-150">
          <input
            type="color"
            value={safeColor}
            onChange={(e) => {
              onChange(e.target.value);
              setHexDraft(e.target.value);
            }}
            aria-label="Seletor visual de cor personalizada"
            className="w-10 h-10 rounded-md border border-border/50 bg-transparent cursor-pointer p-0.5 [&::-webkit-color-swatch]:rounded [&::-webkit-color-swatch-wrapper]:p-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
          <Input
            id={id}
            aria-label="Código hexadecimal da cor"
            className="bg-card font-mono text-sm w-32 uppercase"
            value={isEditingHex ? hexDraft : safeColor}
            onFocus={handleHexFocus}
            onBlur={handleHexBlur}
            onChange={(e) => handleHexChange(e.target.value)}
            placeholder="#9CFF93"
          />
          <p className="text-[11px] text-muted-foreground">
            Cor personalizada em hexadecimal
          </p>
        </div>
      )}
    </div>
  );
}
