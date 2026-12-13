"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion, AnimatePresence, type PanInfo, type Variants } from "framer-motion";
import {
  ChevronRight,
  ChevronLeft,
  ArrowRight,
  ExternalLink,
  Calendar,
} from "lucide-react";
import { useStudentEvents } from "@/hooks/useStudentEvents";

interface EventHeroCardProps {
  onOpenPricing?: () => void;
}

const MOBILE_HERO_BG =
  "radial-gradient(circle at 82% 24%, rgba(213, 255, 56, 0.14) 0%, rgba(16, 185, 129, 0.14) 24%, transparent 55%), linear-gradient(155deg, #062528 0%, #0A3E42 46%, #052629 78%, #031719 100%)";

const EDITORIAL_SERIF_FONT =
  "var(--font-serif-display), Georgia, 'Times New Roman', serif";

interface MobileEventHeroProps {
  slideKey: string;
  direction: number;
  ribbonText: string;
  headline: React.ReactNode;
  subText: string;
  pillText: string;
  microText: string;
  bannerUrl?: string | null;
  bannerAlt: string;
  ctaHref: string;
  ctaLabel: string;
  isExternalCta: boolean;
  ctaAriaLabel: string;
  priority?: boolean;
  canSwipe: boolean;
  slideCount: number;
  currentIndex: number;
  slideLabels: string[];
  onTouchStart: (e: React.TouchEvent) => void;
  onTouchMove: (e: React.TouchEvent) => void;
  onTouchEnd: (e: React.TouchEvent) => void;
  onTouchCancel: () => void;
  onDragStart: () => void;
  onDragEnd: (e: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => void;
  onSelectSlide: (idx: number) => void;
  shouldBlockClick: () => boolean;
}

/** Full-bleed sticky mobile editorial hero collapsing into the navbar on scroll. */
function MobileEventHero({
  slideKey,
  direction,
  ribbonText,
  headline,
  subText,
  pillText,
  microText,
  bannerUrl,
  bannerAlt,
  ctaHref,
  ctaLabel,
  isExternalCta,
  ctaAriaLabel,
  priority = false,
  canSwipe,
  slideCount,
  currentIndex,
  slideLabels,
  onTouchStart,
  onTouchMove,
  onTouchEnd,
  onTouchCancel,
  onDragStart,
  onDragEnd,
  onSelectSlide,
  shouldBlockClick,
}: MobileEventHeroProps) {
  const sectionRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const updateProgress = () => {
      const y = Math.max(window.scrollY, document.querySelector("main")?.scrollTop || 0);
      const p = Math.min(1, Math.max(0, y / 220));
      sectionRef.current?.style.setProperty("--hero-p", p.toFixed(3));
    };
    updateProgress();
    window.addEventListener("scroll", updateProgress, { passive: true });
    document.addEventListener("scroll", updateProgress, { capture: true, passive: true });
    return () => {
      window.removeEventListener("scroll", updateProgress);
      document.removeEventListener("scroll", updateProgress, { capture: true });
    };
  }, []);

  const ctaClassName =
    "inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#D5FF38] hover:bg-[#c6f228] active:scale-95 text-black font-bold text-[12.5px] tracking-tight shadow-[0_8px_22px_rgba(213,255,56,0.28)] transition-all cursor-pointer";

  return (
    <section
      ref={sectionRef}
      aria-label="Featured Events"
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
      onTouchCancel={onTouchCancel}
      style={{
        touchAction: "pan-y",
        background: MOBILE_HERO_BG,
        ["--hero-p" as string]: "0",
      }}
      className="md:hidden sticky top-0 z-0 overflow-hidden -mx-3.5 sm:-mx-6 w-[calc(100%+1.75rem)] sm:w-[calc(100%+3rem)] pt-[62px] pb-11 px-5 min-h-[346px] flex flex-col justify-between select-none"
    >
      {/* Full-bleed Event Visual / Trophy Scene (blends organically into left copy scrim) */}
      <AnimatePresence initial={false} mode="wait" custom={direction}>
        <motion.div
          key={`bg-${slideKey}`}
          custom={direction}
          initial={{ opacity: 0, x: direction >= 0 ? 22 : -22 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: direction >= 0 ? -22 : 22 }}
          transition={{ duration: 0.28, ease: "easeOut" }}
          className="pointer-events-none absolute inset-0 z-0"
        >
          {bannerUrl ? (
            <div
              style={{
                maskImage:
                  "linear-gradient(95deg, transparent 0%, rgba(0,0,0,0.28) 32%, rgba(0,0,0,0.88) 65%, rgba(0,0,0,0.95) 100%)",
                WebkitMaskImage:
                  "linear-gradient(95deg, transparent 0%, rgba(0,0,0,0.28) 32%, rgba(0,0,0,0.88) 65%, rgba(0,0,0,0.95) 100%)",
              }}
              className="absolute inset-y-0 left-[26%] right-0"
            >
              <Image
                src={bannerUrl}
                alt={bannerAlt}
                fill
                sizes="80vw"
                priority={priority}
                className="object-cover object-center select-none"
                draggable={false}
                unoptimized
              />
            </div>
          ) : (
            <div className="absolute right-2 bottom-9 w-[152px] h-[152px]">
              <Image
                src="/images/hub/gold_trophy.png"
                alt={bannerAlt}
                fill
                sizes="152px"
                priority={priority}
                className="object-contain select-none drop-shadow-[0_20px_30px_rgba(0,0,0,0.55)]"
              />
            </div>
          )}

          {/* Left editorial scrim + smooth atmospheric blend */}
          <div
            className="absolute inset-0"
            style={{
              background: bannerUrl
                ? "linear-gradient(95deg, #052326 0%, rgba(5,35,38,0.94) 38%, rgba(6,44,47,0.46) 72%, rgba(6,44,47,0.18) 100%)"
                : "radial-gradient(circle at 80% 42%, rgba(213, 255, 56, 0.14) 0%, transparent 55%)",
            }}
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                "linear-gradient(180deg, rgba(4,24,26,0.52) 0%, transparent 32%, rgba(4,24,26,0.78) 100%)",
            }}
          />
        </motion.div>
      </AnimatePresence>

      {/* Scroll-driven atmospheric darkening veil as the bottom sheet rises (Img 2 -> Img 3) */}
      <div
        aria-hidden="true"
        style={{
          opacity: "calc(var(--hero-p, 0) * 0.92)",
          background:
            "linear-gradient(155deg, #062528 0%, #0A3E42 52%, #04191B 100%)",
        }}
        className="pointer-events-none absolute inset-0 z-[1]"
      />

      {/* Foreground Left Editorial Copy (swipeable horizontally, fades cleanly before sheet covers it) */}
      <AnimatePresence initial={false} mode="wait" custom={direction}>
        <motion.div
          key={`copy-${slideKey}`}
          custom={direction}
          initial={{ opacity: 0, x: direction >= 0 ? 18 : -18 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: direction >= 0 ? -18 : 18 }}
          transition={{ duration: 0.24, ease: "easeOut" }}
          drag={canSwipe ? "x" : false}
          dragConstraints={{ left: 0, right: 0 }}
          dragElastic={0.2}
          onDragStart={onDragStart}
          onDragEnd={onDragEnd}
          style={{
            touchAction: "pan-y",
            opacity: "calc(max(0, 1 - var(--hero-p, 0) * 1.15))",
            transform: "translateY(calc(var(--hero-p, 0) * -10px))",
          }}
          className="relative z-10 flex flex-col items-start max-w-[68%] my-auto py-0.5"
        >
          {/* Left-edge ribbon banner tag matching reference Img 1 */}
          <div className="-ml-5 pl-5 pr-4 py-1 rounded-r-full bg-[#021719]/90 border-y border-r border-white/15 shadow-sm">
            <span
              style={{ fontFamily: EDITORIAL_SERIF_FONT }}
              className="block text-[12.5px] font-bold italic text-[#D5FF38] tracking-wide truncate max-w-[180px]"
            >
              {ribbonText}
            </span>
          </div>

          <h2
            style={{ fontFamily: EDITORIAL_SERIF_FONT }}
            className="mt-1.5 text-[21px] leading-[1.1] font-bold italic text-white tracking-[-0.015em] drop-shadow-[0_2px_12px_rgba(0,0,0,0.5)] line-clamp-2"
          >
            {headline}
          </h2>

          <p className="mt-1 text-[11.5px] leading-snug font-semibold text-white/95 drop-shadow-[0_1px_6px_rgba(0,0,0,0.45)] line-clamp-1">
            {subText}
          </p>

          {/* Highlight pill badge + micro info (mirrors "Code: RELAX / T&C Apply") */}
          <div className="mt-2 flex flex-col items-start">
            <span className="inline-flex items-center px-3 py-0.5 rounded-full bg-[#D5FF38] text-black text-[10.5px] font-bold tracking-tight shadow-md max-w-full truncate">
              {pillText}
            </span>
            <span className="mt-1 text-[9.5px] font-medium text-white/80 leading-none truncate max-w-[190px]">
              {microText}
            </span>
          </div>
        </motion.div>
      </AnimatePresence>

      {/* Bottom Centered CTA + Pagination Dots (fade softly as sheet slides up over them) */}
      <div
        style={{ opacity: "calc(max(0, 1 - var(--hero-p, 0) * 3.2))" }}
        className="relative z-20 flex flex-col items-center pt-1.5"
      >
        {isExternalCta ? (
          <a
            href={ctaHref}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={ctaAriaLabel}
            onClick={(e) => {
              if (shouldBlockClick()) {
                e.preventDefault();
                e.stopPropagation();
              }
            }}
            className={ctaClassName}
          >
            <span>{ctaLabel}</span>
            <ArrowRight className="w-3.5 h-3.5 stroke-[2.4]" />
          </a>
        ) : (
          <Link
            href={ctaHref}
            aria-label={ctaAriaLabel}
            className={ctaClassName}
          >
            <span>{ctaLabel}</span>
            <ArrowRight className="w-3.5 h-3.5 stroke-[2.4]" />
          </Link>
        )}

        {slideCount > 1 && (
          <div className="mt-2.5 flex items-center justify-center gap-1.5" role="tablist" aria-label="Event slides">
            {slideLabels.map((label, idx) => {
              const isActive = idx === currentIndex;
              return (
                <button
                  key={`${label}-${idx}`}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  aria-label={`Go to ${label}`}
                  onClick={() => onSelectSlide(idx)}
                  className={`h-1.5 rounded-full transition-all duration-200 cursor-pointer ${
                    isActive ? "w-4 bg-white" : "w-1.5 bg-white/35 hover:bg-white/60"
                  }`}
                />
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

function formatEventDate(dateStr?: string | null): string {
  if (!dateStr) return "Aug 26, 2026";
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return "Aug 26, 2026";
    return d.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  } catch {
    return "Aug 26, 2026";
  }
}

const slideVariants: Variants = {
  enter: (direction: number) => ({
    x: direction > 0 ? "100%" : direction < 0 ? "-100%" : 0,
    opacity: 0,
  }),
  center: {
    x: 0,
    opacity: 1,
    transition: {
      x: { type: "spring", stiffness: 320, damping: 32 },
      opacity: { duration: 0.25 },
    },
  },
  exit: (direction: number) => ({
    x: direction > 0 ? "-100%" : "100%",
    opacity: 0,
    transition: {
      x: { type: "spring", stiffness: 320, damping: 32 },
      opacity: { duration: 0.25 },
    },
  }),
};

export default function EventHeroCard({ onOpenPricing }: EventHeroCardProps) {
  const { data, isLoading } = useStudentEvents();
  const events = data?.events ?? [];
  const loading = isLoading;
  const [currentIndex, setCurrentIndex] = useState(0);
  const [direction, setDirection] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // Swipe gesture refs
  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);
  const touchStartTime = useRef<number>(0);
  const isSwipingRef = useRef<boolean>(false);
  const isNavigatingRef = useRef<boolean>(false);

  const handleOpenPricing = () => {
    if (onOpenPricing) {
      onOpenPricing();
    } else {
      window.dispatchEvent(new CustomEvent("open-pricing-modal"));
    }
  };

  const paginate = useCallback(
    (newDirection: number) => {
      if (events.length <= 1 || isNavigatingRef.current) return;
      isNavigatingRef.current = true;
      setDirection(newDirection);
      setCurrentIndex((prev) => {
        if (newDirection > 0) {
          return (prev + 1) % events.length;
        }
        return (prev - 1 + events.length) % events.length;
      });
      setTimeout(() => {
        isNavigatingRef.current = false;
        isSwipingRef.current = false;
      }, 350);
    },
    [events.length]
  );

  const goToIndex = useCallback(
    (targetIdx: number) => {
      if (targetIdx === currentIndex || targetIdx < 0 || targetIdx >= events.length) return;
      setDirection(targetIdx > currentIndex ? 1 : -1);
      setCurrentIndex(targetIdx);
    },
    [currentIndex, events.length]
  );

  const handleNext = useCallback(() => paginate(1), [paginate]);
  const handlePrev = useCallback(() => paginate(-1), [paginate]);

  // Auto-advance slideshow every 5 seconds if multiple events exist
  useEffect(() => {
    if (isPaused || events.length <= 1) return;

    timerRef.current = setInterval(() => {
      paginate(1);
    }, 5000);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isPaused, events.length, paginate]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const ev = events[currentIndex] || events[0];
    const detail = ev
      ? {
          title: ev.event_name,
          subtitle: ev.conducted_by_college || ev.prize_pool || "Register now",
          href: ev.event_link || "/explore?tab=events",
          external: Boolean(ev.event_link),
        }
      : {
          title: "Campus Hackathons",
          subtitle: "Explore live events",
          href: "/explore?tab=events",
          external: false,
        };
    window.dispatchEvent(
      new CustomEvent("dashboard-active-event-change", { detail })
    );
  }, [events, currentIndex]);

  // Direct touch handlers for reliable finger swiping on mobile
  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
    touchStartY.current = e.touches[0].clientY;
    touchStartTime.current = Date.now();
    isSwipingRef.current = false;
    setIsPaused(true);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (touchStartX.current === null || touchStartY.current === null) return;
    const deltaX = e.touches[0].clientX - touchStartX.current;
    const deltaY = e.touches[0].clientY - touchStartY.current;

    // Detect if finger gesture is primarily horizontal
    if (Math.abs(deltaX) > 10 && Math.abs(deltaX) > Math.abs(deltaY)) {
      isSwipingRef.current = true;
    }
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    setIsPaused(false);
    if (touchStartX.current === null || touchStartY.current === null) return;
    const deltaX = e.changedTouches[0].clientX - touchStartX.current;
    const deltaY = e.changedTouches[0].clientY - touchStartY.current;
    const elapsed = Date.now() - touchStartTime.current;

    // Trigger swipe if horizontal delta exceeds threshold (or quick flick)
    if (
      Math.abs(deltaX) > Math.abs(deltaY) &&
      (Math.abs(deltaX) > 30 || (Math.abs(deltaX) > 15 && elapsed < 300))
    ) {
      if (deltaX < 0) {
        handleNext();
      } else {
        handlePrev();
      }
    }

    touchStartX.current = null;
    touchStartY.current = null;
  };

  // Framer Motion drag end handler for fluid tactile physics
  const handleDragEnd = (
    _event: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo
  ) => {
    setIsPaused(false);
    const swipeThreshold = 35;
    const velocityThreshold = 180;

    if (info.offset.x < -swipeThreshold || info.velocity.x < -velocityThreshold) {
      handleNext();
    } else if (info.offset.x > swipeThreshold || info.velocity.x > velocityThreshold) {
      handlePrev();
    }
  };

  const handleTouchCancel = () => {
    touchStartX.current = null;
    touchStartY.current = null;
    setIsPaused(false);
  };

  // If no live events published yet
  if (!loading && events.length === 0) {
    return (
      <>
        <MobileEventHero
          slideKey="fallback"
          direction={0}
          ribbonText="Campus Events"
          headline={
            <>
              Compete, Build.
              <br />
              Win Together.
            </>
          }
          subText="on Hackathons & Sprints"
          pillText="Live Now · Open Entry"
          microText="Verified collegiate opportunities"
          bannerUrl={null}
          bannerAlt="Featured Hackathons"
          ctaHref="/explore?tab=events"
          ctaLabel="Explore Events"
          isExternalCta={false}
          ctaAriaLabel="Explore Events"
          priority={true}
          canSwipe={false}
          slideCount={3}
          currentIndex={0}
          slideLabels={["Slide 1", "Slide 2", "Slide 3"]}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          onTouchCancel={handleTouchCancel}
          onDragStart={() => {}}
          onDragEnd={() => {}}
          onSelectSlide={() => {}}
          shouldBlockClick={() => false}
        />

        {/* ── Desktop Compact Banner (Fallback) ── */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: "easeOut" }}
          style={{ aspectRatio: "2.55 / 1" }}
          className="hidden md:flex relative overflow-hidden rounded-2xl sm:rounded-3xl w-full max-w-[540px] aspect-[2.55/1] shadow-sm hover:shadow-md border border-slate-200/70 dark:border-neutral-800 select-none group bg-slate-950 transition-all flex-col justify-between p-3 sm:p-5"
        >
          <div className="absolute inset-0 bg-gradient-to-r from-slate-950/95 via-slate-950/80 to-purple-950/40 pointer-events-none" />

          {/* ── Top-Left Metadata Pill ── */}
          <div className="relative z-10">
            <div className="inline-flex items-center gap-1 sm:gap-1.5 px-2 py-0.5 sm:px-3 sm:py-1 rounded-full bg-white/95 dark:bg-white/90 border border-slate-200/60 shadow-xs backdrop-blur-md">
              <Calendar className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-purple-600 shrink-0" />
              <span className="text-[8.5px] sm:text-[10px] font-medium text-slate-800 leading-none">Upcoming 2026</span>
            </div>
          </div>

          {/* ── Main Content Hierarchy ── */}
          <div className="relative z-10 space-y-0.5 sm:space-y-1">
            <h3 className="text-xs sm:text-base md:text-[17px] font-extrabold text-purple-400 tracking-tight leading-snug">
              Campus Hackathons &amp; Tech Sprints
            </h3>
            <p className="text-[10px] sm:text-xs text-purple-300 font-medium line-clamp-1">
              Verified collegiate hackathons, competitions, and technical sprints will be published here.
            </p>
          </div>

          {/* ── Bottom Actions (Register only in Acid Lime) ── */}
          <div className="relative z-10 flex items-center justify-start pt-0.5 sm:pt-1">
            <button
              type="button"
              onClick={handleOpenPricing}
              className="pointer-events-auto group/btn inline-flex items-center gap-1 sm:gap-1.5 px-2.5 py-1 sm:px-4 sm:py-2 rounded-lg sm:rounded-xl bg-[#D5FF38] hover:bg-[#c6f228] active:bg-[#b0d825] text-black font-bold text-[11px] sm:text-[13px] shadow-sm transition-all duration-200 hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
            >
              <ExternalLink className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-black group-hover/btn:translate-x-0.5 group-hover/btn:-translate-y-0.5 transition-transform" />
              <span>Register</span>
              <ChevronRight className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-black/80 group-hover/btn:translate-x-0.5 transition-transform" />
            </button>
          </div>
        </motion.div>
      </>
    );
  }

  // Safe current event reference
  const currentEvent = events[currentIndex] || events[0];
  if (!currentEvent) {
    return (
      <>
        <div className="md:hidden -mx-3.5 sm:-mx-6 w-[calc(100%+1.75rem)] sm:w-[calc(100%+3rem)] min-h-[346px] bg-[#062528] animate-pulse" />
        <div
          style={{ aspectRatio: "2.55 / 1" }}
          className="hidden md:block w-full max-w-[540px] aspect-[2.55/1] rounded-2xl sm:rounded-3xl bg-slate-900/80 animate-pulse"
        />
      </>
    );
  }

  const startDateStr = formatEventDate(currentEvent.start_date);
  const mobileRibbonText = currentEvent.conducted_by_college || "Featured Event";
  const mobileSubText =
    currentEvent.description?.trim() ||
    [startDateStr, currentEvent.mode || currentEvent.category].filter(Boolean).join(" · ");
  const mobilePillText = currentEvent.prize_pool
    ? `Prize: ${currentEvent.prize_pool}`
    : currentEvent.is_hackathon
    ? "Hackathon · Live"
    : "Open Entry";
  const mobileMicroText = [
    currentEvent.team_size,
    currentEvent.location,
  ]
    .filter(Boolean)
    .join(" · ") || "Limited spots · Register early";

  return (
    <>
      <MobileEventHero
        slideKey={currentEvent.id}
        direction={direction}
        ribbonText={mobileRibbonText}
        headline={currentEvent.event_name}
        subText={mobileSubText}
        pillText={mobilePillText}
        microText={mobileMicroText}
        bannerUrl={currentEvent.banner_url}
        bannerAlt={currentEvent.event_name}
        ctaHref={currentEvent.event_link || "#"}
        ctaLabel="Register"
        isExternalCta={true}
        ctaAriaLabel={`Register for ${currentEvent.event_name}`}
        priority={currentIndex === 0}
        canSwipe={events.length > 1}
        slideCount={events.length}
        currentIndex={currentIndex}
        slideLabels={events.map((ev) => ev.event_name)}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchCancel}
        onDragStart={() => {
          isSwipingRef.current = true;
          setIsPaused(true);
        }}
        onDragEnd={handleDragEnd}
        onSelectSlide={goToIndex}
        shouldBlockClick={() => isSwipingRef.current}
      />

      {/* ── Desktop Compact Event Hero Card ── */}
      <div
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchCancel}
        style={{ touchAction: "pan-y", aspectRatio: "2.55 / 1" }}
        className="hidden md:block relative overflow-hidden rounded-2xl sm:rounded-3xl w-full max-w-[540px] aspect-[2.55/1] shadow-sm hover:shadow-md border border-slate-200/70 dark:border-neutral-800 select-none group bg-slate-950 dark:bg-black transition-all cursor-grab active:cursor-grabbing"
      >
      {/* ── Background Event Banner with Tactile Drag & Swipe Animation ── */}
      <AnimatePresence initial={false} custom={direction}>
        <motion.div
          key={currentEvent.id}
          custom={direction}
          variants={slideVariants}
          initial="enter"
          animate="center"
          exit="exit"
          drag={events.length > 1 ? "x" : false}
          dragConstraints={{ left: 0, right: 0 }}
          dragElastic={0.25}
          onDragStart={() => {
            isSwipingRef.current = true;
            setIsPaused(true);
          }}
          onDragEnd={handleDragEnd}
          className="absolute inset-0 w-full h-full"
          style={{ touchAction: "pan-y" }}
        >
          {currentEvent.banner_url ? (
            <Image
              src={currentEvent.banner_url}
              alt={currentEvent.event_name}
              fill
              priority={currentIndex === 0}
              sizes="(max-width: 768px) 100vw, 540px"
              className="object-cover object-center pointer-events-none select-none"
              draggable={false}
              unoptimized
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-purple-950 to-slate-950" />
          )}

          {/* Gentle gradient scrim to ensure high contrast for text and badges */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/30 pointer-events-none" />
        </motion.div>
      </AnimatePresence>

      {/* ── Desktop Hover Chevron Buttons (Left & Right) ── */}
      {events.length > 1 && (
        <>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handlePrev();
            }}
            aria-label="Previous event"
            className="hidden sm:flex absolute left-2.5 top-1/2 -translate-y-1/2 z-20 w-7 h-7 rounded-full bg-black/60 hover:bg-black/90 text-white/80 hover:text-white items-center justify-center backdrop-blur-md border border-white/10 dark:border-neutral-800 opacity-0 group-hover:opacity-100 transition-all duration-200 cursor-pointer shadow-md active:scale-95"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleNext();
            }}
            aria-label="Next event"
            className="hidden sm:flex absolute right-2.5 top-1/2 -translate-y-1/2 z-20 w-7 h-7 rounded-full bg-black/60 hover:bg-black/90 text-white/80 hover:text-white items-center justify-center backdrop-blur-md border border-white/10 dark:border-neutral-800 opacity-0 group-hover:opacity-100 transition-all duration-200 cursor-pointer shadow-md active:scale-95"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </>
      )}

      {/* ── Downside Area: Primary CTA (Register only in Acid Lime) ── */}
      <div
        className="absolute bottom-2 sm:bottom-3.5 inset-x-0 z-20 flex items-center justify-start pointer-events-none px-2.5 sm:px-5"
        style={{ left: 0, right: 0 }}
      >
        {/* Primary CTA: Register only in Acid Lime */}
        <a
          href={currentEvent.event_link || "#"}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Register for ${currentEvent.event_name}`}
          onClick={(e) => {
            if (isSwipingRef.current) {
              e.preventDefault();
              e.stopPropagation();
            }
          }}
          className="pointer-events-auto group/btn inline-flex items-center gap-1 sm:gap-1.5 px-2.5 py-1 sm:px-4 sm:py-2 rounded-lg sm:rounded-xl bg-[#D5FF38] hover:bg-[#c6f228] active:bg-[#b0d825] text-black font-bold text-[11px] sm:text-[13px] shadow-sm transition-all duration-200 hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
        >
          <ExternalLink className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-black group-hover/btn:translate-x-0.5 group-hover/btn:-translate-y-0.5 transition-transform" />
          <span>Register</span>
          <ChevronRight className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-black/80 group-hover/btn:translate-x-0.5 transition-transform" />
        </a>
      </div>
      </div>
    </>
  );
}
