import { useCallback, useEffect, useRef, useState } from "react";

export type UploadStatus = "idle" | "uploading" | "completed" | "error";

export interface UploadFile {
  id: string;
  file: File;
  name: string;
  size: number;
  progress: number;
  status: UploadStatus;
  errorMessage?: string;
}

export interface UploaderOptions {
  multiple?: boolean;
  validator?: (file: File) => { isValid: boolean; errorMessage?: string };
}

export function useUploader(options?: UploaderOptions) {
  const multiple = options?.multiple ?? true;
  const [files, setFiles] = useState<UploadFile[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const validatorRef = useRef(options?.validator);
  const fileCounterRef = useRef(1);

  useEffect(() => {
    validatorRef.current = options?.validator;
  }, [options?.validator]);

  const clearUploadInterval = useCallback(() => {
    if (intervalRef.current !== null) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearUploadInterval();
    };
  }, [clearUploadInterval]);

  const addFiles = useCallback(
    (newFiles: FileList | File[]) => {
      if (!newFiles || newFiles.length === 0) return;

      const sourceFiles = multiple
        ? Array.from(newFiles)
        : Array.from(newFiles).slice(0, 1);

      if (!multiple) {
        clearUploadInterval();
      }

      const newUploads: UploadFile[] = sourceFiles.map((file) => {
        let isValid = true;
        let errorMessage: string | undefined = undefined;

        if (validatorRef.current) {
          const validation = validatorRef.current(file);
          isValid = validation.isValid;
          errorMessage = validation.errorMessage;
        }

        return {
          id: `upload-${fileCounterRef.current++}`,
          file,
          name: file.name,
          size: file.size,
          progress: 0,
          status: isValid ? "idle" : "error",
          errorMessage,
        };
      });

      setFiles((prevFiles) =>
        multiple ? [...prevFiles, ...newUploads] : newUploads,
      );
    },
    [clearUploadInterval, multiple],
  );

  const removeFile = useCallback(() => {
    clearUploadInterval();
    setFiles([]);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }, [clearUploadInterval]);

  const onDragOver = useCallback((e: React.DragEvent) => {
    if (!Array.from(e.dataTransfer.types).includes("Files")) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "copy";
    setIsDragging(true);
  }, []);

  const onDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const onDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
        addFiles(e.dataTransfer.files);
      }
    },
    [addFiles],
  );

  const onFileInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      if (e.target.files && e.target.files.length > 0) {
        addFiles(e.target.files);
      }
      e.target.value = "";
    },
    [addFiles],
  );

  const startUpload = useCallback(() => {
    clearUploadInterval();

    setFiles((prev) =>
      prev.map((f) =>
        f.status === "idle" ? { ...f, status: "uploading" } : f,
      ),
    );

    intervalRef.current = setInterval(() => {
      setFiles((prev) => {
        let allDone = true;
        const updated: UploadFile[] = prev.map((f) => {
          if (f.status === "uploading") {
            const newProgress = Math.min(f.progress + 18, 100);
            if (newProgress < 100) allDone = false;
            return {
              ...f,
              progress: newProgress,
              status: newProgress === 100 ? "completed" : "uploading",
            };
          }
          return f;
        });

        if (allDone) {
          clearUploadInterval();
        }
        return updated;
      });
    }, 300);
  }, [clearUploadInterval]);

  const openPicker = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  return {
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
  };
}
