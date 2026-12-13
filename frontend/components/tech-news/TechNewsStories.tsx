"use client";

import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { GroupedTechNewsSource } from "@/types/tech_news";
import { useStudentTechNews } from "@/hooks/useStudentTechNews";
import { useWatchedStories } from "@/hooks/useWatchedStories";
import { TechNewsSourceCircle } from "./TechNewsSourceCircle";
import { TechNewsStoryViewer } from "./TechNewsStoryViewer";

interface TechNewsStoriesProps {
  className?: string;
}

export const TechNewsStories: React.FC<TechNewsStoriesProps> = ({ className = "" }) => {
  const { data, isLoading, error: queryError, refetch } = useStudentTechNews();
  const sources = data?.sources || [];
  const error = queryError ? (queryError instanceof Error ? queryError.message : "Failed to load stories feed") : null;
  const { watchedIds } = useWatchedStories();

  // Viewer Modal State
  const [viewerOpen, setViewerOpen] = useState(false);
  const [selectedSourceIndex, setSelectedSourceIndex] = useState(0);
  const [viewerSources, setViewerSources] = useState<GroupedTechNewsSource[]>([]);

  // Sort sources: unwatched sources come first, completely watched sources move to the end
  const sortedSources = useMemo(() => {
    if (!sources || sources.length === 0) return [];

    return [...sources].sort((a, b) => {
      const aHasUnwatched = a.stories?.some((s) => !watchedIds.has(s.id)) ?? false;
      const bHasUnwatched = b.stories?.some((s) => !watchedIds.has(s.id)) ?? false;

      // Unwatched sources come first (-1), watched sources go to last (+1)
      if (aHasUnwatched && !bHasUnwatched) return -1;
      if (!aHasUnwatched && bHasUnwatched) return 1;

      // Secondary sorting: keep consistent display order
      return (a.display_order ?? 0) - (b.display_order ?? 0);
    });
  }, [sources, watchedIds]);

  // Scroll Container Ref
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const loadFeed = useCallback(async () => {
    await refetch();
  }, [refetch]);

  useEffect(() => {
    // Proactively unlock body overflow if previously stuck
    if (typeof document !== "undefined" && document.body.style.overflow === "hidden") {
      document.body.style.overflow = "";
    }
  }, []);

  // Check scroll position for chevrons
  const updateScrollButtons = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 5);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 5);
  }, []);

  useEffect(() => {
    updateScrollButtons();
    const el = scrollContainerRef.current;
    if (el) {
      el.addEventListener("scroll", updateScrollButtons, { passive: true });
      window.addEventListener("resize", updateScrollButtons);
      return () => {
        el.removeEventListener("scroll", updateScrollButtons);
        window.removeEventListener("resize", updateScrollButtons);
      };
    }
  }, [sortedSources, updateScrollButtons]);

  const scrollBy = (offset: number) => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollBy({ left: offset, behavior: "smooth" });
    }
  };

  const openViewerForSource = (index: number) => {
    setSelectedSourceIndex(index);
    setViewerSources(sortedSources);
    setViewerOpen(true);
  };

  return (
    <section
      aria-label="TechNews"
      className={`w-full pt-0.5 relative group/tray ${className}`}
    >
      {/* ── Section Header Directly On Canvas: Left Accent + "TechNews" + "view all >" ── */}
      <div className="flex items-center justify-between mb-3 px-0.5">
        <div className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className="w-[3.5px] h-4 rounded-full bg-[#D5FF38] shrink-0"
          />
          <h3 className="text-xs sm:text-[13px] font-extrabold tracking-tight text-slate-900 dark:text-white">
            TechNews
          </h3>
        </div>

        <Link
          href="/tech-news"
          className="inline-flex items-center gap-0.5 text-[11px] sm:text-xs font-medium text-slate-500 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-[#D5FF38] transition-colors"
        >
          <span>view all</span>
          <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
        </Link>
      </div>

      {/* ── Content: Cardless Direct Horizontal Circular Strip ── */}
      {isLoading ? (
        <div className="flex items-center gap-3.5 sm:gap-4 overflow-hidden py-1 px-0.5">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="flex flex-col items-center gap-1.5 shrink-0 animate-pulse">
              <div className="w-[54px] h-[54px] sm:w-[60px] sm:h-[60px] rounded-full bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10" />
              <div className="w-10 h-2 rounded bg-slate-100 dark:bg-white/5" />
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="py-2.5 px-3 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/20 text-rose-600 dark:text-rose-300 text-xs flex items-center justify-between">
          <span>Failed to load tech stories: {error}</span>
          <button
            onClick={loadFeed}
            className="text-xs font-semibold underline hover:text-rose-800 dark:hover:text-white ml-2 cursor-pointer"
          >
            Retry
          </button>
        </div>
      ) : sortedSources.length === 0 ? null : (
        <div className="relative">
          {/* Left scroll chevron */}
          {canScrollLeft && (
            <button
              onClick={() => scrollBy(-180)}
              aria-label="Scroll left"
              className="absolute -left-2 top-[27px] -translate-y-1/2 z-10 w-6 h-6 rounded-full bg-white dark:bg-[#1D1D1D] border border-slate-200 dark:border-white/15 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/20 flex items-center justify-center shadow-md transition-all cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
          )}

          {/* Direct Cardless Horizontal Tray */}
          <div
            ref={scrollContainerRef}
            className="flex items-start gap-3.5 sm:gap-5 overflow-x-auto py-1 px-0.5 no-scrollbar scroll-smooth"
            style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
          >
            {sortedSources.map((src, idx) => {
              const unwatchedStories = src.stories?.filter((s) => !watchedIds.has(s.id)) || [];
              const hasUnviewed = unwatchedStories.length > 0;
              return (
                <TechNewsSourceCircle
                  key={src.id}
                  source={src}
                  size="lg"
                  hasUnviewed={hasUnviewed}
                  unwatchedCount={unwatchedStories.length}
                  onClick={() => openViewerForSource(idx)}
                />
              );
            })}
          </div>

          {/* Right scroll chevron */}
          {canScrollRight && (
            <button
              onClick={() => scrollBy(180)}
              aria-label="Scroll right"
              className="absolute -right-2 top-[27px] -translate-y-1/2 z-10 w-6 h-6 rounded-full bg-white dark:bg-[#1D1D1D] border border-slate-200 dark:border-white/15 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/20 flex items-center justify-center shadow-md transition-all cursor-pointer"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}

      {/* ── Story Viewer Fullscreen Modal ── */}
      {viewerOpen && sortedSources.length > 0 && (
        <TechNewsStoryViewer
          sources={viewerSources.length > 0 ? viewerSources : sortedSources}
          initialSourceIndex={selectedSourceIndex}
          onClose={() => setViewerOpen(false)}
        />
      )}
    </section>
  );
};
