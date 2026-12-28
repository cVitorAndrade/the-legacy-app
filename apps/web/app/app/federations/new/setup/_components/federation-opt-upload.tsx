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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@repo/ui/components/ui/dialog";
import { cn } from "@repo/ui/lib/utils";
import {
  parseOptFileClient,
  type OptParseWarningDto,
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

export interface FederationOptUploadProps {
  persistedStatus?: OptFileStatus;
  persistedFileName?: string | null;
  catalogClubsCount?: number;
  catalogPlayersCount?: number;
  hasDefaultTemplate?: boolean;
  defaultTemplateLabel?: string | null;
  snapshotWarnings?: readonly OptParseWarningDto[];
  isLoadingCatalog?: boolean;
  catalogLoadError?: string | null;
  catalogFallbackNotice?: string | null;
  hasUserCustomizations?: boolean;
  onRetryCatalog?: () => void;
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

// Regra: contratos-de-api, estados-de-interface (A03-08, A03-09) — mapeia erro exclusivamente por code estável
export function extractOptUploadErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const status = error.response?.status;
    const data = error.response?.data as { code?: unknown } | undefined;
    const code =
      typeof data?.code === "string" && data.code.trim().length > 0
        ? data.code.trim()
        : undefined;

    switch (code) {
      case "OPT_EMPTY_FILE":
        return "O arquivo Option File enviado está vazio. Exporte o arquivo novamente e tente de novo.";
      case "OPT_FILE_TOO_LARGE":
      case "PAYLOAD_TOO_LARGE":
        return "Arquivo acima do limite máximo permitido de 5 MB.";
      case "OPT_PS2_MAX_NOT_YET_SUPPORTED":
        return "O container PS2 .max (Action Replay MAX) será suportado na Fase 7. Envie PC (KONAMI-WIN32PES6OPT / KONAMI-WIN32WEXUOPT / .opt) ou PS2 (.psu / .xps).";
      case "OPT_INVALID_SIZE":
        return "Tamanho de arquivo incompatível com um Option File PES 6 válido (1.191.936 bytes no PC ou save PS2 íntegro).";
      case "OPT_INVALID_MAGIC":
        return "Assinatura binária inválida. Verifique se o arquivo selecionado é realmente um Option File do PES 6.";
      case "OPT_INVALID_PS2_GAME_ID":
        return "Save PS2 incompatível com PES 6 / Winning Eleven 2007.";
      case "OPT_CHECKSUM_MISMATCH":
        return "Checksum inválido detectado em um dos blocos do Option File. O arquivo está corrompido ou truncado.";
      case "OPT_SNAPSHOT_INVALID":
        return "O arquivo Option File possui metadados inválidos ou corrompidos e não pôde ser processado.";
      case "OPT_BINARY_NOT_FOUND":
        return "O binário base do Option File não foi localizado no armazenamento. Reenvie o arquivo.";
      case "RATE_LIMIT_EXCEEDED":
        return "Muitos envios em sequência. Aguarde um minuto antes de importar outro Option File.";
      case "UNAUTHENTICATED":
        return "Sua sessão expirou. Faça login novamente para enviar um Option File personalizado.";
      default:
        if (error.code === "ECONNABORTED") {
          return "Tempo limite excedido ao processar o Option File. Verifique sua conexão e tente novamente.";
        }
        if (status === 413) {
          return "Arquivo acima do limite máximo permitido de 5 MB.";
        }
        if (status === 401) {
          return "Sua sessão expirou. Faça login novamente para enviar um Option File personalizado.";
        }
        if (status === 429) {
          return "Muitos envios em sequência. Aguarde um minuto antes de importar outro Option File.";
        }
        break;
    }
  }

  return "Não foi possível processar o Option File no servidor. Verifique se o arquivo é válido e tente novamente.";
}

