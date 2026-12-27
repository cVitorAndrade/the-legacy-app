"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import axios from "axios";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Database,
  FileBox,
  FolderOpen,
  HardDrive,
  HelpCircle,
  Loader2,
  RefreshCw,
  Shield,
  Trash2,
  UploadCloud,
  Users,
  X,
} from "lucide-react";
import { OPT_MAX_UPLOAD_BYTES, OPT_PAYLOAD_LENGTH } from "@repo/contracts";
import { Button } from "@repo/ui/components/ui/button";
import { cn } from "@repo/ui/lib/utils";
import {
  parseOptFileClient,
  type OptionFileCatalogResponse,
} from "../../../../../../lib/option-file.api";
import type { OptFileStatus } from "./draft-setup-types";

const PES6_OPT_STANDARD_BYTES = OPT_PAYLOAD_LENGTH;
const MAX_OPT_FILE_BYTES = OPT_MAX_UPLOAD_BYTES;
const PES6_DEFAULT_SAVE_PATH =
  "Documentos\\KONAMI\\Pro Evolution Soccer 6\\save\\folder1\\KONAMI-WIN32PES6OPT";

interface LocalOptUploadFile {
  file: File;
  name: string;
  size: number;
  progress: number;
  status: "idle" | "uploading" | "completed" | "error";
  errorSource?: "local" | "server";
  errorMessage?: string;
}

interface FederationOptUploadProps {
  persistedStatus?: OptFileStatus;
  persistedFileName?: string | null;
  catalogClubsCount?: number;
  catalogPlayersCount?: number;
  hasDefaultTemplate?: boolean;
  defaultTemplateLabel?: string | null;
  onStatusChange?: (status: OptFileStatus, fileName: string | null) => void;
  onCatalogLoaded?: (catalog: OptionFileCatalogResponse) => void;
  onResetToDefault?: () => void;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function getUploadStageLabel(progress: number): string {
  if (progress < 36) return "Enviando e validando cabeçalho do Option File...";
  if (progress < 72) return "Validando checksums e decriptando blocos PES 6...";
  return "Extraindo clubes, elencos e atributos do Option File...";
}

function extractBackendErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as
      | { message?: string | string[] }
      | undefined;
    if (typeof data?.message === "string" && data.message.trim().length > 0) {
      return data.message;
    }
    if (Array.isArray(data?.message) && data.message.length > 0) {
      return data.message.join(" ");
    }
    if (error.response?.status === 401) {
      return "Sua sessão expirou. Faça login novamente para enviar um Option File personalizado.";
    }
  }
  return "Não foi possível processar o Option File no servidor. Verifique se o arquivo é válido e tente novamente.";
}

function validateOptFile(file: File): { isValid: boolean; errorMessage?: string } {
  const trimmedName = file.name.trim();
  const upperName = trimmedName.toUpperCase();

  if (upperName.endsWith(".MAX")) {
    return {
      isValid: false,
      errorMessage:
        "O formato PS2 Action Replay MAX (.max) ainda não é suportado nesta fase. Envie KONAMI-WIN32PES6OPT (PC), .opt, .psu ou .xps.",
    };
  }

  const isSupportedFormat =
    upperName.endsWith(".OPT") ||
    upperName.endsWith(".PSU") ||
    upperName.endsWith(".XPS") ||
    /^KONAMI-WIN32PES6OPT(?:\s*\(\d+\))?$/i.test(trimmedName);

  if (!isSupportedFormat) {
    return {
      isValid: false,
      errorMessage:
        "Formato não reconhecido. Selecione KONAMI-WIN32PES6OPT (PC sem extensão), .opt, .psu ou .xps do PES 6.",
    };
  }

  if (file.size === 0) {
    return {
      isValid: false,
      errorMessage:
        "O arquivo selecionado está vazio (0 bytes). Exporte novamente o Option File do PES 6.",
    };
  }

  if (file.size > MAX_OPT_FILE_BYTES) {
    return {
      isValid: false,
      errorMessage:
        "Arquivo acima do limite suportado (5 MB). Verifique se selecionou o Option File correto e não uma pasta compactada.",
    };
  }

  return { isValid: true };
}

