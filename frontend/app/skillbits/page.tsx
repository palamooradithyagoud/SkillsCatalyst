"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  Film,
  AlertCircle,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  SlidersHorizontal,
  RotateCcw,
} from "lucide-react";
import type { StudentSkillBit } from "@/types/skillbits";
import { fetchStudentSkillBits } from "@/lib/api/skillbits";
import SkillBitReelItem, {
  pauseAllInactiveContainerMedia,
  resolveClosestReelIndex,
  shouldMountReelPlayer,
} from "@/components/skillbits/SkillBitReelItem";

export default function SkillBitsPage() {
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const slideRefs = useRef<(HTMLDivElement | null)[]>([]);

  const [skillbits, setSkillbits] = useState<StudentSkillBit[]>([]);
  const [activeIndex, setActiveIndex] = useState<number>(0);
  const [isMuted, setIsMuted] = useState<boolean>(false); // Open with sound enabled; user can toggle mute anytime
  const [loading, setLoading] = useState<boolean>(true);
  const [loadingMore, setLoadingMore] = useState<boolean>(false);
  const [hasMore, setHasMore] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Discovery Filters
  const [selectedDifficulty, setSelectedDifficulty] = useState<string>("");
  const [selectedTopic, setSelectedTopic] = useState<string>("");

  const BATCH_SIZE = 10;
  const isFetchingMoreRef = useRef<boolean>(false);

  const handleAutoplayBlockedMuted = useCallback(() => {
    setIsMuted(true);
  }, []);

  // Return to previous page or fallback to /explore
  const handleBack = useCallback(() => {
    pauseAllInactiveContainerMedia(containerRef.current);
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
    } else {
      router.push("/explore");
    }
  }, [router]);

  const initialFeedQuery = useQuery({
    queryKey: ["skillbits-feed", selectedTopic.trim(), selectedDifficulty.trim()],
    queryFn: () =>
      fetchStudentSkillBits({
        topic: selectedTopic.trim() || undefined,
        difficulty: selectedDifficulty.trim() || undefined,
        limit: BATCH_SIZE,
        offset: 0,
      }),
    staleTime: 60 * 1000,
  });

  // Sync cached or freshly fetched initial batch into local infinite-scroll state
  useEffect(() => {
    if (initialFeedQuery.data) {
      const items = initialFeedQuery.data.items || [];
      setSkillbits(items);
      setHasMore(items.length >= BATCH_SIZE);
      setActiveIndex(0);
      setError(null);
      setLoading(false);
      if (containerRef.current) {
        containerRef.current.scrollTop = 0;
      }
    } else if (initialFeedQuery.isError) {
      const err = initialFeedQuery.error;
      const msg = err instanceof Error ? err.message : "Failed to load SkillBits.";
      setError(msg);
      setLoading(false);
    } else if (initialFeedQuery.isLoading) {
      setLoading(true);
    }
  }, [initialFeedQuery.data, initialFeedQuery.isError, initialFeedQuery.error, initialFeedQuery.isLoading]);

  // Manual reload for try-again button
  const reloadSkillBits = useCallback(() => {
    setError(null);
    setLoading(true);
    initialFeedQuery.refetch();
  }, [initialFeedQuery]);

  // Filter handlers
  const handleDifficultyChange = (diff: string) => {
    setSelectedDifficulty((prev) => (prev === diff ? "" : diff));
  };

  const handleClearFilters = () => {
    setSelectedTopic("");
    setSelectedDifficulty("");
  };

  // Infinite Scroll Pagination Fetch
  const loadMoreSkillBits = useCallback(() => {
    if (isFetchingMoreRef.current || !hasMore) return;
    isFetchingMoreRef.current = true;
    setLoadingMore(true);

    const offset = skillbits.length;
    fetchStudentSkillBits({
      topic: selectedTopic.trim() || undefined,
      difficulty: selectedDifficulty.trim() || undefined,
      limit: BATCH_SIZE,
      offset,
    })
      .then((res) => {
        const newItems = res.items || [];
        if (newItems.length > 0) {
          setSkillbits((prev) => {
            const existingIds = new Set(prev.map((b) => b.id));
            const uniqueNew = newItems.filter((b) => !existingIds.has(b.id));
            return [...prev, ...uniqueNew];
          });
        }
        setHasMore(newItems.length >= BATCH_SIZE);
      })
      .catch(() => {
        // Silently catch pagination error so current feed stays uninterrupted
      })
      .finally(() => {
        setLoadingMore(false);
        isFetchingMoreRef.current = false;
      });
  }, [hasMore, skillbits.length, selectedTopic, selectedDifficulty]);

  // Check if approaching end of loaded items to trigger pagination
  useEffect(() => {
    if (activeIndex >= skillbits.length - 2 && hasMore && !loadingMore && !isFetchingMoreRef.current) {
      loadMoreSkillBits();
    }
  }, [activeIndex, skillbits.length, hasMore, loadingMore, loadMoreSkillBits]);

  // Pause and mute every non-active video element in the scroll container whenever active slide changes
  useEffect(() => {
    const activeSkillBitId = skillbits[activeIndex]?.id;
    pauseAllInactiveContainerMedia(containerRef.current, activeSkillBitId);
  }, [activeIndex, skillbits]);

  // Pause all media when switching browser tabs, leaving page, or unmounting
  useEffect(() => {
    const pauseAll = () => {
      pauseAllInactiveContainerMedia(containerRef.current);
    };
    const handleVisibilityChange = () => {
      if (document.hidden) {
        pauseAll();
      }
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("pagehide", pauseAll);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("pagehide", pauseAll);
      pauseAll();
    };
  }, []);

  // IntersectionObserver + scroll settle sync to ensure only the settled centered slide is active
  useEffect(() => {
    const container = containerRef.current;
    if (!container || skillbits.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        let bestIdx: number | null = null;
        let bestRatio = 0;

        entries.forEach((entry) => {
          if (entry.isIntersecting && entry.intersectionRatio >= bestRatio) {
            const indexStr = (entry.target as HTMLElement).dataset.index;
            if (indexStr !== undefined) {
              const idx = parseInt(indexStr, 10);
              if (!isNaN(idx)) {
                bestRatio = entry.intersectionRatio;
                bestIdx = idx;
              }
            }
          }
        });

        if (bestIdx !== null) {
          const settledIdx = bestIdx;
          setActiveIndex((prev) => (prev === settledIdx ? prev : settledIdx));
        }
      },
      {
        root: container,
        threshold: [0.6, 0.85], // Pick clearly centered slide during snap scroll
      }
    );

    slideRefs.current.forEach((el) => {
      if (el) observer.observe(el);
    });

    let scrollSettleTimer: ReturnType<typeof setTimeout> | null = null;
    const syncNearestSlide = () => {
      const offsets = skillbits.map((_, i) => slideRefs.current[i]?.offsetTop ?? Number.NaN);
      const nearest = resolveClosestReelIndex(
        container.scrollTop,
        offsets,
        container.clientHeight
      );
      setActiveIndex((prev) => (prev === nearest ? prev : nearest));
    };

    const handleScroll = () => {
      if (scrollSettleTimer) {
        clearTimeout(scrollSettleTimer);
      }
      scrollSettleTimer = setTimeout(() => {
        scrollSettleTimer = null;
        syncNearestSlide();
      }, 90);
    };

    container.addEventListener("scroll", handleScroll, { passive: true });

    return () => {
      observer.disconnect();
      container.removeEventListener("scroll", handleScroll);
      if (scrollSettleTimer) {
        clearTimeout(scrollSettleTimer);
      }
    };
  }, [skillbits]);

  // Scroll to a specific index
  const scrollToIndex = useCallback((index: number) => {
    if (index < 0 || index >= skillbits.length) return;
    const targetEl = slideRefs.current[index];
    if (targetEl) {
      targetEl.scrollIntoView({ behavior: "smooth" });
    }
  }, [skillbits.length]);

  // Global Keyboard Navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }

      switch (e.key) {
        case "ArrowDown":
        case "PageDown":
          e.preventDefault();
          scrollToIndex(activeIndex + 1);
          break;
        case "ArrowUp":
        case "PageUp":
          e.preventDefault();
          scrollToIndex(activeIndex - 1);
          break;
        case "m":
        case "M":
          e.preventDefault();
          setIsMuted((prev) => !prev);
          break;
        case "Escape":
          e.preventDefault();
          handleBack();
          break;
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [activeIndex, scrollToIndex, handleBack]);

  const hasActiveFilters = Boolean(selectedTopic || selectedDifficulty);

  // ── LOADING STATE ─────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="h-[100dvh] w-full bg-white dark:bg-black flex flex-col items-center justify-center text-slate-900 dark:text-white space-y-4">
        <div className="relative">
          <div className="w-16 h-16 rounded-full border-2 border-white/20 border-t-white animate-spin" />
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="relative w-8 h-8 rounded-lg overflow-hidden">
              <Image
                src="/images/icons/skillbits-icon-tight.png"
                alt="SkillBits Mascot"
                fill
                sizes="32px"
                className="object-contain animate-pulse"
                priority
              />
            </div>
          </div>
        </div>
        <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 tracking-wider uppercase">
          Loading SkillBits...
        </p>
      </div>
    );
  }

  // ── ERROR STATE ───────────────────────────────────────────────────────────
  if (error) {
    return (
      <div className="h-[100dvh] w-full bg-white dark:bg-black flex flex-col items-center justify-center text-slate-900 dark:text-white p-6 space-y-4 text-center">
        <div className="p-4 bg-rose-500/10 border border-rose-500/20 rounded-full text-rose-500 dark:text-rose-400">
          <AlertCircle className="w-8 h-8" />
        </div>
        <div className="space-y-1">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">Unable to Load SkillBits</h2>
          <p className="text-xs text-slate-600 dark:text-slate-400 max-w-sm">{error}</p>
        </div>
        <div className="flex items-center gap-3 pt-2">
          <button
            onClick={() => reloadSkillBits()}
            className="flex items-center gap-2 px-4 py-2 bg-black/25 dark:bg-white/10 hover:bg-black/40 dark:hover:bg-white/20 backdrop-blur-xl border border-slate-300/60 dark:border-white/25 text-slate-900 dark:text-white text-xs font-semibold rounded-full shadow-[inset_0_1px_0_rgba(255,255,255,0.28)] transition-all"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Try Again
          </button>
          <button
            onClick={handleBack}
            className="px-4 py-2 bg-black/15 dark:bg-white/10 hover:bg-black/25 dark:hover:bg-white/20 backdrop-blur-xl border border-slate-300/60 dark:border-white/25 text-slate-800 dark:text-white text-xs font-semibold rounded-full shadow-[inset_0_1px_0_rgba(255,255,255,0.25)] transition-all"
          >
            Go Back
          </button>
        </div>
      </div>
    );
  }

  // ── EMPTY STATE ───────────────────────────────────────────────────────────
  if (skillbits.length === 0) {
    return (
      <div className="h-[100dvh] w-full bg-white dark:bg-black flex flex-col items-center justify-center text-slate-900 dark:text-white p-6 space-y-4 text-center">
        <div className="p-4 bg-black/10 dark:bg-white/10 backdrop-blur-xl border border-slate-300/60 dark:border-white/20 rounded-full text-slate-800 dark:text-white">
          {hasActiveFilters ? <SlidersHorizontal className="w-8 h-8" /> : <Film className="w-8 h-8" />}
        </div>
        <div className="space-y-1">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            {hasActiveFilters ? "No SkillBits Match Filters" : "No SkillBits Available Yet"}
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400 max-w-sm">
            {hasActiveFilters
              ? "We couldn't find any short-form lessons matching your current difficulty or topic filter."
              : "Our educators are transcoding fresh micro-learning reels. Check back soon for quick skill breakdowns!"}
          </p>
        </div>
        <div className="flex items-center gap-3 pt-2">
          {hasActiveFilters && (
            <button
              onClick={handleClearFilters}
              className="flex items-center gap-1.5 px-4 py-2 bg-black/25 dark:bg-white/10 hover:bg-black/40 dark:hover:bg-white/20 backdrop-blur-xl border border-slate-300/60 dark:border-white/25 text-slate-900 dark:text-white text-xs font-semibold rounded-full shadow-[inset_0_1px_0_rgba(255,255,255,0.28)] transition-all"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Clear Filters
            </button>
          )}
          <button
            onClick={handleBack}
            className="px-4 py-2 bg-black/15 dark:bg-white/10 hover:bg-black/25 dark:hover:bg-white/20 backdrop-blur-xl border border-slate-300/60 dark:border-white/25 text-slate-800 dark:text-white text-xs font-semibold rounded-full shadow-[inset_0_1px_0_rgba(255,255,255,0.25)] transition-all"
          >
            Return to Explore
          </button>
        </div>
      </div>
    );
  }

  // ── VERTICAL FEED ─────────────────────────────────────────────────────────
  return (
    <div className="relative w-full h-full bg-white dark:bg-black overflow-hidden flex items-center justify-center">
      {/* DESKTOP SIDE NAVIGATION HINTS */}
      <div className="hidden lg:flex fixed right-8 top-1/2 -translate-y-1/2 flex-col items-center gap-3 z-30">
        <button
          onClick={(e) => {
            e.stopPropagation();
            scrollToIndex(activeIndex - 1);
          }}
          disabled={activeIndex === 0}
          aria-label="Previous SkillBit"
          className="p-3 bg-black/20 dark:bg-white/10 hover:bg-black/35 dark:hover:bg-white/20 disabled:opacity-30 disabled:cursor-not-allowed border border-slate-300/60 dark:border-white/25 rounded-full text-slate-900 dark:text-white backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.28)] transition-all hover:scale-105"
        >
          <ChevronUp className="w-5 h-5" />
        </button>
        <span className="text-[11px] font-mono font-medium text-slate-600 dark:text-slate-400">
          {activeIndex + 1} / {skillbits.length}
        </span>
        <button
          onClick={(e) => {
            e.stopPropagation();
            scrollToIndex(activeIndex + 1);
          }}
          disabled={activeIndex === skillbits.length - 1}
          aria-label="Next SkillBit"
          className="p-3 bg-black/20 dark:bg-white/10 hover:bg-black/35 dark:hover:bg-white/20 disabled:opacity-30 disabled:cursor-not-allowed border border-slate-300/60 dark:border-white/25 rounded-full text-slate-900 dark:text-white backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.28)] transition-all hover:scale-105"
        >
          <ChevronDown className="w-5 h-5" />
        </button>
      </div>

      {/* FULL-SCREEN VERTICAL SNAP CONTAINER */}
      <div
        ref={containerRef}
        className="w-full h-full overflow-y-scroll snap-y snap-mandatory scroll-smooth no-scrollbar"
        style={{
          scrollbarWidth: "none",
          msOverflowStyle: "none",
        }}
      >
        {skillbits.map((bit, index) => (
          <div
            key={bit.id}
            data-index={index}
            ref={(el) => {
              slideRefs.current[index] = el;
            }}
            className="w-full h-full snap-start"
          >
            <SkillBitReelItem
              skillbit={bit}
              isActive={index === activeIndex}
              isNext={index === activeIndex + 1}
              shouldMount={shouldMountReelPlayer(index, activeIndex)}
              isMuted={isMuted}
              onToggleMute={() => setIsMuted((prev) => !prev)}
              onAutoplayBlockedMuted={handleAutoplayBlockedMuted}
              onBack={handleBack}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
