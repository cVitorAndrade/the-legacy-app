"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type FocusEvent,
  type KeyboardEvent,
  type TouchEvent,
} from "react";
import { getNextCarouselIndex } from "./federation-catalog-utils";

const SWIPE_THRESHOLD_PX = 44;
const SWIPE_HORIZONTAL_DOMINANCE_RATIO = 1.2;

function subscribeReducedMotion(callback: () => void): () => void {
  if (typeof window === "undefined") {
    return () => undefined;
  }

  const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  mediaQuery.addEventListener("change", callback);
  return () => mediaQuery.removeEventListener("change", callback);
}

function getReducedMotionSnapshot(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function subscribeDocumentHidden(callback: () => void): () => void {
  if (typeof document === "undefined") {
    return () => undefined;
  }

  document.addEventListener("visibilitychange", callback);
  return () => document.removeEventListener("visibilitychange", callback);
}

function getDocumentHiddenSnapshot(): boolean {
  if (typeof document === "undefined") {
    return false;
  }
  return document.hidden;
}

function getServerFalseSnapshot(): boolean {
  return false;
}

export interface UseAutoplayCarouselOptions {
  total: number;
  intervalMs?: number;
}

export interface UseAutoplayCarouselReturn {
  activeIndex: number;
  cycleKey: number;
  intervalMs: number;
  isPaused: boolean;
  isUserPaused: boolean;
  prefersReducedMotion: boolean;
  manualAnnouncementIndex: number | null;
  goTo: (index: number) => void;
  goNext: () => void;
  goPrev: () => void;
  togglePause: () => void;
  containerProps: {
    tabIndex: number;
    onMouseEnter: () => void;
    onMouseLeave: () => void;
    onFocusCapture: () => void;
    onBlurCapture: (event: FocusEvent<HTMLElement>) => void;
    onKeyDown: (event: KeyboardEvent<HTMLElement>) => void;
    onTouchStart: (event: TouchEvent<HTMLElement>) => void;
    onTouchEnd: (event: TouchEvent<HTMLElement>) => void;
    onTouchCancel: () => void;
  };
}

export function useAutoplayCarousel({
  total,
  intervalMs = 6000,
}: UseAutoplayCarouselOptions): UseAutoplayCarouselReturn {
  const [rawActiveIndex, setRawActiveIndex] = useState(0);
  const [cycleKey, setCycleKey] = useState(0);
  const [manualPauseOverride, setManualPauseOverride] = useState<
    boolean | null
  >(null);
  const [isHovered, setIsHovered] = useState(false);
  const [isFocusWithin, setIsFocusWithin] = useState(false);
  const [manualAnnouncementIndex, setManualAnnouncementIndex] = useState<
    number | null
  >(null);

  const prefersReducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    getServerFalseSnapshot,
  );
  const isDocumentHidden = useSyncExternalStore(
    subscribeDocumentHidden,
    getDocumentHiddenSnapshot,
    getServerFalseSnapshot,
  );

  const activeIndex =
    total > 0 ? getNextCarouselIndex(rawActiveIndex, total, 0) : 0;
  const isUserPaused =
    manualPauseOverride !== null ? manualPauseOverride : prefersReducedMotion;
  const isPaused =
    total <= 1 || isUserPaused || isHovered || isFocusWithin || isDocumentHidden;

  const remainingMsRef = useRef(intervalMs);
  const startedAtRef = useRef<number | null>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const resetCycle = useCallback(() => {
    remainingMsRef.current = intervalMs;
    startedAtRef.current = null;
    setCycleKey((current) => current + 1);
  }, [intervalMs]);

  const goTo = useCallback(
    (index: number) => {
      if (total <= 0) {
        return;
      }
      const nextIndex = getNextCarouselIndex(index, total, 0);
      setRawActiveIndex(nextIndex);
      setManualAnnouncementIndex(nextIndex);
      resetCycle();
    },
    [resetCycle, total],
  );

  const goNext = useCallback(() => {
    if (total <= 1) {
      return;
    }
    const nextIndex = getNextCarouselIndex(activeIndex, total, 1);
    setRawActiveIndex(nextIndex);
    setManualAnnouncementIndex(nextIndex);
    resetCycle();
  }, [activeIndex, resetCycle, total]);

  const goPrev = useCallback(() => {
    if (total <= 1) {
      return;
    }
    const nextIndex = getNextCarouselIndex(activeIndex, total, -1);
    setRawActiveIndex(nextIndex);
    setManualAnnouncementIndex(nextIndex);
    resetCycle();
  }, [activeIndex, resetCycle, total]);

  const togglePause = useCallback(() => {
    setManualPauseOverride((current) => {
      const effectivePaused =
        current !== null ? current : prefersReducedMotion;
      return !effectivePaused;
    });
  }, [prefersReducedMotion]);

  useEffect(() => {
    if (isPaused || total <= 1) {
      return;
    }

    const clampedRemaining = Math.min(remainingMsRef.current, intervalMs);
    const delay = Math.max(50, clampedRemaining);
    remainingMsRef.current = clampedRemaining;
    startedAtRef.current = performance.now();

    const timerId = window.setTimeout(() => {
      remainingMsRef.current = intervalMs;
      startedAtRef.current = null;
      setManualAnnouncementIndex(null);
      setRawActiveIndex((current) => getNextCarouselIndex(current, total, 1));
      setCycleKey((current) => current + 1);
    }, delay);

    return () => {
      window.clearTimeout(timerId);
      if (startedAtRef.current !== null) {
        const elapsed = performance.now() - startedAtRef.current;
        remainingMsRef.current = Math.max(0, remainingMsRef.current - elapsed);
        startedAtRef.current = null;
      }
    };
  }, [activeIndex, cycleKey, intervalMs, isPaused, total]);

  const handleMouseEnter = useCallback(() => {
    setIsHovered(true);
  }, []);

  const handleMouseLeave = useCallback(() => {
    setIsHovered(false);
  }, []);

  const handleFocusCapture = useCallback(() => {
    setIsFocusWithin(true);
  }, []);

  const handleBlurCapture = useCallback((event: FocusEvent<HTMLElement>) => {
    const nextTarget = event.relatedTarget as Node | null;
    if (!event.currentTarget.contains(nextTarget)) {
      setIsFocusWithin(false);
    }
  }, []);

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLElement>) => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
        return;
      }

      if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") {
        return;
      }

      const targetElement = event.target as HTMLElement | null;
      const isInsideSlide = Boolean(
        targetElement?.closest('[data-carousel-slide="true"]'),
      );

      event.preventDefault();

      // Keep focus anchored on the carousel container when the currently focused
      // slide is about to become inert, avoiding a focus drop to document.body.
      if (isInsideSlide) {
        event.currentTarget.focus({ preventScroll: true });
      }

      if (event.key === "ArrowRight") {
        goNext();
      } else {
        goPrev();
      }
    },
    [goNext, goPrev],
  );

  const handleTouchStart = useCallback((event: TouchEvent<HTMLElement>) => {
    const firstTouch = event.touches[0];
    touchStartRef.current = firstTouch
      ? { x: firstTouch.clientX, y: firstTouch.clientY }
      : null;
  }, []);

  const handleTouchCancel = useCallback(() => {
    touchStartRef.current = null;
  }, []);

  const handleTouchEnd = useCallback(
    (event: TouchEvent<HTMLElement>) => {
      if (touchStartRef.current === null) {
        return;
      }

      const changedTouch = event.changedTouches[0];
      if (!changedTouch) {
        touchStartRef.current = null;
        return;
      }

      const deltaX = changedTouch.clientX - touchStartRef.current.x;
      const deltaY = changedTouch.clientY - touchStartRef.current.y;
      touchStartRef.current = null;

      const isHorizontalIntent =
        Math.abs(deltaX) >= SWIPE_THRESHOLD_PX &&
        Math.abs(deltaX) > Math.abs(deltaY) * SWIPE_HORIZONTAL_DOMINANCE_RATIO;

      if (isHorizontalIntent) {
        if (deltaX < 0) {
          goNext();
        } else {
          goPrev();
        }
      }
    },
    [goNext, goPrev],
  );

  return {
    activeIndex,
    cycleKey,
    intervalMs,
    isPaused,
    isUserPaused,
    prefersReducedMotion,
    manualAnnouncementIndex,
    goTo,
    goNext,
    goPrev,
    togglePause,
    containerProps: {
      tabIndex: -1,
      onMouseEnter: handleMouseEnter,
      onMouseLeave: handleMouseLeave,
      onFocusCapture: handleFocusCapture,
      onBlurCapture: handleBlurCapture,
      onKeyDown: handleKeyDown,
      onTouchStart: handleTouchStart,
      onTouchEnd: handleTouchEnd,
      onTouchCancel: handleTouchCancel,
    },
  };
}
