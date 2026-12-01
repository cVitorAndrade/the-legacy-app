"use client";

import { useId, useMemo, useState } from "react";
import {
  Check,
  ChevronDown,
  Code2,
  Copy,
  Download,
  Fingerprint,
} from "lucide-react";
import { Button } from "@repo/ui/components/ui/button";
import { cn } from "@repo/ui/lib/utils";
import { SectionCard } from "../../_shared/section-card";
import type { FederationDeployManifest } from "./review-types";

interface ReviewManifestSectionProps {
  manifest: FederationDeployManifest;
  isCopied: boolean;
  onCopyJson: () => void;
  onDownloadJson: () => void;
}

export function ReviewManifestSection({
  manifest,
  isCopied,
  onCopyJson,
  onDownloadJson,
}: ReviewManifestSectionProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const previewId = useId();

  const formattedJson = useMemo(() => {
    if (!isExpanded) return "";
    return JSON.stringify(manifest, null, 2);
  }, [isExpanded, manifest]);

  return (
    <SectionCard
      id="step6-manifest"
      headingLevel="h2"
      title="Manifesto de Deploy & Auditoria"
      description="Payload versionado consolidando os 6 passos para provisionamento da federação, backup de regulamento ou auditoria técnica."
      icon={<Code2 className="size-4" />}
      accent="secondary"
      badge={
        <span className="inline-flex items-center gap-1 rounded-sm border border-secondary/35 bg-secondary/10 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-secondary">
          v{manifest.schemaVersion}
        </span>
      }
    >
      <p aria-live="polite" aria-atomic="true" className="sr-only">
        {isCopied
          ? "Manifesto JSON copiado para a área de transferência."
          : ""}
      </p>

      <div className="flex flex-col gap-3 rounded-md border border-border/60 bg-card/55 px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-sm border border-primary/30 bg-primary/10 text-primary">
            <Fingerprint className="size-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              Hash Determinístico do Manifesto
            </p>
            <p className="truncate font-mono text-xs font-bold tracking-wider text-foreground">
              {manifest.fingerprint}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onCopyJson}
            className="h-8 cursor-pointer gap-1.5 border-border/70 bg-background/70 font-heading text-[10px] font-bold uppercase tracking-widest text-foreground hover:border-secondary/50 hover:text-secondary focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bento-card"
          >
            {isCopied ? (
              <>
                <Check className="size-3.5 text-primary" aria-hidden="true" />
                <span className="text-primary">Copiado</span>
              </>
            ) : (
              <>
                <Copy className="size-3.5" aria-hidden="true" />
                <span>Copiar JSON</span>
              </>
            )}
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onDownloadJson}
            className="h-8 cursor-pointer gap-1.5 border-border/70 bg-background/70 font-heading text-[10px] font-bold uppercase tracking-widest text-foreground hover:border-primary/50 hover:text-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bento-card"
          >
            <Download className="size-3.5" aria-hidden="true" />
            <span>Baixar .json</span>
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-expanded={isExpanded}
            aria-controls={previewId}
            onClick={() => setIsExpanded((current) => !current)}
            className="h-8 cursor-pointer gap-1 px-2.5 font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span>{isExpanded ? "Ocultar" : "Inspecionar"}</span>
            <ChevronDown
              aria-hidden="true"
              className={cn(
                "size-3.5 transition-transform motion-reduce:transition-none duration-200",
                isExpanded && "rotate-180",
              )}
            />
          </Button>
        </div>
      </div>

      {isExpanded && (
        <pre
          id={previewId}
          tabIndex={0}
          role="region"
          aria-label="Visualização do manifesto JSON de deploy"
          className="max-h-72 overflow-auto rounded-md border border-border/70 bg-background/90 p-3.5 font-mono text-[11px] leading-relaxed text-foreground/90 scrollbar-thin focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {formattedJson}
        </pre>
      )}
    </SectionCard>
  );
}
