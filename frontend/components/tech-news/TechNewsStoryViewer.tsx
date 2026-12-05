"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import {
  X,
  ChevronLeft,
  ChevronRight,
  Clock,
  Pause,
  Play,
  Heart,
  ArrowUpRight,
} from "lucide-react";
import type { GroupedTechNewsSource, TechNewsStory } from "@/types/tech_news";
import { useWatchedStories } from "@/hooks/useWatchedStories";

interface TechNewsStoryViewerProps {
  sources: GroupedTechNewsSource[];
  initialSourceIndex: number;
  initialStoryIndex?: number;
  onClose: () => void;
}

const SLIDE_DURATION_MS = 12000;
const HOLD_TO_PAUSE_MS = 200;
const FRAMER_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

function getHoursRemaining(visibleUntil?: string | null): string {
  if (!visibleUntil) return "48h window";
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

export const TechNewsStoryViewer: React.FC<TechNewsStoryViewerProps> = ({
  sources,
  initialSourceIndex,
  initialStoryIndex = 0,
  onClose,
}) => {
  const router = useRouter();
  const shouldReduceMotion = useReducedMotion();
  const { markStoryAsWatched } = useWatchedStories();

  const [mounted, setMounted] = useState(false);
  const [sourceIdx, setSourceIdx] = useState(initialSourceIndex);
  const [storyIdx, setStoryIdx] = useState(initialStoryIndex);
  const [isManualPaused, setIsManualPaused] = useState(false);
  const [isHolding, setIsHolding] = useState(false);
  const [likedIds, setLikedIds] = useState<Record<string, boolean>>({});
  const [mediaLoaded, setMediaLoaded] = useState(false);
  const [bgLoaded, setBgLoaded] = useState(false);
  const [coverError, setCoverError] = useState(false);
  const [logoError, setLogoError] = useState(false);

  const isManualPausedRef = useRef(false);
  const isHoldingRef = useRef(false);
  const holdActivatedRef = useRef(false);
  const holdTimeoutRef = useRef<number | null>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const barsRef = useRef<(HTMLDivElement | null)[]>([]);
  const rafRef = useRef<number | null>(null);
  const startTimeRef = useRef(0);
  const pausedAtRef = useRef(0);
  const heartWrapRef = useRef<HTMLSpanElement>(null);
  const touchStartY = useRef<number>(0);
  const touchStartX = useRef<number>(0);

  useEffect(() => {
    isManualPausedRef.current = isManualPaused;
  }, [isManualPaused]);

  useEffect(() => {
    setMounted(true);
    if (typeof document !== "undefined") {
      document.body.style.overflow = "hidden";
      document.body.setAttribute("data-hide-bottombar", "true");
      document.body.setAttribute("data-hide-appbars", "true");
    }
    return () => {
      setMounted(false);
      if (typeof document !== "undefined") {
        document.body.style.overflow = "";
        document.body.removeAttribute("data-hide-bottombar");
        document.body.removeAttribute("data-hide-appbars");
      }
    };
  }, []);

  const currentSource: GroupedTechNewsSource | undefined =
    sources[Math.max(0, Math.min(sources.length - 1, sourceIdx))];
  const stories: TechNewsStory[] = currentSource?.stories || [];
  const currentStory: TechNewsStory | undefined =
    stories[Math.max(0, Math.min(stories.length - 1, storyIdx))];

  const currentCoverUrl = !coverError ? currentStory?.cover_image_url || "" : "";
  const isLiked = currentStory ? Boolean(likedIds[currentStory.id]) : false;

  // Mark viewed & reset per-slide transition states
  useEffect(() => {
    setMediaLoaded(false);
    if (currentStory?.id) {
      markStoryAsWatched(currentStory.id);
    }
  }, [currentStory?.id, storyIdx, sourceIdx, markStoryAsWatched]);

  // Preload active ambient background & next slide artwork seamlessly
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!currentCoverUrl) {
      setBgLoaded(true);
      setMediaLoaded(true);
    } else {
      setBgLoaded(false);
      const bgImg = new window.Image();
      bgImg.decoding = "async";
      bgImg.onload = () => setBgLoaded(true);
      bgImg.onerror = () => setBgLoaded(true);
      bgImg.src = currentCoverUrl;
    }

    const nextInSource = stories[storyIdx + 1]?.cover_image_url;
    const nextChannelCover = sources[sourceIdx + 1]?.stories?.[0]?.cover_image_url;
    for (const preloadUrl of [nextInSource, nextChannelCover]) {
      if (preloadUrl) {
        const pre = new window.Image();
        pre.decoding = "async";
        pre.src = preloadUrl;
      }
    }
  }, [currentCoverUrl, stories, storyIdx, sources, sourceIdx]);

  const stopRaf = useCallback(() => {
    if (rafRef.current != null && typeof window !== "undefined") {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const updateBarsImmediate = useCallback(
    (progress01: number) => {
      for (let i = 0; i < stories.length; i++) {
        const el = barsRef.current[i];
        if (!el) continue;
        let width = 0;
        if (i < storyIdx) width = 100;
        else if (i === storyIdx) width = Math.max(0, Math.min(100, progress01 * 100));
        el.style.width = `${width}%`;
      }
    },
    [stories.length, storyIdx]
  );

  const handleRedirectToNews = useCallback(() => {
    if (!currentStory?.id) return;
    stopRaf();
    markStoryAsWatched(currentStory.id);
    onClose();
    router.push(`/tech-news/${currentStory.id}`);
  }, [currentStory?.id, markStoryAsWatched, onClose, router, stopRaf]);

  const handleNext = useCallback(() => {
    stopRaf();
    const currentBar = barsRef.current[storyIdx];
    if (currentBar) currentBar.style.width = "100%";

    setIsManualPaused(false);
    if (currentStory?.id) {
      markStoryAsWatched(currentStory.id);
    }
    if (storyIdx + 1 < stories.length) {
      setStoryIdx((prev) => prev + 1);
      setCoverError(false);
    } else if (sourceIdx + 1 < sources.length) {
      setSourceIdx((prev) => prev + 1);
      setStoryIdx(0);
      setCoverError(false);
      setLogoError(false);
    } else {
      onClose();
    }
  }, [
    currentStory?.id,
    markStoryAsWatched,
    onClose,
    sourceIdx,
    sources.length,
    stopRaf,
    stories.length,
    storyIdx,
  ]);

  const handlePrev = useCallback(() => {
    stopRaf();
    const currentBar = barsRef.current[storyIdx];
    if (currentBar) currentBar.style.width = "0%";

    setIsManualPaused(false);
    if (storyIdx > 0) {
      setStoryIdx((prev) => prev - 1);
      setCoverError(false);
    } else if (sourceIdx > 0) {
      const prevSource = sources[sourceIdx - 1];
      const prevStoriesCount = prevSource?.stories?.length || 1;
      setSourceIdx((prev) => prev - 1);
      setStoryIdx(prevStoriesCount - 1);
      setCoverError(false);
      setLogoError(false);
    } else {
      startTimeRef.current = Date.now();
      pausedAtRef.current = 0;
      updateBarsImmediate(0);
    }
  }, [sourceIdx, sources, stopRaf, storyIdx, updateBarsImmediate]);

  // 60fps RAF segmented story progress timer
  useEffect(() => {
    if (!mounted || !currentStory || typeof window === "undefined") {
      stopRaf();
      return;
    }

    holdActivatedRef.current = false;
    isHoldingRef.current = false;
    pausedAtRef.current = 0;
    startTimeRef.current = Date.now();
    updateBarsImmediate(0);

    const tick = () => {
      if (isHoldingRef.current || isManualPausedRef.current) {
        if (pausedAtRef.current === 0) pausedAtRef.current = Date.now();
        rafRef.current = window.requestAnimationFrame(tick);
        return;
      }
      if (pausedAtRef.current > 0) {
        startTimeRef.current += Date.now() - pausedAtRef.current;
        pausedAtRef.current = 0;
      }
      const progress = Math.min(1, (Date.now() - startTimeRef.current) / SLIDE_DURATION_MS);
      updateBarsImmediate(progress);
      if (progress >= 1) {
        handleNext();
        return;
      }
      rafRef.current = window.requestAnimationFrame(tick);
    };

    rafRef.current = window.requestAnimationFrame(tick);
    return () => {
      stopRaf();
      if (holdTimeoutRef.current !== null) {
        window.clearTimeout(holdTimeoutRef.current);
        holdTimeoutRef.current = null;
      }
    };
  }, [mounted, currentStory, storyIdx, sourceIdx, handleNext, stopRaf, updateBarsImmediate]);

  // Keyboard accessibility: Escape, Left, Right, Up, Space
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      } else if (e.key === "ArrowRight") {
        handleNext();
      } else if (e.key === "ArrowLeft") {
        handlePrev();
      } else if (e.key === "ArrowUp") {
        handleRedirectToNews();
      } else if (e.key === " ") {
        e.preventDefault();
        setIsManualPaused((p) => !p);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleNext, handlePrev, handleRedirectToNews, onClose]);

  const handleHoldStart = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    touchStartY.current = e.clientY;
    touchStartX.current = e.clientX;
    isHoldingRef.current = true;
    holdActivatedRef.current = false;
    setIsHolding(true);

    if (holdTimeoutRef.current !== null) {
      window.clearTimeout(holdTimeoutRef.current);
    }
    holdTimeoutRef.current = window.setTimeout(() => {
      holdActivatedRef.current = true;
      if (cardRef.current && !shouldReduceMotion) {
        cardRef.current.style.transition = "transform 0.18s cubic-bezier(0.16, 1, 0.3, 1)";
        cardRef.current.style.transform = "scale(0.98)";
      }
    }, HOLD_TO_PAUSE_MS);
  };

  const handleHoldEnd = (e: React.PointerEvent<HTMLDivElement>, isRightZone: boolean) => {
    e.stopPropagation();
    if (holdTimeoutRef.current !== null) {
      window.clearTimeout(holdTimeoutRef.current);
      holdTimeoutRef.current = null;
    }
    if (cardRef.current) {
      cardRef.current.style.transition = "transform 0.18s cubic-bezier(0.16, 1, 0.3, 1)";
      cardRef.current.style.transform = "scale(1)";
    }

    const diffY = e.clientY - touchStartY.current;
    const diffX = e.clientX - touchStartX.current;
    const wasHoldPause = holdActivatedRef.current;

    isHoldingRef.current = false;
    holdActivatedRef.current = false;
    setIsHolding(false);

    // Dominant vertical swipe gesture (up -> read briefing, down -> dismiss)
    if (Math.abs(diffY) > Math.abs(diffX) && Math.abs(diffY) > 50) {
      if (diffY < -50) {
        handleRedirectToNews();
        return;
      }
      if (diffY > 80) {
        onClose();
        return;
      }
    }

    if (!wasHoldPause && !isManualPaused) {
      if (isRightZone) handleNext();
      else handlePrev();
    }
  };

  const handleLikeToggle = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!currentStory) return;
    const nextLiked = !isLiked;
    setLikedIds((prev) => ({ ...prev, [currentStory.id]: nextLiked }));
    if (nextLiked && heartWrapRef.current) {
      heartWrapRef.current.classList.remove("sc-fs-heart-burst");
      void heartWrapRef.current.offsetWidth;
      heartWrapRef.current.classList.add("sc-fs-heart-burst");
    }
  };

  if (!mounted || !currentSource || !currentStory) {
    return null;
  }

  const hoursRemaining = getHoursRemaining(currentStory.visible_until);
  const timeAgo = getRelativeTime(currentStory.published_at || currentStory.created_at);
  const slideDurationSec = SLIDE_DURATION_MS / 1000;

  return createPortal(
    <AnimatePresence>
      <motion.div
        ref={overlayRef}
        role="dialog"
        aria-modal="true"
        aria-label={`${currentSource.name} Tech News Story`}
        initial={shouldReduceMotion ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.28, ease: FRAMER_EASE }}
        onMouseDown={(e) => {
          if (e.target === overlayRef.current) onClose();
        }}
        className="fixed inset-0 z-[99999] flex items-center justify-center md:p-5 select-none bg-black/80"
      >
        {/* Ambient Blurred Backdrop synced to active cover */}
        {currentCoverUrl ? (
          <motion.div
            key={`bg-${currentStory.id}`}
            aria-hidden="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: bgLoaded ? 1 : 0 }}
            transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.45, ease: FRAMER_EASE }}
            className="absolute inset-0 bg-cover bg-center scale-110 blur-[28px] pointer-events-none"
            style={{ backgroundImage: `url(${currentCoverUrl})` }}
          />
        ) : null}
        <div aria-hidden="true" className="absolute inset-0 bg-black/55 pointer-events-none" />

        {/* Desktop Side Chevron Controls (.sc-fs-nav) */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            handlePrev();
          }}
          disabled={sourceIdx === 0 && storyIdx === 0}
          aria-label="Previous story"
          className="sc-fs-nav sc-fs-nav-left disabled:opacity-25 disabled:cursor-not-allowed"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            handleNext();
          }}
          aria-label="Next story"
          className="sc-fs-nav sc-fs-nav-right"
        >
          <ChevronRight className="w-5 h-5" />
        </button>

        {/* FramerStory Phone / Card Surface */}
        <motion.div
          ref={cardRef}
          initial={shouldReduceMotion ? false : { scale: 0.95, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={shouldReduceMotion ? { opacity: 0 } : { scale: 0.95, opacity: 0 }}
          transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.32, ease: FRAMER_EASE }}
          onClick={(e) => e.stopPropagation()}
          className="relative w-full h-full md:max-w-[400px] md:h-[92vh] md:max-h-[740px] rounded-none md:rounded-[32px] overflow-hidden bg-[#0B0D11] shadow-[0_28px_90px_rgba(0,0,0,0.72)] ring-1 ring-white/15 flex flex-col justify-between"
        >
          {/* Edge-to-Edge Media Layer with Ken Burns Zoom + Fade */}
          <div className="absolute inset-0 z-0 bg-[#07080B] overflow-hidden">
            {currentCoverUrl ? (
              <motion.div
                key={`media-${currentStory.id}`}
                initial={shouldReduceMotion ? false : { opacity: 0 }}
                animate={{ opacity: mediaLoaded ? 1 : 0 }}
                transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.35, ease: FRAMER_EASE }}
                className="w-full h-full relative"
              >
                <Image
                  src={currentCoverUrl}
                  alt={currentStory.title || currentStory.headline || "Story Cover"}
                  fill
                  priority
                  unoptimized
                  onLoad={() => setMediaLoaded(true)}
                  onError={() => {
                    setCoverError(true);
                    setMediaLoaded(true);
                  }}
                  className="sc-fs-media-img object-cover"
                  style={
                    shouldReduceMotion
                      ? { animationName: "none" }
                      : {
                          animationDuration: `${slideDurationSec}s`,
                          animationPlayState: isManualPaused || isHolding ? "paused" : "running",
                        }
                  }
                />
              </motion.div>
            ) : (
              <div className="w-full h-full bg-[linear-gradient(145deg,#14171D_0%,#0B0D11_100%)]" />
            )}
          </div>

          {/* FramerStory Top & Bottom Vignette Scrims */}
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-black/70 via-black/25 to-transparent pointer-events-none z-10"
          />
          <div
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 h-64 bg-gradient-to-t from-black/90 via-black/45 to-transparent pointer-events-none z-10"
          />

          {/* Top 60fps Segmented Progress + Publisher Header */}
          <div className="relative z-20 px-4 pt-3.5 pb-2 flex flex-col gap-3 pointer-events-auto">
            <div
              role="progressbar"
              aria-label={`Story ${storyIdx + 1} of ${stories.length}`}
              className="flex gap-1.5 h-1 w-full"
            >
              {stories.map((slide, i) => (
                <div key={slide.id || i} className="flex-1 bg-white/25 rounded-full overflow-hidden">
                  <div
                    ref={(el) => {
                      barsRef.current[i] = el;
                    }}
                    className="h-full bg-[#D5FF38] rounded-full shadow-[0_0_8px_rgba(213,255,56,0.45)]"
                    style={{ width: i < storyIdx ? "100%" : "0%" }}
                  />
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="relative w-9 h-9 rounded-full overflow-hidden border border-white/20 bg-white/15 backdrop-blur-md flex items-center justify-center shrink-0">
                  {currentSource.logo_url && !logoError ? (
                    <Image
                      src={currentSource.logo_url}
                      alt={currentSource.name}
                      width={36}
                      height={36}
                      onError={() => setLogoError(true)}
                      className="w-full h-full object-contain rounded-full bg-white p-0.5"
                      unoptimized
                    />
                  ) : (
                    <span className="text-[11px] font-black text-white">
                      {currentSource.name.slice(0, 2).toUpperCase()}
                    </span>
                  )}
                </div>

                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[14px] font-bold text-white tracking-tight truncate drop-shadow">
                      {currentSource.name}
                    </span>
                    <span className="text-white/50 text-xs">&bull;</span>
                    <span className="text-[11px] font-medium text-neutral-300 shrink-0">{timeAgo}</span>
                  </div>
                  <div className="flex items-center gap-1 text-[10.5px] font-semibold text-[#D5FF38] mt-0.5">
                    <Clock className="w-2.5 h-2.5 shrink-0" />
                    <span>{hoursRemaining}</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsManualPaused((prev) => !prev);
                  }}
                  aria-label={isManualPaused ? "Play story" : "Pause story"}
                  className="sc-fs-icon-btn w-9 h-9 rounded-full bg-white/15 border border-white/15 text-white flex items-center justify-center backdrop-blur-md cursor-pointer"
                >
                  {isManualPaused ? (
                    <Play className="w-3.5 h-3.5 fill-current" />
                  ) : (
                    <Pause className="w-3.5 h-3.5 fill-current" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onClose();
                  }}
                  aria-label="Close story viewer"
                  className="sc-fs-icon-btn w-9 h-9 rounded-full bg-white/15 border border-white/15 text-white flex items-center justify-center backdrop-blur-md cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Interactive Tap & Hold Navigation Zones (Left 33% Prev / Right 67% Next) */}
          <div
            className="absolute inset-0 z-15 flex"
            onPointerLeave={() => {
              if (!isHoldingRef.current) return;
              isHoldingRef.current = false;
              holdActivatedRef.current = false;
              setIsHolding(false);
              if (holdTimeoutRef.current !== null) {
                window.clearTimeout(holdTimeoutRef.current);
                holdTimeoutRef.current = null;
              }
              if (cardRef.current) {
                cardRef.current.style.transition = "transform 0.18s cubic-bezier(0.16, 1, 0.3, 1)";
                cardRef.current.style.transform = "scale(1)";
              }
            }}
          >
            <div
              role="button"
              tabIndex={-1}
              aria-label="Previous story tap zone"
              className="w-1/3 h-full cursor-pointer"
              onPointerDown={handleHoldStart}
              onPointerUp={(e) => handleHoldEnd(e, false)}
              onPointerCancel={() => {
                isHoldingRef.current = false;
                setIsHolding(false);
              }}
            />
            <div
              role="button"
              tabIndex={-1}
              aria-label="Next story tap zone"
              className="w-2/3 h-full cursor-pointer"
              onPointerDown={handleHoldStart}
              onPointerUp={(e) => handleHoldEnd(e, true)}
              onPointerCancel={() => {
                isHoldingRef.current = false;
                setIsHolding(false);
              }}
            />
          </div>

          {/* Bottom Caption + Frosted CTA Shimmer Pill & Heart Burst */}
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative z-20 px-4 pb-5 pt-3 space-y-3 pointer-events-auto"
          >
            <div className="space-y-1 pointer-events-none">
              <h3 className="text-[15px] font-extrabold text-white leading-snug tracking-tight line-clamp-2 drop-shadow">
                {currentStory.title || currentStory.headline}
              </h3>
              {(currentStory.summary || currentStory.why_it_matters) && (
                <p className="text-xs text-neutral-300 leading-relaxed line-clamp-2 drop-shadow-sm">
                  {currentStory.summary || currentStory.why_it_matters}
                </p>
              )}
            </div>

            <div className="flex items-center gap-2.5">
              <Link
                href={`/tech-news/${currentStory.id}`}
                onClick={(e) => {
                  e.stopPropagation();
                  markStoryAsWatched(currentStory.id);
                  onClose();
                }}
                aria-label="Read full story"
                className="relative flex-1 h-11 rounded-full bg-white/14 hover:bg-white/22 border border-white/18 backdrop-blur-md flex items-center justify-center gap-2 text-xs sm:text-sm font-bold text-white overflow-hidden transition-colors"
              >
                <div className="sc-fs-cta-shimmer" />
                <span>Read Briefing</span>
                <ArrowUpRight className="w-4 h-4 text-[#D5FF38]" aria-hidden="true" />
              </Link>

              <button
                type="button"
                id="like-btn"
                onClick={handleLikeToggle}
                aria-pressed={isLiked}
                aria-label={isLiked ? "Unlike story" : "Like story"}
                className={`sc-fs-icon-btn w-11 h-11 rounded-full border backdrop-blur-md flex items-center justify-center cursor-pointer ${
                  isLiked
                    ? "bg-rose-500/20 border-rose-400/40 text-rose-400"
                    : "bg-white/14 border-white/15 text-white"
                }`}
              >
                <span ref={heartWrapRef} className="inline-flex">
                  <Heart
                    className={`w-4 h-4 ${isLiked ? "fill-rose-400 text-rose-400" : ""}`}
                    aria-hidden="true"
                  />
                </span>
              </button>
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>,
    document.body
  );
};
