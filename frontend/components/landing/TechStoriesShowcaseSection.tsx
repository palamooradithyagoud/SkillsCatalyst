"use client";

import React, { useState, useEffect, useCallback, useRef, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import Link from "next/link";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { ArrowUpRight, ChevronLeft, ChevronRight, Heart, Pause, Play, X } from "lucide-react";
import { fetchStudentTechNews } from "@/lib/api/tech_news";
import type { GroupedTechNewsSource } from "@/types/tech_news";

export interface CompanyStorySlide {
  id: string;
  headline: string;
  caption: string;
  coverUrl: string;
  durationMs: number;
  ctaLabel: string;
  ctaLink: string;
}

export interface CompanyStoryChannel {
  id: string;
  companyName: string;
  logoUrl: string;
  logoBg: "white" | "black";
  timeLabel: string;
  seen: boolean;
  items: CompanyStorySlide[];
}

const DEFAULT_SLIDE_DURATION_MS = 5000;
const HOLD_TO_PAUSE_MS = 200;

export const COMPANY_TECH_STORIES_FALLBACK: CompanyStoryChannel[] = [
  {
    id: "company-openai",
    companyName: "OpenAI",
    logoUrl: "/images/tech-news-showcase/logo-openai.png",
    logoBg: "white",
    timeLabel: "2h",
    seen: false,
    items: [
      {
        id: "openai-gpt-61-terra",
        headline: "OpenAI Unveils GPT-6.1 Terra for Real-World Work",
        caption:
          "Faster multimodal reasoning, sharper image analysis, and computer-use automation built for shipping software teams.",
        coverUrl: "/images/tech-news-showcase/cover-openai.jpg",
        durationMs: DEFAULT_SLIDE_DURATION_MS,
        ctaLabel: "Read Story",
        ctaLink: "/tech-news",
      },
      {
        id: "openai-study-mode",
        headline: "OpenAI Highlights ChatGPT Study Mode for Learners",
        caption:
          "Interactive step-by-step hints and conceptual checks that guide engineers through hard CS topics instead of handing over raw answers.",
        coverUrl: "/images/tech-news-showcase/cover-openai-study.jpg",
        durationMs: DEFAULT_SLIDE_DURATION_MS,
        ctaLabel: "Read Story",
        ctaLink: "/tech-news",
      },
    ],
  },
  {
    id: "company-anthropic",
    companyName: "Anthropic",
    logoUrl: "/images/tech-news-showcase/logo-anthropic.webp",
    logoBg: "white",
    timeLabel: "4h",
    seen: false,
    items: [
      {
        id: "anthropic-claude-haiku-55",
        headline: "Anthropic Launches Claude Haiku 5.5 for Fast AI Agents",
        caption:
          "Lower latency coding agents, reliable browser automation, and sharp document summarization at lower token cost.",
        coverUrl: "/images/tech-news-showcase/cover-anthropic.jpg",
        durationMs: DEFAULT_SLIDE_DURATION_MS,
        ctaLabel: "Read Story",
        ctaLink: "/tech-news",
      },
    ],
  },
  {
    id: "company-google",
    companyName: "Google",
    logoUrl: "/images/tech-news-showcase/logo-google.png",
    logoBg: "white",
    timeLabel: "6h",
    seen: false,
    items: [
      {
        id: "google-genie-4",
        headline: "Google DeepMind Introduces Genie 4 Interactive Worlds",
        caption:
          "Generates playable, physics-consistent 3D virtual environments with native audio directly from short text prompts.",
        coverUrl: "/images/tech-news-showcase/cover-google.jpg",
        durationMs: DEFAULT_SLIDE_DURATION_MS,
        ctaLabel: "Read Story",
        ctaLink: "/tech-news",
      },
    ],
  },
  {
    id: "company-nvidia",
    companyName: "NVIDIA",
    logoUrl: "/images/tech-news-showcase/logo-nvidia.png",
    logoBg: "black",
    timeLabel: "9h",
    seen: false,
    items: [
      {
        id: "nvidia-rubin-inference",
        headline: "NVIDIA Expands Rubin Cluster & CUDA Inference Stack",
        caption:
          "Next-generation NVLink interconnect fabric and FP4 tensor kernels engineered for sub-millisecond agentic workloads.",
        coverUrl: "/images/events-showcase/ai-hackathon-banner.jpg",
        durationMs: DEFAULT_SLIDE_DURATION_MS,
        ctaLabel: "Read Story",
        ctaLink: "/tech-news",
      },
    ],
  },
  {
    id: "company-meta",
    companyName: "Meta",
    logoUrl: "/images/tech-news-showcase/logo-meta.png",
    logoBg: "white",
    timeLabel: "14h",
    seen: false,
    items: [
      {
        id: "meta-open-multimodal",
        headline: "Meta Advances Open-Weights Multimodal & Edge Vision",
        caption:
          "Lightweight vision-language checkpoints tuned for local quantized developer builds and mobile hardware.",
        coverUrl: "/images/events/global_devcon_hyderabad.jpg",
        durationMs: DEFAULT_SLIDE_DURATION_MS,
        ctaLabel: "Read Story",
        ctaLink: "/tech-news",
      },
    ],
  },
  {
    id: "company-neuralink",
    companyName: "Neuralink",
    logoUrl: "/images/tech-news-showcase/logo-neuralink.png",
    logoBg: "white",
    timeLabel: "18h",
    seen: false,
    items: [
      {
        id: "neuralink-bci-decoding",
        headline: "Neuralink Scales Low-Latency Neural Cursor & Speech Decoding",
        caption:
          "Real-time spike-sorting models pushing assistive brain-computer interface bandwidth to production clinical trials.",
        coverUrl: "/images/events-showcase/design-jam-banner.jpg",
        durationMs: DEFAULT_SLIDE_DURATION_MS,
        ctaLabel: "Read Story",
        ctaLink: "/tech-news",
      },
    ],
  },
];

const COMPANY_DISPLAY_ALIASES: Record<string, string> = {
  openai: "OpenAI",
  antropic: "Anthropic",
  anthropic: "Anthropic",
  google: "Google",
  nvdia: "NVIDIA",
  nvidia: "NVIDIA",
  meta: "Meta",
  neuralink: "Neuralink",
};

function normalizeCompanyName(rawName?: string | null): string {
  const trimmed = (rawName || "").trim();
  if (!trimmed) return "Tech Partner";
  const alias = COMPANY_DISPLAY_ALIASES[trimmed.toLowerCase()];
  return alias || trimmed;
}

function formatShortRelativeTime(isoDate?: string | null): string {
  if (!isoDate) return "Today";
  const diffMs = Date.now() - new Date(isoDate).getTime();
  if (!Number.isFinite(diffMs) || diffMs < 0) return "Just now";
  const hours = Math.floor(diffMs / (1000 * 60 * 60));
  if (hours < 1) return `${Math.max(1, Math.floor(diffMs / 60000))}m`;
  if (hours < 48) return `${hours}h`;
  return `${Math.floor(hours / 24)}d`;
}

export function mergeLiveCompanyChannels(
  fallback: CompanyStoryChannel[],
  liveSources: GroupedTechNewsSource[]
): CompanyStoryChannel[] {
  const companySources = liveSources.filter(
    (s) => s.name.trim().toLowerCase() !== "general news" && (s.stories?.length || 0) > 0
  );
  if (companySources.length === 0) return fallback;

  const byKey = new Map<string, CompanyStoryChannel>();
  for (const ch of fallback) {
    byKey.set(ch.companyName.toLowerCase(), ch);
  }

  for (const src of companySources) {
    const cleanName = normalizeCompanyName(src.name);
    const key = cleanName.toLowerCase();
    const existing = byKey.get(key);
    const mappedSlides: CompanyStorySlide[] = (src.stories || []).map((st, idx) => ({
      id: st.id || `${src.id}-slide-${idx}`,
      headline: st.headline || st.title,
      caption: st.summary || st.why_it_matters || st.content,
      coverUrl:
        st.cover_image_url ||
        existing?.items[0]?.coverUrl ||
        "/images/events-showcase/ai-hackathon-banner.jpg",
      durationMs: DEFAULT_SLIDE_DURATION_MS,
      ctaLabel: "Read Story",
      ctaLink: `/tech-news/${st.id}`,
    }));

    byKey.set(key, {
      id: src.id,
      companyName: cleanName,
      logoUrl: src.logo_url || existing?.logoUrl || "/images/tech-news-showcase/logo-openai.png",
      logoBg: key === "nvidia" ? "black" : "white",
      timeLabel: formatShortRelativeTime(src.stories?.[0]?.published_at),
      seen: existing?.seen ?? false,
      items: mappedSlides,
    });
  }

  return Array.from(byKey.values());
}

interface CompanyAvatarBadgeProps {
  channel: CompanyStoryChannel;
  sizeClassName?: string;
}

function CompanyAvatarBadge({
  channel,
  sizeClassName = "w-10 h-10",
}: CompanyAvatarBadgeProps) {
  return (
    <div
      className={`${sizeClassName} rounded-full overflow-hidden flex items-center justify-center border border-white/15 shrink-0 ${
        channel.logoBg === "black" ? "bg-black" : "bg-white"
      }`}
    >
      <Image
        src={channel.logoUrl}
        alt={`${channel.companyName} logo`}
        width={96}
        height={96}
        unoptimized
        loading="lazy"
        className={`w-full h-full ${
          channel.logoBg === "black" ? "object-contain p-1" : "object-contain p-1.5"
        }`}
      />
    </div>
  );
}

interface FramerStoryOverlayProps {
  channels: CompanyStoryChannel[];
  isOpen: boolean;
  storyIdx: number;
  itemIdx: number;
  onClose: () => void;
  onSelectPosition: (nextStoryIdx: number, nextItemIdx: number) => void;
  onMarkSeen: (id: string) => void;
}

const emptySubscribe = () => () => {};

function FramerStoryOverlay({
  channels,
  isOpen,
  storyIdx,
  itemIdx,
  onClose,
  onSelectPosition,
  onMarkSeen,
}: FramerStoryOverlayProps) {
  const shouldReduceMotion = useReducedMotion();
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const [isManualPaused, setIsManualPaused] = useState(false);
  const [isHolding, setIsHolding] = useState(false);
  const [liked, setLiked] = useState(false);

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

  useEffect(() => {
    isManualPausedRef.current = isManualPaused;
  }, [isManualPaused]);

  const handleClose = useCallback(() => {
    setIsManualPaused(false);
    setLiked(false);
    setIsHolding(false);
    holdActivatedRef.current = false;
    isHoldingRef.current = false;
    onClose();
  }, [onClose]);

  const currentStory = channels[Math.max(0, Math.min(channels.length - 1, storyIdx))];
  const currentItem =
    currentStory?.items?.[Math.max(0, Math.min((currentStory?.items?.length ?? 1) - 1, itemIdx))];

  const stopRaf = useCallback(() => {
    if (rafRef.current != null && typeof window !== "undefined") {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const updateBarsImmediate = useCallback(
    (progress01: number) => {
      if (!currentStory) return;
      for (let i = 0; i < currentStory.items.length; i++) {
        const el = barsRef.current[i];
        if (!el) continue;
        let width = 0;
        if (i < itemIdx) width = 100;
        else if (i === itemIdx) width = Math.max(0, Math.min(100, progress01 * 100));
        el.style.width = `${width}%`;
      }
    },
    [currentStory, itemIdx]
  );

  const nextSlide = useCallback(() => {
    if (!currentStory) return;
    const currentBar = barsRef.current[itemIdx];
    if (currentBar) currentBar.style.width = "100%";

    setIsManualPaused(false);
    if (itemIdx < currentStory.items.length - 1) {
      onSelectPosition(storyIdx, itemIdx + 1);
      return;
    }
    if (storyIdx < channels.length - 1) {
      const nextChannel = channels[storyIdx + 1];
      if (nextChannel) onMarkSeen(nextChannel.id);
      setLiked(false);
      onSelectPosition(storyIdx + 1, 0);
      return;
    }
    handleClose();
  }, [channels, currentStory, handleClose, itemIdx, onMarkSeen, onSelectPosition, storyIdx]);

  const prevSlide = useCallback(() => {
    if (!currentStory) return;
    const currentBar = barsRef.current[itemIdx];
    if (currentBar) currentBar.style.width = "0%";

    setIsManualPaused(false);
    if (itemIdx > 0) {
      onSelectPosition(storyIdx, itemIdx - 1);
      return;
    }
    if (storyIdx > 0) {
      const prevChannel = channels[storyIdx - 1];
      if (!prevChannel) return;
      setLiked(false);
      onSelectPosition(storyIdx - 1, Math.max(0, prevChannel.items.length - 1));
      return;
    }
    onSelectPosition(0, 0);
  }, [channels, currentStory, itemIdx, onSelectPosition, storyIdx]);

  useEffect(() => {
    if (!isOpen || !currentStory || !currentItem) {
      stopRaf();
      return;
    }
    holdActivatedRef.current = false;
    isHoldingRef.current = false;
    pausedAtRef.current = 0;
    const durationMs = Math.max(800, currentItem.durationMs || DEFAULT_SLIDE_DURATION_MS);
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
      const progress = Math.min(1, (Date.now() - startTimeRef.current) / durationMs);
      updateBarsImmediate(progress);
      if (progress >= 1) {
        nextSlide();
        return;
      }
      rafRef.current = window.requestAnimationFrame(tick);
    };

    rafRef.current = window.requestAnimationFrame(tick);
    return () => {
      stopRaf();
      if (holdTimeoutRef.current !== null && typeof window !== "undefined") {
        window.clearTimeout(holdTimeoutRef.current);
        holdTimeoutRef.current = null;
      }
    };
  }, [currentItem, currentStory, isOpen, nextSlide, stopRaf, updateBarsImmediate]);

  useEffect(() => {
    if (!isOpen || typeof window === "undefined") return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") handleClose();
      else if (e.key === "ArrowRight") nextSlide();
      else if (e.key === "ArrowLeft") prevSlide();
      else if (e.key === " ") {
        e.preventDefault();
        setIsManualPaused((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleClose, isOpen, nextSlide, prevSlide]);

  const handleHoldStart = () => {
    if (!isOpen || typeof window === "undefined") return;
    isHoldingRef.current = true;
    holdActivatedRef.current = false;
    setIsHolding(true);
    if (holdTimeoutRef.current !== null) window.clearTimeout(holdTimeoutRef.current);
    holdTimeoutRef.current = window.setTimeout(() => {
      holdActivatedRef.current = true;
      if (cardRef.current) {
        cardRef.current.style.transition = "transform 0.18s cubic-bezier(0.16, 1, 0.3, 1)";
        cardRef.current.style.transform = "scale(0.98)";
      }
    }, HOLD_TO_PAUSE_MS);
  };

  const handleHoldEnd = (isRightZone: boolean) => {
    if (!isOpen || typeof window === "undefined") return;
    if (holdTimeoutRef.current !== null) {
      window.clearTimeout(holdTimeoutRef.current);
      holdTimeoutRef.current = null;
    }
    if (cardRef.current) {
      cardRef.current.style.transition = "transform 0.18s cubic-bezier(0.16, 1, 0.3, 1)";
      cardRef.current.style.transform = "scale(1)";
    }
    const wasHoldPause = holdActivatedRef.current;
    isHoldingRef.current = false;
    holdActivatedRef.current = false;
    setIsHolding(false);
    if (!wasHoldPause && !isManualPaused) {
      if (isRightZone) nextSlide();
      else prevSlide();
    }
  };

  const handleLikeToggle = (e: React.MouseEvent) => {
    e.stopPropagation();
    const nextLiked = !liked;
    setLiked(nextLiked);
    if (nextLiked && heartWrapRef.current) {
      heartWrapRef.current.classList.remove("sc-fs-heart-burst");
      void heartWrapRef.current.offsetWidth;
      heartWrapRef.current.classList.add("sc-fs-heart-burst");
    }
  };

  if (!mounted) return null;

  const imageDurationSec = Math.max(1, (currentItem?.durationMs || DEFAULT_SLIDE_DURATION_MS) / 1000);

  return createPortal(
    <AnimatePresence>
      {isOpen && currentStory && currentItem && (
        <motion.div
          ref={overlayRef}
          role="dialog"
          aria-modal="true"
          aria-label={`${currentStory.companyName} tech news story`}
          data-testid="framer-story-modal"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
          onMouseDown={(e) => {
            if (e.target === overlayRef.current) handleClose();
          }}
          className="fixed inset-0 z-[9999] flex items-center justify-center md:p-5 select-none"
        >
          {/* Ambient Blurred Backdrop synced with active story cover */}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-cover bg-center scale-110 blur-[28px] transition-all duration-500"
            style={{ backgroundImage: `url(${currentItem.coverUrl})` }}
          />
          <div aria-hidden="true" className="absolute inset-0 bg-black/65" />

          {/* Desktop Side Chevrons */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              prevSlide();
            }}
            aria-label="Previous slide"
            className="sc-fs-nav sc-fs-nav-left"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              nextSlide();
            }}
            aria-label="Next slide"
            className="sc-fs-nav sc-fs-nav-right"
          >
            <ChevronRight className="w-5 h-5" />
          </button>

          {/* Story Card Surface — 3-band layout keeps poster typography completely unobstructed */}
          <motion.div
            ref={cardRef}
            initial={shouldReduceMotion ? { opacity: 1 } : { scale: 0.95, opacity: 0 }}
            animate={shouldReduceMotion ? { opacity: 1 } : { scale: 1, opacity: 1 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { scale: 0.95, opacity: 0 }}
            transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
            className="relative w-full h-full md:max-w-[400px] md:h-[92vh] md:max-h-[740px] rounded-none md:rounded-[32px] overflow-hidden bg-[#0B0D11] shadow-[0_28px_90px_rgba(0,0,0,0.72)] ring-1 ring-white/15 flex flex-col"
          >
            {/* Top Progress + Company Header */}
            <div className="shrink-0 z-20 bg-[#0D0F12]/90 backdrop-blur-md border-b border-white/[0.07] px-4 pt-3.5 pb-2.5 flex flex-col gap-3">
              <div className="flex gap-1.5 h-1 w-full">
                {currentStory.items.map((slide, i) => (
                  <div
                    key={slide.id}
                    className="flex-1 bg-white/25 rounded-full overflow-hidden"
                  >
                    <div
                      ref={(el) => {
                        barsRef.current[i] = el;
                      }}
                      className="h-full bg-[#D5FF38] rounded-full shadow-[0_0_8px_rgba(213,255,56,0.45)]"
                      style={{ width: i < itemIdx ? "100%" : "0%" }}
                    />
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5 min-w-0">
                  <CompanyAvatarBadge channel={currentStory} sizeClassName="w-9 h-9" />
                  <div className="min-w-0">
                    <div className="text-[14.5px] font-bold text-white tracking-tight truncate">
                      {currentStory.companyName}
                    </div>
                    <div className="text-[11px] font-medium text-neutral-400">
                      {currentStory.timeLabel}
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
                    className="sc-fs-icon-btn w-9 h-9 rounded-full bg-white/14 border border-white/12 text-white flex items-center justify-center backdrop-blur-md cursor-pointer"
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
                      handleClose();
                    }}
                    aria-label="Close story viewer"
                    className="sc-fs-icon-btn w-9 h-9 rounded-full bg-white/14 border border-white/12 text-white flex items-center justify-center backdrop-blur-md cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* Unobstructed Poster Media Stage + Left/Right Tap & Hold Zones */}
            <div className="relative flex-1 min-h-0 bg-[#07080B] overflow-hidden flex items-center justify-center">
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-cover bg-center scale-110 blur-2xl opacity-45"
                style={{ backgroundImage: `url(${currentItem.coverUrl})` }}
              />
              <Image
                key={`${currentStory.id}-${currentItem.id}`}
                src={currentItem.coverUrl}
                alt={currentItem.headline}
                width={1080}
                height={1920}
                unoptimized
                priority
                className="relative z-[1] sc-fs-media-img w-full h-full object-contain"
                style={
                  shouldReduceMotion
                    ? { animationName: "none" }
                    : {
                        animationDuration: `${imageDurationSec}s`,
                        animationPlayState: isManualPaused || isHolding ? "paused" : "running",
                      }
                }
              />

              {/* Tap & Hold Navigation Zones (Left 33% Prev / Right 67% Next) */}
              <div className="absolute inset-0 z-15 flex">
                <div
                  role="button"
                  aria-label="Previous story segment"
                  tabIndex={-1}
                  className="w-1/3 h-full cursor-pointer"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    handleHoldStart();
                  }}
                  onPointerUp={(e) => {
                    e.stopPropagation();
                    handleHoldEnd(false);
                  }}
                  onPointerCancel={() => {
                    isHoldingRef.current = false;
                    setIsHolding(false);
                  }}
                />
                <div
                  role="button"
                  aria-label="Next story segment"
                  tabIndex={-1}
                  className="w-2/3 h-full cursor-pointer"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    handleHoldStart();
                  }}
                  onPointerUp={(e) => {
                    e.stopPropagation();
                    handleHoldEnd(true);
                  }}
                  onPointerCancel={() => {
                    isHoldingRef.current = false;
                    setIsHolding(false);
                  }}
                />
              </div>
            </div>

            {/* Bottom Editorial Caption + Frosted CTA Bar */}
            <div className="shrink-0 z-20 bg-[#0D0F12]/95 backdrop-blur-md border-t border-white/[0.08] px-4 py-3.5 space-y-3">
              <div className="space-y-1">
                <h3 className="text-[15px] font-extrabold text-white leading-snug tracking-tight">
                  {currentItem.headline}
                </h3>
                <p className="text-xs text-neutral-300 leading-relaxed line-clamp-2">
                  {currentItem.caption}
                </p>
              </div>

              <div className="flex items-center gap-2.5">
                <Link
                  href={currentItem.ctaLink}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleClose();
                  }}
                  className="relative flex-1 h-11 rounded-full bg-white/12 hover:bg-white/20 border border-white/15 backdrop-blur-md flex items-center justify-center gap-2 text-xs sm:text-sm font-bold text-white overflow-hidden transition-colors"
                >
                  <div className="sc-fs-cta-shimmer" />
                  <span>{currentItem.ctaLabel}</span>
                  <ArrowUpRight className="w-4 h-4 text-[#D5FF38]" aria-hidden="true" />
                </Link>

                <button
                  type="button"
                  id="like-btn"
                  onClick={handleLikeToggle}
                  aria-pressed={liked}
                  aria-label={liked ? "Unlike story" : "Like story"}
                  className={`sc-fs-icon-btn w-11 h-11 rounded-full border backdrop-blur-md flex items-center justify-center cursor-pointer ${
                    liked
                      ? "bg-rose-500/20 border-rose-400/40 text-rose-400"
                      : "bg-white/14 border-white/15 text-white"
                  }`}
                >
                  <span ref={heartWrapRef} className="inline-flex">
                    <Heart
                      className={`w-4 h-4 ${liked ? "fill-rose-400 text-rose-400" : ""}`}
                      aria-hidden="true"
                    />
                  </span>
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}

interface PeekStoryCardProps {
  channel: CompanyStoryChannel;
  tiltClassName: string;
  onSelect: () => void;
}

function PeekStoryCard({ channel, tiltClassName, onSelect }: PeekStoryCardProps) {
  const leadSlide = channel.items[0];
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-label={`Preview ${channel.companyName} story`}
      className={`hidden md:flex relative w-[250px] lg:w-[270px] h-[400px] lg:h-[430px] rounded-[24px] overflow-hidden bg-[#14171D] border border-white/[0.08] opacity-45 hover:opacity-75 ${tiltClassName} scale-90 transition-all duration-300 cursor-pointer text-left shrink-0`}
    >
      <Image
        src={leadSlide.coverUrl}
        alt={leadSlide.headline}
        width={1080}
        height={1920}
        unoptimized
        className="absolute inset-0 w-full h-full object-cover opacity-55"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/45 to-black/60" />
      <div className="relative z-10 w-full p-4 flex flex-col justify-between">
        <div className="flex items-center gap-2">
          <CompanyAvatarBadge channel={channel} sizeClassName="w-8 h-8" />
          <span className="text-xs font-bold text-white">{channel.companyName}</span>
        </div>
        <p className="text-sm font-bold text-white/90 line-clamp-3 leading-snug">
          {leadSlide.headline}
        </p>
      </div>
    </button>
  );
}

export default function TechStoriesShowcaseSection() {
  const shouldReduceMotion = useReducedMotion();
  const [channels, setChannels] = useState<CompanyStoryChannel[]>(COMPANY_TECH_STORIES_FALLBACK);
  const [activePreviewIdx, setActivePreviewIdx] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const [storyIdx, setStoryIdx] = useState(0);
  const [itemIdx, setItemIdx] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(() => {
      if (cancelled) return;
      fetchStudentTechNews()
        .then((res) => {
          if (cancelled || !res?.sources?.length) return;
          setChannels((prev) => mergeLiveCompanyChannels(prev, res.sources));
        })
        .catch(() => {
          // Retain curated company launch channels seamlessly when endpoint has 0 active stories or guest limit
        });
    }, 1550);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, []);

  const markChannelSeen = useCallback((id: string) => {
    setChannels((prev) => prev.map((c) => (c.id === id ? { ...c, seen: true } : c)));
  }, []);

  const openStoryModal = useCallback(
    (idx: number) => {
      const safeIdx = Math.max(0, Math.min(channels.length - 1, idx));
      const target = channels[safeIdx];
      if (!target) return;
      setActivePreviewIdx(safeIdx);
      setStoryIdx(safeIdx);
      setItemIdx(0);
      setIsOpen(true);
      markChannelSeen(target.id);
    },
    [channels, markChannelSeen]
  );

  const handleSelectPosition = useCallback(
    (nextStoryIdx: number, nextItemIdx: number) => {
      setStoryIdx(nextStoryIdx);
      setItemIdx(nextItemIdx);
      setActivePreviewIdx(nextStoryIdx);
    },
    []
  );

  const safePreviewIdx = Math.max(0, Math.min(channels.length - 1, activePreviewIdx));
  const activeChannel = channels[safePreviewIdx] || channels[0];
  const prevChannel = channels[(safePreviewIdx - 1 + channels.length) % channels.length];
  const nextChannel = channels[(safePreviewIdx + 1) % channels.length];
  const activeSlide = activeChannel.items[0];

  return (
    <section
      data-testid="tech-stories-showcase-section"
      className="relative w-full bg-[#0D0F12] border-t border-white/[0.07] py-20 sm:py-28 px-4 sm:px-6 overflow-x-clip"
    >
      <div className="max-w-6xl mx-auto">
        {/* Editorial Heading */}
        <div className="text-center max-w-2xl mx-auto mb-10 sm:mb-12">
          <h2 className="text-3xl sm:text-5xl font-black tracking-[-0.03em] text-white leading-[1.08]">
            Company tech news, told like stories.
          </h2>
          <p className="mt-3.5 text-sm sm:text-base text-neutral-400 leading-relaxed max-w-xl mx-auto">
            Daily product launches and AI breakthroughs from OpenAI, Anthropic, Google, NVIDIA, Meta,
            and Neuralink. Tap a company ring to watch.
          </p>
        </div>

        {/* FramerStory Horizontal Company Avatar Strip */}
        <div className="w-full max-w-2xl mx-auto">
          <div
            role="list"
            aria-label="Company tech news stories"
            className="sc-fs-no-scrollbar flex items-start justify-start sm:justify-center gap-4 sm:gap-7 overflow-x-auto px-3 py-2"
          >
            {channels.map((ch, idx) => {
              const isSelected = idx === safePreviewIdx;
              const ringStyle = ch.seen
                ? { background: "#2B303B" }
                : {
                    background: "linear-gradient(135deg, #D5FF38 0%, #4ADE80 50%, #22D3EE 100%)",
                    boxShadow: isSelected
                      ? "0 0 22px rgba(213, 255, 56, 0.34)"
                      : "0 2px 12px rgba(213, 255, 56, 0.14)",
                  };

              return (
                <button
                  key={ch.id}
                  type="button"
                  role="listitem"
                  aria-label={`Open story by ${ch.companyName}`}
                  onClick={() => openStoryModal(idx)}
                  onMouseEnter={() => setActivePreviewIdx(idx)}
                  className="appearance-none border-none bg-transparent p-0 flex flex-col items-center gap-2 shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF38] rounded-2xl"
                >
                  <div
                    className={`sc-fs-thumb-ring w-[58px] h-[58px] sm:w-[74px] sm:h-[74px] p-[3px] rounded-full ${
                      isSelected && !shouldReduceMotion ? "scale-105" : ""
                    }`}
                    style={ringStyle}
                  >
                    <div className="w-full h-full p-[2.5px] rounded-full bg-[#0D0F12]">
                      <CompanyAvatarBadge channel={ch} sizeClassName="w-full h-full" />
                    </div>
                  </div>
                  <span
                    className={`text-xs sm:text-[13px] font-semibold max-w-[78px] truncate transition-colors ${
                      ch.seen ? "text-neutral-500" : "text-white"
                    }`}
                  >
                    {ch.companyName}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Inline Story Stage Preview (Left/Right Company Peeks + Interactive Center FramerStory Card) */}
        <div className="mt-9 sm:mt-11 flex items-center justify-center gap-6 lg:gap-10">
          <PeekStoryCard
            channel={prevChannel}
            tiltClassName="-rotate-3"
            onSelect={() => setActivePreviewIdx((safePreviewIdx - 1 + channels.length) % channels.length)}
          />

          {/* Center Featured Story Card — 3-band layout keeps poster clean */}
          <motion.button
            key={activeChannel.id}
            type="button"
            data-testid="framer-story-preview-card"
            onClick={() => openStoryModal(safePreviewIdx)}
            initial={shouldReduceMotion ? false : { opacity: 0.72, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            aria-label={`Watch ${activeChannel.companyName} tech news story`}
            className="group relative w-full max-w-[348px] sm:max-w-[380px] h-[540px] sm:h-[590px] rounded-[30px] overflow-hidden bg-[#14171D] border border-white/[0.14] shadow-[0_28px_80px_rgba(0,0,0,0.68)] cursor-pointer text-left flex flex-col focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF38]"
          >
            {/* Top Progress + Company Header */}
            <div className="shrink-0 z-10 bg-[#0D0F12]/90 border-b border-white/[0.07] px-4 pt-3.5 pb-2.5 space-y-2.5">
              <div className="flex gap-1.5 h-1 w-full">
                {activeChannel.items.map((slide, i) => (
                  <div key={slide.id} className="flex-1 bg-white/25 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#D5FF38] rounded-full"
                      style={{ width: i === 0 ? "55%" : "0%" }}
                    />
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5 min-w-0">
                  <CompanyAvatarBadge channel={activeChannel} sizeClassName="w-8 h-8" />
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-white leading-tight truncate">
                      {activeChannel.companyName}
                    </div>
                    <div className="text-[11px] font-medium text-neutral-400">
                      {activeChannel.timeLabel}
                    </div>
                  </div>
                </div>
                <span className="px-3 py-1 rounded-full bg-white/12 border border-white/15 text-[11px] font-bold text-white inline-flex items-center gap-1.5 group-hover:bg-[#D5FF38] group-hover:text-black transition-colors">
                  <Play className="w-3 h-3 fill-current" aria-hidden="true" />
                  Watch
                </span>
              </div>
            </div>

            {/* Unobstructed Poster Stage */}
            <div className="relative flex-1 min-h-0 bg-[#07080B] overflow-hidden flex items-center justify-center">
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-cover bg-center scale-110 blur-xl opacity-45"
                style={{ backgroundImage: `url(${activeSlide.coverUrl})` }}
              />
              <Image
                src={activeSlide.coverUrl}
                alt={activeSlide.headline}
                width={1080}
                height={1920}
                unoptimized
                className="relative z-[1] w-full h-full object-contain transition-transform duration-500 group-hover:scale-[1.03]"
              />
            </div>

            {/* Bottom Headline & Summary Band */}
            <div className="shrink-0 z-10 bg-[#0D0F12]/95 border-t border-white/[0.08] px-4 py-3.5 space-y-1">
              <h3 className="text-[15px] sm:text-base font-extrabold text-white leading-snug tracking-tight line-clamp-2">
                {activeSlide.headline}
              </h3>
              <p className="text-xs text-neutral-400 leading-relaxed line-clamp-2">
                {activeSlide.caption}
              </p>
            </div>
          </motion.button>

          <PeekStoryCard
            channel={nextChannel}
            tiltClassName="rotate-3"
            onSelect={() => setActivePreviewIdx((safePreviewIdx + 1) % channels.length)}
          />
        </div>

        {/* Bottom Action Row */}
        <div className="mt-9 flex items-center justify-center gap-3">
          <Link
            href="/tech-news"
            className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-full bg-[#D5FF38] hover:bg-[#c8f232] text-[#0D0F12] text-xs sm:text-sm font-extrabold tracking-tight shadow-lg transition-colors"
          >
            <span>Explore Tech News</span>
            <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>
      </div>

      {/* Fullscreen FramerStory Overlay Modal */}
      <FramerStoryOverlay
        channels={channels}
        isOpen={isOpen}
        storyIdx={storyIdx}
        itemIdx={itemIdx}
        onClose={() => setIsOpen(false)}
        onSelectPosition={handleSelectPosition}
        onMarkSeen={markChannelSeen}
      />
    </section>
  );
}
