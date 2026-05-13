import { useCallback, useRef, useState } from "react";

export type UploadStatus = "idle" | "uploading" | "completed" | "error";

export interface UploadFile {
  id: string;
  file: File;
  name: string;
  progress: number;
  status: UploadStatus;
  errorMessage?: string;
}

export interface UploaderOptions {
  validator?: (file: File) => { isValid: boolean; errorMessage?: string };
}

export function useUploader(options?: UploaderOptions) {
  const [files, setFiles] = useState<UploadFile[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const addFiles = (newFiles: FileList | File[]) => {
    if (!newFiles || newFiles.length === 0) return;

    const newUploads: UploadFile[] = Array.from(newFiles).map((file) => {
      let isValid = true;
      let errorMessage = undefined;

      if (options?.validator) {
        const validation = options.validator(file);
        isValid = validation.isValid;
        errorMessage = validation.errorMessage;
      }

      return {
        id: Math.random().toString(36).substring(7),
        file,
        name: file.name,
        progress: 0,
        status: isValid ? "idle" : "error",
        errorMessage,
      };
    });

    setFiles((prevFiles) => [...prevFiles, ...newUploads]);
  };

  const removeFile = () => {
    setFiles([]);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const onDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const onDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      addFiles(e.dataTransfer.files);
    }
  }, []);

  const onFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      addFiles(e.target.files);
    }
    e.target.value = "";
  };

  const startUpload = () => {
    setFiles((prev) =>
      prev.map((f) =>
        f.status === "idle" ? { ...f, status: "uploading" } : f,
      ),
    );

    const interval = setInterval(() => {
      setFiles((prev) => {
        let allDone = true;
        const updated = prev.map((f) => {
          if (f.status === "uploading") {
            const newProgress = Math.min(f.progress + Math.random() * 15, 100);
            if (newProgress < 100) allDone = false;
            return {
              ...f,
              progress: newProgress,
              status: newProgress === 100 ? "completed" : "uploading",
            };
          }
          return f;
        });

        if (allDone) clearInterval(interval);
        return updated as UploadFile[];
      });
    }, 300);
  };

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
    openPicker: () => fileInputRef.current?.click(),
  };
}