// Regra: A03-09 — aceita KONAMI-WIN32PES6OPT, KONAMI-WIN32WEXUOPT, .opt, .psu, .xps e PC raw sem extensão de 1.191.936 B
export function validateOptFile(file: File): {
  isValid: boolean;
  errorMessage?: string;
} {
  const trimmedName = file.name.trim();
  const upperName = trimmedName.toUpperCase();

  if (upperName.endsWith(".MAX")) {
    return {
      isValid: false,
      errorMessage:
        "O formato PS2 Action Replay MAX (.max) ainda não é suportado nesta fase. Envie KONAMI-WIN32PES6OPT / KONAMI-WIN32WEXUOPT (PC), .opt, .psu ou .xps.",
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

  const hasExtension = /\.[^./\\]+$/.test(trimmedName);
  const isSupportedFormat =
    upperName.endsWith(".OPT") ||
    upperName.endsWith(".PSU") ||
    upperName.endsWith(".XPS") ||
    /^KONAMI-WIN32(?:PES6|WEXU)OPT(?:\s*\(\d+\))?$/i.test(trimmedName) ||
    (!hasExtension && file.size === PES6_OPT_STANDARD_BYTES);

  if (!isSupportedFormat) {
    return {
      isValid: false,
      errorMessage:
        "Formato não reconhecido. Selecione KONAMI-WIN32PES6OPT, KONAMI-WIN32WEXUOPT (PC sem extensão), .opt, .psu ou .xps do PES 6.",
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
  snapshotWarnings = [],
  isLoadingCatalog = false,
  catalogLoadError = null,
  catalogFallbackNotice = null,
  hasUserCustomizations = false,
  onRetryCatalog,
  onStatusChange,
  onCatalogLoaded,
  onResetToDefault,
}: FederationOptUploadProps) {
  const isMountedRef = useRef(true);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const uploadAbortRef = useRef<AbortController | null>(null);
  const uploadInFlightRef = useRef(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pickerTriggerRef = useRef<HTMLButtonElement>(null);
  const pathGuideId = useId();

  const [activeFile, setActiveFile] = useState<LocalOptUploadFile | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [showPathGuide, setShowPathGuide] = useState(false);
  const [copiedPath, setCopiedPath] = useState(false);
  const [pendingConfirmAction, setPendingConfirmAction] = useState<
    "import" | "reset" | null
  >(null);

  const syncedFileName =
    persistedStatus === "completed"
      ? (persistedFileName ?? "KONAMI-WIN32PES6OPT")
      : null;
  const hasPreviousSyncedOpt = Boolean(syncedFileName);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      uploadInFlightRef.current = false;
      uploadAbortRef.current?.abort();
      uploadAbortRef.current = null;
      if (copyTimerRef.current !== null) {
        clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const selectFile = useCallback(
    (file: File) => {
      uploadAbortRef.current?.abort();
      uploadAbortRef.current = null;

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
      if (!hasPreviousSyncedOpt) {
        onStatusChange?.(validation.isValid ? "ready" : "error", file.name);
      }
    },
    [hasPreviousSyncedOpt, onStatusChange],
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
      uploadInFlightRef.current ||
      !activeFile ||
      (activeFile.status !== "idle" &&
        !(activeFile.status === "error" && activeFile.errorSource === "server"))
    ) {
      return;
    }

    uploadInFlightRef.current = true;
    const targetFile = activeFile.file;
    uploadAbortRef.current?.abort();
    const controller = new AbortController();
    uploadAbortRef.current = controller;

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
    // Crítico #2: não sobrescreve optStatus/optFileName do pai durante substituição de OPT já sincronizado
    if (!hasPreviousSyncedOpt) {
      onStatusChange?.("uploading", targetFile.name);
    }

    try {
      const parsedCatalog = await parseOptFileClient(targetFile, {
        signal: controller.signal,
        onUploadProgress: (percent) => {
          if (!isMountedRef.current || controller.signal.aborted) return;
          setActiveFile((prev) =>
            prev && prev.file === targetFile
              ? { ...prev, progress: Math.max(prev.progress, percent) }
              : prev,
          );
        },
      });

      if (!isMountedRef.current || controller.signal.aborted) return;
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
      if (!isMountedRef.current || controller.signal.aborted) return;
      if (axios.isCancel(error)) return;
      const message = extractOptUploadErrorMessage(error);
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
      if (!hasPreviousSyncedOpt) {
        onStatusChange?.("error", targetFile.name);
      }
    } finally {
      uploadInFlightRef.current = false;
      if (uploadAbortRef.current === controller) {
        uploadAbortRef.current = null;
      }
    }
  }, [activeFile, hasPreviousSyncedOpt, onCatalogLoaded, onStatusChange]);

  // Regra: A03-18 — cancelar seleção local com erro/idle não descarta OPT customizado já sincronizado anteriormente
  const handleDismissPendingFile = useCallback(() => {
    uploadInFlightRef.current = false;
    uploadAbortRef.current?.abort();
    uploadAbortRef.current = null;
    setActiveFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }

    if (hasPreviousSyncedOpt) {
      onStatusChange?.("completed", syncedFileName);
    } else {
      onStatusChange?.("idle", null);
    }

    requestAnimationFrame(() => {
      pickerTriggerRef.current?.focus();
    });
  }, [hasPreviousSyncedOpt, syncedFileName, onStatusChange]);

  const executeResetToDefault = useCallback(() => {
    uploadInFlightRef.current = false;
    uploadAbortRef.current?.abort();
    uploadAbortRef.current = null;
    setActiveFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
    // Transição de optStatus/optFileName ocorre apenas quando onResetToDefault confirmar sucesso
    onResetToDefault?.();
  }, [onResetToDefault]);

  // Regra: A04-10 (Decisão #5a) — pede confirmação explícita antes de descartar customizações/pré-alocações
  const handleRequestStartUpload = useCallback(() => {
    if (hasUserCustomizations) {
      setPendingConfirmAction("import");
      return;
    }
    void handleStartUpload();
  }, [hasUserCustomizations, handleStartUpload]);

  const handleRequestResetToDefault = useCallback(() => {
    if (hasUserCustomizations) {
      setPendingConfirmAction("reset");
      return;
    }
    executeResetToDefault();
  }, [hasUserCustomizations, executeResetToDefault]);

  const handleConfirmPendingAction = useCallback(() => {
    const action = pendingConfirmAction;
    setPendingConfirmAction(null);
    if (action === "import") {
      void handleStartUpload();
    } else if (action === "reset") {
      executeResetToDefault();
    }
  }, [pendingConfirmAction, handleStartUpload, executeResetToDefault]);

  const hasLocalFile = Boolean(activeFile);
  const isRestoredCompleted =
    !hasLocalFile && (persistedStatus === "completed" || hasPreviousSyncedOpt);

  const isUploading = activeFile?.status === "uploading";
  const isAllCompleted =
    activeFile?.status === "completed" || isRestoredCompleted;
  const hasError = activeFile?.status === "error";
  const isReady = hasLocalFile && activeFile?.status === "idle";
  const hasCatalogData = catalogClubsCount > 0 && catalogPlayersCount > 0;
  const warningsCount = snapshotWarnings.length;

  let badgeLabel = isLoadingCatalog
    ? "Carregando Base"
    : catalogLoadError && !hasCatalogData
      ? "Erro ao Carregar"
      : hasCatalogData
        ? "Base Padrão PES 6"
        : "OPT Necessário";
  let badgePulse = isLoadingCatalog;
  let badgeTone = isLoadingCatalog
    ? "bg-primary/10 border-primary/30 text-primary"
    : catalogLoadError && !hasCatalogData
      ? "bg-destructive/15 border-destructive/40 text-destructive"
      : hasCatalogData
        ? "bg-muted/70 border-border text-muted-foreground"
        : "bg-quaternary/15 border-quaternary/40 text-quaternary";
  let dotTone = isLoadingCatalog
    ? "bg-primary"
    : catalogLoadError && !hasCatalogData
      ? "bg-destructive"
      : hasCatalogData
        ? "bg-muted-foreground"
        : "bg-quaternary";
  let accentBarTone = isLoadingCatalog
    ? "bg-primary"
    : catalogLoadError && !hasCatalogData
      ? "bg-destructive"
      : hasCatalogData
        ? "bg-border"
        : "bg-quaternary";

  if (hasError) {
    badgeLabel = "Arquivo Inválido";
    badgePulse = false;
    badgeTone = "bg-destructive/15 border-destructive/40 text-destructive";
    dotTone = "bg-destructive";
    accentBarTone = "bg-destructive";
  } else if (isAllCompleted) {
    badgeLabel = warningsCount > 0 ? "OPT c/ Avisos" : "OPT Sincronizado";
    badgePulse = false;
    badgeTone =
      warningsCount > 0
        ? "bg-quaternary/15 border-quaternary/40 text-quaternary"
        : "bg-primary/15 border-primary/40 text-primary";
    dotTone = warningsCount > 0 ? "bg-quaternary" : "bg-primary";
    accentBarTone = warningsCount > 0 ? "bg-quaternary" : "bg-primary";
  } else if (isUploading) {
    badgeLabel = "Importando";
    badgePulse = true;
    badgeTone = "bg-primary/15 border-primary/40 text-primary";
    dotTone = "bg-primary";
    accentBarTone = "bg-primary";
  } else if (isReady) {
    badgeLabel = "Pronto p/ Importar";
    badgePulse = false;
    badgeTone = "bg-secondary/15 border-secondary/40 text-secondary";
    dotTone = "bg-secondary";
    accentBarTone = "bg-secondary";
  }

  const displayFileName =
    activeFile?.name ??
    (isRestoredCompleted
      ? (syncedFileName ?? persistedFileName ?? "KONAMI-WIN32PES6OPT")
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
              : "KONAMI-WIN32PES6OPT, KONAMI-WIN32WEXUOPT, .opt, .psu ou .xps"}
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

      {/* Alerta de erro ao carregar catálogo do servidor (com ação de retentativa — A03-09) */}
      {catalogLoadError && (
        <div
          role="alert"
          className="relative z-10 rounded-lg border border-destructive/40 bg-destructive/10 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2 min-w-0">
            <AlertTriangle
              className="w-4 h-4 text-destructive shrink-0"
              aria-hidden="true"
            />
            <p className="text-xs font-medium text-destructive">
              {catalogLoadError}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {(hasDefaultTemplate || hasPreviousSyncedOpt) && onResetToDefault && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={handleRequestResetToDefault}
                className="text-muted-foreground hover:text-foreground font-heading text-[11px] font-bold uppercase tracking-wider shrink-0 cursor-pointer"
              >
                Voltar ao Catálogo Padrão
              </Button>
            )}
            {onRetryCatalog && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={onRetryCatalog}
                className="border-destructive/40 text-destructive hover:bg-destructive/15 font-heading text-[11px] font-bold uppercase tracking-wider shrink-0 cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" aria-hidden="true" />
                Tentar Novamente
              </Button>
            )}
          </div>
        </div>
      )}

      {/* Aviso não-bloqueante quando snapshot anterior expirou e base padrão foi restaurada */}
      {!catalogLoadError && catalogFallbackNotice && (
        <div
          role="status"
          aria-live="polite"
          className="relative z-10 rounded-lg border border-quaternary/40 bg-quaternary/10 px-3.5 py-2.5 flex items-center gap-2 text-xs font-medium text-quaternary"
        >
          <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{catalogFallbackNotice}</span>
        </div>
      )}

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
            O arquivo original do PES 6 / WE 2007 de PC não tem extensão e
            possui <strong className="text-foreground">1,14 MB</strong>{" "}
            (1.191.936 bytes). Para PS2, exporte o save em formato{" "}
            <strong className="text-foreground">.psu</strong> ou{" "}
            <strong className="text-foreground">.xps</strong>.
          </p>
        </div>
      )}

      <input
        type="file"
        ref={fileInputRef}
        onChange={onFileInputChange}
        aria-label="Selecionar Option File KONAMI-WIN32PES6OPT, KONAMI-WIN32WEXUOPT, .opt, .psu ou .xps"
        className="hidden"
      />

      {/* Estado Carregando Catálogo Inicial */}
      {isLoadingCatalog && !hasLocalFile && !isRestoredCompleted && (
        <div
          role="status"
          aria-live="polite"
          className="relative z-10 rounded-lg border border-border bg-card/50 px-5 py-6 flex items-center gap-3 text-muted-foreground"
        >
          <Loader2
            className="w-5 h-5 text-primary motion-safe:animate-spin shrink-0"
            aria-hidden="true"
          />
          <span className="text-xs font-medium">
            Carregando catálogo oficial do Option File PES 6...
          </span>
        </div>
      )}

      {/* Estado Idle: Dropzone */}
      {!isLoadingCatalog && !hasLocalFile && !isRestoredCompleted && (
        <div className="flex flex-col gap-3 relative z-10">
          <button
            ref={pickerTriggerRef}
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
                    : catalogLoadError
                      ? "A base padrão não pôde ser carregada no momento. Tente novamente acima ou envie seu próprio Option File PES 6."
                      : "Nenhum catálogo padrão configurado no servidor. Envie seu Option File PES 6 para carregar clubes e jogadores reais."}
                </span>
                <span className="flex flex-wrap items-center justify-center sm:justify-start gap-1.5 mt-1">
                  <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded-sm bg-muted border border-border/80 text-muted-foreground">
                    KONAMI-WIN32PES6OPT
                  </span>
                  <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded-sm bg-muted border border-border/80 text-muted-foreground">
                    KONAMI-WIN32WEXUOPT
                  </span>
                  <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded-sm bg-muted border border-border/80 text-muted-foreground">
                    .OPT / .PSU / .XPS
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

            {(hasError || isReady || isUploading) && (
              <button
                type="button"
                onClick={handleDismissPendingFile}
                title={
                  isUploading
                    ? "Cancelar importação"
                    : "Remover arquivo selecionado"
                }
                aria-label={
                  isUploading
                    ? "Cancelar importação"
                    : "Remover arquivo selecionado"
                }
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

              <div
                className={cn(
                  "rounded-md border px-3 py-2 flex items-center justify-between gap-2",
                  warningsCount > 0
                    ? "border-quaternary/35 bg-quaternary/10"
                    : "border-primary/25 bg-primary/5",
                )}
              >
                <span className="inline-flex items-center gap-1.5 text-[10px] font-heading font-bold uppercase tracking-wider text-muted-foreground">
                  {warningsCount > 0 ? (
                    <AlertTriangle
                      className="w-3.5 h-3.5 text-quaternary"
                      aria-hidden="true"
                    />
                  ) : (
                    <CheckCircle2
                      className="w-3.5 h-3.5 text-primary"
                      aria-hidden="true"
                    />
                  )}
                  Integridade
                </span>
                <span
                  className={cn(
                    "font-mono font-bold text-[11px] uppercase",
                    warningsCount > 0 ? "text-quaternary" : "text-primary",
                  )}
                >
                  {warningsCount > 0
                    ? `${warningsCount} aviso${warningsCount > 1 ? "s" : ""}`
                    : "OK"}
                </span>
              </div>
            </div>
          )}

          {/* Avisos não-bloqueantes emitidos pelo parser binário (A03-09) */}
          {isAllCompleted && warningsCount > 0 && (
            <div
              role="status"
              aria-label="Avisos de leitura do Option File"
              className="rounded-lg border border-quaternary/35 bg-quaternary/5 px-3.5 py-2.5 flex flex-col gap-1.5"
            >
              <div className="flex items-center gap-1.5 font-heading text-[11px] font-bold uppercase tracking-wider text-quaternary">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                Avisos detectados na leitura do Option File ({warningsCount})
              </div>
              <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-muted-foreground">
                {snapshotWarnings.slice(0, 5).map((warning, idx) => (
                  <li key={`${warning.code}-${idx}`}>
                    <span className="font-mono text-[10px] text-foreground/80">
                      [{warning.code}]
                    </span>{" "}
                    {warning.message}
                  </li>
                ))}
                {warningsCount > 5 && (
                  <li className="font-medium text-foreground/80">
                    + {warningsCount - 5} aviso(s) adicional(is) sanitizados automaticamente.
                  </li>
                )}
              </ul>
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
              ? warningsCount > 0
                ? "Option File sincronizado com avisos sanitizados automaticamente"
                : "Dados reais extraídos do Option File enviado"
              : isUploading
                ? "Decodificando estrutura binária do Option File no servidor..."
                : isReady
                  ? "Aguardando confirmação para processar o binário"
                  : hasError
                    ? hasPreviousSyncedOpt
                      ? `OPT anterior (${syncedFileName}) preservado — feche o erro ou selecione outro arquivo`
                      : "Selecione um Option File válido para substituir"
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
                  disabled={isUploading}
                  onClick={() => {
                    void handleStartUpload();
                  }}
                  className="bg-primary text-primary-foreground hover:bg-primary/90 font-heading text-xs font-black px-3.5 uppercase tracking-wider cursor-pointer disabled:opacity-50"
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
                  onClick={handleRequestResetToDefault}
                  className="font-heading text-xs font-bold uppercase tracking-wider text-muted-foreground hover:text-destructive hover:bg-destructive/10 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  Usar Padrão
                </Button>
              )}
              <Button
                ref={pickerTriggerRef}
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
                onClick={handleRequestStartUpload}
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

      {/* Diálogo de confirmação explícita ao trocar OPT / Usar Padrão com customizações (A04-10) */}
      <Dialog
        open={pendingConfirmAction !== null}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) {
            setPendingConfirmAction(null);
          }
        }}
      >
        <DialogContent className="max-w-md border-border">
          <DialogHeader>
            <DialogTitle className="font-heading font-black text-lg uppercase tracking-tight text-foreground">
              {pendingConfirmAction === "reset"
                ? "Voltar ao catálogo padrão?"
                : "Substituir base do Option File?"}
            </DialogTitle>
            <DialogDescription className="text-xs font-medium text-muted-foreground leading-relaxed">
              Você já personalizou clubes, jogadores selecionados ou vínculos de
              pré-alocação nesta etapa. Ao continuar, as pré-alocações serão
              limpas e a seleção será reiniciada a partir da nova base. As
              regras de Overall serão mantidas para sua revisão manual.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={() => setPendingConfirmAction(null)}
              className="font-semibold cursor-pointer"
            >
              Cancelar
            </Button>
            <Button
              type="button"
              onClick={handleConfirmPendingAction}
              className="bg-primary text-primary-foreground hover:bg-primary/90 font-heading text-xs font-black uppercase tracking-wider cursor-pointer"
            >
              {pendingConfirmAction === "reset"
                ? "Confirmar e usar padrão"
                : "Confirmar e importar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
