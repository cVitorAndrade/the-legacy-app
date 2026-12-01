"use client";

import { useId } from "react";
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from "lucide-react";
import { Button } from "@repo/ui/components/ui/button";
import { Label } from "@repo/ui/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@repo/ui/components/ui/select";
import { cn } from "@repo/ui/lib/utils";
import {
  FEDERATION_PAGE_SIZE_OPTIONS,
  getPaginationRange,
} from "./federation-catalog-utils";

const FOCUS_RING_CLASS =
  "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bento-card";

export interface FederationPaginationProps {
  currentPage: number;
  totalPages: number;
  pageSize: number;
  totalItems: number;
  startItem: number;
  endItem: number;
  hasPreviousPage: boolean;
  hasNextPage: boolean;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
}

export function FederationPagination({
  currentPage,
  totalPages,
  pageSize,
  totalItems,
  startItem,
  endItem,
  hasPreviousPage,
  hasNextPage,
  onPageChange,
  onPageSizeChange,
}: FederationPaginationProps) {
  const pageSizeSelectId = useId();
  const pageTokens = getPaginationRange(currentPage, totalPages);

  return (
    <nav
      aria-label="Paginação de federações"
      className="flex flex-col gap-3 rounded-lg border border-border/70 bg-bento-card px-4 py-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between"
    >
      {/* Range summary */}
      <p className="font-sans text-xs text-muted-foreground tabular-nums">
        {totalItems === 0 ? (
          "Nenhuma federação para exibir"
        ) : (
          <>
            Exibindo{" "}
            <span className="font-heading font-bold text-foreground">
              {startItem}–{endItem}
            </span>{" "}
            de{" "}
            <span className="font-heading font-bold text-foreground">
              {totalItems}
            </span>{" "}
            {totalItems === 1 ? "federação" : "federações"}
          </>
        )}
      </p>

      {/* Page navigation controls */}
      <div className="flex items-center justify-center gap-1.5">
        <Button
          type="button"
          variant="outline"
          size="icon"
          disabled={!hasPreviousPage}
          onClick={() => onPageChange(1)}
          aria-label="Ir para primeira página"
          className={cn(
            "hidden size-8 cursor-pointer border-border/70 bg-background/60 text-muted-foreground hover:border-foreground/30 hover:bg-card hover:text-foreground disabled:cursor-not-allowed sm:inline-flex",
            FOCUS_RING_CLASS,
          )}
        >
          <ChevronsLeft className="size-4" aria-hidden="true" />
        </Button>

        <Button
          type="button"
          variant="outline"
          size="icon"
          disabled={!hasPreviousPage}
          onClick={() => onPageChange(currentPage - 1)}
          aria-label="Página anterior"
          className={cn(
            "size-8 cursor-pointer border-border/70 bg-background/60 text-muted-foreground hover:border-foreground/30 hover:bg-card hover:text-foreground disabled:cursor-not-allowed",
            FOCUS_RING_CLASS,
          )}
        >
          <ChevronLeft className="size-4" aria-hidden="true" />
        </Button>

        {/* Compact indicator on mobile */}
        <span className="px-2 font-heading text-xs font-bold uppercase tracking-wider text-foreground tabular-nums sm:hidden">
          {currentPage} / {totalPages}
        </span>

        {/* Numbered buttons on tablet/desktop */}
        <div className="hidden items-center gap-1 sm:flex">
          {pageTokens.map((token) => {
            if (typeof token !== "number") {
              return (
                <span
                  key={token}
                  aria-hidden="true"
                  className="flex size-8 items-center justify-center font-heading text-xs font-bold text-muted-foreground select-none"
                >
                  …
                </span>
              );
            }

            const isActive = token === currentPage;

            return (
              <Button
                key={token}
                type="button"
                variant={isActive ? "default" : "outline"}
                size="icon"
                onClick={() => {
                  if (!isActive) {
                    onPageChange(token);
                  }
                }}
                aria-label={`Página ${token}`}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "size-8 cursor-pointer font-heading text-xs font-bold tabular-nums transition-colors motion-reduce:transition-none",
                  FOCUS_RING_CLASS,
                  isActive
                    ? "border-primary bg-primary text-primary-foreground shadow-[0_0_12px_color-mix(in_srgb,var(--primary)_26%,transparent)] hover:bg-primary/90 hover:text-primary-foreground"
                    : "border-border/70 bg-background/60 text-muted-foreground hover:border-foreground/30 hover:bg-card hover:text-foreground",
                )}
              >
                {token}
              </Button>
            );
          })}
        </div>

        <Button
          type="button"
          variant="outline"
          size="icon"
          disabled={!hasNextPage}
          onClick={() => onPageChange(currentPage + 1)}
          aria-label="Próxima página"
          className={cn(
            "size-8 cursor-pointer border-border/70 bg-background/60 text-muted-foreground hover:border-foreground/30 hover:bg-card hover:text-foreground disabled:cursor-not-allowed",
            FOCUS_RING_CLASS,
          )}
        >
          <ChevronRight className="size-4" aria-hidden="true" />
        </Button>

        <Button
          type="button"
          variant="outline"
          size="icon"
          disabled={!hasNextPage}
          onClick={() => onPageChange(totalPages)}
          aria-label="Ir para última página"
          className={cn(
            "hidden size-8 cursor-pointer border-border/70 bg-background/60 text-muted-foreground hover:border-foreground/30 hover:bg-card hover:text-foreground disabled:cursor-not-allowed sm:inline-flex",
            FOCUS_RING_CLASS,
          )}
        >
          <ChevronsRight className="size-4" aria-hidden="true" />
        </Button>
      </div>

      {/* Page size selector */}
      <div className="flex items-center justify-between gap-2 sm:justify-end">
        <Label
          htmlFor={pageSizeSelectId}
          className="font-heading text-[10px] font-bold uppercase tracking-widest text-muted-foreground"
        >
          Por página
        </Label>
        <Select
          value={String(pageSize)}
          onValueChange={(value) => onPageSizeChange(Number(value))}
        >
          <SelectTrigger
            id={pageSizeSelectId}
            aria-label="Federações por página"
            className="h-8 w-20 border-border/80 bg-card/75 font-heading text-xs font-bold tabular-nums"
          >
            <SelectValue placeholder={String(pageSize)} />
          </SelectTrigger>
          <SelectContent side="top">
            {FEDERATION_PAGE_SIZE_OPTIONS.map((option) => (
              <SelectItem key={option} value={String(option)}>
                {option}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </nav>
  );
}
