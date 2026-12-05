"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import {
  Sparkles,
  Clock,
  Play,
  ArrowRight,
  RefreshCw,
} from "lucide-react";
import type { GroupedTechNewsSource } from "@/types/tech_news";
import { fetchStudentTechNews } from "@/lib/api/tech_news";
import { useWatchedStories } from "@/hooks/useWatchedStories";
import { TechNewsSourceCircle } from "@/components/tech-news/TechNewsSourceCircle";
import { TechNewsStoryViewer } from "@/components/tech-news/TechNewsStoryViewer";

function getHoursRemaining(visibleUntil?: string | null): string {
  if (!visibleUntil) return "48h drop";
  const diffMs = new Date(visibleUntil).getTime() - Date.now();
  if (diffMs <= 0) return "Expiring soon";
  const hours = Math.floor(diffMs / (1000 * 60 * 60));
  const mins = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
  if (hours > 0) return `${hours}h left`;
  return `${mins}m left`;
}

function getRelativeTime(dateStr?: string | null): string {
  if (!dateStr) return "Just now";
  const diffMs = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diffMs / (1000 * 60));
  if (mins < 60) return `${Math.max(mins, 1)}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export default function TechNewsWidget() {
  const [sources, setSources] = useState<GroupedTechNewsSource[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const prefersReducedMotion = useReducedMotion();
  const { watchedIds } = useWatchedStories();

  // Story Viewer Modal State
  const [viewerOpen, setViewerOpen] = useState(false);
  const [viewerSourceIndex, setViewerSourceIndex] = useState(0);
  const [viewerStoryIndex, setViewerStoryIndex] = useState(0);

  const loadFeed = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await fetchStudentTechNews();
      setSources(data.sources || []);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to load tech stories";
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadFeed();
  }, [loadFeed]);

  // Open viewer at specific source & story
  const openStoryViewer = (sourceIdx: number, storyIdx: number = 0) => {
    setViewerSourceIndex(sourceIdx);
    setViewerStoryIndex(storyIdx);
    setViewerOpen(true);
  };

  // Sort sources with unwatched stories first to match FramerStory circle order
  const sortedSources = useMemo(() => {
    if (!sources || sources.length === 0) return [];
    return [...sources].sort((a, b) => {
      const aHasUnwatched = a.stories?.some((s) => !watchedIds.has(s.id)) ?? false;
      const bHasUnwatched = b.stories?.some((s) => !watchedIds.has(s.id)) ?? false;
      if (aHasUnwatched && !bHasUnwatched) return -1;
      if (!aHasUnwatched && bHasUnwatched) return 1;
      return (a.display_order ?? 0) - (b.display_order ?? 0);
    });
  }, [sources, watchedIds]);

  // Flatten all stories across sorted sources with matching index references
  const allStories = useMemo(() => {
    return sortedSources.flatMap((src, sourceIdx) =>
      (src.stories || []).map((story, storyIdx) => ({
        ...story,
        sourceIdx,
        storyIdx,
        parentSource: src,
      }))
    );
  }, [sortedSources]);

  const filteredStories = allStories;

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-12">
      {/* ── Stories Feed Grid (Uploaded Tech News Story Reels) ── */}
      <div>
        <div className="flex items-center justify-between mb-4 px-1">
          <div className="flex items-center gap-2">
            <h3 className="text-xs sm:text-sm font-extrabold uppercase tracking-wider text-slate-800 dark:text-white">
              Uploaded Tech Stories
            </h3>
            <span className="text-xs text-slate-400 font-medium">
              ({filteredStories.length} {filteredStories.length === 1 ? "story" : "stories"})
            </span>
          </div>
          <button
            onClick={loadFeed}
            title="Refresh stories feed"
            aria-label="Refresh stories feed"
            className="p-1.5 rounded-xl bg-slate-100 dark:bg-[#1D1D1D] hover:bg-slate-200 dark:hover:bg-white/10 border border-slate-200 dark:border-white/[0.08] text-slate-500 dark:text-neutral-300 transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? "animate-spin text-emerald-600 dark:text-[#D5FF38]" : ""}`} />
          </button>
        </div>

        {/* FramerStory Horizontal Source Rings Strip */}
        {!isLoading && !error && sortedSources.length > 0 && (
          <div className="mb-5 rounded-2xl bg-white dark:bg-[#1D1D1D] border border-slate-200/80 dark:border-white/[0.08] px-3 py-2.5 shadow-xs">
            <div className="sc-fs-no-scrollbar flex items-center gap-3.5 sm:gap-4 overflow-x-auto">
              {sortedSources.map((source, idx) => {
                const unwatchedCount = (source.stories || []).filter((s) => !watchedIds.has(s.id)).length;
                return (
                  <TechNewsSourceCircle
                    key={source.id}
                    source={source}
                    hasUnviewed={unwatchedCount > 0}
                    unwatchedCount={unwatchedCount}
                    onClick={() => openStoryViewer(idx, 0)}
                  />
                );
              })}
            </div>
          </div>
        )}

        {/* Loading Skeletons */}
        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="h-[340px] rounded-2xl bg-slate-100 dark:bg-[#1D1D1D] border border-slate-200 dark:border-white/[0.08] animate-pulse p-4 flex flex-col justify-between"
              >
                <div className="flex items-center gap-2">
                  <div className="w-9 h-9 rounded-full bg-slate-200 dark:bg-neutral-800" />
                  <div className="space-y-1">
                    <div className="w-20 h-3 rounded bg-slate-200 dark:bg-neutral-800" />
                    <div className="w-12 h-2 rounded bg-slate-200 dark:bg-neutral-800" />
                  </div>
                </div>
                <div className="space-y-2">
                  <div className="w-full h-4 rounded bg-slate-200 dark:bg-neutral-800" />
                  <div className="w-3/4 h-3 rounded bg-slate-200 dark:bg-neutral-800" />
                  <div className="w-1/2 h-3 rounded bg-slate-200 dark:bg-neutral-800" />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="p-6 rounded-2xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/20 text-center space-y-2">
            <p className="text-sm font-bold text-rose-600 dark:text-rose-300">
              Failed to load stories: {error}
            </p>
            <button
              onClick={loadFeed}
              className="px-4 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-bold hover:bg-rose-700 transition-colors cursor-pointer"
            >
              Retry
            </button>
          </div>
        ) : filteredStories.length === 0 ? (
          <div className="p-8 sm:p-12 rounded-2xl bg-white dark:bg-[#1D1D1D] border border-dashed border-slate-200 dark:border-white/[0.08] text-center">
            <div className="space-y-1 max-w-sm mx-auto">
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                No Active Stories Found
              </h4>
              <p className="text-xs text-slate-500 dark:text-neutral-400 leading-relaxed">
                Stories expire automatically after 48 hours. Check back soon when new stories are published by tech teams!
              </p>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5">
            {filteredStories.map((story, idx) => {
              const hoursLeft = getHoursRemaining(story.visible_until);
              const timeAgo = getRelativeTime(story.published_at || story.created_at);
              const publisher = story.parentSource;

              return (
                <motion.div
                  key={story.id}
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 12, scale: 0.96 }}
                  animate={prefersReducedMotion ? undefined : { opacity: 1, y: 0, scale: 1 }}
                  whileHover={prefersReducedMotion ? undefined : { y: -4, scale: 1.015 }}
                  whileTap={prefersReducedMotion ? undefined : { scale: 0.98 }}
                  transition={{
                    duration: 0.34,
                    delay: prefersReducedMotion ? 0 : Math.min(idx * 0.05, 0.3),
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  onClick={() => openStoryViewer(story.sourceIdx, story.storyIdx)}
                  className="group relative h-[360px] sm:h-[380px] rounded-2xl overflow-hidden bg-slate-900 dark:bg-[#1D1D1D] border border-slate-200/80 dark:border-white/[0.08] shadow-sm hover:shadow-2xl transition-shadow duration-300 flex flex-col justify-between cursor-pointer select-none"
                >
                  {/* Background Cover Image / FramerStory Motion Visual */}
                  <div className="absolute inset-0 z-0 overflow-hidden">
                    {story.cover_image_url ? (
                      <Image
                        src={story.cover_image_url}
                        alt={story.title || story.headline || "Cover"}
                        fill
                        style={prefersReducedMotion ? undefined : { animationDuration: "7s" }}
                        className="object-cover sc-fs-media-img group-hover:scale-105 transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]"
                        unoptimized
                      />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-[#121417] via-[#1D1D1D] to-[#0D1A12] flex items-center justify-center">
                        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-[#D5FF38]/15 via-emerald-500/10 to-transparent" />
                      </div>
                    )}
                    {/* Dark gradient scrim */}
                    <div className="absolute inset-0 bg-gradient-to-b from-black/75 via-black/35 to-black/95 group-hover:from-black/70 group-hover:to-black/90 transition-colors" />
                  </div>

                  {/* ── Top Header: Publisher Info & 48h Countdown Badge ── */}
                  <div className="relative z-10 p-3.5 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-full bg-[#1D1D1D] border border-white/25 p-0.5 overflow-hidden shadow-xs flex items-center justify-center shrink-0">
                        {publisher?.logo_url ? (
                          <Image
                            src={publisher.logo_url}
                            alt={publisher.name}
                            width={30}
                            height={30}
                            className="w-full h-full object-contain rounded-full"
                            unoptimized
                          />
                        ) : (
                          <span className="text-[10px] font-black text-[#D5FF38]">
                            {(publisher?.name || "SC").slice(0, 2).toUpperCase()}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-col">
                        <span className="text-xs font-bold text-white tracking-tight drop-shadow leading-tight">
                          {publisher?.name || story.source_name || "Tech News"}
                        </span>
                        <span className="text-[10px] text-zinc-300 font-medium leading-tight">
                          {timeAgo}
                        </span>
                      </div>
                    </div>

                    {/* 48h Countdown Pill */}
                    <span className="px-2 py-0.5 rounded-full bg-black/60 backdrop-blur-md border border-white/20 text-[#D5FF38] text-[10px] font-bold flex items-center gap-1 shrink-0 drop-shadow-sm">
                      <Clock className="w-2.5 h-2.5 text-[#D5FF38]" />
                      <span>{hoursLeft}</span>
                    </span>
                  </div>

                  {/* ── Center Hover Play Icon (FramerStory Frosted Ring) ── */}
                  <div className="relative z-10 flex items-center justify-center my-auto pointer-events-none">
                    <div className="sc-fs-icon-btn w-12 h-12 rounded-full bg-white/15 backdrop-blur-md border border-white/25 text-white flex items-center justify-center shadow-lg group-hover:scale-110 group-hover:!bg-[#D5FF38] group-hover:text-[#111315] group-hover:!border-[#D5FF38] transition-all duration-300">
                      <Play className="w-5 h-5 fill-current translate-x-0.5" />
                    </div>
                  </div>

                  {/* ── Bottom Content & CTAs ── */}
                  <div className="relative z-10 p-4 space-y-2.5 bg-gradient-to-t from-black/95 via-black/80 to-transparent pt-6">
                    <div className="flex items-center gap-1.5 text-[10px] font-bold text-[#D5FF38] uppercase tracking-wider">
                      <Sparkles className="w-3 h-3 text-[#D5FF38]" />
                      <span>48h Curated Story</span>
                    </div>

                    <h4 className="text-sm font-bold text-white tracking-tight leading-snug line-clamp-2 drop-shadow">
                      {story.title || story.headline}
                    </h4>

                    <p className="text-[11px] text-zinc-300 font-normal line-clamp-2 leading-relaxed">
                      {story.summary}
                    </p>

                    {/* Action Buttons */}
                    <div className="pt-1 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openStoryViewer(story.sourceIdx, story.storyIdx);
                        }}
                        className="relative overflow-hidden flex-1 py-1.5 px-3 rounded-full bg-white/14 hover:bg-[#D5FF38] text-white hover:text-[#111315] border border-white/20 hover:border-[#D5FF38] backdrop-blur-md text-[11px] font-bold flex items-center justify-center gap-1.5 shadow-sm transition-colors duration-200 cursor-pointer"
                      >
                        <div className="sc-fs-cta-shimmer" />
                        <Play className="relative z-10 w-3 h-3 fill-current" />
                        <span className="relative z-10">Watch Story</span>
                      </button>

                      <Link
                        href={`/tech-news/${story.id}`}
                        onClick={(e) => e.stopPropagation()}
                        title="Read full article"
                        aria-label={`Read full article: ${story.title || story.headline}`}
                        className="p-2 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-white text-[11px] font-medium flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>

      {/* ── Full-Screen Story Viewer Modal ── */}
      {viewerOpen && sortedSources.length > 0 && (
        <TechNewsStoryViewer
          sources={sortedSources}
          initialSourceIndex={viewerSourceIndex}
          initialStoryIndex={viewerStoryIndex}
          onClose={() => setViewerOpen(false)}
        />
      )}
    </div>
  );
}
