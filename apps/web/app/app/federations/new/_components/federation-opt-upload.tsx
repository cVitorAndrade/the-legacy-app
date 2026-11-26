"use client";

import { useCallback, useEffect, useRef } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  FileBox,
  History,
  Loader2,
  RefreshCw,
  UploadCloud,
  X,
} from "lucide-react";
import { cn } from "@repo/ui/lib/utils";
import { useUploader } from "../../../../../hooks/use-uploader";
import type { OptFileStatus } from "./draft-setup-types";

interface FederationOptUploadProps {
  persistedStatus?: OptFileStatus;
  persistedFileName?: string | null;
  onStatusChange?: (status: OptFileStatus, fileName: string | null) => void;
}

export function FederationOptUpload({
  persistedStatus = "idle",
  persistedFileName = null,
  onStatusChange,
}: FederationOptUploadProps) {
  const hasInteractedRef = useRef(false);

  const validateOptFile = useCallback((file: File) => {
    const isCorrectName = file.name
      .toUpperCase()
      .includes("KONAMI-WIN32PES6OPT");
    return {
      isValid: isCorrectName,
      errorMessage: isCorrectName
        ? undefined
        : "Nome de arquivo inválido. Selecione o Option File correto (KONAMI-WIN32PES6OPT).",
    };
  }, []);

  const {
    files,
    isDragging,
    fileInputRef,
    onDragOver,
    onDragLeave,
    onDrop,
    onFileInputChange,
    removeFile,
    startUpload,
    openPicker,
  } = useUploader({ validator: validateOptFile });

  const activeFile = files[files.length - 1];
  const hasLocalFile = Boolean(activeFile);
  const isRestoredCompleted =
    !hasLocalFile && persistedStatus === "completed";

  const isUploading = activeFile?.status === "uploading";
  const isAllCompleted =
    activeFile?.status === "completed" || isRestoredCompleted;
  const hasError = activeFile?.status === "error";

  let computedStatus: OptFileStatus = "idle";
  let badgeStatus = "Aguardando";
  let badgePulse = true;
  if (hasError) {
    computedStatus = "error";
    badgeStatus = "Erro";
    badgePulse = false;
  } else if (isAllCompleted) {
    computedStatus = "completed";
    badgeStatus = "Ativo";
    badgePulse = false;
  } else if (isUploading) {
    computedStatus = "uploading";
    badgeStatus = "Processando";
    badgePulse = true;
  } else if (hasLocalFile) {
    computedStatus = "ready";
    badgeStatus = "Pronto";
    badgePulse = false;
  }

  const displayFileName =
    activeFile?.name ??
    (isRestoredCompleted
      ? (persistedFileName ?? "KONAMI-WIN32PES6OPT")
      : null);

  useEffect(() => {
    if (hasLocalFile) {
      hasInteractedRef.current = true;
    }
    if (!hasInteractedRef.current) return;
    onStatusChange?.(computedStatus, displayFileName);
  }, [hasLocalFile, computedStatus, displayFileName, onStatusChange]);

  const handleRemoveFile = () => {
    hasInteractedRef.current = true;
    removeFile();
    onStatusChange?.("idle", null);
  };

  return (
    <div className="w-full bg-bento-card rounded-xl border border-primary/20 p-5 shadow-md relative overflow-hidden group flex flex-col gap-4">
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-linear-to-br from-primary/5 to-transparent pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity motion-reduce:transition-none duration-500"
      />

      <div className="flex items-start justify-between gap-3 relative z-10">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-md bg-muted flex items-center justify-center border border-border shadow-sm shrink-0">
            <UploadCloud className="w-5 h-5 text-primary" aria-hidden="true" />
          </div>
          <div>
            <h2 className="font-heading text-sm font-bold text-foreground tracking-wide uppercase">
              Option File Central
            </h2>
            <p className="text-xs font-semibold text-muted-foreground mt-0.5">
              Arquivo:{" "}
              <span className="font-mono font-semibold tracking-wide text-primary">
                KONAMI-WIN32PES6OPT
              </span>
            </p>
          </div>
        </div>

        <div
          aria-live="polite"
          className="flex items-center gap-1.5 bg-muted px-2 py-1 rounded-md border border-border shrink-0"
        >
          <span
            aria-hidden="true"
            className={cn(
              "w-1.5 h-1.5 rounded-full",
              hasError
                ? "bg-destructive"
                : isAllCompleted
                  ? "bg-primary"
                  : "bg-muted-foreground",
              badgePulse && "motion-safe:animate-pulse",
            )}
          />
          <span className="text-[10px] text-muted-foreground uppercase tracking-wider font-bold">
            {badgeStatus}
          </span>
        </div>
      </div>

      <input
        type="file"
        ref={fileInputRef}
        onChange={onFileInputChange}
        aria-label="Selecionar Option File KONAMI-WIN32PES6OPT"
        className="hidden"
      />

      {!hasLocalFile && !isRestoredCompleted && (
        <button
          type="button"
          onClick={openPicker}
          onDragOver={onDragOver}
          onDragLeave={onDragLeave}
          onDrop={onDrop}
          className={cn(
            "w-full bg-muted/30 rounded-lg border-2 border-dashed p-6 flex flex-col items-center justify-center cursor-pointer transition-all motion-reduce:transition-none motion-reduce:transform-none duration-300 relative z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            isDragging
              ? "border-primary bg-primary/5 scale-[1.01]"
              : "border-border hover:border-primary/40 hover:bg-muted/70",
          )}
        >
          <FileBox
            aria-hidden="true"
            className={cn(
              "w-8 h-8 mb-3 transition-all motion-reduce:transition-none motion-reduce:transform-none duration-300",
              isDragging
                ? "text-primary -translate-y-1"
                : "text-muted-foreground",
            )}
          />
          <span className="text-xs text-foreground font-bold uppercase tracking-wide">
            Selecionar Arquivo
          </span>
          <span className="text-[11px] text-muted-foreground mt-1 text-center font-medium">
            Arraste e solte o Option File aqui ou clique para buscar no computador
          </span>
        </button>
      )}

      {(activeFile || isRestoredCompleted) && (
        <div className="flex flex-col gap-2 relative z-10">
          <div
            className={cn(
              "group flex items-center p-3 rounded-lg border",
              hasError
                ? "border-destructive/30 bg-destructive/5"
                : isAllCompleted
                  ? "border-primary/30 bg-primary/5"
                  : "border-border bg-muted/20",
            )}
          >
            <div
              className={cn(
                "mr-3 grid size-8 shrink-0 place-content-center rounded-md border border-border bg-muted",
                hasError ? "text-destructive" : "text-primary",
              )}
            >
              {isUploading ? (
                <Loader2
                  className="size-4 motion-safe:animate-spin"
                  aria-hidden="true"
                />
              ) : isAllCompleted ? (
                <CheckCircle2 className="size-4" aria-hidden="true" />
              ) : hasError ? (
                <AlertTriangle className="size-4" aria-hidden="true" />
              ) : (
                <FileBox
                  className="size-4 text-muted-foreground"
                  aria-hidden="true"
                />
              )}
            </div>

            <div className="flex flex-col w-full min-w-0">
              <div className="flex justify-between gap-2 items-center mb-1.5">
                <span
                  className={cn(
                    "text-xs font-semibold truncate",
                    hasError ? "text-destructive" : "text-foreground",
                  )}
                >
                  {displayFileName}
                </span>
                {!hasError && !isAllCompleted && activeFile && (
                  <span className="text-[10px] font-mono text-muted-foreground tabular-nums shrink-0">
                    {Math.round(activeFile.progress)}%
                  </span>
                )}
                {isAllCompleted && (
                  <span className="text-[10px] font-bold text-primary uppercase tracking-widest shrink-0">
                    Em Uso
                  </span>
                )}
              </div>

              {hasError && activeFile ? (
                <span
                  role="alert"
                  className="text-xs text-destructive font-medium leading-tight"
                >
                  {activeFile.errorMessage}
                </span>
              ) : (
                <div
                  role="progressbar"
                  aria-label="Progresso da importação do Option File"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={
                    isRestoredCompleted
                      ? 100
                      : Math.round(activeFile?.progress ?? 0)
                  }
                  className={cn(
                    "h-1.5 w-full overflow-hidden rounded-full",
                    isAllCompleted ? "bg-primary/20" : "bg-muted",
                  )}
                >
                  <div
                    className="h-full bg-primary transition-all motion-reduce:transition-none duration-300 ease-out"
                    style={{
                      width: `${isRestoredCompleted ? 100 : (activeFile?.progress ?? 0)}%`,
                    }}
                  />
                </div>
              )}
            </div>

            {(hasError || activeFile?.status === "idle") && (
              <button
                type="button"
                onClick={handleRemoveFile}
                title="Remover arquivo selecionado"
                aria-label="Remover arquivo selecionado"
                className="ml-3 p-1.5 rounded-md text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 mt-1 pt-4 border-t border-border relative z-10">
        <div className="flex items-center gap-1.5 text-muted-foreground">
          <History className="w-3.5 h-3.5" aria-hidden="true" />
          <span className="text-[10px] font-bold uppercase tracking-wider">
            {isAllCompleted
              ? "Sincronizado"
              : "Usando catálogo padrão até importação"}
          </span>
        </div>

        {!isAllCompleted ? (
          <button
            type="button"
            onClick={startUpload}
            disabled={!hasLocalFile || isUploading || hasError}
            className="bg-primary text-primary-foreground disabled:opacity-50 disabled:cursor-not-allowed font-heading text-xs font-bold px-5 py-2 rounded-md hover:brightness-110 active:scale-95 motion-reduce:transform-none transition-all motion-reduce:transition-none shadow-sm uppercase tracking-wider flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <UploadCloud
              className="w-3.5 h-3.5 stroke-[2.5]"
              aria-hidden="true"
            />
            {isUploading ? "Processando..." : "Importar Dados"}
          </button>
        ) : (
          <button
            type="button"
            onClick={openPicker}
            className="bg-muted text-foreground border border-border hover:bg-muted/80 font-heading text-xs font-bold px-5 py-2 rounded-md active:scale-95 motion-reduce:transform-none transition-all motion-reduce:transition-none shadow-sm uppercase tracking-wider flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            Trocar Arquivo
          </button>
        )}
      </div>
    </div>
  );
}