export function FederationOptUpload({
  persistedStatus = "idle",
  persistedFileName = null,
  catalogClubsCount = 0,
  catalogPlayersCount = 0,
  hasDefaultTemplate = false,
  defaultTemplateLabel = null,
  onStatusChange,
  onCatalogLoaded,
  onResetToDefault,
}: FederationOptUploadProps) {
  const isMountedRef = useRef(true);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pathGuideId = useId();

  const [activeFile, setActiveFile] = useState<LocalOptUploadFile | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [showPathGuide, setShowPathGuide] = useState(false);
  const [copiedPath, setCopiedPath] = useState(false);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (copyTimerRef.current !== null) {
        clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const selectFile = useCallback(
    (file: File) => {
      const validation = validateOptFile(file);
      const nextFile: LocalOptUploadFile = {
        file,
        name: file.name,
        size: file.size,
        progress: 0,
        status: validation.isValid ? "idle" : "error",
        errorSource: validation.isValid ? undefined : "local",
        errorMessage: validation.errorMessage,
      };
      setActiveFile(nextFile);
      onStatusChange?.(validation.isValid ? "ready" : "error", file.name);
    },
    [onStatusChange],
  );

  const onDragOver = useCallback((event: React.DragEvent<HTMLElement>) => {
    if (!Array.from(event.dataTransfer.types).includes("Files")) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
    setIsDragging(true);
  }, []);

  const handleContainerDragLeave = useCallback(
    (event: React.DragEvent<HTMLElement>) => {
      if (event.currentTarget.contains(event.relatedTarget as Node | null)) {
        return;
      }
      event.preventDefault();
      setIsDragging(false);
    },
    [],
  );

  const onDrop = useCallback(
    (event: React.DragEvent<HTMLElement>) => {
      event.preventDefault();
      setIsDragging(false);
      const droppedFile = event.dataTransfer.files?.[0];
      if (droppedFile) {
        selectFile(droppedFile);
      }
    },
    [selectFile],
  );

  const onFileInputChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const pickedFile = event.target.files?.[0];
      if (pickedFile) {
        selectFile(pickedFile);
      }
      event.target.value = "";
    },
    [selectFile],
  );

  const openPicker = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const handleStartUpload = useCallback(async () => {
    if (
      !activeFile ||
      (activeFile.status !== "idle" &&
        !(activeFile.status === "error" && activeFile.errorSource === "server"))
    ) {
      return;
    }

    const targetFile = activeFile.file;
    setActiveFile((prev) =>
      prev
        ? {
            ...prev,
            status: "uploading",
            progress: 12,
            errorSource: undefined,
            errorMessage: undefined,
          }
        : prev,
    );
    onStatusChange?.("uploading", targetFile.name);

    try {
      const parsedCatalog = await parseOptFileClient(targetFile, (percent) => {
        if (!isMountedRef.current) return;
        setActiveFile((prev) =>
          prev && prev.file === targetFile
            ? { ...prev, progress: Math.max(prev.progress, percent) }
            : prev,
        );
      });

      if (!isMountedRef.current) return;
      const resolvedName = parsedCatalog.snapshot?.fileName ?? targetFile.name;
      setActiveFile((prev) =>
        prev && prev.file === targetFile
          ? {
              ...prev,
              status: "completed",
              progress: 100,
              errorSource: undefined,
              errorMessage: undefined,
            }
          : prev,
      );
      onCatalogLoaded?.(parsedCatalog);
      onStatusChange?.("completed", resolvedName);
    } catch (error) {
      if (!isMountedRef.current) return;
      const message = extractBackendErrorMessage(error);
      setActiveFile((prev) =>
        prev && prev.file === targetFile
          ? {
              ...prev,
              status: "error",
              progress: 0,
              errorSource: "server",
              errorMessage: message,
            }
          : prev,
      );
      onStatusChange?.("error", targetFile.name);
    }
  }, [activeFile, onCatalogLoaded, onStatusChange]);

  const handleRemoveFile = useCallback(() => {
    setActiveFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
    onResetToDefault?.();
    onStatusChange?.("idle", null);
  }, [onResetToDefault, onStatusChange]);

  const hasLocalFile = Boolean(activeFile);
  const isRestoredCompleted =
    !hasLocalFile && persistedStatus === "completed";

  const isUploading = activeFile?.status === "uploading";
  const isAllCompleted =
    activeFile?.status === "completed" || isRestoredCompleted;
  const hasError = activeFile?.status === "error";
  const isReady = hasLocalFile && activeFile?.status === "idle";
  const hasCatalogData = catalogClubsCount > 0 && catalogPlayersCount > 0;

  let badgeLabel = hasCatalogData ? "Base Padrão PES 6" : "OPT Necessário";
  let badgePulse = false;
  let badgeTone = hasCatalogData
    ? "bg-muted/70 border-border text-muted-foreground"
    : "bg-quaternary/15 border-quaternary/40 text-quaternary";
  let dotTone = hasCatalogData ? "bg-muted-foreground" : "bg-quaternary";
  let accentBarTone = hasCatalogData ? "bg-border" : "bg-quaternary";

  if (hasError) {
    badgeLabel = "Arquivo Inválido";
    badgeTone = "bg-destructive/15 border-destructive/40 text-destructive";
    dotTone = "bg-destructive";
    accentBarTone = "bg-destructive";
  } else if (isAllCompleted) {
    badgeLabel = "OPT Sincronizado";
    badgeTone = "bg-primary/15 border-primary/40 text-primary";
    dotTone = "bg-primary";
    accentBarTone = "bg-primary";
  } else if (isUploading) {
    badgeLabel = "Importando";
    badgePulse = true;
    badgeTone = "bg-primary/15 border-primary/40 text-primary";
    dotTone = "bg-primary";
    accentBarTone = "bg-primary";
  } else if (isReady) {
    badgeLabel = "Pronto p/ Importar";
    badgeTone = "bg-secondary/15 border-secondary/40 text-secondary";
    dotTone = "bg-secondary";
    accentBarTone = "bg-secondary";
  }

  const displayFileName =
    activeFile?.name ??
    (isRestoredCompleted
      ? (persistedFileName ?? "KONAMI-WIN32PES6OPT")
      : null);

  const isStandardSize = activeFile?.size === PES6_OPT_STANDARD_BYTES;

  const handleCopyPath = async () => {
    try {
      await navigator.clipboard.writeText(PES6_DEFAULT_SAVE_PATH);
      setCopiedPath(true);
      if (copyTimerRef.current !== null) {
        clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = setTimeout(() => {
        setCopiedPath(false);
      }, 2000);
    } catch {
      // Clipboard indisponível no contexto atual
    }
  };

  return (
    <section
      aria-label="Importação do Option File do PES 6"
      onDragOver={onDragOver}
      onDragLeave={handleContainerDragLeave}
      onDrop={onDrop}
      className={cn(
        "w-full bg-bento-card rounded-xl border p-5 shadow-md relative overflow-hidden group flex flex-col gap-4 transition-colors motion-reduce:transition-none",
        isDragging
          ? "border-primary bg-primary/5"
          : hasError
            ? "border-destructive/40"
            : isAllCompleted
              ? "border-primary/35"
              : "border-border",
      )}
    >
      {/* Faixa superior de status */}
      <div
        aria-hidden="true"
        className={cn(
          "absolute top-0 left-0 right-0 h-0.5 transition-colors motion-reduce:transition-none",
          accentBarTone,
        )}
      />

      {/* Overlay global de drag-and-drop */}
      {isDragging && (
        <div
          aria-hidden="true"
          className="absolute inset-0 z-30 bg-background/85 backdrop-blur-xs border-2 border-dashed border-primary rounded-xl flex flex-col items-center justify-center gap-2 pointer-events-none"
        >
          <div className="size-12 rounded-lg bg-primary/15 border border-primary/40 flex items-center justify-center text-primary">
            <UploadCloud className="w-6 h-6" />
          </div>
          <p className="font-heading font-black text-sm uppercase tracking-wider text-primary">
            Solte o Option File aqui
          </p>
          <p className="font-mono text-[11px] text-muted-foreground">
            {hasLocalFile || isRestoredCompleted
              ? "O arquivo atual será substituído automaticamente"
              : "KONAMI-WIN32PES6OPT, .opt, .psu ou .xps"}
          </p>
        </div>
      )}

      {/* Cabeçalho */}
      <div className="flex flex-wrap items-start justify-between gap-3 relative z-10">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={cn(
              "size-10 rounded-lg flex items-center justify-center border shadow-sm shrink-0 transition-colors motion-reduce:transition-none",
              hasError
                ? "bg-destructive/10 border-destructive/30 text-destructive"
                : isAllCompleted
                  ? "bg-primary/15 border-primary/40 text-primary"
                  : "bg-muted border-border text-primary",
            )}
          >
            {isAllCompleted ? (
              <Database className="w-5 h-5" aria-hidden="true" />
            ) : (
              <UploadCloud className="w-5 h-5" aria-hidden="true" />
            )}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-heading text-base font-bold text-foreground tracking-tight uppercase">
                Option File Central
              </h2>
              <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded-sm bg-muted/70 border border-border text-muted-foreground">
                PES 6 PC / PS2
              </span>
            </div>
            <p className="text-xs font-medium text-muted-foreground mt-0.5">
              Importe seu{" "}
              <span className="font-mono font-semibold text-primary">
                KONAMI-WIN32PES6OPT
              </span>{" "}
              (ou save PS2{" "}
              <span className="font-mono font-semibold text-secondary">
                .psu / .xps
              </span>
              ) para extrair clubes, elencos e atributos reais do patch.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            aria-expanded={showPathGuide}
            aria-controls={pathGuideId}
            onClick={() => setShowPathGuide((prev) => !prev)}
            className={cn(
              "inline-flex items-center gap-1 px-2 py-1 rounded-md border font-heading text-[10px] font-bold uppercase tracking-wider transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              showPathGuide
                ? "bg-secondary/15 border-secondary/40 text-secondary"
                : "bg-card/60 border-border text-muted-foreground hover:text-foreground",
            )}
          >
            <HelpCircle className="w-3 h-3" aria-hidden="true" />
            Onde achar?
          </button>

          <div
            aria-live="polite"
            className={cn(
              "flex items-center gap-1.5 px-2.5 py-1 rounded-md border shrink-0",
              badgeTone,
            )}
          >
            <span
              aria-hidden="true"
              className={cn(
                "size-1.5 rounded-full",
                dotTone,
                badgePulse && "motion-safe:animate-pulse",
              )}
            />
            <span className="text-[10px] uppercase tracking-wider font-heading font-bold">
              {badgeLabel}
            </span>
          </div>
        </div>
      </div>

      {/* Guia expansível de caminho padrão no Windows */}
      {showPathGuide && (
        <div
          id={pathGuideId}
          className="relative z-10 rounded-lg border border-secondary/30 bg-secondary/5 p-3 flex flex-col gap-2"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-heading text-[11px] font-bold uppercase tracking-wider text-secondary">
              <FolderOpen className="w-3.5 h-3.5" aria-hidden="true" />
              Caminho padrão no PC
            </span>
            <button
              type="button"
              onClick={handleCopyPath}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm border border-secondary/30 bg-background/60 text-[10px] font-heading font-bold uppercase tracking-wider text-secondary hover:bg-secondary/10 transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {copiedPath ? (
                <>
                  <Check className="w-3 h-3" aria-hidden="true" />
                  Copiado
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3" aria-hidden="true" />
                  Copiar caminho
                </>
              )}
            </button>
          </div>
          <span role="status" className="sr-only">
            {copiedPath
              ? "Caminho copiado para a área de transferência"
              : ""}
          </span>
          <code className="block text-[11px] font-mono text-foreground/90 bg-background/70 border border-border/70 rounded px-2.5 py-1.5 overflow-x-auto scrollbar-thin">
            {PES6_DEFAULT_SAVE_PATH}
          </code>
          <p className="text-[11px] text-muted-foreground leading-snug">
            O arquivo original do PES 6 de PC não tem extensão e possui{" "}
            <strong className="text-foreground">1,14 MB</strong> (1.191.936
            bytes). Para PS2, exporte o save em formato{" "}
            <strong className="text-foreground">.psu</strong> ou{" "}
            <strong className="text-foreground">.xps</strong>.
          </p>
        </div>
      )}

      <input
        type="file"
        ref={fileInputRef}
        onChange={onFileInputChange}
        aria-label="Selecionar Option File KONAMI-WIN32PES6OPT, .opt, .psu ou .xps"
        className="hidden"
      />

      {/* Estado Idle: Dropzone */}
      {!hasLocalFile && !isRestoredCompleted && (
        <div className="flex flex-col gap-3 relative z-10">
          <button
            type="button"
            onClick={openPicker}
            className="w-full bg-card/40 rounded-lg border-2 border-dashed border-border hover:border-primary/50 hover:bg-card/70 px-5 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 cursor-pointer transition-all motion-reduce:transition-none text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="flex flex-col sm:flex-row items-center gap-4 text-center sm:text-left min-w-0">
              <span
                aria-hidden="true"
                className="size-12 rounded-lg bg-muted/80 border border-border group-hover:border-primary/30 flex items-center justify-center shrink-0 transition-colors motion-reduce:transition-none"
              >
                <FileBox className="w-6 h-6 text-primary" />
              </span>

              <span className="flex flex-col gap-1 min-w-0">
                <span className="font-heading text-sm font-bold text-foreground uppercase tracking-wide">
                  Arraste o Option File aqui ou clique para buscar
                </span>
                <span className="text-xs text-muted-foreground font-medium">
                  {hasCatalogData
                    ? `Base oficial PES 6 já carregada (${catalogClubsCount} clubes e ${catalogPlayersCount} atletas). Envie um OPT próprio se usar patch customizado.`
                    : "Nenhum catálogo padrão configurado no servidor. Envie seu Option File PES 6 para carregar clubes e jogadores reais."}
                </span>
                <span className="flex flex-wrap items-center justify-center sm:justify-start gap-1.5 mt-1">
                  <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded-sm bg-muted border border-border/80 text-muted-foreground">
                    KONAMI-WIN32PES6OPT
                  </span>
                  <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded-sm bg-muted border border-border/80 text-muted-foreground">
                    .OPT
                  </span>
                  <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded-sm bg-muted border border-border/80 text-muted-foreground">
                    .PSU / .XPS
                  </span>
                  <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded-sm bg-muted border border-border/80 text-muted-foreground">
                    Máx. 5 MB
                  </span>
                </span>
              </span>
            </span>

            <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-primary/40 bg-primary/10 text-primary font-heading text-xs font-bold uppercase tracking-wider shrink-0">
              <FolderOpen className="w-3.5 h-3.5" aria-hidden="true" />
              Procurar
            </span>
          </button>

          {hasCatalogData && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 tabular-nums">
              <div className="rounded-md border border-border/70 bg-card/50 px-3 py-2 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[10px] font-heading font-bold uppercase tracking-wider text-muted-foreground">
                  <Shield className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                  Clubes na base
                </span>
                <span className="font-heading font-black text-sm text-foreground">
                  {catalogClubsCount}
                </span>
              </div>

              <div className="rounded-md border border-border/70 bg-card/50 px-3 py-2 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[10px] font-heading font-bold uppercase tracking-wider text-muted-foreground">
                  <Users className="w-3.5 h-3.5 text-secondary" aria-hidden="true" />
                  Atletas PES 6
                </span>
                <span className="font-heading font-black text-sm text-foreground">
                  {catalogPlayersCount}
                </span>
              </div>

              <div className="rounded-md border border-border/70 bg-card/50 px-3 py-2 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[10px] font-heading font-bold uppercase tracking-wider text-muted-foreground">
                  <Database className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                  Origem
                </span>
                <span className="font-mono font-bold text-[11px] truncate text-foreground">
                  {defaultTemplateLabel ?? "PES 6 Original"}
                </span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Estado com Arquivo (Pronto / Processando / Erro / Sincronizado) */}
      {(activeFile || isRestoredCompleted) && (
        <div className="flex flex-col gap-3 relative z-10">
          <div
            className={cn(
              "flex items-start sm:items-center gap-3 p-3.5 rounded-lg border",
              hasError
                ? "border-destructive/40 bg-destructive/5"
                : isAllCompleted
                  ? "border-primary/35 bg-primary/5"
                  : isReady
                    ? "border-secondary/35 bg-secondary/5"
                    : "border-border bg-card/50",
            )}
          >
            <div
              className={cn(
                "grid size-10 shrink-0 place-content-center rounded-md border",
                hasError
                  ? "border-destructive/30 bg-destructive/10 text-destructive"
                  : isAllCompleted || isUploading
                    ? "border-primary/30 bg-primary/10 text-primary"
                    : "border-secondary/30 bg-secondary/10 text-secondary",
              )}
            >
              {isUploading ? (
                <Loader2
                  className="size-5 motion-safe:animate-spin"
                  aria-hidden="true"
                />
              ) : isAllCompleted ? (
                <CheckCircle2 className="size-5" aria-hidden="true" />
              ) : hasError ? (
                <AlertTriangle className="size-5" aria-hidden="true" />
              ) : (
                <FileBox className="size-5" aria-hidden="true" />
              )}
            </div>

            <div className="flex flex-col flex-1 min-w-0 gap-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <span
                    className={cn(
                      "font-mono text-xs font-bold truncate max-w-full",
                      hasError ? "text-destructive" : "text-foreground",
                    )}
                  >
                    {displayFileName}
                  </span>

                  {activeFile && (
                    <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold px-1.5 py-0.5 rounded-sm bg-background/70 border border-border text-muted-foreground tabular-nums shrink-0">
                      <HardDrive className="w-2.5 h-2.5" aria-hidden="true" />
                      {formatFileSize(activeFile.size)}
                      {isStandardSize && " • Padrão PES 6"}
                    </span>
                  )}
                </div>

                {isUploading && activeFile && (
                  <span className="font-mono text-xs font-black text-primary tabular-nums shrink-0">
                    {Math.round(activeFile.progress)}%
                  </span>
                )}

                {isReady && (
                  <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-secondary shrink-0">
                    Validado
                  </span>
                )}

                {isAllCompleted && (
                  <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-primary shrink-0">
                    Em Uso
                  </span>
                )}
              </div>

              {hasError && activeFile ? (
                <p
                  role="alert"
                  className="text-xs text-destructive font-medium leading-snug"
                >
                  {activeFile.errorMessage}
                </p>
              ) : isUploading && activeFile ? (
                <div className="space-y-1.5">
                  <div
                    role="progressbar"
                    aria-label="Progresso da importação do Option File"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.round(activeFile.progress)}
                    className="h-2 w-full overflow-hidden rounded-full bg-muted"
                  >
                    <div
                      className="h-full bg-primary transition-all motion-reduce:transition-none duration-300 ease-out"
                      style={{ width: `${activeFile.progress}%` }}
                    />
                  </div>
                  <p className="font-mono text-[10px] text-muted-foreground">
                    {getUploadStageLabel(activeFile.progress)}
                  </p>
                </div>
              ) : isReady ? (
                <p className="text-xs text-muted-foreground leading-snug">
                  Arquivo pronto. Clique em{" "}
                  <strong className="text-foreground">Importar Dados</strong>{" "}
                  para decodificar os clubes e jogadores deste Option File no
                  servidor.
                </p>
              ) : (
                <p className="text-xs text-muted-foreground leading-snug">
                  Option File decodificado e armazenado com sucesso. Arraste
                  outro arquivo sobre este card caso queira substituir o patch.
                </p>
              )}
            </div>

            {(hasError || isReady) && (
              <button
                type="button"
                onClick={handleRemoveFile}
                title="Remover arquivo selecionado"
                aria-label="Remover arquivo selecionado"
                className="p-1.5 rounded-md text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors motion-reduce:transition-none cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            )}
          </div>

          {/* Telemetria da extração quando sincronizado */}
          {isAllCompleted && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 tabular-nums">
              <div className="rounded-md border border-border/70 bg-card/50 px-3 py-2 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[10px] font-heading font-bold uppercase tracking-wider text-muted-foreground">
                  <Shield className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                  Clubes lidos
                </span>
                <span className="font-heading font-black text-sm text-foreground">
                  {catalogClubsCount}
                </span>
              </div>

              <div className="rounded-md border border-border/70 bg-card/50 px-3 py-2 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[10px] font-heading font-bold uppercase tracking-wider text-muted-foreground">
                  <Users className="w-3.5 h-3.5 text-secondary" aria-hidden="true" />
                  Atletas na base
                </span>
                <span className="font-heading font-black text-sm text-foreground">
                  {catalogPlayersCount}
                </span>
              </div>

              <div className="rounded-md border border-primary/25 bg-primary/5 px-3 py-2 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[10px] font-heading font-bold uppercase tracking-wider text-muted-foreground">
                  <CheckCircle2
                    className="w-3.5 h-3.5 text-primary"
                    aria-hidden="true"
                  />
                  Integridade
                </span>
                <span className="font-mono font-bold text-[11px] uppercase text-primary">
                  OK
                </span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Rodapé de status e ações */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-3.5 border-t border-border/60 relative z-10">
        <div className="flex items-center gap-2 text-muted-foreground min-w-0">
          <Database className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span className="text-[11px] font-medium truncate">
            {isAllCompleted
              ? "Dados reais extraídos do Option File enviado"
              : isUploading
                ? "Decodificando estrutura binária do Option File no servidor..."
                : isReady
                  ? "Aguardando confirmação para processar o binário"
                  : hasError
                    ? "Selecione um Option File válido para substituir"
                    : hasCatalogData
                      ? `Base oficial ${defaultTemplateLabel ?? "PES 6"} ativa até você importar outro OPT`
                      : "Envie um Option File PES 6 para carregar clubes e jogadores"}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {hasError ? (
            <>
              {activeFile?.errorSource === "server" && (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    void handleStartUpload();
                  }}
                  className="bg-primary text-primary-foreground hover:bg-primary/90 font-heading text-xs font-black px-3.5 uppercase tracking-wider cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                  Tentar Novamente
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={openPicker}
                className="font-heading text-xs font-bold uppercase tracking-wider cursor-pointer"
              >
                <FolderOpen className="w-3.5 h-3.5" aria-hidden="true" />
                Tentar Outro Arquivo
              </Button>
            </>
          ) : isAllCompleted ? (
            <>
              {hasDefaultTemplate && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleRemoveFile}
                  className="font-heading text-xs font-bold uppercase tracking-wider text-muted-foreground hover:text-destructive hover:bg-destructive/10 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  Usar Padrão
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={openPicker}
                className="font-heading text-xs font-bold uppercase tracking-wider cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                Trocar Arquivo
              </Button>
            </>
          ) : (
            <>
              {isReady && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={openPicker}
                  className="font-heading text-xs font-bold uppercase tracking-wider text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  Trocar
                </Button>
              )}
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  void handleStartUpload();
                }}
                disabled={!isReady || isUploading}
                className="bg-primary text-primary-foreground hover:bg-primary/90 font-heading text-xs font-black px-4 uppercase tracking-wider cursor-pointer disabled:opacity-50"
              >
                <UploadCloud
                  className="w-3.5 h-3.5 stroke-[2.5]"
                  aria-hidden="true"
                />
                {isUploading ? "Processando..." : "Importar Dados"}
              </Button>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
