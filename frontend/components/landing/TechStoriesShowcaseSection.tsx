"use client";

import React, { useState, useEffect, useCallback, useRef, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import Link from "next/link";
import {
  motion,
  AnimatePresence,
  useMotionValue,
  useMotionValueEvent,
  useScroll,
  useSpring,
  useTransform,
  useVelocity,
  animate,
  useReducedMotion,
  type MotionValue,
} from "framer-motion";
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
  compact?: boolean;
}

function CompanyAvatarBadge({
  channel,
  sizeClassName = "w-10 h-10",
  compact = false,
}: CompanyAvatarBadgeProps) {
  const fallbackLogo =
    COMPANY_TECH_STORIES_FALLBACK.find(
      (c) => c.companyName.toLowerCase() === channel.companyName.toLowerCase()
    )?.logoUrl || "/images/tech-news-showcase/logo-openai.png";
  const [logoSrc, setLogoSrc] = useState(fallbackLogo);

  useEffect(() => {
    setLogoSrc(fallbackLogo);
    if (!channel.logoUrl || channel.logoUrl === fallbackLogo) return;
    let active = true;
    const preloader = new window.Image();
    preloader.onload = () => {
      if (active) setLogoSrc(channel.logoUrl);
    };
    preloader.src = channel.logoUrl;
    return () => {
      active = false;
    };
  }, [channel.logoUrl, fallbackLogo]);

  const isNeuralink = channel.companyName.toLowerCase() === "neuralink";
  const padClass = compact
    ? isNeuralink
      ? "p-0 scale-125"
      : channel.logoBg === "black"
        ? "p-[1px]"
        : "p-[2px]"
    : channel.logoBg === "black"
      ? "p-1"
      : isNeuralink
        ? "p-0.5 scale-115"
        : "p-1.5";
  return (
    <div
      className={`${sizeClassName} rounded-full overflow-hidden flex items-center justify-center border border-white/20 shrink-0 ${
        channel.logoBg === "black" ? "bg-black" : "bg-white"
      }`}
    >
      <Image
        src={logoSrc}
        alt={`${channel.companyName} logo`}
        width={96}
        height={96}
        unoptimized
        loading="eager"
        onError={() => {
          if (logoSrc !== fallbackLogo) setLogoSrc(fallbackLogo);
        }}
        className={`w-full h-full object-contain ${padClass}`}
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

interface StackStageMetrics {
  phoneW: number;
  phoneH: number;
  screenW: number;
  screenH: number;
  cardW: number;
  cardH: number;
  stageH: number;
}

const DESKTOP_STAGE_METRICS: StackStageMetrics = {
  phoneW: 348,
  phoneH: 712,
  screenW: 314,
  screenH: 678,
  cardW: 278,
  cardH: 570,
  stageH: 724,
};

function computeStageMetrics(vw: number, vh: number): StackStageMetrics {
  const isMobile = vw < 640;
  const isTablet = vw >= 640 && vw < 1024;
  // Without bottom pill dock or Explore CTA, the phone stack reclaims ~110px to scale closer to 360x738 reference size
  const reservedChrome = isMobile ? 128 : vh <= 760 ? 124 : 136;
  const ceilingPhoneH = isMobile ? 560 : isTablet ? 650 : 736;
  const maxWidthAllowedPhoneW = isMobile ? Math.round(vw * 0.70) : 358;

  const targetPhoneH = Math.max(380, Math.min(ceilingPhoneH, vh - reservedChrome));
  const phoneW = Math.min(maxWidthAllowedPhoneW, Math.round(targetPhoneH / 2.045));
  const phoneH = Math.round(phoneW * 2.045);
  const screenW = Math.round(phoneW * 0.9);
  const screenH = Math.round(phoneH * 0.95);
  const cardW = Math.round(phoneW * 0.8);
  const cardH = Math.round(cardW * 2.045);

  return {
    phoneW,
    phoneH,
    screenW,
    screenH,
    cardW,
    cardH,
    stageH: phoneH + 14,
  };
}

function mapScrollProgressToSlot(progress01: number, maxStep: number): number {
  const clamped = Math.max(0, Math.min(1, progress01));
  if (clamped <= 0.04) return 0;
  if (clamped >= 0.94) return maxStep;
  const scaled = ((clamped - 0.04) / 0.9) * maxStep;
  const base = Math.floor(scaled);
  if (base >= maxStep) return maxStep;
  const frac = scaled - base;
  const holdFrac = 0.32;
  if (frac <= holdFrac) return base;
  const u = (frac - holdFrac) / (1 - holdFrac);
  const smooth = u * u * (3 - 2 * u);
  return base + smooth;
}

function wrapSignedDistance(idx: number, current: number, total: number): number {
  let diff = (((idx - current) % total) + total) % total;
  if (diff > total / 2) diff -= total;
  return diff;
}

function computeWingX(d: number, phoneW: number): number {
  const sign = d < 0 ? -1 : 1;
  const abs = Math.abs(d);
  if (abs <= 1) return sign * abs * 0.74 * phoneW;
  return sign * (0.74 * phoneW + (abs - 1) * 0.614 * phoneW);
}

interface RingEntry {
  key: string;
  ringIdx: number;
  channelIdx: number;
  channel: CompanyStoryChannel;
}

interface PhoneStackWingCardProps {
  entry: RingEntry;
  totalRing: number;
  slotProgress: MotionValue<number>;
  wingRotateY: MotionValue<number>;
  metrics: StackStageMetrics;
  shouldReduceMotion: boolean;
  onSelectWing: (ringIdx: number) => void;
  wasDraggedRef: React.MutableRefObject<boolean>;
}

function PhoneStackWingCard({
  entry,
  totalRing,
  slotProgress,
  wingRotateY,
  metrics,
  shouldReduceMotion,
  onSelectWing,
  wasDraggedRef,
}: PhoneStackWingCardProps) {
  const leadSlide = entry.channel.items[0];
  const fallbackCover =
    COMPANY_TECH_STORIES_FALLBACK.find(
      (c) => c.companyName.toLowerCase() === entry.channel.companyName.toLowerCase()
    )?.items[0]?.coverUrl ||
    COMPANY_TECH_STORIES_FALLBACK[entry.channelIdx % COMPANY_TECH_STORIES_FALLBACK.length]?.items[0]?.coverUrl ||
    "/images/events-showcase/ai-hackathon-banner.jpg";
  const [imgSrc, setImgSrc] = useState(fallbackCover);

  useEffect(() => {
    setImgSrc(fallbackCover);
    if (!leadSlide.coverUrl || leadSlide.coverUrl === fallbackCover) return;
    let active = true;
    const preloader = new window.Image();
    preloader.onload = () => {
      if (active) setImgSrc(leadSlide.coverUrl);
    };
    preloader.src = leadSlide.coverUrl;
    return () => {
      active = false;
    };
  }, [leadSlide.coverUrl, fallbackCover]);

  const x = useTransform(slotProgress, (curr) => {
    const d = wrapSignedDistance(entry.ringIdx, curr, totalRing);
    return computeWingX(d, metrics.phoneW);
  });

  const scale = useTransform(slotProgress, (curr) => {
    const absD = Math.abs(wrapSignedDistance(entry.ringIdx, curr, totalRing));
    return Math.max(0.66, 1 - 0.08 * absD);
  });

  const opacity = useTransform(slotProgress, (curr) => {
    const absD = Math.abs(wrapSignedDistance(entry.ringIdx, curr, totalRing));
    if (absD > 3.9) return 0;
    if (absD <= 3.15) return 1;
    return Math.max(0, 1 - (absD - 3.15) / 0.75);
  });

  const dimOpacity = useTransform(slotProgress, (curr) => {
    const absD = Math.abs(wrapSignedDistance(entry.ringIdx, curr, totalRing));
    return Math.min(0.65, 0.15 * absD);
  });

  const zIndex = useTransform(slotProgress, (curr) => {
    const absD = Math.abs(wrapSignedDistance(entry.ringIdx, curr, totalRing));
    return Math.max(10, Math.round(200 - absD * 20));
  });

  const pointerEvents = useTransform(slotProgress, (curr) => {
    const absD = Math.abs(wrapSignedDistance(entry.ringIdx, curr, totalRing));
    return absD >= 0.45 && absD <= 3.6 ? "auto" : "none";
  });

  return (
    <motion.button
      type="button"
      onClick={() => {
        if (wasDraggedRef.current) return;
        onSelectWing(entry.ringIdx);
      }}
      aria-label={`Focus ${entry.channel.companyName} story`}
      style={{
        width: metrics.cardW,
        height: metrics.cardH,
        left: "50%",
        top: "50%",
        marginLeft: -metrics.cardW / 2,
        marginTop: -metrics.cardH / 2,
        x,
        scale,
        rotateY: shouldReduceMotion ? 0 : wingRotateY,
        transformPerspective: 1200,
        opacity,
        zIndex,
        pointerEvents,
        willChange: shouldReduceMotion ? undefined : "transform, opacity",
        backfaceVisibility: "hidden",
        WebkitBackfaceVisibility: "hidden",
      }}
      className="group absolute rounded-[22px] overflow-hidden bg-[#121214] shadow-[0_18px_45px_rgba(0,0,0,0.55)] cursor-pointer text-left flex flex-col focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF38]"
    >
      {/* Clean top company strip */}
      <div className="shrink-0 z-10 flex items-center gap-2 px-3 py-2.5 bg-[#0D0F14]/92 border-b border-white/[0.06]">
        <CompanyAvatarBadge channel={entry.channel} sizeClassName="w-6 h-6" compact />
        <span className="text-[11px] font-bold text-white/90 truncate">
          {entry.channel.companyName}
        </span>
      </div>

      {/* Unobstructed cover frame */}
      <div className="relative flex-1 min-h-0 bg-[#08090C] overflow-hidden flex items-center justify-center">
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-cover bg-center scale-110 blur-xl opacity-45"
          style={{ backgroundImage: `url(${imgSrc})` }}
        />
        <Image
          src={imgSrc}
          alt={leadSlide.headline}
          fill
          sizes="280px"
          unoptimized
          loading="eager"
          onError={() => {
            if (imgSrc !== fallbackCover) setImgSrc(fallbackCover);
          }}
          draggable={false}
          className="relative z-[1] object-contain transition-transform duration-500 group-hover:scale-[1.03]"
        />
      </div>

      {/* Clean bottom headline band */}
      <div className="shrink-0 z-10 px-3 py-2.5 bg-[#0D0F14]/95 border-t border-white/[0.06]">
        <p className="text-[11px] sm:text-xs font-bold text-white/90 line-clamp-2 leading-snug">
          {leadSlide.headline}
        </p>
      </div>

      {/* Progressive distance dimming overlay matching PhoneStack opacity steps */}
      <motion.div
        aria-hidden="true"
        style={{ opacity: dimOpacity }}
        className="pointer-events-none absolute inset-0 z-20 bg-black"
      />
      {/* Hairline inner ring matching PhoneStack card bevel */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-30 rounded-[22px] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.08)]"
      />
    </motion.button>
  );
}

interface PhoneScreenSlideProps {
  entry: RingEntry;
  totalRing: number;
  slotProgress: MotionValue<number>;
  metrics: StackStageMetrics;
  shouldReduceMotion: boolean;
}

function PhoneScreenSlide({
  entry,
  totalRing,
  slotProgress,
  metrics,
  shouldReduceMotion,
}: PhoneScreenSlideProps) {
  const leadSlide = entry.channel.items[0];
  const fallbackCover =
    COMPANY_TECH_STORIES_FALLBACK.find(
      (c) => c.companyName.toLowerCase() === entry.channel.companyName.toLowerCase()
    )?.items[0]?.coverUrl ||
    COMPANY_TECH_STORIES_FALLBACK[entry.channelIdx % COMPANY_TECH_STORIES_FALLBACK.length]?.items[0]?.coverUrl ||
    "/images/events-showcase/ai-hackathon-banner.jpg";
  const [imgSrc, setImgSrc] = useState(fallbackCover);

  useEffect(() => {
    setImgSrc(fallbackCover);
    if (!leadSlide.coverUrl || leadSlide.coverUrl === fallbackCover) return;
    let active = true;
    const preloader = new window.Image();
    preloader.onload = () => {
      if (active) setImgSrc(leadSlide.coverUrl);
    };
    preloader.src = leadSlide.coverUrl;
    return () => {
      active = false;
    };
  }, [leadSlide.coverUrl, fallbackCover]);

  // Exact PhoneStack center screen depth zoom effect:
  // - Slide ahead (0 < d <= 1) arrives on top (zIndex 3) zooming smoothly IN from scale 1.22 -> 1.00 as opacity dissolves 0 -> 1
  // - Base/outgoing slide (-1 < d <= 0) rests underneath (zIndex 2) gently scaling BACK from 1.00 -> 0.93 with subtle darkening
  const scale = useTransform(slotProgress, (curr) => {
    const d = wrapSignedDistance(entry.ringIdx, curr, totalRing);
    if (d > 0 && d <= 1.2) return 1 + 0.22 * d;
    if (d < 0 && d >= -1.2) return Math.max(0.93, 1 + 0.07 * d);
    return 1;
  });

  const opacity = useTransform(slotProgress, (curr) => {
    const d = wrapSignedDistance(entry.ringIdx, curr, totalRing);
    if (d > 0.001 && d <= 1) return Math.max(0, 1 - d);
    if (d > -0.999 && d <= 0.001) return 1;
    return 0;
  });

  const zIndex = useTransform(slotProgress, (curr) => {
    const d = wrapSignedDistance(entry.ringIdx, curr, totalRing);
    if (d > 0.001 && d <= 1.02) return 3;
    if (d > -0.999 && d <= 0.001) return 2;
    return 0;
  });

  const slideDim = useTransform(slotProgress, (curr) => {
    const d = wrapSignedDistance(entry.ringIdx, curr, totalRing);
    if (d < 0 && d >= -1) return Math.min(0.45, Math.abs(d) * 0.45);
    return 0;
  });

  return (
    <motion.div
      style={{
        scale: shouldReduceMotion ? 1 : scale,
        opacity,
        zIndex,
        transformOrigin: "center center",
        willChange: shouldReduceMotion ? undefined : "transform, opacity",
        backfaceVisibility: "hidden",
        WebkitBackfaceVisibility: "hidden",
      }}
      className="absolute inset-0 bg-[#090B0F] flex flex-col"
    >
      {/* Top Band: Progress + Company Header cleanly tucked below Dynamic Island */}
      <div className="shrink-0 z-20 bg-[#0C0E13] border-b border-white/[0.07] pt-11 sm:pt-12 px-3.5 pb-2 space-y-2 text-left">
        <div className="flex gap-1 h-[3px] w-full">
          {entry.channel.items.map((slide, i) => (
            <div key={slide.id} className="flex-1 bg-white/20 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#D5FF38] rounded-full"
                style={{ width: i === 0 ? "58%" : "0%" }}
              />
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <CompanyAvatarBadge channel={entry.channel} sizeClassName="w-7 h-7" compact />
            <div className="min-w-0">
              <div className="text-xs font-bold text-white leading-tight truncate">
                {entry.channel.companyName}
              </div>
              <div className="text-[10px] font-medium text-neutral-400">
                {entry.channel.timeLabel}
              </div>
            </div>
          </div>

          <span className="shrink-0 px-2.5 py-0.5 rounded-full bg-[#D5FF38] text-[#090B07] text-[10px] font-extrabold inline-flex items-center gap-1 shadow-sm">
            <Play className="w-2.5 h-2.5 fill-current" aria-hidden="true" />
            Watch
          </span>
        </div>
      </div>

      {/* Middle Unobstructed Visual Stage */}
      <div className="relative flex-1 min-h-0 bg-[#07080B] overflow-hidden flex items-center justify-center">
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-cover bg-center scale-110 blur-xl opacity-45"
          style={{ backgroundImage: `url(${imgSrc})` }}
        />
        <Image
          src={imgSrc}
          alt={leadSlide.headline}
          fill
          sizes="340px"
          unoptimized
          loading="eager"
          onError={() => {
            if (imgSrc !== fallbackCover) setImgSrc(fallbackCover);
          }}
          draggable={false}
          className="relative z-[1] object-contain"
        />
      </div>

      {/* Bottom Band: Editorial Headline & Summary clearly above iOS Home Bar */}
      <div className="shrink-0 z-20 bg-[#0C0E13] border-t border-white/[0.08] px-3.5 pt-2.5 pb-6 text-left space-y-0.5">
        <h3 className="text-[13px] sm:text-[14px] font-extrabold text-white leading-snug tracking-tight line-clamp-2">
          {leadSlide.headline}
        </h3>
        <p className="text-[10.5px] sm:text-[11px] text-neutral-400 leading-relaxed line-clamp-2">
          {leadSlide.caption}
        </p>
      </div>

      <motion.div
        aria-hidden="true"
        style={{ opacity: slideDim }}
        className="pointer-events-none absolute inset-0 z-20 bg-black"
      />
    </motion.div>
  );
}

export default function TechStoriesShowcaseSection() {
  const shouldReduceMotion = Boolean(useReducedMotion());
  const sectionRef = useRef<HTMLElement>(null);
  const [channels, setChannels] = useState<CompanyStoryChannel[]>(COMPANY_TECH_STORIES_FALLBACK);
  const [activeRingIdx, setActiveRingIdx] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const [storyIdx, setStoryIdx] = useState(0);
  const [itemIdx, setItemIdx] = useState(0);
  const [metrics, setMetrics] = useState<StackStageMetrics>(DESKTOP_STAGE_METRICS);

  // Repeat channels into a >=12-item circular ring so left [-3,-2,-1] & right [+1,+2,+3] wings never collide or wrap visibly
  const ringEntries = React.useMemo<RingEntry[]>(() => {
    const repeats = channels.length <= 7 ? 2 : 1;
    const out: RingEntry[] = [];
    for (let copy = 0; copy < repeats; copy++) {
      for (let i = 0; i < channels.length; i++) {
        const ringIdx = out.length;
        out.push({
          key: `${channels[i].id}-ring-${copy}`,
          ringIdx,
          channelIdx: i,
          channel: channels[i],
        });
      }
    }
    return out;
  }, [channels]);

  const totalRing = ringEntries.length;
  const maxScrollStep = Math.max(1, channels.length - 1);

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start start", "end end"],
  });
  const smoothScrollProgress = useSpring(scrollYProgress, {
    stiffness: 170,
    damping: 30,
    mass: 0.45,
    restDelta: 0.0005,
  });

  const baseScrollSlotRef = useRef(0);
  const manualOffsetMV = useMotionValue(0);
  const slotProgress = useMotionValue(0);
  const slotVelocity = useVelocity(slotProgress);
  const rawWingRotateY = useTransform(slotVelocity, (v) =>
    Math.max(-6.5, Math.min(6.5, -v * 1.15))
  );
  const wingRotateY = useSpring(rawWingRotateY, {
    stiffness: 220,
    damping: 26,
    mass: 0.45,
  });
  const animControlsRef = useRef<ReturnType<typeof animate> | null>(null);
  const dragStateRef = useRef<{
    active: boolean;
    pointerId: number;
    startX: number;
    startManualOffset: number;
    lastX: number;
    lastTime: number;
    velocityX: number;
  }>({
    active: false,
    pointerId: -1,
    startX: 0,
    startManualOffset: 0,
    lastX: 0,
    lastTime: 0,
    velocityX: 0,
  });
  const wasDraggedRef = useRef(false);

  const syncCombinedSlot = useCallback(() => {
    const combined = baseScrollSlotRef.current + manualOffsetMV.get();
    slotProgress.set(combined);
    const nextChannel = ((Math.round(combined) % channels.length) + channels.length) % channels.length;
    setActiveRingIdx((prev) => (prev === nextChannel ? prev : nextChannel));
  }, [channels.length, manualOffsetMV, slotProgress]);

  useMotionValueEvent(smoothScrollProgress, "change", (p) => {
    if (shouldReduceMotion) return;
    baseScrollSlotRef.current = mapScrollProgressToSlot(p, maxScrollStep);
    syncCombinedSlot();
  });

  useMotionValueEvent(manualOffsetMV, "change", () => {
    syncCombinedSlot();
  });

  useEffect(() => {
    const syncMetrics = () => {
      setMetrics(computeStageMetrics(window.innerWidth, window.innerHeight));
    };
    syncMetrics();
    window.addEventListener("resize", syncMetrics, { passive: true });
    return () => window.removeEventListener("resize", syncMetrics);
  }, []);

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

  useEffect(() => {
    return () => {
      animControlsRef.current?.stop();
    };
  }, []);

  const snapCombinedToSlot = useCallback(
    (desiredCombinedFloat: number) => {
      animControlsRef.current?.stop();
      const targetManualOffset = desiredCombinedFloat - baseScrollSlotRef.current;

      if (shouldReduceMotion) {
        manualOffsetMV.set(targetManualOffset);
        syncCombinedSlot();
        return;
      }

      animControlsRef.current = animate(manualOffsetMV, targetManualOffset, {
        type: "spring",
        stiffness: 260,
        damping: 30,
        mass: 0.85,
      });
    },
    [manualOffsetMV, shouldReduceMotion, syncCombinedSlot]
  );

  const rotateToNearestCopy = useCallback(
    (desiredRingIdx: number) => {
      const curr = slotProgress.get();
      const delta = wrapSignedDistance(desiredRingIdx, curr, totalRing);
      snapCombinedToSlot(curr + delta);
    },
    [slotProgress, snapCombinedToSlot, totalRing]
  );

  const focusChannelIdx = useCallback(
    (channelIdx: number) => {
      const curr = slotProgress.get();
      let bestTarget = curr;
      let bestAbs = Infinity;
      for (let i = 0; i < totalRing; i++) {
        if (ringEntries[i]?.channelIdx !== channelIdx) continue;
        const delta = wrapSignedDistance(i, curr, totalRing);
        if (Math.abs(delta) < bestAbs) {
          bestAbs = Math.abs(delta);
          bestTarget = curr + delta;
        }
      }
      snapCombinedToSlot(bestTarget);
    },
    [ringEntries, slotProgress, snapCombinedToSlot, totalRing]
  );

  const dragStepPx = Math.max(170, metrics.phoneW * 0.72);

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    animControlsRef.current?.stop();
    wasDraggedRef.current = false;
    dragStateRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startManualOffset: manualOffsetMV.get(),
      lastX: e.clientX,
      lastTime: performance.now(),
      velocityX: 0,
    };
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = dragStateRef.current;
    if (!st.active || st.pointerId !== e.pointerId) return;
    const dxTotal = e.clientX - st.startX;
    if (Math.abs(dxTotal) > 6) {
      wasDraggedRef.current = true;
    }
    const now = performance.now();
    const dt = Math.max(1, now - st.lastTime);
    st.velocityX = (e.clientX - st.lastX) / dt;
    st.lastX = e.clientX;
    st.lastTime = now;
    manualOffsetMV.set(st.startManualOffset - dxTotal / dragStepPx);
  };

  const handleStagePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = dragStateRef.current;
    if (!st.active || st.pointerId !== e.pointerId) return;
    st.active = false;
    const dxTotal = e.clientX - st.startX;
    if (Math.abs(dxTotal) <= 6) {
      return;
    }
    const currCombined = baseScrollSlotRef.current + manualOffsetMV.get();
    const startCombined = baseScrollSlotRef.current + st.startManualOffset;
    const projectedCombined = currCombined - st.velocityX * 0.22;
    let targetCombined = Math.round(projectedCombined);
    if (targetCombined === Math.round(startCombined)) {
      if (dxTotal < -dragStepPx * 0.16 || st.velocityX < -0.35) targetCombined = Math.round(startCombined) + 1;
      else if (dxTotal > dragStepPx * 0.16 || st.velocityX > 0.35) targetCombined = Math.round(startCombined) - 1;
    }
    snapCombinedToSlot(targetCombined);
    window.setTimeout(() => {
      wasDraggedRef.current = false;
    }, 60);
  };

  const markChannelSeen = useCallback((id: string) => {
    setChannels((prev) => prev.map((c) => (c.id === id ? { ...c, seen: true } : c)));
  }, []);

  const openStoryModal = useCallback(
    (idx: number) => {
      const safeIdx = Math.max(0, Math.min(channels.length - 1, idx));
      const target = channels[safeIdx];
      if (!target) return;
      focusChannelIdx(safeIdx);
      setStoryIdx(safeIdx);
      setItemIdx(0);
      setIsOpen(true);
      markChannelSeen(target.id);
    },
    [channels, focusChannelIdx, markChannelSeen]
  );

  const handleSelectPosition = useCallback(
    (nextStoryIdx: number, nextItemIdx: number) => {
      setStoryIdx(nextStoryIdx);
      setItemIdx(nextItemIdx);
      focusChannelIdx(nextStoryIdx);
    },
    [focusChannelIdx]
  );

  const safeActiveIdx = Math.max(0, Math.min(channels.length - 1, activeRingIdx));
  const activeChannel = channels[safeActiveIdx] || channels[0];

  return (
    <section
      ref={sectionRef}
      data-testid="tech-stories-showcase-section"
      aria-label="Company tech news PhoneStack showcase"
      className={`relative w-full bg-[#090A0D] border-t border-white/[0.07] select-none ${
        shouldReduceMotion ? "py-14 sm:py-20" : "h-[300vh] sm:h-[340vh]"
      }`}
    >
      <div
        className={`${
          shouldReduceMotion
            ? "relative w-full overflow-hidden flex flex-col items-center justify-center"
            : "sticky top-0 h-screen min-h-[100dvh] w-full overflow-hidden flex flex-col items-center justify-center py-3 sm:py-5"
        }`}
      >
        {/* Subtle architectural dot matrix + soft ambient spotlight matching PhoneStack reference */}
        <div
          aria-hidden="true"
          className="sc-phonestack-dots pointer-events-none absolute inset-0 opacity-85"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[min(860px,95vw)] h-[min(700px,80%)]"
          style={{
            background:
              "radial-gradient(closest-side, rgba(170, 180, 210, 0.12), rgba(213, 255, 56, 0.04) 48%, rgba(0, 0, 0, 0))",
          }}
        />

        <div className="relative z-10 w-full mx-auto flex flex-col items-center">
          {/* Clean Editorial Heading */}
          <div className="text-center max-w-4xl mx-auto px-4 sm:px-6 mb-2.5 sm:mb-3">
            <h2 className="text-xl sm:text-3xl lg:text-[38px] font-black tracking-[-0.03em] text-white leading-[1.12]">
              Company tech news, told like stories.
            </h2>
            <p className="mt-1.5 text-xs sm:text-sm text-neutral-400 leading-snug max-w-xl mx-auto">
              Scroll or swipe the phone stack to browse launches from OpenAI, Anthropic, Google, NVIDIA, Meta, and Neuralink.
            </p>
          </div>

          {/* ── Center Phone Stack Carousel Stage ── */}
          <div
            role="region"
            aria-label="Media carousel"
            onPointerDown={handleStagePointerDown}
            onPointerMove={handleStagePointerMove}
            onPointerUp={handleStagePointerEnd}
            onPointerCancel={handleStagePointerEnd}
            style={{ height: metrics.stageH }}
            className="relative w-full max-w-[1440px] mx-auto cursor-grab active:cursor-grabbing touch-pan-y overflow-hidden"
          >
            {/* Horizontally Masked Cascading Stack Wings Behind Phone */}
            <div className="sc-phonestack-edge-mask relative w-full h-full">
              {ringEntries.map((entry) => (
                <PhoneStackWingCard
                  key={entry.key}
                  entry={entry}
                  totalRing={totalRing}
                  slotProgress={slotProgress}
                  wingRotateY={wingRotateY}
                  metrics={metrics}
                  shouldReduceMotion={shouldReduceMotion}
                  onSelectWing={rotateToNearestCopy}
                  wasDraggedRef={wasDraggedRef}
                />
              ))}
            </div>

            {/* Center Front Titanium Smartphone Frame (z-400, above all wings) */}
            <div
              style={{
                width: metrics.phoneW,
                height: metrics.phoneH,
              }}
              className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-[400]"
            >
              {/* Ambient Layered Floor Drop Shadow */}
              <div
                aria-hidden="true"
                className="absolute inset-0 rounded-[48px] sm:rounded-[54px] shadow-[0_36px_81px_rgba(0,0,0,0.68),0_10.8px_21.6px_rgba(0,0,0,0.58)]"
              />

              {/* Left Side Hardware Buttons (Mute, Vol Up, Vol Down) */}
              <div
                aria-hidden="true"
                className="sc-phonestack-side-btn absolute -left-[3.5px] top-[19%] w-[4.5px] h-[22px] sm:h-[25px] rounded-[4px]"
              />
              <div
                aria-hidden="true"
                className="sc-phonestack-side-btn absolute -left-[3.5px] top-[26%] w-[4.5px] h-[42px] sm:h-[48px] rounded-[4px]"
              />
              <div
                aria-hidden="true"
                className="sc-phonestack-side-btn absolute -left-[3.5px] top-[35%] w-[4.5px] h-[42px] sm:h-[48px] rounded-[4px]"
              />
              {/* Right Side Hardware Power Button */}
              <div
                aria-hidden="true"
                className="sc-phonestack-side-btn absolute -right-[3.5px] top-[29%] w-[4.5px] h-[64px] sm:h-[74px] rounded-[4px]"
              />

              {/* Metallic Titanium Outer Chassis + Subtle Antenna Seams */}
              <div
                aria-hidden="true"
                className="sc-phonestack-chassis relative w-full h-full rounded-[48px] sm:rounded-[54px] overflow-hidden"
              >
                <div className="absolute left-0 top-[48px] w-[7px] h-[3.5px] bg-black/40" />
                <div className="absolute right-0 top-[48px] w-[7px] h-[3.5px] bg-black/40" />
                <div className="absolute left-0 bottom-[48px] w-[7px] h-[3.5px] bg-black/40" />
                <div className="absolute right-0 bottom-[48px] w-[7px] h-[3.5px] bg-black/40" />
              </div>

              {/* Inner Deep Obsidian Bezel Rim */}
              <div
                aria-hidden="true"
                className="absolute inset-[6px] sm:inset-[7px] rounded-[43px] sm:rounded-[48px] bg-[#05070A] shadow-[inset_0_1px_1.8px_rgba(255,255,255,0.14)]"
              />
              <div
                aria-hidden="true"
                className="absolute inset-[8px] sm:inset-[9px] rounded-[41px] sm:rounded-[46px] bg-gradient-to-b from-[#0A0A0C] to-[#020203] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.06)]"
              />

              {/* Active Interactive OLED Screen Viewport */}
              <button
                type="button"
                data-testid="framer-story-preview-card"
                onClick={() => {
                  if (wasDraggedRef.current) return;
                  openStoryModal(safeActiveIdx);
                }}
                aria-label={`Watch ${activeChannel.companyName} tech news story`}
                className="pointer-events-auto absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-[36px] sm:rounded-[41px] bg-[#050506] overflow-hidden cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF38]"
                style={{
                  width: metrics.screenW,
                  height: metrics.screenH,
                  WebkitMaskImage: "-webkit-radial-gradient(white, black)",
                }}
              >
                {ringEntries.map((entry) => (
                  <PhoneScreenSlide
                    key={`screen-${entry.key}`}
                    entry={entry}
                    totalRing={totalRing}
                    slotProgress={slotProgress}
                    metrics={metrics}
                    shouldReduceMotion={shouldReduceMotion}
                  />
                ))}

                {/* Top Dynamic Island Pill with Sapphire Lens Dot */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute top-[9px] sm:top-[11px] left-1/2 -translate-x-1/2 z-30 w-[86px] sm:w-[100px] h-[25px] sm:h-[29px] rounded-full bg-black flex items-center justify-end pr-2 sm:pr-2.5"
                >
                  <div className="sc-phonestack-camera-lens w-[11px] h-[11px] sm:w-[13px] sm:h-[13px] rounded-full" />
                </div>

              {/* Bottom iOS Home Indicator */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute bottom-[8px] sm:bottom-[10px] left-1/2 -translate-x-1/2 z-30 w-[90px] sm:w-[104px] h-[4px] sm:h-[4.5px] rounded-full bg-white/90"
              />
            </button>
          </div>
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
      </div>
    </section>
  );
}
