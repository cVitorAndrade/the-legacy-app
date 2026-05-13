"use client";

import {
  UploadCloud,
  History,
  FileBox,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  X,
} from "lucide-react";
import { useUploader } from "../../../../../hooks/use-uploader";

export function FederationOptUpload() {
  const validateOptFile = (file: File) => {
    const isCorrectName = file.name
      .toUpperCase()
      .includes("KONAMI-WIN32PES6OPT");
    return {
      isValid: isCorrectName,
      errorMessage: isCorrectName
        ? undefined
        : "Nome de arquivo inválido. Selecione o Option File correto.",
    };
  };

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

  const hasFiles = files.length > 0;
  const isUploading = files.some((f) => f.status === "uploading");
  const isAllCompleted =
    hasFiles && files.every((f) => f.status === "completed");
  const hasError = files.some((f) => f.status === "error");
  const activeFile = files[0];

  let badgeStatus = "Aguardando";
  let badgePulse = true;
  if (hasError) {
    badgeStatus = "Erro";
    badgePulse = false;
  } else if (isAllCompleted) {
    badgeStatus = "Ativo";
    badgePulse = false;
  } else if (isUploading) {
    badgeStatus = "Processando";
    badgePulse = true;
  } else if (hasFiles) {
    badgeStatus = "Pronto";
    badgePulse = false;
  }

  return (
    <div className="w-full bg-bento-card rounded-xl border border-primary/20 p-5 shadow-md relative overflow-hidden group flex flex-col gap-4">
      <div className="absolute inset-0 bg-linear-to-br from-primary/5 to-transparent pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>

      <div className="flex items-start justify-between relative z-10">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-md bg-muted flex items-center justify-center border border-border shadow-sm">
            <UploadCloud className="w-5 h-5 text-primary" />
          </div>
          <div>
            <h3 className="font-heading text-sm font-bold text-foreground tracking-wide">
              Option File Central
            </h3>
            <p className="text-xs font-semibold text-muted-foreground mt-0.5">
              Arquivo:{" "}
              <span className="font-mono font-semibold tracking-wide text-primary">
                KONAMI-WIN32PES6OPT
              </span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 bg-muted px-2 py-1 rounded-md border border-border">
          <div
            className={`w-1.5 h-1.5 rounded-full ${
              hasError
                ? "bg-destructive"
                : isAllCompleted
                  ? "bg-primary"
                  : "bg-muted-foreground"
            } ${badgePulse ? "animate-pulse" : ""}`}
          ></div>
          <span className="text-[10px] text-muted-foreground uppercase tracking-wider font-bold">
            {badgeStatus}
          </span>
        </div>
      </div>

      <input
        type="file"
        ref={fileInputRef}
        onChange={onFileInputChange}
        className="hidden"
      />

      {(!hasFiles || (hasError && !activeFile)) && (
        <div
          onClick={openPicker}
          onDragOver={onDragOver}
          onDragLeave={onDragLeave}
          onDrop={onDrop}
          className={`bg-muted/30 rounded-lg border-2 border-dashed p-6 flex flex-col items-center justify-center cursor-pointer transition-all duration-300 relative z-10 ${
            isDragging
              ? "border-primary bg-primary/5 scale-[1.02]"
              : "border-border hover:border-primary/40 hover:bg-muted/70"
          }`}
        >
          <FileBox
            className={`w-8 h-8 mb-3 transition-all duration-300 ${
              isDragging
                ? "text-primary -translate-y-2"
                : "text-muted-foreground"
            }`}
          />
          <span className="text-xs text-foreground font-bold uppercase tracking-wide">
            Selecionar Arquivo
          </span>
          <span className="text-[10px] text-muted-foreground mt-1 text-center font-medium">
            Arraste e solte o Option File aqui
          </span>
        </div>
      )}

      {hasFiles && activeFile && (
        <div className="flex flex-col gap-2 relative z-10">
          <div
            className={`group flex items-center p-3 rounded-lg border ${
              activeFile.status === "error"
                ? "border-destructive/30 bg-destructive/5"
                : activeFile.status === "completed"
                  ? "border-primary/30 bg-primary/5"
                  : "border-border bg-muted/20"
            }`}
          >
            <div
              className={`mr-3 grid size-8 shrink-0 place-content-center rounded-md border border-border bg-muted ${activeFile.status === "error" ? "text-destructive" : "text-primary"}`}
            >
              {activeFile.status === "uploading" ? (
                <Loader2 className="size-4 animate-spin" />
              ) : activeFile.status === "completed" ? (
                <CheckCircle2 className="size-4" />
              ) : activeFile.status === "error" ? (
                <AlertTriangle className="size-4" />
              ) : (
                <FileBox className="size-4 text-muted-foreground" />
              )}
            </div>

            <div className="flex flex-col w-full">
              <div className="flex justify-between gap-2 items-center mb-1.5">
                <span
                  className={`text-xs font-semibold truncate max-w-[180px] ${activeFile.status === "error" ? "text-destructive" : "text-foreground"}`}
                >
                  {activeFile.name}
                </span>
                {activeFile.status !== "error" && !isAllCompleted && (
                  <span className="text-[10px] font-mono text-muted-foreground">
                    {Math.round(activeFile.progress)}%
                  </span>
                )}
                {isAllCompleted && (
                  <span className="text-[10px] font-bold text-primary uppercase tracking-widest">
                    Em Uso
                  </span>
                )}
              </div>

              {activeFile.status === "error" ? (
                <span className="text-[10px] text-destructive/80 font-medium leading-tight">
                  {activeFile.errorMessage}
                </span>
              ) : (
                <div
                  className={`h-1.5 w-full overflow-hidden rounded-full ${isAllCompleted ? "bg-primary/20" : "bg-muted"}`}
                >
                  <div
                    className="h-full bg-primary transition-all duration-300 ease-out"
                    style={{ width: `${activeFile.progress}%` }}
                  />
                </div>
              )}
            </div>

            {(activeFile.status === "error" ||
              activeFile.status === "idle") && (
              <button
                onClick={removeFile}
                title="Remover arquivo selecionado"
                className="ml-3 p-1.5 rounded-md text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
              >
                <X className="size-4" />
              </button>
            )}
          </div>
        </div>
      )}

      <div className="flex items-center justify-between mt-2 pt-4 border-t border-border relative z-10">
        <div className="flex items-center gap-1.5 text-muted-foreground">
          <History className="w-3.5 h-3.5" />
          <span className="text-[10px] font-bold uppercase tracking-wider">
            {isAllCompleted ? "Sincronizado" : "Aguardando ação"}
          </span>
        </div>

        {!isAllCompleted ? (
          <button
            onClick={startUpload}
            disabled={!hasFiles || isUploading || hasError}
            className="bg-primary text-primary-foreground disabled:opacity-50 disabled:cursor-not-allowed font-heading text-xs font-bold px-5 py-2 rounded-md hover:brightness-110 active:scale-95 transition-all shadow-sm uppercase tracking-wider flex items-center gap-1.5"
          >
            <UploadCloud className="w-3.5 h-3.5 stroke-[2.5]" />
            {isUploading ? "Processando..." : "Importar Dados"}
          </button>
        ) : (
          <button
            onClick={openPicker}
            className="bg-muted text-foreground border border-border hover:bg-muted/80 font-heading text-xs font-bold px-5 py-2 rounded-md active:scale-95 transition-all shadow-sm uppercase tracking-wider flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Trocar Arquivo
          </button>
        )}
      </div>
    </div>
  );
}
